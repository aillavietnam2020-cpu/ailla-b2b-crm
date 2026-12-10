import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';
import { sealKey, syncChannelDay, type FetchFn } from '../../src/server/services/poscake';
import { saveStore } from '../../src/server/services/posStores';
import { setShopPos } from '../../src/server/services/bcFiles';

/** Nhiều shop (chị Hoa 10/12/2026): shop TikTok 2 ở cửa hàng Pancake riêng; đơn mỗi cửa hàng về đúng shop, mỗi shop một phiếu xuất. */
let ctx: TestContext;
const SECRET = 'khoa-thu-nghiem';
const NOW = '2026-12-01T01:00:00.000Z';
const db = () => ctx.db as unknown as D1Database;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, created_at) VALUES ('AILLATLGSX', 'Tẩy lồng', 'Gói', 'TP', ?)").bind(NOW).run();
  await ctx.db
    .prepare("INSERT INTO channel_source (channel, shop_id, api_key, updated_at) VALUES ('TIKTOK', '1635334048', ?, ?)")
    .bind(await sealKey('K1', SECRET), NOW)
    .run();
});

const order = (id: string, acc: number, qty: number) => ({
  id,
  custom_id: id,
  account: acc,
  status: 2,
  status_history: [{ status: 2, updated_at: '2026-12-05T03:00:00' }],
  items: [{ quantity: qty, variation_info: { name: 'AILLATLGSX - Tẩy lồng', detail: '' } }],
});
const fake: FetchFn = async (url: string) => {
  const store = /shops\/(\d+)\/orders/.exec(url)?.[1];
  const st = /updateStatus=(\d+)/.exec(url)?.[1];
  const data = st !== '2' ? [] : store === '1635334048' ? [order('TT-1', 1025869, 2)] : store === '999' ? [order('AB-1', 777, 3), order('AB-2', 777, 1)] : [];
  return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, total_pages: 1, data }) };
};

describe('nhiều shop TikTok', () => {
  it('kéo đơn cả hai cửa hàng, gắn đúng shop, trừ kho đủ, mỗi shop một phiếu', async () => {
    await saveStore(db(), SECRET, { channel: 'TIKTOK', store: '999', apiKey: 'K2', name: 'Kho Aibio' });
    await setShopPos(db(), 'donnhalade', { store: '999', acc: '777' }, 'user-ceo');
    const r = await syncChannelDay(db(), SECRET, 'TIKTOK', '2026-12-05', fake);
    expect(r.orders).toBe(3);
    const lines = await ctx.db
      .prepare("SELECT order_id, shop_id FROM channel_order_lines WHERE channel = 'TIKTOK' ORDER BY order_id")
      .all<{ order_id: string; shop_id: string }>();
    expect(lines.results).toEqual([
      { order_id: 'AB-1', shop_id: 'donnhalade' },
      { order_id: 'AB-2', shop_id: 'donnhalade' },
      { order_id: 'TT-1', shop_id: 'aillavietnamstore' },
    ]);
    const out = await ctx.db.prepare("SELECT qty FROM channel_out WHERE channel = 'TIKTOK'").first<{ qty: number }>();
    expect(out?.qty).toBe(6);
    const res = await ctx.request('/api/hub/kho/online/day?day=2026-12-05', { as: USERS.ceo });
    const tt = res.body.data.vouchers.filter((v: { channel: string }) => v.channel === 'TIKTOK');
    expect(tt.map((v: { no: string; orders: number }) => [v.no, v.orders]).sort()).toEqual([
      ['XL-DONNHALADE-20261205', 2],
      ['XL-TT-20261205', 1],
    ]);
  });

  it('ngày chỉ một shop bán thì giữ phiếu XL-TT như cũ', async () => {
    await syncChannelDay(db(), SECRET, 'TIKTOK', '2026-12-05', fake);
    const res = await ctx.request('/api/hub/kho/online/day?day=2026-12-05', { as: USERS.ceo });
    const tt = res.body.data.vouchers.filter((v: { channel: string }) => v.channel === 'TIKTOK');
    expect(tt.map((v: { no: string }) => v.no)).toEqual(['XL-TT-20261205']);
  });
});
