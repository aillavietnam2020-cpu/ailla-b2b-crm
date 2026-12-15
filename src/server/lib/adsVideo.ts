/**
 * Số quảng cáo theo từng video (Digital › Video đang ra đơn).
 * VPS đẩy mỗi sáng. Lần nào đọc Facebook thiếu hoặc lỗi thì GIỮ lần tốt gần nhất, chỉ ghi lại trạng thái lỗi
 * để trang báo rõ "đang dùng số cũ", không để trống và không hiện số sai.
 */
import { nowIso } from '@shared/datetime';
import { pack, unpack } from './pack';

export interface AdsVideoAd {
  ad_id: string;
  ad: string;
  camp_id: string;
  camp: string;
  acc: string;
  video_id: string;
  story: string;
  thumb: string;
  spend: number;
  orders: number;
}
export interface AdsVideoBody {
  since?: string;
  until?: string;
  ads?: unknown;
  ok?: unknown;
  errors?: unknown;
  orders_total?: unknown;
  no_order_spend?: unknown;
}
export interface AdsVideoBlob {
  /** Lúc lấy tốt gần nhất. */
  at: string;
  since: string;
  until: string;
  ads: AdsVideoAd[];
  orders_total: number;
  no_order_spend: number;
  /** Lần thử gần nhất (kể cả lỗi). */
  status: { at: string; ok: boolean; errors: string[] };
}

const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const s = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function cleanAds(raw: unknown): AdsVideoAd[] {
  if (!Array.isArray(raw)) return [];
  const out: AdsVideoAd[] = [];
  for (const r of raw.slice(0, 3000)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const ad_id = s(o.ad_id, 40);
    if (!ad_id) continue;
    out.push({
      ad_id, ad: s(o.ad, 200), camp_id: s(o.camp_id, 40), camp: s(o.camp, 300), acc: s(o.acc, 80),
      video_id: s(o.video_id, 40), story: s(o.story, 80), thumb: s(o.thumb, 60_000),
      spend: Math.max(0, n(o.spend)), orders: Math.max(0, Math.round(n(o.orders))),
    });
  }
  return out;
}

export function mergeAdsVideo(prev: AdsVideoBlob | null, body: AdsVideoBody, now: string): AdsVideoBlob {
  const errors = Array.isArray(body.errors) ? body.errors.slice(0, 20).map((e) => s(e, 200)) : [];
  const ads = cleanAds(body.ads);
  const since = DATE.test(String(body.since)) ? String(body.since) : '';
  const until = DATE.test(String(body.until)) ? String(body.until) : '';
  // Lần tốt: máy báo ok, có dữ liệu, có khoảng ngày, và không có quảng cáo nào bị bỏ vì lỗi.
  const good = body.ok === true && ads.length > 0 && !!since && !!until && ads.some((a) => a.orders > 0);
  if (good) {
    return {
      at: now, since, until, ads,
      orders_total: Math.max(0, Math.round(n(body.orders_total))),
      no_order_spend: Math.max(0, n(body.no_order_spend)),
      status: { at: now, ok: true, errors },
    };
  }
  const base: AdsVideoBlob = prev ?? { at: '', since: '', until: '', ads: [], orders_total: 0, no_order_spend: 0, status: { at: now, ok: false, errors: [] } };
  return { ...base, status: { at: now, ok: false, errors: errors.length ? errors : ['Lần lấy này không đủ số liệu, đang dùng số lần trước'] } };
}

/** Ghi vào hub_blobs: dùng chung cho VPS đẩy mỗi sáng và CEO nạp file. */
export async function saveAdsVideo(db: D1Database, body: AdsVideoBody) {
  const row = await db.prepare("SELECT data FROM hub_blobs WHERE key = 'ads_video'").first<{ data: string }>();
  let prev: AdsVideoBlob | null = null;
  try {
    prev = row ? (JSON.parse(await unpack(row.data)) as AdsVideoBlob) : null;
  } catch {
    prev = null;
  }
  const data = mergeAdsVideo(prev, body, nowIso());
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES ('ads_video', ?, 0, ?, NULL)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 0, updated_at = excluded.updated_at, updated_by = NULL`,
    )
    .bind(await pack(JSON.stringify(data)), data.status.at)
    .run();
  return data;
}
