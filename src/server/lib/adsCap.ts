/**
 * Trần % chi phí quảng cáo Facebook CEO nhập ở "Nhập mục tiêu tháng" (hub_state main, adsPlan[tháng][người].cap),
 * trả cho báo cáo sáng trên máy chủ. Chỉ lấy trần, không lấy gì khác của adsPlan. Chưa nhập thì 0,35.
 */
const WHO = ['Việt Anh', 'Thảo', 'Duẩn', 'Tổng'] as const;
const TRAN = 0.35;

export function adsCaps(adsPlan: unknown, now: Date = new Date()): Record<string, Record<string, number>> {
  const plan = (adsPlan && typeof adsPlan === 'object' ? adsPlan : {}) as Record<string, Record<string, { cap?: unknown }> | undefined>;
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const month = (back: number) => new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - back, 1)).toISOString().slice(0, 7);
  const months = [...new Set([...Object.keys(plan).filter((m) => /^\d{4}-\d{2}$/.test(m)), month(1), month(0)])].sort();
  return Object.fromEntries(
    months.map((m) => [
      m,
      Object.fromEntries(
        WHO.map((w) => {
          const cap = Number(plan[m]?.[w]?.cap);
          return [w, cap > 0 ? cap : TRAN];
        }),
      ),
    ]),
  );
}
