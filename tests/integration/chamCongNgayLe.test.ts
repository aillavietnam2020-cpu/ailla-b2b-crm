import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Ngày lễ sửa ở Cài đặt lương: chỉ đổi danh sách ngày lễ; lưu cài đặt chấm công không gửi ngày lễ thì giữ nguyên. */
let ctx: TestContext;
beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
});

describe('Ngày lễ dùng chung giữa Cài đặt lương và chấm công', () => {
  it('lưu riêng ngày lễ, không đè nhau; người thường bị chặn', async () => {
    const url = '/api/hub/chamcong';
    const cu = (await ctx.request(`${url}/caidat`, { as: USERS.ceo })).body.data;
    const le = [{ ngay: '2027-01-01', ten: 'Tết Dương lịch' }];
    expect((await ctx.request(`${url}/ngayle`, { as: USERS.thao, method: 'PUT', body: { ngayLe: le } })).status).toBe(403);
    expect((await ctx.request(`${url}/ngayle`, { as: USERS.ceo, method: 'PUT', body: {} })).status).toBe(400);
    const r = await ctx.request(`${url}/ngayle`, { as: USERS.ceo, method: 'PUT', body: { ngayLe: le } });
    expect(r.body.data.ngayLe).toEqual(le);
    expect(r.body.data.lich).toEqual(cu.lich);
    const { people, deps, ngayLe, ...khac } = cu;
    const s = await ctx.request(`${url}/caidat`, { as: USERS.ceo, method: 'PUT', body: { ...khac, macDinh: cu.lich[1].id } });
    expect(s.body.data.ngayLe).toEqual(le);
    expect(s.body.data.macDinh).toBe(cu.lich[1].id);
  });
});
