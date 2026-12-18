-- Zalo (CEO duyệt bản xem thử 18/12/2026): phân loại khách bằng nhãn, tin mẫu riêng từng người (kèm ảnh),
-- ghim tin trên web, gửi video / tệp tới 50 MB (cắt nhiều phần vì một dòng dữ liệu tối đa ~2 MB).

-- Nhãn phân loại khách: Lead CSKH / CEO đặt danh sách, nhân viên tick cho từng hội thoại.
CREATE TABLE IF NOT EXISTS zalo_labels (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  color        TEXT NOT NULL,
  sort         INTEGER NOT NULL DEFAULT 0,
  updated_at   TEXT NOT NULL
);
INSERT OR IGNORE INTO zalo_labels (id, name, color, sort, updated_at) VALUES
  ('moi', 'Khách mới', '#2f80ed', 1, '2026-12-18T00:00:00Z'),
  ('cho', 'Chờ chốt', '#f2994a', 2, '2026-12-18T00:00:00Z'),
  ('mua', 'Đã mua', '#27ae60', 3, '2026-12-18T00:00:00Z'),
  ('mualai', 'Mua lại', '#9b51e0', 4, '2026-12-18T00:00:00Z'),
  ('vip', 'Khách VIP', '#d4a017', 5, '2026-12-18T00:00:00Z'),
  ('kho', 'Khách khó', '#d23b47', 6, '2026-12-18T00:00:00Z'),
  ('hoan', 'Từng hoàn đơn', '#6b7090', 7, '2026-12-18T00:00:00Z');
-- Nhãn của hội thoại, dạng ",moi,cho," để lọc bằng LIKE.
ALTER TABLE zalo_convs ADD COLUMN labels TEXT NOT NULL DEFAULT '';

-- Ghim tin (chỉ trên web; Zalo không cho máy ngoài ghim tin trong chat 1-1). Mỗi hội thoại một tin ghim.
ALTER TABLE zalo_msgs ADD COLUMN pinned_at TEXT;
ALTER TABLE zalo_msgs ADD COLUMN pinned_by TEXT;

-- Tệp lớn (video): phần 0 nằm ở zalo_files.data, phần 1.. nằm ở đây. Gửi xong thì xóa.
ALTER TABLE zalo_files ADD COLUMN parts INTEGER NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS zalo_file_parts (
  file_id      TEXT NOT NULL,
  idx          INTEGER NOT NULL,
  data         BLOB,
  PRIMARY KEY (file_id, idx)
);

-- Tin mẫu: thêm người sở hữu ('' = tin mẫu chung), xin đưa thành tin chung (chờ Lead duyệt), ảnh kèm.
-- Mã chỉ cần không trùng trong cùng một người (hai người được cùng mã /gia riêng).
CREATE TABLE IF NOT EXISTS zalo_templates_v2 (
  id             TEXT PRIMARY KEY,
  owner_id       TEXT NOT NULL DEFAULT '',
  code           TEXT NOT NULL,
  text           TEXT NOT NULL,
  img_id         TEXT,
  share_req      INTEGER NOT NULL DEFAULT 0,
  updated_by     TEXT,
  updated_at     TEXT NOT NULL,
  UNIQUE (owner_id, code)
);
INSERT INTO zalo_templates_v2 (id, owner_id, code, text, updated_by, updated_at)
  SELECT id, '', code, text, updated_by, updated_at FROM zalo_templates;
DROP TABLE zalo_templates;
ALTER TABLE zalo_templates_v2 RENAME TO zalo_templates;

-- Ảnh kèm tin mẫu (giữ lâu dài, không xóa sau khi gửi như zalo_files).
CREATE TABLE IF NOT EXISTS zalo_tpl_imgs (
  id           TEXT PRIMARY KEY,
  mime         TEXT NOT NULL,
  data         BLOB NOT NULL,
  created_by   TEXT,
  created_at   TEXT NOT NULL
);
