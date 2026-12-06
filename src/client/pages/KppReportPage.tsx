/**
 * Báo cáo Kênh phân phối (quản lý) / Kết quả của tôi (sale) — chị Hoa duyệt bản demo 05/12/2026.
 * Vòng tròn mức đạt, ô số so kỳ trước, doanh số 8 tuần, khách theo vòng đời, bảng chỉ số, so sánh nhân sự.
 * Bấm số nào cũng ra danh sách khách đứng sau số đó (với các số có danh sách).
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
interface Report {
  from: string;
  to: string;
  rings: { target_pct: number | null; forecast_pct: number | null; returning_pct: number | null; appt_pct: number | null };
  tiles: { buyers: number; prev_buyers: number; aov: number; prev_aov: number; new_first: number; prev_new_first: number; debt30: number };
  revenue: number;
  target: number;
  month_target: number;
  forecast: number;
  metrics: Metric[];
  weeks: Array<{ from: string; to: string; revenue: number }>;
  week_need: number;
  staff: Array<{
    id: string;
    name: string;
    revenue: number;
    target: number;
    target_pct: number | null;
    buyers: number;
    new_first: number;
    aov: number;
    late: number;
    care_per_day: number;
    appt_on_time: number | null;
  }>;
  drills: Record<string, Drill[]>;
  sales: Array<{ id: string; name: string }>;
  thresholds: Record<string, number>;
}
type BoardCol = Array<{ id: string; kind: 'lead' | 'customer'; code: string; name: string; owner_name: string | null; info?: string }>;

type Period = '30' | 'month' | 'prev' | 'week';
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function rangeOf(p: Period): [string, string] {
  const t = vnDate();
  if (p === 'month') return [t.slice(0, 8) + '01', t];
  if (p === 'prev') {
    const first = t.slice(0, 8) + '01';
    const end = addDays(first, -1);
    return [end.slice(0, 8) + '01', end];
  }
  if (p === 'week') {
    const dow = (new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7;
    return [addDays(t, -dow), t];
  }
  return [addDays(t, -29), t];
}

const money = (v: number | null | undefined) => (v == null ? '—' : formatVndNumber(Math.round(v)));
const short = (v: number) => (Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(1).replace('.', ',') + ' tỷ' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' tr' : formatVndNumber(Math.round(v)));
const pct = (v: number | null | undefined) => (v == null ? '—' : Math.round(v) + '%');
const num = (v: number | null | undefined, unit: string) =>
  v == null ? '—' : unit === 'đ' ? money(v) : unit === '%' ? pct(v) : (Math.round(v * 10) / 10).toString().replace('.', ',') + ' ' + unit;
const GREEN = '#17804a';
const RED = '#d92d20';

function Ring({ value, label, need, onClick }: { value: number | null; label: string; need: string; onClick?: () => void }) {
  const ok = value != null && value >= parseFloat(need);
  const p = Math.max(0, Math.min(100, value ?? 0));
  const r = 42;
  const c = 2 * Math.PI * r;
  const color = value == null ? '#d0d5dd' : ok ? GREEN : RED;
  return (
    <button className="card" onClick={onClick} style={{ padding: 14, textAlign: 'center', cursor: onClick ? 'pointer' : 'default', border: '1px solid var(--line)' }}>
      <svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label={`${label} ${pct(value)}`}>
        <circle cx="55" cy="55" r={r} fill="none" stroke="#eef0f4" strokeWidth="11" />
        <circle cx="55" cy="55" r={r} fill="none" stroke={color} strokeWidth="11" strokeDasharray={`${(c * p) / 100} ${c}`} transform="rotate(-90 55 55)" strokeLinecap="round" />
        <text x="55" y="61" textAnchor="middle" fontSize="20" fontWeight="700" fill="#1f2550">
          {pct(value)}
        </text>
      </svg>
      <div style={{ fontWeight: 600 }}>{label}</div>
      <div className="muted" style={{ fontSize: 12 }}>
        Cần ≥ {need} · {value == null ? 'Chưa có số' : ok ? '✓ Đạt' : '✕ Chưa đạt'}
      </div>
    </button>
  );
}

function Tile({ label, value, now, prev, lowerBetter, hint, onClick }: { label: string; value: string; now: number; prev?: number; lowerBetter?: boolean; hint?: string; onClick?: () => void }) {
  const diff = prev ? ((now - prev) / prev) * 100 : null;
  const good = diff == null ? null : lowerBetter ? diff <= 0 : diff >= 0;
  return (
    <button className="kpi" onClick={onClick} style={{ textAlign: 'left', cursor: onClick ? 'pointer' : 'default', border: '1px solid var(--line)' }}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      <div className="hint" style={{ color: good == null ? undefined : good ? GREEN : RED }}>
        {diff == null ? hint ?? 'Kỳ trước chưa có số' : `${diff >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(diff))}% so kỳ trước`}
      </div>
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
          <rect x={i * bw + 12} y={y(w.revenue)} width={bw - 24} height={H - 30 - y(w.revenue)} rx="5" fill={need && w.revenue >= need ? GREEN : '#5b4bdb'}>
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
      {need > 0 && (
        <>
          <line x1="0" x2={W} y1={y(need)} y2={y(need)} stroke={RED} strokeDasharray="6 4" />
          <text x={W - 4} y={y(need) - 4} textAnchor="end" fontSize="11" fill={RED}>
            Mức cần {short(need)}/tuần
          </text>
        </>
      )}
    </svg>
  );
}

const GROUPS: Array<[string, string, string[]]> = [
  ['Đang tìm hiểu', '#3d8bd9', ['NEW', 'CONTACTED', 'QUOTED', 'NEGOTIATING']],
  ['Đang mua', GREEN, ['FIRST', 'REGULAR']],
  ['Cần cứu', '#f0a020', ['LATE', 'DORMANT']],
  ['Kết thúc', '#8a8799', ['LOST_LEAD', 'LOST_CUSTOMER']],
];
const CELL_LABELS: Record<string, string> = {
  NEW: 'Mới vào',
  CONTACTED: 'Đã liên hệ',
  QUOTED: 'Đã báo giá',
  NEGOTIATING: 'Thương lượng',
  FIRST: 'Mới mua',
  REGULAR: 'Mua đều',
  LATE: 'Quá hạn đặt lại',
  DORMANT: 'Ngủ đông',
  LOST_LEAD: 'Không thành',
  LOST_CUSTOMER: 'Mất khách',
};

function Lifecycle({ board, onOpen }: { board: Record<string, BoardCol>; onOpen: (title: string, items: Drill[]) => void }) {
  const totals = GROUPS.map(([n, color, cells]) => ({ n, color, cells, v: cells.reduce((s, k) => s + (board[k]?.length ?? 0), 0) }));
  const sum = totals.reduce((s, g) => s + g.v, 0) || 1;
  let acc = 0;
  const r = 60;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="Khách theo vòng đời">
        {totals.map((g) => {
          const len = (c * g.v) / sum;
          const el = <circle key={g.n} cx="80" cy="80" r={r} fill="none" stroke={g.color} strokeWidth="26" strokeDasharray={`${len} ${c}`} strokeDashoffset={-acc} transform="rotate(-90 80 80)" />;
          acc += len;
          return el;
        })}
        <text x="80" y="86" textAnchor="middle" fontSize="20" fontWeight="700" fill="#1f2550">
          {totals.reduce((s, g) => s + g.v, 0)}
        </text>
      </svg>
      <div style={{ flex: 1, minWidth: 240, display: 'grid', gap: 4 }}>
        {totals.map((g) => (
          <div key={g.n}>
            <div style={{ fontWeight: 600, color: g.color }}>
              {g.n} ({g.v})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '2px 0 6px' }}>
              {g.cells.map((k) => (
                <button
                  key={k}
                  className="btn sm"
                  onClick={() =>
                    onOpen(
                      CELL_LABELS[k],
                      (board[k] ?? []).map((x) => ({ id: x.id, kind: x.kind, code: x.code, name: x.name, detail: x.info ?? CELL_LABELS[k], owner_name: x.owner_name })),
                    )
                  }
                >
                  {CELL_LABELS[k]}: {board[k]?.length ?? 0}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function KppReportPage({ mode }: { mode: 'sales' | 'admin' }) {
  const { can } = useAuth();
  const manager = can('dashboard.manager');
  const navigate = useNavigate();
  const [period, setPeriod] = useState<Period>('month');
  const [owner, setOwner] = useState('');
  const [from, to] = useMemo(() => rangeOf(period), [period]);
  const rep = useApi<Report>(`/api/kpp/report?from=${from}&to=${to}${owner ? `&owner=${owner}` : ''}`);
  const board = useApi<Record<string, BoardCol>>(`/api/kpp/board${owner ? `?owner=${owner}` : ''}`);
  const [drill, setDrill] = useState<{ title: string; items: Drill[] } | null>(null);
  const [tab, setTab] = useState<'tq' | 'km'>('tq');
  const d = rep.data;
  const open = (title: string, key?: string) => key && d?.drills[key] && setDrill({ title, items: d.drills[key] });
  const t = d?.thresholds ?? {};

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h2>{manager ? 'Báo cáo Kênh phân phối' : 'Kết quả của tôi'}</h2>
          <p className="muted">Doanh số tính theo ngày kho xuất hàng · đơn chưa xuất chưa tính</p>
        </div>
        <div className="actions" style={tab === 'km' ? { display: 'none' } : undefined}>
          {manager && (
            <select className="select" value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Xem của ai">
              <option value="">Cả công ty</option>
              {(d?.sales ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {mode === 'admin' && (
            <button className="btn" onClick={() => navigate('/admin/reports')} title="Bảng số Dashboard kinh doanh trước đây">
              Bảng số cũ
            </button>
          )}
          <select className="select" value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Khoảng thời gian">
            <option value="30">30 ngày qua</option>
            <option value="month">Tháng này</option>
            <option value="prev">Tháng trước</option>
            <option value="week">Tuần này</option>
          </select>
        </div>
      </div>

      <div className="rtabs">
        <button className={tab === 'tq' ? 'on' : ''} onClick={() => setTab('tq')}>
          Tổng quan
        </button>
        <button className={tab === 'km' ? 'on' : ''} onClick={() => setTab('km')}>
          Khuyến mại
        </button>
      </div>

      {tab === 'km' ? (
        <PromoTracking />
      ) : (
      <StateBlock loading={rep.loading && !d} error={rep.error}>
        {d && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
              <Ring value={d.rings.target_pct} label="Doanh số đạt chỉ tiêu" need="100%" onClick={() => open('Khách mua trong kỳ', 'buyers')} />
              <Ring value={d.rings.forecast_pct} label="Dự báo cả tháng" need="100%" />
              <Ring value={d.rings.returning_pct} label="Khách cũ quay lại mua" need={`${t.returning_pct ?? 70}%`} onClick={() => open('Khách mua kỳ trước, kỳ này chưa mua', 'notReturned')} />
              <Ring value={d.rings.appt_pct} label="Lịch hẹn làm đúng hạn" need={`${t.appt_ontime_pct ?? 90}%`} />
            </div>
            <p className="muted" style={{ margin: 0 }}>
              Doanh số {money(d.revenue)} đ · chỉ tiêu kỳ này {d.target ? money(d.target) + ' đ' : 'chưa đặt'} · dự báo tháng {money(d.forecast)} đ / chỉ tiêu tháng{' '}
              {d.month_target ? money(d.month_target) + ' đ' : 'chưa đặt'}
            </p>

            <div className="kpis">
              <Tile label="Số khách mua" value={String(d.tiles.buyers)} now={d.tiles.buyers} prev={d.tiles.prev_buyers} onClick={() => open('Khách mua trong kỳ', 'buyers')} />
              <Tile label="Giá trị mỗi đơn (đ)" value={money(d.tiles.aov)} now={d.tiles.aov} prev={d.tiles.prev_aov} />
              <Tile label="Khách mới chốt đơn đầu" value={String(d.tiles.new_first)} now={d.tiles.new_first} prev={d.tiles.prev_new_first} onClick={() => open('Khách mới chốt đơn đầu', 'newFirst')} />
              <Tile label="Nợ quá 30 ngày (đ)" value={money(d.tiles.debt30)} now={d.tiles.debt30} lowerBetter hint={`Cần ≤ ${t.debt30_pct ?? 10}% doanh số`} onClick={() => open('Khách có nợ quá 30 ngày', 'debt30')} />
            </div>

            <div className="grid-2">
              <Card title="Doanh số theo tuần, 8 tuần gần nhất">
                <WeekChart weeks={d.weeks} need={d.week_need} />
              </Card>
              <Card title="Khách theo vòng đời">
                <StateBlock loading={board.loading && !board.data} error={board.error}>
                  {board.data && <Lifecycle board={board.data} onOpen={(title, items) => setDrill({ title, items })} />}
                </StateBlock>
              </Card>
            </div>

            <Card title="Chỉ số cần đảm bảo" bodyClass="">
              <div className="table-wrap">
                <table className="data compact">
                  <thead>
                    <tr>
                      <th>Chỉ số</th>
                      <th className="right">Thực tế</th>
                      <th className="right">Mức cần</th>
                      <th style={{ width: 200 }}>Mức đạt</th>
                      <th>Kết quả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.metrics.map((m) => {
                      const ratio = m.actual == null || !m.need ? null : m.cmp === '>=' ? m.actual / m.need : m.actual ? m.need / m.actual : 1;
                      return (
                        <tr key={m.key} onClick={() => m.drill && open(m.label, m.drill)} style={{ cursor: m.drill ? 'pointer' : 'default' }}>
                          <td>
                            {m.label}
                            {m.drill && <span className="muted"> ›</span>}
                          </td>
                          <td className="right nowrap">{num(m.actual, m.unit)}</td>
                          <td className="right nowrap">
                            {m.need == null ? 'Theo dõi' : `${m.cmp === '>=' ? '≥' : '≤'} ${num(m.need, m.unit)}${m.needNote ? ` (${m.needNote})` : ''}`}
                          </td>
                          <td>
                            {ratio != null && (
                              <div style={{ background: '#eef0f4', borderRadius: 6, height: 8 }}>
                                <div style={{ width: `${Math.min(100, ratio * 100)}%`, height: 8, borderRadius: 6, background: m.ok ? GREEN : RED }} />
                              </div>
                            )}
                          </td>
                          <td className="nowrap" style={{ color: m.ok == null ? undefined : m.ok ? GREEN : RED, fontWeight: 600 }}>
                            {m.ok == null ? '—' : m.ok ? '✓ Đạt' : '✕ Chưa đạt'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            {manager && !owner && d.staff.length > 0 && (
              <Card title="So sánh nhân sự" bodyClass="">
                <div className="table-wrap">
                  <table className="data compact">
                    <thead>
                      <tr>
                        <th>Sale</th>
                        <th className="right">Doanh số (đ)</th>
                        <th style={{ width: 160 }}>% đạt chỉ tiêu</th>
                        <th className="right">Khách mua</th>
                        <th className="right">Khách mới</th>
                        <th className="right">Giá trị mỗi đơn (đ)</th>
                        <th className="right">Quá hạn đặt lại</th>
                        <th className="right">Lần chăm mỗi ngày</th>
                        <th className="right">Hẹn đúng hạn</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.staff.map((s) => {
                        const bad = { background: '#fef3f2' };
                        return (
                          <tr key={s.id} onClick={() => setOwner(s.id)} style={{ cursor: 'pointer' }} title="Bấm để xem riêng sale này">
                            <td className="nowrap">{s.name}</td>
                            <td className="right">{money(s.revenue)}</td>
                            <td style={s.target_pct != null && s.target_pct < 100 ? bad : undefined}>
                              {s.target_pct == null ? (
                                <span className="muted">Chưa đặt chỉ tiêu</span>
                              ) : (
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                  <div style={{ flex: 1, background: '#eef0f4', borderRadius: 6, height: 8 }}>
                                    <div style={{ width: `${Math.min(100, s.target_pct)}%`, height: 8, borderRadius: 6, background: s.target_pct >= 100 ? GREEN : RED }} />
                                  </div>
                                  {pct(s.target_pct)}
                                </div>
                              )}
                            </td>
                            <td className="right">{s.buyers}</td>
                            <td className="right" style={s.new_first < 1 ? bad : undefined}>
                              {s.new_first}
                            </td>
                            <td className="right">{money(s.aov)}</td>
                            <td className="right" style={s.late > (t.late_max_per_sale ?? 2) ? bad : undefined}>
                              {s.late}
                            </td>
                            <td className="right" style={s.care_per_day < (t.care_per_day ?? 5) ? bad : undefined}>
                              {(Math.round(s.care_per_day * 10) / 10).toString().replace('.', ',')}
                            </td>
                            <td className="right" style={s.appt_on_time != null && s.appt_on_time < (t.appt_ontime_pct ?? 90) ? bad : undefined}>
                              {pct(s.appt_on_time)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </StateBlock>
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
                      <tr
                        key={x.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(x.kind === 'lead' ? `/${mode}/leads?open=${x.id}` : `/${mode}/customers/${x.id}`)}
                      >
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
