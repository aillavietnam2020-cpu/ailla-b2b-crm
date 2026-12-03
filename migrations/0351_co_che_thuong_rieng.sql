-- Cơ chế thưởng riêng có tên, áp cho một hoặc nhiều khách (chị Hoa 03/12/2026).
-- Mốc thưởng của cơ chế lưu ở bonus_tiers với customer_id = id cơ chế (dạng 'bp-…').
-- Mỗi khách theo tối đa một cơ chế riêng; khách không thuộc cơ chế nào thì theo cơ chế chung.
CREATE TABLE bonus_policies (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE bonus_policy_customers (
  customer_id TEXT PRIMARY KEY,
  policy_id   TEXT NOT NULL,
  updated_by  TEXT,
  updated_at  TEXT NOT NULL
);
CREATE INDEX ix_bonus_policy_customers_policy ON bonus_policy_customers (policy_id);
