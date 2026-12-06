-- Đợt 3 Kênh phân phối & Kênh OEM (chị Hoa duyệt bản mẫu 06/12/2026): khuyến mại và luồng chăm mỗi kênh riêng.
-- Chỉ thêm cột (mặc định 'pp' = Kênh phân phối, dữ liệu đang có giữ nguyên) và thêm 4 luồng chăm mẫu cho Kênh OEM.
ALTER TABLE kpp_promotions ADD COLUMN channel TEXT NOT NULL DEFAULT 'pp' CHECK (channel IN ('pp', 'oem'));
-- Khuyến mại Kênh OEM: rỗng = mọi khách OEM, có danh sách = chỉ những khách này.
ALTER TABLE kpp_promotions ADD COLUMN customer_ids TEXT NOT NULL DEFAULT '[]';
ALTER TABLE kpp_flows ADD COLUMN sales_channel TEXT NOT NULL DEFAULT 'pp' CHECK (sales_channel IN ('pp', 'oem'));

INSERT INTO kpp_flows (id, name, apply_on, steps_json, every_days, every_job, until_days, end_action, sort, sales_channel, updated_at) VALUES
 ('oem_moi', 'Khách tiềm năng OEM mới', 'LEAD_ASSIGNED',
  '[{"day":1,"job":"Gọi hỏi nhu cầu gia công: sản phẩm, số lượng, nhãn riêng","channel":"Gọi điện"},{"day":3,"job":"Gửi hồ sơ năng lực, quy trình gia công","channel":"Zalo"},{"day":7,"job":"Hẹn gửi mẫu thử","channel":"Gọi điện"}]',
  5, 'Nhắn Zalo hỏi tiến độ', 30, 'REPORT', 11, 'oem', '2026-12-07T00:00:00.000Z'),
 ('oem_bg', 'Khách OEM đã báo giá / gửi mẫu', 'QUOTED',
  '[{"day":1,"job":"Gửi báo giá gia công","channel":"Zalo"},{"day":5,"job":"Hỏi phản hồi báo giá, mẫu thử","channel":"Gọi điện"},{"day":10,"job":"Chốt số lượng, ngày cần hàng","channel":"Gọi điện"}]',
  5, 'Gọi hỏi phản hồi mẫu', 30, 'REPORT', 12, 'oem', '2026-12-07T00:00:00.000Z'),
 ('oem_late', 'Khách OEM quá hạn đặt lại', 'REORDER_LATE',
  '[{"day":1,"job":"Hỏi kế hoạch đơn tiếp theo để kịp sản xuất","channel":"Gọi điện"},{"day":7,"job":"Hỏi chất lượng lô hàng trước, ghi góp ý","channel":"Zalo"}]',
  10, 'Gọi hỏi kế hoạch đặt hàng', 60, 'REPORT', 13, 'oem', '2026-12-07T00:00:00.000Z'),
 ('oem_ngu', 'Kích lại khách OEM ngủ đông', 'DORMANT',
  '[{"day":1,"job":"Gọi hỏi lý do ngừng đặt","channel":"Gọi điện"},{"day":15,"job":"Gửi mẫu / ưu đãi đơn quay lại","channel":"Zalo"}]',
  30, 'Nhắn Zalo hỏi thăm', 120, 'STOP', 14, 'oem', '2026-12-07T00:00:00.000Z');
