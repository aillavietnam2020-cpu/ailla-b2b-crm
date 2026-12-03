/**
 * Phiếu lên chính thức (CEO duyệt demo 03/12). Hàm thuần để kiểm thử; đọc ghi ở routes/luong.ts (ngăn 'luong').
 * Hành chính nhân sự lập (đánh giá thử việc, hợp đồng, bậc, lương, mức đóng bảo hiểm), CEO duyệt một lần.
 */
export type CtPhieu = {
  id: string;
  ma: string;
  ten: string;
  st: 'cho' | 'ok' | 'tra';
  /** Ngày lên chính thức. Tháng đó lương chia theo ngày làm việc trước / từ ngày này. */
  tu: string;
  loai: string;
  soHd: string;
  ky: string;
  het: string;
  vt: string;
  bac: string;
  /** Lương cứng HCNS điền khi khác thang (0 = theo thang). */
  deal: number;
  ly: string;
  /** Lương cứng mới và mức đóng bảo hiểm sau khi duyệt; lương, mức đóng đang áp dụng lúc thử việc. */
  luong: number;
  nenBH: number;
  luongCu: number;
  nenBHCu: number;
  nx: string;
  tra: string;
  by: string;
  byName: string;
  at: string;
  duyetName: string;
  duyetAt: string;
};

export const CT_KHONG_HAN = 'HĐLĐ không xác định thời hạn';
export const CT_LOAI = ['HĐLĐ xác định thời hạn', CT_KHONG_HAN] as const;

export function kiemCt(p: { tu: string; loai: string; het: string; deal: number; ly: string }): string | null {
  if (p.loai !== CT_KHONG_HAN && !(p.het > p.tu)) return 'Ngày hết hạn hợp đồng phải sau ngày lên chính thức';
  if (p.deal > 0 && !p.ly) return 'Lương cứng khác thang bảng lương thì phải ghi lý do';
  return null;
}

const ngayTruoc = (ngay: string, n: number) => new Date(Date.parse(ngay + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
const vn = (x: string) => `${x.slice(8)}/${x.slice(5, 7)}/${x.slice(0, 4)}`;

/** Nhắc Hành chính nhân sự khi còn đúng 15 ngày hết thử việc mà chưa có phiếu (đang chờ hoặc đã duyệt). */
export function nhacCt(
  staff: { ma: string; ten: string; tt?: string }[],
  ns: Record<string, { hd?: { hetTV?: string } } | undefined>,
  phieu: Pick<CtPhieu, 'ma' | 'st'>[],
  homNay: string,
): string[] {
  const co = new Set(phieu.filter((p) => p.st !== 'tra').map((p) => p.ma));
  return staff.flatMap((s) => {
    const het = ns[s.ma]?.hd?.hetTV ?? '';
    return s.tt === 'Thử việc' && !co.has(s.ma) && /^\d{4}-\d{2}-\d{2}$/.test(het) && homNay === ngayTruoc(het, 15)
      ? [`${s.ten} hết thử việc ngày ${vn(het)} (còn 15 ngày), chưa có phiếu lên chính thức`]
      : [];
  });
}
