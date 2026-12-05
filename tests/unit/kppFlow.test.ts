import { describe, expect, it } from 'vitest';
import { checkFlow, flowDoneUpTo, flowPlan, flowTask } from '@shared/kpp';

const moi = {
  name: 'Khách tiềm năng mới',
  steps: [
    { day: 1, job: 'Gọi giới thiệu', channel: 'Gọi điện' },
    { day: 2, job: 'Gửi bảng giá', channel: 'Zalo' },
    { day: 3, job: 'Gọi hỏi ý kiến', channel: 'Gọi điện' },
  ],
  every_days: 2,
  every_job: 'Nhắn Zalo hỏi thăm',
  until_days: 14,
  end_action: 'REPORT' as const,
};

describe('Luồng chăm sóc cài đặt được (chị Hoa 05/12)', () => {
  it('3 ngày chăm liên tục rồi 2 ngày nhắn một lần, tối đa 14 ngày', () => {
    expect(flowPlan(moi)).toEqual([1, 2, 3, 5, 7, 9, 11, 13]);
  });

  it('việc hôm nay: bước sớm nhất chưa làm đã tới ngày, có số ngày trễ', () => {
    expect(flowTask(moi, '2026-12-01', 0, '2026-12-01')).toMatchObject({ kind: 'step', day: 1, job: 'Gọi giới thiệu', late: 0 });
    expect(flowTask(moi, '2026-12-01', 0, '2026-12-03')).toMatchObject({ kind: 'step', day: 1, late: 2 });
    expect(flowTask(moi, '2026-12-01', 3, '2026-12-04')).toBeNull(); // ngày 4 không có việc
    expect(flowTask(moi, '2026-12-01', 3, '2026-12-05')).toMatchObject({ kind: 'step', day: 5, job: 'Nhắn Zalo hỏi thăm' });
  });

  it('quá số ngày tối đa thì trả việc kết thúc theo cài đặt', () => {
    expect(flowTask(moi, '2026-12-01', 13, '2026-12-15')).toEqual({ kind: 'end', action: 'REPORT' });
  });

  it('làm xong hôm nay thì đánh dấu tới ngày có việc gần nhất, việc trễ cũng xong luôn', () => {
    expect(flowDoneUpTo(moi, '2026-12-01', '2026-12-03', 0)).toBe(3);
    expect(flowDoneUpTo(moi, '2026-12-01', '2026-12-06', 3)).toBe(5);
  });

  it('kiểm tra luồng trước khi lưu', () => {
    expect(checkFlow(moi)).toBeNull();
    expect(checkFlow({ ...moi, steps: [] })).toMatch(/ít nhất một bước/);
    expect(checkFlow({ ...moi, steps: [...moi.steps, { day: 2, job: 'x', channel: 'Zalo' }] })).toMatch(/cùng ngày 2/);
    expect(checkFlow({ ...moi, until_days: 2 })).toMatch(/quá số ngày tối đa/);
  });
});
