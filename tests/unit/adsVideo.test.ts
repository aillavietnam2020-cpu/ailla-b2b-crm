import { describe, expect, it } from 'vitest';
import { mergeAdsVideo, type AdsVideoBlob } from '../../src/server/lib/adsVideo';

const ad = { ad_id: '1', ad: 'QC1', camp_id: 'c', camp: 'TĐ - TLAi', acc: 'a', video_id: 'v', story: 's', thumb: '', spend: 1000, orders: 3 };
const good = { since: '2026-12-07', until: '2026-12-13', ok: true, ads: [ad], orders_total: 3, no_order_spend: 500 };

describe('mergeAdsVideo', () => {
  it('lần lấy tốt thì thay số cũ', () => {
    const r = mergeAdsVideo(null, good, '2026-12-15T02:00:00Z');
    expect(r.ads).toHaveLength(1);
    expect(r.status.ok).toBe(true);
    expect(r.at).toBe('2026-12-15T02:00:00Z');
  });
  it('lần lỗi thì giữ số tốt gần nhất, ghi trạng thái lỗi', () => {
    const prev: AdsVideoBlob = mergeAdsVideo(null, good, '2026-12-14T02:00:00Z');
    const r = mergeAdsVideo(prev, { ok: false, errors: ['Facebook báo lỗi'], ads: [] }, '2026-12-15T02:00:00Z');
    expect(r.ads).toEqual(prev.ads);
    expect(r.at).toBe('2026-12-14T02:00:00Z');
    expect(r.status).toEqual({ at: '2026-12-15T02:00:00Z', ok: false, errors: ['Facebook báo lỗi'] });
  });
  it('máy báo ok nhưng không có đơn nào thì không coi là tốt', () => {
    const prev = mergeAdsVideo(null, good, '2026-12-14T02:00:00Z');
    const r = mergeAdsVideo(prev, { ...good, ads: [{ ...ad, orders: 0 }] }, '2026-12-15T02:00:00Z');
    expect(r.ads[0].orders).toBe(3);
    expect(r.status.ok).toBe(false);
  });
  it('chưa có số nào mà lỗi thì trả bảng rỗng kèm lỗi', () => {
    const r = mergeAdsVideo(null, { ok: false }, '2026-12-15T02:00:00Z');
    expect(r.ads).toEqual([]);
    expect(r.status.ok).toBe(false);
    expect(r.status.errors.length).toBe(1);
  });
});
