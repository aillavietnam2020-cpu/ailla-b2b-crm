-- Thiết bị theo từng máy (chị Hoa duyệt demo 11/12/2026): mỗi máy một mã, dán tem QR; ai giữ, để ở đâu, tình trạng,
-- lịch sử bàn giao, sửa chữa, kiểm kê quét mã. Đồ đếm số lượng (dd_item, dd_move) giữ nguyên.
-- item_id: món ở danh mục đồ dùng (cùng bản ghi với sổ Tài sản & CCDC của Kế toán) nếu có. Kế toán không đổi gì.
CREATE TABLE IF NOT EXISTS dd_tb (
  id TEXT PRIMARY KEY,
  ma TEXT NOT NULL UNIQUE,
  ten TEXT NOT NULL,
  nhom TEXT NOT NULL DEFAULT '',
  item_id TEXT REFERENCES dd_item(id),
  noi TEXT NOT NULL CHECK (noi IN ('vp','nm')),
  cho TEXT NOT NULL DEFAULT '',
  -- người giữ: giu_id là tài khoản web (users.id) nếu có; người không có tài khoản chỉ ghi tên.
  giu_id TEXT,
  giu_name TEXT NOT NULL DEFAULT '',
  giu_tu TEXT,
  nhan_at TEXT,
  tt TEXT NOT NULL DEFAULT 'tot' CHECK (tt IN ('tot','cu','sua','hong','mat','tl')),
  ngay_mua TEXT,
  bh_den TEXT,
  ghi_chu TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dd_tb_giu ON dd_tb (giu_id);

-- Lịch sử từng máy. kind: them | sua_tt (sửa thông tin) | cap | thu | nhan (người nhận bấm đã nhận) | gui_sua | ve | hong | mat | kk.
CREATE TABLE IF NOT EXISTS dd_tb_ls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tb_id TEXT NOT NULL REFERENCES dd_tb(id),
  kind TEXT NOT NULL,
  txt TEXT NOT NULL DEFAULT '',
  chi_phi INTEGER,
  by_id TEXT,
  by_name TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dd_tb_ls ON dd_tb_ls (tb_id);

-- Đợt kiểm kê theo nơi: dang → chot. Kết quả từng máy: khop | hong | sai (sai chỗ) | khong (không thấy).
CREATE TABLE IF NOT EXISTS dd_kk (
  id TEXT PRIMARY KEY,
  ten TEXT NOT NULL,
  noi TEXT NOT NULL CHECK (noi IN ('vp','nm')),
  st TEXT NOT NULL CHECK (st IN ('dang','chot')),
  by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  chot_at TEXT,
  chot_name TEXT
);
CREATE TABLE IF NOT EXISTS dd_kk_kq (
  kk_id TEXT NOT NULL REFERENCES dd_kk(id),
  tb_id TEXT NOT NULL REFERENCES dd_tb(id),
  kq TEXT NOT NULL CHECK (kq IN ('khop','hong','sai','khong')),
  note TEXT NOT NULL DEFAULT '',
  by_name TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL,
  PRIMARY KEY (kk_id, tb_id)
);
