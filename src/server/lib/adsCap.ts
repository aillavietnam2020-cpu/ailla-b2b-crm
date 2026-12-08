/**
 * Trần % chi phí quảng cáo Facebook trả cho báo cáo sáng trên máy chủ, cùng cách tính với web (adsCap trong adsday.js):
 * từng người: adsPlan[tháng][người].cap (Digital nhập), rồi qcTran[tháng].fb (CEO nhập); Tổng: qcTran.fb rồi dòng Tổng.
 * Chỉ lấy trần, không lấy gì khác. Chưa nhập thì 0,35.
 */
const WHO = ['Việt Anh', 'Thảo', 'Duẩn', 'Tổng'] as const;
const TRAN = 0.35;

export function adsCaps(adsPlan: unknown, qcTran?: unknown, now: Date = new Date()): Record<string, Record<string, number>> {
  const tran = (qcTran && typeof qcTran === 'object' ? qcTran : {}) as Record<string, { fb?: unknown } | undefined>;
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

/**
 * Mục tiêu tháng cho báo cáo tháng trên máy chủ, theo đúng cách web đọc: doanh số từng người lấy adsTargets trước rồi adsPlan,
 * dòng Tổng để trống thì cộng ba người. Chỉ tháng đã lưu, trong tháng này và 2 tháng trước; chỉ các trường liệt kê ở đây.
 */
export function adsPlans(adsPlan: unknown, adsTargets?: unknown, now: Date = new Date()): Record<string, Record<string, unknown>> {
  type Row = Record<string, unknown>;
  const obj = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Row;
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const out: Record<string, Row> = {};
  for (const back of [2, 1, 0]) {
    const m = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - back, 1)).toISOString().slice(0, 7);
    if (!obj(adsPlan)[m] && !Object.keys(obj(obj(adsTargets)[m])).length) continue;
    const plan = obj(obj(adsPlan)[m]);
    const target = obj(obj(adsTargets)[m]);
    const month: Row = {};
    let sum = 0;
    for (const w of WHO) {
      const p = obj(plan[w]);
      const row: Row = {};
      for (const f of ['rev', 'budget', 'cap', 'cpo', 'roas']) if (p[f] != null) row[f] = p[f];
      if (w !== 'Tổng') {
        if (target[w] != null) row.rev = target[w];
        sum += Number(row.rev) || 0;
      } else if (!row.rev && sum) row.rev = sum;
      month[w] = row;
    }
    month.other = (Array.isArray(plan.other) ? plan.other : []).map((o) => {
      const { who, name, st, kq } = obj(o);
      return { who, name, st, kq };
    });
    out[m] = month;
  }
  return out;
}

/** Trần TikTok Shop như web (adsTranKenh "tts"): tháng gần nhất không sau tháng hỏi mà CEO đã nhập, chưa có thì 0,3 (CEO chốt 08/12). */
export function ttsCap(qcTran: unknown, month: string): number {
  const tran = (qcTran && typeof qcTran === 'object' ? qcTran : {}) as Record<string, { tts?: unknown } | undefined>;
  const m = Object.keys(tran).filter((x) => x <= month && Number(tran[x]?.tts) > 0).sort().pop();
  return m ? Number(tran[m]?.tts) : 0.3;
}
