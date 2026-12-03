-- Mã khách Kênh phân phối tự sinh KPP0001, KPP0002… (chị Hoa duyệt 03/12/2026).
-- Khách cũ đánh số theo ngày thêm vào; khách mới (tạo tay, import, Zalo…) tự lấy số tiếp theo qua trigger.
-- Số đã cấp không dùng lại, kể cả khi khách bị xóa.
ALTER TABLE customers ADD COLUMN code TEXT;

UPDATE customers SET code = 'KPP' || printf('%04d', (
  SELECT COUNT(*) FROM customers c2
  WHERE c2.created_at < customers.created_at
     OR (c2.created_at = customers.created_at AND c2.id <= customers.id)
));

CREATE UNIQUE INDEX ux_customers_code ON customers (code) WHERE code IS NOT NULL;

CREATE TRIGGER trg_customers_code AFTER INSERT ON customers
WHEN NEW.code IS NULL
BEGIN
  UPDATE customers SET code = 'KPP' || printf('%04d', (
    SELECT COALESCE(MAX(CAST(substr(code, 4) AS INTEGER)), 0) + 1 FROM customers WHERE code LIKE 'KPP%'
  )) WHERE id = NEW.id;
END;
