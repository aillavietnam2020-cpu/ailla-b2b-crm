import { Hono, type Context } from 'hono';
import type { AppEnv } from '../env';
import { badRequest, conflict, created, notFound, ok } from '../lib/http';
import { nowIso, vnDate } from '@shared/datetime';
import { auditStatement, clientIp } from '../lib/audit';
import { loadConfig } from '../lib/settings';
import { parseInput } from '../lib/validate';
import {
  activityCreateSchema,
  customerCreateSchema,
  customerReassignSchema,
  customerUpdateSchema,
  listQuerySchema,
  taskCompleteSchema,
} from '@shared/schemas';
import { customerScopeClause, requirePermission } from '../middleware/rbac';
import { OEM_CUSTOMER } from '../services/channel';
import {
  addActivity,
  completeTask,
  createCustomer,
  CUSTOMER_SORT_LABELS,
  getCustomer,
  listCustomers,
  listTasks,
  reassignCustomer,
  updateCustomer,
} from '../services/customers';
import { beginIdempotent, completeIdempotent } from '../lib/idempotency';

export const customerRoutes = new Hono<AppEnv>();

customerRoutes.get('/', requirePermission('customer.read.own'), async (c) => {
  const auth = c.get('auth');
  const query = listQuerySchema.parse(Object.fromEntries(new URL(c.req.url).searchParams));
  const scope = customerScopeClause(auth);
  const result = await listCustomers(c.env.DB, scope.sql, scope.params, {
    q: query.q,
    stage: query.stage,
    tierId: query.tier_id,
    ownerId: query.owner_id,
    due: query.due,
    dataQuality: query.data_quality,
    zalo: query.zalo,
    channel: query.channel,
    sort: query.sort,
    month: c.req.query('month') ?? undefined,
    page: query.page,
    pageSize: query.page_size,
  });
  return ok(c, result.items, {
    total: result.total,
    page: query.page,
    page_size: query.page_size,
    sort: query.sort ?? 'follow_up',
    sort_options: CUSTOMER_SORT_LABELS,
  });
});

/** Sửa hồ sơ khách: cấp giá, giai đoạn, thông tin liên hệ, chu kỳ tái mua. */
customerRoutes.patch('/:id', requirePermission('customer.update'), async (c) => {
  const auth = c.get('auth');
  const input = parseInput(customerUpdateSchema, await c.req.json().catch(() => ({})));
  await updateCustomer(c.env.DB, auth, c.req.param('id'), input as Record<string, unknown>, {
    requestId: c.get('requestId'),
    ip: clientIp(c.req.raw.headers),
  });
  return ok(c, await getCustomer(c.env.DB, auth, c.req.param('id')));
});

/**
 * Công nợ đầu kỳ của khách (chị Hoa 18/11/2026): khách gia công / khách mới chưa có dư nợ cũ từ lần nhập file đầu,
 * kế toán hoặc CEO nhập số dư đầu kỳ theo sổ MISA. Nợ chính thức = nợ đầu kỳ + đơn đã chốt − tiền đã thu. Có nhật ký trước/sau.
 */
customerRoutes.put('/:id/opening-debt', requirePermission('order.accounting.confirm'), async (c) => {
  const auth = c.get('auth');
  const b = (await c.req.json().catch(() => null)) as { amount?: unknown; note?: unknown } | null;
  const amount = Number(b?.amount);
  if (!Number.isInteger(amount) || Math.abs(amount) > 1e12) throw badRequest('BAD_AMOUNT', 'Số nợ đầu kỳ phải là số nguyên đồng');
  const note = String(b?.note ?? '').trim().slice(0, 300);
  if (note.length < 5) throw badRequest('MISSING_NOTE', 'Ghi rõ số này lấy từ đâu, tính đến ngày nào (tối thiểu 5 ký tự)');
  const id = c.req.param('id');
  const before = await c.env.DB.prepare('SELECT id, name, opening_debt FROM customers WHERE id = ? AND deleted_at IS NULL')
    .bind(id)
    .first<{ id: string; name: string; opening_debt: number }>();
  if (!before) throw notFound('Không tìm thấy khách hàng');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE customers SET opening_debt = ?, updated_at = ? WHERE id = ?').bind(amount, nowIso(), id),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'CUSTOMER_OPENING_DEBT_SET',
      entityType: 'CUSTOMER',
      entityId: id,
      before: { opening_debt: before.opening_debt },
      after: { opening_debt: amount },
      reason: note,
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  ]);
  return ok(c, { id, opening_debt: amount });
});

/**
 * Thu nhập khác của khách (chị Hoa 18/11/2026): khoản khách phải trả ngoài tiền hàng, phải ghi rõ là khoản gì
 * (ví dụ tiền thuế VAT khi khách lấy hóa đơn, MISA Nợ 131 / Có 711). Cộng vào công nợ khách, không tính doanh thu bán hàng.
 */
/** Danh sách phiếu phải thu (thu nhập khác) của các khách người xem được thấy, mới nhất trước. */
customerRoutes.get('/receivables/list', requirePermission('customer.read.own'), async (c) => {
  const scope = customerScopeClause(c.get('auth'));
  const rows = await c.env.DB.prepare(
    `SELECT x.id, x.voucher_no, x.customer_id, c.name AS customer_name, x.charge_date, x.amount, x.description, x.doc_no
     FROM customer_other_charges x JOIN customers c ON c.id = x.customer_id
     WHERE x.deleted_at IS NULL AND c.deleted_at IS NULL AND ${scope.sql}
     ORDER BY x.charge_date DESC, x.voucher_no DESC LIMIT 500`,
  )
    .bind(...scope.params)
    .all();
  return ok(c, rows.results ?? []);
});

/** Hóa đơn bán ra (18/12/2026): các hóa đơn VAT đã ghi cho khách trong tháng, để đối chiếu MISA. */
customerRoutes.get('/vat/list', requirePermission('customer.read.own'), async (c) => {
  const scope = customerScopeClause(c.get('auth'));
  const month = String(c.req.query('month') ?? '');
  if (!/^\d{4}-\d{2}$/.test(month)) throw badRequest('BAD_MONTH', 'Chọn tháng');
  const rows = await c.env.DB.prepare(
    `SELECT x.id, x.voucher_no, x.customer_id, c.name AS customer_name, ${OEM_CUSTOMER} AS is_oem, x.charge_date, x.amount, x.description, x.doc_no, x.vat_base, x.vat_rate, x.misa_ok
     FROM customer_other_charges x JOIN customers c ON c.id = x.customer_id
     WHERE x.kind = 'VAT' AND x.deleted_at IS NULL AND c.deleted_at IS NULL AND substr(x.charge_date, 1, 7) = ? AND ${scope.sql}
     ORDER BY x.charge_date, x.voucher_no`,
  )
    .bind(month, ...scope.params)
    .all();
  return ok(c, rows.results ?? []);
});

customerRoutes.post('/:id/other-charges/:cid/misa', requirePermission('order.accounting.confirm'), async (c) => {
  const b = (await c.req.json().catch(() => null)) as { ok?: unknown } | null;
  const r = await c.env.DB.prepare('UPDATE customer_other_charges SET misa_ok = ? WHERE id = ? AND customer_id = ? AND deleted_at IS NULL')
    .bind(b?.ok ? 1 : 0, c.req.param('cid'), c.req.param('id'))
    .run();
  if (!r.meta.changes) throw notFound('Không thấy hóa đơn này');
  return ok(c, { ok: !!b?.ok });
});

customerRoutes.get('/:id/other-charges', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT x.id, x.voucher_no, x.charge_date, x.amount, x.description, x.doc_no, x.created_at, u.display_name AS created_by_name
     FROM customer_other_charges x LEFT JOIN users u ON u.id = x.created_by
     WHERE x.customer_id = ? AND x.deleted_at IS NULL ORDER BY x.charge_date, x.created_at`,
  )
    .bind(c.req.param('id'))
    .all();
  return ok(c, rows.results ?? []);
});

customerRoutes.post('/:id/other-charges', requirePermission('order.accounting.confirm'), async (c) => {
  const auth = c.get('auth');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  // Hóa đơn VAT cho khách (18/12/2026): chỉ ghi phần thuế = tiền hàng trên hóa đơn × thuế suất, không gắn đơn hàng.
  const isVat = b?.kind === 'VAT';
  const vatBase = isVat ? Math.round(Number(b?.vat_base)) : null;
  const vatRate = isVat ? (b?.vat_rate === undefined || b?.vat_rate === '' ? 8 : Number(b?.vat_rate)) : null;
  if (isVat && (!Number.isFinite(vatBase) || (vatBase as number) <= 0 || (vatBase as number) > 1e12)) throw badRequest('BAD_BASE', 'Nhập tiền hàng ghi trên hóa đơn (trước thuế)');
  if (isVat && (!Number.isFinite(vatRate) || (vatRate as number) <= 0 || (vatRate as number) > 20)) throw badRequest('BAD_RATE', 'Thuế suất không hợp lệ');
  // Tiền thuế lấy theo số kế toán gõ từ hóa đơn (có thể lệch vài đồng do làm tròn); bỏ trống thì web tự tính.
  const typedVat = Math.round(Number(b?.vat_amount));
  const amount = isVat ? (typedVat > 0 ? typedVat : Math.round(((vatBase as number) * (vatRate as number)) / 100)) : Number(b?.amount);
  const day = String(b?.charge_date ?? '').trim();
  const docNo = String(b?.doc_no ?? '').trim().slice(0, 60) || null;
  if (isVat && !docNo) throw badRequest('MISSING_NO', 'Nhập số hóa đơn');
  const note = String(b?.description ?? '').trim();
  const description = (isVat ? `Thuế VAT ${vatRate}% hóa đơn số ${docNo}` + (note ? ' · ' + note : '') : note).slice(0, 300);
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 1e12) throw badRequest('BAD_AMOUNT', 'Số tiền phải là số nguyên đồng, khác 0');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > vnDate()) throw badRequest('BAD_DATE', 'Ngày chứng từ không hợp lệ (không sau hôm nay)');
  if (description.length < 5) throw badRequest('MISSING_DESC', 'Ghi rõ đây là khoản gì (ví dụ: Tiền thuế VAT hóa đơn số 94 ngày 18/10)');
  const id = c.req.param('id');
  const cust = await c.env.DB.prepare('SELECT id FROM customers WHERE id = ? AND deleted_at IS NULL').bind(id).first();
  if (!cust) throw notFound('Không tìm thấy khách hàng');
  const cid = crypto.randomUUID();
  const now = nowIso();
  // Số phiếu PPT<yymm>-<stt> theo tháng của ngày chứng từ.
  const prefix = 'PPT' + day.slice(2, 4) + day.slice(5, 7) + '-';
  const last = await c.env.DB.prepare(
    "SELECT MAX(CAST(substr(voucher_no, 9) AS INTEGER)) AS n FROM customer_other_charges WHERE voucher_no LIKE ? || '%'",
  )
    .bind(prefix)
    .first<{ n: number | null }>();
  const voucherNo = prefix + String((last?.n ?? 0) + 1).padStart(3, '0');
  await c.env.DB.batch([
    c.env.DB.prepare(
      'INSERT INTO customer_other_charges (id, customer_id, charge_date, amount, description, doc_no, voucher_no, created_by, created_at, kind, vat_base, vat_rate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(cid, id, day, amount, description, docNo, voucherNo, auth.user.id, now, isVat ? 'VAT' : 'KHAC', vatBase, vatRate),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'CUSTOMER_OTHER_CHARGE_ADD',
      entityType: 'CUSTOMER',
      entityId: id,
      after: { id: cid, voucher_no: voucherNo, charge_date: day, amount, description, doc_no: docNo, kind: isVat ? 'VAT' : 'KHAC', vat_base: vatBase, vat_rate: vatRate },
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  ]);
  return ok(c, { id: cid, voucher_no: voucherNo });
});

/** Sửa hóa đơn VAT cho khách (18/12/2026): đổi ngày, số hóa đơn, tiền hàng, thuế suất, tiền thuế. Công nợ tính lại theo tiền thuế mới. */
customerRoutes.post('/:id/other-charges/:cid/edit', requirePermission('order.accounting.confirm'), async (c) => {
  const auth = c.get('auth');
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const row = await c.env.DB.prepare(
    "SELECT id, charge_date, amount, description, doc_no, vat_base, vat_rate FROM customer_other_charges WHERE id = ? AND customer_id = ? AND kind = 'VAT' AND deleted_at IS NULL",
  )
    .bind(c.req.param('cid'), c.req.param('id'))
    .first();
  if (!row) throw notFound('Không thấy hóa đơn VAT này');
  const vatBase = Math.round(Number(b?.vat_base));
  const vatRate = b?.vat_rate === undefined || b?.vat_rate === '' ? 8 : Number(b?.vat_rate);
  if (!Number.isFinite(vatBase) || vatBase <= 0 || vatBase > 1e12) throw badRequest('BAD_BASE', 'Nhập tiền hàng ghi trên hóa đơn (trước thuế)');
  if (!Number.isFinite(vatRate) || vatRate <= 0 || vatRate > 20) throw badRequest('BAD_RATE', 'Thuế suất không hợp lệ');
  const typedVat = Math.round(Number(b?.vat_amount));
  const amount = typedVat > 0 ? typedVat : Math.round((vatBase * vatRate) / 100);
  const day = String(b?.charge_date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > vnDate()) throw badRequest('BAD_DATE', 'Ngày hóa đơn không hợp lệ (không sau hôm nay)');
  const docNo = String(b?.doc_no ?? '').trim().slice(0, 60);
  if (!docNo) throw badRequest('MISSING_NO', 'Nhập số hóa đơn');
  const note = String(b?.description ?? '').trim();
  const description = (`Thuế VAT ${vatRate}% hóa đơn số ${docNo}` + (note ? ' · ' + note : '')).slice(0, 300);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE customer_other_charges SET charge_date = ?, amount = ?, description = ?, doc_no = ?, vat_base = ?, vat_rate = ? WHERE id = ?').bind(
      day, amount, description, docNo, vatBase, vatRate, c.req.param('cid'),
    ),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'CUSTOMER_VAT_INVOICE_EDIT',
      entityType: 'CUSTOMER',
      entityId: c.req.param('id'),
      before: row,
      after: { charge_date: day, amount, description, doc_no: docNo, vat_base: vatBase, vat_rate: vatRate },
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  ]);
  return ok(c, { id: c.req.param('cid'), amount });
});

customerRoutes.post('/:id/other-charges/:cid/delete', requirePermission('order.accounting.confirm'), async (c) => {
  const auth = c.get('auth');
  const b = (await c.req.json().catch(() => null)) as { reason?: unknown } | null;
  const reason = String(b?.reason ?? '').trim().slice(0, 300);
  if (reason.length < 5) throw badRequest('MISSING_REASON', 'Ghi lý do xóa khoản này');
  const row = await c.env.DB.prepare(
    'SELECT id, charge_date, amount, description, doc_no FROM customer_other_charges WHERE id = ? AND customer_id = ? AND deleted_at IS NULL',
  )
    .bind(c.req.param('cid'), c.req.param('id'))
    .first();
  if (!row) throw notFound('Không thấy khoản này');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE customer_other_charges SET deleted_at = ?, deleted_by = ?, delete_reason = ? WHERE id = ?').bind(
      nowIso(),
      auth.user.id,
      reason,
      c.req.param('cid'),
    ),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'CUSTOMER_OTHER_CHARGE_DELETE',
      entityType: 'CUSTOMER',
      entityId: c.req.param('id'),
      before: row,
      reason,
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  ]);
  return ok(c, { deleted: true });
});

customerRoutes.post('/', requirePermission('customer.create'), async (c) => {
  const auth = c.get('auth');
  const body = await c.req.json().catch(() => ({}));
  const input = parseInput(customerCreateSchema, body);
  const key = c.req.header('Idempotency-Key') ?? null;

  const replay = await beginIdempotent(c.env.DB, key, auth.user.id, 'POST /api/customers', body);
  if (replay) return ok(c, replay.response, { idempotent_replay: true });

  const result = await createCustomer(c.env.DB, auth, input, {
    requestId: c.get('requestId'),
    ip: clientIp(c.req.raw.headers),
  });
  await completeIdempotent(c.env.DB, key, result);
  return created(c, result);
});

/**
 * Xóa khách (xóa mềm: khách biến khỏi danh sách, dữ liệu giữ trong hệ thống). Chỉ xóa được khách CHƯA phát sinh:
 * không đơn hàng, không phiếu thu, không trả hàng, không phiếu quà thưởng, không dư nợ cũ.
 * Khách đã phát sinh thì phải giữ để còn lịch sử công nợ.
 */
async function deleteCustomers(c: Context<AppEnv>, ids: string[]) {
  const auth = c.get('auth');
  const db = c.env.DB;
  const found = new Map<string, string>();
  const blocked: Record<string, string[]> = {};
  const why = (id: string, text: string) => (blocked[id] ??= []).push(text);
  for (let i = 0; i < ids.length; i += 60) {
    const part = ids.slice(i, i + 60);
    const ph = part.map(() => '?').join(',');
    const rows = await db
      .prepare(`SELECT id, name, opening_debt FROM customers WHERE deleted_at IS NULL AND id IN (${ph})`)
      .bind(...part)
      .all<{ id: string; name: string; opening_debt: number }>();
    for (const r of rows.results) {
      found.set(r.id, r.name);
      if (r.opening_debt) why(r.id, 'còn dư nợ cũ đầu kỳ');
    }
    const checks: Array<[string, string, string]> = [
      ['orders', 'đã có đơn hàng', "AND deleted_at IS NULL AND approval_status <> 'CANCELLED'"],
      ['payments', 'đã có phiếu thu / thanh toán', ''],
      ['order_returns', 'đã có phiếu trả hàng', ''],
      ['bonus_gift_vouchers', 'đã có phiếu quà thưởng', ''],
    ];
    for (const [table, text, extra] of checks) {
      const r = await db
        .prepare(`SELECT DISTINCT customer_id AS x FROM ${table} WHERE customer_id IN (${ph}) ${extra}`)
        .bind(...part)
        .all<{ x: string }>();
      for (const row of r.results) if (found.has(row.x)) why(row.x, text);
    }
  }
  const done = [...found.keys()].filter((id) => !blocked[id]);
  const now = nowIso();
  const stmts: D1PreparedStatement[] = [];
  for (const id of done) {
    stmts.push(db.prepare('UPDATE customers SET deleted_at = ?, updated_at = ? WHERE id = ?').bind(now, now, id));
    stmts.push(
      db.prepare("UPDATE tasks SET status = 'CANCELLED', updated_at = ? WHERE customer_id = ? AND status = 'OPEN'").bind(now, id),
    );
    // Đơn đã hủy của khách này đi cùng khách (đơn còn hiệu lực thì đã chặn xóa ở trên).
    stmts.push(
      db.prepare("UPDATE orders SET deleted_at = ?, updated_at = ? WHERE customer_id = ? AND approval_status = 'CANCELLED' AND deleted_at IS NULL").bind(now, now, id),
    );
  }
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
  if (done.length) {
    await auditStatement(db, {
      actorId: auth.user.id,
      action: 'CUSTOMER_DELETED',
      entityType: 'CUSTOMER',
      entityId: done.length === 1 ? done[0] : 'bulk',
      before: done.slice(0, 50).map((id) => ({ id, name: found.get(id) })),
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }).run();
  }
  return {
    done: done.map((id) => ({ id, name: found.get(id) ?? '' })),
    blocked: Object.entries(blocked).map(([id, reasons]) => ({ id, name: found.get(id) ?? '', reasons })),
    missing: ids.filter((id) => !found.has(id)),
  };
}

customerRoutes.post('/bulk-delete', requirePermission('customer.delete'), async (c) => {
  const b = (await c.req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = [...new Set((Array.isArray(b?.ids) ? b!.ids : []).map((x) => String(x)))].filter(Boolean);
  if (!ids.length) throw badRequest('MISSING', 'Chưa chọn khách nào');
  if (ids.length > 300) throw badRequest('TOO_MANY', 'Mỗi lần tối đa 300 khách');
  return ok(c, await deleteCustomers(c, ids));
});

customerRoutes.delete('/:id', requirePermission('customer.delete'), async (c) => {
  const r = await deleteCustomers(c, [c.req.param('id')]);
  if (r.missing.length) throw notFound('Không tìm thấy khách hàng');
  if (r.blocked.length) {
    throw conflict('CUSTOMER_IN_USE', `Khách này ${r.blocked[0].reasons.join(', ')} nên không xóa được. Giữ khách để còn lịch sử công nợ.`);
  }
  return ok(c, { id: c.req.param('id') });
});

customerRoutes.get('/:id', requirePermission('customer.read.own'), async (c) => {
  const auth = c.get('auth');
  return ok(
    c,
    await getCustomer(c.env.DB, auth, c.req.param('id'), c.req.query('month') ?? undefined),
  );
});

// 13/10: lịch sử giao dịch công nợ (ghi nợ, thanh toán, trả hàng, điều chỉnh) kèm dư nợ sau từng dòng.
customerRoutes.get('/:id/ledger', requirePermission('customer.read.own'), async (c) => {
  const auth = c.get('auth');
  await getCustomer(c.env.DB, auth, c.req.param('id')); // kiểm tra quyền xem khách này
  const { customerLedger } = await import('../services/debts');
  return ok(c, await customerLedger(c.env.DB, c.req.param('id')));
});

// Bảng đối chiếu công nợ để giải thích cho khách (đơn nào còn nợ, mỗi khoản tiền đã trừ vào đâu).
customerRoutes.get('/:id/statement', requirePermission('customer.read.own'), async (c) => {
  const auth = c.get('auth');
  await getCustomer(c.env.DB, auth, c.req.param('id')); // kiểm tra quyền xem khách này
  const { customerStatement } = await import('../services/debts');
  return ok(c, await customerStatement(c.env.DB, c.req.param('id'), vnDate()));
});

// Sale xin đổi cấp giá của khách ở hồ sơ: gửi yêu cầu cho Quản lý / CEO duyệt, duyệt xong cấp mới đổi.
customerRoutes.post('/:id/tier-request', requirePermission('customer.update'), async (c) => {
  const auth = c.get('auth');
  await getCustomer(c.env.DB, auth, c.req.param('id')); // kiểm tra quyền xem khách này
  const b = (await c.req.json().catch(() => null)) as { tier_id?: unknown; reason?: unknown } | null;
  const { requestTierChange } = await import('../services/approvals');
  const r = await requestTierChange(c.env.DB, auth, c.req.param('id'), String(b?.tier_id ?? ''), String(b?.reason ?? '').trim().slice(0, 300), {
    requestId: c.get('requestId'),
    ip: clientIp(c.req.raw.headers),
  });
  return ok(c, r);
});

customerRoutes.post('/:id/activities', requirePermission('activity.create'), async (c) => {
  const auth = c.get('auth');
  const body = await c.req.json().catch(() => ({}));
  const input = parseInput(activityCreateSchema, body);
  const config = await loadConfig(c.env.DB);
  const key = c.req.header('Idempotency-Key') ?? null;

  const replay = await beginIdempotent(
    c.env.DB,
    key,
    auth.user.id,
    'POST /api/customers/:id/activities',
    body,
  );
  if (replay) return ok(c, replay.response, { idempotent_replay: true });

  const result = await addActivity(c.env.DB, auth, c.req.param('id'), input, config, {
    requestId: c.get('requestId'),
    ip: clientIp(c.req.raw.headers),
  });
  await completeIdempotent(c.env.DB, key, result);
  return created(c, result);
});

customerRoutes.post('/:id/reassign', requirePermission('customer.reassign'), async (c) => {
  const auth = c.get('auth');
  const body = await c.req.json().catch(() => ({}));
  const input = parseInput(customerReassignSchema, body);
  await reassignCustomer(c.env.DB, auth, c.req.param('id'), input.owner_id, input.reason, {
    requestId: c.get('requestId'),
    ip: clientIp(c.req.raw.headers),
  });
  return ok(c, { ok: true });
});

export const taskRoutes = new Hono<AppEnv>();

taskRoutes.get('/', async (c) => {
  const auth = c.get('auth');
  const filter = (c.req.query('filter') as 'today' | 'overdue' | 'open') ?? 'today';
  const assigneeParam = c.req.query('assignee_id');
  const assigneeId = auth.user.role === 'EMPLOYEE' ? auth.user.id : (assigneeParam ?? null);
  return ok(c, await listTasks(c.env.DB, assigneeId, filter));
});

taskRoutes.post('/:id/complete', async (c) => {
  const auth = c.get('auth');
  const body = await c.req.json().catch(() => ({}));
  const input = parseInput(taskCompleteSchema, body);
  await completeTask(c.env.DB, auth, c.req.param('id'), input.note ?? null, {
    requestId: c.get('requestId'),
    ip: clientIp(c.req.raw.headers),
  });
  return ok(c, { ok: true });
});
