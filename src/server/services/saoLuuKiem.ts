import { nowIso } from '@shared/datetime';
import type { Env } from '../env';
import { bellTo } from '../lib/hubBell';
import { pack, unpack } from '../lib/pack';

/**
 * Sao lưu cả web hằng tuần lên Drive (chị Hoa duyệt 19/12/2026). VPS (/usr/local/bin/sao-luu-web) báo kết quả từng lần
 * qua /api/backup/ket-qua; danh sách giữ hết ở hub_blobs 'sao_luu_web'. Ailla Center nhắn Telegram; web tự chuông CEO
 * khi quá 8 ngày không có lần nào xong (phòng khi chính VPS chết, không ai nhắn).
 */
export const SAO_LUU_KEY = 'sao_luu_web';
export type KetQua = { at: string; ok: boolean; file?: string; bytes?: number; tables?: number; rows?: number; link?: string; loi?: string };

export async function docSaoLuu(db: D1Database): Promise<KetQua[]> {
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(SAO_LUU_KEY).first<{ data: string }>();
  return row ? (JSON.parse(await unpack(row.data)) as KetQua[]) : [];
}

export async function ghiSaoLuu(db: D1Database, b: Partial<KetQua>): Promise<KetQua> {
  const kq: KetQua = {
    at: nowIso(),
    ok: b.ok === true,
    file: String(b.file ?? '').slice(0, 200),
    bytes: Number(b.bytes) || 0,
    tables: Number(b.tables) || 0,
    rows: Number(b.rows) || 0,
    link: String(b.link ?? '').slice(0, 300),
    loi: String(b.loi ?? '').slice(0, 500),
  };
  const list = [...(await docSaoLuu(db)), kq];
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?1, ?2, 1, ?3, NULL)
       ON CONFLICT (key) DO UPDATE SET data = excluded.data, admin_only = 1, updated_at = excluded.updated_at, updated_by = NULL`,
    )
    .bind(SAO_LUU_KEY, await pack(JSON.stringify(list)), kq.at)
    .run();
  return kq;
}

/** Cron: 9 giờ sáng giờ VN mỗi ngày; quá 8 ngày chưa có lần nào xong thì chuông báo CEO trên web. */
export async function cronKiemSaoLuu(env: Env, now: number): Promise<string | null> {
  const t = new Date(now);
  if (t.getUTCHours() !== 2 || t.getUTCMinutes() >= 15) return null;
  const last = [...(await docSaoLuu(env.DB))].reverse().find((x) => x.ok);
  const days = last ? (now - Date.parse(last.at)) / 864e5 : Infinity;
  if (days <= 8) return null;
  const ceo = await env.DB.prepare("SELECT id FROM users WHERE role = 'CEO' AND kind = 'HUMAN' AND status = 'ACTIVE' AND deleted_at IS NULL").all<{ id: string }>();
  const text = last
    ? `⚠️ Sao lưu cả web lên Drive đã ${Math.floor(days)} ngày chưa chạy được (lần xong gần nhất ${last.at.slice(0, 10)}). Xem trang Kho lưu trữ.`
    : '⚠️ Sao lưu cả web lên Drive chưa có lần nào xong. Xem trang Kho lưu trữ.';
  const n = await bellTo(env.DB, (ceo.results ?? []).map((x) => x.id), text, 'kho_luu_tru');
  return `bao ${n}`;
}
