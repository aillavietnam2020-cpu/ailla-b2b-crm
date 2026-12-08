/**
 * Trần % chi phí quảng cáo Facebook trả cho báo cáo sáng trên máy chủ, cùng cách tính với web (adsCap trong adsday.js):
 * từng người: adsPlan[tháng][người].cap (Digital nhập), rồi adsTran[tháng].fb (CEO nhập); Tổng: adsTran.fb rồi dòng Tổng.
 * Chỉ lấy trần, không lấy gì khác. Chưa nhập thì 0,35.
 */
const WHO = ['Việt Anh', 'Thảo', 'Duẩn', 'Tổng'] as const;
const TRAN = 0.35;

export function adsCaps(adsPlan: unknown, adsTran?: unknown, now: Date = new Date()): Record<string, Record<string, number>> {
  const tran = (adsTran && typeof adsTran === 'object' ? adsTran : {}) as Record<string, { fb?: unknown } | undefined>;
  const plan = (adsPlan && typeof adsPlan === 'object' ? adsPlan : {}) as Record<string, Record<string, { cap?: unknown }> | undefined>;
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const month = (back: number) => new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - back, 1)).toISOString().slice(0, 7);
  const months = [...new Set([...[...Object.keys(plan), ...Object.keys(tran)].filter((m) => /^\d{4}-\d{2}$/.test(m)), month(1), month(0)])].sort();
  return Object.fromEntries(
    months.map((m) => [
      m,
      Object.fromEntries(
        WHO.map((w) => {
          const own = Number(plan[m]?.[w]?.cap) || 0;
          const ceo = Number(tran[m]?.fb) || 0;
          const cap = w === 'Tổng' ? ceo || own : own || ceo;
          return [w, cap > 0 ? cap : TRAN];
        }),
      ),
    ]),
  );
}
