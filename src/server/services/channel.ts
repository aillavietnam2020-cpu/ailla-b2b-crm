/**
 * Kênh của khách (chị Hoa 06/12): Kênh OEM = khách chỉ dùng bảng giá riêng, không có cấp giá;
 * còn lại là Kênh phân phối. Câu điều kiện dùng bí danh bảng khách là `c`.
 */
export const OEM_CUSTOMER = "(c.price_mode = 'CUSTOM' AND c.tier_id IS NULL)";
export const KPP_CUSTOMER = `NOT ${OEM_CUSTOMER}`;
export type Channel = 'all' | 'pp' | 'oem';
export const channelSql = (ch: Channel) => (ch === 'oem' ? OEM_CUSTOMER : ch === 'all' ? '1 = 1' : KPP_CUSTOMER);
/** Ô ?channel= của danh sách: pp (hoặc kpp cũ) = Kênh phân phối, oem = Kênh OEM, còn lại = cả hai kênh. */
export const parseChannel = (v?: string | null): Channel =>
  v === 'oem' ? 'oem' : v === 'pp' || v === 'kpp' ? 'pp' : 'all';
