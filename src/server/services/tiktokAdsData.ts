import { getMoney, getNames, getStatus, kvJson, shopsWithAccounts, type CampStatus, type TtStatus } from './tiktokAds';

/** Shop để chọn trên web: bỏ tài khoản đã tắt theo dõi, shop không còn tài khoản nào thì ẩn. */
async function shownShops(db: D1Database, status: TtStatus, off: Set<string>) {
  return (await shopsWithAccounts(db, status)).map((s) => ({ ...s, accs: s.accs.filter((x) => !off.has(x)) })).filter((s) => s.accs.length);
}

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

/** Tên tự đặt và link riêng của sản phẩm. */
export type Target = { gid: string; name: string; link: string };

/** Mục tiêu % chi phí quảng cáo (sau thuế, trên doanh thu TikTok): cả shop và từng nhóm sản phẩm, giữ riêng theo tháng. */
export type Group = { id: string; name: string; gids: string[] };
export type MonthGoal = { total: number; g: Record<string, number> };
export type Goals = { groups: Group[]; months: Record<string, MonthGoal> };
export type GoalLog = { at: string; what: string; from: string; to: string };

export const NO_GOALS: Goals = { groups: [], months: {} };

/** Tháng chưa đặt riêng thì theo tháng gần nhất trước đó. */
export function monthGoal(goals: Goals, month: string): MonthGoal {
  const m = Object.keys(goals.months)
    .filter((k) => k <= month)
    .sort()
    .pop();
  return m ? goals.months[m]! : { total: 0, g: {} };
}

/** Lưu nhóm và mục tiêu của một tháng, trả kèm những gì đã đổi. */
export function applyGoals(old: Goals, month: string, groups: Group[], next: MonthGoal, at: string): { goals: Goals; changes: GoalLog[] } {
  const cur = monthGoal(old, month);
  const changes: GoalLog[] = [];
  const add = (what: string, from: string, to: string) => {
    if (from !== to) changes.push({ at, what, from, to });
  };
  const pc = (v?: number) => (v ? `${String(v).replace('.', ',')}%` : '—');
  const links = (g?: Group) => (g ? `${g.gids.length} link` : '—');
  const thang = `Tháng ${month.slice(5)}/${month.slice(0, 4)}`;
  add(`${thang} · Tất cả sản phẩm`, pc(cur.total), pc(next.total));
  for (const id of new Set([...old.groups, ...groups].map((g) => g.id))) {
    const o = old.groups.find((g) => g.id === id);
    const n = groups.find((g) => g.id === id);
    const name = (n ?? o)!.name;
    if (!o) add(`Thêm nhóm ${name}`, '—', links(n));
    else if (!n) add(`Xóa nhóm ${name}`, links(o), '—');
    else {
      add('Đổi tên nhóm', o.name, n.name);
      if ([...o.gids].sort().join() !== [...n.gids].sort().join()) changes.push({ at, what: `Link trong nhóm ${name}`, from: links(o), to: links(n) });
    }
    if (n) add(`${thang} · ${name}`, pc(cur.g[id]), pc(next.g[id]));
  }
  // Chỉ lưu tháng này khi % khác đi, để tháng chưa đụng tới vẫn theo tháng trước.
  const same = JSON.stringify(cur) === JSON.stringify(next);
  return { goals: { groups, months: same ? old.months : { ...old.months, [month]: next } }, changes };
}

export async function tiktokAdsData(db: D1Database, from: string, to: string, videoOnly: boolean, now = Date.now()) {
  const status = await getStatus(db);
  const off = new Set(await kvJson<string[]>(db, 'ttads_off', []));
  const rows = await sumRange(db, from, to, off);
  const targets = await kvJson<Target[]>(db, 'ttads_targets', []);
  const names = await getNames(db);
  const videos = rows.filter((x) => x.level === 'video' && x.source === 'gmvmax');
  // TikTok chỉ cho lượt hiển thị và lượt bấm ở mức video: chiến dịch GMV Max cộng lại từ các video của nó.
  const traffic = new Map<string, [number, number]>();
  for (const v of videos) {
    const t = traffic.get(`${v.advertiser_id}:${v.campaign_id}`) ?? [0, 0];
    traffic.set(`${v.advertiser_id}:${v.campaign_id}`, [t[0] + v.impressions, t[1] + v.clicks]);
  }
  const campaigns = dedupeCampaigns(rows).map((c) => {
    const t = c.source === 'gmvmax' && !c.impressions ? traffic.get(`${c.advertiser_id}:${c.campaign_id}`) : undefined;
    return t ? { ...c, impressions: t[0], clicks: t[1] } : c;
  });
  const base = {
    last_try: status.last_try ?? '',
    advertisers: (status.advertisers ?? []).filter((a) => !off.has(a.id)),
    stores: await shownShops(db, status, off),
    videos,
    videoInfo: Object.fromEntries(videos.flatMap((v) => (names.v[v.video_id] ? [[v.video_id, names.v[v.video_id]]] : []))),
    // Tên chiến dịch và tên sản phẩm để ghi cạnh video.
    campaignNames: Object.fromEntries(campaigns.map((c) => [c.campaign_id, c.name])),
    // Tên tự đặt ở Mục tiêu chi phí được ưu tiên hơn tên trên TikTok Shop.
    productNames: { ...names.p, ...Object.fromEntries(targets.filter((t) => t.gid && t.name).map((t) => [t.gid, t.name])) },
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
    campStatus: await kvJson<CampStatus>(db, 'ttads_camps', {}),
    prev,
    products: rows.filter((x) => x.level === 'product'),
    targets,
    goals: await kvJson<Goals>(db, 'ttads_goals', NO_GOALS),
    goalLog: await kvJson<GoalLog[]>(db, 'ttads_goal_log', []),
    roiTargets: await kvJson<Record<string, number>>(db, 'ttads_roi', {}),
    done: Object.fromEntries(Object.entries(done).filter(([, v]) => now - Date.parse(v.at) < 7 * 86_400_000)),
  };
}

/** Trang Giao dịch thanh toán (chỉ CEO): giao dịch cộng, tiền bị trừ trong kỳ và số dư từng tài khoản. */
export async function tiktokMoneyData(db: D1Database, from: string, to: string) {
  const status = await getStatus(db);
  const money = await getMoney(db);
  const off = new Set(await kvJson<string[]>(db, 'ttads_off', []));
  // Nạp tiền vào ví thanh toán không ghi tài khoản: ví chỉ có một tài khoản dùng thì ghi cho tài khoản đó.
  const owner = (wallet: string) => {
    const ids = Object.entries(money.balances).filter(([, b]) => b.shared === wallet).map(([id]) => id);
    return wallet && ids.length === 1 ? ids[0] : '';
  };
  return {
    at: money.at,
    rows: money.rows
      .filter((r) => r.at.slice(0, 10) >= from && r.at.slice(0, 10) <= to)
      .map((r) => (!r.acc && owner(r.name) ? { ...r, acc: owner(r.name), name: '' } : r)),
    costs: (money.costs ?? []).filter((c) => c.date >= from && c.date <= to),
    balances: money.balances,
    names: Object.fromEntries((status.advertisers ?? []).map((a) => [a.id, a.name])),
    bcs: status.bcs ?? [],
    stores: await shownShops(db, status, off),
  };
}

/** Tiền quảng cáo TikTok theo từng ngày (mọi tài khoản đang theo dõi, đã bỏ trùng GMV Max), cho sổ chi phí và lãi lỗ dùng chung.
 *  first/last: khoảng ngày đã có số; ngày trong khoảng mà không có dòng nào là ngày không chi. */
/** store: chỉ lấy quảng cáo của một cửa hàng TikTok (tính lãi lỗ tháng theo shop, chị Hoa 10/12: quảng cáo tự lấy thì không cần nạp file). */
export async function tiktokAdsDaily(db: D1Database, from: string, to: string, store?: string) {
  const off = new Set(await kvJson<string[]>(db, 'ttads_off', []));
  // Quảng cáo thường (không phải GMV Max) không ghi cửa hàng: tính cho shop theo tài khoản quảng cáo đang chạy GMV Max của cửa hàng đó (10/12).
  const st = store
    ? " AND (store_id = ? OR (store_id = '' AND advertiser_id IN (SELECT DISTINCT advertiser_id FROM ttads_daily WHERE store_id = ?)))"
    : '';
  const r = await db
    .prepare(
      `SELECT day, advertiser_id, source, campaign_id, SUM(spend) AS spend, SUM(orders) AS orders, SUM(revenue) AS revenue
       FROM ttads_daily WHERE level = 'campaign' AND day BETWEEN ? AND ?${st} GROUP BY day, advertiser_id, source, item_key`,
    )
    .bind(...(store ? [from, to, store, store] : [from, to]))
    .all<{ day: string; advertiser_id: string; source: string; campaign_id: string; spend: number; orders: number; revenue: number }>();
  const byDay: Record<string, typeof rows> = {};
  const rows = (r.results ?? []).filter((x) => !off.has(x.advertiser_id));
  for (const x of rows) (byDay[x.day] ??= []).push(x);
  const days: Record<string, { chi: number; don: number; gmv: number }> = {};
  for (const [d, list] of Object.entries(byDay)) {
    const gmv = new Set(list.filter((x) => x.source === 'gmvmax').map((x) => x.campaign_id));
    const keep = list.filter((x) => x.source === 'gmvmax' || !gmv.has(x.campaign_id));
    days[d] = { chi: Math.round(keep.reduce((a, x) => a + (x.spend || 0), 0)), don: keep.reduce((a, x) => a + (x.orders || 0), 0), gmv: Math.round(keep.reduce((a, x) => a + (x.revenue || 0), 0)) };
  }
  const span = await (store
    ? db.prepare("SELECT MIN(day) AS first, MAX(day) AS last FROM ttads_daily WHERE level = 'campaign' AND store_id = ?").bind(store)
    : db.prepare('SELECT MIN(day) AS first, MAX(day) AS last FROM ttads_daily')
  ).first<{ first: string | null; last: string | null }>();
  return { days, first: span?.first ?? null, last: span?.last ?? null };
}
