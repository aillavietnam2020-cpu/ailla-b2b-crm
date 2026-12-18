import { useApi } from '../lib/hooks';

/** Chọn nhân viên (mã NS trong bảng nhân sự) cho khách cấp "Nhân viên": cuối tháng trừ lương đúng người. */
export function StaffPicker({ value, onPick }: { value: string; onPick: (ma: string, ten: string) => void }) {
  const list = useApi<Array<{ ma: string; ten: string }>>('/api/staff-purchases/staff');
  const rows = list.data ?? [];
  const khac = value && !rows.some((r) => r.ma === value);
  return (
    <select
      value={value}
      onChange={(e) => onPick(e.target.value, rows.find((r) => r.ma === e.target.value)?.ten ?? '')}
    >
      <option value="">{list.loading ? 'Đang tải…' : list.error ? 'Không tải được danh sách' : '— Chọn nhân viên —'}</option>
      {khac && <option value={value}>{value}</option>}
      {rows.map((r) => (
        <option key={r.ma} value={r.ma}>
          {r.ma} · {r.ten}
        </option>
      ))}
    </select>
  );
}
