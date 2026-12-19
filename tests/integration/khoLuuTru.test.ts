import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';
import { addDays, chuyenNgayCuVaoKho, themNgayTuKho } from '../../src/server/lib/khoThang';
import { pack, unpack } from '../../src/server/lib/pack';
import { loadFbMoney } from '../../src/server/services/fbCost';
import { guardDay } from '../../src/server/services/poscake';
import { ADS_FB_KEEP_DAYS } from '../../src/server/routes/ingest';

// Chị Hoa 19/12/2026: dữ liệu web lưu năm này qua năm khác, không xóa. Số cũ chuyển sang kho tháng `<key>@YYYY-MM`.
let ctx: TestContext;
const db = () => ctx.db as unknown as D1Database;
const blob = async (key: string) => {
  const r = await ctx.db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(key).first<{ data: string }>();
  return r ? JSON.parse(await unpack(r.data)) : null;
};
const putBlob = async (key: string, data: unknown) =>
  ctx.db
    .prepare("INSERT INTO hub_blobs (key, data, admin_only, updated_at) VALUES (?, ?, 0, '2026-12-19') ON CONFLICT (key) DO UPDATE SET data = excluded.data")
    .bind(key, await pack(JSON.stringify(data)))
    .run();

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
});

describe('Kho lưu trữ theo tháng', () => {
  it('chuyển ngày cũ vào kho, gộp thêm không ghi đè, đọc lại được', async () => {
    const days: Record<string, unknown> = { '2026-09-30': 1, '2026-10-01': 2, '2026-10-02': 3, '2026-12-01': 4 };
    expect(await chuyenNgayCuVaoKho(db(), 'x', days, '2026-10-02')).toBe(2);
    expect(Object.keys(days)).toEqual(['2026-10-02', '2026-12-01']);
    await chuyenNgayCuVaoKho(db(), 'x', { '2026-10-02': 30 }, '2026-11-01');
    expect((await blob('x@2026-10')).days).toEqual({ '2026-10-01': 2, '2026-10-02': 30 });
    expect((await blob('x@2026-09')).days).toEqual({ '2026-09-30': 1 });
    const view: Record<string, unknown> = { '2026-12-01': 4 };
    expect((await themNgayTuKho(db(), 'x', view, '2026-10-01')).n).toBe(2);
    expect(view).toEqual({ '2026-12-01': 4, '2026-10-01': 2, '2026-10-02': 30 });
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('chi phí quảng cáo Facebook: ngày quá 150 ngày vào kho, trang xem kỳ cũ vẫn thấy', async () => {
    const env = { ...ctx.env, INGEST_KEY: 'khoa' };
    const days: Record<string, unknown> = {};
    const newest = '2026-12-19';
    for (let i = 0; i <= 200; i += 10) days[addDays(newest, -i)] = { fb: [{ spend: i }], pos: [] };
    const res = await ctx.app.fetch(
      new Request('http://localhost/api/ingest/ads-fb', { method: 'POST', headers: { 'X-Ingest-Key': 'khoa' }, body: JSON.stringify({ days }) }),
      env,
      { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
    );
    expect(res.status).toBe(200);
    const keepFrom = addDays(newest, -ADS_FB_KEEP_DAYS);
    const cur = await blob('ads_fb');
    expect(Object.keys(cur.days).every((d) => d >= keepFrom)).toBe(true);
    expect(Object.keys(cur.days)).toHaveLength(16);
    const all = await ctx.request(`/api/hub/blob/ads_fb?tu=${addDays(newest, -200)}`, { as: USERS.ceo });
    expect(Object.keys(all.body.data.days)).toHaveLength(21);
    const now = await ctx.request('/api/hub/blob/ads_fb', { as: USERS.ceo });
    expect(Object.keys(now.body.data.days)).toHaveLength(16);
  });

  it('tiền đơn Facebook: đọc kèm kho tháng khi xem kỳ cũ', async () => {
    await putBlob('fb_money', { at: '', d: { '2026-12-01': [1, 100, 10] }, o: { A: ['2026-12-01', 100, 10] } });
    await putBlob('fb_money@2026-06', { d: { '2026-06-05': [2, 200, 20] }, o: { B: ['2026-06-05', 200, 20, '', '2026-06-04'] } });
    expect(Object.keys((await loadFbMoney(db())).o)).toEqual(['A']);
    const old = await loadFbMoney(db(), '2026-06-01');
    expect(Object.keys(old.o).sort()).toEqual(['A', 'B']);
    expect(old.d['2026-06-05']).toEqual([2, 200, 20]);
  });

  it('video KOC bị đẩy khỏi trang được cất vào kho', async () => {
    const r = await ctx.request('/api/hub/luu-tru/koc_videos', { as: USERS.ceo, body: { items: [{ id: 'v1', don: 3 }, { id: 'v2' }] } });
    expect(r.status).toBe(200);
    await ctx.request('/api/hub/luu-tru/koc_videos', { as: USERS.ceo, body: { items: [{ id: 'v1', don: 5 }] } });
    const k = await blob(`koc_videos@${r.body.data.month}`);
    expect(k.items).toEqual({ v1: { id: 'v1', don: 5 }, v2: { id: 'v2' } });
    expect((await ctx.request('/api/hub/luu-tru/khac', { as: USERS.ceo, body: { items: [] } })).status).toBe(404);
  });
});

describe('Bản cũ trước nút thay cả bộ', () => {
  it('lưu thành một dòng riêng, chỉ CEO/kế toán, không đọc qua đường blob thường', async () => {
    const r = await ctx.request('/api/hub/luu-tru-ban-cu', { as: USERS.ceo, body: { what: 'Bảng lương T11 trước khi mở lại', data: { rows: [1, 2] } } });
    expect(r.status).toBe(200);
    expect(r.body.data.key).toMatch(/^ban_cu@/);
    const row = await ctx.db.prepare('SELECT admin_only FROM hub_blobs WHERE key = ?').bind(r.body.data.key).first<{ admin_only: number }>();
    expect(row?.admin_only).toBe(1);
    expect((await blob(r.body.data.key)).data).toEqual({ rows: [1, 2] });
    expect((await ctx.request('/api/hub/luu-tru-ban-cu', { as: USERS.ceo, body: { what: '' } })).status).toBe(400);
  });
});

describe('Lấy số bị lỗi thì giữ số cũ', () => {
  it('Poscake trả 0 đơn cho ngày đã có đơn: chưa ghi đè', async () => {
    await ctx.db.prepare("INSERT INTO channel_runs (channel, day, orders, lines, received_at, source) VALUES ('TIKTOK', '2026-12-01', 2, 2, 'x', 'POSCAKE')").run();
    await expect(guardDay(db(), 'TIKTOK', '2026-12-01', 0)).rejects.toThrow('BẤT THƯỜNG');
    await expect(guardDay(db(), 'TIKTOK', '2026-12-01', 2)).resolves.toBeUndefined();
  });

  it('nạp hàng xuất sàn một ngày rỗng không xóa số đã có', async () => {
    await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, created_at) VALUES ('AILLATLGSX', 'Tẩy lồng', 'Chai', 'TP', 'x')").run();
    const imp = (lines: Array<{ label: string; qty: number }>) =>
      ctx.request('/api/hub/kho/online/import', { as: USERS.ceo, body: { channel: 'SHOPEE', days: [{ day: '2026-12-01', orders: 1, lines }] } });
    expect((await imp([{ label: 'AILLATLGSX - Tẩy lồng', qty: 3 }])).status).toBe(200);
    await imp([]);
    const r = await ctx.db.prepare("SELECT qty FROM channel_out WHERE channel = 'SHOPEE' AND day = '2026-12-01'").first<{ qty: number }>();
    expect(r?.qty).toBe(3);
  });
});
