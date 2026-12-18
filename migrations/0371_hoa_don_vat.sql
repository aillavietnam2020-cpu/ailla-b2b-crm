-- Hóa đơn VAT (chị Hoa + Kế toán trưởng duyệt bản mẫu 18/12/2026): hóa đơn không gắn với đơn hàng / phiếu nhập nào,
-- chỉ ghi phần thuế. Bán ra: tiền thuế cộng công nợ khách. Mua vào: tiền thuế cộng công nợ phải trả nhà cung cấp.
-- Không đụng doanh thu, tiền hàng mua vào, tồn kho, giá vốn. Chỉ thêm cột, dữ liệu cũ giữ nguyên.
ALTER TABLE customer_other_charges ADD COLUMN kind TEXT NOT NULL DEFAULT 'KHAC';
ALTER TABLE customer_other_charges ADD COLUMN vat_base INTEGER;      -- tiền hàng ghi trên hóa đơn (chỉ để tính thuế)
ALTER TABLE customer_other_charges ADD COLUMN vat_rate REAL;
ALTER TABLE customer_other_charges ADD COLUMN misa_ok INTEGER NOT NULL DEFAULT 0;
ALTER TABLE po_invoices ADD COLUMN vat_base INTEGER;
ALTER TABLE po_invoices ADD COLUMN vat_rate REAL;
ALTER TABLE po_invoices ADD COLUMN misa_ok INTEGER NOT NULL DEFAULT 0;
