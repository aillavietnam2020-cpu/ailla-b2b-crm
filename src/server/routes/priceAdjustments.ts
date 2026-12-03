import { Hono, type Context } from 'hono';
import { vnDate } from '@shared/datetime';
import { zodFieldErrors } from '@shared/schemas';
import type { AppEnv } from '../env';
import { clientIp } from '../lib/audit';
import { ok, unprocessable } from '../lib/http';
import { parseIds } from '../services/priceAdjust';
import { adjustmentSchema, priceGate, submitPriceChange } from '../services/priceChange';
import { requirePermission } from '../middleware/rbac';

/**
 * Giá điều chỉnh / khuyến mại: lớp tạm thời đặt lên trên bảng giá gốc.
 * Xem: ai xem được bảng giá. Tạo / bật tắt / xóa: CEO áp ngay; quản lý, lead sale, kế toán gửi CEO duyệt (chị Hoa 03/12).
 */
export const priceAdjustmentRoutes = new Hono<AppEnv>();

priceAdjustmentRoutes.get('/', requirePermission('price.read'), async (c) => {
  const rows = (
    await c.env.DB
      .prepare(
        `SELECT a.id, a.label, a.scope, a.product_id, p.sku AS product_sku, p.name AS product_name, a.group_id, g.name AS group_name,
                a.product_ids, a.group_ids, a.exclude_ids, a.tier_ids, a.kind, a.value, a.round_to, a.valid_from, a.valid_to, a.status, a.created_at, u.display_name AS created_by_name
         FROM price_adjustments a
         LEFT JOIN products p ON p.id = a.product_id
         LEFT JOIN product_groups g ON g.id = a.group_id
         LEFT JOIN users u ON u.id = a.created_by
         ORDER BY a.status, COALESCE(a.valid_to, '9999-12-31'), a.created_at DESC`,
      )
      .all<Record<string, unknown> & { tier_ids: string; product_id: string | null; group_id: string | null; product_ids: string; group_ids: string; exclude_ids: string }>()
  ).results ?? [];
  const today = vnDate();
  const prodRows = (await c.env.DB.prepare('SELECT id, sku, name FROM products').all<{ id: string; sku: string; name: string }>()).results ?? [];
  const groupRows = (await c.env.DB.prepare('SELECT id, name FROM product_groups').all<{ id: string; name: string }>()).results ?? [];
  const pName = new Map(prodRows.map((p) => [p.id, { id: p.id, sku: p.sku, name: p.name }]));
  const gName = new Map(groupRows.map((g) => [g.id, { id: g.id, name: g.name }]));
  return ok(
    c,
    rows.map((r) => {
      const tiers = parseIds(r.tier_ids);
      const pids = [...new Set([...parseIds(r.product_ids), ...(r.product_id ? [r.product_id] : [])])];
      const gids = [...new Set([...parseIds(r.group_ids), ...(r.group_id ? [r.group_id] : [])])];
      const eids = parseIds(r.exclude_ids);
      const from = String(r.valid_from);
      const to = r.valid_to ? String(r.valid_to) : null;
      const state =
        r.status !== 'ACTIVE' ? 'OFF' : from > today ? 'SAP_AP_DUNG' : to && to < today ? 'HET_HAN' : 'DANG_AP_DUNG';
      return {
        ...r,
        tier_ids: tiers,
        state,
        products: pids.map((i) => pName.get(i)).filter(Boolean),
        groups: gids.map((i) => gName.get(i)).filter(Boolean),
        excludes: eids.map((i) => pName.get(i)).filter(Boolean),
      };
    }),
  );
});

const ctxOf = (c: Context<AppEnv>) => ({ requestId: c.get('requestId'), ip: clientIp(c.req.raw.headers) });

/** CEO thêm / bật tắt / xóa là áp dụng ngay; quản lý, lead sale, kế toán thì thành yêu cầu chờ CEO duyệt (services/priceChange.ts). */
priceAdjustmentRoutes.post('/', async (c) => {
  priceGate(c.get('auth')); // chặn sale trước khi kiểm dữ liệu
  const parsed = adjustmentSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    throw unprocessable('VALIDATION_FAILED', 'Giá điều chỉnh chưa hợp lệ', zodFieldErrors(parsed.error));
  }
  return ok(c, await submitPriceChange(c.env.DB, c.get('auth'), { kind: 'ADJ_CREATE', data: parsed.data }, ctxOf(c)));
});

/** Bật / tắt một điều chỉnh (tắt là về ngay giá gốc, không mất cấu hình). */
priceAdjustmentRoutes.post('/:id/toggle', async (c) => {
  const b = (await c.req.json().catch(() => null)) as { active?: unknown } | null;
  return ok(c, await submitPriceChange(c.env.DB, c.get('auth'), { kind: 'ADJ_TOGGLE', id: c.req.param('id'), active: b?.active !== false }, ctxOf(c)));
});

priceAdjustmentRoutes.post('/:id/delete', async (c) => {
  return ok(c, await submitPriceChange(c.env.DB, c.get('auth'), { kind: 'ADJ_DELETE', id: c.req.param('id') }, ctxOf(c)));
});
