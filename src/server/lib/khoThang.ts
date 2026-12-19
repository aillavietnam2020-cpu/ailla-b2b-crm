import { nowIso } from '@shared/datetime';
import { pack, unpack } from './pack';

/**
 * Kho lưu trữ theo tháng (chị Hoa 19/12/2026: dữ liệu web lưu năm này qua năm khác, không xóa).
 * Mỗi tháng một dòng hub_blobs key `<key>@YYYY-MM`; chỉ gộp thêm, không bao giờ xóa.
 * Khối đang dùng (key gốc) chỉ giữ các ngày gần đây để không vượt giới hạn ~2 MB một dòng của D1.
 */

/** Ngày `day` lùi `n` ngày (YYYY-MM-DD). */
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Gộp `add` vào ngăn tháng `key@month`: hàm merge nhận số cũ (hoặc {}) và trả số mới. */
export async function luuThang<T extends object>(db: D1Database, key: string, month: string, merge: (old: Partial<T>) => T) {
  const k = `${key}@${month}`;
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(k).first<{ data: string }>();
  let old: Partial<T> = {};
  try {
    old = row ? (JSON.parse(await unpack(row.data)) as Partial<T>) : {};
  } catch {
    // Ngăn tháng hỏng thì không ghi đè lên, để còn cứu lại bằng tay.
    throw new Error(`Kho tháng ${k} không đọc được`);
  }
  const at = nowIso();
  const data = { ...merge(old), at };
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 0, ?, NULL)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    )
    .bind(k, await pack(JSON.stringify(data)), at)
    .run();
}

/** Chuyển các ngày cũ hơn `keepFrom` của `days` sang kho tháng (gộp theo ngày, ngày đã có thì lấy số mới), rồi bỏ khỏi `days`. */
export async function chuyenNgayCuVaoKho(db: D1Database, key: string, days: Record<string, unknown>, keepFrom: string): Promise<number> {
  const byMonth: Record<string, Record<string, unknown>> = {};
  for (const [d, v] of Object.entries(days)) if (d < keepFrom) (byMonth[d.slice(0, 7)] ??= {})[d] = v;
  let moved = 0;
  for (const [m, md] of Object.entries(byMonth)) {
    await luuThang<{ days: Record<string, unknown> }>(db, key, m, (old) => ({ ...old, days: { ...(old.days ?? {}), ...md } }));
    for (const d of Object.keys(md)) {
      delete days[d];
      moved++;
    }
  }
  return moved;
}

/** Đọc các ngăn tháng `key@YYYY-MM` từ tháng của `tu` tới hết tháng `den` (YYYY-MM-DD), theo thứ tự tháng. */
export async function docKhoThang<T>(db: D1Database, key: string, tu: string, den: string): Promise<T[]> {
  if (!tu || !den || tu > den) return [];
  const r = await db
    .prepare('SELECT key, data FROM hub_blobs WHERE key >= ? AND key <= ? ORDER BY key')
    .bind(`${key}@${tu.slice(0, 7)}`, `${key}@${den.slice(0, 7)}`)
    .all<{ key: string; data: string }>();
  const out: T[] = [];
  for (const x of r.results ?? []) {
    if (!/@\d{4}-\d{2}$/.test(x.key)) continue;
    try {
      out.push(JSON.parse(await unpack(x.data)) as T);
    } catch {
      /* ngăn hỏng thì bỏ qua khi đọc */
    }
  }
  return out;
}

/** Thêm vào `days` các ngày lấy từ kho tháng (từ `tu`), chỉ những ngày `days` chưa có. Trả số ngày thêm. */
export async function themNgayTuKho(db: D1Database, key: string, days: Record<string, unknown>, tu: string): Promise<{ n: number; khos: Array<Record<string, unknown>> }> {
  const first = Object.keys(days).sort()[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tu) || (first && tu >= first)) return { n: 0, khos: [] };
  const khos = await docKhoThang<{ days?: Record<string, unknown> } & Record<string, unknown>>(db, key, tu, first ?? tu);
  let n = 0;
  for (const k of khos) for (const [d, v] of Object.entries(k.days ?? {})) if (d >= tu && !(d in days)) {
    days[d] = v;
    n++;
  }
  return { n, khos };
}
