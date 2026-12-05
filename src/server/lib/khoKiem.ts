import type { AuthContext } from '../env';
import { unpack } from './pack';

/**
 * Chị Hoa 05/12: đơn đã duyệt chờ kho kiểm thì quản đốc và kế toán kho đều phải thấy để kiểm.
 * Quản đốc = người có quyền Xưởng hoặc Điều phối sản xuất trên web vận hành (sx.xuong, sx.dieuphoi).
 * Trả về auth có thêm quyền kho để xem đơn và báo kết quả kiểm tồn; ai không phải quản đốc thì giữ nguyên.
 */
export async function withQuanDoc(db: D1Database, auth: AuthContext): Promise<AuthContext> {
  if (auth.permissions.includes('order.kho.process')) return auth;
  try {
    const row = await db.prepare("SELECT data FROM hub_state WHERE id = 'main'").first<{ data: string }>();
    const users = row ? ((JSON.parse(await unpack(row.data)) as { users?: Array<{ crm?: string; perms?: string[]; active?: boolean }> }).users ?? []) : [];
    const u = users.find((x) => x.crm === auth.user.id && x.active !== false);
    if (!u || !(u.perms ?? []).some((p) => p === 'sx.xuong' || p === 'sx.dieuphoi')) return auth;
    return { ...auth, permissions: [...auth.permissions, 'order.kho.process'] } as AuthContext;
  } catch {
    return auth;
  }
}
