/**
 * Dashboard quản trị Kênh phân phối & Kênh OEM (quản lý) / Kết quả của tôi (sale).
 * Chị Hoa duyệt bản mẫu 06/12/2026 (thay báo cáo vòng tròn 05/12): bỏ hết vòng tròn; nút chọn kênh Tất cả / Kênh phân phối / Kênh OEM;
 * 3 nút Báo cáo kinh doanh, Báo cáo sale (đủ 15 chỉ số KPI, thẻ theo 3 nhóm), Báo cáo khuyến mại; dùng chữ "Mục tiêu".
 * Bấm số nào cũng ra danh sách khách đứng sau số đó (với các số có danh sách).
 */
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { vnDate } from '@shared/datetime';
import { formatVndNumber } from '@shared/money';
import { useApi } from '../lib/hooks';
import { Card, Modal, StateBlock } from '../components/ui';
import { useAuth } from '../components/AuthProvider';
import { PromoTracking } from './KppPromoPage';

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
  debt: { total: number; d30: number; customers30: number; limit30: number };
  groups: Array<{ name: string; revenue: number; qty: number }>;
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
type Period = '30' | 'month' | 'prev' | 'week';

const CHANNELS: Array<[Channel, string]> = [
  ['all', 'Tất cả'],
  ['pp', 'Kênh phân phối'],
  ['oem', 'Kênh OEM'],
];
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function rangeOf(p: Period): [string, string] {
  const t = vnDate();
  if (p === 'month') return [t.slice(0, 8) + '01', t];
  if (p === 'prev') {
    const end = addDays(t.slice(0, 8) + '01', -1);
    return [end.slice(0, 8) + '01', end];
  }
  if (p === 'week') {
    const dow = (new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7;
    return [addDays(t, -dow), t];
  }
  return [addDays(t, -29), t];
}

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
      <span className="pk-lb dq-1l">{label}</span>
      <span className="pk-v">{value}</span>
      {children}
    </button>
  );
}

function WeekChart({ weeks, need }: { weeks: Report['weeks']; need: number }) {
  const max = Math.max(need, ...weeks.map((w) => w.revenue), 1);
  const W = 640;
  const H = 220;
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
            <span className="pk-lb dq-1l">{n}</span>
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

function DebtCard({ d, onOpen }: { d: Report; onOpen: () => void }) {
  const ok = d.debt.d30 <= d.debt.limit30;
  return (
    <Card title="Công nợ">
      <div className="dq-st4">
        <div>
          <span className="pk-lb">Tổng công nợ</span>
          <b>{short(d.debt.total)}</b>
        </div>
        <div>
          <span className="pk-lb">Nợ quá 30 ngày</span>
          <b className="pk-dn">{short(d.debt.d30)}</b>
        </div>
        <div>
          <span className="pk-lb">Mục tiêu nợ quá 30 ngày</span>
          <b>≤ {short(d.debt.limit30)}</b>
          <span className={`pk-c ${ok ? 'pk-up' : 'pk-dn'}`}>
            {ok ? '✓ Đạt' : '✕ Chưa đạt'} · {d.thresholds.debt30_pct ?? 10}% doanh số
          </span>
        </div>
        <div>
          <button className="dq-link" onClick={onOpen}>
            <span className="pk-lb">Khách nợ quá 30 ngày</span>
            <b>{d.debt.customers30} khách ›</b>
          </button>
        </div>
      </div>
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

function KdView({ d, board, open, setDrill }: { d: Report; board: Record<string, BoardCol> | undefined; open: (t: string, k: string) => void; setDrill: (x: { title: string; items: Drill[] }) => void }) {
  const T = d.tiles;
  const gs = d.groups.reduce((s, g) => s + (g.revenue || 0), 0) || 1;
  const ss = d.seg.rows.reduce((s, g) => s + g.revenue, 0) || 1;
  const segTitle = d.seg.kind === 'channel' ? 'Doanh số theo kênh' : d.seg.kind === 'customer' ? 'Doanh số theo khách OEM' : 'Doanh số theo cấp khách';
  return (
    <>
      <div className="pk-tiles">
        <Tile label="Doanh số" value={short(d.revenue)}>
          <Delta now={d.revenue} prev={d.prev_revenue} />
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
      <GoalCard d={d} />
      <DebtCard d={d} onOpen={() => open('Khách có nợ quá 30 ngày', 'debt30')} />
      <div className="grid-2">
        <Card title="Doanh số theo tuần, 8 tuần gần nhất" action={<span className="muted">vạch đỏ = mục tiêu mỗi tuần</span>}>
          <WeekChart weeks={d.weeks} need={d.week_need} />
        </Card>
        <Card title="Khách theo vòng đời">{board ? <Lifecycle board={board} onOpen={(title, items) => setDrill({ title, items })} /> : <p className="muted">Đang tải…</p>}</Card>
      </div>
      <div className="grid-2">
        <Card title="Doanh số theo nhóm sản phẩm" bodyClass="">
          <div className="table-wrap">
            <table className="pk">
              <thead>
                <tr>
                  <th>Nhóm</th>
                  <th>Doanh số</th>
                  <th>Tỷ trọng</th>
                  <th>Số lượng</th>
                </tr>
              </thead>
              <tbody>
                {d.groups.map((g) => (
                  <tr key={g.name}>
                    <td>{g.name}</td>
                    <td>{short(g.revenue)}</td>
                    <td>{Math.round(((g.revenue || 0) / gs) * 100)}%</td>
                    <td>{formatVndNumber(Math.round(g.qty || 0))}</td>
                  </tr>
                ))}
                {!d.groups.length && (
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
        <Card title={segTitle} bodyClass="">
          <div className="table-wrap">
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
    </>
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
                <th>% mục tiêu</th>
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
                  <td>{s.target_pct == null ? <span className="muted">chưa đặt</span> : pct(s.target_pct)}</td>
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
                <td>{sum((s) => s.target) ? pct((sum((s) => s.revenue) / sum((s) => s.target)) * 100) : '—'}</td>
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
  const channel: Channel = kenh === 'pp' || kenh === 'oem' ? kenh : 'all';
  const view = (sp.get('xem') as 'kd' | 'sale' | 'km') || 'kd';
  const setQ = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    n.set(k, v);
    setSp(n, { replace: true });
  };
  const [period, setPeriod] = useState<Period>('month');
  const [from, to] = useMemo(() => rangeOf(period), [period]);
  // Sale: báo cáo của chính mình (máy chủ tự lọc), cả hai kênh.
  const ch = manager ? channel : 'all';
  const rep = useApi<Report>(view === 'km' && manager ? null : `/api/kpp/report?from=${from}&to=${to}&channel=${ch}`);
  const board = useApi<Record<string, BoardCol>>(view === 'kd' ? `/api/kpp/board?channel=${ch}` : null);
  const [drill, setDrill] = useState<{ title: string; items: Drill[] } | null>(null);
  const d = rep.data;
  const open = (title: string, key: string) => d?.drills[key] && setDrill({ title, items: d.drills[key] });

  const periodSel = (
    <select className="select" value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Khoảng thời gian">
      <option value="month">Tháng này</option>
      <option value="prev">Tháng trước</option>
      <option value="30">30 ngày qua</option>
      <option value="week">Tuần này</option>
    </select>
  );

  return (
    <div className="stack">
      {manager ? (
        <>
          <div className="page-head">
            <div>
              <h2>Dashboard quản trị</h2>
              <p className="muted">Doanh số tính theo ngày kho xuất hàng, đã trừ chiết khấu, không tính phí vận chuyển. Đơn chưa xuất chưa tính.</p>
            </div>
            <div className="actions">
              {mode === 'admin' && (
                <button className="btn" onClick={() => navigate('/admin/reports')} title="Bảng số Dashboard kinh doanh trước đây">
                  Bảng số cũ
                </button>
              )}
              {view !== 'km' && periodSel}
            </div>
          </div>
          <div className="dq-chips">
            <span className="muted">Xem kênh:</span>
            {CHANNELS.map(([k, n]) => (
              <button key={k} className={channel === k ? 'on' : ''} onClick={() => setQ('kenh', k)}>
                {n}
              </button>
            ))}
          </div>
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
            <PromoTracking />
          ) : (
            <StateBlock loading={rep.loading && !d} error={rep.error}>
              {d &&
                (view === 'sale' ? (
                  <SaleView d={d} channel={channel} from={from} to={to} setDrill={setDrill} />
                ) : (
                  <KdView d={d} board={board.data ?? undefined} open={open} setDrill={setDrill} />
                ))}
            </StateBlock>
          )}
        </>
      ) : (
        <>
          <div className="page-head">
            <div>
              <h2>Kết quả của tôi</h2>
              <p className="muted">Doanh số tính theo ngày kho xuất hàng · đơn chưa xuất chưa tính</p>
            </div>
            <div className="actions">{periodSel}</div>
          </div>
          <StateBlock loading={rep.loading && !d} error={rep.error}>
            {d && (
              <>
                <GoalCard d={d} mine />
                <Card title="KPI của tôi" action={<span className="muted">so với mục tiêu, tính tới hôm nay</span>}>
                  <KpiCards metrics={d.metrics} onDrill={(m) => m.drill && open(m.label, m.drill)} />
                </Card>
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
