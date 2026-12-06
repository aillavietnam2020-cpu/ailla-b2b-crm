/**
 * Khách tiềm năng chung Kênh phân phối và Kênh OEM (chị Hoa duyệt bản demo 05/12, gộp hai kênh 06/12/2026).
 * Danh sách RIÊNG (mã TN…), chỉ thành khách hàng (mã KPP…) khi sale bấm "Lên đơn":
 * lúc đó mở trang Tạo đơn có sẵn, điền sẵn khách và hàng của báo giá. Không có đường tạo đơn thứ hai.
 */
import { PhoneCell } from '../components/PhoneCell';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { PriceTier, ProductItem, UserSummary } from '@shared/types';
import { CARE_CHANNELS, LEAD_STAGE_LABELS, type LeadStage } from '@shared/kpp';
import { formatVnDate, vnDate } from '@shared/datetime';
import { formatVndNumber } from '@shared/money';
import { formatPhone } from '@shared/phone';
import { ApiError, api } from '../lib/api';
import { useApi, useDebounced } from '../lib/hooks';
import { Card, Field, Modal, StateBlock, useToast } from '../components/ui';
import { useAuth } from '../components/AuthProvider';
import { ChannelTag, ChannelTicks, useChannel } from '../components/ChannelTicks';

interface LeadItem {
  id: string;
  code: string;
  name: string;
  phone_text: string | null;
  province: string | null;
  source: string | null;
  need: string | null;
  owner_id: string | null;
  owner_name: string | null;
  stage: LeadStage;
  channel?: 'pp' | 'oem';
  next_date: string | null;
  last_care_at: string | null;
  created_at: string;
  flow_name: string | null;
  flow_day: number | null;
  flow_until: number | null;
}

interface QuoteItem {
  id: string;
  sent_via: string;
  note: string | null;
  total: number;
  created_at: string;
  user_name: string | null;
  file_count: number;
  items: Array<{ product_id: string; sku: string; name: string; qty: number | null; price: number | null }>;
}

interface RunInfo {
  id: string;
  flow_id: string;
  flow_name: string;
  day: number;
  done_day: number;
  flow: { until_days: number } | null;
  task: { kind: 'step'; day: number; job: string; channel: string; late: number } | { kind: 'end'; action: string } | null;
}

interface LeadDetail extends LeadItem {
  address: string | null;
  lost_reason: string | null;
  logs: Array<{ id: string; channel: string; result: string; content: string; next_date: string | null; created_at: string; user_name: string | null }>;
  quotes: QuoteItem[];
  run: RunInfo | null;
}

interface FlowLite {
  id: string;
  name: string;
  active: number;
}

const STAGE_TONE: Record<LeadStage, string> = {
  NEW: 'blue',
  CONTACTED: 'purple',
  QUOTED: 'orange',
  SAMPLED: 'orange',
  NEGOTIATING: 'pink',
  LOST: 'red',
  WON: 'green',
};

export function LeadStageBadge({ stage }: { stage: LeadStage }) {
  return <span className={`badge ${STAGE_TONE[stage]} nowrap`}>{LEAD_STAGE_LABELS[stage]}</span>;
}

type Tab = 'list' | 'data' | 'board';

export function LeadsPage({ mode }: { mode: 'sales' | 'admin' }) {
  const { can } = useAuth();
  const manager = can('customer.reassign');
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'list');
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const openId = params.get('open');
  const dq = useDebounced(q);
  const view = tab === 'data' ? 'unassigned' : 'mine';
  // Hai kênh chung một danh sách, tích chọn Kênh phân phối / Kênh OEM (chị Hoa duyệt 06/12).
  const ch = useChannel();
  const leads = useApi<LeadItem[]>(
    tab === 'board'
      ? null
      : `/api/kpp/leads?view=${view}${stage ? `&stage=${stage}` : ''}${ch.channel ? `&channel=${ch.channel}` : ''}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`,
  );
  const open = (id: string | null) => {
    const p = new URLSearchParams(params);
    if (id) p.set('open', id);
    else p.delete('open');
    setParams(p, { replace: true });
  };

  return (
    <div className="stack">
      {/* Một hàng: tab · loại khách · nút (chị Hoa 07/12: bỏ tiêu đề và dòng giải thích) */}
      <div className="ld-top">
        <div className="dash-tabs">
          {(
            [
              ['list', 'Khách tiềm năng'],
              ...(manager ? [['data', 'Data chưa chia']] : []),
              ['board', 'Vòng đời'],
            ] as Array<[Tab, string]>
          ).map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
        <ChannelTicks ch={ch} />
        <div className="actions">
          {manager && (
            <button className="btn" onClick={() => setShowPaste(true)}>
              Dán danh sách data
            </button>
          )}
          <button className="btn primary" onClick={() => setShowAdd(true)}>
            + Thêm khách tiềm năng
          </button>
        </div>
      </div>
      {tab === 'board' ? (
        <LifecycleBoard mode={mode} channel={ch.channel} onOpenLead={open} />
      ) : (
        <Card bodyClass="">
          <div className="toolbar ld-tool" style={{ padding: '8px 12px' }}>
            <div className="search">
              <input placeholder="Tìm tên, mã TN, số điện thoại, tỉnh" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {tab === 'list' && (
              <select className="select" value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">Tất cả giai đoạn</option>
                {(['NEW', 'CONTACTED', 'QUOTED', 'SAMPLED', 'NEGOTIATING', 'LOST', 'WON'] as LeadStage[]).map((s) => (
                  <option key={s} value={s}>
                    {LEAD_STAGE_LABELS[s]}
                  </option>
                ))}
              </select>
            )}
          </div>
          {tab === 'data' ? (
            <UnassignedTable leads={leads.data ?? []} loading={leads.loading} error={leads.error} onDone={leads.reload} />
          ) : (
            <StateBlock loading={leads.loading} error={leads.error} empty={(leads.data ?? []).length === 0} emptyText="Chưa có khách tiềm năng nào.">
              <div className="table-wrap">
                <table className="data wide compact">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Khách</th>
                      <th>Loại khách</th>
                      <th>Số điện thoại</th>
                      <th>Khu vực</th>
                      <th>Giai đoạn</th>
                      <th>Luồng chăm</th>
                      <th>Hẹn chăm</th>
                      {mode === 'admin' && <th>Sale</th>}
                      <th className="fill" />
                    </tr>
                  </thead>
                  <tbody>
                    {(leads.data ?? []).map((l) => (
                      <tr key={l.id}>
                        <td className="nowrap muted">{l.code}</td>
                        <td>
                          <button className="link-btn rowlink" onClick={() => open(l.id)}>
                            {l.name}
                          </button>
                        </td>
                        <td>
                          <ChannelTag oem={l.channel === 'oem'} />
                        </td>
                        <td className="nowrap"><PhoneCell text={l.phone_text} /></td>
                        <td>{l.province ?? '—'}</td>
                        <td>
                          <LeadStageBadge stage={l.stage} />
                        </td>
                        <td>{l.flow_name ? `${l.flow_name} · ngày ${Math.min(l.flow_day ?? 0, l.flow_until ?? 0)}/${l.flow_until}` : '—'}</td>
                        <td className={`nowrap ${l.next_date && l.next_date < vnDate() ? 'error' : ''}`}>{l.next_date ? formatVnDate(l.next_date) : '—'}</td>
                        {mode === 'admin' && <td className="nowrap">{l.owner_name ?? '—'}</td>}
                        <td className="fill" />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </StateBlock>
          )}
        </Card>
      )}

      {showAdd && (
        <AddLeadModal
          manager={manager}
          channel={ch.channel === 'oem' ? 'oem' : 'pp'}
          onClose={() => setShowAdd(false)}
          onSaved={() => {
            setShowAdd(false);
            leads.reload();
          }}
        />
      )}
      {showPaste && (
        <PasteModal
          onClose={() => setShowPaste(false)}
          onSaved={() => {
            setShowPaste(false);
            setTab('data');
            leads.reload();
          }}
        />
      )}
      {openId && <LeadPanel id={openId} onClose={() => open(null)} onChanged={leads.reload} />}
    </div>
  );
}

/* ------------------------------------------------------------------ Data chưa chia */
function UnassignedTable({ leads, loading, error, onDone }: { leads: LeadItem[]; loading: boolean; error: string | null; onDone: () => void }) {
  const toast = useToast();
  const users = useApi<UserSummary[]>('/api/users');
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [owner, setOwner] = useState('');
  const [busy, setBusy] = useState(false);
  const sales = (users.data ?? []).filter((u) => u.role === 'EMPLOYEE' || u.role === 'MANAGER');
  const toggle = (id: string) =>
    setPick((cur) => {
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const assign = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ assigned: number; owner: string }>('/api/kpp/leads/assign', { ids: [...pick], owner_id: owner });
      toast.success(`Đã chia ${r.data.assigned} khách cho ${r.data.owner}. Khách vào luồng chăm, hiện ở Việc hôm nay của sale.`);
      setPick(new Set());
      onDone();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Chưa chia được');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="toolbar" style={{ padding: '0 12px 12px' }}>
        <span className="muted">Đã chọn {pick.size} khách</span>
        <select className="select" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">Chọn sale nhận</option>
          {sales.map((u) => (
            <option key={u.id} value={u.id}>
              {u.display_name}
            </option>
          ))}
        </select>
        <button className="btn primary sm" disabled={!pick.size || !owner || busy} onClick={assign}>
          Chia cho sale
        </button>
      </div>
      <StateBlock loading={loading} error={error} empty={leads.length === 0} emptyText="Không còn data chưa chia.">
        <div className="table-wrap">
          <table className="data wide compact">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả"
                    checked={pick.size > 0 && pick.size === leads.length}
                    onChange={(e) => setPick(e.target.checked ? new Set(leads.map((l) => l.id)) : new Set())}
                  />
                </th>
                <th>Mã</th>
                <th>Khách</th>
                <th>Số điện thoại</th>
                <th>Khu vực</th>
                <th>Nguồn</th>
                <th>Nhu cầu</th>
                <th>Ngày vào</th>
                <th className="fill" />
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id}>
                  <td>
                    <input type="checkbox" aria-label={'Chọn ' + l.name} checked={pick.has(l.id)} onChange={() => toggle(l.id)} />
                  </td>
                  <td className="nowrap muted">{l.code}</td>
                  <td>{l.name}</td>
                  <td className="nowrap"><PhoneCell text={l.phone_text} /></td>
                  <td>{l.province ?? '—'}</td>
                  <td>{l.source ?? '—'}</td>
                  <td>{l.need ?? '—'}</td>
                  <td className="nowrap">{formatVnDate(l.created_at)}</td>
                  <td className="fill" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </StateBlock>
    </>
  );
}

/* ------------------------------------------------------------------ Vòng đời */
const BOARD_COLS: Array<[string, string, string]> = [
  ['NEW', 'Mới vào', 'Khách tiềm năng'],
  ['CONTACTED', 'Đã liên hệ', 'Khách tiềm năng'],
  ['QUOTED', 'Đã báo giá', 'Khách tiềm năng'],
  ['SAMPLED', 'Đã gửi mẫu', 'Khách tiềm năng'],
  ['NEGOTIATING', 'Thương lượng', 'Khách tiềm năng'],
  ['FIRST', 'Mới mua', 'Khách hàng'],
  ['REGULAR', 'Mua đều', 'Khách hàng'],
  ['LATE', 'Quá hạn đặt lại', 'Khách hàng'],
  ['DORMANT', 'Ngủ đông', 'Khách hàng'],
  ['LOST_LEAD', 'Không thành', 'Khách tiềm năng'],
  ['LOST_CUSTOMER', 'Mất khách', 'Khách hàng'],
];

function LifecycleBoard({ mode, channel, onOpenLead }: { mode: 'sales' | 'admin'; channel: string; onOpenLead: (id: string) => void }) {
  const board = useApi<Record<string, Array<{ id: string; kind: 'lead' | 'customer'; code: string; name: string; owner_name: string | null; info?: string }>>>(
    `/api/kpp/board${channel ? `?channel=${channel}` : ''}`,
  );
  const navigate = useNavigate();
  return (
    <StateBlock loading={board.loading} error={board.error}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 12 }}>
        {BOARD_COLS.map(([k, label, group]) => {
          const list = board.data?.[k] ?? [];
          return (
            <section className="card" key={k} style={{ minHeight: 140 }}>
              <div className="card-head">
                <h3>
                  {label} <span className="muted">({list.length})</span>
                </h3>
                <span className="muted" style={{ fontSize: 12 }}>
                  {group}
                </span>
              </div>
              <div className="card-body" style={{ maxHeight: 280, overflow: 'auto', display: 'grid', gap: 6 }}>
                {list.slice(0, 60).map((x) => (
                  <button
                    key={x.id}
                    className="btn sm"
                    style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                    onClick={() => (x.kind === 'lead' ? onOpenLead(x.id) : navigate(`/${mode}/customers/${x.id}`))}
                  >
                    <span>
                      <b>{x.code}</b> {x.name}
                      {(x.info || (mode === 'admin' && x.owner_name)) && (
                        <small className="muted" style={{ display: 'block' }}>
                          {[x.info, mode === 'admin' ? x.owner_name : null].filter(Boolean).join(' · ')}
                        </small>
                      )}
                    </span>
                  </button>
                ))}
                {list.length === 0 && <span className="muted">Không có</span>}
              </div>
            </section>
          );
        })}
      </div>
    </StateBlock>
  );
}

/* ------------------------------------------------------------------ Thêm khách / dán data */
function AddLeadModal({ manager, channel, onClose, onSaved }: { manager: boolean; channel: 'pp' | 'oem'; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const users = useApi<UserSummary[]>(manager ? '/api/users' : null);
  const [form, setForm] = useState({ name: '', phone_text: '', province: '', address: '', source: '', need: '', owner_id: '', channel });
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const r = await api.post<{ code: string }>('/api/kpp/leads', form);
      toast.success(`Đã thêm khách tiềm năng ${r.data.code}`);
      onSaved();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Chưa lưu được');
    } finally {
      setSaving(false);
    }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <Modal
      title="Thêm khách tiềm năng"
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" form="add-lead" type="submit" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu khách tiềm năng'}
          </button>
        </>
      }
    >
      <form id="add-lead" onSubmit={submit}>
        <div className="modal-body">
          {err && <div className="alert-box" style={{ marginBottom: 14 }}>{err}</div>}
          <div className="form-grid">
            <Field label="Kênh *">
              <select value={form.channel} onChange={set('channel')}>
                <option value="pp">Kênh phân phối</option>
                <option value="oem">Kênh OEM</option>
              </select>
            </Field>
            <Field label="Tên khách / cửa hàng *">
              <input value={form.name} onChange={set('name')} required />
            </Field>
            <Field label="Số điện thoại">
              <input value={form.phone_text} onChange={set('phone_text')} inputMode="tel" />
            </Field>
            <Field label="Tỉnh/thành">
              <input value={form.province} onChange={set('province')} />
            </Field>
            <Field label="Địa chỉ">
              <input value={form.address} onChange={set('address')} />
            </Field>
            <Field label="Nguồn data">
              <input value={form.source} onChange={set('source')} placeholder="Facebook, giới thiệu, hội chợ…" />
            </Field>
            <Field label="Nhu cầu">
              <input value={form.need} onChange={set('need')} placeholder="Mã hàng quan tâm, số lượng dự kiến…" />
            </Field>
            {manager && (
              <Field label="Sale phụ trách" hint="Để trống: vào Data chưa chia">
                <select value={form.owner_id} onChange={set('owner_id')}>
                  <option value="">Chưa chia</option>
                  {(users.data ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.display_name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}

function PasteModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const rows = useMemo(
    () =>
      text
        .split(/\r?\n/)
        .map((line) => line.split('\t').length > 1 ? line.split('\t') : line.split(/\s*[,;]\s*/))
        .filter((p) => p[0]?.trim())
        .map(([name, phone_text, province, source, need]) => ({ name, phone_text, province, source, need })),
    [text],
  );
  const save = async () => {
    setSaving(true);
    try {
      const r = await api.post<{ added: number; skipped: Array<{ name: string; reason: string }> }>('/api/kpp/leads/bulk', { rows });
      toast.success(`Đã thêm ${r.data.added} khách vào Data chưa chia${r.data.skipped.length ? `, bỏ ${r.data.skipped.length} dòng trùng hoặc thiếu tên` : ''}`);
      onSaved();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Chưa lưu được');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      title="Dán danh sách data"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={!rows.length || saving} onClick={save}>
            Thêm {rows.length} khách vào Data chưa chia
          </button>
        </>
      }
    >
      <div className="modal-body">
        <p className="muted" style={{ marginTop: 0 }}>
          Mỗi dòng một khách theo thứ tự: Tên, Số điện thoại, Tỉnh, Nguồn, Nhu cầu. Copy thẳng từ Excel/Sheet cũng được. Số đã có trên web tự bỏ qua.
        </p>
        <textarea rows={10} style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Tạp hóa Minh Anh, 0912345678, Nghệ An, Facebook'} />
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ Hồ sơ khách tiềm năng */
function LeadPanel({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const lead = useApi<LeadDetail>(`/api/kpp/leads/${id}`);
  const flows = useApi<FlowLite[]>('/api/kpp/flows');
  const tiers = useApi<PriceTier[]>('/api/tiers');
  const [care, setCare] = useState({ channel: 'Gọi điện', result: '', content: '', next_date: '' });
  const [busy, setBusy] = useState(false);
  const [showQuote, setShowQuote] = useState(false);
  const [convert, setConvert] = useState<{ quoteId: string | null } | null>(null);
  const [lost, setLost] = useState<string | null>(null);
  const reload = () => {
    lead.reload();
    onChanged();
  };
  const d = lead.data;
  const closed = d?.stage === 'WON' || d?.stage === 'LOST';

  const run = async (fn: () => Promise<unknown>, okText: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(okText);
      reload();
      return true;
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Chưa lưu được');
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={d ? `${d.code} · ${d.name}` : 'Khách tiềm năng'} onClose={onClose} wide>
      <div className="modal-body">
        <StateBlock loading={lead.loading && !d} error={lead.error}>
          {d && (
            <div className="stack">
              <div className="toolbar">
                <LeadStageBadge stage={d.stage} />
                <ChannelTag oem={d.channel === 'oem'} />
                <span className="muted">
                  {d.phone_text ? formatPhone(d.phone_text) : 'Chưa có số'} · {d.province ?? 'Chưa rõ tỉnh'} · Sale: {d.owner_name ?? 'Chưa chia'}
                </span>
                <span className="sp" style={{ flex: 1 }} />
                {!closed && (
                  <>
                    {d.stage !== 'SAMPLED' && (
                      <button className="btn sm" disabled={busy} onClick={() => run(() => api.patch(`/api/kpp/leads/${d.id}`, { stage: 'SAMPLED' }), 'Đã ghi Đã gửi mẫu')}>
                        Đã gửi mẫu
                      </button>
                    )}
                    <button className="btn sm" disabled={busy} onClick={() => run(() => api.patch(`/api/kpp/leads/${d.id}`, { stage: 'NEGOTIATING' }), 'Đã chuyển sang Thương lượng')}>
                      Thương lượng
                    </button>
                    <button className="btn sm danger" disabled={busy} onClick={() => setLost('')}>
                      Không thành
                    </button>
                    <button className="btn sm primary" disabled={busy} onClick={() => setConvert({ quoteId: d.quotes[0]?.id ?? null })}>
                      Lên đơn
                    </button>
                  </>
                )}
              </div>
              {d.need && <p style={{ margin: 0 }}>Nhu cầu: {d.need}</p>}
              {d.lost_reason && <div className="alert-box">Không thành: {d.lost_reason}</div>}

              {!closed && (
                <div className="toolbar">
                  <span>Luồng chăm:</span>
                  <select
                    className="select"
                    value={d.run?.flow_id ?? ''}
                    onChange={(e) => run(() => api.post('/api/kpp/runs', { lead_id: d.id, flow_id: e.target.value }), e.target.value ? 'Đã đổi luồng chăm' : 'Đã dừng luồng')}
                  >
                    <option value="">Không theo luồng</option>
                    {(flows.data ?? []).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  {d.run && (
                    <span className="muted">
                      Ngày {Math.min(d.run.day, d.run.flow?.until_days ?? d.run.day)}/{d.run.flow?.until_days}
                      {d.run.task?.kind === 'step' && ` · Hôm nay: ${d.run.task.job} (${d.run.task.channel})`}
                    </span>
                  )}
                </div>
              )}

              <div className="grid-2">
                <Card title="Ghi chăm sóc">
                  {closed ? (
                    <p className="muted">Khách đã {d.stage === 'WON' ? 'lên đơn' : 'không thành'}.</p>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const okSaved = await run(() => api.post(`/api/kpp/leads/${d.id}/care`, care), 'Đã ghi chăm sóc');
                        if (okSaved) setCare({ channel: care.channel, result: '', content: '', next_date: '' });
                      }}
                    >
                      <div className="form-grid">
                        <Field label="Kênh">
                          <select value={care.channel} onChange={(e) => setCare({ ...care, channel: e.target.value })}>
                            {CARE_CHANNELS.map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Kết quả">
                          <select value={care.result} onChange={(e) => setCare({ ...care, result: e.target.value })} required>
                            <option value="">Chọn</option>
                            {['Quan tâm', 'Hẹn gọi lại', 'Không nghe máy', 'Đang cân nhắc', 'Chê giá', 'Chưa có nhu cầu'].map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Nội dung đã trao đổi" full>
                          <textarea rows={3} value={care.content} onChange={(e) => setCare({ ...care, content: e.target.value })} required />
                        </Field>
                        <Field label="Hẹn chăm lại ngày">
                          <input type="date" min={vnDate()} value={care.next_date} onChange={(e) => setCare({ ...care, next_date: e.target.value })} />
                        </Field>
                      </div>
                      <div className="actions" style={{ marginTop: 10 }}>
                        <button className="btn primary sm" disabled={busy}>
                          Lưu chăm sóc
                        </button>
                      </div>
                    </form>
                  )}
                </Card>
                <Card title="Lịch sử chăm">
                  {d.logs.length === 0 ? (
                    <p className="muted">Chưa có lần chăm nào.</p>
                  ) : (
                    <div className="timeline">
                      {d.logs.map((l) => (
                        <div className="event" key={l.id}>
                          <p>
                            <strong>
                              {l.channel} · {l.result}
                            </strong>
                          </p>
                          <p style={{ margin: '2px 0' }}>{l.content}</p>
                          <small>
                            {formatVnDate(l.created_at)} · {l.user_name ?? ''}
                            {l.next_date ? ` · hẹn ${formatVnDate(l.next_date)}` : ''}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              <QuoteList
                quotes={d.quotes}
                customerName={d.name}
                canAdd={!closed}
                onAdd={() => setShowQuote(true)}
                onOrder={closed ? undefined : (qid) => setConvert({ quoteId: qid })}
              />
            </div>
          )}
        </StateBlock>
      </div>

      {showQuote && d && (
        <QuoteForm
          target={{ lead_id: d.id }}
          onClose={() => setShowQuote(false)}
          onSaved={() => {
            setShowQuote(false);
            reload();
          }}
        />
      )}
      {lost !== null && d && (
        <Modal
          title="Chuyển Không thành"
          onClose={() => setLost(null)}
          footer={
            <button
              className="btn danger"
              disabled={busy || lost.trim().length < 3}
              onClick={async () => {
                if (await run(() => api.patch(`/api/kpp/leads/${d.id}`, { stage: 'LOST', lost_reason: lost }), 'Đã chuyển Không thành')) setLost(null);
              }}
            >
              Xác nhận
            </button>
          }
        >
          <div className="modal-body">
            <Field label="Lý do không thành">
              <input value={lost} onChange={(e) => setLost(e.target.value)} placeholder="Chê giá, đã có nguồn hàng…" autoFocus />
            </Field>
          </div>
        </Modal>
      )}
      {convert && d && (
        <Modal
          title="Lên đơn cho khách"
          onClose={() => setConvert(null)}
          footer={
            <ConvertButton
              oem={d.channel === 'oem'}
              leadId={d.id}
              quoteId={convert.quoteId}
              tiers={tiers.data ?? []}
              onDone={(cid) => {
                onChanged();
                navigate(`/sales/orders/new?customer_id=${cid}${convert.quoteId ? `&quote_id=${convert.quoteId}` : ''}`);
              }}
            />
          }
        >
          <div className="modal-body">
            <p style={{ marginTop: 0 }}>
              <b>{d.name}</b> sẽ thành khách hàng (mã KPP), rồi mở trang <b>Tạo đơn</b> như thường lệ
              {convert.quoteId ? ', điền sẵn các mã trong báo giá.' : '.'}
            </p>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

function ConvertButton({ oem, leadId, quoteId, tiers, onDone }: { oem: boolean; leadId: string; quoteId: string | null; tiers: PriceTier[]; onDone: (cid: string) => void }) {
  const toast = useToast();
  const [tier, setTier] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="toolbar">
      {oem ? (
        <span className="muted">Khách Kênh OEM dùng bảng giá riêng, không chọn cấp giá.</span>
      ) : (
        <select className="select" value={tier} onChange={(e) => setTier(e.target.value)} aria-label="Cấp giá">
          <option value="">Chọn cấp giá</option>
          {tiers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}
      <button
        className="btn primary"
        disabled={(!oem && !tier) || busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await api.post<{ customer_id: string }>(`/api/kpp/leads/${leadId}/convert`, { tier_id: tier, quote_id: quoteId });
            onDone(r.data.customer_id);
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Chưa lên đơn được');
            setBusy(false);
          }
        }}
      >
        Mở trang Tạo đơn
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ Báo giá (dùng chung cho khách tiềm năng và khách hàng) */
export function QuoteList({
  quotes,
  customerName,
  canAdd,
  onAdd,
  onOrder,
}: {
  quotes: QuoteItem[];
  customerName: string;
  canAdd: boolean;
  onAdd: () => void;
  onOrder?: (quoteId: string) => void;
}) {
  const [view, setView] = useState<QuoteItem | null>(null);
  return (
    <Card
      title={`Báo giá đã gửi (${quotes.length})`}
      action={
        canAdd ? (
          <button className="btn sm primary" onClick={onAdd}>
            Ghi báo giá
          </button>
        ) : undefined
      }
    >
      {quotes.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          Chưa ghi báo giá nào. Sale gửi báo giá qua Zalo rồi ghi lại ở đây để theo dõi.
        </p>
      ) : (
        <div className="table-wrap">
          <table className="data compact">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Mã hàng</th>
                <th>Gửi qua</th>
                <th className="right">Tổng (đ)</th>
                <th>Ảnh</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id}>
                  <td className="nowrap">{formatVnDate(q.created_at)}</td>
                  <td>{q.items.map((i) => i.sku).join(', ')}</td>
                  <td>{q.sent_via}</td>
                  <td className="right">{q.total ? formatVndNumber(q.total) : 'Báo lẻ'}</td>
                  <td>{q.file_count || '—'}</td>
                  <td className="nowrap">
                    <button className="btn sm" onClick={() => setView(q)}>
                      Xem
                    </button>{' '}
                    {onOrder && (
                      <button className="btn sm dark" onClick={() => onOrder(q.id)}>
                        Lên đơn
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view && <QuoteView quote={view} customerName={customerName} onClose={() => setView(null)} />}
    </Card>
  );
}

function QuoteView({ quote, customerName, onClose }: { quote: QuoteItem; customerName: string; onClose: () => void }) {
  const files = useApi<Array<{ id: string; name: string }>>(quote.file_count ? `/api/kpp/quotes/${quote.id}/files` : null);
  const [img, setImg] = useState<string | null>(null);
  return (
    <Modal title={`Báo giá ngày ${formatVnDate(quote.created_at)}`} onClose={onClose} wide>
      <div className="modal-body stack">
        <div className="table-wrap">
          <table className="data compact">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên hàng</th>
                <th className="right">Số lượng</th>
                <th className="right">Giá báo (đ)</th>
              </tr>
            </thead>
            <tbody>
              {quote.items.map((i) => (
                <tr key={i.product_id}>
                  <td>{i.sku}</td>
                  <td>{i.name}</td>
                  <td className="right">{i.qty ?? '—'}</td>
                  <td className="right">{i.price != null ? formatVndNumber(i.price) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {quote.note && <p style={{ margin: 0 }}>Ghi chú: {quote.note}</p>}
        <p className="muted" style={{ margin: 0 }}>
          Gửi qua {quote.sent_via} · {quote.user_name ?? ''}
        </p>
        {(files.data ?? []).length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(files.data ?? []).map((f) => (
              <a key={f.id} href={`/api/kpp/quotes/${quote.id}/files/${f.id}`} target="_blank" rel="noreferrer">
                <img src={`/api/kpp/quotes/${quote.id}/files/${f.id}`} alt={f.name} style={{ height: 110, borderRadius: 8, border: '1px solid var(--line)' }} />
              </a>
            ))}
          </div>
        )}
        <div className="actions">
          <button className="btn sm" onClick={() => setImg(drawQuote(quote, customerName))}>
            Web vẽ ảnh báo giá
          </button>
          {img && (
            <a className="btn sm primary" href={img} download={`bao-gia-${customerName}.png`}>
              Tải ảnh
            </a>
          )}
        </div>
        {img && <img src={img} alt="Ảnh báo giá" style={{ maxWidth: '100%', border: '1px solid var(--line)', borderRadius: 8 }} />}
      </div>
    </Modal>
  );
}

/** Vẽ ảnh báo giá gọn để sale gửi Zalo (không bắt buộc: sale có ảnh riêng thì đính ảnh đó). */
function drawQuote(q: QuoteItem, customerName: string): string {
  const rowH = 44;
  const w = 900;
  const h = 230 + q.items.length * rowH + (q.note ? 50 : 0);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#5b4bd6';
  g.fillRect(0, 0, w, 90);
  g.fillStyle = '#fff';
  g.font = 'bold 30px sans-serif';
  g.fillText('AILLA · BÁO GIÁ', 30, 55);
  g.font = '18px sans-serif';
  g.fillText(formatVnDate(q.created_at), w - 160, 55);
  g.fillStyle = '#1f2550';
  g.font = 'bold 20px sans-serif';
  g.fillText('Gửi: ' + customerName, 30, 130);
  let y = 175;
  g.font = 'bold 16px sans-serif';
  g.fillStyle = '#667085';
  g.fillText('Mã', 30, y);
  g.fillText('Tên hàng', 170, y);
  g.fillText('SL', 640, y);
  g.fillText('Giá (đ)', 720, y);
  g.font = '17px sans-serif';
  g.fillStyle = '#1f2550';
  for (const i of q.items) {
    y += rowH;
    g.fillText(i.sku, 30, y);
    g.fillText(i.name.length > 42 ? i.name.slice(0, 41) + '…' : i.name, 170, y);
    g.fillText(i.qty != null ? String(i.qty) : '', 640, y);
    g.fillText(i.price != null ? formatVndNumber(i.price) : 'Liên hệ', 720, y);
  }
  if (q.note) {
    g.fillStyle = '#667085';
    g.fillText('Ghi chú: ' + q.note.slice(0, 80), 30, y + 50);
  }
  return cv.toDataURL('image/png');
}

/** Nén ảnh trên máy trước khi gửi (ảnh điện thoại thường vài MB). */
async function shrinkImage(file: File): Promise<{ mime: string; data: string; name: string }> {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, 1400 / Math.max(im.width, im.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(im.width * scale);
    cv.height = Math.round(im.height * scale);
    cv.getContext('2d')!.drawImage(im, 0, 0, cv.width, cv.height);
    return { mime: 'image/jpeg', data: cv.toDataURL('image/jpeg', 0.82), name: file.name };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function QuoteForm({ target, onClose, onSaved }: { target: { lead_id?: string; customer_id?: string }; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [rows, setRows] = useState<Array<{ product: ProductItem; qty: string; price: string }>>([]);
  const [search, setSearch] = useState('');
  const dq = useDebounced(search);
  const found = useApi<{ products: ProductItem[] }>(dq.trim() ? `/api/prices?limit=20&scope=TIER&q=${encodeURIComponent(dq)}` : null);
  const [via, setVia] = useState('Zalo');
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (fileRef.current && files.length === 0) fileRef.current.value = '';
  }, [files]);

  const add = (p: ProductItem) => {
    if (!rows.some((r) => r.product.id === p.id)) setRows([...rows, { product: p, qty: '', price: '' }]);
    setSearch('');
  };
  const save = async () => {
    setSaving(true);
    try {
      const r = await api.post<{ id: string }>('/api/kpp/quotes', {
        ...target,
        sent_via: via,
        note,
        items: rows.map((x) => ({ product_id: x.product.id, qty: x.qty, price: x.price })),
      });
      let failed = 0;
      for (const f of files) {
        try {
          await api.post(`/api/kpp/quotes/${r.data.id}/files`, await shrinkImage(f));
        } catch {
          failed++;
        }
      }
      if (failed) toast.error(`Đã ghi báo giá nhưng ${failed} ảnh chưa lưu được`);
      else toast.success('Đã ghi báo giá');
      onSaved();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Chưa lưu được');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Ghi báo giá"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={!rows.length || saving} onClick={save}>
            {saving ? 'Đang lưu…' : 'Lưu báo giá'}
          </button>
        </>
      }
    >
      <div className="modal-body stack">
        <p className="muted" style={{ margin: 0 }}>
          Sale gửi báo giá cho khách qua Zalo như thường, rồi ghi lại ở đây để web nhắc chăm và lên đơn nhanh. Báo lẻ 1–2 mã cũng được, số lượng không bắt buộc.
        </p>
        <Field label="Mã hàng khách quan tâm">
          <input placeholder="Gõ mã hoặc tên hàng để thêm" value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
        {dq.trim() && (
          <div className="card" style={{ maxHeight: 200, overflow: 'auto' }}>
            {(found.data?.products ?? []).map((p) => (
              <button key={p.id} className="suggest-row" style={{ display: 'block', width: '100%', textAlign: 'left' }} onClick={() => add(p)}>
                <b>{p.sku}</b> {p.name}
              </button>
            ))}
            {!found.loading && (found.data?.products ?? []).length === 0 && <div className="empty">Không thấy mã nào</div>}
          </div>
        )}
        {rows.length > 0 && (
          <div className="table-wrap">
            <table className="data compact">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên hàng</th>
                  <th>Số lượng</th>
                  <th>Giá báo (đ)</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.product.id}>
                    <td>{r.product.sku}</td>
                    <td>{r.product.name}</td>
                    <td>
                      <input type="number" min={0} style={{ width: 90 }} value={r.qty} placeholder="Không bắt buộc" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
                    </td>
                    <td>
                      <input type="number" min={0} style={{ width: 120 }} value={r.price} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                    </td>
                    <td>
                      <button className="btn sm danger" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                        Bỏ
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="form-grid">
          <Field label="Đã gửi qua">
            <select value={via} onChange={(e) => setVia(e.target.value)}>
              {['Zalo', 'Gọi điện', 'Gặp trực tiếp', 'Messenger', 'Khác'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Ảnh báo giá đã gửi" hint="Chọn được nhiều ảnh, tối đa 10">
            <input ref={fileRef} type="file" accept="image/*" multiple onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 10))} />
          </Field>
          <Field label="Ghi chú" full>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ưu đãi đơn đầu, hạn báo giá…" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
