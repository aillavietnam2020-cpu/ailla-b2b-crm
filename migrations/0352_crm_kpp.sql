-- CRM Kênh phân phối (chị Hoa duyệt bản demo 05/12/2026): khách tiềm năng, nhật ký chăm, báo giá, luồng chăm cài đặt được.
-- Chỉ THÊM bảng mới, không sửa bảng khách / đơn / việc đang chạy.

-- Khách tiềm năng: danh sách RIÊNG, mã TN0001…; khi sale bấm "Lên đơn" mới thành khách hàng thật (mã KPP…).
CREATE TABLE kpp_leads (
  id               TEXT PRIMARY KEY,
  code             TEXT,
  name             TEXT NOT NULL,
  phone_text       TEXT,
  phone_normalized TEXT,
  province         TEXT,
  address          TEXT,
  source           TEXT,
  need             TEXT,
  owner_id         TEXT REFERENCES users (id),      -- NULL = data chưa chia
  assigned_at      TEXT,
  stage            TEXT NOT NULL DEFAULT 'NEW'
                   CHECK (stage IN ('NEW','CONTACTED','QUOTED','NEGOTIATING','LOST','WON')),
  lost_reason      TEXT,
  next_date        TEXT,                            -- ngày hẹn chăm tiếp
  last_care_at     TEXT,
  customer_id      TEXT REFERENCES customers (id),  -- khách hàng thật sau khi lên đơn
  won_at           TEXT,
  created_by       TEXT REFERENCES users (id),
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  deleted_at       TEXT
);
CREATE UNIQUE INDEX ux_kpp_leads_code ON kpp_leads (code) WHERE code IS NOT NULL;
CREATE INDEX ix_kpp_leads_owner ON kpp_leads (owner_id, stage);
CREATE INDEX ix_kpp_leads_phone ON kpp_leads (phone_normalized);

CREATE TRIGGER trg_kpp_leads_code AFTER INSERT ON kpp_leads
WHEN NEW.code IS NULL
BEGIN
  UPDATE kpp_leads SET code = 'TN' || printf('%04d', (
    SELECT COALESCE(MAX(CAST(substr(code, 3) AS INTEGER)), 0) + 1 FROM kpp_leads WHERE code LIKE 'TN%'
  )) WHERE id = NEW.id;
END;

-- Nhật ký chăm khách tiềm năng (khách hàng thật vẫn ghi ở nhật ký chăm sóc cũ).
CREATE TABLE kpp_care_logs (
  id         TEXT PRIMARY KEY,
  lead_id    TEXT NOT NULL REFERENCES kpp_leads (id),
  user_id    TEXT NOT NULL REFERENCES users (id),
  channel    TEXT NOT NULL,
  result     TEXT NOT NULL,
  content    TEXT NOT NULL,
  next_date  TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_kpp_care_lead ON kpp_care_logs (lead_id, created_at DESC);
CREATE INDEX ix_kpp_care_user ON kpp_care_logs (user_id, created_at DESC);

-- Báo giá: chỉ GHI LẠI cái sale đã gửi khách (qua Zalo…), báo lẻ vài mã cũng được, số lượng không bắt buộc.
CREATE TABLE kpp_quotes (
  id          TEXT PRIMARY KEY,
  lead_id     TEXT REFERENCES kpp_leads (id),
  customer_id TEXT REFERENCES customers (id),
  user_id     TEXT NOT NULL REFERENCES users (id),
  sent_via    TEXT NOT NULL,
  note        TEXT,
  items_json  TEXT NOT NULL,                     -- [{product_id, sku, name, qty, price}]
  total       INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  deleted_at  TEXT
);
CREATE INDEX ix_kpp_quotes_lead ON kpp_quotes (lead_id, created_at DESC);
CREATE INDEX ix_kpp_quotes_customer ON kpp_quotes (customer_id, created_at DESC);

CREATE TABLE kpp_quote_files (
  id         TEXT PRIMARY KEY,
  quote_id   TEXT NOT NULL REFERENCES kpp_quotes (id),
  name       TEXT,
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  data       TEXT NOT NULL,                       -- base64, giống ảnh chứng từ phiếu chi
  created_by TEXT REFERENCES users (id),
  created_at TEXT NOT NULL
);
CREATE INDEX ix_kpp_quote_files ON kpp_quote_files (quote_id);

-- Luồng chăm sóc cài đặt được: các bước theo ngày, sau bước cuối cứ N ngày làm 1 việc, quá M ngày chưa chốt thì xử lý.
CREATE TABLE kpp_flows (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  apply_on    TEXT NOT NULL CHECK (apply_on IN ('LEAD_ASSIGNED','QUOTED','REORDER_LATE','DORMANT','MANUAL')),
  steps_json  TEXT NOT NULL,                     -- [{day, job, channel}]
  every_days  INTEGER,
  every_job   TEXT,
  until_days  INTEGER NOT NULL,
  end_action  TEXT NOT NULL CHECK (end_action IN ('REPORT','LOST','STOP')),
  sort        INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,
  updated_by  TEXT REFERENCES users (id),
  updated_at  TEXT NOT NULL
);

-- Khách đang đi luồng nào (mỗi khách tiềm năng / khách hàng chỉ một luồng đang chạy).
CREATE TABLE kpp_flow_runs (
  id          TEXT PRIMARY KEY,
  lead_id     TEXT REFERENCES kpp_leads (id),
  customer_id TEXT REFERENCES customers (id),
  flow_id     TEXT NOT NULL REFERENCES kpp_flows (id),
  owner_id    TEXT REFERENCES users (id),
  start_date  TEXT NOT NULL,
  done_day    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ENDED')),
  end_note    TEXT,
  ended_at    TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX ix_kpp_runs_lead ON kpp_flow_runs (lead_id, status);
CREATE INDEX ix_kpp_runs_customer ON kpp_flow_runs (customer_id, status);
CREATE INDEX ix_kpp_runs_owner ON kpp_flow_runs (owner_id, status);

-- 4 luồng mặc định theo bản demo chị duyệt; CEO sửa ở Cài đặt › Luồng chăm sóc.
INSERT INTO kpp_flows (id, name, apply_on, steps_json, every_days, every_job, until_days, end_action, sort, updated_at) VALUES
 ('moi', 'Khách tiềm năng mới', 'LEAD_ASSIGNED',
  '[{"day":1,"job":"Gọi giới thiệu, hỏi nhu cầu","channel":"Gọi điện"},{"day":2,"job":"Gửi bảng giá, hình sản phẩm","channel":"Zalo"},{"day":3,"job":"Gọi hỏi ý kiến về bảng giá","channel":"Gọi điện"}]',
  2, 'Nhắn Zalo hỏi thăm, gửi ưu đãi', 14, 'REPORT', 1, '2026-12-05T00:00:00.000Z'),
 ('bg', 'Đã báo giá, chưa chốt', 'QUOTED',
  '[{"day":1,"job":"Gửi báo giá","channel":"Zalo"},{"day":3,"job":"Gọi hỏi ý kiến báo giá","channel":"Gọi điện"},{"day":7,"job":"Gửi ưu đãi đơn đầu","channel":"Zalo"}]',
  3, 'Nhắn Zalo nhắc ưu đãi', 14, 'REPORT', 2, '2026-12-05T00:00:00.000Z'),
 ('late', 'Khách quá hạn đặt lại', 'REORDER_LATE',
  '[{"day":1,"job":"Gọi hỏi tình hình bán, nhắc nhập hàng","channel":"Gọi điện"},{"day":3,"job":"Gửi chương trình đang chạy","channel":"Zalo"}]',
  7, 'Gọi hỏi thăm, nhắc nhập hàng', 30, 'REPORT', 3, '2026-12-05T00:00:00.000Z'),
 ('ngu', 'Kích lại khách ngủ đông', 'DORMANT',
  '[{"day":1,"job":"Gọi hỏi lý do ngừng nhập","channel":"Gọi điện"},{"day":7,"job":"Gửi ưu đãi quay lại","channel":"Zalo"}]',
  15, 'Nhắn Zalo hỏi thăm', 60, 'STOP', 4, '2026-12-05T00:00:00.000Z');
