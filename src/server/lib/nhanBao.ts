import { unpack } from './pack';

/**
 * Ai nhận báo việc gì (CEO chốt 19/12/2026): báo theo CHỨC VỤ người phụ trách việc đó, không theo quyền xem.
 * Được xem rộng (CEO, Quản lý, Kế toán trưởng) không có nghĩa là bị báo. Không có ai giữ chức vụ thì báo CEO.
 * Bản trình duyệt cùng bảng: hub/src/core.js (NB_CHUC).
 */
export const NB_CHUC = {
  /** Hàng mua về, đơn nhà phân phối chờ xuất, đơn kho bán lẻ, kiểm kê, xuất hàng mẫu. Quản đốc hiện kiêm kế toán kho.
   *  CEO 19/12: chưa có kế toán kho thì báo cả Quản lý (đang làm phần này). */
  kho: ['Quản đốc', 'Kế toán kho', 'Quản lý'],
  /** Lệnh sản xuất, pha chế, công thức, định mức, thiếu nguyên vật liệu. */
  phache: ['Trưởng kỹ thuật', 'Kỹ thuật sản xuất'],
  /** Phiếu chi dưới 5 triệu; đơn nghỉ của người phòng Hành chính nhân sự. */
  quanly: ['Quản lý'],
  /** Tiền về cần xác nhận. */
  tienve: ['Kế toán trưởng'],
  ceo: ['CEO'],
} as const;
export type ViecBao = keyof typeof NB_CHUC;

type U = { crm?: string; title?: string; role?: string; active?: boolean };

/** Chọn người nhận (mã đăng nhập CRM) từ danh sách người dùng web. Hàm thuần để kiểm thử. */
export function chonNhanBao(users: U[], viec: ViecBao): string[] {
  const live = users.filter((u) => u && u.active !== false && u.crm);
  const chuc: readonly string[] = NB_CHUC[viec];
  const L = live.filter((u) => chuc.includes(String(u.title ?? '').trim()));
  const ceo = live.filter((u) => String(u.title ?? '').trim() === 'CEO' || u.role === 'admin');
  return [...new Set((L.length ? L : ceo).map((u) => u.crm as string))];
}

export async function nhanBao(db: D1Database, viec: ViecBao): Promise<string[]> {
  try {
    const row = await db.prepare("SELECT data FROM hub_state WHERE id = 'main'").first<{ data: string }>();
    const d = row ? (JSON.parse(await unpack(row.data)) as { users?: U[] }) : {};
    return chonNhanBao(d.users ?? [], viec);
  } catch {
    return [];
  }
}
