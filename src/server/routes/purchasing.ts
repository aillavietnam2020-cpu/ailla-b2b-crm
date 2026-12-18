import { Hono, type Context } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { auditStatement } from '../lib/audit';
import { newId } from '../lib/ids';
import { needsCeo } from '@shared/ceoSpend';
import { loadCeoSpend } from './ceoSpend';
import { agentSpendGuard, realCeo, withSource } from '../services/agentSpend';
import { addPayFile, deletePayFile, getPayFile, listPayFiles, readPayMethod } from '../lib/payFiles';
import { khoMocMap } from '../services/khoTon';
import { bellTo } from '../lib/hubBell';
import { ddTuNhanHang } from './doDung';

/**
 * Mua hàng nguyên vật liệu.
 * Bên vận hành (không có giá): Thảo lập phiếu mua; kho báo thực nhận từng lần giao (tự sinh phiếu nhập kho).
 * Trang quản trị (CEO, quản lý, kế toán): nhập giá lúc giao, hóa đơn nhà cung cấp (VAT, vận chuyển, bốc vác),
 * phiếu chi thanh toán, công nợ nhà cung cấp (có đầu kỳ) và giá nguyên vật liệu từng tháng (bình quân gia quyền, có tồn đầu).
 * Giá vốn nhập vào kho_moves.price để dùng chung với bảng định mức & giá thành sẵn có.
 */
export const purchasingRoutes = new Hono<AppEnv>();

const canManage = (a: AuthContext) =>
  a.user.role === 'CEO' || a.permissions.includes('order.approve.normal') || a.permissions.includes('order.accounting.confirm');
const canReceive = (a: AuthContext) =>
  canManage(a) || a.permissions.includes('sx.kiemke') || a.permissions.includes('order.kho.process');
/** Giá, tiền chỉ trả về cho CEO, quản lý, kế toán (ở trang nào cũng vậy). Kho và nhân viên khác không nhận. */
const showMoney = (c: Context<AppEnv>) => canManage(c.get('auth'));
const ipOf = (c: { req: { header: (n: string) => string | undefined } }) => c.req.header('CF-Connecting-IP') ?? null;
const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
/** Khoản chi từ ngưỡng (mặc định 5 triệu) người lập không phải CEO: gắn nhãn chờ CEO duyệt (routes/ceoSpend.ts). */
const ceoFlag = async (db: D1Database, a: AuthContext, amount: number) => (needsCeo(amount, await loadCeoSpend(db), realCeo(a)) ? 'CHO' : '');
const int = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

function needManage(a: AuthContext) {
  if (!canManage(a)) throw forbidden('Chỉ CEO, quản lý hoặc kế toán làm việc này');
}

/* ---------------- Nhà cung cấp ---------------- */

purchasingRoutes.get('/suppliers', async (c) => {
  const rows = (await c.env.DB.prepare('SELECT id, name, phone, note, active, opening_debt, opening_date, bank, bank_account_no, bank_account_name, pay_terms, pay_days FROM suppliers ORDER BY name').all<
    Record<string, unknown>
  >()).results;
  const money = showMoney(c);
  return ok(c, rows.map((r) => (money ? r : { id: r.id, name: r.name, phone: r.phone, note: r.note, active: r.active, pay_terms: r.pay_terms, pay_days: r.pay_days })));
});

purchasingRoutes.post('/suppliers', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const b = (await c.req.json().catch(() => ({}))) as { name?: unknown; phone?: unknown; note?: unknown; opening_debt?: unknown; opening_date?: unknown; pay_terms?: unknown; pay_days?: unknown };
  const name = String(b.name ?? '').trim();
  if (name.length < 2) throw badRequest('BAD_NAME', 'Nhập tên nhà cung cấp');
  const terms = payTerms(b.pay_terms);
  if (await c.env.DB.prepare('SELECT id FROM suppliers WHERE name = ?').bind(name).first()) throw badRequest('DUPLICATE', 'Đã có nhà cung cấp tên "' + name + '"');
  // Công nợ đầu kỳ nhập luôn lúc thêm nhà cung cấp (có số nợ thì phải kèm ngày chốt).
  const debt = int(b.opening_debt);
  if (debt !== 0 && !isDate(b.opening_date)) throw badRequest('BAD_DATE', 'Có công nợ đầu kỳ thì cần chọn ngày chốt');
  const openDate = debt !== 0 || isDate(b.opening_date) ? (b.opening_date as string) : null;
  const id = newId();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO suppliers (id, name, phone, note, opening_debt, opening_date, created_at, updated_at, pay_terms, pay_days) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(
      id, name, String(b.phone ?? '').trim(), String(b.note ?? '').trim(), debt, openDate, now, now, terms, terms === 'CONG_NO' ? Math.max(0, int(b.pay_days)) : 0,
    ),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'SUPPLIER_CREATED', entityType: 'SUPPLIER', entityId: id, after: { name }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return ok(c, { id });
});

purchasingRoutes.put('/suppliers/:id', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const b = (await c.req.json().catch(() => ({}))) as { name?: unknown; phone?: unknown; note?: unknown; active?: unknown; pay_terms?: unknown; pay_days?: unknown; bank?: unknown; bank_account_no?: unknown; bank_account_name?: unknown };
  const cur = await c.env.DB.prepare('SELECT id, name FROM suppliers WHERE id = ?').bind(id).first<{ id: string; name: string }>();
  if (!cur) throw notFound('Không tìm thấy nhà cung cấp');
  const name = b.name === undefined ? cur.name : String(b.name).trim();
  if (name.length < 2) throw badRequest('BAD_NAME', 'Nhập tên nhà cung cấp');
  if (name !== cur.name && (await c.env.DB.prepare('SELECT id FROM suppliers WHERE name = ? AND id <> ?').bind(name, id).first())) {
    throw badRequest('DUPLICATE', 'Đã có nhà cung cấp tên "' + name + '"');
  }
  const terms = b.pay_terms === undefined ? null : payTerms(b.pay_terms);
  const opt = (v: unknown) => (v === undefined ? null : String(v).trim().slice(0, 120));
  await c.env.DB.prepare(
    `UPDATE suppliers SET name = ?, phone = COALESCE(?, phone), note = COALESCE(?, note), active = COALESCE(?, active),
       pay_terms = COALESCE(?, pay_terms), pay_days = COALESCE(?, pay_days),
       bank = COALESCE(?, bank), bank_account_no = COALESCE(?, bank_account_no), bank_account_name = COALESCE(?, bank_account_name), updated_at = ? WHERE id = ?`,
  )
    .bind(
      name,
      b.phone === undefined ? null : String(b.phone).trim(),
      b.note === undefined ? null : String(b.note).trim(),
      b.active === undefined ? null : b.active ? 1 : 0,
      terms,
      terms === null ? null : terms === 'CONG_NO' ? Math.max(0, int(b.pay_days)) : 0,
      opt(b.bank),
      opt(b.bank_account_no),
      opt(b.bank_account_name),
      nowIso(),
      id,
    )
    .run();
  return ok(c, { id });
});

/** Công nợ đầu kỳ của nhà cung cấp: chỉ nhập ở trang quản trị. */
purchasingRoutes.put('/suppliers/:id/opening', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const b = (await c.req.json().catch(() => ({}))) as { opening_debt?: unknown; opening_date?: unknown };
  if (!isDate(b.opening_date)) throw badRequest('BAD_DATE', 'Chọn ngày chốt công nợ đầu kỳ');
  const debt = int(b.opening_debt);
  const cur = await c.env.DB.prepare('SELECT opening_debt, opening_date FROM suppliers WHERE id = ?').bind(id).first();
  if (!cur) throw notFound('Không tìm thấy nhà cung cấp');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE suppliers SET opening_debt = ?, opening_date = ?, updated_at = ? WHERE id = ?').bind(debt, b.opening_date, nowIso(), id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'SUPPLIER_OPENING_DEBT', entityType: 'SUPPLIER', entityId: id, before: cur, after: { debt, date: b.opening_date }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return ok(c, { id });
});

/* ---------------- Phiếu mua hàng ---------------- */

async function nextNo(db: D1Database, table: 'po_orders' | 'kho_docs', prefix: string, date: string, extraWhere = '') {
  const ym = date.slice(2, 4) + date.slice(5, 7);
  const like = `${prefix}${ym}-%`;
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE no LIKE ? ${extraWhere}`).bind(like).first<{ n: number }>();
  return { ym, base: (row?.n ?? 0) + 1, make: (i: number) => `${prefix}${ym}-${String(i).padStart(3, '0')}` };
}

type LineIn = { item?: unknown; qty?: unknown; note?: unknown; unit_price?: unknown };

async function checkLines(db: D1Database, lines: unknown): Promise<Array<{ item: string; qty: number; note: string; unit_price: number | null }>> {
  if (!Array.isArray(lines) || !lines.length) throw badRequest('NO_LINES', 'Thêm ít nhất một dòng hàng');
  if (lines.length > 100) throw badRequest('TOO_MANY', 'Tối đa 100 dòng mỗi phiếu');
  const codes = new Set((await db.prepare('SELECT code FROM kho_items').all<{ code: string }>()).results.map((r) => r.code));
  return (lines as LineIn[]).map((l) => {
    const item = String(l.item ?? '');
    const qty = Number(l.qty);
    if (!codes.has(item)) throw badRequest('BAD_ITEM', `Mã "${item}" chưa có trong danh mục kho`);
    if (!Number.isFinite(qty) || qty <= 0) throw badRequest('BAD_QTY', `Số lượng của ${item} phải lớn hơn 0`);
    const price = l.unit_price === undefined || l.unit_price === null || l.unit_price === '' ? null : Number(l.unit_price);
    if (price !== null && (!Number.isFinite(price) || price < 0)) throw badRequest('BAD_PRICE', `Giá của ${item} không hợp lệ`);
    return { item, qty: round6(qty), note: String(l.note ?? '').trim(), unit_price: price };
  });
}

/** Điều khoản thanh toán: TRUOC (chuyển khoản trước khi giao), SAU_NHAN (chuyển khoản sau khi nhận hàng), CONG_NO (trả sau N ngày), rỗng = chưa ghi. */
const payTerms = (v: unknown): string => {
  const s = String(v ?? '').trim();
  if (s && !['TRUOC', 'SAU_NHAN', 'CONG_NO'].includes(s)) throw badRequest('BAD_TERMS', 'Điều khoản thanh toán không hợp lệ');
  return s;
};
const optDate = (v: unknown): string | null => {
  if (v === undefined || v === null || v === '') return null;
  if (!isDate(v)) throw badRequest('BAD_DATE', 'Ngày giao dự kiến không hợp lệ');
  return v;
};

export async function poStatus(db: D1Database, poId: string) {
  const lines = (await db.prepare('SELECT id, qty FROM po_lines WHERE po_id = ?').bind(poId).all<{ id: string; qty: number }>()).results;
  const got = new Map(
    (
      await db
        .prepare(
          `SELECT l.po_line_id AS id, SUM(l.qty) AS q FROM po_receipt_lines l JOIN po_receipts r ON r.id = l.receipt_id
           WHERE r.po_id = ? AND r.status = 'OK' AND l.po_line_id IS NOT NULL GROUP BY l.po_line_id`,
        )
        .bind(poId)
        .all<{ id: string; q: number }>()
    ).results.map((r) => [r.id, r.q]),
  );
  const anyReceipt = (await db.prepare("SELECT COUNT(*) AS n FROM po_receipts WHERE po_id = ? AND status = 'OK'").bind(poId).first<{ n: number }>())?.n ?? 0;
  // Phiếu nhập không ghi đơn giá thì lấy giá trên đơn mua (chị Hoa duyệt 04/11), để có giá vốn và giá nguyên vật liệu ngay.
  const filled = await db
    .prepare(
      `UPDATE po_receipt_lines SET unit_price = (SELECT pl.unit_price FROM po_lines pl WHERE pl.id = po_receipt_lines.po_line_id)
       WHERE unit_price IS NULL
         AND po_line_id IN (SELECT id FROM po_lines WHERE po_id = ? AND unit_price IS NOT NULL)
         AND receipt_id IN (SELECT id FROM po_receipts WHERE po_id = ? AND status = 'OK')`,
    )
    .bind(poId, poId)
    .run();
  if (filled.meta.changes) await reprice(db, (await db.prepare("SELECT id FROM po_receipts WHERE po_id = ? AND status = 'OK'").bind(poId).all<{ id: string }>()).results.map((r) => r.id));
  await syncLech(db, poId);
  // Dòng thiếu đã chốt theo số thực nhận thì coi như đủ: đơn đóng.
  const closed = new Set(
    (await db.prepare("SELECT po_line_id FROM po_lech WHERE po_id = ? AND status = 'XONG' AND resolution = 'CHOT'").bind(poId).all<{ po_line_id: string }>()).results.map((r) => r.po_line_id),
  );
  const full = lines.length > 0 && lines.every((l) => closed.has(l.id) || (got.get(l.id) ?? 0) >= l.qty - 1e-9);
  const status = full ? 'DU' : anyReceipt ? 'DANG_GIAO' : 'DAT';
  await db.prepare("UPDATE po_orders SET status = ?, updated_at = ? WHERE id = ? AND status <> 'HUY'").bind(status, nowIso(), poId).run();
}

/* ---------------- Hàng về lệch đơn mua (chị Hoa duyệt 04/11, migration 0220) ----------------
 * Kho ghi số thực nhận như thường. Dòng đặt nào nhận khác số đặt thì có một dòng po_lech chờ người phụ trách mua hàng chốt tiền
 * (hiện ở Phê duyệt và trong đơn mua, kèm chuông). Cách chốt ăn vào:
 *   công nợ (PO_PENDING_SQL): TINH, CHOT tính theo số thực nhận; còn lại theo số đặt
 *   tiền hàng trên chứng từ (lechBill): TANG, TRA tính tiền theo số đặt; NO_HANG tính theo số đặt dù nhận thiếu
 *   giá vốn nhập (reprice): TANG = phần dư giá 0, giá bình quân hạ
 * Điều chỉnh gắn vào lần nhận cuối của dòng đặt đó. Chỉ xét đơn có hàng nhận sau mốc tồn chung (kho_cfg ton_moc). */
export const LECH_DU = ['TINH', 'TANG', 'TRA'] as const;
export const LECH_THIEU = ['BU', 'CHOT', 'NO_HANG'] as const;
const LECH_TEN: Record<string, string> = {
  TINH: 'NCC tính tiền phần dư',
  TANG: 'NCC tặng phần dư',
  TRA: 'Trả lại phần dư',
  BU: 'NCC giao bù sau',
  CHOT: 'Chốt theo số thực nhận',
  NO_HANG: 'NCC nợ hàng',
};
const fmtQ = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',');

/** Người nhận chuông việc mua hàng: có quyền duyệt đơn (order.approve.normal), không phải CEO; không ai thì CEO. */
async function buyerIds(db: D1Database): Promise<string[]> {
  const q = (where: string) =>
    db
      .prepare(`SELECT DISTINCT u.id FROM users u WHERE u.status = 'ACTIVE' AND u.deleted_at IS NULL AND u.kind = 'HUMAN' AND ${where}`)
      .all<{ id: string }>()
      .then((r) => r.results.map((x) => x.id));
  const ids = await q("u.role <> 'CEO' AND EXISTS (SELECT 1 FROM user_permissions p WHERE p.user_id = u.id AND p.permission = 'order.approve.normal')");
  return ids.length ? ids : q("u.role = 'CEO'");
}
async function khoIds(db: D1Database): Promise<string[]> {
  return (
    await db
      .prepare(
        `SELECT DISTINCT u.id FROM users u JOIN user_permissions p ON p.user_id = u.id AND p.permission IN ('order.kho.process', 'sx.kiemke')
         WHERE u.status = 'ACTIVE' AND u.deleted_at IS NULL AND u.kind = 'HUMAN'`,
      )
      .all<{ id: string }>()
  ).results.map((x) => x.id);
}

/** Tạo / cập nhật / xóa dòng lệch của một đơn theo số thực nhận hiện tại. Dòng mới hoặc số lệch đổi thì về chờ chốt và báo chuông. */
async function syncLech(db: D1Database, poId: string) {
  const po = await db
    .prepare('SELECT o.no, o.status, s.name AS supplier FROM po_orders o JOIN suppliers s ON s.id = o.supplier_id WHERE o.id = ?')
    .bind(poId)
    .first<{ no: string; status: string; supplier: string }>();
  if (!po) return;
  const moc = (await db.prepare("SELECT v FROM kho_cfg WHERE k = 'ton_moc'").first<{ v: string }>())?.v ?? '';
  const recent = await db.prepare("SELECT 1 FROM po_receipts WHERE po_id = ? AND status = 'OK' AND receipt_date > ? LIMIT 1").bind(poId, moc).first();
  const lines = (
    await db
      .prepare(
        `SELECT l.id, l.item, i.name, l.qty,
                COALESCE((SELECT SUM(rl.qty) FROM po_receipt_lines rl JOIN po_receipts r ON r.id = rl.receipt_id WHERE rl.po_line_id = l.id AND r.status = 'OK'), 0) AS got
         FROM po_lines l JOIN kho_items i ON i.code = l.item WHERE l.po_id = ?`,
      )
      .bind(poId)
      .all<{ id: string; item: string; name: string; qty: number; got: number }>()
  ).results;
  const old = new Map(
    (await db.prepare('SELECT id, po_line_id, diff, status FROM po_lech WHERE po_id = ?').bind(poId).all<{ id: string; po_line_id: string; diff: number; status: string }>()).results.map((r) => [
      r.po_line_id,
      r,
    ]),
  );
  const now = nowIso();
  const st: D1PreparedStatement[] = [];
  const fresh: string[] = [];
  const keep = new Set<string>();
  for (const l of po.status === 'HUY' || !recent ? [] : lines) {
    const diff = round6(l.got - l.qty);
    if (Math.abs(diff) < 1e-9) continue;
    keep.add(l.id);
    const ex = old.get(l.id);
    if (ex && Math.abs(ex.diff - diff) < 1e-9) continue;
    if (ex)
      st.push(
        db
          .prepare("UPDATE po_lech SET ordered = ?, received = ?, diff = ?, status = 'CHO', resolution = NULL, resolved_by = NULL, resolved_at = NULL, updated_at = ? WHERE id = ?")
          .bind(l.qty, l.got, diff, now, ex.id),
      );
    else
      st.push(
        db
          .prepare('INSERT INTO po_lech (id, po_id, po_line_id, item, ordered, received, diff, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(newId(), poId, l.id, l.item, l.qty, l.got, diff, 'CHO', now, now),
      );
    fresh.push(`${l.name} đặt ${fmtQ(l.qty)}, nhận ${fmtQ(l.got)} (${diff > 0 ? 'dư' : 'thiếu'} ${fmtQ(Math.abs(diff))})`);
  }
  for (const [lineId, ex] of old) if (!keep.has(lineId)) st.push(db.prepare('DELETE FROM po_lech WHERE id = ?').bind(ex.id));
  if (st.length) await db.batch(st);
  if (fresh.length)
    await bellTo(db, await buyerIds(db), `Hàng về lệch đơn mua ${po.no} (${po.supplier}): ${fresh.join('; ')}. Cần chốt tiền ở Phê duyệt.`, 'page:pheduyet').catch(() => 0);
}

/** Điều chỉnh tiền hàng / giá vốn theo cách chốt, gắn vào dòng nhận cuối của mỗi dòng đặt có lệch đã chốt.
 *  bill = số lượng trừ khỏi số nhận khi tính tiền hàng; free = số lượng giá 0 khi tính giá vốn. */
async function lechBill(db: D1Database): Promise<Map<string, { bill: number; free: number }>> {
  const rows = (
    await db
      .prepare(
        `SELECT x.diff, x.resolution,
                (SELECT rl.id FROM po_receipt_lines rl JOIN po_receipts r ON r.id = rl.receipt_id
                 WHERE rl.po_line_id = x.po_line_id AND r.status = 'OK' ORDER BY r.receipt_date DESC, r.created_at DESC, rl.id DESC LIMIT 1) AS anchor
         FROM po_lech x WHERE x.status = 'XONG' AND x.resolution IN ('TANG', 'TRA', 'NO_HANG')`,
      )
      .all<{ diff: number; resolution: string; anchor: string | null }>()
  ).results;
  const m = new Map<string, { bill: number; free: number }>();
  for (const r of rows) if (r.anchor) m.set(r.anchor, { bill: r.diff, free: r.resolution === 'TANG' ? r.diff : 0 });
  return m;
}

purchasingRoutes.get('/orders', async (c) => {
  const money = showMoney(c);
  const onlyOpen = c.req.query('open') === '1';
  const orders = (
    await c.env.DB.prepare(
      `SELECT o.id, o.no, o.order_date, o.expected_date, o.supplier_id, s.name AS supplier_name, s.phone AS supplier_phone, o.note, o.status, o.created_at, o.updated_at, o.source,
              u.display_name AS created_by_name
       FROM po_orders o JOIN suppliers s ON s.id = o.supplier_id LEFT JOIN users u ON u.id = o.created_by
       ${onlyOpen ? "WHERE o.status IN ('DAT', 'DANG_GIAO')" : ''}
       ORDER BY o.order_date DESC, o.no DESC LIMIT 300`,
    ).all<Record<string, unknown>>()
  ).results;
  if (!orders.length) return ok(c, []);
  const ids = orders.map((o) => String(o.id));
  /* D1 nhận tối đa 100 tham số mỗi câu: hỏi theo từng nhóm 90 mã (11/12 phiếu thứ 101 làm trang Mua hàng lỗi 500) */
  const inIds = async (list: string[], sql: (ph: string) => string) => {
    const out: Array<Record<string, unknown>> = [];
    for (let i = 0; i < list.length; i += 90) {
      const part = list.slice(i, i + 90);
      out.push(...(await c.env.DB.prepare(sql(part.map(() => '?').join(','))).bind(...part).all<Record<string, unknown>>()).results);
    }
    return out;
  };
  const lines = await inIds(
    ids,
    (ph) => `SELECT l.id, l.po_id, l.item, i.name, i.unit, l.qty, l.note, l.unit_price FROM po_lines l JOIN kho_items i ON i.code = l.item
       WHERE l.po_id IN (${ph}) ORDER BY l.po_id, l.sort`,
  );
  const receipts = await inIds(ids, (ph) => `SELECT id, po_id, receipt_date, kho_doc_id, note, status FROM po_receipts WHERE po_id IN (${ph}) ORDER BY receipt_date, created_at`);
  const rIds = receipts.map((r) => String(r.id));
  const rl = await inIds(
    rIds,
    (ph) => `SELECT l.id, l.receipt_id, l.po_line_id, l.item, i.name, i.unit, l.qty, l.unit_price FROM po_receipt_lines l JOIN kho_items i ON i.code = l.item
           WHERE l.receipt_id IN (${ph})`,
  );
  const rlBy = new Map<string, Array<Record<string, unknown>>>();
  for (const l of rl) {
    const arr = rlBy.get(String(l.receipt_id)) ?? [];
    arr.push(money ? l : { id: l.id, receipt_id: l.receipt_id, po_line_id: l.po_line_id, item: l.item, name: l.name, unit: l.unit, qty: l.qty });
    rlBy.set(String(l.receipt_id), arr);
  }
  const rcBy = new Map<string, Array<Record<string, unknown>>>();
  for (const r of receipts) {
    const arr = rcBy.get(String(r.po_id)) ?? [];
    arr.push({ ...r, lines: rlBy.get(String(r.id)) ?? [] });
    rcBy.set(String(r.po_id), arr);
  }
  const lech = await inIds(ids, (ph) => `SELECT id, po_id, po_line_id, item, ordered, received, diff, status, resolution, note, resolved_at FROM po_lech WHERE po_id IN (${ph})`);
  const received = new Map<string, number>();
  for (const r of receipts) if (r.status === 'OK') for (const l of rlBy.get(String(r.id)) ?? []) if (l.po_line_id) received.set(String(l.po_line_id), (received.get(String(l.po_line_id)) ?? 0) + Number(l.qty));
  return ok(
    c,
    orders.map((o) => ({
      ...o,
      lines: lines
        .filter((l) => l.po_id === o.id)
        .map((l) => {
          const { unit_price, ...rest } = l;
          return { ...rest, ...(money ? { unit_price } : {}), received: round6(received.get(String(l.id)) ?? 0) };
        }),
      receipts: rcBy.get(String(o.id)) ?? [],
      lech: lech.filter((x) => x.po_id === o.id),
    })),
  );
});

purchasingRoutes.post('/orders', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const b = (await c.req.json().catch(() => ({}))) as { supplier_id?: unknown; order_date?: unknown; expected_date?: unknown; note?: unknown; lines?: unknown };
  if (!isDate(b.order_date)) throw badRequest('BAD_DATE', 'Chọn ngày đặt hàng');
  const expected = optDate(b.expected_date);
  const sup = await c.env.DB.prepare('SELECT id FROM suppliers WHERE id = ? AND active = 1').bind(String(b.supplier_id ?? '')).first();
  if (!sup) throw badRequest('BAD_SUPPLIER', 'Chọn nhà cung cấp');
  const lines = await checkLines(c.env.DB, b.lines);
  const id = newId();
  const now = nowIso();
  const gen = await nextNo(c.env.DB, 'po_orders', 'PM', b.order_date);
  let no = '';
  for (let a = 0; a < 4 && !no; a++) {
    const cand = gen.make(gen.base + a);
    try {
      await c.env.DB.prepare('INSERT INTO po_orders (id, no, order_date, expected_date, supplier_id, note, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, cand, b.order_date, expected, String(b.supplier_id), String(b.note ?? '').trim(), 'DAT', auth.user.id, now, now)
        .run();
      no = cand;
    } catch (e) {
      if (!String(e).includes('UNIQUE')) throw e;
    }
  }
  if (!no) throw conflict('NO_CLASH', 'Không cấp được số phiếu, thử lại');
  await c.env.DB.batch([
    ...lines.map((l, i) => c.env.DB.prepare('INSERT INTO po_lines (id, po_id, item, qty, note, sort, unit_price) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(newId(), id, l.item, l.qty, l.note, i, l.unit_price)),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_CREATED', entityType: 'PO', entityId: no, after: { lines: lines.length }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return ok(c, { id, no });
});

purchasingRoutes.put('/orders/:id', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const po = await c.env.DB.prepare('SELECT id, no, status FROM po_orders WHERE id = ?').bind(id).first<{ id: string; no: string; status: string }>();
  if (!po) throw notFound('Không tìm thấy phiếu mua');
  const got = (await c.env.DB.prepare("SELECT COUNT(*) AS n FROM po_receipts WHERE po_id = ? AND status = 'OK'").bind(id).first<{ n: number }>())?.n ?? 0;
  if (po.status === 'HUY' || got > 0) throw badRequest('LOCKED', 'Phiếu đã có lần nhận hàng nên không sửa dòng hàng được. Hủy lần nhận hoặc lập phiếu mới.');
  const b = (await c.req.json().catch(() => ({}))) as { supplier_id?: unknown; order_date?: unknown; expected_date?: unknown; note?: unknown; lines?: unknown };
  if (!isDate(b.order_date)) throw badRequest('BAD_DATE', 'Chọn ngày đặt hàng');
  const expected = optDate(b.expected_date);
  if (!(await c.env.DB.prepare('SELECT id FROM suppliers WHERE id = ?').bind(String(b.supplier_id ?? '')).first())) throw badRequest('BAD_SUPPLIER', 'Chọn nhà cung cấp');
  const lines = await checkLines(c.env.DB, b.lines);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE po_orders SET supplier_id = ?, order_date = ?, expected_date = ?, note = ?, updated_at = ? WHERE id = ?').bind(String(b.supplier_id), b.order_date, expected, String(b.note ?? '').trim(), nowIso(), id),
    c.env.DB.prepare('DELETE FROM po_lines WHERE po_id = ?').bind(id),
    ...lines.map((l, i) => c.env.DB.prepare('INSERT INTO po_lines (id, po_id, item, qty, note, sort, unit_price) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(newId(), id, l.item, l.qty, l.note, i, l.unit_price)),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_UPDATED', entityType: 'PO', entityId: po.no, after: { lines: lines.length }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return ok(c, { id });
});

purchasingRoutes.post('/orders/:id/cancel', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const po = await c.env.DB.prepare('SELECT no, status FROM po_orders WHERE id = ?').bind(id).first<{ no: string; status: string }>();
  if (!po) throw notFound('Không tìm thấy phiếu mua');
  const got = (await c.env.DB.prepare("SELECT COUNT(*) AS n FROM po_receipts WHERE po_id = ? AND status = 'OK'").bind(id).first<{ n: number }>())?.n ?? 0;
  if (got > 0) throw badRequest('HAS_RECEIPT', 'Phiếu đã có lần nhận hàng. Hủy các lần nhận trước.');
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE po_orders SET status = 'HUY', updated_at = ? WHERE id = ?").bind(nowIso(), id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_CANCELLED', entityType: 'PO', entityId: po.no, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return ok(c, { id });
});

/* ---------------- Hàng về lệch đơn: danh sách chờ chốt + chốt tiền ---------------- */

/** Danh sách dòng lệch (mặc định đang chờ chốt; ?all=1 lấy cả đã chốt). Đơn có hàng nhận sau mốc tồn mà chưa đối chiếu thì đối chiếu luôn. */
purchasingRoutes.get('/lech', async (c) => {
  needManage(c.get('auth'));
  const db = c.env.DB;
  const moc = (await db.prepare("SELECT v FROM kho_cfg WHERE k = 'ton_moc'").first<{ v: string }>())?.v ?? '';
  const todo = (
    await db
      .prepare(
        `SELECT DISTINCT o.id FROM po_orders o JOIN po_receipts r ON r.po_id = o.id AND r.status = 'OK' AND r.receipt_date > ?
         WHERE o.status <> 'HUY' AND r.receipt_date >= date('now', '-120 day')`,
      )
      .bind(moc)
      .all<{ id: string }>()
  ).results;
  for (const t of todo) await poStatus(db, t.id);
  const all = c.req.query('all') === '1';
  const rows = (
    await db
      .prepare(
        `SELECT x.*, o.no AS po_no, o.order_date, o.supplier_id, s.name AS supplier_name, i.name, i.unit, l.unit_price, u.display_name AS resolved_by_name,
                (SELECT MAX(r.receipt_date) FROM po_receipts r WHERE r.po_id = o.id AND r.status = 'OK') AS last_receipt,
                (SELECT d.no FROM po_receipts r JOIN kho_docs d ON d.id = r.kho_doc_id WHERE r.po_id = o.id AND r.status = 'OK' ORDER BY r.receipt_date DESC, r.created_at DESC LIMIT 1) AS kho_doc_no
         FROM po_lech x JOIN po_orders o ON o.id = x.po_id JOIN suppliers s ON s.id = o.supplier_id JOIN kho_items i ON i.code = x.item
         JOIN po_lines l ON l.id = x.po_line_id LEFT JOIN users u ON u.id = x.resolved_by
         ${all ? '' : "WHERE x.status = 'CHO'"} ORDER BY x.status, x.created_at DESC LIMIT 300`,
      )
      .all<Record<string, unknown>>()
  ).results;
  return ok(c, rows);
});

/** Người phụ trách mua hàng chốt tiền phần lệch: chọn cách xử lý + ghi chú. Đơn đã có chứng từ thì hủy chứng từ trước rồi chốt lại. */
purchasingRoutes.post('/lech/:id/resolve', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const db = c.env.DB;
  const x = await db
    .prepare(
      `SELECT x.id, x.po_id, x.item, x.diff, x.status, x.resolution, o.no, s.name AS supplier, i.name, i.unit
       FROM po_lech x JOIN po_orders o ON o.id = x.po_id JOIN suppliers s ON s.id = o.supplier_id JOIN kho_items i ON i.code = x.item WHERE x.id = ?`,
    )
    .bind(c.req.param('id'))
    .first<{ id: string; po_id: string; item: string; diff: number; status: string; resolution: string | null; no: string; supplier: string; name: string; unit: string }>();
  if (!x) throw notFound('Không tìm thấy dòng hàng lệch');
  const b = (await c.req.json().catch(() => ({}))) as { resolution?: unknown; note?: unknown };
  const res = String(b.resolution ?? '');
  const okSet: readonly string[] = x.diff > 0 ? LECH_DU : LECH_THIEU;
  if (!okSet.includes(res)) throw badRequest('BAD_RESOLUTION', x.diff > 0 ? 'Chọn một cách xử lý phần dư' : 'Chọn một cách xử lý phần thiếu');
  const inv = await db
    .prepare(
      `SELECT v.invoice_no FROM po_invoices v, json_each(v.receipt_ids) j JOIN po_receipts r ON r.id = j.value
       WHERE r.po_id = ? AND v.status = 'OK' AND r.status = 'OK' LIMIT 1`,
    )
    .bind(x.po_id)
    .first<{ invoice_no: string }>();
  if (inv && x.status === 'XONG' && x.resolution !== res)
    throw badRequest('INVOICED', `Đơn đã có chứng từ ${inv.invoice_no || '(chưa có số)'} tính theo cách chốt cũ. Hủy chứng từ trước rồi chốt lại.`);
  const note = String(b.note ?? '').trim().slice(0, 500);
  const now = nowIso();
  await db.batch([
    db.prepare("UPDATE po_lech SET status = 'XONG', resolution = ?, note = ?, resolved_by = ?, resolved_at = ?, updated_at = ? WHERE id = ?").bind(res, note, auth.user.id, now, now, x.id),
    auditStatement(db, { actorId: auth.user.id, action: 'PO_LECH_RESOLVED', entityType: 'PO', entityId: x.no, after: { item: x.item, diff: x.diff, resolution: res, note }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  await reprice(db, (await db.prepare("SELECT id FROM po_receipts WHERE po_id = ? AND status = 'OK'").bind(x.po_id).all<{ id: string }>()).results.map((r) => r.id));
  await poStatus(db, x.po_id);
  const warnings: string[] = [];
  if (inv) warnings.push(`Đơn đã có chứng từ ${inv.invoice_no || '(chưa có số)'}: kiểm lại tiền hàng trên chứng từ có khớp cách chốt này không.`);
  if (res === 'TRA') {
    const n = await bellTo(db, await khoIds(db), `Trả lại ${x.supplier} ${fmtQ(x.diff)} ${x.unit} ${x.name} (dư so với đơn mua ${x.no}): lập phiếu xuất trả khi giao lại cho nhà cung cấp.`, 'page:sx_kho').catch(() => 0);
    warnings.push(n ? 'Đã báo kho lập phiếu xuất trả phần dư.' : 'Chưa có người kho nào nhận được chuông: nhắn kho lập phiếu xuất trả phần dư.');
  }
  return ok(c, { id: x.id, resolution: res, label: LECH_TEN[res], warnings });
});

/* ---------------- Nhận hàng (kho báo thực nhận) ---------------- */

purchasingRoutes.post('/orders/:id/receipts', async (c) => {
  const auth = c.get('auth');
  if (!canReceive(auth)) throw forbidden('Bạn chưa có quyền ghi nhận hàng về kho');
  const b = (await c.req.json().catch(() => ({}))) as { receipt_date?: unknown; note?: unknown; lines?: unknown; noi?: unknown };
  return ok(c, await receive(c, c.req.param('id'), b));
});

/** Ghi một lần nhận hàng cho phiếu mua: lập phiếu nhập kho PN, cộng tồn, gắn dòng nhận vào dòng đặt. */
async function receive(c: Context<AppEnv>, id: string, b: { receipt_date?: unknown; note?: unknown; lines?: unknown; noi?: unknown }) {
  const auth = c.get('auth');
  const po = await c.env.DB.prepare(
    `SELECT o.id, o.no, o.status, s.name AS supplier FROM po_orders o JOIN suppliers s ON s.id = o.supplier_id WHERE o.id = ?`,
  ).bind(id).first<{ id: string; no: string; status: string; supplier: string }>();
  if (!po) throw notFound('Không tìm thấy phiếu mua');
  if (po.status === 'HUY') throw badRequest('CANCELLED', 'Phiếu mua này đã hủy');
  if (!isDate(b.receipt_date)) throw badRequest('BAD_DATE', 'Chọn ngày nhận hàng');
  const lines = (await checkLines(c.env.DB, b.lines)) as Array<{ item: string; qty: number; note: string; po_line_id?: string | null }>;
  const poLines = new Map((await c.env.DB.prepare('SELECT id, item FROM po_lines WHERE po_id = ?').bind(id).all<{ id: string; item: string }>()).results.map((l) => [l.id, l.item]));
  (b.lines as Array<{ po_line_id?: unknown }>).forEach((l, i) => {
    let pl = l.po_line_id ? String(l.po_line_id) : null;
    if (pl && poLines.get(pl) !== lines[i].item) throw badRequest('BAD_LINE', 'Dòng nhận hàng không khớp dòng đặt hàng');
    // Không chỉ rõ dòng đặt thì gắn vào dòng đặt đầu tiên cùng mã hàng.
    if (!pl) pl = [...poLines].find(([, item]) => item === lines[i].item)?.[0] ?? null;
    lines[i].po_line_id = pl;
  });
  const now = nowIso();
  const date = b.receipt_date;
  const gen = await nextNo(c.env.DB, 'kho_docs', 'PN', date, "AND type = 'PN'");
  let docId = 0;
  let docNo = '';
  for (let a = 0; a < 4 && !docId; a++) {
    const cand = gen.make(gen.base + a);
    try {
      await c.env.DB.prepare(
        `INSERT INTO kho_docs (no, type, doc_date, partner, ref_no, ref_qty, note, extra, status, created_by, created_at)
         VALUES (?, 'PN', ?, ?, ?, NULL, ?, '{}', 'OK', ?, ?)`,
      ).bind(cand, date, po.supplier, po.no, String(b.note ?? '').trim(), auth.user.id, now).run();
      docId = (await c.env.DB.prepare('SELECT id FROM kho_docs WHERE no = ?').bind(cand).first<{ id: number }>())?.id ?? 0;
      docNo = cand;
    } catch (e) {
      if (!String(e).includes('UNIQUE')) throw e;
    }
  }
  if (!docId) throw conflict('NO_CLASH', 'Không cấp được số phiếu nhập kho, thử lại');
  const rid = newId();
  // Công cụ dụng cụ / tài sản cố định (lớp kho CCDC) không nằm trong tồn kho (chị Hoa duyệt 28/10): phiếu nhập vẫn ghi để có giá,
  // nhưng xuất dùng ngay trong cùng phiếu, giá trị theo dõi ở sổ Tài sản & CCDC (hub/src/taisan.js).
  const codes = [...new Set(lines.map((l) => l.item))];
  const ccdc = new Set(
    (await c.env.DB.prepare(`SELECT code FROM kho_items WHERE cls = 'CCDC' AND code IN (${codes.map(() => '?').join(',')})`).bind(...codes).all<{ code: string }>()).results.map((r) => r.code),
  );
  await c.env.DB.prepare('INSERT INTO po_receipts (id, po_id, receipt_date, kho_doc_id, note, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(rid, id, date, docId, String(b.note ?? '').trim(), 'OK', auth.user.id, now).run();
  for (const l of lines) {
    await c.env.DB.prepare("INSERT INTO kho_moves (doc_id, item, qty, std_qty, price, role, note) VALUES (?, ?, ?, NULL, NULL, 'IN', ?)")
      .bind(docId, l.item, l.qty, `Mua hàng ${po.no}`).run();
    const mvId = (await c.env.DB.prepare('SELECT id FROM kho_moves WHERE doc_id = ? AND item = ? ORDER BY id DESC LIMIT 1').bind(docId, l.item).first<{ id: number }>())?.id ?? null;
    await c.env.DB.prepare('INSERT INTO po_receipt_lines (id, receipt_id, po_line_id, item, qty, unit_price, kho_move_id) VALUES (?, ?, ?, ?, ?, NULL, ?)')
      .bind(newId(), rid, l.po_line_id ?? null, l.item, l.qty, mvId).run();
    if (ccdc.has(l.item))
      await c.env.DB.prepare("INSERT INTO kho_moves (doc_id, item, qty, std_qty, price, role, note) VALUES (?, ?, ?, NULL, NULL, 'OUT', ?)")
        .bind(docId, l.item, -l.qty, 'Xuất dùng ngay: tài sản / công cụ, theo dõi ở sổ Tài sản & CCDC').run();
  }
  // Tài sản / công cụ vào Thiết bị – đồ dùng của HCNS ở nơi kho chọn (chị Hoa duyệt 02/12/2026): một món một bản ghi với sổ Tài sản.
  const ccLines = lines.filter((l) => ccdc.has(l.item));
  if (ccLines.length)
    await ddTuNhanHang(c.env.DB, { rid, po_no: po.no, date, noi: b.noi, by_id: auth.user.id, by_name: auth.user.display_name, lines: ccLines });
  await poStatus(c.env.DB, id);
  await repriceVatForReceipts(c.env.DB, [rid]);
  await auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_RECEIVED', entityType: 'PO', entityId: po.no, after: { receipt: rid, kho_doc: docNo, lines: lines.length }, requestId: c.get('requestId'), ip: ipOf(c) }).run();
  return { id: rid, kho_doc_no: docNo };
}

/** Hàng về không có phiếu đặt (ví dụ vỏ can): kho ghi phiếu nhập kho như thường, web tự tạo một phiếu mua (source = KHO)
 *  để Thảo nhập giá sau và kế toán theo dõi công nợ. Nhà cung cấp chưa có thì tự thêm theo tên kho gõ (không có công nợ đầu kỳ).
 *  Trả về phiếu mua để phiếu nhập kho gắn vào như khi chọn phiếu mua có sẵn. */
export async function autoPoForReceipt(
  c: Context<AppEnv>,
  supplierName: string,
  date: string,
  lines: Array<{ item: string; qty: number; price: number | null }>,
  note: string,
): Promise<{ id: string; no: string; status: string }> {
  const auth = c.get('auth');
  const now = nowIso();
  const name = supplierName.trim();
  const had = await c.env.DB.prepare('SELECT id FROM suppliers WHERE name = ?').bind(name).first<{ id: string }>();
  const supId = had?.id ?? newId();
  if (!had)
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO suppliers (id, name, phone, note, opening_debt, opening_date, active, created_at, updated_at) VALUES (?, ?, '', ?, 0, NULL, 1, ?, ?)").bind(supId, name, 'Kho thêm khi nhận hàng', now, now),
      auditStatement(c.env.DB, { actorId: auth.user.id, action: 'SUPPLIER_CREATED', entityType: 'SUPPLIER', entityId: supId, after: { name, by: 'kho' }, requestId: c.get('requestId'), ip: ipOf(c) }),
    ]);
  const id = newId();
  const gen = await nextNo(c.env.DB, 'po_orders', 'PM', date);
  let no = '';
  for (let a = 0; a < 4 && !no; a++) {
    const cand = gen.make(gen.base + a);
    try {
      await c.env.DB.prepare("INSERT INTO po_orders (id, no, order_date, expected_date, supplier_id, note, status, created_by, created_at, updated_at, source) VALUES (?, ?, ?, NULL, ?, ?, 'DAT', ?, ?, ?, 'KHO')")
        .bind(id, cand, date, supId, ('Tự tạo khi kho nhận hàng. ' + note).trim(), auth.user.id, now, now)
        .run();
      no = cand;
    } catch (e) {
      if (!String(e).includes('UNIQUE')) throw e;
    }
  }
  if (!no) throw conflict('NO_CLASH', 'Không cấp được số phiếu mua, thử lại');
  await c.env.DB.batch([
    ...lines.map((l, i) => c.env.DB.prepare('INSERT INTO po_lines (id, po_id, item, qty, note, sort, unit_price) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(newId(), id, l.item, l.qty, '', i, l.price)),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_CREATED', entityType: 'PO', entityId: no, after: { lines: lines.length, source: 'KHO' }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return { id, no, status: 'DAT' };
}

/** Thảo / kế toán nhập giá cho phiếu mua sau khi hàng đã về (dùng cho phiếu tự tạo khi nhận hàng, hoặc phiếu đặt chưa có giá).
 *  Giá đi vào dòng đặt và các dòng nhận hàng chưa có giá (giá vốn nhập kho tính lại). */
purchasingRoutes.put('/orders/:id/prices', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const po = await c.env.DB.prepare('SELECT no, status FROM po_orders WHERE id = ?').bind(id).first<{ no: string; status: string }>();
  if (!po) throw notFound('Không tìm thấy phiếu mua');
  if (po.status === 'HUY') throw badRequest('CANCELLED', 'Phiếu mua này đã hủy');
  const b = (await c.req.json().catch(() => ({}))) as { prices?: Record<string, unknown> };
  const lines = (await c.env.DB.prepare('SELECT id FROM po_lines WHERE po_id = ?').bind(id).all<{ id: string }>()).results.map((l) => l.id);
  const set: Array<[string, number]> = [];
  for (const [lid, v] of Object.entries(b.prices ?? {})) {
    if (!lines.includes(lid)) throw badRequest('BAD_LINE', 'Dòng hàng không thuộc phiếu này');
    const n = Number(v);
    if (v === '' || v == null || !Number.isFinite(n) || n < 0) throw badRequest('BAD_PRICE', 'Giá phải là số từ 0 trở lên');
    set.push([lid, n]);
  }
  if (!set.length) throw badRequest('NO_PRICE', 'Chưa nhập giá dòng nào');
  await c.env.DB.batch([
    ...set.map(([lid, n]) => c.env.DB.prepare('UPDATE po_lines SET unit_price = ? WHERE id = ?').bind(n, lid)),
    ...set.map(([lid, n]) => c.env.DB.prepare('UPDATE po_receipt_lines SET unit_price = ? WHERE po_line_id = ? AND unit_price IS NULL').bind(n, lid)),
    c.env.DB.prepare('UPDATE po_orders SET updated_at = ? WHERE id = ?').bind(nowIso(), id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_PRICE_SET', entityType: 'PO', entityId: po.no, after: { lines: set.length }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  const rids = (await c.env.DB.prepare("SELECT id FROM po_receipts WHERE po_id = ? AND status = 'OK'").bind(id).all<{ id: string }>()).results.map((r) => r.id);
  await reprice(c.env.DB, rids);
  return ok(c, { id, lines: set.length });
});

purchasingRoutes.post('/receipts/:id/cancel', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const r = await c.env.DB.prepare('SELECT id, po_id, kho_doc_id, status FROM po_receipts WHERE id = ?').bind(id).first<{ id: string; po_id: string; kho_doc_id: number | null; status: string }>();
  if (!r) throw notFound('Không tìm thấy lần nhận hàng');
  if (r.status !== 'OK') throw badRequest('ALREADY', 'Lần nhận này đã hủy rồi');
  const inv = await c.env.DB.prepare("SELECT invoice_no FROM po_invoices WHERE status = 'OK' AND receipt_ids LIKE ?").bind(`%"${id}"%`).first<{ invoice_no: string }>();
  if (inv) throw badRequest('INVOICED', `Lần nhận này đã nằm trong hóa đơn ${inv.invoice_no || '(chưa có số)'}. Hủy hóa đơn trước.`);
  const b = (await c.req.json().catch(() => ({}))) as { reason?: unknown };
  const reason = String(b.reason ?? 'Hủy lần nhận hàng').trim();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE po_receipts SET status = 'HUY' WHERE id = ?").bind(id),
    c.env.DB.prepare("DELETE FROM dd_move WHERE ref = ? AND kind = 'mua'").bind('PMR:' + id),
    ...(r.kho_doc_id
      ? [c.env.DB.prepare("UPDATE kho_docs SET status = 'HUY', cancelled_by = ?, cancelled_at = ?, cancel_reason = ? WHERE id = ? AND status = 'OK'").bind(auth.user.id, nowIso(), reason, r.kho_doc_id)]
      : []),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_RECEIPT_CANCELLED', entityType: 'PO', entityId: r.po_id, reason, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  await poStatus(c.env.DB, r.po_id);
  await repriceVatForReceipts(c.env.DB, [id]);
  return ok(c, { id });
});

/* ---------------- Giá, hóa đơn, phiếu chi (chỉ trang quản trị) ---------------- */

/** Tính lại giá vốn nhập của các dòng nhận hàng: giá lúc giao + phí phát sinh trên hóa đơn chia theo giá trị dòng. */
/* Thuế VAT mua vào (chị Hoa 18/12/2026): hóa đơn VAT (chỉ phần thuế) của một nhà cung cấp trong tháng
   chia đều cho tổng số lượng nhập kho của nhà cung cấp đó trong cùng tháng, cộng vào giá vốn từng đơn vị.
   Số lượng nhập = mọi phiếu nhập kho (PN) trong tháng ghi tên nhà cung cấp đó hoặc gắn phiếu mua của nhà cung cấp đó
   (chị Hoa 18/12: Trường Thịnh T10 = 67.505 vỏ, có phiếu nhập không gắn phiếu mua).
   Phần thuế đã cộng ghi ở kho_docs.extra.vat_unit để tính lại không cộng chồng. */
const vatName = (s: unknown) => String(s ?? '').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g, ' ').trim();
async function vatDocs(db: D1Database, supplierId: string, ym: string): Promise<Array<{ id: number; extra: string; qty: number }>> {
  const sup = await db.prepare('SELECT name FROM suppliers WHERE id = ?').bind(supplierId).first<{ name: string }>();
  const nm = vatName(sup?.name);
  const linked = new Set(
    (await db.prepare("SELECT r.kho_doc_id AS id FROM po_receipts r JOIN po_orders o ON o.id = r.po_id WHERE r.status = 'OK' AND o.supplier_id = ? AND r.kho_doc_id IS NOT NULL").bind(supplierId).all<{ id: number }>()).results.map((r) => r.id),
  );
  const docs = (
    await db.prepare(
      `SELECT d.id, d.partner, d.extra, COALESCE((SELECT SUM(m.qty) FROM kho_moves m WHERE m.doc_id = d.id AND m.qty > 0), 0) AS qty
       FROM kho_docs d WHERE d.type = 'PN' AND d.status = 'OK' AND substr(d.doc_date, 1, 7) = ?`,
    ).bind(ym).all<{ id: number; partner: string; extra: string; qty: number }>()
  ).results;
  return docs.filter((d) => linked.has(d.id) || (nm && vatName(d.partner) === nm));
}
export async function vatPerUnit(db: D1Database, supplierId: string, ym: string): Promise<{ vat: number; qty: number; per: number }> {
  const v = await db.prepare("SELECT COALESCE(SUM(vat_amount), 0) AS t FROM po_invoices WHERE doc_type = 'VAT' AND status = 'OK' AND supplier_id = ? AND substr(invoice_date, 1, 7) = ?").bind(supplierId, ym).first<{ t: number }>();
  const vat = v?.t ?? 0;
  const qty = (await vatDocs(db, supplierId, ym)).reduce((t, d) => t + d.qty, 0);
  return { vat, qty, per: vat > 0 && qty > 0 ? vat / qty : 0 };
}
const vatOf = (extra: string | null | undefined) => {
  try {
    return Number((JSON.parse(extra || '{}') as { vat_unit?: unknown }).vat_unit) || 0;
  } catch {
    return 0;
  }
};
/** Chia lại thuế VAT mua vào của nhà cung cấp trong tháng vào giá nhập từng phiếu nhập kho. */
export async function repriceVatMonth(db: D1Database, supplierId: string, ym: string) {
  if (!supplierId || !/^\d{4}-\d{2}$/.test(ym)) return;
  const docs = await vatDocs(db, supplierId, ym);
  const vat = await db.prepare("SELECT COALESCE(SUM(vat_amount), 0) AS t FROM po_invoices WHERE doc_type = 'VAT' AND status = 'OK' AND supplier_id = ? AND substr(invoice_date, 1, 7) = ?").bind(supplierId, ym).first<{ t: number }>();
  const qty = docs.reduce((t, d) => t + d.qty, 0);
  const per = (vat?.t ?? 0) > 0 && qty > 0 ? round6((vat?.t ?? 0) / qty) : 0;
  for (const d of docs) {
    const old = vatOf(d.extra);
    if (Math.abs(old - per) < 1e-9) continue;
    let ex: Record<string, unknown> = {};
    try {
      ex = JSON.parse(d.extra || '{}');
    } catch {
      ex = {};
    }
    if (per) ex.vat_unit = per;
    else delete ex.vat_unit;
    await db.batch([
      db.prepare('UPDATE kho_moves SET price = ROUND(price - ? + ?, 6) WHERE doc_id = ? AND qty > 0 AND price IS NOT NULL').bind(old, per, d.id),
      db.prepare('UPDATE kho_docs SET extra = ? WHERE id = ?').bind(JSON.stringify(ex), d.id),
    ]);
  }
}
/** Các nhà cung cấp có hóa đơn VAT trong tháng mà phiếu nhập kho này thuộc về (theo tên hoặc phiếu mua gắn kèm). */
export async function repriceVatForDocs(db: D1Database, docIds: number[]) {
  const ids = docIds.filter((x) => x != null);
  if (!ids.length) return;
  const docs = (await db.prepare(`SELECT id, partner, doc_date FROM kho_docs WHERE type = 'PN' AND id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<{ id: number; partner: string; doc_date: string }>()).results;
  const done = new Set<string>();
  for (const d of docs) {
    const ym = d.doc_date.slice(0, 7);
    const sups = (await db.prepare("SELECT DISTINCT v.supplier_id AS s, s.name FROM po_invoices v JOIN suppliers s ON s.id = v.supplier_id WHERE v.doc_type = 'VAT' AND v.status = 'OK' AND substr(v.invoice_date, 1, 7) = ?").bind(ym).all<{ s: string; name: string }>()).results;
    const linked = new Set((await db.prepare('SELECT o.supplier_id AS s FROM po_receipts r JOIN po_orders o ON o.id = r.po_id WHERE r.kho_doc_id = ?').bind(d.id).all<{ s: string }>()).results.map((r) => r.s));
    for (const x of sups) {
      if (!(linked.has(x.s) || vatName(x.name) === vatName(d.partner)) || done.has(x.s + ym)) continue;
      done.add(x.s + ym);
      await repriceVatMonth(db, x.s, ym);
    }
  }
}
/** Sau khi thêm / hủy lần nhận hàng của phiếu mua. */
export async function repriceVatForReceipts(db: D1Database, receiptIds: string[]) {
  if (!receiptIds.length) return;
  const ks = (await db.prepare(`SELECT DISTINCT o.supplier_id AS s, substr(r.receipt_date, 1, 7) AS m FROM po_receipts r JOIN po_orders o ON o.id = r.po_id WHERE r.id IN (${receiptIds.map(() => '?').join(',')})`).bind(...receiptIds).all<{ s: string; m: string }>()).results;
  for (const k of ks) await repriceVatMonth(db, k.s, k.m);
}

async function reprice(db: D1Database, receiptIds: string[]) {
  const adj = await lechBill(db);
  const paidQty = (l: { id: string; qty: number }) => Math.max(0, l.qty - (adj.get(l.id)?.free ?? 0));
  for (const rid of receiptIds) {
    const lines = (await db.prepare('SELECT id, qty, unit_price, kho_move_id FROM po_receipt_lines WHERE receipt_id = ?').bind(rid).all<{ id: string; qty: number; unit_price: number | null; kho_move_id: number | null }>()).results;
    const inv = await db.prepare("SELECT id, receipt_ids, freight, handling, other, vat_amount, vat_in_cost FROM po_invoices WHERE status = 'OK' AND receipt_ids LIKE ?").bind(`%"${rid}"%`).first<{ id: string; receipt_ids: string; freight: number; handling: number; other: number; vat_amount: number; vat_in_cost: number }>();
    let extra = 0;
    let base = 0;
    const kd = await db.prepare('SELECT d.extra FROM po_receipts r JOIN kho_docs d ON d.id = r.kho_doc_id WHERE r.id = ?').bind(rid).first<{ extra: string }>();
    const vatUnit = vatOf(kd?.extra);
    if (inv) {
      extra = inv.freight + inv.handling + inv.other + (inv.vat_in_cost ? inv.vat_amount : 0);
      const ids = (JSON.parse(inv.receipt_ids) as string[]).filter(Boolean);
      if (ids.length) {
        const all = (await db.prepare(`SELECT id, qty, unit_price FROM po_receipt_lines WHERE receipt_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<{ id: string; qty: number; unit_price: number | null }>()).results;
        base = all.reduce((s, l) => s + (l.unit_price != null ? paidQty(l) * l.unit_price : 0), 0);
      }
    }
    for (const l of lines) {
      if (!l.kho_move_id) continue;
      if (l.unit_price == null) {
        await db.prepare('UPDATE kho_moves SET price = NULL WHERE id = ?').bind(l.kho_move_id).run();
        continue;
      }
      // Hàng NCC tặng (po_lech TANG) vào kho giá 0: giá vốn của lần nhận = tiền phải trả / số thực nhận.
      const pay = paidQty(l) * l.unit_price;
      const alloc = base > 0 ? (extra * pay) / base : 0;
      await db.prepare('UPDATE kho_moves SET price = ? WHERE id = ?').bind(round6((pay + alloc) / l.qty + vatUnit), l.kho_move_id).run();
    }
  }
}

purchasingRoutes.put('/receipt-lines/:id/price', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const b = (await c.req.json().catch(() => ({}))) as { unit_price?: unknown };
  const price = b.unit_price === null || b.unit_price === '' ? null : Number(b.unit_price);
  if (price !== null && (!Number.isFinite(price) || price < 0)) throw badRequest('BAD_PRICE', 'Giá không hợp lệ');
  const l = await c.env.DB.prepare('SELECT l.receipt_id, r.status FROM po_receipt_lines l JOIN po_receipts r ON r.id = l.receipt_id WHERE l.id = ?').bind(id).first<{ receipt_id: string; status: string }>();
  if (!l) throw notFound('Không tìm thấy dòng nhận hàng');
  if (l.status !== 'OK') throw badRequest('CANCELLED', 'Lần nhận này đã hủy');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE po_receipt_lines SET unit_price = ? WHERE id = ?').bind(price, id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_PRICE_SET', entityType: 'PO_RECEIPT_LINE', entityId: id, after: { unit_price: price }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  // Hóa đơn chứa lần nhận này cũng phải tính lại tiền hàng; đơn giản nhất là cập nhật lại giá vốn của cả hóa đơn.
  const inv = await c.env.DB.prepare("SELECT receipt_ids FROM po_invoices WHERE status = 'OK' AND receipt_ids LIKE ?").bind(`%"${l.receipt_id}"%`).first<{ receipt_ids: string }>();
  await reprice(c.env.DB, inv ? (JSON.parse(inv.receipt_ids) as string[]) : [l.receipt_id]);
  return ok(c, { id });
});

purchasingRoutes.get('/invoices', async (c) => {
  needManage(c.get('auth'));
  const rows = (
    await c.env.DB.prepare(
      `SELECT v.*, s.name AS supplier_name,
              (SELECT COUNT(*) FROM po_files f WHERE f.invoice_id = v.id) AS file_count,
              COALESCE((SELECT SUM(p.amount) FROM po_payments p WHERE p.invoice_id = v.id AND p.status = 'OK'), 0) AS paid
       FROM po_invoices v JOIN suppliers s ON s.id = v.supplier_id ORDER BY v.invoice_date DESC, v.created_at DESC LIMIT 300`,
    ).all<Record<string, unknown>>()
  ).results;
  return ok(c, rows.map((r) => ({ ...r, receipt_ids: JSON.parse(String(r.receipt_ids || '[]')) })));
});

purchasingRoutes.post('/invoices', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isDate(b.invoice_date)) throw badRequest('BAD_DATE', 'Chọn ngày hóa đơn');
  const sup = await c.env.DB.prepare('SELECT id FROM suppliers WHERE id = ?').bind(String(b.supplier_id ?? '')).first();
  if (!sup) throw badRequest('BAD_SUPPLIER', 'Chọn nhà cung cấp');
  const receiptIds = [...new Set((Array.isArray(b.receipt_ids) ? b.receipt_ids : []).map((x) => String(x)))].filter(Boolean);
  // Hóa đơn / phiếu giao luôn gắn vào lần nhận hàng của một phiếu mua (không còn chứng từ lơ lửng).
  if (!receiptIds.length) throw badRequest('NEED_RECEIPT', 'Hóa đơn phải gắn vào lần nhận hàng của một phiếu mua. Nhận hàng vào kho trước, rồi ghi hóa đơn ngay trong phiếu mua đó.');
  let goods = int(b.goods_amount);
  const warnings: string[] = [];
  if (receiptIds.length) {
    const ph = receiptIds.map(() => '?').join(',');
    const rs = (await c.env.DB.prepare(`SELECT r.id, o.supplier_id, r.status FROM po_receipts r JOIN po_orders o ON o.id = r.po_id WHERE r.id IN (${ph})`).bind(...receiptIds).all<{ id: string; supplier_id: string; status: string }>()).results;
    if (rs.length !== receiptIds.length || rs.some((r) => r.status !== 'OK' || r.supplier_id !== String(b.supplier_id))) throw badRequest('BAD_RECEIPT', 'Có lần nhận hàng không đúng nhà cung cấp hoặc đã hủy');
    for (const rid of receiptIds) {
      if (await c.env.DB.prepare("SELECT id FROM po_invoices WHERE status = 'OK' AND receipt_ids LIKE ?").bind(`%"${rid}"%`).first()) throw badRequest('IN_INVOICE', 'Có lần nhận hàng đã nằm trong hóa đơn khác');
    }
    // Giá từng dòng nhập ngay lúc ghi chứng từ: { [mã dòng nhận hàng]: đơn giá }.
    const prices = (b.prices && typeof b.prices === 'object' ? b.prices : {}) as Record<string, unknown>;
    const own = new Set(
      (await c.env.DB.prepare(`SELECT id FROM po_receipt_lines WHERE receipt_id IN (${ph})`).bind(...receiptIds).all<{ id: string }>()).results.map((r) => r.id),
    );
    for (const [lineId, v] of Object.entries(prices)) {
      if (!own.has(lineId)) throw badRequest('BAD_LINE', 'Có dòng giá không thuộc các lần nhận hàng đã chọn');
      const price = v === null || v === '' ? null : Number(v);
      if (price !== null && (!Number.isFinite(price) || price < 0)) throw badRequest('BAD_PRICE', 'Có giá không hợp lệ');
      await c.env.DB.prepare('UPDATE po_receipt_lines SET unit_price = ? WHERE id = ?').bind(price, lineId).run();
    }
    const lines = (
      await c.env.DB.prepare(
        `SELECT l.id, l.qty, l.unit_price, pl.unit_price AS po_price, i.name FROM po_receipt_lines l LEFT JOIN po_lines pl ON pl.id = l.po_line_id JOIN kho_items i ON i.code = l.item
         WHERE l.receipt_id IN (${ph})`,
      ).bind(...receiptIds).all<{ id: string; qty: number; unit_price: number | null; po_price: number | null; name: string }>()
    ).results;
    if (lines.some((l) => l.unit_price == null)) throw badRequest('NO_PRICE', 'Còn dòng hàng chưa có giá. Nhập giá từng dòng rồi ghi chứng từ.');
    // Hàng lệch đơn đã chốt: tặng / trả lại / NCC nợ hàng thì tiền hàng tính theo số đặt, không theo số nhận.
    const adj = await lechBill(c.env.DB);
    const billQty = (l: { id: string; qty: number }) => Math.max(0, l.qty - (adj.get(l.id)?.bill ?? 0));
    goods = Math.round(lines.reduce((s, l) => s + billQty(l) * (l.unit_price as number), 0));
    // Chứng từ khác số đã chốt (giá khác giá đơn mua) thì báo lệch để kế toán kiểm.
    const expect = Math.round(lines.reduce((s, l) => s + billQty(l) * (l.po_price ?? (l.unit_price as number)), 0));
    if (goods !== expect) warnings.push(`Tiền hàng trên chứng từ ${goods.toLocaleString('vi-VN')} đ khác số đã chốt theo đơn mua ${expect.toLocaleString('vi-VN')} đ (giá khác giá đặt). Kiểm lại với nhà cung cấp.`);
    for (const l of lines) if (l.po_price != null && l.unit_price !== l.po_price) warnings.push(`${l.name}: giá chứng từ ${Number(l.unit_price).toLocaleString('vi-VN')} đ, giá đơn mua ${l.po_price.toLocaleString('vi-VN')} đ.`);
    const cho = await c.env.DB.prepare(
      `SELECT COUNT(*) AS n FROM po_lech x WHERE x.status = 'CHO' AND x.po_id IN (SELECT po_id FROM po_receipts WHERE id IN (${ph}))`,
    ).bind(...receiptIds).first<{ n: number }>();
    if (cho?.n) warnings.push('Đơn mua này còn hàng về lệch đơn chưa chốt tiền (ở Phê duyệt). Chứng từ đang tính theo số thực nhận.');
  }
  // Dòng hàng nhập tay (chứng từ chưa gắn lần nhận hàng của kho, hoặc hàng ngoài phiếu): mã, số lượng, đơn giá.
  const manualIn = Array.isArray(b.manual_lines) ? (b.manual_lines as Array<Record<string, unknown>>) : [];
  const manual = manualIn.length ? await checkLines(c.env.DB, manualIn.map((l) => ({ item: l.item, qty: l.qty, unit_price: l.unit_price }))) : [];
  if (manual.some((l) => l.unit_price == null)) throw badRequest('NO_PRICE', 'Có dòng hàng chưa nhập giá');
  if (manual.length) goods = (receiptIds.length ? goods : 0) + Math.round(manual.reduce((t, l) => t + l.qty * (l.unit_price as number), 0));
  const vat = int(b.vat_amount);
  const freight = int(b.freight);
  const handling = int(b.handling);
  const other = int(b.other);
  const total = goods + vat + freight + handling + other;
  if (total <= 0) throw badRequest('NO_AMOUNT', 'Hóa đơn chưa có số tiền');
  const id = newId();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO po_invoices (id, supplier_id, invoice_no, invoice_date, goods_amount, vat_amount, freight, handling, other, vat_in_cost, total, receipt_ids, note, status, created_by, created_at, doc_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OK', ?, ?, ?)`,
    ).bind(id, String(b.supplier_id), String(b.invoice_no ?? '').trim(), b.invoice_date, goods, vat, freight, handling, other, b.vat_in_cost ? 1 : 0, total, JSON.stringify(receiptIds), String(b.note ?? '').trim(), auth.user.id, nowIso(), b.doc_type === 'PG' ? 'PG' : 'HD'),
    ...manual.map((l) => c.env.DB.prepare('INSERT INTO po_invoice_lines (id, invoice_id, item, qty, unit_price) VALUES (?, ?, ?, ?, ?)').bind(newId(), id, l.item, l.qty, l.unit_price)),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_INVOICE_CREATED', entityType: 'PO_INVOICE', entityId: id, after: { total, receipts: receiptIds.length, manual_lines: manual.length }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  await reprice(c.env.DB, receiptIds);
  return ok(c, { id, total, warnings });
});

/* Hóa đơn VAT mua vào (chị Hoa + Kế toán trưởng duyệt bản mẫu 18/12/2026): hóa đơn đỏ không gắn phiếu nhập nào,
   có khi cho hàng tháng trước. Chỉ ghi phần thuế: cộng công nợ phải trả nhà cung cấp, để kế toán khấu trừ.
   Không đổi tiền hàng mua vào, tồn kho, giá vốn (goods_amount = 0, không gắn lần nhận hàng). */
purchasingRoutes.post('/invoices/vat-only', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isDate(b.invoice_date)) throw badRequest('BAD_DATE', 'Chọn ngày hóa đơn');
  const sup = await c.env.DB.prepare('SELECT id FROM suppliers WHERE id = ?').bind(String(b.supplier_id ?? '')).first();
  if (!sup) throw badRequest('BAD_SUPPLIER', 'Chọn nhà cung cấp');
  const no = String(b.invoice_no ?? '').trim().slice(0, 60);
  if (!no) throw badRequest('MISSING_NO', 'Nhập số hóa đơn');
  const base = int(b.vat_base);
  if (base <= 0 || base > 1e12) throw badRequest('BAD_BASE', 'Nhập tiền hàng ghi trên hóa đơn (trước thuế)');
  const rate = b.vat_rate === undefined || b.vat_rate === '' ? 8 : Number(b.vat_rate);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 20) throw badRequest('BAD_RATE', 'Thuế suất không hợp lệ');
  // Tiền thuế lấy theo số kế toán gõ từ hóa đơn (có thể lệch vài đồng do làm tròn); bỏ trống thì web tự tính.
  const vat = int(b.vat_amount) > 0 ? int(b.vat_amount) : Math.round((base * rate) / 100);
  const id = newId();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO po_invoices (id, supplier_id, invoice_no, invoice_date, goods_amount, vat_amount, freight, handling, other, vat_in_cost, total, receipt_ids, note, status, created_by, created_at, doc_type, vat_base, vat_rate)
       VALUES (?, ?, ?, ?, 0, ?, 0, 0, 0, 0, ?, '[]', ?, 'OK', ?, ?, 'VAT', ?, ?)`,
    ).bind(id, String(b.supplier_id), no, b.invoice_date, vat, vat, String(b.note ?? '').trim().slice(0, 300), auth.user.id, nowIso(), base, rate),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_VAT_INVOICE_CREATED', entityType: 'PO_INVOICE', entityId: id, after: { invoice_no: no, vat_base: base, vat_rate: rate, vat }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  await repriceVatMonth(c.env.DB, String(b.supplier_id), String(b.invoice_date).slice(0, 7));
  return ok(c, { id, vat });
});

/* Sửa hóa đơn VAT mua vào (18/12/2026): đổi ngày, số hóa đơn, tiền hàng, thuế suất, tiền thuế. Công nợ nhà cung cấp tính lại theo tiền thuế mới. */
purchasingRoutes.post('/invoices/:id/vat-edit', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const v = await c.env.DB.prepare("SELECT id, supplier_id, invoice_no, invoice_date, vat_base, vat_rate, vat_amount, note FROM po_invoices WHERE id = ? AND doc_type = 'VAT' AND status = 'OK'").bind(id).first<Record<string, unknown> & { supplier_id: string; invoice_date: string }>();
  if (!v) throw notFound('Không thấy hóa đơn VAT này');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isDate(b.invoice_date)) throw badRequest('BAD_DATE', 'Chọn ngày hóa đơn');
  const no = String(b.invoice_no ?? '').trim().slice(0, 60);
  if (!no) throw badRequest('MISSING_NO', 'Nhập số hóa đơn');
  const base = int(b.vat_base);
  if (base <= 0 || base > 1e12) throw badRequest('BAD_BASE', 'Nhập tiền hàng ghi trên hóa đơn (trước thuế)');
  const rate = b.vat_rate === undefined || b.vat_rate === '' ? 8 : Number(b.vat_rate);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 20) throw badRequest('BAD_RATE', 'Thuế suất không hợp lệ');
  const vat = int(b.vat_amount) > 0 ? int(b.vat_amount) : Math.round((base * rate) / 100);
  const note = String(b.note ?? '').trim().slice(0, 300);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE po_invoices SET invoice_no = ?, invoice_date = ?, vat_base = ?, vat_rate = ?, vat_amount = ?, total = ?, note = ? WHERE id = ?').bind(no, b.invoice_date, base, rate, vat, vat, note, id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_VAT_INVOICE_EDITED', entityType: 'PO_INVOICE', entityId: id, before: v, after: { invoice_no: no, invoice_date: b.invoice_date, vat_base: base, vat_rate: rate, vat_amount: vat, note }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  await repriceVatMonth(c.env.DB, v.supplier_id, v.invoice_date.slice(0, 7));
  if (String(b.invoice_date).slice(0, 7) !== v.invoice_date.slice(0, 7)) await repriceVatMonth(c.env.DB, v.supplier_id, String(b.invoice_date).slice(0, 7));
  return ok(c, { id, vat });
});

/** Tính lại giá vốn một tháng theo thuế VAT mua vào (cho hóa đơn ghi trước khi có cách tính này; chị Hoa duyệt 18/12/2026). */
purchasingRoutes.post('/vat-reprice', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const month = String(c.req.query('month') ?? '');
  if (!/^\d{4}-\d{2}$/.test(month)) throw badRequest('BAD_MONTH', 'Cần chọn tháng');
  const ss = (await c.env.DB.prepare("SELECT DISTINCT supplier_id AS s FROM po_invoices WHERE doc_type = 'VAT' AND status = 'OK' AND substr(invoice_date, 1, 7) = ?").bind(month).all<{ s: string }>()).results;
  const rs = (await c.env.DB.prepare("SELECT r.id FROM po_receipts r WHERE r.status = 'OK' AND substr(r.receipt_date, 1, 7) = ?").bind(month).all<{ id: string }>()).results;
  if (rs.length) await reprice(c.env.DB, rs.map((r) => r.id));
  for (const x of ss) await repriceVatMonth(c.env.DB, x.s, month);
  await auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_VAT_REPRICE', entityType: 'PO_INVOICE', entityId: month, after: { suppliers: ss.length }, requestId: c.get('requestId'), ip: ipOf(c) }).run();
  return ok(c, { month, suppliers: ss.length });
});

purchasingRoutes.get('/vat-invoices', async (c) => {
  needManage(c.get('auth'));
  const month = String(c.req.query('month') ?? '');
  if (!/^\d{4}-\d{2}$/.test(month)) throw badRequest('BAD_MONTH', 'Chọn tháng');
  const rows = (
    await c.env.DB.prepare(
      `SELECT v.id, v.supplier_id, s.name AS supplier_name, v.invoice_no, v.invoice_date, v.vat_base, v.vat_rate, v.vat_amount, v.note, v.misa_ok,
              COALESCE((SELECT SUM(p.amount) FROM po_payments p WHERE p.invoice_id = v.id AND p.status = 'OK'), 0) AS paid
       FROM po_invoices v JOIN suppliers s ON s.id = v.supplier_id
       WHERE v.doc_type = 'VAT' AND v.status = 'OK' AND substr(v.invoice_date, 1, 7) = ? ORDER BY v.invoice_date, v.created_at`,
    ).bind(month).all<Record<string, unknown> & { supplier_id: string }>()
  ).results;
  const per = new Map<string, { vat: number; qty: number; per: number }>();
  for (const r of rows ?? []) if (!per.has(r.supplier_id)) per.set(r.supplier_id, await vatPerUnit(c.env.DB, r.supplier_id, month));
  return ok(c, (rows ?? []).map((r) => ({ ...r, chia_qty: per.get(r.supplier_id)?.qty ?? 0, chia_per: per.get(r.supplier_id)?.per ?? 0 })));
});

purchasingRoutes.post('/invoices/:id/misa', async (c) => {
  needManage(c.get('auth'));
  const b = (await c.req.json().catch(() => ({}))) as { ok?: unknown };
  const r = await c.env.DB.prepare("UPDATE po_invoices SET misa_ok = ? WHERE id = ? AND doc_type = 'VAT'").bind(b.ok ? 1 : 0, c.req.param('id')).run();
  if (!r.meta.changes) throw notFound('Không thấy hóa đơn này');
  return ok(c, { ok: !!b.ok });
});

purchasingRoutes.post('/invoices/:id/cancel', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const v = await c.env.DB.prepare('SELECT id, status, receipt_ids, doc_type, supplier_id, invoice_date FROM po_invoices WHERE id = ?').bind(id).first<{ id: string; status: string; receipt_ids: string; doc_type: string; supplier_id: string; invoice_date: string }>();
  if (!v) throw notFound('Không tìm thấy hóa đơn');
  if (v.status !== 'OK') throw badRequest('ALREADY', 'Hóa đơn này đã hủy rồi');
  if (await c.env.DB.prepare("SELECT id FROM po_payments WHERE invoice_id = ? AND status = 'OK'").bind(id).first()) throw badRequest('HAS_PAYMENT', 'Hóa đơn đã có phiếu chi gắn vào. Hủy phiếu chi trước.');
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE po_invoices SET status = 'HUY' WHERE id = ?").bind(id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_INVOICE_CANCELLED', entityType: 'PO_INVOICE', entityId: id, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  await reprice(c.env.DB, JSON.parse(v.receipt_ids) as string[]);
  if (v.doc_type === 'VAT') await repriceVatMonth(c.env.DB, v.supplier_id, v.invoice_date.slice(0, 7));
  return ok(c, { id });
});

purchasingRoutes.get('/invoices/:id/lines', async (c) => {
  needManage(c.get('auth'));
  const rows = (
    await c.env.DB.prepare('SELECT l.item, i.name, i.unit, l.qty, l.unit_price FROM po_invoice_lines l JOIN kho_items i ON i.code = l.item WHERE l.invoice_id = ?')
      .bind(c.req.param('id'))
      .all()
  ).results;
  return ok(c, rows);
});

/* ---------------- Ảnh / PDF đính kèm chứng từ (bill nhà cung cấp gửi, hóa đơn đỏ) ---------------- */

const FILE_MIME = /^(image\/(jpeg|png|webp)|application\/pdf)$/;
const MAX_FILE_B64 = 1_400_000; // khoảng 1 MB sau khi giải mã
const MAX_FILES = 12;

purchasingRoutes.get('/invoices/:id/files', async (c) => {
  needManage(c.get('auth'));
  const rows = (await c.env.DB.prepare('SELECT id, name, mime, size, created_at FROM po_files WHERE invoice_id = ? ORDER BY created_at').bind(c.req.param('id')).all()).results;
  return ok(c, rows);
});

purchasingRoutes.post('/invoices/:id/files', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  if (!(await c.env.DB.prepare('SELECT id FROM po_invoices WHERE id = ?').bind(id).first())) throw notFound('Không tìm thấy chứng từ');
  const b = (await c.req.json().catch(() => ({}))) as { name?: unknown; mime?: unknown; data?: unknown };
  const mime = String(b.mime ?? '');
  const data = String(b.data ?? '').replace(/^data:[^,]*,/, '');
  if (!FILE_MIME.test(mime)) throw badRequest('BAD_FILE', 'Chỉ nhận ảnh (JPG, PNG) hoặc PDF');
  if (!data || data.length > MAX_FILE_B64) throw badRequest('TOO_BIG', 'File quá lớn (tối đa khoảng 1 MB). Chụp lại ảnh nhỏ hơn hoặc nén PDF.');
  if (((await c.env.DB.prepare('SELECT COUNT(*) AS n FROM po_files WHERE invoice_id = ?').bind(id).first<{ n: number }>())?.n ?? 0) >= MAX_FILES) {
    throw badRequest('TOO_MANY', `Mỗi chứng từ tối đa ${MAX_FILES} file`);
  }
  const fid = newId();
  await c.env.DB.prepare('INSERT INTO po_files (id, invoice_id, name, mime, size, data, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(fid, id, String(b.name ?? '').slice(0, 120), mime, Math.round((data.length * 3) / 4), data, auth.user.id, nowIso())
    .run();
  return ok(c, { id: fid });
});

purchasingRoutes.get('/invoices/:id/files/:fid', async (c) => {
  needManage(c.get('auth'));
  const f = await c.env.DB.prepare('SELECT mime, data FROM po_files WHERE id = ? AND invoice_id = ?').bind(c.req.param('fid'), c.req.param('id')).first<{ mime: string; data: string }>();
  if (!f) throw notFound('Không tìm thấy file');
  const bin = Uint8Array.from(atob(f.data), (ch) => ch.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=3600' } });
});

purchasingRoutes.delete('/invoices/:id/files/:fid', async (c) => {
  needManage(c.get('auth'));
  await c.env.DB.prepare('DELETE FROM po_files WHERE id = ? AND invoice_id = ?').bind(c.req.param('fid'), c.req.param('id')).run();
  return ok(c, { id: c.req.param('fid') });
});

purchasingRoutes.get('/payments', async (c) => {
  needManage(c.get('auth'));
  const rows = (
    await c.env.DB.prepare(
      `SELECT p.*, s.name AS supplier_name, v.invoice_no, o.no AS po_no,
              (SELECT COUNT(*) FROM pay_files f WHERE f.ref_type = 'PO_PAY' AND f.ref_id = p.id) AS file_count FROM po_payments p JOIN suppliers s ON s.id = p.supplier_id
       LEFT JOIN po_invoices v ON v.id = p.invoice_id LEFT JOIN po_orders o ON o.id = p.po_id ORDER BY p.pay_date DESC, p.created_at DESC LIMIT 300`,
    ).all<Record<string, unknown>>()
  ).results;
  return ok(c, rows);
});

purchasingRoutes.post('/payments', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isDate(b.pay_date)) throw badRequest('BAD_DATE', 'Chọn ngày chi');
  const amount = int(b.amount);
  if (amount <= 0) throw badRequest('BAD_AMOUNT', 'Nhập số tiền đã chi');
  if (!(await c.env.DB.prepare('SELECT id FROM suppliers WHERE id = ?').bind(String(b.supplier_id ?? '')).first())) throw badRequest('BAD_SUPPLIER', 'Chọn nhà cung cấp');
  const kind = b.kind === 'COC' ? 'COC' : 'CHI';
  const poId = b.po_id ? String(b.po_id) : null;
  // Phiếu chi phải gắn vào một phiếu mua (hoặc một hóa đơn); chỉ khi ghi rõ "trả nợ chung" mới được không gắn.
  if (!poId && !b.invoice_id && b.general !== true) throw badRequest('NEED_PO', 'Phiếu chi phải gắn vào một phiếu mua. Ghi chi ngay trong phiếu mua đó, hoặc chọn "trả nợ chung" nếu là khoản trả nợ cũ.');
  if (poId && !(await c.env.DB.prepare("SELECT id FROM po_orders WHERE id = ? AND supplier_id = ? AND status <> 'HUY'").bind(poId, String(b.supplier_id)).first())) throw badRequest('BAD_PO', 'Phiếu mua không đúng nhà cung cấp');
  const invId = b.invoice_id ? String(b.invoice_id) : null;
  if (invId && !(await c.env.DB.prepare("SELECT id FROM po_invoices WHERE id = ? AND supplier_id = ? AND status = 'OK'").bind(invId, String(b.supplier_id)).first())) throw badRequest('BAD_INVOICE', 'Hóa đơn không đúng nhà cung cấp');
  const pm = readPayMethod(b);
  const account =
    pm.method === 'CHUYEN_KHOAN'
      ? `CK từ ${pm.from_account} → ${[pm.to_bank, pm.to_account_no, pm.to_account_name].filter(Boolean).join(' · ')}`
      : pm.method === 'TIEN_MAT'
        ? `Tiền mặt${pm.receiver ? ', người nhận ' + pm.receiver : ''}`
        : String(b.account ?? '').trim();
  // Agent lập theo lệnh chị Thảo: kiểm công tắc, trùng (cùng nhà cung cấp, số tiền, ngày), ghi nguồn vào ghi chú.
  const src = await agentSpendGuard(c.env.DB, auth, 'NCC', { date: b.pay_date, amount, payees: ['ncc' + String(b.supplier_id)] }, async () =>
    ((await c.env.DB.prepare("SELECT id, pay_date, amount FROM po_payments WHERE status = 'OK' AND supplier_id = ? AND pay_date = ? AND amount = ?")
      .bind(String(b.supplier_id), b.pay_date, amount).all<{ id: string; pay_date: string; amount: number }>()).results ?? []).map((p) => ({
      no: 'mã ' + p.id, date: p.pay_date, amount: p.amount, payees: ['ncc' + String(b.supplier_id)],
    })),
  );
  const note = withSource(String(b.note ?? '').trim(), src?.source, 1000);
  const id = newId();
  const ceo = await ceoFlag(c.env.DB, auth, amount);
  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO po_payments (id, supplier_id, invoice_id, pay_date, amount, account, note, status, created_by, created_at, kind, po_id, method, from_account, to_bank, to_account_no, to_account_name, receiver, ceo_status) VALUES (?, ?, ?, ?, ?, ?, ?, 'OK', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(id, String(b.supplier_id), invId, b.pay_date, amount, account, note, auth.user.id, nowIso(), kind, poId, pm.method, pm.from_account, pm.to_bank, pm.to_account_no, pm.to_account_name, pm.receiver, ceo),
    // Nhớ tài khoản ngân hàng của nhà cung cấp để lần sau điền sẵn.
    ...(pm.method === 'CHUYEN_KHOAN'
      ? [c.env.DB.prepare('UPDATE suppliers SET bank = ?, bank_account_no = ?, bank_account_name = ? WHERE id = ?').bind(pm.to_bank, pm.to_account_no, pm.to_account_name, String(b.supplier_id))]
      : []),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_PAYMENT_CREATED', entityType: 'PO_PAYMENT', entityId: id, after: { amount, ceo_status: ceo }, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return ok(c, { id, ceo_status: ceo });
});

/* Ảnh bill / phiếu chi của khoản chi nhập tay ở Sổ chi phí (khoản chi lưu ở bảng dữ liệu của trang quản trị, id do trình duyệt cấp). */
purchasingRoutes.get('/costs/:id/files', async (c) => {
  needManage(c.get('auth'));
  return listPayFiles(c, 'COST', c.req.param('id'));
});
purchasingRoutes.post('/costs/:id/files', async (c) => {
  needManage(c.get('auth'));
  return addPayFile(c, 'COST', c.req.param('id'));
});
purchasingRoutes.get('/costs/:id/files/:fid', async (c) => {
  needManage(c.get('auth'));
  return getPayFile(c, 'COST', c.req.param('id'), c.req.param('fid'));
});
purchasingRoutes.delete('/costs/:id/files/:fid', async (c) => {
  needManage(c.get('auth'));
  return deletePayFile(c, 'COST', c.req.param('id'), c.req.param('fid'));
});
/* Số ảnh theo khoản chi, để Sổ chi phí hiện "n ảnh" mà không phải hỏi từng khoản. */
purchasingRoutes.get('/costs/file-counts', async (c) => {
  needManage(c.get('auth'));
  const rows = (await c.env.DB.prepare("SELECT ref_id, COUNT(*) AS n FROM pay_files WHERE ref_type = 'COST' GROUP BY ref_id").all<{ ref_id: string; n: number }>()).results;
  return ok(c, Object.fromEntries(rows.map((r) => [r.ref_id, r.n])));
});

/* Ảnh bill chuyển khoản / ảnh phiếu chi tiền mặt có chữ ký của phiếu chi nhà cung cấp */
purchasingRoutes.get('/payments/:id/files', async (c) => {
  needManage(c.get('auth'));
  return listPayFiles(c, 'PO_PAY', c.req.param('id'));
});
purchasingRoutes.post('/payments/:id/files', async (c) => {
  needManage(c.get('auth'));
  if (!(await c.env.DB.prepare('SELECT id FROM po_payments WHERE id = ?').bind(c.req.param('id')).first())) throw notFound('Không tìm thấy phiếu chi');
  return addPayFile(c, 'PO_PAY', c.req.param('id'));
});
purchasingRoutes.get('/payments/:id/files/:fid', async (c) => {
  needManage(c.get('auth'));
  return getPayFile(c, 'PO_PAY', c.req.param('id'), c.req.param('fid'));
});
purchasingRoutes.delete('/payments/:id/files/:fid', async (c) => {
  needManage(c.get('auth'));
  return deletePayFile(c, 'PO_PAY', c.req.param('id'), c.req.param('fid'));
});

/** Sửa phiếu chi (ngày, số tiền, loại, ghi chú, phiếu mua gắn kèm): sửa trực tiếp, không phải hủy rồi làm lại; ghi nhật ký số cũ và số mới. */
purchasingRoutes.put('/payments/:id', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const cur = await c.env.DB
    .prepare('SELECT id, supplier_id, pay_date, amount, kind, note, po_id, invoice_id, status, ceo_status FROM po_payments WHERE id = ?')
    .bind(id)
    .first<{ id: string; supplier_id: string; pay_date: string; amount: number; kind: string; note: string; po_id: string | null; invoice_id: string | null; status: string; ceo_status: string }>();
  if (!cur) throw notFound('Không tìm thấy phiếu chi');
  if (cur.status !== 'OK') throw badRequest('CANCELLED', 'Phiếu chi này đã hủy, không sửa được');
  const payDate = b.pay_date === undefined ? cur.pay_date : b.pay_date;
  if (!isDate(payDate)) throw badRequest('BAD_DATE', 'Chọn ngày chi');
  const amount = b.amount === undefined ? cur.amount : int(b.amount);
  if (amount <= 0) throw badRequest('BAD_AMOUNT', 'Nhập số tiền đã chi');
  const kind = b.kind === undefined ? cur.kind : b.kind === 'COC' ? 'COC' : 'CHI';
  const note = b.note === undefined ? cur.note : String(b.note ?? '').trim();
  const poId = b.po_id === undefined ? cur.po_id : b.po_id ? String(b.po_id) : null;
  if (poId && !(await c.env.DB.prepare("SELECT id FROM po_orders WHERE id = ? AND supplier_id = ? AND status <> 'HUY'").bind(poId, cur.supplier_id).first())) throw badRequest('BAD_PO', 'Phiếu mua không đúng nhà cung cấp');
  // Sửa tăng số tiền (hoặc đổi tiền khoản đang chờ CEO) thì xét lại ngưỡng; không đổi tiền thì giữ nguyên nhãn cũ.
  const ceo = amount > cur.amount || (cur.ceo_status === 'CHO' && amount !== cur.amount) ? (await ceoFlag(c.env.DB, auth, amount)) || (cur.ceo_status === 'DUYET' ? 'DUYET' : '') : cur.ceo_status;
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE po_payments SET pay_date = ?, amount = ?, kind = ?, note = ?, po_id = ?, ceo_status = ? WHERE id = ? AND status = \'OK\'').bind(payDate, amount, kind, note, poId, ceo, id),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'PO_PAYMENT_EDITED',
      entityType: 'PO_PAYMENT',
      entityId: id,
      before: { pay_date: cur.pay_date, amount: cur.amount, kind: cur.kind, note: cur.note, po_id: cur.po_id },
      after: { pay_date: payDate, amount, kind, note, po_id: poId },
      requestId: c.get('requestId'),
      ip: ipOf(c),
    }),
  ]);
  return ok(c, { id });
});

purchasingRoutes.post('/payments/:id/cancel', async (c) => {
  const auth = c.get('auth');
  needManage(auth);
  const id = c.req.param('id');
  const p = await c.env.DB.prepare('SELECT status FROM po_payments WHERE id = ?').bind(id).first<{ status: string }>();
  if (!p) throw notFound('Không tìm thấy phiếu chi');
  if (p.status !== 'OK') throw badRequest('ALREADY', 'Phiếu chi này đã hủy rồi');
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE po_payments SET status = 'HUY' WHERE id = ?").bind(id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'PO_PAYMENT_CANCELLED', entityType: 'PO_PAYMENT', entityId: id, requestId: c.get('requestId'), ip: ipOf(c) }),
  ]);
  return ok(c, { id });
});

/** Công nợ từng nhà cung cấp = đầu kỳ + hóa đơn (sau ngày chốt đầu kỳ) − đã chi (sau ngày chốt đầu kỳ). */
/** Phiếu mua chưa có chứng từ nào (hóa đơn, phiếu giao) gắn vào lần nhận hàng của nó: giá trị theo giá đặt, tính vào công nợ ngay. */
/** Hàng lệch đơn đã chốt "NCC tính tiền phần dư" / "chốt theo thực nhận" thì tính theo số thực nhận (po_lech). */
const PO_PENDING_SQL = `SELECT po.supplier_id, po.id, po.no, po.order_date,
    SUM((l.qty + COALESCE((SELECT x.diff FROM po_lech x WHERE x.po_line_id = l.id AND x.status = 'XONG' AND x.resolution IN ('TINH', 'CHOT')), 0)) * l.unit_price) AS value
  FROM po_orders po JOIN po_lines l ON l.po_id = po.id
  WHERE po.status <> 'HUY' AND l.unit_price IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM po_invoices v, json_each(v.receipt_ids) j JOIN po_receipts r ON r.id = j.value
                    WHERE r.po_id = po.id AND v.status = 'OK' AND r.status = 'OK')
  GROUP BY po.id`;

purchasingRoutes.get('/debts', async (c) => {
  needManage(c.get('auth'));
  const rows = (
    await c.env.DB.prepare(
      `SELECT s.id, s.name, s.opening_debt, s.opening_date,
              COALESCE((SELECT SUM(v.total) FROM po_invoices v WHERE v.supplier_id = s.id AND v.status = 'OK' AND (s.opening_date IS NULL OR v.invoice_date > s.opening_date)), 0) AS invoiced,
              COALESCE((SELECT SUM(p.amount) FROM po_payments p WHERE p.supplier_id = s.id AND p.status = 'OK' AND (s.opening_date IS NULL OR p.pay_date > s.opening_date)), 0) AS paid,
              COALESCE((SELECT SUM(x.value) FROM (${PO_PENDING_SQL}) x WHERE x.supplier_id = s.id AND (s.opening_date IS NULL OR x.order_date > s.opening_date)), 0) AS po_pending
       FROM suppliers s WHERE s.active = 1 ORDER BY s.name`,
    ).all<{ id: string; name: string; opening_debt: number; opening_date: string | null; invoiced: number; paid: number; po_pending: number }>()
  ).results;
  // Công nợ cộng ngay theo giá trên phiếu mua (chưa cần chứng từ); phiếu nào đã có chứng từ thì chứng từ thay cho giá phiếu mua.
  return ok(c, rows.map((r) => ({ ...r, po_pending: Math.round(r.po_pending), balance: r.opening_debt + r.invoiced + Math.round(r.po_pending) - r.paid })));
});

purchasingRoutes.get('/suppliers/:id/ledger', async (c) => {
  needManage(c.get('auth'));
  const id = c.req.param('id');
  const s = await c.env.DB.prepare('SELECT id, name, opening_debt, opening_date FROM suppliers WHERE id = ?').bind(id).first<{ id: string; name: string; opening_debt: number; opening_date: string | null }>();
  if (!s) throw notFound('Không tìm thấy nhà cung cấp');
  const inv = (await c.env.DB.prepare("SELECT invoice_date AS d, invoice_no AS ref, total AS amount FROM po_invoices WHERE supplier_id = ? AND status = 'OK'").bind(id).all<{ d: string; ref: string; amount: number }>()).results;
  const pay = (await c.env.DB.prepare("SELECT pay_date AS d, account AS ref, amount, kind FROM po_payments WHERE supplier_id = ? AND status = 'OK'").bind(id).all<{ d: string; ref: string; amount: number; kind: string }>()).results;
  const pend = (
    await c.env.DB.prepare(`SELECT x.order_date AS d, x.no AS ref, ROUND(x.value) AS amount FROM (${PO_PENDING_SQL}) x WHERE x.supplier_id = ?`).bind(id).all<{ d: string; ref: string; amount: number }>()
  ).results;
  const entries = [
    ...inv.filter((x) => !s.opening_date || x.d > s.opening_date).map((x) => ({ date: x.d, kind: 'Hóa đơn', ref: x.ref, delta: x.amount })),
    ...pend.filter((x) => !s.opening_date || x.d > s.opening_date).map((x) => ({ date: x.d, kind: 'Phiếu mua (chưa có chứng từ, tính theo giá đặt)', ref: x.ref, delta: x.amount })),
    ...pay.filter((x) => !s.opening_date || x.d > s.opening_date).map((x) => ({ date: x.d, kind: x.kind === 'COC' ? 'Đã cọc' : 'Đã chi', ref: x.ref, delta: -x.amount })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  let run = s.opening_debt;
  return ok(c, { supplier: s, entries: entries.map((e) => ({ ...e, balance: (run += e.delta) })) });
});

/* ---------------- Giá nguyên vật liệu theo tháng (bình quân gia quyền, có tồn đầu) ---------------- */

purchasingRoutes.get('/material-prices', async (c) => {
  needManage(c.get('auth'));
  const month = c.req.query('month') ?? '';
  if (!/^\d{4}-\d{2}$/.test(month)) throw badRequest('BAD_MONTH', 'Chọn tháng (YYYY-MM)');
  const end = `${month}-31`;
  const start = `${month}-01`;
  // Hàng nhập theo cùng mốc tồn với kho_ledger (đấu nối 04/11, chat Kho 9bb46ac): mã có mốc (riêng hoặc chung) thì chỉ lấy
  // phiếu tồn đầu (TD) ở ngày mốc + hàng nhập sau mốc; TD không ghi giá thì lấy giá nhập gần nhất trước mốc làm giá đầu kỳ.
  const moc = await khoMocMap(c.env.DB);
  const mocOf = (item: string) => moc.by.get(item) ?? moc.g;
  const all = (
    await c.env.DB.prepare(
      `SELECT m.item, d.doc_date AS d, d.type AS t, m.qty, m.price FROM kho_moves m JOIN kho_docs d ON d.id = m.doc_id
       WHERE d.status = 'OK' AND m.qty > 0 AND d.doc_date <= ? ORDER BY d.doc_date, m.id`,
    ).bind(end).all<{ item: string; d: string; t: string; qty: number; price: number | null }>()
  ).results;
  const priced = (r: { price: number | null }) => r.price != null && r.price > 0;
  const lastBefore = new Map<string, number>();
  const inbound: Array<{ item: string; d: string; qty: number; price: number }> = [];
  for (const r of all) {
    const m = mocOf(r.item);
    if (!m) {
      if (priced(r)) inbound.push({ item: r.item, d: r.d, qty: r.qty, price: r.price as number });
      continue;
    }
    if (r.d < m) {
      if (priced(r)) lastBefore.set(r.item, r.price as number);
      continue;
    }
    if (r.t === 'TD') {
      if (r.d !== m) continue;
      const price = priced(r) ? (r.price as number) : lastBefore.get(r.item);
      if (price) inbound.push({ item: r.item, d: r.d, qty: r.qty, price });
    } else if (priced(r)) inbound.push({ item: r.item, d: r.d, qty: r.qty, price: r.price as number });
  }
  const items = [...new Set(inbound.map((r) => r.item))];
  if (!items.length) return ok(c, { month, rows: [] });
  const out = (
    await c.env.DB.prepare('SELECT item, doc_date AS d, qty FROM kho_ledger WHERE qty < 0 AND doc_date <= ?').bind(end).all<{ item: string; d: string; qty: number }>()
  ).results.filter((r) => r.item && items.includes(r.item));
  const info = new Map((await c.env.DB.prepare('SELECT code, name, unit FROM kho_items').all<{ code: string; name: string; unit: string }>()).results.map((r) => [r.code, r]));
  const rows = items.map((item) => {
    const ev = [
      ...inbound.filter((r) => r.item === item).map((r) => ({ d: r.d, k: 0, qty: r.qty, price: r.price })),
      ...out.filter((r) => r.item === item).map((r) => ({ d: r.d, k: 1, qty: -r.qty, price: 0 })),
    ].sort((a, b) => (a.d === b.d ? a.k - b.k : a.d.localeCompare(b.d)));
    let q = 0;
    let v = 0;
    let openQ = 0;
    let openV = 0;
    let inQ = 0;
    let inV = 0;
    let last = 0;
    let lastD = '';
    let marked = false;
    for (const e of ev) {
      if (!marked && e.d >= start) {
        openQ = q;
        openV = v;
        marked = true;
      }
      if (e.k === 0) {
        q += e.qty;
        v += e.qty * e.price;
        if (e.d >= start) {
          inQ += e.qty;
          inV += e.qty * e.price;
        }
        last = e.price;
        lastD = e.d;
      } else {
        const avg = q > 0 ? v / q : 0;
        const take = Math.min(e.qty, Math.max(q, 0));
        q -= take;
        v -= take * avg;
      }
    }
    if (!marked) {
      openQ = q;
      openV = v;
    }
    const avgEnd = q > 0 ? v / q : last;
    const inMonth = inQ > 0 ? inV / inQ : 0;
    return {
      item,
      name: info.get(item)?.name ?? item,
      unit: info.get(item)?.unit ?? '',
      open_qty: round6(openQ),
      open_price: openQ > 0 ? round6(openV / openQ) : 0,
      in_qty: round6(inQ),
      in_price: round6(inMonth),
      avg_price: round6(avgEnd),
      last_price: round6(last),
      last_date: lastD, // ngày phiếu nhập gần nhất (cảnh báo giá thành 12/12/2026)
    };
  });
  return ok(c, { month, rows: rows.filter((r) => r.in_qty > 0 || r.open_qty > 0).sort((a, b) => a.name.localeCompare(b.name, 'vi')) });
});
