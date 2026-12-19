import { describe, expect, it } from 'vitest';
import { cleanKeepAccounts, keepAccountRows, keepOldDays, mergeKenhFbPages } from '../../src/server/lib/adsFbKeep';

const rowA = { account: '111', campaign_id: 'a', spend: 1000 };
const rowB = { account: '222', campaign_id: 'b', spend: 500 };

describe('keepAccountRows', () => {
  it('giữ số cũ của tài khoản bị lỗi, không đụng tài khoản khác', () => {
    const prev = { '2026-11-01': { fb: [rowA, rowB] } };
    const next = { '2026-11-01': { fb: [{ ...rowB, spend: 700 }] } };
    const n = keepAccountRows(prev, next, ['111']);
    expect(n).toBe(1);
    expect(next['2026-11-01'].fb).toHaveLength(2);
    expect(next['2026-11-01'].fb.find((r) => r.account === '222')?.spend).toBe(700);
    expect(next['2026-11-01'].fb.find((r) => r.account === '111')?.spend).toBe(1000);
  });
  it('ngày mới đã có dòng của tài khoản đó thì không thêm lần nữa', () => {
    const prev = { d: { fb: [rowA] } };
    const next = { d: { fb: [{ ...rowA, spend: 9 }] } };
    expect(keepAccountRows(prev, next, ['111'])).toBe(0);
    expect(next.d.fb).toHaveLength(1);
  });
  it('không có danh sách hoặc không có số cũ thì không làm gì', () => {
    const next = { d: { fb: [rowB] } };
    expect(keepAccountRows(undefined, next, ['111'])).toBe(0);
    expect(keepAccountRows({ d: { fb: [rowA] } }, next, [])).toBe(0);
  });
  it('chỉ nhận mã tài khoản là số', () => {
    expect(cleanKeepAccounts(['1056409566271847', 'abc', "1'; drop", 12345678])).toEqual(['1056409566271847', '12345678']);
    expect(cleanKeepAccounts('x')).toEqual([]);
  });
});

describe('keepOldDays', () => {
  it('giữ ngày cũ đã rơi khỏi lần gửi mới, ngày trong lần gửi mới lấy số mới', () => {
    const prev = { '2026-10-01': { fb: [rowA] }, '2026-10-05': { fb: [rowA] } };
    const next = { '2026-10-05': { fb: [rowB] }, '2026-10-06': { fb: [rowB] } };
    expect(keepOldDays(prev, next)).toBe(1);
    expect(next['2026-10-01' as keyof typeof next]).toEqual({ fb: [rowA] });
    expect(next['2026-10-05'].fb).toEqual([rowB]);
  });
  it('không có số cũ hoặc lần gửi trống thì không làm gì', () => {
    expect(keepOldDays(undefined, { d: { fb: [] } })).toBe(0);
    expect(keepOldDays({ a: { fb: [] } }, {})).toBe(0);
  });
});

describe('mergeKenhFbPages', () => {
  it('giữ ngày cũ và page cũ, ngày mới lấy số mới', () => {
    const prev = { p1: { name: 'A', days: { '2026-09-01': [1], '2026-10-01': [2] } }, p2: { name: 'B', days: { '2026-09-01': [5] } } };
    const next: Record<string, unknown> = { p1: { name: 'A', days: { '2026-10-01': [9] } } };
    mergeKenhFbPages(prev, next);
    expect((next.p1 as { days: Record<string, number[]> }).days).toEqual({ '2026-10-01': [9], '2026-09-01': [1] });
    expect(next.p2).toEqual(prev.p2);
  });
});
