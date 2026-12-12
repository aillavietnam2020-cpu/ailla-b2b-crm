import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CustomerDetailPage } from './CustomerDetailPage';
import { PhoneCell } from '../components/PhoneCell';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { CustomerListItem, PriceTier, UserSummary } from '@shared/types';
import { CUSTOMER_STAGES, STAGE_LABELS } from '@shared/enums';
import { vnDate } from '@shared/datetime';
import { formatVndNumber } from '@shared/money';
import { ApiError, api, newIdempotencyKey } from '../lib/api';
import { useApi, useDebounced } from '../lib/hooks';
import { Card, Field, Modal, StageBadge, StateBlock, useToast } from '../components/ui';
import { useAuth } from '../components/AuthProvider';
import { hubPeriodParam, useHubPeriod } from '../lib/hubPeriod';
import { ChannelTag, ChannelTicks, useChannel } from '../components/ChannelTicks';
import { StaffPicker } from '../components/StaffPicker';

/** Ngày đủ 2 chữ số dd/mm/yyyy để các cột ngày thẳng hàng (chị Hoa 07/12). */
const ddmmyyyy = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
};
const addDaysIso = (iso: string, n: number) => {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

export function CustomersPage({ mode }: { mode: 'sales' | 'admin' }) {
  const { me, can } = useAuth();
  const toast = useToast();
  useHubPeriod(); // đổi ô thời gian ở thanh trên cùng là trang vẽ lại theo kỳ mới (chị Hoa 07/12)
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('');
  const [owner, setOwner] = useState('');
  const [quality, setQuality] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  useEffect(() => {
    if (!showFilter) return;
    const close = () => setShowFilter(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [showFilter]);
  const [sort, setSort] = useState('follow_up');
  const [showCreate, setShowCreate] = useState(params.get('new') === '1');
  const [detailId, setDetailId] = useState('');
  const [reassignTarget, setReassignTarget] = useState<CustomerListItem | null>(null);
  const debouncedQ = useDebounced(q);
  const canDelete = can('customer.delete');
  const navigate = useNavigate();
  // Menu "⋯" ở cuối dòng: bấm mới hiện Chi tiết / Chuyển sale.
  const [rowMenu, setRowMenu] = useState<{ c: CustomerListItem; top: number; right: number } | null>(null);
  useEffect(() => {
    if (!rowMenu) return;
    const close = () => setRowMenu(null);
    document.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [rowMenu]);
  // Khung bảng vừa khít tới chân màn hình để thanh kéo ngang luôn nhìn thấy (như Pancake).
  const wrapRef = useRef<HTMLDivElement>(null);

  // Một danh sách chung hai kênh, tích chọn Kênh phân phối / Kênh OEM (chị Hoa duyệt 06/12).
  const ch = useChannel();
  const query = new URLSearchParams({ page: '1', page_size: '100' });
  if (ch.channel) query.set('channel', ch.channel);
  if (debouncedQ) query.set('q', debouncedQ);
  if (stage) query.set('stage', stage);
  if (owner) query.set('owner_id', owner);
  if (quality) query.set('data_quality', quality);
  if (sort) query.set('sort', sort);
  const activeFilters = [stage, owner, quality].filter(Boolean).length;
  // Doanh số theo tháng đang chọn ở thanh thời gian trên cùng của Trang quản trị.
  query.set('month', hubPeriodParam());

  const customers = useApi<CustomerListItem[]>(`/api/customers?${query.toString()}`);
  const users = useApi<UserSummary[]>('/api/users');
  const tiers = useApi<PriceTier[]>('/api/tiers');
  useLayoutEffect(() => {
    const fit = () => {
      const el = wrapRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      let h = window.innerHeight - top - 8;
      el.style.maxHeight = `${Math.max(240, h)}px`;
      // Phần đệm bên dưới (lề trang, khung) làm trang vẫn cuộn: trừ nốt phần dư.
      const over = document.documentElement.scrollHeight - window.innerHeight;
      if (over > 0) {
        h -= over;
        el.style.maxHeight = `${Math.max(240, h)}px`;
      }
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [customers.data]);

  const closeCreate = () => {
    setShowCreate(false);
    if (params.get('new')) {
      params.delete('new');
      setParams(params, { replace: true });
    }
  };

  // chị Hoa 03/12: bỏ ô tích đầu dòng, xóa từng khách qua nút "⋯".
  const deleteCustomer = async (c: CustomerListItem) => {
    const ids = [c.id];
    if (
      !window.confirm(
        `Xóa khách ${c.name}?\n\nChỉ xóa được khách chưa có đơn hàng, phiếu thu, trả hàng hay dư nợ cũ. Khách đã phát sinh sẽ được giữ lại để còn lịch sử công nợ.`,
      )
    )
      return;
    try {
      const res = await api.post<{
        done: Array<{ id: string; name: string }>;
        blocked: Array<{ id: string; name: string; reasons: string[] }>;
      }>('/api/customers/bulk-delete', { ids });
      const r = res.data;
      customers.reload();
      toast.success(`Đã xóa ${r.done.length} khách`);
      if (r.blocked.length) {
        window.alert(
          `${r.blocked.length} khách chưa xóa được vì đã phát sinh:\n\n` +
            r.blocked
              .slice(0, 12)
              .map((b) => `• ${b.name}: ${b.reasons.join('; ')}`)
              .join('\n') +
            (r.blocked.length > 12 ? `\n… và ${r.blocked.length - 12} khách nữa` : ''),
        );
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Chưa xóa được');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{mode === 'admin' ? 'Danh sách khách hàng' : 'Khách hàng của tôi'}</h2>
          {mode !== 'admin' && (
            <p>Chỉ hiển thị khách được phân công cho bạn (giới hạn ở backend).</p>
          )}
        </div>
      </div>

      <Card bodyClass="">
        <div className="toolbar cust-toolbar">
          <div className="search">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm tên, số điện thoại, tỉnh thành, mã cũ…"
            />
          </div>
          <div className="cust-filter" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`btn sm cust-filter-btn${activeFilters ? ' on' : ''}`}
              title="Bộ lọc và sắp xếp"
              aria-label="Bộ lọc và sắp xếp"
              onClick={() => setShowFilter((v) => !v)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 5h18l-7 8v6l-4-2v-4z" />
              </svg>
              {activeFilters > 0 && <b>{activeFilters}</b>}
            </button>
            {showFilter && (
              <div className="cust-filter-pop">
                <label>
                  Giai đoạn
                  <select className="select" value={stage} onChange={(e) => setStage(e.target.value)}>
                    <option value="">Tất cả</option>
                    {CUSTOMER_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </label>
                {mode === 'admin' && (
                  <label>
                    Sale phụ trách
                    <select className="select" value={owner} onChange={(e) => setOwner(e.target.value)}>
                      <option value="">Tất cả</option>
                      <option value="UNASSIGNED">Chưa phân công</option>
                      {(users.data ?? [])
                        .filter((u) => u.role === 'EMPLOYEE')
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.display_name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  Dữ liệu
                  <select className="select" value={quality} onChange={(e) => setQuality(e.target.value)}>
                    <option value="">Tất cả</option>
                    <option value="NEEDS_REVIEW">Cần kiểm tra dữ liệu</option>
                    <option value="OK">Dữ liệu đủ</option>
                  </select>
                </label>
                <label>
                  Sắp xếp
                  <select
                    className="select"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    title="Sắp xếp danh sách"
                  >
                    <option value="follow_up">Theo lịch chăm sóc</option>
                    <option value="name">Theo tên A → Z</option>
                    <option value="name_desc">Theo tên Z → A</option>
                    <option value="newest">Mới thêm trước</option>
                    <option value="last_order">Đơn gần nhất trước</option>
                    <option value="debt">Công nợ cao nhất</option>
                    <option value="revenue_month">Doanh số tháng cao → thấp</option>
                    <option value="revenue_month_asc">Doanh số tháng thấp → cao</option>
                    <option value="revenue">Doanh số cộng dồn cao nhất</option>
                    <option value="province">Theo tỉnh / thành</option>
                    <option value="tier">Theo cấp giá</option>
                    <option value="stage">Theo giai đoạn</option>
                    {mode === 'admin' && <option value="owner">Theo sale phụ trách</option>}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    setStage('');
                    setOwner('');
                    setQuality('');
                  }}
                >
                  Xóa bộ lọc
                </button>
              </div>
            )}
          </div>
          <ChannelTicks ch={ch} />
          {can('customer.create') && (
            <button className="btn primary cust-add" onClick={() => setShowCreate(true)}>
              Thêm khách hàng
            </button>
          )}
        </div>

        <StateBlock
          loading={customers.loading}
          error={customers.error}
          empty={(customers.data ?? []).length === 0}
          emptyText="Không tìm thấy khách hàng phù hợp."
        >
          <div className="table-wrap tall" ref={wrapRef}>
            <table className="data wide compact cust-table">
              <thead>
                <tr>
                  <th>Mã KH</th>
                  <th>Khách hàng</th>
                  <th>Loại khách</th>
                  <th>Số điện thoại</th>
                  <th>Khu vực</th>
                  <th>{ch.pp && ch.oem ? 'Cấp / cách tính giá' : ch.oem ? 'Cách tính giá' : 'Cấp giá'}</th>
                  <th>Giai đoạn</th>
                  {mode === 'admin' && <th>Sale</th>}
                  <th
                    className="right"
                    title="Doanh số tháng này theo giá nhập (giá cấp của khách)"
                  >
                    Doanh số tháng (đ)
                  </th>
                  <th
                    className="right"
                    title="Doanh số tháng này quy theo giá niêm yết bán lẻ, dùng tính thưởng"
                  >
                    Doanh số lẻ (đ)
                  </th>
                  <th>Nhập gần nhất</th>
                  <th title="Ngày khách nên nhập lại = ngày nhập gần nhất + chu kỳ nhập của khách">Hạn nhập lại</th>
                  <th className="right">Công nợ chính thức (đ)</th>
                  <th
                    className="right"
                    title="Công nợ chính thức + đơn đã duyệt, đã xuất nhưng kế toán chưa xác nhận − tiền sale đã báo về chưa xác nhận. Đơn nháp không tính."
                  >
                    Dự kiến (đ)
                  </th>
                  <th>Chăm sóc tiếp</th>
                  <th className="fill" />
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(customers.data ?? []).map((customer) => {
                  const overdue =
                    customer.next_follow_up_at !== null && customer.next_follow_up_at < vnDate();
                  const isOem = customer.price_mode === 'CUSTOM' && !customer.tier_id;
                  return (
                    <tr
                      key={customer.id}
                      className="cust-row"
                      onClick={(e) => {
                        // Bấm chỗ nào trên dòng cũng mở cửa sổ chi tiết, trừ nút/ô nhập (chị Hoa 07/12)
                        if ((e.target as HTMLElement).closest('button, a, input, select, label')) return;
                        setDetailId(customer.id);
                      }}
                    >
                      <td className="nowrap muted">{customer.code ?? '—'}</td>
                      <td>
                        <Link
                          to={`/${mode}/customers/${customer.id}`}
                          className="rowlink"
                          title={customer.name}
                          onClick={(e) => {
                            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                            e.preventDefault();
                            setDetailId(customer.id);
                          }}
                        >
                          {customer.name}
                        </Link>
                      </td>
                      <td>
                        <ChannelTag oem={isOem} />
                      </td>
                      <td className="nowrap">
                        {customer.phone_text ? (
                          <>
                            <PhoneCell text={customer.phone_text} />
                            {customer.data_quality === 'NEEDS_REVIEW' && (
                              <span
                                className="cust-miss"
                                title={customer.data_quality_note ?? 'Cần kiểm tra dữ liệu'}
                              >
                                {' '}●
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="cust-miss">Thiếu số</span>
                        )}
                      </td>
                      <td>{customer.province ?? '—'}</td>
                      <td>
                        {isOem ? 'Bảng giá riêng' : (customer.tier_name ?? <span className="muted">—</span>)}
                      </td>
                      <td>
                        <StageBadge stage={customer.stage} />
                      </td>
                      {mode === 'admin' && <td>{customer.owner_short ?? '_'}</td>}
                      <td className="right nowrap">
                        {customer.revenue_month ? (
                          <strong>{formatVndNumber(customer.revenue_month)}</strong>
                        ) : (
                          '_'
                        )}
                      </td>
                      <td className="right nowrap">
                        {customer.retail_month ? (
                          <strong>{formatVndNumber(customer.retail_month)}</strong>
                        ) : (
                          '_'
                        )}
                      </td>
                      <td className="nowrap">
                        {customer.last_order_date ? (
                          ddmmyyyy(customer.last_order_date)
                        ) : (
                          <span className="muted">Chưa mua</span>
                        )}
                      </td>
                      <td className="nowrap">
                        {!customer.last_order_date ? (
                          <span className="muted">—</span>
                        ) : customer.reorder_due ? (
                          <span className="cust-miss">Quá {customer.days_since_order} ngày</span>
                        ) : (
                          ddmmyyyy(addDaysIso(customer.last_order_date.slice(0, 10), customer.reorder_cycle_days ?? 30))
                        )}
                      </td>
                      <td className="right nowrap">
                        {customer.official_debt ? formatVndNumber(customer.official_debt) : '_'}
                      </td>
                      <td className="right nowrap">
                        {customer.projected_debt ? formatVndNumber(customer.projected_debt) : '_'}
                      </td>
                      <td
                        className={overdue ? 'nowrap' : 'nowrap'}
                        style={overdue ? { color: 'var(--red)' } : undefined}
                      >
                        {customer.next_follow_up_at ? ddmmyyyy(customer.next_follow_up_at) : '—'}
                      </td>
                      <td className="fill" />
                      <td>
                        <button
                          type="button"
                          className="btn sm rmb"
                          title="Thao tác"
                          aria-label="Thao tác"
                          aria-haspopup="menu"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (rowMenu?.c.id === customer.id) return setRowMenu(null);
                            const r = e.currentTarget.getBoundingClientRect();
                            setRowMenu({
                              c: customer,
                              top: Math.min(r.bottom + 4, window.innerHeight - 100),
                              right: Math.max(8, window.innerWidth - r.right),
                            });
                          }}
                        >
                          ⋯
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </StateBlock>
      </Card>

      {rowMenu &&
        createPortal(
          <div className="rmpop" role="menu" style={{ top: rowMenu.top, right: rowMenu.right }}>
            <button type="button" onClick={() => navigate(`/${mode}/customers/${rowMenu.c.id}`)}>
              Chi tiết
            </button>
            {can('customer.reassign') && (
              <button type="button" onClick={() => setReassignTarget(rowMenu.c)}>
                Chuyển sale
              </button>
            )}
            {canDelete && (
              <button type="button" style={{ color: '#b42318' }} onClick={() => void deleteCustomer(rowMenu.c)}>
                Xóa khách
              </button>
            )}
          </div>,
          document.body,
        )}

      {detailId && (
        <Modal
          title="Chi tiết khách hàng"
          wide
          onClose={() => {
            setDetailId('');
            customers.reload();
          }}
        >
          <div className="cust-detail-pop">
            <CustomerDetailPage
              mode={mode}
              customerId={detailId}
              onClose={() => {
                setDetailId('');
                customers.reload();
              }}
            />
          </div>
        </Modal>
      )}
      {showCreate && (
        <CreateCustomerModal
          tiers={tiers.data ?? []}
          users={(users.data ?? []).filter((u) => u.role === 'EMPLOYEE')}
          canChooseOwner={me?.user.role !== 'EMPLOYEE'}
          onClose={closeCreate}
          onSaved={() => {
            customers.reload();
            toast.success('Đã thêm khách hàng và tạo việc liên hệ đầu tiên');
          }}
        />
      )}

      {reassignTarget && (
        <ReassignModal
          customer={reassignTarget}
          users={(users.data ?? []).filter((u) => u.role === 'EMPLOYEE')}
          onClose={() => setReassignTarget(null)}
          onSaved={() => {
            customers.reload();
            toast.success('Đã chuyển khách và ghi nhật ký lý do');
          }}
        />
      )}
    </>
  );
}

function CreateCustomerModal({
  tiers,
  users,
  canChooseOwner,
  onClose,
  onSaved,
}: {
  tiers: PriceTier[];
  users: UserSummary[];
  canChooseOwner: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [idempotencyKey] = useState(newIdempotencyKey());
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    phone_text: '',
    province: '',
    address: '',
    tier_id: '',
    staff_code: '',
    source: 'Facebook Ads',
    owner_id: '',
    next_follow_up_at: vnDate(),
    interested_products: '',
  });

  const isStaffTier = tiers.find((t) => t.id === form.tier_id)?.code === 'NHAN_VIEN';
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (isStaffTier && !form.staff_code) {
      setFields({ staff_code: 'Chọn nhân viên để cuối tháng trừ lương đúng người' });
      return;
    }
    setSaving(true);
    setFields({});
    setFormError(null);
    try {
      await api.post(
        '/api/customers',
        {
          ...form,
          tier_id: form.tier_id || null,
          staff_code: isStaffTier ? form.staff_code || null : null,
          owner_id: canChooseOwner ? form.owner_id || null : null,
          phone_text: form.phone_text || null,
        },
        idempotencyKey,
      );
      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setFields(err.fields ?? {});
        setFormError(err.message);
      } else setFormError('Không lưu được, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Thêm khách hàng Kênh phân phối"
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" form="create-customer" type="submit" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu khách hàng'}
          </button>
        </>
      }
    >
      <form id="create-customer" onSubmit={submit}>
        <div className="modal-body">
          {formError && (
            <div className="alert-box" style={{ marginBottom: 14 }}>
              {formError}
            </div>
          )}
          <div className="form-grid">
            <Field label="Tên khách hàng / chủ cửa hàng *" error={fields.name}>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                aria-invalid={Boolean(fields.name)}
              />
            </Field>
            <Field
              label="Số điện thoại"
              error={fields.phone_text}
              hint="Lưu dạng chữ, giữ số 0 đầu"
            >
              <input
                value={form.phone_text}
                onChange={(e) => setForm({ ...form, phone_text: e.target.value })}
                inputMode="tel"
                aria-invalid={Boolean(fields.phone_text)}
              />
            </Field>
            <Field label="Tỉnh/thành" error={fields.province}>
              <input
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
              />
            </Field>
            <Field label="Địa chỉ" error={fields.address}>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </Field>
            <Field
              label="Cấp giá"
              error={fields.tier_id}
              hint="Chưa chọn cấp thì chưa tạo được đơn"
            >
              <select
                value={form.tier_id}
                onChange={(e) => setForm({ ...form, tier_id: e.target.value })}
              >
                <option value="">Chưa xác định</option>
                {tiers.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.name}
                  </option>
                ))}
              </select>
            </Field>
            {isStaffTier && (
              <Field label="Nhân viên mua hàng *" error={fields.staff_code} hint="Cuối tháng trừ vào lương người này">
                <StaffPicker
                  value={form.staff_code}
                  onPick={(ma, ten) => setForm({ ...form, staff_code: ma, name: form.name.trim() ? form.name : ten })}
                />
              </Field>
            )}
            <Field label="Nguồn khách" error={fields.source}>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
              >
                {['Facebook Ads', 'TikTok', 'Website', 'Giới thiệu', 'Hội chợ/Sự kiện', 'Khác'].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </Field>
            {canChooseOwner && (
              <Field label="Sale phụ trách" error={fields.owner_id}>
                <select
                  value={form.owner_id}
                  onChange={(e) => setForm({ ...form, owner_id: e.target.value })}
                >
                  <option value="">Giao cho tôi</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.display_name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Ngày liên hệ đầu tiên" error={fields.next_follow_up_at}>
              <input
                type="date"
                value={form.next_follow_up_at}
                onChange={(e) => setForm({ ...form, next_follow_up_at: e.target.value })}
              />
            </Field>
            <Field label="Nhu cầu / sản phẩm quan tâm" error={fields.interested_products} full>
              <textarea
                value={form.interested_products}
                onChange={(e) => setForm({ ...form, interested_products: e.target.value })}
                placeholder="VD: có cửa hàng tại Hà Đông, quan tâm nước giặt và lau sàn"
              />
            </Field>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function ReassignModal({
  customer,
  users,
  onClose,
  onSaved,
}: {
  customer: CustomerListItem;
  users: UserSummary[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [ownerId, setOwnerId] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFields({});
    setFormError(null);
    try {
      await api.post(`/api/customers/${customer.id}/reassign`, { owner_id: ownerId, reason });
      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setFields(err.fields ?? {});
        setFormError(err.message);
      } else setFormError('Không chuyển được khách.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Chuyển sale phụ trách · ${customer.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" form="reassign-form" type="submit" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Xác nhận chuyển'}
          </button>
        </>
      }
    >
      <form id="reassign-form" onSubmit={submit}>
        <div className="modal-body">
          {formError && (
            <div className="alert-box" style={{ marginBottom: 14 }}>
              {formError}
            </div>
          )}
          <div className="form-grid">
            <Field label="Người nhận *" error={fields.owner_id}>
              <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                <option value="">Chọn nhân viên</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.display_name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Lý do chuyển *"
              error={fields.reason}
              full
              hint="Lý do được ghi vào nhật ký hệ thống"
            >
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
        </div>
      </form>
    </Modal>
  );
}
