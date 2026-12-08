import { describe, expect, it } from 'vitest';
import { adsCaps, adsPlans, ttsCap } from '../../src/server/lib/adsCap';

describe('trần quảng cáo cho báo cáo sáng', () => {
  const now = new Date('2026-12-31T20:00:00Z'); // đã là 01/01/2027 giờ Việt Nam

  it('chưa nhập thì 0,35 cho tháng này và tháng trước theo giờ Việt Nam', () => {
    const r = adsCaps(undefined, undefined, now);
    expect(Object.keys(r)).toEqual(['2026-12', '2027-01']);
    expect(r['2027-01']).toEqual({ 'Việt Anh': 0.35, 'Thảo': 0.35, 'Duẩn': 0.35, 'Tổng': 0.35 });
  });

  it('lấy đúng trần đã nhập, không trả gì khác', () => {
    const r = adsCaps({ '2026-11': { 'Thảo': { cap: 0.4, rev: 5 }, 'Tổng': { cap: 0.37 }, other: [{ name: 'x' }] } }, undefined, now);
    expect(r['2026-11']).toEqual({ 'Việt Anh': 0.35, 'Thảo': 0.4, 'Duẩn': 0.35, 'Tổng': 0.37 });
    expect(JSON.stringify(r)).not.toContain('rev');
  });

  it('trần Facebook CEO nhập: dùng cho Tổng và người chưa có trần riêng', () => {
    const r = adsCaps({ '2026-12': { 'Thảo': { cap: 0.4 }, 'Tổng': { cap: 0.37 } } }, { '2026-12': { fb: 0.3, tts: 0.2 } }, now);
    expect(r['2026-12']).toEqual({ 'Việt Anh': 0.3, 'Thảo': 0.4, 'Duẩn': 0.3, 'Tổng': 0.3 });
  });
});

describe('mục tiêu tháng cho báo cáo tháng', () => {
  const now = new Date('2026-12-08T02:00:00Z');

  it('chỉ tháng đã lưu trong 3 tháng gần nhất', () => {
    expect(adsPlans(undefined, undefined, now)).toEqual({});
    expect(Object.keys(adsPlans({ '2026-09': {}, '2026-11': {} }, { '2026-12': {} }, now))).toEqual(['2026-11']);
  });

  it('doanh số theo adsTargets, Tổng trống thì cộng, không lọt trường khác', () => {
    const r = adsPlans(
      { '2026-12': { 'Thảo': { rev: 1, budget: 2, cap: 0.4, cpo: 3, roas: 4, x: 9 }, 'Duẩn': { rev: 5 }, other: [{ id: 'm1', who: 'Thảo', name: 'n', st: 'Đạt', kq: 'k', note: 'bí' }] } },
      { '2026-12': { 'Thảo': 100 } },
      now,
    );
    expect(r['2026-12']).toEqual({
      'Việt Anh': {},
      'Thảo': { rev: 100, budget: 2, cap: 0.4, cpo: 3, roas: 4 },
      'Duẩn': { rev: 5 },
      'Tổng': { rev: 105 },
      other: [{ who: 'Thảo', name: 'n', st: 'Đạt', kq: 'k' }],
    });
  });
});

describe('trần TikTok cho agent', () => {
  it('lấy tháng gần nhất đã nhập, không lấy tháng sau; chưa có thì 0,35', () => {
    const t = { '2026-10': { tts: 0.3 }, '2026-11': { fb: 0.4 }, '2027-01': { tts: 0.2 } };
    expect(ttsCap(t, '2026-12')).toBe(0.3);
    expect(ttsCap(t, '2027-01')).toBe(0.2);
    expect(ttsCap(t, '2026-09')).toBe(0.35);
    expect(ttsCap(undefined, '2026-12')).toBe(0.35);
  });
});
