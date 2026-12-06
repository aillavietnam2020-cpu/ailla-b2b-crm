/**
 * Khuyến mại Kênh phân phối (chị Hoa duyệt bản mẫu 06/12/2026):
 * trang danh sách + tạo / sửa / tắt chương trình, và khối "Theo dõi khuyến mại" dùng ở tab Khuyến mại của trang Báo cáo.
 * Bảng so sánh kiểu Pancake: số to, % so kỳ trước có mũi tên xanh / đỏ, không kẻ ô dọc.
 * 07/12 (đợt 3): chung một mục menu, chương trình hai kênh riêng nhau; nút chọn Kênh phân phối / Kênh OEM.
 * Tạo chương trình: bước 1 chọn kênh, bước 2 áp cho cấp khách (Kênh phân phối) hoặc khách OEM (Kênh OEM).
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CustomerListItem } from '@shared/types';
import type { ProductItem } from '@shared/types';
import { formatVnDate, vnDate } from '@shared/datetime';
import { formatVndNumber } from '@shared/money';
import { ApiError, api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { Card, Field, Modal, StateBlock, useToast } from '../components/ui';
import { useAuth } from '../components/AuthProvider';

export type PromoKind = 'QTY' | 'ORDER_VALUE' | 'GIFT' | 'SAME_PRICE' | 'VOUCHER';
type Cfg = Record<string, unknown>;
export interface Promo {
  id: string;
  name: string;
  kind: PromoKind;
  config: Cfg;
  tier_ids: string[];
  channel: 'pp' | 'oem';
  customer_ids: string[];
  valid_from: string;
  valid_to: string;
  per_customer_limit: number | null;
  gift_budget: number | null;
  status: 'ACTIVE' | 'OFF';
  state: 'RUN' | 'WAIT' | 'END' | 'OFF';
  orders?: number;
  orders_pending?: number;
  gift_qty?: number;
  gift_value?: number;
  from?: string | null;
  to?: string | null;
  prev_from?: string | null;
  prev_to?: string | null;
  stats?: {
    orders_all: number;
    revenue: number;
    prev_revenue: number;
    returning: number | null;
    prev_returning: number | null;
    new_customers: number;
    prev_new_customers: number;
    aov: number | null;
    prev_aov: number | null;
  } | null;
}
type Catalog = { tiers: Array<{ id: string; code: string; name: string }>; products: ProductItem[] };

export const KIND_LABEL: Record<PromoKind, string> = {
  QTY: 'Giảm theo số lượng',
  ORDER_VALUE: 'Giảm theo giá trị đơn',
  GIFT: 'Mua tặng quà',
  SAME_PRICE: 'Đồng giá',
  VOUCHER: 'Mã giảm giá',
};
const KIND_HINT: Record<PromoKind, string> = {
  QTY: 'Mua từ 50 sản phẩm giảm 5%',
  ORDER_VALUE: 'Đơn từ 20 triệu giảm 1 triệu',
  GIFT: 'Mua 10 tặng 1, hoặc tặng hàng khác',
  SAME_PRICE: 'Các mã chọn cùng một giá',
  VOUCHER: 'Sale nhập mã khi lên đơn',
};
const STATE: Record<Promo['state'], [string, string]> = {
  RUN: ['Đang chạy', 'pk-run'],
  WAIT: ['Chưa bắt đầu', 'pk-wait'],
  END: ['Đã kết thúc', 'pk-end'],
  OFF: ['Đã tắt', 'pk-end'],
};
const money = (n: number | null | undefined) => (n == null ? '—' : formatVndNumber(Math.round(n)));
const num = (v: unknown) => Number(v) || 0;
const short = (n: number) => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' tr' : formatVndNumber(Math.round(n)));

/** Câu mô tả chương trình, dùng ở danh sách, trang lên đơn và báo cáo. */
export function describePromo(p: Pick<Promo, 'kind' | 'config'>, products: ProductItem[] = []): string {
  const c = p.config;
  const pn = (id: unknown) => products.find((x) => x.id === id)?.name ?? 'sản phẩm đã chọn';
  switch (p.kind) {
    case 'QTY': {
      const what = c.target === 'PRODUCT' ? pn(c.target_id) : c.target === 'GROUP' ? `nhóm ${products.find((x) => x.group_id === c.target_id)?.group_name ?? 'đã chọn'}` : 'mọi mã';
      return `Mua từ ${num(c.min_qty)} sản phẩm (${what}) giảm ${num(c.pct)}%`;
    }
    case 'ORDER_VALUE':
      return `Đơn từ ${money(num(c.min_amount))} đ giảm ${money(num(c.off_amount))} đ`;
    case 'GIFT':
      return `Mua ${num(c.buy_qty)} ${pn(c.buy_id)} tặng ${num(c.gift_qty)} ${pn(c.gift_id)}`;
    case 'SAME_PRICE':
      return `${Array.isArray(c.product_ids) ? c.product_ids.length : 0} mã đồng giá ${money(num(c.price))} đ`;
    case 'VOUCHER':
      return `Mã ${String(c.code ?? '')} giảm ${money(num(c.off_amount))} đ cho đơn từ ${money(num(c.min_amount))} đ`;
  }
}

const tierText = (ids: string[], tiers: Catalog['tiers']) => (ids.length ? ids.map((id) => tiers.find((t) => t.id === id)?.name ?? '?').join(', ') : 'Mọi cấp');
type PromoCh = 'pp' | 'oem';
const CH_NAME: Record<PromoCh, string> = { pp: 'Kênh phân phối', oem: 'Kênh OEM' };
/** Chương trình áp cho ai: cấp khách (Kênh phân phối) hoặc khách OEM. */
const applyText = (p: Pick<Promo, 'channel' | 'tier_ids' | 'customer_ids'>, tiers: Catalog['tiers'], oemCusts: Array<{ id: string; name: string }> = []) =>
  p.channel === 'oem'
    ? p.customer_ids.length
      ? p.customer_ids.map((id) => oemCusts.find((c) => c.id === id)?.name ?? 'khách đã chọn').join(', ')
      : 'Mọi khách OEM'
    : tierText(p.tier_ids, tiers);
/** Khách Kênh OEM (giá riêng, không cấp) để chọn khi tạo chương trình Kênh OEM. */
function useOemCustomers(on = true) {
  return useApi<CustomerListItem[]>(on ? '/api/customers?channel=oem&page_size=200' : null);
}
const dd = (d?: string | null) => (d ? formatVnDate(d).slice(0, 5) : '');

function Chg({ now, prev, points }: { now: number | null | undefined; prev: number | null | undefined; points?: boolean }) {
  if (now == null || prev == null || (!points && !prev)) return <span className="pk-c muted">chưa có kỳ trước</span>;
  const d = points ? now - prev : ((now - prev) / prev) * 100;
  const up = d >= 0;
  return (
    <span className={`pk-c ${up ? 'pk-up' : 'pk-dn'}`}>
      {up ? '▲' : '▼'} {points ? `${Math.abs(Math.round(d))} điểm` : `${Math.abs(d).toFixed(1).replace('.', ',')}%`}
    </span>
  );
}

/** Tab Khuyến mại trong trang Báo cáo. */
export function PromoTracking({ channel = 'all' }: { channel?: 'all' | PromoCh }) {
  const list = useApi<{ items: Promo[] }>('/api/kpp/promotions');
  const cat = useApi<Catalog>('/api/prices');
  const oem = useOemCustomers(channel !== 'pp');
  // Dashboard đang chọn kênh nào thì chỉ theo dõi chương trình của kênh đó.
  const items = (list.data?.items ?? []).filter((x) => channel === 'all' || x.channel === channel);
  const [sel, setSel] = useState('');
  const p = items.find((x) => x.id === sel) ?? items.find((x) => x.stats) ?? items[0];
  const s = p?.stats;
  const prods = cat.data?.products ?? [];
  return (
    <StateBlock loading={list.loading && !list.data} error={list.error}>
      {!items.length ? (
        <Card title="Theo dõi khuyến mại">
          <p className="muted" style={{ margin: 0 }}>Chưa có chương trình khuyến mại nào{channel === 'all' ? '' : ` của ${CH_NAME[channel]}`}. Tạo ở mục Khuyến mại.</p>
        </Card>
      ) : (
        <>
          <Card
            title="Theo dõi khuyến mại"
            action={
              <select className="select" value={p?.id ?? ''} onChange={(e) => setSel(e.target.value)} aria-label="Chọn chương trình">
                {items.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            }
          >
            {p && (
              <>
                <p className="muted" style={{ margin: '0 0 10px' }}>
                  {CH_NAME[p.channel]} · {describePromo(p, prods)} · {applyText(p, cat.data?.tiers ?? [], oem.data ?? [])} · chạy {dd(p.valid_from)}–{dd(p.valid_to)} · {STATE[p.state][0]}
                  {s && p.prev_from ? ` · so với ${dd(p.prev_from)}–${dd(p.prev_to)}` : ''}
                </p>
                {!s ? (
                  <p className="muted" style={{ margin: 0 }}>Chương trình chưa bắt đầu, chưa có số.</p>
                ) : (
                  <div className="pk-tiles">
                    <div className="pk-tile">
                      <div className="pk-lb">Số đơn áp chương trình</div>
                      <div className="pk-v">{p.orders ?? 0}</div>
                      <span className="pk-c muted">
                        trên {s.orders_all} đơn kỳ này{p.orders_pending ? ` · ${p.orders_pending} đơn chưa xuất` : ''}
                      </span>
                    </div>
                    <div className="pk-tile">
                      <div className="pk-lb">Quà đã tặng</div>
                      <div className="pk-v">{p.gift_qty ? `${formatVndNumber(p.gift_qty)} sp` : '—'}</div>
                      <span className="pk-c muted">{p.gift_qty ? `trị giá ${short(p.gift_value ?? 0)} đ` : 'chưa tặng quà'}</span>
                    </div>
                    <div className="pk-tile">
                      <div className="pk-lb">Doanh thu lúc chạy</div>
                      <div className="pk-v">{short(s.revenue)} đ</div>
                      <Chg now={s.revenue} prev={s.prev_revenue} />
                    </div>
                    <div className="pk-tile">
                      <div className="pk-lb">Tỷ lệ tái mua</div>
                      <div className="pk-v">{s.returning == null ? '—' : `${Math.round(s.returning)}%`}</div>
                      <Chg now={s.returning} prev={s.prev_returning} points />
                    </div>
                    <div className="pk-tile">
                      <div className="pk-lb">Khách mới</div>
                      <div className="pk-v">{s.new_customers}</div>
                      <Chg now={s.new_customers} prev={s.prev_new_customers} />
                    </div>
                    <div className="pk-tile">
                      <div className="pk-lb">Giá trị đơn trung bình</div>
                      <div className="pk-v">{s.aov == null ? '—' : `${short(s.aov)} đ`}</div>
                      <Chg now={s.aov} prev={s.prev_aov} />
                    </div>
                  </div>
                )}
                <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }}>
                  Số đơn và quà: đơn đã xuất kho có chọn chương trình này. Doanh thu, tái mua, khách mới, giá trị đơn: khách được hưởng chương trình, trong lúc chạy, so
                  với cùng số ngày ngay trước khi chạy.
                </p>
              </>
            )}
          </Card>
          <Card title="So sánh các chương trình" bodyClass="">
            <div className="table-wrap">
              <table className="pk">
                <thead>
                  <tr>
                    <th>Chương trình</th>
                    <th>Số đơn áp</th>
                    <th>Quà đã tặng</th>
                    <th>Doanh thu</th>
                    <th>Tái mua</th>
                    <th>Khách mới</th>
                    <th>Giá trị đơn TB</th>
                  </tr>
                </thead>
                <tbody>
                  {items
                    .filter((x) => x.stats)
                    .map((x) => (
                      <tr key={x.id} onClick={() => setSel(x.id)} style={{ cursor: 'pointer' }}>
                        <td>
                          {x.name}
                          <span className="pk-c muted">
                            {dd(x.valid_from)}–{dd(x.valid_to)} · {STATE[x.state][0]}
                          </span>
                        </td>
                        <td>{x.orders ?? 0}</td>
                        <td>
                          {x.gift_qty ? `${formatVndNumber(x.gift_qty)} sp` : '—'}
                          {x.gift_qty ? <span className="pk-c muted">{short(x.gift_value ?? 0)} đ</span> : null}
                        </td>
                        <td>
                          {short(x.stats!.revenue)}
                          <Chg now={x.stats!.revenue} prev={x.stats!.prev_revenue} />
                        </td>
                        <td>
                          {x.stats!.returning == null ? '—' : `${Math.round(x.stats!.returning)}%`}
                          <Chg now={x.stats!.returning} prev={x.stats!.prev_returning} points />
                        </td>
                        <td>
                          {x.stats!.new_customers}
                          <Chg now={x.stats!.new_customers} prev={x.stats!.prev_new_customers} />
                        </td>
                        <td>
                          {x.stats!.aov == null ? '—' : short(x.stats!.aov)}
                          <Chg now={x.stats!.aov} prev={x.stats!.prev_aov} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </StateBlock>
  );
}

/** Trang Kênh phân phối › Khuyến mại. */
export function KppPromotionsPage() {
  const { can } = useAuth();
  const manager = can('dashboard.manager');
  const toast = useToast();
  const list = useApi<{ items: Promo[] }>('/api/kpp/promotions');
  const cat = useApi<Catalog>('/api/prices');
  const oem = useOemCustomers();
  const [sp, setSp] = useSearchParams();
  const ch: PromoCh = sp.get('kenh') === 'oem' ? 'oem' : 'pp';
  const rows = (list.data?.items ?? []).filter((p) => p.channel === ch);
  const [edit, setEdit] = useState<Promo | 'new' | null>(null);
  const tiers = cat.data?.tiers ?? [];
  const prods = cat.data?.products ?? [];
  async function toggle(p: Promo) {
    try {
      await api.post(`/api/kpp/promotions/${p.id}/toggle`, { active: p.status !== 'ACTIVE' });
      list.reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Không lưu được');
    }
  }
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h2>Khuyến mại</h2>
          <p className="muted">
            Chung một mục, chương trình hai kênh riêng nhau: mỗi chương trình thuộc đúng một kênh. Sale lên đơn thì web chỉ gợi ý chương trình đúng kênh của khách.
            Kết quả xem ở Dashboard quản trị › Báo cáo khuyến mại.
          </p>
        </div>
        <div className="actions">
          {manager && (
            <button className="btn primary" onClick={() => setEdit('new')}>
              + Tạo chương trình
            </button>
          )}
        </div>
      </div>
      <div className="dq-chips">
        <span className="muted">Xem kênh:</span>
        {(['pp', 'oem'] as const).map((k) => (
          <button key={k} className={ch === k ? 'on' : ''} onClick={() => setSp(k === 'pp' ? {} : { kenh: k }, { replace: true })}>
            {CH_NAME[k]}
          </button>
        ))}
      </div>
      <StateBlock loading={list.loading && !list.data} error={list.error}>
        <Card bodyClass="">
          <div className="table-wrap">
            <table className="pk">
              <thead>
                <tr>
                  <th>Chương trình</th>
                  <th className="l">Kiểu</th>
                  <th className="l">Thời gian</th>
                  <th className="l">Áp cho</th>
                  <th>Số đơn</th>
                  <th className="l">Trạng thái</th>
                  {manager && <th />}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.name}
                      <span className="pk-c muted">{describePromo(p, prods)}</span>
                    </td>
                    <td className="l">{KIND_LABEL[p.kind]}</td>
                    <td className="l">
                      {formatVnDate(p.valid_from)} – {formatVnDate(p.valid_to)}
                    </td>
                    <td className="l">{applyText(p, tiers, oem.data ?? [])}</td>
                    <td>{p.orders ?? 0}</td>
                    <td className="l">
                      <span className={`pk-pl ${STATE[p.state][1]}`}>{STATE[p.state][0]}</span>
                    </td>
                    {manager && (
                      <td className="l" style={{ whiteSpace: 'nowrap' }}>
                        <button className="btn sm" onClick={() => setEdit(p)}>
                          Sửa
                        </button>{' '}
                        <button className="btn sm" onClick={() => toggle(p)}>
                          {p.status === 'ACTIVE' ? 'Tắt' : 'Bật lại'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 24 }}>
                      {CH_NAME[ch]} chưa có chương trình nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </StateBlock>
      {edit && (
        <PromoModal
          promo={edit === 'new' ? null : edit}
          startCh={ch}
          oemCusts={oem.data ?? []}
          cat={cat.data}
          onClose={() => setEdit(null)}
          onDone={() => {
            setEdit(null);
            list.reload();
          }}
        />
      )}
    </div>
  );
}

function PromoModal({
  promo,
  startCh,
  oemCusts,
  cat,
  onClose,
  onDone,
}: {
  promo: Promo | null;
  startCh: PromoCh;
  oemCusts: CustomerListItem[];
  cat: Catalog | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [ch, setCh] = useState<PromoCh>(promo?.channel ?? startCh);
  const [custIds, setCustIds] = useState<string[]>(promo?.customer_ids ?? []);
  const today = vnDate();
  const [kind, setKind] = useState<PromoKind>(promo?.kind ?? 'GIFT');
  const [name, setName] = useState(promo?.name ?? '');
  const [cfg, setCfg] = useState<Cfg>(promo?.config ?? {});
  const [from, setFrom] = useState(promo?.valid_from ?? today);
  const [to, setTo] = useState(promo?.valid_to ?? today);
  const [tierIds, setTierIds] = useState<string[]>(promo?.tier_ids ?? []);
  const [limit, setLimit] = useState(promo?.per_customer_limit ? String(promo.per_customer_limit) : '');
  const [budget, setBudget] = useState(promo?.gift_budget ? String(promo.gift_budget) : '');
  const [busy, setBusy] = useState(false);
  const tiers = (cat?.tiers ?? []).filter((t) => t.code !== 'BAN_LE' && t.code !== 'NHAN_VIEN');
  // Kênh OEM dùng cả mã hàng làm riêng cho khách OEM.
  const prods = useMemo(() => (cat?.products ?? []).filter((p) => p.active && (ch === 'oem' || p.price_scope !== 'CUSTOM')), [cat, ch]);
  const groups = useMemo(() => [...new Map(prods.filter((p) => p.group_id).map((p) => [p.group_id!, p.group_name ?? ''])).entries()], [prods]);
  const set = (k: string, v: unknown) => setCfg((c) => ({ ...c, [k]: v }));
  const n = (k: string, w = 110) => (
    <input type="number" min={0} value={String(cfg[k] ?? '')} onChange={(e) => set(k, e.target.value === '' ? '' : Number(e.target.value))} style={{ width: w }} />
  );
  const prodSel = (k: string) => (
    <select className="select" style={{ width: 'auto', flex: '1 1 280px' }} value={String(cfg[k] ?? '')} onChange={(e) => set(k, e.target.value)}>
      <option value="">Chọn mã hàng…</option>
      {prods.map((p) => (
        <option key={p.id} value={p.id}>
          {p.sku} · {p.name}
        </option>
      ))}
    </select>
  );
  const row = { display: 'flex', gap: 8, flexWrap: 'wrap' as const, alignItems: 'center' };

  async function save() {
    setBusy(true);
    try {
      const body = { name, kind, config: cfg, channel: ch, tier_ids: ch === 'pp' ? tierIds : [], customer_ids: ch === 'oem' ? custIds : [], valid_from: from, valid_to: to, per_customer_limit: limit || null, gift_budget: budget || null };
      if (promo) await api.put(`/api/kpp/promotions/${promo.id}`, body);
      else await api.post('/api/kpp/promotions', body);
      toast.success(promo ? 'Đã lưu chương trình' : 'Đã tạo chương trình');
      onDone();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Không lưu được');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={promo ? 'Sửa chương trình khuyến mại' : 'Tạo chương trình khuyến mại'}
      onClose={onClose}
      wide
      footer={
        <button className="btn primary" disabled={busy} onClick={save}>
          {promo ? 'Lưu' : 'Tạo chương trình'}
        </button>
      }
    >
      <div className="modal-body">
      <div className="pk-lb" style={{ marginBottom: 6 }}>
        Bước 1 · Chương trình này cho kênh nào?
      </div>
      <div className="dq-chips" style={{ marginBottom: 12 }}>
        {(['pp', 'oem'] as const).map((k) => (
          <button key={k} className={ch === k ? 'on' : ''} onClick={() => setCh(k)}>
            {CH_NAME[k]}
          </button>
        ))}
      </div>
      <div className="pk-lb" style={{ marginBottom: 6 }}>
        Bước 2 · Kiểu khuyến mại và điều kiện
      </div>
      <div className="pk-types">
        {(Object.keys(KIND_LABEL) as PromoKind[]).map((k) => (
          <button
            key={k}
            className={k === kind ? 'on' : ''}
            onClick={() => {
              setKind(k);
              setCfg({});
            }}
          >
            <b>{KIND_LABEL[k]}</b>
            <span>{KIND_HINT[k]}</span>
          </button>
        ))}
      </div>
      <div className="form-grid">
        <Field label="Tên chương trình" full>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Tết 2027 – mua 10 tặng 1" />
        </Field>
        {kind === 'QTY' && (
          <Field label="Điều kiện" full>
            <div style={row}>
              <select className="select" style={{ width: 'auto' }} value={String(cfg.target ?? 'ALL')} onChange={(e) => setCfg((c) => ({ ...c, target: e.target.value, target_id: '' }))}>
                <option value="ALL">Mọi mã</option>
                <option value="GROUP">Một nhóm hàng</option>
                <option value="PRODUCT">Một mã hàng</option>
              </select>
              {cfg.target === 'GROUP' && (
                <select className="select" style={{ width: 'auto' }} value={String(cfg.target_id ?? '')} onChange={(e) => set('target_id', e.target.value)}>
                  <option value="">Chọn nhóm…</option>
                  {groups.map(([id, nm]) => (
                    <option key={id} value={id}>
                      {nm}
                    </option>
                  ))}
                </select>
              )}
              {cfg.target === 'PRODUCT' && prodSel('target_id')}
              mua từ {n('min_qty', 90)} sản phẩm giảm {n('pct', 70)} %
            </div>
          </Field>
        )}
        {kind === 'ORDER_VALUE' && (
          <Field label="Điều kiện" full>
            <div style={row}>
              Đơn từ {n('min_amount', 150)} đ giảm {n('off_amount', 130)} đ
            </div>
          </Field>
        )}
        {kind === 'GIFT' && (
          <>
            <Field label="Mua" full>
              <div style={row}>
                {n('buy_qty', 80)} {prodSel('buy_id')}
              </div>
            </Field>
            <Field label="Tặng" full>
              <div style={row}>
                {n('gift_qty', 80)} {prodSel('gift_id')}
              </div>
            </Field>
          </>
        )}
        {kind === 'SAME_PRICE' && (
          <Field label="Mã hàng đồng giá" full hint="Giữ Ctrl để chọn nhiều mã">
            <div style={row}>
              <select
                multiple
                className="select"
                style={{ minHeight: 140, width: 'auto', flex: '1 1 320px' }}
                value={Array.isArray(cfg.product_ids) ? (cfg.product_ids as string[]) : []}
                onChange={(e) => set('product_ids', [...e.target.selectedOptions].map((o) => o.value))}
              >
                {prods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} · {p.name}
                  </option>
                ))}
              </select>
              giá {n('price', 130)} đ
            </div>
          </Field>
        )}
        {kind === 'VOUCHER' && (
          <Field label="Mã giảm giá" full>
            <div style={row}>
              Mã <input value={String(cfg.code ?? '')} onChange={(e) => set('code', e.target.value.toUpperCase())} style={{ width: 140 }} /> giảm {n('off_amount', 120)} đ
              cho đơn từ {n('min_amount', 140)} đ
            </div>
          </Field>
        )}
        <Field label="Từ ngày">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Đến ngày">
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        {ch === 'oem' ? (
          <Field label="Khách OEM được hưởng" full hint="Không tích ô nào = mọi khách OEM">
            <div style={row}>
              {oemCusts.map((cu) => (
                <label key={cu.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={custIds.includes(cu.id)}
                    onChange={(e) => setCustIds((cur) => (e.target.checked ? [...cur, cu.id] : cur.filter((x) => x !== cu.id)))}
                  />
                  {cu.name}
                </label>
              ))}
              {!oemCusts.length && <span className="muted">Chưa có khách Kênh OEM nào.</span>}
            </div>
          </Field>
        ) : (
        <Field label="Cấp khách được hưởng" full hint="Không tích ô nào = mọi cấp">
          <div style={row}>
            {tiers.map((t) => (
              <label key={t.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={tierIds.includes(t.id)}
                  onChange={(e) => setTierIds((cur) => (e.target.checked ? [...cur, t.id] : cur.filter((x) => x !== t.id)))}
                />
                {t.name}
              </label>
            ))}
          </div>
        </Field>
        )}
        <Field label="Mỗi khách tối đa (lần)" hint="Để trống = không giới hạn">
          <input type="number" min={0} value={limit} onChange={(e) => setLimit(e.target.value)} />
        </Field>
        <Field label="Ngân sách quà (đ)" hint="Để trống = không giới hạn">
          <input type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} />
        </Field>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>
        Xem trước: {describePromo({ kind, config: cfg }, prods)}. Khi lên đơn, sale chọn chương trình; phần giảm hoặc quà sale ghi vào đơn như hiện nay.
      </p>
      </div>
    </Modal>
  );
}
