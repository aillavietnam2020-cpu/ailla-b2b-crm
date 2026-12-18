/**
 * CSKH khách lẻ (chị Hoa duyệt demo 10/11/2026) — /api/hub/cskh.
 * CSKH chỉ thấy khách được chia cho mình; Lead Sale (quyền cskh.quanly hoặc trưởng nhóm phòng CSKH / Sale Kênh bán lẻ) và CEO thấy hết,
 * chia khách, xem báo cáo, sửa cài đặt. Đơn khách lấy tự động từ Poscake, không nhập tay doanh thu.
 */
import { Hono } from 'hono';
import { nowIso, vnDate } from '@shared/datetime';
import {
  CSKH_REASONS,
  CSKH_TRAITS,
  CSKH_STOP_REASONS,
  TIER_BASE,
  tierOf,
  tierSql,
  normTags,
  CSKH_RESULTS,
  addDays,
  attributeOrders,
  birthdaySoon,
  callState,
  diffDays,
  isDay,
  mergeSettings,
  normBirthday,
  normPhone,
  type CskhSettings,
} from '@shared/cskh';
import type { AppEnv } from '../env';
import { loadSource } from '../services/poscake';
import { badRequest, forbidden, notFound, ok } from '../lib/http';
import { requirePermission } from '../middleware/rbac';
import {
  assignTo,
  backfillStep,
  startBackfill,
  stopBackfill,
  chotPosDays,
  cskhMe,
  cskhStaff,
  getSetting,
  loadSettings,
  loadVariations,
  loadPosCombos,
  posUsers,
  posStatuses,
  POS_STATUS,
  putSetting,
  sendOrderToPoscake,
  syncCskhDays,
  type BackfillState,
  type CskhMe,
} from '../services/cskh';

export const cskhRoutes = new Hono<AppEnv>();
cskhRoutes.use('*', requirePermission('hub.access'));

const httpFetch = (u: string) => fetch(u);
const httpPost = (u: string, i: { method: string; headers: Record<string, string>; body: string }) => fetch(u, i);
const str = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max);
const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

type Cus = {
  phone: string;
  tags: string;
  tier_manual: string;
  stop_reason: string;
  stop_note: string;
  stop_at: string | null;
  stop_by: string;
  name: string;
  phone2: string;
  birthday: string;
  addr_street: string;
  addr_ward: string;
  addr_district: string;
  addr_province: string;
  source: string;
  note: string;
  owner_id: string | null;
  owner_name: string;
  owner_prev: string | null;
  next_call: string | null;
  last_call: string | null;
  last_result: string;
  first_order_day: string | null;
  last_order_day: string | null;
  last_product: string;
  order_count: number;
  total_spent: number;
  manual: number;
};
const COLS =
  'phone, tags, tier_manual, stop_reason, stop_note, stop_at, stop_by, name, phone2, birthday, addr_street, addr_ward, addr_district, addr_province, source, note, owner_id, owner_name, owner_prev, next_call, last_call, last_result, first_order_day, last_order_day, last_product, order_count, total_spent, manual';

async function who(c: { env: AppEnv['Bindings']; get: (k: 'auth') => AppEnv['Variables']['auth'] }): Promise<CskhMe> {
  const me = await cskhMe(c.env.DB, c.get('auth'));
  if (!me.lead && !me.staff) throw forbidden('Chỉ CSKH, Lead Sale, CEO dùng mục CSKH khách lẻ');
  return me;
}
function view(c: Cus, set: CskhSettings, today: string) {
  return { ...c, state: callState(c, today, set), tier: tierOf(c, set), bday: birthdaySoon(c.birthday, today) };
}
const canSee = (me: CskhMe, c: Pick<Cus, 'owner_id'>) => me.lead || c.owner_id === me.id;
const mask = (p: string) => p.slice(0, 4) + ' *** ' + p.slice(-3);

/* ------------------------------------------------------------------ người dùng + cài đặt */
cskhRoutes.get('/me', async (c) => {
  const me = await who(c);
  const set = await loadSettings(c.env.DB);
  const staff = await cskhStaff(c.env.DB);
  const bf = await getSetting<BackfillState>(c.env.DB, 'backfill');
  const pos = await loadSource(c.env.DB, 'FACEBOOK');
  return ok(c, { me, staff, posShop: pos?.shop_id ?? '', settings: set, today: vnDate(), results: CSKH_RESULTS, reasons: CSKH_REASONS, traits: CSKH_TRAITS, stopReasons: CSKH_STOP_REASONS, backfill: bf });
});

cskhRoutes.put('/settings', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO sửa cài đặt CSKH');
  const b = (await c.req.json().catch(() => ({}))) as Partial<CskhSettings>;
  const old = await loadSettings(c.env.DB);
  const set = mergeSettings({ ...old, ...b });
  await putSetting(c.env.DB, 'cfg', set);
  // Lùi ngày bắt đầu: kéo bù tiếp từ chỗ đang dừng; tiến ngày bắt đầu thì không xoá khách đã có.
  return ok(c, set);
});

/** Lead / CEO bấm "Kéo đơn mới ngay": kéo 3 ngày gần nhất (như lượt 7h sáng). */
cskhRoutes.post('/pull', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO kéo dữ liệu');
  const today = vnDate();
  const recent = await syncCskhDays(c.env.DB, c.env.INGEST_KEY, [today, addDays(today, -1), addDays(today, -2)], httpFetch);
  return ok(c, { recent });
});

/** Kéo dữ liệu cũ theo khoảng ngày Lead / CEO chọn. Kéo ngay vài ngày đầu, phần còn lại máy chủ tự kéo mỗi 15 phút. */
cskhRoutes.post('/pull-range', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO kéo dữ liệu');
  const b = (await c.req.json().catch(() => ({}))) as { from?: string; to?: string };
  const today = vnDate();
  const from = str(b.from, 10);
  const to = str(b.to, 10) || today;
  if (!isDay(from) || !isDay(to) || from > to) throw badRequest('NGAY', 'Chọn từ ngày, đến ngày cho đúng');
  if (to > today) throw badRequest('NGAY', 'Đến ngày không được sau hôm nay');
  if (diffDays(to, from) > 1100) throw badRequest('NGAY', 'Mỗi lần kéo tối đa 3 năm');
  await startBackfill(c.env.DB, from, to);
  const first = await backfillStep(c.env.DB, c.env.INGEST_KEY, httpFetch, 3);
  return ok(c, { first, state: await getSetting<BackfillState>(c.env.DB, 'backfill') });
});
cskhRoutes.post('/pull-stop', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO kéo dữ liệu');
  await stopBackfill(c.env.DB);
  return ok(c, { state: await getSetting<BackfillState>(c.env.DB, 'backfill') });
});

/* ------------------------------------------------------------------ việc hôm nay */
cskhRoutes.get('/today', async (c) => {
  const me = await who(c);
  const set = await loadSettings(c.env.DB);
  const today = vnDate();
  const all = me.lead && c.req.query('all') === '1';
  const own = all ? '' : 'AND owner_id = ?';
  const binds = all ? [] : [me.id];
  const rows = await c.env.DB.prepare(
    `SELECT ${COLS} FROM cskh_customers WHERE owner_id IS NOT NULL AND stop_reason = '' ${own}
       AND (next_call <= ? OR (next_call IS NULL AND (last_call IS NULL OR last_order_day >= ?)) OR birthday <> '')`,
  )
    .bind(...binds, today, addDays(today, -400))
    .all<Cus>();
  const out = (rows.results ?? [])
    .map((r) => view(r, set, today))
    .filter((r) => ['qua', 'nay', 'moi', 'ky'].includes(r.state) || r.bday);
  const order = { qua: 0, nay: 1, moi: 2, ky: 3, cho: 4, chua: 5 } as Record<string, number>;
  out.sort((a, b) => order[a.state] - order[b.state] || String(a.next_call ?? a.last_order_day).localeCompare(String(b.next_call ?? b.last_order_day)));
  const done = await c.env.DB.prepare(`SELECT COUNT(DISTINCT phone) AS n, COUNT(DISTINCT CASE WHEN result = 'Đã chốt đơn' THEN phone END) AS chot FROM cskh_logs WHERE day = ? ${all ? '' : 'AND by_id = ?'}`)
    .bind(today, ...binds)
    .first<{ n: number; chot: number }>();
  // Khách đã gọi hôm nay: vẫn hiện ở mục "Đã gọi hôm nay" thay vì biến mất (chị Hoa 17/11: gọi xong nhảy lung tung, không biết ai gọi rồi).
  const dr = await c.env.DB.prepare(`SELECT ${COLS} FROM cskh_customers WHERE owner_id IS NOT NULL AND last_call = ? ${own} ORDER BY updated_at DESC LIMIT 300`)
    .bind(today, ...binds)
    .all<Cus>();
  const called = (dr.results ?? []).map((r) => view(r, set, today));
  return ok(c, { rows: out.slice(0, 8000), more: Math.max(0, out.length - 8000), calledToday: done?.n ?? 0, chotToday: done?.chot ?? 0, called });
});

/* ------------------------------------------------------------------ danh sách sản phẩm khách đã mua, cho ô lọc Sản phẩm (CEO 09/12) */
cskhRoutes.get('/sp', async (c) => {
  await who(c);
  const r = await c.env.DB.prepare("SELECT last_product AS p, COUNT(*) AS n FROM cskh_customers WHERE last_product IS NOT NULL AND last_product <> '' GROUP BY last_product ORDER BY n DESC LIMIT 400").all<{ p: string; n: number }>();
  return ok(c, { rows: r.results ?? [] });
});

/* ------------------------------------------------------------------ danh sách + tìm */
cskhRoutes.get('/list', async (c) => {
  const me = await who(c);
  const set = await loadSettings(c.env.DB);
  const today = vnDate();
  const q = str(c.req.query('q'), 80).toLowerCase();
  const qd = q.replace(/\D/g, '');
  const owner = me.lead ? str(c.req.query('owner'), 60) : me.id;
  const where: string[] = [];
  const binds: unknown[] = [];
  if (owner === '_none') where.push('owner_id IS NULL');
  else if (owner) {
    where.push('owner_id = ?');
    binds.push(owner);
  }
  if (q) {
    if (qd.length >= 3) {
      where.push("(phone LIKE ? OR phone2 LIKE ? OR LOWER(name) LIKE ?)");
      binds.push(`%${qd}%`, `%${qd}%`, `%${q}%`);
    } else {
      where.push("(LOWER(name) LIKE ? OR LOWER(addr_province) LIKE ? OR LOWER(addr_district) LIKE ?)");
      binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
  }
  const t = str(c.req.query('tier'), 20);
  if (t) {
    const ts = tierSql(set, t);
    where.push(ts.sql);
    binds.push(...ts.binds);
  }
  const oc = str(c.req.query('orders'), 4);
  if (oc === '0') where.push('order_count = 0');
  else if (oc === '6') where.push('order_count > 5');
  else if (['1', '2', '3', '4', '5'].includes(oc)) {
    where.push('order_count = ?');
    binds.push(Number(oc));
  }
  // Bao lâu chưa mua (tính từ ngày giao đơn gần nhất; chị Hoa 17/11): dưới 5, 5–7, 8–15, 16–30, trên 30 ngày.
  const dg: Record<string, [number, number]> = { lt5: [0, 4], '5-7': [5, 7], '8-15': [8, 15], '16-30': [16, 30], gt30: [31, 100000] };
  const d = dg[str(c.req.query('days'), 6)];
  if (d) {
    where.push('last_order_day IS NOT NULL AND last_order_day <= ? AND last_order_day >= ?');
    binds.push(addDays(today, -d[0]), addDays(today, -d[1]));
  }
  const goi = str(c.req.query('goi'), 4);
  if (goi === 'da') {
    where.push('last_call = ?');
    binds.push(today);
  } else if (goi === 'chua') {
    where.push('(last_call IS NULL OR last_call < ?)');
    binds.push(today);
  }
  // Lọc theo sản phẩm khách mua trước đó (CEO 09/12)
  const sp = str(c.req.query('sp'), 200);
  if (sp) {
    where.push('last_product = ?');
    binds.push(sp);
  }
  const stf = str(c.req.query('state'), 10);
  if (stf === 'ngung') where.push("stop_reason <> ''");
  const size = [20, 50, 100].includes(Number(c.req.query('size'))) ? Number(c.req.query('size')) : 50;
  const page = Math.max(1, Math.floor(Number(c.req.query('page')) || 1));
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const order = "ORDER BY COALESCE(last_order_day, '') DESC, phone";
  let out: ReturnType<typeof view>[];
  let total: number;
  if (stf && stf !== 'ngung') {
    // Trạng thái gọi tính theo chu kỳ từng sản phẩm nên lọc sau khi đọc, rồi mới chia trang.
    const all = ((await c.env.DB.prepare(`SELECT ${COLS} FROM cskh_customers ${w} ${order}`).bind(...binds).all<Cus>()).results ?? [])
      .map((r) => view(r, set, today))
      .filter((r) => r.state === stf);
    total = all.length;
    out = all.slice((page - 1) * size, page * size);
  } else {
    const rows = await c.env.DB.prepare(`SELECT ${COLS} FROM cskh_customers ${w} ${order} LIMIT ? OFFSET ?`).bind(...binds, size, (page - 1) * size).all<Cus>();
    out = (rows.results ?? []).map((r) => view(r, set, today));
    total = (await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM cskh_customers ${w}`).bind(...binds).first<{ n: number }>())?.n ?? out.length;
  }
  // Số cuộc gọi hôm nay của người đang xem (Lead: của CSKH đang lọc, không lọc thì cả nhóm) để nhân viên biết mình gọi được bao nhiêu.
  const by = me.lead ? (owner && owner !== '_none' ? owner : '') : me.id;
  const st = await c.env.DB.prepare(`SELECT COUNT(DISTINCT phone) AS n, COUNT(DISTINCT CASE WHEN result = 'Đã chốt đơn' THEN phone END) AS chot FROM cskh_logs WHERE day = ? ${by ? 'AND by_id = ?' : ''}`)
    .bind(today, ...(by ? [by] : []))
    .first<{ n: number; chot: number }>();
  return ok(c, { rows: out, total, page, size, today: { goi: st?.n ?? 0, chot: st?.chot ?? 0 } });
});

/** Ô tìm trên cùng: số điện thoại, tên, mã đơn. Khách của người khác chỉ báo ai đang chăm, không lộ chi tiết. */
cskhRoutes.get('/search', async (c) => {
  const me = await who(c);
  const q = str(c.req.query('q'), 80).toLowerCase();
  const qd = q.replace(/\D/g, '');
  if (q.length < 2) return ok(c, []);
  const found = new Map<string, Cus>();
  if (qd.length >= 3) {
    const r = await c.env.DB.prepare(`SELECT ${COLS} FROM cskh_customers WHERE phone LIKE ? OR phone2 LIKE ? LIMIT 8`).bind(`%${qd}%`, `%${qd}%`).all<Cus>();
    for (const x of r.results ?? []) found.set(x.phone, x);
    const o = await c.env.DB.prepare(`SELECT ${COLS} FROM cskh_customers WHERE phone IN (SELECT phone FROM cskh_orders WHERE id = ? UNION SELECT phone FROM cskh_web_orders WHERE id = ? OR pos_id = ?) LIMIT 2`)
      .bind(qd, q.toUpperCase(), qd)
      .all<Cus>();
    for (const x of o.results ?? []) found.set(x.phone, x);
  }
  if (/\p{L}/u.test(q)) {
    const r = await c.env.DB.prepare(`SELECT ${COLS} FROM cskh_customers WHERE LOWER(name) LIKE ? ${me.lead ? '' : 'AND owner_id = ?'} LIMIT 8`)
      .bind(`%${q}%`, ...(me.lead ? [] : [me.id]))
      .all<Cus>();
    for (const x of r.results ?? []) found.set(x.phone, x);
  }
  const set = await loadSettings(c.env.DB);
  return ok(
    c,
    [...found.values()].slice(0, 8).map((x) =>
      canSee(me, x)
        ? { phone: x.phone, name: x.name, tier: tierOf(x, set), addr: [x.addr_street, x.addr_ward, x.addr_district, x.addr_province].filter(Boolean).join(', '), lock: false }
        : { phone: '', masked: mask(x.phone), owner: x.owner_name || (x.owner_id ? 'CSKH khác' : 'Chưa chia'), lock: true },
    ),
  );
});

/* ------------------------------------------------------------------ hồ sơ khách */
cskhRoutes.get('/customer/:phone', async (c) => {
  const me = await who(c);
  const phone = normPhone(c.req.param('phone'));
  const cus = await c.env.DB.prepare(`SELECT ${COLS} FROM cskh_customers WHERE phone = ?`).bind(phone).first<Cus>();
  if (!cus) throw notFound('Không thấy khách này');
  if (!canSee(me, cus)) throw forbidden(`Khách đang do ${cus.owner_name || 'CSKH khác'} chăm`);
  const set = await loadSettings(c.env.DB);
  const orders = await c.env.DB.prepare('SELECT id, day, created_day, items, total, source FROM cskh_orders WHERE phone = ? ORDER BY day DESC LIMIT 100').bind(phone).all();
  const logs = await c.env.DB.prepare('SELECT id, by_name, day, at, result, reason, note, question, next_call FROM cskh_logs WHERE phone = ? ORDER BY at DESC LIMIT 200').bind(phone).all();
  const web = await c.env.DB.prepare('SELECT id, by_name, day, items, total, pos_id, pos_error FROM cskh_web_orders WHERE phone = ? ORDER BY created_at DESC LIMIT 50').bind(phone).all();
  return ok(c, { customer: view(cus, set, vnDate()), orders: orders.results ?? [], logs: logs.results ?? [], web: web.results ?? [] });
});

function readCustomerBody(b: Record<string, unknown>) {
  return {
    name: str(b.name, 120),
    phone2: normPhone(b.phone2) || str(b.phone2, 20).replace(/[^\d ]/g, ''),
    birthday: normBirthday(b.birthday),
    addr_street: str(b.addr_street, 200),
    addr_ward: str(b.addr_ward, 100),
    addr_district: str(b.addr_district, 100),
    addr_province: str(b.addr_province, 100),
    note: str(b.note, 1000),
  };
}

/** Thêm khách tay (gọi hotline, nhắn Zalo, chưa có đơn). */
cskhRoutes.post('/customer', async (c) => {
  const me = await who(c);
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const phone = normPhone(b.phone);
  const f = readCustomerBody(b);
  if (!f.name || !phone) throw badRequest('THIEU', 'Cần họ tên và số điện thoại đúng 10 số');
  const dup = await c.env.DB.prepare('SELECT owner_id, owner_name, name FROM cskh_customers WHERE phone = ?').bind(phone).first<{ owner_id: string | null; owner_name: string; name: string }>();
  if (dup) throw badRequest('TRUNG', canSee(me, dup) ? `Số này đã có: ${dup.name}` : `Số này đã có, khách đang do ${dup.owner_name || 'CSKH khác'} chăm`);
  let owner = me.id;
  let ownerName = me.name;
  if (me.lead && b.owner_id !== undefined) {
    const st = (await cskhStaff(c.env.DB)).find((s) => s.id === b.owner_id);
    owner = st ? st.id : me.id;
    ownerName = st ? st.name : me.name;
  }
  const now = nowIso();
  await c.env.DB.prepare(
    `INSERT INTO cskh_customers (phone, name, phone2, birthday, addr_street, addr_ward, addr_district, addr_province, source, note, owner_id, owner_name, assigned_at, manual, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  )
    .bind(phone, f.name, f.phone2, f.birthday, f.addr_street, f.addr_ward, f.addr_district, f.addr_province, str(b.source, 80) || 'Gọi điện / Zalo', f.note, owner, ownerName, now, now, now)
    .run();
  return ok(c, { phone });
});

cskhRoutes.put('/customer/:phone', async (c) => {
  const me = await who(c);
  const phone = normPhone(c.req.param('phone'));
  const cus = await c.env.DB.prepare('SELECT owner_id FROM cskh_customers WHERE phone = ?').bind(phone).first<{ owner_id: string | null }>();
  if (!cus) throw notFound('Không thấy khách này');
  if (!canSee(me, cus)) throw forbidden('Không phải khách của bạn');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const f = readCustomerBody(b);
  if (!f.name) throw badRequest('THIEU', 'Cần họ tên khách');
  await c.env.DB.prepare(
    `UPDATE cskh_customers SET name = ?, phone2 = ?, birthday = ?, addr_street = ?, addr_ward = ?, addr_district = ?, addr_province = ?, note = ?, updated_at = ? WHERE phone = ?`,
  )
    .bind(f.name, f.phone2, f.birthday, f.addr_street, f.addr_ward, f.addr_district, f.addr_province, f.note, nowIso(), phone)
    .run();
  if (b.tags !== undefined) await c.env.DB.prepare('UPDATE cskh_customers SET tags = ? WHERE phone = ?').bind(normTags(b.tags), phone).run();
  if (me.lead && typeof b.owner_id === 'string' && b.owner_id && b.owner_id !== cus.owner_id) {
    const set = await loadSettings(c.env.DB);
    await assignTo(c.env.DB, [{ phone, prev: cus.owner_id }], set, vnDate(), { [phone]: b.owner_id });
  }
  return ok(c, { phone });
});

/** Đặc điểm khách + ghi nhớ (sửa ngay trên hồ sơ, không cần mở Sửa hồ sơ). */
cskhRoutes.put('/customer/:phone/traits', async (c) => {
  const me = await who(c);
  const phone = normPhone(c.req.param('phone'));
  const cus = await c.env.DB.prepare('SELECT owner_id FROM cskh_customers WHERE phone = ?').bind(phone).first<{ owner_id: string | null }>();
  if (!cus) throw notFound('Không thấy khách này');
  if (!canSee(me, cus)) throw forbidden('Không phải khách của bạn');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const tags = normTags(b.tags);
  const note = str(b.note, 1000);
  await c.env.DB.prepare('UPDATE cskh_customers SET tags = ?, note = ?, updated_at = ? WHERE phone = ?').bind(tags, note, nowIso(), phone).run();
  return ok(c, { phone, tags, note });
});

/** Gán hạng tay ('' = để web tự xếp). */
cskhRoutes.put('/customer/:phone/tier', async (c) => {
  const me = await who(c);
  const phone = normPhone(c.req.param('phone'));
  const cus = await c.env.DB.prepare('SELECT owner_id FROM cskh_customers WHERE phone = ?').bind(phone).first<{ owner_id: string | null }>();
  if (!cus) throw notFound('Không thấy khách này');
  if (!canSee(me, cus)) throw forbidden('Không phải khách của bạn');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const set = await loadSettings(c.env.DB);
  const t = str(b.tier, 20);
  if (t && t !== TIER_BASE && !set.tiers.some((x) => x.n === t)) throw badRequest('HANG', 'Hạng không có trong Cài đặt');
  await c.env.DB.prepare('UPDATE cskh_customers SET tier_manual = ?, updated_at = ? WHERE phone = ?').bind(t, nowIso(), phone).run();
  return ok(c, { phone, tier_manual: t });
});

/** Ngừng chăm sóc (CSKH / Lead, bắt buộc lý do): khách ra khỏi Việc hôm nay, không chia nữa. Lead / CEO cho chăm sóc lại. */
cskhRoutes.post('/customer/:phone/stop', async (c) => {
  const me = await who(c);
  const phone = normPhone(c.req.param('phone'));
  const cus = await c.env.DB.prepare('SELECT owner_id FROM cskh_customers WHERE phone = ?').bind(phone).first<{ owner_id: string | null }>();
  if (!cus) throw notFound('Không thấy khách này');
  if (!canSee(me, cus)) throw forbidden('Không phải khách của bạn');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const reason = str(b.reason, 80);
  if (!reason) throw badRequest('LY_DO', 'Chọn lý do ngừng chăm sóc');
  const note = str(b.note, 500);
  if (reason === 'Khác' && !note) throw badRequest('LY_DO', 'Ghi rõ lý do');
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE cskh_customers SET stop_reason = ?, stop_note = ?, stop_at = ?, stop_by = ?, next_call = NULL, updated_at = ? WHERE phone = ?').bind(reason, note, now, me.name, now, phone),
    c.env.DB.prepare("INSERT INTO cskh_logs (phone, by_id, by_name, day, at, result, reason, note) VALUES (?, ?, ?, ?, ?, 'Ngừng chăm sóc', ?, ?)").bind(phone, me.id, me.name, vnDate(), now, reason, note),
  ]);
  return ok(c, { phone });
});
cskhRoutes.post('/customer/:phone/resume', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO cho chăm sóc lại');
  const phone = normPhone(c.req.param('phone'));
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE cskh_customers SET stop_reason = '', stop_note = '', stop_at = NULL, stop_by = '', updated_at = ? WHERE phone = ?").bind(now, phone),
    c.env.DB.prepare("INSERT INTO cskh_logs (phone, by_id, by_name, day, at, result, note) VALUES (?, ?, ?, ?, ?, 'Chăm sóc lại', '')").bind(phone, me.id, me.name, vnDate(), now),
  ]);
  return ok(c, { phone });
});

/* ------------------------------------------------------------------ tổng đài ITY: gọi ngay trên web (chị Hoa duyệt demo 17/11) */
const ITY_WSS = 'wss://vpbx.ity.vn:7443';
type Ity = { domain?: string; ext?: string; pass?: string };
/** Máy nhánh dùng chung (CSKH làm theo ca). Trình duyệt người gọi cần mật khẩu máy nhánh để nối tổng đài, nên chỉ trả cho người dùng mục CSKH. */
cskhRoutes.get('/ity', async (c) => {
  await who(c);
  const s = (await getSetting<Ity>(c.env.DB, 'ity')) ?? {};
  const ready = !!(s.domain && s.ext && s.pass);
  return ok(c, { wss: ITY_WSS, domain: s.domain ?? '', ext: s.ext ?? '', hasPass: !!s.pass, pass: ready ? s.pass : '' });
});
cskhRoutes.put('/ity', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO cài tổng đài');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const old = (await getSetting<Ity>(c.env.DB, 'ity')) ?? {};
  const domain = str(b.domain, 100).toLowerCase();
  const ext = str(b.ext, 20);
  if (domain && !/^[a-z0-9.-]+$/.test(domain)) throw badRequest('ITY', 'Tên miền tổng đài không đúng (ví dụ c90678.ity.vn)');
  if (ext && !/^\d+$/.test(ext)) throw badRequest('ITY', 'Máy nhánh chỉ gồm chữ số');
  const pass = str(b.pass, 100);
  const next: Ity = { domain, ext, pass: b.clearPass ? '' : pass || old.pass || '' };
  await putSetting(c.env.DB, 'ity', next);
  return ok(c, { domain: next.domain, ext: next.ext, hasPass: !!next.pass });
});

/* ------------------------------------------------------------------ ghi kết quả cuộc gọi */
cskhRoutes.post('/log/:phone', async (c) => {
  const me = await who(c);
  const phone = normPhone(c.req.param('phone'));
  const cus = await c.env.DB.prepare('SELECT owner_id FROM cskh_customers WHERE phone = ?').bind(phone).first<{ owner_id: string | null }>();
  if (!cus) throw notFound('Không thấy khách này');
  if (!canSee(me, cus)) throw forbidden('Không phải khách của bạn');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = str(b.result, 40);
  if (!(CSKH_RESULTS as readonly string[]).includes(result)) throw badRequest('KET_QUA', 'Chọn kết quả cuộc gọi');
  // Khách không cần chăm lại: chọn lý do thay cho ngày gọi lại, khách sang Ngừng chăm sóc (chị Hoa 17/11).
  const stop = str(b.stop, 80);
  const today = vnDate();
  const next = stop ? null : str(b.next_call, 10);
  if (stop) {
    if (stop === 'Khác' && !str(b.note, 1000)) throw badRequest('LY_DO', 'Ghi rõ lý do không chăm lại vào ghi chú');
  } else {
    if (!next || !isDay(next) || next <= today) throw badRequest('HEN', 'Chọn ngày gọi lại (sau hôm nay)');
    if (diffDays(next, today) > 366) throw badRequest('HEN', 'Ngày gọi lại quá xa');
  }
  const now = nowIso();
  const bd = normBirthday(b.birthday);
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO cskh_logs (phone, by_id, by_name, day, at, result, reason, note, question, next_call) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(
      phone,
      me.id,
      me.name,
      today,
      now,
      result,
      result === 'Khách từ chối' ? str(b.reason, 100) : '',
      str(b.note, 1000),
      str(b.question, 500),
      next,
    ),
    c.env.DB.prepare(
      `UPDATE cskh_customers SET next_call = ?, last_call = ?, last_result = ?, birthday = CASE WHEN birthday = '' AND ? <> '' THEN ? ELSE birthday END,
         owner_id = COALESCE(owner_id, ?), owner_name = CASE WHEN owner_id IS NULL THEN ? ELSE owner_name END, updated_at = ? WHERE phone = ?`,
    ).bind(next, today, result, bd, bd, me.id, me.name, now, phone),
    ...(stop
      ? [c.env.DB.prepare('UPDATE cskh_customers SET stop_reason = ?, stop_note = ?, stop_at = ?, stop_by = ? WHERE phone = ?').bind(stop, str(b.note, 500), now, me.name, phone)]
      : []),
  ]);
  return ok(c, { phone, next_call: next });
});

/* ------------------------------------------------------------------ đơn CSKH tạo */
cskhRoutes.get('/products', async (c) => {
  await who(c);
  return ok(c, await loadVariations(c.env.DB, c.env.INGEST_KEY, httpFetch, c.req.query('force') === '1'));
});

/** Ghép người tạo đơn trên web với nhân viên Poscake (Lead / CEO, Cài đặt CSKH; chị Hoa 16/11). */
cskhRoutes.get('/pos-map', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO sửa cài đặt CSKH');
  const p = await posUsers(c.env.DB, c.env.INGEST_KEY);
  return ok(c, { users: p.users.filter((u) => u.name !== 'API_CONNECTION'), map: (await getSetting<Record<string, string>>(c.env.DB, 'pos_map')) ?? {} });
});
cskhRoutes.put('/pos-map', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO sửa cài đặt CSKH');
  const b = (await c.req.json().catch(() => ({}))) as { map?: Record<string, unknown> };
  const map: Record<string, string> = {};
  for (const [k, v] of Object.entries(b.map ?? {})) if (k && typeof v === 'string' && v) map[str(k, 80)] = str(v, 80);
  await putSetting(c.env.DB, 'pos_map', map);
  return ok(c, { map });
});

/** Combo Poscake để chọn khi tạo đơn (chị Hoa 16/11). */
cskhRoutes.get('/combos', async (c) => {
  await who(c);
  return ok(c, await loadPosCombos(c.env.DB, c.env.INGEST_KEY, httpFetch, c.req.query('force') === '1'));
});

cskhRoutes.get('/orders', async (c) => {
  const me = await who(c);
  const month = str(c.req.query('month'), 7);
  const m = /^\d{4}-\d{2}$/.test(month) ? month : vnDate().slice(0, 7);
  const r = await c.env.DB.prepare(
    `SELECT w.*, cu.name AS cus_name, cu.addr_street, cu.addr_ward, cu.addr_district, cu.addr_province,
       (SELECT o.day FROM cskh_orders o WHERE o.id = w.pos_id) AS delivered_day
     FROM cskh_web_orders w LEFT JOIN cskh_customers cu ON cu.phone = w.phone
     WHERE w.day LIKE ? ${me.lead ? '' : 'AND w.by_id = ?'} ORDER BY w.created_at DESC LIMIT 500`,
  )
    .bind(m + '%', ...(me.lead ? [] : [me.id]))
    .all<Record<string, unknown>>();
  const rows = r.results ?? [];
  const ids = rows.map((x) => String(x.pos_id ?? '')).filter(Boolean);
  const st = ids.length ? await posStatuses(c.env.DB, c.env.INGEST_KEY, httpFetch, ids) : {};
  // Tiền ghi nhận = giá bán thực tế trên Poscake (giá lúc tạo trên web thường đẩy cao, sửa lại trên Poscake) — CEO 18/12.
  const today = vnDate();
  const mDays: string[] = [];
  for (let d = m + '-01'; d.startsWith(m) && d <= today; d = addDays(d, 1)) mDays.push(d);
  const posById = new Map((ids.length ? await chotPosDays(c.env.DB, c.env.INGEST_KEY, httpFetch, mDays, today) : []).map((o) => [o.id, o]));
  for (const x of rows) {
    const pc = posById.get(String(x.pos_id ?? ''));
    if (pc) {
      x.total = pc.total;
      x.items = JSON.stringify(pc.items.map((i) => ({ n: i.n, q: i.q, price: i.q ? Math.round(i.p / i.q) : i.p })));
    }
  }
  return ok(
    c,
    rows.map((x) => {
      const p = st[String(x.pos_id ?? '')];
      return { ...x, pos_status: p ? p.s : null, pos_status_name: p ? (POS_STATUS[p.s] ?? 'Mã ' + p.s) : '', ship_code: p?.code ?? '', carrier: p?.carrier ?? '' };
    }),
  );
});

cskhRoutes.post('/order', async (c) => {
  const me = await who(c);
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const phone = normPhone(b.phone);
  const cus = await c.env.DB.prepare('SELECT owner_id, name FROM cskh_customers WHERE phone = ?').bind(phone).first<{ owner_id: string | null; name: string }>();
  if (!cus) throw notFound('Chọn khách cho đơn');
  if (!canSee(me, cus)) throw forbidden('Không phải khách của bạn');
  const raw = Array.isArray(b.items) ? (b.items as Array<Record<string, unknown>>) : [];
  const items = raw
    .map((i) => ({ n: str(i.n, 200), vid: str(i.vid, 60), q: Math.max(1, Math.round(num(i.q))), price: Math.max(0, num(i.price)) }))
    .filter((i) => i.n);
  if (!items.length) throw badRequest('SP', 'Chọn sản phẩm');
  const recvName = str(b.recv_name, 120) || cus.name;
  const recvPhone = normPhone(b.recv_phone) || phone;
  const recvAddr = str(b.recv_addr, 400);
  if (!recvAddr) throw badRequest('DIA_CHI', 'Cần địa chỉ giao');
  const ship = Math.max(0, num(b.ship));
  const discount = Math.max(0, num(b.discount));
  const total = Math.max(0, items.reduce((a, i) => a + i.q * i.price, 0) + ship - discount);
  const today = vnDate();
  const seq = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM cskh_web_orders WHERE day = ?').bind(today).first<{ n: number }>();
  const id = `CS-${today.slice(2).replace(/-/g, '')}-${String((seq?.n ?? 0) + 1).padStart(3, '0')}`;
  const paid = Math.min(total, Math.max(0, num(b.paid)));
  const payment = paid > 0 ? `CK:${paid}` : 'COD';
  const notePrint = str(b.note_print, 300);
  const note = [str(b.note, 500), notePrint ? `In: ${notePrint}` : ''].filter(Boolean).join(' · ');
  const sent = await sendOrderToPoscake(c.env.DB, c.env.INGEST_KEY, httpPost, { recv_name: recvName, recv_phone: recvPhone, recv_addr: recvAddr, items, ship, discount, note: str(b.note, 500), note_print: notePrint, paid, payment, ref: id, by_id: me.id, by_name: me.name });
  const now = nowIso();
  const st = [
    c.env.DB.prepare(
      `INSERT INTO cskh_web_orders (id, phone, by_id, by_name, day, created_at, items, ship, discount, total, payment, recv_name, recv_phone, recv_addr, note, pos_id, pos_error)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, phone, me.id, me.name, today, now, JSON.stringify(items), ship, discount, total, payment, recvName, recvPhone, recvAddr, note, sent.pos_id, sent.error),
  ];
  if (b.save_addr) {
    const a = (b.addr ?? {}) as Record<string, unknown>;
    st.push(
      c.env.DB.prepare('UPDATE cskh_customers SET addr_street = ?, addr_ward = ?, addr_district = ?, addr_province = ?, updated_at = ? WHERE phone = ?').bind(
        str(a.street, 200),
        str(a.ward, 100),
        str(a.district, 100),
        str(a.province, 100),
        now,
        phone,
      ),
    );
  }
  // Tạo đơn là khách vừa mua (CEO 09/12): ngày mua gần nhất = ngày tạo đơn, sản phẩm = món giá cao nhất, bỏ hẹn gọi, khách rời danh sách cần gọi.
  const top = items.slice().sort((x, y) => y.q * y.price - x.q * x.price)[0];
  st.push(
    c.env.DB.prepare('UPDATE cskh_customers SET last_order_day = ?, last_product = ?, next_call = NULL, updated_at = ? WHERE phone = ?').bind(today, top.n, now, phone),
  );
  // CSKH gọi bằng máy riêng rồi chốt đơn (CEO 09/12): tạo đơn là khách đã được gọi và chốt, tự ghi kết quả 'Đã chốt đơn' nếu hôm nay chưa ghi.
  const chot = await c.env.DB.prepare("SELECT 1 AS x FROM cskh_logs WHERE phone = ? AND day = ? AND result = 'Đã chốt đơn' LIMIT 1").bind(phone, today).first();
  if (!chot) {
    st.push(
      c.env.DB.prepare("INSERT INTO cskh_logs (phone, by_id, by_name, day, at, result, reason, note, question, next_call) VALUES (?, ?, ?, ?, ?, 'Đã chốt đơn', '', ?, '', NULL)").bind(
        phone,
        me.id,
        me.name,
        today,
        now,
        `Tạo đơn ${id} trên web`,
      ),
      c.env.DB.prepare(
        `UPDATE cskh_customers SET next_call = NULL, last_call = ?, last_result = 'Đã chốt đơn',
           owner_id = COALESCE(owner_id, ?), owner_name = CASE WHEN owner_id IS NULL THEN ? ELSE owner_name END, updated_at = ? WHERE phone = ?`,
      ).bind(today, me.id, me.name, now, phone),
    );
  }
  await c.env.DB.batch(st);
  return ok(c, { id, pos_id: sent.pos_id, error: sent.error, total });
});

/** Đơn chưa gửi được: thử gửi lại sang Poscake (người tạo hoặc Lead). */
cskhRoutes.post('/order/:id/resend', async (c) => {
  const me = await who(c);
  const w = await c.env.DB.prepare('SELECT * FROM cskh_web_orders WHERE id = ?').bind(str(c.req.param('id'), 30)).first<Record<string, unknown>>();
  if (!w) throw notFound('Không thấy đơn');
  if (!me.lead && w.by_id !== me.id) throw forbidden('Không phải đơn của bạn');
  if (w.pos_id) return ok(c, { pos_id: w.pos_id, error: '' });
  const items = JSON.parse(String(w.items)) as Array<{ n: string; vid: string; q: number; price: number }>;
  const sent = await sendOrderToPoscake(c.env.DB, c.env.INGEST_KEY, httpPost, {
    recv_name: String(w.recv_name),
    recv_phone: String(w.recv_phone),
    recv_addr: String(w.recv_addr),
    items,
    ship: Number(w.ship),
    discount: Number(w.discount),
    note: String(w.note),
    payment: String(w.payment),
    paid: Number(String(w.payment).startsWith('CK:') ? String(w.payment).slice(3) : 0) || 0,
    ref: String(w.id),
    by_id: String(w.by_id ?? ''),
    by_name: String(w.by_name ?? ''),
  });
  await c.env.DB.prepare('UPDATE cskh_web_orders SET pos_id = ?, pos_error = ? WHERE id = ?').bind(sent.pos_id, sent.error, w.id).run();
  return ok(c, sent);
});

/** Đã lên đơn tay ở Poscake: ghi mã đơn Poscake để tính doanh thu đúng người. */
cskhRoutes.put('/order/:id/pos', async (c) => {
  const me = await who(c);
  const w = await c.env.DB.prepare('SELECT by_id FROM cskh_web_orders WHERE id = ?').bind(str(c.req.param('id'), 30)).first<{ by_id: string }>();
  if (!w) throw notFound('Không thấy đơn');
  if (!me.lead && w.by_id !== me.id) throw forbidden('Không phải đơn của bạn');
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const pos = str(b.pos_id, 30).replace(/\D/g, '');
  if (!pos) throw badRequest('MA', 'Nhập mã đơn Poscake');
  await c.env.DB.prepare("UPDATE cskh_web_orders SET pos_id = ?, pos_error = '' WHERE id = ?").bind(pos, str(c.req.param('id'), 30)).run();
  return ok(c, { pos_id: pos });
});

/* ------------------------------------------------------------------ chia khách */
cskhRoutes.get('/chia', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO chia khách');
  const today = vnDate();
  const kind = c.req.query('kind') === 'cu' ? 'cu' : 'moi';
  const rows = await c.env.DB.prepare(
    `SELECT ${COLS} FROM cskh_customers WHERE owner_id IS NULL AND stop_reason = '' AND ${kind === 'moi' ? '(first_order_day >= ? OR manual = 1)' : '(first_order_day < ? OR first_order_day IS NULL) AND manual = 0'}
     ORDER BY COALESCE(last_order_day, '') DESC LIMIT 500`,
  )
    .bind(addDays(today, -14))
    .all<Cus>();
  const cnt = await c.env.DB.prepare(
    `SELECT SUM(CASE WHEN first_order_day >= ? OR manual = 1 THEN 1 ELSE 0 END) AS moi, SUM(CASE WHEN (first_order_day < ? OR first_order_day IS NULL) AND manual = 0 THEN 1 ELSE 0 END) AS cu
     FROM cskh_customers WHERE owner_id IS NULL AND stop_reason = ''`,
  )
    .bind(addDays(today, -14), addDays(today, -14))
    .first<{ moi: number | null; cu: number | null }>();
  // Ô số đầu trang: khách chia hôm nay (giờ Việt Nam) và khách đã chia mà chưa có lần gọi nào (cùng điều kiện nút Thu hồi).
  const da = await c.env.DB.prepare(
    `SELECT SUM(CASE WHEN substr(datetime(assigned_at, '+7 hours'), 1, 10) = ? THEN 1 ELSE 0 END) AS hom_nay,
       SUM(CASE WHEN manual = 0 AND last_call IS NULL
         AND NOT EXISTS (SELECT 1 FROM cskh_logs l WHERE l.phone = cskh_customers.phone)
         AND NOT EXISTS (SELECT 1 FROM cskh_web_orders w WHERE w.phone = cskh_customers.phone) THEN 1 ELSE 0 END) AS chua_goi
     FROM cskh_customers WHERE owner_id IS NOT NULL AND stop_reason = ''`,
  )
    .bind(today)
    .first<{ hom_nay: number | null; chua_goi: number | null }>();
  const set = await loadSettings(c.env.DB);
  return ok(c, { rows: (rows.results ?? []).map((r) => view(r, set, today)), moi: cnt?.moi ?? 0, cu: cnt?.cu ?? 0, homNay: da?.hom_nay ?? 0, chuaGoi: da?.chua_goi ?? 0 });
});

/** Lưu phân chia: {assign: {phone: ownerId}} hoặc chia đều {auto: true, kind: 'moi'|'cu'}. */
cskhRoutes.post('/chia', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO chia khách');
  const b = (await c.req.json().catch(() => ({}))) as { assign?: Record<string, string>; auto?: boolean; kind?: string };
  const set = await loadSettings(c.env.DB);
  const today = vnDate();
  const staff = new Set((await cskhStaff(c.env.DB)).map((s) => s.id));
  if (b.auto) {
    const cut = addDays(today, -14);
    const r = await c.env.DB.prepare(
      `SELECT phone, owner_prev, last_order_day FROM cskh_customers WHERE owner_id IS NULL AND stop_reason = '' AND ${b.kind === 'cu' ? '(first_order_day < ? OR first_order_day IS NULL) AND manual = 0' : '(first_order_day >= ? OR manual = 1)'} LIMIT 3000`,
    )
      .bind(cut)
      .all<{ phone: string; owner_prev: string | null; last_order_day: string | null }>();
    const n = await assignTo(c.env.DB, (r.results ?? []).map((x) => ({ phone: x.phone, prev: x.owner_prev, day: x.last_order_day })), set, today);
    return ok(c, { assigned: n });
  }
  const fixed: Record<string, string> = {};
  for (const [p, o] of Object.entries(b.assign ?? {})) {
    const ph = normPhone(p);
    if (ph && staff.has(o)) fixed[ph] = o;
  }
  const phones = Object.keys(fixed);
  if (!phones.length) throw badRequest('CHIA', 'Chọn CSKH cho khách');
  const r = await c.env.DB.prepare(`SELECT phone, owner_id, last_order_day FROM cskh_customers WHERE phone IN (${phones.map(() => '?').join(',')})`)
    .bind(...phones)
    .all<{ phone: string; owner_id: string | null; last_order_day: string | null }>();
  const n = await assignTo(c.env.DB, (r.results ?? []).map((x) => ({ phone: x.phone, prev: x.owner_id, day: x.last_order_day })), set, today, fixed);
  return ok(c, { assigned: n });
});

/** Thu hồi khách đã chia mà CSKH chưa gọi lần nào (chia nhầm, người nghỉ): về lại "chưa chia". Không đụng khách đã có lần gọi / đơn web / khách thêm tay. */
cskhRoutes.post('/chia/thu-hoi', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO thu hồi khách');
  const b = (await c.req.json().catch(() => ({}))) as { owner_id?: string };
  const owner = str(b.owner_id, 60);
  const r = await c.env.DB.prepare(
    `UPDATE cskh_customers SET owner_prev = NULL, owner_id = NULL, owner_name = '', assigned_at = NULL, next_call = NULL, updated_at = ?
     WHERE owner_id IS NOT NULL ${owner ? 'AND owner_id = ?' : ''} AND manual = 0 AND last_call IS NULL
       AND NOT EXISTS (SELECT 1 FROM cskh_logs l WHERE l.phone = cskh_customers.phone)
       AND NOT EXISTS (SELECT 1 FROM cskh_web_orders w WHERE w.phone = cskh_customers.phone)`,
  )
    .bind(nowIso(), ...(owner ? [owner] : []))
    .run();
  return ok(c, { released: r.meta?.changes ?? 0 });
});

/* ------------------------------------------------------------------ tổng quan + báo cáo */
type OrdRow = { id: string; phone: string; day: string; created_day: string; items: string; total: number };
async function upsellIn(db: D1Database, from: string, to: string) {
  const orders = (await db.prepare('SELECT id, phone, day, created_day, items, total FROM cskh_orders WHERE day >= ? AND day <= ?').bind(from, to).all<OrdRow>()).results ?? [];
  const logs =
    (await db.prepare("SELECT phone, by_id, day FROM cskh_logs WHERE result = 'Đã chốt đơn' AND day >= ? AND day <= ?").bind(addDays(from, -40), to).all<{ phone: string; by_id: string; day: string }>()).results ?? [];
  const web = (await db.prepare('SELECT pos_id, by_id FROM cskh_web_orders WHERE pos_id IS NOT NULL AND day >= ?').bind(addDays(from, -40)).all<{ pos_id: string; by_id: string }>()).results ?? [];
  const webBy: Record<string, string> = {};
  for (const w of web) webBy[w.pos_id] = w.by_id;
  const map = attributeOrders(orders, logs, webBy);
  return orders.filter((o) => map.has(o.id)).map((o) => ({ ...o, by: map.get(o.id)! }));
}
function monthRange(m: string): [string, string] {
  const from = m + '-01';
  const d = new Date(Date.parse(from + 'T00:00:00Z'));
  d.setUTCMonth(d.getUTCMonth() + 1);
  return [from, addDays(d.toISOString().slice(0, 10), -1)];
}

/** Báo cáo kinh doanh CSKH theo kỳ (chị Hoa 16/11): đơn Facebook nguồn "CSKH" trên Poscake hoặc tạo từ web CSKH, không chung Facebook Ads.
 * Doanh thu thực = đơn giao thành công (ngày giao). Trả số thô theo ngày, trình duyệt tính giá vốn, ship (như báo cáo Facebook), lương CSKH.
 * Ai vào CSKH đều xem được (sale CSKH thấy bảng xếp hạng nhân viên, chị Hoa 16/11); danh sách đơn gửi để tính giá vốn chỉ trả cho Lead / CEO. */
cskhRoutes.get('/kd', async (c) => {
  const me = await who(c);
  const db = c.env.DB;
  const set = await loadSettings(db);
  const today = vnDate();
  const from = isDay(c.req.query('from')) ? String(c.req.query('from')) : today.slice(0, 8) + '01';
  const to0 = isDay(c.req.query('to')) ? String(c.req.query('to')) : today;
  const to = to0 > today ? today : to0;
  if (to < from) throw badRequest('NGAY', 'Kỳ không hợp lệ');
  const CS = "SELECT DISTINCT order_id FROM channel_order_lines WHERE channel = 'FACEBOOK' AND shop = 'CSKH' UNION SELECT pos_id FROM cskh_web_orders WHERE pos_id IS NOT NULL";
  // Đơn giao thành công trong kỳ, gán cho người CSKH (đơn tạo từ web: người tạo; đơn lên tay: người gọi "Đã chốt đơn" trước đó).
  const del = (await db.prepare(`SELECT id, phone, day, created_day, items, total FROM cskh_orders WHERE day >= ? AND day <= ? AND id IN (${CS})`).bind(from, to).all<OrdRow>()).results ?? [];
  const logs = (await db.prepare("SELECT phone, by_id, day FROM cskh_logs WHERE result = 'Đã chốt đơn' AND day >= ? AND day <= ?").bind(addDays(from, -40), to).all<{ phone: string; by_id: string; day: string }>()).results ?? [];
  const web = (await db.prepare('SELECT pos_id, by_id FROM cskh_web_orders WHERE pos_id IS NOT NULL AND day >= ?').bind(addDays(from, -60)).all<{ pos_id: string; by_id: string }>()).results ?? [];
  const webBy: Record<string, string> = {};
  for (const w of web) webBy[w.pos_id] = w.by_id;
  // Chỉ tính cho CSKH khi có đơn tạo trên web hoặc cuộc gọi "Đã chốt đơn"; còn lại là khách tự mua lại, không tính cho ai (CEO 18/12, thay cách 21/11 tính cho người đang chăm).
  const byOf = attributeOrders(del, logs, webBy);
  const mineOnly = (by: string) => me.lead || by === me.id;
  const delivered = del.map((o) => ({ id: mineOnly(byOf.get(o.id) ?? '') ? o.id : '', day: o.day, phone: mineOnly(byOf.get(o.id) ?? '') ? o.phone : '', total: o.total ?? 0, by: byOf.get(o.id) ?? '', items: JSON.parse(o.items || '[]') as Array<{ n: string; q: number; p: number }> }));
  // Đơn đã gửi trong kỳ (ngày gửi hàng) và tình trạng hiện tại: giao / hoàn / đang giao.
  const sent = (
    await db
      .prepare(
        `SELECT l.order_id AS id, MIN(l.day) AS day,
           CASE WHEN EXISTS (SELECT 1 FROM ret_orders r WHERE r.channel = 'FACEBOOK' AND r.order_id = l.order_id) THEN 'hoan'
                WHEN EXISTS (SELECT 1 FROM cskh_orders o WHERE o.id = l.order_id) THEN 'giao' ELSE 'dang' END AS st
         FROM channel_order_lines l WHERE l.channel = 'FACEBOOK' AND l.day >= ? AND l.day <= ? AND l.order_id IN (${CS}) GROUP BY l.order_id`,
      )
      .bind(from, to)
      .all<{ id: string; day: string; st: string }>()
  ).results ?? [];
  // Cuộc gọi theo ngày và theo người.
  const calls = (
    await db
      .prepare(`SELECT day, by_id, COUNT(*) AS goi, COUNT(DISTINCT phone) AS khach, SUM(CASE WHEN result = 'Đã chốt đơn' THEN 1 ELSE 0 END) AS chot FROM cskh_logs WHERE day >= ? AND day <= ? GROUP BY day, by_id`)
      .bind(from, to)
      .all<{ day: string; by_id: string; goi: number; khach: number; chot: number }>()
  ).results ?? [];
  const results = (await db.prepare('SELECT result, COUNT(*) AS n FROM cskh_logs WHERE day >= ? AND day <= ? GROUP BY result ORDER BY n DESC').bind(from, to).all<{ result: string; n: number }>()).results ?? [];
  const cared = await db.prepare('SELECT COUNT(DISTINCT phone) AS n FROM cskh_logs WHERE day >= ? AND day <= ?').bind(from, to).first<{ n: number }>();
  const stop = await db.prepare('SELECT COUNT(*) AS n FROM cskh_customers WHERE stop_at >= ? AND stop_at < ?').bind(from, addDays(to, 1)).first<{ n: number }>();
  // Khách đang chăm và quá hạn gọi (hiện tại) theo người.
  const own = (await db.prepare("SELECT owner_id, MAX(owner_name) AS name, COUNT(*) AS n, SUM(CASE WHEN next_call < ? THEN 1 ELSE 0 END) AS qua FROM cskh_customers WHERE owner_id IS NOT NULL AND stop_reason = '' GROUP BY owner_id").bind(today).all<{ owner_id: string; n: number; qua: number }>()).results ?? [];
  // Doanh thu thực theo hạng khách.
  const tiers: Array<{ n: string; khach: number; dt: number }> = [];
  for (const name of [...set.tiers.map((t) => t.n), TIER_BASE]) {
    const t = tierSql(set, name);
    const r = await db
      .prepare(`SELECT COUNT(DISTINCT o.phone) AS khach, SUM(o.total) AS dt FROM cskh_orders o JOIN cskh_customers k ON k.phone = o.phone WHERE o.day >= ? AND o.day <= ? AND o.id IN (${CS}) AND ${t.sql}`)
      .bind(from, to, ...t.binds)
      .first<{ khach: number; dt: number }>();
    tiers.push({ n: name, khach: r?.khach ?? 0, dt: r?.dt ?? 0 });
  }
  const staff = await cskhStaff(db);
  // Đơn chốt (CEO 18/12): đơn CSKH tạo trên web trong kỳ, theo ngày tạo, chưa cần chờ giao. Sale chỉ thấy đơn của mình.
  const chotRows =
    (
      await db
        .prepare(
          `SELECT w.id, w.pos_id, w.day, w.created_at, w.by_id, w.by_name, w.phone, cu.name AS cus_name, w.items, w.total, w.pos_error,
             (SELECT o.day FROM cskh_orders o WHERE o.id = w.pos_id) AS delivered_day
           FROM cskh_web_orders w LEFT JOIN cskh_customers cu ON cu.phone = w.phone
           WHERE w.day >= ? AND w.day <= ? ${me.lead ? '' : 'AND w.by_id = ?'} ORDER BY w.created_at DESC LIMIT 1000`,
        )
        .bind(from, to, ...(me.lead ? [] : [me.id]))
        .all<Record<string, unknown>>()
    ).results ?? [];
  // Đơn lên thẳng trên Poscake (nguồn CSKH) xác nhận trong kỳ, trừ đơn đã tạo từ web; gán người như doanh thu thực tế.
  const webPos = new Set((await db.prepare('SELECT pos_id FROM cskh_web_orders WHERE pos_id IS NOT NULL AND day >= ?').bind(addDays(from, -60)).all<{ pos_id: string }>()).results?.map((x) => x.pos_id) ?? []);
  const posAll = await chotPosDays(db, c.env.INGEST_KEY, httpFetch, (() => { const a: string[] = []; for (let d = from; d <= to && a.length < 62; d = addDays(d, 1)) a.push(d); return a; })(), today);
  // Tiền, sản phẩm của đơn tạo từ web lấy theo Poscake (nhân sự hay sửa giá, giảm giá trên Poscake sau khi tạo) — CEO 18/12.
  const posById = new Map(posAll.map((o) => [o.id, o]));
  for (const w of chotRows) {
    const pc = posById.get(String(w.pos_id ?? ''));
    if (pc) {
      w.total = pc.total;
      w.items = JSON.stringify(pc.items.map((i) => ({ n: i.n, q: i.q })));
    }
  }
  const posC = posAll.filter((o) => !webPos.has(o.id));
  const posBy = attributeOrders(posC.map((o) => ({ id: o.id, phone: o.phone, created_day: o.day, day: o.day, total: o.total })), logs, {});
  const nameOf = new Map(staff.map((s) => [s.id, s.name]));
  for (const o of posC) {
    const by = posBy.get(o.id) ?? '';
    if (!me.lead && by !== me.id) continue;
    chotRows.push({ id: '#' + o.id, pos_id: o.id, day: o.day, created_at: o.at, by_id: by, by_name: nameOf.get(by) ?? '', phone: o.phone, cus_name: o.cus, items: JSON.stringify(o.items.map((i) => ({ n: i.n, q: i.q }))), total: o.total, pos_error: '', delivered_day: null, src: 'pos', st0: o.st });
  }
  const chotIds = chotRows.map((x) => String(x.pos_id ?? '')).filter(Boolean);
  const chotSt = chotIds.length ? await posStatuses(db, c.env.INGEST_KEY, httpFetch, chotIds) : {};
  const chot = chotRows.map((x) => {
    const p = chotSt[String(x.pos_id ?? '')];
    let items: unknown = [];
    try {
      items = JSON.parse(String(x.items || '[]'));
    } catch {
      /* đơn cũ ghi sai thì để trống */
    }
    const sn = p ? p.s : typeof x.st0 === 'number' ? x.st0 : null;
    return { ...x, items, pos_status: sn, pos_status_name: sn === null ? '' : (POS_STATUS[sn] ?? 'Mã ' + sn) };
  });
  return ok(c, {
    from,
    to,
    chot,
    me: { id: me.id, lead: me.lead },
    staff: staff.map((s) => ({ id: s.id, name: s.name })),
    delivered,
    sent: sent.map((s) => (me.lead ? s : { id: '', day: s.day, st: s.st })),
    calls,
    results,
    cared: cared?.n ?? 0,
    stopped: stop?.n ?? 0,
    own,
    tiers,
  });
});

/** Đơn CSKH theo ngày tạo đơn (cùng cách chia ngày của số Pancake Facebook) để báo cáo Facebook Ads trừ ra (chị Hoa 16/11).
 * giao/dtGiao: đơn giao thành công; hoan: đơn hoàn; tao/dt: đơn tạo từ web CSKH đã gửi sang Poscake. Ai vào được web là đọc được (chỉ số tổng, không có khách). */
cskhRoutes.get('/fb-days', async (c) => {
  const db = c.env.DB;
  const from = isDay(c.req.query('from')) ? String(c.req.query('from')) : addDays(vnDate(), -150);
  const CS = "SELECT DISTINCT order_id FROM channel_order_lines WHERE channel = 'FACEBOOK' AND shop = 'CSKH' UNION SELECT pos_id FROM cskh_web_orders WHERE pos_id IS NOT NULL";
  const days: Record<string, { tao: number; dt: number; giao: number; dtGiao: number; hoan: number }> = {};
  const d = (k: string) => (days[k] ??= { tao: 0, dt: 0, giao: 0, dtGiao: 0, hoan: 0 });
  const del = (await db.prepare(`SELECT COALESCE(NULLIF(created_day, ''), day) AS k, COUNT(*) AS n, SUM(total) AS t FROM cskh_orders WHERE id IN (${CS}) AND COALESCE(NULLIF(created_day, ''), day) >= ? GROUP BY k`).bind(from).all<{ k: string; n: number; t: number }>()).results ?? [];
  for (const r of del) Object.assign(d(r.k), { giao: r.n, dtGiao: r.t ?? 0 });
  const web = (await db.prepare('SELECT day AS k, COUNT(*) AS n, SUM(total) AS t FROM cskh_web_orders WHERE pos_id IS NOT NULL AND day >= ? GROUP BY day').bind(from).all<{ k: string; n: number; t: number }>()).results ?? [];
  for (const r of web) Object.assign(d(r.k), { tao: r.n, dt: r.t ?? 0 });
  const ret = (await db.prepare(`SELECT o.created_day AS k, COUNT(*) AS n FROM ret_orders r JOIN cskh_orders o ON o.id = r.order_id WHERE r.channel = 'FACEBOOK' AND r.returned_at IS NOT NULL AND r.order_id IN (${CS}) AND o.created_day >= ? GROUP BY o.created_day`).bind(from).all<{ k: string; n: number }>()).results ?? [];
  for (const r of ret) d(r.k).hoan = r.n;
  return ok(c, { from, days });
});

cskhRoutes.get('/report', async (c) => {
  const me = await who(c);
  if (!me.lead) throw forbidden('Chỉ Lead Sale, CEO xem báo cáo');
  const db = c.env.DB;
  const today = vnDate();
  const month = /^\d{4}-\d{2}$/.test(str(c.req.query('month'), 7)) ? str(c.req.query('month'), 7) : today.slice(0, 7);
  const [from, to] = monthRange(month);
  const staff = await cskhStaff(db);
  const own = (await db.prepare('SELECT owner_id, MAX(owner_name) AS name, COUNT(*) AS n, SUM(CASE WHEN next_call < ? THEN 1 ELSE 0 END) AS qua FROM cskh_customers WHERE owner_id IS NOT NULL GROUP BY owner_id').bind(today).all<{ owner_id: string; name: string; n: number; qua: number }>()).results ?? [];
  const lg = (
    await db
      .prepare(
        `SELECT by_id, by_name, COUNT(DISTINCT phone) AS goi, COUNT(DISTINCT CASE WHEN result NOT IN ('Không nghe máy', 'Sai số / thuê bao') THEN phone END) AS bat
         FROM cskh_logs WHERE day >= ? AND day <= ? GROUP BY by_id`,
      )
      .bind(from, to)
      .all<{ by_id: string; by_name: string; goi: number; bat: number }>()
  ).results ?? [];
  const ups = (await upsellIn(db, from, to > today ? today : to)).filter((o) => o.day >= from);
  const ids = new Set([...staff.map((s) => s.id), ...own.map((o) => o.owner_id), ...lg.map((l) => l.by_id), ...ups.map((u) => u.by)]);
  const rows = [...ids].map((id) => {
    const o = own.find((x) => x.owner_id === id);
    const l = lg.find((x) => x.by_id === id);
    const u = ups.filter((x) => x.by === id);
    const dt = u.reduce((a, x) => a + x.total, 0);
    return { id, name: staff.find((s) => s.id === id)?.name || l?.by_name || o?.name || '', khach: o?.n ?? 0, goi: l?.goi ?? 0, bat: l?.bat ?? 0, don: u.length, dt, tb: u.length ? dt / u.length : 0, qua: o?.qua ?? 0 };
  });
  const reasons = (await db.prepare("SELECT reason, COUNT(*) AS n FROM cskh_logs WHERE result = 'Khách từ chối' AND day >= ? AND day <= ? GROUP BY reason ORDER BY n DESC").bind(from, to).all()).results ?? [];
  const results = (await db.prepare('SELECT result, COUNT(*) AS n FROM cskh_logs WHERE day >= ? AND day <= ? GROUP BY result ORDER BY n DESC').bind(from, to).all()).results ?? [];
  const questions = (await db.prepare("SELECT question, by_name, day FROM cskh_logs WHERE question <> '' AND day >= ? AND day <= ? ORDER BY at DESC LIMIT 30").bind(from, to).all()).results ?? [];
  return ok(c, { month, rows: rows.sort((a, b) => b.dt - a.dt), reasons, results, questions });
});
