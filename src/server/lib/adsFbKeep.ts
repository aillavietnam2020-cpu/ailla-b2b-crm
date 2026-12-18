/**
 * Khi VPS không đọc được một tài khoản quảng cáo (Facebook báo thiếu quyền) mà vẫn muốn gửi số của các tài khoản còn lại,
 * giữ lại phần số cũ của tài khoản đó đang có trên web, để số tháng cũ không bị mất khi web thay toàn bộ các ngày.
 * Chỉ bổ sung cho ngày mà lần gửi mới chưa có dòng nào của tài khoản đó; không đụng tới tài khoản khác.
 */
type FbRow = Record<string, unknown> & { account?: unknown };
type Days = Record<string, { fb?: FbRow[] } & Record<string, unknown>>;

export function cleanKeepAccounts(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x)).filter((x) => /^\d{5,20}$/.test(x)).slice(0, 10);
}

export function keepAccountRows(prev: Days | undefined, next: Days, accounts: string[]): number {
  if (!prev || accounts.length === 0) return 0;
  let kept = 0;
  for (const [day, d] of Object.entries(next)) {
    const old = prev[day]?.fb;
    if (!Array.isArray(old)) continue;
    if (!Array.isArray(d.fb)) d.fb = [];
    for (const acc of accounts) {
      if (d.fb.some((r) => String(r.account) === acc)) continue;
      for (const r of old) {
        if (String(r.account) === acc) {
          d.fb.push(r);
          kept++;
        }
      }
    }
  }
  return kept;
}
