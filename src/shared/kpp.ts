/**
 * CRM Kênh phân phối (chị Hoa duyệt 05/12/2026): giai đoạn khách tiềm năng và cách luồng chăm sinh việc mỗi ngày.
 * Dùng chung máy chủ + giao diện để màn hình và việc hôm nay tính giống nhau.
 */

export const LEAD_STAGES = ['NEW', 'CONTACTED', 'QUOTED', 'SAMPLED', 'NEGOTIATING', 'LOST', 'WON'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];
/** Kênh của khách tiềm năng (chị Hoa 06/12): pp = Kênh phân phối, oem = Kênh OEM. */
export type LeadChannel = 'pp' | 'oem';
export const leadChannel = (v: unknown): LeadChannel => (v === 'oem' ? 'oem' : 'pp');
export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  NEW: 'Mới vào',
  CONTACTED: 'Đã liên hệ',
  QUOTED: 'Đã báo giá',
  SAMPLED: 'Đã gửi mẫu',
  NEGOTIATING: 'Thương lượng',
  LOST: 'Không thành',
  WON: 'Đã lên đơn',
};

export const FLOW_APPLY = ['LEAD_ASSIGNED', 'QUOTED', 'REORDER_LATE', 'DORMANT', 'MANUAL'] as const;
export type FlowApply = (typeof FLOW_APPLY)[number];
export const FLOW_APPLY_LABELS: Record<FlowApply, string> = {
  LEAD_ASSIGNED: 'Khi chia data cho sale',
  QUOTED: 'Khi ghi báo giá',
  REORDER_LATE: 'Khách quá hạn đặt lại',
  DORMANT: 'Khách ngủ đông',
  MANUAL: 'Sale tự chọn',
};

export const FLOW_ENDS = ['REPORT', 'LOST', 'STOP'] as const;
export type FlowEnd = (typeof FLOW_ENDS)[number];
export const FLOW_END_LABELS: Record<FlowEnd, string> = {
  REPORT: 'Báo quản lý',
  LOST: 'Chuyển sang Không thành',
  STOP: 'Dừng luồng',
};

export const CARE_CHANNELS = ['Gọi điện', 'Zalo', 'Gặp trực tiếp', 'Messenger', 'Khác'] as const;

export interface FlowStep {
  day: number;
  job: string;
  channel: string;
}

export interface KppFlow {
  id: string;
  name: string;
  apply_on: FlowApply;
  steps: FlowStep[];
  every_days: number | null;
  every_job: string | null;
  until_days: number;
  end_action: FlowEnd;
  sort: number;
  active: number;
  /** Luồng của kênh nào: 'pp' Kênh phân phối, 'oem' Kênh OEM (07/12). */
  sales_channel: 'pp' | 'oem';
}

/** Số ngày từ a tới b (chuỗi YYYY-MM-DD), b sau a thì dương. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000);
}

/** Hôm nay là ngày thứ mấy của luồng (ngày bắt đầu là ngày 1). */
export function flowDay(startDate: string, today: string): number {
  return daysBetween(startDate, today) + 1;
}

/** Các ngày có việc: các bước + sau bước cuối cứ every_days ngày một lần, không quá until_days. */
export function flowPlan(f: Pick<KppFlow, 'steps' | 'every_days' | 'until_days'>): number[] {
  const days = f.steps.map((s) => s.day);
  const last = Math.max(0, ...days);
  if (f.every_days && f.every_days > 0) {
    for (let n = last + f.every_days; n <= f.until_days; n += f.every_days) days.push(n);
  }
  return [...new Set(days)].filter((n) => n >= 1 && n <= f.until_days).sort((a, b) => a - b);
}

/** Việc của một ngày trong luồng: đúng bước thì lấy bước, còn lại là việc lặp. */
export function flowJobAt(f: Pick<KppFlow, 'steps' | 'every_job'>, day: number): { job: string; channel: string } {
  const s = f.steps.find((x) => x.day === day);
  if (s) return { job: s.job, channel: s.channel };
  return { job: f.every_job || 'Hỏi thăm khách', channel: 'Zalo' };
}

export type FlowTask =
  | { kind: 'step'; day: number; job: string; channel: string; late: number }
  | { kind: 'end'; action: FlowEnd };

/**
 * Việc luồng cần làm hôm nay: bước sớm nhất chưa làm mà đã tới ngày (trễ thì ghi số ngày trễ).
 * Quá until_days ngày mà vẫn trong luồng thì trả việc kết thúc (báo quản lý / không thành / dừng).
 */
export function flowTask(
  f: Pick<KppFlow, 'steps' | 'every_days' | 'every_job' | 'until_days' | 'end_action'>,
  startDate: string,
  doneDay: number,
  today: string,
): FlowTask | null {
  const n = flowDay(startDate, today);
  if (n > f.until_days) return { kind: 'end', action: f.end_action };
  const due = flowPlan(f).find((d) => d > doneDay);
  if (due === undefined || due > n) return null;
  const j = flowJobAt(f, due);
  return { kind: 'step', day: due, job: j.job, channel: j.channel, late: n - due };
}

/** Làm xong việc hôm nay: đánh dấu đã làm tới ngày có việc gần nhất ≤ hôm nay. */
export function flowDoneUpTo(f: Pick<KppFlow, 'steps' | 'every_days' | 'until_days'>, startDate: string, today: string, doneDay: number): number {
  const n = flowDay(startDate, today);
  const passed = flowPlan(f).filter((d) => d <= n);
  return Math.max(doneDay, passed.length ? passed[passed.length - 1] : 0);
}

/** Kiểm tra một luồng trước khi lưu; trả câu báo lỗi tiếng Việt hoặc null. */
export function checkFlow(f: Pick<KppFlow, 'name' | 'steps' | 'every_days' | 'until_days'>): string | null {
  if (!f.name.trim()) return 'Chưa đặt tên luồng';
  if (!f.steps.length) return 'Luồng cần ít nhất một bước';
  if (!(f.until_days >= 1 && f.until_days <= 365)) return 'Số ngày tối đa phải từ 1 đến 365';
  const seen = new Set<number>();
  for (const s of f.steps) {
    if (!Number.isInteger(s.day) || s.day < 1) return 'Ngày của mỗi bước phải là số từ 1 trở lên';
    if (s.day > f.until_days) return `Bước ngày ${s.day} quá số ngày tối đa của luồng`;
    if (seen.has(s.day)) return `Có hai bước cùng ngày ${s.day}`;
    if (!s.job.trim()) return `Bước ngày ${s.day} chưa ghi việc`;
    seen.add(s.day);
  }
  if (f.every_days != null && !(Number.isInteger(f.every_days) && f.every_days >= 1 && f.every_days <= 90)) {
    return 'Số ngày lặp lại phải từ 1 đến 90';
  }
  return null;
}
