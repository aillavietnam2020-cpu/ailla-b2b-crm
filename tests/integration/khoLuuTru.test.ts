import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';
import { addDays, chuyenNgayCuVaoKho, themNgayTuKho } from '../../src/server/lib/khoThang';
import { pack, unpack } from '../../src/server/lib/pack';
import { loadFbMoney } from '../../src/server/services/fbCost';
import { guardDay } from '../../src/server/services/poscake';
import { ADS_FB_KEEP_DAYS } from '../../src/server/routes/ingest';

// Chị Hoa 19/12/2026: dữ liệu web lưu năm này qua năm khác, không xóa. Số cũ chuyển sang kho tháng `<key>@YYYY-MM`.
let ctx: TestContext;
const db = () => ctx.db as unknown as D1Database;
const blob = async (key: string) => {
  const r = await ctx.db.prepare('SELECT data FROM hub_blobs WHERE key = ?').bind(key).first<{ data: string }>();
  return r ? JSON.parse(await unpack(r.data)) : null;
};
const putBlob = async (key: string, data: unknown) =>
  ctx.db
    .prepare("INSERT INTO hub_blobs (key, data, admin_only, updated_at) VALUES (?, ?, 0, '2026-12-19') ON CONFLICT (key) DO UPDATE SET data = excluded.data")
    .bind(key, await pack(JSON.stringify(data)))
    .run();

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
});

describe('Kho lưu trữ theo tháng', () => {
  it('chuyển ngày cũ vào kho, gộp thêm không ghi đè, đọc lại được', async () => {
    const days: Record<string, unknown> = { '2026-09-30': 1, '2026-10-01': 2, '2026-10-02': 3, '2026-12-01': 4 };
    expect(await chuyenNgayCuVaoKho(db(), 'x', days, '2026-10-02')).toBe(2);
    expect(Object.keys(days)).toEqual(['2026-10-02', '2026-12-01']);
    await chuyenNgayCuVaoKho(db(), 'x', { '2026-10-02': 30 }, '2026-11-01');
    expect((await blob('x@2026-10')).days).toEqual({ '2026-10-01': 2, '2026-10-02': 30 });
    expect((await blob('x@2026-09')).days).toEqual({ '2026-09-30': 1 });
    const view: Record<string, unknown> = { '2026-12-01': 4 };
    expect((await themNgayTuKho(db(), 'x', view, '2026-10-01')).n).toBe(2);
    expect(view).toEqual({ '2026-12-01': 4, '2026-10-01': 2, '2026-10-02': 30 });
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('chi phí quảng cáo Facebook: ngày quá 150 ngày vào kho, trang xem kỳ cũ vẫn thấy', async () => {
    const env = { ...ctx.env, INGEST_KEY: 'khoa' };
    const days: Record<string, unknown> = {};
    const newest = '2026-12-19';
    for (let i = 0; i <= 200; i += 10) days[addDays(newest, -i)] = { fb: [{ spend: i }], pos: [] };
    const res = await ctx.app.fetch(
      new Request('http://localhost/api/ingest/ads-fb', { method: 'POST', headers: { 'X-Ingest-Key': 'khoa' }, body: JSON.stringify({ days }) }),
      env,
      { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
    );
    expect(res.status).toBe(200);
    const keepFrom = addDays(newest, -ADS_FB_KEEP_DAYS);
    const cur = await blob('ads_fb');
    expect(Object.keys(cur.days).every((d) => d >= keepFrom)).toBe(true);
    expect(Object.keys(cur.days)).toHaveLength(16);
    const all = await ctx.request(`/api/hub/blob/ads_fb?tu=${addDays(newest, -200)}`, { as: USERS.ceo });
    expect(Object.keys(all.body.data.days)).toHaveLength(21);
    const now = await ctx.request('/api/hub/blob/ads_fb', { as: USERS.ceo });
    expect(Object.keys(now.body.data.days)).toHaveLength(16);
  });

  it('tiền đơn Facebook: đọc kèm kho tháng khi xem kỳ cũ', async () => {
    await putBlob('fb_money', { at: '', d: { '2026-12-01': [1, 100, 10] }, o: { A: ['2026-12-01', 100, 10] } });
    await putBlob('fb_money@2026-06', { d: { '2026-06-05': [2, 200, 20] }, o: { B: ['2026-06-05', 200, 20, '', '2026-06-04'] } });
    expect(Object.keys((await loadFbMoney(db())).o)).toEqual(['A']);
    const old = await loadFbMoney(db(), '2026-06-01');
    expect(Object.keys(old.o).sort()).toEqual(['A', 'B']);
    expect(old.d['2026-06-05']).toEqual([2, 200, 20]);
  });

  it('video KOC bị đẩy khỏi trang được cất vào kho', async () => {
    const r = await ctx.request('/api/hub/luu-tru/koc_videos', { as: USERS.ceo, body: { items: [{ id: 'v1', don: 3 }, { id: 'v2' }] } });
    expect(r.status).toBe(200);
    await ctx.request('/api/hub/luu-tru/koc_videos', { as: USERS.ceo, body: { items: [{ id: 'v1', don: 5 }] } });
    const k = await blob(`koc_videos@${r.body.data.month}`);
    expect(k.items).toEqual({ v1: { id: 'v1', don: 5 }, v2: { id: 'v2' } });
    expect((await ctx.request('/api/hub/luu-tru/khac', { as: USERS.ceo, body: { items: [] } })).status).toBe(404);
  });
});

describe('Bản cũ trước nút thay cả bộ', () => {
  it('lưu thành một dòng riêng, chỉ CEO/kế toán, không đọc qua đường blob thường', async () => {
    const r = await ctx.request('/api/hub/luu-tru-ban-cu', { as: USERS.ceo, body: { what: 'Bảng lương T11 trước khi mở lại', data: { rows: [1, 2] } } });
    expect(r.status).toBe(200);
    expect(r.body.data.key).toMatch(/^ban_cu@/);
    const row = await ctx.db.prepare('SELECT admin_only FROM hub_blobs WHERE key = ?').bind(r.body.data.key).first<{ admin_only: number }>();
    expect(row?.admin_only).toBe(1);
    expect((await blob(r.body.data.key)).data).toEqual({ rows: [1, 2] });
    expect((await ctx.request('/api/hub/luu-tru-ban-cu', { as: USERS.ceo, body: { what: '' } })).status).toBe(400);
  });
});

describe('Lấy số bị lỗi thì giữ số cũ', () => {
  it('Poscake trả 0 đơn cho ngày đã có đơn: chưa ghi đè', async () => {
    await ctx.db.prepare("INSERT INTO channel_runs (channel, day, orders, lines, received_at, source) VALUES ('TIKTOK', '2026-12-01', 2, 2, 'x', 'POSCAKE')").run();
    await expect(guardDay(db(), 'TIKTOK', '2026-12-01', 0)).rejects.toThrow('BẤT THƯỜNG');
    await expect(guardDay(db(), 'TIKTOK', '2026-12-01', 2)).resolves.toBeUndefined();
  });

  it('nạp hàng xuất sàn một ngày rỗng không xóa số đã có', async () => {
    await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, created_at) VALUES ('AILLATLGSX', 'Tẩy lồng', 'Chai', 'TP', 'x')").run();
    const imp = (lines: Array<{ label: string; qty: number }>) =>
      ctx.request('/api/hub/kho/online/import', { as: USERS.ceo, body: { channel: 'SHOPEE', days: [{ day: '2026-12-01', orders: 1, lines }] } });
    expect((await imp([{ label: 'AILLATLGSX - Tẩy lồng', qty: 3 }])).status).toBe(200);
    await imp([]);
    const r = await ctx.db.prepare("SELECT qty FROM channel_out WHERE channel = 'SHOPEE' AND day = '2026-12-01'").first<{ qty: number }>();
    expect(r?.qty).toBe(3);
  });
});

describe('Báo cáo tháng lên Drive', () => {
  const seed = async () => {
    await putBlob('kenh_fb', { pages: { p1: { name: 'Ailla', days: { '2026-11-03': [100, 20, 120000, 5, 2, 1, 9], '2026-12-01': [1, 1, 1, 1, 1, 1, 1] } } } });
    await putBlob('ads_fb', { acc_info: [{ account: 'a1', name: 'TK 1' }], days: { '2026-11-03': { fb: [{ account: 'a1', campaign: 'C', spend: 1000 }] } } });
    await putBlob('ads_video', { ads: [], days: {} });
    await putBlob('ads_video@2026-11', { ads: [{ ad_id: 'x', ad: 'Video X', acc: 'a1' }], days: { '2026-11-04': [['x', 500, 2, 3000]] } });
  };

  it('lập đúng 3 file của tháng, kể cả số đã vào kho tháng', async () => {
    await seed();
    const { lapBaoCaoThang } = await import('../../src/server/services/baoCaoThang');
    const XLSX = await import('xlsx');
    const f = await lapBaoCaoThang(db(), '2026-11', '2026-12-02');
    expect(f.map((x) => x.name)).toEqual(['2026-11 So lieu trang Facebook.xlsx', '2026-11 Chi phi quang cao Facebook.xlsx', '2026-11 Quang cao theo video.xlsx']);
    const rows = (i: number, s = 0) => {
      const wb = XLSX.read(f[i].data, { type: 'base64' });
      return XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[s]], { header: 1 });
    };
    expect(rows(0)[4]).toEqual(['Ailla', 100, 20, 2, 5, 2, 1, 9]);
    expect(rows(1).at(-1)).toEqual(['Cộng', 1000, 1100]);
    expect(rows(2)[4]).toEqual(['Video X', '', 'TK 1', '', 500, 2, 3000, '17%']);
    expect(await lapBaoCaoThang(db(), '2026-08', '2026-09-02')).toEqual([]);
  });

  it('9 giờ ngày 2 tự lưu tháng trước một lần, không lưu lại lần hai', async () => {
    await seed();
    const { cronBaoCaoThang } = await import('../../src/server/services/baoCaoThang');
    const goi: string[] = [];
    vi.stubGlobal('fetch', async (_u: string, i: RequestInit) => {
      const b = JSON.parse(String(i.body));
      goi.push(`${b.path.join('/')}/${b.name}`);
      return new Response(JSON.stringify({ id: `id${goi.length}`, url: 'u' }));
    });
    const env = { ...ctx.env, BC_DRIVE_URL: 'https://cau-noi', BC_DRIVE_KEY: 'k' } as never;
    const luc = (s: string) => Date.parse(s) - 7 * 3_600_000;
    expect(await cronBaoCaoThang(env, luc('2026-12-02T08:00:00Z'))).toBe('');
    expect(await cronBaoCaoThang(env, luc('2026-12-02T09:00:00Z'))).toBe('2026-11: 3 file');
    expect(goi[0]).toBe('2026-11/Số liệu web ABOS/2. File tính toán/2026-11 So lieu trang Facebook.xlsx');
    expect(await cronBaoCaoThang(env, luc('2026-12-03T09:00:00Z'))).toBe('');
    expect(goi).toHaveLength(3);
    const list = await ctx.request('/api/hub/bc-file?kenh=luu', { as: USERS.ceo });
    expect(list.body.data.files).toHaveLength(3);
    expect((await ctx.request('/api/hub/bc-file', { as: USERS.ceo })).body.data.files).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});

describe('Trang Kho lưu trữ', () => {
  it('CEO thấy ngăn tháng và bản cũ, tải về được; người khác không xem được', async () => {
    await putBlob('ads_fb@2026-06', { days: { '2026-06-01': 1 } });
    await putBlob('ads_fb', { days: {} });
    await ctx.request('/api/hub/luu-tru-ban-cu', { as: USERS.ceo, body: { what: 'Bảng giá Shopee trước khi tải file', data: { a: 1 } } });
    const r = await ctx.request('/api/hub/kho-luu-tru', { as: USERS.ceo });
    expect(r.status).toBe(200);
    expect(r.body.data.kho.map((k: { key: string }) => k.key)).toEqual(['ads_fb@2026-06']);
    expect(r.body.data.banCu[0].what).toBe('Bảng giá Shopee trước khi tải file');
    const t = await ctx.request(`/api/hub/kho-luu-tru/tai?key=${encodeURIComponent(r.body.data.banCu[0].key)}`, { as: USERS.ceo });
    expect(t.status).toBe(200);
    expect((await ctx.request('/api/hub/kho-luu-tru/tai?key=main', { as: USERS.ceo })).status).toBe(404);
    expect((await ctx.request('/api/hub/kho-luu-tru', { as: USERS.huyen })).status).toBe(403);
  });
});

describe('Dòng bị bớt khỏi dữ liệu chung được cất vào kho', () => {
  it('cắt nhật ký, xóa thẻ, bớt chat trong thẻ: phần mất cất vào kho_hub; ngăn không gửi lên thì không coi là mất', async () => {
    const { catPhanBot } = await import('../../src/server/lib/khoHub');
    const cu = { activity: [{ msg: 'a' }, { msg: 'b' }], cards: [{ id: 'c1', chat: [{ id: 'm1' }, { id: 'm2' }] }, { id: 'c2' }], chat: { p1: [{ id: 'x' }] }, costs: [{ id: 'k' }] };
    const moi = { activity: [{ msg: 'b' }], cards: [{ id: 'c1', chat: [{ id: 'm2' }] }], chat: { p1: [] } };
    expect(await catPhanBot(db(), 'main', cu, moi)).toBe(4);
    const r = await ctx.db.prepare('SELECT path, data FROM kho_hub ORDER BY path').all<{ path: string; data: string }>();
    expect(r.results.map((x) => `${x.path} ${x.data}`)).toEqual([
      'main.activity {"msg":"a"}',
      'main.cards {"id":"c2"}',
      'main.cards.chat {"the":"c1","id":"m1"}',
      'main.chat.p1 {"id":"x"}',
    ]);
    expect(await catPhanBot(db(), 'main', cu, moi)).toBe(4);
    expect((await ctx.db.prepare('SELECT COUNT(*) AS n FROM kho_hub').first<{ n: number }>())?.n).toBe(4);
  });

  it('file Digital mỗi tháng giữ một bản chụp', async () => {
    const env = { ...ctx.env, INGEST_KEY: 'khoa' };
    const res = await ctx.app.fetch(
      new Request('http://localhost/api/ingest/ads-live', { method: 'POST', headers: { 'X-Ingest-Key': 'khoa' }, body: JSON.stringify({ tabs: { a: [[1]] } }) }),
      env,
      { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
    );
    expect(res.status).toBe(200);
    const k = await ctx.db.prepare("SELECT key FROM hub_blobs WHERE key LIKE 'ads_live@%'").first<{ key: string }>();
    expect(k?.key).toMatch(/^ads_live@\d{4}-\d{2}$/);
    expect((await blob(k!.key)).tabs).toEqual({ a: [[1]] });
  });
});

describe('Sao lưu cả web hằng tuần lên Drive', () => {
  const goi = (path: string, init: RequestInit, key = 'khoa-sl') =>
    ctx.app.fetch(
      new Request('http://localhost/api/backup' + path, { ...init, headers: { 'X-Backup-Key': key, 'Content-Type': 'application/json' } }),
      { ...ctx.env, BACKUP_KEY: 'khoa-sl' },
      { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
    );
  it('VPS báo kết quả bằng khoá sao lưu; trang Kho lưu trữ hiện lịch sử; quá 8 ngày thì web tự báo', async () => {
    expect((await goi('/ket-qua', { method: 'POST', body: '{}' }, 'sai-khoa-xx')).status).toBe(401);
    const { cronKiemSaoLuu } = await import('../../src/server/services/saoLuuKiem');
    const env = ctx.env as never;
    const luc = (s: string) => Date.parse(s);
    // chưa có lần nào xong: 9 giờ sáng VN (2 giờ UTC) báo, giờ khác không chạy
    expect(await cronKiemSaoLuu(env, luc('2026-12-20T05:00:00Z'))).toBeNull();
    expect(await cronKiemSaoLuu(env, luc('2026-12-20T02:00:00Z'))).not.toBeNull();
    const r = await goi('/ket-qua', { method: 'POST', body: JSON.stringify({ ok: true, file: 'ailla-2026-12-20.sql.gz', bytes: 1000, tables: 207, rows: 332077, link: 'https://drive' }) });
    expect(r.status).toBe(200);
    await goi('/ket-qua', { method: 'POST', body: JSON.stringify({ ok: false, loi: 'Drive từ chối' }) });
    const k = await ctx.request('/api/hub/kho-luu-tru', { as: USERS.ceo });
    expect(k.body.data.saoLuu.map((x: { ok: boolean }) => x.ok)).toEqual([false, true]);
    const at = Date.parse(k.body.data.saoLuu[1].at);
    expect(await cronKiemSaoLuu(env, Math.floor(at / 864e5 + 3) * 864e5 + 2 * 36e5)).toBeNull();
    expect(await cronKiemSaoLuu(env, Math.floor(at / 864e5 + 10) * 864e5 + 2 * 36e5)).not.toBeNull();
  });
});

describe('Nút Xóa không làm mất dữ liệu', () => {
  it('xóa dòng ở bảng nghiệp vụ thì dòng cũ tự vào kho trước; mã khóa trang Facebook không chép', async () => {
    await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, grp, min_stock, active, created_at) VALUES ('NVL9', 'Hương chanh', 'kg', 'NVL', '', 0, 1, '2026-12-19')").run();
    await ctx.db.prepare("INSERT INTO kho_map (crm_sku, misa_code, factor, note) VALUES ('SKU1', 'NVL9', 1, 'ghi chú')").run();
    await ctx.db.prepare('DELETE FROM kho_map').run();
    const r = await ctx.db.prepare("SELECT path, data FROM kho_hub WHERE path = 'xoa.kho_map'").all<{ path: string; data: string }>();
    expect(r.results).toHaveLength(1);
    expect(JSON.parse(r.results[0].data)).toEqual({ crm_sku: 'SKU1', misa_code: 'NVL9', factor: 1, note: 'ghi chú' });
    await ctx.db.prepare("INSERT INTO fp_pages (page_id, name, token, is_test, active, created_at, created_by) VALUES ('p1', 'Trang', 'BI-MAT', 0, 1, '2026-12-19', NULL)").run();
    await ctx.db.prepare("DELETE FROM fp_pages WHERE page_id = 'p1'").run();
    const f = await ctx.db.prepare("SELECT data FROM kho_hub WHERE path = 'xoa.fp_pages'").first<{ data: string }>();
    expect(f!.data).toContain('Trang');
    expect(f!.data).not.toContain('BI-MAT');
  });
});
