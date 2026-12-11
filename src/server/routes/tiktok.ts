import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { badRequest, conflict, forbidden, ok } from '../lib/http';
import { auditStatement } from '../lib/audit';
import { pack, unpack } from '../lib/pack';
import { requirePermission } from '../middleware/rbac';
import { adminOnlyEndpoint } from '../middleware/adminHost';
import { ttsKey, ttsShopOf, ttsSplit } from '../services/ttsShop';
import { loadMapVersions, pickMap } from '../services/poscake';

/**
 * Báo cáo kênh TikTok Shop (chị Hoa duyệt 24/10/2026).
 * - Số tháng (lãi lỗ, giá vốn, phí sàn theo SKU, khoá sổ): chỉ CEO và kế toán, ghi ở trang quản trị.
 * - Số hiệu suất theo ngày (5 làn GMV, LIVE, quảng cáo) và theo khoảng (KOC, nhà sáng tạo): team TikTok tải hằng tuần,
 *   tải lại thì ghi đè đúng ngày của nguồn file đó. Không có giá vốn, lãi.
 * File đơn hàng chỉ đọc ở trình duyệt; máy chủ không nhận tên, số điện thoại, địa chỉ khách.
 */
export const tiktokRoutes = new Hono<AppEnv>();
tiktokRoutes.use('*', requirePermission('hub.access'));

const canMoney = (a: AuthContext) => a.user.role === 'CEO' || a.permissions.includes('debt.read.all');
const ip = (c: { req: { header: (n: string) => string | undefined } }) => c.req.header('CF-Connecting-IP') ?? null;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KY = /^\d{4}-\d{2}$/;
export const DAY_SRC = ['km', 'live', 'ads', 'video'] as const;
export const RANGE_KIND = ['koc', 'creators', 'videos', 'kocvideos'] as const; // kocvideos: Video › Chi tiết thẻ "Tài khoản liên kết" (video KOC), cùng định dạng Video Chi tiết
const MAX_MONTH = 3 * 1024 * 1024;

/** Chỉ giữ số (tối đa 60 khoá) để không ai cất được chữ tuỳ ý vào bảng ngày. */
function numbersOnly(v: unknown, max = 60): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, max)) {
    if (typeof x === 'number' && Number.isFinite(x) && k.length <= 80) out[k] = x;
  }
  return out;
}

function cleanCreators(v: unknown) {
  const o = (v ?? {}) as Record<string, unknown>;
  const top = Array.isArray(o.top) ? o.top.slice(0, 300) : [];
  return {
    n: Number(o.n) || 0,
    nCo: Number(o.nCo) || 0,
    gmv: Number(o.gmv) || 0,
    top: top.map((t) => {
      const r = (t ?? {}) as Record<string, unknown>;
      return { u: String(r.u ?? '').slice(0, 80), ...numbersOnly(r, 20) };
    }),
  };
}

/** Kho số video TikTok chung (Video › Chi tiết của agent, Video Performance List tải tay): số tổng + từng video, tối đa 3000 (tên video cắt 80 ký tự, không có thông tin khách). */
function cleanVideos(v: unknown) {
  const o = (v ?? {}) as Record<string, unknown>;
  const top = Array.isArray(o.top) ? o.top.slice(0, 3000) : [];
  return {
    ...numbersOnly(o, 20),
    top: top.map((t) => {
      const r = (t ?? {}) as Record<string, unknown>;
      return {
        id: String(r.id ?? '').slice(0, 40),
        t: String(r.t ?? '').slice(0, 80),
        post: DAY.test(String(r.post ?? '')) ? String(r.post) : '',
        sp: String(r.sp ?? '').slice(0, 60),
        u: String(r.u ?? r.acc ?? '').replace(/^@/, '').slice(0, 60),
        ...numbersOnly(r, 10),
      };
    }),
  };
}

/** Dữ liệu cả khoảng ngày theo loại file (dùng chung cho trang vận hành và agent). */
export function cleanRange(kind: string, data: unknown) {
  if (kind === 'koc') return numbersOnly(data, 80);
  if (kind === 'videos' || kind === 'kocvideos') return cleanVideos(data);
  return cleanCreators(data);
}

/** Cộng số của nhiều shop cùng ngày cùng nguồn (số theo ngày toàn là số cộng được: GMV, đơn, chi quảng cáo, lượt xem…). */
function addNums(a: Record<string, unknown>, b: Record<string, unknown>) {
  for (const [k, v] of Object.entries(b)) if (typeof v === 'number') a[k] = (typeof a[k] === 'number' ? (a[k] as number) : 0) + v;
  return a;
}

/**
 * Số theo ngày + số theo khoảng giao với kỳ đang xem.
 * ?shop=<mã>: một shop (không kèm = shop đầu, như trước); ?shop=all: cộng mọi shop theo ngày, kèm byShop từng shop.
 */
tiktokRoutes.get('/days', async (c) => {
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  if (!DAY.test(from) || !DAY.test(to)) throw badRequest('BAD_RANGE', 'Khoảng ngày không hợp lệ');
  const all = c.req.query('shop') === 'all';
  const shop = all ? '' : await ttsShopOf(c.env.DB, c.req.query('shop'));
  const [d, r] = await Promise.all([
    c.env.DB.prepare('SELECT day, src, data, updated_at FROM tts_day WHERE day BETWEEN ? AND ? ORDER BY day').bind(from, to).all(),
    c.env.DB.prepare(
      'SELECT kind, d_from, d_to, data, updated_at FROM tts_range WHERE d_from <= ? AND d_to >= ? ORDER BY d_from',
    )
      .bind(to, from)
      .all(),
  ]);
  const days: Record<string, Record<string, Record<string, unknown>>> = {};
  const byShop: Record<string, Record<string, Record<string, unknown>>> = {};
  for (const x of (d.results ?? []) as { day: string; src: string; data: string }[]) {
    const k = ttsSplit(x.src);
    if (!all && k.shop !== shop) continue;
    const v = JSON.parse(x.data) as Record<string, unknown>;
    const cur = (days[x.day] ??= {});
    cur[k.base] = all ? addNums(cur[k.base] ?? {}, v) : v;
    if (all) ((byShop[k.shop] ??= {})[x.day] ??= {})[k.base] = v;
  }
  const ranges = ((r.results ?? []) as { kind: string; d_from: string; d_to: string; data: string; updated_at: string }[])
    .map((x) => ({ ...ttsSplit(x.kind), x }))
    .filter((y) => all || y.shop === shop)
    .map(({ base, shop: s, x }) => ({ kind: base, shop: s, from: x.d_from, to: x.d_to, at: x.updated_at, data: JSON.parse(x.data) }));
  const lastRows = (await c.env.DB.prepare('SELECT src, MAX(day) AS day, MAX(updated_at) AS at FROM tts_day GROUP BY src').all<{ src: string; day: string; at: string }>()).results ?? [];
  const last = lastRows
    .map((x) => ({ ...x, ...ttsSplit(x.src) }))
    .filter((x) => all || x.shop === shop)
    .map((x) => ({ src: x.base, shop: x.shop, day: x.day, at: x.at }));
  return ok(c, { days, ranges, last, ...(all ? { byShop } : {}) });
});

/** Ghi số theo ngày của một nguồn file; ngày nào có trong file thì ghi đè ngày đó. */
tiktokRoutes.put('/days', async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as { src?: string; days?: Record<string, unknown>; file?: string; shop?: string };
  const src0 = String(body.src ?? '');
  if (!(DAY_SRC as readonly string[]).includes(src0)) throw badRequest('BAD_SRC', 'Nguồn file không hợp lệ');
  const src = ttsKey(src0, await ttsShopOf(c.env.DB, body.shop));
  const entries = Object.entries(body.days ?? {}).filter(([k]) => DAY.test(k));
  if (!entries.length) throw badRequest('EMPTY', 'File không có ngày nào');
  if (entries.length > 400) throw badRequest('TOO_MANY', 'Mỗi lần tải tối đa 400 ngày');
  const at = nowIso();
  const st = entries.map(([day, v]) =>
    c.env.DB.prepare(
      `INSERT INTO tts_day (day, src, data, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (day, src) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    ).bind(day, src, JSON.stringify(numbersOnly(v)), at, auth.user.id),
  );
  const ks = entries.map(([k]) => k).sort();
  st.push(
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'TTS_DAY_UPLOAD',
      entityType: 'TTS_DAY',
      entityId: src,
      after: { from: ks[0], to: ks[ks.length - 1], n: ks.length, file: String(body.file ?? '').slice(0, 200) },
      ip: ip(c),
      requestId: c.get('requestId'),
    }),
  );
  await c.env.DB.batch(st);
  return ok(c, { n: ks.length, from: ks[0], to: ks[ks.length - 1] });
});

/** Ghi số cả khoảng ngày (KOC, nhà sáng tạo); cùng khoảng thì ghi đè. */
tiktokRoutes.put('/range', async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as { kind?: string; from?: string; to?: string; data?: unknown; file?: string; shop?: string };
  const kind0 = String(body.kind ?? '');
  if (!(RANGE_KIND as readonly string[]).includes(kind0)) throw badRequest('BAD_KIND', 'Loại file không hợp lệ');
  const kind = ttsKey(kind0, await ttsShopOf(c.env.DB, body.shop));
  const from = String(body.from ?? '');
  const to = String(body.to ?? '');
  if (!DAY.test(from) || !DAY.test(to) || from > to) throw badRequest('BAD_RANGE', 'Khoảng ngày không hợp lệ');
  const data = cleanRange(kind0, body.data);
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO tts_range (kind, d_from, d_to, data, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (kind, d_from, d_to) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    ).bind(kind, from, to, JSON.stringify(data), nowIso(), auth.user.id),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'TTS_RANGE_UPLOAD',
      entityType: 'TTS_RANGE',
      entityId: `${kind}:${from}:${to}`,
      after: { file: String(body.file ?? '').slice(0, 200) },
      ip: ip(c),
      requestId: c.get('requestId'),
    }),
  ]);
  return ok(c, { ok: true });
});

/** Tóm tắt các tháng đã lưu (để so nhiều tháng và đưa lên Tổng quan). */
/** ?shop=all: mọi shop, mỗi dòng kèm shop; không kèm shop = chỉ shop đầu như trước. */
tiktokRoutes.get('/months', async (c) => {
  if (!canMoney(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán xem lãi lỗ kênh');
  const all = c.req.query('shop') === 'all';
  const shop = all ? '' : await ttsShopOf(c.env.DB, c.req.query('shop'));
  const rows = await c.env.DB.prepare(
    'SELECT ky, summary, locked_at, locked_by, updated_at, updated_by FROM tts_month ORDER BY ky',
  ).all<{ ky: string; summary: string; locked_at: string | null; locked_by: string | null; updated_at: string; updated_by: string | null }>();
  return ok(
    c,
    (rows.results ?? [])
      .map((r) => ({ r, k: ttsSplit(r.ky) }))
      .filter(({ k }) => all || k.shop === shop)
      .map(({ r, k }) => ({ ...r, ky: k.base, shop: k.shop, summary: JSON.parse(r.summary) })),
  );
});

type PlRow = { id?: string; ss?: string; pn?: string; vr?: string; q?: number; dt?: number };

/** CEO 11/12 duyệt bản demo: các mùi, mã của cùng một sản phẩm gộp một dòng. */
const gopTen = (n: string) =>
  n.replace(/^tinh dầu giặt sấy\s*80\s*ml.*$/i, 'Tinh dầu giặt sấy Ailla 80ml').replace(/^xịt (muỗi|ruồi) ailla(\s*300\s*ml)?$/i, (_, x: string) => `Xịt ${x.toLowerCase()} Ailla 300ml`);

/** Gom doanh số các dòng SKU của tháng theo sản phẩm chính trong bảng quy đổi mã TikTok (bỏ bao bì; combo lấy món có tên trùng tên đăng nhất). */
async function tenGocLoader(db: D1Database) {
  const map = await loadMapVersions(db, 'TIKTOK');
  const low = (x: unknown) => String(x ?? '').trim().toLowerCase();
  const items = new Map(
    ((await db.prepare('SELECT code, name, grp FROM kho_items').all<{ code: string; name: string; grp: string }>()).results ?? []).map((i) => [low(i.code), i]),
  );
  const alias = new Map(
    ((await db.prepare('SELECT label, item FROM channel_alias').all<{ label: string; item: string }>()).results ?? []).map((a) => [low(a.label), a.item]),
  );
  const words = (x: string) => new Set(low(x).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1));
  return (rows: PlRow[], day: string) => {
    const acc = new Map<string, { n: string; q: number; dt: number }>();
    for (const r of rows) {
      if (!r.q && !r.dt) continue;
      const v = pickMap(map, String(r.id ?? ''), r.vr ?? '', day) ?? (r.ss ? pickMap(map, r.ss, r.vr ?? '', day) : undefined);
      const title = words(r.pn ?? '');
      let best: { n: string; score: number } | null = null;
      for (const p of v?.rows ?? []) {
        const label = String(p.item_label).trim();
        const code = alias.get(low(label)) ?? label.split(' - ')[0]!.trim();
        const it = items.get(low(code));
        const n = it?.name || label.split(' - ').slice(1).join(' - ') || label;
        if (/^bỏ qua$/i.test(code) || /đóng gói|hộp|thùng|bao bì/i.test(`${it?.grp ?? ''} ${n}`)) continue;
        const score = [...words(n)].filter((w) => title.has(w)).length * 1000 + (Number(p.qty) || 0);
        if (!best || score > best.score) best = { n, score };
      }
      // Mã chưa quy đổi: lấy phần đầu tên đăng cho gọn.
      const n = gopTen(best?.n ?? String(r.pn ?? '').split(/\s[-–|]\s|,/)[0]!.trim());
      const g = acc.get(n) ?? { n, q: 0, dt: 0 };
      g.q += Number(r.q) || 0;
      g.dt += Number(r.dt) || 0;
      acc.set(n, g);
    }
    return [...acc.values()].sort((a, b) => b.dt - a.dt).slice(0, 10);
  };
}

/** Mức ưu tiên quảng cáo của sản phẩm (giống ttbcPri ở hub/src/ttbc.js): team thấy kết luận, không thấy số lãi. */
function priOf(p: { dt: number; lg: number; bien: number | null }, ng2: number, dtAll: number): string {
  if (p.bien == null) return 'Chưa tính giá vốn';
  if (p.lg < 0) return 'Dừng quảng cáo';
  if (p.bien < ng2) return 'Giảm';
  if (dtAll && p.dt / dtAll < 0.02) return 'Thử thêm';
  if (p.bien < ng2 + 0.1) return 'Giữ mức';
  return 'Đẩy mạnh';
}

/**
 * Số tháng cho trang vận hành (team MKT, ai vào khu Marketing cũng xem được): doanh thu thực, đơn, món, hủy/hoàn,
 * quảng cáo, hoa hồng KOC quyết toán, mức hòa vốn quảng cáo và top sản phẩm kèm mức ưu tiên.
 * Không trả giá vốn, phí sàn, lãi từng sản phẩm.
 */
tiktokRoutes.get('/ops', async (c) => {
  const money = canMoney(c.get('auth'));
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  if (!DAY.test(from) || !DAY.test(to)) throw badRequest('BAD_RANGE', 'Khoảng ngày không hợp lệ');
  const allShop = c.req.query('shop') === 'all';
  const shop = allShop ? '' : await ttsShopOf(c.env.DB, c.req.query('shop'));
  const rows0 = await c.env.DB.prepare('SELECT ky, data, summary FROM tts_month ORDER BY ky').all<{ ky: string; data: string; summary: string }>();
  const rows = (rows0.results ?? [])
    .map((r) => ({ ...r, ...ttsSplit(r.ky) }))
    .filter((r) => r.base >= from.slice(0, 7) && r.base <= to.slice(0, 7) && (allShop || r.shop === shop));
  // CEO 11/12: bảng sản phẩm bán chạy ghi tên gốc sản phẩm (danh mục kho) theo bảng quy đổi mã, không ghi tên đăng dài trên sàn.
  const tenGoc = await tenGocLoader(c.env.DB);
  const out = [];
  for (const r of rows) {
    const s = JSON.parse(r.summary) as Record<string, unknown>;
    const d = JSON.parse(await unpack(r.data)) as { pl?: { rows?: PlRow[]; sp?: Array<{ n: string; q: number; dt: number; lg: number; bien: number | null }>; ng2?: number; fees?: Array<[string, number]> } };
    const pl = d.pl ?? {};
    const dt = Number(s.dt) || 0;
    const kocFee = (pl.fees ?? []).find((f) => /affiliate|KOC/i.test(f[0]));
    out.push({
      ky: r.base,
      shop: r.shop,
      den: s.den ?? null,
      dt,
      don: Number(s.don) || 0,
      mon: Number(s.mon) || 0,
      hh: Number(s.hh) || 0,
      hhRate: Number(s.hhRate) || 0,
      dtUoc: Number(s.dtUoc) || 0,
      hoanGiao: s.hoanGiao == null ? null : Number(s.hoanGiao),
      ads: Number(s.ads) || 0,
      // Tỷ lệ lãi gộp lộ ra giá vốn: chỉ CEO / kế toán nhận (02/11, trang vận hành không dùng số này).
      lgRate: money ? (dt ? (Number(s.lg) || 0) / dt : 0) : null,
      hoaHong: kocFee ? -kocFee[1] : null,
      goc: tenGoc(pl.rows ?? [], `${r.base}-31`),
      sp: (pl.sp ?? []).slice(0, 10).map((p) => ({ n: p.n, q: p.q, dt: p.dt, pri: priOf(p, Number(pl.ng2) || 0, dt) })),
    });
  }
  // Tháng đủ số (không phải bản giữa tháng) để trang tính doanh thu dự kiến theo tỷ lệ hoàn sau giao.
  const all = await c.env.DB.prepare('SELECT summary FROM tts_month').all<{ summary: string }>();
  const closed = (all.results ?? [])
    .map((r) => JSON.parse(r.summary) as Record<string, unknown>)
    .filter((x) => !x.den && x.hoanGiao != null)
    .map((x) => ({ dt: Number(x.dt) || 0, hoanGiao: Number(x.hoanGiao) || 0, den: null }));
  return ok(c, { months: out, closed });
});

tiktokRoutes.get('/month/:ky', async (c) => {
  const auth = c.get('auth');
  if (!canMoney(auth)) throw forbidden('Chỉ CEO hoặc kế toán xem lãi lỗ kênh');
  const ky = c.req.param('ky');
  if (!KY.test(ky)) throw badRequest('BAD_KY', 'Tháng không hợp lệ');
  const row = await c.env.DB.prepare('SELECT data, locked_at, locked_by, updated_at, updated_by FROM tts_month WHERE ky = ?')
    .bind(ttsKey(ky, await ttsShopOf(c.env.DB, c.req.query('shop'))))
    .first<{ data: string; locked_at: string | null; locked_by: string | null; updated_at: string; updated_by: string | null }>();
  if (!row) return ok(c, null);
  return ok(c, { ...row, data: JSON.parse(await unpack(row.data)) });
});

/** Lưu số tháng (sau khi người dùng xem trước và bấm lưu). Tháng đã khoá sổ thì không ghi đè. */
tiktokRoutes.put('/month/:ky', adminOnlyEndpoint, async (c) => {
  const auth = c.get('auth');
  if (!canMoney(auth)) throw forbidden('Chỉ CEO hoặc kế toán lưu báo cáo tháng');
  const ky = c.req.param('ky');
  if (!KY.test(ky)) throw badRequest('BAD_KY', 'Tháng không hợp lệ');
  const raw = await c.req.text();
  if (raw.length > MAX_MONTH) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  const body = JSON.parse(raw) as { data?: { ky?: string }; summary?: unknown; files?: unknown };
  if (!body.data || body.data.ky !== ky || !body.summary) throw badRequest('BAD_BODY', 'Thiếu số tháng');
  const key = ttsKey(ky, await ttsShopOf(c.env.DB, c.req.query('shop')));
  const cur = await c.env.DB.prepare('SELECT locked_at FROM tts_month WHERE ky = ?').bind(key).first<{ locked_at: string | null }>();
  if (cur?.locked_at) throw conflict('LOCKED', `Tháng ${ky.slice(5)}/${ky.slice(0, 4)} đã khoá sổ, không ghi đè được.`);
  const at = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO tts_month (ky, data, summary, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (ky) DO UPDATE SET data = excluded.data, summary = excluded.summary,
         updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    ).bind(key, await pack(JSON.stringify(body.data)), JSON.stringify(body.summary), at, auth.user.id),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'TTS_MONTH_SAVE',
      entityType: 'TTS_MONTH',
      entityId: key,
      after: { summary: body.summary, files: body.files ?? null },
      ip: ip(c),
      requestId: c.get('requestId'),
    }),
  ]);
  return ok(c, { ok: true, updated_at: at });
});

/** Khoá sổ (CEO, kế toán) hoặc mở khoá (chỉ CEO). */
tiktokRoutes.post('/month/:ky/lock', adminOnlyEndpoint, async (c) => {
  const auth = c.get('auth');
  const ky = c.req.param('ky');
  if (!KY.test(ky)) throw badRequest('BAD_KY', 'Tháng không hợp lệ');
  const body = (await c.req.json().catch(() => ({}))) as { lock?: boolean };
  const lock = body.lock !== false;
  if (lock ? !canMoney(auth) : auth.user.role !== 'CEO') throw forbidden(lock ? 'Chỉ CEO hoặc kế toán khoá sổ' : 'Chỉ CEO mở khoá sổ');
  const key = ttsKey(ky, await ttsShopOf(c.env.DB, c.req.query('shop')));
  const at = nowIso();
  const r = await c.env.DB.batch([
    c.env.DB.prepare('UPDATE tts_month SET locked_at = ?, locked_by = ? WHERE ky = ?').bind(lock ? at : null, lock ? auth.user.id : null, key),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: lock ? 'TTS_MONTH_LOCK' : 'TTS_MONTH_UNLOCK',
      entityType: 'TTS_MONTH',
      entityId: key,
      ip: ip(c),
      requestId: c.get('requestId'),
    }),
  ]);
  if (!r[0].meta.changes) throw badRequest('NO_MONTH', 'Tháng này chưa lưu báo cáo');
  return ok(c, { ok: true, locked_at: lock ? at : null });
});
