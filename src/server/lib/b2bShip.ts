/**
 * Doanh thu Kênh phân phối / Kênh OEM chỉ tính đơn đã xuất kho hoặc đã giao, vào ngày xuất kho (giờ Việt Nam); đơn chưa xuất chưa
 * tính vào tháng nào, xuất tháng nào tính tháng đó (chị Hoa chốt 02/12/2026, việc duyệt đơn không liên quan doanh thu).
 * Đơn nhập từ file cũ (import_batch_id): delivered_at là lúc nhập dữ liệu, không phải ngày xuất, nên dùng ngày đơn.
 * Dùng với bảng orders đặt bí danh `o`.
 */
export const B2B_SHIPPED = "o.delivery_status IN ('DA_XUAT_KHO', 'DA_GIAO')";
/**
 * Ngày tính doanh số (thưởng NPP, doanh số sale): đơn được Quản lý dời sang tháng khác (orders.sales_month) thì tính như ngày 01
 * của tháng đó, còn lại là ngày đặt đơn (chị Hoa duyệt 02/12/2026). Không dùng cho doanh thu.
 */
export const SALES_DAY =
  "(CASE WHEN o.sales_month IS NOT NULL AND o.sales_month <> substr(o.order_date, 1, 7) THEN o.sales_month || '-01' ELSE substr(o.order_date, 1, 10) END)";
export const B2B_SHIP_DAY =
  "(CASE WHEN o.import_batch_id IS NULL AND o.delivered_at IS NOT NULL THEN date(o.delivered_at, '+7 hours') ELSE substr(o.order_date, 1, 10) END)";
