import { nowIso } from '@shared/datetime';
import { API, openKey, sealKey, type FetchFn, type PosOrder } from './poscake';
import { TTS_GOC, shopsForRead, type BcShop } from './bcFiles';

/**
 * Cửa hàng Pancake (Poscake) làm nguồn đơn cho từng shop (chị Hoa 10/12/2026: khai shop một lần ở Quản lý shop, tự nối nguồn đơn trên web).
 * Một kênh có thể có nhiều cửa hàng (shop TikTok 2 nằm cửa hàng riêng); một cửa hàng có thể chứa nhiều shop (Shopee: 2 shop, tách theo mã shop `account` của đơn).
 * Cửa hàng đã nối từ trước nằm ở channel_source (mỗi kênh một dòng). Cửa hàng thêm sau nằm ở kho_cfg 'pos_store:<mã>' = {channel, name, key}.
 * Mã API luôn được mã hoá, không bao giờ trả ra ngoài.
 */
export type PosStore = { store: string; channel: string; name: string; hasKey: boolean };
type CfgStore = { channel: string; name?: string; key?: string };

const CFG = 'pos_store:';
export const STORE_RE = /^\d{3,20}$/;

async function cfgStores(db: D1Database): Promise<Map<string, CfgStore>> {
  const r = await db.prepare("SELECT k, v FROM kho_cfg WHERE k LIKE 'pos_store:%'").all<{ k: string; v: string }>();
  const m = new Map<string, CfgStore>();
  for (const x of r.results ?? []) {
    try {
      m.set(x.k.slice(CFG.length), JSON.parse(x.v) as CfgStore);
    } catch {
      /* dòng hỏng thì bỏ */
    }
  }
  return m;
}

export async function listStores(db: D1Database): Promise<PosStore[]> {
  const src = (await db.prepare('SELECT channel, shop_id FROM channel_source').all<{ channel: string; shop_id: string }>()).results ?? [];
  const cfg = await cfgStores(db);
  const out: PosStore[] = src.map((s) => ({ store: s.shop_id, channel: s.channel, name: cfg.get(s.shop_id)?.name || `Cửa hàng ${s.shop_id}`, hasKey: true }));
  for (const [store, v] of cfg) {
    if (out.some((x) => x.store === store)) continue;
    out.push({ store, channel: v.channel, name: v.name || `Cửa hàng ${store}`, hasKey: !!v.key });
  }
  return out;
}

/** Mã API (đã giải mã) của một cửa hàng: cửa hàng thêm sau ưu tiên, rồi tới cửa hàng nối theo kênh. */
export async function storeApiKey(db: D1Database, store: string, secret: string | undefined): Promise<string> {
  const cfg = (await cfgStores(db)).get(store);
  if (cfg?.key) return openKey(cfg.key, secret);
  const r = await db.prepare('SELECT api_key FROM channel_source WHERE shop_id = ?').bind(store).first<{ api_key: string }>();
  if (!r) throw new Error('Cửa hàng Pancake này chưa có mã API trên web');
  return openKey(r.api_key, secret);
}

/** Tên cửa hàng trên Pancake (để hiện cho dễ nhận), đọc được thì thôi, không được thì để trống. */
export async function fetchStoreName(fetchFn: FetchFn, store: string, apiKey: string): Promise<string> {
  try {
    const r = await fetchFn(`${API}/shops/${encodeURIComponent(store)}?api_key=${encodeURIComponent(apiKey)}`);
    if (!r.ok) return '';
    const j = JSON.parse(await r.text()) as { shop?: { name?: string }; name?: string; data?: { name?: string } };
    return String(j.shop?.name ?? j.data?.name ?? j.name ?? '').trim().slice(0, 80);
  } catch {
    return '';
  }
}

/** Lưu cửa hàng (CEO dán mã API). Cửa hàng đã nối theo kênh mà dán mã mới thì cất ở đây, ưu tiên hơn mã cũ. */
export async function saveStore(
  db: D1Database,
  secret: string | undefined,
  b: { channel: string; store: string; apiKey: string; name: string },
): Promise<void> {
  const cfg = (await cfgStores(db)).get(b.store);
  const inSrc = await db.prepare('SELECT channel FROM channel_source WHERE shop_id = ?').bind(b.store).first<{ channel: string }>();
  if ((cfg && cfg.channel !== b.channel) || (inSrc && inSrc.channel !== b.channel)) throw new Error('Cửa hàng này đã nối cho kênh khác');
  if (!b.apiKey && !cfg?.key && !inSrc) throw new Error('Dán mã API của cửa hàng Pancake');
  const v: CfgStore = { channel: b.channel, name: b.name || cfg?.name || '' };
  if (b.apiKey) v.key = await sealKey(b.apiKey, secret);
  else if (cfg?.key) v.key = cfg.key;
  await db
    .prepare('INSERT INTO kho_cfg (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')
    .bind(CFG + b.store, JSON.stringify({ ...v, at: nowIso() }))
    .run();
}

/** Các shop có đơn trong cửa hàng (7 ngày gần nhất, đơn đã gửi hàng): mã shop trên Pancake, tên, số đơn. */
export async function storeAccounts(
  fetchFn: FetchFn,
  store: string,
  apiKey: string,
  now = Date.now(),
): Promise<Array<{ acc: string; name: string; orders: number }>> {
  const end = Math.floor(now / 1000);
  const start = end - 7 * 86400;
  const m = new Map<string, { acc: string; name: string; orders: number }>();
  let page = 1;
  let total = 1;
  do {
    const url =
      `${API}/shops/${encodeURIComponent(store)}/orders?api_key=${encodeURIComponent(apiKey)}` +
      `&updateStatus=2&startDateTime=${start}&endDateTime=${end}&page_size=100&page_number=${page}`;
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`Pancake trả lỗi ${res.status}: kiểm lại mã cửa hàng và mã API`);
    const j = JSON.parse(await res.text()) as { success?: boolean; total_pages?: number; data?: PosOrder[] };
    if (j.success === false) throw new Error('Pancake báo lỗi: kiểm lại mã cửa hàng và mã API');
    total = j.total_pages || 1;
    for (const o of j.data ?? []) {
      const acc = String(o.account ?? '');
      const e = m.get(acc) ?? { acc, name: '', orders: 0 };
      e.orders++;
      if (!e.name && o.page?.name) e.name = o.page.name.trim();
      m.set(acc, e);
    }
    page++;
  } while (page <= total && page <= 20);
  return [...m.values()].sort((a, b) => b.orders - a.orders);
}

/* ------------------------------------------------------------------ nguồn đơn theo kênh (kho kéo đơn) */
const KENH_OF: Record<string, BcShop['kenh']> = { TIKTOK: 'tts', SHOPEE: 'spe', FACEBOOK: 'fb' };
export type ShopRef = { id: string; ten: string };
export type PosSource = { store: string; apiKey: string; names: Record<string, string>; shopOf: (acc: string) => ShopRef | undefined };

/** Tên shop hiện trên web: tên TikTok trả về khi nối tài khoản, không có thì tên đặt ở Quản lý shop. */
export async function shopRefs(db: D1Database): Promise<Array<BcShop & { tenTT?: string }>> {
  return shopsForRead(db);
}
export const shopName = (s: BcShop & { tenTT?: string }) => s.tenTT || s.ten;

/** Mã shop trên số phiếu xuất bán lẻ: shop TikTok đầu giữ "TT" như phiếu cũ, shop khác theo mã shop (XL-AILLAVN1-…). */
export const phieuCd = (shopId: string) => (shopId === TTS_GOC ? 'TT' : shopId.toUpperCase().replace(/[^A-Z0-9]/g, ''));

/** Kênh có nguồn đơn chưa (cửa hàng nối theo kênh, hoặc shop của kênh đã nối nguồn đơn). Không giải mã khóa. */
export async function hasChannelSource(db: D1Database, channel: string): Promise<boolean> {
  if (await db.prepare('SELECT 1 FROM channel_source WHERE channel = ?').bind(channel).first()) return true;
  return (await shopRefs(db)).some((s) => s.kenh === KENH_OF[channel] && s.pos);
}

/**
 * Các cửa hàng Pancake phải đọc cho một kênh: theo nguồn đơn đã nối của các shop kênh đó (sổ shop).
 * Chưa shop nào nối thì dùng cửa hàng nối theo kênh như trước (channel_source), đơn không gắn shop.
 */
export async function channelSources(db: D1Database, secret: string | undefined, channel: string): Promise<PosSource[]> {
  const shops = (await shopRefs(db)).filter((s) => s.kenh === KENH_OF[channel] && s.pos);
  const out: PosSource[] = [];
  for (const store of [...new Set(shops.map((s) => s.pos!.store))]) {
    const mine = shops.filter((s) => s.pos!.store === store);
    out.push({
      store,
      apiKey: await storeApiKey(db, store, secret),
      names: {},
      shopOf: (acc) => {
        const s = mine.find((x) => x.pos!.acc && x.pos!.acc === acc) ?? mine.find((x) => !x.pos!.acc);
        return s ? { id: s.id, ten: shopName(s) } : undefined;
      },
    });
  }
  if (out.length) return out;
  const src = await db
    .prepare('SELECT shop_id, api_key, shop_names FROM channel_source WHERE channel = ?')
    .bind(channel)
    .first<{ shop_id: string; api_key: string; shop_names: string | null }>();
  if (!src) return [];
  let names: Record<string, string> = {};
  try {
    if (src.shop_names) names = JSON.parse(src.shop_names) as Record<string, string>;
  } catch {
    /* bỏ qua tên shop hỏng */
  }
  return [{ store: src.shop_id, apiKey: await openKey(src.api_key, secret), names, shopOf: () => undefined }];
}
