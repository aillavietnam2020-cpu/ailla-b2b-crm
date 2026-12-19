-- Nút Xóa không làm mất dữ liệu (chị Hoa duyệt 19/12/2026): trước khi một dòng ở bảng nghiệp vụ bị xóa (bất kể từ nút nào,
-- gỡ lô nhập, sửa đơn xóa dòng cũ...), kho dữ liệu tự chép nguyên dòng vào kho_hub (path 'xoa.<bảng>'). Chỉ thêm, không xóa.
-- File (ảnh, file đính kèm) chép nguyên nếu dưới ~700 KB (nhị phân ghi dạng hex) hoặc ~1,5 MB (chữ); to hơn chỉ ghi dung lượng,
-- để lệnh xóa không bao giờ bị lỗi vì dòng lưu trữ quá cỡ. Mã khóa trang Facebook (fp_pages.token) không chép.
-- Bảng thêm cột về sau: cột mới chưa được chép, nhớ thêm vào trigger. Không gắn cho bảng số kéo lại được từ sàn/Facebook và bảng kỹ thuật.

CREATE TRIGGER IF NOT EXISTS kho_xoa_user_permissions BEFORE DELETE ON "user_permissions"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.user_permissions', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('user_id', old."user_id", 'permission', old."permission", 'granted_by', old."granted_by", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_bom BEFORE DELETE ON "kho_bom"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_bom', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('product', old."product", 'item', old."item", 'qty', old."qty", 'kind', old."kind", 'note', old."note", 'sort', old."sort"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_channel_map BEFORE DELETE ON "channel_map"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.channel_map', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('channel', old."channel", 'sku', old."sku", 'variant', old."variant", 'from_day', old."from_day", 'item_label', old."item_label", 'qty', old."qty", 'note', old."note", 'updated_by', old."updated_by", 'updated_at', old."updated_at", 'kind', old."kind", 'off_from', old."off_from"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_payments BEFORE DELETE ON "payments"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.payments', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'external_receipt_no', old."external_receipt_no", 'source', old."source", 'external_row_key', old."external_row_key", 'customer_id', old."customer_id", 'amount', old."amount", 'paid_at', old."paid_at", 'method', old."method", 'accounting_status', old."accounting_status", 'review_status', old."review_status", 'is_general_repayment', old."is_general_repayment", 'note', old."note", 'import_batch_id', old."import_batch_id", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at", 'is_adjustment', old."is_adjustment", 'adjustment_reason', old."adjustment_reason", 'purpose', old."purpose", 'explanation', old."explanation", 'receiving_account_id', old."receiving_account_id", 'receiver_name', old."receiver_name", 'review_reason', old."review_reason", 'bank_ref', old."bank_ref"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_payment_allocations_pending BEFORE DELETE ON "payment_allocations_pending"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.payment_allocations_pending', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'payment_id', old."payment_id", 'customer_id', old."customer_id", 'amount', old."amount", 'reason', old."reason", 'status', old."status", 'resolved_at', old."resolved_at", 'resolved_by', old."resolved_by", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_order_items BEFORE DELETE ON "order_items"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.order_items', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'order_id', old."order_id", 'product_id', old."product_id", 'qty', old."qty", 'base_price', old."base_price", 'applied_price', old."applied_price", 'line_total', old."line_total", 'price_override', old."price_override", 'price_override_reason', old."price_override_reason", 'tier_id_snapshot', old."tier_id_snapshot", 'created_at', old."created_at", 'is_gift', old."is_gift", 'promotion_note', old."promotion_note", 'gift_qty', old."gift_qty"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_vo_ncc BEFORE DELETE ON "kho_vo_ncc"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_vo_ncc', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'code', old."code", 'name', old."name", 'ncc_code', old."ncc_code", 'price', old."price", 'quote_date', old."quote_date", 'contact', old."contact", 'main', old."main", 'updated_by', old."updated_by", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_vo_img BEFORE DELETE ON "kho_vo_img"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_vo_img', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('code', old."code", 'idx', old."idx", 'mime', old."mime", 'data', CASE WHEN length(old."data") < 1500000 THEN old."data" ELSE 'file ' || length(old."data") || ' ký tự (không chép)' END, 'updated_by', old."updated_by", 'updated_at', old."updated_at", 'thumb', CASE WHEN length(old."thumb") < 1500000 THEN old."thumb" ELSE 'file ' || length(old."thumb") || ' ký tự (không chép)' END));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_items BEFORE DELETE ON "kho_items"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_items', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('code', old."code", 'name', old."name", 'unit', old."unit", 'cls', old."cls", 'grp', old."grp", 'min_stock', old."min_stock", 'active', old."active", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_payment_allocations BEFORE DELETE ON "payment_allocations"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.payment_allocations', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'payment_id', old."payment_id", 'order_id', old."order_id", 'amount', old."amount", 'allocated_by', old."allocated_by", 'reversed_at', old."reversed_at", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_vo BEFORE DELETE ON "kho_vo"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_vo', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('code', old."code", 'new_code', old."new_code", 'kind', old."kind", 'capacity', old."capacity", 'style', old."style", 'color', old."color", 'seq', old."seq", 'photo_url', old."photo_url", 'note', old."note", 'updated_by', old."updated_by", 'updated_at', old."updated_at", 'grp', old."grp", 'std_name', old."std_name", 'count_qty', old."count_qty", 'check_note', old."check_note"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_map BEFORE DELETE ON "kho_map"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_map', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('crm_sku', old."crm_sku", 'misa_code', old."misa_code", 'factor', old."factor", 'note', old."note"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_zalo_templates BEFORE DELETE ON "zalo_templates"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.zalo_templates', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'owner_id', old."owner_id", 'code', old."code", 'text', old."text", 'img_id', old."img_id", 'share_req', old."share_req", 'updated_by', old."updated_by", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_pack BEFORE DELETE ON "kho_pack"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_pack', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('product', old."product", 'vo', old."vo", 'thung', old."thung", 'updated_by', old."updated_by", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_customer_prices BEFORE DELETE ON "customer_prices"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.customer_prices', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'customer_id', old."customer_id", 'product_id', old."product_id", 'amount', old."amount", 'valid_from', old."valid_from", 'valid_to', old."valid_to", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_chat_files BEFORE DELETE ON "chat_files"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.chat_files', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'room', old."room", 'name', old."name", 'mime', old."mime", 'size', old."size", 'data', CASE WHEN length(old."data") < 700000 THEN hex(old."data") ELSE 'file ' || length(old."data") || ' byte (không chép)' END, 'user_id', old."user_id", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_channel_out BEFORE DELETE ON "channel_out"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.channel_out', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('channel', old."channel", 'day', old."day", 'item', old."item", 'qty', old."qty"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_bonus_tiers BEFORE DELETE ON "bonus_tiers"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.bonus_tiers', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'customer_id', old."customer_id", 'period', old."period", 'level_no', old."level_no", 'label', old."label", 'threshold', old."threshold", 'cash', old."cash", 'gift_text', old."gift_text", 'gift_value', old."gift_value", 'updated_by', old."updated_by", 'updated_at', old."updated_at", 'gift_items', old."gift_items"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_bonus_policy_customers BEFORE DELETE ON "bonus_policy_customers"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.bonus_policy_customers', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('customer_id', old."customer_id", 'policy_id', old."policy_id", 'updated_by', old."updated_by", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_zalo_reactions BEFORE DELETE ON "zalo_reactions"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.zalo_reactions', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('msg_row_id', old."msg_row_id", 'who_uid', old."who_uid", 'who_name', old."who_name", 'icon', old."icon", 'from_me', old."from_me", 'at', old."at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_zalo_playbook BEFORE DELETE ON "zalo_playbook"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.zalo_playbook', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'title', old."title", 'category', old."category", 'keywords', old."keywords", 'content', old."content", 'priority', old."priority", 'enabled', old."enabled", 'updated_by', old."updated_by", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_zalo_labels BEFORE DELETE ON "zalo_labels"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.zalo_labels', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'name', old."name", 'color', old."color", 'sort', old."sort", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_zalo_kho_folders BEFORE DELETE ON "zalo_kho_folders"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.zalo_kho_folders', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'name', old."name", 'sort', old."sort", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_zalo_kho BEFORE DELETE ON "zalo_kho"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.zalo_kho', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'folder_id', old."folder_id", 'name', old."name", 'kind', old."kind", 'mime', old."mime", 'size', old."size", 'parts', old."parts", 'ready', old."ready", 'data', CASE WHEN length(old."data") < 700000 THEN hex(old."data") ELSE 'file ' || length(old."data") || ' byte (không chép)' END, 'thumb', CASE WHEN length(old."thumb") < 700000 THEN hex(old."thumb") ELSE 'file ' || length(old."thumb") || ' byte (không chép)' END, 'duration', old."duration", 'width', old."width", 'height', old."height", 'created_by', old."created_by", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_td_vitri BEFORE DELETE ON "td_vitri"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.td_vitri', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'th', old."th", 'ten', old."ten", 'pb', old."pb", 'can_sl', old."can_sl", 'han', old."han", 'thu_nhap', old."thu_nhap", 'bh', old."bh", 'ngan_sach', old."ngan_sach", 'phu_trach', old."phu_trach", 'tt', old."tt", 'jd_tt', old."jd_tt", 'jd', old."jd", 'jd_link', old."jd_link", 'bai', old."bai", 'ob_rieng', old."ob_rieng", 'kpi', old."kpi", 'ghi', old."ghi", 'created_at', old."created_at", 'created_by', old."created_by", 'updated_at', old."updated_at", 'updated_by', old."updated_by"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_td_ungvien BEFORE DELETE ON "td_ungvien"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.td_ungvien', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'vitri_id', old."vitri_id", 'ten', old."ten", 'sdt', old."sdt", 'email', old."email", 'nguon', old."nguon", 'nop', old."nop", 'buoc', old."buoc", 'cv_link', old."cv_link", 'cv_text', old."cv_text", 'diem', old."diem", 'diem_ct', old."diem_ct", 'ghi', old."ghi", 'pv', old."pv", 'cau_hoi', old."cau_hoi", 'pv_cham', old."pv_cham", 'tv', old."tv", 'ob', old."ob", 'dg', old."dg", 'lich_su', old."lich_su", 'user_id', old."user_id", 'created_at', old."created_at", 'created_by', old."created_by", 'updated_at', old."updated_at", 'updated_by', old."updated_by"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_tasks BEFORE DELETE ON "tasks"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.tasks', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'customer_id', old."customer_id", 'assignee_id', old."assignee_id", 'type', old."type", 'title', old."title", 'due_at', old."due_at", 'status', old."status", 'priority', old."priority", 'source_activity_id', old."source_activity_id", 'completed_at', old."completed_at", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_task_files BEFORE DELETE ON "task_files"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.task_files', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'task_id', old."task_id", 'name', old."name", 'mime', old."mime", 'size', old."size", 'data', CASE WHEN length(old."data") < 700000 THEN hex(old."data") ELSE 'file ' || length(old."data") || ' byte (không chép)' END, 'uploaded_by', old."uploaded_by", 'uploaded_at', old."uploaded_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_ret_scans BEFORE DELETE ON "ret_scans"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.ret_scans', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'code', old."code", 'scan_day', old."scan_day", 'scanned_at', old."scanned_at", 'scanned_by', old."scanned_by", 'channel', old."channel", 'order_id', old."order_id", 'state', old."state", 'items', old."items", 'problem', old."problem", 'note', old."note", 'video_url', old."video_url", 'claim', old."claim", 'doc_id', old."doc_id", 'source', old."source", 'claim_amount', old."claim_amount", 'order_ref', old."order_ref", 'batch_id', old."batch_id"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_ret_lines BEFORE DELETE ON "ret_lines"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.ret_lines', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('channel', old."channel", 'order_id', old."order_id", 'line_no', old."line_no", 'sku', old."sku", 'variant', old."variant", 'name', old."name", 'qty', old."qty"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_product_prices BEFORE DELETE ON "product_prices"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.product_prices', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'product_id', old."product_id", 'tier_id', old."tier_id", 'amount', old."amount", 'valid_from', old."valid_from", 'valid_to', old."valid_to", 'version', old."version", 'status', old."status", 'source', old."source", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_product_img BEFORE DELETE ON "product_img"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.product_img', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('product_id', old."product_id", 'mime', old."mime", 'data', CASE WHEN length(old."data") < 1500000 THEN old."data" ELSE 'file ' || length(old."data") || ' ký tự (không chép)' END, 'thumb', CASE WHEN length(old."thumb") < 1500000 THEN old."thumb" ELSE 'file ' || length(old."thumb") || ' ký tự (không chép)' END, 'updated_by', old."updated_by", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_product_groups BEFORE DELETE ON "product_groups"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.product_groups', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'code', old."code", 'name', old."name", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_price_adjustments BEFORE DELETE ON "price_adjustments"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.price_adjustments', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'label', old."label", 'scope', old."scope", 'product_id', old."product_id", 'group_id', old."group_id", 'tier_ids', old."tier_ids", 'kind', old."kind", 'value', old."value", 'round_to', old."round_to", 'valid_from', old."valid_from", 'valid_to', old."valid_to", 'status', old."status", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at", 'product_ids', old."product_ids", 'group_ids', old."group_ids", 'exclude_ids', old."exclude_ids"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_po_lines BEFORE DELETE ON "po_lines"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.po_lines', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'po_id', old."po_id", 'item', old."item", 'qty', old."qty", 'note', old."note", 'sort', old."sort", 'unit_price', old."unit_price"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_po_lech BEFORE DELETE ON "po_lech"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.po_lech', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'po_id', old."po_id", 'po_line_id', old."po_line_id", 'item', old."item", 'ordered', old."ordered", 'received', old."received", 'diff', old."diff", 'status', old."status", 'resolution', old."resolution", 'note', old."note", 'resolved_by', old."resolved_by", 'resolved_at', old."resolved_at", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_po_files BEFORE DELETE ON "po_files"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.po_files', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'invoice_id', old."invoice_id", 'name', old."name", 'mime', old."mime", 'size', old."size", 'data', CASE WHEN length(old."data") < 1500000 THEN old."data" ELSE 'file ' || length(old."data") || ' ký tự (không chép)' END, 'created_by', old."created_by", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_pay_files BEFORE DELETE ON "pay_files"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.pay_files', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'ref_type', old."ref_type", 'ref_id', old."ref_id", 'name', old."name", 'mime', old."mime", 'size', old."size", 'data', CASE WHEN length(old."data") < 1500000 THEN old."data" ELSE 'file ' || length(old."data") || ' ký tự (không chép)' END, 'created_by', old."created_by", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_orders BEFORE DELETE ON "orders"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.orders', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'order_no', old."order_no", 'legacy_order_code', old."legacy_order_code", 'customer_id', old."customer_id", 'owner_id', old."owner_id", 'order_date', old."order_date", 'subtotal', old."subtotal", 'discount_amount', old."discount_amount", 'bonus_deduction', old."bonus_deduction", 'shipping_fee', old."shipping_fee", 'total_amount', old."total_amount", 'cod_amount', old."cod_amount", 'approval_status', old."approval_status", 'delivery_status', old."delivery_status", 'payment_status', old."payment_status", 'accounting_status', old."accounting_status", 'accounting_confirmed_at', old."accounting_confirmed_at", 'delivered_at', old."delivered_at", 'note', old."note", 'data_quality', old."data_quality", 'import_batch_id', old."import_batch_id", 'created_by', old."created_by", 'submitted_at', old."submitted_at", 'approved_by', old."approved_by", 'approved_at', old."approved_at", 'rejected_reason', old."rejected_reason", 'created_at', old."created_at", 'updated_at', old."updated_at", 'deleted_at', old."deleted_at", 'promotion_code', old."promotion_code", 'promotion_note', old."promotion_note", 'flow_on', old."flow_on", 'kho_status', old."kho_status", 'need_date', old."need_date", 'ship_date', old."ship_date", 'hold_until', old."hold_until", 'kho_note', old."kho_note", 'money_locked_at', old."money_locked_at", 'money_locked_by', old."money_locked_by", 'shipped_by_name', old."shipped_by_name", 'accounting_auto', old."accounting_auto", 'sales_month', old."sales_month", 'sales_month_note', old."sales_month_note"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_order_kho_lines BEFORE DELETE ON "order_kho_lines"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.order_kho_lines', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'order_id', old."order_id", 'product_id', old."product_id", 'status', old."status", 'ok_qty', old."ok_qty", 'eta_date', old."eta_date", 'note', old."note", 'checked_by', old."checked_by", 'checked_at', old."checked_at", 'shipped_qty', old."shipped_qty", 'shipped_by', old."shipped_by", 'shipped_at', old."shipped_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_kho_moves BEFORE DELETE ON "kho_moves"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.kho_moves', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'doc_id', old."doc_id", 'item', old."item", 'qty', old."qty", 'std_qty', old."std_qty", 'price', old."price", 'role', old."role", 'note', old."note"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_fp_pages BEFORE DELETE ON "fp_pages"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.fp_pages', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('page_id', old."page_id", 'name', old."name", 'token', '(không chép mã khóa)', 'is_test', old."is_test", 'active', old."active", 'created_at', old."created_at", 'created_by', old."created_by"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_dt_newbie BEFORE DELETE ON "dt_newbie"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.dt_newbie', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('user_id', old."user_id", 'start_date', old."start_date", 'mentor_id', old."mentor_id", 'done_at', old."done_at", 'updated_at', old."updated_at", 'updated_by', old."updated_by"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_dt_editor BEFORE DELETE ON "dt_editor"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.dt_editor', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('user_id', old."user_id", 'scopes', old."scopes", 'updated_at', old."updated_at", 'updated_by', old."updated_by"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_debt_snapshots BEFORE DELETE ON "debt_snapshots"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.debt_snapshots', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'customer_id', old."customer_id", 'batch_id', old."batch_id", 'snapshot_date', old."snapshot_date", 'opening_debt', old."opening_debt", 'official_debt', old."official_debt", 'projected_debt', old."projected_debt", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_dd_tb_ls BEFORE DELETE ON "dd_tb_ls"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.dd_tb_ls', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'tb_id', old."tb_id", 'kind', old."kind", 'txt', old."txt", 'chi_phi', old."chi_phi", 'by_id', old."by_id", 'by_name', old."by_name", 'at', old."at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_dd_tb BEFORE DELETE ON "dd_tb"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.dd_tb', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'ma', old."ma", 'ten', old."ten", 'nhom', old."nhom", 'item_id', old."item_id", 'noi', old."noi", 'cho', old."cho", 'giu_id', old."giu_id", 'giu_name', old."giu_name", 'giu_tu', old."giu_tu", 'nhan_at', old."nhan_at", 'tt', old."tt", 'ngay_mua', old."ngay_mua", 'bh_den', old."bh_den", 'ghi_chu', old."ghi_chu", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_dd_move BEFORE DELETE ON "dd_move"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.dd_move', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'item_id', old."item_id", 'noi', old."noi", 'qty', old."qty", 'kind', old."kind", 'ref', old."ref", 'ngay', old."ngay", 'note', old."note", 'by_id', old."by_id", 'by_name', old."by_name", 'created_at', old."created_at", 'gia', old."gia"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_customers BEFORE DELETE ON "customers"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.customers', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'legacy_code', old."legacy_code", 'name', old."name", 'phone_text', old."phone_text", 'phone_normalized', old."phone_normalized", 'province', old."province", 'address', old."address", 'tier_id', old."tier_id", 'legacy_tier_label', old."legacy_tier_label", 'owner_id', old."owner_id", 'source', old."source", 'stage', old."stage", 'potential', old."potential", 'interested_products', old."interested_products", 'reorder_cycle_days', old."reorder_cycle_days", 'first_contact_date', old."first_contact_date", 'last_order_date', old."last_order_date", 'next_follow_up_at', old."next_follow_up_at", 'opening_debt', old."opening_debt", 'opening_debt_batch', old."opening_debt_batch", 'credit_limit', old."credit_limit", 'data_quality', old."data_quality", 'data_quality_note', old."data_quality_note", 'lost_reason', old."lost_reason", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at", 'deleted_at', old."deleted_at", 'birthday', old."birthday", 'zalo', old."zalo", 'email', old."email", 'note', old."note", 'tax_code', old."tax_code", 'contact_person', old."contact_person", 'price_mode', old."price_mode", 'staff_code', old."staff_code", 'code', old."code"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_customer_credit_balances BEFORE DELETE ON "customer_credit_balances"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.customer_credit_balances', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'customer_id', old."customer_id", 'amount', old."amount", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_customer_activities BEFORE DELETE ON "customer_activities"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.customer_activities', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'customer_id', old."customer_id", 'user_id', old."user_id", 'channel', old."channel", 'result', old."result", 'content', old."content", 'next_action', old."next_action", 'next_date', old."next_date", 'reason_code', old."reason_code", 'stage_before', old."stage_before", 'stage_after', old."stage_after", 'corrected_at', old."corrected_at", 'corrected_by', old."corrected_by", 'created_at', old."created_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_chat_reminders BEFORE DELETE ON "chat_reminders"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.chat_reminders', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'user_id', old."user_id", 'by_id', old."by_id", 'due_at', old."due_at", 'text', old."text", 'room', old."room", 'task_id', old."task_id", 'created_at', old."created_at", 'fired_at', old."fired_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_chat_groups BEFORE DELETE ON "chat_groups"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.chat_groups', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'name', old."name", 'members', old."members", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_cc_xepca BEFORE DELETE ON "cc_xepca"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.cc_xepca', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('user_id', old."user_id", 'ngay', old."ngay", 'ca_id', old."ca_id", 'updated_by', old."updated_by", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_cc_thu_thach BEFORE DELETE ON "cc_thu_thach"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.cc_thu_thach', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('user_id', old."user_id", 'chal', old."chal", 'exp', old."exp"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_cc_may_dk BEFORE DELETE ON "cc_may_dk"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.cc_may_dk', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('user_id', old."user_id", 'cred_id', old."cred_id", 'pub_key', old."pub_key", 'alg', old."alg", 'ten', old."ten", 'created_at', old."created_at", 'last_at', old."last_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_cc_may BEFORE DELETE ON "cc_may"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.cc_may', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('may', old."may", 'ma', old."ma", 'ngay', old."ngay", 'gio', old."gio", 'ky_hieu', old."ky_hieu", 'nap_at', old."nap_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_bonus_policies BEFORE DELETE ON "bonus_policies"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.bonus_policies', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'name', old."name", 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_agent_ops_doc BEFORE DELETE ON "agent_ops_doc"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.agent_ops_doc', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('agent', old."agent", 'kind', old."kind", 'name', old."name", 'description', old."description", 'path', old."path", 'body', CASE WHEN length(old."body") < 1500000 THEN old."body" ELSE 'file ' || length(old."body") || ' ký tự (không chép)' END, 'size', old."size", 'file_at', old."file_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_agent_dept_note BEFORE DELETE ON "agent_dept_note"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.agent_dept_note', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('id', old."id", 'dept', old."dept", 'kind', old."kind", 'title', old."title", 'body', CASE WHEN length(old."body") < 1500000 THEN old."body" ELSE 'file ' || length(old."body") || ' ký tự (không chép)' END, 'created_by', old."created_by", 'created_at', old."created_at", 'updated_at', old."updated_at"));
END;

CREATE TRIGGER IF NOT EXISTS kho_xoa_agent_dept_member BEFORE DELETE ON "agent_dept_member"
BEGIN
  INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES ('xoa.agent_dept_member', old.rowid || '@' || strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    json_object('agent', old."agent", 'dept', old."dept", 'parent', old."parent", 'sort', old."sort", 'name', old."name", 'title', old."title", 'emoji', old."emoji", 'color', old."color", 'updated_at', old."updated_at"));
END;
