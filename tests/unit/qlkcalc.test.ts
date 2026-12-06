import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Quản lý kênh: đọc file TikTok, cộng số theo 28 ngày, đo tiến độ (hub/src/qlkcalc.js). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Q: any = new Function(`${readFileSync('hub/src/qlkcalc.js', 'utf8')}\nreturn {qlkNum,qlkDate,qlkDates,qlkParseSheet,qlkMergeDays,qlkWin,qlkPct,qlkMet};`)();
const T = '2026-12-06';

describe('Đọc số và ngày trong file', () => {
  it('số kiểu Việt Nam, kiểu Mỹ, %, K', () => {
    expect(Q.qlkNum('1.234')).toBe(1234);
    expect(Q.qlkNum('1,234')).toBe(1234);
    expect(Q.qlkNum('1.234.567')).toBe(1234567);
    expect(Q.qlkNum('12.5%')).toBe(12.5);
    expect(Q.qlkNum('12,5%')).toBe(12.5);
    expect(Q.qlkNum('1,2K')).toBe(1200);
    expect(Q.qlkNum('2.149.000₫')).toBe(2149000);
    expect(Q.qlkNum('')).toBe(0);
    expect(Q.qlkNum('--')).toBe(0);
  });
  it('ngày không có năm thì không vượt hôm nay', () => {
    expect(Q.qlkDate('December 5', T)).toBe('2026-12-05');
    expect(Q.qlkDate('December 20', T)).toBe('2025-12-20');
    expect(Q.qlkDate('5 thg 12', T)).toBe('2026-12-05');
    expect(Q.qlkDate('5 tháng 12, 2026', T)).toBe('2026-12-05');
    expect(Q.qlkDate('2026-11-08', T)).toBe('2026-11-08');
    expect(Q.qlkDate('08/11/2026', T, 'dm')).toBe('2026-11-08');
    expect(Q.qlkDate(46361, T)).toBe('2026-12-05');
    expect(Q.qlkDate('31/02/2026', T, 'dm')).toBe('');
  });
  it('cột ngày kiểu tháng/ngày của Excel Mỹ tự nhận ra', () => {
    expect(Q.qlkDates(['11/30/26', '12/1/26', '12/2/26'], T)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(Q.qlkDates(['30/11/2026', '01/12/2026'], T)).toEqual(['2026-11-30', '2026-12-01']);
  });
});

describe('Nhận ra loại file TikTok', () => {
  it('Tổng quan TikTok Studio (tiếng Anh): lượt xem hồ sơ không lẫn với lượt xem video', () => {
    const r = Q.qlkParseSheet([['Date', 'Video Views', 'Profile Views', 'Likes', 'Comments', 'Shares'], ['December 4', '1,200', '30', '50', '2', '3'], ['December 5', '1,500', '40', '60', '1', '0']], T);
    expect(r.kind).toBe('days');
    expect(r.days['2026-12-05']).toEqual({ vv: 1500, pf: 40, lk: 60, cm: 1, sh: 0 });
  });
  it('Tổng quan TikTok Studio thật: ngày ghi bằng chữ "6 tháng Mười", "1 tháng Mười Hai"', () => {
    const r = Q.qlkParseSheet([['Date', 'Video Views', 'Profile Views', 'Likes', 'Comments', 'Shares'], ['6 tháng Mười', '133852', '220', '406', '17', '48'], ['30 tháng Mười Một', '29670', '71', '97', '2', '11'], ['4 tháng Mười Hai', '68203', '76', '79', '1', '13']], T);
    expect(r.kind).toBe('days');
    expect(Object.keys(r.days).sort()).toEqual(['2026-10-06', '2026-11-30', '2026-12-04']);
    expect(r.days['2026-12-04']).toEqual({ vv: 68203, pf: 76, lk: 79, cm: 1, sh: 13 });
    expect(Q.qlkDate('5 tháng Năm 2025', T)).toBe('2025-05-05');
  });
  it('Người theo dõi (tiếng Việt)', () => {
    const r = Q.qlkParseSheet([['Ngày', 'Người theo dõi', 'Chênh lệch so với ngày trước'], ['04/12/2026', '48.100', '15'], ['05/12/2026', '48.115', '15']], T);
    expect(r.kind).toBe('days');
    expect(r.days['2026-12-05']).toEqual({ fo: 48115, fd: 15 });
  });
  it('Danh sách video TikTok Studio lấy mã video từ link', () => {
    const r = Q.qlkParseSheet([['Video title', 'Video link', 'Post time', 'Total likes', 'Total comments', 'Total shares', 'Total views'], ['Mẹo giặt', 'https://www.tiktok.com/@aillavietnamstore/video/7580000000000000001', '2026-12-02', '10', '1', '2', '900']], T);
    expect(r.kind).toBe('vids');
    expect(r.vids[0]).toMatchObject({ id: '7580000000000000001', vv: 900, lk: 10, cm: 1, sh: 2, t: '2026-12-02' });
  });
  it('File TikTok Shop Video Performance List', () => {
    const r = Q.qlkParseSheet([['[Phạm vi ngày]: 2026-11-08 ~ 2026-12-05'], [], ['ID video', 'Thời gian', 'Thông tin video', 'VV', 'Đơn hàng SKU đã ghi nhận', 'GMV đến từ video (₫)', 'Tỷ lệ xem hết video'], ['7580000000000000001', '2026-12-02 10:00', 'Mẹo giặt', '9.000', '3', '447.000', '12,5%']], T);
    expect(r.kind).toBe('shop');
    expect(r.tu).toBe('2026-11-08');
    expect(r.den).toBe('2026-12-05');
    expect(r.vids[0]).toMatchObject({ id: '7580000000000000001', vv: 9000, don: 3, gmv: 447000, xh: 12.5, t: '2026-12-02' });
  });
  it('bộ file TikTok Studio thật: Nội dung, Người xem, Follower (giờ hoạt động, giới tính, khu vực)', () => {
    const c = Q.qlkParseSheet([['Time', 'Video title', 'Video link', 'Post time', 'Total likes', 'Total comments', 'Total shares', 'Total views'], ['6 tháng Mười Hai', 'Bí quyết đuổi ruồi', 'https://www.tiktok.com/@aillavietnamstore/video/7489040028576861456', '4 tháng Tư', '6844', '132', '592', '4864317']], T);
    expect(c.kind).toBe('vids');
    expect(c.vids[0]).toMatchObject({ id: '7489040028576861456', t: '2025-04-04', vv: 4864317, lk: 6844, cm: 132, sh: 592 });
    const v = Q.qlkParseSheet([['Date', 'Total Viewers', 'New Viewers', 'Returning Viewers'], ['4 tháng Mười Hai', '74104', '12888', '61216'], ['5 tháng Mười Hai', 'undefined', '0', '0']], T);
    expect(v.days).toEqual({ '2026-12-04': { tv: 74104, nv: 12888 } });
    const a = Q.qlkParseSheet([['Date', 'Hour', 'Active followers'], ['4 tháng Mười Hai', '20', '18334'], ['4 tháng Mười Hai', '21', '18809'], ['5 tháng Mười Hai', '21', '0']], T);
    expect(a.kind).toBe('act');
    expect(a.act[21]).toBe(18809);
    expect(Q.qlkParseSheet([['Top territories', 'Distribution'], ['VN', '0.916'], ['Others', '0.077']], T)).toEqual({ kind: 'dist', what: 'terr', rows: [['VN', 0.916], ['Others', 0.077]] });
    expect(Q.qlkParseSheet([['Gender', 'Distribution'], ['Female', '0.58']], T).what).toBe('gender');
  });
  it('file lạ thì báo không nhận ra', () => {
    expect(Q.qlkParseSheet([['a', 'b'], ['1', '2']], T).kind).toBe('none');
  });
});

describe('Cộng số theo ngày', () => {
  it('gộp file mới vào số đã nạp, giữ số ngày gần nhất', () => {
    const m = Q.qlkMergeDays({ '2026-12-01': { vv: 1 }, '2026-12-02': { vv: 2 } }, { '2026-12-02': { fo: 5 }, '2026-12-03': { vv: 3 } }, 2);
    expect(m).toEqual({ '2026-12-02': { vv: 2, fo: 5 }, '2026-12-03': { vv: 3 } });
  });
  it('28 ngày và 28 ngày trước đó', () => {
    const days: Record<string, number[]> = {};
    for (let i = 0; i < 56; i++) {
      const d = new Date(Date.UTC(2026, 9, 11 + i)).toISOString().slice(0, 10);
      days[d] = [i < 28 ? 1 : 2, 0];
    }
    const w = Q.qlkWin(days, 28);
    expect(w.start).toBe('2026-11-08');
    expect(w.end).toBe('2026-12-05');
    expect(w.cur).toEqual([56, 0]);
    expect(w.prev).toEqual([28, 0]);
    expect(w.series[0].length).toBe(28);
    expect(Q.qlkPct(w.cur[0], w.prev[0])).toBe(100);
    expect(Q.qlkWin({ '2026-12-05': [1] }, 28).prev).toBeNull();
  });
});

describe('Tiến độ kế hoạch', () => {
  it('chỉ bài có link mới tính là đã lên', () => {
    const P = [{ link: 'x' }, { link: 'y' }, { link: '' }];
    const m = Q.qlkMet(31, P, [{ link: 'z' }], 6, 31);
    expect(m).toMatchObject({ len: 2, nol: 1, pl: 1, can: 6 });
    expect(m.pct).toBeCloseTo(6.45, 2);
    expect(Q.qlkMet(null, P, [], 6, 31).can).toBeNull();
  });
});
