-- Chương trình khuyến mại Kênh phân phối (chị Hoa duyệt bản mẫu 06/12/2026).
-- Kiểu: QTY (giảm theo số lượng), ORDER_VALUE (giảm theo giá trị đơn), GIFT (mua tặng quà), SAME_PRICE (đồng giá), VOUCHER (mã giảm giá).
-- config_json giữ điều kiện riêng từng kiểu. tier_ids rỗng = mọi cấp khách.
-- Đơn áp chương trình ghi id chương trình vào orders.promotion_code (cột có sẵn từ 0003), không đổi cách tính tiền đơn.
CREATE TABLE kpp_promotions (
  id                 TEXT PRIMARY KEY,
  name               TEXT NOT NULL,
  kind               TEXT NOT NULL CHECK (kind IN ('QTY', 'ORDER_VALUE', 'GIFT', 'SAME_PRICE', 'VOUCHER')),
  config_json        TEXT NOT NULL DEFAULT '{}',
  tier_ids           TEXT NOT NULL DEFAULT '[]',
  valid_from         TEXT NOT NULL,
  valid_to           TEXT NOT NULL,
  per_customer_limit INTEGER,
  gift_budget        INTEGER,
  status             TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'OFF')),
  created_by         TEXT REFERENCES users (id),
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  deleted_at         TEXT
);
CREATE INDEX ix_kpp_promotions_time ON kpp_promotions (status, valid_from, valid_to);
