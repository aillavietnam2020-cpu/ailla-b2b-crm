import { priceEditMode, type PriceEditMode } from '@shared/priceEdit';
import { useAuth } from '../components/AuthProvider';

/** Người đang đăng nhập sửa giá theo cách nào (src/shared/priceEdit.ts): CEO áp ngay, quản lý / lead sale / kế toán gửi CEO duyệt. */
export function usePriceEdit(): PriceEditMode {
  const { me } = useAuth();
  return me ? priceEditMode(me.user.role, me.permissions) : 'none';
}

/** Câu báo sau khi lưu: máy chủ trả pending thì là "đã gửi CEO duyệt", không thì câu đã lưu bình thường. */
export function savedMsg(res: { data?: unknown } | undefined, done: string): string {
  const d = res?.data as { pending?: boolean; message?: string } | undefined;
  return d?.pending ? d.message || 'Đã gửi CEO duyệt. Duyệt xong mới áp dụng.' : done;
}
