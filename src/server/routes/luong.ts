import { Hono } from 'hono';
import { z } from 'zod';
import { nowIso } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { auditStatement } from '../lib/audit';
import { canHr } from '../lib/hrAccess';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { newId } from '../lib/ids';
import { pack, unpack } from '../lib/pack';
import { LEAD_ROLES } from '../lib/qtpb';
import { neutralizeTags, type GuardUser } from '../lib/stateGuard';
import { requirePermission } from '../middleware/rbac';
import { loadMain } from './qtpb';

/**
 * CÀI ĐẶT LƯƠNG (CEO duyệt demo 03/12). Dữ liệu ở ngăn riêng hub_state 'luong', chỉ đi qua đường này:
 *  - CEO / kế toán / HCNS (canHr) xem và lập phiếu. Đổi công thức, thang lương, bậc và deal riêng: CHỈ CEO duyệt.
 *  - Phiếu thưởng (lễ Tết, thưởng nóng là hai loại riêng): trưởng phòng của người được thưởng duyệt từng dòng,
 *    phòng chưa có trưởng phòng (hoặc người được thưởng chính là trưởng phòng) thì CEO duyệt. Trưởng phòng chỉ thấy dòng của mình.
 */
export const luongRoutes = new Hono<AppEnv>();
luongRoutes.use('*', requirePermission('hub.access'));

const ID = 'luong';
const thangS = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng không đúng');
const chu = (n = 120) => z.string().trim().max(n);
const ten = chu().min(1);
const khoa = z.string().regex(/^[A-Za-z0-9_]{1,24}$/);
const so = z.number().finite().min(0).max(1e13);

const khoanS = z.object({
  id: khoa,
  ten,
  nhom: z.enum(['luong', 'pc', 'thuong', 'le', 'nong']),
  kieu: z.enum(['tien', 'bac', 't13', 'gio', 'cd', 'cong', 'bua', 'cc', 'dv', 'pt', 'tc', 'quy', 'ct', 'kpi']),
  dk: chu(200).default(''),
  bh: z.enum(['Không', 'Có', 'Cần xác nhận']).default('Không'),
  tien: so.optional(),
  pt: so.optional(),
  heso: so.optional(),
  nghi: so.optional(),
  muon: so.optional(),
  thang: z.number().int().min(1).max(12).optional(),
  tyle: so.optional(),
  nguong: so.optional(),
  tongHs: so.optional(),
  hsBac: so.optional(),
  donvi: chu().optional(),
  bt: chu(600).optional(),
  cs: chu().optional(),
  xet: z.enum(['giatri', 'hoanthanh']).optional(),
  thuong: z.enum(['pt', 'tien', 'moi']).optional(),
  nen: chu().optional(),
  luy: z.enum(['het', 'khuc']).optional(),
  chitieu: so.optional(),
  thap: z.boolean().optional(),
  moc: z.array(z.object({ muc: z.union([so, z.literal('')]), v: so })).max(30).optional(),
});
const cfgS = z.object({
  SAN: so,
  BN: z.array(z.object({ ma: ten, luong: so, vai: chu() })).min(1).max(40),
  HS: z.array(z.object({ ten, hs: so })).min(1).max(40),
  CS: z.array(z.object({ ten, ma: khoa, nguon: chu(), dv: chu(20).default(''), kpi: z.boolean().default(true) })).max(60),
  K: z.array(khoanS).min(1).max(150),
  VT: z.array(z.object({ ten, bp: ten, nhom: chu(), L: z.array(z.object({ id: khoa, bt: chu(600).optional() })).max(40) })).max(100),
  GOIY: z.record(z.array(z.object({ ds: so, bac: chu(20) })).max(30)),
});

type Cfg = z.infer<typeof cfgS>;
type Ai = { by: string; byName: string; at: string };
type Ban = Ai & { so: number; tu: string; cfg: Cfg; ly: string; R: string[]; duyetName: string; duyetAt: string };
type Px = Ai & { so: number; tu: string; cfg: Cfg; ly: string; R: string[] };
type Nk = Ai & { so: number; tu: string; ly: string; R: string[]; st: 'ok' | 'tra' | 'rut'; tra: string; duyetName: string };
type GanDong = { ma: string; vt: string; bac: string; deal: number; ly: string };
type Gan = GanDong & { tu: string; at: string; duyetName: string };
type GanPx = Ai & { id: string; tu: string; dong: (GanDong & { st: 'cho' | 'ok' | 'khong' })[] };
type ThuongDong = { ma: string; tien: number; ai: string; aiTen: string; st: 'cho' | 'ok' | 'khong'; luc: string; boi: string };
type Thuong = Ai & { id: string; so: number; loai: 'le' | 'nong'; ten: string; thang: string; ly: string; dong: ThuongDong[] };
export type LuongData = {
  ban: Ban[];
  px: Px | null;
  nk: Nk[];
  gan: Gan[];
  ganPx: GanPx[];
  thuong: Thuong[];
  so: Record<string, Record<string, Record<string, number>>>;
};

const rong = (): LuongData => ({ ban: [], px: null, nk: [], gan: [], ganPx: [], thuong: [], so: {} });

async function doc(db: D1Database): Promise<{ version: number; d: LuongData }> {
  const row = await db.prepare('SELECT version, data FROM hub_state WHERE id = ?').bind(ID).first<{ version: number; data: string }>();
  if (!row) return { version: 0, d: rong() };
  return { version: row.version, d: { ...rong(), ...(JSON.parse(await unpack(row.data)) as Partial<LuongData>) } };
}

/** Đọc – sửa – ghi có kiểm phiên bản: hai người bấm cùng lúc không đè mất của nhau. */
async function sua(db: D1Database, userId: string, f: (d: LuongData) => void): Promise<LuongData> {
  for (let i = 0; i < 4; i += 1) {
    const cur = await doc(db);
    f(cur.d);
    const data = await pack(JSON.stringify(neutralizeTags(cur.d)));
    const res = cur.version
      ? await db
          .prepare('UPDATE hub_state SET version = version + 1, data = ?, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?')
          .bind(data, nowIso(), userId, ID, cur.version)
          .run()
      : await db
          .prepare('INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
          .bind(ID, data, nowIso(), userId)
          .run();
    if (res.meta.changes) return cur.d;
  }
  throw conflict('VERSION_CONFLICT', 'Đang có người sửa cùng lúc, thử lại sau ít giây');
}

/** Kỳ lương đã chốt thì không nhận thêm số, thưởng: số đã chốt không đổi, nhận vào là tiền bị bỏ quên. */
async function chanKyDaChot(db: D1Database, thang: string): Promise<void> {
  const row = await db.prepare("SELECT data FROM hub_state WHERE id = 'hr'").first<{ data: string }>();
  if (!row) return;
  const hr = JSON.parse(await unpack(row.data)) as { payroll?: Record<string, unknown> };
  if (hr.payroll?.[thang]) throw conflict('KY_DA_CHOT', `Kỳ lương ${thang.slice(5)}/${thang.slice(0, 4)} đã chốt. Chọn tháng sau hoặc mở lại kỳ lương.`);
}

type NguoiMain = GuardUser & { maNS?: string };
type MainNs = { users: NguoiMain[]; staff: { ma: string; ten: string; pb: string }[]; leads: Record<string, string> };
async function mainNs(db: D1Database): Promise<MainNs> {
  const m = await loadMain(db);
  const data = (m?.data ?? {}) as { users?: NguoiMain[]; staff?: MainNs['staff']; qtpb?: { cfg?: { leads?: Record<string, string> } } };
  return { users: data.users ?? [], staff: data.staff ?? [], leads: data.qtpb?.cfg?.leads ?? {} };
}

/** Ai duyệt thưởng cho một người: trưởng phòng đang làm của phòng đó (không tự duyệt cho mình), không có thì CEO ('' ). */
export function nguoiDuyetThuong(m: MainNs, ma: string): { ai: string; aiTen: string } {
  const pb = m.staff.find((s) => s.ma === ma)?.pb ?? '';
  const co = Object.prototype.hasOwnProperty.call(m.leads, pb);
  const u = m.users.find(
    (x) => !!x && x.active !== false && !!x.crm && x.phongBan === pb && x.maNS !== ma && (co ? x.id === m.leads[pb] : LEAD_ROLES.includes(String(x.role))),
  );
  return pb && u?.crm ? { ai: u.crm, aiTen: String(u.name ?? 'Trưởng phòng') } : { ai: '', aiTen: 'CEO' };
}

const laCeo = (a: AuthContext) => a.user.role === 'CEO';
const toi = (a: AuthContext): Ai => ({ by: a.user.id, byName: String(a.user.display_name ?? ''), at: nowIso() });

async function canHrOr403(db: D1Database, a: AuthContext): Promise<void> {
  if (!(await canHr(db, a))) throw forbidden('Chỉ CEO, kế toán và Hành chính nhân sự');
}
const ceoOr403 = (a: AuthContext) => {
  if (!laCeo(a)) throw forbidden('Chỉ CEO duyệt');
};

async function than<S extends z.ZodTypeAny>(req: { text(): Promise<string> }, s: S): Promise<z.output<S>> {
  const raw = await req.text();
  if (raw.length > 300_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  let j: unknown;
  try {
    j = JSON.parse(raw);
  } catch {
    throw badRequest('BAD_JSON', 'Dữ liệu gửi lên không đọc được');
  }
  const r = s.safeParse(j);
  if (!r.success) {
    const i = r.error.issues[0];
    throw badRequest('INVALID', `${i?.path.join('.') ?? ''}: ${i?.message ?? 'không hợp lệ'}`);
  }
  return r.data;
}

async function ghiNhan(db: D1Database, auth: AuthContext, action: string, entityId: string, requestId: string): Promise<void> {
  await auditStatement(db, { actorId: auth.user.id, action, entityType: 'HUB', entityId, ip: null, requestId }).run();
}

/** Phần trả về cho người xem: HR/CEO xem hết; người khác chỉ thấy dòng thưởng mình phải duyệt. */
async function xem(db: D1Database, auth: AuthContext, d: LuongData) {
  if (await canHr(db, auth)) return { full: true, ceo: laCeo(auth), me: auth.user.id, ...d };
  const m = await mainNs(db);
  const thuong = d.thuong
    .map((p) => ({ ...p, dong: p.dong.filter((x) => x.ai === auth.user.id).map((x) => ({ ...x, ten: m.staff.find((s) => s.ma === x.ma)?.ten ?? x.ma })) }))
    .filter((p) => p.dong.length);
  return { full: false, ceo: false, me: auth.user.id, thuong };
}

luongRoutes.get('/', async (c) => ok(c, await xem(c.env.DB, c.get('auth'), (await doc(c.env.DB)).d)));

/* ---------- Đổi công thức, khoản, KPI, thang lương ---------- */
luongRoutes.post('/de-xuat', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ tu: thangS, ly: chu(500).min(1, 'Phải ghi lý do'), R: z.array(chu(2000)).max(300), cfg: cfgS }));
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    if (x.px) throw conflict('DANG_CHO', 'Đang có một phiếu chờ CEO duyệt. Rút phiếu đó rồi gửi lại.');
    const n = Math.max(0, ...x.ban.map((p) => p.so), ...x.nk.map((p) => p.so)) + 1;
    x.px = { ...toi(auth), so: n, tu: b.tu, ly: b.ly, R: b.R, cfg: b.cfg };
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_DE_XUAT', String(d.px?.so ?? ''), c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

luongRoutes.post('/de-xuat/xu-ly', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ so: z.number().int(), viec: z.enum(['duyet', 'tra', 'rut']), ly: chu(500).default('') }));
  if (b.viec !== 'rut') ceoOr403(auth);
  if (b.viec === 'tra' && !b.ly) throw badRequest('LY', 'Ghi vì sao trả lại');
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const p = x.px;
    if (!p || p.so !== b.so) throw notFound('Phiếu này không còn chờ duyệt');
    if (b.viec === 'rut' && p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người gửi hoặc CEO rút được');
    const me = toi(auth);
    if (b.viec === 'duyet') x.ban.push({ ...p, duyetName: me.byName, duyetAt: me.at });
    const { cfg: _cfg, ...goc } = p;
    x.nk = [...x.nk, { ...goc, st: b.viec === 'duyet' ? ('ok' as const) : b.viec, tra: b.ly, duyetName: me.byName }].slice(-100);
    x.ban = x.ban.slice(-24);
    x.px = null;
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_' + b.viec.toUpperCase(), String(b.so), c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

/* ---------- Bậc, vị trí, lương cứng deal riêng của từng người ---------- */
const ganS = z.object({ ma: chu(20).min(1), vt: chu(), bac: chu(20), deal: so, ly: chu(500).default('') });

luongRoutes.post('/bac', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ tu: thangS, dong: z.array(ganS).min(1).max(200) }));
  await chanKyDaChot(c.env.DB, b.tu);
  for (const r of b.dong) if (r.deal > 0 && !r.ly) throw badRequest('LY', `${r.ma}: lương deal riêng phải ghi lý do`);
  if (new Set(b.dong.map((r) => r.ma)).size !== b.dong.length) throw badRequest('TRUNG', 'Mỗi người một dòng');
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const cho = new Set(x.ganPx.flatMap((p) => p.dong.filter((r) => r.st === 'cho').map((r) => r.ma)));
    const vuong = b.dong.find((r) => cho.has(r.ma));
    if (vuong) throw conflict('DANG_CHO', `${vuong.ma} đang có đề xuất bậc chờ duyệt`);
    x.ganPx = [...x.ganPx, { ...toi(auth), id: newId(), tu: b.tu, dong: b.dong.map((r) => ({ ...r, st: 'cho' as const })) }].slice(-200);
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_BAC_DE_XUAT', b.tu, c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

luongRoutes.post('/bac/xu-ly', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  /* ma rỗng = mọi dòng còn chờ của phiếu */
  const b = await than(c.req, z.object({ id: chu(60), ma: chu(20).default(''), viec: z.enum(['duyet', 'khong', 'rut']) }));
  if (b.viec !== 'rut') ceoOr403(auth);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const p = x.ganPx.find((y) => y.id === b.id);
    const dong = p?.dong.filter((r) => r.st === 'cho' && (!b.ma || r.ma === b.ma)) ?? [];
    if (!p || !dong.length) throw notFound('Không còn dòng nào chờ duyệt');
    if (b.viec === 'rut') {
      if (p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người gửi hoặc CEO rút được');
      p.dong = p.dong.filter((r) => !dong.includes(r));
      x.ganPx = x.ganPx.filter((y) => y.dong.length);
      return;
    }
    const me = toi(auth);
    for (const r of dong) {
      r.st = b.viec === 'duyet' ? 'ok' : 'khong';
      if (b.viec !== 'duyet') continue;
      const { st: _st, ...goc } = r;
      x.gan = [...x.gan.filter((g) => !(g.ma === r.ma && g.tu === p.tu)), { ...goc, tu: p.tu, at: me.at, duyetName: me.byName }];
    }
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_BAC_' + b.viec.toUpperCase(), b.id, c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

/* ---------- Phiếu thưởng: lễ Tết và thưởng nóng ---------- */
luongRoutes.post('/thuong', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(
    c.req,
    z.object({ loai: z.enum(['le', 'nong']), ten: chu().min(1, 'Nhập tên đợt thưởng'), thang: thangS, ly: chu(500).min(1, 'Phải ghi lý do'), dong: z.array(z.object({ ma: chu(20).min(1), tien: so.positive() })).min(1, 'Nhập tiền cho ít nhất một người').max(200) }),
  );
  await chanKyDaChot(c.env.DB, b.thang);
  const m = await mainNs(c.env.DB);
  const la = b.dong.find((r) => !m.staff.some((s) => s.ma === r.ma));
  if (la) throw badRequest('MA', `Không có nhân viên ${la.ma}`);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const n = Math.max(0, ...x.thuong.map((p) => p.so)) + 1;
    x.thuong = [...x.thuong, { ...toi(auth), id: newId(), so: n, loai: b.loai, ten: b.ten, thang: b.thang, ly: b.ly, dong: b.dong.map((r) => ({ ...r, ...nguoiDuyetThuong(m, r.ma), st: 'cho' as const, luc: '', boi: '' })) }];
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_THUONG_TAO', b.thang, c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

luongRoutes.post('/thuong/duyet', async (c) => {
  const auth = c.get('auth');
  const b = await than(c.req, z.object({ id: chu(60), ma: chu(20).min(1), dong_y: z.boolean() }));
  const cur = await doc(c.env.DB);
  const phieu = cur.d.thuong.find((p) => p.id === b.id);
  if (!phieu) throw notFound('Không thấy phiếu thưởng');
  await chanKyDaChot(c.env.DB, phieu.thang);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const r = x.thuong.find((p) => p.id === b.id)?.dong.find((y) => y.ma === b.ma);
    if (!r || r.st !== 'cho') throw notFound('Dòng này đã được xử lý');
    if (!laCeo(auth) && r.ai !== auth.user.id) throw forbidden(`Dòng này do ${r.aiTen} duyệt`);
    const me = toi(auth);
    Object.assign(r, { st: b.dong_y ? 'ok' : 'khong', luc: me.at, boi: me.byName });
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_THUONG_DUYET', b.id, c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

luongRoutes.post('/thuong/rut', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ id: chu(60) }));
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const p = x.thuong.find((y) => y.id === b.id);
    if (!p) throw notFound('Không thấy phiếu thưởng');
    if (p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người lập hoặc CEO rút được');
    if (p.dong.some((r) => r.st !== 'cho')) throw conflict('DA_DUYET', 'Phiếu đã có dòng được xử lý, không rút được');
    x.thuong = x.thuong.filter((y) => y.id !== b.id);
  });
  return ok(c, await xem(c.env.DB, auth, d));
});

/* ---------- Số nhập theo tháng (doanh số, tỷ lệ, OKR đạt được…). ma = '_cty' cho số chung công ty ---------- */
luongRoutes.post('/so', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ thang: thangS, ma: z.string().regex(/^[A-Za-z0-9_-]{1,20}$/), k: z.string().regex(/^[A-Za-z0-9_]{1,30}$/), v: so.nullable() }));
  await chanKyDaChot(c.env.DB, b.thang);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const t = (x.so[b.thang] ??= {});
    const o = (t[b.ma] ??= {});
    if (b.v == null) delete o[b.k];
    else o[b.k] = b.v;
  });
  return ok(c, await xem(c.env.DB, auth, d));
});
