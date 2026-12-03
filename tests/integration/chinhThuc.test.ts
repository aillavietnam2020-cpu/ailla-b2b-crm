import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Lên chính thức: Hành chính nhân sự lập, CEO duyệt một lần, bậc ghi theo tháng; người khác không được. */
let ctx: TestContext;
beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
  for (const id of ['user-thao', 'user-huyen']) await ctx.request(`/api/admin/users/${id}/marketing`, { as: USERS.ceo, body: { mode: 'only' } });
  const data = {
    users: [
      { id: 'u_chi', name: 'CEO', role: 'admin', crm: 'user-ceo', phongBan: '', perms: [], active: true },
      { id: 'u_nv', name: 'NV Content', role: 'content', crm: 'user-thao', phongBan: 'CM', maNS: 'NV02', perms: [], active: true },
      { id: 'u_hr', name: 'HCNS', role: 'nhanvien', crm: 'user-huyen', phongBan: 'HCNS', maNS: 'NV03', perms: [], active: true },
    ],
    staff: [
      { ma: 'NV02', ten: 'Nhân viên B', pb: 'CM', tt: 'Thử việc' },
      { ma: 'NV03', ten: 'Nhân viên C', pb: 'HCNS', tt: 'Chính thức' },
    ],
    cards: [],
    tasks: [],
    hr: { loaded: true, ns: {} },
  };
  expect((await ctx.request('/api/hub/state', { as: USERS.ceo, method: 'PUT', body: { version: 0, data } })).status).toBe(200);
});
const goi = (path: string, as: (typeof USERS)[keyof typeof USERS], body: unknown) => ctx.request(`/api/hub/luong${path}`, { as, method: 'POST', body });
const moi = {
  ma: 'NV02', tu: '2027-03-16', loai: 'HĐLĐ xác định thời hạn', soHd: 'HD-01', ky: '2027-03-16', het: '2028-03-15',
  vt: 'Content', bac: 'L2a', deal: 0, ly: '', luong: 8_470_000, nenBH: 8_470_000, luongCu: 6_200_000, nenBHCu: 0, nx: 'Đạt',
};

describe('Phiếu lên chính thức trên máy chủ', () => {
  it('lập, trả lại, sửa, duyệt; bậc ghi theo tháng; chặn người thường và phiếu trùng', async () => {
    expect((await goi('/chinhthuc', USERS.thao, moi)).status).toBe(403);
    expect((await goi('/chinhthuc', USERS.huyen, { ...moi, het: '' })).status).toBe(400);
    expect((await goi('/chinhthuc', USERS.huyen, { ...moi, ma: 'NV03' })).status).toBe(409);
    const g = await goi('/chinhthuc', USERS.huyen, moi);
    expect(g.status).toBe(200);
    const id = g.body.data.lct[0].id as string;
    expect((await goi('/chinhthuc', USERS.huyen, moi)).status).toBe(409);
    expect((await goi('/chinhthuc/xu-ly', USERS.huyen, { id, viec: 'duyet' })).status).toBe(403);
    expect((await goi('/chinhthuc/xu-ly', USERS.ceo, { id, viec: 'tra' })).status).toBe(400);
    expect((await goi('/chinhthuc/xu-ly', USERS.ceo, { id, viec: 'tra', ly: 'Xem lại bậc' })).body.data.lct[0].st).toBe('tra');
    expect((await goi('/chinhthuc/xu-ly', USERS.ceo, { id, viec: 'duyet' })).status).toBe(409);
    expect((await goi('/chinhthuc', USERS.huyen, { ...moi, id, bac: 'L2b', luong: 9_735_000 })).body.data.lct).toHaveLength(1);
    expect((await goi('/chinhthuc/xu-ly', USERS.ceo, { id, viec: 'duyet', dau: '8470000|2027-03-16|L2a' })).status).toBe(409);
    const ok = await goi('/chinhthuc/xu-ly', USERS.ceo, { id, viec: 'duyet', dau: '9735000|2027-03-16|L2b' });
    expect(ok.body.data.lct[0].st).toBe('ok');
    expect(ok.body.data.gan).toMatchObject([{ ma: 'NV02', bac: 'L2b', tu: '2027-03' }]);
    expect((await goi('/chinhthuc/xu-ly', USERS.huyen, { id, viec: 'rut' })).status).toBe(409);
    const nguoiThuong = await ctx.request('/api/hub/luong', { as: USERS.thao });
    expect(nguoiThuong.body.data.lct).toBeUndefined();
  });
});
