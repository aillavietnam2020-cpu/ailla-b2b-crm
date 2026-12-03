/**
 * Nghỉ thai sản (CEO duyệt demo 03/12). Hàm thuần để kiểm thử; đọc ghi ở routes/thaiSan.ts.
 * Hành chính nhân sự lập, CEO duyệt. Công ty không trả lương trong thời gian nghỉ (bảo hiểm xã hội trả).
 * 6 tháng; con thứ hai 7 tháng; sinh đôi trở lên mỗi con thêm 1 tháng; nghỉ trước sinh tối đa 2 tháng;
 * đi làm sớm khi đã nghỉ ít nhất 4 tháng. Hồ sơ: người lao động nộp trong 45 ngày kể từ ngày hết nghỉ.
 */
export type TsSt = 'cho' | 'tra' | 'ok' | 'xong' | 'huy';
export type TsDot = {
  id: string;
  ma: string;
  ten: string;
  st: TsSt;
  duSinh: string;
  tu: string;
  /** Con thứ mấy (3 = từ ba trở lên) và số con sinh lần này. */
  thu: number;
  so: number;
  mo: boolean;
  banGiao: string;
  /** Lương đóng bảo hiểm bình quân 6 tháng, mức tham chiếu: chỉ để ước tính tiền bảo hiểm trả. */
  luongBh: number;
  mucTc: number;
  /** Ngày sinh thực tế, ngày xin đi làm sớm ('' = chưa có). */
  sinh: string;
  som: string;
  /** Bước đang làm 0..5. */
  buoc: number;
  /** Việc đã tích, khóa 'bước-thứ tự'. */
  viec: Record<string, { by: string; at: string }>;
  tra: string;
  by: string;
  byName: string;
  at: string;
  duyetName: string;
  duyetAt: string;
  nk: { at: string; ai: string; viec: string }[];
};

/** Số việc phải tích của từng bước (chữ hiển thị ở hub/src/thaisan.js). */
export const SO_VIEC = [4, 3, 3, 4, 3, 2];

/** Cộng tháng rồi cộng ngày; ngày 31 sang tháng ngắn thì lấy ngày cuối tháng. */
export function them(ngay: string, thang: number, them = 0): string {
  const [y, m, d] = ngay.split('-').map(Number) as [number, number, number];
  const cuoi = new Date(Date.UTC(y, m + thang, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + thang, Math.min(d, cuoi) + them)).toISOString().slice(0, 10);
}

export const soThang = (d: { thu: number; so: number }) => 6 + (d.thu === 2 ? 1 : 0) + Math.max(0, d.so - 1);

type Moc = Pick<TsDot, 'duSinh' | 'tu' | 'thu' | 'so' | 'mo' | 'sinh' | 'som' | 'luongBh' | 'mucTc'>;
export function mocTs(d: Moc) {
  const thang = soThang(d);
  const duKien = them(d.tu, thang);
  /** Ngày đi làm lại; nghỉ trong khoảng [tu, lai). */
  const lai = d.som || duKien;
  const het = them(lai, 0, -1);
  const hetDu = them(duKien, 0, -1);
  return {
    thang,
    lai,
    het,
    hanNld: them(hetDu, 0, 45),
    hanDuongSuc: them(hetDu, 0, 30),
    ngayDuongSuc: d.so > 1 ? 10 : d.mo ? 7 : 5,
    /** Ngày con tròn 12 tháng: hết chế độ nuôi con. */
    hetNuoi: them(d.sinh || d.duSinh, 12),
    baoHiem: d.luongBh * thang,
    motLan: 2 * d.mucTc * d.so,
  };
}

export function kiemDot(d: { duSinh: string; tu: string }): string | null {
  if (d.tu < them(d.duSinh, -2)) return 'Chỉ được nghỉ trước sinh tối đa 2 tháng';
  if (d.tu > d.duSinh) return 'Ngày bắt đầu nghỉ đang sau ngày dự sinh';
  return null;
}

export function kiemSom(d: Moc, som: string): string | null {
  if (!som) return null;
  if (som < them(d.tu, 4)) return `Đi làm sớm chỉ được sau khi nghỉ ít nhất 4 tháng (từ ${vn(them(d.tu, 4))})`;
  if (som >= them(d.tu, soThang(d))) return 'Ngày này không sớm hơn ngày đi làm lại dự kiến';
  return null;
}

const vn = (x: string) => `${x.slice(8)}/${x.slice(5, 7)}/${x.slice(0, 4)}`;

const hieuLuc = (d: TsDot) => d.st === 'ok' || d.st === 'xong';
export const dangNghi = (d: TsDot, ngay: string) => hieuLuc(d) && ngay >= d.tu && ngay < mocTs(d).lai;
/** Đã đi làm lại và con chưa tròn 12 tháng: giảm 60 phút mỗi ngày. */
export const dangNuoi = (d: TsDot, ngay: string) => {
  if (!hieuLuc(d)) return false;
  const m = mocTs(d);
  return ngay >= m.lai && ngay < m.hetNuoi;
};

/** Hai đợt của một người có chồng thời gian không (đợt đã hủy không tính). */
export function trungDot(list: TsDot[], moi: Moc & { ma: string; id?: string }): boolean {
  const b = mocTs(moi).lai;
  return list.some((d) => d.ma === moi.ma && d.id !== moi.id && d.st !== 'huy' && moi.tu < mocTs(d).lai && d.tu < b);
}

/** Lời nhắc Hành chính nhân sự đúng ngày (chạy mỗi ngày một lần). */
export function nhacTs(list: TsDot[], homNay: string): string[] {
  const out: string[] = [];
  for (const d of list) {
    if (!hieuLuc(d)) continue;
    const m = mocTs(d);
    const chuaNop = d.st === 'ok' && d.buoc <= 3 && !d.viec['3-0'];
    if (homNay === them(d.tu, 0, -3) && d.buoc === 0) out.push(`${d.ten} nghỉ thai sản từ ${vn(d.tu)}: còn 3 ngày, kiểm việc chuẩn bị và bàn giao`);
    if (homNay === them(m.lai, 0, -15)) out.push(`${d.ten} đi làm lại ngày ${vn(m.lai)} (còn 15 ngày): chuẩn bị bố trí việc, báo tăng bảo hiểm`);
    if (chuaNop && (homNay === them(m.hanNld, 0, -7) || homNay === them(m.hanNld, 0, 1)))
      out.push(`${d.ten}: hạn nộp hồ sơ thai sản ${vn(m.hanNld)}${homNay > m.hanNld ? ' đã qua' : ' còn 7 ngày'}`);
    if (homNay === m.hetNuoi) out.push(`${d.ten}: con tròn 12 tháng, hết chế độ giảm 60 phút mỗi ngày`);
  }
  return out;
}
