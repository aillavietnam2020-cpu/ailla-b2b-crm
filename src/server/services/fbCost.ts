import { fetchShippedLines, loadSource, openKey, parseUtc, type FetchFn } from './poscake';
import { pack, unpack } from '../lib/pack';
import { luuThang, themNgayTuKho } from '../lib/khoThang';

/**
 * Tiền đơn Facebook đã gửi hàng theo ngày (cửa hàng Poscake nối cho kênh FACEBOOK), để web tự tính giá vốn và ship Facebook mỗi sáng
 * (chị Hoa duyệt 06/11/2026, thay bản nạp tay fb_cost_days từ Sheet Pancake cũ chỉ có tới 21/10).
 * Mỗi đơn: tiền hàng sau giảm giá, phí trả hãng vận chuyển (partner_fee; shipping_fee trên đơn là ship thu của khách, thường 0).
 * Giá vốn do trang tính: số lượng từng dòng đơn (channel_order_lines FACEBOOK) × giá thành trên web; mã chưa có giá thành thì để trống.
 * Lưu ở hub_blobs 'fb_money': { at, d: { ngày: [số đơn, tiền hàng, ship] }, o: { mã đơn: [ngày gửi, tiền hàng, ship, mã vận đơn, ngày tạo] } }.
 * Mã vận đơn + ngày tạo (thêm 18/11/2026) để đối soát tiền về SPX/Best theo tháng tạo đơn mà không cần nạp lại file đơn FB.
 */
export const FB_MONEY_KEY = 'fb_money';
const KEEP_DAYS = 160;

export interface FbMoney {
  at: string;
  d: Record<string, [number, number, number]>;
  o: Record<string, [string, number, number, string?, string?]>;
}

/** `tu` (YYYY-MM-DD): thêm số các tháng cũ trong kho lưu trữ từ ngày đó (chỉ để xem, đồng bộ hằng ngày không truyền). */
export async function loadFbMoney(db: D1Database, tu = ''): Promise<FbMoney> {
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(FB_MONEY_KEY).first<{ data: string }>();
  let v: FbMoney = { at: '', d: {}, o: {} };
  try {
    const p = row ? (JSON.parse(await unpack(row.data)) as FbMoney) : null;
    if (p && p.d && p.o) v = p;
  } catch {
    /* hỏng thì dựng lại */
  }
  if (tu) {
    const { khos } = await themNgayTuKho(db, FB_MONEY_KEY, v.d, tu);
    for (const k of khos as Array<{ d?: FbMoney['d']; o?: FbMoney['o'] }>) {
      for (const [d, x] of Object.entries(k.d ?? {})) if (!(d in v.d)) v.d[d] = x;
      for (const [id, x] of Object.entries(k.o ?? {})) if (!(id in v.o)) v.o[id] = x;
    }
  }
  return v;
}

const money = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

/** Kéo tiền đơn Facebook đã gửi hàng của các ngày, gộp vào blob (giữ ngày cũ; quá KEEP_DAYS ngày thì chuyển sang kho tháng). */
export async function syncFbMoney(db: D1Database, secret: string | undefined, days: string[], fetchFn: FetchFn) {
  const src = await loadSource(db, 'FACEBOOK');
  if (!src) throw new Error('Chưa nối Poscake cho kênh Facebook');
  const key = await openKey(src.api_key, secret);
  const cur = await loadFbMoney(db);
  const out: Array<{ day: string; orders: number; error?: string }> = [];
  for (const day of days) {
    try {
      const o: Record<string, [string, number, number, string?, string?]> = {};
      await fetchShippedLines(fetchFn, 'FACEBOOK', src.shop_id, key, day, {}, (id, x) => {
        const ins = parseUtc(x.inserted_at);
        const created = ins === null ? '' : new Date(ins + 7 * 3_600_000).toISOString().slice(0, 10);
        o[id] = [day, money(x.total_price_after_sub_discount ?? x.total_price), money(x.partner_fee), String(x.partner?.extend_code ?? '').trim(), created];
      });
      for (const [id, v] of Object.entries(cur.o)) if (v[0] === day) delete cur.o[id];
      Object.assign(cur.o, o);
      const vals = Object.values(o);
      cur.d[day] = [vals.length, vals.reduce((a, v) => a + v[1], 0), vals.reduce((a, v) => a + v[2], 0)];
      out.push({ day, orders: vals.length });
    } catch (e) {
      out.push({ day, orders: 0, error: e instanceof Error ? e.message : 'lỗi' });
    }
  }
  // Chị Hoa 19/12/2026: không xóa số cũ. Ngày quá KEEP_DAYS chuyển sang kho tháng fb_money@YYYY-MM (theo ngày gửi), không bỏ.
  const cut = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const byMonth: Record<string, { d: FbMoney['d']; o: FbMoney['o'] }> = {};
  for (const [id, v] of Object.entries(cur.o)) if (v[0] < cut) (byMonth[v[0].slice(0, 7)] ??= { d: {}, o: {} }).o[id] = v;
  for (const [d, v] of Object.entries(cur.d)) if (d < cut) (byMonth[d.slice(0, 7)] ??= { d: {}, o: {} }).d[d] = v;
  for (const [m, add] of Object.entries(byMonth)) {
    try {
      await luuThang<{ d: FbMoney['d']; o: FbMoney['o'] }>(db, FB_MONEY_KEY, m, (old) => ({ d: { ...(old.d ?? {}), ...add.d }, o: { ...(old.o ?? {}), ...add.o } }));
    } catch {
      continue; // kho tháng lỗi thì giữ nguyên ở khối đang dùng
    }
    for (const id of Object.keys(add.o)) delete cur.o[id];
    for (const d of Object.keys(add.d)) delete cur.d[d];
  }
  cur.at = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, NULL)
       ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    )
    .bind(FB_MONEY_KEY, await pack(JSON.stringify(cur)), cur.at)
    .run();
  return out;
}
