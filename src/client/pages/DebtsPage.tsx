import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { DebtSummary } from '@shared/types';
import { formatVnd, formatVndNumber } from '@shared/money';
import { useApi } from '../lib/hooks';
import { hubPeriodLabel, useHubPeriod } from '../lib/hubPeriod';
import { Card, Kpi, StateBlock } from '../components/ui';
import { CollectPaymentButton } from '../components/CollectPayment';
import { ChannelTag, ChannelTicks, hubGo, useChannel } from '../components/ChannelTicks';
import { useAuth } from '../components/AuthProvider';

interface Totals {
  opening_debt: number;
  official_debt: number;
  projected_debt: number;
  pending_charges: number;
  pending_cash: number;
  customers_exceeded: number;
  receivable?: number;
  overpaid?: number;
}
interface PeriodTotals {
  open: number;
  charges: number;
  paid: number;
  close: number;
}

export function DebtsPage({ mode }: { mode: 'sales' | 'admin' }) {
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  // 13/10 chị: lọc nhanh theo tên khách (gõ không dấu cũng tìm được)
  const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
  // Công nợ hai kênh chung một bảng, tích chọn Kênh phân phối / Kênh OEM (chị Hoa duyệt 06/12).
  const ch = useChannel();
  const { can } = useAuth();
  const qs = new URLSearchParams();
  if (filter) qs.set('filter', filter);
  if (ch.channel) qs.set('channel', ch.channel);
  // Theo ô thời gian trên thanh trên cùng (chị Hoa chọn cách 1, 07/12): nợ đầu kỳ, nợ thêm, đã trả, còn nợ cuối kỳ.
  const per = useHubPeriod();
  qs.set('from', per.from);
  qs.set('to', per.to);
  const debts = useApi<DebtSummary[]>(`/api/debts${qs.size ? `?${qs.toString()}` : ''}`);
  const totals = debts.meta?.totals as Totals | undefined;
  const pt = debts.meta?.period as PeriodTotals | undefined;
  const rows = (debts.data ?? []).filter((d) => !q.trim() || fold(d.customer_name ?? '').includes(fold(q.trim())));

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{mode === 'admin' ? 'Công nợ toàn công ty' : 'Công nợ khách của tôi'}</h2>
          <p>
            Ba khái niệm tách riêng: công nợ chính thức (kế toán xác nhận), chờ ghi nợ / chờ tiền về, và công nợ dự
            kiến dùng để cảnh báo hạn mức.
          </p>
        </div>
        <div className="actions">
          <div className="search">
            <input
              type="search"
              placeholder="Tìm tên khách hàng…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ minWidth: 220 }}
            />
          </div>
          <CollectPaymentButton onDone={() => debts.reload()} />
          <select className="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tất cả khách</option>
            <option value="has_debt">Chỉ khách còn nợ</option>
            <option value="exceeded">Chỉ khách vượt hạn mức</option>
          </select>
        </div>
      </div>

      <div className="kpis kpi-slim">
        <Kpi label="Nợ đầu kỳ" value={formatVnd(pt?.open ?? 0)} hint={hubPeriodLabel()} />
        <Kpi label="Nợ thêm trong kỳ" value={formatVnd(pt?.charges ?? 0)} hint="Đơn đã giao, kế toán xác nhận" />
        <Kpi label="Đã trả trong kỳ" value={formatVnd(pt?.paid ?? 0)} hint="Tiền kế toán đã xác nhận" />
        <Kpi label="Còn nợ cuối kỳ" value={formatVnd(pt?.close ?? 0)} />
        <Kpi
          label="Khách vượt hạn mức"
          value={totals?.customers_exceeded ?? 0}
          tone={totals?.customers_exceeded ? 'bad' : 'good'}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <ChannelTicks ch={ch} />
        <span style={{ flex: 1 }} />
        {mode === 'admin' && ch.oem && can('order.accounting.confirm') && window.self !== window.top && (
          <button type="button" className="btn sm" style={{ marginBottom: 10 }} onClick={() => hubGo('gc_cn')}>
            Nợ đầu kỳ, phiếu phải thu khách OEM
          </button>
        )}
      </div>
      <Card bodyClass="">
        <StateBlock
          loading={debts.loading}
          error={debts.error}
          empty={rows.length === 0}
          emptyText={q.trim() ? `Không có khách nào tên chứa "${q.trim()}".` : 'Không có dữ liệu công nợ.'}
        >
          <div className="table-wrap">
            <table className="data wide">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Loại khách</th>
                  {mode === 'admin' && <th>Sale</th>}
                  <th className="right">Nợ đầu kỳ (đ)</th>
                  <th className="right">Nợ thêm trong kỳ (đ)</th>
                  <th className="right">Đã trả trong kỳ (đ)</th>
                  <th className="right">Còn nợ cuối kỳ (đ)</th>
                  <th className="right">Chờ ghi nợ (đ)</th>
                  <th className="right">Chờ tiền về (đ)</th>
                  <th className="right">Dự kiến (đ)</th>
                  <th className="right">Hạn mức (đ)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((debt) => (
                  <tr key={debt.customer_id}>
                    <td>
                      <Link
                        to={`/${mode}/customers/${debt.customer_id}`}
                        className="rowlink"
                      >
                        {debt.customer_name}
                      </Link>
                      {debt.official_exceeded && <div><span className="badge red">Vượt hạn mức chính thức</span></div>}
                      {!debt.official_exceeded && debt.projected_exceeded && (
                        <div><span className="badge orange">Vượt hạn mức dự kiến</span></div>
                      )}
                    </td>
                    <td><ChannelTag oem={debt.is_oem} /></td>
                    {mode === 'admin' && <td>{debt.owner_name ?? '—'}</td>}
                    <td className="right nowrap">{formatVndNumber(debt.period?.open ?? 0)}</td>
                    <td className="right nowrap">{formatVndNumber(debt.period?.charges ?? 0)}</td>
                    <td className="right nowrap">{formatVndNumber(debt.period?.paid ?? 0)}</td>
                    <td className="right nowrap">
                      <strong>{formatVndNumber(debt.period?.close ?? 0)}</strong>
                    </td>
                    <td className="right nowrap">{formatVndNumber(debt.pending_charges)}</td>
                    <td className="right nowrap">{formatVndNumber(debt.pending_cash)}</td>
                    <td className="right nowrap">{formatVndNumber(debt.projected_debt)}</td>
                    <td className="right nowrap muted">{formatVndNumber(debt.limit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </StateBlock>
      </Card>
    </>
  );
}
