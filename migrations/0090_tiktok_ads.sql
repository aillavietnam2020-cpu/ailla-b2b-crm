-- Số quảng cáo TikTok Ads kéo mỗi sáng (chỉ đọc từ TikTok). Chỉ thêm bảng.
-- source: 'ads' = quảng cáo thường, 'gmvmax' = GMV Max. level: 'campaign' | 'video' | 'product'.
-- Chiến dịch GMV Max có thể xuất hiện ở cả hai source: không được cộng gộp hai source.
CREATE TABLE ttads_daily (
  day           TEXT NOT NULL,
  advertiser_id TEXT NOT NULL,
  source        TEXT NOT NULL,
  level         TEXT NOT NULL,
  item_key      TEXT NOT NULL,
  campaign_id   TEXT NOT NULL DEFAULT '',
  item_group_id TEXT NOT NULL DEFAULT '',
  video_id      TEXT NOT NULL DEFAULT '',
  store_id      TEXT NOT NULL DEFAULT '',
  name          TEXT NOT NULL DEFAULT '',
  spend         REAL NOT NULL DEFAULT 0,
  impressions   INTEGER NOT NULL DEFAULT 0,
  clicks        INTEGER NOT NULL DEFAULT 0,
  orders        REAL NOT NULL DEFAULT 0,
  revenue       REAL NOT NULL DEFAULT 0,
  pulled_at     TEXT NOT NULL,
  PRIMARY KEY (day, advertiser_id, source, level, item_key)
);
