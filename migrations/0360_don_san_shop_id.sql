-- Nhiều shop (chị Hoa 10/12/2026): dòng đơn sàn mang mã shop của Quản lý shop (sổ shop), để phiếu xuất bán lẻ,
-- giá vốn, hàng hoàn tách đúng từng shop. Chỉ thêm cột và điền cho dòng cũ theo đúng luật đang dùng:
-- TikTok cũ đều là shop đầu (Ailla Việt Nam Store); Shopee "Ailla VN" là Mall (aillavn), còn lại là Ailla VN1 (aillavn1); Facebook một shop.
ALTER TABLE channel_order_lines ADD COLUMN shop_id TEXT;
UPDATE channel_order_lines SET shop_id = CASE
  WHEN channel = 'TIKTOK' THEN 'aillavietnamstore'
  WHEN channel = 'FACEBOOK' THEN 'fb'
  WHEN channel = 'SHOPEE' AND lower(trim(shop)) = 'ailla vn' THEN 'aillavn'
  WHEN channel = 'SHOPEE' AND trim(shop) <> '' THEN 'aillavn1'
END
WHERE shop_id IS NULL;
