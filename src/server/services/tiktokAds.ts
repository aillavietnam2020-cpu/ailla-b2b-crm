import { openKey, sealKey } from './poscake';

/**
 * Kéo số TikTok Ads qua TikTok for Business MCP Server chính thức (CEO duyệt 07/12). Máy chủ không dùng AI.
 * Ổ cắm này tạo/sửa/dừng quảng cáo và đổi ngân sách được, không có chế độ chỉ đọc:
 * máy chủ CHỈ được gọi tool trong READ_TOOLS, mọi lời gọi đi qua callTool.
 */
export const READ_TOOLS = [
  'bc_get',
  'bc_asset_get',
  'advertiser_info_get',
  'report_integrated_get',
  'gmv_max_store_list_get',
  'gmv_max_report_get',
] as const;
export type ReadTool = (typeof READ_TOOLS)[number];

const SERVER = 'https://business-api.tiktok.com/open_mcp/tt-ads-mcp-flat';
const AUTHORIZE = 'https://business-api.tiktok.com/portal/mcp-tt4b-authorize';
const DAY_MS = 86_400_000;

type Conn = {
  client_id: string;
  access_token: string;
  access_exp: number;
  refresh_token: string;
  refresh_exp: number;
  connected_at: string;
};
type Pending = { client_id: string; state: string; verifier: string; redirect_uri: string; user_id: string; at: number };
export type TtStatus = {
  last_try?: string;
  last_ok?: string;
  error?: string;
  advertisers?: { id: string; name: string; currency: string }[];
  stores?: number;
  rows?: number;
};
export type Row = {
  day: string;
  advertiser_id: string;
  source: 'ads' | 'gmvmax';
  level: 'campaign' | 'video';
  item_key: string;
  campaign_id: string;
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  revenue: number;
};

// ---------- app_kv ----------
async function kvGet(db: D1Database, k: string): Promise<string> {
  return (await db.prepare('SELECT v FROM app_kv WHERE k = ?').bind(k).first<{ v: string }>())?.v ?? '';
}
async function kvPut(db: D1Database, k: string, v: string) {
  await db
    .prepare('INSERT INTO app_kv (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at')
    .bind(k, v, new Date().toISOString())
    .run();
}
async function readSealed<T>(db: D1Database, secret: string | undefined, k: string): Promise<T | null> {
  const v = await kvGet(db, k);
  if (!v) return null;
  try {
    return JSON.parse(await openKey(v, secret)) as T;
  } catch {
    return null;
  }
}
const writeSealed = async (db: D1Database, secret: string | undefined, k: string, val: unknown) =>
  kvPut(db, k, await sealKey(JSON.stringify(val), secret));

export async function getStatus(db: D1Database): Promise<TtStatus> {
  try {
    return JSON.parse((await kvGet(db, 'ttads_status')) || '{}') as TtStatus;
  } catch {
    return {};
  }
}

// ---------- OAuth 2.0 + PKCE, client đăng ký tự động (DCR) ----------
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
export const pkceChallenge = async (verifier: string) =>
  b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));

async function registerClient(db: D1Database, redirectUri: string): Promise<string> {
  const k = `ttads_client:${redirectUri}`;
  const saved = await kvGet(db, k);
  if (saved) return saved;
  const res = await fetch(`${SERVER}/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'AILLA web',
      redirect_uris: [redirectUri],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    }),
  });
  const text = await res.text();
  let id = '';
  try {
    id = (JSON.parse(text) as { client_id?: string }).client_id ?? '';
  } catch {
    /* không phải JSON */
  }
  if (!res.ok || !id) throw new Error(`TikTok không cho đăng ký kết nối (${res.status}): ${text.slice(0, 200)}`);
  await kvPut(db, k, id);
  return id;
}

/** Bắt đầu kết nối: trả địa chỉ trang cho phép của TikTok để người dùng tự đăng nhập. */
export async function startConnect(db: D1Database, secret: string | undefined, redirectUri: string, userId: string): Promise<string> {
  const client_id = await registerClient(db, redirectUri);
  const p: Pending = { client_id, state: random(), verifier: random(), redirect_uri: redirectUri, user_id: userId, at: Date.now() };
  await writeSealed(db, secret, 'ttads_pending', p);
  const q = new URLSearchParams({
    response_type: 'code',
    resource: SERVER,
    client_id,
    redirect_uri: redirectUri,
    scope: 'mcp:tt4b',
    state: p.state,
    code_challenge: await pkceChallenge(p.verifier),
    code_challenge_method: 'S256',
  });
  return `${AUTHORIZE}?${q}`;
}

type TokenRes = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  refresh_token_expires_in?: number;
  refresh_expires_in?: number;
  error?: string;
  error_description?: string;
  message?: string;
};
async function tokenRequest(params: Record<string, string>): Promise<TokenRes> {
  const res = await fetch(`${SERVER}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const t = (await res.json().catch(() => ({}))) as TokenRes;
  if (!res.ok || !t.access_token) throw new Error(`TikTok không cấp quyền (${res.status}): ${t.error_description ?? t.error ?? t.message ?? ''}`);
  return t;
}
const refreshExp = (t: TokenRes, fallback: number) => {
  const s = t.refresh_token_expires_in ?? t.refresh_expires_in;
  return s ? Date.now() + s * 1000 : fallback;
};

export async function finishConnect(db: D1Database, secret: string | undefined, code: string, state: string, userId: string) {
  const p = await readSealed<Pending>(db, secret, 'ttads_pending');
  // TikTok có thể không trả lại state; khi đó mã của người khác vẫn bị chặn nhờ PKCE (verifier chỉ máy chủ giữ).
  if (!p || p.user_id !== userId || (state && state !== p.state) || Date.now() - p.at > 15 * 60_000) {
    throw new Error('Phiên kết nối không khớp hoặc đã quá 15 phút. Bấm Kết nối TikTok Ads lại.');
  }
  const t = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    code_verifier: p.verifier,
    redirect_uri: p.redirect_uri,
    client_id: p.client_id,
  });
  const conn: Conn = {
    client_id: p.client_id,
    access_token: t.access_token!,
    access_exp: Date.now() + (t.expires_in ?? 86_400) * 1000,
    refresh_token: t.refresh_token ?? '',
    refresh_exp: refreshExp(t, Date.now() + 30 * DAY_MS),
    connected_at: new Date().toISOString(),
  };
  await writeSealed(db, secret, 'ttads_conn', conn);
  await db.prepare("DELETE FROM app_kv WHERE k = 'ttads_pending'").run();
  await kvPut(db, 'ttads_status', '{}');
}

async function accessToken(db: D1Database, secret: string | undefined): Promise<string> {
  const c = await readSealed<Conn>(db, secret, 'ttads_conn');
  if (!c) throw new Error('Chưa kết nối TikTok Ads');
  if (c.access_exp - Date.now() > 10 * 60_000) return c.access_token;
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: c.refresh_token, client_id: c.client_id });
  const next: Conn = {
    ...c,
    access_token: t.access_token!,
    access_exp: Date.now() + (t.expires_in ?? 86_400) * 1000,
    refresh_token: t.refresh_token ?? c.refresh_token,
    refresh_exp: refreshExp(t, c.refresh_exp),
  };
  await writeSealed(db, secret, 'ttads_conn', next);
  return next.access_token;
}

/** Cho web hiển thị: không bao giờ trả mã truy cập ra ngoài. */
export async function connectionInfo(db: D1Database, secret: string | undefined) {
  const c = await readSealed<Conn>(db, secret, 'ttads_conn');
  const status = await getStatus(db);
  const days_left = c ? Math.floor((c.refresh_exp - Date.now()) / DAY_MS) : 0;
  return { connected: !!c, days_left, connected_at: c?.connected_at ?? '', need_reauth: !!c && (days_left < 5 || !!status.error), status };
}

// ---------- Gọi tool (chỉ đọc) ----------
/** Đọc câu trả lời JSON-RPC (JSON thường hoặc dạng sự kiện "data:"), trả phần data của TikTok. */
export function parseToolResponse(text: string): Record<string, unknown> {
  const body = text.trimStart().startsWith('{')
    ? text
    : (text.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).filter((l) => l.includes('"result"') || l.includes('"error"')).pop() ?? '');
  const rpc = JSON.parse(body || '{}') as {
    error?: { message?: string };
    result?: { isError?: boolean; content?: { type?: string; text?: string }[] };
  };
  if (rpc.error) throw new Error(rpc.error.message ?? 'TikTok báo lỗi');
  const out = rpc.result?.content?.[0]?.text;
  if (!out) throw new Error('TikTok trả về rỗng');
  let j: { code?: number; message?: string; data?: Record<string, unknown> };
  try {
    j = JSON.parse(out);
  } catch {
    throw new Error(out.slice(0, 200));
  }
  if (rpc.result?.isError || (typeof j.code === 'number' && j.code !== 0)) throw new Error(j.message ?? out.slice(0, 200));
  return j.data ?? {};
}

export async function callTool(token: string, name: ReadTool, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!(READ_TOOLS as readonly string[]).includes(name)) throw new Error(`Không được phép gọi tool ${name}`);
  const res = await fetch(SERVER, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${name}: TikTok báo ${res.status} ${text.slice(0, 200)}`);
  try {
    return parseToolResponse(text);
  } catch (e) {
    throw new Error(`${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

type Item = { dimensions?: Record<string, string>; metrics?: Record<string, string> };
async function allPages(token: string, name: ReadTool, args: Record<string, unknown>): Promise<Item[]> {
  const out: Item[] = [];
  for (let page = 1; page <= 20; page++) {
    const d = (await callTool(token, name, { ...args, page, page_size: 1000 })) as { list?: Item[]; page_info?: { total_page?: number } };
    out.push(...(d.list ?? []));
    if (page >= (d.page_info?.total_page ?? 1)) break;
  }
  return out;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Một dòng báo cáo TikTok thành một dòng lưu ở web. */
export function toRow(it: Item, advertiser_id: string, source: Row['source'], level: Row['level']): Row | null {
  const d = it.dimensions ?? {};
  const m = it.metrics ?? {};
  const day = String(d.stat_time_day ?? '').slice(0, 10);
  const campaign_id = String(d.campaign_id ?? m.campaign_id ?? '');
  const item_key = level === 'campaign' ? campaign_id : source === 'ads' ? String(d.ad_id ?? '') : `${campaign_id}:${d.item_group_id ?? ''}:${d.item_id ?? ''}`;
  if (!day || !item_key) return null;
  const row: Row = {
    day,
    advertiser_id,
    source,
    level,
    item_key,
    campaign_id,
    name: String((level === 'campaign' ? m.campaign_name : m.ad_name) ?? ''),
    spend: num(source === 'ads' ? m.spend : m.cost),
    impressions: num(source === 'ads' ? m.impressions : m.product_impressions),
    clicks: num(source === 'ads' ? m.clicks : m.product_clicks),
    // Quảng cáo thường: đơn trong TikTok Shop cộng đơn trên website.
    orders: source === 'ads' ? num(m.onsite_shopping) + num(m.complete_payment) : num(m.orders),
    revenue: source === 'ads' ? num(m.total_onsite_shopping_value) + num(m.total_complete_payment_rate) : num(m.gross_revenue),
  };
  return row.spend || row.impressions || row.orders || row.revenue ? row : null;
}

const SALE_METRICS = ['onsite_shopping', 'total_onsite_shopping_value', 'complete_payment', 'total_complete_payment_rate'];

/** Kéo 8 ngày đã qua (TikTok có thể sửa số ngày cũ) rồi ghi đè phần đã lưu của đúng khoảng đó. */
export async function pullTiktokAds(db: D1Database, secret: string | undefined, now = Date.now()): Promise<TtStatus | null> {
  if (!(await kvGet(db, 'ttads_conn'))) return null;
  const vnDay = (back: number) => new Date(now + 7 * 3_600_000 - back * DAY_MS).toISOString().slice(0, 10);
  const start_date = vnDay(8);
  const end_date = vnDay(1);
  const status: TtStatus = { ...(await getStatus(db)), last_try: new Date(now).toISOString() };
  const errors: string[] = [];
  const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
  let rows = 0;
  let stores = 0;

  const save = async (advertiser_id: string, source: Row['source'], level: Row['level'], list: Row[]) => {
    const at = new Date().toISOString();
    const ins = db.prepare(
      'INSERT OR REPLACE INTO ttads_daily (day, advertiser_id, source, level, item_key, campaign_id, name, spend, impressions, clicks, orders, revenue, pulled_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const stmts = [
      db.prepare('DELETE FROM ttads_daily WHERE advertiser_id = ? AND source = ? AND level = ? AND day BETWEEN ? AND ?').bind(advertiser_id, source, level, start_date, end_date),
      ...list.map((r) => ins.bind(r.day, r.advertiser_id, r.source, r.level, r.item_key, r.campaign_id, r.name, r.spend, r.impressions, r.clicks, r.orders, r.revenue, at)),
    ];
    // Một batch là một giao dịch: xóa và ghi lại cùng thành công hoặc cùng không.
    await db.batch(stmts);
    rows += list.length;
  };

  try {
    const token = await accessToken(db, secret);

    // Tài khoản quảng cáo: qua các Business Center được cấp quyền.
    const bcs = ((await callTool(token, 'bc_get', {})) as { list?: { bc_info?: { bc_id?: string } }[] }).list ?? [];
    const ids = new Set<string>();
    for (const bc of bcs) {
      const bc_id = bc.bc_info?.bc_id;
      if (!bc_id) continue;
      const d = (await callTool(token, 'bc_asset_get', { bc_id, asset_type: 'ADVERTISER', page: 1, page_size: 50 })) as { list?: { asset_id?: string }[] };
      for (const a of d.list ?? []) if (a.asset_id) ids.add(String(a.asset_id));
    }
    if (!ids.size) throw new Error('Không thấy tài khoản quảng cáo nào trong Business Center của người vừa cho phép');
    const info = ((await callTool(token, 'advertiser_info_get', { advertiser_ids: [...ids] })) as { list?: { advertiser_id?: string; name?: string; currency?: string }[] }).list ?? [];
    status.advertisers = [...ids].map((id) => {
      const a = info.find((x) => String(x.advertiser_id) === id);
      return { id, name: a?.name ?? id, currency: a?.currency ?? '' };
    });

    for (const { id: advertiser_id, name } of status.advertisers) {
      // 1) Quảng cáo thường: theo chiến dịch và theo từng quảng cáo (video).
      for (const [level, data_level, idDim, nameMetrics] of [
        ['campaign', 'AUCTION_CAMPAIGN', 'campaign_id', ['campaign_name']],
        ['video', 'AUCTION_AD', 'ad_id', ['ad_name', 'campaign_id']],
      ] as const) {
        const args = (metrics: string[]) => ({ advertiser_id, report_type: 'BASIC', data_level, dimensions: [idDim, 'stat_time_day'], start_date, end_date, metrics });
        const base = [...nameMetrics, 'spend', 'impressions', 'clicks'];
        try {
          let list: Item[];
          try {
            list = await allPages(token, 'report_integrated_get', args([...base, ...SALE_METRICS]));
          } catch (e) {
            // Tài khoản không có số bán hàng thì vẫn lấy được tiền chi, hiển thị, bấm.
            errors.push(`${name}: chưa lấy được đơn/doanh thu quảng cáo thường (${msg(e)})`);
            list = await allPages(token, 'report_integrated_get', args(base));
          }
          await save(advertiser_id, 'ads', level, list.map((x) => toRow(x, advertiser_id, 'ads', level)).filter((x): x is Row => !!x));
        } catch (e) {
          errors.push(`${name}: ${msg(e)}`);
        }
      }

      // 2) GMV Max: mỗi cửa hàng một lượt hỏi.
      try {
        const s = (await callTool(token, 'gmv_max_store_list_get', { advertiser_id })) as {
          store_list?: { store_id?: string; is_gmv_max_available?: boolean }[];
        };
        const storeIds = (s.store_list ?? []).filter((x) => x.store_id && x.is_gmv_max_available !== false).map((x) => String(x.store_id));
        if (!storeIds.length) continue;
        stores += storeIds.length;
        const campaigns: Row[] = [];
        const videos: Row[] = [];
        for (const store_id of storeIds) {
          const q = (dimensions: string[], metrics: string[], filtering: Record<string, unknown>) =>
            allPages(token, 'gmv_max_report_get', { advertiser_id, store_ids: [store_id], start_date, end_date, dimensions, metrics, filtering });
          const campMetrics = ['campaign_name', 'cost', 'orders', 'gross_revenue'];
          const product = await q(['campaign_id', 'stat_time_day'], campMetrics, { gmv_max_promotion_types: ['PRODUCT'] });
          const live = await q(['campaign_id', 'stat_time_day'], campMetrics, { gmv_max_promotion_types: ['LIVE'] }).catch((e) => {
            errors.push(`${name}: GMV Max livestream (${msg(e)})`);
            return [] as Item[];
          });
          for (const x of [...product, ...live]) {
            const r = toRow(x, advertiser_id, 'gmvmax', 'campaign');
            if (r) campaigns.push(r);
          }
          // Video: TikTok bắt hỏi theo từng chiến dịch kèm mã sản phẩm của chiến dịch đó.
          const spent = new Set(product.filter((x) => num(x.metrics?.cost) > 0).map((x) => String(x.dimensions?.campaign_id)));
          for (const campaign_id of spent) {
            const groups = await q(['item_group_id'], ['cost'], { campaign_ids: [campaign_id] });
            const item_group_ids = groups.map((g) => g.dimensions?.item_group_id).filter(Boolean);
            if (!item_group_ids.length) continue;
            const list = await q(['campaign_id', 'item_group_id', 'item_id', 'stat_time_day'], ['cost', 'orders', 'gross_revenue', 'product_impressions', 'product_clicks'], {
              campaign_ids: [campaign_id],
              item_group_ids,
            });
            for (const x of list) {
              const r = toRow(x, advertiser_id, 'gmvmax', 'video');
              if (r) videos.push(r);
            }
          }
        }
        await save(advertiser_id, 'gmvmax', 'campaign', campaigns);
        await save(advertiser_id, 'gmvmax', 'video', videos);
      } catch (e) {
        errors.push(`${name}: GMV Max (${msg(e)})`);
      }
    }
  } catch (e) {
    errors.push(msg(e));
  }

  status.rows = rows;
  status.stores = stores;
  status.error = errors.join(' · ').slice(0, 600);
  if (!errors.length) status.last_ok = status.last_try;
  await kvPut(db, 'ttads_status', JSON.stringify(status));
  return status;
}
