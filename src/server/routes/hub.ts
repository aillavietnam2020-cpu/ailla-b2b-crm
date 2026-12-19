import { saveAdsVideo } from '../lib/adsVideo';
import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv } from '../env';
import { pack, unpack } from '../lib/pack';
import { luuThang, themNgayTuKho } from '../lib/khoThang';
import { docSaoLuu } from '../services/saoLuuKiem';
import { catPhanBot } from '../lib/khoHub';
import { AppError, badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { auditStatement } from '../lib/audit';
import type { AuthContext } from '../env';
import { requirePermission } from '../middleware/rbac';
import { adminOnlyEndpoint } from '../middleware/adminHost';
import { bacDuyetFromUsers, canHr, dropHrGrant, hrGrantFromUsers, saveBacDuyet, saveHrGrant, saveTdGrant, setAccountStatus, tdGrantFromUsers } from '../lib/hrAccess';
import { membersFromHub, saveMembers } from '../services/daoTao';
import { accountChanges, neutralizeTags, protectStaff, protectUsers, type GuardUser } from '../lib/stateGuard';
import { giuKyDaTra, type HrNgan } from '../services/phieuChinh';
import { diffForLog, leadOf, protectQtpb, type LeadCtx } from '../lib/qtpb';
import { approvedNewcomers, writeQtpbLog } from '../services/qtpbStore';
import { revokeAllSessions } from '../lib/session';
import { syncAccessEmails } from '../lib/access-sync';
import { pushFromHub } from '../services/pushDispatch';

/**
 * Khu Marketing & công việc (trang tĩnh /hub/).
 * Dữ liệu là một bản JSON chung cho cả team; ghi theo kiểu "cầm số phiên bản":
 * ai ghi sau mà cầm số cũ thì nhận 409, trình duyệt tự tải bản mới, áp lại thao tác rồi ghi lại.
 */
export const hubRoutes = new Hono<AppEnv>();

/**
 * Không xóa dữ liệu (chị Hoa 19/12/2026): trước khi ghi đè một ngăn, đọc bản đang có; ghi xong thì cất mọi dòng bị bớt vào kho_hub (chạy nền).
 */
async function docBanCu(db: D1Database, id: string, version: number): Promise<string | null> {
  const r = await db.prepare('SELECT data FROM hub_state WHERE id = ? AND version = ?').bind(id, version).first<{ data: string }>();
  return r?.data ?? null;
}
function catNen(c: { env: { DB: D1Database }; executionCtx: { waitUntil(p: Promise<unknown>): void } }, ngan: string, cuPacked: string | null, moi: unknown) {
  if (!cuPacked) return;
  const job = (async () => catPhanBot(c.env.DB, ngan, JSON.parse(await unpack(cuPacked)), moi))().catch((e) => console.error('[kho_hub]', ngan, e));
  try {
    c.executionCtx.waitUntil(job);
  } catch {
    /* chạy thử không có executionCtx */
  }
}

const STATE_ID = 'main';
const MAX_JSON = 8 * 1024 * 1024; // 8 MB JSON gốc (nén xong còn khoảng 1/8)
const SECURE_ID = 'secure';
const BLOB_KEYS = ['t9file', 't9', 'kd', 'kd_ads', 'kd_sale', 'skucost', 'nhansu0', 'ads_live', 'ads_fb', 'ads_video', 'fb_sale_days', 'fb_cost_days', 'kenh_fb', 'book_koc'] as const;
/**
 * Phần dữ liệu tài chính (giá vốn SKU, chi phí tháng, mục tiêu doanh số, số tiền và thiết lập Phòng điều hành) tách sang bản ghi riêng:
 * chỉ CEO và kế toán (quyền xem công nợ toàn công ty) đọc/ghi được; người khác không nhận về,
 * gửi lên cũng bị bỏ qua.
 */
const SECURE_KEYS = ['skus', 'costs', 'targets', 'fin'] as const;
const canSecret = (auth: AuthContext) => auth.user.role === 'CEO' || auth.permissions.includes('debt.read.all');

function splitSecure(data: Record<string, unknown>) {
  const secure: Record<string, unknown> = {};
  for (const k of SECURE_KEYS) {
    if (k in data) secure[k] = data[k];
    delete data[k];
  }
  return secure;
}

/**
 * Dữ liệu nhân sự (d.hr: hồ sơ, lương, CCCD, ngân hàng, hợp đồng, chấm công, bảng lương...) cất ở bản ghi 'hr'.
 * Chỉ người được phép (lib/hrAccess) nhận về và ghi được. Đơn từ, KPI tự đánh giá, tuyển dụng, đào tạo
 * vẫn ở bản chung vì nhân viên tự gửi.
 */
const HR_ID = 'hr';
const HR_PUBLIC = ['don', 'kpi', 'td', 'dt'];
function splitHr(data: Record<string, unknown>) {
  const hr = data.hr as Record<string, unknown> | undefined;
  if (!hr || typeof hr !== 'object') return {};
  const sec: Record<string, unknown> = {};
  const pub: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(hr)) (HR_PUBLIC.includes(k) ? pub : sec)[k] = v;
  data.hr = pub;
  return sec;
}
const hrHasData = (h: Record<string, unknown>) =>
  !!h.loaded || ['ns', 'cc', 'payroll', 'phep'].some((k) => h[k] && Object.keys(h[k] as object).length > 0);

/**
 * Dữ liệu SẢN XUẤT (d.sx: phiếu sản xuất, lô, tem, định mức, mua hàng, nhật ký) có ngăn riêng, số phiên bản riêng.
 * Trước đây nằm chung bản chung với Marketing nên sửa một phiếu sản xuất là ghi lại cả khối Marketing và
 * hai bên hay đụng nhau (409). Giờ tách hẳn: Marketing và Sản xuất ghi độc lập, không còn lẫn nhau.
 * Lần đọc đầu tiên máy chủ tự chép d.sx cũ trong bản chung sang ngăn riêng.
 */
const SX_ID = 'sx';

const isHubAdmin = (role: string) => role === 'CEO';

hubRoutes.use('*', requirePermission('hub.access'));

/** Phiên bản hiện tại, để trình duyệt hỏi nhanh "có ai vừa sửa không" mà không tải cả dữ liệu. */
hubRoutes.get('/state/version', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT id, version, updated_at FROM hub_state WHERE id IN (?, ?)')
    .bind(STATE_ID, SX_ID)
    .all<{ id: string; version: number; updated_at: string }>();
  const row = results.find((r) => r.id === STATE_ID);
  const sx = results.find((r) => r.id === SX_ID);
  return ok(c, { version: row?.version ?? 0, updated_at: row?.updated_at ?? null, sx_version: sx?.version ?? 0 });
});

hubRoutes.get('/state', async (c) => {
  // Một lượt hỏi D1 lấy cả bản chung, ngăn tài chính, ngăn nhân sự và biết đã có ngăn Sản xuất chưa
  // (trước đây 4 lượt nối nhau). Ngăn Sản xuất chỉ cần biết có hay không nên không lấy dữ liệu của nó.
  const { results: rows } = await c.env.DB.prepare(
    'SELECT id, version, CASE WHEN id = ? THEN NULL ELSE data END AS data, updated_at FROM hub_state WHERE id IN (?, ?, ?, ?)',
  )
    .bind(SX_ID, STATE_ID, SX_ID, SECURE_ID, HR_ID)
    .all<{ id: string; version: number; data: string | null; updated_at: string }>();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const row = byId.get(STATE_ID);
  if (!row || row.data == null) return ok(c, { version: 0, data: null, updated_at: null });
  const auth = c.get('auth');
  const data = JSON.parse(await unpack(row.data)) as Record<string, unknown>;
  // Sản xuất đã có ngăn riêng thì không trả kèm trong bản chung (trang mới tải riêng qua /sx).
  if (byId.has(SX_ID)) delete data.sx;
  // Bản cũ có thể còn lẫn số tài chính: luôn gạt ra trước. Chưa có ngăn riêng thì CEO/kế toán nhận lại
  // đúng số cũ đó, lần ghi kế tiếp sẽ tự chuyển sang ngăn riêng.
  const legacy = splitSecure(data);
  if (canSecret(auth)) {
    const sec = byId.get(SECURE_ID);
    Object.assign(data, sec?.data != null ? JSON.parse(await unpack(sec.data)) : legacy);
  }
  // Nhân sự: bản cũ còn nằm trong bản chung thì chuyển sang ngăn riêng ngay lần đọc đầu tiên.
  const hrOk = await canHr(c.env.DB, auth);
  const hrLegacy = splitHr(data);
  const hrFound = byId.get(HR_ID);
  let hrRow: { data: string } | null = hrFound?.data != null ? { data: hrFound.data } : null;
  if (!hrRow && hrHasData(hrLegacy)) {
    const packed = await pack(JSON.stringify(hrLegacy));
    await c.env.DB.prepare(
      `INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    )
      .bind(HR_ID, packed, nowIso(), auth.user.id)
      .run();
    hrRow = { data: packed };
  }
  if (hrOk && hrRow) data.hr = Object.assign(data.hr as object, JSON.parse(await unpack(hrRow.data)));
  await auditStatement(c.env.DB, {
    actorId: auth.user.id,
    action: 'HUB_READ',
    entityType: 'HUB',
    entityId: canSecret(auth) ? 'state+finance' : 'state',
    ip: c.req.header('CF-Connecting-IP') ?? null,
    requestId: c.get('requestId'),
  }).run();
  return ok(c, { version: row.version, data, updated_at: row.updated_at, hr_ok: hrOk });
});

hubRoutes.put('/state', async (c) => {
  const auth = c.get('auth');
  const raw = await c.req.text();
  if (raw.length > MAX_JSON) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  let body: { version?: unknown; data?: unknown; hr?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    throw badRequest('BAD_JSON', 'Dữ liệu gửi lên không đúng định dạng');
  }
  const base = Number(body.version);
  if (!Number.isInteger(base) || base < 0 || !body.data || typeof body.data !== 'object') {
    throw badRequest('BAD_STATE', 'Thiếu số phiên bản hoặc dữ liệu');
  }
  const data = body.data as Record<string, unknown>;
  const isCeo = isHubAdmin(auth.user.role);
  // Trang cũ còn mở từ trước khi tách Sản xuất: nó sẽ ghi đè phiếu sản xuất bằng bản cũ, nên bắt tải lại trang.
  if ('sx' in data) {
    const sxRow = await c.env.DB.prepare('SELECT 1 AS x FROM hub_state WHERE id = ?').bind(SX_ID).first();
    if (sxRow) {
      throw new AppError(
        426,
        'CLIENT_OUTDATED',
        'Trang này là bản cũ (Sản xuất đã tách riêng). Bấm F5 để tải lại trang rồi làm tiếp.',
      );
    }
  }
  // Bản chung ai trong khu Marketing cũng ghi được: người không phải CEO không được đổi quyền / vai trò / tên,
  // không được thêm bớt tài khoản (người làm nhân sự đã được CEO duyệt thì sửa được trừ tài khoản quản trị).
  // Hồ sơ Nhân sự (data.staff) cũng vậy: chỉ CEO / người làm nhân sự đổi được (trạng thái "Đã nghỉ" kéo theo khóa tài khoản).
  let prevUsers: GuardUser[] = [];
  let prevQtpb: unknown;
  let lead: LeadCtx | null = null;
  if (Array.isArray(data.users) || 'staff' in data || 'qtpb' in data) {
    const cur = await c.env.DB.prepare('SELECT data FROM hub_state WHERE id = ?').bind(STATE_ID).first<{ data: string }>();
    if (cur) {
      const old = JSON.parse(await unpack(cur.data)) as { users?: unknown; staff?: unknown; qtpb?: unknown };
      if (Array.isArray(old.users)) prevUsers = old.users as GuardUser[];
      prevQtpb = old.qtpb;
      if (!isCeo) {
        const hrOk = await canHr(c.env.DB, auth);
        // Quản trị phòng: Lead của phòng đã mở được đổi quyền (trong phạm vi), khóa người nghỉ, menu, mẫu quyền của phòng mình.
        lead = leadOf(prevUsers, auth.user.id, old.qtpb);
        const approvedCrm = hrOk ? await approvedNewcomers(c.env.DB) : undefined;
        if (Array.isArray(data.users) && Array.isArray(old.users)) {
          data.users = protectUsers(data.users as GuardUser[], old.users as GuardUser[], auth.user.id, hrOk, { lead, approvedCrm });
        }
        if ('staff' in data) data.staff = protectStaff(data.staff, old.staff, hrOk);
        if ('qtpb' in data) {
          const q = protectQtpb(data.qtpb, old.qtpb, false, lead, hrOk);
          if (q === undefined) delete data.qtpb;
          else data.qtpb = q;
        }
      }
    }
  }
  const secure = splitSecure(data);
  const hrSec = splitHr(data);
  // Không cho mở thẻ HTML trong dữ liệu: chặn chèn mã chạy trên màn hình người khác.
  neutralizeTags(data);
  neutralizeTags(secure);
  neutralizeTags(hrSec);
  const packed = await pack(JSON.stringify(data));
  const now = nowIso();
  const saveSecure = async () => {
    if (!canSecret(auth) || Object.keys(secure).length === 0) return;
    await c.env.DB.prepare(
      `INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET version = hub_state.version + 1, data = excluded.data,
         updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
      .bind(SECURE_ID, await pack(JSON.stringify(secure)), now, auth.user.id)
      .run();
  };
  // Đào tạo: bản chụp phòng ban / vai trò tin cậy, chỉ CEO hoặc người làm nhân sự (đã nhận phần nhân sự) ghi mới cập nhật.
  const saveDtMembers = async () => {
    if (!Array.isArray(data.users)) return;
    if (!isCeo && !((body as { hr?: unknown }).hr && (await canHr(c.env.DB, auth)))) return;
    await saveMembers(c.env.DB, membersFromHub(data as never), auth.user.id);
  };
  const saveHr = async () => {
    // Trang cũ còn mở từ trước khi tách ngăn: lần ghi đầu tiên cất luôn phần nhân sự (chưa có ngăn mới cất).
    if (hrHasData(hrSec)) {
      await c.env.DB.prepare(
        `INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      )
        .bind(HR_ID, await pack(JSON.stringify(hrSec)), now, auth.user.id)
        .run();
    }
    // Trình duyệt chỉ gửi phần nhân sự khi đã nhận được nó (hr_ok); không có quyền thì bỏ qua.
    if (!(body as { hr?: unknown }).hr || Object.keys(hrSec).length === 0) return;
    if (!(await canHr(c.env.DB, auth))) return;
    // Đã trả lương cho ai thì chấm công chốt, KPI, phiếu lương tháng đó của người đó không đổi được nữa (CEO 05/12).
    const cuHr = await c.env.DB.prepare('SELECT data FROM hub_state WHERE id = ?').bind(HR_ID).first<{ data: string }>();
    if (cuHr) giuKyDaTra(JSON.parse(await unpack(cuHr.data)) as HrNgan, hrSec as HrNgan);
    catNen(c, 'hr', cuHr?.data ?? null, hrSec);
    await c.env.DB.prepare(
      `INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET version = hub_state.version + 1, data = excluded.data,
         updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
      .bind(HR_ID, await pack(JSON.stringify(hrSec)), now, auth.user.id)
      .run();
  };

  // Tài khoản đăng nhập theo trạng thái: "Đã nghỉ" (bên Nhân sự hoặc Tài khoản & phân quyền) thì khóa tài khoản CRM, đá khỏi
  // phiên, rút email khỏi cửa vào; CEO mở lại thì mở tài khoản. Người làm nhân sự khóa ai thì rút luôn quyền xem nhân sự của người đó.
  const syncAccounts = async () => {
    if (!Array.isArray(data.users)) return;
    const { lock, unlock } = accountChanges(data.users as GuardUser[], prevUsers, isCeo);
    const done = await setAccountStatus(c.env.DB, lock, 'DISABLED', auth.user.id, c.get('requestId'));
    const reopened = await setAccountStatus(c.env.DB, unlock, 'ACTIVE', auth.user.id, c.get('requestId'));
    for (const id of done) await revokeAllSessions(c.env.DB, id);
    if (!isCeo && done.length) await dropHrGrant(c.env.DB, done, auth.user.id);
    if (done.length || reopened.length) await syncAccessEmails(c.env).catch(() => undefined);
  };

  // Bản đầu tiên chỉ CEO được khởi tạo (tránh nhân viên vô tình tạo kho rỗng).
  if (base === 0) {
    if (!isHubAdmin(auth.user.role)) throw forbidden('Khu Marketing chưa được khởi tạo. Nhờ CEO mở trang trước.');
    const res = await c.env.DB.prepare(
      `INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?)
       ON CONFLICT (id) DO NOTHING`,
    )
      .bind(STATE_ID, packed, now, auth.user.id)
      .run();
    if (!res.meta.changes) throw conflict('VERSION_CONFLICT', 'Đã có người khởi tạo trước');
    await saveSecure();
    await saveHr();
    if (isCeo && Array.isArray(data.users)) await saveHrGrant(c.env.DB, hrGrantFromUsers(data.users as never), auth.user.id);
    if (isCeo && Array.isArray(data.users)) await saveBacDuyet(c.env.DB, bacDuyetFromUsers(data.users as never), auth.user.id);
    if (isCeo && Array.isArray(data.users)) await saveTdGrant(c.env.DB, tdGrantFromUsers(data.users as never), auth.user.id);
    await saveDtMembers();
    await syncAccounts();
    return ok(c, { version: 1, updated_at: now });
  }

  const cuMain = await docBanCu(c.env.DB, STATE_ID, base);
  const res = await c.env.DB.prepare(
    `UPDATE hub_state SET version = version + 1, data = ?, updated_at = ?, updated_by = ?
     WHERE id = ? AND version = ?`,
  )
    .bind(packed, now, auth.user.id, STATE_ID, base)
    .run();
  if (!res.meta.changes) throw conflict('VERSION_CONFLICT', 'Có người vừa sửa trước, đang tải bản mới');
  catNen(c, 'main', cuMain, data);
  await saveSecure();
  await saveHr();
  if (isCeo && Array.isArray(data.users)) await saveHrGrant(c.env.DB, hrGrantFromUsers(data.users as never), auth.user.id);
  if (isCeo && Array.isArray(data.users)) await saveBacDuyet(c.env.DB, bacDuyetFromUsers(data.users as never), auth.user.id);
  if (isCeo && Array.isArray(data.users)) await saveTdGrant(c.env.DB, tdGrantFromUsers(data.users as never), auth.user.id);
  await saveDtMembers();
  await syncAccounts();
  // Nhật ký quản trị phòng: ghi những gì Lead vừa đổi trong phòng mình (CEO / Quản lý xem và hoàn tác).
  if (lead) {
    const rows = diffForLog(prevUsers, Array.isArray(data.users) ? (data.users as GuardUser[]) : prevUsers, prevQtpb, 'qtpb' in data ? data.qtpb : prevQtpb, lead.dept);
    const me = prevUsers.find((u) => u?.crm === auth.user.id);
    await writeQtpbLog(c.env.DB, rows, { id: auth.user.id, name: String(me?.name ?? ''), role: 'lead' }).catch((e) => console.error('[qtpb] log', e));
  }
  // Thông báo đẩy về điện thoại cho các dòng chuông mới (chạy nền, không làm chậm lần lưu).
  const job = pushFromHub(c.env, data as never).catch((e) => console.error('[push] luu', e));
  try {
    c.executionCtx.waitUntil(job);
  } catch {
    /* chạy thử không có executionCtx */
  }
  return ok(c, { version: base + 1, updated_at: now });
});

/** Dữ liệu Sản xuất (ngăn riêng). Lần đọc đầu tiên chép d.sx từ bản chung sang. */
hubRoutes.get('/sx', async (c) => {
  let row = await c.env.DB.prepare('SELECT version, data, updated_at FROM hub_state WHERE id = ?')
    .bind(SX_ID)
    .first<{ version: number; data: string; updated_at: string }>();
  if (!row) {
    const main = await c.env.DB.prepare('SELECT data FROM hub_state WHERE id = ?')
      .bind(STATE_ID)
      .first<{ data: string }>();
    const legacy = main ? (JSON.parse(await unpack(main.data)) as { sx?: unknown }).sx : undefined;
    if (!legacy || typeof legacy !== 'object') return ok(c, { version: 0, data: null, updated_at: null });
    const packed = await pack(JSON.stringify(legacy));
    const now = nowIso();
    await c.env.DB.prepare(
      `INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    )
      .bind(SX_ID, packed, now, c.get('auth').user.id)
      .run();
    row = await c.env.DB.prepare('SELECT version, data, updated_at FROM hub_state WHERE id = ?')
      .bind(SX_ID)
      .first<{ version: number; data: string; updated_at: string }>();
    if (!row) return ok(c, { version: 0, data: null, updated_at: null });
  }
  return ok(c, {
    version: row.version,
    data: JSON.parse(await unpack(row.data)),
    updated_at: row.updated_at,
  });
});

hubRoutes.put('/sx', async (c) => {
  const auth = c.get('auth');
  const raw = await c.req.text();
  if (raw.length > MAX_JSON) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  let body: { version?: unknown; data?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    throw badRequest('BAD_JSON', 'Dữ liệu gửi lên không đúng định dạng');
  }
  const base = Number(body.version);
  if (!Number.isInteger(base) || base < 0 || !body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
    throw badRequest('BAD_STATE', 'Thiếu số phiên bản hoặc dữ liệu');
  }
  neutralizeTags(body.data);
  const packed = await pack(JSON.stringify(body.data));
  const now = nowIso();
  if (base === 0) {
    const res = await c.env.DB.prepare(
      `INSERT INTO hub_state (id, version, data, updated_at, updated_by) VALUES (?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    )
      .bind(SX_ID, packed, now, auth.user.id)
      .run();
    if (!res.meta.changes) throw conflict('VERSION_CONFLICT', 'Đã có người khởi tạo trước, đang tải bản mới');
    return ok(c, { version: 1, updated_at: now });
  }
  const cuSx = await docBanCu(c.env.DB, SX_ID, base);
  const res = await c.env.DB.prepare(
    `UPDATE hub_state SET version = version + 1, data = ?, updated_at = ?, updated_by = ?
     WHERE id = ? AND version = ?`,
  )
    .bind(packed, now, auth.user.id, SX_ID, base)
    .run();
  if (!res.meta.changes) throw conflict('VERSION_CONFLICT', 'Có người vừa sửa trước, đang tải bản mới');
  catNen(c, 'sx', cuSx, body.data);
  return ok(c, { version: base + 1, updated_at: now });
});

/**
 * Kho Sản xuất trừ tồn theo đơn B2B ngay lúc đơn được bấm "Đã xuất kho" trên CRM (cùng máy chủ, không qua Sheet).
 * Chỉ trả số lượng theo mã hàng, không kèm giá hay tên khách.
 */
hubRoutes.get('/b2b-out', async (c) => {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(c.req.query('from') ?? '') ? (c.req.query('from') as string) : '2000-01-01';
  const rows = await c.env.DB.prepare(
    `SELECT o.order_no, o.delivery_status, o.delivered_at, p.sku, p.name, p.unit, oi.qty
     FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN products p ON p.id = oi.product_id
     WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED'
       AND o.delivery_status IN ('DA_XUAT_KHO', 'DA_GIAO') AND o.delivered_at >= ?
     ORDER BY o.delivered_at DESC LIMIT 5000`,
  )
    .bind(from)
    .all();
  return ok(c, rows.results ?? []);
});

/** Danh mục mã hàng CRM để kế toán quy đổi sang mã sản xuất (1 thùng = bao nhiêu sản phẩm). */
hubRoutes.get('/b2b-products', async (c) => {
  const rows = await c.env.DB.prepare(
    'SELECT sku, name, unit FROM products WHERE deleted_at IS NULL AND active = 1 ORDER BY sku',
  ).all();
  return ok(c, rows.results ?? []);
});

/** Dữ liệu báo cáo nạp sẵn (TikTok tuần, kinh doanh các kênh, giá vốn). */
hubRoutes.get('/blob/:key', async (c) => {
  const key = c.req.param('key');
  if (!(BLOB_KEYS as readonly string[]).includes(key)) throw notFound();
  const row = await c.env.DB.prepare('SELECT data, admin_only FROM hub_blobs WHERE key = ?')
    .bind(key)
    .first<{ data: string; admin_only: number }>();
  if (!row) return ok(c, null);
  // Số liệu riêng tư (doanh thu đầy đủ, giá vốn, danh sách nhân sự): chỉ CEO và kế toán.
  const auth = c.get('auth');
  if (row.admin_only && !canSecret(auth)) throw forbidden();
  if (key !== 'ads_live' && key !== 'ads_fb' && key !== 'ads_video' && key !== 'fb_sale_days' && key !== 'kenh_fb' && key !== 'book_koc') await auditStatement(c.env.DB, {
    actorId: auth.user.id,
    action: 'HUB_READ',
    entityType: 'HUB_BLOB',
    entityId: key,
    ip: c.req.header('CF-Connecting-IP') ?? null,
    requestId: c.get('requestId'),
  }).run();
  const data = JSON.parse(await unpack(row.data)) as { days?: Record<string, unknown>; ads?: Array<{ ad_id?: string }> } | null;
  // Kỳ đang xem cũ hơn khối đang dùng: lấy thêm các ngày từ kho tháng `<key>@YYYY-MM` (chị Hoa 19/12/2026, không xóa số cũ).
  const tu = c.req.query('tu') ?? '';
  if (tu && (key === 'ads_fb' || key === 'ads_video') && data?.days) {
    const { khos } = await themNgayTuKho(c.env.DB, key, data.days, tu);
    if (key === 'ads_video' && Array.isArray(data.ads)) {
      const have = new Set(data.ads.map((a) => a.ad_id));
      for (const k of khos) for (const a of (k.ads as Array<{ ad_id?: string }> | undefined) ?? []) if (!have.has(a.ad_id)) {
        have.add(a.ad_id);
        data.ads.push(a);
      }
    }
  }
  return ok(c, data);
});

/**
 * Kho lưu trữ cho phần trang hub phải bớt khỏi dữ liệu chung (chị Hoa 19/12/2026: không xóa).
 * Video KOC xếp sau top 400 bị đẩy ra khỏi trang thì cất vào `koc_videos@YYYY-MM` (tháng cất), gộp theo mã video.
 */
const LUU_TRU_KEYS = ['koc_videos'] as const;
hubRoutes.post('/luu-tru/:key', async (c) => {
  const key = c.req.param('key');
  if (!(LUU_TRU_KEYS as readonly string[]).includes(key)) throw notFound();
  const raw = await c.req.text();
  if (raw.length > 1_500_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  let body: { items?: unknown };
  try {
    body = JSON.parse(raw) as { items?: unknown };
  } catch {
    throw badRequest('BAD_JSON', 'Dữ liệu gửi lên không đúng định dạng');
  }
  const items = Array.isArray(body.items) ? body.items.filter((x): x is { id: string } => !!x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string').slice(0, 2000) : [];
  if (!items.length) return ok(c, { saved: 0 });
  const month = nowIso().slice(0, 7);
  await luuThang<{ items: Record<string, unknown> }>(c.env.DB, key, month, (old) => {
    const m = { ...(old.items ?? {}) };
    for (const x of items) m[x.id] = x;
    return { items: m };
  });
  return ok(c, { saved: items.length, month });
});

/**
 * Bản cũ trước khi một nút thay cả bộ chạy (khôi phục file sao lưu, nạp file nhân sự, mở lại kỳ lương, thay bảng giá sàn...).
 * Mỗi lần một dòng riêng `ban_cu@<thời điểm>`, chỉ CEO và kế toán mở lại được (trang Kho lưu trữ). Không bao giờ xóa.
 */
hubRoutes.post('/luu-tru-ban-cu', async (c) => {
  const raw = await c.req.text();
  if (raw.length > MAX_JSON) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  let body: { what?: unknown; data?: unknown };
  try {
    body = JSON.parse(raw) as { what?: unknown; data?: unknown };
  } catch {
    throw badRequest('BAD_JSON', 'Dữ liệu gửi lên không đúng định dạng');
  }
  const what = typeof body.what === 'string' ? body.what.trim().slice(0, 200) : '';
  if (!what || body.data === undefined) throw badRequest('BAD_DATA', 'Thiếu nội dung bản cũ');
  const at = nowIso();
  const key = `ban_cu@${at}-${Math.random().toString(36).slice(2, 6)}`;
  const by = c.get('auth').user.id;
  await c.env.DB.prepare('INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)')
    .bind(key, await pack(JSON.stringify({ at, what, by, data: body.data })), at, by)
    .run();
  return ok(c, { key, at });
});

/**
 * Trang Kho lưu trữ (quản trị, chỉ CEO và kế toán): danh sách ngăn kho theo tháng `<tên>@YYYY-MM` và bản cũ `ban_cu@...`,
 * tải nguyên nội dung một ngăn về máy. Chỉ đọc.
 */
const canKho = (a: AuthContext) => a.user.role === 'CEO' || a.permissions.includes('debt.read.all');
hubRoutes.get('/kho-luu-tru', adminOnlyEndpoint, async (c) => {
  if (!canKho(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán xem kho lưu trữ');
  const r = await c.env.DB.prepare(
    `SELECT key, LENGTH(data) AS size, updated_at FROM hub_blobs WHERE key LIKE '%@____-__' OR key LIKE 'ban_cu@%' ORDER BY key DESC LIMIT 1000`,
  ).all<{ key: string; size: number; updated_at: string }>();
  const kho: Array<{ key: string; size: number; at: string }> = [];
  const banCu: Array<{ key: string; at: string; what: string; by: string }> = [];
  for (const x of r.results ?? []) {
    if (!x.key.startsWith('ban_cu@')) {
      kho.push({ key: x.key, size: x.size, at: x.updated_at });
      continue;
    }
    if (banCu.length >= 300) continue;
    const row = await c.env.DB.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(x.key).first<{ data: string }>();
    try {
      const v = JSON.parse(await unpack(row!.data)) as { what?: string; by?: string };
      banCu.push({ key: x.key, at: x.updated_at, what: v.what ?? '', by: v.by ?? '' });
    } catch {
      banCu.push({ key: x.key, at: x.updated_at, what: '(không đọc được)', by: '' });
    }
  }
  const ids = [...new Set(banCu.map((b) => b.by).filter(Boolean))];
  const names = new Map<string, string>();
  for (const id of ids) {
    const u = await c.env.DB.prepare('SELECT display_name FROM users WHERE id = ?').bind(id).first<{ display_name: string }>();
    if (u) names.set(id, u.display_name);
  }
  const bang = await c.env.DB.prepare('SELECT path, COUNT(*) AS n, MAX(at) AS at FROM kho_hub GROUP BY path ORDER BY path').all<{ path: string; n: number; at: string }>();
  const saoLuu = (await docSaoLuu(c.env.DB)).slice(-30).reverse();
  return ok(c, { kho, banCu: banCu.map((b) => ({ ...b, by: names.get(b.by) ?? '' })), bot: bang.results ?? [], saoLuu });
});
hubRoutes.get('/kho-luu-tru/tai', adminOnlyEndpoint, async (c) => {
  if (!canKho(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán tải kho lưu trữ');
  const bot = c.req.query('bot');
  if (bot) {
    const r = await c.env.DB.prepare('SELECT at, data FROM kho_hub WHERE path = ? ORDER BY at').bind(bot).all<{ at: string; data: string }>();
    const rows = (r.results ?? []).map((x) => ({ luc_cat: x.at, dong: JSON.parse(x.data) as unknown }));
    return new Response(JSON.stringify(rows, null, 1), {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${bot.replace(/[^\w.-]/g, '_')}.json"`, 'Cache-Control': 'private, no-store' },
    });
  }
  const key = c.req.query('key') ?? '';
  if (!/@\d{4}-\d{2}$/.test(key) && !key.startsWith('ban_cu@')) throw notFound();
  const row = await c.env.DB.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(key).first<{ data: string }>();
  if (!row) throw notFound();
  return new Response(await unpack(row.data), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${key.replace(/[^\w@.-]/g, '_')}.json"`, 'Cache-Control': 'private, no-store' },
  });
});

/** CEO nạp file số quảng cáo theo video (cùng dạng VPS gửi). Đi qua cùng luật "giữ số tốt gần nhất". */
hubRoutes.post('/ads-video-upload', async (c) => {
  const auth = c.get('auth');
  if (!isHubAdmin(auth.user.role)) throw forbidden();
  const raw = await c.req.text();
  if (raw.length > 8_000_000) throw badRequest('TOO_LARGE', 'File quá lớn');
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw badRequest('BAD_DATA', 'File không đọc được');
  }
  const data = await saveAdsVideo(c.env.DB, body);
  return ok(c, { ok: true, good: data.status.ok, ads: data.ads.length });
});

hubRoutes.put('/blob/:key', async (c) => {
  const auth = c.get('auth');
  if (!isHubAdmin(auth.user.role)) throw forbidden();
  const key = c.req.param('key');
  if (!(BLOB_KEYS as readonly string[]).includes(key)) throw notFound();
  const raw = await c.req.text();
  if (raw.length > MAX_JSON) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  const body = JSON.parse(raw) as { data: unknown; admin_only?: boolean };
  await c.env.DB.prepare(
    `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = excluded.admin_only,
       updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  )
    .bind(key, await pack(JSON.stringify(body.data)), body.admin_only === false ? 0 : 1, nowIso(), auth.user.id)
    .run();
  return ok(c, { ok: true });
});

/**
 * Trợ lý AI: máy chủ gọi 9router trên VPS (gom gói tháng Claude/ChatGPT), khoá để ở secret của Worker,
 * trình duyệt không bao giờ thấy khoá.
 */
hubRoutes.post('/ai', async (c) => {
  const { AI_BASE_URL, AI_API_KEY, AI_MODEL } = c.env;
  if (!AI_BASE_URL || !AI_API_KEY) {
    throw badRequest('AI_NOT_CONFIGURED', 'Máy chủ chưa được nối với 9router. Báo quản trị để cài đặt.');
  }
  const body = (await c.req.json().catch(() => ({}))) as { system?: string; user?: string; model?: string };
  const system = String(body.system ?? '').slice(0, 20000);
  const user = String(body.user ?? '').slice(0, 60000);
  if (!user) throw badRequest('EMPTY', 'Chưa có nội dung để hỏi');
  const model = (body.model && /^[\w.-]{1,80}$/.test(body.model) ? body.model : AI_MODEL) || 'Combo_Content';

  const res = await fetch(`${AI_BASE_URL.replace(/\/$/, '')}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${AI_API_KEY}` },
    body: JSON.stringify({
      model,
      stream: false,
      temperature: 0.4,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(240_000),
  });
  const raw = await res.text();
  if (!res.ok) {
    console.error('[hub/ai] 9router', res.status, raw.slice(0, 300));
    throw badRequest('AI_FAILED', `9router báo lỗi ${res.status}. Thử lại sau ít phút.`);
  }
  let text = '';
  let used = model;
  if (raw.trimStart().startsWith('data:')) {
    // 9router có lúc trả kiểu stream dù đã xin stream=false: ghép các đoạn lại.
    for (const line of raw.split(/\r?\n/)) {
      const payload = line.slice(5).trim();
      if (!line.startsWith('data:') || !payload || payload === '[DONE]') continue;
      const chunk = JSON.parse(payload) as { model?: string; choices?: Array<{ delta?: { content?: string } }> };
      used = chunk.model ?? used;
      for (const ch of chunk.choices ?? []) text += ch.delta?.content ?? '';
    }
  } else {
    const data = JSON.parse(raw) as { model?: string; choices: Array<{ message: { content: string } }> };
    used = data.model ?? used;
    text = data.choices[0]?.message.content ?? '';
  }
  return ok(c, { text: text.trim(), model: used });
});

/**
 * Hỏi AI trong web: nhân sự hỏi bằng lời thường, trình duyệt gửi kèm bản tóm tắt số liệu đã tính sẵn
 * (không gửi nguyên dữ liệu), máy chủ chặn theo số câu mỗi ngày rồi hỏi 9router.
 * Mỗi ngày: nhân viên 10 câu, trưởng nhóm / trưởng phòng 20 câu, CEO 50 câu (giờ Việt Nam).
 */
const ASK_LIMIT_DEFAULT = 10;
const ASK_LIMITS: Record<string, number> = { admin: 50, lead: 20, truongphong: 20 };
const ASK_SYSTEM = [
  'Bạn là trợ lý của Ailla Việt Nam, trả lời nhân sự trong công ty về công việc của họ dựa trên phần DỮ LIỆU được gửi kèm.',
  'Quy tắc:',
  '- Trả lời bằng tiếng Việt, ngắn gọn, đi thẳng vào câu hỏi trước, sau đó tối đa 3 gạch đầu dòng nếu cần.',
  '- Chỉ dùng số trong DỮ LIỆU. Số nào DỮ LIỆU đã tính sẵn thì dùng nguyên văn, không tự tính lại. Chỉ được cộng trừ đơn giản khi cần tổng.',
  '- Không có trong DỮ LIỆU thì nói rõ "web chưa có số này", tuyệt đối không bịa hay đoán số.',
  '- Nói rõ tên sản phẩm, tên kênh, đơn vị (video, đơn, view) và khoảng thời gian của số bạn nêu.',
  '- Giải thích bằng lời đời thường, không dùng thuật ngữ kỹ thuật. Không dùng bảng markdown.',
  '- "Còn cần làm" = kế hoạch tháng trừ video dùng tồn trừ video đã có hoặc đang làm. "Hiệu quả" là view, đơn, GMV của video đã đăng.',
].join('\n');

const vnDay = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

async function askWho(c: { get: (k: 'auth') => AuthContext; env: AppEnv['Bindings'] }) {
  const auth = c.get('auth');
  let role = auth.user.role === 'CEO' ? 'admin' : 'nhanvien';
  const row = await c.env.DB.prepare('SELECT data FROM hub_state WHERE id = ?').bind(STATE_ID).first<{ data: string }>();
  if (row) {
    try {
      const d = JSON.parse(await unpack(row.data)) as { users?: Array<{ crm?: string; role?: string; active?: boolean }> };
      const u = d.users?.find((x) => x.crm === auth.user.id && x.active !== false);
      if (u?.role) role = u.role;
    } catch {
      /* giữ vai trò mặc định */
    }
  }
  return { id: auth.user.id, limit: ASK_LIMITS[role] ?? ASK_LIMIT_DEFAULT };
}

type AskUsage = { date: string; counts: Record<string, number> };
async function askUsageRead(db: D1Database): Promise<AskUsage> {
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind('ai_usage').first<{ data: string }>();
  let u: AskUsage = { date: vnDay(), counts: {} };
  if (row) {
    try {
      const p = JSON.parse(row.data) as AskUsage;
      if (p.date === vnDay() && p.counts) u = p;
    } catch {
      /* bắt đầu lại */
    }
  }
  return u;
}
async function askUsageWrite(db: D1Database, u: AskUsage, userId: string) {
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES ('ai_usage', ?, 1, ?, ?)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .bind(JSON.stringify(u), nowIso(), userId)
    .run();
}

hubRoutes.get('/ask/quota', async (c) => {
  const who = await askWho(c);
  const u = await askUsageRead(c.env.DB);
  const used = u.counts[who.id] ?? 0;
  return ok(c, { limit: who.limit, used, left: Math.max(0, who.limit - used) });
});

hubRoutes.post('/ask', async (c) => {
  const { AI_BASE_URL, AI_API_KEY, AI_MODEL } = c.env;
  if (!AI_BASE_URL || !AI_API_KEY) {
    throw badRequest('AI_NOT_CONFIGURED', 'Máy chủ chưa được nối với AI. Báo quản trị để cài đặt.');
  }
  const body = (await c.req.json().catch(() => ({}))) as { question?: string; pack?: string };
  const question = String(body.question ?? '').trim().slice(0, 600);
  const dataPack = String(body.pack ?? '').slice(0, 16000);
  if (!question) throw badRequest('EMPTY', 'Chưa có câu hỏi');

  const who = await askWho(c);
  const usage = await askUsageRead(c.env.DB);
  const used = usage.counts[who.id] ?? 0;
  if (used >= who.limit) {
    throw badRequest('ASK_LIMIT', `Hôm nay bạn đã hỏi đủ ${who.limit} câu. Sáng mai sẽ hỏi tiếp được.`);
  }
  usage.counts[who.id] = used + 1;
  await askUsageWrite(c.env.DB, usage, who.id);

  const refund = async () => {
    const u = await askUsageRead(c.env.DB);
    u.counts[who.id] = Math.max(0, (u.counts[who.id] ?? 1) - 1);
    await askUsageWrite(c.env.DB, u, who.id);
  };

  try {
    const res = await fetch(`${AI_BASE_URL.replace(/\/$/, '')}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${AI_API_KEY}` },
      body: JSON.stringify({
        model: AI_MODEL || 'Combo_Content',
        stream: false,
        temperature: 0.2,
        messages: [
          { role: 'system', content: ASK_SYSTEM },
          { role: 'user', content: `DỮ LIỆU:\n${dataPack}\n\nCÂU HỎI: ${question}` },
        ],
      }),
      signal: AbortSignal.timeout(120_000),
    });
    const raw = await res.text();
    if (!res.ok) {
      console.error('[hub/ask] 9router', res.status, raw.slice(0, 300));
      throw badRequest('AI_FAILED', `AI báo lỗi ${res.status}. Thử lại sau ít phút, câu hỏi này không bị tính.`);
    }
    let text = '';
    if (raw.trimStart().startsWith('data:')) {
      for (const line of raw.split(/\r?\n/)) {
        const payload = line.slice(5).trim();
        if (!line.startsWith('data:') || !payload || payload === '[DONE]') continue;
        const chunk = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }> };
        for (const ch of chunk.choices ?? []) text += ch.delta?.content ?? '';
      }
    } else {
      const data = JSON.parse(raw) as { choices: Array<{ message: { content: string } }> };
      text = data.choices[0]?.message.content ?? '';
    }
    if (!text.trim()) throw badRequest('AI_EMPTY', 'AI chưa trả lời được, thử lại, câu hỏi này không bị tính.');
    return ok(c, { text: text.trim(), limit: who.limit, left: Math.max(0, who.limit - (used + 1)) });
  } catch (e) {
    await refund();
    throw e;
  }
});
