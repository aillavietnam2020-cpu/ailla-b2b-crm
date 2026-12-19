import * as XLSX from 'xlsx';
import type { Env as Bindings } from '../env';
import { unpack } from '../lib/pack';
import { themNgayTuKho } from '../lib/khoThang';
import { loadFiles, saveFile, type BcFile } from './bcFiles';

/**
 * Lưu báo cáo tháng lên Drive (chị Hoa duyệt 19/12/2026, mẫu T10/T11 đã gửi chị).
 * Ngày 2 hằng tháng web tự lập 3 file Excel của tháng trước và cất vào Drive "Báo cáo kênh (web ABOS)" › YYYY-MM › "Số liệu web ABOS":
 * số liệu trang Facebook, chi phí quảng cáo Facebook (cộng thuế 10%), quảng cáo theo video. Lập lại thì thêm bản mới, không ghi đè bản cũ.
 */
export const LUU_KENH = 'luu';
const NHOM = 'Số liệu web ABOS';
const ACC_TEN: Record<string, string> = { '1056409566271847': 'BI 3 PAGE' };

type Row = Array<string | number>;
type Ads = { ad_id?: string; ad?: string; camp?: string; acc?: string; video_id?: string };

async function blob<T>(db: D1Database, key: string): Promise<T | null> {
  const r = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(key).first<{ data: string }>();
  if (!r) return null;
  try {
    return JSON.parse(await unpack(r.data)) as T;
  } catch {
    return null;
  }
}

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const tron = (n: unknown) => Math.round(Number(n) || 0);

function sheet(title: string, note: string, cols: string[], rows: Row[], total?: Row): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([[title], [note], [], cols, ...rows, ...(total ? [total] : [])]);
  ws['!cols'] = cols.map((c, i) => ({ wch: Math.min(60, Math.max(c.length, ...rows.slice(0, 300).map((r) => String(r[i] ?? '').length), 8) + 3) }));
  return ws;
}

function book(sheets: Array<[string, XLSX.WorkSheet]>): string {
  const wb = XLSX.utils.book_new();
  for (const [n, ws] of sheets) XLSX.utils.book_append_sheet(wb, ws, n);
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;
}

const cong = (rows: Row[], i: number) => rows.reduce((s, r) => s + (Number(r[i]) || 0), 0);

/** Lập 3 file của tháng `ky` (YYYY-MM) từ số đang có trên web (kể cả kho tháng). File nào không có số thì bỏ. */
export async function lapBaoCaoThang(db: D1Database, ky: string, lapNgay: string): Promise<Array<{ name: string; data: string }>> {
  const MM = `${ky.slice(5, 7)}/${ky.slice(0, 4)}`;
  const NOTE = `Web ABOS tự lập ngày ${dm(lapNgay)}. Số lấy từ web, không sửa tay.`;
  const inKy = (d: string) => d.startsWith(ky);
  const out: Array<{ name: string; data: string }> = [];

  // 1. Số liệu trang Facebook
  const kenh = await blob<{ pages?: Record<string, { name?: string; days?: Record<string, number[]> }> }>(db, 'kenh_fb');
  const ML = ['Lượt hiển thị nội dung', 'Lượt xem video', 'Thời gian xem video (phút)', 'Tương tác bài viết', 'Theo dõi mới', 'Bỏ theo dõi', 'Lượt xem trang'];
  const vals = (x: number[]) => Array.from({ length: 7 }, (_, i) => (i === 2 ? Math.round((Number(x[i]) || 0) / 60000) : tron(x[i])));
  const tong: Row[] = [];
  const ngay: Row[] = [];
  for (const p of Object.values(kenh?.pages ?? {})) {
    const ds = Object.keys(p.days ?? {}).filter(inKy).sort();
    if (!ds.length) continue;
    const s = [0, 0, 0, 0, 0, 0, 0];
    for (const d of ds) {
      const v = vals(p.days![d]);
      v.forEach((x, i) => (s[i] += x));
      ngay.push([p.name ?? '', dm(d), ...v]);
    }
    tong.push([p.name ?? '', ...s]);
  }
  if (tong.length) {
    tong.sort((a, b) => Number(b[1]) - Number(a[1]));
    out.push({
      name: `${ky} So lieu trang Facebook.xlsx`,
      data: book([
        ['Cộng cả tháng', sheet(`Số liệu trang Facebook – Tháng ${MM} – cộng cả tháng`, NOTE, ['Trang', ...ML], tong, ['Cộng tất cả trang', ...ML.map((_, i) => cong(tong, i + 1))])],
        ['Theo từng ngày', sheet(`Số liệu trang Facebook – Tháng ${MM} – theo từng trang, từng ngày`, NOTE, ['Trang', 'Ngày', ...ML], ngay)],
      ]),
    });
  }

  // 2. Chi phí quảng cáo Facebook (cộng thuế 10% = tiền đã chạy × 1,1)
  const ads = await blob<{ days?: Record<string, { fb?: Array<Record<string, unknown>> }>; acc_info?: Array<{ account?: string; name?: string }> }>(db, 'ads_fb');
  const acc: Record<string, string> = { ...ACC_TEN };
  for (const a of ads?.acc_info ?? []) if (a.account) acc[a.account] = a.name || a.account;
  const days = ads?.days ?? {};
  await themNgayTuKho(db, 'ads_fb', days, `${ky}-01`);
  const byAcc = new Map<string, number>();
  const byDay = new Map<string, number>();
  const det: Row[] = [];
  for (const d of Object.keys(days).filter(inKy).sort()) {
    for (const r of days[d]?.fb ?? []) {
      const sp = tron(r.spend);
      if (!sp && !r.messages) continue;
      const a = acc[String(r.account)] ?? String(r.account ?? '');
      det.push([dm(d), a, String(r.campaign ?? ''), sp, Math.round(sp * 1.1), tron(r.impressions), tron(r.clicks), tron(r.messages), tron(r.leads), tron(r.purchase)]);
      byAcc.set(a, (byAcc.get(a) ?? 0) + sp);
      byDay.set(d, (byDay.get(d) ?? 0) + sp);
    }
  }
  if (det.length) {
    const ra: Row[] = [...byAcc].sort((x, y) => y[1] - x[1]).map(([a, v]) => [a, v, Math.round(v * 1.1)]);
    const rd: Row[] = [...byDay].map(([d, v]) => [dm(d), v, Math.round(v * 1.1)]);
    const sum = (rs: Row[]): Row => ['Cộng', cong(rs, 1), cong(rs, 2)];
    out.push({
      name: `${ky} Chi phi quang cao Facebook.xlsx`,
      data: book([
        ['Cộng theo tài khoản', sheet(`Chi phí quảng cáo Facebook – Tháng ${MM} – theo tài khoản`, `${NOTE} Cộng thuế 10% = tiền đã chạy × 1,1.`, ['Tài khoản quảng cáo', 'Tiền đã chạy', 'Cộng thuế 10%'], ra, sum(ra))],
        ['Cộng theo ngày', sheet(`Chi phí quảng cáo Facebook – Tháng ${MM} – theo ngày`, NOTE, ['Ngày', 'Tiền đã chạy', 'Cộng thuế 10%'], rd, sum(rd))],
        ['Chi tiết chiến dịch', sheet(`Chi phí quảng cáo Facebook – Tháng ${MM} – từng ngày, từng chiến dịch`, NOTE, ['Ngày', 'Tài khoản', 'Chiến dịch', 'Tiền đã chạy', 'Cộng thuế 10%', 'Hiển thị', 'Bấm vào', 'Tin nhắn', 'Để lại số', 'Mua'], det)],
      ]),
    });
  }

  // 3. Quảng cáo theo video
  const vid = await blob<{ ads?: Ads[]; days?: Record<string, Array<[string, number, number, number]>> }>(db, 'ads_video');
  const vdays = vid?.days ?? {};
  const { khos } = await themNgayTuKho(db, 'ads_video', vdays, `${ky}-01`);
  const info = new Map<string, Ads>();
  for (const a of [...(vid?.ads ?? []), ...khos.flatMap((k) => (k.ads as Ads[] | undefined) ?? [])]) if (a.ad_id && !info.has(a.ad_id)) info.set(a.ad_id, a);
  const agg = new Map<string, [number, number, number]>();
  const vday: Row[] = [];
  for (const d of Object.keys(vdays).filter(inKy).sort()) {
    for (const r of vdays[d] ?? []) {
      const g = agg.get(r[0]) ?? [0, 0, 0];
      g[0] += Number(r[1]) || 0;
      g[1] += Number(r[2]) || 0;
      g[2] += Number(r[3]) || 0;
      agg.set(r[0], g);
      const i = info.get(r[0]) ?? {};
      vday.push([dm(d), i.ad ?? r[0], i.camp ?? '', tron(r[1]), tron(r[2]), tron(r[3])]);
    }
  }
  if (agg.size) {
    const rows: Row[] = [...agg].sort((x, y) => y[1][0] - x[1][0]).map(([ad, [sp, od, rv]]) => {
      const i = info.get(ad) ?? {};
      return [i.ad ?? ad, i.camp ?? '', acc[i.acc ?? ''] ?? i.acc ?? '', i.video_id ?? '', Math.round(sp), Math.round(od), Math.round(rv), rv ? `${Math.round((sp / rv) * 100)}%` : ''];
    });
    out.push({
      name: `${ky} Quang cao theo video.xlsx`,
      data: book([
        ['Cộng theo video', sheet(`Quảng cáo theo video – Tháng ${MM}`, NOTE, ['Quảng cáo', 'Chiến dịch', 'Tài khoản', 'Mã video', 'Chi phí', 'Số đơn', 'Doanh số', 'Chi phí / doanh số'], rows, ['Cộng', '', '', '', cong(rows, 4), cong(rows, 5), cong(rows, 6), ''])],
        ['Theo từng ngày', sheet(`Quảng cáo theo video – Tháng ${MM} – từng ngày`, NOTE, ['Ngày', 'Quảng cáo', 'Chiến dịch', 'Chi phí', 'Số đơn', 'Doanh số'], vday)],
      ]),
    });
  }
  return out;
}

/** Lập và cất lên Drive. Trả danh sách file vừa lưu. */
export async function luuBaoCaoThang(env: Bindings, ky: string, byName: string, vai: string, byId: string): Promise<BcFile[]> {
  const hom = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const files = await lapBaoCaoThang(env.DB, ky, hom);
  const saved: BcFile[] = [];
  for (const f of files) {
    saved.push(
      await saveFile(env, { ky, kenh: LUU_KENH, loai: 'tinh', nhom: NHOM, name: f.name, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', data: f.data }, byName, vai, byId),
    );
  }
  return saved;
}

/** Cron: 9 giờ sáng ngày 2 (giờ Việt Nam) lưu tháng trước, một lần mỗi tháng. Lỗi thì 9 giờ hôm sau thử lại (tới ngày 5). */
export async function cronBaoCaoThang(env: Bindings, now = Date.now()): Promise<string> {
  const vn = new Date(now + 7 * 3_600_000);
  const ngay = vn.getUTCDate();
  if (ngay < 2 || ngay > 5 || vn.getUTCHours() !== 9 || vn.getUTCMinutes() >= 15) return '';
  const truoc = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  if ((await loadFiles(env.DB)).some((f) => f.kenh === LUU_KENH && f.ky === truoc && f.vai === 'Tự động')) return '';
  const saved = await luuBaoCaoThang(env, truoc, 'Web ABOS', 'Tự động', '');
  return `${truoc}: ${saved.length} file`;
}
