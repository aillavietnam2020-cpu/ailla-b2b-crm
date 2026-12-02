-- Tính doanh số vào tháng (chị Hoa duyệt demo 02/12/2026): đơn NPP đặt cho tháng sau, hoặc đơn tháng này công ty làm không kịp
-- sang tháng sau mới lên đơn. Quản lý / CEO chọn tháng (liền trước hoặc liền sau tháng đặt) kèm lý do.
-- Chỉ dùng cho thưởng NPP và doanh số sale. Doanh thu vẫn tính theo ngày hàng đi (lib/b2bShip.ts). NULL = tháng đặt đơn.
ALTER TABLE orders ADD COLUMN sales_month TEXT;
ALTER TABLE orders ADD COLUMN sales_month_note TEXT;
