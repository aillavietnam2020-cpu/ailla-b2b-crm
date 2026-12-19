import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv, Env } from '../env';
import { badRequest, forbidden, ok } from '../lib/http';
import { requirePermission } from '../middleware/rbac';
import { slugHoa } from '../lib/seoLuat';
import { goiY, kem15, moiBai, vietBai } from './seo';
import khaoSat from '../lib/seoKhaoSat.json';

/**
 * Agent SEO (trang "Tiến trình SEO", CEO duyệt bản xem thử 19/12/2026).
 * Mỗi sáng 7:15 (cron Worker sẵn có, không cần máy riêng): tìm từ khóa mới từ gợi ý tìm kiếm Google và câu khách hỏi Zalo,
 * ghi vào bảng ở trạng thái "Chờ duyệt"; rồi viết bài cho từ khóa CEO đã duyệt (số bài/ngày theo Cài đặt agent),
 * bài viết xong để "Chờ duyệt" ở trang Duyệt & đăng (chấm 15 điểm, lọc từ cấm như bài viết tay). Không tự đăng lên web.
 * Lượt tìm, độ khó, thứ hạng: chưa có nguồn số thật nên để trống (không đoán) tới khi nối Google Search Console.
 * Dữ liệu nằm trong bảng seo_so có sẵn (dòng k = 'agent'), không thêm bảng.
 */

export type TuKhoa = {
  id: string; tu: string; nhom: string; nguon: string; luc: string;
  tt: 'cho' | 'duyet' | 'viet' | 'bai' | 'bo';
  bai?: string; ngayViet?: string; loi?: string;
  /** Từ khóa chính của một cụm (bảng khảo sát TAKI Phần 4): tên cụm, kênh, ưu tiên 1 làm trước / 2 làm sau. */
  cum?: string; kenh?: string; uu?: number; luu?: string;
};
/** Cụm từ khóa = 1 bài hoặc 1 trang. Từ phụ agent tìm thêm mỗi ngày gắn vào cụm (moi = lúc tìm thấy). */
export type Cum = {
  ten: string; nhom: string; kenh: string; chinh: string; pheu: string; trang: string; dan: string; sp: string; uu: number; ghi: string;
  phu: Array<{ tu: string; yd?: string; pheu?: string; ghi?: string; moi?: string; nguon?: string }>;
};
/** Đề xuất trong báo cáo tuần: chị bấm Đồng ý thì agent làm (đổi số bài/ngày, duyệt cụm), Góp ý thì ghi lại. */
export type DeXuat = { id: string; loai: 'baiNgay' | 'cum'; tieu: string; lyDo: string; gt: number | string[]; tt: 'cho' | 'dong_y' | 'gop_y'; gopY?: string; luc?: string };
export type BaoCao = {
  tuan: string; tu: string; den: string; luc: string;
  so: { viet: number; duyet: number; lanDau: number; dang: number; dangSua: number; choDuyet: number; tuMoi: number; cumTuMoi: number; cumChuaViet: number; baiNgay: number };
  dx: DeXuat[];
  /** Lúc đã nhắn chị qua trợ lý (mỗi tuần một lần). */
  daNhan?: string;
};
export type AgentSeo = {
  tamDung?: boolean; baiNgay?: number; lanCuoi?: string; dangChay?: string; khaoSat?: string;
  tk: TuKhoa[]; nk: Array<{ luc: string; chu: string }>; cum?: Cum[];
  /** Báo cáo tuần (mới nhất cuối, giữ 12 tuần); lời chị dặn chung; bối cảnh ảnh bìa gửi ChatGPT. */
  bc?: BaoCao[]; dan?: Array<{ luc: string; chu: string }>; anh?: Partial<Record<LoaiAnh, string>>;
};
export type LoaiAnh = 'chung' | 'aibio' | 'kienThuc' | 'daiLy' | 'banLe';
/** Bối cảnh ảnh bìa mặc định (chị Hoa duyệt demo 19/12): chỉ cho bối cảnh, ChatGPT tự sáng tạo bố cục. Chị sửa được ở Cài đặt agent. */
export const ANH_MAC_DINH: Record<LoaiAnh, string> = {
  chung: 'AILLA Việt Nam: hàng gia dụng giặt giũ, chăm sóc nhà cửa. Tagline "Cùng Mẹ chăm sóc cả gia đình". Khách chính là các mẹ, gia đình có con nhỏ. Đây là ảnh bìa bài viết trên web ailla.vn, cỡ 1200x630, cần nổi bật, đẹp, nhìn là nhớ thương hiệu. Trên ảnh có: tiêu đề bài (tiếng Việt, viết đúng chính tả như gửi kèm), logo AILLA (dùng đúng file gửi kèm, không vẽ lại, không đổi màu), hotline 0342.251.604, ailla.vn.',
  aibio: 'Bài về côn trùng, sản phẩm AiBio. Người đọc đang khó chịu vì muỗi, ruồi trong nhà và lo hóa chất độc cho con. Ảnh phải trấn an: nhà yên, sạch, an toàn cho bé, cảm giác sinh học, tự nhiên. Không vẽ côn trùng to gây sợ, không khói thuốc, không chữ "diệt".',
  kienThuc: 'Bài chia sẻ kiến thức (cẩm nang, mẹo nhà sạch). Người đọc đang tìm cách tự xử lý một vấn đề trong nhà. Ảnh như bìa tạp chí gia đình: gần gũi, dễ hiểu, cho thấy đúng vấn đề của bài và cảm giác "làm được". Thương hiệu xuất hiện nhẹ nhàng, không quảng cáo nặng, không tin tuyển dụng.',
  daiLy: 'Bài tuyển đại lý, NPP, cộng tác viên. Người đọc là người bán online, chủ cửa hàng muốn thêm nguồn hàng. Ảnh năng động, chuyên nghiệp, cảm giác cơ hội kinh doanh, có lời mời "Đăng ký làm đại lý" kèm hotline. Không ghi thu nhập, chiết khấu, giá sỉ, không vẽ tiền.',
  banLe: 'Bài bán lẻ (giới thiệu sản phẩm, mua ở đâu). Người đọc sắp mua. Ảnh ấm áp, gia đình, cho thấy kết quả dùng sản phẩm (quần áo thơm, máy giặt sạch). Dùng ảnh chụp thật của sản phẩm gửi kèm, giữ nguyên bao bì, không tự vẽ chai lọ. Có hotline đặt hàng.',
};

/** 6 nhóm theo 5 sản phẩm đang bán chạy và tệp B2B (DNA 5.2), chị Hoa chốt 19/12 theo bảng khảo sát TAKI Phần 4.
 *  goc: câu gốc hỏi gợi ý Google (bỏ "tẩy lồng" vì Google không gợi ý gì); nhan: chữ phải có để đúng nhóm. */
export const NHOM: Array<{ ten: string; goc: string[]; nhan: RegExp; web: string; sanPham: string }> = [
  { ten: 'Tẩy lồng máy giặt', goc: ['bột tẩy lồng máy giặt', 'vệ sinh lồng máy giặt', 'máy giặt bị hôi', 'máy giặt có cặn bẩn', 'tẩy mốc gioăng cao su máy giặt', 'vệ sinh máy giặt cửa ngang'], nhan: /máy giặt|lồng giặt|gioăng/, web: 'Bán lẻ', sanPham: 'Bột tẩy lồng máy giặt AILLA 300g' },
  { ten: 'Nước giặt', goc: ['nước giặt', 'nước giặt xả', 'nước giặt thơm lâu', 'nước giặt xả 2 trong 1', 'nước giặt cho bé', 'quần áo bị hôi'], nhan: /nước giặt|nước xả|xả vải|quần áo/, web: 'Bán lẻ', sanPham: 'Nước giặt xả AILLA' },
  { ten: 'Tinh dầu giặt sấy', goc: ['tinh dầu giặt sấy', 'tinh dầu thơm quần áo', 'xả vải khô', 'cách giữ quần áo thơm lâu', 'nước hoa xịt quần áo', 'tinh dầu giặt'], nhan: /tinh dầu|xả vải khô|thơm quần áo|quần áo thơm|nước hoa/, web: 'Bán lẻ', sanPham: 'Tinh dầu giặt sấy AILLA' },
  { ten: 'Xịt muỗi sinh học', goc: ['xịt đuổi muỗi', 'bình xịt muỗi', 'xịt muỗi sinh học', 'cách đuổi muỗi', 'xịt muỗi cho bé', 'nhà nhiều muỗi'], nhan: /muỗi/, web: 'Bán lẻ', sanPham: 'Bình xịt muỗi sinh học AiBio' },
  { ten: 'Xịt ruồi sinh học', goc: ['xịt đuổi ruồi', 'bình xịt ruồi', 'xịt ruồi sinh học', 'cách đuổi ruồi', 'nhà nhiều ruồi', 'thuốc diệt ruồi'], nhan: /ruồi/, web: 'Bán lẻ', sanPham: 'Bình xịt ruồi sinh học AiBio' },
  { ten: 'Tuyển đại lý, NPP', goc: ['nhập sỉ nước giặt', 'đại lý nước giặt', 'nhà phân phối nước giặt', 'nguồn hàng sỉ', 'kinh doanh online bán gì', 'tuyển đại lý', 'tuyển cộng tác viên bán hàng online', 'mở đại lý'], nhan: /nước giặt|gia dụng|online|đại lý|cộng tác viên|nguồn hàng|tuyển sỉ|nhà phân phối/, web: 'Tuyển đối tác', sanPham: '' },
];
/** Cụm của một từ mới (luật của bảng khảo sát, phan-loai.mjs 19/12): thứ tự quan trọng, dòng cuối của mỗi nhóm hứng phần còn lại. */
const CUM_LUAT: Record<string, Array<[RegExp, string]>> = {
  'Tẩy lồng máy giặt': [[/hôi|mùi/, 'Máy giặt bị hôi: nguyên nhân và cách xử lý'], [/gioăng|mốc/, 'Gioăng cao su máy giặt bị mốc, bẩn'], [/cặn bẩn|bẩn/, 'Máy giặt có cặn bẩn, làm bẩn quần áo'],
    [/bột|viên|nước vệ sinh|vệ sinh máy giặt loại nào|review vệ sinh/, 'Bột/viên vệ sinh lồng máy giặt loại nào tốt'], [/cửa ngang|cửa trước/, 'Cách vệ sinh máy giặt cửa ngang'], [/cửa trên|cửa đứng/, 'Cách vệ sinh máy giặt cửa trên'], [/./, 'Cách vệ sinh máy giặt tại nhà đúng cách']],
  'Xịt ruồi sinh học': [[/ruồi giấm/, 'Ruồi giấm trong nhà: cách đuổi'], [/nhà.*nhiều ruồi|tại sao.*ruồi|ruồi.*do đâu|nhà có nhiều ruồi/, 'Nhà nhiều ruồi: vì sao và cách xử lý'], [/cách đuổi ruồi|xịt gì|cách làm|cách pha|cách sử dụng/, 'Cách đuổi ruồi tại nhà'], [/./, 'Bình xịt đuổi ruồi sinh học']],
  'Xịt muỗi sinh học': [[/muỗi mắt/, 'Muỗi mắt trong nhà'], [/cho bé|sơ sinh|tuổi|tháng/, 'Xịt chống muỗi cho bé'], [/nhà.*nhiều muỗi|tại sao.*muỗi|muỗi.*do đâu|nhà tắm/, 'Nhà nhiều muỗi: vì sao và cách xử lý'], [/cách đuổi|cách làm/, 'Cách đuổi muỗi tự nhiên tại nhà'], [/./, 'Bình xịt muỗi sinh học an toàn']],
  'Nước giặt': [[/sỉ|đại lý|nhà phân phối|tổng kho|công ty|gia công/, 'Nhập sỉ, làm đại lý nước giặt'], [/quần áo bị hôi|hôi/, 'Quần áo bị hôi sau khi giặt'], [/cho bé|trẻ sơ sinh/, 'Nước giặt xả cho bé'], [/thơm lâu/, 'Nước giặt thơm lâu'],
    [/nước giặt xả|nước xả/, 'Nước giặt xả 2 trong 1: là gì, loại nào tốt'], [/giá|mua/, 'Nước giặt giá tốt, mua ở đâu'], [/tốt|so sánh|review|an toàn/, 'Nước giặt loại nào tốt'], [/./, 'Nước giặt: là gì, cách dùng đúng']],
  'Tinh dầu giặt sấy': [[/xả vải khô/, 'Xả vải khô: là gì, cách dùng'], [/tinh dầu giặt|tinh dầu sấy/, 'Tinh dầu giặt sấy: là gì, cách dùng, loại nào tốt'], [/./, 'Cách giữ quần áo thơm lâu']],
  'Tuyển đại lý, NPP': [[/nước giặt/, 'Nhập sỉ, làm đại lý nước giặt'], [/cộng tác viên/, 'Tuyển cộng tác viên bán hàng online'], [/kinh doanh online|bán hàng online|nên bán/, 'Kinh doanh online nên bán gì (không cần vốn lớn)'],
    [/tuyển đại lý|tuyển sỉ|mở đại lý/, 'Tuyển đại lý bán hàng online'], [/nguồn hàng|nhập sỉ hàng gia dụng|gia dụng/, 'Nguồn hàng sỉ gia dụng bán online']],
};
export const cumCua = (tu: string, nhom: string) => (CUM_LUAT[nhom] ?? []).find(([re]) => re.test(tu))?.[1];
// Đuôi mở rộng như bảng khảo sát; mỗi ngày dùng 4 đuôi (xoay vòng) để không gọi Google quá nhiều.
const DUOI = ['', ' là gì', ' có tốt không', ' loại nào tốt', ' giá', ' mua ở đâu', ' cách', ' tại sao', ' có an toàn', ' review', ' so sánh', ' sỉ'];
// Gợi ý phải đúng chủ đề nhóm, có dấu tiếng Việt (câu không dấu thường là gợi ý lạc), không mang tên hãng khác.
const CO_DAU = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/;
const HANG_KHAC = /sunlight|power100|tokyolife|sandokkaebi|omo|ô mô|comfort|downy|ariel|tide|lix|mỹ hảo|gift|vim|raid|jumbo|hando|dnee|ecocare|surf|aba|vì dân|net|okay|swat|attack|maxkleen|chante|vape|ars|remos|soffell|hygiene|aroma|pony|lavel|germa|saiza|booster|topgia|yomani|finora|avatar|doris|fily|joki|mompa|homey|lozzi|dimark|carefor|wincare|bio clean|bali|lord|đức giang|mosfly|falcon|con voi|huangka|rado|proly|perme|winmart/;
// Lạc đề và tìm thợ dịch vụ (luật lọc của bảng khảo sát 19/12).
const LAC_DE = /tiếng anh|tiếng trung|voz|tuyển sinh|xổ số|vé số|vé máy bay|vinfast|viettel|vietlott|vinamilk|sách giáo khoa|phế liệu|pháo hoa|ô tô|iphone|laptop|1688|taobao|trung quốc|thực phẩm chức năng|đồng giá|tẩy lông|van cấp nước|ống xả|xả nước máy giặt|xe máy|cách mở bình|cách tháo bình|giặt khô|đồ lót|quần lót|lực nước|giám đốc|y tế|nhập khẩu|ruồi trâu|ruồi lằng|ruồi vàng|ruồi xanh|quán ăn|ở vườn|thay gioăng|độc quyền|quần áo online|quần áo trẻ em|nguồn hàng sỉ quần áo|mỹ phẩm giá sỉ|tạp hóa giá sỉ/;
const DICH_VU = /tại nhà giá|bao nhiêu tiền|bảng giá vệ sinh|giá vệ sinh|vệ sinh máy giặt .*giá|vệ sinh máy giặt giá|^vệ sinh máy giặt tại nhà$/;
const KHONG_CHU = (re: RegExp) => new RegExp(`(?<!\\p{L})(${re.source})(?!\\p{L})`, 'u');
const HANG_RE = KHONG_CHU(HANG_KHAC);
export const hopNhom = (tu: string, nhan: RegExp, b2b = false) =>
  nhan.test(tu) && CO_DAU.test(tu) && !HANG_RE.test(tu) && !LAC_DE.test(tu) && (b2b || !DICH_VU.test(tu));
const MOI_NHOM = 6; // tối đa từ khóa mới mỗi nhóm mỗi lần chạy
const GIO_CHAY = '7:15';

const gioVn = (iso = nowIso()) => new Date(Date.parse(iso) + 7 * 3_600_000);
const ngayVn = (iso = nowIso()) => gioVn(iso).toISOString().slice(0, 10);

async function doc(db: D1Database): Promise<AgentSeo> {
  const r = await db.prepare("SELECT v FROM seo_so WHERE k = 'agent'").first<{ v: string }>();
  const v = r ? (JSON.parse(r.v) as Partial<AgentSeo>) : {};
  return { ...v, tk: v.tk ?? [], nk: v.nk ?? [] };
}
/** Đọc bản mới nhất, sửa, ghi lại ngay (để lượt chạy dài của agent không đè lên nút chị vừa bấm). */
async function sua(db: D1Database, fn: (a: AgentSeo) => void): Promise<AgentSeo> {
  const a = await doc(db);
  fn(a);
  a.nk = a.nk.slice(-80);
  await db
    .prepare(`INSERT INTO seo_so (k, v, updated_at) VALUES ('agent', ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at`)
    .bind(JSON.stringify(a), nowIso())
    .run();
  return a;
}
const ghi = (a: AgentSeo, chu: string) => a.nk.push({ luc: nowIso(), chu });

const chuan = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

/** Câu khách hỏi qua Zalo 7 ngày gần nhất có chữ của một nhóm (bỏ câu có số điện thoại, địa chỉ thư). */
async function cauKhachHoi(db: D1Database): Promise<Array<{ tu: string; nhom: string }>> {
  const tu = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const rows = await db
    .prepare(`SELECT text FROM zalo_msgs WHERE from_me = 0 AND kind = 'text' AND at >= ? AND text LIKE '%?%' AND length(text) BETWEEN 12 AND 120 ORDER BY at DESC LIMIT 400`)
    .bind(tu)
    .all<{ text: string }>()
    .catch(() => ({ results: [] as Array<{ text: string }> }));
  const ra: Array<{ tu: string; nhom: string }> = [];
  for (const r of rows.results ?? []) {
    const c = chuan(r.text).replace(/[?!.]+$/g, '').trim();
    if (/\d{6,}|@|http/.test(c)) continue;
    const n = NHOM.find((x) => x.nhan.test(c));
    if (n && ra.filter((x) => x.nhom === n.ten).length < 2) ra.push({ tu: c, nhom: n.ten });
  }
  return ra;
}

/** Tìm từ khóa mới. Đã có bảng cụm (khảo sát 19/12): từ mới gắn vào cụm của nó làm từ phụ, không tạo bài riêng
 *  (mỗi cụm 1 bài theo TAKI). Chưa có bảng cụm thì ghi vào bảng "Chờ duyệt" như trước. Mỗi ngày 2 câu gốc, 4 đuôi mỗi nhóm (xoay vòng). */
export async function timTuKhoa(env: Env, luot: 'tay' | 'hang-ngay'): Promise<number> {
  const ngay = Math.floor(Date.now() / 86_400_000);
  const duoi = [0, 1, 2, 3].map((i) => DUOI[(ngay * 4 + i) % DUOI.length]!);
  const tim: Array<{ tu: string; nhom: string; nguon: string }> = [];
  await Promise.all(
    NHOM.map(async (n) => {
      const goc = [n.goc[(ngay * 2) % n.goc.length]!, n.goc[(ngay * 2 + 1) % n.goc.length]!];
      const ds = (await Promise.all(goc.flatMap((g) => duoi.map((d) => goiY(g + d))))).flat().map(chuan);
      // Ưu tiên cụm dài (khách gõ cụ thể hơn, dễ lên hạng hơn).
      const moi = [...new Set(ds)].filter((x) => x.length >= 10 && !goc.includes(x) && hopNhom(x, n.nhan, n.web !== 'Bán lẻ')).sort((a, b) => b.length - a.length);
      moi.forEach((tu) => tim.push({ tu, nhom: n.ten, nguon: 'Gợi ý tìm kiếm Google' }));
    }),
  );
  const khach = await cauKhachHoi(env.DB);
  khach.forEach((k) => tim.push({ ...k, nguon: 'Khách hỏi qua Zalo' }));
  let them = 0;
  await sua(env.DB, (a) => {
    const dem: Record<string, number> = {};
    const theoCum: Record<string, number> = {};
    if (a.cum?.length) {
      const co = new Set(a.cum.flatMap((c) => [chuan(c.chinh), ...c.phu.map((p) => chuan(p.tu))]));
      for (const t of tim) {
        const ten = cumCua(t.tu, t.nhom);
        const c = ten && a.cum.find((x) => x.ten === ten);
        if (!c || co.has(t.tu) || (dem[t.nhom] ?? 0) >= MOI_NHOM) continue;
        co.add(t.tu);
        dem[t.nhom] = (dem[t.nhom] ?? 0) + 1;
        c.phu.push({ tu: t.tu, moi: nowIso(), nguon: t.nguon });
        theoCum[c.ten] = (theoCum[c.ten] ?? 0) + 1;
        them++;
      }
    } else {
      const co = new Set(a.tk.map((x) => x.id));
      for (const t of tim) {
        const id = slugHoa(t.tu);
        if (!id || co.has(id) || (dem[t.nhom] ?? 0) >= MOI_NHOM) continue;
        co.add(id);
        dem[t.nhom] = (dem[t.nhom] ?? 0) + 1;
        a.tk.push({ id, tu: t.tu, nhom: t.nhom, nguon: t.nguon, luc: nowIso(), tt: 'cho' });
        them++;
      }
    }
    a.lanCuoi = nowIso();
    const theoNhom = Object.entries(dem).map(([k, v]) => `${k} ${v}`).join(', ');
    ghi(a, !them ? 'Tìm từ khóa: không có từ mới so với bảng.'
      : a.cum?.length ? `Tìm được ${them} từ khóa mới (${theoNhom}), đã gắn vào ${Object.keys(theoCum).length} cụm làm từ phụ.`
      : `Tìm được ${them} từ khóa mới (${theoNhom}). Chờ chị duyệt.`);
    if (luot === 'tay') a.nk[a.nk.length - 1]!.chu += ' (chị bấm chạy ngay)';
  });
  return them;
}

/** Nạp bảng khảo sát từ khóa (TAKI Phần 4, chị Hoa bấm "Nạp vào web SEO" 19/12). Không xóa gì:
 *  từ khóa cũ đang chờ duyệt / đã duyệt mà chưa viết chuyển sang "Đã bỏ" kèm ghi chú; từ khóa chính của mỗi cụm vào "Chờ duyệt". */
export async function napKhaoSat(db: D1Database) {
  const ds = khaoSat.cum as Cum[];
  let cu = 0, moi = 0;
  const a = await sua(db, (x) => {
    const giu = new Map((x.cum ?? []).map((c) => [c.ten, c.phu.filter((p) => p.moi)]));
    x.cum = ds.map((c) => {
      const them = (giu.get(c.ten) ?? []).filter((p) => !c.phu.some((q) => q.tu === p.tu));
      return { ...c, phu: [...c.phu, ...them] };
    });
    const ids = new Set(ds.map((c) => slugHoa(c.chinh)));
    for (const t of x.tk) {
      if (!t.cum && !ids.has(t.id) && (t.tt === 'cho' || t.tt === 'duyet')) {
        t.tt = 'bo';
        t.luu = 'Thay bằng bảng khảo sát 19/12';
        cu++;
      }
    }
    for (const c of [...ds].sort((p, q) => p.uu - q.uu)) {
      const id = slugHoa(c.chinh);
      const co = x.tk.find((t) => t.id === id);
      const gan = { cum: c.ten, kenh: c.kenh, uu: c.uu, nhom: c.nhom };
      if (co) {
        Object.assign(co, gan);
        if (co.tt === 'bo') Object.assign(co, { tt: 'cho', luu: undefined });
      } else {
        x.tk.push({ id, tu: c.chinh, nguon: 'Bảng khảo sát 19/12', luc: nowIso(), tt: 'cho', ...gan });
        moi++;
      }
    }
    x.khaoSat = khaoSat.ngay;
    ghi(x, `Nạp bảng khảo sát từ khóa: ${ds.length} cụm (${ds.reduce((n, c) => n + c.phu.length + 1, 0)} từ khóa). ${moi} từ khóa chính chờ chị duyệt; ${cu} từ khóa cũ chuyển sang Đã bỏ.`);
  });
  return { cum: a.cum!.length, moi, cu };
}

/** 5 lời chị dặn chung gần nhất, đặt đầu phần dặn khi viết bài. */
const danChung = (a: AgentSeo) => {
  const d = (a.dan ?? []).slice(-5).map((x) => '- ' + x.chu);
  return d.length ? `Chị Hoa dặn chung (làm theo):\n${d.join('\n')}\n` : '';
};

/** Viết bài cho từ khóa đã duyệt, cũ nhất trước, tối đa số bài/ngày. Bài để "Chờ duyệt", không tự đăng. */
export async function vietTheoLich(env: Env): Promise<number> {
  const a = await doc(env.DB);
  const can = Math.max(0, (a.baiNgay ?? 1) - a.tk.filter((x) => x.ngayViet === ngayVn()).length);
  const hang = a.tk.filter((x) => x.tt === 'duyet').slice(0, can);
  let xong = 0;
  for (const t of hang) {
    await sua(env.DB, (b) => {
      const r = b.tk.find((x) => x.id === t.id);
      if (r) r.tt = 'viet';
      ghi(b, `Đang viết bài "${t.tu}".`);
    });
    const n = NHOM.find((x) => x.ten === t.nhom) ?? NHOM[0]!;
    const c = t.cum ? a.cum?.find((x) => x.ten === t.cum) : undefined;
    try {
      const bai = await vietBai(env, {
        tuKhoa: t.tu, web: c ? (c.kenh === 'B2B' ? 'Tuyển đối tác' : 'Bán lẻ') : n.web, sanPham: c ? c.sp : n.sanPham,
        ghiChu: danChung(a) + (c
          ? `Bài cho web ailla.vn, cụm "${c.ten}" (nhóm ${c.nhom}). Một bài trả lời cả cụm: dùng từ khóa phụ một cách tự nhiên, không nhồi. Loại trang: ${c.trang}. Tầng phễu: ${c.pheu}. Dẫn tới: ${c.dan}.${c.ghi ? ' Lưu ý: ' + c.ghi + '.' : ''}\nTừ khóa phụ trong cụm: ${c.phu.map((p) => p.tu).slice(0, 30).join('; ')}`
          : `Bài cho web ailla.vn, nhóm chủ đề "${t.nhom}". Từ khóa lấy từ: ${t.nguon}.`),
        quan_ly: { trang_thai: 'Chờ duyệt', ngay_sua: ngayVn(), agent: true },
      });
      xong++;
      await sua(env.DB, (b) => {
        const r = b.tk.find((x) => x.id === t.id);
        if (r) Object.assign(r, { tt: 'bai', bai: bai.ten, ngayViet: ngayVn(), loi: undefined });
        const vp = bai.cham.viPham.length;
        ghi(b, `Viết xong "${bai.bai.tieu_de}". Chờ chị duyệt bài${vp ? ` (còn ${vp} chỗ từ cấm, phải sửa trước khi duyệt)` : ''}.`);
      });
    } catch (e) {
      const loi = e instanceof Error ? e.message : String(e);
      await sua(env.DB, (b) => {
        const r = b.tk.find((x) => x.id === t.id);
        if (r) Object.assign(r, { tt: 'duyet', loi });
        ghi(b, `Chưa viết được bài "${t.tu}": ${loi} Sáng mai agent thử lại.`);
      });
    }
  }
  return xong;
}

/** Ghi chú quá trình của một bài (hiện ở thẻ "Quá trình" khi mở bài). */
type LichSu = Array<{ luc: string; chu: string }>;
type YeuCauSua = { gopY: string; luc: string; dang?: string };

/** Sửa một bài chị đã góp ý (cũ nhất trước). Agent viết lại theo góp ý, ra bản mới, để lại "Chờ duyệt". */
export async function suaTheoGopY(env: Env): Promise<string | null> {
  const ds = (await moiBai(env.DB)).filter((b) => {
    const s = b.quan_ly?.sua as YeuCauSua | undefined;
    return s && !b.quan_ly?.bo && !(s.dang && Date.now() - Date.parse(s.dang) < 10 * 60_000);
  });
  const b = ds.sort((x, y) => String((x.quan_ly!.sua as YeuCauSua).luc).localeCompare(String((y.quan_ly!.sua as YeuCauSua).luc)))[0];
  if (!b) return null;
  const ql = b.quan_ly!;
  const sua1 = ql.sua as YeuCauSua;
  const ls = (ql.lich_su as LichSu | undefined) ?? [];
  await env.DB.prepare('UPDATE seo_bai SET data = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify({ ...b, ten: undefined, coAnh: undefined, quan_ly: { ...ql, sua: { ...sua1, dang: nowIso() } } }), nowIso(), b.ten)
    .run();
  await sua(env.DB, (a) => ghi(a, `Đang sửa bài "${b.bai.tieu_de}" theo góp ý của chị.`));
  const ver = Number(ql.ver ?? 1) + 1;
  try {
    const moi = await vietBai(env, {
      tuKhoa: b.tuKhoa, web: b.web, sanPham: b.sanPham, thay: b.ten,
      ghiChu: `Viết lại bài "${b.bai.tieu_de}" theo góp ý của người duyệt: ${sua1.gopY}\nGiữ những phần người duyệt không nhắc tới. Bài cũ:\n${b.bai.bai_viet.slice(0, 8000)}`,
      quan_ly: {
        ...ql, sua: undefined, trang_thai: 'Chờ duyệt', cong: [], ver, ban_truoc: b.bai.bai_viet.slice(0, 60_000), ngay_sua: ngayVn(),
        lich_su: [...ls, { luc: nowIso(), chu: `Agent sửa xong theo góp ý, ra bản ${ver}. Gửi chị duyệt lại.` }].slice(-40),
      },
    });
    await sua(env.DB, (a) => ghi(a, `Sửa xong "${moi.bai.tieu_de}" (bản ${ver}). Chờ chị duyệt lại.`));
    return 'da sua ' + b.ten;
  } catch (e) {
    const loi = e instanceof Error ? e.message : String(e);
    await sua(env.DB, (a) => ghi(a, `Chưa sửa được bài "${b.bai.tieu_de}": ${loi} Agent thử lại sau 15 phút.`));
    return 'loi sua';
  }
}

/** Cron 7:15 sáng giờ Việt Nam. */
export async function cronSeo(env: Env, scheduledTime: number): Promise<string | null> {
  const d = new Date(scheduledTime + 7 * 3_600_000);
  // Thứ Hai 8:00 giờ VN: lập báo cáo tuần trước, nhắn chị qua trợ lý trên web.
  if (d.getUTCDay() === 1 && d.getUTCHours() === 8 && d.getUTCMinutes() < 15) {
    const bc = await lapBaoCao(env.DB, scheduledTime, true);
    return 'bao cao ' + bc.tuan;
  }
  const lich = d.getUTCHours() === 7 && d.getUTCMinutes() >= 15 && d.getUTCMinutes() < 30;
  // Bài chị góp ý: agent sửa ở lượt 15 phút kế tiếp, không chờ tới sáng.
  if (!lich) return (await doc(env.DB)).tamDung ? null : suaTheoGopY(env);
  const a = await doc(env.DB);
  if (a.tamDung) {
    await sua(env.DB, (b) => ghi(b, `Agent đang tạm dừng, bỏ lượt ${GIO_CHAY} sáng nay.`));
    return 'tam dung';
  }
  const tk = await timTuKhoa(env, 'hang-ngay');
  const bai = await vietTheoLich(env);
  return `tu khoa moi ${tk}, bai ${bai}`;
}

/* ---------- Báo cáo tuần ---------- */
const NGAY = 86_400_000;
const trongKhoang = (iso: unknown, tu: number, den: number) => {
  const t = Date.parse(String(iso ?? ''));
  return Number.isFinite(t) && t >= tu && t < den;
};

/** Lập báo cáo tuần (thứ Hai đến Chủ nhật, giờ VN) từ số thật trên web. Số Google chưa nối thì không có, không bịa.
 *  Đề xuất: đổi số bài/ngày theo tỉ lệ chị duyệt ngay lần đầu 14 ngày qua; 2 cụm nên viết tiếp (ưu tiên 1, nhóm ít bài). */
export async function lapBaoCao(db: D1Database, luc = Date.now(), nhan = false): Promise<BaoCao> {
  const vnNay = new Date(luc + 7 * 3_600_000);
  const dauTuanNay = Date.UTC(vnNay.getUTCFullYear(), vnNay.getUTCMonth(), vnNay.getUTCDate()) - ((vnNay.getUTCDay() + 6) % 7) * NGAY - 7 * 3_600_000;
  // Thứ Hai 8:00 (nhan): cả tuần trước. Chị bấm "Lập báo cáo ngay": tuần này tính đến lúc bấm.
  const tu = nhan ? dauTuanNay - 7 * NGAY : dauTuanNay, den = nhan ? dauTuanNay : luc + 1;
  const ngay = (t: number) => new Date(t + 7 * 3_600_000).toISOString().slice(0, 10);
  const bai = (await moiBai(db)).filter((b) => !b.quan_ly?.bo);
  const a0 = await doc(db);
  const baiNgay = a0.baiNgay ?? 1;
  const duyet = bai.filter((b) => trongKhoang(b.quan_ly?.duyet_luc, tu, den));
  const lanDau = duyet.filter((b) => Number(b.quan_ly?.ver ?? 1) === 1).length;
  const moiTrongTuan = (a0.cum ?? []).map((c) => c.phu.filter((p) => trongKhoang(p.moi, tu, den)).length);
  const cumChuaViet = a0.tk.filter((t) => t.cum && (t.tt === 'cho' || t.tt === 'duyet')).length;
  const so = {
    viet: bai.filter((b) => b.quan_ly?.agent && trongKhoang(b.luc, tu, den)).length,
    duyet: duyet.length, lanDau,
    dang: bai.filter((b) => trongKhoang(b.quan_ly?.dang_luc, tu, den)).length,
    dangSua: bai.filter((b) => b.quan_ly?.sua).length,
    choDuyet: bai.filter((b) => b.quan_ly?.trang_thai === 'Chờ duyệt' && !b.quan_ly?.sua).length,
    tuMoi: moiTrongTuan.reduce((x, y) => x + y, 0), cumTuMoi: moiTrongTuan.filter(Boolean).length, cumChuaViet, baiNgay,
  };
  const dx: DeXuat[] = [];
  // Số bài/ngày: nhìn 14 ngày để đủ mẫu.
  const duyet14 = bai.filter((b) => trongKhoang(b.quan_ly?.duyet_luc, den - 14 * NGAY, den));
  const tile = duyet14.length ? duyet14.filter((b) => Number(b.quan_ly?.ver ?? 1) === 1).length / duyet14.length : 0;
  if (baiNgay < 3 && duyet14.length >= 5 && tile >= 0.8 && so.choDuyet < 5 && cumChuaViet >= 7) {
    dx.push({ id: 'bai-ngay', loai: 'baiNgay', gt: baiNgay + 1, tt: 'cho', tieu: `Tăng từ ${baiNgay} lên ${baiNgay + 1} bài mỗi ngày`,
      lyDo: `14 ngày qua chị duyệt ${duyet14.length} bài, ${Math.round(tile * 100)}% duyệt ngay lần đầu không phải sửa; còn ${cumChuaViet} cụm chưa viết và ít bài tồn chờ duyệt. Lên ${baiNgay + 2 > 3 ? 'mức cao nhất 3' : baiNgay + 2} bài/ngày khi giữ được như vậy thêm 2 tuần.` });
  } else if (baiNgay > 1 && (so.choDuyet >= 2 * baiNgay * 3 || (duyet14.length >= 3 && tile < 0.5))) {
    dx.push({ id: 'bai-ngay', loai: 'baiNgay', gt: baiNgay - 1, tt: 'cho', tieu: `Giảm từ ${baiNgay} xuống ${baiNgay - 1} bài mỗi ngày`,
      lyDo: so.choDuyet >= 2 * baiNgay * 3 ? `Đang có ${so.choDuyet} bài chờ chị duyệt, viết thêm sẽ dồn hàng.` : `14 ngày qua chỉ ${Math.round(tile * 100)}% bài duyệt được ngay lần đầu; viết chậm lại để chắc chất lượng.` });
  }
  // Cụm nên viết tiếp: ưu tiên 1 trước, nhóm có ít bài nhất trước.
  const baiNhom: Record<string, number> = {};
  a0.tk.filter((t) => t.tt === 'bai').forEach((t) => (baiNhom[t.nhom] = (baiNhom[t.nhom] ?? 0) + 1));
  const ung = a0.tk.filter((t) => t.cum && t.tt === 'cho')
    .sort((x, y) => (x.uu ?? 9) - (y.uu ?? 9) || (baiNhom[x.nhom] ?? 0) - (baiNhom[y.nhom] ?? 0));
  const chon: TuKhoa[] = [];
  for (const t of ung) if (chon.length < 2 && !chon.some((c) => c.nhom === t.nhom)) chon.push(t);
  if (chon.length) {
    dx.push({ id: 'cum', loai: 'cum', gt: chon.map((t) => t.id), tt: 'cho', tieu: `Duyệt để viết tiếp: ${chon.map((t) => `"${t.cum}"`).join(' và ')}`,
      lyDo: chon.map((t) => `${t.nhom} ${baiNhom[t.nhom] ? `mới có ${baiNhom[t.nhom]} bài` : 'chưa có bài nào'}${t.uu === 1 ? ', cụm ưu tiên 1 trong bảng khảo sát' : ''}`).join('; ') + '.' });
  }
  const bc: BaoCao = { tuan: ngay(tu), tu: ngay(tu), den: nhan ? ngay(den - NGAY) : ngay(luc), luc: nowIso(), so, dx };
  let canNhan = false;
  await sua(db, (a) => {
    const ds = a.bc ?? [];
    const i = ds.findIndex((x) => x.tuan === bc.tuan);
    if (i >= 0) {
      if (nhan && ds[i]!.daNhan) return; // cron chạy lại trong 15 phút: đã nhắn rồi
      // Lập lại trong tuần: giữ đề xuất chị đã bấm.
      bc.dx = bc.dx.map((d) => ds[i]!.dx.find((o) => o.id === d.id && o.tt !== 'cho') ?? d);
      bc.daNhan = ds[i]!.daNhan;
      ds[i] = bc;
    } else ds.push(bc);
    if (nhan) {
      bc.daNhan = nowIso();
      canNhan = true;
    }
    a.bc = ds.slice(-12);
    ghi(a, `Lập báo cáo tuần ${bc.tu.slice(8, 10)}/${bc.tu.slice(5, 7)} đến ${bc.den.slice(8, 10)}/${bc.den.slice(5, 7)}: ${bc.dx.length} đề xuất chờ chị.`);
  });
  if (canNhan) await nhanChi(db, bc);
  return bc;
}

/** Nhắn chị qua trợ lý tổng quản trên web (cùng chỗ các agent báo việc), kèm đường tới trang Báo cáo tuần. */
async function nhanChi(db: D1Database, bc: BaoCao) {
  const ceo = await db.prepare(`SELECT id FROM users WHERE role = 'CEO' AND kind = 'HUMAN' ORDER BY created_at LIMIT 1`).first<{ id: string }>();
  if (!ceo) return;
  const s = bc.so;
  const body = [
    `Agent SEO báo cáo tuần ${bc.tu.slice(8, 10)}/${bc.tu.slice(5, 7)} đến ${bc.den.slice(8, 10)}/${bc.den.slice(5, 7)}:`,
    `- Viết ${s.viet} bài, chị duyệt ${s.duyet} (${s.lanDau} bài duyệt ngay lần đầu), ghi đã đăng ${s.dang} bài.`,
    `- ${s.choDuyet} bài đang chờ chị duyệt, ${s.dangSua} bài agent đang sửa theo góp ý.`,
    `- Tìm thêm ${s.tuMoi} từ khóa, gắn vào ${s.cumTuMoi} cụm. Còn ${s.cumChuaViet} cụm chưa viết.`,
    bc.dx.length ? `Có ${bc.dx.length} đề xuất chờ chị bấm: ${bc.dx.map((d) => d.tieu).join('; ')}.` : 'Tuần này agent không có đề xuất đổi gì.',
    'Xem và duyệt ở: Marketing › Website & SEO › Báo cáo tuần.',
  ].join('\n');
  const now = nowIso();
  await db.prepare(`INSERT INTO agent_chat (agent, role, body, status, source, owner_id, created_at, updated_at) VALUES ('main', 'AGENT', ?, 'done', 'NOTICE', ?, ?, ?)`)
    .bind(body, ceo.id, now, now).run();
}

/* ---------- Trang Tiến trình SEO ---------- */
export const seoAgentRoutes = new Hono<AppEnv>();
seoAgentRoutes.use('*', requirePermission('hub.access'));
seoAgentRoutes.use('*', async (c, next) => {
  if (c.get('auth').user.role !== 'CEO') throw forbidden('Mục này hiện chỉ chủ doanh nghiệp dùng.');
  await next();
});

seoAgentRoutes.get('/', async (c) => {
  const a = await doc(c.env.DB);
  const nhomBai = new Map(a.tk.filter((t) => t.bai).map((t) => [t.bai!, t.nhom]));
  const bai = (await moiBai(c.env.DB))
    .filter((b) => !b.quan_ly?.bo)
    .map((b) => ({
      ten: b.ten, tieuDe: b.bai.tieu_de, tuKhoa: b.tuKhoa, tt: b.quan_ly?.trang_thai || 'Nháp', ngay: b.quan_ly?.ngay_sua || b.luc.slice(0, 10),
      agent: !!b.quan_ly?.agent, viPham: b.cham.viPham.length, canBoSung: b.cham.canBoSung, luc: b.luc, coAnh: b.coAnh,
      nhom: nhomBai.get(b.ten) ?? NHOM.find((n) => n.nhan.test(b.tuKhoa))?.ten ?? 'Khác',
      d15: kem15(b).muoiLam.filter((m) => m.dat).length, sua: b.quan_ly?.sua ?? null, url: b.quan_ly?.url ?? '',
      ver: Number(b.quan_ly?.ver ?? 1), duyetLuc: b.quan_ly?.duyet_luc ?? '', dangLuc: b.quan_ly?.dang_luc ?? '',
    }));
  return ok(c, {
    ...a, baiNgay: a.baiNgay ?? 1, gio: GIO_CHAY, nhom: NHOM.map((n) => n.ten), bai, cum: a.cum ?? [], coKhaoSat: khaoSat.ngay,
    bc: a.bc ?? [], dan: a.dan ?? [], anh: { ...ANH_MAC_DINH, ...(a.anh ?? {}) },
    // Chỗ nối bên ngoài: chưa nối thì trang ghi "Chưa nối", không đặt số mẫu.
    ketNoi: { aillaVn: false, google: false, maps: false, chatgpt: false },
  });
});

// Nút "Cho agent tìm từ khóa ngay". Chặn bấm chồng khi lượt trước chưa xong.
seoAgentRoutes.post('/tim', async (c) => {
  const a = await doc(c.env.DB);
  if (a.dangChay && Date.now() - Date.parse(a.dangChay) < 3 * 60_000) throw badRequest('BUSY', 'Agent đang tìm, chờ chút rồi xem lại.');
  await sua(c.env.DB, (b) => (b.dangChay = nowIso()));
  try {
    return ok(c, { them: await timTuKhoa(c.env, 'tay') });
  } finally {
    await sua(c.env.DB, (b) => delete b.dangChay);
  }
});

seoAgentRoutes.put('/cai-dat', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { tamDung?: boolean; baiNgay?: number };
  const a = await sua(c.env.DB, (x) => {
    if (typeof b.tamDung === 'boolean' && b.tamDung !== !!x.tamDung) {
      x.tamDung = b.tamDung;
      ghi(x, b.tamDung ? 'Chị tạm dừng agent.' : 'Chị cho agent chạy lại.');
    }
    if (b.baiNgay !== undefined) {
      const n = Math.round(Number(b.baiNgay));
      if (![1, 2, 3].includes(n)) throw badRequest('BAD', 'Chọn 1, 2 hoặc 3 bài mỗi ngày');
      if (n !== (x.baiNgay ?? 1)) ghi(x, `Chị đổi lịch đăng thành ${n} bài/ngày.`);
      x.baiNgay = n;
    }
  });
  return ok(c, { tamDung: !!a.tamDung, baiNgay: a.baiNgay ?? 1 });
});

// Duyệt / bỏ một hoặc nhiều từ khóa (chỉ từ khóa đang chờ duyệt, hoặc đã duyệt mà chưa viết).
seoAgentRoutes.post('/duyet', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { ids?: string[]; tt?: string };
  const ids = new Set((b.ids ?? []).map(String));
  if (!ids.size) throw badRequest('EMPTY', 'Chọn từ khóa trước đã');
  if (b.tt !== 'duyet' && b.tt !== 'bo') throw badRequest('BAD', 'Chỉ duyệt hoặc bỏ');
  let n = 0;
  await sua(c.env.DB, (a) => {
    for (const t of a.tk) {
      if (!ids.has(t.id) || !['cho', 'duyet', 'bo'].includes(t.tt)) continue;
      t.tt = b.tt as 'duyet' | 'bo';
      n++;
    }
    if (n) ghi(a, b.tt === 'duyet' ? `Chị duyệt ${n} từ khóa, agent sẽ viết theo lịch.` : `Chị bỏ ${n} từ khóa.`);
  });
  return ok(c, { n });
});

// Chị giao từ khóa cho agent viết (đi thẳng vào hàng viết, lên đầu hàng).
seoAgentRoutes.post('/them', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { tu?: string; nhom?: string };
  const tu = chuan(String(b.tu ?? '')).slice(0, 120);
  if (tu.length < 5) throw badRequest('EMPTY', 'Ghi từ khóa hoặc chủ đề bài muốn viết');
  const nhom = NHOM.find((n) => n.ten === b.nhom)?.ten ?? NHOM.find((n) => n.nhan.test(tu))?.ten;
  if (!nhom) throw badRequest('BAD', 'Chọn nhóm chủ đề cho bài này');
  const id = slugHoa(tu);
  await sua(c.env.DB, (a) => {
    const co = a.tk.find((x) => x.id === id);
    if (co && !['cho', 'bo', 'duyet'].includes(co.tt)) throw badRequest('DUP', 'Từ khóa này agent đã viết bài rồi');
    a.tk = a.tk.filter((x) => x.id !== id);
    const dau = a.tk.findIndex((x) => x.tt === 'duyet');
    a.tk.splice(dau < 0 ? a.tk.length : dau, 0, { id, tu, nhom, nguon: 'Chị giao', luc: nowIso(), tt: 'duyet' });
    ghi(a, `Chị giao viết bài "${tu}". Agent xếp lên đầu hàng, viết ở lượt ${GIO_CHAY} sáng.`);
  });
  return ok(c, { id });
});

// Chị góp ý một bài: agent sửa ở lượt 15 phút kế tiếp, ra bản mới.
seoAgentRoutes.post('/gop-y', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { ten?: string; gopY?: string };
  const gopY = String(b.gopY ?? '').trim().slice(0, 2000);
  if (gopY.length < 3) throw badRequest('EMPTY', 'Ghi góp ý cho agent trước đã');
  const bai = (await moiBai(c.env.DB)).find((x) => x.ten === b.ten);
  if (!bai) throw badRequest('NOT_FOUND', 'Không còn bài này');
  const ql = bai.quan_ly ?? {};
  const ls = (ql.lich_su as LichSu | undefined) ?? [];
  const moi = {
    ...ql, sua: { gopY, luc: nowIso() }, trang_thai: ql.trang_thai === 'Đã đăng' ? 'Đã đăng' : 'Nháp',
    lich_su: [...ls, { luc: nowIso(), chu: `Chị góp ý: "${gopY}". Agent sửa trong khoảng 15 phút.` }].slice(-40),
  };
  const { ten, coAnh, ...data } = bai;
  await c.env.DB.prepare('UPDATE seo_bai SET data = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify({ ...data, quan_ly: moi }), nowIso(), ten).run();
  await sua(c.env.DB, (a) => ghi(a, `Chị góp ý bài "${bai.bai.tieu_de}", agent nhận sửa.`));
  return ok(c, { ok: true, coAnh });
});

// Duyệt hoặc bỏ một bài (ghi giờ duyệt, người duyệt, vào nhật ký agent).
seoAgentRoutes.post('/bai', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { ten?: string; viec?: string; cong?: boolean[]; url?: string };
  const bai = (await moiBai(c.env.DB)).find((x) => x.ten === b.ten);
  if (!bai) throw badRequest('NOT_FOUND', 'Không còn bài này');
  const ql = { ...(bai.quan_ly ?? {}) };
  const ls = (ql.lich_su as LichSu | undefined) ?? [];
  const ten1 = bai.bai.tieu_de;
  let chu = '';
  if (b.viec === 'duyet') {
    if (bai.cham.viPham.length) throw badRequest('NOT_READY', 'Bài còn từ cấm, chưa duyệt được');
    if (!(b.cong ?? []).slice(0, 3).every(Boolean) || (b.cong ?? []).length < 3) throw badRequest('NOT_READY', 'Chưa đủ 3 mục kiểm tra trước khi duyệt');
    Object.assign(ql, { trang_thai: 'Đã duyệt', cong: [true, true, true], nguoi_duyet: c.get('auth').user.display_name || 'CEO', duyet_luc: nowIso() });
    chu = `Chị duyệt bài "${ten1}".`;
  } else if (b.viec === 'dang') {
    if (ql.trang_thai !== 'Đã duyệt') throw badRequest('NOT_READY', 'Duyệt bài trước rồi mới ghi đã đăng');
    if (!/^https:\/\//.test(String(b.url ?? ''))) throw badRequest('BAD', 'Ghi địa chỉ bài trên web (https://…)');
    Object.assign(ql, { trang_thai: 'Đã đăng', url: String(b.url).slice(0, 300), dang_luc: nowIso() });
    chu = `Bài "${ten1}" đã đăng: ${ql.url}.`;
  } else if (b.viec === 'bo') {
    Object.assign(ql, { bo: true, sua: undefined });
    chu = `Chị bỏ bài "${ten1}".`;
  } else throw badRequest('BAD', 'Việc không đúng');
  ql.lich_su = [...ls, { luc: nowIso(), chu }].slice(-40);
  const { ten, coAnh, ...data } = bai;
  await c.env.DB.prepare('UPDATE seo_bai SET data = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify({ ...data, quan_ly: ql }), nowIso(), ten).run();
  await sua(c.env.DB, (a) => ghi(a, chu));
  return ok(c, { ok: true, coAnh });
});

// Nút "Nạp bảng khảo sát" (một lần; bấm lại thì cập nhật cụm, không nhân đôi, không xóa).
seoAgentRoutes.post('/nap-khao-sat', async (c) => ok(c, await napKhaoSat(c.env.DB)));

// Báo cáo tuần: lập ngay (cron tự lập sáng thứ Hai 8:00).
seoAgentRoutes.post('/bao-cao', async (c) => ok(c, await lapBaoCao(c.env.DB)));

// Chị bấm Đồng ý / Góp ý một đề xuất trong báo cáo tuần.
seoAgentRoutes.post('/de-xuat', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { tuan?: string; id?: string; viec?: string; gopY?: string };
  if (b.viec !== 'dong_y' && b.viec !== 'gop_y') throw badRequest('BAD', 'Chỉ Đồng ý hoặc Góp ý');
  const gy = String(b.gopY ?? '').trim().slice(0, 1000);
  if (b.viec === 'gop_y' && !gy) throw badRequest('EMPTY', 'Ghi góp ý trước đã');
  await sua(c.env.DB, (a) => {
    const d = a.bc?.find((x) => x.tuan === b.tuan)?.dx.find((x) => x.id === b.id);
    if (!d) throw badRequest('NOT_FOUND', 'Không thấy đề xuất này');
    if (d.tt !== 'cho') throw badRequest('DONE', 'Đề xuất này chị đã bấm rồi');
    d.luc = nowIso();
    if (b.viec === 'gop_y') {
      Object.assign(d, { tt: 'gop_y', gopY: gy });
      (a.dan ??= []).push({ luc: nowIso(), chu: `Về đề xuất "${d.tieu}": ${gy}` });
      a.dan = a.dan.slice(-20);
      ghi(a, `Chị góp ý đề xuất "${d.tieu}": ${gy}`);
      return;
    }
    d.tt = 'dong_y';
    if (d.loai === 'baiNgay') {
      a.baiNgay = Math.min(3, Math.max(1, Number(d.gt)));
      ghi(a, `Chị đồng ý đề xuất: ${a.baiNgay} bài/ngày từ lượt sáng mai.`);
    } else {
      const ids = new Set(d.gt as string[]);
      a.tk.filter((t) => ids.has(t.id) && t.tt === 'cho').forEach((t) => (t.tt = 'duyet'));
      ghi(a, `Chị đồng ý đề xuất: ${d.tieu}.`);
    }
  });
  return ok(c, { ok: true });
});

// Chị dặn chung agent (ô "Trao đổi với agent"): agent đưa 5 lời dặn gần nhất vào mọi bài viết sau.
seoAgentRoutes.post('/dan', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { chu?: string };
  const chu = String(b.chu ?? '').trim().slice(0, 1000);
  if (chu.length < 3) throw badRequest('EMPTY', 'Ghi lời dặn trước đã');
  await sua(c.env.DB, (a) => {
    (a.dan ??= []).push({ luc: nowIso(), chu });
    a.dan = a.dan.slice(-20);
    ghi(a, `Chị dặn: ${chu}`);
  });
  return ok(c, { ok: true });
});

// Bối cảnh ảnh bìa (Cài đặt agent). Để trống một ô thì quay về mặc định.
seoAgentRoutes.put('/anh', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as Partial<Record<LoaiAnh, string>>;
  const a = await sua(c.env.DB, (x) => {
    const anh = { ...(x.anh ?? {}) };
    for (const k of Object.keys(ANH_MAC_DINH) as LoaiAnh[]) {
      if (b[k] === undefined) continue;
      const v = String(b[k]).trim().slice(0, 2000);
      if (v && v !== ANH_MAC_DINH[k]) anh[k] = v;
      else delete anh[k];
    }
    x.anh = anh;
    ghi(x, 'Chị sửa bối cảnh ảnh bìa.');
  });
  return ok(c, { ...ANH_MAC_DINH, ...(a.anh ?? {}) });
});
