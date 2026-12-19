import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv, Env } from '../env';
import { badRequest, forbidden, ok } from '../lib/http';
import { requirePermission } from '../middleware/rbac';
import { slugHoa } from '../lib/seoLuat';
import { goiY, moiBai, vietBai } from './seo';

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
};
export type AgentSeo = {
  tamDung?: boolean; baiNgay?: number; lanCuoi?: string; dangChay?: string;
  tk: TuKhoa[]; nk: Array<{ luc: string; chu: string }>;
};

/** 5 nhóm chủ đề: câu gốc để hỏi gợi ý, chữ nhận ra câu khách hỏi, web và sản phẩm khi viết bài. */
export const NHOM: Array<{ ten: string; goc: string[]; nhan: RegExp; web: string; sanPham: string }> = [
  { ten: 'Vệ sinh máy giặt', goc: ['vệ sinh lồng máy giặt', 'máy giặt có mùi hôi', 'gioăng máy giặt bị mốc', 'bột tẩy lồng máy giặt', 'máy giặt cửa ngang bị bẩn', 'cặn bẩn máy giặt'], nhan: /máy giặt|lồng giặt|gioăng/, web: 'Bán lẻ', sanPham: 'Bột tẩy lồng máy giặt AILLA 300g' },
  { ten: 'Giặt giũ', goc: ['quần áo bị hôi', 'quần áo phơi trong nhà', 'nước xả vải', 'giặt đồ em bé', 'quần áo bị ố vàng', 'cách giặt quần áo thơm lâu'], nhan: /quần áo|giặt|xả vải|phơi đồ/, web: 'Bán lẻ', sanPham: 'Nước giặt xả AILLA' },
  { ten: 'Lau sàn, rửa chén', goc: ['nước lau sàn', 'lau nhà sạch', 'sàn nhà bị dính', 'nước rửa chén', 'rửa bát bị nhờn', 'tẩy bồn cầu'], nhan: /lau sàn|lau nhà|sàn nhà|rửa chén|rửa bát|bồn cầu/, web: 'Bán lẻ', sanPham: 'Nước lau sàn bệnh viện AILLA' },
  { ten: 'Côn trùng (AiBio)', goc: ['đuổi muỗi', 'xịt muỗi', 'nhà nhiều muỗi', 'đuổi ruồi', 'muỗi trong phòng ngủ', 'xịt côn trùng sinh học'], nhan: /muỗi|ruồi|gián|côn trùng/, web: 'Bán lẻ', sanPham: 'Bình xịt muỗi sinh học AiBio' },
  { ten: 'Làm đại lý', goc: ['làm đại lý nước giặt', 'đại lý hóa phẩm', 'kinh doanh nước giặt', 'nhập sỉ nước giặt', 'phân phối nước lau sàn', 'bán nước giặt online'], nhan: /đại lý|sỉ|cộng tác viên|phân phối|nhượng quyền|(kinh doanh|bán|mở cửa hàng).*(nước giặt|nước xả|hóa phẩm|tẩy rửa|lau sàn|gia dụng)/, web: 'Tuyển đối tác', sanPham: '' },
];
const DUOI = ['', ' cách', ' tại sao', ' có nên'];
// Gợi ý phải đúng chủ đề nhóm, có dấu tiếng Việt (câu không dấu thường là gợi ý lạc), không mang tên hãng khác.
const CO_DAU = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/;
const HANG_KHAC = /sunlight|power100|tokyolife|sandokkaebi|omo|comfort|downy|ariel|tide|lix|mỹ hảo|gift|vim|raid|jumbo|hando|dnee|ecocare|surf|aba|vì dân|net|okay|swat|attack|maxkleen/;
export const hopNhom = (tu: string, nhan: RegExp) => nhan.test(tu) && CO_DAU.test(tu) && !new RegExp(`(?<!\\p{L})(${HANG_KHAC.source})(?!\\p{L})`, 'u').test(tu);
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

/** Tìm từ khóa mới, ghi vào bảng "Chờ duyệt". Mỗi ngày hỏi 2 câu gốc khác nhau của từng nhóm (xoay vòng). */
export async function timTuKhoa(env: Env, luot: 'tay' | 'hang-ngay'): Promise<number> {
  const ngay = Math.floor(Date.now() / 86_400_000);
  const tim: Array<{ tu: string; nhom: string; nguon: string }> = [];
  await Promise.all(
    NHOM.map(async (n) => {
      const goc = [n.goc[(ngay * 2) % n.goc.length], n.goc[(ngay * 2 + 1) % n.goc.length]];
      const ds = (await Promise.all(goc.flatMap((g) => DUOI.map((d) => goiY(g + d))))).flat().map(chuan);
      // Ưu tiên cụm dài (khách gõ cụ thể hơn, dễ lên hạng hơn).
      const moi = [...new Set(ds)].filter((x) => x.length >= 10 && !goc.includes(x) && hopNhom(x, n.nhan)).sort((a, b) => b.length - a.length);
      moi.forEach((tu) => tim.push({ tu, nhom: n.ten, nguon: 'Gợi ý tìm kiếm Google' }));
    }),
  );
  const khach = await cauKhachHoi(env.DB);
  khach.forEach((k) => tim.push({ ...k, nguon: 'Khách hỏi qua Zalo' }));
  let them = 0;
  await sua(env.DB, (a) => {
    const co = new Set(a.tk.map((x) => x.id));
    const dem: Record<string, number> = {};
    for (const t of tim) {
      const id = slugHoa(t.tu);
      if (!id || co.has(id) || (dem[t.nhom] ?? 0) >= MOI_NHOM) continue;
      co.add(id);
      dem[t.nhom] = (dem[t.nhom] ?? 0) + 1;
      a.tk.push({ id, tu: t.tu, nhom: t.nhom, nguon: t.nguon, luc: nowIso(), tt: 'cho' });
      them++;
    }
    a.lanCuoi = nowIso();
    const theoNhom = Object.entries(dem).map(([k, v]) => `${k} ${v}`).join(', ');
    ghi(a, them ? `Tìm được ${them} từ khóa mới (${theoNhom}). Chờ chị duyệt.` : 'Tìm từ khóa: không có từ mới so với bảng.');
    if (luot === 'tay') a.nk[a.nk.length - 1]!.chu += ' (chị bấm chạy ngay)';
  });
  return them;
}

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
    try {
      const bai = await vietBai(env, {
        tuKhoa: t.tu, web: n.web, sanPham: n.sanPham,
        ghiChu: `Bài cho web ailla.vn, nhóm chủ đề "${t.nhom}". Từ khóa lấy từ: ${t.nguon}.`,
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

/** Cron 7:15 sáng giờ Việt Nam. */
export async function cronSeo(env: Env, scheduledTime: number): Promise<string | null> {
  const d = new Date(scheduledTime + 7 * 3_600_000);
  if (d.getUTCHours() !== 7 || d.getUTCMinutes() < 15 || d.getUTCMinutes() >= 30) return null;
  const a = await doc(env.DB);
  if (a.tamDung) {
    await sua(env.DB, (b) => ghi(b, `Agent đang tạm dừng, bỏ lượt ${GIO_CHAY} sáng nay.`));
    return 'tam dung';
  }
  const tk = await timTuKhoa(env, 'hang-ngay');
  const bai = await vietTheoLich(env);
  return `tu khoa moi ${tk}, bai ${bai}`;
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
  const bai = (await moiBai(c.env.DB)).map((b) => ({
    ten: b.ten, tieuDe: b.bai.tieu_de, tuKhoa: b.tuKhoa, tt: b.quan_ly?.trang_thai || 'Nháp', ngay: b.quan_ly?.ngay_sua || b.luc.slice(0, 10),
    agent: !!b.quan_ly?.agent, viPham: b.cham.viPham.length,
  }));
  return ok(c, { ...a, baiNgay: a.baiNgay ?? 1, gio: GIO_CHAY, nhom: NHOM.map((n) => n.ten), bai });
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
