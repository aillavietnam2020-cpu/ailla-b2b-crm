import { z } from 'zod';
import { nowIso, vnDate } from '@shared/datetime';
import { priceEditMode } from '@shared/priceEdit';
import type { CustomerPriceImportInput, CustomerPriceSetInput } from '@shared/schemas';
import type { AuthContext } from '../env';
import { auditStatement } from '../lib/audit';
import { badRequest, forbidden, notFound } from '../lib/http';
import { newId } from '../lib/ids';
import { importCustomerPrices, setCustomerPrice } from './customerPrices';

/**
 * Sửa 3 trang giá ở web vận hành (chị Hoa chốt 03/12): Giá điều chỉnh / khuyến mại, Thưởng & xếp hạng NPP, Bảng giá Kênh OEM.
 * CEO sửa là áp dụng ngay. Quản lý, lead sale, kế toán sửa thì thành yêu cầu chờ CEO duyệt (bảng approvals,
 * entity_type PRICE_CHANGE, chỉ CEO duyệt), duyệt xong mới áp. Sale thường không sửa được.
 */

type Ctx = { requestId: string; ip: string | null };

export const adjustmentSchema = z
  .object({
    label: z.string().trim().min(2, 'Ghi lý do / tên chương trình').max(120),
    scope: z.enum(['ALL', 'GROUP', 'PRODUCT']),
    product_id: z.string().trim().max(80).optional().nullable(),
    group_id: z.string().trim().max(80).optional().nullable(),
    product_ids: z.array(z.string().trim().max(80)).max(400).default([]),
    group_ids: z.array(z.string().trim().max(80)).max(60).default([]),
    exclude_ids: z.array(z.string().trim().max(80)).max(400).default([]),
    tier_ids: z.array(z.string().trim().max(80)).max(12).default([]),
    kind: z.enum(['PERCENT', 'AMOUNT', 'FIXED']),
    value: z.number().finite(),
    round_to: z.number().int().min(1).max(10000).default(100),
    valid_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày bắt đầu không hợp lệ').optional(),
    valid_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày kết thúc không hợp lệ').optional().nullable(),
  })
  .superRefine((d, ctx) => {
    if (d.scope === 'PRODUCT' && !d.product_id && !d.product_ids.length) ctx.addIssue({ code: 'custom', path: ['product_ids'], message: 'Chọn ít nhất một sản phẩm' });
    if (d.scope === 'GROUP' && !d.group_id && !d.group_ids.length) ctx.addIssue({ code: 'custom', path: ['group_ids'], message: 'Chọn ít nhất một nhóm sản phẩm' });
    if (d.kind === 'PERCENT' && (d.value <= -100 || d.value > 500)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Phần trăm phải trong khoảng -99 đến 500' });
    }
    if (d.kind === 'FIXED' && !(d.value >= 0)) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Giá khuyến mại không âm' });
    if (d.valid_to && d.valid_from && d.valid_to < d.valid_from) {
      ctx.addIssue({ code: 'custom', path: ['valid_to'], message: 'Ngày kết thúc phải sau ngày bắt đầu' });
    }
  });
export type AdjustmentInput = z.infer<typeof adjustmentSchema>;

const tierSchema = z.object({
  label: z.string().trim().max(60).optional().default(''),
  threshold: z.number().int().min(0),
  cash: z.number().int().min(0).default(0),
  gift_text: z.string().trim().max(200).optional().default(''),
  gift_value: z.number().int().min(0).default(0),
  gift_items: z
    .array(z.object({ item: z.string().trim().min(1).max(80), qty: z.number().positive().max(1_000_000) }))
    .max(20)
    .optional()
    .default([]),
});
export const bonusPolicySchema = z.object({
  customer_id: z.string().trim().max(80).optional().default(''),
  period: z.enum(['MONTH', 'YEAR']),
  tiers: z.array(tierSchema).max(30),
});
export type BonusPolicyInput = z.infer<typeof bonusPolicySchema>;

export type PriceChange =
  | { kind: 'ADJ_CREATE'; data: AdjustmentInput }
  | { kind: 'ADJ_TOGGLE'; id: string; active: boolean }
  | { kind: 'ADJ_DELETE'; id: string }
  | { kind: 'BONUS_POLICY'; data: BonusPolicyInput }
  | { kind: 'BONUS_EXCLUDED'; product_id: string; excluded: boolean }
  | { kind: 'CUST_PRICE_ITEM'; customer_id: string; data: CustomerPriceSetInput }
  | { kind: 'CUST_PRICE_IMPORT'; customer_id: string; data: CustomerPriceImportInput };

/** Ai sửa giá theo cách nào: CEO áp ngay, người được phép gửi duyệt, còn lại chặn. */
export function priceGate(auth: AuthContext): 'direct' | 'request' {
  const m = priceEditMode(auth.user.role, auth.permissions);
  if (m === 'none') throw forbidden('Sale không tự sửa giá. Nhờ lead sale, kế toán trưởng, chị Thảo hoặc CEO.');
  return m;
}

/* ---------- Áp dụng (CEO sửa, hoặc CEO vừa duyệt yêu cầu) ---------- */

async function adjCreate(db: D1Database, actorId: string, d: AdjustmentInput, ctx: Ctx) {
  const now = nowIso();
  const id = newId();
  await db.batch([
    db
      .prepare(
        `INSERT INTO price_adjustments (id, label, scope, product_id, group_id, product_ids, group_ids, exclude_ids, tier_ids, kind, value, round_to, valid_from, valid_to, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?)`,
      )
      .bind(
        id,
        d.label,
        d.scope,
        null,
        null,
        JSON.stringify(d.scope === 'PRODUCT' ? [...new Set([...d.product_ids, ...(d.product_id ? [d.product_id] : [])])] : []),
        JSON.stringify(d.scope === 'GROUP' ? [...new Set([...d.group_ids, ...(d.group_id ? [d.group_id] : [])])] : []),
        JSON.stringify(d.scope === 'PRODUCT' ? [] : d.exclude_ids),
        JSON.stringify(d.tier_ids),
        d.kind,
        d.value,
        d.round_to,
        d.valid_from ?? vnDate(),
        d.valid_to ?? null,
        actorId,
        now,
        now,
      ),
    auditStatement(db, {
      actorId,
      action: 'PRICE_ADJUSTMENT_CREATED',
      entityType: 'PRICE_ADJUSTMENT',
      entityId: id,
      after: d,
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ]);
  return { id };
}

async function adjToggle(db: D1Database, actorId: string, id: string, active: boolean, ctx: Ctx) {
  const row = await db.prepare('SELECT id FROM price_adjustments WHERE id = ?').bind(id).first();
  if (!row) throw notFound('Không tìm thấy điều chỉnh');
  const status = active ? 'ACTIVE' : 'OFF';
  await db.batch([
    db.prepare('UPDATE price_adjustments SET status = ?, updated_at = ? WHERE id = ?').bind(status, nowIso(), id),
    auditStatement(db, {
      actorId,
      action: 'PRICE_ADJUSTMENT_TOGGLED',
      entityType: 'PRICE_ADJUSTMENT',
      entityId: id,
      after: { status },
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ]);
  return { id, status };
}

async function adjDelete(db: D1Database, actorId: string, id: string, ctx: Ctx) {
  const res = await db.prepare('DELETE FROM price_adjustments WHERE id = ?').bind(id).run();
  if (!res.meta.changes) throw badRequest('NOT_FOUND', 'Không tìm thấy điều chỉnh');
  await auditStatement(db, {
    actorId,
    action: 'PRICE_ADJUSTMENT_DELETED',
    entityType: 'PRICE_ADJUSTMENT',
    entityId: id,
    requestId: ctx.requestId,
    ip: ctx.ip,
  }).run();
  return { id };
}

/** Kiểm cơ chế thưởng trước khi lưu hoặc gửi duyệt: mốc không trùng, mã quà có trong danh mục kho. */
async function checkBonusPolicy(db: D1Database, d: BonusPolicyInput) {
  if (d.customer_id === '' && d.tiers.length === 0) throw badRequest('EMPTY_GENERAL', 'Cơ chế chung không được để trống');
  const sorted = [...d.tiers].sort((a, b) => a.threshold - b.threshold);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].threshold === sorted[i - 1].threshold) {
      throw badRequest('DUP_THRESHOLD', 'Hai mốc không được có cùng mức doanh số');
    }
  }
  const codes = [...new Set(sorted.flatMap((t) => t.gift_items.map((g) => g.item)))];
  if (codes.length) {
    const found = (
      await db
        .prepare(`SELECT code FROM kho_items WHERE code IN (${codes.map(() => '?').join(',')})`)
        .bind(...codes)
        .all<{ code: string }>()
    ).results ?? [];
    const have = new Set(found.map((f) => f.code));
    const miss = codes.filter((x) => !have.has(x));
    if (miss.length) throw badRequest('BAD_ITEM', `Mã quà chưa có trong danh mục kho: ${miss.join(', ')}`);
  }
  return sorted;
}

async function bonusPolicy(db: D1Database, actorId: string, d: BonusPolicyInput, ctx: Ctx) {
  const sorted = await checkBonusPolicy(db, d);
  const now = nowIso();
  await db.batch([
    db.prepare('DELETE FROM bonus_tiers WHERE customer_id = ? AND period = ?').bind(d.customer_id, d.period),
    ...sorted.map((t, i) =>
      db
        .prepare(
          `INSERT INTO bonus_tiers (id, customer_id, period, level_no, label, threshold, cash, gift_text, gift_value, gift_items, updated_by, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          newId(),
          d.customer_id,
          d.period,
          i + 1,
          t.label || (d.period === 'MONTH' ? `Mức ${i + 1}` : `Mốc ${i + 1}`),
          t.threshold,
          t.cash,
          t.gift_text,
          t.gift_value,
          JSON.stringify(t.gift_items),
          actorId,
          now,
        ),
    ),
    auditStatement(db, {
      actorId,
      action: 'BONUS_POLICY_SAVED',
      entityType: 'BONUS_POLICY',
      entityId: d.customer_id || 'CHUNG',
      after: { period: d.period, tiers: sorted.length },
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ]);
  return { saved: sorted.length };
}

async function bonusExcluded(db: D1Database, actorId: string, id: string, excluded: boolean, ctx: Ctx) {
  await db.batch([
    db.prepare('UPDATE products SET bonus_excluded = ? WHERE id = ?').bind(excluded ? 1 : 0, id),
    auditStatement(db, {
      actorId,
      action: 'BONUS_EXCLUDED_SET',
      entityType: 'PRODUCT',
      entityId: id,
      after: { excluded },
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ]);
  return { product_id: id, excluded };
}

export async function applyPriceChange(db: D1Database, auth: AuthContext, ch: PriceChange, ctx: Ctx): Promise<unknown> {
  const actor = auth.user.id;
  switch (ch.kind) {
    case 'ADJ_CREATE':
      return adjCreate(db, actor, ch.data, ctx);
    case 'ADJ_TOGGLE':
      return adjToggle(db, actor, ch.id, ch.active, ctx);
    case 'ADJ_DELETE':
      return adjDelete(db, actor, ch.id, ctx);
    case 'BONUS_POLICY':
      return bonusPolicy(db, actor, ch.data, ctx);
    case 'BONUS_EXCLUDED':
      return bonusExcluded(db, actor, ch.product_id, ch.excluded, ctx);
    case 'CUST_PRICE_ITEM':
      return setCustomerPrice(db, auth, ch.customer_id, ch.data, ctx);
    case 'CUST_PRICE_IMPORT':
      return importCustomerPrices(db, auth, ch.customer_id, { ...ch.data, dry_run: false }, ctx);
  }
}

/* ---------- Gửi CEO duyệt ---------- */

const money = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;
const nameOf = async (db: D1Database, sql: string, id: string) =>
  (await db.prepare(sql).bind(id).first<{ n: string }>())?.n ?? id;
const custName = (db: D1Database, id: string) => nameOf(db, 'SELECT name AS n FROM customers WHERE id = ?', id);
const policyName = (db: D1Database, id: string) => nameOf(db, 'SELECT name AS n FROM bonus_policies WHERE id = ?', id);

/** Kiểm trước (để lỗi báo ngay cho người sửa) và viết một câu mô tả cho CEO đọc ở Phê duyệt. */
async function describe(db: D1Database, auth: AuthContext, ch: PriceChange): Promise<{ title: string; text: string; page: string }> {
  switch (ch.kind) {
    case 'ADJ_CREATE': {
      const d = ch.data;
      const v = d.kind === 'PERCENT' ? `${d.value > 0 ? '+' : ''}${d.value}%` : d.kind === 'AMOUNT' ? `${d.value > 0 ? '+' : ''}${money(d.value)}` : `giá ${money(d.value)}`;
      const pham = d.scope === 'ALL' ? 'mọi sản phẩm' : d.scope === 'GROUP' ? `${d.group_ids.length || 1} nhóm sản phẩm` : `${d.product_ids.length || 1} sản phẩm`;
      return { page: 'cr_dc', title: `Thêm giá điều chỉnh: ${d.label}`, text: `${v} cho ${pham}, từ ${d.valid_from ?? vnDate()}${d.valid_to ? ` đến ${d.valid_to}` : ''}` };
    }
    case 'ADJ_TOGGLE':
    case 'ADJ_DELETE': {
      const r = await db.prepare('SELECT label FROM price_adjustments WHERE id = ?').bind(ch.id).first<{ label: string }>();
      if (!r) throw notFound('Không tìm thấy điều chỉnh');
      const viec = ch.kind === 'ADJ_DELETE' ? 'Xóa' : ch.active ? 'Bật lại' : 'Tắt';
      return { page: 'cr_dc', title: `${viec} giá điều chỉnh: ${r.label}`, text: ch.kind === 'ADJ_DELETE' ? 'Xóa hẳn điều chỉnh này' : ch.active ? 'Áp lại điều chỉnh' : 'Về giá gốc' };
    }
    case 'BONUS_POLICY': {
      const d = ch.data;
      const sorted = await checkBonusPolicy(db, d);
      const ai = !d.customer_id
        ? 'chung'
        : d.customer_id.startsWith('bp-')
          ? `riêng "${await policyName(db, d.customer_id)}"`
          : `riêng khách ${await custName(db, d.customer_id)}`;
      const moc = sorted.map((t) => `${money(t.threshold)}${t.cash ? ` thưởng ${money(t.cash)}` : ''}${t.gift_text ? ` + ${t.gift_text}` : ''}`).join('; ');
      return { page: 'cr_thuong', title: `Cơ chế thưởng ${d.period === 'MONTH' ? 'tháng' : 'năm'} ${ai}`, text: sorted.length ? `${sorted.length} mốc: ${moc}` : 'Bỏ cơ chế riêng, về cơ chế chung' };
    }
    case 'BONUS_EXCLUDED': {
      const p = await nameOf(db, "SELECT sku || ' ' || name AS n FROM products WHERE id = ?", ch.product_id);
      return { page: 'cr_thuong', title: ch.excluded ? 'Không tính thưởng cho mã' : 'Tính thưởng lại cho mã', text: p };
    }
    case 'CUST_PRICE_ITEM': {
      const p = await nameOf(db, "SELECT sku || ' ' || name AS n FROM products WHERE id = ? AND deleted_at IS NULL", ch.data.product_id);
      return {
        page: 'cr_giagc',
        title: `Bảng giá riêng ${await custName(db, ch.customer_id)}`,
        text: `${p}: ${ch.data.amount === null ? 'bỏ khỏi bảng giá' : money(ch.data.amount)}, từ ${ch.data.valid_from ?? vnDate()}`,
      };
    }
    case 'CUST_PRICE_IMPORT': {
      const r = await importCustomerPrices(db, auth, ch.customer_id, { ...ch.data, dry_run: true }, { requestId: '', ip: null });
      return {
        page: 'cr_giagc',
        title: `Tải bảng giá riêng ${await custName(db, ch.customer_id)}`,
        text:
          `${r.created_price} mã mới, ${r.changed_price} mã đổi giá, ${r.unchanged} mã không đổi` +
          (r.products_created ? `, tạo ${r.products_created} sản phẩm mới` : '') +
          (r.removed ? `, bỏ ${r.removed} mã` : '') +
          `, từ ${ch.data.valid_from ?? vnDate()}`,
      };
    }
  }
}

export async function requestPriceChange(db: D1Database, auth: AuthContext, ch: PriceChange, ctx: Ctx) {
  const d = await describe(db, auth, ch);
  const id = newId();
  const entityId =
    'id' in ch ? ch.id : 'customer_id' in ch ? ch.customer_id : ch.kind === 'BONUS_EXCLUDED' ? ch.product_id : ch.kind === 'BONUS_POLICY' ? ch.data.customer_id || 'CHUNG' : id;
  await db.batch([
    db
      .prepare(
        `INSERT INTO approvals (id, entity_type, entity_id, rule_code, requester_id, required_role, status, reason, payload_json, created_at)
         VALUES (?, 'PRICE_CHANGE', ?, ?, ?, 'CEO', 'PENDING', ?, ?, ?)`,
      )
      .bind(id, entityId, ch.kind, auth.user.id, `${d.title}. ${d.text}`, JSON.stringify({ ...ch, title: d.title, text: d.text, page: d.page }), nowIso()),
    auditStatement(db, {
      actorId: auth.user.id,
      action: 'PRICE_CHANGE_REQUESTED',
      entityType: 'PRICE_CHANGE',
      entityId: id,
      after: { kind: ch.kind, title: d.title, text: d.text },
      requestId: ctx.requestId,
      ip: ctx.ip,
    }),
  ]);
  return { pending: true as const, approval_id: id, message: 'Đã gửi CEO duyệt. Duyệt xong mới áp dụng.' };
}

/** Một chỗ cho cả 3 trang: CEO áp ngay, người được phép gửi duyệt. */
export async function submitPriceChange(db: D1Database, auth: AuthContext, ch: PriceChange, ctx: Ctx): Promise<unknown> {
  return priceGate(auth) === 'direct' ? applyPriceChange(db, auth, ch, ctx) : requestPriceChange(db, auth, ch, ctx);
}
