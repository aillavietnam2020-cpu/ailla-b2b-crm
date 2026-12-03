import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/**
 * Chị Hoa 03/12: giá điều chỉnh, thưởng NPP, bảng giá OEM sửa ở web vận hành.
 * Sale thường không sửa; quản lý / lead sale / kế toán sửa thành yêu cầu chờ CEO duyệt; CEO sửa là áp ngay.
 */
let ctx: TestContext;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
});

const count = async (sql: string) => (await ctx.db.prepare(sql).first<{ n: number }>())?.n ?? 0;
const decide = (id: string, as: string, decision: 'APPROVED' | 'REJECTED') =>
  ctx.request(`/api/approvals/${id}/decide`, { as, body: { decision } });
const adj = { label: 'Nguyên liệu tăng', scope: 'ALL', kind: 'PERCENT', value: 2, round_to: 1, valid_from: '2026-10-01' };

describe('Sửa giá chờ CEO duyệt', () => {
  it('quản lý thêm giá điều chỉnh: chờ duyệt, CEO duyệt xong mới áp; quản lý không tự duyệt', async () => {
    const r = await ctx.request('/api/price-adjustments', { as: USERS.manager, body: adj });
    expect(r.status).toBe(200);
    expect(r.body.data.pending).toBe(true);
    expect(await count('SELECT COUNT(*) AS n FROM price_adjustments')).toBe(0);

    const list = await ctx.request('/api/approvals?status=PENDING', { as: USERS.ceo });
    const ap = list.body.data.find((a: { id: string }) => a.id === r.body.data.approval_id);
    expect(ap).toMatchObject({ entity_type: 'PRICE_CHANGE', required_role: 'CEO' });
    expect(ap.payload.title).toContain('Nguyên liệu tăng');

    expect((await decide(ap.id, USERS.manager, 'APPROVED')).status).toBe(403);
    expect(await count('SELECT COUNT(*) AS n FROM price_adjustments')).toBe(0);

    expect((await decide(ap.id, USERS.ceo, 'APPROVED')).status).toBe(200);
    expect(await count("SELECT COUNT(*) AS n FROM price_adjustments WHERE label = 'Nguyên liệu tăng'")).toBe(1);
    expect(await count(`SELECT COUNT(*) AS n FROM approvals WHERE id = '${ap.id}' AND status = 'APPROVED'`)).toBe(1);
  });

  it('CEO từ chối thì không áp gì; CEO tự sửa thì áp ngay', async () => {
    const r = await ctx.request('/api/price-adjustments', { as: USERS.manager, body: adj });
    expect((await decide(r.body.data.approval_id, USERS.ceo, 'REJECTED')).status).toBe(200);
    expect(await count('SELECT COUNT(*) AS n FROM price_adjustments')).toBe(0);

    const own = await ctx.request('/api/price-adjustments', { as: USERS.ceo, body: adj });
    expect(own.body.data.pending).toBeUndefined();
    expect(await count('SELECT COUNT(*) AS n FROM price_adjustments')).toBe(1);
  });

  it('bảng giá OEM: quản lý sửa giá một mã và tải file đều chờ duyệt; xem trước file vẫn chạy', async () => {
    await ctx.db.prepare(`UPDATE customers SET price_mode = 'CUSTOM', tier_id = NULL WHERE id = 'cus-thao-1'`).run();
    const item = await ctx.request('/api/customer-prices/cus-thao-1/item', {
      method: 'PUT',
      as: USERS.manager,
      body: { product_id: 'prod-full', amount: 41980, valid_from: '2026-07-21' },
    });
    expect(item.body.data.pending).toBe(true);
    expect(await count('SELECT COUNT(*) AS n FROM customer_prices')).toBe(0);
    expect((await decide(item.body.data.approval_id, USERS.ceo, 'APPROVED')).status).toBe(200);
    expect(await count('SELECT COUNT(*) AS n FROM customer_prices WHERE amount = 41980')).toBe(1);

    const rows = [{ sku: 'TEST-FULL', amount: 52000 }];
    const dry = await ctx.request('/api/customer-prices/cus-thao-1/import', { as: USERS.manager, body: { rows, dry_run: true, valid_from: '2026-08-01' } });
    expect(dry.status).toBe(200);
    expect(dry.body.data.matched).toBe(1);
    const imp = await ctx.request('/api/customer-prices/cus-thao-1/import', { as: USERS.manager, body: { rows, valid_from: '2026-08-01' } });
    expect(imp.body.data.pending).toBe(true);
    expect(await count('SELECT COUNT(*) AS n FROM customer_prices WHERE amount = 52000')).toBe(0);
    expect((await decide(imp.body.data.approval_id, USERS.ceo, 'APPROVED')).status).toBe(200);
    expect(await count('SELECT COUNT(*) AS n FROM customer_prices WHERE amount = 52000')).toBe(1);
  });

  it('sale thường bị chặn cả xem trước file', async () => {
    const dry = await ctx.request('/api/customer-prices/cus-thao-1/import', {
      as: USERS.thao,
      body: { rows: [{ sku: 'TEST-FULL', amount: 1 }], dry_run: true },
    });
    expect(dry.status).toBe(403);
    expect((await ctx.request('/api/bonus/excluded', { method: 'PUT', as: USERS.thao, body: { product_id: 'prod-full', excluded: true } })).status).toBe(403);
  });
});
