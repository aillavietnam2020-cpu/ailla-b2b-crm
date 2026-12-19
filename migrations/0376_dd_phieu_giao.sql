-- Phiếu hàng mẫu / đề nghị mua / mượn đồ (chị Hoa duyệt demo 19/12/2026). Chỉ thêm cột, không đụng dữ liệu cũ.
-- Đề nghị mua từ ngưỡng chi CEO duyệt (mặc định 5 triệu): thêm bước CEO duyệt trên phiếu, sau Quản lý mua hàng.
--   Bảng không có trạng thái riêng: chờ CEO = st 'ql' đã có ql_at mà chưa có ceo_at.
ALTER TABLE dd_mua ADD COLUMN ceo_by TEXT;
ALTER TABLE dd_mua ADD COLUMN ceo_name TEXT;
ALTER TABLE dd_mua ADD COLUMN ceo_at TEXT;
-- Sau khi xong, HCNS giao cho người dùng; người dùng bấm "Đã nhận".
--   giao_ref = mã phiếu lấy đồ (dd_lay) hoặc 'TB:' + mã máy (dd_tb, cách nhau dấu phẩy) khi máy có mã riêng, dán tem.
ALTER TABLE dd_mua ADD COLUMN giao_ref TEXT;
ALTER TABLE dd_mau ADD COLUMN giao_ref TEXT;
