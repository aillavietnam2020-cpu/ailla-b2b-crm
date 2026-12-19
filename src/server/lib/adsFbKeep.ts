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

/**
 * VPS chỉ gửi khoảng 75 ngày gần nhất mỗi sáng, web thay toàn bộ các ngày nên ngày cũ hơn bị rơi mất
 * (19/12/2026: tháng 10 mất 01–04/10, chi phí quảng cáo Facebook T10 tụt 56,77 tr). Giữ lại các ngày cũ
 * hơn ngày đầu tiên của lần gửi mới; ngày nằm trong lần gửi mới thì luôn lấy số mới.
 */
export function keepOldDays(prev: Days | undefined, next: Days): number {
  if (!prev) return 0;
  const first = Object.keys(next).sort()[0];
  if (!first) return 0;
  let kept = 0;
  for (const [day, d] of Object.entries(prev)) {
    if (day < first && !(day in next)) {
      next[day] = d;
      kept++;
    }
  }
  return kept;
}

/** Số liệu page Facebook (kenh_fb): giữ ngày cũ của từng page và page không còn trong lần gửi mới (chị Hoa 19/12/2026). */
export function mergeKenhFbPages(prev: Record<string, unknown> | undefined, next: Record<string, unknown>): number {
  if (!prev) return 0;
  let kept = 0;
  for (const [id, p] of Object.entries(prev)) {
    const o = p as { days?: Record<string, unknown> };
    const n = next[id] as { days?: Record<string, unknown> } | undefined;
    if (!n) {
      next[id] = p;
      kept++;
      continue;
    }
    if (o?.days && typeof o.days === 'object') {
      n.days = n.days && typeof n.days === 'object' ? n.days : {};
      for (const [d, v] of Object.entries(o.days)) if (!(d in n.days)) {
        n.days[d] = v;
        kept++;
      }
    }
  }
  return kept;
}
