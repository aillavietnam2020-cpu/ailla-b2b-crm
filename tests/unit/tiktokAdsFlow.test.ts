import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';
import type { AppEnv } from '../../src/server/env';
import { agentTiktokRoutes } from '../../src/server/routes/agentTiktok';
import { connectionInfo, finishConnect, kvPut, pullTiktokAds, startConnect } from '../../src/server/services/tiktokAds';
import { dedupeCampaigns, prevRange, tiktokAdsData, tiktokMoneyData, type Agg } from '../../src/server/services/tiktokAdsData';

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
      all: async () => ({ results: sql.prepare(q).all(...args) }),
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
let emptyReport = false;
let liveErr = false;
vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
  if (url.endsWith('/oauth/register')) return json({ client_id: 'cli' });
  if (url.endsWith('/oauth/token')) return json({ access_token: 'access!gia', refresh_token: 'refresh!gia', expires_in: 86400 });
  const req = JSON.parse(String(init.body));
  if (req.method === 'tools/list') return json({ jsonrpc: '2.0', id: 1, result: { tools: [{ name: 'gmv_max_video_get', inputSchema: { a: 1 } }, { name: 'campaign_create', inputSchema: {} }] } });
  const { name, arguments: a } = req.params;
  called.push(name);
  if (broken) return tool({}, 40105);
  if (name === 'bc_get') return tool({ list: [{ bc_info: { bc_id: 'b1' }, ext_user_role: { finance_role: 'ANALYST' } }] });
  // Giao dịch ví TikTok trả giờ UTC; tiền bị trừ trả số âm, mỗi ngày một dòng.
  if (name === 'bc_account_transaction_get')
    return tool({ list: a.transaction_level === 'PAYMENT_PORTFOLIO' ? [{ transaction_id: 't1', create_time: '2026-12-06 20:00:00', transaction_type: 'ADD_BALANCE', amount: 11000000, payment_portfolio_name: 'Ví A' }] : [] });
  if (name === 'advertiser_transaction_get') return tool({ list: [{ advertiser_id: '111', advertiser_name: 'AILLA', amount: -500, currency: 'VND', date: '2026-12-06 00:00:00' }] });
  if (name === 'advertiser_balance_get') return tool({ list: [] });
  if (name === 'bc_asset_get') return tool({ list: [{ asset_id: '111' }] });
  if (name === 'advertiser_info_get') return tool({ list: [{ advertiser_id: '111', name: 'AILLA', currency: 'VND' }] });
  if (name === 'gmv_max_store_list_get') return tool({ store_list: [{ store_id: 's1', is_gmv_max_available: true }] });
  const day = '2026-12-06 00:00:00';
  if (name === 'campaign_get') return tool({ list: [{ campaign_id: 'x1', operation_status: 'DISABLE', secondary_status: 'CAMPAIGN_STATUS_DISABLE' }] });
  if (name === 'gmv_max_campaign_get') return tool({ list: [{ campaign_id: 'c9', operation_status: 'ENABLE', secondary_status: 'CAMPAIGN_STATUS_ENABLE' }] });
  if (name === 'store_product_get') return tool({ store_products: [{ item_group_id: 'g', title: 'Tinh dầu giặt' }] });
  if (name === 'gmv_max_identity_get') return tool({ identity_list: [{ identity_type: 'TTS_TT', identity_id: 'i1', product_gmv_max_available: true }] });
  if (name === 'gmv_max_video_get') return tool({ item_list: [{ item_id: 'v1', text: 'Mở đầu', identity_info: { identity_type: 'TTS_TT', user_name: 'shop.ailla' } }] });
  if (name === 'report_integrated_get' && emptyReport) return tool({ list: [] });
  if (name === 'report_integrated_get')
    return tool({ list: [{ dimensions: { [a.dimensions[0]]: 'x1', stat_time_day: day }, metrics: { campaign_name: 'C', ad_name: 'V', spend: '10', impressions: '5', clicks: '1' } }] });
  if (a.filtering.gmv_max_promotion_types?.[0] === 'LIVE') return liveErr ? tool({}, 50000) : tool({ list: [] });
  return tool({ list: [{ dimensions: { campaign_id: 'c9', item_group_id: 'g', item_id: 'v1', stat_time_day: day }, metrics: { campaign_name: 'G', cost: '7', orders: '1', gross_revenue: '30', product_impressions: '200', product_clicks: '4' } }] });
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
    expect(stored).not.toContain('access!gia');
    expect(stored).not.toContain('refresh!gia');
    const info = await connectionInfo(db, 'k');
    expect(info).toMatchObject({ connected: true, need_reauth: false });
    expect(info.days_left).toBeGreaterThanOrEqual(29);
    expect(JSON.stringify(info)).not.toMatch(/token/);
  });

  it('kéo số vào bảng; kéo lại không nhân đôi', async () => {
    const st = await pullTiktokAds(db, 'k', now);
    expect(st).toMatchObject({ error: '', rows: 5 });
    expect(st?.stores).toHaveLength(1);
    expect((await connectionInfo(db, 'k')).status.stores).toMatchObject([{ id: 's1', accs: ['111'] }]);
    await pullTiktokAds(db, 'k', now);
    const money = await tiktokMoneyData(db, '2026-12-06', '2026-12-07');
    expect(money.rows.map((r) => r.at)).toEqual(['2026-12-07 03:00:00']);
    expect(money.costs).toEqual([{ date: '2026-12-06', acc: '111', name: 'AILLA', amount: 500, currency: 'VND' }]);
    expect(count()).toEqual(['ads/campaign:1', 'ads/video:1', 'gmvmax/campaign:1', 'gmvmax/product:1', 'gmvmax/video:1']);
    const schema = String(sql.prepare("SELECT v FROM app_kv WHERE k = 'ttads_schema2'").get().v);
    expect(schema).toContain('gmv_max_video_get');
    expect(schema).not.toContain('campaign_create');
  });

  it('TikTok trả rỗng hoặc lỗi livestream: giữ số cũ (chị Hoa 19/12/2026)', async () => {
    sql
      .prepare(
        "INSERT INTO ttads_daily (day, advertiser_id, source, level, item_key, campaign_id, item_group_id, video_id, store_id, name, spend, impressions, clicks, orders, revenue, pulled_at) VALUES ('2026-12-06', '111', 'gmvmax', 'campaign', 'LIVE1', 'LIVE1', '', '', 's1', 'Live', 99, 0, 0, 2, 500, 'x')",
      )
      .run();
    emptyReport = true;
    liveErr = true;
    await pullTiktokAds(db, 'k', now);
    emptyReport = false;
    liveErr = false;
    expect(count()).toEqual(['ads/campaign:1', 'ads/video:1', 'gmvmax/campaign:2', 'gmvmax/product:1', 'gmvmax/video:1']);
    expect(sql.prepare("SELECT spend FROM ttads_daily WHERE item_key = 'LIVE1'").get()).toEqual({ spend: 99 });
    await pullTiktokAds(db, 'k', now);
    expect(count()).toContain('gmvmax/campaign:1');
  });

  it('TikTok báo lỗi: giữ số cũ, bật nhắc cấp quyền lại', async () => {
    broken = true;
    const st = await pullTiktokAds(db, 'k', now);
    expect(st?.error).toContain('loi gia');
    expect(count()).toHaveLength(5);
    expect((await connectionInfo(db, 'k')).need_reauth).toBe(true);
  });

  it('trang web: Lead Content chỉ nhận video; tắt theo dõi thì ẩn số', async () => {
    broken = false;
    const lead = await tiktokAdsData(db, '2026-12-01', '2026-12-06', true, now);
    expect(Object.keys(lead)).not.toContain('campaigns');
    expect(lead.videos).toHaveLength(1);
    expect(lead.videoInfo).toEqual({ v1: ['Mở đầu', 'shop.ailla', 'TTS_TT'] });
    expect(lead.productNames).toEqual({ g: 'Tinh dầu giặt' });
    const ceo = (await tiktokAdsData(db, '2026-12-01', '2026-12-06', false, now)) as { campaigns: Agg[]; prev: Agg[] | null };
    expect(ceo.campaigns).toHaveLength(2);
    expect((ceo as unknown as { campStatus: unknown }).campStatus).toEqual({ x1: ['DISABLE', 'CAMPAIGN_STATUS_DISABLE'], c9: ['ENABLE', 'CAMPAIGN_STATUS_ENABLE'] });
    // Hiển thị, bấm của chiến dịch GMV Max cộng từ video.
    expect(ceo.campaigns.find((c) => c.source === 'gmvmax')).toMatchObject({ impressions: 200, clicks: 4 });
    expect(ceo.prev).toBeNull();
    // "Tháng này" mới qua 1 ngày (06/12): kỳ trước là đúng 1 ngày 05/12, không phải cả 31 ngày.
    sql.exec("INSERT INTO ttads_daily (day, advertiser_id, source, level, item_key, campaign_id, spend, pulled_at) VALUES ('2026-12-05', '111', 'ads', 'campaign', 'cu', 'cu', 3, 'x')");
    const month = (await tiktokAdsData(db, '2026-12-06', '2026-12-31', false, now)) as { prev: Agg[] | null };
    expect(month.prev?.map((x) => x.campaign_id)).toEqual(['cu']);
    sql.exec("DELETE FROM ttads_daily WHERE item_key = 'cu'");
    await kvPut(db, 'ttads_off', JSON.stringify(['111']));
    expect((await tiktokAdsData(db, '2026-12-01', '2026-12-06', true, now)).videos).toHaveLength(0);
    await kvPut(db, 'ttads_off', '[]');
  });

  it('thêm lần cấp quyền thứ hai không mất lần đầu; cấp quyền lại thì thay đúng cái cũ', async () => {
    const connect = async (replace: string) => {
      const u = new URL(await startConnect(db, 'k', 'https://x.test/cb', 'u1', replace));
      await finishConnect(db, 'k', 'code', u.searchParams.get('state')!, 'u1');
      return (await connectionInfo(db, 'k')).conns;
    };
    const two = await connect('');
    expect(two).toHaveLength(2);
    expect(await connect(two[0].id)).toHaveLength(2);
    // Cùng một tài khoản quảng cáo ở hai lần cấp quyền: không kéo và không cộng hai lần.
    const st = await pullTiktokAds(db, 'k', now);
    expect(st?.advertisers).toHaveLength(1);
    expect(st?.rows).toBe(5);
  });

  it('đường cho agent: đủ hai phạm vi mới đọc được; không lộ mã truy cập, giao dịch', async () => {
    const call = async (scopes: string[]) => {
      const app = new Hono<AppEnv>();
      app.use('*', async (c, next) => {
        c.set('auth', { permissions: ['agent.read', ...scopes.map((s) => 'agent.scope.' + s)] } as never);
        await next();
      });
      app.route('/', agentTiktokRoutes);
      return app.request('/ads?from=2026-12-01&to=2026-12-06', {}, { DB: db, INGEST_KEY: 'k' } as never);
    };
    expect((await call(['doc_tiktok', 'mkt_content'])).status).not.toBe(200);
    const res = await call(['doc_tiktok', 'mkt_digital']);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/access!gia|refresh!gia|balance/);
    const d = JSON.parse(text).data;
    expect(d.campaigns.find((x: { campaign_id: string }) => x.campaign_id === 'c9')).toMatchObject({ status: 'Đang chạy', type: 'GMV Max', revenue: 30 });
    expect(d.videos[0]).toMatchObject({ posted_by: 'shop.ailla', owner: 'Shop', product: 'Tinh dầu giặt', revenue: 30 });
    expect(d.token_days_left).toBeGreaterThan(0);
  });

  it('nạp tiền vào ví: ghi cho tài khoản duy nhất dùng ví đó', async () => {
    const tx = (id: string, name: string) => ({ id, at: '2026-12-06 14:32:58', level: 'PAYMENT_PORTFOLIO', acc: '', name, type: 'ADD_BALANCE', amount: 11000000, tax: 1000000, currency: 'VND' });
    const bal = (shared: string) => ({ name: 'x', balance: 1, currency: 'VND', shared });
    await kvPut(db, 'ttads_money', JSON.stringify({ at: 'x', rows: [tx('1', 'Ví A'), tx('2', 'Ví B')], balances: { '111': bal('Ví A'), '222': bal('Ví B'), '333': bal('Ví B') } }));
    const m = await tiktokMoneyData(db, '2026-12-01', '2026-12-07');
    expect(m.rows.map((r) => [r.acc, r.name])).toEqual([['111', ''], ['', 'Ví B']]);
  });

  it('chiến dịch GMV Max không bị tính hai lần; kỳ trước dài bằng kỳ đang xem', () => {
    const c = (source: Agg['source'], campaign_id: string) => ({ level: 'campaign', source, campaign_id }) as Agg;
    expect(dedupeCampaigns([c('gmvmax', '1'), c('ads', '1'), c('ads', '2')]).map((x) => x.source + x.campaign_id)).toEqual(['gmvmax1', 'ads2']);
    expect(prevRange('2026-12-01', '2026-12-07')).toEqual(['2026-11-24', '2026-11-30']);
  });
});
