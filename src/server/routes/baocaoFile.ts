import { Hono } from 'hono';
import { nowIso } from '@shared/datetime';
import type { AppEnv, AuthContext } from '../env';
import { badRequest, forbidden, ok } from '../lib/http';
import { pack, unpack } from '../lib/pack';
import { adminOnlyEndpoint } from '../middleware/adminHost';
import { requirePermission } from '../middleware/rbac';
import { loadFbMoney } from '../services/fbCost';
import { AGENT_SCOPE_PREFIX } from '@shared/agent';
import { download, saKey } from '../services/gdrive';
import { KENH, KY, checkShops, loadFiles, loadShops, saveFile, shopsForRead, saveShops, setNap, setShopPos, type BcFile } from '../services/bcFiles';
import { STORE_RE, listStores } from '../services/posStores';
import { luuBaoCaoThang } from '../services/baoCaoThang';

/**
 * Lưu file báo cáo tháng lên Drive (chị Hoa duyệt 16/11/2026): mỗi lần kế toán tải báo cáo kênh lên trang quản trị,
 * web cất nguyên file gốc từ sàn và file tính toán (từng đơn → ra số trên web) vào Drive của chị,
 * thư mục "Báo cáo kênh (web ABOS)" › tháng › kênh/shop › "1. File gốc" | "2. File tính toán".
 * Ghi qua cầu nối Apps Script chạy bằng tài khoản Drive của chị (BC_DRIVE_URL + khóa BC_DRIVE_KEY); cầu nối chỉ thêm file, không xóa, không sửa.
 * Danh sách file đã lưu nằm ở hub_blobs 'bc_files'. Chỉ CEO và kế toán.
 */
export const baocaoFileRoutes = new Hono<AppEnv>();
baocaoFileRoutes.use('*', requirePermission('hub.access'));

const canMoney = (a: AuthContext) => a.user.role === 'CEO' || a.permissions.includes('debt.read.all');
export type { BcFile };
const loadList = loadFiles;

baocaoFileRoutes.get('/', async (c) => {
  if (!canMoney(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán xem file báo cáo');
  const ky = c.req.query('ky');
  /* File giá thành (kenh 'gt') và báo cáo tháng web tự lưu ('luu') chỉ trả khi trang đó hỏi, không lẫn vào lịch sử Nạp báo cáo kênh */
  const k = c.req.query('kenh');
  const list = (await loadList(c.env.DB)).filter((f) => (k === 'gt' || k === 'luu' ? f.kenh === k : f.kenh !== 'gt' && f.kenh !== 'luu'));
  return ok(c, { ready: !!(c.env.BC_DRIVE_URL && c.env.BC_DRIVE_KEY), files: ky && KY.test(ky) ? list.filter((f) => f.ky === ky) : list });
});

/**
 * Đối soát tiền về Facebook theo tháng (cách chị Huệ, 18/11/2026): kế toán nạp file đơn FB + file tiền về SPX/Best ở trang Facebook,
 * trang tính (fbdscalc.js) rồi lưu bản tóm tắt theo tháng (không mã đơn, không thông tin khách) ở hub_blobs 'fb_doisoat'.
 * Doanh thu Facebook tháng đó trên web lấy theo số này.
 */
const FB_KEY = 'fb_doisoat';
const LINK_KEY = 'bc_links';
async function loadFb(db: D1Database): Promise<Record<string, unknown>> {
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(FB_KEY).first<{ data: string }>();
  if (!row) return {};
  try {
    const v = JSON.parse(await unpack(row.data)) as Record<string, unknown>;
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
baocaoFileRoutes.get('/fb', async (c) => {
  if (!canMoney(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán xem đối soát Facebook');
  return ok(c, await loadFb(c.env.DB));
});
/**
 * Đơn Facebook TẠO trong tháng ky, lấy từ số web kéo hằng ngày (fb_money): mã đơn, mã vận đơn, tiền hàng (COD), phí hãng,
 * kèm cờ hoàn nếu đơn có trong danh sách hàng hoàn (ret_orders). Thay cho việc nạp lại file đơn FB khi đối soát tiền về.
 */
baocaoFileRoutes.get('/fb-orders', async (c) => {
  if (!canMoney(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán xem đối soát Facebook');
  const ky = c.req.query('ky') ?? '';
  if (!KY.test(ky)) throw badRequest('BAD_KY', 'Chọn tháng');
  const fm = await loadFbMoney(c.env.DB, `${ky}-01`); // đơn tạo trong tháng ky gửi từ ngày 01 trở đi; tháng cũ lấy cả kho lưu trữ
  const list = Object.entries(fm.o)
    .filter(([, v]) => (v[4] ?? '').slice(0, 7) === ky)
    .map(([id, v]) => ({ id, track: v[3] ?? '', cod: v[1], ship: v[2], day: v[4] ?? '' }));
  const hoan = new Set<string>();
  const ids = list.map((x) => x.id);
  for (let i = 0; i < ids.length; i += 90) {
    const part = ids.slice(i, i + 90);
    const r = await c.env.DB.prepare(`SELECT order_id FROM ret_orders WHERE channel = 'FACEBOOK' AND order_id IN (${part.map(() => '?').join(',')})`)
      .bind(...part)
      .all<{ order_id: string }>();
    for (const x of r.results ?? []) hoan.add(x.order_id);
  }
  const noCreated = Object.values(fm.o).filter((v) => v[0].slice(0, 7) >= ky && !v[4]).length;
  return ok(c, { ky, at: fm.at, noCreated, orders: list.map((x) => ({ ...x, hoan: hoan.has(x.id) })) });
});

/** Link thư mục Drive kế toán dán cho từng tháng (mục Tải báo cáo, chị Hoa 18/11/2026). Tháng chưa đối soát vẫn dán được. */
baocaoFileRoutes.put('/link', adminOnlyEndpoint, async (c) => {
  const auth = c.get('auth');
  if (!canMoney(auth)) throw forbidden('Chỉ CEO hoặc kế toán');
  const b = (await c.req.json().catch(() => null)) as { kenh?: unknown; ky?: unknown; link?: unknown } | null;
  const kenh = String(b?.kenh ?? '');
  const ky = String(b?.ky ?? '');
  const link = String(b?.link ?? '').trim();
  if (!KENH.test(kenh) || !KY.test(ky)) throw badRequest('BAD_BODY', 'Thiếu kênh hoặc tháng');
  if (link && !/^https:\/\/(drive|docs)\.google\.com\//.test(link)) throw badRequest('BAD_LINK', 'Dán link Google Drive (bắt đầu bằng https://drive.google.com/)');
  const row = await c.env.DB.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(LINK_KEY).first<{ data: string }>();
  let all: Record<string, string> = {};
  try {
    all = row ? (JSON.parse(await unpack(row.data)) as Record<string, string>) : {};
  } catch {
    all = {};
  }
  const k = `${kenh}|${ky}`;
  if (link) all[k] = link.slice(0, 500);
  else delete all[k];
  await c.env.DB.prepare(
    `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)
     ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  )
    .bind(LINK_KEY, await pack(JSON.stringify(all)), nowIso(), auth.user.id)
    .run();
  return ok(c, all);
});
baocaoFileRoutes.get('/link', async (c) => {
  if (!canMoney(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán');
  const row = await c.env.DB.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(LINK_KEY).first<{ data: string }>();
  try {
    return ok(c, row ? JSON.parse(await unpack(row.data)) : {});
  } catch {
    return ok(c, {});
  }
});

baocaoFileRoutes.put('/fb', adminOnlyEndpoint, async (c) => {
  const auth = c.get('auth');
  if (!canMoney(auth)) throw forbidden('Chỉ CEO hoặc kế toán lưu đối soát Facebook');
  const b = (await c.req.json().catch(() => null)) as { ky?: unknown; s?: Record<string, unknown> } | null;
  const ky = String(b?.ky ?? '');
  const s = b?.s;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!KY.test(ky) || !s || typeof s !== 'object' || !num(s.dt) || !num(s.don) || !num(s.ship)) throw badRequest('BAD_BODY', 'Thiếu tháng hoặc số đối soát');
  const json = JSON.stringify(s);
  if (json.length > 200_000) throw badRequest('TOO_LARGE', 'Bản tóm tắt quá lớn');
  const all = await loadFb(c.env.DB);
  const at = nowIso();
  all[ky] = { ...s, ky, at, by: auth.user.display_name };
  await c.env.DB.prepare(
    `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)
     ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  )
    .bind(FB_KEY, await pack(JSON.stringify(all)), at, auth.user.id)
    .run();
  return ok(c, all[ky]);
});

/** Nạp báo cáo nằm ở web vận hành (chị Hoa 08/12): cất file lên Drive làm được ở cả hai địa chỉ, vẫn chỉ CEO / kế toán. Số tháng vẫn chỉ lưu ở web quản trị. */
baocaoFileRoutes.post('/', async (c) => {
  const auth = c.get('auth');
  if (!canMoney(auth)) throw forbidden('Chỉ CEO hoặc kế toán lưu file báo cáo');
  const raw = await c.req.text();
  if (raw.length > 28 * 1024 * 1024 + 4096) throw badRequest('TOO_LARGE', 'File quá lớn (tối đa khoảng 20 MB)');
  const vai = auth.user.role === 'CEO' ? 'CEO' : 'Kế toán';
  return ok(c, await saveFile(c.env, JSON.parse(raw) as Record<string, unknown>, auth.user.display_name, vai, auth.user.id));
});

/** CEO lưu lại báo cáo tháng lên Drive ngay (lưu bù tháng cũ, hoặc lưu lại sau khi số được bổ sung): thêm bản mới, không ghi đè. */
baocaoFileRoutes.post('/luu-thang', async (c) => {
  const auth = c.get('auth');
  if (auth.user.role !== 'CEO') throw forbidden('Chỉ CEO lưu báo cáo tháng lên Drive');
  const b = (await c.req.json().catch(() => ({}))) as { ky?: unknown };
  const ky = String(b.ky ?? '');
  if (!KY.test(ky)) throw badRequest('BAD_KY', 'Chọn tháng');
  const files = await luuBaoCaoThang(c.env, ky, auth.user.display_name, 'CEO', auth.user.id);
  if (!files.length) throw badRequest('NO_DATA', 'Tháng này web chưa có số để lưu');
  return ok(c, files);
});

/**
 * Quản trị mở lại file gốc đã cất (file vận hành nạp, chờ đối chiếu) để rà số rồi lưu, không phải tải lại từ máy (chị Hoa 10/12).
 * Chỉ file có trong lịch sử Nạp báo cáo; đọc bằng tài khoản Drive của web, không lưu lại trên web.
 */
baocaoFileRoutes.get('/file/:id', async (c) => {
  if (!canMoney(c.get('auth'))) throw forbidden('Chỉ CEO hoặc kế toán mở file báo cáo');
  const id = c.req.param('id');
  const f = (await loadList(c.env.DB)).find((x) => x.id === id && x.loai === 'goc');
  if (!f) throw badRequest('NO_FILE', 'Không thấy file này trong lịch sử nạp báo cáo');
  const key = saKey(c.env.GDRIVE_SA_JSON);
  if (!key) throw badRequest('DRIVE_NOT_CONNECTED', 'Web chưa được nối với Google Drive');
  const d = await download(key, id);
  if (!d) throw badRequest('DRIVE_READ', 'Web chưa đọc được file này trên Drive (tài khoản Drive của web chưa được xem thư mục Báo cáo kênh)');
  return new Response(d.body, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, no-store' } });
});

/** Web đọc file xong thì ghi đã nạp số / lỗi đọc file. */
baocaoFileRoutes.patch('/nap', async (c) => {
  const auth = c.get('auth');
  if (!canMoney(auth)) throw forbidden('Chỉ CEO hoặc kế toán');
  const b = (await c.req.json().catch(() => ({}))) as { id?: unknown; nap?: unknown; err?: unknown };
  return ok(c, await setNap(c.env.DB, String(b.id ?? ''), b.nap, b.err, auth.user.id));
});

/**
 * Quản lý Kênh & TKQC › Shop bán hàng (web vận hành, chị Hoa 08/12): ai vào web cũng đọc và sửa được (nhân sự Marketing tự thêm, nối);
 * không xoá được, chỉ tắt; không đổi kênh, thư mục Drive của shop đã có (checkShops).
 */
baocaoFileRoutes.get('/shops', async (c) => ok(c, await shopsForRead(c.env.DB)));
baocaoFileRoutes.put('/shops', async (c) => {
  const auth = c.get('auth');
  const b = (await c.req.json().catch(() => ({}))) as { shops?: unknown };
  const shops = checkShops(await loadShops(c.env.DB), b.shops);
  await saveShops(c.env.DB, shops, auth.user.id);
  return ok(c, shops);
});

/** CEO nối nguồn đơn Pancake cho một shop (chị Hoa 10/12): chọn cửa hàng đã nối + shop trong cửa hàng; store rỗng = gỡ nối. */
const KENH_CH: Record<string, string> = { tts: 'TIKTOK', spe: 'SHOPEE', fb: 'FACEBOOK' };
baocaoFileRoutes.put('/shops/:id/pos', async (c) => {
  const auth = c.get('auth');
  if (auth.user.role !== 'CEO') throw forbidden('Chỉ CEO nối nguồn đơn Pancake');
  const id = c.req.param('id');
  const b = (await c.req.json().catch(() => ({}))) as { store?: unknown; acc?: unknown };
  const store = String(b.store ?? '').trim();
  const acc = String(b.acc ?? '').trim();
  if (!store) return ok(c, await setShopPos(c.env.DB, id, null, auth.user.id));
  if (!STORE_RE.test(store) || !/^[\w-]{0,60}$/.test(acc)) throw badRequest('BAD_POS', 'Nguồn đơn không hợp lệ');
  const shop = (await loadShops(c.env.DB)).find((s) => s.id === id);
  const st = (await listStores(c.env.DB)).find((s) => s.store === store);
  if (!shop || !st) throw badRequest('BAD_POS', 'Cửa hàng Pancake này chưa nối trên web');
  if (KENH_CH[shop.kenh] !== st.channel) throw badRequest('BAD_POS', 'Cửa hàng Pancake này thuộc kênh khác');
  return ok(c, await setShopPos(c.env.DB, id, { store, acc }, auth.user.id));
});

/**
 * Agent tải báo cáo sàn gửi file lên web (không chép thẳng vào Drive): /api/agent/bc-file.
 * Chỉ agent được CEO tick phạm vi "Báo cáo sàn". Agent gửi kèm shop (nó biết đang đăng nhập shop nào), loại báo cáo, khoảng ngày.
 */
export const agentBcFileRoutes = new Hono<AppEnv>();
agentBcFileRoutes.use('*', requirePermission('agent.read'));
agentBcFileRoutes.use('*', async (c, next) => {
  if (!c.get('auth').permissions.includes(AGENT_SCOPE_PREFIX + 'baocao_san')) throw forbidden('Agent này chưa được phép nạp báo cáo sàn');
  await next();
});
agentBcFileRoutes.get('/shops', async (c) => ok(c, await shopsForRead(c.env.DB)));
agentBcFileRoutes.post('/', async (c) => {
  const auth = c.get('auth');
  const raw = await c.req.text();
  if (raw.length > 28 * 1024 * 1024 + 4096) throw badRequest('TOO_LARGE', 'File quá lớn (tối đa khoảng 20 MB)');
  const b = JSON.parse(raw) as Record<string, unknown>;
  if (!b.shop) throw badRequest('NO_SHOP', 'Agent phải gửi kèm shop');
  return ok(c, await saveFile(c.env, b, auth.user.display_name, 'Agent', auth.user.id));
});
agentBcFileRoutes.patch('/nap', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { id?: unknown; nap?: unknown; err?: unknown };
  return ok(c, await setNap(c.env.DB, String(b.id ?? ''), b.nap, b.err, c.get('auth').user.id));
});
