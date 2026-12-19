-- Kho lưu trữ dòng bị bớt khỏi dữ liệu chung của web (chị Hoa 19/12/2026: không xóa dữ liệu).
-- Mỗi dòng bị cắt khỏi danh sách (nhật ký, thông báo, chat, thẻ việc, chi phí...) được cất nguyên bản ở đây, chỉ thêm, không xóa.
CREATE TABLE IF NOT EXISTS kho_hub (
  path TEXT NOT NULL,
  fp   TEXT NOT NULL,
  at   TEXT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (path, fp)
);
