/**
 * Khuyến mại Kênh phân phối (chị Hoa duyệt bản mẫu 06/12/2026): danh sách chương trình kèm số theo dõi.
 * Số đơn / quà: đơn đã xuất kho có orders.promotion_code = id chương trình.
 * Doanh thu, tái mua, khách mới, giá trị đơn trung bình: của khách thuộc cấp được hưởng, trong lúc chạy,
 * so với cùng số ngày ngay trước khi chạy. Doanh thu theo ngày kho xuất (B2B_SHIP_DAY). Chỉ đọc.
 * 07/12 (đợt 3): mỗi chương trình thuộc đúng một kênh (channel 'pp' | 'oem'). Kênh phân phối áp theo cấp khách (tier_ids),
 * Kênh OEM áp cho mọi khách OEM hoặc từng khách chọn (customer_ids).
 */
import { vnDate } from '@shared/datetime';
import { daysBetween } from '@shared/kpp';
import { B2B_SHIP_DAY, B2B_SHIPPED } from '../lib/b2bShip';

const OEM_CUSTOMER = "(c.price_mode = 'CUSTOM' AND c.tier_id IS NULL)";
const REV = '(o.subtotal - COALESCE(o.discount_amount, 0))';
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export const PROMO_KINDS = ['QTY', 'ORDER_VALUE', 'GIFT', 'SAME_PRICE', 'VOUCHER'] as const;
export type PromoKind = (typeof PROMO_KINDS)[number];

export interface PromoRow {
  id: string;
  name: string;
  kind: PromoKind;
  config_json: string;
  tier_ids: string;
  valid_from: string;
  valid_to: string;
  per_customer_limit: number | null;
  gift_budget: number | null;
  status: 'ACTIVE' | 'OFF';
  created_at: string;
  channel: 'pp' | 'oem';
  customer_ids: string;
}

const parse = <T>(s: string, d: T): T => {
  try {
    return JSON.parse(s) as T;
  } catch {
    return d;
  }
};

export function promoOut(p: PromoRow, today = vnDate()) {
  return {
    id: p.id,
    name: p.name,
    kind: p.kind,
    config: parse<Record<string, unknown>>(p.config_json, {}),
    tier_ids: parse<string[]>(p.tier_ids, []),
    channel: p.channel === 'oem' ? ('oem' as const) : ('pp' as const),
    customer_ids: parse<string[]>(p.customer_ids ?? '[]', []),
    valid_from: p.valid_from,
    valid_to: p.valid_to,
    per_customer_limit: p.per_customer_limit,
    gift_budget: p.gift_budget,
    status: p.status,
    state: p.status === 'OFF' ? 'OFF' : today < p.valid_from ? 'WAIT' : today > p.valid_to ? 'END' : 'RUN',
  };
}

interface O {
  id: string;
  customer_id: string;
  tier_id: string | null;
  is_oem: number;
  day: string;
  rev: number;
  code: string | null;
}

export async function promoList(db: D1Database, owner: string | null) {
  const today = vnDate();
  const ps = (
    await db.prepare('SELECT * FROM kpp_promotions WHERE deleted_at IS NULL ORDER BY valid_from DESC, created_at DESC').all<PromoRow>()
  ).results ?? [];
  if (!ps.length) return { items: [] };
  const win = ps.map((p) => {
    const from = p.valid_from;
    const to = p.valid_to < today ? p.valid_to : today;
    const L = from <= to ? daysBetween(from, to) + 1 : 0;
    return { from, to, L, prevFrom: addDays(from, -L), prevTo: addDays(from, -1), prev2From: addDays(from, -2 * L) };
  });
  const started = win.filter((w) => w.L > 0);
  const ownerSql = owner ? 'AND c.owner_id = ?' : '';
  const op = owner ? [owner] : [];
  const loadFrom = started.length ? started.map((w) => w.prev2From).sort()[0] : today;
  const ids = ps.map((p) => p.id);
  const qs = ids.map(() => '?').join(',');
  const GIFT_Q = 'CASE WHEN oi.is_gift = 1 THEN oi.qty ELSE COALESCE(oi.gift_qty, 0) END';
  const [ordR, firstR, giftR, pendR] = await Promise.all([
    db
      .prepare(
        `SELECT o.id, o.customer_id, c.tier_id, ${OEM_CUSTOMER} AS is_oem, ${B2B_SHIP_DAY} AS day, ${REV} AS rev, o.promotion_code AS code
         FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND ${B2B_SHIPPED}
           AND (${B2B_SHIP_DAY} >= ? OR o.promotion_code IN (${qs})) ${ownerSql}`,
      )
      .bind(loadFrom, ...ids, ...op)
      .all<O>(),
    db
      .prepare(
        `SELECT o.customer_id, MIN(${B2B_SHIP_DAY}) AS first_day FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND ${B2B_SHIPPED} ${ownerSql}
         GROUP BY o.customer_id`,
      )
      .bind(...op)
      .all<{ customer_id: string; first_day: string }>(),
    db
      .prepare(
        `SELECT o.promotion_code AS code, SUM(${GIFT_Q}) AS q,
                SUM((${GIFT_Q}) * COALESCE(NULLIF(oi.base_price, 0),
                  (SELECT pp.amount FROM product_prices pp WHERE pp.product_id = oi.product_id AND pp.tier_id = oi.tier_id_snapshot
                     AND pp.status = 'ACTIVE' ORDER BY pp.valid_from DESC LIMIT 1), 0)) AS v
         FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND ${B2B_SHIPPED} AND o.promotion_code IN (${qs}) ${ownerSql}
         GROUP BY o.promotion_code`,
      )
      .bind(...ids, ...op)
      .all<{ code: string; q: number; v: number }>(),
    db
      .prepare(
        `SELECT o.promotion_code AS code, COUNT(*) AS n FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status <> 'REJECTED' AND NOT (${B2B_SHIPPED}) AND o.delivery_status <> 'HOAN'
           AND o.promotion_code IN (${qs}) ${ownerSql} GROUP BY o.promotion_code`,
      )
      .bind(...ids, ...op)
      .all<{ code: string; n: number }>(),
  ]);
  const orders = ordR.results ?? [];
  const first = new Map((firstR.results ?? []).map((r) => [r.customer_id, r.first_day]));
  const gifts = new Map((giftR.results ?? []).map((r) => [r.code, r]));
  const pend = new Map((pendR.results ?? []).map((r) => [r.code, r.n]));

  const items = ps.map((p, i) => {
    const w = win[i];
    const tiers = parse<string[]>(p.tier_ids, []);
    const custs = parse<string[]>(p.customer_ids ?? '[]', []);
    const oem = p.channel === 'oem';
    // Khách được hưởng: đúng kênh của chương trình; Kênh phân phối theo cấp, Kênh OEM theo khách chọn (rỗng = mọi khách OEM).
    const ok = (o: O) =>
      Boolean(o.is_oem) === oem &&
      (oem ? !custs.length || custs.includes(o.customer_id) : !tiers.length || (o.tier_id != null && tiers.includes(o.tier_id)));
    const inW = (a: string, b: string) => orders.filter((o) => ok(o) && o.day >= a && o.day <= b);
    const stat = (a: string, b: string) => {
      const L = inW(a, b);
      const rev = L.reduce((s, o) => s + (Number(o.rev) || 0), 0);
      return { rev, n: L.length, aov: L.length ? rev / L.length : null, buyers: new Set(L.map((o) => o.customer_id)) };
    };
    const eligibleCust = new Set(orders.filter(ok).map((o) => o.customer_id));
    const newIn = (a: string, b: string) => [...first].filter(([id, d]) => d >= a && d <= b && eligibleCust.has(id)).length;
    const ret = (prev: Set<string>, cur: Set<string>) => (prev.size ? ([...prev].filter((x) => cur.has(x)).length / prev.size) * 100 : null);
    const mine = orders.filter((o) => o.code === p.id);
    const g = gifts.get(p.id);
    const base = { ...promoOut(p, today), orders: mine.length, orders_pending: pend.get(p.id) ?? 0, gift_qty: Number(g?.q) || 0, gift_value: Math.round(Number(g?.v) || 0) };
    if (!w.L) return { ...base, from: null, to: null, prev_from: null, prev_to: null, stats: null };
    const cur = stat(w.from, w.to);
    const prev = stat(w.prevFrom, w.prevTo);
    const prev2 = stat(w.prev2From, addDays(w.prevFrom, -1));
    return {
      ...base,
      from: w.from,
      to: w.to,
      prev_from: w.prevFrom,
      prev_to: w.prevTo,
      stats: {
        orders_all: cur.n,
        revenue: cur.rev,
        prev_revenue: prev.rev,
        returning: ret(prev.buyers, cur.buyers),
        prev_returning: ret(prev2.buyers, prev.buyers),
        new_customers: newIn(w.from, w.to),
        prev_new_customers: newIn(w.prevFrom, w.prevTo),
        aov: cur.aov,
        prev_aov: prev.aov,
      },
    };
  });
  return { items };
}
