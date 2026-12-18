-- Zalo: Kho ảnh, video mẫu (CEO duyệt bản xem thử 18/12/2026). Tải lên một lần, gửi cho khách nhiều lần.
-- Thư mục do Lead CSKH / CEO đặt; ai dùng Zalo trên web cũng tải lên được; người tải lên hoặc Lead / CEO xóa.

CREATE TABLE IF NOT EXISTS zalo_kho_folders (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  sort         INTEGER NOT NULL DEFAULT 0,
  updated_at   TEXT NOT NULL
);
INSERT OR IGNORE INTO zalo_kho_folders (id, name, sort, updated_at) VALUES
  ('sp', 'Ảnh sản phẩm', 1, '2026-12-18T00:00:00Z'),
  ('hd', 'Video hướng dẫn dùng', 2, '2026-12-18T00:00:00Z'),
  ('gia', 'Bảng giá, khuyến mãi', 3, '2026-12-18T00:00:00Z'),
  ('fb', 'Feedback khách', 4, '2026-12-18T00:00:00Z'),
  ('ct', 'Chứng nhận, kiểm định', 5, '2026-12-18T00:00:00Z');

-- Một ảnh / video trong kho. Phần 0 ở data, phần 1.. ở zalo_kho_parts (mỗi phần tối đa ~1,9 MB). ready = đã đủ phần.
CREATE TABLE IF NOT EXISTS zalo_kho (
  id           TEXT PRIMARY KEY,
  folder_id    TEXT NOT NULL DEFAULT '',
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL,              -- image | video
  mime         TEXT NOT NULL,
  size         INTEGER NOT NULL,
  parts        INTEGER NOT NULL DEFAULT 1,
  ready        INTEGER NOT NULL DEFAULT 0,
  data         BLOB,
  thumb        BLOB,                       -- ảnh nhỏ JPEG để xem trong kho (và ảnh đầu video gửi Zalo)
  duration     INTEGER NOT NULL DEFAULT 0, -- ms
  width        INTEGER NOT NULL DEFAULT 0,
  height       INTEGER NOT NULL DEFAULT 0,
  created_by   TEXT,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_zalo_kho_folder ON zalo_kho (folder_id, created_at);
CREATE TABLE IF NOT EXISTS zalo_kho_parts (
  item_id      TEXT NOT NULL,
  idx          INTEGER NOT NULL,
  data         BLOB,
  PRIMARY KEY (item_id, idx)
);
