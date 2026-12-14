import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv } from '../env';
import { auditStatement } from '../lib/audit';
import { canTuyenDung } from '../lib/hrAccess';
import { badRequest, forbidden, notFound, ok } from '../lib/http';
import { newId } from '../lib/ids';
import { requirePermission } from '../middleware/rbac';
import { callAi } from '../lib/orderReader';
import { ancestors, children, copyAsDoc, createFolder, exportDocText, fileInfo, moveItem, saKey, trashFile, uploadFile } from '../services/gdrive';
type SaKey = NonNullable<ReturnType<typeof saKey>>;

/**
 * Tuyển dụng (Hành chính – Nhân sự › Tuyển dụng, hub/src/tuyendung.js). CEO duyệt demo 12/12/2026.
 * - HCNS, kế toán, CEO (canHr): xem và sửa kế hoạch, vị trí, ứng viên, onboarding, phiếu đánh giá.
 * - Nhân viên mới (tài khoản đã gắn với hồ sơ ứng viên): chỉ xem onboarding của mình và bấm Xác nhận.
 */
export const tuyenDungRoutes = new Hono<AppEnv>();
tuyenDungRoutes.use('*', requirePermission('hub.access'));

const BUOC = ['cv', 'loc', 'hen', 'pv', 'offer', 'nhan', 'tv', 'qua', 'loai'];
const MAX_TEXT = 20_000;
const MAX_JSON = 60_000;

/* Cột được sửa: [tên cột, kiểu]. 's' chữ, 'n' số, 'j' JSON (lưu dạng chữ). */
const VT_COLS: Record<string, 's' | 'n' | 'j'> = {
  th: 's', ten: 's', pb: 's', can_sl: 'n', han: 's', thu_nhap: 's', bh: 's', ngan_sach: 'n', phu_trach: 's', tt: 'n',
  jd_tt: 's', jd: 's', jd_link: 's', bai: 'j', ob_rieng: 'j', kpi: 'j', ghi: 's',
};
const UV_COLS: Record<string, 's' | 'n' | 'j'> = {
  vitri_id: 's', ten: 's', sdt: 's', email: 's', nguon: 's', nop: 's', buoc: 's', cv_link: 's', cv_text: 's', diem: 'n', diem_ct: 'j', ghi: 's',
  pv: 'j', cau_hoi: 'j', pv_cham: 'j', tv: 'j', ob: 'j', dg: 'j', lich_su: 'j', user_id: 's',
};
const JSON_VT = ['bai', 'ob_rieng', 'kpi'];
const JSON_UV = ['diem_ct', 'pv', 'cau_hoi', 'pv_cham', 'tv', 'ob', 'dg', 'lich_su'];

function parse(v: unknown) {
  if (typeof v !== 'string' || !v) return null;
  try { return JSON.parse(v); } catch { return null; }
}
function shape<T extends Record<string, unknown>>(r: T, jsonCols: string[]) {
  const o: Record<string, unknown> = { ...r };
  for (const k of jsonCols) o[k] = parse(r[k]);
  return o;
}

/** Lọc thân yêu cầu theo danh sách cột; trả cặp [cột, giá trị] đã chuẩn hóa. */
export function pickCols(body: Record<string, unknown>, cols: Record<string, 's' | 'n' | 'j'>): [string, unknown][] {
  const out: [string, unknown][] = [];
  for (const [k, t] of Object.entries(cols)) {
    if (!(k in body)) continue;
    const v = body[k];
    if (t === 'n') {
      if (v === null || v === '') { out.push([k, null]); continue; }
      const n = Number(v);
      if (!Number.isFinite(n)) throw badRequest('VALIDATION_FAILED', `Ô ${k} phải là số`);
      out.push([k, n]);
    } else if (t === 'j') {
      const s = v == null ? '' : JSON.stringify(v);
      if (s.length > MAX_JSON) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
      out.push([k, s]);
    } else {
      const s = v == null ? '' : String(v);
      if (s.length > MAX_TEXT) throw badRequest('TOO_LARGE', 'Nội dung quá dài');
      out.push([k, s.trim()]);
    }
  }
  return out;
}

async function mustHr(c: { env: AppEnv['Bindings']; get: (k: 'auth') => AppEnv['Variables']['auth'] }) {
  if (!(await canTuyenDung(c.env.DB, c.get('auth')))) throw forbidden('Chỉ HCNS, kế toán, CEO và người được cấp quyền Tuyển dụng');
}

/* ---------- Toàn bộ dữ liệu cho trang Tuyển dụng ---------- */
tuyenDungRoutes.get('/all', async (c) => {
  await mustHr(c);
  const db = c.env.DB;
  const [v, u, f] = await Promise.all([
    db.prepare('SELECT * FROM td_vitri ORDER BY th, created_at').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM td_ungvien ORDER BY nop DESC, created_at DESC LIMIT 5000').all<Record<string, unknown>>(),
    db.prepare('SELECT key, data, updated_at FROM td_cfg').all<{ key: string; data: string; updated_at: string }>(),
  ]);
  const cfg: Record<string, unknown> = {};
  for (const r of f.results ?? []) cfg[r.key] = parse(r.data);
  return ok(c, {
    vitri: (v.results ?? []).map((r) => shape(r, JSON_VT)),
    ungvien: (u.results ?? []).map((r) => shape(r, JSON_UV)),
    cfg,
  });
});

/* ---------- Vị trí (kế hoạch) ---------- */
tuyenDungRoutes.post('/vitri', async (c) => {
  await mustHr(c);
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const cols = pickCols(body, VT_COLS).filter(([k]) => k !== 'th' && k !== 'ten');
  const ten = String(body.ten ?? '').trim();
  const th = String(body.th ?? '').trim();
  if (!ten) throw badRequest('VALIDATION_FAILED', 'Nhập tên vị trí');
  if (!/^\d{4}-\d{2}$/.test(th)) throw badRequest('VALIDATION_FAILED', 'Chọn tháng tuyển');
  const id = newId();
  const now = nowIso();
  const names = ['id', 'th', 'ten', ...cols.map(([k]) => k), 'created_at', 'created_by', 'updated_at', 'updated_by'];
  const vals = [id, th, ten, ...cols.map(([, v]) => v), now, auth.user.id, now, auth.user.id];
  await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO td_vitri (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`).bind(...vals),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'TD_VITRI_ADD', entityType: 'TD_VITRI', entityId: id, after: { ten, th }, requestId: c.get('requestId') }),
  ]);
  return ok(c, { id });
});

tuyenDungRoutes.put('/vitri/:id', async (c) => {
  await mustHr(c);
  const auth = c.get('auth');
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const cols = pickCols(body, VT_COLS);
  if (!cols.length) throw badRequest('VALIDATION_FAILED', 'Không có gì để lưu');
  if (cols.some(([k, v]) => k === 'ten' && !v)) throw badRequest('VALIDATION_FAILED', 'Nhập tên vị trí');
  const r = await c.env.DB.prepare(`UPDATE td_vitri SET ${cols.map(([k]) => k + ' = ?').join(', ')}, updated_at = ?, updated_by = ? WHERE id = ?`)
    .bind(...cols.map(([, v]) => v), nowIso(), auth.user.id, id)
    .run();
  if (!r.meta.changes) throw notFound('Không tìm thấy vị trí');
  return ok(c, { ok: true });
});

tuyenDungRoutes.delete('/vitri/:id', async (c) => {
  await mustHr(c);
  const auth = c.get('auth');
  const id = c.req.param('id');
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM td_ungvien WHERE vitri_id = ?').bind(id).first<{ n: number }>();
  if ((n?.n ?? 0) > 0) throw badRequest('HAS_CANDIDATES', 'Vị trí đã có ứng viên, chỉ đổi trạng thái được, không xóa');
  const old = await c.env.DB.prepare('SELECT ten, th FROM td_vitri WHERE id = ?').bind(id).first();
  if (!old) throw notFound('Không tìm thấy vị trí');
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM td_vitri WHERE id = ?').bind(id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'TD_VITRI_DELETE', entityType: 'TD_VITRI', entityId: id, before: old, requestId: c.get('requestId') }),
  ]);
  return ok(c, { ok: true });
});

/* ---------- Ứng viên ---------- */
tuyenDungRoutes.post('/uv', async (c) => {
  await mustHr(c);
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const cols = pickCols(body, UV_COLS).filter(([k]) => !['ten', 'vitri_id', 'nop', 'user_id'].includes(k));
  const ten = String(body.ten ?? '').trim();
  const vitri = String(body.vitri_id ?? '');
  const nop = String(body.nop ?? '').trim() || nowIso().slice(0, 10);
  if (ten.length < 2) throw badRequest('VALIDATION_FAILED', 'Nhập họ tên ứng viên');
  if (!(await c.env.DB.prepare('SELECT 1 FROM td_vitri WHERE id = ?').bind(vitri).first())) throw badRequest('VALIDATION_FAILED', 'Chọn vị trí');
  const buoc = cols.find(([k]) => k === 'buoc');
  if (buoc && !BUOC.includes(String(buoc[1]))) throw badRequest('VALIDATION_FAILED', 'Bước không hợp lệ');
  const id = newId();
  const now = nowIso();
  const names = ['id', 'vitri_id', 'ten', 'nop', ...cols.map(([k]) => k), 'created_at', 'created_by', 'updated_at', 'updated_by'];
  const vals = [id, vitri, ten, nop, ...cols.map(([, v]) => v), now, auth.user.id, now, auth.user.id];
  await c.env.DB.prepare(`INSERT INTO td_ungvien (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`).bind(...vals).run();
  return ok(c, { id });
});

tuyenDungRoutes.put('/uv/:id', async (c) => {
  await mustHr(c);
  const auth = c.get('auth');
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const cols = pickCols(body, UV_COLS);
  if (!cols.length) throw badRequest('VALIDATION_FAILED', 'Không có gì để lưu');
  const buoc = cols.find(([k]) => k === 'buoc');
  if (buoc && !BUOC.includes(String(buoc[1]))) throw badRequest('VALIDATION_FAILED', 'Bước không hợp lệ');
  if (cols.some(([k, v]) => k === 'ten' && String(v).length < 2)) throw badRequest('VALIDATION_FAILED', 'Nhập họ tên ứng viên');
  const r = await c.env.DB.prepare(`UPDATE td_ungvien SET ${cols.map(([k]) => k + ' = ?').join(', ')}, updated_at = ?, updated_by = ? WHERE id = ?`)
    .bind(...cols.map(([, v]) => v), nowIso(), auth.user.id, id)
    .run();
  if (!r.meta.changes) throw notFound('Không tìm thấy ứng viên');
  return ok(c, { ok: true });
});

tuyenDungRoutes.delete('/uv/:id', async (c) => {
  await mustHr(c);
  const auth = c.get('auth');
  const id = c.req.param('id');
  const old = await c.env.DB.prepare('SELECT ten, vitri_id, buoc, cv_link FROM td_ungvien WHERE id = ?').bind(id).first<{ buoc: string; cv_link: string | null }>();
  if (!old) throw notFound('Không tìm thấy ứng viên');
  if (['nhan', 'tv', 'qua'].includes(old.buoc)) throw badRequest('HIRED', 'Người đã nhận việc thì không xóa được');
  // CV nằm trong thư mục CV tuyển dụng thì bỏ vào thùng rác Drive cùng lúc (file ở chỗ khác thì để nguyên).
  let cvTrashed = false;
  const fid = driveFileId(old.cv_link);
  const key = fid ? saKey(c.env.GDRIVE_SA_JSON) : null;
  if (fid && key) {
    const up = await ancestors(key, fid);
    if (up.some((a) => a.id === CV_ROOT)) {
      cvTrashed = await trashFile(key, fid);
      if (!cvTrashed) throw badRequest('DRIVE_FAILED', 'Chưa bỏ được file CV vào thùng rác Drive, thử lại sau');
    }
  }
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM td_ungvien WHERE id = ?').bind(id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'TD_UV_DELETE', entityType: 'TD_UNGVIEN', entityId: id, before: old, requestId: c.get('requestId') }),
  ]);
  return ok(c, { ok: true, cvTrashed });
});

/* ---------- Mẫu onboarding, phiếu đánh giá (cấu hình chung) ---------- */
const CFG_KEYS = ['ob_mau', 'phieu', 'pv_tieuchi', 'offer_mau'];
tuyenDungRoutes.put('/cfg/:key', async (c) => {
  await mustHr(c);
  const key = c.req.param('key');
  if (!CFG_KEYS.includes(key)) throw notFound();
  const body = (await c.req.json().catch(() => ({}))) as { data?: unknown };
  const s = JSON.stringify(body.data ?? null);
  if (s.length > MAX_JSON) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  await c.env.DB.prepare(
    `INSERT INTO td_cfg (key, data, updated_at, updated_by) VALUES (?, ?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  )
    .bind(key, s, nowIso(), c.get('auth').user.id)
    .run();
  return ok(c, { ok: true });
});

/* ---------- Nhân viên mới: onboarding của tôi ---------- */
type ObState = { h?: Record<string, string>; n?: Record<string, string>; log?: string[] };

tuyenDungRoutes.get('/me', async (c) => {
  const auth = c.get('auth');
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.ten, u.buoc, u.tv, u.ob, v.ten AS vitri, v.id AS vitri_id, v.ob_rieng FROM td_ungvien u JOIN td_vitri v ON v.id = u.vitri_id
     WHERE u.user_id = ? AND u.buoc IN ('nhan', 'tv', 'qua') ORDER BY u.updated_at DESC`,
  )
    .bind(auth.user.id)
    .all<Record<string, unknown>>();
  const mau = await c.env.DB.prepare("SELECT data FROM td_cfg WHERE key = 'ob_mau'").first<{ data: string }>();
  return ok(c, { rows: (rows.results ?? []).map((r) => ({ ...r, tv: parse(r.tv), ob: parse(r.ob), ob_rieng: parse(r.ob_rieng) })), ob_mau: parse(mau?.data) });
});

/** Nhân viên mới bấm Xác nhận một việc HCNS đã làm (đã nhận tài liệu, đã được giới thiệu...). */
tuyenDungRoutes.post('/me/:id/xac-nhan', async (c) => {
  const auth = c.get('auth');
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as { key?: unknown };
  const key = String(body.key ?? '');
  if (!key || key.length > 300) throw badRequest('VALIDATION_FAILED', 'Thiếu việc cần xác nhận');
  const row = await c.env.DB.prepare('SELECT user_id, ob FROM td_ungvien WHERE id = ?').bind(id).first<{ user_id: string | null; ob: string }>();
  if (!row) throw notFound('Không tìm thấy hồ sơ');
  if (row.user_id !== auth.user.id) throw forbidden('Chỉ người được onboarding mới xác nhận được');
  const ob = (parse(row.ob) ?? {}) as ObState;
  if (!ob.h?.[key]) throw badRequest('NOT_SENT', 'HCNS chưa làm hoặc chưa gửi mục này');
  ob.n = { ...(ob.n ?? {}), [key]: nowIso() };
  await c.env.DB.prepare('UPDATE td_ungvien SET ob = ?, updated_at = ?, updated_by = ? WHERE id = ?')
    .bind(JSON.stringify(ob), nowIso(), auth.user.id, id)
    .run();
  return ok(c, { ok: true });
});

/* ---------- Duyệt CV: HCNS gửi CV cho một người duyệt (CEO, lead…), người đó xem và chọn Duyệt / Loại ----------
   Lưu trong diem_ct.rv = {to:{id,name}, by:{id,name}, at, kq?:"duyet"|"loai", nx?, kqAt?}. Người duyệt chỉ thấy CV gửi cho mình. */
type Rv = { to?: { id?: string; name?: string }; by?: { id?: string; name?: string }; at?: string; kq?: string; nx?: string; kqAt?: string };
tuyenDungRoutes.get('/review', async (c) => {
  const auth = c.get('auth');
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.ten, u.nguon, u.nop, u.buoc, u.cv_link, u.diem, u.diem_ct, v.ten AS vitri FROM td_ungvien u JOIN td_vitri v ON v.id = u.vitri_id
     WHERE (CASE WHEN json_valid(u.diem_ct) THEN json_extract(u.diem_ct, '$.rv.to.id') END) = ? ORDER BY u.nop DESC LIMIT 300`,
  ).bind(auth.user.id).all<Record<string, unknown>>();
  return ok(c, { rows: (rows.results ?? []).map((r) => ({ ...r, diem_ct: parse(r.diem_ct) })) });
});
tuyenDungRoutes.post('/review/:id', async (c) => {
  const auth = c.get('auth');
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as { kq?: unknown; nx?: unknown; name?: unknown };
  const kq = String(body.kq ?? '');
  const nx = String(body.nx ?? '').trim().slice(0, 2000);
  if (kq !== 'duyet' && kq !== 'loai') throw badRequest('VALIDATION_FAILED', 'Chọn Duyệt hoặc Loại');
  if (kq === 'loai' && !nx) throw badRequest('VALIDATION_FAILED', 'Ghi lý do loại để HCNS báo ứng viên');
  const row = await c.env.DB.prepare('SELECT ten, buoc, diem_ct, lich_su FROM td_ungvien WHERE id = ?').bind(id).first<{ ten: string; buoc: string; diem_ct: string; lich_su: string }>();
  if (!row) throw notFound('Không tìm thấy hồ sơ');
  const dc = (parse(row.diem_ct) ?? {}) as Record<string, unknown>;
  const rv = (dc.rv ?? {}) as Rv;
  if (rv.to?.id !== auth.user.id) throw forbidden('CV này không gửi cho bạn duyệt');
  if (rv.kq) throw badRequest('DONE', 'CV này đã có kết quả duyệt');
  const at = nowIso();
  dc.rv = { ...rv, kq, nx, kqAt: at };
  const ls = Array.isArray(parse(row.lich_su)) ? (parse(row.lich_su) as unknown[]) : [];
  const who = String(body.name ?? rv.to?.name ?? '').slice(0, 80);
  ls.push({ at, by: who, t: (kq === 'duyet' ? 'Duyệt CV: mời phỏng vấn' : 'Loại CV') + (nx ? ' · ' + nx.slice(0, 120) : '') });
  const buoc = row.buoc === 'cv' || row.buoc === 'loc' ? (kq === 'duyet' ? 'loc' : 'loai') : row.buoc;
  await c.env.DB.prepare('UPDATE td_ungvien SET diem_ct = ?, lich_su = ?, buoc = ?, updated_at = ?, updated_by = ? WHERE id = ?')
    .bind(JSON.stringify(dc), JSON.stringify(ls), buoc, at, auth.user.id, id)
    .run();
  return ok(c, { ok: true, buoc, rv: dc.rv });
});

/* ---------- AI: viết JD, bài đăng, chấm CV, soạn câu hỏi phỏng vấn ---------- */
const AILLA = 'AILLA Việt Nam (thành lập 2020) sản xuất và phân phối sản phẩm giặt giũ, tẩy rửa, chăm sóc nhà cửa và kiểm soát côn trùng sinh học AiBio. Công ty có 2 nhà máy riêng tại Thanh Oai, Hà Nội, bán qua TikTok Shop, Shopee, Facebook và hệ thống đại lý, nhà phân phối trên toàn quốc.';
const RULE = 'Viết tiếng Việt đời thường, rõ ràng, không dùng tiếng Anh, không bịa số liệu, không hứa điều công ty chưa có.';

/** Lấy khối JSON đầu tiên trong câu trả lời của máy. */
export function jsonIn(text: string): unknown {
  const m = text.match(/[\[{][\s\S]*[\]}]/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

tuyenDungRoutes.post('/ai', async (c) => {
  await mustHr(c);
  const body = (await c.req.json().catch(() => ({}))) as { kind?: string; vitri_id?: string; uv_id?: string };
  const v = await c.env.DB.prepare('SELECT * FROM td_vitri WHERE id = ?').bind(String(body.vitri_id ?? '')).first<Record<string, string>>();
  if (!v) throw notFound('Không tìm thấy vị trí');
  const uv = body.uv_id ? await c.env.DB.prepare('SELECT * FROM td_ungvien WHERE id = ?').bind(body.uv_id).first<Record<string, string>>() : null;
  const pos = `Vị trí: ${v.ten}. Phòng: ${v.pb}. Số người: ${v.can_sl}. Thu nhập: ${v.thu_nhap}. Đóng bảo hiểm: ${v.bh || 'chưa rõ'}. Đi làm trước: ${v.han || 'chưa rõ'}.`;
  const jd = v.jd ? `JD đã duyệt:\n${v.jd.slice(0, 6000)}` : 'Chưa có JD.';
  let prompt = '';
  if (body.kind === 'jd') {
    prompt = `${AILLA}\n${pos}\nViết JD theo mẫu AILLA gồm các mục: Giới thiệu công ty; Mô tả công việc (5–7 gạch đầu dòng); Yêu cầu bắt buộc; Ưu tiên; Quyền lợi (ghi đúng thu nhập đã cho); Cách ứng tuyển. ${RULE} Trả về văn bản thường (không dùng markdown, không dấu * hay #), viết hoa đúng chính tả tiếng Việt, mỗi mục một dòng tiêu đề, gạch đầu dòng bằng dấu -.`;
  } else if (body.kind === 'bai') {
    prompt = `${AILLA}\n${pos}\n${jd}\nViết một bài đăng tuyển ngắn (dưới 150 chữ) cho nhóm việc làm Facebook/Zalo: dòng đầu viết hoa tên vị trí, có nơi làm Hà Đông/Thanh Oai Hà Nội, thu nhập, 3 việc chính, yêu cầu chính, cách gửi CV. ${RULE}`;
  } else if (body.kind === 'cv') {
    if (!uv) throw badRequest('VALIDATION_FAILED', 'Thiếu ứng viên');
    if (!uv.cv_text) uv.cv_text = (await cvFileText(c.env, uv)) ?? '';
    if (!uv.cv_text) throw badRequest('NO_CV_TEXT', uv.cv_link ? 'Chưa đọc được chữ trong file CV (file mờ hoặc không phải file Drive), mở CV rồi ghi điểm tay' : 'Tải CV lên trước khi chấm');
    prompt = `${AILLA} Nơi làm việc theo JD; JD không ghi thì tính khoảng cách đi lại từ nơi ở của ứng viên tới nhà máy ở Thanh Oai, Hà Nội.\n${pos}\n${jd}\nCV ứng viên:\n${uv.cv_text.slice(0, 8000)}\nBạn là chuyên viên tuyển dụng kỹ tính. Đọc kỹ từng mốc thời gian, chức danh, công ty, số liệu trong CV; so với vị trí và JD.
Chấm theo 4 tiêu chí, mỗi tiêu chí 0–100, kèm lý do cụ thể dẫn chứng từ CV: "Kinh nghiệm đúng việc", "Kỹ năng theo JD", "Ổn định, gắn bó", "Khu vực, đi lại".
Rồi liệt kê: điểm mạnh; điểm yếu hoặc thiếu so với vị trí; nghi vấn cần làm rõ (khoảng trống thời gian, nhảy việc nhanh, chức danh hoặc số liệu khó tin, thông tin mâu thuẫn, kinh nghiệm không khớp ngành, thiếu thông tin quan trọng như nơi ở, mức lương mong muốn); câu hỏi phỏng vấn cụ thể để làm rõ từng nghi vấn; lưu ý cho HCNS (ví dụ cần gọi xác minh nơi làm cũ, khả năng đòi lương cao, đi lại xa).
Chỉ ghi điều có căn cứ trong CV, không bịa. Mỗi ý một câu ngắn, ghi rõ mốc hoặc chi tiết trong CV. CV không có thông tin thì ghi là chưa có thông tin.
Chỉ trả JSON dạng {"diem": số 0–100, "ct": [["tên tiêu chí", điểm, "lý do"], ...], "nhan_xet": "2–3 câu tổng quan", "manh": ["..."], "yeu": ["..."], "nghi_van": ["..."], "can_hoi": ["..."], "luu_y": ["..."]}.`;
  } else if (body.kind === 'pv') {
    if (!uv) throw badRequest('VALIDATION_FAILED', 'Thiếu ứng viên');
    if (!uv.cv_text) uv.cv_text = (await cvFileText(c.env, uv)) ?? '';
    prompt = `${AILLA}\n${pos}\n${jd}\nCV ứng viên ${uv.ten}:\n${(uv.cv_text || 'chưa có nội dung CV').slice(0, 6000)}\nSoạn 7 câu hỏi phỏng vấn riêng cho ứng viên này: 1 câu mở đầu, 2 câu hỏi từ chính CV (chỗ cần làm rõ), 2 câu chuyên môn theo JD, 1 câu tình huống, 1 câu về văn hóa và gắn bó. ${RULE} Chỉ trả JSON dạng [["Mở đầu","câu hỏi"],["Từ CV","..."],["Chuyên môn","..."],["Tình huống","..."],["Văn hóa","..."]].`;
  } else throw badRequest('VALIDATION_FAILED', 'Loại việc AI không hợp lệ');
  let text = '';
  try {
    text = await callAi(c.env, [{ type: 'text', text: prompt }]);
  } catch (e) {
    throw badRequest('AI_FAILED', String((e as Error).message) === 'AI_NOT_CONFIGURED' ? 'Chưa cài AI cho web' : 'AI đang bận, thử lại sau ít phút');
  }
  if (!text.trim()) throw badRequest('AI_EMPTY', 'AI không trả lời, thử lại');
  if (body.kind === 'cv' || body.kind === 'pv') {
    const j = jsonIn(text);
    if (!j) throw badRequest('AI_EMPTY', 'AI trả lời sai dạng, thử lại');
    return ok(c, { data: j, cv_text: uv?.cv_text ?? '' });
  }
  return ok(c, { text: text.trim() });
});

/** Đọc chữ trong file CV trên Drive (Google Docs xuất thẳng; PDF/ảnh/Word chép tạm thành Docs để Drive đọc chữ rồi bỏ bản tạm vào thùng rác).
 *  Đọc được thì lưu vào cv_text để lần sau khỏi đọc lại. */
/** Chữ trong một file Drive: Google Doc đọc thẳng; file khác (PDF, Word, ảnh) chép tạm sang Doc rồi đọc, đọc xong bỏ bản tạm. */
async function driveText(key: SaKey, fid: string, tmpName: string): Promise<string | null> {
  const f = await fileInfo(key, fid);
  if (!f) return null;
  let text: string | null = null;
  if (f.mimeType === 'application/vnd.google-apps.document') text = await exportDocText(key, fid);
  else {
    const tmp = await copyAsDoc(key, fid, CV_ROOT, tmpName);
    if (!tmp) return null;
    try { text = await exportDocText(key, tmp); } finally { await trashFile(key, tmp); }
  }
  text = (text ?? '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 20000);
  return text || null;
}
async function cvFileText(env: AppEnv['Bindings'], uv: Record<string, string>): Promise<string | null> {
  const fid = driveFileId(uv.cv_link);
  const key = fid ? saKey(env.GDRIVE_SA_JSON) : null;
  if (!fid || !key) return null;
  try {
    const text = await driveText(key, fid, `_tam_doc_cv_${uv.id}`);
    if (!text) return null;
    await env.DB.prepare('UPDATE td_ungvien SET cv_text = ? WHERE id = ?').bind(text, uv.id).run();
    return text;
  } catch (e) {
    console.error('[tuyển dụng] đọc file CV', (e as Error).message);
    return null;
  }
}

/* ---------- Tải CV lên Drive: thư mục CV › "Tháng M" › tên vị trí (dùng thư mục có sẵn, chưa có thì tạo) ---------- */
/** Mã file Drive trong link CV (…/d/<id>/… hoặc ?id=<id>). */
export function driveFileId(link: string | null | undefined): string | null {
  const m = /\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/.exec(link ?? '');
  return m ? (m[1] ?? m[2] ?? null) : null;
}
export const CV_ROOT = '1EeN7t3bplJTbCLEDIp2hkYjecttvojBK';
const MAX_CV = 25 * 1024 * 1024;
const FOLDERS = new Map<string, string>();
/** So tên thư mục bỏ hoa/thường, khoảng trắng thừa. */
export const folderKey = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
export const monthFolder = (ym: string) => `Tháng ${Number(ym.slice(5, 7))}`;
const posFolder = (ten: string) => ten.replace(/[\\/]+/g, ' ').trim();
async function cvTarget(key: SaKey, ten: string, ym: string) {
  return subFolder(key, await subFolder(key, CV_ROOT, monthFolder(ym)), posFolder(ten));
}
async function subFolder(key: SaKey, parent: string, name: string): Promise<string> {
  const k = `${parent}|${folderKey(name)}`;
  const hit = FOLDERS.get(k);
  if (hit) return hit;
  const found = (await children(key, parent)).find(
    (f) => f.mimeType === 'application/vnd.google-apps.folder' && folderKey(f.name) === folderKey(name),
  );
  let id = found?.id;
  if (!id) {
    const r = await createFolder(key, name, parent);
    if (!r.ok || !r.file) throw badRequest('DRIVE_FAILED', 'Chưa tạo được thư mục trên Drive, thử lại sau.');
    id = r.file.id;
  }
  FOLDERS.set(k, id);
  return id;
}
/* ---------- JD: tải file từ máy (lưu vào thư mục CV › JD) hoặc đọc từ link Drive, trả lại chữ để điền vào JD (CEO 14/12) ---------- */
const JD_ERR = 'Web chưa đọc được file này. File trên Drive cần chia sẻ cho web, hoặc tải file JD từ máy lên.';
tuyenDungRoutes.post('/jd-upload', async (c) => {
  await mustHr(c);
  const name = (c.req.query('name') ?? '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 180);
  const size = Number(c.req.header('content-length') ?? 0);
  const body = c.req.raw.body;
  if (!name || !size || !body) throw badRequest('INVALID', 'File rỗng');
  if (size > MAX_CV) throw badRequest('TOO_BIG', 'File JD lớn hơn 25 MB');
  const key = saKey(c.env.GDRIVE_SA_JSON);
  if (!key) throw badRequest('DRIVE_NOT_CONNECTED', 'Web chưa được nối với Google Drive');
  const r = await uploadFile(key, name, await subFolder(key, CV_ROOT, 'JD'), c.req.header('content-type') || 'application/octet-stream', size, body);
  if (!r.ok || !r.file) throw badRequest('DRIVE_FAILED', 'Chưa tải được file lên Drive, thử lại sau.');
  const text = await driveText(key, r.file.id, `_tam_doc_jd_${r.file.id}`).catch(() => null);
  return ok(c, { link: r.file.webViewLink ?? `https://drive.google.com/open?id=${r.file.id}`, text: text ?? '' });
});
/* ---------- Tài liệu chính thức (CEO 14/12): tải file từ máy vào thư mục HCNS › "Tài liệu chính thức (đã chốt)"; web chưa vào được thư mục HCNS thì cất ở thư mục Tuyển dụng ---------- */
const HCNS_ROOT = '1l_WzM0jsIvHYMqiwHLtzw7tcIPrm2aKl';
const TL_FOLDER = 'Tài liệu chính thức (đã chốt)';
tuyenDungRoutes.post('/tl-upload', async (c) => {
  await mustHr(c);
  const name = (c.req.query('name') ?? '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 180);
  const size = Number(c.req.header('content-length') ?? 0);
  const body = c.req.raw.body;
  if (!name || !size || !body) throw badRequest('INVALID', 'File rỗng');
  if (size > MAX_CV) throw badRequest('TOO_BIG', 'File lớn hơn 25 MB');
  const key = saKey(c.env.GDRIVE_SA_JSON);
  if (!key) throw badRequest('DRIVE_NOT_CONNECTED', 'Web chưa được nối với Google Drive');
  const dir = await subFolder(key, HCNS_ROOT, TL_FOLDER).catch(() => subFolder(key, CV_ROOT, TL_FOLDER));
  const r = await uploadFile(key, name, dir, c.req.header('content-type') || 'application/octet-stream', size, body);
  if (!r.ok || !r.file) throw badRequest('DRIVE_FAILED', 'Chưa tải được file lên Drive, thử lại sau.');
  return ok(c, { link: r.file.webViewLink ?? `https://drive.google.com/open?id=${r.file.id}`, folder: `https://drive.google.com/drive/folders/${dir}` });
});
tuyenDungRoutes.post('/jd-read', async (c) => {
  await mustHr(c);
  const { link } = await c.req.json<{ link?: string }>().catch(() => ({ link: '' }));
  const fid = driveFileId(link);
  if (!fid) throw badRequest('INVALID', 'Link Drive không đúng, mở file rồi chép link trên thanh địa chỉ');
  const key = saKey(c.env.GDRIVE_SA_JSON);
  if (!key) throw badRequest('DRIVE_NOT_CONNECTED', 'Web chưa được nối với Google Drive');
  const text = await driveText(key, fid, `_tam_doc_jd_${fid}`).catch(() => null);
  if (!text) throw badRequest('NO_TEXT', JD_ERR);
  return ok(c, { text });
});
tuyenDungRoutes.post('/cv-upload', async (c) => {
  await mustHr(c);
  const vitriId = c.req.query('vitri_id') ?? '';
  const ym = c.req.query('thang') ?? '';
  const name = (c.req.query('name') ?? '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 180);
  const size = Number(c.req.header('content-length') ?? 0);
  const body = c.req.raw.body;
  if (!/^\d{4}-\d\d$/.test(ym) || !name) throw badRequest('INVALID', 'Thiếu tháng hoặc tên file');
  if (!size || !body) throw badRequest('INVALID', 'File rỗng');
  if (size > MAX_CV) throw badRequest('TOO_BIG', 'File CV lớn hơn 25 MB');
  const pos = await c.env.DB.prepare('SELECT ten FROM td_vitri WHERE id = ?').bind(vitriId).first<{ ten: string }>();
  if (!pos) throw badRequest('INVALID', 'Chọn vị trí trước khi tải CV');
  const key = saKey(c.env.GDRIVE_SA_JSON);
  if (!key) throw badRequest('DRIVE_NOT_CONNECTED', 'Web chưa được nối với Google Drive');
  const folder = await cvTarget(key, pos.ten, ym);
  const r = await uploadFile(key, name, folder, c.req.header('content-type') || 'application/octet-stream', size, body);
  if (!r.ok || !r.file) throw badRequest('DRIVE_FAILED', 'Chưa tải được file lên Drive, thử lại sau.');
  return ok(c, {
    id: r.file.id,
    name: r.file.name,
    link: r.file.webViewLink ?? `https://drive.google.com/open?id=${r.file.id}`,
    folder: `${monthFolder(ym)} › ${pos.ten}`,
  });
});

/** Chuyển CV của ứng viên về đúng thư mục theo vị trí + tháng nộp hiện tại (sau khi đổi vị trí, hoặc tải nhầm chỗ). */
tuyenDungRoutes.post('/cv-move/:id', async (c) => {
  await mustHr(c);
  const row = await c.env.DB.prepare(
    'SELECT u.cv_link, u.nop, v.ten FROM td_ungvien u JOIN td_vitri v ON v.id = u.vitri_id WHERE u.id = ?',
  ).bind(c.req.param('id')).first<{ cv_link: string | null; nop: string | null; ten: string }>();
  if (!row) throw notFound('Không thấy ứng viên');
  const id = driveFileId(row.cv_link);
  if (!id) return ok(c, { moved: false, reason: 'NO_DRIVE_FILE' });
  const key = saKey(c.env.GDRIVE_SA_JSON);
  if (!key) throw badRequest('DRIVE_NOT_CONNECTED', 'Web chưa được nối với Google Drive');
  const ym = String(row.nop || nowIso()).slice(0, 7);
  const target = await cvTarget(key, row.ten, ym);
  const f = await fileInfo(key, id);
  const from = ((f as { parents?: string[] } | null)?.parents ?? []);
  const folder = `${monthFolder(ym)} › ${posFolder(row.ten)}`;
  if (from.includes(target)) return ok(c, { moved: false, folder });
  const r = await moveItem(key, id, from, target);
  if (!r.ok) throw badRequest('DRIVE_FAILED', 'Chưa chuyển được file CV trên Drive');
  return ok(c, { moved: true, folder });
});
