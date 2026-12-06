/**
 * Dashboard quản trị Kênh phân phối & Kênh OEM (chị Hoa duyệt bản mẫu 06/12/2026, thay báo cáo vòng tròn 05/12):
 * ô số so kỳ trước, mục tiêu tháng, công nợ, doanh số 8 tuần, nhóm sản phẩm, 15 chỉ số KPI cho cả công ty và từng sale.
 * Doanh số tính theo NGÀY KHO XUẤT (B2B_SHIPPED / B2B_SHIP_DAY), đơn chưa xuất chưa tính.
 * channel: 'pp' khách Kênh phân phối, 'oem' khách Kênh OEM (chỉ dùng giá riêng, không có cấp), 'all' cả hai. Chỉ đọc, không ghi gì.
 */
import { vnDate } from '@shared/datetime';
import { daysBetween } from '@shared/kpp';
import { B2B_SHIP_DAY, B2B_SHIPPED } from '../lib/b2bShip';

import { OEM_CUSTOMER, channelSql, type Channel } from './channel';
export { channelSql, type Channel };
const REV = '(o.subtotal - COALESCE(o.discount_amount, 0))';

export const DEFAULT_THRESHOLDS = {
  returning_pct: 70,
  appt_ontime_pct: 90,
  new_first_per_sale: 3,
  sku_per_order: 4,
  late_max_per_sale: 2,
  speed_days: 1,
  care_per_day: 5,
  quote_to_order_pct: 30,
  debt30_pct: 10,
};
export type Thresholds = typeof DEFAULT_THRESHOLDS;

/** Khóa cài đặt mục tiêu của từng kênh (mỗi kênh mục tiêu riêng, chị Hoa 06/12; Kênh phân phối giữ khóa cũ). */
export const targetKeys = (ch: 'pp' | 'oem') => (ch === 'oem' ? { t: 'kppTargetsOem', th: 'kppThresholdsOem' } : { t: 'kppTargets', th: 'kppThresholds' });

/** Mục tiêu một kênh; 'all' = mục tiêu doanh số hai kênh cộng lại, mức cần đạt lấy của Kênh phân phối. */
export async function loadKppTargets(db: D1Database, channel: Channel = 'pp'): Promise<{ targets: Record<string, number>; thresholds: Thresholds }> {
  const rows = await db
    .prepare("SELECT key, value_json FROM app_settings WHERE key IN ('kppTargets', 'kppThresholds', 'kppTargetsOem', 'kppThresholdsOem')")
    .all<{ key: string; value_json: string }>();
  const m = new Map((rows.results ?? []).map((r) => [r.key, r.value_json]));
  const parse = <T>(k: string, d: T): T => {
    try {
      return m.has(k) ? (JSON.parse(m.get(k)!) as T) : d;
    } catch {
      return d;
    }
  };
  const one = (ch: 'pp' | 'oem') => ({
    targets: parse<Record<string, number>>(targetKeys(ch).t, {}),
    thresholds: { ...DEFAULT_THRESHOLDS, ...parse(targetKeys(ch).th, {}) },
  });
  if (channel !== 'all') return one(channel);
  const pp = one('pp');
  const oem = one('oem');
  const targets: Record<string, number> = { ...pp.targets };
  for (const [k, v] of Object.entries(oem.targets)) targets[k] = (Number(targets[k]) || 0) + (Number(v) || 0);
  return { targets, thresholds: pp.thresholds };
}

const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const daysInMonth = (d: string) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
/** Số ngày làm việc (trừ Chủ nhật) trong [from, to]. */
function workDays(from: string, to: string): number {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (new Date(d + 'T00:00:00Z').getUTCDay() !== 0) n++;
  return Math.max(1, n);
}

interface OrderRow {
  id: string;
  customer_id: string;
  owner_id: string | null;
  tier_id: string | null;
  is_oem: number;
  day: string;
  rev: number;
  n_sku: number;
}
interface CustRow {
  id: string;
  code: string | null;
  name: string;
  owner_id: string | null;
  owner_name: string | null;
  last_order_date: string | null;
  cycle: number;
  stage: string;
  is_oem: number;
}
export interface DrillItem {
  id: string;
  kind: 'customer' | 'lead';
  code: string | null;
  name: string;
  detail: string;
  owner_name: string | null;
}

export async function kppReport(
  db: D1Database,
  opts: { from: string; to: string; owner: string | null; reorderDefault: number; dormantDays: number; dormantDaysOem?: number; channel?: Channel },
) {
  const { from, to, owner } = opts;
  const today = vnDate();
  const len = daysBetween(from, to) + 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(from, -len);
  const prev2From = addDays(prevFrom, -len);
  const weekStart = addDays(to, -55);
  const start = prev2From < weekStart ? prev2From : weekStart;
  const channel: Channel = opts.channel ?? 'pp';
  const CH = channelSql(channel);
  const monthStart = to.slice(0, 8) + '01';
  const loadFrom = start < monthStart ? start : monthStart;
  const ownerSql = owner ? 'AND c.owner_id = ?' : '';
  const op = owner ? [owner] : [];
  const { targets, thresholds } = await loadKppTargets(db, channel);

  const [ordersR, custsR, firstR, pendingR, usersR, awaitR] = await Promise.all([
    db
      .prepare(
        `SELECT o.id, o.customer_id, c.owner_id, c.tier_id, ${OEM_CUSTOMER} AS is_oem, ${B2B_SHIP_DAY} AS day, ${REV} AS rev,
                (SELECT COUNT(DISTINCT i.product_id) FROM order_items i WHERE i.order_id = o.id) AS n_sku
         FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND ${B2B_SHIPPED} AND ${CH}
           AND ${B2B_SHIP_DAY} BETWEEN ? AND ? ${ownerSql}`,
      )
      .bind(loadFrom, to, ...op)
      .all<OrderRow>(),
    db
      .prepare(
        `SELECT c.id, c.code, c.name, c.owner_id, u.display_name AS owner_name, c.last_order_date,
                COALESCE(c.reorder_cycle_days, ?) AS cycle, c.stage, ${OEM_CUSTOMER} AS is_oem
         FROM customers c LEFT JOIN users u ON u.id = c.owner_id
         WHERE c.deleted_at IS NULL AND ${CH} ${ownerSql}`,
      )
      .bind(opts.reorderDefault, ...op)
      .all<CustRow>(),
    db
      .prepare(
        `SELECT o.customer_id, MIN(${B2B_SHIP_DAY}) AS first_day
         FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND ${B2B_SHIPPED} AND ${CH} ${ownerSql}
         GROUP BY o.customer_id`,
      )
      .bind(...op)
      .all<{ customer_id: string; first_day: string }>(),
    db
      .prepare(
        `SELECT c.owner_id, SUM(${REV}) AS rev, COUNT(*) AS n FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND NOT (${B2B_SHIPPED}) AND o.delivery_status <> 'HOAN'
           AND ${CH} ${ownerSql} GROUP BY c.owner_id`,
      )
      .bind(...op)
      .all<{ owner_id: string | null; rev: number; n: number }>(),
    db
      .prepare(
        `SELECT id, display_name, role FROM users WHERE status = 'ACTIVE' AND deleted_at IS NULL AND kind = 'HUMAN'
         AND (role = 'EMPLOYEE' OR id IN (SELECT owner_id FROM customers WHERE deleted_at IS NULL) OR id IN (SELECT owner_id FROM kpp_leads WHERE deleted_at IS NULL))
         ORDER BY display_name`,
      )
      .all<{ id: string; display_name: string; role: string }>(),
    // Đơn sale đã gửi, đang chờ duyệt: chưa tính vào doanh thu dự kiến, chỉ hiện riêng (chị Hoa 07/12).
    db
      .prepare(
        `SELECT c.owner_id, SUM(${REV}) AS rev, COUNT(*) AS n FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'PENDING_APPROVAL' AND ${CH} ${ownerSql} GROUP BY c.owner_id`,
      )
      .bind(...op)
      .all<{ owner_id: string | null; rev: number; n: number }>(),
  ]);
  const orders = ordersR.results ?? [];
  const custs = custsR.results ?? [];
  const custById = new Map(custs.map((c) => [c.id, c]));
  const firstDay = new Map((firstR.results ?? []).map((r) => [r.customer_id, r.first_day]));
  const leadOwnerSql = owner ? 'AND l.owner_id = ?' : '';
  // Khách tiềm năng có cột kênh từ 06/12 (migration 0354).
  const leadChSql = channel === 'all' ? '' : channel === 'oem' ? "AND l.channel = 'oem'" : "AND l.channel = 'pp'";

  // Khách tiềm năng, nhật ký chăm, lịch hẹn, báo giá (chỉ trong kỳ).
  const [leadsR, careR, apptR, quotesR, quoteWeightR, debtR] = await Promise.all([
    db
      .prepare(
        `SELECT l.id, l.owner_id, substr(l.created_at, 1, 10) AS created, l.assigned_at, l.stage,
                (SELECT MIN(k.created_at) FROM kpp_care_logs k WHERE k.lead_id = l.id) AS first_care
         FROM kpp_leads l WHERE l.deleted_at IS NULL AND l.owner_id IS NOT NULL ${leadOwnerSql} ${leadChSql}
           AND (substr(l.created_at, 1, 10) BETWEEN ? AND ? OR substr(l.assigned_at, 1, 10) BETWEEN ? AND ?)`,
      )
      .bind(...op, from, to, from, to)
      .all<{ id: string; owner_id: string; created: string; assigned_at: string | null; stage: string; first_care: string | null }>(),
    db
      .prepare(
        `SELECT user_id, COUNT(*) AS n FROM (
           SELECT user_id, created_at FROM kpp_care_logs UNION ALL SELECT user_id, created_at FROM customer_activities
         ) WHERE substr(created_at, 1, 10) BETWEEN ? AND ? ${owner ? 'AND user_id = ?' : ''} GROUP BY user_id`,
      )
      .bind(from, to, ...op)
      .all<{ user_id: string; n: number }>(),
    // Lịch hẹn tới hạn trong kỳ: lần chăm có ngày hẹn; đúng hạn khi có lần chăm tiếp theo của cùng khách không muộn hơn ngày hẹn.
    db
      .prepare(
        `SELECT a.user_id, a.next_date,
                EXISTS (SELECT 1 FROM kpp_care_logs b WHERE b.lead_id = a.lead_id AND b.created_at > a.created_at AND substr(b.created_at, 1, 10) <= a.next_date) AS on_time
         FROM kpp_care_logs a WHERE a.next_date BETWEEN ? AND ? ${owner ? 'AND a.user_id = ?' : ''}
         UNION ALL
         SELECT a.user_id, a.next_date,
                EXISTS (SELECT 1 FROM customer_activities b WHERE b.customer_id = a.customer_id AND b.created_at > a.created_at AND substr(b.created_at, 1, 10) <= a.next_date) AS on_time
         FROM customer_activities a WHERE a.next_date BETWEEN ? AND ? ${owner ? 'AND a.user_id = ?' : ''}`,
      )
      .bind(from, to < today ? to : today, ...op, from, to < today ? to : today, ...op)
      .all<{ user_id: string; next_date: string; on_time: number }>(),
    db
      .prepare(
        `SELECT q.user_id,
                EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = COALESCE(q.customer_id, (SELECT l.customer_id FROM kpp_leads l WHERE l.id = q.lead_id))
                        AND o.deleted_at IS NULL AND o.approval_status <> 'CANCELLED' AND o.order_date >= substr(q.created_at, 1, 10)) AS won
         FROM kpp_quotes q WHERE q.deleted_at IS NULL AND substr(q.created_at, 1, 10) BETWEEN ? AND ? ${owner ? 'AND q.user_id = ?' : ''}`,
      )
      .bind(from, to, ...op)
      .all<{ user_id: string; won: number }>(),
    db
      .prepare(
        `SELECT l.owner_id, l.stage, (SELECT q.total FROM kpp_quotes q WHERE q.lead_id = l.id AND q.deleted_at IS NULL ORDER BY q.created_at DESC LIMIT 1) AS total
         FROM kpp_leads l WHERE l.deleted_at IS NULL AND l.stage IN ('QUOTED','SAMPLED','NEGOTIATING') ${leadOwnerSql} ${leadChSql}`,
      )
      .bind(...op)
      .all<{ owner_id: string | null; stage: string; total: number | null }>(),
    db
      .prepare(
        `SELECT o.customer_id, c.owner_id, ${B2B_SHIP_DAY} AS day,
                o.total_amount - COALESCE((SELECT SUM(a.amount) FROM payment_allocations a WHERE a.order_id = o.id AND a.reversed_at IS NULL), 0) AS due
         FROM orders o JOIN customers c ON c.id = o.customer_id
         WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND ${B2B_SHIPPED} AND ${CH} ${ownerSql}`,
      )
      .bind(...op)
      .all<{ customer_id: string; owner_id: string | null; day: string; due: number }>(),
  ]);

  // Tiền đã thu trong kỳ (kế toán đã xác nhận), việc đang mở của sale, lần chăm 30 ngày.
  const [paidR, tasksR, care30R] = await Promise.all([
    db
      .prepare(
        `SELECT c.owner_id, SUM(CASE WHEN p.is_adjustment = 1 THEN -p.amount ELSE p.amount END) AS amount
         FROM payments p JOIN customers c ON c.id = p.customer_id
         WHERE p.accounting_status = 'DA_XAC_NHAN' AND substr(p.paid_at, 1, 10) BETWEEN ? AND ? AND ${CH} ${ownerSql}
         GROUP BY c.owner_id`,
      )
      .bind(from, to, ...op)
      .all<{ owner_id: string | null; amount: number }>(),
    db
      .prepare(
        `SELECT assignee_id AS user_id, COUNT(*) AS open, SUM(CASE WHEN substr(due_at, 1, 10) < ? THEN 1 ELSE 0 END) AS overdue
         FROM tasks WHERE status = 'OPEN' ${owner ? 'AND assignee_id = ?' : ''} GROUP BY assignee_id`,
      )
      .bind(today, ...op)
      .all<{ user_id: string; open: number; overdue: number }>(),
    db
      .prepare(
        `SELECT user_id, COUNT(*) AS n FROM (
           SELECT user_id, created_at FROM kpp_care_logs UNION ALL SELECT user_id, created_at FROM customer_activities
         ) WHERE substr(created_at, 1, 10) > ? ${owner ? 'AND user_id = ?' : ''} GROUP BY user_id`,
      )
      .bind(addDays(today, -30), ...op)
      .all<{ user_id: string; n: number }>(),
  ]);
  const paid = paidR.results ?? [];
  const taskBy = new Map((tasksR.results ?? []).map((r) => [r.user_id, r]));
  const care30By = new Map((care30R.results ?? []).map((r) => [r.user_id, r.n]));

  const leads = leadsR.results ?? [];
  const care = careR.results ?? [];
  const appts = apptR.results ?? [];
  const quotes = quotesR.results ?? [];
  const debtAll = (debtR.results ?? []).filter((d) => d.due > 0);
  const cut30 = addDays(today, -30);
  const debts = debtAll.filter((d) => d.day < cut30);

  // Sale thuộc kênh đang xem: có khách của kênh đó, hoặc có doanh số kênh đó.
  // Cả khi xem "Tất cả" cũng lọc vậy: nhân viên không phải sale (kỹ thuật, kế toán…) không hiện (chị Hoa 07/12).
  const chanOwners = new Set<string>([...custs.map((c) => c.owner_id ?? ''), ...orders.map((o) => o.owner_id ?? '')].filter(Boolean));
  const users = (usersR.results ?? []).filter((u) => (!owner || u.id === owner) && (owner || chanOwners.has(u.id)));

  /** Tính bộ số cho một nhóm sale (cả công ty = null). */
  const compute = (ids: Set<string> | null) => {
    const mine = <T extends { owner_id?: string | null; user_id?: string | null }>(r: T) =>
      !ids || ids.has((r.owner_id ?? r.user_id) as string);
    const inP = orders.filter((o) => mine(o) && o.day >= from && o.day <= to);
    const inPrev = orders.filter((o) => mine(o) && o.day >= prevFrom && o.day <= prevTo);
    const inPrev2 = orders.filter((o) => mine(o) && o.day >= prev2From && o.day < prevFrom);
    const revenue = inP.reduce((s, o) => s + o.rev, 0);
    const prevRevenue = inPrev.reduce((s, o) => s + o.rev, 0);
    const buyers = new Set(inP.map((o) => o.customer_id));
    const prevBuyers = new Set(inPrev.map((o) => o.customer_id));
    const returned = [...prevBuyers].filter((id) => buyers.has(id));
    const prev2Buyers = new Set(inPrev2.map((o) => o.customer_id));
    const prevReturned = [...prev2Buyers].filter((id) => prevBuyers.has(id));
    const aov = inP.length ? revenue / inP.length : 0;
    const prevAov = inPrev.length ? prevRevenue / inPrev.length : 0;
    const skuPer = inP.length ? inP.reduce((s, o) => s + o.n_sku, 0) / inP.length : 0;
    const myCusts = custs.filter((c) => mine(c));
    const newFirst = myCusts.filter((c) => {
      const f = firstDay.get(c.id);
      return f && f >= from && f <= to;
    });
    const late: CustRow[] = [];
    const dormant: CustRow[] = [];
    const dueThisMonth: CustRow[] = [];
    for (const c of myCusts) {
      if (!c.last_order_date || c.stage === 'LOST') continue;
      const d = daysBetween(c.last_order_date.slice(0, 10), today);
      if (d > (c.is_oem ? (opts.dormantDaysOem ?? opts.dormantDays) : opts.dormantDays)) dormant.push(c);
      else if (d > c.cycle) late.push(c);
      else {
        const due = addDays(c.last_order_date.slice(0, 10), c.cycle);
        if (due.slice(0, 7) === to.slice(0, 7)) dueThisMonth.push(c);
      }
    }
    const sales = ids ? [...ids] : users.map((u) => u.id);
    const nSales = Math.max(1, ids ? ids.size : users.filter((u) => u.role === 'EMPLOYEE').length || 1);
    const monthTarget = sales.reduce((s, id) => s + (Number(targets[id]) || 0), 0);
    const target = Math.round((monthTarget * len) / daysInMonth(to));
    const mtd = orders.filter((o) => mine(o) && o.day >= monthStart && o.day <= to).reduce((s, o) => s + o.rev, 0);
    const pendRows = (pendingR.results ?? []).filter((r) => mine(r));
    const pending = pendRows.reduce((s, r) => s + (r.rev || 0), 0);
    const pendingN = pendRows.reduce((s, r) => s + (r.n || 0), 0);
    const awRows = (awaitR.results ?? []).filter((r) => mine(r));
    const awaiting = awRows.reduce((s, r) => s + (r.rev || 0), 0);
    const awaitingN = awRows.reduce((s, r) => s + (r.n || 0), 0);
    const quoteW = (quoteWeightR.results ?? [])
      .filter((r) => mine(r))
      .reduce((s, r) => s + (r.total || 0) * (r.stage === 'NEGOTIATING' ? 0.6 : 0.3), 0);
    const forecast = Math.round(mtd + pending + quoteW + dueThisMonth.length * aov * 0.7);
    const myLeads = leads.filter((l) => mine(l));
    const leadsIn = myLeads.filter((l) => l.created >= from && l.created <= to);
    const leadWon = leadsIn.filter((l) => l.stage === 'WON');
    const speeds = myLeads
      .filter((l) => l.assigned_at && l.first_care)
      .map((l) => Math.max(0, (Date.parse(l.first_care!) - Date.parse(l.assigned_at!)) / 864e5));
    const careN = care.filter((r) => mine(r)).reduce((s, r) => s + r.n, 0);
    const days = workDays(from, to < today ? to : today);
    const myAppts = appts.filter((r) => mine(r));
    const apptOk = myAppts.filter((a) => a.on_time).length;
    const myQuotes = quotes.filter((r) => mine(r));
    const debt30 = debts.filter((d) => mine(d)).reduce((s, d) => s + d.due, 0);
    const debtTotal = debtAll.filter((d) => mine(d)).reduce((s, d) => s + d.due, 0);
    const collected = paid.filter((r) => mine(r)).reduce((s, r) => s + (r.amount || 0), 0);
    return {
      collected,
      customers: myCusts.length,
      revenue,
      prevRevenue,
      target,
      monthTarget,
      forecast,
      mtd,
      pending,
      pendingN,
      awaiting,
      awaitingN,
      orders: inP.length,
      prevOrders: inPrev.length,
      buyers: buyers.size,
      prevBuyers: prevBuyers.size,
      returning: prevBuyers.size ? (returned.length / prevBuyers.size) * 100 : null,
      prevReturning: prev2Buyers.size ? (prevReturned.length / prev2Buyers.size) * 100 : null,
      aov,
      prevAov,
      skuPer,
      newFirst: newFirst.length,
      prevNewFirst: custs.filter((c) => mine(c) && (firstDay.get(c.id) ?? '') >= prevFrom && (firstDay.get(c.id) ?? '') <= prevTo).length,
      late: late.length,
      dormant: dormant.length,
      dataIn: leadsIn.length,
      dataWon: leadWon.length,
      speed: speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : null,
      carePerDay: careN / days / (ids ? ids.size : nSales),
      appts: myAppts.length,
      apptOnTime: myAppts.length ? (apptOk / myAppts.length) * 100 : null,
      quotes: myQuotes.length,
      quoteWon: myQuotes.length ? (myQuotes.filter((q) => q.won).length / myQuotes.length) * 100 : null,
      debt30,
      debtTotal,
      debt30Customers: new Set(debts.filter((d) => mine(d)).map((d) => d.customer_id)).size,
      nSales,
      lists: {
        buyers: [...buyers].map((id) => custById.get(id)).filter(Boolean) as CustRow[],
        newFirst,
        late,
        dormant,
        notReturned: [...prevBuyers].filter((id) => !buyers.has(id)).map((id) => custById.get(id)).filter(Boolean) as CustRow[],
        debt30: [...new Set(debts.filter((d) => mine(d)).map((d) => d.customer_id))].map((id) => custById.get(id)).filter(Boolean) as CustRow[],
      },
    };
  };

  const all = compute(owner ? new Set([owner]) : null);
  const t = thresholds;
  const metricsOf = (all: ReturnType<typeof compute>) => [
    { key: 'revenue', label: 'Doanh số đã xuất kho', unit: 'đ', actual: all.revenue, need: all.target, cmp: '>=' as const, drill: 'buyers' },
    { key: 'forecast', label: 'Dự báo doanh số tháng', unit: 'đ', actual: all.forecast, need: all.monthTarget, cmp: '>=' as const },
    { key: 'buyers', label: 'Số khách mua', unit: 'khách', actual: all.buyers, need: all.prevBuyers, cmp: '>=' as const, drill: 'buyers', needNote: 'kỳ trước' },
    { key: 'returning', label: 'Khách cũ quay lại mua', unit: '%', actual: all.returning, need: t.returning_pct, cmp: '>=' as const, drill: 'notReturned' },
    { key: 'newFirst', label: 'Khách mới chốt đơn đầu', unit: 'khách', actual: all.newFirst, need: Math.round((t.new_first_per_sale * all.nSales * len) / 30), cmp: '>=' as const, drill: 'newFirst' },
    { key: 'aov', label: 'Giá trị mỗi đơn', unit: 'đ', actual: all.aov, need: all.prevAov, cmp: '>=' as const, needNote: 'kỳ trước' },
    { key: 'skuPer', label: 'Số mã hàng mỗi đơn', unit: 'mã', actual: all.skuPer, need: t.sku_per_order, cmp: '>=' as const },
    { key: 'late', label: 'Khách quá hạn đặt lại', unit: 'khách', actual: all.late, need: t.late_max_per_sale * all.nSales, cmp: '<=' as const, drill: 'late' },
    { key: 'dormant', label: 'Khách ngủ đông', unit: 'khách', actual: all.dormant, need: null, cmp: '<=' as const, drill: 'dormant' },
    { key: 'dataWon', label: 'Data thành đơn đầu', unit: '%', actual: all.dataIn ? (all.dataWon / all.dataIn) * 100 : null, need: null, cmp: '>=' as const },
    { key: 'speed', label: 'Tốc độ gọi data mới', unit: 'ngày', actual: all.speed, need: t.speed_days, cmp: '<=' as const },
    { key: 'carePerDay', label: 'Lần chăm mỗi ngày', unit: 'lần', actual: all.carePerDay, need: t.care_per_day, cmp: '>=' as const },
    { key: 'apptOnTime', label: 'Lịch hẹn làm đúng hạn', unit: '%', actual: all.apptOnTime, need: t.appt_ontime_pct, cmp: '>=' as const },
    { key: 'quoteWon', label: 'Báo giá thành đơn', unit: '%', actual: all.quoteWon, need: t.quote_to_order_pct, cmp: '>=' as const },
    { key: 'debt30', label: 'Nợ quá 30 ngày', unit: 'đ', actual: all.debt30, need: Math.round((all.revenue * t.debt30_pct) / 100), cmp: '<=' as const, drill: 'debt30', needNote: `${t.debt30_pct}% doanh số` },
  ].map((m) => ({
    ...m,
    // Chưa có số thực tế, chưa đặt mục tiêu (mục tiêu 0, kỳ trước chưa có) thì không chấm Đạt / Chưa đạt.
    ok: m.actual == null || m.need == null || (m.need === 0 && m.cmp === '>=') ? null : m.cmp === '>=' ? m.actual >= m.need : m.actual <= m.need,
  }));
  const metrics = metricsOf(all);

  // Doanh số 8 tuần (7 ngày một cột, cột cuối kết thúc ở ngày cuối kỳ), đường mức cần mỗi tuần.
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const wTo = addDays(to, -7 * (7 - i));
    const wFrom = addDays(wTo, -6);
    return {
      from: wFrom,
      to: wTo,
      revenue: orders.filter((o) => (!owner || o.owner_id === owner) && o.day >= wFrom && o.day <= wTo).reduce((s, o) => s + o.rev, 0),
    };
  });
  const weekNeed = Math.round((all.monthTarget * 7) / 30);

  const toDrill = (rows: CustRow[], detail: (c: CustRow) => string): DrillItem[] =>
    rows.map((c) => ({ id: c.id, kind: 'customer', code: c.code, name: c.name, detail: detail(c), owner_name: c.owner_name }));
  const ago = (c: CustRow) => (c.last_order_date ? `${daysBetween(c.last_order_date.slice(0, 10), today)} ngày chưa đặt, thường ${c.cycle} ngày` : 'Chưa có đơn');
  const debtOf = (id: string) => debts.filter((d) => d.customer_id === id).reduce((s, d) => s + d.due, 0);
  const drills: Record<string, DrillItem[]> = {
    buyers: toDrill(all.lists.buyers, (c) => `Đặt gần nhất ${c.last_order_date?.slice(0, 10).split('-').reverse().join('/') ?? ''}`),
    newFirst: toDrill(all.lists.newFirst, (c) => `Đơn đầu ngày ${(firstDay.get(c.id) ?? '').split('-').reverse().join('/')}`),
    late: toDrill(all.lists.late, ago),
    dormant: toDrill(all.lists.dormant, ago),
    notReturned: toDrill(all.lists.notReturned, (c) => `Mua kỳ trước, kỳ này chưa mua · ${ago(c)}`),
    debt30: toDrill(all.lists.debt30, (c) => `Còn nợ ${Math.round(debtOf(c.id)).toLocaleString('vi-VN')} đ đơn quá 30 ngày`),
  };

  const staff = owner
    ? []
    : users
        .map((u) => {
          const s = compute(new Set([u.id]));
          const ms = metricsOf(s);
          return {
            id: u.id,
            name: u.display_name,
            metrics: ms,
            ok_n: ms.filter((m) => m.ok === true).length,
            rated_n: ms.filter((m) => m.ok != null).length,
            prev_revenue: s.prevRevenue,
            orders: s.orders,
            sku_per: s.skuPer,
            returning: s.returning,
            dormant: s.dormant,
            data_won: s.dataIn ? (s.dataWon / s.dataIn) * 100 : null,
            speed: s.speed,
            quote_won: s.quoteWon,
            debt30: s.debt30,
            revenue: s.revenue,
            pending: s.pending,
            awaiting: s.awaiting,
            target: s.target,
            target_pct: s.target ? (s.revenue / s.target) * 100 : null,
            buyers: s.buyers,
            new_first: s.newFirst,
            aov: s.aov,
            late: s.late,
            care_per_day: s.carePerDay,
            appt_on_time: s.apptOnTime,
            collected: s.collected,
            customers: s.customers,
            open_tasks: taskBy.get(u.id)?.open ?? 0,
            overdue_tasks: taskBy.get(u.id)?.overdue ?? 0,
            care_30d: care30By.get(u.id) ?? 0,
          };
        })
        .filter((r) => r.revenue || r.target || r.buyers || r.late || r.care_per_day || r.customers || r.open_tasks || r.collected);

  // Doanh số từng mã sản phẩm (chị Hoa 07/12): chỉ phần bán, bỏ dòng hàng tặng và số lượng tặng kèm.
  const productsR = await db
    .prepare(
      `SELECT p.sku, p.name, SUM(i.line_total) AS revenue, SUM(i.qty - COALESCE(i.gift_qty, 0)) AS qty,
              COUNT(DISTINCT o.id) AS orders, COUNT(DISTINCT o.customer_id) AS buyers
       FROM order_items i JOIN orders o ON o.id = i.order_id JOIN customers c ON c.id = o.customer_id
       JOIN products p ON p.id = i.product_id
       WHERE o.deleted_at IS NULL AND o.approval_status = 'APPROVED' AND ${B2B_SHIPPED} AND ${CH}
         AND ${B2B_SHIP_DAY} BETWEEN ? AND ? ${ownerSql}
         AND COALESCE(i.is_gift, 0) = 0 AND i.line_total > 0
       GROUP BY p.id ORDER BY revenue DESC`,
    )
    .bind(from, to, ...op)
    .all<{ sku: string; name: string; revenue: number; qty: number; orders: number; buyers: number }>();
  const tiersR = await db.prepare('SELECT id, name FROM price_tiers ORDER BY rank').all<{ id: string; name: string }>();
  const tierName = new Map((tiersR.results ?? []).map((x) => [x.id, x.name]));
  const inPeriod = orders.filter((o) => (!owner || o.owner_id === owner) && o.day >= from && o.day <= to);
  const segBy = (key: (o: OrderRow) => string) => {
    const m = new Map<string, { name: string; revenue: number; orders: number; buyers: Set<string> }>();
    for (const o of inPeriod) {
      const k = key(o);
      const e = m.get(k) ?? { name: k, revenue: 0, orders: 0, buyers: new Set<string>() };
      e.revenue += o.rev;
      e.orders += 1;
      e.buyers.add(o.customer_id);
      m.set(k, e);
    }
    return [...m.values()].sort((a, b) => b.revenue - a.revenue).map((e) => ({ name: e.name, revenue: e.revenue, orders: e.orders, buyers: e.buyers.size }));
  };
  const seg =
    channel === 'all'
      ? { kind: 'channel' as const, rows: segBy((o) => (o.is_oem ? 'Kênh OEM' : 'Kênh phân phối')) }
      : channel === 'oem'
        ? { kind: 'customer' as const, rows: segBy((o) => custById.get(o.customer_id)?.name ?? 'Khách khác').slice(0, 10) }
        : { kind: 'tier' as const, rows: segBy((o) => (o.tier_id && tierName.get(o.tier_id)) || 'Chưa có cấp') };

  return {
    channel,
    from,
    to,
    prev_from: prevFrom,
    prev_to: prevTo,
    thresholds: t,
    rings: {
      target_pct: all.target ? (all.revenue / all.target) * 100 : null,
      forecast_pct: all.monthTarget ? (all.forecast / all.monthTarget) * 100 : null,
      returning_pct: all.returning,
      appt_pct: all.apptOnTime,
    },
    tiles: {
      buyers: all.buyers,
      prev_buyers: all.prevBuyers,
      aov: all.aov,
      prev_aov: all.prevAov,
      new_first: all.newFirst,
      prev_new_first: all.prevNewFirst,
      debt30: all.debt30,
      orders: all.orders,
      prev_orders: all.prevOrders,
      returning: all.returning,
      prev_returning: all.prevReturning,
    },
    pending: { n: all.pendingN, revenue: all.pending },
    awaiting: { n: all.awaitingN, revenue: all.awaiting },
    collected: all.collected,
    debt: { total: all.debtTotal, d30: all.debt30, customers30: all.debt30Customers, limit30: Math.round((all.revenue * t.debt30_pct) / 100) },
    products: productsR.results ?? [],
    seg,
    revenue: all.revenue,
    prev_revenue: all.prevRevenue,
    month_revenue: all.mtd,
    target: all.target,
    month_target: all.monthTarget,
    forecast: all.forecast,
    metrics,
    weeks,
    week_need: weekNeed,
    staff,
    drills,
    sales: (usersR.results ?? []).map((u) => ({ id: u.id, name: u.display_name })),
  };
}
