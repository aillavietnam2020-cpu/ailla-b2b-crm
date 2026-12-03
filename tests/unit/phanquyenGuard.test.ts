import { describe, expect, it } from 'vitest';
import { protectUsers, type GuardUser } from '../../src/server/lib/stateGuard';

/* Quyền kiêm nhiệm (u.kiem) mở thêm khu trên menu: chỉ CEO được đặt, người khác gửi lên thì giữ nguyên bản cũ. */
describe('protectUsers giữ u.kiem', () => {
  const old = (): GuardUser[] => [
    { id: 'u_kt', crm: 'c_kt', role: 'nhanvien', perms: ['chiphi.nhap'], kiem: ['sx.kythuat'], phongBan: 'KT', active: true, name: 'Kế toán' },
    { id: 'u_nv', crm: 'c_nv', role: 'content', perms: ['cv.xem'], phongBan: 'CM', active: true, name: 'NV' },
  ];
  it('người thường không tự thêm hay bỏ kiêm nhiệm', () => {
    const inc = JSON.parse(JSON.stringify(old())) as GuardUser[];
    inc[0]!.kiem = [];
    inc[1]!.kiem = ['g.kt'];
    const out = protectUsers(inc, old(), 'c_nv', true);
    expect(out[0]!.kiem).toEqual(['sx.kythuat']);
    expect('kiem' in out[1]!).toBe(false);
  });
});
