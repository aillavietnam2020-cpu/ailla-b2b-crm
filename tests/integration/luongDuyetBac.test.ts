import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Phiếu điều chỉnh bậc: người được CEO giao quyền "luong.duyetbac" duyệt; dòng của chính mình chỉ CEO duyệt. */
let ctx: TestContext;
const du = (perms: string[]) => ({
  users: [
    { id: 'u_chi', name: 'CEO', role: 'admin', crm: 'user-ceo', phongBan: '', perms: [], active: true },
    { id: 'u_nv', name: 'NV Content', role: 'content', crm: 'user-thao', phongBan: 'CM', maNS: 'NV02', perms: [], active: true },
    { id: 'u_hr', name: 'Trưởng phòng', role: 'truongphong', crm: 'user-huyen', phongBan: 'HCNS', maNS: 'NV03', perms, active: true },
  ],
  staff: [
    { ma: 'NV02', ten: 'Nhân viên B', pb: 'CM' },
    { ma: 'NV03', ten: 'Nhân viên C', pb: 'HCNS' },
  ],
  cards: [],
  tasks: [],
  hr: { loaded: true, ns: {} },
});
beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
  for (const id of ['user-thao', 'user-huyen']) await ctx.request(`/api/admin/users/${id}/marketing`, { as: USERS.ceo, body: { mode: 'only' } });
});
const ghi = async (perms: string[], version: number) =>
  expect((await ctx.request('/api/hub/state', { as: USERS.ceo, method: 'PUT', body: { version, data: du(perms) } })).status).toBe(200);
const goi = (path: string, as: (typeof USERS)[keyof typeof USERS], body: unknown) => ctx.request(`/api/hub/luong${path}`, { as, method: 'POST', body });
const dong = (ma: string) => ({ ma, vt: 'Content', bac: 'L2a', deal: 0, ly: '' });

describe('Duyệt phiếu điều chỉnh bậc theo quyền được giao', () => {
  it('chưa giao thì chỉ CEO; giao rồi thì duyệt được, trừ dòng của chính mình', async () => {
    await ghi([], 0);
    const g = await goi('/bac', USERS.ceo, { tu: '2027-03', dong: [dong('NV02'), dong('NV03')] });
    const id = g.body.data.ganPx[0].id as string;
    expect((await goi('/bac/xu-ly', USERS.huyen, { id, viec: 'duyet' })).status).toBe(403);
    await ghi(['luong.duyetbac'], 1);
    const xem = (await ctx.request('/api/hub/luong', { as: USERS.huyen })).body.data;
    expect(xem).toMatchObject({ duyetBac: true, ceo: false, maToi: 'NV03', bacGiao: ['NV03'] });
    expect((await goi('/bac/xu-ly', USERS.thao, { id, viec: 'duyet' })).status).toBe(403);
    expect((await goi('/bac/xu-ly', USERS.huyen, { id, ma: 'NV03', viec: 'duyet' })).status).toBe(403);
    const ca = await goi('/bac/xu-ly', USERS.huyen, { id, viec: 'duyet' });
    expect(ca.status).toBe(200);
    expect(ca.body.data.ganPx[0].dong.map((r: { st: string }) => r.st)).toEqual(['ok', 'cho']);
    expect(ca.body.data.gan.map((x: { ma: string }) => x.ma)).toEqual(['NV02']);
    expect((await goi('/bac/xu-ly', USERS.ceo, { id, viec: 'duyet' })).body.data.gan).toHaveLength(2);
  });

  it('đổi tháng phiếu đang chờ: người lập hoặc CEO; mã phiếu đổi, duyệt xong theo tháng mới', async () => {
    await ghi([], 0);
    const g = await goi('/bac', USERS.huyen, { tu: '2026-12', dong: [dong('NV02')] });
    const id = g.body.data.ganPx[0].id as string;
    expect((await goi('/bac/thang', USERS.thao, { id, tu: '2026-11' })).status).toBe(403);
    const d = await goi('/bac/thang', USERS.huyen, { id, tu: '2026-11' });
    expect(d.body.data.ganPx[0].tu).toBe('2026-11');
    const moi = d.body.data.ganPx[0].id as string;
    expect((await goi('/bac/xu-ly', USERS.ceo, { id, viec: 'duyet' })).status).toBe(404);
    expect((await goi('/bac/xu-ly', USERS.ceo, { id: moi, viec: 'duyet' })).body.data.gan[0].tu).toBe('2026-11');
    expect((await goi('/bac/thang', USERS.ceo, { id: moi, tu: '2026-10' })).status).toBe(404);
  });

  it('phiếu mới báo người được giao; người không phải CEO tự đặt quyền thì không ăn', async () => {
    await ghi(['luong.duyetbac'], 0);
    await goi('/bac', USERS.ceo, { tu: '2027-04', dong: [dong('NV02')] });
    const s = (await ctx.request('/api/hub/state', { as: USERS.ceo })).body.data;
    expect(s.data.notifs.filter((n: { to: string; ref: string }) => n.ref === 'page:hr_xb').map((n: { to: string }) => n.to)).toEqual(['u_hr']);
    const gia = du(['luong.duyetbac']);
    gia.users[1].perms = ['luong.duyetbac'];
    await ctx.request('/api/hub/state', { as: USERS.huyen, method: 'PUT', body: { version: s.version, data: gia } });
    expect((await goi('/bac/xu-ly', USERS.thao, { id: 'x', viec: 'duyet' })).status).toBe(403);
  });
});
