import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { connectionInfo, finishConnect, pullTiktokAds, startConnect } from '../../src/server/services/tiktokAds';

// Chạy nguyên luồng với TikTok giả và SQLite thật (đúng file tạo bảng), vì máy này không chạy được D1 giả lập.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync('migrations/0010_app_kv.sql', 'utf8'));
sql.exec(readFileSync('migrations/0090_tiktok_ads.sql', 'utf8'));
type Stmt = { run: () => Promise<void> };
const db = {
  prepare(q: string) {
    const make = (args: unknown[]) => ({
      bind: (...a: unknown[]) => make(a),
      first: async () => sql.prepare(q).get(...args) ?? null,
      run: async () => void sql.prepare(q).run(...args),
    });
    return make([]);
  },
  batch: async (list: Stmt[]) => {
    for (const s of list) await s.run();
  },
} as unknown as D1Database;

const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
const tool = (data: unknown, code = 0) => json({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: JSON.stringify({ code, message: code ? 'loi gia' : 'OK', data }) }] } });
const called: string[] = [];
let broken = false;
vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
  if (url.endsWith('/oauth/register')) return json({ client_id: 'cli' });
  if (url.endsWith('/oauth/token')) return json({ access_token: 'AT', refresh_token: 'RT', expires_in: 86400 });
  const { name, arguments: a } = JSON.parse(String(init.body)).params;
  called.push(name);
  if (broken) return tool({}, 40105);
  if (name === 'bc_get') return tool({ list: [{ bc_info: { bc_id: 'b1' } }] });
  if (name === 'bc_asset_get') return tool({ list: [{ asset_id: '111' }] });
  if (name === 'advertiser_info_get') return tool({ list: [{ advertiser_id: '111', name: 'AILLA', currency: 'VND' }] });
  if (name === 'gmv_max_store_list_get') return tool({ store_list: [{ store_id: 's1', is_gmv_max_available: true }] });
  const day = '2026-12-06 00:00:00';
  if (name === 'report_integrated_get')
    return tool({ list: [{ dimensions: { [a.dimensions[0]]: 'x1', stat_time_day: day }, metrics: { campaign_name: 'C', ad_name: 'V', spend: '10', impressions: '5', clicks: '1' } }] });
  if (a.dimensions[0] === 'item_group_id') return tool({ list: [{ dimensions: { item_group_id: 'g' }, metrics: { cost: '1' } }] });
  if (a.filtering.gmv_max_promotion_types?.[0] === 'LIVE') return tool({ list: [] });
  return tool({ list: [{ dimensions: { campaign_id: 'c9', item_group_id: 'g', item_id: 'v1', stat_time_day: day }, metrics: { campaign_name: 'G', cost: '7', orders: '1', gross_revenue: '30' } }] });
});
afterAll(() => vi.unstubAllGlobals());

const now = Date.parse('2026-12-07T00:00:00Z');
const count = () => sql.prepare('SELECT source, level, COUNT(*) n FROM ttads_daily GROUP BY source, level ORDER BY source, level').all().map((r: { source: string; level: string; n: number }) => `${r.source}/${r.level}:${r.n}`);

describe('TikTok Ads: kết nối rồi kéo số', () => {
  it('chưa kết nối thì cron bỏ qua', async () => {
    expect(await pullTiktokAds(db, 'k', now)).toBeNull();
  });

  it('kết nối: chỉ đúng người bắt đầu mới hoàn tất được, quyền lưu mã hóa', async () => {
    const url = new URL(await startConnect(db, 'k', 'https://x.test/cb', 'u1'));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    await expect(finishConnect(db, 'k', 'code', '', 'u2')).rejects.toThrow('không khớp');
    await finishConnect(db, 'k', 'code', url.searchParams.get('state')!, 'u1');
    const stored = JSON.stringify(sql.prepare('SELECT v FROM app_kv').all());
    expect(stored).not.toContain('AT');
    expect(stored).not.toContain('RT');
    const info = await connectionInfo(db, 'k');
    expect(info).toMatchObject({ connected: true, need_reauth: false });
    expect(info.days_left).toBeGreaterThanOrEqual(29);
    expect(JSON.stringify(info)).not.toMatch(/token/);
  });

  it('kéo số vào bảng; kéo lại không nhân đôi', async () => {
    const st = await pullTiktokAds(db, 'k', now);
    expect(st).toMatchObject({ error: '', stores: 1, rows: 4 });
    await pullTiktokAds(db, 'k', now);
    expect(count()).toEqual(['ads/campaign:1', 'ads/video:1', 'gmvmax/campaign:1', 'gmvmax/video:1']);
  });

  it('TikTok báo lỗi: giữ số cũ, bật nhắc cấp quyền lại', async () => {
    broken = true;
    const st = await pullTiktokAds(db, 'k', now);
    expect(st?.error).toContain('loi gia');
    expect(count()).toHaveLength(4);
    expect((await connectionInfo(db, 'k')).need_reauth).toBe(true);
  });
});
