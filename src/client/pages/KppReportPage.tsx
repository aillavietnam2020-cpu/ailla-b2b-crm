/**
 * Dashboard quản trị Kênh phân phối & Kênh OEM (quản lý) / Việc của tôi (sale).
 * Chị Hoa duyệt bản mẫu 06/12/2026 (thay báo cáo vòng tròn 05/12): bỏ hết vòng tròn; nút chọn kênh Tất cả / Kênh phân phối / Kênh OEM;
 * 3 nút Báo cáo kinh doanh, Báo cáo sale (đủ 15 chỉ số KPI, thẻ theo 3 nhóm), Báo cáo khuyến mại; dùng chữ "Mục tiêu".
 * Bấm số nào cũng ra danh sách khách đứng sau số đó (với các số có danh sách).
 * 07/12 đợt 3: sale có màn hình "Việc của tôi" (mục tiêu, việc cần làm hôm nay 4 cột, KPI, khách + khách tiềm năng, khuyến mại đang chạy của kênh mình).
 * 07/12 thêm số từ bảng số cũ (chị duyệt bản mẫu): dải Cần xử lý ngay, Thu tiền & công nợ, Việc của đội ngũ, Cảnh báo; bỏ nút Bảng số cũ.
 */
import { useState } from 'react';
import { useHubPeriod } from '../lib/hubPeriod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { vnDate } from '@shared/datetime';
import { formatVndNumber } from '@shared/money';
import { useApi } from '../lib/hooks';
import { ApiError, api } from '../lib/api';
import type { AlertItem, ApprovalItem, CustomerListItem, TaskItem } from '@shared/types';
import { Card, Modal, StateBlock, useToast } from '../components/ui';
import { useAuth } from '../components/AuthProvider';
import { ChannelTag } from '../components/ChannelTicks';
import { KpIco } from '../components/KpIco';
import { PromoTracking, describePromo, type Promo } from './KppPromoPage';
import { LEAD_STAGE_LABELS, type LeadStage } from '@shared/kpp';
import { ApprovalTable } from './OrdersPage';

interface Metric {
  key: string;
  label: string;
  unit: string;
  actual: number | null;
  need: number | null;
  cmp: '>=' | '<=';
  ok: boolean | null;
  drill?: string;
  needNote?: string;
}
interface Drill {
  id: string;
  kind: 'customer' | 'lead';
  code: string | null;
  name: string;
  detail: string;
  owner_name: string | null;
}
interface Staff {
  id: string;
  name: string;
  metrics: Metric[];
  ok_n: number;
  rated_n: number;
  revenue: number;
  prev_revenue: number;
  target: number;
  target_pct: number | null;
  orders: number;
  buyers: number;
  new_first: number;
  aov: number;
  sku_per: number;
  returning: number | null;
  late: number;
  dormant: number;
  data_won: number | null;
  speed: number | null;
  care_per_day: number;
  appt_on_time: number | null;
  quote_won: number | null;
  debt30: number;
  pending: number;
  awaiting: number;
  collected: number;
  customers: number;
  open_tasks: number;
  overdue_tasks: number;
  care_30d: number;
}
interface Report {
  channel: Channel;
  from: string;
  to: string;
  tiles: {
    buyers: number;
    prev_buyers: number;
    aov: number;
    prev_aov: number;
    new_first: number;
    prev_new_first: number;
    debt30: number;
    orders: number;
    prev_orders: number;
    returning: number | null;
    prev_returning: number | null;
  };
  revenue: number;
  prev_revenue: number;
  month_revenue: number;
  target: number;
  month_target: number;
  forecast: number;
  pending: { n: number; revenue: number };
  awaiting: { n: number; revenue: number };
  debt: { total: number; d30: number; customers30: number; limit30: number };
  collected: number;
  sales: Array<{ id: string; name: string }>;
  products: ProductRow[];
  seg: { kind: 'channel' | 'customer' | 'tier'; rows: Array<{ name: string; revenue: number; orders: number; buyers: number }> };
  metrics: Metric[];
  weeks: Array<{ from: string; to: string; revenue: number }>;
  week_need: number;
  staff: Staff[];
  drills: Record<string, Drill[]>;
  thresholds: Record<string, number>;
}
type BoardCol = Array<{ id: string; kind: 'lead' | 'customer'; code: string; name: string; owner_name: string | null; info?: string }>;
type Channel = 'all' | 'pp' | 'oem';

const CHANNELS: Array<[Channel, string]> = [
  ['pp', 'Kênh phân phối'],
  ['oem', 'Kênh OEM'],
];

const money = (v: number | null | undefined) => (v == null ? '—' : formatVndNumber(Math.round(v)));
const short = (v: number | null | undefined) =>
  v == null ? '—' : Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2).replace('.', ',') + ' tỷ' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' tr' : formatVndNumber(Math.round(v));
const pct = (v: number | null | undefined) => (v == null ? '—' : Math.round(v) + '%');
const dec = (v: number | null | undefined) => (v == null ? '—' : (Math.round(v * 10) / 10).toString().replace('.', ','));
const num = (v: number | null | undefined, unit: string) =>
  v == null ? '—' : unit === 'đ' ? short(v) : unit === '%' ? pct(v) : `${dec(v)} ${unit}`;

/** % so kỳ trước, mũi tên xanh / đỏ. */
function Delta({ now, prev, points, lowerBetter }: { now: number | null; prev: number | null | undefined; points?: boolean; lowerBetter?: boolean }) {
  if (now == null || prev == null || (!points && !prev)) return <span className="pk-c muted">kỳ trước chưa có số</span>;
  const d = points ? now - prev : ((now - prev) / prev) * 100;
  const good = lowerBetter ? d <= 0 : d >= 0;
  return (
    <span className={`pk-c ${good ? 'pk-up' : 'pk-dn'}`}>
      {d >= 0 ? '▲' : '▼'} {points ? `${Math.abs(Math.round(d))} điểm` : `${Math.abs(d).toFixed(1).replace('.', ',')}%`} so kỳ trước
    </span>
  );
}

function Tile({ label, value, children, onClick }: { label: string; value: string; children?: React.ReactNode; onClick?: () => void }) {
  return (
    <button className="pk-tile dq-tile" onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default' }}>
      <span className="pk-lb dq-1l kpl">
        <KpIco label={label} />
        {label}
      </span>
      <span className="pk-v">{value}</span>
      {children}
    </button>
  );
}

function WeekChart({ weeks, need }: { weeks: Report['weeks']; need: number }) {
  const max = Math.max(need, ...weeks.map((w) => w.revenue), 1);
  const W = 640;
  const H = 160;
  const bw = W / weeks.length;
  const y = (v: number) => H - 30 - (v / max) * (H - 50);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Doanh số 8 tuần">
      {weeks.map((w, i) => (
        <g key={w.from}>
          <rect x={i * bw + 12} y={y(w.revenue)} width={bw - 24} height={H - 30 - y(w.revenue)} rx="5" fill={need && w.revenue >= need ? '#16a34a' : '#7253e0'}>
            <title>{`${w.from.slice(8)}/${w.from.slice(5, 7)}–${w.to.slice(8)}/${w.to.slice(5, 7)}: ${money(w.revenue)} đ`}</title>
          </rect>
          <text x={i * bw + bw / 2} y={y(w.revenue) - 5} textAnchor="middle" fontSize="11" fill="#475467">
            {w.revenue ? short(w.revenue) : ''}
          </text>
          <text x={i * bw + bw / 2} y={H - 10} textAnchor="middle" fontSize="11" fill="#667085">
            {w.to.slice(8)}/{w.to.slice(5, 7)}
          </text>
        </g>
      ))}
      {need > 0 && <line x1="0" x2={W} y1={y(need)} y2={y(need)} stroke="#e5383b" strokeDasharray="6 4" />}
    </svg>
  );
}

const LIFE: Array<[string, string[], boolean?]> = [
  ['Đang tìm hiểu', ['NEW', 'CONTACTED', 'QUOTED', 'SAMPLED', 'NEGOTIATING']],
  ['Đang mua', ['FIRST', 'REGULAR']],
  ['Cần cứu', ['LATE', 'DORMANT'], true],
  ['Kết thúc', ['LOST_LEAD', 'LOST_CUSTOMER']],
];
function Lifecycle({ board, onOpen }: { board: Record<string, BoardCol>; onOpen: (title: string, items: Drill[]) => void }) {
  return (
    <div className="dq-life">
      {LIFE.map(([n, cells, bad]) => {
        const items = cells.flatMap((k) => board[k] ?? []);
        return (
          <button key={n} onClick={() => onOpen(n, items.map((x) => ({ id: x.id, kind: x.kind, code: x.code, name: x.name, detail: x.info ?? n, owner_name: x.owner_name })))}>
            <span className="pk-lb dq-1l kpl">
              <KpIco label={n} />
              {n}
            </span>
            <b className={bad ? 'pk-dn' : ''}>{items.length}</b>
          </button>
        );
      })}
    </div>
  );
}

/** Mục tiêu tháng: số % lớn, thanh tiến độ có mốc hôm nay, 4 cột thẳng hàng. */
function GoalCard({ d, mine }: { d: Report; mine?: boolean }) {
  const t = vnDate();
  const day = +t.slice(8, 10);
  const dim = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate();
  const nowPct = Math.round((day / dim) * 100);
  // Mục tiêu tháng tính trên doanh số từ đầu tháng: kỳ đang xem là "Tháng này" thì đúng bằng doanh số kỳ.
  const mtd = d.month_revenue;
  const p = d.month_target ? Math.round((mtd / d.month_target) * 100) : null;
  const left = Math.max(0, d.month_target - mtd);
  const ok = d.month_target ? d.forecast >= d.month_target : null;
  return (
    <Card title={mine ? 'Mục tiêu tháng của tôi' : 'Mục tiêu tháng'}>
      {!d.month_target ? (
        <p className="muted" style={{ margin: 0 }}>
          Chưa đặt mục tiêu tháng. Đặt ở Mục tiêu &amp; luồng chăm.
        </p>
      ) : (
        <>
          <div className="dq-ghead">
            <span className="dq-big">{p}%</span>
            <span>
              đã đạt <b>{short(mtd)}</b> / {short(d.month_target)} · tính từ đầu tháng
            </span>
            <span style={{ flex: 1 }} />
            <span className="muted">mốc đỏ = hôm nay nên đạt {nowPct}%</span>
          </div>
          <div className="dq-gbar">
            <i style={{ width: `${Math.min(100, p ?? 0)}%`, background: (p ?? 0) >= nowPct ? '#16a34a' : '#7253e0' }} />
            <span style={{ left: `${nowPct}%` }} />
          </div>
          <div className="dq-st4">
            <div>
              <span className="pk-lb">Đã đạt</span>
              <b>{short(mtd)}</b>
              <span className="pk-c muted">đã xuất kho từ đầu tháng</span>
            </div>
            <div>
              <span className="pk-lb">{mine ? 'Còn thiếu' : 'Mục tiêu tháng'}</span>
              <b>{mine ? short(left) : short(d.month_target)}</b>
              <span className="pk-c muted">{mine ? `mỗi ngày cần thêm ${short(left / Math.max(1, dim - day + 1))}` : `còn thiếu ${short(left)}`}</span>
            </div>
            <div>
              <span className="pk-lb">Dự báo cuối tháng</span>
              <b>{short(d.forecast)}</b>
              <span className={`pk-c ${ok ? 'pk-up' : 'pk-dn'}`}>{ok ? '✓ Đạt' : '✕ Chưa đạt'}</span>
            </div>
            <div>
              <span className="pk-lb">Đơn duyệt chờ xuất</span>
              <b>{d.pending.n} đơn</b>
              <span className="pk-c muted">{short(d.pending.revenue)}, chưa tính doanh số</span>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

interface DebtTotals {
  official_debt: number;
  receivable?: number;
  projected_debt: number;
  pending_charges: number;
  pending_cash: number;
}
/** Thu tiền & công nợ (thay ô Công nợ, chị Hoa duyệt bản mẫu 07/12): số công nợ lấy đúng như trang Công nợ. */
function MoneyCard({ d, channel, onOpen }: { d: Report; channel: Channel; onOpen: () => void }) {
  const debts = useApi<unknown[]>(`/api/debts${channel === 'all' ? '' : `?channel=${channel}`}`);
  const T = debts.meta?.totals as DebtTotals | undefined;
  const ok = d.debt.d30 <= d.debt.limit30;
  const v = (n: number | undefined) => (T ? short(n ?? 0) : '…');
  return (
    <Card title="Thu tiền & công nợ">
      <div className="dq-st6">
        <div>
          <span className="pk-lb dq-1l kpl">
            <KpIco label="Tiền đã thu" />
            Tiền đã thu
          </span>
          <b>{short(d.collected)}</b>
          <span className="pk-c muted dq-1l">trong kỳ, kế toán đã xác nhận</span>
        </div>
        <div>
          <span className="pk-lb dq-1l kpl">
            <KpIco label="Công nợ chính thức" />
            Công nợ chính thức
          </span>
          <b>{v(T?.receivable ?? T?.official_debt)}</b>
          <span className="pk-c muted dq-1l">kế toán đã chốt</span>
        </div>
        <div>
          <span className="pk-lb dq-1l kpl">
            <KpIco label="Chờ ghi nợ" />
            Chờ ghi nợ
          </span>
          <b>{v(T?.pending_charges)}</b>
          <span className="pk-c muted dq-1l">đơn đã xuất, chưa chốt</span>
        </div>
        <div>
          <span className="pk-lb dq-1l kpl">
            <KpIco label="Chờ tiền về" />
            Chờ tiền về
          </span>
          <b>{v(T?.pending_cash)}</b>
          <span className="pk-c muted dq-1l">sale báo đã thu, chờ kế toán</span>
        </div>
        <div>
          <span className="pk-lb dq-1l kpl">
            <KpIco label="Công nợ dự kiến" />
            Công nợ dự kiến
          </span>
          <b>{v(T?.projected_debt)}</b>
          <span className="pk-c muted dq-1l">dùng để cảnh báo hạn mức</span>
        </div>
        <div>
          <button className="dq-link" onClick={onOpen}>
            <span className="pk-lb dq-1l kpl">
            <KpIco label="Nợ quá 30 ngày ›" />
            Nợ quá 30 ngày ›
          </span>
            <b className="pk-dn">{short(d.debt.d30)}</b>
          </button>
          <span className={`pk-c dq-1l ${ok ? 'pk-up' : 'pk-dn'}`} title={`Mục tiêu ≤ ${short(d.debt.limit30)} (${d.thresholds.debt30_pct ?? 10}% doanh số)`}>
            {d.debt.customers30} khách · {ok ? '✓ Đạt' : '✕ Chưa đạt'} mục tiêu ≤ {short(d.debt.limit30)}
          </span>
        </div>
      </div>
    </Card>
  );
}

/** Việc của đội ngũ: từng sale giữ bao nhiêu khách, việc nào trễ. */
function TeamCard({ d }: { d: Report }) {
  return (
    <Card title="Việc của đội ngũ" bodyClass="">
      <div className="table-wrap">
        <table className="pk">
          <thead>
            <tr>
              <th>Sale</th>
              <th>Khách phụ trách</th>
              <th>Việc đang mở</th>
              <th>Việc quá hạn</th>
              <th>Lần chăm 30 ngày</th>
              <th>Đơn trong kỳ</th>
            </tr>
          </thead>
          <tbody>
            {d.staff.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.customers}</td>
                <td>{s.open_tasks}</td>
                <td className={s.overdue_tasks ? 'pk-dn' : 'pk-up'}>{s.overdue_tasks ? s.overdue_tasks : '0 ✓'}</td>
                <td>{s.care_30d}</td>
                <td>{s.orders}</td>
              </tr>
            ))}
            {!d.staff.length && (
              <tr>
                <td colSpan={6} className="muted">
                  Chưa có sale nào có khách ở kênh này.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** Nút "Xem ▾" mỗi dòng Việc cần làm (quy tắc CEO 12/12, như boqua.js của web): Giao việc · Xem chi tiết · Bỏ qua.
 *  Trong khung web: Giao việc và Bỏ qua đi qua window.parent.bqBridge (lưu theo người, theo kỳ); mở riêng thì Bỏ qua nhớ trên máy. */
type BqBridge = { give?: (w: Record<string, unknown>) => void; hid?: (t: string, s: string) => boolean; skip?: (t: string, s: string) => void; list?: () => void };
function hubBq(): BqBridge | null {
  try {
    if (window.parent === window) return null;
    return (window.parent as unknown as { bqBridge?: BqBridge }).bqBridge ?? null;
  } catch {
    return null;
  }
}
const BQ_LS = 'kpo-bq';
const bqLs = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(BQ_LS) || '{}');
  } catch {
    return {};
  }
};
const bqHidden = (t: string, s: string) => {
  const B = hubBq();
  return B?.hid ? B.hid(t, s) : !!bqLs()[`${t}|${s}`];
};
function bqSkip(t: string, s: string) {
  const B = hubBq();
  if (B?.skip) return B.skip(t, s);
  localStorage.setItem(BQ_LS, JSON.stringify({ ...bqLs(), [`${t}|${s}`]: 1 }));
}
function RowMenu({ t, s, onDetail, onSkip }: { t: string; s: string; onDetail: () => void; onSkip: () => void }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const open = !!pos;
  const setOpen = (v: boolean) => { if (!v) setPos(null); };
  const B = hubBq();
  return (
    <span className="kpo-mw">
      <button className="kpo-xb" onClick={(e) => { if (pos) return setPos(null); const r = e.currentTarget.getBoundingClientRect(); setPos({ top: Math.min(r.bottom + 4, window.innerHeight - 130), left: r.left }); }}>
        Xem ▾
      </button>
      {open && (
        <span className="kpo-m" style={{ top: pos!.top, left: pos!.left }} onMouseLeave={() => setOpen(false)}>
          {B?.give && (
            <button onClick={() => { setOpen(false); B.give!({ k: `kpo:${t}`, t, s }); }}>
              Giao việc
            </button>
          )}
          <button onClick={() => { setOpen(false); onDetail(); }}>Xem chi tiết</button>
          <button onClick={() => { setOpen(false); bqSkip(t, s); onSkip(); }}>Bỏ qua</button>
        </span>
      )}
    </span>
  );
}
function BqFoot({ n }: { n: number }) {
  const B = hubBq();
  if (!n) return null;
  return (
    <p className="muted kpo-z">
      Đã bỏ qua {n} dòng
      {B?.list && (
        <>
          {' · '}
          <button className="kpo-lnk" onClick={() => B.list!()}>Xem lại</button>
        </>
      )}
    </p>
  );
}
/** Trang xử lý cho từng loại cảnh báo (mở tab mới). */
const ALERT_PAGE: Record<string, [string, string]> = {
  TASK_OVERDUE: ['/admin/customers', 'Khách hàng'],
  REORDER_DUE: ['/admin/customers', 'Khách hàng'],
  DEBT_LIMIT_EXCEEDED: ['/admin/debts', 'Công nợ'],
  PROJECTED_DEBT_EXCEEDED: ['/admin/debts', 'Công nợ'],
  MISSING_PRICE: ['/admin/prices', 'Bảng giá'],
  PRICE_OVERRIDE: ['/admin/orders', 'Đơn hàng & duyệt'],
  ACCOUNTING_PENDING: ['/admin/orders', 'Đơn hàng & duyệt'],
  IMPORT_RECONCILIATION_FAILED: ['/admin/imports', 'Nhập dữ liệu'],
};
/** Việc phải vào trang khác mới làm được (nhập giá, xác nhận kế toán, đối soát nhập): Xem chi tiết mở thẳng trang đó ở tab mới; còn lại mở cửa sổ ngay tại trang. */
const ALERT_DIRECT = new Set(['MISSING_PRICE', 'ACCOUNTING_PENDING', 'IMPORT_RECONCILIATION_FAILED']);
const alertHref = (a: AlertItem) => {
  const e = (a.entity_type || '').toUpperCase();
  if (e === 'CUSTOMER') return `/admin/customers/${a.entity_id}`;
  if (e === 'ORDER') return `/admin/orders/${a.entity_id}`;
  return ALERT_PAGE[a.code]?.[0] ?? null;
};

/** Cảnh báo gom theo loại việc (chị Hoa 07/12): mỗi loại một dòng có số lượng, bấm mở danh sách bên dưới. */
function AlertsCard({ bare }: { bare?: boolean }) {
  const alerts = useApi<AlertItem[]>('/api/alerts');
  const [openCode, setOpenCode] = useState('');
  const [, setTick] = useState(0);
  const groups = new Map<string, { label: string; crit: boolean; items: AlertItem[] }>();
  for (const a of alerts.data ?? []) {
    const g = groups.get(a.code) ?? { label: a.label, crit: false, items: [] };
    g.items.push(a);
    if (a.severity === 'CRITICAL') g.crit = true;
    groups.set(a.code, g);
  }
  const list = [...groups.entries()].sort((x, y) => Number(y[1].crit) - Number(x[1].crit) || y[1].items.length - x[1].items.length);
  if (bare) {
    const shown = list.filter(([, g]) => !bqHidden(g.label, String(g.items.length)));
    const det = list.find(([c]) => c === openCode);
    return (
      <>
        <div className="kpo-sub">Cảnh báo{alerts.data?.length ? ` · ${alerts.data.length}` : ''}</div>
        {alerts.loading && !alerts.data ? <p className="muted">Đang tải…</p> : !list.length ? <p className="muted">Không có cảnh báo nào.</p> : null}
        {shown.map(([code, g]) => (
          <div key={code} className="kpo-al">
            <KpIco label={g.label} />
            <div>
              <b>{g.label}</b>
              <RowMenu t={g.label} s={String(g.items.length)} onDetail={() => (ALERT_DIRECT.has(code) && ALERT_PAGE[code] ? window.open(ALERT_PAGE[code][0], '_blank', 'noopener') : setOpenCode(code))} onSkip={() => setTick((x) => x + 1)} />
            </div>
            <span className={`kpo-n${g.crit ? ' pk-dn' : ''}`}>{g.items.length}</span>
          </div>
        ))}
        <BqFoot n={list.length - shown.length} />
        {det && (
          <Modal title={`${det[1].label} (${det[1].items.length})`} onClose={() => setOpenCode('')} wide>
            <div className="modal-body">
              {ALERT_PAGE[det[0]] && (
                <p style={{ marginTop: 0 }}>
                  <a className="btn" href={ALERT_PAGE[det[0]][0]} target="_blank" rel="noopener">
                    Mở trang {ALERT_PAGE[det[0]][1]} ↗
                  </a>
                </p>
              )}
              <div className="table-wrap">
                <table className="pk">
                  <tbody>
                    {det[1].items.map((a) => {
                      const h = alertHref(a);
                      return (
                        <tr key={a.id}>
                          <td>{a.message}</td>
                          <td className="nowrap">{h && <a href={h} target="_blank" rel="noopener">Mở xử lý ↗</a>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </Modal>
        )}
      </>
    );
  }
  return (
    <Card title="Cảnh báo cần xử lý" bodyClass="card-body dq-alb" action={alerts.data?.length ? <span className="muted">{alerts.data.length} cảnh báo</span> : undefined}>
      {/* Chị Hoa 07/12: khung cảnh báo cao bằng bảng sale bên cạnh, dài hơn thì có thanh trượt dọc. */}
      <div className="dq-alb-in">
      {alerts.loading && !alerts.data ? (
        <p className="muted">Đang tải…</p>
      ) : !list.length ? (
        <p className="muted" style={{ margin: 0 }}>
          Không có cảnh báo nào.
        </p>
      ) : (
        <div className="dq-al">
          {list.map(([code, g]) => (
            <div key={code} className={g.crit ? 'crit' : undefined}>
              <button className="dq-al-h" onClick={() => setOpenCode(openCode === code ? '' : code)}>
                <b>{g.label}</b>
                <span className="dq-al-n">{g.items.length}</span>
                <span className="muted">{openCode === code ? '▴' : '▾'}</span>
              </button>
              {openCode === code && (
                <ul className="dq-al-l">
                  {g.items.map((a) => (
                    <li key={a.id}>{a.message}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
      </div>
    </Card>
  );
}

type TodoKey = 'apv' | 'chia' | 'tre' | 'hs';
const daysLate = (due: string) => Math.max(0, Math.round((Date.parse(vnDate() + 'T00:00:00Z') - Date.parse(due.slice(0, 10) + 'T00:00:00Z')) / 864e5));
const ddmm = (v: string | null | undefined) => (v ? v.slice(0, 10).split('-').reverse().join('/') : '—');

/** Cần xử lý ngay: 4 ô trên cùng Dashboard quản trị, bấm nút mở danh sách ngay bên dưới (chị Hoa duyệt bản mẫu 07/12). */
function ActionStrip({ channel, mode, sales, side }: { channel: Channel; mode: 'sales' | 'admin'; sales: Array<{ id: string; name: string }>; side?: boolean }) {
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [cur, setCur] = useState<TodoKey | ''>('');
  const [pick, setPick] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Record<string, boolean>>({});
  const chq = channel === 'all' ? '' : `&channel=${channel}`;
  const apv = useApi<ApprovalItem[]>(can('order.approve.normal') ? '/api/approvals?status=PENDING&only=orders' : null);
  const chia = useApi<CustomerListItem[]>(`/api/customers?owner_id=UNASSIGNED&page_size=50${chq}`);
  const tre = useApi<TaskItem[]>('/api/tasks?filter=overdue');
  const hs = useApi<CustomerListItem[]>(`/api/customers?data_quality=NEEDS_REVIEW&page_size=50${chq}`);
  const total = (x: { data: unknown[] | null; meta?: Record<string, unknown> }) => (x.data ? Number(x.meta?.total ?? x.data.length) : null);
  const boxes: Array<[TodoKey, string, number | null, string, string]> = [
    ['apv', 'Yêu cầu chờ duyệt', apv.data ? apv.data.length : null, 'đơn cần duyệt giá, hạn mức', 'Xem & duyệt'],
    ['chia', 'Khách chưa phân công', total(chia), 'khách chưa có sale phụ trách', 'Chia sale'],
    ['tre', 'Việc chăm quá hạn', tre.data ? tre.data.length : null, 'việc đã trễ hẹn, cả đội', 'Xem danh sách'],
    ['hs', 'Hồ sơ cần kiểm tra', total(hs), 'hồ sơ khách thiếu hoặc sai', 'Xem danh sách'],
  ];
  const assign = async (c: CustomerListItem) => {
    const owner = pick[c.id];
    if (!owner) return toast.error('Chọn sale nhận khách trước');
    try {
      await api.post(`/api/customers/${c.id}/reassign`, { owner_id: owner, reason: 'Chia khách chưa có sale phụ trách từ Dashboard quản trị' });
      toast.success(`Đã giao ${c.name}`);
      chia.reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Không giao được khách');
    }
  };
  const remind = async (t: TaskItem) => {
    try {
      await api.post('/api/hub/chat/reminders', {
        user_id: t.assignee_id,
        due_at: new Date().toISOString(),
        text: `Việc trễ hẹn ${daysLate(t.due_at)} ngày: ${t.title}${t.customer_name ? ` · ${t.customer_name}` : ''}`,
      });
      setDone((x) => ({ ...x, [t.id]: true }));
      toast.success(`Đã nhắc ${t.assignee_name ?? 'sale'}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Không gửi được nhắc việc');
    }
  };
  const title = boxes.find((b) => b[0] === cur);
  const empty = (n: number) => (
    <tr>
      <td colSpan={n} className="muted">
        Không còn mục nào.
      </td>
    </tr>
  );
  // Trang một màn hình (CEO duyệt demo 12/12): mỗi việc một dòng ở cột "Việc cần làm", nút "Xem ▾" mở danh sách trong cửa sổ.
  const pbody = (
        <>
          {cur === 'apv' && (apv.data?.length ? <ApprovalTable approvals={apv.data} onDecided={() => apv.reload()} /> : <p className="muted">Không có yêu cầu nào đang chờ.</p>)}
          {cur === 'chia' && (
            <div className="table-wrap">
              <table className="pk">
                <thead>
                  <tr>
                    <th>Mã KH</th>
                    <th>Khách</th>
                    <th>Kênh</th>
                    <th>Tỉnh</th>
                    <th>Giao cho</th>
                  </tr>
                </thead>
                <tbody>
                  {(chia.data ?? []).map((c) => (
                    <tr key={c.id}>
                      <td className="nowrap muted">{c.code ?? '—'}</td>
                      <td>{c.name}</td>
                      <td>
                        <ChannelTag oem={c.price_mode === 'CUSTOM' && !c.tier_id} />
                      </td>
                      <td>{c.province ?? '—'}</td>
                      <td className="nowrap">
                        <select className="select" value={pick[c.id] ?? ''} onChange={(e) => setPick((x) => ({ ...x, [c.id]: e.target.value }))} aria-label="Chọn sale">
                          <option value="">Chọn sale</option>
                          {sales.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>{' '}
                        {can('customer.reassign') && (
                          <button className="btn primary" onClick={() => assign(c)}>
                            Giao
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!chia.data?.length && empty(5)}
                </tbody>
              </table>
            </div>
          )}
          {cur === 'tre' && (
            <div className="table-wrap">
              <table className="pk">
                <thead>
                  <tr>
                    <th>Khách</th>
                    <th>Việc cần làm</th>
                    <th>Hẹn ngày</th>
                    <th>Trễ</th>
                    <th>Sale</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(tre.data ?? []).map((t) => (
                    <tr key={t.id}>
                      <td>{t.customer_name ?? '—'}</td>
                      <td>{t.title}</td>
                      <td>{ddmm(t.due_at)}</td>
                      <td className="pk-dn">{daysLate(t.due_at)} ngày</td>
                      <td className="nowrap">{t.assignee_name ?? '—'}</td>
                      <td className="nowrap">
                        {done[t.id] ? (
                          <span className="pk-up">✓ Đã nhắc</span>
                        ) : (
                          <button className="btn" onClick={() => remind(t)}>
                            Nhắc sale
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!tre.data?.length && empty(6)}
                </tbody>
              </table>
            </div>
          )}
          {cur === 'hs' && (
            <div className="table-wrap">
              <table className="pk">
                <thead>
                  <tr>
                    <th>Mã KH</th>
                    <th>Khách</th>
                    <th>Cần kiểm tra</th>
                    <th>Sale</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(hs.data ?? []).map((c) => (
                    <tr key={c.id}>
                      <td className="nowrap muted">{c.code ?? '—'}</td>
                      <td>{c.name}</td>
                      <td>{c.data_quality_note || 'Hồ sơ cần kiểm tra lại'}</td>
                      <td className="nowrap">{c.owner_name ?? 'Chưa có sale'}</td>
                      <td className="nowrap">
                        <button className="btn" onClick={() => navigate(`/${mode}/customers/${c.id}`)}>
                          Sửa hồ sơ
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!hs.data?.length && empty(5)}
                </tbody>
              </table>
            </div>
          )}
        </>
  );
  const panel = cur && title && (
        <div className="dq-panel">
          <div className="dq-panel-h">
            <b>
              {title[1]} ({title[2] ?? 0})
            </b>
            <button className="btn" onClick={() => setCur('')}>
              Đóng ✕
            </button>
          </div>
          {pbody}
        </div>
  );
  if (side) {
    const zero = boxes.filter((x) => x[2] === 0);
    const live = boxes.filter((x) => x[2] !== 0);
    const shown = live.filter((x) => x[2] == null || !bqHidden(x[1], String(x[2])));
    return (
      <>
        <div className="kpo-sub">Cần xử lý ngay</div>
        {shown.map(([k, label, n, sub]) => (
            <div key={k} className="kpo-al">
              <KpIco label={label} />
              <div>
                <b>{label}</b>
                <small>{sub}</small>
                {k === 'apv' && !can('order.approve.normal') ? null : (
                  <RowMenu t={label} s={String(n ?? '')} onDetail={() => setCur(k)} onSkip={() => setDone((x) => ({ ...x }))} />
                )}
              </div>
              <span className="kpo-n pk-dn">{n == null ? '…' : n}</span>
            </div>
          ))}
        <BqFoot n={live.length - shown.length} />
        {zero.length > 0 && <p className="muted kpo-z">{zero.map((x) => `${x[1]}: 0`).join(' · ')}</p>}
        {cur && title && (
          <Modal title={`${title[1]} (${title[2] ?? 0})`} onClose={() => setCur('')} wide>
            <div className="modal-body">{pbody}</div>
          </Modal>
        )}
      </>
    );
  }
  return (
    <Card title="Cần xử lý ngay" bodyClass="card-body dq-dob">
      <div className="dq-do">
        {boxes.map(([k, label, n, sub, btn]) => (
          <div key={k} className={cur === k ? 'sel' : undefined} title={sub}>
            <span className="pk-lb dq-1l kpl">
              <KpIco label={label} />
              {label}
            </span>
            <b className={n ? 'pk-dn' : undefined}>{n == null ? '…' : n}</b>
            <button className="btn sm" onClick={() => setCur(cur === k ? '' : k)} disabled={k === 'apv' && !can('order.approve.normal')}>
              {btn}
            </button>
          </div>
        ))}
      </div>
      {panel}
    </Card>
  );
}

interface TodayItem {
  key: string;
  kind: 'lead' | 'customer';
  target_id: string;
  name: string;
  run_id: string | null;
  source: 'flow' | 'appointment' | 'flow_end';
  apply_on: string | null;
  job: string;
  detail: string;
  late: number;
}
const TODO_COLS: Array<[string, (i: TodayItem) => boolean, boolean]> = [
  ['Khách quá hạn đặt lại', (i) => i.source === 'flow' && i.apply_on === 'REORDER_LATE', true],
  ['Lịch hẹn hôm nay', (i) => i.source === 'appointment', false],
  ['Khách cần cứu', (i) => i.source === 'flow_end' || i.apply_on === 'DORMANT', true],
  ['Data mới cần gọi', (i) => i.source === 'flow' && i.apply_on !== 'REORDER_LATE' && i.apply_on !== 'DORMANT', true],
];

/** Việc cần làm hôm nay của sale: 4 cột theo luồng chăm + lịch hẹn (cùng nguồn với Việc hôm nay). */
function MyTodo({ mode }: { mode: 'sales' | 'admin' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const today = useApi<TodayItem[]>('/api/kpp/today');
  const open = (i: TodayItem) => navigate(i.kind === 'lead' ? `/${mode}/leads?open=${i.target_id}` : `/${mode}/customers/${i.target_id}`);
  const done = async (i: TodayItem) => {
    try {
      await api.post(`/api/kpp/runs/${i.run_id}/done`, {});
      toast.success('Đã đánh dấu xong việc');
      today.reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Không cập nhật được việc');
    }
  };
  const items = today.data ?? [];
  return (
    <Card title="Việc cần làm hôm nay" action={<span className="muted">bấm "Ghi chăm" để mở khách và ghi lại lần chăm</span>}>
      {today.loading && !today.data ? (
        <p className="muted">Đang tải…</p>
      ) : (
        <div className="dq-todo">
          {TODO_COLS.map(([title, pick, red]) => {
            const L = items.filter(pick);
            return (
              <div key={title}>
                <h4>
                  {title}
                  <span className={`dq-cnt${red && L.length ? ' r' : ''}`}>{L.length}</span>
                </h4>
                {L.map((i) => (
                  <div key={i.key} className="dq-it">
                    <div>
                      <b className="dq-1l">{i.name}</b>
                      <span className={`dq-1l ${i.late > 0 ? 'pk-dn' : 'muted'}`} title={`${i.job} · ${i.detail}`}>
                        {i.job} · {i.detail}
                      </span>
                    </div>
                    <div className="dq-it-b">
                      <button className="btn sm" onClick={() => open(i)}>
                        Ghi chăm
                      </button>
                      {i.source === 'flow' && i.run_id && (
                        <button className="btn sm" onClick={() => done(i)} title="Đánh dấu đã làm việc này">
                          Xong
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {!L.length && <p className="muted dq-it">Không có việc.</p>}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

interface MyLead {
  id: string;
  code: string;
  name: string;
  channel: 'pp' | 'oem';
  stage: LeadStage;
  next_date: string | null;
}
/** Khách của tôi: khách hàng và khách tiềm năng của sale (máy chủ tự lọc khách của sale). */
function MyCustomers({ mode }: { mode: 'sales' | 'admin' }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'kh' | 'tn'>('kh');
  const kh = useApi<CustomerListItem[]>('/api/customers?page_size=50');
  const tn = useApi<MyLead[]>(tab === 'tn' ? '/api/kpp/leads' : null);
  const today = vnDate();
  return (
    <Card
      title="Khách của tôi"
      bodyClass=""
      action={
        <div className="dq-chips">
          <button className={tab === 'kh' ? 'on' : ''} onClick={() => setTab('kh')}>
            Khách hàng
          </button>
          <button className={tab === 'tn' ? 'on' : ''} onClick={() => setTab('tn')}>
            Khách tiềm năng
          </button>
        </div>
      }
    >
      <div className="table-wrap">
        {tab === 'kh' ? (
          <table className="pk">
            <thead>
              <tr>
                <th>Khách</th>
                <th className="l">Loại khách</th>
                <th>Đặt gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {(kh.data ?? []).map((c) => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/${mode}/customers/${c.id}`)}>
                  <td>{c.name}</td>
                  <td className="l">
                    <ChannelTag oem={c.price_mode === 'CUSTOM' && !c.tier_id} />
                  </td>
                  <td>{ddmm(c.last_order_date)}</td>
                </tr>
              ))}
              {kh.data && !kh.data.length && (
                <tr>
                  <td colSpan={3} className="muted">
                    Chưa có khách.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="pk">
            <thead>
              <tr>
                <th>Khách tiềm năng</th>
                <th className="l">Loại khách</th>
                <th className="l">Bước</th>
                <th>Hẹn gọi lại</th>
              </tr>
            </thead>
            <tbody>
              {(tn.data ?? []).map((l) => (
                <tr key={l.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/${mode}/leads?open=${l.id}`)}>
                  <td>{l.name}</td>
                  <td className="l">
                    <ChannelTag oem={l.channel === 'oem'} />
                  </td>
                  <td className="l">{LEAD_STAGE_LABELS[l.stage] ?? l.stage}</td>
                  <td className={l.next_date && l.next_date <= today ? 'pk-dn' : undefined}>{l.next_date === today ? 'Hôm nay' : ddmm(l.next_date)}</td>
                </tr>
              ))}
              {tn.data && !tn.data.length && (
                <tr>
                  <td colSpan={4} className="muted">
                    Chưa có khách tiềm năng.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}

/** Khuyến mại đang chạy của kênh sale đang có khách (không có khách thì hiện cả hai kênh). */
function MyPromos() {
  const list = useApi<{ items: Promo[] }>('/api/kpp/promotions');
  const kh = useApi<CustomerListItem[]>('/api/customers?page_size=200');
  const mine = new Set((kh.data ?? []).map((c) => (c.price_mode === 'CUSTOM' && !c.tier_id ? 'oem' : 'pp')));
  const run = (list.data?.items ?? []).filter((p) => p.state === 'RUN' && (!mine.size || mine.has(p.channel)));
  return (
    <Card title="Khuyến mại đang chạy">
      {list.loading && !list.data ? (
        <p className="muted">Đang tải…</p>
      ) : !run.length ? (
        <p className="muted" style={{ margin: 0 }}>
          Không có chương trình nào đang chạy.
        </p>
      ) : (
        <div className="dq-al">
          {run.map((p) => (
            <div key={p.id} className="dq-km">
              <b>{p.name}</b>
              <small>
                {p.channel === 'oem' ? 'Kênh OEM' : 'Kênh phân phối'} · {describePromo(p)} · đến {ddmm(p.valid_to)} · đã áp {p.orders ?? 0} đơn
              </small>
            </div>
          ))}
        </div>
      )}
      <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }}>
        Khi lên đơn, chọn chương trình ở ô "Chương trình khuyến mại".
      </p>
    </Card>
  );
}

const KPI_GROUPS: Array<[string, string[]]> = [
  ['Doanh số', ['revenue', 'forecast', 'buyers', 'aov', 'skuPer']],
  ['Giữ khách và công nợ', ['returning', 'newFirst', 'late', 'dormant', 'debt30']],
  ['Chăm khách', ['dataWon', 'speed', 'carePerDay', 'apptOnTime', 'quoteWon']],
];
/** 15 chỉ số KPI dạng thẻ, chia 3 nhóm; thẻ chưa đạt viền đỏ. */
function KpiCards({ metrics, onDrill }: { metrics: Metric[]; onDrill?: (m: Metric) => void }) {
  const byKey = new Map(metrics.map((m) => [m.key, m]));
  return (
    <>
      {KPI_GROUPS.map(([title, keys]) => {
        const G = keys.map((k) => byKey.get(k)).filter(Boolean) as Metric[];
        const rated = G.filter((m) => m.ok != null);
        return (
          <div key={title} className="dq-kgrp">
            <h4>
              {title} <span className="muted">đạt {rated.filter((m) => m.ok).length}/{rated.length}</span>
            </h4>
            <div className="dq-kcards">
              {G.map((m) => {
                const w =
                  m.ok == null || m.actual == null || m.need == null
                    ? 0
                    : m.cmp === '<='
                      ? m.actual <= m.need
                        ? 100
                        : (m.need / m.actual) * 100
                      : Math.min(100, m.need ? (m.actual / m.need) * 100 : 100);
                const needTxt = m.need == null ? 'chưa đặt' : `${m.cmp === '>=' ? '≥' : '≤'} ${num(m.need, m.unit)}${m.needNote ? ` (${m.needNote})` : ''}`;
                return (
                  <div key={m.key} className={`dq-kc${m.ok === false ? ' bad' : ''}`}>
                    <span className="pk-lb dq-1l" title={m.label}>
                      {m.label}
                    </span>
                    <b>{num(m.actual, m.unit)}</b>
                    <span className="dq-1l muted" style={{ fontSize: 12 }} title={needTxt}>
                      Mục tiêu: {needTxt}
                    </span>
                    <div className="dq-bar" style={m.ok == null ? { visibility: 'hidden' } : undefined}>
                      <i style={{ width: `${w}%`, background: m.ok ? '#16a34a' : '#e5383b' }} />
                    </div>
                    <div className="dq-kft">
                      <span className={m.ok == null ? 'muted' : m.ok ? 'pk-up' : 'pk-dn'}>{m.ok == null ? 'Theo dõi' : m.ok ? '✓ Đạt' : '✕ Chưa đạt'}</span>
                      {m.drill && onDrill && (
                        <button className="dq-link" onClick={() => onDrill(m)}>
                          Xem khách ›
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}

/** 7 ô số trên cùng (dùng cho Báo cáo kinh doanh và trang một màn hình). */
function KdTiles({ d, open }: { d: Report; open: (t: string, k: string) => void }) {
  const T = d.tiles;
  return (
    <>
      <div className="pk-tiles dq-t7">
        <Tile label="Doanh số" value={short(d.revenue)}>
          <Delta now={d.revenue} prev={d.prev_revenue} />
        </Tile>
        {/* Doanh thu dự kiến (chị Hoa 07/12): doanh số đã xuất + đơn đã duyệt chưa xuất kho */}
        <Tile label="Doanh thu dự kiến" value={short(d.revenue + d.pending.revenue)}>
          <span className="pk-c muted">{d.pending.n ? `gồm ${d.pending.n} đơn chờ xuất ${short(d.pending.revenue)}` : 'không có đơn chờ xuất'}</span>
          {d.awaiting.n > 0 && <span className="pk-c muted">chưa tính {d.awaiting.n} đơn chờ duyệt {short(d.awaiting.revenue)}</span>}
        </Tile>
        <Tile label="Số đơn" value={String(T.orders)}>
          <Delta now={T.orders} prev={T.prev_orders} />
        </Tile>
        <Tile label="Khách mua" value={String(T.buyers)} onClick={() => open('Khách mua trong kỳ', 'buyers')}>
          <Delta now={T.buyers} prev={T.prev_buyers} />
        </Tile>
        <Tile label="Giá trị đơn TB" value={short(T.aov)}>
          <Delta now={T.aov} prev={T.prev_aov} />
        </Tile>
        <Tile label="Khách mới" value={String(T.new_first)} onClick={() => open('Khách mới chốt đơn đầu', 'newFirst')}>
          <Delta now={T.new_first} prev={T.prev_new_first} />
        </Tile>
        <Tile label="Khách quay lại" value={pct(T.returning)} onClick={() => open('Khách mua kỳ trước, kỳ này chưa mua', 'notReturned')}>
          <Delta now={T.returning} prev={T.prev_returning} points />
        </Tile>
      </div>
    </>
  );
}

function KdView({ d, channel, board, open, setDrill }: { d: Report; channel: Channel; board: Record<string, BoardCol> | undefined; open: (t: string, k: string) => void; setDrill: (x: { title: string; items: Drill[] }) => void }) {
  const [allProducts, setAllProducts] = useState(false);
  const ss = d.seg.rows.reduce((s, g) => s + g.revenue, 0) || 1;
  const segTitle = d.seg.kind === 'channel' ? 'Doanh số theo kênh' : d.seg.kind === 'customer' ? 'Doanh số theo khách OEM' : 'Doanh số theo cấp khách';
  return (
    <>
      <KdTiles d={d} open={open} />
      <GoalCard d={d} />
      <MoneyCard d={d} channel={channel} onOpen={() => open('Khách có nợ quá 30 ngày', 'debt30')} />
      <div className="dq-g2">
        <TeamCard d={d} />
        <AlertsCard />
      </div>
      <div className="grid-2">
        <Card title="Doanh số theo tuần, 8 tuần gần nhất" action={<span className="muted">vạch đỏ = mục tiêu mỗi tuần</span>}>
          <WeekChart weeks={d.weeks} need={d.week_need} />
        </Card>
        <Card title="Khách theo vòng đời">{board ? <Lifecycle board={board} onOpen={(title, items) => setDrill({ title, items })} /> : <p className="muted">Đang tải…</p>}</Card>
      </div>
      {/* Chị Hoa 07/12: hai bảng dàn từng hàng, không chia đôi; mỗi bảng hiện khoảng 5 dòng, trượt xuống xem thêm. */}
      <div className="stack">
        <Card title="Top 10 sản phẩm theo doanh số" bodyClass="" action={d.products.length ? <button className="btn sm" onClick={() => setAllProducts(true)}>Chi tiết</button> : undefined}>
          <div className="table-wrap dq-5r">
            <ProductTable rows={d.products.slice(0, 10)} total={d.products.reduce((s, p) => s + (p.revenue || 0), 0)} />
          </div>
        </Card>
        <Card title={segTitle} bodyClass="">
          <div className="table-wrap dq-5r">
            <table className="pk">
              <thead>
                <tr>
                  <th>{d.seg.kind === 'channel' ? 'Kênh' : d.seg.kind === 'customer' ? 'Khách OEM' : 'Cấp'}</th>
                  <th>Doanh số</th>
                  <th>Tỷ trọng</th>
                  <th>{d.seg.kind === 'customer' ? 'Số đơn' : 'Khách mua'}</th>
                </tr>
              </thead>
              <tbody>
                {d.seg.rows.map((r) => (
                  <tr key={r.name}>
                    <td>{r.name}</td>
                    <td>{short(r.revenue)}</td>
                    <td>{Math.round((r.revenue / ss) * 100)}%</td>
                    <td>{d.seg.kind === 'customer' ? r.orders : r.buyers}</td>
                  </tr>
                ))}
                {!d.seg.rows.length && (
                  <tr>
                    <td colSpan={4} className="muted">
                      Chưa có đơn xuất kho trong kỳ.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      {allProducts && (
        <Modal title={`Doanh số từng sản phẩm (${d.products.length} mã)`} onClose={() => setAllProducts(false)} wide>
          <div className="modal-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Chỉ tính phần bán, không tính hàng tặng.
            </p>
            <div className="table-wrap">
              <ProductTable rows={d.products} total={d.products.reduce((s, p) => s + (p.revenue || 0), 0)} />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

/** Kênh phân phối, Kênh OEM một màn hình (CEO duyệt demo 12/12, web vận hành; OEM chia vòng tròn theo khách OEM): bỏ 3 tab, gom theo khung trang CSKH.
 *  7 ô số → doanh số theo cấp khách + 4 ô bấm Xem chi tiết + cột Việc cần làm (kéo xuống xem tiếp)
 *  → doanh số 8 tuần + xếp hạng sale (bấm dòng xem KPI) → Sản phẩm, Báo cáo sale đầy đủ, Khuyến mại (bấm mở). Không bỏ khối nào. */
const SEG_C = ['#4b54d1', '#7a5af8', '#a9aef0', '#e07b39', '#2f9e6b', '#c2410c', '#8a8799'];
function OnePage({ d, channel, mode, board, open, setDrill, from, to }: { d: Report; channel: Channel; mode: 'sales' | 'admin'; board: Record<string, BoardCol> | undefined; open: (t: string, k: string) => void; setDrill: (x: { title: string; items: Drill[] }) => void; from: string; to: string }) {
  const [det, setDet] = useState('');
  const [kpi, setKpi] = useState('');
  const [spOpen, setSpOpen] = useState(false);
  const [allProducts, setAllProducts] = useState(false);
  const debts = useApi<unknown[]>(`/api/debts?channel=${channel}`);
  const DT = debts.meta?.totals as DebtTotals | undefined;
  const ss = d.seg.rows.reduce((a, g) => a + g.revenue, 0);
  let acc = 0;
  const grad = ss
    ? d.seg.rows.map((r, i) => { const a = acc; acc += (r.revenue / ss) * 100; return `${SEG_C[i % SEG_C.length]} ${a}% ${acc}%`; }).join(',')
    : '#eef0f5 0 100%';
  const pv = d.products.reduce((a, p) => a + (p.revenue || 0), 0);
  const top3 = d.products.slice(0, 3);
  const life = LIFE.map(([n, cells]) => [n, cells.reduce((a, k) => a + (board?.[k]?.length ?? 0), 0)] as const);
  const lifeAll = life.reduce((a, x) => a + x[1], 0);
  const S = [...d.staff].sort((a, b) => b.revenue - a.revenue);
  const ks = S.find((s) => s.id === kpi);
  const goalP = d.month_target ? Math.round((d.month_revenue / d.month_target) * 100) : null;
  const tile = (k: string, h: string, v: string, sub: string, rows: Array<[string, React.ReactNode]>) => (
    <div className={`card kpo-t${det === k ? ' sel' : ''}`}>
      <span className="pk-lb dq-1l kpl"><KpIco label={h} />{h}</span>
      <b className="kpo-v">{v}</b>
      <span className="pk-c muted">{sub}</span>
      <div className="kpo-li">{rows.map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}</div>
      <button className="kpo-go" onClick={() => {
        if (k === 'sp') { setSpOpen(true); setTimeout(() => document.getElementById('kpo-sp')?.scrollIntoView({ behavior: 'smooth' }), 50); return; }
        setDet(det === k ? '' : k);
      }}>Xem chi tiết ▾</button>
    </div>
  );
  return (
    <>
      <KdTiles d={d} open={open} />
      <div className="kpo-r1">
        <Card title={d.seg.kind === 'channel' ? 'Doanh số theo kênh' : d.seg.kind === 'customer' ? 'Doanh số theo khách OEM' : 'Doanh số theo cấp khách'}>
          <div className="kpo-donut" style={{ background: `conic-gradient(${grad})` }}>
            <div><b>{short(d.revenue)}</b><span>{d.tiles.buyers} khách mua</span></div>
          </div>
          <table className="pk kpo-seg">
            <thead><tr><th>{d.seg.kind === 'customer' ? 'Khách OEM' : d.seg.kind === 'channel' ? 'Kênh' : 'Cấp'}</th><th>Doanh số</th><th>Tỷ trọng</th><th>{d.seg.kind === 'customer' ? 'Số đơn' : 'Khách'}</th></tr></thead>
            <tbody>
              {d.seg.rows.map((r, i) => (
                <tr key={r.name}>
                  <td><i style={{ background: SEG_C[i % SEG_C.length] }} />{r.name}</td>
                  <td>{short(r.revenue)}</td>
                  <td>{ss ? Math.round((r.revenue / ss) * 100) : 0}%</td>
                  <td>{d.seg.kind === 'customer' ? r.orders : r.buyers}</td>
                </tr>
              ))}
              {!d.seg.rows.length && <tr><td colSpan={4} className="muted">Chưa có đơn xuất kho trong kỳ.</td></tr>}
            </tbody>
          </table>
        </Card>
        <div className="kpo-q">
          {tile('no', 'Thu tiền & công nợ', short(d.collected), 'tiền đã thu trong kỳ, kế toán đã xác nhận', [
            ['Công nợ chính thức', DT ? short(DT.receivable ?? DT.official_debt) : '…'],
            ['Nợ quá 30 ngày', <span className="pk-dn">{short(d.debt.d30)}</span>],
          ])}
          {tile('mt', 'Mục tiêu tháng', goalP == null ? 'Chưa đặt' : `${goalP}%`, goalP == null ? 'đặt ở Mục tiêu & luồng chăm' : `đã đạt ${short(d.month_revenue)} / ${short(d.month_target)}`, [
            ['Đã đạt (đã xuất kho)', short(d.month_revenue)],
            ['Dự báo cuối tháng', short(d.forecast)],
          ])}
          {tile('vd', 'Khách theo vòng đời', board ? `${life[1][1]} đang mua` : '…', board ? `${lifeAll} khách đang theo dõi` : 'đang tải', [
            ['Cần cứu', <span className="pk-dn">{board ? life[2][1] : '…'}</span>],
            ['Đang tìm hiểu · Kết thúc', board ? `${life[0][1]} · ${life[3][1]}` : '…'],
          ])}
          {tile('sp', 'Top 3 sản phẩm', pv ? `${Math.round((top3.reduce((a, p) => a + (p.revenue || 0), 0) / pv) * 100)}%` : '—', `doanh số đến từ ${top3.length} mã`,
            top3.map((p) => [p.name, short(p.revenue)] as [string, React.ReactNode]))}
        </div>
        <section className="card kpo-side">
          <div className="card-head"><h3>Việc cần làm</h3><span className="muted">kéo xuống xem tiếp</span></div>
          <div className="kpo-sc">
            <ActionStrip channel={channel} mode={mode} sales={d.sales} side />
            <AlertsCard bare />
          </div>
        </section>
      </div>
      {det === 'no' && <MoneyCard d={d} channel={channel} onOpen={() => open('Khách có nợ quá 30 ngày', 'debt30')} />}
      {det === 'mt' && <GoalCard d={d} />}
      {det === 'vd' && <Card title="Khách theo vòng đời">{board ? <Lifecycle board={board} onOpen={(title, items) => setDrill({ title, items })} /> : <p className="muted">Đang tải…</p>}</Card>}
      {det && <div className="kpo-close"><button className="btn sm" onClick={() => setDet('')}>Đóng chi tiết ✕</button></div>}
      <div className="kpo-r2">
        <Card title="Doanh số theo tuần, 8 tuần gần nhất" action={<span className="muted">vạch đỏ = mục tiêu mỗi tuần</span>}>
          <WeekChart weeks={d.weeks} need={d.week_need} />
        </Card>
        <Card title="Xếp hạng sale" action={<span className="muted">bấm một dòng xem KPI chi tiết</span>} bodyClass="">
          <div className="table-wrap">
            <table className="pk kpo-rk">
              <thead><tr><th>#</th><th>Sale</th><th>Doanh số</th><th>Dự kiến</th><th>Đã thu</th><th>Khách mua</th><th>Đạt KPI</th><th>Phụ trách</th><th>Việc quá hạn</th><th>Nợ &gt; 30 ngày</th></tr></thead>
              <tbody>
                {S.map((s, i) => (
                  <tr key={s.id} className={kpi === s.id ? 'sel' : undefined} style={{ cursor: 'pointer' }} onClick={() => setKpi(kpi === s.id ? '' : s.id)}>
                    <td>{i < 3 ? <span className={`kpo-md m${i + 1}`}>{i + 1}</span> : i + 1}</td>
                    <td><b>{s.name}</b></td>
                    <td><b>{short(s.revenue)}</b><br /><Delta now={s.revenue} prev={s.prev_revenue} /></td>
                    <td>{short(s.revenue + s.pending)}</td>
                    <td>{short(s.collected)}</td>
                    <td>{s.buyers}</td>
                    <td><b className={s.rated_n && s.ok_n / s.rated_n >= 0.5 ? 'pk-up' : 'pk-dn'}>{s.ok_n}/{s.rated_n}</b></td>
                    <td>{s.customers}</td>
                    <td className={s.overdue_tasks ? 'pk-dn' : undefined}>{s.overdue_tasks}</td>
                    <td className={s.debt30 ? 'pk-dn' : undefined}>{short(s.debt30)}</td>
                  </tr>
                ))}
                {!S.length && <tr><td colSpan={10} className="muted">Chưa có sale nào có số trong kỳ này.</td></tr>}
              </tbody>
            </table>
          </div>
          {ks && (
            <div className="kpo-kpi">
              <h3>KPI chi tiết · {ks.name} <span className="muted">đạt {ks.ok_n}/{ks.rated_n} chỉ số</span></h3>
              <KpiCards metrics={ks.metrics} />
            </div>
          )}
        </Card>
      </div>
      <details className="card kpo-dt" id="kpo-sp" open={spOpen} onToggle={(e) => setSpOpen((e.target as HTMLDetailsElement).open)}>
        <summary>Sản phẩm <span className="muted">· Top 10 theo doanh số</span></summary>
        <div className="table-wrap">
          <ProductTable rows={d.products.slice(0, 10)} total={pv} />
        </div>
        {d.products.length > 10 && <button className="btn sm" onClick={() => setAllProducts(true)}>Xem đủ {d.products.length} mã</button>}
      </details>
      <details className="card kpo-dt">
        <summary>Báo cáo sale đầy đủ <span className="muted">· đủ chỉ số từng sale, việc của đội ngũ</span></summary>
        <SaleView d={d} channel={channel} from={from} to={to} setDrill={setDrill} />
        <TeamCard d={d} />
      </details>
      <details className="card kpo-dt">
        <summary>Khuyến mại <span className="muted">· theo dõi chương trình của kênh</span></summary>
        <PromoTracking channel={channel} />
      </details>
      {allProducts && (
        <Modal title={`Doanh số từng sản phẩm (${d.products.length} mã)`} onClose={() => setAllProducts(false)} wide>
          <div className="modal-body">
            <div className="table-wrap">
              <ProductTable rows={d.products} total={pv} />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

type ProductRow = { sku: string; name: string; revenue: number; qty: number; orders: number; buyers: number };
/** Bảng doanh số từng mã sản phẩm (không tính hàng tặng): dùng cho Top 10 và cửa sổ Chi tiết. */
function ProductTable({ rows, total }: { rows: ProductRow[]; total: number }) {
  return (
    <table className="pk">
      <thead>
        <tr>
          <th>#</th>
          <th className="l">Mã</th>
          <th className="l">Sản phẩm</th>
          <th>Doanh số</th>
          <th>Tỷ trọng</th>
          <th>Số lượng bán</th>
          <th>Số đơn</th>
          <th>Khách mua</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p, i) => (
          <tr key={p.sku}>
            <td className="l">{i + 1}</td>
            <td className="l">{p.sku}</td>
            <td className="l">{p.name}</td>
            <td>{short(p.revenue)}</td>
            <td>{total ? Math.round(((p.revenue || 0) / total) * 100) : 0}%</td>
            <td>{formatVndNumber(Math.round(p.qty || 0))}</td>
            <td>{p.orders}</td>
            <td>{p.buyers}</td>
          </tr>
        ))}
        {!rows.length && (
          <tr>
            <td colSpan={8} className="muted">
              Chưa có đơn xuất kho trong kỳ.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

function SaleView({ d, channel, from, to, setDrill }: { d: Report; channel: Channel; from: string; to: string; setDrill: (x: { title: string; items: Drill[] }) => void }) {
  const [pick, setPick] = useState(0);
  const S = d.staff;
  const sel = S[Math.min(pick, S.length - 1)];
  // Danh sách khách sau từng thẻ KPI của một sale: lấy từ báo cáo riêng của sale đó.
  const one = useApi<Report>(sel ? `/api/kpp/report?from=${from}&to=${to}&channel=${channel}&owner=${sel.id}` : null);
  const by = (s: Staff, k: string) => s.metrics.find((m) => m.key === k)?.ok;
  const cell = (s: Staff, k: string, txt: string) => <td className={by(s, k) === false ? 'pk-dn' : undefined}>{txt}</td>;
  const sum = (f: (s: Staff) => number) => S.reduce((a, s) => a + (f(s) || 0), 0);
  if (!S.length) return <p className="muted">Chưa có sale nào có số trong kỳ này.</p>;
  return (
    <>
      <Card bodyClass="">
        <div className="table-wrap">
          <table className="pk">
            <thead>
              <tr>
                <th>Sale</th>
                <th>Đạt KPI</th>
                <th>Doanh số</th>
                <th>Doanh thu dự kiến</th>
                <th>% mục tiêu</th>
                <th>Tiền đã thu</th>
                <th>Khách phụ trách</th>
                <th>Việc quá hạn</th>
                <th>Khách mua</th>
                <th>Giá trị đơn</th>
                <th>Mã hàng / đơn</th>
                <th>Khách cũ quay lại</th>
                <th>Khách mới</th>
                <th>Quá hạn đặt lại</th>
                <th>Ngủ đông</th>
                <th>Data thành đơn</th>
                <th>Gọi data mới</th>
                <th>Lần chăm / ngày</th>
                <th>Hẹn đúng hạn</th>
                <th>Báo giá thành đơn</th>
                <th>Nợ quá 30 ngày</th>
              </tr>
            </thead>
            <tbody>
              {S.map((s, i) => (
                <tr key={s.id} onClick={() => setPick(i)} style={{ cursor: 'pointer' }} className={s === sel ? 'dq-pick' : undefined}>
                  <td>{s.name}</td>
                  <td className={s.rated_n && s.ok_n / s.rated_n >= 0.7 ? 'pk-up' : 'pk-dn'}>
                    {s.ok_n}/{s.rated_n}
                  </td>
                  <td>
                    {short(s.revenue)}
                    <Delta now={s.revenue} prev={s.prev_revenue} />
                  </td>
                  <td>
                    {short(s.revenue + (s.pending || 0))}
                    {s.pending ? <span className="pk-c muted">gồm {short(s.pending)} chờ xuất</span> : null}
                    {s.awaiting ? <span className="pk-c muted">chưa tính {short(s.awaiting)} chờ duyệt</span> : null}
                  </td>
                  <td>{s.target_pct == null ? <span className="muted">chưa đặt</span> : pct(s.target_pct)}</td>
                  <td>{short(s.collected)}</td>
                  <td>{s.customers}</td>
                  <td className={s.overdue_tasks ? 'pk-dn' : undefined}>{s.overdue_tasks}</td>
                  {cell(s, 'buyers', String(s.buyers))}
                  {cell(s, 'aov', short(s.aov))}
                  {cell(s, 'skuPer', dec(s.sku_per))}
                  {cell(s, 'returning', pct(s.returning))}
                  {cell(s, 'newFirst', String(s.new_first))}
                  {cell(s, 'late', String(s.late))}
                  <td>{s.dormant}</td>
                  <td>{pct(s.data_won)}</td>
                  {cell(s, 'speed', s.speed == null ? '—' : `${dec(s.speed)} ngày`)}
                  {cell(s, 'carePerDay', dec(s.care_per_day))}
                  {cell(s, 'apptOnTime', pct(s.appt_on_time))}
                  {cell(s, 'quoteWon', pct(s.quote_won))}
                  {cell(s, 'debt30', short(s.debt30))}
                </tr>
              ))}
              <tr className="dq-tot">
                <td>Cộng</td>
                <td />
                <td>{short(sum((s) => s.revenue))}</td>
                <td>{short(sum((s) => s.revenue + (s.pending || 0)))}</td>
                <td>{sum((s) => s.target) ? pct((sum((s) => s.revenue) / sum((s) => s.target)) * 100) : '—'}</td>
                <td>{short(sum((s) => s.collected))}</td>
                <td>{sum((s) => s.customers)}</td>
                <td>{sum((s) => s.overdue_tasks)}</td>
                <td>{sum((s) => s.buyers)}</td>
                <td />
                <td />
                <td />
                <td>{sum((s) => s.new_first)}</td>
                <td>{sum((s) => s.late)}</td>
                <td>{sum((s) => s.dormant)}</td>
                <td />
                <td />
                <td />
                <td />
                <td />
                <td>{short(sum((s) => s.debt30))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
      {sel && (
        <Card
          title={`${sel.name} · KPI chi tiết`}
          action={
            <b>
              Đạt {sel.ok_n}/{sel.rated_n} chỉ số
            </b>
          }
        >
          <KpiCards
            metrics={sel.metrics}
            onDrill={(m) => {
              const items = one.data?.drills[m.drill ?? ''];
              if (items) setDrill({ title: `${sel.name} · ${m.label}`, items });
            }}
          />
        </Card>
      )}
    </>
  );
}

export function KppReportPage({ mode }: { mode: 'sales' | 'admin' }) {
  const { can } = useAuth();
  const manager = can('dashboard.manager');
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const kenh = sp.get('kenh');
  // Bỏ nút "Tất cả": quản lý xem từng kênh, mặc định Kênh phân phối (chị Hoa 07/12).
  const channel: Channel = kenh === 'oem' ? 'oem' : 'pp';
  // Kết quả kinh doanh › Kênh phân phối / Kênh OEM: mỗi trang đúng một kênh, không chuyển sang gộp (chị Hoa 07/12).
  const locked = sp.get('khoa') === '1';
  const view = (sp.get('xem') as 'kd' | 'sale' | 'km') || 'kd';
  const setQ = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    n.set(k, v);
    setSp(n, { replace: true });
  };
  // Kỳ theo ô thời gian trên thanh trên cùng của web, trang không có ô chọn riêng.
  const { from, to } = useHubPeriod();
  // Sale: báo cáo của chính mình (máy chủ tự lọc), cả hai kênh.
  const ch = manager ? channel : 'all';
  // Quản lý: luôn tải để dải Cần xử lý ngay có danh sách sale, kể cả khi xem Báo cáo khuyến mại.
  const rep = useApi<Report>(`/api/kpp/report?from=${from}&to=${to}&channel=${ch}`);
  const board = useApi<Record<string, BoardCol>>(view === 'kd' ? `/api/kpp/board?channel=${ch}` : null);
  const [drill, setDrill] = useState<{ title: string; items: Drill[] } | null>(null);
  const d = rep.data;
  const open = (title: string, key: string) => d?.drills[key] && setDrill({ title, items: d.drills[key] });

  return (
    <div className="stack">
      {manager && locked ? (
        <StateBlock loading={rep.loading && !d} error={rep.error}>
          {d && <OnePage d={d} channel={channel} mode={mode} board={board.data ?? undefined} open={open} setDrill={setDrill} from={from} to={to} />}
        </StateBlock>
      ) : manager ? (
        <>
          {!locked && <div className="dq-chips">
            <span className="muted">Xem kênh:</span>
            {CHANNELS.map(([k, n]) => (
              <button key={k} className={channel === k ? 'on' : ''} onClick={() => setQ('kenh', k)}>
                {n}
              </button>
            ))}
          </div>}
          {d && <ActionStrip channel={channel} mode={mode} sales={d.sales} />}
          <div className="dq-tabs">
            {(
              [
                ['kd', 'Báo cáo kinh doanh'],
                ['sale', 'Báo cáo sale'],
                ['km', 'Báo cáo khuyến mại'],
              ] as const
            ).map(([k, n]) => (
              <button key={k} className={view === k ? 'on' : ''} onClick={() => setQ('xem', k)}>
                {n}
              </button>
            ))}
          </div>
          {view === 'km' ? (
            <PromoTracking channel={channel} />
          ) : (
            <StateBlock loading={rep.loading && !d} error={rep.error}>
              {d &&
                (view === 'sale' ? (
                  <SaleView d={d} channel={channel} from={from} to={to} setDrill={setDrill} />
                ) : (
                  <KdView d={d} channel={channel} board={board.data ?? undefined} open={open} setDrill={setDrill} />
                ))}
            </StateBlock>
          )}
        </>
      ) : (
        <>
          <StateBlock loading={rep.loading && !d} error={rep.error}>
            {d && (
              <>
                <GoalCard d={d} mine />
                <MyTodo mode={mode} />
                <Card title="KPI của tôi" action={<span className="muted">so với mục tiêu, tính tới hôm nay</span>}>
                  <KpiCards metrics={d.metrics} onDrill={(m) => m.drill && open(m.label, m.drill)} />
                </Card>
                <div className="dq-g2">
                  <MyCustomers mode={mode} />
                  <MyPromos />
                </div>
                <div className="grid-2">
                  <Card title="Doanh số theo tuần, 8 tuần gần nhất" action={<span className="muted">vạch đỏ = mục tiêu mỗi tuần</span>}>
                    <WeekChart weeks={d.weeks} need={d.week_need} />
                  </Card>
                  <Card title="Khách theo vòng đời">{board.data ? <Lifecycle board={board.data} onOpen={(title, items) => setDrill({ title, items })} /> : <p className="muted">Đang tải…</p>}</Card>
                </div>
              </>
            )}
          </StateBlock>
        </>
      )}

      {drill && (
        <Modal title={`${drill.title} (${drill.items.length})`} onClose={() => setDrill(null)} wide>
          <div className="modal-body">
            {drill.items.length === 0 ? (
              <p className="muted">Không có khách nào.</p>
            ) : (
              <div className="table-wrap">
                <table className="data compact">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Khách</th>
                      <th>Chi tiết</th>
                      <th>Sale</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drill.items.map((x) => (
                      <tr key={x.id} style={{ cursor: 'pointer' }} onClick={() => navigate(x.kind === 'lead' ? `/${mode}/leads?open=${x.id}` : `/${mode}/customers/${x.id}`)}>
                        <td className="nowrap muted">{x.code ?? '—'}</td>
                        <td className="rowlink">{x.name}</td>
                        <td>{x.detail}</td>
                        <td className="nowrap">{x.owner_name ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
