import { describe, expect, it } from 'vitest';
import { mergeAdsVideo, type AdsVideoBlob } from '../../src/server/lib/adsVideo';

const ad = { ad_id: '1', ad: 'QC1', camp_id: 'c', camp: 'TĐ - TLAi', acc: 'a', video_id: 'v', story: 's', thumb: 'img' };
const good = { since: '2026-12-07', until: '2026-12-08', ok: true, ads: [ad], days: { '2026-12-07': [['1', 1000, 3, 90000]], '2026-12-08': [['1', 2000, 4, 120000]] }, orders_total: 7 };

describe('mergeAdsVideo', () => {
  it('lần lấy tốt thì ghi số từng ngày', () => {
    const r = mergeAdsVideo(null, good, '2026-12-15T02:00:00Z');
    expect(Object.keys(r.days)).toEqual(['2026-12-07', '2026-12-08']);
    expect(r.status.ok).toBe(true);
    expect(r.at).toBe('2026-12-15T02:00:00Z');
  });
  it('ngày mới thay ngày cũ cùng ngày, giữ các ngày khác và ảnh cũ', () => {
    const prev = mergeAdsVideo(null, good, '2026-12-14T02:00:00Z');
    const r = mergeAdsVideo(prev, { ...good, ads: [{ ...ad, thumb: '' }], days: { '2026-12-08': [['1', 5000, 9, 1]], '2026-12-09': [['1', 100, 1, 1]] } }, '2026-12-15T02:00:00Z');
    expect(r.days['2026-12-07'][0][2]).toBe(3);
    expect(r.days['2026-12-08'][0][2]).toBe(9);
    expect(Object.keys(r.days)).toHaveLength(3);
    expect(r.ads[0].thumb).toBe('img');
  });
  it('lần lỗi thì giữ số tốt gần nhất, ghi trạng thái lỗi', () => {
    const prev: AdsVideoBlob = mergeAdsVideo(null, good, '2026-12-14T02:00:00Z');
    const r = mergeAdsVideo(prev, { ok: false, errors: ['Facebook báo lỗi'], ads: [] }, '2026-12-15T02:00:00Z');
    expect(r.days).toEqual(prev.days);
    expect(r.at).toBe('2026-12-14T02:00:00Z');
    expect(r.status).toEqual({ at: '2026-12-15T02:00:00Z', ok: false, errors: ['Facebook báo lỗi'] });
  });
  it('máy báo ok nhưng không có đơn nào thì không coi là tốt', () => {
    const prev = mergeAdsVideo(null, good, '2026-12-14T02:00:00Z');
    const r = mergeAdsVideo(prev, { ...good, days: { '2026-12-09': [['1', 100, 0, 0]] } }, '2026-12-15T02:00:00Z');
    expect(Object.keys(r.days)).toHaveLength(2);
    expect(r.status.ok).toBe(false);
  });
  it('bản cũ chưa có số từng ngày thì coi như trống', () => {
    const old = { at: 'x', since: '', until: '', ads: [ad], orders_total: 0, status: { at: 'x', ok: true, errors: [] } } as unknown as AdsVideoBlob;
    const r = mergeAdsVideo(old, good, '2026-12-15T02:00:00Z');
    expect(Object.keys(r.days)).toHaveLength(2);
    expect(r.status.ok).toBe(true);
  });
  it('chưa có số nào mà lỗi thì trả bảng rỗng kèm lỗi', () => {
    const r = mergeAdsVideo(null, { ok: false }, '2026-12-15T02:00:00Z');
    expect(r.days).toEqual({});
    expect(r.status.errors.length).toBe(1);
  });
});

describe('mergeAdsVideo: không xóa số cũ (19/12/2026)', () => {
  it('ngày quá 120 ngày chuyển sang kho lưu, không mất', () => {
    const ad2 = { ad_id: '1', ad: 'a', camp_id: 'c', camp: 'c', acc: 'x', video_id: 'v', story: '', thumb: 't' };
    const prev = { at: '', since: '2026-01-01', until: '2026-01-01', ads: [ad2], days: { '2026-01-01': [['1', 5, 1, 10]] as [string, number, number, number][] }, orders_total: 0, status: { at: '', ok: true, errors: [] } };
    const r = mergeAdsVideo(prev, { since: '2026-12-07', until: '2026-12-08', ok: true, ads: [ad2], days: { '2026-12-08': [['1', 2000, 4, 120000]] }, orders_total: 4 }, 'now');
    expect(r.days['2026-01-01']).toBeUndefined();
    expect(r.archive?.days['2026-01-01']).toEqual([['1', 5, 1, 10]]);
    expect(r.archive?.ads.map((a) => a.ad_id)).toEqual(['1']);
  });
});
