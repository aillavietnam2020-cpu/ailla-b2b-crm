import { Hono, type Context } from 'hono';
import type { AppEnv } from '../env';
import { ok, unprocessable } from '../lib/http';
import { vnDate } from '@shared/datetime';
import {
  customerPriceImportSchema,
  customerPriceSetSchema,
  zodFieldErrors,
} from '@shared/schemas';
import { requirePermission } from '../middleware/rbac';
import { priceGate, submitPriceChange } from '../services/priceChange';
import { clientIp } from '../lib/audit';
import {
  getCustomerForPrices,
  importCustomerPrices,
  listCustomPriceCustomers,
  listCustomerPrices,
} from '../services/customerPrices';

/**
 * Bảng giá riêng từng khách gia công.
 * Xem: ai cũng xem được bảng giá của khách trong phạm vi mình (nhân viên chỉ khách của mình).
 * Sửa/tải lên: CEO áp ngay; quản lý, lead sale, kế toán gửi CEO duyệt.
 */
export const customerPriceRoutes = new Hono<AppEnv>();
const ctxOf = (c: Context<AppEnv>) => ({ requestId: c.get('requestId'), ip: clientIp(c.req.raw.headers) });

/** Danh sách khách đang dùng bảng giá riêng (cho trang quản trị). */
customerPriceRoutes.get('/', requirePermission('price.propose', 'price.approve'), async (c) => {
  const onDate = c.req.query('date') ?? vnDate();
  return ok(c, await listCustomPriceCustomers(c.env.DB, onDate));
});

customerPriceRoutes.get('/:customerId', async (c) => {
  const auth = c.get('auth');
  const customer = await getCustomerForPrices(c.env.DB, auth, c.req.param('customerId'));
  const onDate = c.req.query('date') ?? vnDate();
  const items = await listCustomerPrices(c.env.DB, customer.id, onDate, c.req.query('q') ?? undefined);
  return ok(c, items, { price_mode: customer.price_mode, customer_name: customer.name, date: onDate });
});

/** Sửa / tải lên: CEO áp ngay; quản lý, lead sale, kế toán gửi CEO duyệt (services/priceChange.ts, chị Hoa 03/12). Xem trước file (dry_run) ai được sửa cũng chạy được. */
customerPriceRoutes.put('/:customerId/item', async (c) => {
  priceGate(c.get('auth')); // chặn sale trước khi kiểm dữ liệu
  const parsed = customerPriceSetSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    throw unprocessable('VALIDATION_FAILED', 'Dữ liệu chưa hợp lệ', zodFieldErrors(parsed.error));
  }
  const ch = { kind: 'CUST_PRICE_ITEM' as const, customer_id: c.req.param('customerId'), data: parsed.data };
  return ok(c, await submitPriceChange(c.env.DB, c.get('auth'), ch, ctxOf(c)));
});

customerPriceRoutes.post('/:customerId/import', async (c) => {
  priceGate(c.get('auth')); // chặn sale trước khi kiểm dữ liệu
  const auth = c.get('auth');
  const parsed = customerPriceImportSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    throw unprocessable('VALIDATION_FAILED', 'File chưa hợp lệ', zodFieldErrors(parsed.error));
  }
  if (parsed.data.dry_run === true) {
    return ok(c, await importCustomerPrices(c.env.DB, auth, c.req.param('customerId'), parsed.data, ctxOf(c)));
  }
  const ch = { kind: 'CUST_PRICE_IMPORT' as const, customer_id: c.req.param('customerId'), data: parsed.data };
  return ok(c, await submitPriceChange(c.env.DB, auth, ch, ctxOf(c)));
});
