import { describe, expect, it } from 'vitest';
import { fetchShippedLines, type FetchFn } from '../../src/server/services/poscake';

// Giờ Pancake là UTC: 02:26Z = 9h26 (lúc kéo đơn cũ về), 03:17Z = 10h17 (đơn gửi thật).
const order = (id: string, status: number, at: string) => ({
  id,
  status_history: [{ status: 0, updated_at: '2026-12-14T02:26:00' }, { status, updated_at: at }],
  items: [{ quantity: 1, variation_info: { name: 'TL - Tẩy lồng' } }],
});
const fake: FetchFn = async () => ({
  ok: true,
  status: 200,
  text: async () => JSON.stringify({ data: [order('cu', 3, '2026-12-14T02:26:00'), order('moi', 2, '2026-12-14T03:17:00')] }),
});
const ids = async (store: string) =>
  (await fetchShippedLines(fake, 'TIKTOK', store, 'k', '2026-12-14', {})).lines.map((l) => l.order_id).sort();

describe('đơn cũ kéo bù của shop Aibio', () => {
  it('không trừ kho đơn cũ, vẫn trừ đơn gửi thật trong ngày', async () => {
    expect(await ids('860062136')).toEqual(['moi']);
  });
  it('cửa hàng khác không bị ảnh hưởng', async () => {
    expect(await ids('111')).toEqual(['cu', 'moi']);
  });
});
