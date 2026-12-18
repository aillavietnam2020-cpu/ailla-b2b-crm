import { Hono } from 'hono';
import { nowIso, vnDate } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { auditStatement } from '../lib/audit';
import { newId } from '../lib/ids';
import { accountantIds, taskStatements } from '../lib/notifyTasks';
import { requirePermission } from '../middleware/rbac';
import { unpack } from '../lib/pack';
import { CHANNELS, loadLookups, resolveLabel, type Channel } from '../services/channelOut';
import { API as PANCAKE_API, loadMapVersions, loadSource, openKey, pickMap, recomputeDay } from '../services/poscake';
import { approveKppCode, canApproveCode, createKppCode, suggestSku } from '../services/kppCode';

/**
 * Quản trị › Cấu hình › Sản phẩm & combo (chị Hoa duyệt demo 28/10/2026).
 * Sản phẩm gốc = mã kho/MISA (kho_items TP/HH). Combo = bảng quy đổi mã các sàn (channel_map), mỗi món có loại
 * sp / gift (quà) / pack (bao bì) / skip (bỏ qua). Lưu combo thì tính lại phiếu xuất các ngày có đơn (recomputeDay).
 * Chỉ CEO và kế toán (order.accounting.confirm) sửa; ai vào được trang quản trị/vận hành thì xem (kho soạn hàng).
 */
export const sanphamRoutes = new Hono<AppEnv>();
sanphamRoutes.use('*', requirePermission('hub.access'));

export const canEditCombo = (a: AuthContext) => a.user.role === 'CEO' || a.permissions.includes('order.accounting.confirm');
const ip = (c: { req: { header: (n: string) => string | undefined } }) => c.req.header('CF-Connecting-IP') ?? null;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ['sp', 'gift', 'pack', 'skip'] as const;
type Kind = (typeof KINDS)[number];
const isChannel = (v: unknown): v is Channel => typeof v === 'string' && (CHANNELS as readonly string[]).includes(v);
const codeOf = (label: string) => label.split(' - ')[0]!.trim();
/** Tiêu đề việc của kế toán (Việc hôm nay); cùng một tiêu đề đầu để tìm lại và cập nhật số. */
export const TASK_PREFIX = 'Nhập combo mới chưa quy đổi';

async function daysOf(db: D1Database, channel: string, sku: string, fromDay: string): Promise<string[]> {
  const r = await db
    .prepare('SELECT DISTINCT day FROM channel_order_lines WHERE channel = ? AND sku = ? AND day >= ? ORDER BY day')
    .bind(channel, sku, fromDay)
    .all<{ day: string }>();
  return (r.results ?? []).map((x) => x.day);
}

export interface Unmapped {
  channel: string;
  sku: string;
  variant: string;
  name: string;
  orders: number;
  qty: number;
  first_day: string;
  last_day: string;
  shops: string[];
}

/** Mã trên đơn sàn chưa có combo đang dùng (kho chưa trừ được, giá vốn chưa tính). */
export async function listUnmapped(db: D1Database): Promise<Unmapped[]> {
  const codes = new Set(((await db.prepare('SELECT code FROM kho_items').all<{ code: string }>()).results ?? []).map((r) => r.code.toLowerCase()));
  const out: Unmapped[] = [];
  for (const ch of CHANNELS) {
    const map = await loadMapVersions(db, ch);
    const rows = await db
      .prepare(
        `SELECT sku, variant, day, COALESCE(shop, '') AS shop, MIN(name) AS name, ROUND(SUM(qty), 3) AS qty, COUNT(DISTINCT order_id) AS orders
         FROM channel_order_lines WHERE channel = ? GROUP BY sku, variant, day, shop`,
      )
      .bind(ch)
      .all<{ sku: string; variant: string; day: string; shop: string; name: string; qty: number; orders: number }>();
    const agg = new Map<string, Unmapped>();
    for (const r of rows.results ?? []) {
      if (pickMap(map, r.sku, r.variant, r.day) || codes.has(r.sku.toLowerCase())) continue;
      const k = `${r.sku}|${r.variant}`;
      let a = agg.get(k);
      if (!a) {
        a = { channel: ch, sku: r.sku, variant: r.variant, name: r.name ?? '', orders: 0, qty: 0, first_day: r.day, last_day: r.day, shops: [] };
        agg.set(k, a);
      }
      a.orders += r.orders;
      a.qty += r.qty;
      if (r.day < a.first_day) a.first_day = r.day;
      if (r.day > a.last_day) a.last_day = r.day;
      if (r.shop && !a.shops.includes(r.shop)) a.shops.push(r.shop);
    }
    out.push(...agg.values());
  }
  return out.sort((a, b) => b.orders - a.orders || a.sku.localeCompare(b.sku));
}

/**
 * Báo kế toán (Việc hôm nay): còn mã chưa quy đổi thì giữ đúng MỘT việc đang mở cho mỗi kế toán, tiêu đề ghi số mã và số đơn;
 * hết mã thì tự đóng việc đó. Cron chạy sau khi kéo đơn Poscake; lưu combo cũng gọi lại.
 */
export async function syncComboTasks(db: D1Database): Promise<{ codes: number; orders: number; opened: number; closed: number }> {
  const un = await listUnmapped(db);
  const orders = un.reduce((s, u) => s + u.orders, 0);
  const now = nowIso();
  const open = (
    await db
      .prepare("SELECT id, assignee_id FROM tasks WHERE status = 'OPEN' AND title LIKE ?")
      .bind(TASK_PREFIX + '%')
      .all<{ id: string; assignee_id: string }>()
  ).results ?? [];
  if (!un.length) {
    if (open.length) {
      await db
        .prepare(`UPDATE tasks SET status = 'DONE', completed_at = ?, updated_at = ? WHERE status = 'OPEN' AND title LIKE ?`)
        .bind(now, now, TASK_PREFIX + '%')
        .run();
    }
    return { codes: 0, orders: 0, opened: 0, closed: open.length };
  }
  const by: Record<string, number> = {};
  for (const u of un) by[u.channel] = (by[u.channel] ?? 0) + 1;
  const title =
    `${TASK_PREFIX}: ${un.length} mã (` +
    Object.entries(by).map(([c, n]) => `${c === 'FACEBOOK' ? 'Facebook' : c === 'SHOPEE' ? 'Shopee' : 'TikTok'} ${n}`).join(', ') +
    `), ${orders} đơn chưa tính giá vốn. Quản trị › Cấu hình › Sản phẩm & combo › Mã chưa quy đổi`;
  if (open.length) {
    await db.prepare(`UPDATE tasks SET title = ?, updated_at = ? WHERE status = 'OPEN' AND title LIKE ?`).bind(title, now, TASK_PREFIX + '%').run();
  }
  const have = new Set(open.map((t) => t.assignee_id));
  const ids = (await accountantIds(db)).filter((id) => !have.has(id));
  const stmts = taskStatements(db, ids, { title, createdBy: null, now, priority: 'HIGH' });
  if (stmts.length) await db.batch(stmts);
  return { codes: un.length, orders, opened: stmts.length, closed: 0 };
}

/** Tất cả combo (mọi kênh) kèm số đơn và shop đang bán, để trang quản trị và kho cùng đọc. */
sanphamRoutes.get('/combos', async (c) => {
  const db = c.env.DB;
  const [rows, sales] = await Promise.all([
    db
      .prepare(
        `SELECT channel, sku, variant, from_day, item_label, qty, kind, note, off_from, updated_at
         FROM channel_map ORDER BY channel, sku, variant, from_day, kind, item_label`,
      )
      .all(),
    db
      .prepare(
        `SELECT channel, sku, variant, COALESCE(shop, '') AS shop, COUNT(DISTINCT order_id) AS orders, MAX(day) AS last_day, MAX(name) AS name
         FROM channel_order_lines GROUP BY channel, sku, variant, shop`,
      )
      .all(),
  ]);
  // Mã kho của từng món: tên đã gán riêng (channel_alias, như kho đang trừ) hoặc phần "MÃ" trước " - ".
  const lk = await loadLookups(db);
  const out = (rows.results ?? []).map((r) => {
    const label = String((r as { item_label: string }).item_label);
    return { ...r, code: resolveLabel(label, lk) ?? codeOf(label) };
  });
  return ok(c, { rows: out, sales: sales.results ?? [], can_edit: canEditCombo(c.get('auth')) });
});

sanphamRoutes.get('/history', async (c) => {
  const ch = c.req.query('channel');
  const sku = String(c.req.query('sku') ?? '').trim();
  if (!isChannel(ch) || !sku) throw badRequest('MISSING', 'Cần kênh và mã');
  const r = await c.env.DB
    .prepare(
      `SELECT a.action, a.before_json, a.after_json, a.created_at, u.display_name AS by_name
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       WHERE a.entity_type IN ('KHO_ONLINE', 'SP_COMBO') AND a.entity_id = ? ORDER BY a.created_at DESC LIMIT 100`,
    )
    .bind(`${ch}:${sku}`)
    .all();
  return ok(c, r.results ?? []);
});

sanphamRoutes.get('/unmapped', async (c) => ok(c, await listUnmapped(c.env.DB)));

/**
 * Lưu trọn một combo (một bản áp dụng từ from_day): thay mọi món của bản đó, bỏ cờ "cần kế toán xác nhận".
 * new_from: shop đổi combo từ ngày X → giữ bản cũ cho các ngày trước, thêm bản mới từ X.
 */
sanphamRoutes.put('/combo', async (c) => {
  const auth = c.get('auth');
  if (!canEditCombo(auth)) throw forbidden('Chỉ CEO hoặc kế toán sửa combo');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!isChannel(b?.channel)) throw badRequest('BAD_CHANNEL', 'Chọn kênh');
  const ch = b.channel;
  const sku = String(b?.sku ?? '').trim();
  const variant = String(b?.variant ?? '').trim();
  const fromDay = String(b?.from_day ?? '').trim();
  if (!sku) throw badRequest('MISSING', 'Cần mã trên sàn');
  if (sku.length > 120 || variant.length > 200) throw badRequest('TOO_LONG', 'Mã hoặc phân loại quá dài');
  if (fromDay && !DAY.test(fromDay)) throw badRequest('BAD_DATE', 'Ngày áp dụng không hợp lệ');
  const raw = Array.isArray(b?.parts) ? (b.parts as Array<Record<string, unknown>>) : [];
  if (raw.length > 40) throw badRequest('TOO_MANY', 'Một combo tối đa 40 món');
  const parts = raw
    .map((p) => ({
      label: String(p.item_label ?? '').trim(),
      qty: Number(p.qty),
      kind: (KINDS as readonly string[]).includes(String(p.kind)) ? (String(p.kind) as Kind) : 'sp',
    }))
    .filter((p) => p.label);
  if (!parts.some((p) => p.kind === 'sp' || p.kind === 'skip')) throw badRequest('NO_PARTS', 'Combo cần ít nhất 1 sản phẩm');
  if (parts.some((p) => !(Number.isFinite(p.qty) && p.qty > 0 && p.qty <= 1000))) throw badRequest('BAD_QTY', 'Số lượng phải lớn hơn 0');
  // Mỗi món phải là mã có trong kho (trừ dòng BỎ QUA): không còn món "(chưa có mã)".
  const items = new Map(
    ((await c.env.DB.prepare('SELECT code, name FROM kho_items').all<{ code: string; name: string }>()).results ?? []).map((r) => [
      r.code.toLowerCase(),
      r,
    ]),
  );
  const merged = new Map<string, { label: string; qty: number; kind: Kind }>();
  for (const p of parts) {
    let label = p.label;
    if (p.kind === 'skip') label = 'BỎ QUA';
    else {
      const it = items.get(codeOf(p.label).toLowerCase());
      if (!it) throw badRequest('NO_CODE', `Món "${p.label}" chưa có trong Sản phẩm gốc`);
      label = `${it.code} - ${it.name}`;
    }
    const k = label.toLowerCase();
    const m = merged.get(k);
    if (m) m.qty += p.qty;
    else merged.set(k, { label, qty: p.qty, kind: p.kind });
  }
  const before = (
    await c.env.DB
      .prepare('SELECT item_label, qty, kind FROM channel_map WHERE channel = ? AND sku = ? AND variant = ? AND from_day = ?')
      .bind(ch, sku, variant, fromDay)
      .all<{ item_label: string; qty: number; kind: string }>()
  ).results ?? [];
  const off = await c.env.DB
    .prepare("SELECT MAX(off_from) AS o FROM channel_map WHERE channel = ? AND sku = ? AND variant = ?")
    .bind(ch, sku, variant)
    .first<{ o: string | null }>();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM channel_map WHERE channel = ? AND sku = ? AND variant = ? AND from_day = ?').bind(ch, sku, variant, fromDay),
    ...[...merged.values()].map((p) =>
      c.env.DB
        .prepare(
          `INSERT INTO channel_map (channel, sku, variant, from_day, item_label, qty, note, updated_by, updated_at, kind, off_from)
           VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?)`,
        )
        .bind(ch, sku, variant, fromDay, p.label, p.qty, auth.user.id, now, p.kind, off?.o ?? ''),
    ),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: before.length ? 'SP_COMBO_SAVE' : 'SP_COMBO_ADD',
      entityType: 'SP_COMBO',
      entityId: `${ch}:${sku}`,
      before: before.length ? { variant, from_day: fromDay, parts: before.map((r) => [r.item_label, r.qty, r.kind]) } : undefined,
      after: { variant, from_day: fromDay, parts: [...merged.values()].map((p) => [p.label, p.qty, p.kind]) },
      requestId: c.get('requestId'),
      ip: ip(c),
    }),
  ]);
  const days = await daysOf(c.env.DB, ch, sku, fromDay);
  for (const d of days) await recomputeDay(c.env.DB, ch, d);
  const orders = days.length
    ? ((await c.env.DB
        .prepare(`SELECT COUNT(DISTINCT order_id) AS n FROM channel_order_lines WHERE channel = ? AND sku = ? AND day >= ?`)
        .bind(ch, sku, fromDay)
        .first<{ n: number }>())?.n ?? 0)
    : 0;
  const tasks = await syncComboTasks(c.env.DB);
  return ok(c, { parts: merged.size, recomputed_days: days.length, orders, unmapped_left: tasks.codes });
});

/** Ngừng dùng combo từ một ngày (đơn trước ngày đó giữ cách tính cũ), hoặc dùng lại (off_from = ''). */
sanphamRoutes.post('/combo/stop', async (c) => {
  const auth = c.get('auth');
  if (!canEditCombo(auth)) throw forbidden('Chỉ CEO hoặc kế toán sửa combo');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!isChannel(b?.channel)) throw badRequest('BAD_CHANNEL', 'Chọn kênh');
  const ch = b.channel;
  const sku = String(b?.sku ?? '').trim();
  const variant = String(b?.variant ?? '').trim();
  const offFrom = b?.off_from === '' ? '' : String(b?.off_from ?? vnDate()).trim();
  if (!sku) throw badRequest('MISSING', 'Cần mã trên sàn');
  if (offFrom && !DAY.test(offFrom)) throw badRequest('BAD_DATE', 'Ngày không hợp lệ');
  const cur = await c.env.DB
    .prepare('SELECT COUNT(*) AS n, MAX(off_from) AS o FROM channel_map WHERE channel = ? AND sku = ? AND variant = ?')
    .bind(ch, sku, variant)
    .first<{ n: number; o: string | null }>();
  if (!cur?.n) throw notFound('Không thấy combo này');
  if (offFrom && cur.o) throw conflict('STOPPED', 'Combo này đã ngừng dùng');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE channel_map SET off_from = ?, updated_by = ?, updated_at = ? WHERE channel = ? AND sku = ? AND variant = ?').bind(
      offFrom,
      auth.user.id,
      nowIso(),
      ch,
      sku,
      variant,
    ),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: offFrom ? 'SP_COMBO_STOP' : 'SP_COMBO_RESUME',
      entityType: 'SP_COMBO',
      entityId: `${ch}:${sku}`,
      before: { variant, off_from: cur.o ?? '' },
      after: { variant, off_from: offFrom },
      requestId: c.get('requestId'),
      ip: ip(c),
    }),
  ]);
  const days = await daysOf(c.env.DB, ch, sku, offFrom || cur.o || '');
  for (const d of days) await recomputeDay(c.env.DB, ch, d);
  await syncComboTasks(c.env.DB);
  return ok(c, { recomputed_days: days.length });
});

/** Sản phẩm gốc: mã kho thành phẩm / hàng hóa, mã bán Kênh phân phối đang nối, số combo đang dùng mã đó. */
sanphamRoutes.get('/products', async (c) => {
  const db = c.env.DB;
  const [items, maps] = await Promise.all([
    db.prepare("SELECT code, name, unit, cls, grp, active, created_at FROM kho_items WHERE cls IN ('TP', 'HH') ORDER BY code").all(),
    db
      .prepare(
        'SELECT km.crm_sku, km.misa_code, km.factor, p.id AS product_id, p.code_status FROM kho_map km LEFT JOIN products p ON p.sku = km.crm_sku AND p.deleted_at IS NULL',
      )
      .all(),
  ]);
  return ok(c, { items: items.results ?? [], kho_map: maps.results ?? [], can_edit: canEditCombo(c.get('auth')), can_code: canApproveCode(c.get('auth')) });
});

/** Thêm sản phẩm một bước: mã kho/MISA + (tuỳ chọn) mã bán Kênh phân phối cùng mã + nối mã hệ số 1. Giá vốn ghi ở trình duyệt (Giá vốn SKU). */
sanphamRoutes.post('/products', async (c) => {
  const auth = c.get('auth');
  // Ai đăng nhập cũng thêm được sản phẩm mới (web vận hành, CEO 11/12); mã bán Kênh phân phối vẫn chỉ CEO/kế toán.
  const canKpp = canEditCombo(auth);
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const code = String(b?.code ?? '').trim();
  const name = String(b?.name ?? '').trim();
  const unit = String(b?.unit ?? '').trim();
  const cls = b?.cls === 'HH' ? 'HH' : 'TP';
  if (!code || !name) throw badRequest('MISSING', 'Cần mã kho và tên sản phẩm');
  if (!/^[\w.\-+]{2,40}$/.test(code)) throw badRequest('BAD_CODE', 'Mã kho chỉ gồm chữ không dấu, số, dấu chấm, gạch (2–40 ký tự)');
  if (name.length > 200) throw badRequest('TOO_LONG', 'Tên quá dài');
  if (await c.env.DB.prepare('SELECT 1 FROM kho_items WHERE lower(code) = lower(?)').bind(code).first()) throw conflict('DUP_CODE', 'Mã kho này đã có');
  const kpp = b?.kpp === true && canKpp;
  if (kpp && (await c.env.DB.prepare('SELECT 1 FROM products WHERE lower(sku) = lower(?)').bind(code).first())) {
    throw conflict('DUP_SKU', 'Đã có mã bán Kênh phân phối trùng mã này');
  }
  const now = nowIso();
  const productId = kpp ? newId() : null;
  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      "INSERT INTO kho_items (code, name, unit, cls, grp, min_stock, active, created_at) VALUES (?, ?, ?, ?, ?, 0, 1, ?)",
    ).bind(code, name, unit, cls, cls === 'TP' ? 'Thành phẩm' : 'Hàng hóa', now),
  ];
  if (kpp) {
    stmts.push(
      c.env.DB.prepare(
        "INSERT OR IGNORE INTO product_groups (id, code, name, created_at, updated_at) VALUES (?, 'QUA_TANG', 'Quà tặng và gia dụng', ?, ?)",
      ).bind(newId(), now, now),
      c.env.DB.prepare(
        `INSERT INTO products (id, sku, name, unit, group_id, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ${cls === 'HH' ? "(SELECT id FROM product_groups WHERE code = 'QUA_TANG')" : 'NULL'}, 1, ?, ?)`,
      ).bind(productId, code, name, unit || null, now, now),
      c.env.DB.prepare("INSERT OR IGNORE INTO kho_map (crm_sku, misa_code, factor, note) VALUES (?, ?, 1, 'Tạo ở Sản phẩm & combo')").bind(code, code),
    );
  }
  stmts.push(
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'SP_PRODUCT_ADD',
      entityType: 'KHO_ITEM',
      entityId: code,
      after: { code, name, unit, cls, product_id: productId },
      requestId: c.get('requestId'),
      ip: ip(c),
    }),
  );
  await c.env.DB.batch(stmts);
  return ok(c, { code, product_id: productId });
});

/** Sửa tên / đơn vị / ngừng dùng một sản phẩm gốc. Mã kho không đổi (đã có phiếu kho, MISA dùng). */
sanphamRoutes.patch('/products/:code', async (c) => {
  const auth = c.get('auth');
  if (!canEditCombo(auth)) throw forbidden('Chỉ CEO hoặc kế toán sửa sản phẩm');
  const code = c.req.param('code');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const cur = await c.env.DB
    .prepare("SELECT code, name, unit, cls, active FROM kho_items WHERE code = ? AND cls IN ('TP', 'HH')")
    .bind(code)
    .first<{ code: string; name: string; unit: string; cls: string; active: number }>();
  if (!cur) throw notFound('Không thấy sản phẩm này');
  const name = b?.name == null ? cur.name : String(b.name).trim();
  const unit = b?.unit == null ? cur.unit : String(b.unit).trim();
  const active = b?.active == null ? cur.active : b.active ? 1 : 0;
  if (!name) throw badRequest('MISSING', 'Cần tên sản phẩm');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE kho_items SET name = ?, unit = ?, active = ? WHERE code = ?').bind(name, unit, active, code),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'SP_PRODUCT_EDIT',
      entityType: 'KHO_ITEM',
      entityId: code,
      before: { name: cur.name, unit: cur.unit, active: cur.active },
      after: { name, unit, active },
      requestId: c.get('requestId'),
      ip: ip(c),
    }),
  ]);
  return ok(c, { code });
});

/**
 * Lưu vết giá vốn sản phẩm gốc (chị Hoa dặn 28/10: sửa là có lịch sử). Giá vốn vẫn cất ở Giá vốn SKU (dữ liệu chung của web);
 * trình duyệt ghi xong thì báo lên đây để ghi nhật ký: ai sửa, lúc nào, tháng nào, giá cũ → giá mới.
 */
sanphamRoutes.post('/cost-log', async (c) => {
  const auth = c.get('auth');
  if (!canEditCombo(auth)) throw forbidden('Chỉ CEO hoặc kế toán sửa giá vốn');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const code = String(b?.code ?? '').trim();
  const ky = String(b?.ky ?? '').trim();
  const v = Number(b?.new);
  const old = b?.old == null || b.old === '' ? null : Number(b.old);
  if (!code || code.length > 60) throw badRequest('MISSING', 'Thiếu mã');
  if (!/^\d{4}-\d{2}$/.test(ky)) throw badRequest('BAD_KY', 'Tháng không hợp lệ');
  if (!(Number.isFinite(v) && v > 0 && v < 1e9)) throw badRequest('BAD_PRICE', 'Giá vốn không hợp lệ');
  await auditStatement(c.env.DB, {
    actorId: auth.user.id,
    action: 'SP_GIA_VON',
    entityType: 'SP_GIA_VON',
    entityId: code,
    before: { ky, gia: old != null && Number.isFinite(old) ? old : null },
    after: { ky, gia: Math.round(v) },
    requestId: c.get('requestId'),
    ip: ip(c),
  }).run();
  return ok(c, { code });
});

sanphamRoutes.get('/cost-history', async (c) => {
  const auth = c.get('auth');
  if (!canEditCombo(auth) && !auth.permissions.includes('debt.read.all')) throw forbidden('Chỉ CEO hoặc kế toán xem giá vốn');
  const code = String(c.req.query('code') ?? '').trim();
  if (!code) throw badRequest('MISSING', 'Thiếu mã');
  const r = await c.env.DB
    .prepare(
      `SELECT a.action, a.before_json, a.after_json, a.created_at, u.display_name AS by_name
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       WHERE ((a.entity_type = 'SP_GIA_VON') OR (a.entity_type = 'KHO_ITEM' AND a.action LIKE 'SP_PRODUCT_%')) AND a.entity_id = ?
       ORDER BY a.created_at DESC LIMIT 100`,
    )
    .bind(code)
    .all();
  return ok(c, r.results ?? []);
});

/* ---------- Mã bán Kênh phân phối cho hàng hóa / quà (05/11): đề xuất, tạo, duyệt ---------- */
sanphamRoutes.get('/kpp-code/suggest', async (c) => {
  const code = String(c.req.query('code') ?? '').trim();
  if (!code) throw badRequest('MISSING', 'Thiếu mã kho');
  return ok(c, { sku: await suggestSku(c.env.DB, code) });
});

/** Mã bán đang chờ Trưởng phòng duyệt (sale tạo khi lên đơn). */
sanphamRoutes.get('/kpp-code/pending', async (c) => {
  const r = await c.env.DB
    .prepare(
      `SELECT p.id, p.sku, p.name, p.unit, p.created_at, km.misa_code AS kho, u.display_name AS by_name,
         (SELECT COUNT(DISTINCT oi.order_id) FROM order_items oi WHERE oi.product_id = p.id) AS orders
       FROM products p LEFT JOIN kho_map km ON km.crm_sku = p.sku LEFT JOIN users u ON u.id = p.code_by
       WHERE p.code_status = 'CHO_DUYET' AND p.deleted_at IS NULL ORDER BY p.created_at`,
    )
    .all();
  return ok(c, { rows: r.results ?? [], can_approve: canApproveCode(c.get('auth')) });
});

/** Tạo mã bán cho một hàng hóa / quà: Trưởng phòng / CEO tạo là duyệt luôn; kế toán tạo thì chờ duyệt. */
sanphamRoutes.post('/kpp-code', async (c) => {
  const auth = c.get('auth');
  const approved = canApproveCode(auth);
  if (!approved && !canEditCombo(auth)) throw forbidden('Chỉ Trưởng phòng, CEO hoặc kế toán tạo mã bán');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const code = String(b?.code ?? '').trim();
  if (!code) throw badRequest('MISSING', 'Thiếu mã kho');
  const r = await createKppCode(c.env.DB, auth, code, { sku: b?.sku ? String(b.sku) : undefined, approved, requestId: c.get('requestId'), ip: ip(c), source: 'san-pham-combo' });
  return ok(c, r);
});

/** Trưởng phòng / CEO tạo mã hàng loạt cho các hàng hóa / quà đang chưa có mã bán. */
sanphamRoutes.post('/kpp-code/bulk', async (c) => {
  const auth = c.get('auth');
  if (!canApproveCode(auth)) throw forbidden('Chỉ Trưởng phòng hoặc CEO duyệt mã hàng loạt');
  const b = (await c.req.json().catch(() => null)) as { items?: unknown } | null;
  const items = Array.isArray(b?.items) ? (b.items as Array<Record<string, unknown>>).slice(0, 100) : [];
  if (!items.length) throw badRequest('MISSING', 'Chưa chọn mã nào');
  const done: Array<{ code: string; sku?: string; error?: string }> = [];
  for (const x of items) {
    const code = String(x.code ?? '').trim();
    try {
      const r = await createKppCode(c.env.DB, auth, code, { sku: x.sku ? String(x.sku) : undefined, approved: true, requestId: c.get('requestId'), ip: ip(c), source: 'hang-loat' });
      done.push({ code, sku: r.sku });
    } catch (e) {
      done.push({ code, error: e instanceof Error ? e.message : 'Lỗi' });
    }
  }
  return ok(c, done);
});

sanphamRoutes.post('/kpp-code/approve', async (c) => {
  const auth = c.get('auth');
  if (!canApproveCode(auth)) throw forbidden('Chỉ Trưởng phòng hoặc CEO duyệt mã bán');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const id = String(b?.product_id ?? '').trim();
  if (!id) throw badRequest('MISSING', 'Thiếu mã bán');
  return ok(c, await approveKppCode(c.env.DB, auth, id, b?.sku ? String(b.sku) : undefined, { requestId: c.get('requestId'), ip: ip(c) }));
});

/**
 * Đọc danh sách sản phẩm (biến thể) và giá đang có trên Pancake của một kênh, CHỈ ĐỌC (chị Hoa duyệt 16/11).
 * Ghi ngược lên Pancake chưa làm: chờ chị duyệt riêng.
 */
sanphamRoutes.get('/pancake-products', async (c) => {
  const auth = c.get('auth');
  // Mã và giá bán trên Pancake (không có giá vốn): ai vào được trang quản trị / vận hành đều xem được (Ads, CSKH so với danh mục của mình).
  void auth;
  const ch = c.req.query('channel') ?? 'FACEBOOK';
  if (!isChannel(ch)) throw badRequest('BAD_CHANNEL', 'Chọn kênh');
  const src = await loadSource(c.env.DB, ch);
  if (!src) throw badRequest('NO_SOURCE', 'Chưa nối Pancake cho kênh này');
  const key = await openKey(src.api_key, c.env.INGEST_KEY);
  const out: PkVariant[] = [];
  let raw: unknown = null;
  for (let page = 1; page <= 20; page++) {
    const res = await fetch(
      `${PANCAKE_API}/shops/${encodeURIComponent(src.shop_id)}/products/variations?api_key=${encodeURIComponent(key)}&page_size=100&page_number=${page}`,
    );
    if (!res.ok) throw badRequest('PANCAKE', `Pancake trả lỗi ${res.status}`);
    const j = JSON.parse(await res.text()) as { data?: Array<Record<string, unknown>>; total_pages?: number };
    if (page === 1) raw = (j.data ?? [])[0] ?? null;
    for (const v of j.data ?? []) out.push(pkVariant(v));
    if (!j.data?.length || page >= (j.total_pages ?? 1)) break;
  }
  return ok(c, { channel: ch, shop: src.shop_id, count: out.length, rows: out, sample: c.req.query('raw') === '1' ? raw : undefined });
});

interface PkVariant {
  id: string;
  /** id sản phẩm cha trên Pancake: combo Pancake ghi món theo sản phẩm cha, không theo mẫu mã */
  pid: string;
  code: string;
  name: string;
  variant: string;
  price: number | null;
  hidden: boolean;
  /** ảnh mẫu mã (hoặc ảnh sản phẩm) trên Pancake, để hiện ảnh nhỏ trên web */
  img: string;
}
/** Ảnh Pancake: chuỗi URL hoặc {url}. */
function pkImg(...xs: unknown[]): string {
  for (const x of xs) {
    const a = Array.isArray(x) ? x[0] : x;
    const u = typeof a === 'string' ? a : a && typeof a === 'object' ? (a as Record<string, unknown>).url : '';
    if (typeof u === 'string' && /^https?:\/\//.test(u)) return u;
  }
  return '';
}
/** Một biến thể Pancake → mã hiển thị, tên sản phẩm, phân loại, giá bán lẻ (tên trường theo API Pancake POS). */
function pkVariant(v: Record<string, unknown>): PkVariant {
  const prod = (v.product ?? {}) as Record<string, unknown>;
  const fields = Array.isArray(v.fields) ? (v.fields as Array<Record<string, unknown>>) : [];
  const price = Number(v.retail_price ?? v.price);
  return {
    id: String(v.id ?? ''),
    pid: String(prod.id ?? v.product_id ?? ''),
    code: String(v.display_id ?? v.custom_id ?? prod.display_id ?? v.id ?? ''),
    name: String(prod.name ?? v.name ?? ''),
    variant: fields.map((f) => String(f.value ?? '')).filter(Boolean).join(' · '),
    price: Number.isFinite(price) ? price : null,
    hidden: v.is_hidden === true || prod.is_hide === true,
    img: pkImg(v.images, prod.image),
  };
}

/**
 * Đọc combo đang có trên Pancake (chỉ đọc, chị Hoa 16/11): danh sách combo + từng combo gồm sản phẩm nào, số lượng.
 * Trường theo API Pancake POS: combo_products (value_combo, is_value_combo, discount_*, is_free_shipping, start/end_time, is_activated)
 * và combo_products/{id}/variations (count, product{display_id, name}).
 */
sanphamRoutes.get('/pancake-combos', async (c) => {
  const ch = c.req.query('channel') ?? 'FACEBOOK';
  if (!isChannel(ch)) throw badRequest('BAD_CHANNEL', 'Chọn kênh');
  const src = await loadSource(c.env.DB, ch);
  if (!src) throw badRequest('NO_SOURCE', 'Chưa nối Pancake cho kênh này');
  const key = await openKey(src.api_key, c.env.INGEST_KEY);
  const base = `${PANCAKE_API}/shops/${encodeURIComponent(src.shop_id)}`;
  const q = `api_key=${encodeURIComponent(key)}`;
  const list: Array<Record<string, unknown>> = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`${base}/combo_products?${q}&page_size=100&page=${page}`);
    if (!res.ok) throw badRequest('PANCAKE', `Pancake trả lỗi ${res.status}`);
    const j = JSON.parse(await res.text()) as { data?: Array<Record<string, unknown>>; total_pages?: number };
    list.push(...(j.data ?? []));
    if (!j.data?.length || page >= (j.total_pages ?? 1)) break;
  }
  const rows = [];
  for (const x of list.slice(0, 200)) {
    let items: Array<{ pid: string; code: string; name: string; qty: number; img: string }> = [];
    try {
      const r = await fetch(`${base}/combo_products/${encodeURIComponent(String(x.id))}/variations?${q}&combo_product_id=${encodeURIComponent(String(x.id))}`);
      if (r.ok) {
        const j = JSON.parse(await r.text()) as { data?: Array<Record<string, unknown>> };
        items = (j.data ?? []).map((v) => {
          const p = (v.product ?? v.variation ?? {}) as Record<string, unknown>;
          return { pid: String(p.id ?? v.product_id ?? ''), code: String(p.display_id ?? p.custom_id ?? ''), name: String(p.name ?? ''), qty: Number(v.count) || 1, img: pkImg(v.images, p.image) };
        });
      }
    } catch {
      /* thiếu chi tiết một combo thì vẫn trả danh sách */
    }
    rows.push({
      id: String(x.id ?? ''),
      name: String(x.name ?? ''),
      on: x.is_activated !== false,
      kind: x.is_variation ? 'Mẫu mã' : x.is_categories ? 'Danh mục' : 'Sản phẩm',
      free_ship: x.is_free_shipping === true,
      value: x.is_value_combo ? Number(x.value_combo) || 0 : null,
      discount: x.is_value_combo ? null : x.is_use_percent ? `${Number(x.discount_by_percent) || 0}%` : Number(x.discount_amount) || 0,
      start: x.start_time ?? null,
      end: x.end_time ?? null,
      items,
    });
  }
  return ok(c, { channel: ch, count: rows.length, rows });
});

/**
 * Sản phẩm đang bán trên TikTok / Shopee (chị Hoa 16/11: trang Sản phẩm kênh sàn phải hiện danh sách).
 * Lấy từ 3 báo cáo tháng mới nhất đã nạp (tts_month / spe_month): mã người bán, tên, phân loại, số món, giá bán trung bình
 * = doanh thu / số món. Không trả giá vốn, phí, lãi. Báo cáo Shopee không có mã: điền mã sản phẩm Shopee từ đơn đã nạp
 * (channel_order_lines, khớp tên + phân loại) để nối được với bảng quy đổi (chị Hoa 16/11: hồ sơ sản phẩm phải hiện giá sàn).
 */
sanphamRoutes.get('/san-products', async (c) => {
  const ch = c.req.query('channel') === 'SHOPEE' ? 'SHOPEE' : 'TIKTOK';
  type Row = { ss?: string; pn?: string; vr?: string; q?: number; dt?: number };
  let ky = '';
  let tu = '';
  const src: Row[] = [];
  if (ch === 'TIKTOK') {
    const rs = await c.env.DB.prepare('SELECT ky, data FROM tts_month ORDER BY ky DESC LIMIT 3').all<{ ky: string; data: string }>();
    for (const r of rs.results ?? []) {
      ky = ky || r.ky.slice(0, 7); // shop TikTok khác có khoá "2026-12~<mã shop>"
      tu = r.ky.slice(0, 7);
      const d = JSON.parse(await unpack(r.data)) as { pl?: { rows?: Row[] }; todo?: { noMap?: Row[] } };
      src.push(...(d.pl?.rows ?? []), ...(d.todo?.noMap ?? []));
    }
  } else {
    const ks = ((await c.env.DB.prepare('SELECT DISTINCT ky FROM spe_month ORDER BY ky DESC LIMIT 3').all<{ ky: string }>()).results ?? []).map((r) => r.ky);
    ky = ks[0] ?? '';
    tu = ks[ks.length - 1] ?? '';
    for (const k of ks) {
      const rs = await c.env.DB.prepare('SELECT data FROM spe_month WHERE ky = ?').bind(k).all<{ data: string }>();
      for (const r of rs.results ?? []) src.push(...((JSON.parse(await unpack(r.data)) as { rows?: Row[] }).rows ?? []));
    }
    const lo = (v: unknown) => String(v ?? '').trim().toLowerCase();
    const ids = new Map<string, string>();
    const ol = await c.env.DB.prepare(
      "SELECT sku, variant, name FROM channel_order_lines WHERE channel = 'SHOPEE' AND name IS NOT NULL GROUP BY sku, variant, name",
    ).all<{ sku: string; variant: string; name: string }>();
    for (const r of ol.results ?? []) ids.set(lo(r.name) + '|' + lo(r.variant), r.sku);
    for (const x of src) if (!x.ss) x.ss = ids.get(lo(x.pn) + '|' + lo(x.vr)) ?? '';
  }
  const m = new Map<string, { sku: string; name: string; variant: string; qty: number; dt: number }>();
  for (const x of src) {
    const sku = String(x.ss ?? ''), name = String(x.pn ?? ''), variant = String(x.vr ?? '');
    const k = sku + '|' + name + '|' + variant;
    const o = m.get(k) ?? { sku, name, variant, qty: 0, dt: 0 };
    o.qty += Number(x.q) || 0;
    o.dt += Number(x.dt) || 0;
    m.set(k, o);
  }
  const rows = [...m.values()].map((o) => ({ sku: o.sku, name: o.name, variant: o.variant, qty: o.qty, price: o.qty ? Math.round(o.dt / o.qty) : null })).sort((a, b) => b.qty - a.qty);
  return ok(c, { channel: ch, ky, tu, count: rows.length, rows });
});
