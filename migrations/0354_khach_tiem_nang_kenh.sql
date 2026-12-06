-- Khách tiềm năng chung hai kênh (chị Hoa duyệt bản mẫu 06/12/2026):
--   * cột channel: 'pp' = Kênh phân phối, 'oem' = Kênh OEM. Khách tiềm năng đang có giữ là Kênh phân phối.
--   * thêm bước 'SAMPLED' (Đã gửi mẫu) cho cả hai kênh, nằm giữa Đã báo giá và Thương lượng.
-- SQLite không sửa được điều kiện CHECK nên dựng lại bảng, chép nguyên dữ liệu cũ sang (không đổi giá trị nào).
PRAGMA defer_foreign_keys = on;

CREATE TABLE kpp_leads_new (
  id               TEXT PRIMARY KEY,
  code             TEXT,
  name             TEXT NOT NULL,
  phone_text       TEXT,
  phone_normalized TEXT,
  province         TEXT,
  address          TEXT,
  source           TEXT,
  need             TEXT,
  owner_id         TEXT REFERENCES users (id),
  assigned_at      TEXT,
  stage            TEXT NOT NULL DEFAULT 'NEW'
                   CHECK (stage IN ('NEW','CONTACTED','QUOTED','SAMPLED','NEGOTIATING','LOST','WON')),
  lost_reason      TEXT,
  next_date        TEXT,
  last_care_at     TEXT,
  customer_id      TEXT REFERENCES customers (id),
  won_at           TEXT,
  created_by       TEXT REFERENCES users (id),
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  deleted_at       TEXT,
  channel          TEXT NOT NULL DEFAULT 'pp' CHECK (channel IN ('pp','oem'))
);

INSERT INTO kpp_leads_new (id, code, name, phone_text, phone_normalized, province, address, source, need, owner_id, assigned_at,
  stage, lost_reason, next_date, last_care_at, customer_id, won_at, created_by, created_at, updated_at, deleted_at, channel)
SELECT id, code, name, phone_text, phone_normalized, province, address, source, need, owner_id, assigned_at,
  stage, lost_reason, next_date, last_care_at, customer_id, won_at, created_by, created_at, updated_at, deleted_at, 'pp'
FROM kpp_leads;

DROP TABLE kpp_leads;
ALTER TABLE kpp_leads_new RENAME TO kpp_leads;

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

-- Theo hướng dẫn D1: tắt hoãn kiểm khóa ngoại sau khi dựng lại bảng (đã thử: dữ liệu chăm, báo giá, luồng vẫn trỏ đúng khách).
PRAGMA defer_foreign_keys = off;
