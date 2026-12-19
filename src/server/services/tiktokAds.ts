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
  'store_product_get',
  'gmv_max_identity_get',
  'gmv_max_video_get',
  'bc_account_transaction_get',
  'advertiser_transaction_get',
  'advertiser_balance_get',
  'campaign_get',
  'gmv_max_campaign_get',
  'campaign_gmv_max_info_get',
] as const;
export type ReadTool = (typeof READ_TOOLS)[number];

const SERVER = 'https://business-api.tiktok.com/open_mcp/tt-ads-mcp-flat';
const AUTHORIZE = 'https://business-api.tiktok.com/portal/mcp-tt4b-authorize';
const DAY_MS = 86_400_000;

type Conn = {
  id: string;
  client_id: string;
  access_token: string;
  access_exp: number;
  refresh_token: string;
  refresh_exp: number;
  connected_at: string;
  advertisers: string[];
};
type Pending = { replace: string; client_id: string; state: string; verifier: string; redirect_uri: string; user_id: string; at: number };
export type TtStatus = {
  last_try?: string;
  last_ok?: string;
  error?: string;
  advertisers?: { id: string; name: string; currency: string; conn: string }[];
  stores?: { id: string; name: string; advertiser_id: string }[];
  rows?: number;
  note?: string;
  /** Business Center được cấp quyền và vai trò của người cấp (finance rỗng = không xem được tiền). */
  bcs?: { id: string; name: string; role: string; finance: string }[];
};
export type Row = {
  day: string;
  advertiser_id: string;
  source: 'ads' | 'gmvmax';
  level: 'campaign' | 'video' | 'product';
  item_key: string;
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

// ---------- app_kv ----------
export async function kvJson<T>(db: D1Database, k: string, fallback: T): Promise<T> {
  try {
    const v = await kvGet(db, k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
async function kvGet(db: D1Database, k: string): Promise<string> {
  return (await db.prepare('SELECT v FROM app_kv WHERE k = ?').bind(k).first<{ v: string }>())?.v ?? '';
}
export async function kvPut(db: D1Database, k: string, v: string) {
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
export async function startConnect(db: D1Database, secret: string | undefined, redirectUri: string, userId: string, replace = ''): Promise<string> {
  const client_id = await registerClient(db, redirectUri);
  const p: Pending = { replace, client_id, state: random(), verifier: random(), redirect_uri: redirectUri, user_id: userId, at: Date.now() };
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
  const conns = await readConns(db, secret);
  const old = conns.find((c) => c.id === p.replace);
  const conn: Conn = {
    id: old?.id ?? random().slice(0, 10),
    client_id: p.client_id,
    access_token: t.access_token!,
    access_exp: Date.now() + (t.expires_in ?? 86_400) * 1000,
    refresh_token: t.refresh_token ?? '',
    refresh_exp: refreshExp(t, Date.now() + 30 * DAY_MS),
    connected_at: new Date().toISOString(),
    advertisers: old?.advertisers ?? [],
  };
  await writeConns(db, secret, old ? conns.map((c) => (c.id === old.id ? conn : c)) : [...conns, conn]);
  await db.prepare("DELETE FROM app_kv WHERE k = 'ttads_pending'").run();
  await kvPut(db, 'ttads_status', JSON.stringify({ ...(await getStatus(db)), error: '' }));
  return conn.id;
}

type Store = { store_id?: string; store_name?: string; is_gmv_max_available?: boolean; store_authorized_bc_id?: string };
/** Shop chạy được GMV Max của một tài khoản quảng cáo. */
const storesOf = async (token: string, advertiser_id: string) =>
  (((await callTool(token, 'gmv_max_store_list_get', { advertiser_id })) as { store_list?: Store[] }).store_list ?? []).filter((x) => x.store_id && x.is_gmv_max_available !== false);

/** Ngay sau khi cấp quyền: lấy sẵn tên shop và tài khoản để trang kết nối hiện được trước khi kéo số. */
export async function listNewShops(db: D1Database, secret: string | undefined, connId: string) {
  const conn = (await readConns(db, secret)).find((c) => c.id === connId);
  if (!conn) return;
  const token = conn.access_token;
  const bcs = ((await callTool(token, 'bc_get', {})) as { list?: { bc_info?: { bc_id?: string } }[] }).list ?? [];
  const ids = new Set<string>();
  for (const bc of bcs) {
    if (!bc.bc_info?.bc_id) continue;
    const d = (await callTool(token, 'bc_asset_get', { bc_id: bc.bc_info.bc_id, asset_type: 'ADVERTISER', page: 1, page_size: 50 })) as { list?: { asset_id?: string }[] };
    for (const a of d.list ?? []) if (a.asset_id) ids.add(String(a.asset_id));
  }
  if (!ids.size) return;
  const info = ((await callTool(token, 'advertiser_info_get', { advertiser_ids: [...ids] })) as { list?: { advertiser_id?: string; name?: string; currency?: string }[] }).list ?? [];
  const status = await getStatus(db);
  const advertisers = (status.advertisers ?? []).filter((a) => !ids.has(a.id));
  const stores = [...(status.stores ?? [])];
  for (const id of ids) {
    const a = info.find((x) => String(x.advertiser_id) === id);
    advertisers.push({ id, name: a?.name ?? id, currency: a?.currency ?? '', conn: connId });
    for (const s of await storesOf(token, id).catch(() => [])) {
      if (!stores.some((x) => x.id === String(s.store_id))) stores.push({ id: String(s.store_id), name: s.store_name ?? String(s.store_id), advertiser_id: id });
    }
  }
  await writeConns(db, secret, (await readConns(db, secret)).map((x) => (x.id === connId ? { ...x, advertisers: [...ids] } : x)));
  await kvPut(db, 'ttads_status', JSON.stringify({ ...status, advertisers, stores }));
}

const readConns = async (db: D1Database, secret: string | undefined) => (await readSealed<Conn[]>(db, secret, 'ttads_conns')) ?? [];
const writeConns = (db: D1Database, secret: string | undefined, list: Conn[]) => writeSealed(db, secret, 'ttads_conns', list);

/** Trả mã truy cập còn hạn của một kết nối, làm mới khi sắp hết (và lưu lại ngay). */
async function accessToken(db: D1Database, secret: string | undefined, c: Conn): Promise<string> {
  if (c.access_exp - Date.now() > 10 * 60_000) return c.access_token;
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: c.refresh_token, client_id: c.client_id });
  Object.assign(c, {
    access_token: t.access_token!,
    access_exp: Date.now() + (t.expires_in ?? 86_400) * 1000,
    refresh_token: t.refresh_token ?? c.refresh_token,
    refresh_exp: refreshExp(t, c.refresh_exp),
  });
  await writeConns(db, secret, (await readConns(db, secret)).map((x) => (x.id === c.id ? c : x)));
  return c.access_token;
}

/** Cho web hiển thị: không bao giờ trả mã truy cập ra ngoài. */
/** Shop kèm các tài khoản quảng cáo đang gắn: tài khoản TikTok báo và tài khoản đã thật sự chạy cho shop đó. */
export async function shopsWithAccounts(db: D1Database, status: TtStatus) {
  const r = await db.prepare("SELECT DISTINCT store_id, advertiser_id FROM ttads_daily WHERE level = 'campaign' AND store_id <> ''").all<{ store_id: string; advertiser_id: string }>();
  return (status.stores ?? []).map((s) => ({ ...s, accs: [...new Set([s.advertiser_id, ...(r.results ?? []).filter((x) => x.store_id === s.id).map((x) => x.advertiser_id)])] }));
}

export async function connectionInfo(db: D1Database, secret: string | undefined) {
  const status = await getStatus(db);
  const conns = (await readConns(db, secret)).map((c) => ({
    id: c.id,
    connected_at: c.connected_at,
    days_left: Math.floor((c.refresh_exp - Date.now()) / DAY_MS),
    advertisers: c.advertisers,
  }));
  const days_left = conns.length ? Math.min(...conns.map((c) => c.days_left)) : 0;
  const off = await kvJson<string[]>(db, 'ttads_off', []);
  return { connected: conns.length > 0, conns, days_left, need_reauth: conns.length > 0 && (days_left < 5 || !!status.error), status: { ...status, stores: await shopsWithAccounts(db, status) }, off };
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

// Hạn mức số lượt hỏi mỗi giây do TikTok đặt chung cho cổng này: bị từ chối thì chờ rồi hỏi lại.
export async function callTool(token: string, name: ReadTool, args: Record<string, unknown>, wait = 1000): Promise<Record<string, unknown>> {
  for (let i = 1; ; i++) {
    try {
      return await callOnce(token, name, args);
    } catch (e) {
      if (i >= 5 || !/QPS limit|rate limit|too many requests/i.test(String(e))) throw e;
      await new Promise((r) => setTimeout(r, i * wait));
    }
  }
}

async function callOnce(token: string, name: ReadTool, args: Record<string, unknown>): Promise<Record<string, unknown>> {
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
    if (page >= (d.page_info?.total_page ?? 1)) return out;
  }
  // Quá 20 trang: báo lỗi để không ghi đè số đầy đủ bằng bản bị cắt.
  throw new Error(`${name}: quá nhiều dòng (hơn 20.000), chưa ghi`);
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Một dòng báo cáo TikTok thành một dòng lưu ở web. */
export function toRow(it: Item, advertiser_id: string, source: Row['source'], level: Row['level'], store_id = ''): Row | null {
  const d = it.dimensions ?? {};
  const m = it.metrics ?? {};
  const day = String(d.stat_time_day ?? '').slice(0, 10);
  const campaign_id = String(d.campaign_id ?? m.campaign_id ?? '');
  const item_group_id = String(d.item_group_id ?? '');
  const video_id = String(d.item_id ?? '');
  const item_key =
    level === 'campaign' ? campaign_id
    : source === 'ads' ? String(d.ad_id ?? '')
    : level === 'product' ? `${campaign_id}:${item_group_id}`
    : `${campaign_id}:${item_group_id}:${video_id}`;
  if (!day || !item_key) return null;
  const row: Row = {
    day,
    advertiser_id,
    source,
    level,
    item_key,
    campaign_id,
    item_group_id,
    video_id,
    store_id,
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

/** Ghi lại mô tả tham số các tool đọc, để chỉnh phần tên video, tên sản phẩm, giao dịch theo đúng thực tế. */
async function saveSchema(db: D1Database, token: string) {
  const out: unknown[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 20; i++) {
    const res = await fetch(SERVER, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: cursor ? { cursor } : {} }),
    });
    const text = await res.text();
    const body = text.trimStart().startsWith('{') ? text : (text.split(/\r?\n/).filter((l) => l.startsWith('data:')).pop() ?? '').slice(5);
    const r = (JSON.parse(body || '{}') as { result?: { tools?: { name: string; inputSchema?: unknown }[]; nextCursor?: string } }).result;
    for (const t of r?.tools ?? []) {
      if (/_get$/.test(t.name) && /gmv|store|transaction|balance|video|report|campaign/.test(t.name)) out.push({ name: t.name, input: t.inputSchema });
    }
    cursor = r?.nextCursor;
    if (!cursor) break;
  }
  if (out.length) await kvPut(db, 'ttads_schema2', JSON.stringify(out).slice(0, 400_000));
}

/** Tên sản phẩm, tiêu đề video và tài khoản đăng, để web không phải hiện mã số. v: [tiêu đề, tài khoản, loại tài khoản]. */
export type Names = { p: Record<string, string>; v: Record<string, [string, string, string]> };
export const getNames = (db: D1Database) => kvJson<Names>(db, 'ttads_names', { p: {}, v: {} });
// Một ô trong app_kv chỉ chứa được khoảng 2MB: giữ các video mới cập nhật nhất.
const MAX_VIDEOS = 6000;

async function storeProductNames(token: string, bc_id: string, store_id: string, into: Record<string, string>) {
  for (let page = 1; page <= 20; page++) {
    const d = await callTool(token, 'store_product_get', { bc_id, store_id, page, page_size: 100 });
    const list = (Object.values(d).find(Array.isArray) ?? []) as Record<string, unknown>[];
    for (const x of list) {
      const name = String(x.title ?? x.product_name ?? x.name ?? '');
      if (x.item_group_id && name) into[String(x.item_group_id)] = name.slice(0, 120);
    }
    if (page >= ((d.page_info as { total_page?: number } | undefined)?.total_page ?? 1)) break;
  }
}

/** Thông tin các video đang chạy được của shop (video shop và video đã được cấp quyền), xếp theo GMV. */
async function storeVideoNames(db: D1Database, token: string, ids: { advertiser_id: string; store_id: string; store_authorized_bc_id: string }, want: Set<string>, into: Names['v']) {
  const found = (await callTool(token, 'gmv_max_identity_get', ids)) as Record<string, unknown>;
  const identity_list = ((Object.values(found).find(Array.isArray) ?? []) as Record<string, unknown>[])
    .filter((x) => x.product_gmv_max_available !== false && x.identity_type !== 'AUTH_CODE')
    .slice(0, 20)
    .map((x) => Object.fromEntries(['identity_type', 'identity_id', 'identity_authorized_bc_id', 'identity_authorized_shop_id'].filter((k) => x[k]).map((k) => [k, x[k]])));
  const left = new Set(want);
  for (let page = 1; page <= 40 && left.size; page++) {
    const d = await callTool(token, 'gmv_max_video_get', { ...ids, need_auth_code_video: true, ...(identity_list.length ? { identity_list } : {}), page, page_size: 50 });
    const list = (Object.values(d).find(Array.isArray) ?? []) as Record<string, unknown>[];
    // Giữ một mẫu để chỉnh cách đọc nếu TikTok đổi tên trường.
    if (page === 1 && list[0]) await kvPut(db, 'ttads_video_sample', JSON.stringify(list[0]).slice(0, 4000));
    for (const x of list) {
      const id = String(x.item_id ?? '');
      if (!left.delete(id)) continue;
      const who = (x.identity_info ?? x.identity ?? x) as Record<string, unknown>;
      delete into[id]; // ghi lại ở cuối để bản mới nhất được giữ khi phải cắt bớt
      into[id] = [
        String(x.text ?? x.title ?? '').slice(0, 100),
        String(who.user_name ?? who.username ?? who.display_name ?? '').slice(0, 60),
        String(who.identity_type ?? x.identity_type ?? '').slice(0, 30),
      ];
    }
    if (page >= ((d.page_info as { total_page?: number } | undefined)?.total_page ?? 1)) break;
  }
}

/** Giao dịch tiền của Business Center và số dư từng tài khoản quảng cáo (chỉ xem). */
export type Tx = { id: string; at: string; level: string; acc: string; name: string; type: string; amount: number; tax: number; currency: string };
/** Tiền TikTok trừ cho quảng cáo, mỗi tài khoản một dòng mỗi ngày (mục Costs trên TikTok). */
export type Cost = { date: string; acc: string; name: string; amount: number; currency: string };
export type Money = { at: string; rows: Tx[]; costs?: Cost[]; balances: Record<string, { name: string; balance: number; currency: string; shared: string }> };
export const getMoney = (db: D1Database) => kvJson<Money>(db, 'ttads_money', { at: '', rows: [], balances: {} });
const MAX_TX = 5000;

const listOf = (d: Record<string, unknown>) => (Object.values(d).find(Array.isArray) ?? []) as Record<string, unknown>[];
const pagesOf = (d: Record<string, unknown>) => (d.page_info as { total_page?: number } | undefined)?.total_page ?? 1;

export function toTx(x: Record<string, unknown>, level: string): Tx | null {
  let at = String(x.create_time ?? x.transaction_time ?? x.date ?? '');
  // Mức ví TikTok trả giờ UTC (mức tài khoản đã là giờ Việt Nam): cộng 7 giờ cho khớp trang TikTok.
  if (level === 'PAYMENT_PORTFOLIO' && at.length === 19) at = new Date(Date.parse(`${at.replace(' ', 'T')}Z`) + 7 * 3_600_000).toISOString().slice(0, 19).replace('T', ' ');
  const type = String(x.transaction_type ?? x.transfer_type ?? '');
  const acc = String(x.account_id ?? x.advertiser_id ?? '');
  const amount = Number(x.amount ?? x.transaction_amount ?? x.total_amount);
  if (!at || !Number.isFinite(amount)) return null;
  const id = String(x.transaction_id ?? x.serial_number ?? x.id ?? `${level}:${acc}:${at}:${type}:${amount}`);
  return { id, at, level, acc, name: String(x.account_name || x.advertiser_name || x.payment_portfolio_name || ''), type, amount, tax: Number(x.tax_amount) || 0, currency: String(x.currency ?? '') };
}

async function pullMoney(db: D1Database, token: string, bc_ids: string[], now: number, into: Money, notes: string[]) {
  const day = (back: number) => new Date(now + 7 * 3_600_000 - back * DAY_MS).toISOString().slice(0, 10);
  const filtering = { start_time: `${day(90)} 00:00:00`, end_time: `${day(0)} 23:59:59` };
  const byId = new Map(into.rows.map((r) => [r.id, r]));
  const costs = new Map((into.costs ?? []).map((c) => [`${c.date}:${c.acc}`, c]));
  for (const bc_id of bc_ids) {
    // Tài khoản dùng ví thanh toán (Payment Portfolio) thì hóa đơn ghi ở mức ví, không ở tài khoản.
    for (const transaction_level of ['ADVERTISER', 'BC', 'PAYMENT_PORTFOLIO']) {
      try {
        for (let page = 1; page <= 40; page++) {
          // Mức ví: kèm bộ lọc thời gian thì TikTok trả rỗng; bỏ lọc thì nó tự lấy 90 ngày gần nhất.
          const when = transaction_level === 'PAYMENT_PORTFOLIO' ? {} : { filtering };
          const d = await callTool(token, 'bc_account_transaction_get', { bc_id, transaction_level, ...when, page, page_size: 50 });
          const list = listOf(d);
          // Giữ một mẫu để chỉnh cách đọc theo đúng thực tế.
          if (page === 1 && list[0]) await kvPut(db, `ttads_tx_sample_${transaction_level}`, JSON.stringify(list[0]).slice(0, 3000));
          for (const x of list) {
            const t = toTx(x, transaction_level);
            if (t) byId.set(t.id, t);
          }
          if (page >= pagesOf(d)) break;
        }
      } catch (e) {
        notes.push(`giao dịch ${transaction_level}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    try {
      const got = new Map<string, Cost>();
      for (let page = 1; page <= 40; page++) {
        const d = await callTool(token, 'advertiser_transaction_get', { bc_id, filtering: { transfer_type: 'TRANS_TYPE_COST', start_date: day(90), end_date: day(0) }, page, page_size: 50 });
        const list = listOf(d);
        if (page === 1 && list[0]) await kvPut(db, 'ttads_cost_sample', JSON.stringify(list.slice(0, 5)).slice(0, 3000));
        for (const x of list) {
          const date = String(x.date ?? '').slice(0, 10);
          const acc = String(x.advertiser_id ?? '');
          const amount = Math.abs(Number(x.amount));
          if (!date || !acc || !amount) continue;
          const key = `${date}:${acc}`;
          got.set(key, { date, acc, name: String(x.advertiser_name ?? ''), amount: amount + (got.get(key)?.amount ?? 0), currency: String(x.currency ?? '') });
        }
        if (page >= pagesOf(d)) break;
      }
      for (const [key, c] of got) costs.set(key, c);
    } catch (e) {
      notes.push(`tiền bị trừ: ${e instanceof Error ? e.message : String(e)}`);
    }
    try {
      for (let page = 1; page <= 10; page++) {
        const d = await callTool(token, 'advertiser_balance_get', { bc_id, page, page_size: 50 });
        const list = listOf(d);
        if (page === 1 && list[0]) await kvPut(db, 'ttads_balance_sample', JSON.stringify(list[0]).slice(0, 3000));
        for (const x of list) {
          if (!x.advertiser_id) continue;
          into.balances[String(x.advertiser_id)] = { name: String(x.advertiser_name ?? ''), balance: Number(x.account_balance ?? x.balance) || 0, currency: String(x.currency ?? ''), shared: x.payment_portfolio_type === 'SHARED' ? String(x.payment_portfolio_name ?? x.payment_portfolio_id ?? '') : '' };
        }
        if (page >= pagesOf(d)) break;
      }
    } catch (e) {
      notes.push(`số dư: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  into.rows = [...byId.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, MAX_TX);
  into.costs = [...costs.values()].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, MAX_TX);
}

/** Trạng thái chiến dịch hiện tại: id chiến dịch -> [bật/tắt, trạng thái chạy]. */
export type CampStatus = Record<string, [string, string]>;
async function campaignStatuses(token: string, name: 'campaign_get' | 'gmv_max_campaign_get', args: Record<string, unknown>, into: CampStatus) {
  for (let page = 1; page <= 20; page++) {
    const d = (await callTool(token, name, { ...args, page, page_size: 100 })) as { list?: Record<string, unknown>[]; page_info?: { total_page?: number } };
    for (const x of d.list ?? []) if (x.campaign_id) into[String(x.campaign_id)] = [String(x.operation_status ?? ''), String(x.secondary_status ?? x.primary_status ?? '')];
    if (page >= (d.page_info?.total_page ?? 1)) break;
  }
}

/** Kéo các ngày đã qua (TikTok có thể sửa số ngày cũ) rồi ghi đè phần đã lưu của đúng khoảng đó. */
export async function pullTiktokAds(db: D1Database, secret: string | undefined, now = Date.now(), days = 8): Promise<TtStatus | null> {
  const conns = await readConns(db, secret);
  if (!conns.length) return null;
  const vnDay = (back: number) => new Date(now + 7 * 3_600_000 - back * DAY_MS).toISOString().slice(0, 10);
  const start_date = vnDay(days);
  const end_date = vnDay(1);
  const prev = await getStatus(db);
  const off = new Set(await kvJson<string[]>(db, 'ttads_off', []));
  const status: TtStatus = { last_try: new Date(now).toISOString(), last_ok: prev.last_ok, advertisers: [], stores: [], bcs: [] };
  const errors: string[] = [];
  const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
  let rows = 0;
  const done = new Set<string>();
  const names = await getNames(db);
  // Lấy tên chưa được thì số vẫn đúng: ghi riêng, không bật cảnh báo đỏ.
  const notes: string[] = [];
  const money = await getMoney(db);
  const camps = await kvJson<CampStatus>(db, 'ttads_camps', {});
  const roi = await kvJson<Record<string, number>>(db, 'ttads_roi', {});
  let sampled = false;

  /**
   * Ghi lại số 8 ngày của một tài khoản. Chị Hoa 19/12/2026: lần lấy thiếu thì giữ số cũ, không để mất.
   *  - TikTok trả rỗng mà web đang có số các ngày này: không ghi, giữ nguyên.
   *  - keep 'sales': lần này không lấy được đơn/doanh thu → lấy đơn/doanh thu cũ của cùng dòng.
   *  - keep 'missing': một phần bị lỗi (vd livestream) → dòng cũ không có trong lần này thì giữ lại.
   */
  const save = async (advertiser_id: string, source: Row['source'], level: Row['level'], list: Row[], keep?: 'sales' | 'missing') => {
    const at = new Date().toISOString();
    const oldRows = (
      await db
        .prepare('SELECT * FROM ttads_daily WHERE advertiser_id = ? AND source = ? AND level = ? AND day BETWEEN ? AND ?')
        .bind(advertiser_id, source, level, start_date, end_date)
        .all<Row>()
    ).results ?? [];
    if (!list.length && oldRows.length) {
      notes.push(`TikTok trả rỗng (${advertiser_id} ${source}/${level}), giữ số cũ`);
      return;
    }
    const k = (r: Row) => `${r.day}|${r.item_key}`;
    const old = new Map(oldRows.map((r) => [k(r), r]));
    if (keep === 'sales') {
      for (const r of list) {
        const o = old.get(k(r));
        if (o) {
          r.orders = o.orders;
          r.revenue = o.revenue;
        }
      }
    }
    if (keep === 'missing') {
      const have = new Set(list.map(k));
      for (const o of oldRows) if (!have.has(k(o))) list.push(o);
    }
    const ins = db.prepare(
      'INSERT OR REPLACE INTO ttads_daily (day, advertiser_id, source, level, item_key, campaign_id, item_group_id, video_id, store_id, name, spend, impressions, clicks, orders, revenue, pulled_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const stmts = [
      db.prepare('DELETE FROM ttads_daily WHERE advertiser_id = ? AND source = ? AND level = ? AND day BETWEEN ? AND ?').bind(advertiser_id, source, level, start_date, end_date),
      ...list.map((r) => ins.bind(r.day, r.advertiser_id, r.source, r.level, r.item_key, r.campaign_id, r.item_group_id, r.video_id, r.store_id, r.name, r.spend, r.impressions, r.clicks, r.orders, r.revenue, at)),
    ];
    // Một batch là một giao dịch: xóa và ghi lại cùng thành công hoặc cùng không.
    await db.batch(stmts);
    rows += list.length;
  };

  // Kết nối mới nhất làm trước, để một tài khoản có ở hai lần cấp quyền thì dùng quyền mới.
  for (const conn of [...conns].reverse()) {
    try {
      const token = await accessToken(db, secret, conn);
      if (!(await kvGet(db, 'ttads_schema2'))) await saveSchema(db, token).catch(() => undefined);

      // Tài khoản quảng cáo: qua các Business Center được cấp quyền.
      const bcs = ((await callTool(token, 'bc_get', {})) as { list?: { bc_info?: { bc_id?: string; name?: string }; user_role?: string; ext_user_role?: { finance_role?: string } }[] }).list ?? [];
      for (const b of bcs) {
        const id = b.bc_info?.bc_id;
        if (id && !status.bcs!.some((x) => x.id === id)) status.bcs!.push({ id, name: b.bc_info?.name ?? id, role: b.user_role ?? '', finance: b.ext_user_role?.finance_role ?? '' });
      }
      const ids = new Set<string>();
      for (const bc of bcs) {
        const bc_id = bc.bc_info?.bc_id;
        if (!bc_id) continue;
        const d = (await callTool(token, 'bc_asset_get', { bc_id, asset_type: 'ADVERTISER', page: 1, page_size: 50 })) as { list?: { asset_id?: string }[] };
        for (const a of d.list ?? []) if (a.asset_id) ids.add(String(a.asset_id));
      }
      if (!ids.size) throw new Error('Không thấy tài khoản quảng cáo nào trong Business Center của người vừa cho phép');
      conn.advertisers = [...ids];
      await pullMoney(db, token, bcs.flatMap((b) => (b.bc_info?.bc_id && b.ext_user_role?.finance_role ? [b.bc_info.bc_id] : [])), now, money, notes);
      const info = ((await callTool(token, 'advertiser_info_get', { advertiser_ids: [...ids] })) as { list?: { advertiser_id?: string; name?: string; currency?: string }[] }).list ?? [];

      for (const advertiser_id of ids) {
        if (done.has(advertiser_id)) continue;
        done.add(advertiser_id);
        const a = info.find((x) => String(x.advertiser_id) === advertiser_id);
        const name = a?.name ?? advertiser_id;
        status.advertisers!.push({ id: advertiser_id, name, currency: a?.currency ?? '', conn: conn.id });
        if (off.has(advertiser_id)) {
          // Đã tắt theo dõi: vẫn giữ tên shop để trang kết nối còn nút "Hiện lại".
          for (const s of await storesOf(token, advertiser_id).catch(() => [])) {
            if (!status.stores!.some((x) => x.id === String(s.store_id))) status.stores!.push({ id: String(s.store_id), name: s.store_name ?? String(s.store_id), advertiser_id });
          }
          continue;
        }

        // 1) Quảng cáo thường: theo chiến dịch và theo từng quảng cáo.
        for (const [level, data_level, idDim, nameMetrics] of [
          ['campaign', 'AUCTION_CAMPAIGN', 'campaign_id', ['campaign_name']],
          ['video', 'AUCTION_AD', 'ad_id', ['ad_name', 'campaign_id']],
        ] as const) {
          const args = (metrics: string[]) => ({ advertiser_id, report_type: 'BASIC', data_level, dimensions: [idDim, 'stat_time_day'], start_date, end_date, metrics });
          const base = [...nameMetrics, 'spend', 'impressions', 'clicks'];
          try {
            let list: Item[];
            let noSales = false;
            try {
              list = await allPages(token, 'report_integrated_get', args([...base, ...SALE_METRICS]));
            } catch (e) {
              // Tài khoản không có số bán hàng thì vẫn lấy được tiền chi, hiển thị, bấm.
              errors.push(`${name}: chưa lấy được đơn/doanh thu quảng cáo thường (${msg(e)})`);
              list = await allPages(token, 'report_integrated_get', args(base));
              noSales = true;
            }
            await save(advertiser_id, 'ads', level, list.map((x) => toRow(x, advertiser_id, 'ads', level)).filter((x): x is Row => !!x), noSales ? 'sales' : undefined);
          } catch (e) {
            errors.push(`${name}: ${msg(e)}`);
          }
        }

        await campaignStatuses(token, 'campaign_get', { advertiser_id }, camps).catch((e) => notes.push(`trạng thái chiến dịch ${name}: ${msg(e)}`));

        // 2) GMV Max: mỗi cửa hàng một lượt hỏi.
        try {
          const shops = await storesOf(token, advertiser_id);
          if (!shops.length) continue;
          await campaignStatuses(token, 'gmv_max_campaign_get', { advertiser_id, filtering: { gmv_max_promotion_types: ['PRODUCT_GMV_MAX', 'LIVE_GMV_MAX'] } }, camps).catch((e) =>
            notes.push(`trạng thái GMV Max ${name}: ${msg(e)}`),
          );
          const campaigns: Row[] = [];
          let liveFail = false;
          const products: Row[] = [];
          const videos: Row[] = [];
          for (const shop of shops) {
            const store_id = String(shop.store_id);
            if (!status.stores!.some((x) => x.id === store_id)) status.stores!.push({ id: store_id, name: shop.store_name ?? store_id, advertiser_id });
            const bc_id = String(shop.store_authorized_bc_id ?? bcs[0]?.bc_info?.bc_id ?? '');
            await storeProductNames(token, bc_id, store_id, names.p).catch((e) => notes.push(`tên sản phẩm ${store_id}: ${msg(e)}`));
            const q = (dimensions: string[], metrics: string[], filtering: Record<string, unknown>) =>
              allPages(token, 'gmv_max_report_get', { advertiser_id, store_ids: [store_id], start_date, end_date, dimensions, metrics, filtering });
            const push = (to: Row[], list: Item[], level: Row['level']) => {
              for (const x of list) {
                const r = toRow(x, advertiser_id, 'gmvmax', level, store_id);
                if (r) to.push(r);
              }
            };
            const campMetrics = ['campaign_name', 'cost', 'orders', 'gross_revenue'];
            const product = await q(['campaign_id', 'stat_time_day'], campMetrics, { gmv_max_promotion_types: ['PRODUCT'] });
            const live = await q(['campaign_id', 'stat_time_day'], campMetrics, { gmv_max_promotion_types: ['LIVE'] }).catch((e) => {
              errors.push(`${name}: GMV Max livestream (${msg(e)})`);
              liveFail = true;
              return [] as Item[];
            });
            push(campaigns, [...product, ...live], 'campaign');
            // Sản phẩm và video: TikTok bắt hỏi theo từng chiến dịch.
            const spent = new Set(product.filter((x) => num(x.metrics?.cost) > 0).map((x) => String(x.dimensions?.campaign_id)));
            // ROI mục tiêu đang đặt trên TikTok: chỉ có trong phần chi tiết của từng chiến dịch GMV Max.
            for (const campaign_id of new Set([...spent, ...live.filter((x) => num(x.metrics?.cost) > 0).map((x) => String(x.dimensions?.campaign_id))])) {
              await callTool(token, 'campaign_gmv_max_info_get', { advertiser_id, campaign_id })
                .then(async (d) => {
                  if (!sampled) {
                    sampled = true;
                    await kvPut(db, 'ttads_roi_sample', JSON.stringify(d).slice(0, 4000));
                  }
                  const v = num(d.roas_bid);
                  if (v > 0) roi[campaign_id] = v;
                  else delete roi[campaign_id];
                })
                .catch((e) => notes.push(`ROI mục tiêu ${name}: ${msg(e)}`));
            }
            for (const campaign_id of spent) {
              const groups = await q(['campaign_id', 'item_group_id', 'stat_time_day'], ['cost', 'orders', 'gross_revenue'], { campaign_ids: [campaign_id] });
              push(products, groups, 'product');
              const item_group_ids = [...new Set(groups.map((g) => g.dimensions?.item_group_id).filter(Boolean))];
              if (!item_group_ids.length) continue;
              const list = await q(['campaign_id', 'item_group_id', 'item_id', 'stat_time_day'], ['cost', 'orders', 'gross_revenue', 'product_impressions', 'product_clicks'], {
                campaign_ids: [campaign_id],
                item_group_ids,
              });
              push(videos, list, 'video');
            }
          }
          for (const shop of shops) {
            const store_id = String(shop.store_id);
            const want = new Set(videos.filter((v) => v.store_id === store_id && (v.spend > 0 || v.orders > 0) && v.video_id !== '-1').map((v) => v.video_id));
            if (!want.size) continue;
            await storeVideoNames(db, token, { advertiser_id, store_id, store_authorized_bc_id: String(shop.store_authorized_bc_id ?? bcs[0]?.bc_info?.bc_id ?? '') }, want, names.v).catch((e) =>
              notes.push(`thông tin video: ${msg(e)}`),
            );
          }
          await save(advertiser_id, 'gmvmax', 'campaign', campaigns, liveFail ? 'missing' : undefined); // live lỗi thì giữ dòng livestream cũ
          await save(advertiser_id, 'gmvmax', 'product', products);
          await save(advertiser_id, 'gmvmax', 'video', videos);
        } catch (e) {
          errors.push(`${name}: GMV Max (${msg(e)})`);
        }
      }
      // Ghi lại danh sách tài khoản của kết nối này (mã truy cập đã được lưu khi làm mới).
      await writeConns(db, secret, (await readConns(db, secret)).map((x) => (x.id === conn.id ? { ...x, advertisers: conn.advertisers } : x)));
    } catch (e) {
      errors.push(msg(e));
    }
  }

  names.v = Object.fromEntries(Object.entries(names.v).slice(-MAX_VIDEOS));
  await kvPut(db, 'ttads_names', JSON.stringify(names));
  await kvPut(db, 'ttads_camps', JSON.stringify(camps));
  await kvPut(db, 'ttads_roi', JSON.stringify(roi));
  await kvPut(db, 'ttads_money', JSON.stringify({ ...money, at: new Date(now).toISOString() }));
  status.note = notes.join(' · ').slice(0, 600);
  status.rows = rows;
  status.error = errors.join(' · ').slice(0, 600);
  if (!errors.length) status.last_ok = status.last_try;
  await kvPut(db, 'ttads_status', JSON.stringify(status));
  return status;
}
