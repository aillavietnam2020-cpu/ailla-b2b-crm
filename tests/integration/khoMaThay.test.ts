import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';

/** 19/12 chị Hoa: màng seal 26.7 hết thì tự trừ sang 26.5 (ghi chú định mức "Hết thì dùng: MÃ"). */
let ctx: TestContext;
const NOW = '2026-11-01T01:00:00.000Z';
const ton = async (code: string) => (await ctx.db.prepare('SELECT COALESCE(SUM(qty), 0) AS q FROM kho_ledger WHERE item = ?').bind(code).first<{ q: number }>())?.q ?? 0;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  for (const [c, cls] of [['SP', 'TP'], ['M267', 'NVL'], ['M265', 'NVL']]) {
    await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, grp, min_stock, active, created_at) VALUES (?, ?, 'Cái', ?, '', 0, 1, ?)").bind(c, `Mã ${c}`, cls, NOW).run();
  }
  await ctx.request('/api/hub/kho/docs', { as: USERS.ceo, body: { type: 'PN', date: '2026-11-02', lines: [{ item: 'M267', qty: 30, price: 85 }, { item: 'M265', qty: 100, price: 107.5 }] } });
  await ctx.request('/api/hub/kho/bom/SP', { as: USERS.ceo, method: 'PUT', body: { lines: [{ item: 'M267', qty: 1, note: 'Hết thì dùng: M265' }] } });
});

describe('mã thay thế trong định mức', () => {
  it('trừ mã chính đến hết, phần thiếu trừ sang mã thay', async () => {
    const a = await ctx.request('/api/hub/kho/docs', { as: USERS.ceo, body: { type: 'KS', date: '2026-11-03', lines: [{ item: 'SP', qty: 20 }] } });
    expect(a.status).toBe(200);
    expect(await ton('M267')).toBe(10);
    expect(await ton('M265')).toBe(100);
    const b = await ctx.request('/api/hub/kho/docs', { as: USERS.ceo, body: { type: 'KS', date: '2026-11-04', lines: [{ item: 'SP', qty: 25 }] } });
    expect(b.status).toBe(200);
    expect(await ton('M267')).toBe(0);
    expect(await ton('M265')).toBe(85);
    const c = await ctx.request('/api/hub/kho/docs', { as: USERS.ceo, body: { type: 'KS', date: '2026-11-05', lines: [{ item: 'SP', qty: 5 }] } });
    expect(c.status).toBe(200);
    expect(await ton('M267')).toBe(0);
    expect(await ton('M265')).toBe(80);
  });
});
