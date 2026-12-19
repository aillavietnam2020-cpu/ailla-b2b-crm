import { Hono } from 'hono';
import { catPhanBot } from '../lib/khoHub';
import { z } from 'zod';
import { nowIso, vnDate } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { auditStatement } from '../lib/audit';
import { canHr, loadBacDuyet } from '../lib/hrAccess';
import { bellTo } from '../lib/hubBell';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { newId } from '../lib/ids';
import { pack, unpack } from '../lib/pack';
import { LEAD_ROLES } from '../lib/qtpb';
import { neutralizeTags, type GuardUser } from '../lib/stateGuard';
import { requirePermission } from '../middleware/rbac';
import { CT_LOAI, kiemCt, nhacCt, type CtPhieu } from '../services/chinhThuc';
import type { GiaiTrinh, Pdc, XacNhan } from '../services/phieuChinh';
import { loadMembers } from '../services/daoTao';
import { loadMain } from './qtpb';

/**
 * CÀI ĐẶT LƯƠNG (CEO duyệt demo 03/12). Dữ liệu ở ngăn riêng hub_state 'luong', chỉ đi qua đường này:
 *  - CEO / kế toán / HCNS (canHr) xem và lập phiếu. Đổi công thức, thang lương: CHỈ CEO duyệt.
 *    Phiếu điều chỉnh bậc (CEO 04/12): người được CEO giao quyền "luong.duyetbac" duyệt, CEO vẫn duyệt thay được;
 *    không ai ngoài CEO duyệt dòng của chính mình.
 *  - Số KPI tháng: trưởng phòng gửi số phòng mình (ghi theo báo cáo nào) hoặc HCNS nhập / web kéo; HCNS xác nhận rồi chốt;
 *    chỉ số đã chốt mới vào lương. Không qua bước kế toán (CEO 03/12).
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
  nv: z.array(z.object({ ma: chu(20), ten: chu() })).max(200).optional(),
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
/** thang: những số thang lương HCNS đề nghị đổi, giữ lại trên phiếu để phiếu bị trả hoặc đã rút còn "sửa và gửi lại". */
type ThangDoi = { k: string; v: number }[];
/** canLead: phiếu cần người duyệt lương (Lead HCNS) duyệt trước rồi mới tới CEO; lead: tên người đã duyệt bước đó. */
type Px = Ai & { so: number; tu: string; cfg: Cfg; ly: string; R: string[]; thang?: ThangDoi; canLead?: boolean; lead?: string; leadAt?: string };
type Nk = Ai & { so: number; tu: string; ly: string; R: string[]; st: 'ok' | 'tra' | 'rut'; tra: string; duyetName: string; thang?: ThangDoi };
type GanDong = { ma: string; vt: string; bac: string; deal: number; ly: string; pc?: Record<string, number> };
type Gan = GanDong & { tu: string; at: string; duyetName: string };
type GanPx = Ai & { id: string; tu: string; dong: (GanDong & { st: 'cho' | 'ok' | 'khong' })[] };
type ThuongDong = { ma: string; tien: number; ai: string; aiTen: string; st: 'cho' | 'ok' | 'khong'; luc: string; boi: string };
type Thuong = Ai & { id: string; so: number; loai: 'le' | 'nong'; ten: string; thang: string; ly: string; dong: ThuongDong[] };
type KpiO = { v: number; st: 'cho' | 'ok' | 'tra'; src: 'web' | 'tay'; goc?: number; ghi: string; byName: string; at: string };
type KpiThang = { o: Record<string, KpiO>; chot: { byName: string; at: string } | null; nk: string[] };
export type LuongData = {
  ban: Ban[];
  px: Px | null;
  nk: Nk[];
  gan: Gan[];
  ganPx: GanPx[];
  thuong: Thuong[];
  /** Phiếu lên chính thức. */
  lct: CtPhieu[];
  /** Số đã chốt theo tháng, bảng lương đọc ở đây. */
  so: Record<string, Record<string, Record<string, number>>>;
  kpi: Record<string, KpiThang>;
  /** Phản hồi phiếu lương: giải trình, xác nhận, phiếu điều chỉnh công / KPI (routes/luongPhieu.ts). */
  gt: GiaiTrinh[];
  xn: Record<string, Record<string, XacNhan>>;
  pdc: Pdc[];
};

const rong = (): LuongData => ({ ban: [], px: null, nk: [], gan: [], ganPx: [], thuong: [], lct: [], so: {}, kpi: {}, gt: [], xn: {}, pdc: [] });

export async function doc(db: D1Database): Promise<{ version: number; d: LuongData }> {
  const row = await db.prepare('SELECT version, data FROM hub_state WHERE id = ?').bind(ID).first<{ version: number; data: string }>();
  if (!row) return { version: 0, d: rong() };
  return { version: row.version, d: { ...rong(), ...(JSON.parse(await unpack(row.data)) as Partial<LuongData>) } };
}

/** Đọc – sửa – ghi có kiểm phiên bản: hai người bấm cùng lúc không đè mất của nhau. */
export async function sua(db: D1Database, userId: string, f: (d: LuongData) => void): Promise<LuongData> {
  for (let i = 0; i < 4; i += 1) {
    const cur = await doc(db);
    const truoc = structuredClone(cur.d);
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
    if (res.meta.changes) {
      // Dòng bị bớt (nhật ký duyệt, phiếu cũ...) cất vào kho, không mất (chị Hoa 19/12/2026).
      await catPhanBot(db, 'luong', truoc, cur.d).catch(() => 0);
      return cur.d;
    }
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
export async function mainNs(db: D1Database): Promise<MainNs> {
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

export const laCeo = (a: AuthContext) => a.user.role === 'CEO';
export const toi = (a: AuthContext): Ai => ({ by: a.user.id, byName: String(a.user.display_name ?? ''), at: nowIso() });

export async function canHrOr403(db: D1Database, a: AuthContext): Promise<void> {
  if (!(await canHr(db, a))) throw forbidden('Chỉ CEO, kế toán và Hành chính nhân sự');
}
const ceoOr403 = (a: AuthContext) => {
  if (!laCeo(a)) throw forbidden('Chỉ CEO duyệt');
};

export async function than<S extends z.ZodTypeAny>(req: { text(): Promise<string> }, s: S): Promise<z.output<S>> {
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

export async function ghiNhan(db: D1Database, auth: AuthContext, action: string, entityId: string, requestId: string): Promise<void> {
  await auditStatement(db, { actorId: auth.user.id, action, entityType: 'HUB', entityId, ip: null, requestId }).run();
}

/** Phần trả về cho người xem: HR/CEO xem hết; người khác chỉ thấy dòng thưởng mình phải duyệt. */
export async function xem(db: D1Database, auth: AuthContext, d: LuongData) {
  if (await canHr(db, auth)) {
    const giao = await loadBacDuyet(db);
    const toiGiao = giao.find((x) => x.crm === auth.user.id);
    return { full: true, ceo: laCeo(auth), me: auth.user.id, duyetBac: !!toiGiao, maToi: toiGiao?.maNS ?? '', bacGiao: giao.map((x) => x.maNS), ...d };
  }
  const m = await mainNs(db);
  const thuong = d.thuong
    .map((p) => ({ ...p, dong: p.dong.filter((x) => x.ai === auth.user.id).map((x) => ({ ...x, ten: m.staff.find((s) => s.ma === x.ma)?.ten ?? x.ma })) }))
    .filter((p) => p.dong.length);
  const pb = phongToiLam(m, auth.user.id);
  if (!pb) return { full: false, ceo: false, me: auth.user.id, thuong };
  /* Trưởng phòng nhập số KPI: chỉ người phòng mình, kèm công thức để biết cần số gì; không kèm bậc, lương, thang lương. */
  const staff = m.staff.filter((s) => s.pb === pb).map((s) => ({ ma: s.ma, ten: s.ten }));
  const cua = new Set(staff.map((s) => s.ma));
  const nhom = {
    staff,
    gan: d.gan.filter((g) => cua.has(g.ma)).map((g) => ({ ma: g.ma, vt: g.vt, tu: g.tu })),
    ban: d.ban.map((b) => ({ so: b.so, tu: b.tu, cfg: { ...b.cfg, SAN: 0, BN: [], HS: [], GOIY: {} } })),
    kpi: Object.fromEntries(Object.entries(d.kpi).map(([t, x]) => [t, { chot: x.chot, nk: [], o: Object.fromEntries(Object.entries(x.o).filter(([k]) => cua.has(k.split('|')[0] ?? ''))) }])),
  };
  return { full: false, ceo: false, me: auth.user.id, thuong, nhom };
}

/** Phòng mà người đang đăng nhập làm trưởng ('' nếu không làm trưởng phòng nào). */
function phongToiLam(m: MainNs, userId: string): string {
  const u = m.users.find((x) => !!x && x.active !== false && x.crm === userId);
  const pb = u?.phongBan ?? '';
  if (!u || !pb) return '';
  const co = Object.prototype.hasOwnProperty.call(m.leads, pb);
  return (co ? u.id === m.leads[pb] : LEAD_ROLES.includes(String(u.role))) ? pb : '';
}

luongRoutes.get('/', async (c) => ok(c, await xem(c.env.DB, c.get('auth'), (await doc(c.env.DB)).d)));

/* ---------- Đổi công thức, khoản, KPI, thang lương ---------- */
luongRoutes.post('/de-xuat', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const thang = z.array(z.object({ k: chu(160), v: so })).max(120).optional();
  const b = await than(c.req, z.object({ tu: thangS, ly: chu(500).min(1, 'Phải ghi lý do'), R: z.array(chu(2000)).max(300), cfg: cfgS, thang }));
  await chanKyDaChot(c.env.DB, b.tu);
  /* CEO 09/12: nhân viên HCNS đổi công thức, KPI, OKR thì người duyệt lương (Lead HCNS) duyệt trước, rồi CEO duyệt mới áp dụng.
     CEO gửi, hoặc chính người duyệt lương gửi, thì đi thẳng tới CEO. */
  const giao = await loadBacDuyet(c.env.DB);
  const canLead = !laCeo(auth) && giao.length > 0 && !giao.some((g) => g.crm === auth.user.id);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    if (x.px) throw conflict('DANG_CHO', 'Đang có một phiếu chờ duyệt. Rút phiếu đó rồi gửi lại.');
    const n = Math.max(0, ...x.ban.map((p) => p.so), ...x.nk.map((p) => p.so)) + 1;
    x.px = { ...toi(auth), so: n, tu: b.tu, ly: b.ly, R: b.R, cfg: b.cfg, ...(b.thang ? { thang: b.thang } : {}), ...(canLead ? { canLead } : {}) };
  });
  if (canLead) await bellTo(c.env.DB, giao.map((g) => g.crm), `Có phiếu cài đặt lương chờ duyệt: ${b.ly}`, 'page:hr_cdl');
  await ghiNhan(c.env.DB, auth, 'LUONG_DE_XUAT', String(d.px?.so ?? ''), c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

luongRoutes.post('/de-xuat/xu-ly', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ so: z.number().int(), viec: z.enum(['duyet', 'lead', 'tra', 'rut']), ly: chu(500).default('') }));
  /* Người duyệt lương (Lead HCNS) duyệt bước 1 hoặc trả lại khi phiếu đang chờ mình; duyệt áp dụng chỉ CEO. */
  const laLead = !laCeo(auth) && (await loadBacDuyet(c.env.DB)).some((g) => g.crm === auth.user.id);
  if (b.viec === 'duyet') ceoOr403(auth);
  if (b.viec === 'lead' && !laLead) throw forbidden('Chỉ người duyệt lương duyệt bước này');
  if (b.viec === 'tra' && !laCeo(auth) && !laLead) throw forbidden('Chỉ người duyệt lương hoặc CEO trả lại');
  if (b.viec === 'tra' && !b.ly) throw badRequest('LY', 'Ghi vì sao trả lại');
  let leadXong = false;
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const p = x.px;
    if (!p || p.so !== b.so) throw notFound('Phiếu này không còn chờ duyệt');
    if (b.viec === 'rut' && p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người gửi hoặc CEO rút được');
    const me = toi(auth);
    if (b.viec === 'lead' || (b.viec === 'tra' && !laCeo(auth))) {
      if (!p.canLead || p.lead) throw conflict('DA_QUA', 'Phiếu này đã qua bước người duyệt lương, đang chờ CEO');
      if (p.by === auth.user.id) throw forbidden('Phiếu của chính mình thì CEO duyệt');
    }
    if (b.viec === 'lead') {
      p.lead = me.byName;
      p.leadAt = me.at;
      leadXong = true;
      return;
    }
    if (b.viec === 'duyet') x.ban.push({ ...p, duyetName: me.byName, duyetAt: me.at });
    const { cfg: _cfg, ...goc } = p;
    x.nk = [...x.nk, { ...goc, st: b.viec === 'duyet' ? ('ok' as const) : b.viec, tra: b.ly, duyetName: me.byName }].slice(-100);
    // Chị Hoa 19/12/2026: giữ mọi bản cấu hình lương đã duyệt (tính lại tháng cũ vẫn đúng), không cắt còn 24 bản.
    x.px = null;
  });
  if (leadXong) await bellTo(c.env.DB, await ceoIds(c.env.DB), `Phiếu cài đặt lương ${b.so} đã được người duyệt lương duyệt, chờ CEO duyệt`, 'page:hr_cdl');
  await ghiNhan(c.env.DB, auth, 'LUONG_' + b.viec.toUpperCase(), String(b.so), c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

/* ---------- Bậc, vị trí, lương cứng deal riêng của từng người ---------- */
/* pc: phụ cấp cố định HCNS điền riêng cho người này (id khoản → số tiền); không có thì lấy mức chung. */
const ganS = z.object({ ma: chu(20).min(1), vt: chu(), bac: chu(20), deal: so, ly: chu(500).default(''), pc: z.record(khoa, so).optional() });
const thieuLy = (r: { deal: number; pc?: Record<string, number>; ly: string }) => (r.deal > 0 || Object.keys(r.pc ?? {}).length > 0) && !r.ly;

/** Phiếu bậc mới: báo người được giao duyệt; dòng không ai trong đó duyệt được (hoặc chưa giao ai) thì báo CEO. */
async function baoPhieuBac(db: D1Database, auth: AuthContext, mas: string[]): Promise<void> {
  const giao = await loadBacDuyet(db);
  const nhan = giao.filter((g) => g.crm !== auth.user.id && mas.some((m) => m !== g.maNS)).map((g) => g.crm);
  const canCeo = mas.filter((m) => giao.every((g) => g.maNS === m)).length;
  if (nhan.length) await bellTo(db, nhan, `Có phiếu điều chỉnh bậc ${mas.length} dòng chờ duyệt`, 'page:hr_xb');
  if (canCeo && !laCeo(auth)) await bellTo(db, await ceoIds(db), `Có ${canCeo} dòng phiếu điều chỉnh bậc chờ CEO duyệt`, 'page:hr_xb');
}

luongRoutes.post('/bac', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ tu: thangS, dong: z.array(ganS).min(1).max(200) }));
  await chanKyDaChot(c.env.DB, b.tu);
  for (const r of b.dong) if (thieuLy(r)) throw badRequest('LY', `${r.ma}: lương hoặc phụ cấp riêng phải ghi lý do`);
  if (new Set(b.dong.map((r) => r.ma)).size !== b.dong.length) throw badRequest('TRUNG', 'Mỗi người một dòng');
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const cho = new Set(x.ganPx.flatMap((p) => p.dong.filter((r) => r.st === 'cho').map((r) => r.ma)));
    const vuong = b.dong.find((r) => cho.has(r.ma));
    if (vuong) throw conflict('DANG_CHO', `${vuong.ma} đang có đề xuất bậc chờ duyệt`);
    x.ganPx = [...x.ganPx, { ...toi(auth), id: newId(), tu: b.tu, dong: b.dong.map((r) => ({ ...r, st: 'cho' as const })) }].slice(-200);
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_BAC_DE_XUAT', b.tu, c.get('requestId'));
  await baoPhieuBac(c.env.DB, auth, b.dong.map((r) => r.ma));
  return ok(c, await xem(c.env.DB, auth, d));
});

/* Đổi tháng áp dụng của phiếu bậc còn chờ (đầu tháng còn tính lương tháng trước). Cấp mã mới như khi sửa dòng, màn duyệt đang mở số cũ không duyệt nhầm. */
luongRoutes.post('/bac/thang', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ id: chu(60), tu: thangS }));
  await chanKyDaChot(c.env.DB, b.tu);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const p = x.ganPx.find((y) => y.id === b.id);
    if (!p || !p.dong.some((r) => r.st === 'cho')) throw notFound('Phiếu này không còn chờ duyệt');
    if (p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người lập phiếu hoặc CEO đổi được');
    p.tu = b.tu;
    p.id = newId();
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_BAC_DOI_THANG', b.tu, c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

luongRoutes.post('/bac/xu-ly', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  /* ma rỗng = mọi dòng còn chờ của phiếu */
  const b = await than(c.req, z.object({ id: chu(60), ma: chu(20).default(''), viec: z.enum(['duyet', 'khong', 'rut']) }));
  const giao = b.viec === 'rut' || laCeo(auth) ? undefined : (await loadBacDuyet(c.env.DB)).find((x) => x.crm === auth.user.id);
  if (b.viec !== 'rut' && !laCeo(auth) && !giao) throw forbidden('Chỉ CEO hoặc người được giao duyệt phiếu điều chỉnh bậc');
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const p = x.ganPx.find((y) => y.id === b.id);
    let dong = p?.dong.filter((r) => r.st === 'cho' && (!b.ma || r.ma === b.ma)) ?? [];
    if (!p || !dong.length) throw notFound('Không còn dòng nào chờ duyệt');
    if (giao) {
      dong = dong.filter((r) => r.ma !== giao.maNS);
      if (!dong.length) throw forbidden('Dòng của chính người duyệt: CEO duyệt');
    }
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

/* ---------- Phiếu lên chính thức: HCNS lập, CEO duyệt một lần (bậc ghi cùng lúc; hồ sơ đổi theo ở màn hình CEO) ---------- */
const ngayS = z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Ngày không đúng');
const ctS = z.object({
  id: chu(60).default(''),
  ma: chu(20).min(1),
  tu: ngayS,
  loai: z.enum(CT_LOAI),
  soHd: chu(60).min(1, 'Điền số hợp đồng'),
  ky: ngayS,
  het: z.union([ngayS, z.literal('')]),
  vt: chu().min(1, 'Chọn công thức'),
  bac: chu(20).min(1),
  deal: so,
  ly: chu(500).default(''),
  luong: so.refine((n) => n > 0, 'Chưa có lương cứng mới'),
  nenBH: so,
  luongCu: so,
  nenBHCu: so,
  nx: chu(1000).min(1, 'Ghi nhận xét thử việc'),
});

export async function ceoIds(db: D1Database): Promise<string[]> {
  const r = await db.prepare("SELECT id FROM users WHERE role = 'CEO' AND status = 'ACTIVE'").all<{ id: string }>();
  return (r.results ?? []).map((x) => x.id);
}

luongRoutes.post('/chinhthuc', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  await canHrOr403(db, auth);
  const { id: cu, ...b } = await than(c.req, ctS);
  const loi = kiemCt(b);
  if (loi) throw badRequest('INVALID', loi);
  await chanKyDaChot(db, b.tu.slice(0, 7));
  const nv = ((await loadMain(db))?.data as { staff?: { ma: string; ten: string; tt?: string }[] } | undefined)?.staff?.find((s) => s.ma === b.ma);
  if (!nv) throw badRequest('MA', 'Không thấy hồ sơ nhân viên này');
  if (nv.tt !== 'Thử việc') throw conflict('TRANG_THAI', 'Người này không còn ở trạng thái Thử việc');
  let id = cu;
  const d = await sua(db, auth.user.id, (x) => {
    if (x.ganPx.some((p) => p.dong.some((r) => r.ma === b.ma && r.st === 'cho'))) throw conflict('DANG_CHO', 'Người này đang có phiếu điều chỉnh bậc chờ duyệt, xử lý phiếu đó trước');
    if (x.lct.some((p) => p.ma === b.ma && p.id !== id && p.st !== 'tra')) throw conflict('DA_CO', 'Người này đã có phiếu lên chính thức');
    const chung = { ...b, het: b.loai === CT_LOAI[1] ? '' : b.het, ten: nv.ten, st: 'cho' as const, tra: '', duyetName: '', duyetAt: '' };
    if (id) {
      const p = x.lct.find((y) => y.id === id && y.ma === b.ma);
      if (!p || p.st === 'ok') throw conflict('TRANG_THAI', 'Phiếu này đã được duyệt hoặc đã rút');
      Object.assign(p, chung);
    } else {
      id = 'ct_' + newId();
      x.lct = [...x.lct, { ...toi(auth), id, ...chung }].slice(-300);
    }
  });
  await ghiNhan(db, auth, 'LUONG_CHINHTHUC_GUI', id, c.get('requestId'));
  if (!laCeo(auth)) await bellTo(db, await ceoIds(db), `Hành chính nhân sự gửi phiếu lên chính thức của ${nv.ten}, chờ duyệt`, 'page:hr_hd');
  return ok(c, await xem(db, auth, d));
});

luongRoutes.post('/chinhthuc/xu-ly', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  await canHrOr403(db, auth);
  const b = await than(c.req, z.object({ id: chu(60), dau: chu(60).default(''), viec: z.enum(['duyet', 'tra', 'rut']), ly: chu(500).default('') }));
  if (b.viec !== 'rut') ceoOr403(auth);
  if (b.viec === 'tra' && !b.ly) throw badRequest('LY', 'Ghi vì sao trả lại');
  const truoc = (await doc(db)).d.lct.find((p) => p.id === b.id);
  if (!truoc) throw notFound('Phiếu này không còn');
  if (b.viec === 'duyet') await chanKyDaChot(db, truoc.tu.slice(0, 7));
  const d = await sua(db, auth.user.id, (x) => {
    const p = x.lct.find((y) => y.id === b.id);
    if (!p || p.st === 'ok' || (b.viec !== 'rut' && p.st !== 'cho')) throw conflict('TRANG_THAI', 'Phiếu này không còn chờ duyệt');
    if (b.viec === 'rut') {
      if (p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người gửi hoặc CEO rút được');
      x.lct = x.lct.filter((y) => y !== p);
      return;
    }
    /* HCNS sửa phiếu trong lúc CEO đang xem thì không duyệt nhầm số mới. */
    if (b.dau && b.dau !== p.luong + '|' + p.tu + '|' + p.bac) throw conflict('DA_SUA', 'Phiếu vừa được sửa, mở lại để xem số mới');
    const me = toi(auth);
    if (b.viec === 'tra') {
      Object.assign(p, { st: 'tra', tra: b.ly });
      return;
    }
    Object.assign(p, { st: 'ok', duyetName: me.byName, duyetAt: me.at });
    const thang = p.tu.slice(0, 7);
    x.gan = [...x.gan.filter((g) => !(g.ma === p.ma && g.tu === thang)), { ma: p.ma, vt: p.vt, bac: p.bac, deal: p.deal, ly: p.ly || 'Lên chính thức', tu: thang, at: me.at, duyetName: me.byName }];
  });
  await ghiNhan(db, auth, 'LUONG_CHINHTHUC_' + b.viec.toUpperCase(), b.id, c.get('requestId'));
  if (b.viec !== 'rut' && truoc.by !== auth.user.id)
    await bellTo(db, [truoc.by], `Phiếu lên chính thức của ${truoc.ten} ${b.viec === 'duyet' ? 'đã được duyệt' : 'bị trả lại: ' + b.ly}`, 'page:hr_hd');
  return ok(c, await xem(db, auth, d));
});

/** Chạy mỗi sáng: còn 15 ngày hết thử việc mà chưa có phiếu thì nhắc Hành chính nhân sự. */
export async function nhacChinhThuc(db: D1Database): Promise<number> {
  const row = await db.prepare("SELECT data FROM hub_state WHERE id = 'hr'").first<{ data: string }>();
  if (!row) return 0;
  const hr = JSON.parse(await unpack(row.data)) as { ns?: Record<string, { hd?: { hetTV?: string } }> };
  const main = (await loadMain(db))?.data as { staff?: { ma: string; ten: string; tt?: string }[] } | undefined;
  const list = nhacCt(main?.staff ?? [], hr.ns ?? {}, (await doc(db)).d.lct, vnDate());
  if (!list.length) return 0;
  const ceo = await ceoIds(db);
  if (!ceo[0]) return 0;
  const hcns = Object.entries((await loadMembers(db, ceo[0])).users).filter(([, u]) => u.hr && u.role !== 'admin').map(([id]) => id);
  for (const t of list) await bellTo(db, hcns.length ? hcns : ceo, t, 'page:hr_hd');
  return list.length;
}

/* Nhập sai thì sửa ngay trên dòng đang chờ (người lập hoặc CEO). Phiếu đổi mã để màn hình cũ không duyệt nhầm số đã đổi. */
luongRoutes.post('/bac/sua', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, ganS.extend({ id: chu(60) }));
  if (thieuLy(b)) throw badRequest('LY', `${b.ma}: lương hoặc phụ cấp riêng phải ghi lý do`);
  const { id, ...moi } = b;
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const p = x.ganPx.find((y) => y.id === id);
    const r = p?.dong.find((y) => y.ma === moi.ma && y.st === 'cho');
    if (!p || !r) throw notFound('Dòng này không còn chờ duyệt');
    if (p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người lập phiếu hoặc CEO sửa được');
    Object.assign(r, { pc: undefined }, moi);
    p.id = newId();
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_BAC_SUA', moi.ma, c.get('requestId'));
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

/* ---------- Số KPI tháng: gửi → HCNS xác nhận → chốt. ma = mã nhân viên, k = chỉ số ---------- */
const maS = z.string().regex(/^[A-Za-z0-9_-]{1,20}$/);
export function tinhSoDigital(o: Record<string, number>): void {
  if (o.dtg === undefined) return;
  o.ds = Math.max(0, o.dtg - (o.dth ?? 0));
  if (o.dtg > 0 && o.cpqc !== undefined) o.qc = Math.round((o.cpqc / o.dtg) * 10000) / 100;
}
const thangKpi = (x: LuongData, thang: string): KpiThang => (x.kpi[thang] ??= { o: {}, chot: null, nk: [] });
export const ghiNk = (t: KpiThang, ai: Ai, viec: string) => {
  t.nk = [...t.nk, `${ai.at.slice(0, 16).replace('T', ' ')} ${ai.byName}: ${viec}`];
};
const chanSoChot = (t: KpiThang) => {
  if (t.chot) throw conflict('SO_DA_CHOT', 'Số tháng này đã chốt. Mở lại số rồi mới sửa.');
};

luongRoutes.post('/kpi/gui', async (c) => {
  const auth = c.get('auth');
  const b = await than(c.req, z.object({ thang: thangS, src: z.enum(['web', 'tay']), ghi: chu(500).default(''), dong: z.array(z.object({ ma: maS, k: khoa, v: so })).min(1, 'Chưa nhập số nào').max(500) }));
  const hr = await canHr(c.env.DB, auth);
  if (!hr) {
    const m = await mainNs(c.env.DB);
    const pb = phongToiLam(m, auth.user.id);
    if (!pb || b.src === 'web' || b.dong.some((r) => m.staff.find((s) => s.ma === r.ma)?.pb !== pb)) throw forbidden('Chỉ trưởng phòng gửi số của người phòng mình, hoặc Hành chính nhân sự');
  }
  if (b.src === 'tay' && !b.ghi) throw badRequest('GHI', 'Ghi số lấy theo báo cáo nào');
  await chanKyDaChot(c.env.DB, b.thang);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const t = thangKpi(x, b.thang);
    chanSoChot(t);
    const me = toi(auth);
    for (const r of b.dong) {
      const key = `${r.ma}|${r.k}`;
      if (t.o[key]?.st === 'ok') throw conflict('DA_XAC_NHAN', 'Có số đã được HCNS xác nhận, bỏ xác nhận rồi mới gửi lại');
      t.o[key] = { v: r.v, st: 'cho', src: b.src, ghi: b.ghi, byName: me.byName, at: me.at };
    }
    ghiNk(t, me, `${b.src === 'web' ? 'kéo' : 'gửi'} ${b.dong.length} số`);
  });
  return ok(c, await xem(c.env.DB, auth, d));
});

luongRoutes.post('/kpi/xu-ly', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ thang: thangS, viec: z.enum(['ok', 'tra', 'bo', 'sua']), khoa: z.array(chu(60)).min(1).max(500), v: so.optional(), ly: chu(500).default('') }));
  if ((b.viec === 'tra' || b.viec === 'sua') && !b.ly) throw badRequest('LY', 'Ghi lý do');
  if (b.viec === 'sua' && (b.v === undefined || b.khoa.length !== 1)) throw badRequest('SO', 'Nhập số đúng cho một dòng');
  await chanKyDaChot(c.env.DB, b.thang);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const t = thangKpi(x, b.thang);
    chanSoChot(t);
    const me = toi(auth);
    for (const key of b.khoa) {
      const o = t.o[key];
      if (!o) throw notFound('Dòng số này không còn');
      if (b.viec === 'ok' && o.st === 'cho') o.st = 'ok';
      else if (b.viec === 'bo' && o.st === 'ok') o.st = 'cho';
      else if (b.viec === 'tra' && o.st !== 'ok') Object.assign(o, { st: 'tra', ghi: b.ly });
      else if (b.viec === 'sua' && o.st !== 'ok') Object.assign(o, { goc: o.goc ?? o.v, v: b.v, st: 'cho', ghi: b.ly });
      else throw conflict('TRANG_THAI', 'Dòng này vừa được người khác xử lý, tải lại trang');
    }
    ghiNk(t, me, `${{ ok: 'xác nhận', bo: 'bỏ xác nhận', tra: 'trả lại', sua: 'sửa số' }[b.viec]} ${b.khoa.join(', ')}${b.ly ? ` (${b.ly})` : ''}`);
  });
  await ghiNhan(c.env.DB, auth, 'LUONG_KPI_' + b.viec.toUpperCase(), b.thang, c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});

/* Chốt: mọi số đã gửi và mọi số cần có (can) phải được xác nhận. Digital nhập ba số gốc, chốt thì tính doanh số thực và % chi phí quảng cáo:
   doanh số = doanh thu đã gửi − doanh thu hoàn; % = chi phí trước thuế / doanh thu đã gửi (trước hoàn, không tính đơn hủy). */
luongRoutes.post('/kpi/chot', async (c) => {
  const auth = c.get('auth');
  await canHrOr403(c.env.DB, auth);
  const b = await than(c.req, z.object({ thang: thangS, mo: z.boolean().default(false), ly: chu(500).default(''), can: z.array(chu(60)).max(1000).default([]) }));
  if (b.mo && !b.ly) throw badRequest('LY', 'Ghi vì sao mở lại');
  await chanKyDaChot(c.env.DB, b.thang);
  const d = await sua(c.env.DB, auth.user.id, (x) => {
    const t = thangKpi(x, b.thang);
    const me = toi(auth);
    if (b.mo) {
      if (!t.chot) throw conflict('CHUA_CHOT', 'Số tháng này chưa chốt');
      t.chot = null;
      delete x.so[b.thang];
      ghiNk(t, me, `mở lại số (${b.ly})`);
      return;
    }
    chanSoChot(t);
    const keys = Object.keys(t.o);
    if (!keys.length) throw conflict('TRONG', 'Chưa có số nào để chốt');
    if (keys.some((k) => t.o[k]?.st !== 'ok') || b.can.some((k) => !t.o[k])) throw conflict('CHUA_DU', 'Còn số chưa có hoặc chưa được xác nhận');
    const ra: Record<string, Record<string, number>> = {};
    for (const key of keys) {
      const [ma = '', k = ''] = key.split('|');
      (ra[ma] ??= {})[k] = (t.o[key] as KpiO).v;
    }
    Object.values(ra).forEach(tinhSoDigital);
    x.so[b.thang] = ra;
    t.chot = { byName: me.byName, at: me.at };
    ghiNk(t, me, `chốt ${keys.length} số`);
  });
  await ghiNhan(c.env.DB, auth, b.mo ? 'LUONG_KPI_MO' : 'LUONG_KPI_CHOT', b.thang, c.get('requestId'));
  return ok(c, await xem(c.env.DB, auth, d));
});
