import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv, Env } from '../env';
import { badRequest, conflict, forbidden, notFound, ok } from '../lib/http';
import { requirePermission } from '../middleware/rbac';
import { chamDiem, cham15, kiemWeb, loiChuyenTrangThai, slugHoa, type SeoBai, type SeoQuanLy } from '../lib/seoLuat';
import dna from '../lib/seoDna.json';

/**
 * Website & SEO (khu Marketing): nghiên cứu từ khóa, viết bài theo DNA, chấm điểm, duyệt.
 * Web KHÔNG tự đăng bài lên website: người duyệt chép bài đã duyệt sang web.
 * Viết bài gọi 9router (khoá AI_API_KEY có sẵn). Ảnh bìa do agent Media làm qua đường "Nhắn agent" có sẵn.
 */
export const seoRoutes = new Hono<AppEnv>();

seoRoutes.use('*', requirePermission('hub.access'));
seoRoutes.use('*', async (c, next) => {
  if (c.get('auth').user.role !== 'CEO') throw forbidden('Mục này hiện chỉ chủ doanh nghiệp dùng.');
  await next();
});

type Bai = { web: string; tuKhoa: string; sanPham: string; luc: string; bai: SeoBai; cham: ReturnType<typeof chamDiem>; quan_ly?: SeoQuanLy };
type Row = { id: string; data: string; co_anh: number };

const SP = dna.sanPham as Record<string, string>;

// Link thật của công ty, máy tự gắn cuối bài để không bao giờ bịa địa chỉ.
const TRANG_CHU = 'https://www.giadungailla.online/';
const TIKTOK = 'https://www.tiktok.com/@aillavietnamstore';
const TRANG_SP: Record<string, string> = {
  'Tinh dầu giặt sấy AILLA': TRANG_CHU + 'tinhdaugiatsay',
  'Bình xịt muỗi sinh học AiBio': TRANG_CHU + 'xitmuoithongminhabio',
  'Nước lau sàn bệnh viện AILLA': TRANG_CHU + 'lausanchuyendung',
  'Bột tẩy lồng máy giặt AILLA 300g': TRANG_CHU + 'tay-long-giat-ailla',
  'Bột vệ sinh lồng máy giặt AiBio 125g': TRANG_CHU + 'aibiovesinhlonggiat',
  'Tẩy mốc gioăng cao su AILLA': TRANG_CHU + 'taygioangcaosu',
  'Bột tẩy vạn năng AILLA': TRANG_CHU + 'bottayvannang_ailla',
};

// Ba web của công ty: người đọc và lời kêu gọi khác nhau.
const WEB: Record<string, string> = {
  'Bán lẻ': 'Web bán lẻ. Người đọc là khách gia đình mua dùng (DNA mục 5.1). Kết bằng lời mời xem hoặc mua sản phẩm.',
  'Tuyển đối tác': 'Web tuyển đối tác kinh doanh. Người đọc là người muốn làm đại lý, NPP, cộng tác viên, chủ yếu bán online (DNA mục 5.2). Trả lời nỗi lo bán không được, ôm hàng, thiếu nội dung. Không hứa thu nhập, không ghi mức chiết khấu, giá sỉ, số tiền nhập hàng. Kết bằng lời mời liên hệ để nhận chính sách.',
  'Gia công': 'Web gia công (OEM). Người đọc là chủ thương hiệu muốn đặt nhà máy sản xuất. DNA có rất ít về gia công: chỉ nói phần công ty và nhà máy DNA có; số lượng đặt tối thiểu, giá, quy trình, thời gian, giấy tờ gia công thì không viết vào bài mà ghi vào can_kiem_tra. Kết bằng lời mời liên hệ tư vấn.',
};

const KHUON = `{"y_dinh":"","goc_tiep_can":"","insight":{"nguoi_doc":"","tinh_huong":"","noi_lo":"","e_ngai":""},"tu_khoa_phu":[""],"dan_y":[""],"tieu_de":"","mo_ta":"","duong_dan":"","bai_viet":"toàn bài dạng Markdown, mở đầu bằng # tiêu đề lớn, không kèm mục câu hỏi thường gặp","cau_hoi":[{"hoi":"","dap":""}],"lien_ket":[{"chu_gan_link":"","trang_dich":""}],"anh":[{"ten_file":"","mo_ta":""}],"bai_nen_viet_tiep":[""],"can_kiem_tra":[""],"loai_y_dinh":"Tìm hiểu | So sánh | Giao dịch | Điều hướng | Hỗ trợ sau mua","loai_trang":"","hanh_dong":"","chuyen_muc":"","chu_de_cum":"","nguon":[{"khang_dinh":"","nguon":""}]}`;

// Gợi ý tìm kiếm thật (không cần khóa). Google bỏ trống nhiều cụm từ, khi đó hỏi DuckDuckGo.
export async function goiY(cau: string): Promise<string[]> {
  for (const url of [
    'https://suggestqueries.google.com/complete/search?client=firefox&hl=vi&gl=vn&ie=utf-8&oe=utf-8&q=',
    'https://duckduckgo.com/ac/?type=list&kl=vn-vi&q=',
  ]) {
    try {
      const r = await fetch(url + encodeURIComponent(cau), { signal: AbortSignal.timeout(8000) });
      if (!r.ok) continue;
      const ds = (JSON.parse(await r.text()) as [string, string[]])[1];
      if (ds?.length) return ds;
    } catch {
      /* nguồn này không trả lời, thử nguồn kế */
    }
  }
  return [];
}

async function goiAI(env: Env, deBai: string): Promise<SeoBai> {
  if (!env.AI_BASE_URL || !env.AI_API_KEY) throw badRequest('AI_NOT_CONFIGURED', 'Máy chủ chưa được nối với 9router.');
  // Xin trả dần (stream) để đường truyền không cắt khi bài viết lâu.
  const res = await fetch(`${env.AI_BASE_URL.replace(/\/$/, '')}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AI_API_KEY}` },
    body: JSON.stringify({
      model: 'Combo_Content',
      stream: true,
      temperature: 0.4,
      messages: [
        { role: 'system', content: 'Bạn là chuyên viên SEO tiếng Việt. Làm đúng quy tắc được giao. Chỉ trả về MỘT đối tượng JSON đúng khuôn, không thêm chữ nào ngoài JSON.' },
        { role: 'user', content: deBai },
      ],
    }),
    signal: AbortSignal.timeout(280_000),
  });
  if (!res.ok) throw badRequest('AI_FAILED', `9router báo lỗi ${res.status}. Thử lại sau ít phút.`);
  const raw = await res.text();
  let text = '';
  if (raw.trimStart().startsWith('data:')) {
    for (const line of raw.split(/\r?\n/)) {
      const payload = line.slice(5).trim();
      if (!line.startsWith('data:') || !payload || payload === '[DONE]') continue;
      try {
        const chunk = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }> };
        for (const ch of chunk.choices ?? []) text += ch.delta?.content ?? '';
      } catch {
        /* bỏ đoạn lỗi */
      }
    }
  } else {
    text = (JSON.parse(raw) as { choices: Array<{ message: { content: string } }> }).choices[0]?.message.content ?? '';
  }
  return docBaiAI(text);
}

/** Lấy phần JSON trong câu trả lời và kiểm đủ các phần bắt buộc. */
export function docBaiAI(text: string): SeoBai {
  let bai: Record<string, unknown>;
  try {
    bai = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  } catch {
    throw badRequest('AI_FORMAT', 'AI trả bài sai khuôn. Bấm viết lại lần nữa.');
  }
  for (const k of ['tieu_de', 'mo_ta', 'bai_viet']) {
    if (typeof bai[k] !== 'string' || !(bai[k] as string).trim()) throw badRequest('AI_FORMAT', 'AI trả bài thiếu phần chính. Bấm viết lại lần nữa.');
  }
  const mang = (k: string) => (Array.isArray(bai[k]) ? (bai[k] as unknown[]) : []);
  for (const k of ['tu_khoa_phu', 'dan_y', 'cau_hoi', 'lien_ket', 'anh', 'bai_nen_viet_tiep', 'can_kiem_tra', 'nguon']) bai[k] = mang(k).filter(Boolean);
  bai.duong_dan = slugHoa(String(bai.duong_dan || bai.tieu_de)).slice(0, 75);
  return bai as unknown as SeoBai;
}

export async function moiBai(db: D1Database): Promise<Array<Bai & { ten: string; coAnh: boolean }>> {
  const rows = await db.prepare('SELECT id, data, anh IS NOT NULL AS co_anh FROM seo_bai ORDER BY created_at DESC LIMIT 300').all<Row>();
  return (rows.results ?? []).map((r) => ({ ...(JSON.parse(r.data) as Bai), ten: r.id, coAnh: !!r.co_anh }));
}

async function motBai(db: D1Database, id: string) {
  const r = await db.prepare('SELECT id, data, anh IS NOT NULL AS co_anh FROM seo_bai WHERE id = ?').bind(id).first<Row>();
  if (!r) throw notFound('Không có bài này');
  return { ...(JSON.parse(r.data) as Bai), ten: r.id, coAnh: !!r.co_anh };
}

export const kem15 = <T extends Bai>(b: T) => ({ ...b, muoiLam: cham15(b.tuKhoa, b.bai, b.quan_ly) });

seoRoutes.get('/san-pham', (c) => ok(c, { ngay: dna.ngay, ds: Object.keys(SP) }));

seoRoutes.get('/bai', async (c) => {
  const ds = await moiBai(c.env.DB);
  return ok(
    c,
    ds.map((b) => ({
      ten: b.ten, tieuDe: b.bai.tieu_de, web: b.web, diem: b.cham.diem, ql: b.quan_ly ?? {}, coAnh: b.coAnh,
      chuyenMuc: b.bai.chuyen_muc, cum: b.bai.chu_de_cum, d15: kem15(b).muoiLam.filter((m) => m.dat).length,
    })),
  );
});

seoRoutes.get('/bai/:id', async (c) => ok(c, kem15(await motBai(c.env.DB, c.req.param('id')))));

seoRoutes.post('/tu-khoa', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { tuKhoa?: string };
  const tuKhoa = String(b.tuKhoa ?? '').trim().slice(0, 120);
  if (!tuKhoa) throw badRequest('EMPTY', 'Nhập từ khóa trước đã');
  const nhom: Record<string, string[]> = {
    'Gợi ý chung': [''],
    'Tìm hiểu': [' là gì', ' cách', ' khi nào', ' tại sao'],
    'So sánh, đánh giá': [' loại nào', ' có tốt không', ' review'],
    'Muốn mua': [' giá', ' mua ở đâu'],
  };
  const daCo = new Set<string>();
  const ra: Array<{ ten: string; ds: string[] }> = [];
  for (const [ten, duoi] of Object.entries(nhom)) {
    const ds = (await Promise.all(duoi.map((d) => goiY(tuKhoa + d)))).flat().filter((x) => !daCo.has(x));
    ds.forEach((x) => daCo.add(x));
    if (ds.length) ra.push({ ten, ds: [...new Set(ds)].slice(0, 12) });
  }
  return ok(c, ra);
});

seoRoutes.post('/viet', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as DeBai;
  const kq = await vietBai(c.env, b);
  return ok(c, kem15({ ...kq, coAnh: false }));
});

export type DeBai = { tuKhoa?: string; sanPham?: string; ghiChu?: string; trang?: string; web?: string; quan_ly?: SeoQuanLy; thay?: string };

/** Viết một bài theo DNA rồi lưu (trang Viết bài và agent SEO cùng dùng). */
export async function vietBai(env: Env, b: DeBai): Promise<Bai & { ten: string }> {
  const db = env.DB;
  const tuKhoa = String(b.tuKhoa ?? '').trim().slice(0, 120);
  const web = String(b.web ?? '');
  const sanPham = String(b.sanPham ?? '');
  if (!tuKhoa) throw badRequest('EMPTY', 'Nhập từ khóa trước đã');
  if (!WEB[web]) throw badRequest('BAD_WEB', 'Chọn web cần viết trước đã');
  if (sanPham && !SP[sanPham]) throw badRequest('BAD_SP', 'Không thấy sản phẩm này trong DNA');
  const goi = await goiY(tuKhoa);
  // Slide 13 và 17: biết bài nào đã có để khỏi viết trùng, và chỉ gắn link tới địa chỉ thật.
  const cu = await moiBai(db);
  const daDang = cu.filter((x) => x.quan_ly?.url && x.web === web).map((x) => `${x.bai.tieu_de}: ${x.quan_ly!.url}`);
  const trang = [String(b.trang ?? '').trim().slice(0, 3000), ...daDang].filter(Boolean).join('\n');
  const daViet = cu.filter((x) => x.web === web && x.ten !== b.thay).map((x) => x.bai.tieu_de).slice(0, 40);
  const bai = await goiAI(env, `Viết 1 bài SEO.
Từ khóa chính: ${tuKhoa}
Viết cho: ${WEB[web]}
Đây là bài công khai: không đưa thông tin nội bộ trong DNA lên bài (số nhân sự từng khối, vai trò, quy mô đơn, mục tiêu và ưu tiên nội bộ, triết lý quản trị).
Sản phẩm: ${sanPham || 'không gắn sản phẩm cụ thể (không nêu claim sản phẩm nào)'}
Người dùng dặn thêm: ${String(b.ghiChu ?? '').slice(0, 2000) || 'không'}
Địa chỉ trang đã có (chỉ được gắn link tới các địa chỉ này):
${trang || 'chưa có - ghi tên bài nên viết thay cho địa chỉ'}
Người ta đang gõ tìm trên mạng: ${goi.join('; ') || 'không lấy được'}
Bài đã viết cho web này: ${daViet.join('; ') || 'chưa có'}. Nếu trùng mục đích với bài đã có thì ghi vào can_kiem_tra "nên cập nhật bài ... thay vì đăng bài mới".

=== KHUÔN TRẢ VỀ (JSON) ===
${KHUON}

=== QUY TẮC VIẾT ===
${dna.quyTac}

=== DNA CHUẨN AILLA (thắng mọi quy tắc khác) ===
${dna.chung}
${sanPham ? SP[sanPham] : ''}

=== THAY ĐỔI GẦN ĐÂY ===
${dna.thayDoi}`);
  const trangSp = web === 'Bán lẻ' ? TRANG_SP[sanPham] : undefined;
  bai.bai_viet += `\n\n## Xem thêm từ AILLA\n\n- ${trangSp ? `[Đặt mua ${sanPham}](${trangSp})` : `[Tìm hiểu về AILLA Việt Nam](${TRANG_CHU})`}\n- [Kênh TikTok của Ailla](${TIKTOK})`;
  const kq: Bai = { web, tuKhoa, sanPham, luc: nowIso(), bai, cham: chamDiem(tuKhoa, bai), ...(b.quan_ly ? { quan_ly: b.quan_ly } : {}) };
  // Agent sửa bài theo góp ý: ghi đè bản cũ ở cùng chỗ (giữ ảnh bìa, giữ ngày viết lần đầu).
  if (b.thay) {
    const cu1 = cu.find((x) => x.ten === b.thay);
    if (!cu1) throw badRequest('NOT_FOUND', 'Không còn bài này');
    kq.luc = cu1.luc;
    await db.prepare('UPDATE seo_bai SET data = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(kq), nowIso(), b.thay).run();
    return { ...kq, ten: b.thay };
  }
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO seo_bai (id, data, created_at, updated_at) VALUES (?, ?, ?, ?)').bind(id, JSON.stringify(kq), kq.luc, kq.luc).run();
  return { ...kq, ten: id };
}

// Người duyệt sửa bài và đổi trạng thái. Sửa nội dung bài đã duyệt thì phải duyệt lại.
seoRoutes.put('/bai/:id', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { bai_viet?: string; quan_ly?: SeoQuanLy };
  const { ten, coAnh, ...kq } = await motBai(c.env.DB, c.req.param('id'));
  const moi = typeof b.bai_viet === 'string' && b.bai_viet.trim() ? b.bai_viet.replace(/\r/g, '').slice(0, 60_000) : kq.bai.bai_viet;
  const ql: SeoQuanLy = { trang_thai: 'Nháp', ...kq.quan_ly, ...b.quan_ly, ngay_sua: nowIso().slice(0, 10) };
  if (moi !== kq.bai.bai_viet && ['Đã duyệt', 'Đã đăng'].includes(kq.quan_ly?.trang_thai ?? '')) Object.assign(ql, { trang_thai: 'Chờ duyệt', cong: [] });
  kq.bai.bai_viet = moi;
  kq.cham = chamDiem(kq.tuKhoa, kq.bai);
  const loi = loiChuyenTrangThai(ql, kq.cham.viPham);
  if (loi) throw conflict('NOT_READY', loi);
  kq.quan_ly = ql;
  await c.env.DB.prepare('UPDATE seo_bai SET data = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(kq), nowIso(), ten).run();
  return ok(c, kem15({ ...kq, ten, coAnh }));
});

/** Giữ ảnh agent Media vừa gửi làm ảnh bìa của bài (tin nhắn agent tự xóa sau 30 ngày nên phải chép sang đây). */
seoRoutes.post('/bai/:id/anh', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { fileId?: number };
  const f = await c.env.DB.prepare(
    `SELECT f.mime, f.data FROM agent_chat_files f JOIN agent_chat m ON m.id = f.chat_id WHERE f.id = ? AND m.owner_id = ?`,
  )
    .bind(Number(b.fileId), c.get('auth').user.id)
    .first<{ mime: string; data: string }>();
  if (!f || !/^image\/(jpeg|png|webp)$/.test(f.mime)) throw notFound('Không có ảnh này');
  const r = await c.env.DB.prepare('UPDATE seo_bai SET anh_mime = ?, anh = ?, updated_at = ? WHERE id = ?')
    .bind(f.mime, f.data, nowIso(), c.req.param('id'))
    .run();
  if (!r.meta.changes) throw notFound('Không có bài này');
  return ok(c, { ok: true });
});

seoRoutes.get('/bai/:id/anh', async (c) => {
  const r = await c.env.DB.prepare('SELECT anh_mime, anh FROM seo_bai WHERE id = ?').bind(c.req.param('id')).first<{ anh_mime: string | null; anh: string | null }>();
  if (!r?.anh || !r.anh_mime) throw notFound('Bài chưa có ảnh');
  const bytes = Uint8Array.from(atob(r.anh), (ch) => ch.charCodeAt(0));
  return new Response(bytes, { headers: { 'Content-Type': r.anh_mime, 'Cache-Control': 'private, no-cache', 'X-Content-Type-Options': 'nosniff' } });
});

/* Bảng theo dõi (kế hoạch từ khóa, đo lường, lần kiểm web) */
seoRoutes.get('/so', async (c) => {
  const r = await c.env.DB.prepare("SELECT v FROM seo_so WHERE k = 'main'").first<{ v: string }>();
  return ok(c, r ? JSON.parse(r.v) : {});
});

seoRoutes.put('/so', async (c) => {
  const raw = await c.req.text();
  if (raw.length > 500_000) throw badRequest('TOO_LARGE', 'Dữ liệu quá lớn');
  const v = JSON.parse(raw) as unknown;
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw badRequest('BAD', 'Dữ liệu không đúng');
  await c.env.DB.prepare(
    `INSERT INTO seo_so (k, v, updated_at) VALUES ('main', ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at`,
  )
    .bind(JSON.stringify(v), nowIso())
    .run();
  return ok(c, { ok: true });
});

seoRoutes.post('/kiem-web', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { url?: string };
  try {
    return ok(c, await kiemWeb(String(b.url ?? '')));
  } catch (e) {
    throw badRequest('KIEM_FAILED', 'Không kiểm được: ' + (e instanceof Error ? e.message : ''));
  }
});
