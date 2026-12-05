import { Hono } from 'hono';
import { z } from 'zod';
import { nowIso } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { canHr, loadBacDuyet } from '../lib/hrAccess';
import { bellTo } from '../lib/hubBell';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { newId } from '../lib/ids';
import { pack, unpack } from '../lib/pack';
import { neutralizeTags } from '../lib/stateGuard';
import { requirePermission } from '../middleware/rbac';
import { loadMembers } from '../services/daoTao';
import { apPhieu, daChi, type HrNgan, type Pdc } from '../services/phieuChinh';
import { canHrOr403, ceoIds, doc, ghiNhan, ghiNk, laCeo, mainNs, sua, than, tinhSoDigital, toi, xem, type LuongData } from './luong';

/**
 * Phản hồi phiếu lương (CEO 05/12): nhân viên "Xác nhận" hoặc "Giải trình / báo sai"; HCNS trả lời hoặc lập phiếu điều chỉnh
 * công / KPI; CEO hoặc người được giao "luong.duyetbac" duyệt thì số tự đổi. Dòng lương của chính mình chỉ CEO duyệt.
 * Đã trả lương cho ai thì tháng đó của người đó khóa. Dữ liệu ở ngăn hub_state 'luong' (gt, xn, pdc).
 */
export const luongPhieuRoutes = new Hono<AppEnv>();
luongPhieuRoutes.use('*', requirePermission('hub.access'));

const kyS = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng không đúng');
const maS = z.string().regex(/^[A-Za-z0-9_-]{1,20}$/);
const chu = (n: number) => z.string().trim().max(n);
const num = z.number().finite().min(-1e13).max(1e13);
const thang = (ky: string) => `${ky.slice(5)}/${ky.slice(0, 4)}`;

async function docHr(db: D1Database): Promise<{ version: number; hr: HrNgan }> {
  const row = await db.prepare("SELECT version, data FROM hub_state WHERE id = 'hr'").first<{ version: number; data: string }>();
  return row ? { version: row.version, hr: JSON.parse(await unpack(row.data)) as HrNgan } : { version: 0, hr: {} };
}

/** Ghi ngăn nhân sự và đổi số phiên bản bản chung trong cùng một lượt: màn hình đang mở bản cũ phải tải lại, không ghi đè số vừa chỉnh. */
async function suaHr(db: D1Database, userId: string, f: (hr: HrNgan) => void): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    const cur = await docHr(db);
    if (!cur.version) throw conflict('CHUA_CO', 'Chưa có dữ liệu nhân sự');
    try {
      f(cur.hr);
    } catch (e) {
      throw conflict('KHONG_AP_DUOC', e instanceof Error ? e.message : 'Không áp được phiếu');
    }
    const now = nowIso();
    const [a] = await db.batch([
      db.prepare("UPDATE hub_state SET version = version + 1, data = ?, updated_at = ?, updated_by = ? WHERE id = 'hr' AND version = ?")
        .bind(await pack(JSON.stringify(neutralizeTags(cur.hr))), now, userId, cur.version),
      db.prepare("UPDATE hub_state SET version = version + 1, updated_at = ? WHERE id = 'main'").bind(now),
    ]);
    if (a?.meta.changes) return;
  }
  throw conflict('VERSION_CONFLICT', 'Đang có người sửa cùng lúc, thử lại sau ít giây');
}

async function toiLa(db: D1Database, auth: AuthContext): Promise<{ ma: string; ten: string }> {
  const m = await mainNs(db);
  const ma = m.users.find((u) => u?.crm === auth.user.id)?.maNS ?? '';
  return { ma, ten: m.staff.find((s) => s.ma === ma)?.ten ?? String(auth.user.display_name ?? '') };
}

/** Người đang hỏi phải có phiếu lương đã phát hành của kỳ và chưa được trả lương kỳ đó. */
async function phieuCuaToi(db: D1Database, auth: AuthContext, ky: string) {
  const me = await toiLa(db, auth);
  const { hr } = await docHr(db);
  const p = hr.payroll?.[ky];
  const row = p?.st === 'phathanh' ? p.rows?.find((r) => r?.ma === me.ma) : undefined;
  if (!me.ma || !row) throw notFound(`Chưa có phiếu lương tháng ${thang(ky)} của bạn`);
  if (daChi(hr, ky, me.ma)) throw conflict('DA_TRA_LUONG', `Lương tháng ${thang(ky)} đã trả, tháng này đã khóa`);
  return { ...me, ph: String(p?.ph ?? ''), tong: Number(row.thucLinh) || 0 };
}

async function hcnsIds(db: D1Database): Promise<string[]> {
  const ceo = await ceoIds(db);
  if (!ceo[0]) return [];
  const hcns = Object.entries((await loadMembers(db, ceo[0])).users)
    .filter(([, u]) => u.hr && u.role !== 'admin')
    .map(([id]) => id);
  return hcns.length ? hcns : ceo;
}

async function idCua(db: D1Database, mas: string[]): Promise<string[]> {
  const m = await mainNs(db);
  return m.users.filter((u) => u?.crm && u.active !== false && mas.includes(String(u.maNS))).map((u) => String(u.crm));
}

const dangMo = (d: LuongData, ky: string, ma: string) => d.gt.some((g) => g.ky === ky && g.ma === ma && (g.st === 'moi' || g.st === 'lap'));
const choDuyet = (d: LuongData, ky: string, ma: string) => d.pdc.some((p) => p.ky === ky && p.st === 'cho' && p.dong.some((x) => x.ma === ma));

/* ---------- Nhân viên: chỉ thấy phần của mình ---------- */
luongPhieuRoutes.get('/pl/cua-toi', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const { ma } = await toiLa(db, auth);
  if (!ma) return ok(c, { ma, xn: {}, gt: [], pdc: [] });
  const [{ d }, { hr }] = await Promise.all([doc(db), docHr(db)]);
  const xn: Record<string, unknown> = {};
  for (const [ky, o] of Object.entries(d.xn)) {
    const x = o[ma];
    const p = hr.payroll?.[ky];
    const row = p?.rows?.find((r) => r?.ma === ma);
    // Phiếu lương phát lại hoặc số đổi thì lần xác nhận cũ hết hiệu lực.
    if (x && p && row && x.ph === String(p.ph ?? '') && x.tong === (Number(row.thucLinh) || 0)) xn[ky] = { at: x.at };
  }
  const gt = d.gt.filter((g) => g.ma === ma).map(({ by: _by, ...g }) => g);
  const pdc = d.pdc
    .filter((p) => p.st === 'ok' && p.dong.some((x) => x.ma === ma))
    .map((p) => ({ so: p.so, ky: p.ky, loai: p.loai, ly: p.ly, duyetName: p.duyetName, duyetAt: p.duyetAt, dong: p.dong.filter((x) => x.ma === ma), hang: p.hang.filter((x) => x.ma === ma) }));
  return ok(c, { ma, xn, gt, pdc });
});

luongPhieuRoutes.post('/pl/xac-nhan', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const b = await than(c.req, z.object({ ky: kyS }));
  const me = await phieuCuaToi(db, auth, b.ky);
  await sua(db, auth.user.id, (x) => {
    if (dangMo(x, b.ky, me.ma) || choDuyet(x, b.ky, me.ma)) throw conflict('DANG_CHO', 'Còn giải trình hoặc phiếu điều chỉnh chưa xử lý xong');
    (x.xn[b.ky] ??= {})[me.ma] = { at: nowIso(), ph: me.ph, tong: me.tong };
  });
  return ok(c, { ky: b.ky });
});

luongPhieuRoutes.post('/pl/giai-trinh', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const b = await than(c.req, z.object({ ky: kyS, loai: z.enum(['cong', 'kpi']), ngay: chu(10).default(''), noi: chu(600).min(1, 'Ghi điều bạn thấy sai') }));
  if (b.ngay && !b.ngay.startsWith(b.ky + '-')) throw badRequest('NGAY', `Ngày phải nằm trong tháng ${thang(b.ky)}`);
  const me = await phieuCuaToi(db, auth, b.ky);
  const at = toi(auth);
  await sua(db, auth.user.id, (x) => {
    if (x.gt.filter((g) => g.ky === b.ky && g.ma === me.ma && g.st === 'moi').length >= 10) throw conflict('NHIEU', 'Đang có nhiều giải trình chờ xử lý');
    x.gt = [...x.gt, { id: newId(), ky: b.ky, ma: me.ma, loai: b.loai, ngay: b.ngay, noi: b.noi, st: 'moi', tl: '', by: at.by, at: at.at, tlName: '', tlAt: '' }];
    if (x.xn[b.ky]) delete x.xn[b.ky]?.[me.ma];
  });
  await bellTo(db, await hcnsIds(db), `${me.ten} giải trình phiếu lương tháng ${thang(b.ky)}: ${b.noi.slice(0, 80)}`, 'page:hr_pdc');
  return ok(c, { ky: b.ky });
});

/* ---------- HCNS: không chỉnh (kèm trả lời) ---------- */
luongPhieuRoutes.post('/pl/gt-khong', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  await canHrOr403(db, auth);
  const b = await than(c.req, z.object({ id: chu(60), tl: chu(600).min(1, 'Ghi câu trả lời cho nhân viên') }));
  let ma = '';
  let ky = '';
  const d = await sua(db, auth.user.id, (x) => {
    const g = x.gt.find((y) => y.id === b.id);
    if (!g || g.st !== 'moi') throw notFound('Giải trình này đã được xử lý');
    const me = toi(auth);
    Object.assign(g, { st: 'khong', tl: b.tl, tlName: me.byName, tlAt: me.at });
    ma = g.ma;
    ky = g.ky;
  });
  await bellTo(db, await idCua(db, [ma]), `Hành chính nhân sự trả lời giải trình phiếu lương tháng ${thang(ky)}: ${b.tl.slice(0, 80)}`, 'page:pl_toi');
  return ok(c, await xem(db, auth, d));
});

/* ---------- Phiếu điều chỉnh công / KPI ---------- */
const dongLuongS = z.object({
  cong: num, bua: num, lCong: num, pcT: num, ot: num, kpi: num, khac: num, thCt: num, wb: num, tong: num, bh: num, tnTT: num, thue: num, tu: num, mh: num, thucLinh: num,
}).partial().extend({
  pc: z.record(num).optional(),
  chiTiet: z.array(z.tuple([chu(200), num])).max(200).optional(),
});
const pdcS = z.object({
  ky: kyS,
  ly: chu(600).min(1, 'Ghi lý do điều chỉnh'),
  gt: chu(60).default(''),
  dong: z.array(z.object({
    ma: maS,
    kieu: z.enum(['them', 'bot', 'muon', 'kpi', 'kpiso']),
    ngay: chu(10).default(''),
    so: z.union([z.literal(0.5), z.literal(1)]).default(1),
    code: z.string().regex(/^[A-Za-z0-9_]{0,24}$/).default(''),
    moi: z.number().finite().min(0).max(1e13).default(0),
  })).min(1, 'Chưa có dòng điều chỉnh nào').max(500),
  hang: z.array(z.object({ ma: maS, goc: num.nullable(), truoc: dongLuongS, sau: dongLuongS })).max(300).default([]),
});

luongPhieuRoutes.post('/pdc', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  await canHrOr403(db, auth);
  const b = await than(c.req, pdcS);
  const laKpi = b.dong.map((x) => x.kieu === 'kpi' || x.kieu === 'kpiso');
  if (laKpi.some((x) => x !== laKpi[0])) throw badRequest('LOAI', 'Phiếu công và phiếu KPI lập riêng');
  const loai = laKpi[0] ? 'KPI' : 'Công';
  const m = await mainNs(db);
  const { hr } = await docHr(db);
  const mas = [...new Set(b.dong.map((x) => x.ma))];
  const seen = new Set<string>();
  for (const x of b.dong) {
    const ten = m.staff.find((s) => s.ma === x.ma)?.ten;
    if (!ten) throw badRequest('MA', `Không có nhân viên ${x.ma}`);
    if (daChi(hr, b.ky, x.ma)) throw conflict('DA_TRA_LUONG', `${ten} đã được trả lương tháng ${thang(b.ky)}, tháng này đã khóa`);
    if (x.kieu === 'them' || x.kieu === 'bot' || x.kieu === 'muon') {
      if (!x.ngay.startsWith(b.ky + '-')) throw badRequest('NGAY', `${ten}: chọn ngày trong tháng ${thang(b.ky)}`);
      if (!hr.cc?.[b.ky]?.[x.ma]) throw conflict('CHUA_CHOT_CONG', `${ten} chưa có dòng chốt công tháng ${thang(b.ky)}`);
    }
    const k = `${x.ma}|${x.kieu}|${x.ngay}|${x.code}`;
    if (seen.has(k)) throw badRequest('TRUNG', `${ten}: có hai dòng trùng nhau`);
    seen.add(k);
  }
  for (const ma of mas) {
    const row = hr.payroll?.[b.ky]?.rows?.find((r) => r?.ma === ma);
    const h = b.hang.find((x) => x.ma === ma);
    if (row && (!h || h.goc === null || Math.abs((Number(row.thucLinh) || 0) - h.goc) > 0.5)) throw conflict('BANG_LUONG_DOI', 'Bảng lương vừa đổi, tải lại trang rồi lập phiếu');
  }
  let so = 0;
  const d = await sua(db, auth.user.id, (x) => {
    const trung = mas.find((ma) => choDuyet(x, b.ky, ma));
    if (trung) throw conflict('DANG_CHO', `${m.staff.find((s) => s.ma === trung)?.ten ?? trung} đang có phiếu chờ duyệt cho tháng này`);
    const dong = b.dong.map((r) => {
      let cu = 0;
      if (r.kieu === 'kpi') cu = Number(hr.thuong?.[b.ky]?.[r.ma]?.kpi) || 0;
      if (r.kieu === 'kpiso') {
        if (!x.so[b.ky]) throw conflict('SO_CHUA_CHOT', 'Số KPI tháng chưa chốt, sửa thẳng ở trang KPI');
        if (!r.code) throw badRequest('CHI_SO', 'Chọn chỉ số KPI');
        cu = x.so[b.ky]?.[r.ma]?.[r.code] ?? 0;
      }
      return { ...r, cu };
    });
    const g = b.gt ? x.gt.find((y) => y.id === b.gt) : undefined;
    if (b.gt && (!g || g.st !== 'moi' || g.ky !== b.ky || !mas.includes(g.ma))) throw conflict('GT', 'Giải trình này đã được xử lý');
    so = Math.max(0, ...x.pdc.map((p) => p.so)) + 1;
    const me = toi(auth);
    const p: Pdc = { id: newId(), so, ky: b.ky, loai, dong, hang: b.hang.filter((h) => mas.includes(h.ma)), ly: b.ly, gt: b.gt, st: 'cho', tra: '', ...me, duyetName: '', duyetAt: '' };
    x.pdc = [...x.pdc, p];
    if (g) g.st = 'lap';
  });
  await ghiNhan(db, auth, 'LUONG_PDC_TAO', b.ky, c.get('requestId'));
  if (!laCeo(auth)) {
    const giao = (await loadBacDuyet(db)).filter((x) => !mas.includes(x.maNS)).map((x) => x.crm);
    await bellTo(db, giao.length ? giao : await ceoIds(db), `Phiếu điều chỉnh ${loai} số ${so} tháng ${thang(b.ky)} chờ duyệt`, 'page:hr_pdc');
  }
  return ok(c, await xem(db, auth, d));
});

luongPhieuRoutes.post('/pdc/xu-ly', async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const b = await than(c.req, z.object({ id: chu(60), viec: z.enum(['duyet', 'tra', 'rut']), ly: chu(600).default('') }));
  const p = (await doc(db)).d.pdc.find((y) => y.id === b.id);
  const duocDuyet = laCeo(auth) || (await loadBacDuyet(db)).some((x) => x.crm === auth.user.id);
  if (b.viec === 'rut') {
    if (!(await canHr(db, auth))) throw forbidden();
  } else if (!duocDuyet) throw forbidden('Chỉ CEO hoặc người được giao duyệt');
  if (!p || p.st !== 'cho') throw notFound('Phiếu này đã được xử lý');
  if (b.viec === 'rut' && p.by !== auth.user.id && !laCeo(auth)) throw forbidden('Chỉ người lập hoặc CEO rút được');
  if (b.viec === 'tra' && !b.ly) throw badRequest('LY', 'Ghi vì sao trả lại');
  const mas = [...new Set(p.dong.map((x) => x.ma))];
  if (b.viec === 'duyet') {
    const { ma } = await toiLa(db, auth);
    if (!laCeo(auth) && mas.includes(ma)) throw forbidden('Phiếu có dòng lương của chính bạn, CEO duyệt');
    await suaHr(db, auth.user.id, (hr) => apPhieu(hr, p));
  }
  const me = toi(auth);
  const d = await sua(db, auth.user.id, (x) => {
    const y = x.pdc.find((z0) => z0.id === b.id);
    if (!y || y.st !== 'cho') throw notFound('Phiếu này đã được xử lý');
    const g = y.gt ? x.gt.find((z0) => z0.id === y.gt) : undefined;
    if (b.viec !== 'duyet') {
      Object.assign(y, { st: b.viec === 'tra' ? 'tra' : 'rut', tra: b.ly, duyetName: me.byName, duyetAt: me.at });
      if (g) g.st = 'moi';
      return;
    }
    Object.assign(y, { st: 'ok', duyetName: me.byName, duyetAt: me.at });
    if (g) Object.assign(g, { st: 'xong', tl: `Đã chỉnh theo phiếu số ${y.so}`, tlName: me.byName, tlAt: me.at });
    for (const ma of mas) delete x.xn[y.ky]?.[ma];
    const soKy = x.so[y.ky];
    const kpiso = y.dong.filter((r) => r.kieu === 'kpiso');
    if (!soKy || !kpiso.length) return;
    const t = (x.kpi[y.ky] ??= { o: {}, chot: null, nk: [] });
    for (const r of kpiso) {
      const o = (soKy[r.ma] ??= {});
      o[r.code] = r.moi;
      tinhSoDigital(o);
      const key = `${r.ma}|${r.code}`;
      const cu = t.o[key];
      t.o[key] = { ...(cu ?? { src: 'tay' as const }), v: r.moi, st: 'ok', goc: cu?.goc ?? r.cu, ghi: `Phiếu điều chỉnh số ${y.so}`, byName: me.byName, at: me.at };
    }
    ghiNk(t, me, `chỉnh ${kpiso.length} số theo phiếu số ${y.so}`);
  });
  await ghiNhan(db, auth, 'LUONG_PDC_' + b.viec.toUpperCase(), p.ky, c.get('requestId'));
  const chu2 = `Phiếu điều chỉnh ${p.loai} số ${p.so} tháng ${thang(p.ky)}`;
  if (b.viec !== 'rut' && p.by !== auth.user.id) await bellTo(db, [p.by], `${chu2} ${b.viec === 'duyet' ? 'đã được duyệt' : `bị trả lại: ${b.ly.slice(0, 80)}`}`, 'page:hr_pdc');
  if (b.viec === 'duyet') await bellTo(db, await idCua(db, mas), `${chu2} đã duyệt, xem lại phiếu lương của bạn`, 'page:pl_toi');
  return ok(c, await xem(db, auth, d));
});
