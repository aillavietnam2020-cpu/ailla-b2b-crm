import { describe, expect, it } from 'vitest';
import { tongNgay, tongThang, CC_DEFAULT, DON_THAI_SAN } from '@server/services/chamCong';
import { dangNghi, dangNuoi, kiemDot, kiemSom, mocTs, nhacTs, them, trungDot, type TsDot } from '@server/services/thaiSan';

const dot = (o: Partial<TsDot> = {}): TsDot => ({
  id: 'a', ma: 'NV01', ten: 'Nhân viên A', st: 'ok', duSinh: '2027-03-15', tu: '2027-02-15', thu: 1, so: 1, mo: false, banGiao: '',
  luongBh: 7_000_000, mucTc: 2_530_000, sinh: '', som: '', buoc: 0, viec: {}, tra: '', by: '', byName: '', at: '', duyetName: '', duyetAt: '', nk: [], ...o,
});

describe('Nghỉ thai sản: thời gian và tiền', () => {
  it('6 tháng; con thứ hai 7; sinh đôi cộng 1; ngày cuối tháng không tràn', () => {
    expect(mocTs(dot())).toMatchObject({ thang: 6, lai: '2027-08-15', het: '2027-08-14', hanNld: '2027-09-28', motLan: 5_060_000, baoHiem: 42_000_000, ngayDuongSuc: 5 });
    expect(mocTs(dot({ thu: 2 })).thang).toBe(7);
    expect(mocTs(dot({ so: 2 }))).toMatchObject({ thang: 7, motLan: 10_120_000, ngayDuongSuc: 10 });
    expect(them('2027-08-31', 6)).toBe('2028-02-29');
  });
  it('nghỉ trước sinh tối đa 2 tháng; đi làm sớm sau ít nhất 4 tháng', () => {
    expect(kiemDot({ duSinh: '2027-03-15', tu: '2027-01-15' })).toBeNull();
    expect(kiemDot({ duSinh: '2027-03-15', tu: '2027-01-14' })).toContain('2 tháng');
    expect(kiemDot({ duSinh: '2027-03-15', tu: '2027-03-16' })).toContain('sau ngày dự sinh');
    expect(kiemSom(dot(), '2027-06-14')).toContain('4 tháng');
    expect(kiemSom(dot(), '2027-06-15')).toBeNull();
    expect(kiemSom(dot(), '2027-08-15')).toContain('không sớm hơn');
    expect(mocTs(dot({ som: '2027-06-15' })).lai).toBe('2027-06-15');
  });
  it('đang nghỉ, đang nuôi con, trùng đợt; chỉ tính đợt đã duyệt', () => {
    expect(dangNghi(dot(), '2027-02-15')).toBe(true);
    expect(dangNghi(dot(), '2027-08-15')).toBe(false);
    expect(dangNghi(dot({ st: 'cho' }), '2027-03-01')).toBe(false);
    expect(dangNuoi(dot(), '2027-08-15')).toBe(true);
    expect(dangNuoi(dot(), '2028-03-15')).toBe(false);
    expect(trungDot([dot()], { ...dot(), id: 'b', tu: '2027-04-01' })).toBe(true);
    expect(trungDot([dot({ st: 'huy' })], { ...dot(), id: 'b' })).toBe(false);
  });
  it('nhắc đúng ngày: 15 ngày trước khi đi làm lại, 7 ngày trước hạn hồ sơ', () => {
    expect(nhacTs([dot()], '2027-07-31')[0]).toContain('15 ngày');
    expect(nhacTs([dot()], '2027-09-21')[0]).toContain('còn 7 ngày');
    expect(nhacTs([dot({ viec: { '3-0': { by: '', at: '' } } })], '2027-09-21')).toHaveLength(0);
    expect(nhacTs([dot({ st: 'cho' })], '2027-07-31')).toHaveLength(0);
  });
});

describe('Nghỉ thai sản trong chấm công', () => {
  const lich = CC_DEFAULT.lich[0]!;
  const ngay = (n: string, o: Parameters<typeof tongNgay>[4] = {}) => ({ ngay: n, ...tongNgay([], lich, n, false, o) });
  it('ngày nghỉ thai sản không tính vắng, không cộng công, không cộng lễ', () => {
    const t = tongThang([ngay('2027-03-01', { don: DON_THAI_SAN }), ngay('2027-03-02', { don: DON_THAI_SAN, le: true })], lich, '2027-04-01', CC_DEFAULT.quyTac);
    expect(t).toMatchObject({ nghi: 0, nghiPhep: 0, congHL: 0, leHL: 0, klNgay: 0 });
    expect(t.tsNgay).toBeGreaterThanOrEqual(1);
  });
  it('nuôi con dưới 12 tháng: muộn và sớm cộng lại được bỏ 60 phút', () => {
    const luot = [{ loai: 'vao' as const, at: '2027-09-01T01:40:00Z', trong: 1 }, { loai: 'ra' as const, at: '2027-09-01T10:00:00Z', trong: 1 }];
    const thuong = tongNgay(luot, lich, '2027-09-01', false);
    const nuoi = tongNgay(luot, lich, '2027-09-01', false, { nuoi: true });
    expect(thuong.muon).toBe(40);
    expect(thuong.som).toBe(30);
    expect(nuoi.muon).toBe(0);
    expect(nuoi.som).toBe(10);
  });
});
