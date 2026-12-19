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
}
/** [mã quảng cáo, chi phí trước thuế, số đơn, doanh thu đơn chưa hủy] */
export type AdsVideoRow = [string, number, number, number];
export interface AdsVideoBody {
  since?: string;
  until?: string;
  ads?: unknown;
  days?: unknown;
  ok?: unknown;
  errors?: unknown;
  orders_total?: unknown;
}
export interface AdsVideoBlob {
  /** Lúc lấy tốt gần nhất. */
  at: string;
  since: string;
  until: string;
  ads: AdsVideoAd[];
  /** Số từng ngày: ngày (YYYY-MM-DD) → các dòng quảng cáo. Giữ tối đa 120 ngày. */
  days: Record<string, AdsVideoRow[]>;
  orders_total: number;
  /** Lần thử gần nhất (kể cả lỗi). */
  status: { at: string; ok: boolean; errors: string[] };
  /** Ngày vừa rời khỏi 120 ngày: lưu sang kho theo tháng (ads_video@YYYY-MM), không ghi vào blob chính. */
  archive?: { days: Record<string, AdsVideoRow[]>; ads: AdsVideoAd[] };
}

const KEEP_DAYS = 120;
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const s = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function cleanAds(raw: unknown): AdsVideoAd[] {
  if (!Array.isArray(raw)) return [];
  const out: AdsVideoAd[] = [];
  for (const r of raw.slice(0, 5000)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const ad_id = s(o.ad_id, 40);
    if (!ad_id) continue;
    out.push({
      ad_id, ad: s(o.ad, 200), camp_id: s(o.camp_id, 40), camp: s(o.camp, 300), acc: s(o.acc, 80),
      video_id: s(o.video_id, 40), story: s(o.story, 80), thumb: s(o.thumb, 60_000),
    });
  }
  return out;
}

function cleanDays(raw: unknown): Record<string, AdsVideoRow[]> {
  const out: Record<string, AdsVideoRow[]> = {};
  if (!raw || typeof raw !== 'object') return out;
  let total = 0;
  for (const [d, rows] of Object.entries(raw as Record<string, unknown>)) {
    if (!DATE.test(d) || !Array.isArray(rows)) continue;
    const list: AdsVideoRow[] = [];
    for (const r of rows) {
      if (!Array.isArray(r) || typeof r[0] !== 'string' || total >= 60_000) continue;
      list.push([r[0].slice(0, 40), Math.max(0, n(r[1])), Math.max(0, Math.round(n(r[2]))), Math.max(0, n(r[3]))]);
      total += 1;
    }
    out[d] = list;
  }
  return out;
}

function emptyBlob(now: string): AdsVideoBlob {
  return { at: '', since: '', until: '', ads: [], days: {}, orders_total: 0, status: { at: now, ok: false, errors: [] } };
}

export function mergeAdsVideo(prev: AdsVideoBlob | null, body: AdsVideoBody, now: string): AdsVideoBlob {
  const errors = Array.isArray(body.errors) ? body.errors.slice(0, 20).map((e) => s(e, 200)) : [];
  const ads = cleanAds(body.ads);
  const days = cleanDays(body.days);
  const since = DATE.test(String(body.since)) ? String(body.since) : '';
  const until = DATE.test(String(body.until)) ? String(body.until) : '';
  // Lần tốt: máy báo ok, có dữ liệu từng ngày, có khoảng ngày, và có ít nhất một đơn.
  const hasOrders = Object.values(days).some((rows) => rows.some((r) => r[2] > 0));
  const good = body.ok === true && ads.length > 0 && !!since && !!until && hasOrders;
  const base: AdsVideoBlob = prev && prev.days ? prev : { ...emptyBlob(now), ...(prev ?? {}), days: {} };
  if (good) {
    const merged: Record<string, AdsVideoRow[]> = { ...base.days, ...days };
    const dates = Object.keys(merged).sort();
    const cut = dates.length ? dates[dates.length - 1] : '';
    const keepFrom = cut ? new Date(new Date(cut).getTime() - KEEP_DAYS * 864e5).toISOString().slice(0, 10) : '';
    // Chị Hoa 19/12/2026: không xóa số cũ. Ngày quá 120 ngày chuyển sang kho lưu theo tháng (archive), không bỏ đi.
    const archive: Record<string, AdsVideoRow[]> = {};
    for (const d of dates) if (d < keepFrom) { archive[d] = merged[d]; delete merged[d]; }
    const allAds = new Map<string, AdsVideoAd>();
    const used = new Set<string>();
    for (const rows of Object.values(merged)) for (const r of rows) used.add(r[0]);
    const old = new Map((base.ads ?? []).map((a) => [a.ad_id, a]));
    const byId = new Map<string, AdsVideoAd>();
    for (const a of [...(base.ads ?? []), ...ads]) {
      const prevAd = old.get(a.ad_id);
      byId.set(a.ad_id, { ...a, thumb: a.thumb || prevAd?.thumb || '' });
    }
    for (const [k, a] of byId) allAds.set(k, a);
    return {
      at: now, since: Object.keys(merged).sort()[0] ?? since, until: Object.keys(merged).sort().pop() ?? until,
      ads: [...byId.values()].filter((a) => used.has(a.ad_id)), days: merged,
      orders_total: Math.max(0, Math.round(n(body.orders_total))),
      status: { at: now, ok: true, errors },
      archive: Object.keys(archive).length ? { days: archive, ads: [...allAds.values()].filter((a) => Object.values(archive).some((rows) => rows.some((r) => r[0] === a.ad_id))).map((a) => ({ ...a, thumb: '' })) } : undefined,
    };
  }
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
  const arch = data.archive;
  delete data.archive;
  if (arch) await archiveMonths(db, 'ads_video', arch.days, arch.ads);
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES ('ads_video', ?, 0, ?, NULL)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 0, updated_at = excluded.updated_at, updated_by = NULL`,
    )
    .bind(await pack(JSON.stringify(data)), data.status.at)
    .run();
  return data;
}

/** Kho lưu trữ theo tháng (chị Hoa 19/12/2026: dữ liệu web lưu năm này qua năm khác, không xóa).
 *  Mỗi tháng một dòng hub_blobs key `<key>@YYYY-MM`, gộp thêm vào số đã có, không bao giờ xóa. */
export async function archiveMonths(db: D1Database, key: string, days: Record<string, unknown>, ads: AdsVideoAd[] = []) {
  const byMonth: Record<string, Record<string, unknown>> = {};
  for (const [d, v] of Object.entries(days)) (byMonth[d.slice(0, 7)] ??= {})[d] = v;
  for (const [m, md] of Object.entries(byMonth)) {
    const k = `${key}@${m}`;
    const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(k).first<{ data: string }>();
    let old: { days?: Record<string, unknown>; ads?: AdsVideoAd[] } = {};
    try {
      old = row ? JSON.parse(await unpack(row.data)) : {};
    } catch {
      old = {};
    }
    const ids = new Set(Object.values(md).flatMap((rows) => (Array.isArray(rows) ? rows.map((r) => (Array.isArray(r) ? r[0] : '')) : [])));
    const adMap = new Map((old.ads ?? []).map((a) => [a.ad_id, a]));
    for (const a of ads) if (ids.has(a.ad_id)) adMap.set(a.ad_id, a);
    const data = { at: nowIso(), days: { ...(old.days ?? {}), ...md }, ads: [...adMap.values()] };
    await db
      .prepare(
        `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 0, ?, NULL)
         ON CONFLICT (key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
      )
      .bind(k, await pack(JSON.stringify(data)), data.at)
      .run();
  }
}
