/**
 * Ai sửa được giá điều chỉnh, cơ chế thưởng NPP, bảng giá riêng (Kênh OEM) — chị Hoa chốt 03/12:
 * "sale bình thường không được sửa; chỉ lead sale, kế toán trưởng, Thảo hoặc chị chỉnh, ai chỉnh chị cũng phải duyệt".
 *  direct : CEO, sửa là áp dụng ngay.
 *  request: Quản lý / lead sale (vai MANAGER hoặc quyền đề xuất, duyệt giá), kế toán (gói kế toán, xem công nợ toàn công ty):
 *           sửa thành yêu cầu chờ CEO duyệt.
 *  none   : sale thường.
 */
export type PriceEditMode = 'direct' | 'request' | 'none';

export function priceEditMode(role: string, perms: ReadonlyArray<string>): PriceEditMode {
  if (role === 'CEO') return 'direct';
  if (role === 'MANAGER' || perms.includes('price.propose') || perms.includes('price.approve') || perms.includes('debt.read.all')) {
    return 'request';
  }
  return 'none';
}
