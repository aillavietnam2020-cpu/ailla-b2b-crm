import { describe, expect, it } from 'vitest';
import { foldDebtPeriod, type DebtMove } from '../../src/server/services/debts';

// Công nợ theo kỳ (chị Hoa chọn cách 1, 07/12): đầu kỳ + nợ thêm - đã trả = cuối kỳ.
describe('foldDebtPeriod', () => {
  const moves: DebtMove[] = [
    { customer_id: 'A', d: '2026-10-20', k: 'C', a: 30 },
    { customer_id: 'A', d: '2026-10-25', k: 'P', a: 10 },
    { customer_id: 'A', d: '2026-11-05', k: 'C', a: 50 },
    { customer_id: 'A', d: '2026-11-10', k: 'C', a: -5 }, // trả hàng
    { customer_id: 'A', d: '2026-11-30', k: 'P', a: 40 },
    { customer_id: 'A', d: '2026-12-02', k: 'P', a: 20 }, // sau kỳ: bỏ qua
    { customer_id: 'B', d: '2026-11-15', k: 'P', a: 7 },
  ];
  it('tách đầu kỳ, trong kỳ, bỏ khoản sau kỳ', () => {
    const r = foldDebtPeriod({ A: 100, B: 0, C: 3 }, moves, '2026-11-01', '2026-11-30');
    expect(r.A).toEqual({ open: 120, charges: 45, paid: 40, close: 125 });
    expect(r.B).toEqual({ open: 0, charges: 0, paid: 7, close: -7 });
    expect(r.C).toEqual({ open: 3, charges: 0, paid: 0, close: 3 });
  });
  it('cuối kỳ tháng trước = đầu kỳ tháng sau', () => {
    const nov = foldDebtPeriod({ A: 100 }, moves, '2026-11-01', '2026-11-30');
    const dec = foldDebtPeriod({ A: 100 }, moves, '2026-12-01', '2026-12-31');
    expect(dec.A.open).toBe(nov.A.close);
    expect(dec.A.close).toBe(105);
  });
});
