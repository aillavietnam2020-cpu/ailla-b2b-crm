-- Tuyển dụng (Hành chính – Nhân sự › Tuyển dụng). CEO duyệt demo 12/12/2026.
-- Kế hoạch theo vị trí, ứng viên (hồ sơ, phỏng vấn, thử việc, onboarding, đánh giá), mẫu onboarding.
-- Phần lồng nhiều tầng (lịch phỏng vấn, phiếu chấm, onboarding...) để dạng JSON trong cột chữ.

CREATE TABLE IF NOT EXISTS td_vitri (
  id TEXT PRIMARY KEY,
  th TEXT NOT NULL,                 -- tháng tuyển YYYY-MM
  ten TEXT NOT NULL,
  pb TEXT NOT NULL DEFAULT '',      -- phòng ban (tên)
  can_sl INTEGER NOT NULL DEFAULT 1,
  han TEXT,                         -- đi làm trước (YYYY-MM-DD)
  thu_nhap TEXT NOT NULL DEFAULT '',
  bh TEXT NOT NULL DEFAULT '',      -- đóng bảo hiểm: Có / Không
  ngan_sach REAL NOT NULL DEFAULT 0, -- ngân sách đăng tin (triệu)
  phu_trach TEXT NOT NULL DEFAULT '', -- người phụ trách tuyển dụng (vai trò hoặc tên)
  tt INTEGER NOT NULL DEFAULT 0,    -- 0 Chưa mở, 1 Đang tuyển, 2 Tạm dừng, 3 Đủ người
  jd_tt TEXT NOT NULL DEFAULT 'Chưa có',
  jd TEXT NOT NULL DEFAULT '',
  jd_link TEXT NOT NULL DEFAULT '',
  bai TEXT NOT NULL DEFAULT '[]',   -- bài đăng: [{kenh,tieu_de,link,chi_phi,tt,ngay}]
  ob_rieng TEXT NOT NULL DEFAULT '[]', -- tài liệu onboarding riêng vị trí
  kpi TEXT NOT NULL DEFAULT '[]',   -- chỉ tiêu thử việc riêng vị trí
  ghi TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS td_ungvien (
  id TEXT PRIMARY KEY,
  vitri_id TEXT NOT NULL,
  ten TEXT NOT NULL,
  sdt TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  nguon TEXT NOT NULL DEFAULT '',
  nop TEXT NOT NULL,                -- ngày nộp CV YYYY-MM-DD
  buoc TEXT NOT NULL DEFAULT 'cv',  -- cv loc hen pv offer nhan tv qua loai
  cv_link TEXT NOT NULL DEFAULT '',
  cv_text TEXT NOT NULL DEFAULT '', -- nội dung / tóm tắt CV dán vào để AI chấm
  diem INTEGER,
  diem_ct TEXT NOT NULL DEFAULT '', -- điểm sàng lọc từng tiêu chí (JSON)
  ghi TEXT NOT NULL DEFAULT '',
  pv TEXT NOT NULL DEFAULT '',      -- lịch phỏng vấn (JSON)
  cau_hoi TEXT NOT NULL DEFAULT '', -- câu hỏi soạn trước (JSON)
  pv_cham TEXT NOT NULL DEFAULT '', -- phiếu chấm phỏng vấn (JSON)
  tv TEXT NOT NULL DEFAULT '',      -- thử việc (JSON)
  ob TEXT NOT NULL DEFAULT '',      -- onboarding {h:{},n:{},log:[]} (JSON)
  dg TEXT NOT NULL DEFAULT '',      -- đánh giá giữa kỳ / đầu ra (JSON)
  lich_su TEXT NOT NULL DEFAULT '[]',
  user_id TEXT,                     -- tài khoản web khi đã đi làm
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_td_uv_vitri ON td_ungvien (vitri_id);
CREATE INDEX IF NOT EXISTS idx_td_uv_buoc ON td_ungvien (buoc);
CREATE INDEX IF NOT EXISTS idx_td_uv_user ON td_ungvien (user_id);

CREATE TABLE IF NOT EXISTS td_cfg (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

-- Kế hoạch tuyển dụng AILLA 12/2026 – 05/2027 (bản 2, lập 09/12/2026). HCNS sửa tiếp trên web.
INSERT OR IGNORE INTO td_vitri (id, th, ten, pb, can_sl, han, thu_nhap, bh, ghi, created_at, updated_at) VALUES
 ('td-g1-hcns', '2026-12', 'Senior HCNS (phụ trách tuyển dụng)', 'Hành chính – Nhân sự', 1, '2027-01-04', '15 triệu', 'Có', 'Giai đoạn 1', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g1-b2b', '2026-12', 'Sale B2B', 'Kinh doanh', 4, '2027-01-04', '9,7 triệu + hoa hồng 2%', 'Có', 'Giai đoạn 1 · cần 2 – 4 người', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g1-tts', '2026-12', 'TTS tuyển dụng online/offline', 'Hành chính – Nhân sự', 2, '2027-01-04', '7 triệu', 'Không', 'Giai đoạn 1', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g1-kho', '2026-12', 'Công nhân kho, sản xuất', 'Sản xuất & kho', 2, '2027-01-04', '13 triệu', 'Có', 'Giai đoạn 1', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g1-b2c', '2026-12', 'Lead Sale B2C và CSKH', 'Sale B2C & CSKH', 1, '2027-01-04', '13 triệu (khung 9 – 17)', 'Có', 'Giai đoạn 1', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g1-san', '2026-12', 'Vận hành sàn (kết hợp AI agent)', 'Vận hành sàn', 1, '2027-01-04', '10 triệu', 'Có', 'Giai đoạn 1', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-tpkd', '2026-12', 'Trưởng phòng Kinh doanh (kiêm lead B2B)', 'Kinh doanh', 1, '2027-03-31', '18 – 20 triệu giai đoạn đầu', 'Có', 'Giai đoạn 2 · đăng tin trong 12/2026', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-tpmk', '2026-12', 'Trưởng phòng Marketing', 'Marketing', 1, '2027-03-31', '18 – 20 triệu giai đoạn đầu', 'Có', 'Giai đoạn 2 · đăng tin trong 12/2026', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-digi', '2027-01', 'Lead Digital Marketing', 'Marketing', 1, '2027-03-31', '12 triệu (khung 9 – 15)', 'Có', 'Giai đoạn 2', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-sgc', '2027-01', 'Sale gia công', 'Kinh doanh', 1, '2027-03-31', '9,1 triệu', 'Có', 'Giai đoạn 2', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-book', '2027-01', 'Booking (1 TTS, 1 CTV)', 'Marketing', 2, '2027-03-31', '3 triệu', 'Không', 'Giai đoạn 2', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-ktk', '2027-01', 'Kế toán kho', 'Kế toán', 1, '2027-03-31', '11 triệu (khung 10 – 12)', 'Có', 'Giai đoạn 2', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-tele', '2027-01', 'CSKH telesale chăm khách cũ (theo giờ)', 'Sale B2C & CSKH', 2, '2027-03-31', '5 triệu, gồm thưởng upsell', 'Không', 'Giai đoạn 2', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g2-tts3', '2027-01', 'TTS tuyển dụng thứ 3 (chỉ tuyển nếu cần)', 'Hành chính – Nhân sự', 1, '2027-03-31', 'Chốt khi mở tuyển', 'Không', 'Giai đoạn 2', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g3-cnsx', '2027-03', 'Công nhân sản xuất, kho vận', 'Sản xuất & kho', 3, '2027-05-31', '9,5 triệu', 'Có', 'Giai đoạn 3', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z'),
 ('td-g3-cskh', '2027-03', 'CSKH', 'Sale B2C & CSKH', 2, '2027-05-31', '4,2 triệu', 'Không', 'Giai đoạn 3 · chỉ tuyển khi quy trình CSKH chạy ổn', '2026-12-12T00:00:00Z', '2026-12-12T00:00:00Z');
-- Giai đoạn 1 đã đăng tin từ 10/12/2026.
UPDATE td_vitri SET tt = 1 WHERE id LIKE 'td-g1-%' AND tt = 0;
