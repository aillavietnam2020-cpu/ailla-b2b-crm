/** Đọc cấu hình vận hành từ app_settings, có giá trị mặc định an toàn. */

export interface AppConfig {
  priceOverrideManagerThresholdPercent: number;
  priceOverrideCeoThresholdPercent: number;
  blockOnDebtLimitExceeded: boolean;
  accountingPendingAlertHours: number;
  reorderDefaultCycleDays: number;
  activityCorrectionWindowMinutes: number;
  reconciliationBaseline: Record<string, number>;
  authSessionHours: number;
  authMaxFailedLogins: number;
  authLockMinutes: number;
  /** Tỷ lệ thưởng (%) tính trên doanh số dùng để ước tính thưởng tháng của sale. */
  commissionPercent: number;
  /** Căn cứ tính thưởng: doanh số đơn đã duyệt hay tiền đã thu thực tế. */
  commissionBasis: 'REVENUE' | 'COLLECTED';
  /**
   * Cho phép người gửi yêu cầu tự duyệt. Công ty nhỏ, Thảo vừa là sale vừa là quản lý nên
   * mặc định BẬT; mọi lần tự duyệt đều được ghi rõ trong nhật ký để CEO soát lại.
   */
  allowSelfApproval: boolean;
  /**
   * Giá thỏa thuận lệch bảng giá có phải qua duyệt không. Nhiều khách mua giá thỏa thuận, sale tự điền giá được:
   * mặc định TẮT (không bắt duyệt), dòng vẫn được đánh dấu giá thỏa thuận kèm % lệch để đối soát.
   */
  priceNeedsApproval: boolean;
}

const DEFAULTS: AppConfig = {
  priceOverrideManagerThresholdPercent: 5,
  priceOverrideCeoThresholdPercent: 15,
  blockOnDebtLimitExceeded: true,
  accountingPendingAlertHours: 72,
  reorderDefaultCycleDays: 30,
  activityCorrectionWindowMinutes: 120,
  reconciliationBaseline: {
    products: 134,
    customers: 62,
    source_orders: 35,
    source_order_lines: 206,
    managed_orders: 34,
    // Tài liệu ghi 26 nhưng file thật chỉ có 25 giao dịch: dòng thứ 26 trong sheet THANH_TOAN
    // chỉ điền mỗi ô "KẾ TOÁN XÁC NHẬN", không có ngày/khách/tiền. Tổng tiền vẫn khớp tuyệt đối.
    payments: 25,
    payments_total: 180073600,
    // Tổng phải thu của 34 đơn ở sheet QUAN_LY_DON_HANG, chốt theo file ngày 16/08/2026.
    managed_orders_total: 320199383,
    opening_debt_total: 1256920982,
    official_debt_total: 1168465995,
    projected_debt_total: 1397046765,
  },
  authSessionHours: 720, // 30 ngày: nhân viên mở web là vào thẳng chấm công, không đăng nhập lại mỗi sáng (chị Hoa 03/12/2026)
  authMaxFailedLogins: 5,
  authLockMinutes: 15,
  commissionPercent: 1,
  commissionBasis: 'COLLECTED',
  allowSelfApproval: true,
  priceNeedsApproval: false,
};

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadConfig(db: D1Database): Promise<AppConfig> {
  const rows = await db.prepare('SELECT key, value_json FROM app_settings').all<{
    key: string;
    value_json: string;
  }>();
  const map = new Map((rows.results ?? []).map((r) => [r.key, r.value_json]));
  return {
    priceOverrideManagerThresholdPercent: parseJson(
      map.get('price_override.manager_threshold_percent'),
      DEFAULTS.priceOverrideManagerThresholdPercent,
    ),
    priceOverrideCeoThresholdPercent: parseJson(
      map.get('price_override.ceo_threshold_percent'),
      DEFAULTS.priceOverrideCeoThresholdPercent,
    ),
    blockOnDebtLimitExceeded: parseJson(
      map.get('debt.block_on_limit_exceeded'),
      DEFAULTS.blockOnDebtLimitExceeded,
    ),
    accountingPendingAlertHours: parseJson(
      map.get('accounting.pending_alert_hours'),
      DEFAULTS.accountingPendingAlertHours,
    ),
    reorderDefaultCycleDays: parseJson(
      map.get('reorder.default_cycle_days'),
      DEFAULTS.reorderDefaultCycleDays,
    ),
    activityCorrectionWindowMinutes: parseJson(
      map.get('activity.correction_window_minutes'),
      DEFAULTS.activityCorrectionWindowMinutes,
    ),
    reconciliationBaseline: parseJson(
      map.get('reconciliation.baseline'),
      DEFAULTS.reconciliationBaseline,
    ),
    // Dòng cài đặt cũ (12 tiếng, từ 16/08) đè mức 30 ngày nên nhân viên phải đăng nhập mỗi sáng (CEO 10/12): không giữ dưới 30 ngày.
    authSessionHours: Math.max(DEFAULTS.authSessionHours, parseJson(map.get('auth.session_hours'), DEFAULTS.authSessionHours)),
    authMaxFailedLogins: parseJson(map.get('auth.max_failed_logins'), DEFAULTS.authMaxFailedLogins),
    authLockMinutes: parseJson(map.get('auth.lock_minutes'), DEFAULTS.authLockMinutes),
    commissionPercent: parseJson(map.get('commission.percent'), DEFAULTS.commissionPercent),
    commissionBasis: parseJson(map.get('commission.basis'), DEFAULTS.commissionBasis),
    allowSelfApproval: parseJson(
      map.get('approval.allow_self_approve'),
      DEFAULTS.allowSelfApproval,
    ),
    priceNeedsApproval: parseJson(
      map.get('approval.price_override_required'),
      DEFAULTS.priceNeedsApproval,
    ),
  };
}

export const DEFAULT_CONFIG = DEFAULTS;
