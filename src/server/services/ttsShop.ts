import { badRequest } from '../lib/http';
import { TTS_GOC, loadShops } from './bcFiles';

/**
 * TikTok nhiều shop (chị Hoa 08/12/2026). Bảng tts_month / tts_day / tts_range giữ nguyên khoá cũ cho shop đầu tiên
 * (Ailla Việt Nam Store, toàn bộ số cũ là của shop này); shop khác ghi thêm hậu tố "~<mã shop>" vào khoá
 * (ky "2026-12~donnhalade", src "km~donnhalade", kind "koc~donnhalade"). Ai gọi không kèm shop thì vẫn chỉ thấy shop đầu như trước.
 */
export { TTS_GOC };
export const ttsKey = (base: string, shop: string) => (shop && shop !== TTS_GOC ? `${base}~${shop}` : base);
export function ttsSplit(key: string): { base: string; shop: string } {
  const i = key.indexOf('~');
  return i < 0 ? { base: key, shop: TTS_GOC } : { base: key.slice(0, i), shop: key.slice(i + 1) };
}
/** Shop TikTok gửi lên: trống = shop đầu; phải có trong Quản lý shop. */
export async function ttsShopOf(db: D1Database, v: unknown): Promise<string> {
  const s = String(v ?? '').trim();
  if (!s || s === TTS_GOC) return TTS_GOC;
  const ok = (await loadShops(db)).some((x) => x.kenh === 'tts' && x.id === s);
  if (!ok) throw badRequest('BAD_SHOP', 'Shop TikTok chưa có trong Quản lý shop');
  return s;
}
