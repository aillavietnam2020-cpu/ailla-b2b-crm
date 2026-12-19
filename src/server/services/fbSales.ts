import { loadSource, openKey, API, type FetchFn } from './poscake';
import { pack, unpack } from '../lib/pack';

/**
 * Số bán hàng kênh Facebook theo người xử lý đơn, lấy thẳng từ Pancake (analytics/sale) bằng mã API đã nối cho kênh FACEBOOK.
 * Cùng cách tính với lệnh ads-fb.py trên máy chủ: đơn tạo, doanh số, giao xong, hoàn, hủy theo ngày giờ Việt Nam.
 */
const VN_MS = 7 * 3_600_000;
const FIELDS = [
  'net_revenue',
  'total_order_count',
  'delivered_count',
  'delivered_revenue',
  'returned_revenue',
  'returned_order_count',
  'canceled_order_count',
];

export function dayBoundsIso(day: string): { since: string; until: string } {
  const start = Date.parse(`${day}T00:00:00Z`) - VN_MS;
  const iso = (t: number) => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return { since: iso(start), until: iso(start + 86_400_000 - 1000) };
}

async function openFacebook(db: D1Database, secret: string | undefined): Promise<{ shop: string; key: string }> {
  const src = await loadSource(db, 'FACEBOOK');
  if (!src) throw new Error('Chưa nối Pancake cho kênh Facebook');
  return { shop: src.shop_id, key: await openKey(src.api_key, secret) };
}

function saleUrl(shop: string, key: string, day: string, dims: string[], extra: Record<string, string>): string {
  const { since, until } = dayBoundsIso(day);
  const p = new URLSearchParams({ api_key: key, since, until, success_status: '1', success_record: 'updated_at', returned_record: 'success_record', ...extra });
  for (const f of FIELDS) p.append('select_fields[]', f);
  for (const d of dims) p.append('split_by[]', d);
  return `${API}/shops/${encodeURIComponent(shop)}/analytics/sale?${p.toString()}`;
}

/** Chẩn đoán (CEO): thử vài kiểu "loại người" để biết Pancake chia số theo người bán hàng bằng tên nào. */
export async function probeSaleSplit(db: D1Database, secret: string | undefined, day: string, fetchFn: FetchFn) {
  const { shop, key } = await openFacebook(db, secret);
  const out: Array<{ user_type: string; ok: boolean; status: number; rows: number; sample: unknown[]; error?: string }> = [];
  for (const ut of ['sale', 'seller', 'assigning_seller', 'assigning_care', 'care', 'creator', 'marketer']) {
    try {
      const res = await fetchFn(saleUrl(shop, key, day, ['User.id'], { user_type: ut }));
      const text = await res.text();
      let rows: unknown[] = [];
      try {
        rows = (JSON.parse(text) as { data?: unknown[] }).data ?? [];
      } catch {
        /* không phải JSON */
      }
      out.push({ user_type: ut, ok: res.ok, status: res.status, rows: rows.length, sample: rows.slice(0, 3), error: res.ok ? undefined : text.slice(0, 160) });
    } catch (e) {
      out.push({ user_type: ut, ok: false, status: 0, rows: 0, sample: [], error: e instanceof Error ? e.message : 'lỗi' });
    }
  }
  let users: unknown[] = [];
  try {
    const r = await fetchFn(`${API}/shops/${encodeURIComponent(shop)}/users?api_key=${encodeURIComponent(key)}`);
    const j = JSON.parse(await r.text()) as { data?: Array<Record<string, unknown>> };
    users = (j.data ?? []).slice(0, 40).map((u) => ({ keys: Object.keys(u).slice(0, 12), name: u.name ?? (u.user as { name?: string } | undefined)?.name, id: u.id ?? (u.user as { id?: string } | undefined)?.id }));
  } catch {
    /* bỏ qua */
  }
  return { day, shop, results: out, users };
}

/* ------------------------------------------------------------------ kéo thật: số theo người, theo ngày */
export interface SaleRow {
  u: string; // mã người xử lý đơn trên Pancake ('' = chưa gán)
  tao: number;
  huy: number;
  hoan: number;
  giao: number;
  dt: number;
  dtGiao: number;
  hoanDt: number;
}
export interface FbSaleBlob {
  at: string;
  names: Record<string, string>;
  days: Record<string, SaleRow[]>;
  /** Đơn xác nhận trong ngày (theo ngày xác nhận) và doanh thu của chính các đơn đó, cả kênh. */
  xn?: Record<string, { don: number; dt: number }>;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

async function userNames(shop: string, key: string, fetchFn: FetchFn): Promise<Record<string, string>> {
  const names: Record<string, string> = {};
  try {
    const r = await fetchFn(`${API}/shops/${encodeURIComponent(shop)}/users?api_key=${encodeURIComponent(key)}`);
    const j = JSON.parse(await r.text()) as { data?: Array<Record<string, unknown>> };
    for (const u of j.data ?? []) {
      const inner = (u.user ?? {}) as Record<string, unknown>;
      const name = String(u.name ?? inner.name ?? '').trim();
      if (!name) continue;
      for (const v of [...Object.values(u), ...Object.values(inner)]) if (typeof v === 'string' && v.length === 36) names[v] = name;
    }
  } catch {
    /* không lấy được tên thì hiện theo mã */
  }
  return names;
}

export async function loadFbSaleBlob(db: D1Database): Promise<FbSaleBlob> {
  const row = await db.prepare("SELECT data FROM hub_blobs WHERE key = 'fb_sale_days'").first<{ data: string }>();
  if (!row) return { at: '', names: {}, days: {} };
  return JSON.parse(await unpack(row.data)) as FbSaleBlob;
}

/** Kéo số bán hàng Facebook theo người xử lý đơn cho các ngày, gộp vào blob fb_sale_days (giữ các ngày cũ). */
export async function syncFbSaleDays(
  db: D1Database,
  secret: string | undefined,
  days: string[],
  fetchFn: FetchFn,
): Promise<Array<{ day: string; ok: boolean; note: string }>> {
  const { shop, key } = await openFacebook(db, secret);
  const blob = await loadFbSaleBlob(db);
  const names = await userNames(shop, key, fetchFn);
  const out: Array<{ day: string; ok: boolean; note: string }> = [];
  for (const day of days) {
    try {
      const res = await fetchFn(saleUrl(shop, key, day, ['User.id'], { user_type: 'sale', success_record: 'inserted_at' }));
      if (!res.ok) throw new Error(`Pancake trả lỗi ${res.status}`);
      const json = JSON.parse(await res.text()) as { data?: Array<Record<string, unknown>> };
      const rows: SaleRow[] = (json.data ?? []).map((r) => {
        const x = (r.result ?? {}) as Record<string, unknown>;
        return {
          u: r['User.id'] ? String(r['User.id']) : '',
          tao: num(x.total_order_count),
          huy: num(x.canceled_order_count),
          hoan: num(x.returned_order_count),
          giao: num(x.delivered_count),
          dt: num(x.net_revenue),
          dtGiao: num(x.delivered_revenue),
          hoanDt: num(x.returned_revenue),
        };
      });
      // Pancake trả rỗng mà ngày này đã có số: giữ số cũ (chị Hoa 19/12/2026, không để một lần lỗi xóa số).
      if (!rows.length && (blob.days[day]?.length ?? 0) > 0) {
        out.push({ day, ok: false, note: 'Pancake trả rỗng, giữ số cũ' });
        continue;
      }
      blob.days[day] = rows;
      // Đơn xác nhận trong ngày: lỗi ở đây không làm mất số theo người ở trên.
      try {
        const url = saleUrl(shop, key, day, ['User.id'], { user_type: 'sale' });
        const r2 = await fetchFn(`${url}&${new URLSearchParams([['select_fields[]', 'success_order_count']]).toString()}`);
        if (r2.ok) {
          const j = JSON.parse(await r2.text()) as { data?: Array<{ result?: Record<string, unknown> }> };
          const list = j.data ?? [];
          if (list.some((x) => x.result?.success_order_count != null)) {
            (blob.xn ??= {})[day] = { don: list.reduce((s, x) => s + num(x.result?.success_order_count), 0), dt: list.reduce((s, x) => s + num(x.result?.net_revenue), 0) };
          }
        }
      } catch {
        /* giữ số cũ của ngày này */
      }
      out.push({ day, ok: true, note: `${rows.length} người, ${rows.reduce((s, r) => s + r.tao, 0)} đơn` });
    } catch (e) {
      out.push({ day, ok: false, note: e instanceof Error ? e.message : 'lỗi' });
    }
  }
  blob.names = { ...blob.names, ...names };
  blob.at = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES ('fb_sale_days', ?, 0, ?, NULL)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 0, updated_at = excluded.updated_at, updated_by = NULL`,
    )
    .bind(await pack(JSON.stringify(blob)), blob.at)
    .run();
  return out;
}

/** Chẩn đoán (CEO): thử thêm tham số cho analytics/sale để biết Pancake có tính theo ngày tạo đơn không. */
export async function probeSaleExtra(db: D1Database, secret: string | undefined, day: string, extra: Record<string, string>, fetchFn: FetchFn) {
  const { shop, key } = await openFacebook(db, secret);
  const res = await fetchFn(saleUrl(shop, key, day, ['User.id'], { user_type: 'sale', ...extra }));
  const text = await res.text();
  let rows: unknown[] = [];
  try {
    rows = (JSON.parse(text) as { data?: unknown[] }).data ?? [];
  } catch {
    /* không phải JSON */
  }
  return { day, extra, status: res.status, rows: rows.length, data: rows.map((r) => {
    const x = ((r as Record<string, unknown>).result ?? {}) as Record<string, unknown>;
    return { u: String((r as Record<string, unknown>)['User.id'] ?? ''), total: x.total_order_count, order_count: x.order_count, canceled: x.canceled_order_count, returned: x.returned_order_count, delivered: x.delivered_count, net: x.net_revenue, delivered_rev: x.delivered_revenue, returned_rev: x.returned_revenue };
  }), error: res.ok ? undefined : text.slice(0, 200) };
}

/**
 * Đối chiếu (CEO, kế toán): tổng số bán hàng Facebook cả khoảng ngày theo hai mốc của Pancake —
 * "inserted" = theo ngày tạo đơn (web đang dùng), "updated" = theo ngày đơn đổi trạng thái (giao xong / hoàn trong khoảng).
 */
export async function fbSaleTotals(db: D1Database, secret: string | undefined, from: string, to: string, mode: 'inserted' | 'updated', fetchFn: FetchFn) {
  const { shop, key } = await openFacebook(db, secret);
  const { since } = dayBoundsIso(from);
  const { until } = dayBoundsIso(to);
  const p = new URLSearchParams({ api_key: key, since, until, success_status: '1', success_record: mode === 'inserted' ? 'inserted_at' : 'updated_at', returned_record: 'success_record' });
  for (const f of FIELDS) p.append('select_fields[]', f);
  const res = await fetchFn(`${API}/shops/${encodeURIComponent(shop)}/analytics/sale?${p.toString()}`);
  const text = await res.text();
  if (!res.ok) throw new Error(`Pancake trả lỗi ${res.status}: ${text.slice(0, 120)}`);
  const j = JSON.parse(text) as { data?: Array<Record<string, unknown>> };
  const sum: Record<string, number> = {};
  for (const r of j.data ?? []) {
    const x = (r.result ?? r) as Record<string, unknown>;
    for (const f of FIELDS) sum[f] = (sum[f] ?? 0) + (Number(x[f]) || 0);
  }
  return { from, to, mode, rows: (j.data ?? []).length, sum };
}
