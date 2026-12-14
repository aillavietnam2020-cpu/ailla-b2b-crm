-- Website & SEO (Marketing): bài viết, ảnh bìa và các bảng theo dõi. Chỉ thêm bảng mới.
CREATE TABLE IF NOT EXISTS seo_bai (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  anh_mime TEXT,
  anh TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS seo_so (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
