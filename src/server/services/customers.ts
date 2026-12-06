import { nowIso, vnDate, vnDateOffset } from '@shared/datetime';
import { normalizePhone } from '@shared/phone';
import { channelSql, parseChannel } from './channel';
import { canTransition, isOpenStage, requiresManagerToReopen } from '@shared/stages';
import { can } from '@shared/permissions';
import type { CustomerStage } from '@shared/enums';
import { CLOSING_RESULTS } from '@shared/enums';
import type { ActivityCreateInput, CustomerCreateInput } from '@shared/schemas';
import type { ActivityItem, CustomerDetail, CustomerListItem, TaskItem } from '@shared/types';
import type { AuthContext } from '../env';
import { auditStatement } from '../lib/audit';
import { eventStatement } from '../lib/events';
import { badRequest, forbidden, notFound, unprocessable } from '../lib/http';
import { newId } from '../lib/ids';
import { RECEIVED_BY_ORDER } from '../lib/sql';
import type { AppConfig } from '../lib/settings';
import { getCustomerDebt } from './debts';
import { monthRetailByCustomer } from './bonus';
import { spanOf } from '../lib/span';

/**
 * Danh sách khách kèm các chỉ số theo dõi tái mua - đúng các cột trong sheet KHACH_HANG:
 * doanh số kỳ, ngày đặt gần nhất, số ngày chưa đặt lại, ngưỡng tái mua áp dụng.
 */
const LIST_SQL = `
SELECT c.id, c.code, c.legacy_code, c.name, c.phone_text, c.province, c.tier_id, t.name AS tier_name,
       c.price_mode, c.legacy_tier_label, c.owner_id, u.display_name AS owner_name, u.legacy_name AS owner_legacy, c.stage, c.source,
       c.next_follow_up_at, (SELECT MAX(lo.order_date) FROM orders lo WHERE lo.customer_id = c.id AND lo.deleted_at IS NULL AND lo.approval_status = 'APPROVED') AS last_order_date, c.data_quality, c.data_quality_note, c.credit_limit, t.debt_limit,
       COALESCE(c.reorder_cycle_days, 30) AS reorder_cycle_days,
       CAST(julianday('now', '+7 hours') - julianday((SELECT MAX(lo.order_date) FROM orders lo WHERE lo.customer_id = c.id AND lo.deleted_at IS NULL AND lo.approval_status = 'APPROVED')) AS INTEGER) AS days_since_order,
       (SELECT COALESCE(SUM(o.subtotal - o.discount_amount - o.bonus_deduction), 0)
          FROM orders o
         WHERE o.customer_id = c.id AND o.deleted_at IS NULL AND o.approval_status = 'APPROVED'
           AND substr(o.order_date, 1, 7) = strftime('%Y-%m', 'now', '+7 hours')) AS revenue_month,
       (SELECT COUNT(*) FROM orders o
         WHERE o.customer_id = c.id AND o.deleted_at IS NULL AND o.approval_status = 'APPROVED')
         AS orders_total
FROM customers c
LEFT JOIN users u ON u.id = c.owner_id
LEFT JOIN price_tiers t ON t.id = c.tier_id
WHERE c.deleted_at IS NULL`;

export interface CustomerFilters {
  q?: string;
  stage?: string;
  tierId?: string;
  ownerId?: string;
  due?: 'today' | 'overdue' | 'upcoming';
  dataQuality?: 'OK' | 'NEEDS_REVIEW';
  /** Zalo (27/11): wait = khách đang chờ trả lời trên Zalo, none = chưa có hội thoại Zalo. */
  zalo?: 'wait' | 'none';
  /** kpp = bỏ khách gia công (giá riêng, không có cấp giá: đúng cách Kênh OEM nhận khách, hub/src/gc.js gcIs). */
  channel?: 'kpp' | 'pp' | 'oem';
  sort?: string;
  /** Tháng tính doanh số (YYYY-MM); bỏ trống là tháng hiện tại. */
  month?: string;
  page: number;
  pageSize: number;
}

/** LIST_SQL tính doanh số theo tháng hiện tại; thay bằng khoảng ngày (từ, đến) để xem đúng kỳ chọn. */
const LIST_SQL_BY_MONTH = LIST_SQL.replace(
  "substr(o.order_date, 1, 7) = strftime('%Y-%m', 'now', '+7 hours')",
  'substr(o.order_date, 1, 10) BETWEEN ? AND ?',
);

/** Các kiểu sắp xếp cho phép. Không ghép chuỗi từ client vào SQL để tránh SQL injection. */
const SORT_OPTIONS: Record<string, string> = {
  follow_up: `CASE WHEN c.next_follow_up_at IS NULL THEN 1 ELSE 0 END, c.next_follow_up_at, c.name COLLATE NOCASE`,
  name: 'c.name COLLATE NOCASE',
  name_desc: 'c.name COLLATE NOCASE DESC',
  newest: 'c.created_at DESC',
  oldest: 'c.created_at',
  last_order: `CASE WHEN last_order_date IS NULL THEN 1 ELSE 0 END, last_order_date DESC`,
  province: `c.province COLLATE NOCASE, c.name COLLATE NOCASE`,
  tier: 't.rank, c.name COLLATE NOCASE',
  stage: 'c.stage, c.name COLLATE NOCASE',
  owner: 'u.display_name COLLATE NOCASE, c.name COLLATE NOCASE',
};

export const CUSTOMER_SORT_LABELS: Record<string, string> = {
  follow_up: 'Lịch chăm sóc gần nhất',
  name: 'Tên A → Z',
  name_desc: 'Tên Z → A',
  newest: 'Mới thêm trước',
  oldest: 'Thêm lâu nhất trước',
  last_order: 'Đơn gần nhất',
  province: 'Tỉnh/thành',
  tier: 'Cấp giá',
  stage: 'Giai đoạn',
  owner: 'Nhân viên phụ trách',
  debt: 'Công nợ cao nhất',
  revenue: 'Doanh số cao nhất',
};

/** Tên sale rút gọn để hiện trong bảng: tên gọi trong Sheet (Thảo, Huyền) nếu có, không thì từ cuối của họ tên. */
export function shortOwner(
  displayName: string | null,
  legacy: string | null | undefined,
): string | null {
  if (legacy && legacy.trim()) return legacy.trim();
  if (!displayName) return null;
  const parts = displayName.trim().split(/\s+/);
  return parts[parts.length - 1] ?? displayName;
}

export async function listCustomers(
  db: D1Database,
  scopeSql: string,
  scopeParams: unknown[],
  filters: CustomerFilters,
): Promise<{ items: CustomerListItem[]; total: number }> {
  const where: string[] = [scopeSql];
  const params: unknown[] = [...scopeParams];
  const today = vnDate();

  if (filters.q) {
    where.push(
      '(c.name LIKE ? OR c.phone_text LIKE ? OR c.province LIKE ? OR c.legacy_code LIKE ? OR c.code LIKE ?)',
    );
    const like = `%${filters.q}%`;
    params.push(like, like, like, like, like);
  }
  if (filters.channel) where.push(channelSql(parseChannel(filters.channel)));
  if (filters.stage) {
    where.push('c.stage = ?');
    params.push(filters.stage);
  }
  if (filters.tierId) {
    where.push('c.tier_id = ?');
    params.push(filters.tierId);
  }
  if (filters.ownerId) {
    where.push(filters.ownerId === 'UNASSIGNED' ? 'c.owner_id IS NULL' : 'c.owner_id = ?');
    if (filters.ownerId !== 'UNASSIGNED') params.push(filters.ownerId);
  }
  if (filters.dataQuality) {
    where.push('c.data_quality = ?');
    params.push(filters.dataQuality);
  }
  if (filters.zalo === 'wait') where.push('c.id IN (SELECT customer_id FROM zalo_convs WHERE customer_id IS NOT NULL AND is_group = 0 AND waiting_since IS NOT NULL)');
  if (filters.zalo === 'none') where.push('c.id NOT IN (SELECT customer_id FROM zalo_convs WHERE customer_id IS NOT NULL)');
  if (filters.due === 'today') {
    where.push('c.next_follow_up_at = ?');
    params.push(today);
  } else if (filters.due === 'overdue') {
    where.push('c.next_follow_up_at IS NOT NULL AND c.next_follow_up_at < ?');
    params.push(today);
  } else if (filters.due === 'upcoming') {
    where.push('c.next_follow_up_at > ?');
    params.push(today);
  }

  const clause = where.join(' AND ');
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS n FROM customers c WHERE c.deleted_at IS NULL AND ${clause}`)
    .bind(...params)
    .first<{ n: number }>();

  const offset = (filters.page - 1) * filters.pageSize;
  const span = spanOf(filters.month);
  // "debt"/"revenue" phải sắp xếp sau khi tính xong, nên tạm lấy theo tên rồi sắp lại ở dưới.
  const sortKey = filters.sort ?? 'follow_up';
  const sortByComputed = ['debt', 'revenue', 'revenue_month', 'revenue_month_asc'].includes(
    sortKey,
  );
  const orderBy = SORT_OPTIONS[sortByComputed ? 'follow_up' : sortKey] ?? SORT_OPTIONS.follow_up;

  const rows = await db
    .prepare(`${LIST_SQL_BY_MONTH} AND ${clause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .bind(span.from, span.to, ...params, sortByComputed ? 500 : filters.pageSize, sortByComputed ? 0 : offset)
    .all<CustomerListItem & { debt_limit: number | null }>();

  const items = rows.results ?? [];
  // Công nợ tính riêng theo từng khách để không nhân bản dòng khi JOIN.
  const debtRows = await Promise.all(items.map((i) => getCustomerDebt(db, i.id)));

  const retailByCustomer = await monthRetailByCustomer(db, span.to.slice(0, 7), {
    from: span.from,
    to: span.to,
  });
  let enriched = items.map((row, index) => ({
    ...row,
    owner_short: shortOwner(row.owner_name, (row as { owner_legacy?: string | null }).owner_legacy),
    retail_month: retailByCustomer.get(row.id) ?? 0,
    credit_limit: row.credit_limit ?? row.debt_limit ?? 0,
    // Quá ngưỡng tái mua riêng của khách thì bật cảnh báo để sale gọi lại.
    reorder_due:
      row.last_order_date != null && (row.days_since_order ?? 0) > (row.reorder_cycle_days ?? 30),
    opening_debt: debtRows[index].opening_debt,
    official_debt: debtRows[index].official_debt,
    projected_debt: debtRows[index].projected_debt,
    revenue_total: debtRows[index].posted_charges - (debtRows[index].other_charges ?? 0),
    other_charges: debtRows[index].other_charges ?? 0,
  }));

  if (sortByComputed) {
    enriched = enriched
      .sort((a, b) =>
        sortKey === 'debt'
          ? b.official_debt - a.official_debt
          : sortKey === 'revenue_month'
            ? (b.revenue_month ?? 0) - (a.revenue_month ?? 0)
            : sortKey === 'revenue_month_asc'
              ? (a.revenue_month ?? 0) - (b.revenue_month ?? 0)
              : (b.revenue_total ?? 0) - (a.revenue_total ?? 0),
      )
      .slice(offset, offset + filters.pageSize);
  }

  return { total: countRow?.n ?? 0, items: enriched };
}

export async function getCustomer(
  db: D1Database,
  auth: AuthContext,
  customerId: string,
  monthParam?: string,
): Promise<CustomerDetail> {
  const span = spanOf(monthParam);
  const row = await db
    .prepare(`${LIST_SQL_BY_MONTH} AND c.id = ?`)
    .bind(span.from, span.to, customerId)
    .first<Record<string, unknown>>();
  if (!row) throw notFound('Không tìm thấy khách hàng');
  if (auth.scope === 'OWN' && row.owner_id !== auth.user.id)
    throw notFound('Không tìm thấy khách hàng');

  const extra = await db
    .prepare(
      `SELECT address, potential, interested_products, reorder_cycle_days, first_contact_date,
              opening_debt, data_quality_note, lost_reason, birthday, zalo, email, note,
              tax_code, staff_code, contact_person, created_at, updated_at
       FROM customers WHERE id = ?`,
    )
    .bind(customerId)
    .first<Record<string, unknown>>();

  const activities = await db
    .prepare(
      `SELECT a.id, a.customer_id, a.user_id, u.display_name AS user_name, a.channel, a.result,
              a.content, a.next_action, a.next_date, a.reason_code, a.created_at
       FROM customer_activities a JOIN users u ON u.id = a.user_id
       WHERE a.customer_id = ? ORDER BY a.created_at DESC LIMIT 50`,
    )
    .bind(customerId)
    .all<ActivityItem>();

  const tasks = await db
    .prepare(
      `SELECT t.id, t.customer_id, c.name AS customer_name, t.assignee_id, t.type, t.title,
              t.due_at, t.status, t.priority
       FROM tasks t LEFT JOIN customers c ON c.id = t.customer_id
       WHERE t.customer_id = ? ORDER BY t.due_at LIMIT 50`,
    )
    .bind(customerId)
    .all<TaskItem>();

  const orders = await db
    .prepare(
      `SELECT o.id, o.order_no, o.customer_id, c.name AS customer_name, o.owner_id,
              u.display_name AS owner_name, o.order_date, o.total_amount, o.cod_amount,
              o.approval_status, o.delivery_status, o.payment_status, o.accounting_status,
              COALESCE(a.received, 0) AS received_amount
       FROM orders o JOIN customers c ON c.id = o.customer_id
       LEFT JOIN users u ON u.id = o.owner_id
       LEFT JOIN (${RECEIVED_BY_ORDER}) a ON a.order_id = o.id
       WHERE o.customer_id = ? AND o.deleted_at IS NULL ORDER BY o.order_date DESC LIMIT 50`,
    )
    .bind(customerId)
    .all<Record<string, number>>();

  const debt = await getCustomerDebt(db, customerId);
  const today = vnDate();

  const retail = (
    await monthRetailByCustomer(db, span.to.slice(0, 7), { from: span.from, to: span.to })
  ).get(customerId) ?? 0;
  return {
    ...(row as unknown as CustomerListItem),
    ...(extra as unknown as Record<string, never>),
    retail_month: retail,
    owner_short: shortOwner(row.owner_name as string | null, row.owner_legacy as string | null),
    credit_limit: (row.credit_limit as number) ?? (row.debt_limit as number) ?? 0,
    official_debt: debt.official_debt,
    projected_debt: debt.projected_debt,
    debt,
    activities: activities.results ?? [],
    tasks: (tasks.results ?? []).map((t) => ({
      ...t,
      overdue: t.status === 'OPEN' && t.due_at < today,
    })),
    orders: (orders.results ?? []).map((o) => ({
      ...o,
      remaining_amount: o.total_amount - (o.cod_amount ?? 0) - (o.received_amount ?? 0),
    })),
  } as CustomerDetail;
}

export async function createCustomer(
  db: D1Database,
  auth: AuthContext,
  input: CustomerCreateInput,
  ctx: { requestId: string; ip: string | null },
): Promise<{ id: string }> {
  // Nhân viên luôn tự gán cho mình; Quản lý được chọn owner (mục 4).
  const ownerId = auth.user.role === 'EMPLOYEE' ? auth.user.id : (input.owner_id ?? auth.user.id);
  const phone = normalizePhone(input.phone_text ?? null);
  const now = nowIso();
  const id = newId();
  const nextFollowUp = input.next_follow_up_at ?? vnDate();

  if (phone.normalized) {
    const dup = await db
      .prepare('SELECT id, name FROM customers WHERE phone_normalized = ? AND deleted_at IS NULL')
      .bind(phone.normalized)
      .first<{ id: string; name: string }>();
    if (dup) {
      throw unprocessable(
        'DUPLICATE_PHONE',
        `Số điện thoại này đã thuộc khách "${dup.name}". Kiểm tra lại trước khi tạo mới.`,
        { phone_text: 'Số điện thoại đã tồn tại trong hệ thống' },
      );
    }
  }

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO customers (id, legacy_code, name, phone_text, phone_normalized, province, address,
           tier_id, owner_id, source, stage, potential, interested_products, reorder_cycle_days,
           first_contact_date, next_follow_up_at, opening_debt, data_quality, data_quality_note,
           created_by, created_at, updated_at)
         VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        input.name,
        phone.text,
        phone.normalized,
        input.province ?? null,
        input.address ?? null,
        input.tier_id ?? null,
        ownerId,
        input.source ?? null,
        input.stage ?? 'NEW',
        input.potential ?? null,
        input.interested_products ?? null,
        input.reorder_cycle_days ?? null,
        vnDate(),
        nextFollowUp,
        phone.needsReview ? 'NEEDS_REVIEW' : 'OK',
        phone.needsReview ? (phone.note ?? null) : null,
        auth.user.id,
        now,
        now,
      ),
    // Khách mở phải có việc chăm sóc đầu tiên (mục 7.2)
    db
      .prepare(
        `INSERT INTO tasks (id, customer_id, assignee_id, type, title, due_at, status, priority,
           created_by, created_at, updated_at)
         VALUES (?, ?, ?, 'FIRST_CONTACT', ?, ?, 'OPEN', 'HIGH', ?, ?, ?)`,
      )
      .bind(
        newId(),
        id,
        ownerId,
        `Liên hệ lần đầu: ${input.name}`,
        nextFollowUp,
        auth.user.id,
        now,
        now,
      ),
    auditStatement(db, {
      actorId: auth.user.id,
      action: 'CUSTOMER_CREATED',
      entityType: 'CUSTOMER',
      entityId: id,
      after: { name: input.name, owner_id: ownerId, stage: input.stage ?? 'NEW' },
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
    eventStatement(db, {
      type: 'CUSTOMER_CREATED',
      entityType: 'CUSTOMER',
      entityId: id,
      actorId: auth.user.id,
      actorType: auth.actorType ?? 'USER',
      payload: { name: input.name, owner_id: ownerId },
    }),
  ];

  await db.batch(statements);
  return { id };
}

/**
 * Sửa hồ sơ khách: thông tin liên hệ, cấp giá, giai đoạn, chu kỳ tái mua...
 * - Nhân viên chỉ sửa được khách của mình và KHÔNG được đổi cấp giá (ảnh hưởng giá bán và hạn mức).
 * - Đổi cấp giá / đổi chủ sở hữu là quyền của Quản lý trở lên, có audit riêng.
 */
export async function updateCustomer(
  db: D1Database,
  auth: AuthContext,
  customerId: string,
  input: Record<string, unknown>,
  ctx: { requestId: string; ip: string | null },
): Promise<void> {
  const before = await db
    .prepare(
      `SELECT id, name, phone_text, province, address, tier_id, price_mode, owner_id, source, stage, potential,
              interested_products, reorder_cycle_days, next_follow_up_at, credit_limit, data_quality,
              lost_reason
       FROM customers WHERE id = ? AND deleted_at IS NULL`,
    )
    .bind(customerId)
    .first<Record<string, unknown>>();
  if (!before) throw notFound('Không tìm thấy khách hàng');
  if (auth.scope === 'OWN' && before.owner_id !== auth.user.id)
    throw notFound('Không tìm thấy khách hàng');

  const changingTier = input.tier_id !== undefined && input.tier_id !== before.tier_id;
  // Ở hồ sơ khách chỉ Quản lý / CEO đổi cấp giá. Sale chỉ lên cấp được ngay trên đơn khi đơn đạt điều kiện.
  if (changingTier && !can(auth.user.role, 'customer.tier.change')) {
    throw forbidden('Chỉ Quản lý hoặc CEO được đổi cấp giá của khách hàng. Sale lên cấp cho khách ngay khi lập đơn đạt cấp mới.');
  }
  if (
    input.price_mode !== undefined &&
    input.price_mode !== before.price_mode &&
    !can(auth.user.role, 'customer.tier.change')
  ) {
    throw forbidden('Chỉ Quản lý hoặc CEO được đổi cách tính giá của khách hàng.');
  }
  if (input.owner_id !== undefined && input.owner_id !== before.owner_id) {
    throw badRequest(
      'USE_REASSIGN',
      'Đổi người phụ trách phải dùng chức năng Chuyển sale (bắt buộc ghi lý do).',
    );
  }

  const stage = input.stage as CustomerStage | undefined;
  if (stage && stage !== before.stage) {
    if (
      requiresManagerToReopen(before.stage as CustomerStage, stage) &&
      auth.user.role === 'EMPLOYEE'
    ) {
      throw forbidden('Chỉ Quản lý được mở lại khách đã mất.');
    }
    if (!canTransition(before.stage as CustomerStage, stage)) {
      throw unprocessable(
        'INVALID_STAGE_TRANSITION',
        `Không thể chuyển từ "${before.stage}" sang "${stage}".`,
        { stage: 'Giai đoạn không hợp lệ theo vòng đời khách hàng' },
      );
    }
    if (stage === 'LOST' && !input.lost_reason) {
      throw unprocessable('LOST_REASON_REQUIRED', 'Chuyển sang Mất khách phải ghi lý do.', {
        lost_reason: 'Bắt buộc ghi lý do mất khách',
      });
    }
  }

  const allowed = [
    'name',
    'phone_text',
    'province',
    'address',
    'tier_id',
    'price_mode',
    'source',
    'stage',
    'potential',
    'interested_products',
    'reorder_cycle_days',
    'next_follow_up_at',
    'credit_limit',
    'lost_reason',
    'data_quality',
    'birthday',
    'zalo',
    'email',
    'note',
    'tax_code',
    'staff_code',
    'contact_person',
  ];

  const fields: string[] = [];
  const values: unknown[] = [];
  for (const key of allowed) {
    if (!(key in input) || input[key] === undefined) continue;
    fields.push(`${key} = ?`);
    values.push(input[key]);
  }

  if (input.phone_text !== undefined) {
    const phone = normalizePhone(input.phone_text);
    fields.push('phone_normalized = ?');
    values.push(phone.normalized);
  }

  if (fields.length === 0) return;

  const now = nowIso();
  const statements: D1PreparedStatement[] = [
    db
      .prepare(`UPDATE customers SET ${fields.join(', ')}, updated_at = ? WHERE id = ?`)
      .bind(...values, now, customerId),
    auditStatement(db, {
      actorId: auth.user.id,
      action: changingTier ? 'CUSTOMER_TIER_CHANGED' : 'CUSTOMER_UPDATED',
      entityType: 'CUSTOMER',
      entityId: customerId,
      before,
      after: input,
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ];

  await db.batch(statements);
}

export async function reassignCustomer(
  db: D1Database,
  auth: AuthContext,
  customerId: string,
  newOwnerId: string,
  reason: string,
  ctx: { requestId: string; ip: string | null },
): Promise<void> {
  const customer = await db
    .prepare('SELECT id, name, owner_id FROM customers WHERE id = ? AND deleted_at IS NULL')
    .bind(customerId)
    .first<{ id: string; name: string; owner_id: string | null }>();
  if (!customer) throw notFound('Không tìm thấy khách hàng');

  const owner = await db
    .prepare(`SELECT id, display_name FROM users WHERE id = ? AND status = 'ACTIVE'`)
    .bind(newOwnerId)
    .first<{ id: string; display_name: string }>();
  if (!owner)
    throw badRequest('OWNER_NOT_FOUND', 'Nhân viên nhận khách không tồn tại hoặc đã bị khoá');

  const now = nowIso();
  await db.batch([
    db
      .prepare('UPDATE customers SET owner_id = ?, updated_at = ? WHERE id = ?')
      .bind(newOwnerId, now, customerId),
    db
      .prepare(
        `UPDATE tasks SET assignee_id = ?, updated_at = ? WHERE customer_id = ? AND status = 'OPEN'`,
      )
      .bind(newOwnerId, now, customerId),
    auditStatement(db, {
      actorId: auth.user.id,
      action: 'CUSTOMER_REASSIGNED',
      entityType: 'CUSTOMER',
      entityId: customerId,
      before: { owner_id: customer.owner_id },
      after: { owner_id: newOwnerId },
      reason,
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ]);
}

/**
 * Ghi nhận chăm sóc (append-only) + cập nhật giai đoạn + tạo task tiếp theo.
 * Khách chưa đóng mà thiếu next_action/next_date đã bị schema chặn từ trước (AC-10).
 */
export async function addActivity(
  db: D1Database,
  auth: AuthContext,
  customerId: string,
  input: ActivityCreateInput,
  _config: AppConfig,
  ctx: { requestId: string; ip: string | null },
): Promise<{ id: string }> {
  const customer = await db
    .prepare('SELECT id, name, owner_id, stage FROM customers WHERE id = ? AND deleted_at IS NULL')
    .bind(customerId)
    .first<{ id: string; name: string; owner_id: string | null; stage: CustomerStage }>();
  if (!customer) throw notFound('Không tìm thấy khách hàng');
  if (auth.scope === 'OWN' && customer.owner_id !== auth.user.id)
    throw notFound('Không tìm thấy khách hàng');

  const closing = (CLOSING_RESULTS as readonly string[]).includes(input.result);
  let nextStage: CustomerStage = customer.stage;
  if (input.stage && input.stage !== customer.stage) {
    if (requiresManagerToReopen(customer.stage, input.stage) && auth.user.role === 'EMPLOYEE') {
      throw forbidden('Chỉ Quản lý được mở lại khách đã mất.');
    }
    if (!canTransition(customer.stage, input.stage)) {
      throw unprocessable(
        'INVALID_STAGE_TRANSITION',
        `Không thể chuyển từ "${customer.stage}" sang "${input.stage}".`,
        { stage: 'Giai đoạn không hợp lệ theo vòng đời khách hàng' },
      );
    }
    nextStage = input.stage;
  } else if (input.result === 'Mất khách') {
    nextStage = 'LOST';
  }

  if (isOpenStage(nextStage) && !input.next_date) {
    throw unprocessable(
      'NEXT_FOLLOW_UP_REQUIRED',
      'Khách chưa đóng bắt buộc phải có lịch chăm sóc tiếp.',
      {
        next_date: 'Bắt buộc chọn ngày chăm sóc tiếp',
      },
    );
  }

  const now = nowIso();
  const activityId = newId();
  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO customer_activities (id, customer_id, user_id, channel, result, content,
           next_action, next_date, reason_code, stage_before, stage_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        activityId,
        customerId,
        auth.user.id,
        input.channel,
        input.result,
        input.content,
        input.next_action ?? null,
        input.next_date ?? null,
        input.reason_code ?? null,
        customer.stage,
        nextStage,
        now,
      ),
    db
      .prepare(
        `UPDATE customers SET stage = ?, next_follow_up_at = ?, lost_reason = COALESCE(?, lost_reason),
           updated_at = ? WHERE id = ?`,
      )
      .bind(
        nextStage,
        input.next_date ?? null,
        closing ? (input.reason_code ?? null) : null,
        now,
        customerId,
      ),
    // Đóng các việc còn mở của khách này, sau đó mở việc mới theo lịch hẹn tiếp theo.
    db
      .prepare(
        `UPDATE tasks SET status = 'DONE', completed_at = ?, updated_at = ?
         WHERE customer_id = ? AND status = 'OPEN'`,
      )
      .bind(now, now, customerId),
  ];

  if (input.next_date) {
    statements.push(
      db
        .prepare(
          `INSERT INTO tasks (id, customer_id, assignee_id, type, title, due_at, status, priority,
             source_activity_id, created_by, created_at, updated_at)
           VALUES (?, ?, ?, 'FOLLOW_UP', ?, ?, 'OPEN', 'NORMAL', ?, ?, ?, ?)`,
        )
        .bind(
          newId(),
          customerId,
          customer.owner_id ?? auth.user.id,
          input.next_action ?? `Chăm sóc tiếp: ${customer.name}`,
          input.next_date,
          activityId,
          auth.user.id,
          now,
          now,
        ),
    );
  }

  statements.push(
    auditStatement(db, {
      actorId: auth.user.id,
      action: 'ACTIVITY_ADDED',
      entityType: 'CUSTOMER',
      entityId: customerId,
      before: { stage: customer.stage },
      after: { stage: nextStage, result: input.result, next_date: input.next_date ?? null },
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  );

  await db.batch(statements);
  return { id: activityId };
}

/** Danh sách việc hôm nay + quá hạn của một nhân viên (màn hình "Việc hôm nay"). */
export async function listTasks(
  db: D1Database,
  assigneeId: string | null,
  filter: 'today' | 'overdue' | 'open',
): Promise<TaskItem[]> {
  const today = vnDate();
  const where: string[] = [`t.status = 'OPEN'`];
  const params: unknown[] = [];
  if (assigneeId) {
    where.push('t.assignee_id = ?');
    params.push(assigneeId);
  }
  if (filter === 'today') {
    where.push('t.due_at <= ?');
    params.push(today);
  } else if (filter === 'overdue') {
    where.push('t.due_at < ?');
    params.push(today);
  }

  const rows = await db
    .prepare(
      `SELECT t.id, t.customer_id, c.name AS customer_name, t.assignee_id, u.display_name AS assignee_name,
              t.type, t.title, t.due_at, t.status, t.priority
       FROM tasks t
       LEFT JOIN customers c ON c.id = t.customer_id
       LEFT JOIN users u ON u.id = t.assignee_id
       WHERE ${where.join(' AND ')}
       ORDER BY t.due_at, t.priority DESC LIMIT 200`,
    )
    .bind(...params)
    .all<TaskItem>();

  return (rows.results ?? []).map((t) => ({ ...t, overdue: t.due_at < today }));
}

export async function completeTask(
  db: D1Database,
  auth: AuthContext,
  taskId: string,
  note: string | null,
  ctx: { requestId: string; ip: string | null },
): Promise<void> {
  const task = await db
    .prepare('SELECT id, assignee_id, status FROM tasks WHERE id = ?')
    .bind(taskId)
    .first<{ id: string; assignee_id: string; status: string }>();
  if (!task) throw notFound('Không tìm thấy công việc');
  if (auth.user.role === 'EMPLOYEE' && task.assignee_id !== auth.user.id) {
    throw forbidden('Chỉ người được giao mới hoàn thành được việc này');
  }
  const now = nowIso();
  await db.batch([
    db
      .prepare(`UPDATE tasks SET status = 'DONE', completed_at = ?, updated_at = ? WHERE id = ?`)
      .bind(now, now, taskId),
    auditStatement(db, {
      actorId: auth.user.id,
      action: 'TASK_COMPLETED',
      entityType: 'TASK',
      entityId: taskId,
      after: { status: 'DONE' },
      reason: note,
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ]);
}

export { vnDateOffset };
