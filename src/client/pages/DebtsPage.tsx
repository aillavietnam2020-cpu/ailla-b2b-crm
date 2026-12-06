import { useState } from 'react';
import { PcKpis } from '../components/PcKpis';
import { Link } from 'react-router-dom';
import type { DebtSummary } from '@shared/types';
import { formatVndNumber } from '@shared/money';
import { useApi } from '../lib/hooks';
import { hubPeriodLabel, useHubPeriod } from '../lib/hubPeriod';
import { Card, StateBlock } from '../components/ui';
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

/** Số tiền gọn kiểu Pancake: 1.863.283.781 đ → 1,86 tỷ; dưới 1 tỷ → 257,3 tr. */
const money = (v: number | null | undefined) => {
  const n = Number(v ?? 0);
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`;
  if (a >= 1e6) return `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
  return `${n.toLocaleString('vi-VN')} đ`;
};

/** Số trong bảng công nợ: 0 hiện "–" mờ, số âm màu đỏ (chị Hoa 07/12: bớt rối mắt). */
const num = (v: number | null | undefined) => {
  const n = Number(v ?? 0);
  if (!n) return <span className="debt-zero">–</span>;
  return <span className={n < 0 ? 'debt-neg' : undefined}>{formatVndNumber(n)}</span>;
};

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
  // Khách không có số nào (mọi cột đều 0) thì không hiện dòng (chị Hoa 07/12: trống thì thêm làm gì).
  const hasNum = (d: DebtSummary) =>
    [d.period?.open, d.period?.charges, d.period?.paid, d.period?.close, d.pending_charges, d.pending_cash, d.projected_debt].some((v) => Number(v ?? 0) !== 0);
  const rows = (debts.data ?? []).filter((d) => hasNum(d) && (!q.trim() || fold(d.customer_name ?? '').includes(fold(q.trim()))));

  return (
    <>
      <div className="pc-bar">
        <div className="search">
          <input type="search" placeholder="Tìm tên khách hàng…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Tất cả khách</option>
          <option value="has_debt">Chỉ khách còn nợ</option>
          <option value="exceeded">Chỉ khách vượt hạn mức</option>
        </select>
        <ChannelTicks ch={ch} />
        <span className="grow" />
        {mode === 'admin' && ch.oem && can('order.accounting.confirm') && window.self !== window.top && (
          <button type="button" className="btn sm" onClick={() => hubGo('gc_cn')}>
            Nợ đầu kỳ, phiếu phải thu khách OEM
          </button>
        )}
        <CollectPaymentButton onDone={() => debts.reload()} />
      </div>
      {/* Kiểu Pancake (chị Hoa 07/12): bỏ tiêu đề + dòng giải thích, ô số gọn, công cụ một hàng */}
      <PcKpis
        items={[
          { label: 'Nợ đầu kỳ', value: money(pt?.open), color: '#64748b', icon: 'wallet', title: hubPeriodLabel() },
          { label: 'Nợ thêm trong kỳ', value: money(pt?.charges), color: '#d97706', icon: 'up', title: 'Đơn đã giao, kế toán xác nhận' },
          { label: 'Đã trả trong kỳ', value: money(pt?.paid), color: '#16a34a', icon: 'check', title: 'Tiền kế toán đã xác nhận' },
          { label: 'Còn nợ cuối kỳ', value: money(pt?.close), color: '#2563eb', icon: 'money' },
          { label: 'Khách vượt hạn mức', value: totals?.customers_exceeded ?? 0, color: totals?.customers_exceeded ? '#dc2626' : '#16a34a', icon: 'alert', onClick: () => setFilter('exceeded') },
        ]}
      />
      <Card bodyClass="">
        <StateBlock
          loading={debts.loading}
          error={debts.error}
          empty={rows.length === 0}
          emptyText={q.trim() ? `Không có khách nào tên chứa "${q.trim()}".` : 'Không có dữ liệu công nợ.'}
        >
          <div className="table-wrap">
            <table className="data wide debt-table">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th title="Vượt: công nợ chính thức đã vượt hạn mức. Sắp vượt: tính cả đơn chờ ghi nợ thì vượt.">Hạn mức</th>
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
                        title={debt.customer_name ?? ''}
                      >
                        {debt.customer_name}
                      </Link>
                    </td>
                    {/* Cột riêng, 1–2 chữ (chị Hoa 07/12) */}
                    <td className="nowrap">
                      {debt.official_exceeded ? (
                        <span className="debt-over" title="Công nợ chính thức đã vượt hạn mức">⚠ Vượt</span>
                      ) : debt.projected_exceeded ? (
                        <span className="debt-soon" title="Tính cả đơn chờ ghi nợ thì vượt hạn mức">Sắp vượt</span>
                      ) : null}
                    </td>
                    <td><ChannelTag oem={debt.is_oem} /></td>
                    {mode === 'admin' && <td>{debt.owner_name ?? '—'}</td>}
                    <td className="right nowrap">{num(debt.period?.open)}</td>
                    <td className="right nowrap">{num(debt.period?.charges)}</td>
                    <td className="right nowrap">{num(debt.period?.paid)}</td>
                    <td className="right nowrap">
                      <strong>{num(debt.period?.close)}</strong>
                    </td>
                    <td className="right nowrap">{num(debt.pending_charges)}</td>
                    <td className="right nowrap">{num(debt.pending_cash)}</td>
                    <td className="right nowrap">{num(debt.projected_debt)}</td>
                    <td className="right nowrap muted">{num(debt.limit)}</td>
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
