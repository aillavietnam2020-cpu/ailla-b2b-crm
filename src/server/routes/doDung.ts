/**
 * ĐỒ DÙNG VĂN PHÒNG & NHÀ MÁY (chị Hoa duyệt demo 11/11/2026). Giao diện: hub/src/dodung.js. Luật thuần: services/doDung.ts.
 * - HCNS quản lý (phòng HCNS / quyền quản lý nhân sự / quyền "dodung.quanly" ở web chung) và CEO.
 * - Phiếu lấy đồ: ký mượn / trả bằng bấm xác nhận trên web (HCNS giao, người lấy bấm "Đã nhận"; người lấy khai trả, HCNS nhận lại).
 * - Hàng mẫu: Lead phòng duyệt → kho thành phẩm lập phiếu xuất kho thật (XK, ref_no = mã yêu cầu, ở routes/kho.ts) → HCNS nhận về.
 * - Đề nghị mua: Lead phòng → Quản lý mua hàng duyệt → mua về: nhập tồn; trình duyệt ghi phiếu chi nháp vào Sổ chi phí (pc_id).
 */
import { flowAdvance, flowGate, type GateRow } from '../services/flowGate';
import { Hono } from 'hono';
import { nowIso, vnDate } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { bellTo } from '../lib/hubBell';
import { unpack } from '../lib/pack';
import { approverIds } from '../lib/notifyTasks';
import { loadCeoSpend } from './ceoSpend';
import { requirePermission } from '../middleware/rbac';
import { loadMembers, type Members } from '../services/daoTao';
import {
  DD_NOI, isLoai, isNoi, ktCuaKho, leadsOf, maMoi, mauDau, muaDau, muaLoai, muaSauLead, muonTra, quaHan, soPhieu, traDong, kkChenh, type Kt, type Loai, type Noi,
} from '../services/doDung';

export const doDungRoutes = new Hono<AppEnv>();
doDungRoutes.use('*', requirePermission('hub.access'));

const str = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max);
const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN);
const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
const nowVn = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16);
const idNew = () => 'dd' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

type HubUser = { crm?: string; perms?: string[]; active?: boolean };
async function hubPerms(db: D1Database, crm: string): Promise<string[]> {
  try {
    const row = await db.prepare("SELECT data FROM hub_state WHERE id = 'main'").first<{ data: string }>();
    const u = row ? ((JSON.parse(await unpack(row.data)) as { users?: HubUser[] }).users ?? []).find((x) => x.crm === crm && x.active !== false) : null;
    return u?.perms ?? [];
  } catch {
    return [];
  }
}

export type DdViewer = { id: string; name: string; pb: string; ceo: boolean; hr: boolean; lead: boolean; kho: boolean; ql: boolean; kt: boolean; m: Members };
export async function viewer(db: D1Database, auth: AuthContext): Promise<DdViewer> {
  const [m, hp] = await Promise.all([loadMembers(db, auth.user.id), hubPerms(db, auth.user.id)]);
  const me = m.users[auth.user.id];
  const ceo = auth.user.role === 'CEO' || me?.role === 'admin';
  const P = auth.permissions;
  return {
    id: auth.user.id,
    name: me?.name || auth.user.display_name,
    pb: me?.pb ?? '',
    ceo,
    hr: ceo || !!me?.hr || hp.includes('dodung.quanly'),
    lead: !!me && ['lead', 'truongphong'].includes(me.role) && !!me.pb,
    kho: ceo || P.includes('sx.kiemke') || hp.includes('sx.kiemke'),
    // Quản lý mua hàng: cùng điều kiện "quản lý mua hàng" của Mua hàng (routes/purchasing.ts canManage) trừ kế toán.
    ql: ceo || P.includes('order.approve.normal'),
    // Kế toán (xem được giá trị tài sản, duyệt phiếu chi): như scSecret / scCanDuyet ở hub/src/sochi.js.
    kt: ceo || P.includes('order.accounting.confirm') || P.includes('debt.read.all') || hp.includes('chiphi.xem'),
    m,
  };
}
const needHr = (v: DdViewer) => {
  if (!v.hr) throw forbidden('Chỉ HCNS hoặc CEO làm việc này');
};

/* -------- Người nhận chuông -------- */
export const hrIds = (m: Members) => {
  const L = Object.entries(m.users).filter(([, u]) => u.hr && u.role !== 'admin').map(([id]) => id);
  return L.length ? L : Object.entries(m.users).filter(([, u]) => u.role === 'admin').map(([id]) => id);
};
async function khoIds(db: D1Database): Promise<string[]> {
  const r = await db.prepare("SELECT DISTINCT user_id AS id FROM user_permissions WHERE permission = 'sx.kiemke'").all<{ id: string }>();
  return (r.results ?? []).map((x) => x.id);
}
async function qlIds(db: D1Database): Promise<string[]> {
  const all = await approverIds(db);
  const ceo = new Set(((await db.prepare("SELECT id FROM users WHERE role = 'CEO'").all<{ id: string }>()).results ?? []).map((x) => x.id));
  const L = all.filter((x) => !ceo.has(x));
  return L.length ? L : all;
}
async function ceoIds(db: D1Database): Promise<string[]> {
  return ((await db.prepare("SELECT id FROM users WHERE role = 'CEO'").all<{ id: string }>()).results ?? []).map((x) => x.id);
}
export const bell = (db: D1Database, ids: string[], me: string, text: string, page: string) =>
  bellTo(db, ids.filter((x) => x && x !== me), text, 'page:' + page).catch(() => 0);

/* -------- Tồn -------- */
type ItemRow = { id: string; ma: string; ten: string; loai: Loai; dvt: string; kho_code: string | null; ts_ma: string | null; gia: number; min_vp: number; min_nm: number; cho_vp: string; cho_nm: string; active: number; ghi_chu: string; kt: Kt | null };
async function tonMap(db: D1Database): Promise<Map<string, number>> {
  const r = await db.prepare('SELECT item_id, noi, ROUND(SUM(qty), 6) AS q FROM dd_move GROUP BY item_id, noi').all<{ item_id: string; noi: string; q: number }>();
  return new Map((r.results ?? []).map((x) => [x.item_id + '|' + x.noi, x.q]));
}
const tonOf = (T: Map<string, number>, item: string, noi: string) => T.get(item + '|' + noi) ?? 0;

/* ================= Đọc tất cả (một lần cho mọi trang) ================= */
doDungRoutes.get('/all', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const [items, T, lay, lines, mau, mua] = await Promise.all([
    db.prepare('SELECT * FROM dd_item ORDER BY loai, ten').all<ItemRow>(),
    tonMap(db),
    db.prepare("SELECT * FROM dd_lay WHERE st IN ('cho','dang','tra_cho') OR created_at >= ? ORDER BY created_at DESC LIMIT 400").bind(new Date(Date.now() - 90 * 864e5).toISOString()).all<Record<string, unknown>>(),
    db.prepare("SELECT l.* FROM dd_lay_line l JOIN dd_lay p ON p.id = l.lay_id WHERE p.st IN ('cho','dang','tra_cho') OR p.created_at >= ?").bind(new Date(Date.now() - 90 * 864e5).toISOString()).all<Record<string, unknown>>(),
    db.prepare("SELECT * FROM dd_mau WHERE st IN ('lead','kho','tl') OR created_at >= ? ORDER BY created_at DESC LIMIT 400").bind(new Date(Date.now() - 120 * 864e5).toISOString()).all<Record<string, unknown>>(),
    db.prepare("SELECT * FROM dd_mua WHERE st IN ('lead','ql','mua','tl') OR created_at >= ? ORDER BY created_at DESC LIMIT 400").bind(new Date(Date.now() - 120 * 864e5).toISOString()).all<Record<string, unknown>>(),
  ]);
  // Phiếu xuất kho hàng mẫu (XK ref_no = mã yêu cầu) và tên hàng ở kho thành phẩm.
  const mauRows = mau.results ?? [];
  const refs = mauRows.map((x) => String(x.id));
  const xk = new Map<string, { doc_id: number; doc_no: string; doc_date: string; sl: number }>();
  for (let i = 0; i < refs.length; i += 80) {
    const part = refs.slice(i, i + 80);
    const r = await db
      .prepare(
        `SELECT d.ref_no, d.id, d.no, d.doc_date, -ROUND(SUM(m.qty), 6) AS sl FROM kho_docs d JOIN kho_moves m ON m.doc_id = d.id
         WHERE d.type = 'XK' AND d.status = 'OK' AND d.ref_no IN (${part.map(() => '?').join(',')}) GROUP BY d.id`,
      )
      .bind(...part)
      .all<{ ref_no: string; id: number; no: string; doc_date: string; sl: number }>();
    for (const x of r.results ?? []) {
      const o = xk.get(x.ref_no);
      if (o) o.sl = r6(o.sl + x.sl);
      else xk.set(x.ref_no, { doc_id: x.id, doc_no: x.no, doc_date: x.doc_date, sl: x.sl });
    }
  }
  const codes = [...new Set(mauRows.map((x) => String(x.kho_code)).concat((items.results ?? []).map((i) => i.kho_code ?? '').filter(Boolean)))];
  const ten = new Map<string, { name: string; unit: string }>();
  for (let i = 0; i < codes.length; i += 80) {
    const part = codes.slice(i, i + 80);
    const r = await db.prepare(`SELECT code, name, unit FROM kho_items WHERE code IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ code: string; name: string; unit: string }>();
    for (const x of r.results ?? []) ten.set(x.code, { name: x.name, unit: x.unit });
  }
  // Đã giao cho người dùng (chị Hoa duyệt demo 19/12): giao_ref = phiếu lấy đồ hoặc 'TB:' + mã máy; người dùng bấm "Đã nhận".
  const giao = await giaoInfo(db, [...mauRows, ...(mua.results ?? [])].map((x) => String(x.giao_ref ?? '')).filter(Boolean));
  const gOf = (x: Record<string, unknown>) => (x.giao_ref ? giao.get(String(x.giao_ref)) ?? null : null);
  const now = nowVn();
  const byLay = new Map<string, Record<string, unknown>[]>();
  for (const l of lines.results ?? []) (byLay.get(String(l.lay_id)) ?? byLay.set(String(l.lay_id), []).get(String(l.lay_id))!).push(l);
  return ok(c, {
    me: { id: v.id, name: v.name, pb: v.pb, ceo: v.ceo, hr: v.hr, lead: v.lead, kho: v.kho, ql: v.ql, kt: v.kt },
    noi: DD_NOI,
    // Giá trị tài sản, công cụ chỉ Kế toán / CEO thấy (chị Hoa 02/12); HCNS thấy số lượng, nơi để, người giữ.
    items: (items.results ?? []).map((i) => ({ ...i, gia: i.kt && !v.kt ? null : i.gia, ton: { vp: tonOf(T, i.id, 'vp'), nm: tonOf(T, i.id, 'nm') } })),
    lay: (lay.results ?? []).map((p) => ({ ...p, lines: byLay.get(String(p.id)) ?? [], qua_han: ['dang', 'tra_cho'].includes(String(p.st)) && quaHan(p.han as string, now) })),
    mau: mauRows.map((x) => ({ ...x, kho_ten: ten.get(String(x.kho_code))?.name ?? '', kho_dvt: ten.get(String(x.kho_code))?.unit ?? '', xk: xk.get(String(x.id)) ?? null, giao: gOf(x) })),
    mua: (mua.results ?? []).map((x) => ({ ...x, giao: gOf(x) })),
    nguong: await loadCeoSpend(db),
  });
});

/** Tình trạng giao cho người dùng: phiếu lấy đồ (đã ký nhận chưa) hoặc máy có mã (người giữ đã bấm nhận chưa). */
async function giaoInfo(db: D1Database, refs: string[]) {
  const out = new Map<string, { kind: 'lay' | 'tb'; ids: string[]; ma: string; nhan: boolean; at: string | null }>();
  const lay = refs.filter((r) => !r.startsWith('TB:'));
  const tbIds = [...new Set(refs.filter((r) => r.startsWith('TB:')).flatMap((r) => r.slice(3).split(',')))];
  for (let i = 0; i < lay.length; i += 80) {
    const part = lay.slice(i, i + 80);
    const r = await db.prepare(`SELECT id, giao_at, ky_nhan_at FROM dd_lay WHERE id IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ id: string; giao_at: string | null; ky_nhan_at: string | null }>();
    for (const x of r.results ?? []) out.set(x.id, { kind: 'lay', ids: [x.id], ma: x.id, nhan: !!x.ky_nhan_at, at: x.giao_at });
  }
  const tb = new Map<string, { ma: string; nhan_at: string | null }>();
  for (let i = 0; i < tbIds.length; i += 80) {
    const part = tbIds.slice(i, i + 80);
    const r = await db.prepare(`SELECT id, ma, nhan_at FROM dd_tb WHERE id IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ id: string; ma: string; nhan_at: string | null }>();
    for (const x of r.results ?? []) tb.set(x.id, x);
  }
  for (const r of refs.filter((x) => x.startsWith('TB:'))) {
    const ids = r.slice(3).split(',');
    out.set(r, { kind: 'tb', ids, ma: ids.map((x) => tb.get(x)?.ma ?? '').filter(Boolean).join(', '), nhan: ids.every((x) => !!tb.get(x)?.nhan_at), at: null });
  }
  return out;
}

/** Lịch sử một món đồ (sổ đồ dùng). */
doDungRoutes.get('/item/:id', async (c) => {
  const r = await c.env.DB.prepare('SELECT * FROM dd_move WHERE item_id = ? ORDER BY ngay DESC, id DESC LIMIT 300').bind(c.req.param('id')).all();
  return ok(c, r.results ?? []);
});

/* ================= Danh mục ================= */
doDungRoutes.post('/item', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needHr(v);
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const ten0 = str(b.ten, 200);
  const loai = b.loai;
  if (!isLoai(loai)) throw badRequest('BAD_LOAI', 'Chọn loại đồ');
  let kho = str(b.kho_code, 60) || null;
  let ten = ten0;
  let dvt = str(b.dvt, 20) || 'cái';
  if (loai === 'mau') {
    if (!kho) throw badRequest('NO_KHO_CODE', 'Hàng mẫu phải chọn mã kho thành phẩm');
    const k = await db.prepare('SELECT code, name, unit FROM kho_items WHERE code = ?').bind(kho).first<{ code: string; name: string; unit: string }>();
    if (!k) throw badRequest('BAD_KHO_CODE', 'Không có mã này ở kho thành phẩm');
    ten = ten || k.name;
    dvt = str(b.dvt, 20) || k.unit || dvt;
    kho = k.code;
    const da = await db.prepare('SELECT ma FROM dd_item WHERE kho_code = ?').bind(kho).first<{ ma: string }>();
    if (da) throw conflict('DA_CO', `Hàng mẫu này đã có trong danh mục (${da.ma})`);
  }
  if (!ten) throw badRequest('NO_TEN', 'Ghi tên đồ');
  const all = ((await db.prepare('SELECT ma FROM dd_item').all<{ ma: string }>()).results ?? []).map((x) => x.ma);
  let ma = str(b.ma, 40) || (loai === 'mau' && kho ? kho : maMoi(loai, all));
  if (all.includes(ma)) {
    if (str(b.ma, 40)) throw conflict('MA_TRUNG', 'Mã đã có');
    ma = maMoi(loai, all);
  }
  const now = nowIso();
  const id = idNew();
  const ngay = vnDate();
  const st: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO dd_item (id, ma, ten, loai, dvt, kho_code, ts_ma, gia, min_vp, min_nm, cho_vp, cho_nm, active, ghi_chu, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      )
      .bind(id, ma, ten, loai, dvt, kho, str(b.ts_ma, 40) || null, Math.max(0, Math.round(num(b.gia) || 0)), Math.max(0, num(b.min_vp) || 0), Math.max(0, num(b.min_nm) || 0),
        str(b.cho_vp, 120), str(b.cho_nm, 120), str(b.ghi_chu), v.id, now, now),
  ];
  for (const n of ['vp', 'nm'] as Noi[]) {
    const q = num(b['ton_' + n]);
    if (Number.isFinite(q) && q > 0)
      st.push(db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'dau', NULL, ?, 'Khai báo khi thêm', ?, ?, ?)").bind(id, n, r6(q), ngay, v.id, v.name, now));
  }
  await db.batch(st);
  return ok(c, { id, ma });
});

doDungRoutes.patch('/item/:id', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needHr(v);
  const id = c.req.param('id');
  const it = await db.prepare('SELECT * FROM dd_item WHERE id = ?').bind(id).first<ItemRow>();
  if (!it) throw notFound('Không có đồ này');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const pick = <T>(k: string, f: (x: unknown) => T, d: T) => (k in b ? f(b[k]) : d);
  /* Đổi loại giữa công cụ và đồ tiêu hao (hàng mẫu gắn mã kho thành phẩm nên không đổi qua lại). */
  let loai = it.loai;
  if ('loai' in b && b.loai !== it.loai) {
    if (!isLoai(b.loai) || b.loai === 'mau' || it.loai === 'mau') throw badRequest('BAD_LOAI', 'Hàng mẫu không đổi loại được');
    loai = b.loai;
  }
  await db
    .prepare('UPDATE dd_item SET ten = ?, loai = ?, dvt = ?, ts_ma = ?, gia = ?, min_vp = ?, min_nm = ?, cho_vp = ?, cho_nm = ?, active = ?, ghi_chu = ?, updated_at = ? WHERE id = ?')
    .bind(
      pick('ten', (x) => str(x, 200) || it.ten, it.ten), loai,
      pick('dvt', (x) => str(x, 20) || it.dvt, it.dvt), pick('ts_ma', (x) => str(x, 40) || null, it.ts_ma),
      pick('gia', (x) => Math.max(0, Math.round(num(x) || 0)), it.gia), pick('min_vp', (x) => Math.max(0, num(x) || 0), it.min_vp), pick('min_nm', (x) => Math.max(0, num(x) || 0), it.min_nm),
      pick('cho_vp', (x) => str(x, 120), it.cho_vp), pick('cho_nm', (x) => str(x, 120), it.cho_nm), pick('active', (x) => (x === false || x === 0 ? 0 : 1), it.active),
      pick('ghi_chu', (x) => str(x), it.ghi_chu), nowIso(), id,
    )
    .run();
  return ok(c, { id });
});

/** Kiểm kê một nơi: chênh lệch so với sổ ghi thành dòng "kk" (đồ tiêu hao: chênh âm coi là đã dùng trong kỳ). */
doDungRoutes.post('/kk', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needHr(v);
  const b = ((await c.req.json().catch(() => null)) ?? {}) as { noi?: unknown; ngay?: unknown; lines?: Array<{ item_id?: unknown; dem?: unknown; note?: unknown }> };
  if (!isNoi(b.noi)) throw badRequest('BAD_NOI', 'Chọn nơi kiểm kê');
  const ngay = isDate(b.ngay) ? b.ngay : vnDate();
  if (ngay > vnDate()) throw badRequest('BAD_DATE', 'Ngày kiểm không được sau hôm nay');
  const T = await tonMap(db);
  const now = nowIso();
  const ref = 'KK-' + ngay + '-' + b.noi;
  const st: D1PreparedStatement[] = [];
  for (const l of b.lines ?? []) {
    const dem = num(l.dem);
    if (!Number.isFinite(dem) || dem < 0) continue;
    const d = kkChenh(dem, tonOf(T, String(l.item_id), b.noi));
    if (!d) continue;
    st.push(db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'kk', ?, ?, ?, ?, ?, ?)").bind(String(l.item_id), b.noi, d, ref, ngay, str(l.note) || 'Kiểm kê', v.id, v.name, now));
  }
  if (st.length) await db.batch(st);
  return ok(c, { ref, chenh: st.length });
});

/** Báo hỏng / mất đồ đang nằm trên kệ (không qua phiếu lấy). */
doDungRoutes.post('/hong', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needHr(v);
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (!isNoi(b.noi)) throw badRequest('BAD_NOI', 'Chọn nơi');
  const sl = num(b.sl);
  if (!(sl > 0)) throw badRequest('BAD_QTY', 'Số lượng không đúng');
  const ly = str(b.ly_do);
  if (!ly) throw badRequest('NO_REASON', 'Ghi lý do (hỏng gì, mất ở đâu)');
  const T = await tonMap(db);
  if (tonOf(T, String(b.item_id), b.noi) < sl - 1e-9) throw conflict('KHONG_DU', 'Trên kệ không có đủ số này');
  await db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'hong', NULL, ?, ?, ?, ?, ?)").bind(String(b.item_id), b.noi, -r6(sl), vnDate(), ly, v.id, v.name, nowIso()).run();
  return ok(c, { ok: true });
});

/* ================= Phiếu lấy đồ ================= */
type LayRow = { id: string; noi: Noi; user_id: string; user_name: string; st: string; han: string | null };
type LineRow = { id: number; lay_id: string; item_id: string; sl: number; tra: number | null; dung: number | null; tinh: string | null; note?: string | null };
/** Hàng mẫu trả về chỉ còn vỏ chai (chị Hoa 19/12/2026): số vỏ ghi ở ghi chú dòng "Còn vỏ N", vỏ cất lại kệ hàng mẫu thành món riêng. */
const voOf = (note: string | null | undefined) => Number(/Còn vỏ ([\d.]+)/.exec(note ?? '')?.[1] ?? 0);
const voTen = (ten: string) => `Vỏ chai ${ten} (đã dùng)`;
async function layGet(db: D1Database, id: string) {
  const p = await db.prepare('SELECT * FROM dd_lay WHERE id = ?').bind(id).first<LayRow>();
  if (!p) throw notFound('Không có phiếu này');
  const lines = ((await db.prepare('SELECT l.*, i.loai, i.ten FROM dd_lay_line l JOIN dd_item i ON i.id = l.item_id WHERE l.lay_id = ?').bind(id).all<LineRow & { loai: string; ten: string }>()).results ?? []);
  return { p, lines };
}
/** Giao đồ: trừ kệ của nơi lấy. Thiếu thì chặn. */
async function giaoStmts(db: D1Database, p: LayRow, lines: Array<LineRow & { ten: string }>, v: DdViewer, now: string) {
  const T = await tonMap(db);
  const need = new Map<string, number>();
  for (const l of lines) need.set(l.item_id, (need.get(l.item_id) ?? 0) + l.sl);
  for (const [it, q] of need) {
    const have = tonOf(T, it, p.noi);
    if (have < q - 1e-9) throw conflict('KHONG_DU', `${lines.find((l) => l.item_id === it)?.ten}: trên kệ ${DD_NOI[p.noi]} còn ${have}, phiếu cần ${q}`);
  }
  return lines.map((l) =>
    db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'giao', ?, ?, ?, ?, ?, ?)").bind(l.item_id, p.noi, -l.sl, p.id, vnDate(), 'Giao cho ' + p.user_name, v.id, v.name, now),
  );
}

/** Lập phiếu lấy đồ đã giao luôn (HCNS giao hàng mẫu / đồ mua về cho người dùng); người dùng bấm "Đã nhận đủ" ở phiếu. */
async function layGiaoLuon(db: D1Database, v: DdViewer, o: { noi: Noi; uid: string; uname: string; item_id: string; ten: string; sl: number; muc_dich: string; shoot_txt: string }) {
  const ngay = vnDate();
  const all = ((await db.prepare('SELECT id FROM dd_lay WHERE id LIKE ?').bind('PL' + ngay.slice(2, 4) + ngay.slice(5, 7) + '-%').all<{ id: string }>()).results ?? []).map((x) => x.id);
  const id = soPhieu('PL', ngay, all);
  const now = nowIso();
  const p: LayRow = { id, noi: o.noi, user_id: o.uid, user_name: o.uname, st: 'dang', han: null };
  const st: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO dd_lay (id, noi, user_id, user_name, shoot_txt, muc_dich, st, giao_by, giao_name, giao_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'dang', ?, ?, ?, ?, ?)`,
      )
      .bind(id, o.noi, o.uid, o.uname, o.shoot_txt.slice(0, 200), o.muc_dich, v.id, v.name, now, now, now),
    db.prepare('INSERT INTO dd_lay_line (lay_id, item_id, sl) VALUES (?, ?, ?)').bind(id, o.item_id, r6(o.sl)),
    ...(await giaoStmts(db, p, [{ id: 0, lay_id: id, item_id: o.item_id, sl: r6(o.sl), tra: null, dung: null, tinh: null, ten: o.ten }], v, now)),
  ];
  return { id, st };
}

doDungRoutes.post('/lay', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown> & { lines?: Array<{ item_id?: unknown; sl?: unknown }> };
  if (!isNoi(b.noi)) throw badRequest('BAD_NOI', 'Chọn lấy ở Văn phòng hay Nhà máy');
  const lines = (b.lines ?? []).map((l) => ({ item_id: str(l.item_id, 60), sl: num(l.sl) })).filter((l) => l.item_id);
  if (!lines.length) throw badRequest('NO_LINES', 'Chọn đồ cần lấy');
  if (lines.some((l) => !(l.sl > 0))) throw badRequest('BAD_QTY', 'Số lượng phải lớn hơn 0');
  const ids = [...new Set(lines.map((l) => l.item_id))];
  const items = new Map(((await db.prepare(`SELECT id, ten, loai, active FROM dd_item WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<{ id: string; ten: string; loai: string; active: number }>()).results ?? []).map((x) => [x.id, x]));
  if (ids.some((x) => !items.get(x)?.active)) throw badRequest('BAD_ITEM', 'Có đồ không còn trong danh mục');
  // HCNS lập hộ người khác được; người thường chỉ lập cho mình.
  const uid = v.hr && str(b.user_id, 60) ? str(b.user_id, 60) : v.id;
  const uname = uid === v.id ? v.name : v.m.users[uid]?.name || str(b.user_name, 80) || uid;
  if (!str(b.shoot_id, 60) && !str(b.shoot_txt) && !str(b.muc_dich)) throw badRequest('NO_MUC_DICH', 'Chọn buổi quay hoặc ghi lấy để làm gì');
  const han = typeof b.han === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(b.han) ? b.han.slice(0, 16) : null;
  const ngay = vnDate();
  const all = ((await db.prepare('SELECT id FROM dd_lay WHERE id LIKE ?').bind('PL' + ngay.slice(2, 4) + ngay.slice(5, 7) + '-%').all<{ id: string }>()).results ?? []).map((x) => x.id);
  const id = soPhieu('PL', ngay, all);
  const now = nowIso();
  const giaoLuon = v.hr && b.giao === true;
  const p: LayRow = { id, noi: b.noi, user_id: uid, user_name: uname, st: giaoLuon ? 'dang' : 'cho', han };
  const st: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO dd_lay (id, noi, user_id, user_name, shoot_id, shoot_txt, muc_dich, han, st, giao_by, giao_name, giao_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, b.noi, uid, uname, str(b.shoot_id, 60) || null, str(b.shoot_txt, 200), str(b.muc_dich), han, p.st, giaoLuon ? v.id : null, giaoLuon ? v.name : null, giaoLuon ? now : null, now, now),
    ...lines.map((l) => db.prepare('INSERT INTO dd_lay_line (lay_id, item_id, sl) VALUES (?, ?, ?)').bind(id, l.item_id, r6(l.sl))),
  ];
  if (giaoLuon) st.push(...(await giaoStmts(db, p, lines.map((l, k) => ({ id: k, lay_id: id, item_id: l.item_id, sl: r6(l.sl), tra: null, dung: null, tinh: null, ten: items.get(l.item_id)!.ten })), v, now)));
  else {
    const T = await tonMap(db);
    for (const l of lines) if (tonOf(T, l.item_id, b.noi) < l.sl - 1e-9) throw conflict('KHONG_DU', `${items.get(l.item_id)?.ten}: trên kệ ${DD_NOI[b.noi]} còn ${tonOf(T, l.item_id, b.noi)}`);
  }
  await db.batch(st);
  if (!giaoLuon) await bell(db, hrIds(v.m), v.id, `${uname} xin lấy đồ (${id})${str(b.shoot_txt, 80) ? ' · ' + str(b.shoot_txt, 80) : ''}`, 'vp_lay');
  else await bell(db, [uid], v.id, `HCNS đã giao đồ phiếu ${id}. Bấm "Đã nhận" để ký nhận.`, 'vp_lay');
  return ok(c, { id, st: p.st });
});

doDungRoutes.post('/lay/:id/giao', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needHr(v);
  const { p, lines } = await layGet(db, c.req.param('id'));
  if (p.st !== 'cho') throw conflict('SAI_BUOC', 'Phiếu không ở bước chờ giao');
  const now = nowIso();
  const st = await giaoStmts(db, p, lines, v, now);
  st.unshift(db.prepare("UPDATE dd_lay SET st = 'dang', giao_by = ?, giao_name = ?, giao_at = ?, updated_at = ? WHERE id = ? AND st = 'cho'").bind(v.id, v.name, now, now, p.id));
  await db.batch(st);
  await bell(db, [p.user_id], v.id, `HCNS đã giao đồ phiếu ${p.id}. Bấm "Đã nhận" để ký nhận.`, 'vp_lay');
  return ok(c, { id: p.id });
});

/** Người lấy ký nhận (bấm "Đã nhận đủ"). */
doDungRoutes.post('/lay/:id/ky', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const { p } = await layGet(db, c.req.param('id'));
  if (p.user_id !== v.id) throw forbidden('Chỉ người lấy ký nhận');
  if (p.st !== 'dang') throw conflict('SAI_BUOC', 'Phiếu chưa giao hoặc đã trả');
  await db.prepare('UPDATE dd_lay SET ky_nhan_at = COALESCE(ky_nhan_at, ?), updated_at = ? WHERE id = ?').bind(nowIso(), nowIso(), p.id).run();
  return ok(c, { id: p.id });
});

/** Trả đồ. Người lấy khai → chờ HCNS nhận lại; HCNS trả hộ / nhận lại → xong, cộng lại kệ. */
doDungRoutes.post('/lay/:id/tra', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const { p, lines } = await layGet(db, c.req.param('id'));
  const chu = p.user_id === v.id;
  if (!chu && !v.hr) throw forbidden('Chỉ người lấy hoặc HCNS ghi trả đồ');
  if (!['dang', 'tra_cho'].includes(p.st)) throw conflict('SAI_BUOC', 'Phiếu chưa giao hoặc đã trả xong');
  if (p.st === 'tra_cho' && !v.hr) throw conflict('DA_KHAI', 'Đã khai trả, chờ HCNS nhận lại');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as { lines?: Array<{ id?: unknown; tra?: unknown; tinh?: unknown; note?: unknown; vo?: unknown }> };
  const got = new Map((b.lines ?? []).map((l) => [Number(l.id), l]));
  const kq = lines.map((l) => {
    const g = got.get(l.id);
    const tra = g ? num(g.tra) : l.tra ?? (muonTra(l.loai) ? l.sl : 0);
    const r = traDong(l.loai, l.sl, tra, str(g?.tinh ?? l.tinh ?? '', 20));
    if (r.err) throw badRequest('BAD_TRA', `${l.ten}: ${r.err}`);
    // Hàng mẫu: phần không trả nguyên chai có thể còn vỏ (dùng hết ruột); còn lại là hết.
    const vo = l.loai === 'mau' ? r6(g && 'vo' in g ? num(g.vo) || 0 : voOf(l.note)) : 0;
    if (vo < 0 || vo > r.dung + 1e-9) throw badRequest('BAD_TRA', `${l.ten}: số vỏ chai không đúng (tối đa ${r.dung})`);
    const ghi = str(g?.note, 200).replace(/^Còn vỏ [\d.]+( · )?/, '');
    return { l, r: { ...r, dung: r6(r.dung - vo) }, vo, note: (vo > 0 ? `Còn vỏ ${vo}` + (ghi ? ' · ' : '') : '') + ghi };
  });
  const now = nowIso();
  const xong = v.hr;
  const st: D1PreparedStatement[] = kq.map(({ l, r, note }) => db.prepare('UPDATE dd_lay_line SET tra = ?, dung = ?, tinh = ?, note = ? WHERE id = ?').bind(r.tra, r.dung, r.tinh, note, l.id));
  if (xong) {
    for (const { l, r } of kq)
      if (r.tra > 0) st.push(db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'tra', ?, ?, ?, ?, ?, ?)").bind(l.item_id, p.noi, r.tra, p.id, vnDate(), 'Trả lại từ ' + p.user_name, v.id, v.name, now));
    const coVo = kq.filter((x) => x.vo > 0);
    const daCo = coVo.length ? ((await db.prepare('SELECT ma FROM dd_item').all<{ ma: string }>()).results ?? []).map((x) => x.ma) : [];
    for (const { l, vo } of coVo) {
      const ten = voTen(l.ten);
      let it = await db.prepare("SELECT id FROM dd_item WHERE ten = ? AND loai = 'mau'").bind(ten).first<{ id: string }>();
      if (!it) {
        it = { id: idNew() };
        const ma = maMoi('mau', daCo);
        daCo.push(ma);
        st.push(db.prepare("INSERT INTO dd_item (id, ma, ten, loai, dvt, gia, created_by, created_at, updated_at) VALUES (?, ?, ?, 'mau', 'vỏ', 0, ?, ?, ?)").bind(it.id, ma, ten, v.id, now, now));
      }
      st.push(db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'tra', ?, ?, ?, ?, ?, ?)").bind(it.id, p.noi, vo, p.id, vnDate(), 'Vỏ chai trả lại từ ' + p.user_name, v.id, v.name, now));
    }
    st.push(db.prepare("UPDATE dd_lay SET st = 'tra', tra_by = ?, tra_name = ?, tra_at = ?, tra_khai_at = COALESCE(tra_khai_at, ?), updated_at = ? WHERE id = ?").bind(v.id, v.name, now, now, now, p.id));
  } else st.push(db.prepare("UPDATE dd_lay SET st = 'tra_cho', tra_khai_at = ?, updated_at = ? WHERE id = ?").bind(now, now, p.id));
  await db.batch(st);
  const hong = kq.filter(({ r }) => r.tinh === 'Hỏng' || r.tinh === 'Mất');
  if (!xong) await bell(db, hrIds(v.m), v.id, `${p.user_name} trả đồ phiếu ${p.id}, chờ HCNS nhận lại`, 'vp_lay');
  else if (!chu) await bell(db, [p.user_id], v.id, `HCNS đã nhận lại đồ phiếu ${p.id}${hong.length ? ' · ' + hong.map(({ l, r }) => `${l.ten} ${r.tinh.toLowerCase()}`).join(', ') : ''}`, 'vp_lay');
  return ok(c, { id: p.id, st: xong ? 'tra' : 'tra_cho' });
});

doDungRoutes.post('/lay/:id/huy', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const { p } = await layGet(db, c.req.param('id'));
  if (p.user_id !== v.id && !v.hr) throw forbidden('Chỉ người lấy hoặc HCNS hủy phiếu');
  if (p.st !== 'cho') throw conflict('SAI_BUOC', 'Chỉ hủy được phiếu chưa giao');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  await db.prepare("UPDATE dd_lay SET st = 'huy', ly_do_huy = ?, updated_at = ? WHERE id = ?").bind(str(b.ly_do), nowIso(), p.id).run();
  return ok(c, { id: p.id });
});

/* ================= Yêu cầu hàng mẫu từ xưởng ================= */
type MauRow = { id: string; noi: Noi; user_id: string; user_name: string; pb: string; kho_code: string; sl: number; st: string; wfi?: string | null; created_at?: string; nhan_sl?: number | null; shoot_txt?: string; giao_ref?: string | null };
const mauGet = async (db: D1Database, id: string) => {
  const x = await db.prepare('SELECT * FROM dd_mau WHERE id = ?').bind(id).first<MauRow>();
  if (!x) throw notFound('Không có yêu cầu này');
  return x;
};
const xkOf = async (db: D1Database, id: string) =>
  db
    .prepare("SELECT d.id, d.no, -ROUND(SUM(m.qty), 6) AS sl FROM kho_docs d JOIN kho_moves m ON m.doc_id = d.id WHERE d.type = 'XK' AND d.status = 'OK' AND d.ref_no = ? GROUP BY d.id")
    .bind(id)
    .all<{ id: number; no: string; sl: number }>()
    .then((r) => r.results ?? []);

doDungRoutes.post('/mau', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (!isNoi(b.noi)) throw badRequest('BAD_NOI', 'Chọn nhận về Văn phòng hay Nhà máy');
  const code = str(b.kho_code, 60);
  const k = code ? await db.prepare("SELECT code, name FROM kho_items WHERE code = ? AND cls IN ('TP','HH','COMBO')").bind(code).first<{ code: string; name: string }>() : null;
  if (!k) throw badRequest('BAD_KHO_CODE', 'Chọn sản phẩm có ở kho thành phẩm');
  const sl = num(b.sl);
  if (!(sl > 0)) throw badRequest('BAD_QTY', 'Số lượng phải lớn hơn 0');
  if (!str(b.shoot_id, 60) && !str(b.shoot_txt) && !str(b.ghi_chu)) throw badRequest('NO_MUC_DICH', 'Chọn buổi quay hoặc ghi dùng để làm gì');
  const leads = leadsOf(v.m.users, v.pb, v.id);
  const st0 = mauDau({ laCeo: v.ceo, laLead: v.lead, coLead: leads.length > 0 });
  const ngay = vnDate();
  const all = ((await db.prepare('SELECT id FROM dd_mau WHERE id LIKE ?').bind('YM' + ngay.slice(2, 4) + ngay.slice(5, 7) + '-%').all<{ id: string }>()).results ?? []).map((x) => x.id);
  const id = soPhieu('YM', ngay, all);
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO dd_mau (id, noi, user_id, user_name, pb, kho_code, sl, shoot_id, shoot_txt, can_ngay, ghi_chu, st, lead_by, lead_name, lead_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, b.noi, v.id, v.name, v.pb, k.code, r6(sl), str(b.shoot_id, 60) || null, str(b.shoot_txt, 200), isDate(b.can_ngay) ? b.can_ngay : null, str(b.ghi_chu), st0,
      st0 === 'kho' ? v.id : null, st0 === 'kho' ? v.name : null, st0 === 'kho' ? now : null, now, now)
    .run();
  if (st0 === 'lead') await bell(db, leads, v.id, `${v.name} xin hàng mẫu ${r6(sl)} ${k.name} (${id}), cần duyệt`, 'vp_duyet');
  else await bell(db, await khoIds(db), v.id, `Yêu cầu hàng mẫu ${id}: xuất ${r6(sl)} ${k.name} về ${DD_NOI[b.noi]}`, 'vp_mau');
  return ok(c, { id, st: st0 });
});

doDungRoutes.post('/mau/:id/duyet', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const x = await mauGet(db, c.req.param('id'));
  if (x.st !== 'lead') throw conflict('SAI_BUOC', 'Yêu cầu không ở bước chờ Lead duyệt');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const fr: GateRow = { table: 'dd_mau', fid: 'mau', id: x.id, pb: x.pb, owner: x.user_id, wfi: x.wfi ?? null, start: x.created_at ?? '' };
  const g = await flowGate(db, fr, v.id);
  if (g.act && b.ok !== false && g.pre) return ok(c, { id: x.id, st: x.st, buoc: await flowAdvance(db, fr, g, v.id, `xin hàng mẫu ${x.id} của ${x.user_name}`) });
  if (!g.act && !v.ceo && !(v.lead && v.pb === x.pb && v.id !== x.user_id)) throw forbidden('Chỉ Lead phòng của người xin hoặc CEO duyệt');
  const now = nowIso();
  if (b.ok === false) {
    const ly = str(b.ly_do);
    if (!ly) throw badRequest('NO_REASON', 'Ghi lý do trả lại');
    await db.prepare("UPDATE dd_mau SET st = 'tl', ly_do = ?, lead_by = ?, lead_name = ?, lead_at = ?, updated_at = ? WHERE id = ?").bind(ly, v.id, v.name, now, now, x.id).run();
    await bell(db, [x.user_id], v.id, `Yêu cầu hàng mẫu ${x.id} bị trả lại: ${ly}`, 'vp_mau');
    return ok(c, { id: x.id, st: 'tl' });
  }
  await db.prepare("UPDATE dd_mau SET st = 'kho', lead_by = ?, lead_name = ?, lead_at = ?, updated_at = ? WHERE id = ?").bind(v.id, v.name, now, now, x.id).run();
  await bell(db, await khoIds(db), v.id, `Yêu cầu hàng mẫu ${x.id} đã duyệt: xuất ${x.sl} ${x.kho_code} về ${DD_NOI[x.noi]}`, 'vp_mau');
  return ok(c, { id: x.id, st: 'kho' });
});

/** HCNS nhận hàng mẫu về: phải có phiếu xuất kho (XK, ref_no = mã yêu cầu). Số nhận = số kho đã xuất. Hàng mẫu chưa có trong danh mục thì tự thêm. */
doDungRoutes.post('/mau/:id/nhan', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needHr(v);
  const x = await mauGet(db, c.req.param('id'));
  if (x.st !== 'kho') throw conflict('SAI_BUOC', 'Yêu cầu chưa tới bước nhận');
  const docs = await xkOf(db, x.id);
  if (!docs.length) throw conflict('CHUA_XUAT', 'Kho chưa lập phiếu xuất kho cho yêu cầu này');
  const sl = r6(docs.reduce((t, d) => t + d.sl, 0));
  const now = nowIso();
  let it = await db.prepare('SELECT id FROM dd_item WHERE kho_code = ?').bind(x.kho_code).first<{ id: string }>();
  const st: D1PreparedStatement[] = [];
  if (!it) {
    const k = await db.prepare('SELECT name, unit FROM kho_items WHERE code = ?').bind(x.kho_code).first<{ name: string; unit: string }>();
    const all = ((await db.prepare('SELECT ma FROM dd_item').all<{ ma: string }>()).results ?? []).map((r) => r.ma);
    it = { id: idNew() };
    st.push(
      db.prepare("INSERT INTO dd_item (id, ma, ten, loai, dvt, kho_code, gia, created_by, created_at, updated_at) VALUES (?, ?, ?, 'mau', ?, ?, 0, ?, ?, ?)").bind(it.id, all.includes(x.kho_code) ? maMoi('mau', all) : x.kho_code, k?.name ?? x.kho_code, k?.unit || 'cái', x.kho_code, v.id, now, now),
    );
  }
  st.push(
    db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'mau', ?, ?, ?, ?, ?, ?)").bind(it.id, x.noi, sl, x.id, vnDate(), 'Kho xuất ' + docs.map((d) => d.no).join(', '), v.id, v.name, now),
    db.prepare("UPDATE dd_mau SET st = 'xong', nhan_by = ?, nhan_name = ?, nhan_at = ?, nhan_sl = ?, updated_at = ? WHERE id = ? AND st = 'kho'").bind(v.id, v.name, now, sl, now, x.id),
  );
  await db.batch(st);
  await bell(db, [x.user_id], v.id, `Hàng mẫu ${x.id} đã về ${DD_NOI[x.noi]}: ${sl} ${x.kho_code}`, 'vp_mau');
  return ok(c, { id: x.id, sl });
});

/** HCNS giao hàng mẫu đã nhận về cho người xin (phiếu lấy đồ đã giao); người xin bấm "Đã nhận đủ". */
doDungRoutes.post('/mau/:id/giao', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needHr(v);
  const x = await mauGet(db, c.req.param('id'));
  if (x.st !== 'xong') throw conflict('SAI_BUOC', 'Hàng mẫu chưa nhận về');
  if (x.giao_ref) throw conflict('DA_GIAO', 'Đã giao cho người xin rồi');
  const it = await db.prepare('SELECT id, ten FROM dd_item WHERE kho_code = ?').bind(x.kho_code).first<{ id: string; ten: string }>();
  if (!it) throw conflict('KHONG_CO', 'Chưa có món hàng mẫu này trong danh mục');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const sl = num(b.sl) > 0 ? num(b.sl) : Number(x.nhan_sl ?? x.sl);
  const L = await layGiaoLuon(db, v, { noi: x.noi, uid: x.user_id, uname: x.user_name, item_id: it.id, ten: it.ten, sl, muc_dich: 'Hàng mẫu ' + x.id, shoot_txt: x.shoot_txt ?? '' });
  await db.batch([...L.st, db.prepare('UPDATE dd_mau SET giao_ref = ?, updated_at = ? WHERE id = ? AND giao_ref IS NULL').bind(L.id, nowIso(), x.id)]);
  await bell(db, [x.user_id], v.id, `HCNS đã giao hàng mẫu ${x.id} (${r6(sl)} ${it.ten}). Bấm "Đã nhận" khi cầm hàng.`, 'vp_toi');
  return ok(c, { id: x.id, lay_id: L.id });
});

/** Gửi lại yêu cầu hàng mẫu bị trả lại (sau khi sửa). */
doDungRoutes.post('/mau/:id/gui-lai', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const x = await mauGet(db, c.req.param('id'));
  if (x.user_id !== v.id) throw forbidden('Chỉ người xin gửi lại');
  if (x.st !== 'tl') throw conflict('SAI_BUOC', 'Yêu cầu không ở bước bị trả lại');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const sl = num(b.sl) > 0 ? r6(num(b.sl)) : x.sl;
  const leads = leadsOf(v.m.users, x.pb, v.id);
  const st0 = mauDau({ laCeo: v.ceo, laLead: v.lead, coLead: leads.length > 0 });
  const now = nowIso();
  const lead = st0 === 'kho';
  await db
    .prepare('UPDATE dd_mau SET st = ?, sl = ?, ghi_chu = COALESCE(NULLIF(?, \'\'), ghi_chu), ly_do = NULL, wfi = NULL, lead_by = ?, lead_name = ?, lead_at = ?, updated_at = ? WHERE id = ?')
    .bind(st0, sl, str(b.ghi_chu), lead ? v.id : null, lead ? v.name : null, lead ? now : null, now, x.id)
    .run();
  if (st0 === 'lead') await bell(db, leads, v.id, `${v.name} gửi lại yêu cầu hàng mẫu ${x.id}, cần duyệt`, 'vp_duyet');
  else await bell(db, await khoIds(db), v.id, `Yêu cầu hàng mẫu ${x.id}: xuất ${sl} ${x.kho_code} về ${DD_NOI[x.noi]}`, 'vp_mau');
  return ok(c, { id: x.id, st: st0 });
});

doDungRoutes.post('/mau/:id/huy', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const x = await mauGet(db, c.req.param('id'));
  if (x.user_id !== v.id && !v.hr && !v.ceo) throw forbidden('Chỉ người xin hoặc HCNS hủy');
  if (!['lead', 'kho', 'tl'].includes(x.st)) throw conflict('SAI_BUOC', 'Yêu cầu đã xong, không hủy được');
  if ((await xkOf(db, x.id)).length) throw conflict('DA_XUAT', 'Kho đã xuất phiếu cho yêu cầu này: nhờ kho hủy phiếu xuất trước');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  await db.prepare("UPDATE dd_mau SET st = 'huy', ly_do = ?, updated_at = ? WHERE id = ?").bind(str(b.ly_do) || 'Hủy', nowIso(), x.id).run();
  return ok(c, { id: x.id });
});

/* ================= Đề nghị mua đồ dùng ================= */
type MuaRow = { id: string; noi: Noi; user_id: string; user_name: string; pb: string; item_id: string | null; ten: string; loai: string; sl: number; dvt: string; gia: number; st: string; wfi?: string | null; updated_at?: string; ql_at?: string | null; ceo_at?: string | null; thuc_sl?: number | null; giao_ref?: string | null };
/** Đề nghị mua từ ngưỡng chi (mặc định 5 triệu) phải CEO duyệt trên phiếu, sau Quản lý mua hàng (chị Hoa duyệt demo 19/12/2026).
 *  Bảng không có trạng thái riêng: chờ CEO = st 'ql' đã có ql_at mà chưa có ceo_at. */
export const muaChoCeo = (x: { st: string; ql_at?: string | null; ceo_at?: string | null }) => x.st === 'ql' && !!x.ql_at && !x.ceo_at;
const canCeo = async (db: D1Database, sl: number, gia: number) => Math.round(r6(sl) * gia) >= (await loadCeoSpend(db));
const muaGet = async (db: D1Database, id: string) => {
  const x = await db.prepare('SELECT * FROM dd_mua WHERE id = ?').bind(id).first<MuaRow>();
  if (!x) throw notFound('Không có đề nghị này');
  return x;
};

doDungRoutes.post('/mua', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (!isNoi(b.noi)) throw badRequest('BAD_NOI', 'Chọn mua cho Văn phòng hay Nhà máy');
  const itemId = str(b.item_id, 60) || null;
  const it = itemId ? await db.prepare('SELECT id, ten, loai, dvt FROM dd_item WHERE id = ?').bind(itemId).first<{ id: string; ten: string; loai: string; dvt: string }>() : null;
  if (itemId && !it) throw badRequest('BAD_ITEM', 'Không có đồ này trong danh mục');
  const ten = it?.ten ?? str(b.ten, 200);
  if (!ten) throw badRequest('NO_TEN', 'Ghi đồ cần mua');
  const loai = it?.loai ?? (isLoai(b.loai) ? b.loai : 'th');
  const sl = num(b.sl);
  if (!(sl > 0)) throw badRequest('BAD_QTY', 'Số lượng phải lớn hơn 0');
  const gia = Math.round(num(b.gia));
  if (!(gia >= 0)) throw badRequest('BAD_PRICE', 'Ghi đơn giá dự kiến');
  const ly = str(b.ly_do);
  if (!ly) throw badRequest('NO_REASON', 'Ghi lý do cần mua');
  const leads = leadsOf(v.m.users, v.pb, v.id);
  const d0 = muaDau({ laCeo: v.ceo, laLead: v.lead, coLead: leads.length > 0, laQl: v.ql });
  const qlOk = d0 === 'mua';
  const st0 = qlOk && !v.ceo && (await canCeo(db, sl, gia)) ? 'ql' : d0;
  const ngay = vnDate();
  const all = ((await db.prepare('SELECT id FROM dd_mua WHERE id LIKE ?').bind('DM' + ngay.slice(2, 4) + ngay.slice(5, 7) + '-%').all<{ id: string }>()).results ?? []).map((x) => x.id);
  const id = soPhieu('DM', ngay, all);
  const now = nowIso();
  const leadOk = st0 !== 'lead';
  await db
    .prepare(
      `INSERT INTO dd_mua (id, noi, user_id, user_name, pb, item_id, ten, loai, sl, dvt, gia, ly_do, link, st, lead_by, lead_name, lead_at, ql_by, ql_name, ql_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, b.noi, v.id, v.name, v.pb, it?.id ?? null, ten, loai, r6(sl), it?.dvt ?? (str(b.dvt, 20) || 'cái'), gia, ly, str(b.link, 500), st0,
      leadOk ? v.id : null, leadOk ? v.name : null, leadOk ? now : null, qlOk ? v.id : null, qlOk ? v.name : null, qlOk ? now : null, now, now)
    .run();
  const tt = Math.round(r6(sl) * gia).toLocaleString('vi-VN');
  if (st0 === 'lead') await bell(db, leads, v.id, `${v.name} đề nghị mua ${ten} (${tt} đ, ${id}), cần duyệt`, 'vp_duyet');
  else if (st0 === 'ql' && qlOk) await bell(db, await ceoIds(db), v.id, `Đề nghị mua ${ten} (${tt} đ, ${id}) cần CEO duyệt`, 'vp_duyet');
  else if (st0 === 'ql') await bell(db, await qlIds(db), v.id, `Đề nghị mua ${ten} (${tt} đ, ${id}) cần Quản lý mua hàng duyệt`, 'vp_duyet');
  else await bell(db, hrIds(v.m), v.id, `Đề nghị mua ${ten} (${id}) đã duyệt, chờ mua`, 'vp_mua');
  return ok(c, { id, st: st0 });
});

doDungRoutes.post('/mua/:id/duyet', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const x = await muaGet(db, c.req.param('id'));
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const now = nowIso();
  let next: 'ql' | 'mua';
  let buoc: 'lead' | 'ql' | 'ceo';
  if (x.st === 'lead') {
    const fr: GateRow = { table: 'dd_mua', fid: 'mua', id: x.id, pb: x.pb, owner: x.user_id, wfi: x.wfi ?? null, start: x.updated_at ?? '' };
    const g = await flowGate(db, fr, v.id);
    if (g.act && b.ok !== false && g.pre) return ok(c, { id: x.id, st: x.st, buoc: await flowAdvance(db, fr, g, v.id, `đề nghị mua ${x.ten} (${x.id})`) });
    if (!g.act && !v.ceo && !(v.lead && v.pb === x.pb && v.id !== x.user_id)) throw forbidden('Chỉ Lead phòng của người đề nghị hoặc CEO duyệt');
    buoc = 'lead';
    next = v.ceo ? 'mua' : muaSauLead(v.ql);
  } else if (muaChoCeo(x)) {
    if (!v.ceo) throw forbidden('Khoản này chờ CEO duyệt');
    buoc = 'ceo';
    next = 'mua';
  } else if (x.st === 'ql') {
    if (!v.ql) throw forbidden('Chỉ Quản lý mua hàng hoặc CEO duyệt');
    buoc = 'ql';
    next = 'mua';
  } else throw conflict('SAI_BUOC', 'Đề nghị không ở bước chờ duyệt');
  if (b.ok === false) {
    const ly = str(b.ly_do);
    if (!ly) throw badRequest('NO_REASON', 'Ghi cần sửa gì');
    await db.prepare("UPDATE dd_mua SET st = 'tl', ly_do_tl = ?, updated_at = ? WHERE id = ?").bind(ly, now, x.id).run();
    await bell(db, [x.user_id], v.id, `Đề nghị mua ${x.id} cần sửa: ${ly}`, 'vp_toi');
    return ok(c, { id: x.id, st: 'tl' });
  }
  // Từ ngưỡng chi: Quản lý mua hàng duyệt xong vẫn chờ CEO duyệt.
  const choCeo = next === 'mua' && !v.ceo && buoc !== 'ceo' && (await canCeo(db, x.sl, x.gia));
  const st = choCeo ? 'ql' : next;
  const cols: string[] = [];
  if (buoc === 'lead') cols.push('lead');
  if ((buoc === 'lead' && next === 'mua') || buoc === 'ql') cols.push('ql');
  if (v.ceo) cols.push('ceo');
  const set = cols.map((k) => `${k}_by = ?1, ${k}_name = ?2, ${k}_at = ?3`).join(', ');
  await db.prepare(`UPDATE dd_mua SET ${set}, st = ?4, updated_at = ?3 WHERE id = ?5`).bind(v.id, v.name, now, st, x.id).run();
  const tt = Math.round(x.sl * x.gia).toLocaleString('vi-VN');
  if (choCeo) await bell(db, await ceoIds(db), v.id, `Đề nghị mua ${x.ten} (${tt} đ, ${x.id}) cần CEO duyệt`, 'vp_duyet');
  else if (st === 'ql') await bell(db, await qlIds(db), v.id, `Đề nghị mua ${x.ten} (${x.id}) Lead đã duyệt, cần Quản lý mua hàng duyệt`, 'vp_duyet');
  else await bell(db, [...hrIds(v.m), x.user_id], v.id, `Đề nghị mua ${x.ten} (${x.id}) đã duyệt, chờ mua`, 'vp_mua');
  return ok(c, { id: x.id, st: choCeo ? 'ceo' : st });
});

/** Mua về: nhập tồn nơi mua cho. Đồ chưa có trong danh mục thì tự thêm. pc_id = mã phiếu chi nháp trình duyệt ghi vào Sổ chi phí. */
doDungRoutes.post('/mua/:id/xong', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  if (!v.hr && !v.ql) throw forbidden('Chỉ HCNS hoặc Quản lý mua hàng ghi mua về');
  const x = await muaGet(db, c.req.param('id'));
  if (x.st !== 'mua') throw conflict('SAI_BUOC', 'Đề nghị chưa duyệt xong hoặc đã mua');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const sl = num(b.thuc_sl);
  if (!(sl > 0)) throw badRequest('BAD_QTY', 'Ghi số thực nhận');
  const tien = Math.round(num(b.thuc_tien));
  if (!(tien >= 0)) throw badRequest('BAD_MONEY', 'Ghi số tiền thực trả');
  const ngay = isDate(b.ngay_mua) ? b.ngay_mua : vnDate();
  const now = nowIso();
  const st: D1PreparedStatement[] = [];
  let itemId = x.item_id;
  if (!itemId) {
    const all = ((await db.prepare('SELECT ma FROM dd_item').all<{ ma: string }>()).results ?? []).map((r) => r.ma);
    const loai = (isLoai(x.loai) && x.loai !== 'mau' ? x.loai : 'th') as Loai;
    itemId = idNew();
    st.push(
      db
        .prepare(`INSERT INTO dd_item (id, ma, ten, loai, dvt, gia, cho_vp, cho_nm, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(itemId, maMoi(loai, all), x.ten, loai, x.dvt, Math.round(tien / sl), x.noi === 'vp' ? str(b.cho, 120) : '', x.noi === 'nm' ? str(b.cho, 120) : '', v.id, now, now),
    );
  } else if (tien > 0) st.push(db.prepare('UPDATE dd_item SET gia = ?, updated_at = ? WHERE id = ?').bind(Math.round(tien / sl), now, itemId));
  st.push(
    db.prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at) VALUES (?, ?, ?, 'mua', ?, ?, ?, ?, ?, ?)").bind(itemId, x.noi, r6(sl), x.id, ngay, 'Mua về', v.id, v.name, now),
    db
      .prepare("UPDATE dd_mua SET st = 'xong', item_id = ?, thuc_sl = ?, thuc_tien = ?, tra_bang = ?, ngay_mua = ?, pc_id = ?, xong_by = ?, xong_name = ?, xong_at = ?, updated_at = ? WHERE id = ? AND st = 'mua'")
      .bind(itemId, r6(sl), tien, str(b.tra_bang, 60), ngay, str(b.pc_id, 60) || null, v.id, v.name, now, now, x.id),
  );
  await db.batch(st);
  await bell(db, [x.user_id], v.id, `Đồ đề nghị ${x.id} (${x.ten}) đã mua về ${DD_NOI[x.noi]}`, 'vp_mua');
  return ok(c, { id: x.id, item_id: itemId });
});

/** Giao đồ mua về cho người dùng. Máy có mã riêng: trình duyệt đã thêm máy và cấp phát ở Thiết bị (tb_ids), ở đây chỉ ghi lại;
 *  đồ đếm số lượng: lập phiếu lấy đồ đã giao. Người dùng bấm "Đã nhận". */
doDungRoutes.post('/mua/:id/giao', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  if (!v.hr && !v.ql) throw forbidden('Chỉ HCNS hoặc Quản lý mua hàng giao');
  const x = await muaGet(db, c.req.param('id'));
  if (x.st !== 'xong' || !x.item_id) throw conflict('SAI_BUOC', 'Đồ chưa mua về');
  if (x.giao_ref) throw conflict('DA_GIAO', 'Đã giao cho người dùng rồi');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const now = nowIso();
  const tbIds = Array.isArray(b.tb_ids) ? b.tb_ids.map((t) => str(t, 60)).filter(Boolean) : [];
  if (tbIds.length) {
    const r = await db.prepare(`SELECT id FROM dd_tb WHERE id IN (${tbIds.map(() => '?').join(',')})`).bind(...tbIds).all<{ id: string }>();
    if ((r.results ?? []).length !== tbIds.length) throw badRequest('BAD_TB', 'Không có máy này');
    await db.prepare('UPDATE dd_mua SET giao_ref = ?, updated_at = ? WHERE id = ? AND giao_ref IS NULL').bind('TB:' + tbIds.join(','), now, x.id).run();
    return ok(c, { id: x.id });
  }
  const it = await db.prepare('SELECT id, ten FROM dd_item WHERE id = ?').bind(x.item_id).first<{ id: string; ten: string }>();
  if (!it) throw conflict('KHONG_CO', 'Không có món này trong danh mục');
  const uid = str(b.user_id, 60) || x.user_id;
  const uname = uid === x.user_id ? x.user_name : v.m.users[uid]?.name || uid;
  const sl = num(b.sl) > 0 ? num(b.sl) : Number(x.thuc_sl ?? x.sl);
  const L = await layGiaoLuon(db, v, { noi: x.noi, uid, uname, item_id: it.id, ten: it.ten, sl, muc_dich: 'Đề nghị mua ' + x.id, shoot_txt: '' });
  await db.batch([...L.st, db.prepare('UPDATE dd_mua SET giao_ref = ?, updated_at = ? WHERE id = ? AND giao_ref IS NULL').bind(L.id, now, x.id)]);
  await bell(db, [uid], v.id, `HCNS đã giao ${r6(sl)} ${it.ten} (${x.id}). Bấm "Đã nhận" khi cầm đồ.`, 'vp_toi');
  return ok(c, { id: x.id, lay_id: L.id });
});

doDungRoutes.post('/mua/:id/huy', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const x = await muaGet(db, c.req.param('id'));
  if (x.user_id !== v.id && !v.hr && !v.ceo) throw forbidden('Chỉ người đề nghị hoặc HCNS hủy');
  if (!['lead', 'ql', 'mua', 'tl'].includes(x.st)) throw conflict('SAI_BUOC', 'Đề nghị đã mua, không hủy được');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  await db.prepare("UPDATE dd_mua SET st = 'huy', ly_do_tl = ?, updated_at = ? WHERE id = ?").bind(str(b.ly_do) || 'Hủy', nowIso(), x.id).run();
  return ok(c, { id: x.id });
});

/** Gửi lại đề nghị bị trả lại (sau khi sửa). */
doDungRoutes.post('/mua/:id/gui-lai', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const x = await muaGet(db, c.req.param('id'));
  if (x.user_id !== v.id) throw forbidden('Chỉ người đề nghị gửi lại');
  if (x.st !== 'tl') throw conflict('SAI_BUOC', 'Đề nghị không ở bước cần sửa');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const sl = Number.isFinite(num(b.sl)) && num(b.sl) > 0 ? r6(num(b.sl)) : x.sl;
  const gia = Number.isFinite(num(b.gia)) && num(b.gia) >= 0 ? Math.round(num(b.gia)) : x.gia;
  const leads = leadsOf(v.m.users, x.pb, v.id);
  const d0 = muaDau({ laCeo: v.ceo, laLead: v.lead, coLead: leads.length > 0, laQl: v.ql });
  const qlOk = d0 === 'mua';
  const st0 = qlOk && !v.ceo && (await canCeo(db, sl, gia)) ? 'ql' : d0;
  const now = nowIso();
  const L = d0 !== 'lead' ? [v.id, v.name, now] : [null, null, null];
  const Q = qlOk ? [v.id, v.name, now] : [null, null, null];
  await db
    .prepare(
      `UPDATE dd_mua SET st = ?, sl = ?, gia = ?, ly_do = COALESCE(NULLIF(?, ''), ly_do), ly_do_tl = NULL, wfi = NULL,
       lead_by = ?, lead_name = ?, lead_at = ?, ql_by = ?, ql_name = ?, ql_at = ?, ceo_by = NULL, ceo_name = NULL, ceo_at = NULL, updated_at = ? WHERE id = ?`,
    )
    .bind(st0, sl, gia, str(b.ly_do), ...L, ...Q, now, x.id)
    .run();
  if (st0 === 'lead') await bell(db, leads, v.id, `${v.name} gửi lại đề nghị mua ${x.ten} (${x.id})`, 'vp_duyet');
  else if (st0 === 'ql' && qlOk) await bell(db, await ceoIds(db), v.id, `Đề nghị mua ${x.ten} (${x.id}) gửi lại, cần CEO duyệt`, 'vp_duyet');
  else if (st0 === 'ql') await bell(db, await qlIds(db), v.id, `Đề nghị mua ${x.ten} (${x.id}) gửi lại, cần Quản lý mua hàng duyệt`, 'vp_duyet');
  return ok(c, { id: x.id, st: st0 });
});

/* ================= Mua đồ → Đồ dùng; Tài sản & CCDC đọc cùng danh sách (chị Hoa duyệt demo 02/12/2026) ================= */
/** Ngày bắt đầu nối với sổ Tài sản: lần mua / khai báo trước ngày này đã có ở sổ (nạp từ MISA hoặc gắn tay ts_ma). */
export const DD_KT_TU = '2026-12-02';
const needKt = (v: DdViewer) => {
  if (!v.kt) throw forbidden('Chỉ Kế toán hoặc CEO làm việc này');
};
type MuaLine = { item_id?: unknown; ten?: unknown; mua?: unknown; noi?: unknown; sl?: unknown; gia?: unknown; dvt?: unknown };
/** Tìm món theo id, theo mã kho, hoặc cùng tên + cùng loại; không có thì tạo. Trả id món và câu lệnh tạo (nếu có). */
async function itemCho(
  db: D1Database,
  l: { item_id: string; ten: string; loai: Loai; kt: Kt | null; dvt: string; gia: number; kho_code?: string | null },
  all: string[],
  v: { id: string },
  now: string,
) {
  if (l.item_id) {
    const x = await db.prepare('SELECT id FROM dd_item WHERE id = ?').bind(l.item_id).first<{ id: string }>();
    if (x) return { id: x.id, st: null as D1PreparedStatement | null };
  }
  const same = l.kho_code
    ? await db.prepare('SELECT id FROM dd_item WHERE kho_code = ? AND active = 1').bind(l.kho_code).first<{ id: string }>()
    : await db.prepare("SELECT id FROM dd_item WHERE lower(ten) = lower(?) AND loai = ? AND COALESCE(kt, '') = ? AND active = 1").bind(l.ten, l.loai, l.kt ?? '').first<{ id: string }>();
  if (same) return { id: same.id, st: null };
  const id = idNew();
  const ma = maMoi(l.loai, all, l.kt);
  all.push(ma);
  return {
    id,
    st: db
      .prepare('INSERT INTO dd_item (id, ma, ten, loai, dvt, kho_code, gia, kt, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, ma, l.ten, l.loai, l.dvt || 'cái', l.kho_code ?? null, l.gia, l.kt, v.id, now, now),
  };
}

/**
 * Phiếu chi có món đồ (Ghi phiếu chi, tích "Khoản này là mua đồ"): phiếu vào sổ (Kế toán duyệt) thì trình duyệt gọi đây.
 * ref = mã phiếu chi; gọi lại cùng ref không cộng lần hai.
 */
doDungRoutes.post('/nhap-mua', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needKt(v);
  const b = ((await c.req.json().catch(() => null)) ?? {}) as { ref?: unknown; ct?: unknown; ngay?: unknown; lines?: MuaLine[] };
  const ref = str(b.ref, 80);
  if (!ref) throw badRequest('NO_REF', 'Thiếu mã phiếu chi');
  if (await db.prepare("SELECT 1 FROM dd_move WHERE ref = ? AND kind = 'mua' LIMIT 1").bind(ref).first()) return ok(c, { skip: true, n: 0 });
  const ngay = isDate(b.ngay) ? b.ngay : vnDate();
  const now = nowIso();
  const all = ((await db.prepare('SELECT ma FROM dd_item').all<{ ma: string }>()).results ?? []).map((x) => x.ma);
  const st: D1PreparedStatement[] = [];
  let n = 0;
  for (const l of Array.isArray(b.lines) ? b.lines : []) {
    const ml = muaLoai(l.mua);
    const sl = num(l.sl);
    const ten = str(l.ten, 200);
    if (!ml || !isNoi(l.noi) || !(sl > 0) || (!ten && !l.item_id)) continue;
    const gia = Math.max(0, Math.round(num(l.gia) || 0));
    const it = await itemCho(db, { item_id: str(l.item_id, 60), ten: ten || '?', loai: ml.loai, kt: ml.kt, dvt: str(l.dvt, 20), gia }, all, v, now);
    if (it.st) st.push(it.st);
    else if (gia > 0) st.push(db.prepare('UPDATE dd_item SET gia = ?, updated_at = ? WHERE id = ?').bind(gia, now, it.id));
    st.push(
      db
        .prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at, gia) VALUES (?, ?, ?, 'mua', ?, ?, ?, ?, ?, ?, ?)")
        .bind(it.id, l.noi, r6(sl), ref, ngay, 'Phiếu chi ' + (str(b.ct, 40) || ref), v.id, v.name, now, gia),
    );
    n++;
  }
  if (st.length) await db.batch(st);
  return ok(c, { n });
});

/**
 * Kế toán ghi tăng tài sản / công cụ không qua phiếu chi có món (mua nợ, khai báo…): tạo luôn món ở Thiết bị – đồ dùng
 * với số lượng, nơi để để HCNS theo dõi. ref = id dòng ở sổ Tài sản; gọi lại cùng ref trả món đã tạo.
 */
doDungRoutes.post('/tu-taisan', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needKt(v);
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const ref = 'TS:' + str(b.ref, 60);
  if (ref === 'TS:') throw badRequest('NO_REF', 'Thiếu mã dòng tài sản');
  const da = await db.prepare("SELECT id, item_id FROM dd_move WHERE ref = ? AND kind = 'dau' LIMIT 1").bind(ref).first<{ id: number; item_id: string }>();
  if (da) return ok(c, { item_id: da.item_id, move_id: da.id });
  const kt: Kt = b.kt === 'TS' ? 'TS' : 'CC';
  const sl = num(b.sl);
  if (!(sl > 0)) throw badRequest('BAD_QTY', 'Ghi số lượng');
  if (!isNoi(b.noi)) throw badRequest('BAD_NOI', 'Chọn để ở Văn phòng hay Nhà máy');
  const ten = str(b.ten, 200);
  if (!ten) throw badRequest('NO_TEN', 'Ghi tên');
  const now = nowIso();
  const gia = Math.max(0, Math.round(num(b.gia) || 0));
  const all = ((await db.prepare('SELECT ma FROM dd_item').all<{ ma: string }>()).results ?? []).map((x) => x.ma);
  const it = await itemCho(db, { item_id: '', ten, loai: 'cc', kt, dvt: str(b.dvt, 20), gia }, all, v, now);
  await db.batch([
    ...(it.st ? [it.st] : []),
    db
      .prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at, gia) VALUES (?, ?, ?, 'dau', ?, ?, 'Kế toán ghi tăng', ?, ?, ?, ?)")
      .bind(it.id, b.noi, r6(sl), ref, isDate(b.ngay) ? b.ngay : vnDate(), v.id, v.name, now, gia),
  ]);
  const mv = await db.prepare("SELECT id FROM dd_move WHERE ref = ? AND kind = 'dau' LIMIT 1").bind(ref).first<{ id: number }>();
  return ok(c, { item_id: it.id, move_id: mv?.id ?? null });
});

/**
 * Cho trang Tài sản & CCDC (Kế toán): các món có ở sổ (kt), tồn từng nơi, ai đang giữ (phiếu lấy đồ chưa trả),
 * các lần mua / khai báo từ DD_KT_TU (chờ ghi tăng nếu sổ chưa trỏ tới), các lần HCNS báo hỏng / mất.
 */
doDungRoutes.get('/kt', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  needKt(v);
  const [items, T, giu, vao, hong] = await Promise.all([
    db.prepare('SELECT id, ma, ten, loai, dvt, kho_code, ts_ma, gia, kt FROM dd_item WHERE kt IS NOT NULL').all<ItemRow>(),
    tonMap(db),
    db
      .prepare("SELECT l.item_id, p.user_name, SUM(l.sl) AS sl FROM dd_lay_line l JOIN dd_lay p ON p.id = l.lay_id WHERE p.st IN ('dang','tra_cho') GROUP BY l.item_id, p.user_name")
      .all<{ item_id: string; user_name: string; sl: number }>(),
    db
      .prepare("SELECT m.id, m.item_id, m.noi, m.qty, m.kind, m.ref, m.ngay, m.note, m.gia FROM dd_move m JOIN dd_item i ON i.id = m.item_id WHERE i.kt IS NOT NULL AND m.kind IN ('mua','dau') AND m.created_at >= ? ORDER BY m.id")
      .bind(DD_KT_TU)
      .all(),
    db
      .prepare("SELECT m.id, m.item_id, m.noi, m.qty, m.ngay, m.note, m.by_name FROM dd_move m JOIN dd_item i ON i.id = m.item_id WHERE i.kt IS NOT NULL AND m.kind = 'hong' AND m.created_at >= ? ORDER BY m.id DESC")
      .bind(DD_KT_TU)
      .all(),
  ]);
  const G = new Map<string, Array<{ ai: string; sl: number }>>();
  for (const g of giu.results ?? []) (G.get(g.item_id) ?? G.set(g.item_id, []).get(g.item_id)!).push({ ai: g.user_name, sl: g.sl });
  return ok(c, {
    items: (items.results ?? []).map((i) => ({ ...i, ton: { vp: tonOf(T, i.id, 'vp'), nm: tonOf(T, i.id, 'nm') }, giu: G.get(i.id) ?? [] })),
    vao: vao.results ?? [],
    hong: hong.results ?? [],
  });
});

/** Số chờ cho menu (đếm theo việc của người đang xem). */
doDungRoutes.get('/cho', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const one = (sql: string, ...a: unknown[]) => db.prepare(sql).bind(...a).first<{ n: number }>().then((r) => r?.n ?? 0);
  const [layCho, layTra, mauLead, mauKho, muaLead, muaQl, muaMua, toi] = await Promise.all([
    v.hr ? one("SELECT COUNT(*) AS n FROM dd_lay WHERE st = 'cho'") : 0,
    v.hr ? one("SELECT COUNT(*) AS n FROM dd_lay WHERE st = 'tra_cho'") : 0,
    v.ceo ? one("SELECT COUNT(*) AS n FROM dd_mau WHERE st = 'lead'") : v.lead ? one("SELECT COUNT(*) AS n FROM dd_mau WHERE st = 'lead' AND pb = ? AND user_id <> ?", v.pb, v.id) : 0,
    v.kho || v.hr ? one("SELECT COUNT(*) AS n FROM dd_mau WHERE st = 'kho'") : 0,
    v.ceo ? one("SELECT COUNT(*) AS n FROM dd_mua WHERE st = 'lead'") : v.lead ? one("SELECT COUNT(*) AS n FROM dd_mua WHERE st = 'lead' AND pb = ? AND user_id <> ?", v.pb, v.id) : 0,
    v.ql ? one("SELECT COUNT(*) AS n FROM dd_mua WHERE st = 'ql'") : 0,
    v.hr || v.ql ? one("SELECT COUNT(*) AS n FROM dd_mua WHERE st = 'mua'") : 0,
    one("SELECT COUNT(*) AS n FROM dd_lay WHERE user_id = ? AND st IN ('dang','tra_cho')", v.id),
  ]);
  const muaCeo = v.ceo ? await one("SELECT COUNT(*) AS n FROM dd_mua WHERE st = 'ql' AND ql_at IS NOT NULL AND ceo_at IS NULL").catch(() => 0) : 0;
  const muaQlChua = v.ql ? await one("SELECT COUNT(*) AS n FROM dd_mua WHERE st = 'ql' AND ql_at IS NULL").catch(() => muaQl) : 0;
  return ok(c, { lay: layCho + layTra, mau: mauLead + mauKho, mua: muaLead + muaQl + muaMua, toi, duyet: mauLead + muaLead + muaQlChua + muaCeo, me: { hr: v.hr, kho: v.kho, ql: v.ql, lead: v.lead, ceo: v.ceo } });
});

/** Cron 8 giờ sáng: nhắc phiếu lấy đồ quá hạn trả (người lấy + HCNS). Gọi từ index.ts. */
export async function doDungReminders(db: D1Database, now: Date = new Date(), opts: { anyHour?: boolean } = {}): Promise<Record<string, unknown>> {
  const vn = new Date(now.getTime() + 7 * 3600e3);
  if (!opts.anyHour && vn.getUTCHours() !== 8) return { skipped: 'chưa tới 8 giờ' };
  let rows: LayRow[] = [];
  try {
    rows = ((await db.prepare("SELECT id, noi, user_id, user_name, st, han FROM dd_lay WHERE st IN ('dang','tra_cho') AND han IS NOT NULL").all<LayRow>()).results ?? []).filter((p) => quaHan(p.han, vn.toISOString()));
  } catch {
    return { skipped: 'chưa có bảng dd_lay' };
  }
  if (!rows.length) return { qua_han: 0 };
  const m = await loadMembers(db, 'cron');
  for (const p of rows) await bell(db, [p.user_id], '', `Phiếu lấy đồ ${p.id} đã quá hạn trả (${p.han?.replace('T', ' ')}). Trả đồ cho HCNS và bấm "Trả đồ".`, 'vp_toi');
  await bell(db, hrIds(m), '', `${rows.length} phiếu lấy đồ quá hạn trả: ${rows.map((p) => `${p.id} (${p.user_name})`).join(', ')}`, 'vp_lay');
  return { qua_han: rows.length };
}

/**
 * Kho nhận hàng của đơn mua (routes/purchasing.ts receive): dòng lớp CCDC (tài sản, công cụ) không vào tồn kho
 * mà vào Thiết bị – đồ dùng ở nơi kho chọn (mặc định Văn phòng). ref = "PMR:" + mã lần nhận; hủy lần nhận thì xóa.
 * Kế toán vẫn ghi tăng từ "Hàng mua đã nhận" ở sổ Tài sản như cũ; sổ trỏ về món này qua mã kho.
 */
export async function ddTuNhanHang(
  db: D1Database,
  o: { rid: string; po_no: string; date: string; noi: unknown; by_id: string; by_name: string; lines: Array<{ item: string; qty: number; po_line_id?: string | null }> },
): Promise<number> {
  if (!o.lines.length) return 0;
  const noi: Noi = isNoi(o.noi) ? o.noi : 'vp';
  const codes = [...new Set(o.lines.map((l) => l.item))];
  const K = new Map(
    (
      (await db.prepare(`SELECT code, name, unit, grp FROM kho_items WHERE code IN (${codes.map(() => '?').join(',')})`).bind(...codes).all<{ code: string; name: string; unit: string; grp: string | null }>())
        .results ?? []
    ).map((k) => [k.code, k]),
  );
  const pids = o.lines.map((l) => l.po_line_id).filter((x): x is string => !!x);
  const P = new Map(
    pids.length
      ? ((await db.prepare(`SELECT id, unit_price FROM po_lines WHERE id IN (${pids.map(() => '?').join(',')})`).bind(...pids).all<{ id: string; unit_price: number | null }>()).results ?? []).map((p) => [
          p.id,
          p.unit_price,
        ])
      : [],
  );
  const now = nowIso();
  const all = ((await db.prepare('SELECT ma FROM dd_item').all<{ ma: string }>()).results ?? []).map((x) => x.ma);
  const st: D1PreparedStatement[] = [];
  for (const l of o.lines) {
    const k = K.get(l.item);
    if (!k) continue;
    const gia = Math.max(0, Math.round(Number(l.po_line_id ? P.get(l.po_line_id) : 0) || 0));
    const it = await itemCho(db, { item_id: '', ten: k.name, loai: 'cc', kt: ktCuaKho(k.grp), dvt: k.unit || 'cái', gia, kho_code: k.code }, all, { id: o.by_id }, now);
    if (it.st) st.push(it.st);
    st.push(
      db
        .prepare("INSERT INTO dd_move (item_id, noi, qty, kind, ref, ngay, note, by_id, by_name, created_at, gia) VALUES (?, ?, ?, 'mua', ?, ?, ?, ?, ?, ?, ?)")
        .bind(it.id, noi, r6(l.qty), 'PMR:' + o.rid, o.date, 'Đơn mua ' + o.po_no, o.by_id, o.by_name, now, gia),
    );
  }
  if (st.length) await db.batch(st);
  return st.length;
}
