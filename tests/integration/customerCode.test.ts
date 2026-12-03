import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

let ctx: TestContext;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
});

const maxCode = async () => {
  const r = await ctx.db
    .prepare("SELECT MAX(CAST(substr(code, 4) AS INTEGER)) AS n FROM customers WHERE code LIKE 'KPP%'")
    .first<{ n: number | null }>();
  return r?.n ?? 0;
};

describe('Mã khách KPP tự sinh (chị Hoa duyệt 03/12)', () => {
  it('khách mới tự lấy mã KPP tiếp theo, không trùng, tìm được theo mã', async () => {
    const before = await maxCode();
    const a = await ctx.request('/api/customers', {
      as: USERS.ceo,
      body: { name: 'Khách mã A', phone_text: '0912000001', province: 'Hà Nội' },
    });
    const b = await ctx.request('/api/customers', {
      as: USERS.ceo,
      body: { name: 'Khách mã B', phone_text: '0912000002', province: 'Hà Nội' },
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    const codeA = `KPP${String(before + 1).padStart(4, '0')}`;
    const codeB = `KPP${String(before + 2).padStart(4, '0')}`;
    const list = await ctx.request('/api/customers?page_size=200', { as: USERS.ceo });
    const byId = new Map(list.body.data.map((c: { id: string; code: string }) => [c.id, c.code]));
    expect(byId.get(a.body.data.id)).toBe(codeA);
    expect(byId.get(b.body.data.id)).toBe(codeB);

    const found = await ctx.request(`/api/customers?q=${codeB}`, { as: USERS.ceo });
    expect(found.body.data.map((c: { id: string }) => c.id)).toEqual([b.body.data.id]);
  });

  it('khách đã xóa không bị dùng lại số', async () => {
    const a = await ctx.request('/api/customers', {
      as: USERS.ceo,
      body: { name: 'Khách xóa', phone_text: '0912000003', province: 'Hà Nội' },
    });
    const n = await maxCode();
    await ctx.request('/api/customers/' + a.body.data.id, { as: USERS.ceo, method: 'DELETE' });
    await ctx.request('/api/customers', {
      as: USERS.ceo,
      body: { name: 'Khách sau', phone_text: '0912000004', province: 'Hà Nội' },
    });
    expect(await maxCode()).toBe(n + 1);
  });
});

describe('Danh sách khách Kênh phân phối bỏ khách gia công (chị Hoa 03/12)', () => {
  it('channel=kpp bỏ khách giá riêng không có cấp giá; không có channel thì vẫn đủ (Kênh OEM dùng)', async () => {
    await ctx.db
      .prepare(
        `INSERT INTO customers (id, name, price_mode, tier_id, owner_id, created_at, updated_at)
         VALUES ('cus-gc', 'Khách gia công', 'CUSTOM', NULL, 'user-thao', '2026-12-01', '2026-12-01')`,
      )
      .run();
    const ids = async (qs: string) =>
      (await ctx.request('/api/customers?page_size=200' + qs, { as: USERS.ceo })).body.data.map((c: { id: string }) => c.id);
    expect(await ids('&channel=kpp')).not.toContain('cus-gc');
    expect(await ids('')).toContain('cus-gc');
  });
});
