import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv } from '../env';
import { pack, unpack } from '../lib/pack';
import { adsCaps, adsPlans } from '../lib/adsCap';
import { saveAdsVideo } from '../lib/adsVideo';
import { cleanKeepAccounts, keepAccountRows, keepOldDays, mergeKenhFbPages } from '../lib/adsFbKeep';
import { badRequest, ok, unauthorized } from '../lib/http';
import { addDays, chuyenNgayCuVaoKho } from '../lib/khoThang';
import { CHANNELS, saveChannelDays, type Channel, type ChannelDay } from '../services/channelOut';

/**
 * Nhận số liệu từ VPS (không qua đăng nhập, xác thực bằng khoá riêng INGEST_KEY).
 *  - /ads-live: file "BÁO CÁO DIGITAL MKT 2026 FINAL" (3 tab Ads Việt Anh / Thảo / Duẩn), VPS đọc mỗi sáng 8h.
 */
export const ingestRoutes = new Hono<AppEnv>();
/** Số ngày chi phí quảng cáo Facebook giữ ở khối đang dùng; cũ hơn nằm ở kho tháng (không xóa). */
export const ADS_FB_KEEP_DAYS = 150;

ingestRoutes.use('*', async (c, next) => {
  const key = c.req.header('X-Ingest-Key') ?? '';
  const expected = c.env.INGEST_KEY ?? '';
  if (!expected || key.length !== expected.length) throw unauthorized('Sai khoá');
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) throw unauthorized('Sai khoá');
  await next();
});

ingestRoutes.post('/ads-live', async (c) => {
  const raw = await c.req.text();
  if (raw.length > 3_000_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  const body = JSON.parse(raw) as { tabs?: Record<string, unknown> };
  if (!body.tabs || typeof body.tabs !== 'object') throw badRequest('BAD_DATA', 'Thiếu dữ liệu các tab');
  const data = { at: nowIso(), tabs: body.tabs };
  await c.env.DB.prepare(
    `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?1, ?2, 0, ?3, NULL), (?4, ?2, 0, ?3, NULL)
     ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 0, updated_at = excluded.updated_at, updated_by = NULL`,
  )
    // Bản chụp cuối mỗi tháng `ads_live@YYYY-MM`: sang năm file Sheet đổi sang năm mới thì số năm cũ vẫn còn (chị Hoa 19/12/2026).
    .bind('ads_live', await pack(JSON.stringify(data)), data.at, `ads_live@${data.at.slice(0, 7)}`)
    .run();
  return ok(c, { ok: true, at: data.at });
});

/** Số liệu ngày: chi phí/tin nhắn từ Facebook + đơn/doanh số từ Pancake (theo Nguồn đơn). VPS đẩy mỗi sáng. */
ingestRoutes.post('/ads-fb', async (c) => {
  const raw = await c.req.text();
  if (raw.length > 12_000_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  const body = JSON.parse(raw) as { days?: Record<string, unknown>; billing?: unknown[]; camp_page?: Record<string, string>; acc_info?: unknown[]; keep_accounts?: unknown };
  if (!body.days || typeof body.days !== 'object') throw badRequest('BAD_DATA', 'Thiếu dữ liệu các ngày');
  // VPS không đọc được một tài khoản (Facebook thiếu quyền): giữ số cũ của tài khoản đó trên web, không để mất số các tháng trước.
  // VPS chỉ gửi ~75 ngày gần nhất: giữ các ngày cũ hơn đã có trên web, không để tháng cũ mất mấy ngày đầu (19/12/2026).
  const keep = cleanKeepAccounts(body.keep_accounts);
  try {
    const prevRow = await c.env.DB.prepare("SELECT data FROM hub_blobs WHERE key = 'ads_fb'").first<{ data: string }>();
    const prev = prevRow ? (JSON.parse(await unpack(prevRow.data)) as { days?: Parameters<typeof keepAccountRows>[0] }) : null;
    if (keep.length) keepAccountRows(prev?.days, body.days as Parameters<typeof keepAccountRows>[1], keep);
    keepOldDays(prev?.days, body.days as Parameters<typeof keepOldDays>[1]);
  } catch {
    /* đọc số cũ lỗi thì vẫn lưu số mới như bình thường */
  }
  // Cả năm dồn một dòng sẽ vượt ~2 MB của D1 (khoảng 7/2027): ngày cũ hơn 150 ngày chuyển sang kho tháng ads_fb@YYYY-MM.
  const newest = Object.keys(body.days).sort().pop();
  if (newest) await chuyenNgayCuVaoKho(c.env.DB, 'ads_fb', body.days, addDays(newest, -ADS_FB_KEEP_DAYS)).catch(() => 0); // lỗi kho thì ngày cũ vẫn nằm ở khối đang dùng
  const data = {
    at: nowIso(),
    days: body.days,
    billing: Array.isArray(body.billing) ? body.billing.slice(0, 5000) : [],
    camp_page: body.camp_page && typeof body.camp_page === 'object' ? body.camp_page : {},
    acc_info: Array.isArray(body.acc_info) ? body.acc_info.slice(0, 50) : [],
  };
  await c.env.DB.prepare(
    `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES ('ads_fb', ?, 0, ?, NULL)
     ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 0, updated_at = excluded.updated_at, updated_by = NULL`,
  )
    .bind(await pack(JSON.stringify(data)), data.at)
    .run();
  // Trả kèm trần quảng cáo và mục tiêu tháng để báo cáo trên máy chủ dùng đúng số nhập trên web. Đọc lỗi thì bỏ qua, số vẫn đã lưu.
  let adsCap: ReturnType<typeof adsCaps> | undefined;
  let adsPlan: ReturnType<typeof adsPlans> | undefined;
  try {
    const row = await c.env.DB.prepare("SELECT data FROM hub_state WHERE id = 'main'").first<{ data: string }>();
    const main = (row ? JSON.parse(await unpack(row.data)) : {}) as { adsPlan?: unknown; adsTargets?: unknown; qcTran?: unknown };
    adsCap = adsCaps(main.adsPlan, main.qcTran);
    adsPlan = adsPlans(main.adsPlan, main.adsTargets);
  } catch {
    adsCap = undefined;
    adsPlan = undefined;
  }
  return ok(c, { ok: true, at: data.at, adsCap, adsPlan });
});

/**
 * Số quảng cáo theo từng video (chi phí + đơn theo mã quảng cáo, kèm video và ảnh đại diện), 7 ngày gần nhất.
 * VPS (ads-video.py) đẩy mỗi sáng. Lần lỗi thì giữ số tốt gần nhất và ghi trạng thái lỗi (xem lib/adsVideo.ts).
 */
ingestRoutes.post('/ads-video', async (c) => {
  const raw = await c.req.text();
  if (raw.length > 8_000_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw badRequest('BAD_DATA', 'Dữ liệu không đọc được');
  }
  const data = await saveAdsVideo(c.env.DB, body);
  return ok(c, { ok: true, good: data.status.ok, at: data.at, ads: data.ads.length });
});

/**
 * Tab "Book KOC" của file agency (VPS book-koc.py đọc mỗi sáng, chỉ đọc). Body: { values: string[][] } (cả tab, cột nhận hàng đã bỏ trống ở VPS).
 * Web tự đọc từng dòng ra bảng KOC (hub/src/bookingkoc3.js) nên VPS không cần biết cấu trúc cột.
 */
ingestRoutes.post('/book-koc', async (c) => {
  const raw = await c.req.text();
  if (raw.length > 6_000_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  let body: { values?: unknown };
  try {
    body = JSON.parse(raw) as { values?: unknown };
  } catch {
    throw badRequest('BAD_DATA', 'Dữ liệu không đọc được');
  }
  if (!Array.isArray(body.values) || body.values.length < 3 || body.values.length > 5000) throw badRequest('BAD_DATA', 'Thiếu dòng của tab Book KOC');
  const data = { at: nowIso(), values: body.values };
  await c.env.DB.prepare(
    `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?1, ?2, 0, ?3, NULL), (?4, ?2, 0, ?3, NULL)
     ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 0, updated_at = excluded.updated_at, updated_by = NULL`,
  )
    // Bản chụp cuối mỗi tháng `book_koc@YYYY-MM`: sang năm file Sheet đổi sang năm mới thì số năm cũ vẫn còn (chị Hoa 19/12/2026).
    .bind('book_koc', await pack(JSON.stringify(data)), data.at, `book_koc@${data.at.slice(0, 7)}`)
    .run();
  return ok(c, { ok: true, at: data.at, rows: body.values.length });
});

/**
 * Số liệu Fanpage cho trang Quản lý kênh: lượt xem, tương tác, theo dõi theo ngày + bài gần đây kèm số từng bài,
 * của mọi page đã nối với tài khoản Facebook trên VPS. VPS (kenh-fb.py) đẩy mỗi sáng.
 * Body: { metrics: string[], pages: { [pageId]: { name, days: { "YYYY-MM-DD": number[] }, posts: unknown[] } } }
 */
ingestRoutes.post('/kenh-fb', async (c) => {
  const raw = await c.req.text();
  if (raw.length > 6_000_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  const body = JSON.parse(raw) as { pages?: Record<string, unknown>; metrics?: unknown };
  if (!body.pages || typeof body.pages !== 'object' || Array.isArray(body.pages)) throw badRequest('BAD_DATA', 'Thiếu danh sách page');
  if (Object.keys(body.pages).length > 100) throw badRequest('BAD_DATA', 'Quá nhiều page');
  // Chị Hoa 19/12/2026: không xóa số cũ. VPS gửi 89 ngày gần nhất: gộp với số đã có, ngày cũ và page cũ giữ nguyên.
  try {
    const prevRow = await c.env.DB.prepare("SELECT data FROM hub_blobs WHERE key = 'kenh_fb'").first<{ data: string }>();
    const prev = prevRow ? (JSON.parse(await unpack(prevRow.data)) as { pages?: Record<string, unknown> }) : null;
    mergeKenhFbPages(prev?.pages, body.pages as Record<string, unknown>);
  } catch {
    /* đọc số cũ lỗi thì vẫn lưu số mới */
  }
  const data = { at: nowIso(), metrics: Array.isArray(body.metrics) ? body.metrics.slice(0, 20) : [], pages: body.pages };
  await c.env.DB.prepare(
    `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES ('kenh_fb', ?, 0, ?, NULL)
     ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 0, updated_at = excluded.updated_at, updated_by = NULL`,
  )
    .bind(await pack(JSON.stringify(data)), data.at)
    .run();
  return ok(c, { ok: true, at: data.at });
});

/**
 * Số hàng lẻ bán qua sàn mỗi ngày (tab "Hàng lẻ theo ngày" của Sheet kế toán kho TikTok / Shopee).
 * Body: { channel: 'TIKTOK' | 'SHOPEE', days: [{ day: 'YYYY-MM-DD', orders?, lines: [{ label, qty }] }] }
 */
ingestRoutes.post('/channel-out', async (c) => {
  const raw = await c.req.text();
  if (raw.length > 2_000_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  const body = JSON.parse(raw) as { channel?: string; days?: ChannelDay[] };
  if (!body.channel || !(CHANNELS as readonly string[]).includes(body.channel)) {
    throw badRequest('BAD_CHANNEL', 'Kênh không đúng');
  }
  if (!Array.isArray(body.days) || body.days.length === 0 || body.days.length > 120) {
    throw badRequest('BAD_DATA', 'Thiếu danh sách ngày');
  }
  for (const d of body.days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.day))) throw badRequest('BAD_DATE', 'Ngày không đúng');
  }
  return ok(c, await saveChannelDays(c.env.DB, body.channel as Channel, body.days, 'INGEST'));
});
