import { describe, expect, it } from 'vitest';
import { CT_KHONG_HAN, kiemCt, nhacCt } from '@server/services/chinhThuc';

describe('Phiếu lên chính thức', () => {
  it('kiểm hợp đồng và lý do khi khác thang', () => {
    const p = { tu: '2026-12-16', loai: 'HĐLĐ xác định thời hạn', het: '2027-12-15', deal: 0, ly: '' };
    expect(kiemCt(p)).toBeNull();
    expect(kiemCt({ ...p, het: '' })).toContain('hết hạn');
    expect(kiemCt({ ...p, het: '', loai: CT_KHONG_HAN })).toBeNull();
    expect(kiemCt({ ...p, deal: 8_000_000 })).toContain('lý do');
  });
  it('nhắc đúng ngày còn 15 ngày, bỏ người đã có phiếu', () => {
    const staff = [{ ma: 'A', ten: 'Người A', tt: 'Thử việc' }, { ma: 'B', ten: 'Người B', tt: 'Chính thức' }];
    const ns = { A: { hd: { hetTV: '2026-12-18' } }, B: { hd: { hetTV: '2026-12-18' } } };
    expect(nhacCt(staff, ns, [], '2026-12-03')).toHaveLength(1);
    expect(nhacCt(staff, ns, [], '2026-12-04')).toHaveLength(0);
    expect(nhacCt(staff, ns, [{ ma: 'A', st: 'cho' }], '2026-12-03')).toHaveLength(0);
    expect(nhacCt(staff, ns, [{ ma: 'A', st: 'tra' }], '2026-12-03')).toHaveLength(1);
  });
});
