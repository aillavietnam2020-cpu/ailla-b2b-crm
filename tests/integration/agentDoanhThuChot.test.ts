/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';

let ctx: TestContext;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
});

async function call(scopes: string[], path: string) {
  const made = await ctx.request('/api/admin/agents', { as: USERS.ceo, body: { name: 'Lead thử ' + scopes.length, scopes } });
  expect(made.status).toBe(201);
  const res = await ctx.app.fetch(
    new Request(`http://localhost${path}`, { headers: { Authorization: `Bearer ${(made.body.data as any).token}` } }),
    ctx.env,
    { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
  );
  return { status: res.status, body: (await res.json()) as any };
}

describe('Agent đọc doanh thu thực đã chốt', () => {
  it('chỉ trả Facebook và TikTok, không có giá vốn, phí, lãi', async () => {
    const put = (ch: string, closed: string | null) =>
      ctx.db
        .prepare('INSERT INTO revenue_months (ym, channel, web_amount, web_orders, web_json, closed_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind('2026-11', ch, 1000, 10, JSON.stringify({ ads: 330, gv: 5, phi: 6, lai: 7 }), closed)
        .run();
    await put('fb', '2026-12-10T01:30:00Z');
    await put('tts', null);
    await put('spe', '2026-12-10T01:30:00Z');
    const r = await call(['doc_tiktok', 'mkt_digital'], '/api/agent/doanh-thu-chot?ym=2026-11');
    expect(r.status).toBe(200);
    expect(r.body.data).toEqual({
      ym: '2026-11',
      ngay_chot: '2026-12-10',
      kenh: { fb: { amount: 1000, orders: 10, ads: 330, ads_sau_thue: 330, closed_at: '2026-12-10T01:30:00Z' }, tts: null },
    });
  });

  it('thiếu một trong hai phạm vi thì bị từ chối', async () => {
    expect((await call(['doc_tiktok'], '/api/agent/doanh-thu-chot?ym=2026-11')).status).toBe(403);
    expect((await call(['mkt_digital', 'orders'], '/api/agent/doanh-thu-chot?ym=2026-11')).status).toBe(403);
  });
});
