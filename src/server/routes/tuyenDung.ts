import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv } from '../env';
import { auditStatement } from '../lib/audit';
import { canHr } from '../lib/hrAccess';
import { badRequest, forbidden, notFound, ok } from '../lib/http';
import { newId } from '../lib/ids';
import { requirePermission } from '../middleware/rbac';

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
  vitri_id: 's', ten: 's', sdt: 's', email: 's', nguon: 's', nop: 's', buoc: 's', cv_link: 's', diem: 'n', diem_ct: 'j', ghi: 's',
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
  if (!(await canHr(c.env.DB, c.get('auth')))) throw forbidden('Chỉ HCNS, kế toán và CEO làm tuyển dụng');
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
  const old = await c.env.DB.prepare('SELECT ten, vitri_id, buoc FROM td_ungvien WHERE id = ?').bind(id).first<{ buoc: string }>();
  if (!old) throw notFound('Không tìm thấy ứng viên');
  if (['nhan', 'tv', 'qua'].includes(old.buoc)) throw badRequest('HIRED', 'Người đã nhận việc thì không xóa được');
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM td_ungvien WHERE id = ?').bind(id),
    auditStatement(c.env.DB, { actorId: auth.user.id, action: 'TD_UV_DELETE', entityType: 'TD_UNGVIEN', entityId: id, before: old, requestId: c.get('requestId') }),
  ]);
  return ok(c, { ok: true });
});

/* ---------- Mẫu onboarding, phiếu đánh giá (cấu hình chung) ---------- */
const CFG_KEYS = ['ob_mau', 'phieu', 'pv_tieuchi'];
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
