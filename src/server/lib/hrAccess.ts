import type { AuthContext } from '../env';
import { nowIso } from '@shared/datetime';
import { unpack } from './pack';
import { auditStatement } from './audit';

/**
 * Ai được xem dữ liệu nhân sự (lương, CCCD, ngân hàng, hồ sơ, file đính kèm):
 * CEO, kế toán (quyền xem công nợ toàn công ty), và người trong khu quản trị có quyền
 * "quản lý nhân sự" / "bảng lương" hoặc thuộc phòng HCNS.
 *
 * QUAN TRỌNG: danh sách người được xem KHÔNG đọc trực tiếp từ bản dữ liệu chung (bản chung ai trong khu
 * Marketing cũng ghi được, nên không thể tin). Danh sách tin cậy ('hr_grant') chỉ được cập nhật khi CEO ghi
 * bản dữ liệu chung (hub.ts), và lần đầu được dựng từ bản chung đang có.
 */
type HubUser = { id?: string; crm?: string; active?: boolean; phongBan?: string; perms?: string[] };
export const HR_GRANT_KEY = 'hr_grant';

/** Những tài khoản CRM (theo mã đăng nhập) được xem nhân sự, suy ra từ danh sách người dùng của khu Marketing. */
export function hrGrantFromUsers(users: HubUser[] | undefined): string[] {
  const ids = new Set<string>();
  for (const u of users ?? []) {
    if (!u || !u.crm || u.active === false) continue;
    if (u.phongBan === 'HCNS' || u.perms?.some((p) => p === 'nhansu.quanly' || p === 'luong.quanly')) ids.add(u.crm);
  }
  return [...ids];
}

export async function saveHrGrant(db: D1Database, ids: string[], userId: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .bind(HR_GRANT_KEY, JSON.stringify(ids), nowIso(), userId)
    .run();
}

async function loadHrGrant(db: D1Database): Promise<string[] | null> {
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(HR_GRANT_KEY).first<{ data: string }>();
  if (!row) return null;
  try {
    const v = JSON.parse(row.data);
    return Array.isArray(v) ? v.map(String) : null;
  } catch {
    return null;
  }
}

export async function canHr(db: D1Database, auth: AuthContext): Promise<boolean> {
  if (auth.user.role === 'CEO' || auth.permissions.includes('debt.read.all')) return true;
  let ids = await loadHrGrant(db);
  if (!ids) {
    // Lần đầu sau khi bật cơ chế này: dựng từ bản chung đang có, rồi từ đó chỉ CEO mới đổi được.
    const row = await db.prepare("SELECT data FROM hub_state WHERE id = 'main'").first<{ data: string }>();
    if (!row) return false;
    const data = JSON.parse(await unpack(row.data)) as { users?: HubUser[] };
    ids = hrGrantFromUsers(data.users);
    await saveHrGrant(db, ids, auth.user.id);
  }
  return ids.includes(auth.user.id);
}

/**
 * Người chỉ làm Tuyển dụng (quyền "tuyendung.lam", CEO cấp ở Phân quyền): vào được trang Tuyển dụng nhưng KHÔNG xem
 * lương, hồ sơ nhân sự. Giống hr_grant: danh sách tin cậy chỉ cập nhật khi CEO ghi bản dữ liệu chung.
 */
export const TD_GRANT_KEY = 'td_grant';

export function tdGrantFromUsers(users: HubUser[] | undefined): string[] {
  return (users ?? []).filter((u) => !!u && !!u.crm && u.active !== false && !!u.perms?.includes('tuyendung.lam')).map((u) => String(u.crm));
}

export async function saveTdGrant(db: D1Database, ids: string[], userId: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .bind(TD_GRANT_KEY, JSON.stringify(ids), nowIso(), userId)
    .run();
}

/** Ai được làm Tuyển dụng: người xem được nhân sự (canHr) hoặc người CEO cấp riêng quyền Tuyển dụng. */
export async function canTuyenDung(db: D1Database, auth: AuthContext): Promise<boolean> {
  if (await canHr(db, auth)) return true;
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(TD_GRANT_KEY).first<{ data: string }>();
  if (!row) return false;
  try {
    const v = JSON.parse(row.data);
    return Array.isArray(v) && v.map(String).includes(auth.user.id);
  } catch {
    return false;
  }
}

/** Người bị khóa (Đã nghỉ) thì rút khỏi danh sách được xem nhân sự ngay, không đợi CEO ghi lại. */
export async function dropHrGrant(db: D1Database, crmIds: string[], userId: string): Promise<void> {
  const ids = await loadHrGrant(db);
  if (!ids) return;
  const left = ids.filter((id) => !crmIds.includes(id));
  if (left.length !== ids.length) await saveHrGrant(db, left, userId);
}

/**
 * Khóa / mở lại tài khoản đăng nhập theo trạng thái nhân sự (hub.ts). Không đụng tài khoản CEO và chính người đang ghi.
 * Trả về những tài khoản thực sự đổi.
 */
export async function setAccountStatus(
  db: D1Database,
  crmIds: string[],
  status: 'ACTIVE' | 'DISABLED',
  actorId: string,
  requestId: string | null,
): Promise<string[]> {
  const done: string[] = [];
  const now = nowIso();
  for (const id of [...new Set(crmIds)]) {
    if (id === actorId) continue;
    const res = await db
      .prepare(
        `UPDATE users SET status = ?, updated_at = ? WHERE id = ? AND role <> 'CEO' AND status <> ? AND deleted_at IS NULL`,
      )
      .bind(status, now, id, status)
      .run();
    if (!res.meta.changes) continue;
    done.push(id);
    await auditStatement(db, {
      actorId,
      action: 'USER_UPDATED',
      entityType: 'USER',
      entityId: id,
      after: { status, reason: status === 'DISABLED' ? 'Nhân sự: Đã nghỉ' : 'Nhân sự: quay lại làm' },
      requestId,
      ip: null,
    }).run();
  }
  return done;
}

/**
 * Người được CEO giao duyệt phiếu điều chỉnh bậc (quyền "luong.duyetbac"). Giống hr_grant: danh sách tin cậy chỉ cập nhật
 * khi CEO ghi bản dữ liệu chung. Kèm mã nhân sự để chặn tự duyệt dòng của chính mình.
 */
export const BAC_DUYET_KEY = 'bac_duyet';
export type NguoiDuyetBac = { crm: string; maNS: string };

export function bacDuyetFromUsers(users: (HubUser & { role?: string; maNS?: string })[] | undefined): NguoiDuyetBac[] {
  return (users ?? [])
    .filter((u) => !!u && !!u.crm && u.active !== false && u.role !== 'admin' && !!u.perms?.includes('luong.duyetbac'))
    .map((u) => ({ crm: String(u.crm), maNS: String(u.maNS ?? '') }));
}

export async function saveBacDuyet(db: D1Database, list: NguoiDuyetBac[], userId: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .bind(BAC_DUYET_KEY, JSON.stringify(list), nowIso(), userId)
    .run();
}

export async function loadBacDuyet(db: D1Database): Promise<NguoiDuyetBac[]> {
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(BAC_DUYET_KEY).first<{ data: string }>();
  if (!row) return [];
  try {
    const v = JSON.parse(row.data);
    return Array.isArray(v) ? (v as NguoiDuyetBac[]) : [];
  } catch {
    return [];
  }
}
