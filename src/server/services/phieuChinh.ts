/**
 * Phiếu điều chỉnh công / KPI sau khi phát phiếu lương (CEO 05/12):
 * nhân viên giải trình → HCNS lập phiếu → người được giao duyệt → số tự đổi → phiếu lưu lại. Đã chi lương thì khóa.
 * File này chỉ có phép tính trên dữ liệu, không đọc ghi cơ sở dữ liệu.
 */
export type GiaiTrinh = {
  id: string;
  ky: string;
  ma: string;
  loai: 'cong' | 'kpi';
  ngay: string;
  noi: string;
  /** moi: chờ HCNS; lap: đã lập phiếu, chờ duyệt; xong: đã chỉnh; khong: không chỉnh. */
  st: 'moi' | 'lap' | 'xong' | 'khong';
  tl: string;
  by: string;
  at: string;
  tlName: string;
  tlAt: string;
};
/** Xác nhận gắn với đúng bản phiếu lương đã xem: phát lại hoặc số đổi thì phải xác nhận lại. */
export type XacNhan = { at: string; ph: string; tong: number };

export type DongPhieu = {
  ma: string;
  /** them / bot: một ngày công; muon: bỏ một lần đi muộn; kpi: tiền KPI nhập tay; kpiso: số KPI đã chốt. */
  kieu: 'them' | 'bot' | 'muon' | 'kpi' | 'kpiso';
  ngay: string;
  so: number;
  code: string;
  moi: number;
  cu: number;
};
export type DongLuong = {
  [k: string]: unknown;
  ma?: string;
  pc?: Record<string, number>;
  chiTiet?: [string, number][];
};
export type Hang = { ma: string; goc: number | null; truoc: DongLuong; sau: DongLuong };
export type Pdc = {
  id: string;
  so: number;
  ky: string;
  loai: 'Công' | 'KPI';
  dong: DongPhieu[];
  hang: Hang[];
  ly: string;
  gt: string;
  st: 'cho' | 'ok' | 'tra' | 'rut';
  tra: string;
  by: string;
  byName: string;
  at: string;
  duyetName: string;
  duyetAt: string;
};

export const SO_LUONG = ['cong', 'bua', 'lCong', 'pcT', 'ot', 'kpi', 'khac', 'thCt', 'wb', 'tong', 'bh', 'tnTT', 'thue', 'tu', 'mh', 'thucLinh'] as const;

type CC = { cong?: number; muon?: number; [k: string]: unknown };
type Ky = { st?: string; ph?: string; rows?: DongLuong[]; chi?: { list?: Record<string, { st?: string }> } };
export type HrNgan = {
  cc?: Record<string, Record<string, CC>>;
  thuong?: Record<string, Record<string, { kpi?: number; khac?: number }>>;
  payroll?: Record<string, Ky>;
  /** Mã phiếu đã áp vào số, để bấm duyệt lại không cộng hai lần. */
  pdcDa?: Record<string, boolean>;
  [k: string]: unknown;
};

export const daChi = (hr: HrNgan, ky: string, ma: string): boolean => hr.payroll?.[ky]?.chi?.list?.[ma]?.st === 'da';

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const tron = (v: number) => Math.round(v * 100) / 100;
const thangChu = (ky: string) => `${ky.slice(5)}/${ky.slice(0, 4)}`;

/** Cộng phần chênh (sau − trước) vào dòng phiếu lương đã chốt: chỉ đổi đúng phần phiếu điều chỉnh gây ra. */
export function congChenh(goc: DongLuong, truoc: DongLuong, sau: DongLuong): DongLuong {
  const r: DongLuong = { ...goc };
  for (const k of SO_LUONG) {
    const d = n(sau[k]) - n(truoc[k]);
    if (d) r[k] = tron(n(r[k]) + d);
  }
  const pc: Record<string, number> = { ...(r.pc ?? {}) };
  for (const k of new Set([...Object.keys(truoc.pc ?? {}), ...Object.keys(sau.pc ?? {})])) {
    const d = n(sau.pc?.[k]) - n(truoc.pc?.[k]);
    if (d) pc[k] = tron(n(pc[k]) + d);
  }
  r.pc = pc;
  if (r.chiTiet) {
    const tong = (L: [string, number][] | undefined, ten: string) => (L ?? []).filter((x) => x[0] === ten).reduce((a, x) => a + n(x[1]), 0);
    const ds = r.chiTiet.map((x) => [x[0], x[1]] as [string, number]);
    for (const ten of new Set([...(truoc.chiTiet ?? []), ...(sau.chiTiet ?? [])].map((x) => x[0]))) {
      const d = tong(sau.chiTiet, ten) - tong(truoc.chiTiet, ten);
      if (!d) continue;
      const i = ds.findIndex((x) => x[0] === ten);
      if (i < 0) ds.push([ten, tron(d)]);
      else ds[i] = [ten, tron(n(ds[i]?.[1]) + d)];
    }
    r.chiTiet = ds.filter((x) => x[1]);
  }
  return r;
}

/** Áp phiếu vào ngăn nhân sự (chấm công chốt, tiền KPI, dòng phiếu lương). Sai điều kiện thì ném lỗi, không ghi gì. */
export function apPhieu(hr: HrNgan, p: Pdc): void {
  if (hr.pdcDa?.[p.id]) return;
  const ky = p.ky;
  for (const ma of new Set(p.dong.map((x) => x.ma))) {
    if (daChi(hr, ky, ma)) throw new Error(`${ma} đã được trả lương tháng ${thangChu(ky)}, không chỉnh được nữa`);
    for (const d of p.dong.filter((x) => x.ma === ma)) {
      if (d.kieu === 'kpi') {
        const t = ((hr.thuong ??= {})[ky] ??= {});
        t[ma] = { khac: 0, ...t[ma], kpi: d.moi };
      } else if (d.kieu !== 'kpiso') {
        const cc = hr.cc?.[ky]?.[ma];
        if (!cc) throw new Error(`${ma} chưa có dòng chốt công tháng ${thangChu(ky)}`);
        if (d.kieu === 'muon') cc.muon = Math.max(0, n(cc.muon) - 1);
        else cc.cong = Math.max(0, tron(n(cc.cong) + (d.kieu === 'them' ? d.so : -d.so)));
      }
    }
    const kyLuong = hr.payroll?.[ky];
    const i = kyLuong?.rows?.findIndex((r) => r?.ma === ma) ?? -1;
    if (!kyLuong?.rows || i < 0) continue;
    const h = p.hang.find((x) => x.ma === ma);
    const cu = kyLuong.rows[i] as DongLuong;
    if (!h || h.goc === null || Math.abs(n(cu.thucLinh) - h.goc) > 0.5) throw new Error(`Bảng lương của ${ma} đã đổi sau khi lập phiếu. Trả lại phiếu để lập lại.`);
    kyLuong.rows[i] = congChenh(cu, h.truoc, h.sau);
  }
  (hr.pdcDa ??= {})[p.id] = true;
}

/**
 * Đã trả lương thì chốt tháng của người đó: bản ghi mới (từ màn hình đang mở) không được đổi chấm công chốt, KPI,
 * dòng phiếu lương của người đã chi, cũng không xóa được kỳ lương. Bỏ đánh dấu "Đã chi" (bấm nhầm) vẫn làm được.
 */
export function giuKyDaTra(cu: HrNgan, moi: HrNgan): void {
  for (const [ky, p] of Object.entries(cu.payroll ?? {})) {
    const mas = Object.keys(p?.chi?.list ?? {}).filter((ma) => daChi(cu, ky, ma));
    if (!mas.length) continue;
    const m = ((moi.payroll ??= {})[ky] ??= structuredClone(p));
    for (const ma of mas) {
      const rCu = p.rows?.find((r) => r?.ma === ma);
      if (rCu) {
        const rows = (m.rows ??= []);
        const i = rows.findIndex((r) => r?.ma === ma);
        if (i < 0) rows.push(rCu);
        else rows[i] = rCu;
      }
      for (const k of ['cc', 'thuong'] as const) {
        const truoc = cu[k]?.[ky]?.[ma];
        const bang = ((moi[k] ??= {})[ky] ??= {}) as Record<string, unknown>;
        if (truoc) bang[ma] = truoc;
        else delete bang[ma];
      }
    }
  }
}
