-- Đồ dùng ↔ Tài sản & CCDC (chị Hoa duyệt demo 02/12/2026): một món một bản ghi.
-- HCNS giữ số lượng, nơi để, người giữ (dd_item, dd_move); Kế toán giữ giá trị, phân bổ (sổ Tài sản & CCDC, trỏ về dd_item).
-- kt: món thuộc sổ nào của Kế toán: 'TS' tài sản cố định | 'CC' công cụ dụng cụ | NULL (đồ tiêu hao, hàng mẫu: chỉ HCNS).
ALTER TABLE dd_item ADD COLUMN kt TEXT;
-- gia: giá 1 cái của lần mua / khai báo này (lấy từ phiếu chi, đơn mua), để Kế toán ghi tăng đúng giá trị.
ALTER TABLE dd_move ADD COLUMN gia INTEGER;
UPDATE dd_item SET kt = 'CC' WHERE loai IN ('tb', 'cc');
