/**
 * THIẾT BỊ THEO TỪNG MÁY (chị Hoa duyệt demo 11/12/2026). Giao diện: hub/src/dodung.js (phần "Thiết bị", "Ai đang giữ", "Kiểm kê").
 * - Mỗi máy một mã (LT-001…), tem QR mở thẳng thẻ máy. Ai giữ, để ở đâu, tình trạng, lịch sử, sửa chữa, kiểm kê quét mã.
 * - Quản lý: HCNS (như đồ dùng) cho cả hai nơi; Kho (quyền sx.kiemke) cho Nhà máy. Người giữ bấm "Đã nhận".
 * - Không đụng sổ Tài sản & CCDC của Kế toán: máy chỉ trỏ về món ở danh mục đồ dùng (item_id). Báo hỏng, mất: chuông cho Kế toán.
 */
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { requirePermission } from '../middleware/rbac';
import { bell, hrIds, viewer, type DdViewer } from './doDung';

export const thietBiRoutes = new Hono<AppEnv>();
thietBiRoutes.use('*', requirePermission('hub.access'));

type Noi = 'vp' | 'nm';
type TbRow = {
  id: string; ma: string; ten: string; nhom: string; item_id: string | null; noi: Noi; cho: string; giu_id: string | null; giu_name: string;
  giu_tu: string | null; nhan_at: string | null; tt: string; ngay_mua: string | null; bh_den: string | null; ghi_chu: string;
};
const NOI: Record<Noi, string> = { vp: 'Văn phòng', nm: 'Nhà máy' };
const TT: Record<string, string> = { tot: 'Tốt', cu: 'Cũ, trầy', sua: 'Đang sửa', hong: 'Hỏng', mat: 'Mất', tl: 'Đã thanh lý' };
/** Nhóm thiết bị và tiền tố mã (chị duyệt trong demo). */
export const TB_NHOM: Record<string, string> = {
  Laptop: 'LT', 'Máy tính bàn': 'PC', 'Điện thoại': 'DT', 'Thiết bị quay': 'MQ', 'Máy in': 'MI', 'Điều hoà': 'DH', 'Máy móc xưởng': 'MX', Khác: 'TB',
};
const KQ = ['khop', 'hong', 'sai', 'khong'] as const;
const KQ_TXT: Record<string, string> = { khop: 'Khớp', hong: 'Hỏng', sai: 'Sai chỗ', khong: 'Không thấy' };

const str = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
const isNoi = (v: unknown): v is Noi => v === 'vp' || v === 'nm';
const isYm = (v: unknown) => v === '' || v == null || (typeof v === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(v));
const nowVn = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16);
const idNew = () => 'tb' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

/** HCNS quản lý cả hai nơi; Kho quản lý máy ở Nhà máy. */
const canQl = (v: DdViewer, noi: Noi) => v.hr || (v.kho && noi === 'nm');
const canXem = (v: DdViewer) => v.hr || v.kho || v.kt;
const needQl = (v: DdViewer, noi: Noi) => {
  if (!canQl(v, noi)) throw forbidden(noi === 'nm' ? 'Chỉ HCNS, Kho hoặc CEO làm việc này' : 'Chỉ HCNS hoặc CEO làm việc này');
};

/** Mã mới theo nhóm: tiền tố + số lớn nhất đang có + 1. */
export function maTb(nhom: string, daCo: string[]): string {
  const p = (TB_NHOM[nhom] ?? 'TB') + '-';
  const n = daCo.filter((m) => m.startsWith(p)).map((m) => Number(m.slice(p.length))).filter((x) => Number.isFinite(x));
  return p + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0');
}

async function getTb(db: D1Database, id: string): Promise<TbRow> {
  const t = await db.prepare('SELECT * FROM dd_tb WHERE id = ? OR ma = UPPER(?)').bind(id, id.trim()).first<TbRow>();
  if (!t) throw notFound('Không thấy thiết bị');
  return t;
}
const lsSt = (db: D1Database, tb: string, kind: string, txt: string, v: DdViewer, at: string, chi_phi: number | null = null) =>
  db.prepare('INSERT INTO dd_tb_ls (tb_id, kind, txt, chi_phi, by_id, by_name, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(tb, kind, txt, chi_phi, v.id, v.name, at);
async function ktIds(db: D1Database): Promise<string[]> {
  const r = await db.prepare("SELECT DISTINCT user_id AS id FROM user_permissions WHERE permission = 'order.accounting.confirm'").all<{ id: string }>();
  return (r.results ?? []).map((x) => x.id);
}

/* ================= Đọc ================= */
thietBiRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const all = canXem(v);
  const [tb, ls, kk, kq] = await Promise.all([
    all ? db.prepare('SELECT * FROM dd_tb ORDER BY ma').all<TbRow>() : db.prepare('SELECT * FROM dd_tb WHERE giu_id = ? ORDER BY ma').bind(v.id).all<TbRow>(),
    db.prepare(all ? 'SELECT * FROM dd_tb_ls ORDER BY id' : 'SELECT l.* FROM dd_tb_ls l JOIN dd_tb t ON t.id = l.tb_id WHERE t.giu_id = ? ORDER BY l.id').bind(...(all ? [] : [v.id])).all<Record<string, unknown>>(),
    all ? db.prepare('SELECT * FROM dd_kk ORDER BY created_at DESC LIMIT 40').all<Record<string, unknown>>() : Promise.resolve({ results: [] as Record<string, unknown>[] }),
    all ? db.prepare("SELECT q.* FROM dd_kk_kq q JOIN dd_kk k ON k.id = q.kk_id WHERE k.created_at >= ?").bind(new Date(Date.now() - 400 * 864e5).toISOString()).all<Record<string, unknown>>() : Promise.resolve({ results: [] as Record<string, unknown>[] }),
  ]);
  const L = new Map<string, Record<string, unknown>[]>();
  for (const x of ls.results ?? []) (L.get(String(x.tb_id)) ?? L.set(String(x.tb_id), []).get(String(x.tb_id))!).push(x);
  const Q = new Map<string, Record<string, string>>();
  for (const x of kq.results ?? []) (Q.get(String(x.kk_id)) ?? Q.set(String(x.kk_id), {}).get(String(x.kk_id))!)[String(x.tb_id)] = String(x.kq);
  return ok(c, {
    me: { id: v.id, hr: v.hr, kho: v.kho, kt: v.kt, ceo: v.ceo, xem: all },
    nhom: Object.keys(TB_NHOM),
    // nghi: người giữ có tài khoản mà không còn trong danh sách nhân sự đang làm (đã nghỉ, đã khóa).
    tb: (tb.results ?? []).map((t) => ({ ...t, nghi: !!t.giu_id && !v.m.users[t.giu_id], ls: L.get(t.id) ?? [] })),
    kk: (kk.results ?? []).map((k) => ({ ...k, kq: Q.get(String(k.id)) ?? {} })),
  });
});

/* ================= Thêm, sửa thông tin ================= */
function tbBody(b: Record<string, unknown>) {
  const ten = str(b.ten, 160);
  if (!ten) throw badRequest('TB_BAD', 'Nhập tên thiết bị');
  if (!isNoi(b.noi)) throw badRequest('TB_BAD', 'Chọn Văn phòng hoặc Nhà máy');
  const nhom = TB_NHOM[str(b.nhom)] ? str(b.nhom) : 'Khác';
  if (!isYm(b.ngay_mua) || !isYm(b.bh_den)) throw badRequest('TB_BAD', 'Ngày mua, bảo hành ghi dạng năm-tháng');
  return { ten, nhom, noi: b.noi, cho: str(b.cho, 120), ngay_mua: str(b.ngay_mua, 10) || null, bh_den: str(b.bh_den, 10) || null, ghi_chu: str(b.ghi_chu, 500), item_id: str(b.item_id, 40) || null };
}
thietBiRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const b = tbBody(await c.req.json<Record<string, unknown>>().catch(() => ({})));
  needQl(v, b.noi);
  if (b.item_id && !(await db.prepare('SELECT 1 FROM dd_item WHERE id = ?').bind(b.item_id).first())) throw badRequest('TB_BAD', 'Không thấy món ở danh mục đồ dùng');
  const daCo = ((await db.prepare('SELECT ma FROM dd_tb').all<{ ma: string }>()).results ?? []).map((x) => x.ma);
  const ma = maTb(b.nhom, daCo);
  const id = idNew();
  const at = nowVn();
  await db.batch([
    db
      .prepare('INSERT INTO dd_tb (id, ma, ten, nhom, item_id, noi, cho, tt, ngay_mua, bh_den, ghi_chu, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, ma, b.ten, b.nhom, b.item_id, b.noi, b.cho, 'tot', b.ngay_mua, b.bh_den, b.ghi_chu, v.id, at, at),
    lsSt(db, id, 'them', `Thêm vào danh sách · ${NOI[b.noi]}${b.cho ? ' · ' + b.cho : ''}`, v, at),
  ]);
  return ok(c, { id, ma });
});
thietBiRoutes.put('/:id', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  const b = tbBody(await c.req.json<Record<string, unknown>>().catch(() => ({})));
  needQl(v, t.noi);
  needQl(v, b.noi);
  const at = nowVn();
  const doi = [t.noi !== b.noi || t.cho !== b.cho ? `chỗ để ${NOI[b.noi]}${b.cho ? ' · ' + b.cho : ''}` : '', t.ten !== b.ten ? 'tên' : ''].filter(Boolean).join(', ');
  await db.batch([
    db.prepare('UPDATE dd_tb SET ten = ?, nhom = ?, item_id = ?, noi = ?, cho = ?, ngay_mua = ?, bh_den = ?, ghi_chu = ?, updated_at = ? WHERE id = ?').bind(b.ten, b.nhom, b.item_id, b.noi, b.cho, b.ngay_mua, b.bh_den, b.ghi_chu, at, t.id),
    lsSt(db, t.id, 'sua_tt', 'Sửa thông tin' + (doi ? ': ' + doi : ''), v, at),
  ]);
  return ok(c, { id: t.id });
});

/** Xóa máy khai nhầm: chỉ khi chưa ai giữ và chưa có việc gì ngoài lần thêm, chưa vào đợt kiểm kê nào. */
thietBiRoutes.delete('/:id', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  needQl(v, t.noi);
  const ls = await db.prepare("SELECT COUNT(*) AS n FROM dd_tb_ls WHERE tb_id = ? AND kind <> 'them'").bind(t.id).first<{ n: number }>();
  const kk = await db.prepare('SELECT COUNT(*) AS n FROM dd_kk_kq WHERE tb_id = ?').bind(t.id).first<{ n: number }>();
  if (t.giu_name || (ls?.n ?? 0) > 0 || (kk?.n ?? 0) > 0) throw conflict('TB_CONFLICT', 'Máy đã có người giữ hoặc đã có lịch sử, không xóa được. Dùng Báo hỏng, mất (thanh lý).');
  await db.batch([db.prepare('DELETE FROM dd_tb_ls WHERE tb_id = ?').bind(t.id), db.prepare('DELETE FROM dd_tb WHERE id = ?').bind(t.id)]);
  return ok(c, { id: t.id });
});

/* ================= Cấp phát, thu hồi, xác nhận nhận ================= */
thietBiRoutes.post('/:id/cap', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  needQl(v, t.noi);
  if (['sua', 'hong', 'mat', 'tl'].includes(t.tt)) throw conflict('TB_CONFLICT', `Máy đang ở trạng thái ${TT[t.tt]}, không cấp phát được`);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const giuId = str(b.giu_id, 60) || null;
  const giuName = giuId ? v.m.users[giuId]?.name ?? '' : str(b.giu_name, 80);
  if (giuId && !v.m.users[giuId]) throw badRequest('TB_BAD', 'Người nhận không có trong danh sách nhân sự đang làm');
  if (!giuName) throw badRequest('TB_BAD', 'Chọn người nhận');
  if (giuId && giuId === t.giu_id) throw conflict('TB_CONFLICT', 'Người này đang giữ máy rồi');
  const at = nowVn();
  const note = str(b.note, 200);
  const txt = (t.giu_name ? `Chuyển từ ${t.giu_name} sang ${giuName}` : `Cấp phát cho ${giuName}`) + (giuId ? ' · chờ người nhận xác nhận' : '') + (note ? ' · ' + note : '');
  await db.batch([
    db.prepare('UPDATE dd_tb SET giu_id = ?, giu_name = ?, giu_tu = ?, nhan_at = NULL, updated_at = ? WHERE id = ?').bind(giuId, giuName, at.slice(0, 10), at, t.id),
    lsSt(db, t.id, 'cap', txt, v, at),
  ]);
  if (giuId) await bell(db, [giuId], v.id, `Bạn được giao ${t.ma} · ${t.ten}. Mở Đồ dùng của tôi, bấm "Đã nhận" khi cầm máy.`, 'vp_toi');
  return ok(c, { id: t.id });
});
thietBiRoutes.post('/:id/nhan', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  if (t.giu_id !== v.id) throw forbidden('Máy này không giao cho bạn');
  if (t.nhan_at) return ok(c, { id: t.id });
  const at = nowVn();
  await db.batch([db.prepare('UPDATE dd_tb SET nhan_at = ?, updated_at = ? WHERE id = ?').bind(at, at, t.id), lsSt(db, t.id, 'nhan', `${v.name} xác nhận đã nhận máy`, v, at)]);
  return ok(c, { id: t.id });
});
thietBiRoutes.post('/:id/thu', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  needQl(v, t.noi);
  if (!t.giu_name) throw conflict('TB_CONFLICT', 'Máy không có ai giữ');
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const tt = ['tot', 'cu', 'hong', 'mat'].includes(String(b.tt)) ? String(b.tt) : 'tot';
  const cho = str(b.cho, 120) || t.cho;
  const at = nowVn();
  const note = str(b.note, 200);
  await db.batch([
    db.prepare('UPDATE dd_tb SET giu_id = NULL, giu_name = \'\', giu_tu = NULL, nhan_at = NULL, tt = ?, cho = ?, updated_at = ? WHERE id = ?').bind(tt, cho, at, t.id),
    lsSt(db, t.id, 'thu', `Thu hồi từ ${t.giu_name} · ${tt === 'mat' ? 'không trả, mất' : TT[tt]}${cho ? ' · cất ở ' + cho : ''}${note ? ' · ' + note : ''}`, v, at),
  ]);
  if (tt === 'hong' || tt === 'mat') await baoKt(db, v, t, tt);
  return ok(c, { id: t.id });
});

/* ================= Sửa chữa, hỏng, mất ================= */
thietBiRoutes.post('/:id/sua', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  needQl(v, t.noi);
  if (['sua', 'mat', 'tl'].includes(t.tt)) throw conflict('TB_CONFLICT', `Máy đang ở trạng thái ${TT[t.tt]}`);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const loi = str(b.loi, 200);
  if (!loi) throw badRequest('TB_BAD', 'Ghi lỗi của máy');
  const at = nowVn();
  await db.batch([
    db.prepare("UPDATE dd_tb SET tt = 'sua', updated_at = ? WHERE id = ?").bind(at, t.id),
    lsSt(db, t.id, 'gui_sua', `Gửi sửa: ${loi}${str(b.noi_sua) ? ' · ' + str(b.noi_sua, 120) : ''}`, v, at),
  ]);
  return ok(c, { id: t.id });
});
thietBiRoutes.post('/:id/ve', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  needQl(v, t.noi);
  if (t.tt !== 'sua') throw conflict('TB_CONFLICT', 'Máy không ở trạng thái đang sửa');
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const tt = b.tt === 'hong' ? 'hong' : 'tot';
  const tien = Math.max(0, Math.round(Number(b.chi_phi) || 0));
  const at = nowVn();
  await db.batch([
    db.prepare('UPDATE dd_tb SET tt = ?, updated_at = ? WHERE id = ?').bind(tt, at, t.id),
    lsSt(db, t.id, 've', `Nhận về từ sửa · ${tt === 'tot' ? 'sửa xong, dùng được' : 'không sửa được'}${tien ? ' · chi phí ' + tien.toLocaleString('vi-VN') + ' đ' : ''}`, v, at, tien || null),
  ]);
  if (tt === 'hong') await baoKt(db, v, t, 'hong');
  return ok(c, { id: t.id });
});
thietBiRoutes.post('/:id/bao', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const t = await getTb(db, c.req.param('id'));
  needQl(v, t.noi);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const tt = b.tt === 'mat' ? 'mat' : b.tt === 'tl' ? 'tl' : 'hong';
  if (t.tt === tt) throw conflict('TB_CONFLICT', 'Máy đã ở trạng thái này');
  const at = nowVn();
  const note = str(b.note, 200);
  await db.batch([
    db.prepare("UPDATE dd_tb SET tt = ?, giu_id = CASE WHEN ? = 'tl' THEN NULL ELSE giu_id END, giu_name = CASE WHEN ? = 'tl' THEN '' ELSE giu_name END, updated_at = ? WHERE id = ?").bind(tt, tt, tt, at, t.id),
    lsSt(db, t.id, tt === 'tl' ? 'tl' : tt, `Báo ${TT[tt].toLowerCase()}${note ? ': ' + note : ''}${tt !== 'tl' ? ' · Kế toán ghi giảm nếu có trong sổ' : ''}`, v, at),
  ]);
  if (tt !== 'tl') await baoKt(db, v, t, tt);
  return ok(c, { id: t.id });
});
/** Hỏng, mất: chuông cho Kế toán (ghi giảm ở sổ Tài sản & CCDC nếu món có trong sổ) và HCNS. */
async function baoKt(db: D1Database, v: DdViewer, t: TbRow, tt: string) {
  const kt = t.item_id ? await db.prepare('SELECT kt FROM dd_item WHERE id = ?').bind(t.item_id).first<{ kt: string | null }>() : null;
  const ids = [...hrIds(v.m), ...(kt?.kt ? await ktIds(db) : [])];
  await bell(db, [...new Set(ids)], v.id, `${t.ma} · ${t.ten} báo ${TT[tt].toLowerCase()} (${NOI[t.noi]}).${kt?.kt ? ' Kế toán ghi giảm ở Tài sản & CCDC.' : ''}`, 'vp_tq');
}

/* ================= Kiểm kê ================= */
thietBiRoutes.post('/kk', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  if (!isNoi(b.noi)) throw badRequest('TB_BAD', 'Chọn Văn phòng hoặc Nhà máy');
  needQl(v, b.noi);
  if (await db.prepare("SELECT 1 FROM dd_kk WHERE noi = ? AND st = 'dang'").bind(b.noi).first()) throw conflict('TB_CONFLICT', `${NOI[b.noi]} đang có đợt kiểm kê chưa chốt`);
  const nam = nowVn().slice(0, 4);
  const n = (await db.prepare('SELECT COUNT(*) AS n FROM dd_kk WHERE id LIKE ?').bind(`KK-${nam}-%`).first<{ n: number }>())?.n ?? 0;
  const id = `KK-${nam}-${String(n + 1).padStart(2, '0')}`;
  const ten = str(b.ten, 120) || `Kiểm kê ${NOI[b.noi]}`;
  await db.prepare("INSERT INTO dd_kk (id, ten, noi, st, by_name, created_at) VALUES (?, ?, ?, 'dang', ?, ?)").bind(id, ten, b.noi, v.name, nowVn()).run();
  return ok(c, { id });
});
async function getKk(db: D1Database, id: string) {
  const k = await db.prepare('SELECT * FROM dd_kk WHERE id = ?').bind(id).first<{ id: string; noi: Noi; st: string; ten: string }>();
  if (!k) throw notFound('Không thấy đợt kiểm kê');
  if (k.st !== 'dang') throw conflict('TB_CONFLICT', 'Đợt kiểm kê đã chốt');
  return k;
}
thietBiRoutes.post('/kk/:id/quet', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const k = await getKk(db, c.req.param('id'));
  needQl(v, k.noi);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const t = await getTb(db, str(b.tb, 60));
  const kq = (KQ as readonly string[]).includes(String(b.kq)) ? String(b.kq) : 'khop';
  // Máy của nơi khác quét được ở đây: ghi "Sai chỗ".
  const kq2 = t.noi !== k.noi && kq === 'khop' ? 'sai' : kq;
  await db
    .prepare('INSERT INTO dd_kk_kq (kk_id, tb_id, kq, note, by_name, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (kk_id, tb_id) DO UPDATE SET kq = excluded.kq, note = excluded.note, by_name = excluded.by_name, at = excluded.at')
    .bind(k.id, t.id, kq2, str(b.note, 200), v.name, nowVn())
    .run();
  return ok(c, { tb: t.ma, ten: t.ten, kq: kq2, kq_txt: KQ_TXT[kq2] });
});
thietBiRoutes.post('/kk/:id/chot', async (c) => {
  const db = c.env.DB;
  const v = await viewer(db, c.get('auth'));
  const k = await getKk(db, c.req.param('id'));
  needQl(v, k.noi);
  const tb = (await db.prepare("SELECT id, ma, ten, tt FROM dd_tb WHERE noi = ? AND tt <> 'tl'").bind(k.noi).all<{ id: string; ma: string; ten: string; tt: string }>()).results ?? [];
  const kq = new Map(((await db.prepare('SELECT tb_id, kq FROM dd_kk_kq WHERE kk_id = ?').bind(k.id).all<{ tb_id: string; kq: string }>()).results ?? []).map((x) => [x.tb_id, x.kq]));
  const at = nowVn();
  const st: D1PreparedStatement[] = [];
  for (const t of tb) {
    const r = kq.get(t.id);
    if (!r) {
      // Máy đang gửi sửa thì không có ở chỗ: không tính là không thấy.
      if (t.tt === 'sua' || t.tt === 'mat') continue;
      st.push(db.prepare("INSERT INTO dd_kk_kq (kk_id, tb_id, kq, by_name, at) VALUES (?, ?, 'khong', ?, ?)").bind(k.id, t.id, v.name, at));
      st.push(lsSt(db, t.id, 'kk', `Kiểm kê ${k.id}: không thấy`, v, at));
    } else if (r === 'hong' && t.tt !== 'hong') {
      st.push(db.prepare("UPDATE dd_tb SET tt = 'hong', updated_at = ? WHERE id = ?").bind(at, t.id));
      st.push(lsSt(db, t.id, 'kk', `Kiểm kê ${k.id}: hỏng`, v, at));
    } else if (r !== 'khop') st.push(lsSt(db, t.id, 'kk', `Kiểm kê ${k.id}: ${KQ_TXT[r]}`, v, at));
  }
  st.push(db.prepare("UPDATE dd_kk SET st = 'chot', chot_at = ?, chot_name = ? WHERE id = ?").bind(at, v.name, k.id));
  await db.batch(st);
  return ok(c, { id: k.id });
});
