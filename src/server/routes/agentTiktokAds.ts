import type { Context } from 'hono';
import { AGENT_SCOPE_PREFIX } from '@shared/agent';
import type { AppEnv } from '../env';
import { ttsCap } from '../lib/adsCap';
import { badRequest, forbidden, ok } from '../lib/http';
import { unpack } from '../lib/pack';
import { connectionInfo } from '../services/tiktokAds';
import { tiktokAdsData, type Agg } from '../services/tiktokAdsData';

/**
 * Đường CHỈ ĐỌC số TikTok Ads cho agent (CEO duyệt "nối cho c" 08/12). Agent phải có cả hai phạm vi
 * "Đọc số TikTok" và "Marketing: team Digital" (hiện chỉ Lead Digital). Không trả mã truy cập, giao dịch hay số dư.
 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Gộp các dòng theo một khóa, kèm ROI. */
function group<T extends object>(rows: Agg[], key: (r: Agg) => string, info: (r: Agg) => T) {
  const M = new Map<string, T & { spend: number; orders: number; revenue: number; impressions: number; clicks: number }>();
  for (const r of rows) {
    const o = M.get(key(r)) ?? { ...info(r), spend: 0, orders: 0, revenue: 0, impressions: 0, clicks: 0 };
    o.spend += r.spend;
    o.orders += r.orders;
    o.revenue += r.revenue;
    o.impressions += r.impressions;
    o.clicks += r.clicks;
    M.set(key(r), o);
  }
  return [...M.values()]
    .map((o) => ({ ...o, roi: o.spend ? Math.round((o.revenue / o.spend) * 100) / 100 : null }))
    .sort((a, b) => b.revenue - a.revenue);
}

function campState(s?: [string, string]) {
  if (!s) return '';
  const [on, run] = s;
  if (/DELETE/.test(run)) return 'Đã xóa';
  if (on === 'DISABLE') return 'Đã tắt';
  return !run || /(_ENABLE|DELIVERY_OK)$/.test(run) ? 'Đang chạy' : 'Bật, chưa chạy';
}

export async function readTiktokAds(c: Context<AppEnv>) {
  const perms = c.get('auth').permissions;
  if (!['doc_tiktok', 'mkt_digital'].every((s) => perms.includes(AGENT_SCOPE_PREFIX + s))) throw forbidden('Agent này chưa được phép đọc số TikTok Ads');
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  if (!DAY.test(from) || !DAY.test(to) || from > to || Date.parse(to) - Date.parse(from) > 92 * 86_400_000) {
    throw badRequest('BAD_RANGE', 'Cần from, to dạng YYYY-MM-DD, tối đa 93 ngày');
  }
  const top = Math.min(200, Math.max(1, Math.floor(Number(c.req.query('top'))) || 30));
  const d = (await tiktokAdsData(c.env.DB, from, to, false)) as Awaited<ReturnType<typeof tiktokAdsData>> & {
    campaigns: Agg[];
    products: Agg[];
    campStatus: Record<string, [string, string]>;
    targets: unknown[];
    goals: unknown;
    roiTargets: Record<string, number>;
  };
  const conn = await connectionInfo(c.env.DB, c.env.INGEST_KEY);
  const account = (id: string) => d.advertisers.find((a) => a.id === id)?.name ?? id;
  const info = d.videoInfo as Record<string, [string, string, string]>;
  // Shop của một dòng, như ô lọc shop trên web: theo store_id, dòng không ghi shop thì theo tài khoản gắn với shop.
  const shop = (r: Agg) => d.stores.find((s) => (r.store_id ? s.id === r.store_id : s.accs.includes(r.advertiser_id)))?.name ?? '';
  const campaigns = group(d.campaigns, (r) => r.campaign_id, (r) => ({
    campaign_id: r.campaign_id,
    name: r.name,
    type: r.source === 'gmvmax' ? 'GMV Max' : 'Quảng cáo thường',
    account: account(r.advertiser_id),
    status: campState(d.campStatus[r.campaign_id]),
    roi_target: d.roiTargets[r.campaign_id] ?? null,
  }));
  // Đọc lỗi thì bỏ trường trần, các số khác vẫn trả.
  let tran: number | undefined;
  try {
    const row = await c.env.DB.prepare("SELECT data FROM hub_state WHERE id = 'main'").first<{ data: string }>();
    tran = ttsCap((row ? (JSON.parse(await unpack(row.data)) as { qcTran?: unknown }) : {}).qcTran, to.slice(0, 7));
  } catch {
    tran = undefined;
  }
  return ok(c, {
    from,
    to,
    note: 'Tiền VNĐ, chi quảng cáo là trước thuế (sau thuế = × 1,1). Số có đến hết hôm trước lần kéo cuối.',
    last_pull: d.last_try,
    token_days_left: conn.days_left,
    need_reauth: conn.need_reauth,
    totals: group(d.campaigns, () => 'all', () => ({}))[0] ?? null,
    campaigns,
    products: group(d.products, (r) => r.item_group_id, (r) => ({ item_group_id: r.item_group_id, name: d.productNames[r.item_group_id] ?? '' })),
    // Như products nhưng tách theo shop, để báo cáo từng shop.
    shop_products: group(d.products, (r) => `${shop(r)}:${r.item_group_id}`, (r) => ({
      shop: shop(r),
      account: account(r.advertiser_id),
      item_group_id: r.item_group_id,
      name: d.productNames[r.item_group_id] ?? '',
    })),
    video_count: new Set(d.videos.map((v) => v.video_id)).size,
    videos: group(d.videos, (r) => r.video_id, (r) => {
      const i = info[r.video_id];
      const real = /^\d{5,}$/.test(r.video_id);
      return {
        video_id: r.video_id,
        title: real ? (i?.[0] ?? '') : 'Thẻ sản phẩm (không phải video)',
        posted_by: i?.[1] ?? '',
        owner: !i?.[2] ? '' : i[2] === 'AFFILIATE' || i[2] === 'AUTH_CODE' ? 'KOC' : 'Shop',
        url: real ? `https://www.tiktok.com/@tiktok/video/${r.video_id}` : '',
        product: d.productNames[r.item_group_id] ?? '',
      };
    }).slice(0, top),
    targets: d.targets,
    // % chi phí quảng cáo sau thuế trên doanh thu: theo tháng, cả shop (total) và từng nhóm sản phẩm (g).
    goals: d.goals,
    // Trần % chi phí quảng cáo (sau thuế / doanh thu) cả shop đang áp dụng cho tháng của "to".
    tran,
  });
}
