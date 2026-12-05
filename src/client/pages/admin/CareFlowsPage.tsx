/**
 * Cài đặt › Luồng chăm sóc (chị Hoa 05/12/2026): luồng không viết cứng trong code.
 * Mỗi luồng: các bước theo ngày (việc, kênh), sau bước cuối cứ N ngày làm một việc, quá M ngày chưa chốt thì xử lý.
 */
import { useEffect, useState } from 'react';
import {
  CARE_CHANNELS,
  FLOW_APPLY,
  FLOW_APPLY_LABELS,
  FLOW_ENDS,
  FLOW_END_LABELS,
  checkFlow,
  flowPlan,
  type KppFlow,
} from '@shared/kpp';
import { ApiError, api } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { Card, Field, PageHead, StateBlock, useToast } from '../../components/ui';
import type { UserSummary } from '@shared/types';

const THRESHOLD_LABELS: Array<[string, string]> = [
  ['returning_pct', 'Khách cũ quay lại mua (≥ %)'],
  ['appt_ontime_pct', 'Lịch hẹn làm đúng hạn (≥ %)'],
  ['new_first_per_sale', 'Khách mới chốt đơn đầu mỗi sale mỗi tháng (≥)'],
  ['sku_per_order', 'Số mã hàng mỗi đơn (≥)'],
  ['late_max_per_sale', 'Khách quá hạn đặt lại mỗi sale (≤)'],
  ['speed_days', 'Tốc độ gọi data mới (≤ ngày)'],
  ['care_per_day', 'Lần chăm mỗi ngày mỗi sale (≥)'],
  ['quote_to_order_pct', 'Báo giá thành đơn (≥ %)'],
  ['debt30_pct', 'Nợ quá 30 ngày so với doanh số (≤ %)'],
];

/** Chỉ tiêu doanh số tháng từng sale (triệu đồng) + mức cần đạt các chỉ số của trang Báo cáo. */
function TargetsCard() {
  const toast = useToast();
  const data = useApi<{ targets: Record<string, number>; thresholds: Record<string, number> }>('/api/kpp/targets');
  const users = useApi<UserSummary[]>('/api/users');
  const [tg, setTg] = useState<Record<string, string>>({});
  const [th, setTh] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!data.data) return;
    setTg(Object.fromEntries(Object.entries(data.data.targets).map(([k, v]) => [k, String(v / 1e6)])));
    setTh(Object.fromEntries(Object.entries(data.data.thresholds).map(([k, v]) => [k, String(v)])));
  }, [data.data]);
  const sales = (users.data ?? []).filter((u) => u.role === 'EMPLOYEE' || u.role === 'MANAGER');
  const save = async () => {
    try {
      await api.put('/api/kpp/targets', {
        targets: Object.fromEntries(Object.entries(tg).map(([k, v]) => [k, Math.round(Number(v || 0) * 1e6)])),
        thresholds: Object.fromEntries(Object.entries(th).map(([k, v]) => [k, Number(v)])),
      });
      toast.success('Đã lưu chỉ tiêu và mức cần đạt');
      data.reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Chưa lưu được');
    }
  };
  return (
    <Card title="Chỉ tiêu và mức cần đạt">
      <StateBlock loading={data.loading && !data.data} error={data.error}>
        <div className="grid-2">
          <div>
            <h4 style={{ margin: '0 0 8px' }}>Chỉ tiêu doanh số tháng (triệu đồng)</h4>
            {sales.map((u) => (
              <div className="toolbar" key={u.id} style={{ marginBottom: 6 }}>
                <span style={{ flex: 1 }}>{u.display_name}</span>
                <input type="number" min={0} style={{ width: 110 }} value={tg[u.id] ?? ''} placeholder="0" aria-label={'Chỉ tiêu ' + u.display_name} onChange={(e) => setTg({ ...tg, [u.id]: e.target.value })} />
              </div>
            ))}
          </div>
          <div>
            <h4 style={{ margin: '0 0 8px' }}>Mức cần đạt</h4>
            {THRESHOLD_LABELS.map(([k, label]) => (
              <div className="toolbar" key={k} style={{ marginBottom: 6 }}>
                <span style={{ flex: 1 }}>{label}</span>
                <input type="number" min={0} style={{ width: 90 }} value={th[k] ?? ''} aria-label={label} onChange={(e) => setTh({ ...th, [k]: e.target.value })} />
              </div>
            ))}
          </div>
        </div>
        <div className="actions" style={{ marginTop: 10 }}>
          <button className="btn primary" onClick={save}>
            Lưu chỉ tiêu
          </button>
        </div>
      </StateBlock>
    </Card>
  );
}

type Draft = Omit<KppFlow, 'sort' | 'active' | 'every_days'> & { every_days: number | '' };

const blank = (): Draft => ({
  id: 'new',
  name: '',
  apply_on: 'MANUAL',
  steps: [{ day: 1, job: '', channel: 'Gọi điện' }],
  every_days: 2,
  every_job: '',
  until_days: 14,
  end_action: 'REPORT',
});

export function CareFlowsPage() {
  const toast = useToast();
  const flows = useApi<KppFlow[]>('/api/kpp/flows?all=1');
  const settings = useApi<{ dormant_days: number; reorder_default_days: number }>('/api/kpp/settings');
  const [dormant, setDormant] = useState('');
  useEffect(() => {
    if (settings.data) setDormant(String(settings.data.dormant_days));
  }, [settings.data]);
  const [adding, setAdding] = useState(false);

  return (
    <div className="stack">
      <PageHead
        title="Chỉ tiêu & luồng chăm"
        subtitle="Chỉ tiêu dùng cho trang Báo cáo. Khách tự vào luồng chăm, web tự sinh việc ở Việc hôm nay của sale."
        actions={
          <button className="btn primary" onClick={() => setAdding(true)} disabled={adding}>
            + Thêm luồng
          </button>
        }
      />
      <TargetsCard />
      <Card title="Khách cũ tự vào luồng">
        <div className="toolbar">
          <span>Quá chu kỳ đặt lại (mặc định {settings.data?.reorder_default_days ?? 30} ngày, hoặc chu kỳ riêng của khách) → luồng "Khách quá hạn đặt lại".</span>
        </div>
        <div className="toolbar" style={{ marginTop: 8 }}>
          <span>Không đặt hàng quá</span>
          <input type="number" min={15} max={365} style={{ width: 80 }} value={dormant} onChange={(e) => setDormant(e.target.value)} aria-label="Số ngày ngủ đông" />
          <span>ngày → luồng "Kích lại khách ngủ đông".</span>
          <button
            className="btn sm"
            onClick={async () => {
              try {
                await api.put('/api/kpp/settings', { dormant_days: Number(dormant) });
                toast.success('Đã lưu');
                settings.reload();
              } catch (e) {
                toast.error(e instanceof ApiError ? e.message : 'Chưa lưu được');
              }
            }}
          >
            Lưu
          </button>
        </div>
      </Card>
      <StateBlock loading={flows.loading} error={flows.error}>
        {adding && (
          <FlowEditor
            flow={blank()}
            onSaved={() => {
              setAdding(false);
              flows.reload();
            }}
            onCancel={() => setAdding(false)}
          />
        )}
        {(flows.data ?? []).map((f) => (
          <FlowEditor key={f.id + f.active} flow={{ ...f, every_days: f.every_days ?? '' }} off={!f.active} onSaved={flows.reload} />
        ))}
      </StateBlock>
    </div>
  );
}

function FlowEditor({ flow, off, onSaved, onCancel }: { flow: Draft; off?: boolean; onSaved: () => void; onCancel?: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<Draft>(flow);
  const [busy, setBusy] = useState(false);
  const every = d.every_days === '' ? null : Number(d.every_days);
  const err = checkFlow({ ...d, every_days: every });
  const plan = err ? [] : flowPlan({ ...d, every_days: every });
  const setStep = (i: number, patch: Partial<Draft['steps'][number]>) => setD({ ...d, steps: d.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const save = async () => {
    setBusy(true);
    try {
      await api.put(`/api/kpp/flows/${d.id}`, { ...d, every_days: every });
      toast.success(off ? 'Đã lưu và bật lại luồng' : 'Đã lưu luồng');
      onSaved();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Chưa lưu được');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={d.id === 'new' ? 'Luồng mới' : d.name + (off ? ' (đang tắt)' : '')}
      action={
        d.id !== 'new' && !off ? (
          <button
            className="btn sm danger"
            onClick={async () => {
              if (!window.confirm('Tắt luồng này? Khách đang đi luồng vẫn chạy nốt, khách mới không vào nữa.')) return;
              await api.post(`/api/kpp/flows/${d.id}/off`, {});
              onSaved();
            }}
          >
            Tắt luồng
          </button>
        ) : undefined
      }
    >
      <div className="form-grid">
        <Field label="Tên luồng">
          <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </Field>
        <Field label="Khách vào luồng khi">
          <select value={d.apply_on} onChange={(e) => setD({ ...d, apply_on: e.target.value as Draft['apply_on'] })}>
            {FLOW_APPLY.map((a) => (
              <option key={a} value={a}>
                {FLOW_APPLY_LABELS[a]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table className="data compact">
          <thead>
            <tr>
              <th>Ngày thứ</th>
              <th>Việc cần làm</th>
              <th>Kênh</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {d.steps.map((s, i) => (
              <tr key={i}>
                <td>
                  <input type="number" min={1} style={{ width: 70 }} value={s.day} onChange={(e) => setStep(i, { day: Number(e.target.value) })} aria-label="Ngày thứ" />
                </td>
                <td>
                  <input style={{ width: '100%', minWidth: 260 }} value={s.job} onChange={(e) => setStep(i, { job: e.target.value })} aria-label="Việc cần làm" />
                </td>
                <td>
                  <select value={s.channel} onChange={(e) => setStep(i, { channel: e.target.value })} aria-label="Kênh">
                    {CARE_CHANNELS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <button className="btn sm danger" onClick={() => setD({ ...d, steps: d.steps.filter((_, j) => j !== i) })}>
                    Bỏ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        className="btn sm"
        style={{ marginTop: 8 }}
        onClick={() => setD({ ...d, steps: [...d.steps, { day: Math.max(0, ...d.steps.map((s) => s.day)) + 1, job: '', channel: 'Zalo' }] })}
      >
        + Thêm bước
      </button>
      <div className="toolbar" style={{ marginTop: 12 }}>
        <span>Sau bước cuối, cứ</span>
        <input type="number" min={1} style={{ width: 70 }} value={d.every_days} onChange={(e) => setD({ ...d, every_days: e.target.value === '' ? '' : Number(e.target.value) })} aria-label="Số ngày lặp" />
        <span>ngày một lần:</span>
        <input style={{ flex: 1, minWidth: 220 }} value={d.every_job ?? ''} onChange={(e) => setD({ ...d, every_job: e.target.value })} aria-label="Việc lặp lại" placeholder="Để trống số ngày nếu không lặp" />
      </div>
      <div className="toolbar" style={{ marginTop: 8 }}>
        <span>Quá</span>
        <input type="number" min={1} max={365} style={{ width: 70 }} value={d.until_days} onChange={(e) => setD({ ...d, until_days: Number(e.target.value) })} aria-label="Số ngày tối đa" />
        <span>ngày chưa chốt thì</span>
        <select value={d.end_action} onChange={(e) => setD({ ...d, end_action: e.target.value as Draft['end_action'] })} aria-label="Khi quá hạn">
          {FLOW_ENDS.map((x) => (
            <option key={x} value={x}>
              {FLOW_END_LABELS[x]}
            </option>
          ))}
        </select>
      </div>
      <p className={err ? 'error' : 'muted'} style={{ margin: '10px 0' }}>
        {err ?? `Các ngày có việc: ${plan.join(', ')}`}
      </p>
      <div className="actions">
        {onCancel && (
          <button className="btn" onClick={onCancel}>
            Huỷ
          </button>
        )}
        <button className="btn primary" disabled={Boolean(err) || busy} onClick={save}>
          Lưu luồng
        </button>
      </div>
    </Card>
  );
}
