import { getStatus, kvJson } from './tiktokAds';

/** Số TikTok Ads đã lưu, gộp theo kỳ đang chọn, cho các trang Vận hành TikTok Shop. */
export type Agg = {
  advertiser_id: string;
  source: 'ads' | 'gmvmax';
  level: 'campaign' | 'video' | 'product';
  campaign_id: string;
  item_group_id: string;
  video_id: string;
  store_id: string;
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  revenue: number;
};

async function sumRange(db: D1Database, from: string, to: string, off: Set<string>): Promise<Agg[]> {
  const r = await db
    .prepare(
      `SELECT advertiser_id, source, level, MAX(campaign_id) AS campaign_id, MAX(item_group_id) AS item_group_id, MAX(video_id) AS video_id,
              MAX(store_id) AS store_id, MAX(name) AS name, SUM(spend) AS spend, SUM(impressions) AS impressions, SUM(clicks) AS clicks,
              SUM(orders) AS orders, SUM(revenue) AS revenue
       FROM ttads_daily WHERE day BETWEEN ? AND ? GROUP BY advertiser_id, source, level, item_key ORDER BY spend DESC`,
    )
    .bind(from, to)
    .all<Agg>();
  return (r.results ?? []).filter((x) => !off.has(x.advertiser_id));
}

/** Chiến dịch GMV Max có thể có cả ở báo cáo quảng cáo thường: chỉ giữ bản GMV Max để không cộng hai lần. */
export function dedupeCampaigns(rows: Agg[]): Agg[] {
  const camps = rows.filter((x) => x.level === 'campaign');
  const gmv = new Set(camps.filter((x) => x.source === 'gmvmax').map((x) => x.campaign_id));
  return camps.filter((x) => x.source === 'gmvmax' || !gmv.has(x.campaign_id));
}

/** Kỳ liền trước, dài bằng kỳ đang xem. */
export function prevRange(from: string, to: string): [string, string] {
  const day = 86_400_000;
  const a = Date.parse(from);
  const len = Math.round((Date.parse(to) - a) / day) + 1;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  return [iso(a - len * day), iso(a - day)];
}

export type Target = { gid: string; name: string; link: string; floor: number; expect: number; budget: number; cpo: number };

export async function tiktokAdsData(db: D1Database, from: string, to: string, videoOnly: boolean, now = Date.now()) {
  const status = await getStatus(db);
  const off = new Set(await kvJson<string[]>(db, 'ttads_off', []));
  const rows = await sumRange(db, from, to, off);
  const targets = await kvJson<Target[]>(db, 'ttads_targets', []);
  const campaigns = dedupeCampaigns(rows);
  const base = {
    last_try: status.last_try ?? '',
    advertisers: (status.advertisers ?? []).filter((a) => !off.has(a.id)),
    stores: status.stores ?? [],
    videos: rows.filter((x) => x.level === 'video' && x.source === 'gmvmax'),
    // Tên chiến dịch và tên sản phẩm để ghi cạnh video.
    campaignNames: Object.fromEntries(campaigns.map((c) => [c.campaign_id, c.name])),
    productNames: Object.fromEntries(targets.filter((t) => t.gid && t.name).map((t) => [t.gid, t.name])),
  };
  if (videoOnly) return base;
  // Kỳ đang chạy dở (vd "Tháng này") chỉ có số đến hôm qua: kỳ trước lấy đúng bằng số ngày đã có.
  const yesterday = new Date(now + 7 * 3_600_000 - 86_400_000).toISOString().slice(0, 10);
  const end = to < yesterday ? to : yesterday > from ? yesterday : from;
  const [pf, pt] = prevRange(from, end);
  const first = (await db.prepare('SELECT MIN(day) AS d FROM ttads_daily').first<{ d: string | null }>())?.d ?? '';
  // Chỉ so kỳ trước khi web có đủ số của cả kỳ đó.
  const prev = first && first <= pf ? dedupeCampaigns(await sumRange(db, pf, pt, off)) : null;
  const done = await kvJson<Record<string, { st: string; at: string }>>(db, 'ttads_done', {});
  return {
    ...base,
    campaigns,
    prev,
    products: rows.filter((x) => x.level === 'product'),
    targets,
    done: Object.fromEntries(Object.entries(done).filter(([, v]) => now - Date.parse(v.at) < 7 * 86_400_000)),
  };
}
