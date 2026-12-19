import { nowIso } from '@shared/datetime';
import type { Env as Bindings } from '../env';
import { badRequest } from '../lib/http';
import { pack, unpack } from '../lib/pack';
import { getStatus } from './tiktokAds';

/**
 * Nạp báo cáo sàn (chị Hoa chốt 08/12/2026): mọi file báo cáo sàn, người tải tay hay agent tải, đều gửi qua web;
 * web cất vào Drive "Báo cáo kênh (web ABOS)" › tháng › thư mục shop › "1. File gốc" | "2. File tính toán" (cầu nối Apps Script)
 * và ghi lịch sử ở hub_blobs 'bc_files'. Danh sách shop dùng chung (Quản lý shop) ở hub_blobs 'bc_shops'.
 */
export const KY = /^\d{4}-(0[1-9]|1[0-2])$/;
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const KENH = /^(spe|tts|fb)$/;
export const MAX_B64 = 28 * 1024 * 1024; // khoảng 20 MB file
export const LOAI = { goc: '1. File gốc', tinh: '2. File tính toán' } as const;
const FILES_KEY = 'bc_files';
const SHOPS_KEY = 'bc_shops';

export type BcFile = {
  ky: string;
  kenh: string;
  nhom: string;
  loai: keyof typeof LOAI;
  name: string;
  id: string;
  url: string;
  folderUrl: string;
  size: number;
  at: string;
  by: string;
  /** Từ 08/12: shop (id ở Quản lý shop), loại báo cáo, khoảng ngày số liệu, đã nạp số chưa, ai tải (vai trò). */
  shop?: string;
  rtype?: string;
  from?: string;
  to?: string;
  /** cho: web vận hành chỉ cất file tháng, chờ quản trị mở file rà số rồi lưu (chị Hoa 10/12). */
  nap?: 'ok' | 'no' | 'loi' | 'cho';
  err?: string;
  vai?: string;
};

/** thumuc: tên thư mục shop trên Drive, đặt một lần lúc tạo, đổi tên shop không đổi thư mục (giữ đúng thư mục cũ đã có file). */
/** agent: agent tự tải báo cáo shop này mỗi ngày (bấm Ngắt kết nối thì thôi, agent đọc /api/agent/bc-file/shops để biết). */
/** pos: nguồn đơn Pancake của shop (cửa hàng + mã shop trong cửa hàng; acc '' = cả cửa hàng). Chỉ CEO nối (setShopPos). */
export type ShopPos = { store: string; acc: string };
export type BcShop = {
  id: string;
  kenh: 'tts' | 'spe' | 'fb';
  ten: string;
  ma: string;
  tu: string;
  on: boolean;
  thumuc: string;
  agent: boolean;
  pos?: ShopPos | null;
};

/** Shop có sẵn trước khi có Quản lý shop. Shop TikTok đầu tiên giữ toàn bộ số cũ (trước đây máy chủ chỉ tải shop này). */
export const TTS_GOC = 'aillavietnamstore';
export const DEFAULT_SHOPS: BcShop[] = [
  { id: TTS_GOC, kenh: 'tts', ten: 'Ailla Việt Nam Store', ma: 'aillavietnamstore', tu: '', on: true, thumuc: 'TikTok Shop', agent: true },
  { id: 'donnhalade', kenh: 'tts', ten: 'Gia Dụng Aibio', ma: '', tu: '', on: true, thumuc: 'TikTok Dọn Nhà Là Dễ', agent: false },
  { id: 'aillavn', kenh: 'spe', ten: 'Ailla VN (Mall)', ma: 'aillavn', tu: '', on: true, thumuc: 'Shopee Aillavn', agent: false },
  { id: 'aillavn1', kenh: 'spe', ten: 'Ailla VN1', ma: 'aillavn1', tu: '', on: true, thumuc: 'Shopee Aillavn1', agent: false },
  { id: 'fb', kenh: 'fb', ten: 'Facebook', ma: 'cửa hàng A (Poscake)', tu: '', on: true, thumuc: 'Facebook', agent: false },
];

/**
 * Nguồn đơn đã chạy trước khi có ô nối trên web (kiểm Pancake 10/12): chỉ dùng khi shop chưa từng lưu nguồn đơn.
 * Shopee: cùng cửa hàng, tách theo mã shop (1229028516 = Ailla VN Mall, 1026269 = Ailla VN1, theo chị Hoa 16/11).
 */
const POS_CU: Record<string, ShopPos> = {
  [TTS_GOC]: { store: '1635334048', acc: '1025869' },
  aillavn: { store: '430024955', acc: '1229028516' },
  aillavn1: { store: '430024955', acc: '1026269' },
  fb: { store: '30005296', acc: '' },
};
const withPos = (s: BcShop): BcShop => ({ ...s, agent: s.agent === true, pos: s.pos === undefined ? (POS_CU[s.id] ?? null) : s.pos });

export const clean = (s: unknown, max: number) =>
  String(s ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

async function readBlob<T>(db: D1Database, key: string): Promise<T | null> {
  const row = await db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(key).first<{ data: string }>();
  if (!row) return null;
  try {
    return JSON.parse(await unpack(row.data)) as T;
  } catch {
    return null;
  }
}
async function writeBlob(db: D1Database, key: string, v: unknown, by: string) {
  await db
    .prepare(
      `INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)
       ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .bind(key, await pack(JSON.stringify(v)), nowIso(), by || null)
    .run();
}

export async function loadFiles(db: D1Database): Promise<BcFile[]> {
  const v = await readBlob<{ files?: BcFile[] }>(db, FILES_KEY);
  return Array.isArray(v?.files) ? v.files : [];
}
export async function loadShops(db: D1Database): Promise<BcShop[]> {
  const v = await readBlob<{ shops?: BcShop[] }>(db, SHOPS_KEY);
  return (Array.isArray(v?.shops) && v.shops.length ? v.shops : DEFAULT_SHOPS).map(withPos);
}

/**
 * Tên shop TikTok lấy theo tên TikTok trả về khi nối tài khoản (TikTok Ads, chị Hoa 08/12: "lấy luôn tên hiện khi nối tài khoản").
 * Chưa nối (hoặc TikTok không trả về) thì dùng tên đặt ở Quản lý Kênh & TKQC. Chỉ để đọc: tên lưu (ten) và thư mục Drive giữ nguyên.
 */
/** Shop ở Quản lý shop → mã cửa hàng TikTok (dùng cho tên shop và tiền quảng cáo tự lấy theo shop). */
export const TT_STORE: Record<string, string> = { [TTS_GOC]: '7494981351886522432', donnhalade: '7495907204128409981' };
export async function shopsForRead(db: D1Database): Promise<(BcShop & { tenTT?: string })[]> {
  const L = await loadShops(db);
  const stores = (await getStatus(db)).stores ?? [];
  return L.map((s) => {
    const st = s.kenh === 'tts' ? stores.find((x) => x.id === TT_STORE[s.id]) : undefined;
    return st?.name ? { ...s, tenTT: st.name } : s;
  });
}

/** Kiểm danh sách shop gửi lên: không xoá shop đã có (chỉ tắt), không đổi kênh / thư mục của shop đã có, tên không trùng trong một kênh. */
export function checkShops(cur: BcShop[], body: unknown): BcShop[] {
  if (!Array.isArray(body) || !body.length || body.length > 40) throw badRequest('BAD_SHOPS', 'Danh sách shop không hợp lệ');
  const out: BcShop[] = [];
  for (const x of body as Record<string, unknown>[]) {
    const id = String(x?.id ?? '');
    const kenh = String(x?.kenh ?? '');
    const ten = clean(x?.ten, 60);
    if (!/^[a-z0-9-]{2,40}$/.test(id) || !KENH.test(kenh) || !ten) throw badRequest('BAD_SHOP', 'Shop thiếu tên hoặc kênh');
    const tu = String(x?.tu ?? '');
    const old = cur.find((s) => s.id === id);
    if (old && old.kenh !== kenh) throw badRequest('BAD_SHOP', `Không đổi kênh của shop ${old.ten}`);
    if (out.some((s) => s.id === id)) throw badRequest('BAD_SHOP', 'Trùng mã shop');
    if (out.some((s) => s.kenh === kenh && s.ten.toLowerCase() === ten.toLowerCase())) throw badRequest('BAD_SHOP', `Đã có shop tên ${ten}`);
    out.push({
      id,
      kenh: kenh as BcShop['kenh'],
      ten,
      ma: clean(x?.ma, 60),
      tu: KY.test(tu) ? tu : '',
      on: x?.on !== false,
      agent: x?.agent === true,
      pos: old ? (old.pos ?? null) : null,
      thumuc: old ? old.thumuc : clean(`${kenh === 'tts' ? 'TikTok' : kenh === 'spe' ? 'Shopee' : 'Facebook'} ${ten}`, 60),
    });
  }
  const gone = cur.filter((s) => !out.some((x) => x.id === s.id));
  if (gone.length) throw badRequest('NO_DELETE', `Không xoá shop, chỉ tắt: ${gone.map((s) => s.ten).join(', ')}`);
  return out;
}
export async function saveShops(db: D1Database, shops: BcShop[], by: string) {
  await writeBlob(db, SHOPS_KEY, { shops }, by);
}

/** Nối / gỡ nguồn đơn Pancake cho một shop. Một (cửa hàng, mã shop) chỉ thuộc một shop; nối "cả cửa hàng" thì cửa hàng đó không chia cho shop khác. */
export async function setShopPos(db: D1Database, id: string, pos: ShopPos | null, by: string): Promise<BcShop[]> {
  const L = await loadShops(db);
  const s = L.find((x) => x.id === id);
  if (!s) throw badRequest('BAD_SHOP', 'Không thấy shop này');
  if (pos) {
    const clash = L.find((x) => x.id !== id && x.pos && x.pos.store === pos.store && (x.pos.acc === pos.acc || !x.pos.acc || !pos.acc));
    if (clash) throw badRequest('POS_TAKEN', `Nguồn đơn này đang nối cho shop ${clash.ten}`);
  }
  const next = L.map((x) => (x.id === id ? { ...x, pos } : x));
  await saveShops(db, next, by);
  return next;
}

/** Cất một file lên Drive qua cầu nối rồi ghi lịch sử. byName = tên tài khoản (agent hoặc người), vai = vai trò hiện trên web. */
export async function saveFile(env: Bindings, b: Record<string, unknown>, byName: string, vai: string, byId: string): Promise<BcFile> {
  if (!env.BC_DRIVE_URL || !env.BC_DRIVE_KEY) throw badRequest('NO_DRIVE', 'Chưa nối Drive để lưu file báo cáo');
  const ky = String(b.ky ?? '');
  const kenh = String(b.kenh ?? '');
  const loai = b.loai === 'tinh' ? 'tinh' : b.loai === 'goc' ? 'goc' : null;
  const name = clean(b.name, 150);
  const data = String(b.data ?? '');
  if (data.length > MAX_B64) throw badRequest('TOO_LARGE', 'File quá lớn (tối đa khoảng 20 MB)');
  let nhom = clean(b.nhom, 60);
  let shop: string | undefined;
  if (b.shop != null && b.shop !== '') {
    const s = (await loadShops(env.DB)).find((x) => x.id === String(b.shop));
    if (!s || s.kenh !== kenh) throw badRequest('BAD_SHOP', 'Shop không đúng kênh hoặc chưa có trong Quản lý shop');
    shop = s.id;
    nhom = s.thumuc;
  }
  /* kenh 'gt': file giá thành sản xuất tháng (CEO duyệt 12/12); 'luu': báo cáo tháng web tự lưu (19/12). Không có shop */
  if (!KY.test(ky) || !(KENH.test(kenh) || ((kenh === 'gt' || kenh === 'luu') && !shop)) || !loai || !nhom || !name || !data) throw badRequest('BAD_BODY', 'Thiếu tháng, kênh, loại file hoặc nội dung file');
  const from = DAY.test(String(b.from ?? '')) ? String(b.from) : undefined;
  const to = DAY.test(String(b.to ?? '')) ? String(b.to) : from;
  if (from && to && from > to) throw badRequest('BAD_RANGE', 'Khoảng ngày không hợp lệ');
  const r = await fetch(env.BC_DRIVE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: env.BC_DRIVE_KEY,
      path: [ky, nhom, LOAI[loai]],
      name,
      mime: /^[\w.+-]+\/[\w.+-]+$/.test(String(b.mime ?? '')) ? String(b.mime) : 'application/octet-stream',
      data,
    }),
  });
  const res = (await r.json().catch(() => null)) as { id?: string; url?: string; folderUrl?: string; size?: number; error?: string } | null;
  if (!res || res.error || !res.id) throw badRequest('DRIVE_FAIL', `Không lưu được file lên Drive: ${res?.error ?? 'HTTP ' + r.status}`);
  const nap = b.nap === 'ok' || b.nap === 'no' || b.nap === 'loi' || b.nap === 'cho' ? b.nap : undefined;
  const f: BcFile = {
    ky,
    kenh,
    nhom,
    loai,
    name,
    id: res.id,
    url: res.url ?? '',
    folderUrl: res.folderUrl ?? '',
    size: res.size ?? 0,
    at: nowIso(),
    by: byName,
    ...(shop ? { shop } : {}),
    ...(b.rtype ? { rtype: clean(b.rtype, 40) } : {}),
    ...(from ? { from, to } : {}),
    ...(nap ? { nap } : {}),
    ...(nap === 'loi' && b.err ? { err: clean(b.err, 200) } : {}),
    vai,
  };
  const list = await loadFiles(env.DB);
  list.push(f);
  await writeBlob(env.DB, FILES_KEY, { files: list }, byId);
  return f;
}

/** Ghi lại trạng thái nạp số của một file (sau khi web hoặc agent đọc file xong). */
export async function setNap(db: D1Database, id: string, nap: unknown, err: unknown, byId: string): Promise<BcFile> {
  if (nap !== 'ok' && nap !== 'no' && nap !== 'loi') throw badRequest('BAD_NAP', 'Trạng thái nạp không hợp lệ');
  const list = await loadFiles(db);
  const f = list.find((x) => x.id === id);
  if (!f) throw badRequest('NO_FILE', 'Không thấy file này');
  f.nap = nap;
  if (nap === 'loi' && err) f.err = clean(err, 200);
  else delete f.err;
  await writeBlob(db, FILES_KEY, { files: list }, byId);
  return f;
}
