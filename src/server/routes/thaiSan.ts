import { Hono } from 'hono';
import { z } from 'zod';
import { nowIso, vnDate } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { auditStatement } from '../lib/audit';
import { canHr } from '../lib/hrAccess';
import { bellTo } from '../lib/hubBell';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { newId } from '../lib/ids';
import { pack, unpack } from '../lib/pack';
import { neutralizeTags } from '../lib/stateGuard';
import { requirePermission } from '../middleware/rbac';
import { loadMembers, type Members } from '../services/daoTao';
import { dangNuoi, kiemDot, kiemSom, nhacTs, SO_VIEC, trungDot, type TsDot } from '../services/thaiSan';
import { resetDonCache } from './chamCong';
import { loadMain } from './qtpb';

/**
 * Nghỉ thai sản (CEO duyệt demo 03/12). Dữ liệu ở ngăn riêng hub_state 'thaisan'.
 * Xem: CEO, kế toán, Hành chính nhân sự. Lập và theo dõi: Hành chính nhân sự, CEO. Duyệt / trả lại: chỉ CEO.
 */
export const thaiSanRoutes = new Hono<AppEnv>();
thaiSanRoutes.use('*', requirePermission('hub.access'));

const ID = 'thaisan';
type Data = { list: TsDot[] };

export async function docTs(db: D1Database): Promise<{ version: number; d: Data }> {
  const row = await db.prepare('SELECT version, data FROM hub_state WHERE id = ?').bind(ID).first<{ version: number; data: string }>();
  if (!row) return { version: 0, d: { list: [] } };
  return { version: row.version, d: { list: [], ...(JSON.parse(await unpack(row.data)) as Partial<Data>) } };
}

/** Đọc – sửa – ghi có kiểm phiên bản. */
async function sua(db: D1Database, userId: string, f: (d: Data) => void): Promise<Data> {
  for (let i = 0; i < 4; i += 1) {
    const cur = await docTs(db);
    f(cur.d);
    const data = await pack(JSON.stringify(neutralizeTags(cur.d)));
    const res = cur.version
      ? await db.prepare('UPDATE hub_state SET version = version + 1, data = ?, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?').bind(data, nowIso(), userId, ID, cur.version).run()
      : await db.prepare('INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING').bind(ID, data, nowIso(), userId).run();
    if (res.meta.changes) {
      resetDonCache();
      return cur.d;
    }
  }
  throw conflict('VERSION_CONFLICT', 'Đang có người sửa cùng lúc, thử lại sau ít giây');
}

type Vai = { ceo: boolean; lam: boolean; ten: string; m: Members };
async function vai(db: D1Database, a: AuthContext): Promise<Vai> {
  if (!(await canHr(db, a))) throw forbidden('Chỉ CEO, kế toán và Hành chính nhân sự');
  const m = await loadMembers(db, a.user.id);
  const ceo = a.user.role === 'CEO';
  return { ceo, lam: ceo || !!m.users[a.user.id]?.hr, ten: String(a.user.display_name ?? ''), m };
}
const lamOr403 = (v: Vai) => {
  if (!v.lam) throw forbidden('Chỉ Hành chính nhân sự và CEO');
};
const hcnsIds = (m: Members) => Object.entries(m.users).filter(([, u]) => u.hr && u.role !== 'admin').map(([id]) => id);
async function ceoIds(db: D1Database): Promise<string[]> {
  const r = await db.prepare("SELECT id FROM users WHERE role = 'CEO' AND status = 'ACTIVE'").all<{ id: string }>();
  return (r.results ?? []).map((x) => x.id);
}

const ngayS = z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Ngày không đúng');
const ngayTrong = z.union([ngayS, z.literal('')]);
async function than<S extends z.ZodTypeAny>(req: { json(): Promise<unknown> }, s: S): Promise<z.output<S>> {
  const r = s.safeParse(await req.json().catch(() => null));
  if (!r.success) throw badRequest('INVALID', `${r.error.issues[0]?.path.join('.') ?? ''}: ${r.error.issues[0]?.message ?? 'không hợp lệ'}`);
  return r.data;
}

const tra = (v: Vai, d: Data) => ({ ceo: v.ceo, lam: v.lam, list: d.list });
const vn = (x: string) => `${x.slice(8)}/${x.slice(5, 7)}/${x.slice(0, 4)}`;

function tim(d: Data, id: string): TsDot {
  const x = d.list.find((y) => y.id === id);
  if (!x) throw notFound();
  return x;
}
const ghi = (x: TsDot, ai: string, viec: string) => {
  x.nk.push({ at: nowIso(), ai, viec });
  if (x.nk.length > 100) x.nk.splice(0, x.nk.length - 100);
};

async function ghiNhan(db: D1Database, a: AuthContext, action: string, id: string, requestId: string) {
  await auditStatement(db, { actorId: a.user.id, action, entityType: 'NS_THAISAN', entityId: id, ip: null, requestId }).run();
}

thaiSanRoutes.get('/', async (c) => {
  const v = await vai(c.env.DB, c.get('auth'));
  return ok(c, tra(v, (await docTs(c.env.DB)).d));
});

const dotS = z.object({
  id: z.string().max(40).optional(),
  ma: z.string().trim().min(1).max(20),
  duSinh: ngayS,
  tu: ngayS,
  thu: z.number().int().min(1).max(3),
  so: z.number().int().min(1).max(5),
  mo: z.boolean(),
  banGiao: z.string().trim().max(120).default(''),
  luongBh: z.number().int().min(0).max(1e9),
  mucTc: z.number().int().min(0).max(1e8),
});

/** Lập mới, hoặc sửa rồi gửi lại đợt đang chờ / bị trả lại. */
thaiSanRoutes.post('/', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const v = await vai(db, auth);
  lamOr403(v);
  const b = await than(c.req, dotS);
  const loi = kiemDot(b);
  if (loi) throw badRequest('NGAY', loi);
  const main = (await loadMain(db))?.data as { staff?: { ma: string; ten: string }[] } | undefined;
  const nv = main?.staff?.find((s) => s.ma === b.ma);
  if (!nv) throw badRequest('MA', 'Không thấy hồ sơ nhân viên này');
  let id = b.id ?? '';
  const d = await sua(db, auth.user.id, (d) => {
    if (trungDot(d.list, { ...b, id, sinh: '', som: '' })) throw conflict('TRUNG', 'Người này đã có một đợt nghỉ thai sản trùng thời gian');
    const chung = { duSinh: b.duSinh, tu: b.tu, thu: b.thu, so: b.so, mo: b.mo, banGiao: b.banGiao, luongBh: b.luongBh, mucTc: b.mucTc };
    if (id) {
      const x = tim(d, id);
      if (x.ma !== b.ma || (x.st !== 'cho' && x.st !== 'tra')) throw conflict('TRANG_THAI', 'Đợt này đã được duyệt hoặc đã hủy, không sửa được');
      Object.assign(x, chung, { st: 'cho', tra: '' });
      ghi(x, v.ten, 'Sửa và gửi lại CEO duyệt');
    } else {
      id = 'ts_' + newId();
      const x: TsDot = { id, ma: b.ma, ten: nv.ten, st: 'cho', ...chung, sinh: '', som: '', buoc: 0, viec: {}, tra: '', by: auth.user.id, byName: v.ten, at: nowIso(), duyetName: '', duyetAt: '', nk: [] };
      ghi(x, v.ten, 'Lập đợt nghỉ thai sản');
      d.list.push(x);
    }
  });
  await ghiNhan(db, auth, 'NS_TS_GUI', id, c.get('requestId'));
  if (!v.ceo) await bellTo(db, await ceoIds(db), `Hành chính nhân sự gửi đợt nghỉ thai sản của ${nv.ten} từ ${vn(b.tu)}, chờ duyệt`, 'page:hr_cd');
  return ok(c, { id, ...tra(v, d) });
});

thaiSanRoutes.post('/:id/xu-ly', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const v = await vai(db, auth);
  lamOr403(v);
  const b = await than(c.req, z.object({ viec: z.enum(['duyet', 'tra', 'huy']), ghi: z.string().trim().max(300).default('') }));
  const id = c.req.param('id');
  let x!: TsDot;
  const d = await sua(db, auth.user.id, (d) => {
    x = tim(d, id);
    if (b.viec === 'huy') {
      if (x.st === 'huy') throw conflict('TRANG_THAI', 'Đợt này đã hủy');
      if (!v.ceo && x.st !== 'cho' && x.st !== 'tra') throw forbidden('Đợt đã duyệt chỉ CEO hủy được');
      if (!b.ghi && (x.st === 'ok' || x.st === 'xong')) throw badRequest('LY_DO', 'Ghi lý do hủy');
      x.st = 'huy';
      ghi(x, v.ten, 'Hủy đợt' + (b.ghi ? ': ' + b.ghi : ''));
      return;
    }
    if (!v.ceo) throw forbidden('Chỉ CEO duyệt');
    if (x.st !== 'cho') throw conflict('TRANG_THAI', 'Đợt này không còn chờ duyệt');
    if (b.viec === 'tra') {
      if (!b.ghi) throw badRequest('LY_DO', 'Ghi lý do trả lại');
      Object.assign(x, { st: 'tra', tra: b.ghi });
      ghi(x, v.ten, 'Trả lại: ' + b.ghi);
    } else {
      Object.assign(x, { st: 'ok', tra: '', duyetName: v.ten, duyetAt: nowIso() });
      ghi(x, v.ten, 'Duyệt');
    }
  });
  await ghiNhan(db, auth, 'NS_TS_' + b.viec.toUpperCase(), id, c.get('requestId'));
  const to = hcnsIds(v.m).filter((u) => u !== auth.user.id);
  const chu = b.viec === 'duyet' ? 'đã được duyệt' : b.viec === 'tra' ? `bị trả lại: ${b.ghi}` : 'đã hủy';
  await bellTo(db, to, `Đợt nghỉ thai sản của ${x.ten} ${chu}`, 'page:hr_cd');
  return ok(c, tra(v, d));
});

/** Tích / bỏ tích một việc của bước đã tới. */
thaiSanRoutes.post('/:id/viec', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const v = await vai(db, auth);
  lamOr403(v);
  const b = await than(c.req, z.object({ b: z.number().int().min(0).max(5), i: z.number().int().min(0).max(5), on: z.boolean() }));
  const d = await sua(db, auth.user.id, (d) => {
    const x = tim(d, c.req.param('id'));
    if (x.st !== 'ok') throw conflict('TRANG_THAI', 'Chỉ tích việc cho đợt đã duyệt, chưa kết thúc');
    if (b.i >= (SO_VIEC[b.b] ?? 0) || b.b > x.buoc) throw badRequest('VIEC', 'Chưa tới bước này');
    if (b.on) x.viec[`${b.b}-${b.i}`] = { by: v.ten, at: nowIso() };
    else delete x.viec[`${b.b}-${b.i}`];
  });
  return ok(c, tra(v, d));
});

thaiSanRoutes.post('/:id/buoc', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const v = await vai(db, auth);
  lamOr403(v);
  const d = await sua(db, auth.user.id, (d) => {
    const x = tim(d, c.req.param('id'));
    if (x.st !== 'ok') throw conflict('TRANG_THAI', 'Chỉ làm bước cho đợt đã duyệt, chưa kết thúc');
    const n = SO_VIEC[x.buoc] ?? 0;
    for (let i = 0; i < n; i += 1) if (!x.viec[`${x.buoc}-${i}`]) throw badRequest('VIEC', 'Tích đủ việc của bước này đã');
    if (x.buoc === 2 && !x.sinh) throw badRequest('SINH', 'Nhập ngày sinh con thực tế');
    ghi(x, v.ten, `Xong bước ${x.buoc + 1}`);
    if (x.buoc >= SO_VIEC.length - 1) x.st = 'xong';
    else x.buoc += 1;
  });
  return ok(c, tra(v, d));
});

/** Ngày sinh con thực tế, ngày đi làm sớm. */
thaiSanRoutes.post('/:id/ngay', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const v = await vai(db, auth);
  lamOr403(v);
  const b = await than(c.req, z.object({ sinh: ngayTrong.optional(), som: ngayTrong.optional() }));
  let bao = '';
  const d = await sua(db, auth.user.id, (d) => {
    const x = tim(d, c.req.param('id'));
    if (x.st !== 'ok') throw conflict('TRANG_THAI', 'Chỉ sửa ngày của đợt đã duyệt, chưa kết thúc');
    if (b.sinh !== undefined) {
      if (b.sinh && b.sinh > vnDate()) throw badRequest('SINH', 'Ngày sinh không thể sau hôm nay');
      if (b.sinh && b.sinh < x.tu) throw badRequest('SINH', 'Sinh trước ngày bắt đầu nghỉ: CEO hủy đợt này, lập lại với ngày bắt đầu nghỉ bằng ngày sinh');
      x.sinh = b.sinh;
      ghi(x, v.ten, b.sinh ? 'Ngày sinh con: ' + vn(b.sinh) : 'Xóa ngày sinh con');
    }
    if (b.som !== undefined && b.som !== x.som) {
      const loi = kiemSom(x, b.som);
      if (loi) throw badRequest('SOM', loi);
      x.som = b.som;
      bao = b.som ? `${x.ten} đi làm sớm từ ${vn(b.som)} (đang nghỉ thai sản)` : `${x.ten} bỏ đề nghị đi làm sớm`;
      ghi(x, v.ten, b.som ? 'Đi làm sớm từ ' + vn(b.som) : 'Bỏ đi làm sớm');
    }
  });
  if (bao && !v.ceo) await bellTo(db, await ceoIds(db), bao, 'page:hr_cd');
  return ok(c, tra(v, d));
});

/** Chạy theo giờ máy chủ: mỗi ngày một lần nhắc Hành chính nhân sự (không có thì CEO). */
export async function nhacThaiSan(db: D1Database): Promise<number> {
  const list = nhacTs((await docTs(db)).d.list, vnDate());
  if (!list.length) return 0;
  const row = await db.prepare("SELECT id FROM users WHERE role = 'CEO' AND status = 'ACTIVE' LIMIT 1").first<{ id: string }>();
  if (!row) return 0;
  const to = hcnsIds(await loadMembers(db, row.id));
  const nhan = to.length ? to : await ceoIds(db);
  for (const t of list) await bellTo(db, nhan, t, 'page:hr_cd');
  return list.length;
}

/** Người này đang nuôi con dưới 12 tháng vào ngày đó không (nhắc người duyệt đơn tăng ca). */
export async function dangNuoiCon(db: D1Database, ma: string, ngay: string): Promise<boolean> {
  return !!ma && (await docTs(db)).d.list.some((x) => x.ma === ma && dangNuoi(x, ngay));
}
