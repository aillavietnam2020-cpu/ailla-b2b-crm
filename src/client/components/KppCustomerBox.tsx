/**
 * Hồ sơ khách hàng: luồng chăm đang đi (đổi được) + báo giá đã gửi (CRM Kênh phân phối, chị Hoa 05/12/2026).
 * Ghi chăm khách hàng vẫn dùng nút "Ghi chăm sóc" có sẵn của hồ sơ.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { Card, useToast } from './ui';
import { QuoteForm, QuoteList } from '../pages/LeadsPage';

interface RunInfo {
  id: string;
  flow_id: string;
  day: number;
  flow: { until_days: number } | null;
  task: { kind: 'step'; job: string; channel: string; late: number } | { kind: 'end' } | null;
}

export function KppCustomerBox({ customerId, customerName }: { customerId: string; customerName: string }) {
  const toast = useToast();
  const navigate = useNavigate();
  const run = useApi<RunInfo | null>(`/api/kpp/customers/${customerId}/run`);
  const flows = useApi<Array<{ id: string; name: string }>>('/api/kpp/flows');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const quotes = useApi<any[]>(`/api/kpp/quotes?customer_id=${customerId}`);
  const [showQuote, setShowQuote] = useState(false);
  const r = run.data;

  return (
    <>
      <Card title="Luồng chăm sóc">
        <div className="toolbar">
          <select
            className="select"
            aria-label="Luồng chăm"
            value={r?.flow_id ?? ''}
            onChange={async (e) => {
              try {
                await api.post('/api/kpp/runs', { customer_id: customerId, flow_id: e.target.value });
                toast.success(e.target.value ? 'Đã đổi luồng chăm' : 'Đã dừng luồng');
                run.reload();
              } catch (err) {
                toast.error(err instanceof ApiError ? err.message : 'Chưa đổi được');
              }
            }}
          >
            <option value="">Không theo luồng</option>
            {(flows.data ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        {r && (
          <p className="muted" style={{ margin: '8px 0 0' }}>
            Ngày {Math.min(r.day, r.flow?.until_days ?? r.day)}/{r.flow?.until_days}
            {r.task?.kind === 'step' ? ` · Hôm nay: ${r.task.job} (${r.task.channel})` : ' · Hôm nay không có việc'}
          </p>
        )}
      </Card>
      <QuoteList
        quotes={quotes.data ?? []}
        customerName={customerName}
        canAdd
        onAdd={() => setShowQuote(true)}
        onOrder={(qid) => navigate(`/sales/orders/new?customer_id=${customerId}&quote_id=${qid}`)}
      />
      {showQuote && (
        <QuoteForm
          target={{ customer_id: customerId }}
          onClose={() => setShowQuote(false)}
          onSaved={() => {
            setShowQuote(false);
            quotes.reload();
          }}
        />
      )}
    </>
  );
}
