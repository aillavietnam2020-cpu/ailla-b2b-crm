import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Cài đặt lương (hub/src/luongcalc.js): công thức HCNS viết, bậc, KPI/OKR theo mốc, thưởng nóng tách riêng. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T: any = new Function(
  `${readFileSync('hub/src/luongcalc.js', 'utf8')}
  return {LC_macdinh,LC_khung,LC_tinh,LC_dich,LC_chay,LC_tinhKPI,LC_k,LC_loi,LC_khacNhau,LC_hieuLuc,LC_thangLam,LC_btMacDinh};`,
)();
const cfg = () => T.LC_macdinh();
const v = {
  chuan: 26, deal: 0, cong: 25, phep: 1, bua: 25, nghi: 0, muon: 0, tca: 0, gio: 0, tet: 0, nong: 0, thang: 12, thnam: 12,
  ds: 1_200_000_000, qc: 28, up: 0, kh: 0, video: 0, dtct: 0, dg: 1,
};

describe('Cài đặt lương', () => {
  it('bậc × hệ số, không thấp hơn lương tối thiểu vùng', () => {
    const c = cfg();
    expect(T.LC_khung(c, 'L2a', 'Digital Marketing / Ads')).toBe(6_468_000);
    expect(T.LC_khung(c, 'L3b', 'Sale B2C')).toBe(7_392_000);
    expect(T.LC_khung(c, 'L1a', 'Phụ trợ')).toBe(5_310_000);
  });
  it('ví dụ Digital L2a đã duyệt trong demo: tổng 24.093.000', () => {
    const r = T.LC_tinh(cfg(), 'Digital Marketing', 'L2a', v);
    expect(Math.round(r.tong)).toBe(24_093_000);
    expect(r.dong.filter((x: { loi: boolean }) => x.loi)).toEqual([]);
  });
  it('deal riêng thay lương bậc, cả lương phép lễ', () => {
    const r = T.LC_tinh(cfg(), 'Digital Marketing', 'L2a', { ...v, deal: 7_800_000 });
    const lay = (id: string) => r.dong.find((x: { id: string }) => x.id === id).tien;
    expect(lay('bac') + lay('phep')).toBe(7_800_000);
  });
  it('thưởng nóng là khoản riêng, không dính thưởng lễ Tết', () => {
    const r = T.LC_tinh(cfg(), 'Kế toán', 'L2a', { ...v, tet: 500_000, nong: 200_000 });
    const lay = (id: string) => r.dong.find((x: { id: string }) => x.id === id);
    expect(lay('tet').tien).toBe(500_000);
    expect(lay('nong').tien).toBe(200_000);
    expect(lay('nong').nhom).toBe('nong');
  });
  it('thưởng đã duyệt vẫn trả khi công thức không kê khoản đó', () => {
    const c = cfg();
    c.VT[0].L = [{ id: 'bac' }];
    const r = T.LC_tinh(c, 'Digital Marketing', 'L2a', { ...v, nong: 300_000 });
    expect(r.dong.at(-1)).toMatchObject({ id: 'nong', tien: 300_000 });
  });
  it('tháng 13 chỉ trả đúng tháng', () => {
    const lay = (thang: number) => T.LC_tinh(cfg(), 'Digital Marketing', 'L2a', { ...v, thang }).dong.find((x: { id: string }) => x.id === 't13').tien;
    expect(lay(1)).toBe(6_468_000);
    expect(lay(12)).toBe(0);
  });
  it('KPI chưa nhập số thì không thưởng; OKR theo % hoàn thành', () => {
    const c = cfg();
    expect(T.LC_tinhKPI(c, T.LC_k(c, 'qc'), { ds: 1e9, qc: 0 })[0]).toBe(0);
    expect(T.LC_tinhKPI(c, T.LC_k(c, 'up'), { okr_up: 21 })[0]).toBe(500_000);
    expect(T.LC_tinhKPI(c, T.LC_k(c, 'tcan'), { okr_tcan: 125_000 })[0]).toBe(1_600_000);
    expect(T.LC_tinhKPI(c, T.LC_k(c, 'vd'), { video: 3 })[0]).toBe(600_000);
  });
  it('đọc công thức: số kiểu Việt, %, NẾU, MIN, VÀ', () => {
    const c = cfg();
    expect(T.LC_chay(c, '30.000 * [Ngày công] + 0,5% * [Doanh số]', { cong: 2, ds: 1000 })).toBe(60_005);
    expect(T.LC_chay(c, 'NẾU([Ngày nghỉ] <= 1 VÀ [Đi muộn] <= 2; MIN(300.000; 200.000); 0)', { nghi: 1, muon: 2 })).toBe(200_000);
    expect(T.LC_chay(c, '-(2 + 3) × 4 ÷ 2', {})).toBe(-10);
  });
  it('công thức lạ hoặc chen mã lệnh thì bị chặn', () => {
    const c = cfg();
    for (const bt of ['alert(1)', 'v.constructor', '[Không có] * 2', '1 +', '(1', '1 2', '1/0'])
      expect(() => T.LC_chay(c, bt, {})).toThrow();
  });
  it('bộ mặc định không có chỗ sai; nêu đúng thay đổi bằng lời', () => {
    const a = cfg();
    expect(T.LC_loi(a)).toEqual([]);
    const b = cfg();
    T.LC_k(b, 'an').tien = 30_000;
    b.BN[0].luong = 6_000_000;
    expect(T.LC_khacNhau(a, a)).toEqual([]);
    expect(T.LC_khacNhau(a, b)).toHaveLength(2);
  });
  it('chọn bản theo tháng áp dụng; đếm tháng làm', () => {
    const L = [{ so: 1, tu: '2027-01' }, { so: 2, tu: '2027-03' }];
    expect(T.LC_hieuLuc(L, '2026-12')).toBeNull();
    expect(T.LC_hieuLuc(L, '2027-02').so).toBe(1);
    expect(T.LC_hieuLuc(L, '2027-05').so).toBe(2);
    expect(T.LC_thangLam('2026-09-01', '2027-01')).toBe(4);
    expect(T.LC_thangLam('2020-01-01', '2027-01')).toBe(12);
  });
});
