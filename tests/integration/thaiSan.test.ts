import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';
import { resetDonCache } from '@server/routes/chamCong';

/** Nghỉ thai sản: Hành chính nhân sự lập, CEO duyệt; chấm công tự ghi; người khác không xem được. */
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
    staff: [{ ma: 'NV02', ten: 'Nhân viên B', pb: 'CM', tt: 'Chính thức' }],
    cards: [],
    tasks: [],
    hr: { loaded: true, ns: {} },
  };
  expect((await ctx.request('/api/hub/state', { as: USERS.ceo, method: 'PUT', body: { version: 0, data } })).status).toBe(200);
  resetDonCache();
});
const goi = (path: string, as: (typeof USERS)[keyof typeof USERS], body: unknown = {}) => ctx.request(`/api/hub/thaisan${path}`, { as, method: 'POST', body });
const moi = { ma: 'NV02', duSinh: '2026-03-15', tu: '2026-02-16', thu: 1, so: 1, mo: false, banGiao: '', luongBh: 7_000_000, mucTc: 2_530_000 };

describe('Nghỉ thai sản trên máy chủ', () => {
  it('lập, duyệt, tích việc theo bước; người thường không xem được; chấm công ghi nghỉ thai sản', async () => {
    expect((await ctx.request('/api/hub/thaisan', { as: USERS.thao })).status).toBe(403);
    expect((await goi('', USERS.huyen, { ...moi, tu: '2025-12-01' })).status).toBe(400);
    const g = await goi('', USERS.huyen, moi);
    expect(g.status).toBe(200);
    const id = g.body.data.id as string;
    expect((await goi('', USERS.huyen, moi)).status).toBe(409);
    expect((await goi(`/${id}/viec`, USERS.huyen, { b: 0, i: 0, on: true })).status).toBe(409);
    expect((await goi(`/${id}/xu-ly`, USERS.huyen, { viec: 'duyet' })).status).toBe(403);
    expect((await goi(`/${id}/xu-ly`, USERS.ceo, { viec: 'tra' })).status).toBe(400);
    expect((await goi(`/${id}/xu-ly`, USERS.ceo, { viec: 'duyet' })).body.data.list[0].st).toBe('ok');
    expect((await goi(`/${id}/buoc`, USERS.huyen)).status).toBe(400);
    expect((await goi(`/${id}/viec`, USERS.huyen, { b: 1, i: 0, on: true })).status).toBe(400);
    for (let i = 0; i < 4; i += 1) expect((await goi(`/${id}/viec`, USERS.huyen, { b: 0, i, on: true })).status).toBe(200);
    expect((await goi(`/${id}/buoc`, USERS.huyen)).body.data.list[0].buoc).toBe(1);
    expect((await goi(`/${id}/ngay`, USERS.huyen, { som: '2026-05-01' })).status).toBe(400);
    expect((await goi(`/${id}/xu-ly`, USERS.huyen, { viec: 'huy', ghi: 'nhầm' })).status).toBe(403);
    const t = await ctx.request('/api/hub/chamcong/thang?thang=2026-04', { as: USERS.ceo });
    expect(t.status).toBe(200);
    const nv = t.body.data.list.find((x: { id: string }) => x.id === 'user-thao');
    expect(nv.tsNgay).toBeGreaterThan(15);
    expect(nv.congHL).toBe(0);
    expect(nv.nghi).toBe(0);
    expect((await goi(`/${id}/xu-ly`, USERS.ceo, { viec: 'huy', ghi: 'lập nhầm' })).status).toBe(200);
    const sau = await ctx.request('/api/hub/chamcong/thang?thang=2026-04', { as: USERS.ceo });
    expect(sau.body.data.list.find((x: { id: string }) => x.id === 'user-thao').tsNgay).toBe(0);
  });
});
