// Chấm điểm và các quy định trong slide "TAKI SEO - GEO" (bản trên web của trang viết bài đã chạy thử).

export type SeoBai = {
  tieu_de: string; mo_ta: string; duong_dan: string; bai_viet: string;
  cau_hoi?: Array<{ hoi: string; dap: string }>;
  lien_ket?: Array<{ chu_gan_link: string; trang_dich: string }>;
  anh?: Array<{ ten_file: string; mo_ta: string }>;
  nguon?: Array<{ khang_dinh: string; nguon: string }>;
  chuyen_muc?: string; chu_de_cum?: string; hanh_dong?: string;
  [k: string]: unknown;
};
export type SeoQuanLy = {
  trang_thai?: string; cong?: boolean[]; nguoi_duyet?: string; ngay_sua?: string; url?: string;
  chuyen_muc?: string; tay?: Record<string, boolean>;
  [k: string]: unknown;
};

// Chép từ DNA mục 3.2 (DNA đổi thì sửa ở đây).
const TU_CAM: Array<[string, RegExp]> = [
  ['99,9% / 99,99% / 100%', /(99[.,]9+|100)\s*%/],
  ['tuyệt đối', /(an toàn|an tâm|sạch sẽ|sạch)\s+tuyệt đối/],
  ['loại bỏ hoàn toàn / tận gốc / triệt để', /loại bỏ hoàn toàn|tận gốc|diệt sạch|triệt để/],
  ['chữa / trị / phòng bệnh', /(?<!\p{L})(chữa|đặc trị|(?:trị|phòng|ngừa|chống)\s+(?:bệnh|viêm|ngứa|dị ứng|mẩn|mụn|hen|sốt))(?!\p{L})/u],
  ['số 1 / tốt nhất thị trường', /(?<!\p{L})số 1(?![\p{L}\d])|tốt nhất thị trường/u],
  ['không độc', /không độc(?!\s*hại)/],
  ['công nghệ tên nước', /công nghệ\s+(thái lan|đức|châu âu|ấn độ)/],
  ['xịt là chết ngay', /chết ngay/],
];

const boDau = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
export const slugHoa = (s: string) => boDau(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const soChu = (s: string) => (s.trim().match(/\S+/g) || []).length;
const chuan = (s: unknown) => String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

export function chamDiem(tuKhoa: string, bai: SeoBai) {
  const kw = chuan(tuKhoa);
  const md = String(bai.bai_viet || '');
  const dong = md.split('\n');
  const h = (n: number) => dong.filter((d) => d.startsWith('#'.repeat(n) + ' ')).map((d) => chuan(d.slice(n + 1)));
  const h1 = h(1), h2 = h(2);
  const doan = md.split(/\n\s*\n/).map((d) => d.trim()).filter((d) => d && !/^([#|>*-]|\d+\.)/.test(d));
  const chu = soChu(md.replace(/[#*|>_-]/g, ' '));
  const moDau = chuan(doan[0]).split(' ').slice(0, 100).join(' ');
  const title = String(bai.tieu_de || '').normalize('NFC').trim();
  const mota = String(bai.mo_ta || '').normalize('NFC').trim();
  const slug = String(bai.duong_dan || '');
  const lan = chuan(md).split(kw).length - 1;
  const matDo = chu ? (lan * soChu(kw) * 100) / chu : 0;
  const dai = doan.filter((d) => soChu(d) > 80).length;
  const tatCa = chuan([title, mota, md, ...(bai.cau_hoi || []).flatMap((c) => [c.hoi, c.dap])].join('\n'));
  const viPham = TU_CAM.flatMap(([ten, re]) => {
    const m = tatCa.match(re);
    return m ? [`${ten} (thấy: “…${tatCa.slice(Math.max(0, m.index! - 30), m.index! + m[0].length + 30)}…”)`] : [];
  });

  const muc = [
    ['Tiêu đề 50–60 ký tự', 8, title.length >= 50 && title.length <= 60, `${title.length} ký tự`],
    ['Từ khóa nằm đầu tiêu đề', 8, chuan(title).indexOf(kw) >= 0 && chuan(title).indexOf(kw) <= 15, title],
    ['Mô tả 150–160 ký tự', 7, mota.length >= 150 && mota.length <= 160, `${mota.length} ký tự`],
    ['Mô tả có từ khóa', 5, chuan(mota).includes(kw), ''],
    ['Đường dẫn ngắn, không dấu, đủ từ khóa', 6, slug === slugHoa(slug) && slug.includes(slugHoa(kw)) && slug.length <= 75, slug],
    ['Có đúng 1 tiêu đề lớn, chứa từ khóa', 8, h1.length === 1 && h1[0].includes(kw), `${h1.length} tiêu đề lớn`],
    ['Trả lời ngay đầu bài, có từ khóa', 10, moDau.includes(kw), ''],
    ['Có 4 mục nhỏ trở lên', 6, h2.length >= 4, `${h2.length} mục`],
    ['Có mục nhỏ chứa từ khóa', 5, h2.some((x) => x.includes(kw)), ''],
    ['Bài dài 600–1.600 chữ, không kéo cho đủ số', 8, chu >= 600 && chu <= 1600, `${chu} chữ`],
    ['Từ khóa xuất hiện tự nhiên (không nhồi)', 5, lan >= 3 && matDo <= 3, `${lan} lần, ${matDo.toFixed(1)}%`],
    ['Đoạn văn ngắn (không quá 80 chữ)', 6, dai === 0, `${dai} đoạn quá dài`],
    ['Có danh sách hoặc bảng', 5, /^\s*([-*]|\d+\.|\|)\s*\S/m.test(md), ''],
    ['Có 3 câu hỏi thường gặp trở lên', 5, (bai.cau_hoi || []).length >= 3, `${(bai.cau_hoi || []).length} câu`],
    ['Có 3 gợi ý liên kết nội bộ trở lên', 4, (bai.lien_ket || []).length >= 3, `${(bai.lien_ket || []).length} gợi ý`],
    ['Có mô tả cho ảnh', 4, (bai.anh || []).length >= 2 && (bai.anh || []).every((a) => a.mo_ta), `${(bai.anh || []).length} ảnh`],
  ].map(([ten, diem, dat, ghi]) => ({ ten, diem, dat: !!dat, ghi }));

  return {
    diem: muc.reduce((t, m) => t + (m.dat ? Number(m.diem) : 0), 0),
    muc,
    viPham,
    canBoSung: (md.match(/\[CẦN BỔ SUNG[^\]]*\]/g) || []).length,
  };
}


// Quy định trong slide "TAKI SEO - GEO": 15 điểm trên một bài, cổng duyệt đăng, 6 điểm kỹ thuật của trang web.


// Slide 14. Điểm nào máy không xem được thì người duyệt tự tích (tay: true).
export function cham15(tuKhoa: string, bai: SeoBai, ql: SeoQuanLy = {}) {
  const md = String(bai.bai_viet || '');
  const dong = md.split('\n');
  const h1 = dong.filter((d) => d.startsWith('# ')).map((d) => chuan(d));
  const h2 = dong.filter((d) => d.startsWith('## '));
  const moDau = chuan(md.split(/\n\s*\n/).map((d) => d.trim()).find((d) => d && !d.startsWith('#')));
  // Đủ chữ của từ khóa, không bắt đúng nguyên cụm.
  const coKw = (s: string) => chuan(tuKhoa).split(' ').filter((t) => chuan(s).includes(t)).length >= Math.ceil(chuan(tuKhoa).split(' ').length * 0.7);
  const title = String(bai.tieu_de || '').trim();
  const mota = String(bai.mo_ta || '').trim();
  const slug = String(bai.duong_dan || '');
  const tay = ql.tay || {};
  return [
    ['Tiêu đề trang nêu đúng chủ đề', coKw(title) && title.length <= 65],
    ['Đường dẫn ngắn, dễ đọc', slug !== '' && slug === slugHoa(slug) && slug.length <= 75],
    ['Mô tả nêu ích lợi khi đọc', coKw(mota) && mota.length >= 120 && mota.length <= 160],
    ['Có đường dẫn phân cấp (chuyên mục)', !!(ql.chuyen_muc || bai.chuyen_muc)],
    ['Tiêu đề lớn đặt đúng câu hỏi chính', h1.length === 1 && coKw(h1[0] || '')],
    ['Có người kiểm tra và ngày sửa', !!(ql.nguoi_duyet && ql.ngay_sua)],
    ['Đoạn đầu nêu đáp án và điều kiện', coKw(moDau) && moDau.split(' ').length >= 25],
    ['Mục nhỏ chia rõ nội dung', h2.length >= 3],
    ['Ví dụ có đơn vị', /\d\s*(g|kg|ml|lít|giờ|phút|ngày|tháng|lần|chai|gói|°c|%|m²|cm)(?![\p{L}])/iu.test(md)],
    ['Minh họa đúng ý', !!tay[9], true],
    ['Mô tả ảnh dễ hiểu', (bai.anh || []).length > 0 && (bai.anh || []).every((a) => a.mo_ta)],
    ['Có nguồn kiểm chứng', (bai.nguon || []).length > 0],
    ['Có câu hỏi phụ', (bai.cau_hoi || []).length >= 2],
    ['Có liên kết nội bộ', /\]\(https:\/\/(www\.)?giadungailla\./.test(md) || (bai.lien_ket || []).length > 0],
    ['Có lời mời hành động', !!bai.hanh_dong && /\]\(https:\/\//.test(md)],
  ].map(([ten, dat, t]) => ({ ten: String(ten), dat: !!dat, tay: !!t }));
}

// Slide 21: ba câu hỏi phải đạt rồi người phụ trách mới duyệt; duyệt rồi mới được ghi là đã đăng.
export const TRANG_THAI = ['Nháp', 'Chờ duyệt', 'Đã duyệt', 'Đã đăng'];
export function loiChuyenTrangThai(ql: SeoQuanLy, viPham: string[]) {
  const i = TRANG_THAI.indexOf(ql.trang_thai ?? '');
  if (i < 0) return 'Trạng thái không đúng';
  if (i < 2) return '';
  if (viPham.length) return 'Bài còn từ cấm, chưa duyệt được';
  if (![0, 1, 2].every((k) => ql.cong?.[k])) return 'Chưa đủ 3 mục kiểm tra trước khi duyệt';
  if (!String(ql.nguoi_duyet || '').trim()) return 'Chưa ghi người duyệt';
  if (i === 3 && !/^https:\/\//.test(ql.url || '')) return 'Ghi địa chỉ bài trên web (https://…) rồi mới đánh dấu đã đăng';
  return '';
}

// Slide 9 và 23: kiểm một địa chỉ công khai.
async function lay(url: string) {
  const t = Date.now();
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 (kiem-tra-seo)' } });
  const html = (await r.text()).slice(0, 3e6);
  return { r, html, ms: Date.now() - t };
}

// Đúng nhóm "User-agent" nào của robots.txt thì xét Disallow của nhóm đó.
export function biChan(robots: string, bot: string, duong: string) {
  type Nhom = { bot: string[]; luat: Array<[string, string]> };
  const nhom: Nhom[] = [];
  let cuoi: Nhom | null = null;
  for (const d of robots.split('\n')) {
    const m = d.replace(/#.*/, '').trim().match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const [k, v] = [m[1]!.toLowerCase(), m[2]!.trim()];
    if (k === 'user-agent') {
      if (!cuoi || cuoi.luat.length) nhom.push((cuoi = { bot: [], luat: [] }));
      cuoi.bot.push(v.toLowerCase());
    } else if (cuoi && (k === 'disallow' || k === 'allow')) cuoi.luat.push([k, v]);
  }
  const g = nhom.find((n) => n.bot.includes(bot.toLowerCase())) || nhom.find((n) => n.bot.includes('*'));
  const hop = (g?.luat || []).filter(([, v]) => v && duong.startsWith(v.replace(/[*$].*/, ''))).sort((a, b) => b[1].length - a[1].length)[0];
  return hop?.[0] === 'disallow';
}

export async function kiemWeb(url: string) {
  const u = new URL(url);
  // Chỉ kiểm trang công khai, không cho dò địa chỉ trong mạng nội bộ.
  if (u.protocol !== 'https:' || !u.hostname.includes('.') || /^[\d.]+$|^\[|\.local$|localhost/.test(u.hostname)) throw new Error('Nhập địa chỉ trang công khai dạng https://…');
  const { r, html, ms } = await lay(u.href);
  const phu = async (p: string) => { try { const x = await lay(u.origin + p); return x.r.ok ? x.html : ''; } catch { return ''; } };
  const [robots, sitemap] = await Promise.all([phu('/robots.txt'), phu('/sitemap.xml')]);
  const coSitemap = /<(urlset|sitemapindex)/.test(sitemap);
  const the = (re: RegExp) => html.match(re)?.[0] || '';
  const thuocTinh = (s: string, ten: string) => s.match(new RegExp(ten + '\\s*=\\s*["\']([^"\']*)', 'i'))?.[1] || '';
  const noindex = /noindex/i.test(thuocTinh(the(/<meta[^>]+name=["']robots["'][^>]*>/i), 'content') + (r.headers.get('x-robots-tag') || ''));
  const canonical = thuocTinh(the(/<link[^>]+rel=["']canonical["'][^>]*>/i), 'href');
  const schema = [...new Set([...html.matchAll(/"@type"\s*:\s*"([^"]+)"/g)].map((m) => m[1]!))];
  const chan = ['Googlebot', 'OAI-SearchBot'].filter((b) => robots && biChan(robots, b, u.pathname));
  const dem = (re: RegExp) => (html.match(re) || []).length;
  return [
    { ten: 'Sơ đồ trang (sitemap)', dat: coSitemap && sitemap.includes(u.href), ghi: coSitemap ? `có ${(sitemap.match(/<loc>/g) || []).length} địa chỉ, ${sitemap.includes(u.href) ? 'có trang này' : 'không thấy trang này'}` : 'không có sitemap.xml' },
    { ten: 'Cho Google và ChatGPT đọc (robots.txt)', dat: !chan.length, ghi: chan.length ? 'đang chặn ' + chan.join(', ') : robots ? 'không chặn' : 'không có robots.txt (mặc định là cho đọc)' },
    { ten: 'Trang mở được, không tự chặn lưu vào Google', dat: r.ok && !noindex, ghi: `mã ${r.status}${noindex ? ', đang có lệnh noindex' : ''}` },
    { ten: 'Địa chỉ đại diện (canonical)', dat: !!canonical, ghi: canonical || 'chưa khai báo' },
    { ten: 'Dữ liệu có cấu trúc (schema)', dat: schema.length > 0, ghi: schema.join(', ') || 'chưa có' },
    { ten: 'Trải nghiệm trên điện thoại (kiểm sơ bộ)', dat: /name=["']viewport["']/i.test(html) && ms < 3000, ghi: `tải ${(ms / 1000).toFixed(1)} giây, ${Math.round(html.length / 1024)} KB; đo kỹ ở pagespeed.web.dev` },
    { ten: 'Đúng 1 tiêu đề lớn', dat: dem(/<h1[\s>]/gi) === 1, ghi: `${dem(/<h1[\s>]/gi)} tiêu đề lớn, ${dem(/<h2[\s>]/gi)} mục nhỏ; tên trang: ${the(/<title[^>]*>[^<]*/i).replace(/<title[^>]*>/i, '').trim() || 'không có'}` },
  ];
}

