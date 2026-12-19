import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Website & SEO: chỉ CEO dùng; viết bài qua 9router (giả lập), duyệt phải đủ điều kiện. */
let ctx: TestContext;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  ctx.env.AI_BASE_URL = 'https://ai.test';
  ctx.env.AI_API_KEY = 'x';
  const bai = {
    tieu_de: 'Máy giặt có mùi hôi: cách xử lý tại nhà',
    mo_ta: 'Máy giặt có mùi hôi thường do cặn trong lồng.',
    bai_viet: '# Máy giặt có mùi hôi\n\nMáy giặt có mùi hôi thường do cặn bám trong lồng.',
    cau_hoi: [{ hoi: 'Bao lâu vệ sinh một lần?', dap: 'Khoảng 1 tháng.' }],
  };
  const sse = `data: ${JSON.stringify({ choices: [{ delta: { content: 'Đây là bài: ' + JSON.stringify(bai) } }] })}\n\ndata: [DONE]\n`;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(String(url).startsWith('https://ai.test') ? sse : '["x",["gợi ý"]]')));
});
afterEach(() => vi.unstubAllGlobals());

describe('Website & SEO', () => {
  it('người không phải CEO bị chặn', async () => {
    expect((await ctx.request('/api/hub/seo/bai', { as: USERS.manager })).status).toBe(403);
  });

  it('viết bài, lưu, và không cho duyệt khi chưa đủ 3 mục', async () => {
    const r = await ctx.request('/api/hub/seo/viet', { as: USERS.ceo, body: { web: 'Bán lẻ', tuKhoa: 'máy giặt có mùi hôi', sanPham: 'Bột tẩy lồng máy giặt AILLA 300g' } });
    expect(r.status).toBe(200);
    expect(r.body.data.bai.bai_viet).toContain('giadungailla.online/tay-long-giat-ailla');
    expect(r.body.data.muoiLam).toHaveLength(15);
    const id = r.body.data.ten as string;

    const ds = await ctx.request('/api/hub/seo/bai', { as: USERS.ceo });
    expect(ds.body.data).toHaveLength(1);

    const duyet = await ctx.request(`/api/hub/seo/bai/${id}`, { as: USERS.ceo, method: 'PUT', body: { quan_ly: { trang_thai: 'Đã duyệt', nguoi_duyet: 'CEO' } } });
    expect(duyet.status).toBe(409);
    const du = await ctx.request(`/api/hub/seo/bai/${id}`, { as: USERS.ceo, method: 'PUT', body: { quan_ly: { trang_thai: 'Đã duyệt', nguoi_duyet: 'CEO', cong: [true, true, true] } } });
    expect(du.status).toBe(200);
    const sua = await ctx.request(`/api/hub/seo/bai/${id}`, { as: USERS.ceo, method: 'PUT', body: { bai_viet: '# Bài đã sửa' } });
    expect(sua.body.data.quan_ly.trang_thai).toBe('Chờ duyệt');
  });

  it('lưu bảng theo dõi', async () => {
    await ctx.request('/api/hub/seo/so', { as: USERS.ceo, method: 'PUT', body: { x: 'bột tẩy' } });
    expect((await ctx.request('/api/hub/seo/so', { as: USERS.ceo })).body.data.x).toBe('bột tẩy');
  });
});

describe('Website & SEO: ảnh bìa', () => {
  it('bài mới chưa có trạng thái vẫn ghi được việc đang chờ Media vẽ', async () => {
    const r = await ctx.request('/api/hub/seo/viet', { as: USERS.ceo, body: { web: 'Gia công', tuKhoa: 'gia công nước giặt' } });
    const p = await ctx.request(`/api/hub/seo/bai/${r.body.data.ten}`, { as: USERS.ceo, method: 'PUT', body: { quan_ly: { anh_cho: 5 } } });
    expect(p.status).toBe(200);
    expect(p.body.data.quan_ly).toMatchObject({ anh_cho: 5, trang_thai: 'Nháp' });
  });
});

describe('Agent SEO (Tiến trình SEO)', () => {
  // 7:15 sáng giờ Việt Nam = 00:15 giờ quốc tế.
  const bayGio15 = Date.parse('2026-12-20T00:15:00Z');
  beforeEach(() => {
    // Gợi ý tìm kiếm giả: trả lại đúng câu hỏi + " tại nhà"; 9router giữ như trên.
    const goc = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const u = new URL(String(url));
      if (u.hostname === 'suggestqueries.google.com') return new Response(JSON.stringify([u.searchParams.get('q'), [u.searchParams.get('q') + ' tại nhà']]));
      return goc(url, init);
    }));
  });

  it('chỉ CEO xem được', async () => {
    expect((await ctx.request('/api/hub/seo/agent', { as: USERS.manager })).status).toBe(403);
  });

  it('tìm từ khóa vào Chờ duyệt, duyệt rồi 7:15 viết 1 bài Chờ duyệt, không bịa lượt tìm', async () => {
    const tim = await ctx.request('/api/hub/seo/agent/tim', { as: USERS.ceo, method: 'POST', body: {} });
    expect(tim.status).toBe(200);
    expect(tim.body.data.them).toBe(36); // 6 nhóm, mỗi nhóm tối đa 6 từ mới
    const a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.tk.every((t: { tt: string; luot?: number }) => t.tt === 'cho' && t.luot === undefined)).toBe(true);

    const ids = a.tk.slice(0, 2).map((t: { id: string }) => t.id);
    expect((await ctx.request('/api/hub/seo/agent/duyet', { as: USERS.ceo, method: 'POST', body: { ids, tt: 'duyet' } })).body.data.n).toBe(2);

    const { cronSeo } = await import('../../src/server/routes/seoAgent');
    expect(await cronSeo(ctx.env, bayGio15 - 15 * 60_000)).toBeNull(); // 7:00 không chạy
    await cronSeo(ctx.env, bayGio15);
    const b = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(b.tk.filter((t: { tt: string }) => t.tt === 'bai')).toHaveLength(1); // mặc định 1 bài/ngày
    expect(b.tk.filter((t: { tt: string }) => t.tt === 'duyet')).toHaveLength(1);
    expect(b.bai[0]).toMatchObject({ tt: 'Chờ duyệt', agent: true });
  });

  it('tạm dừng thì 7:15 không làm gì; đổi số bài/ngày', async () => {
    await ctx.request('/api/hub/seo/agent/cai-dat', { as: USERS.ceo, method: 'PUT', body: { tamDung: true, baiNgay: 2 } });
    const { cronSeo } = await import('../../src/server/routes/seoAgent');
    expect(await cronSeo(ctx.env, bayGio15)).toBe('tam dung');
    const a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a).toMatchObject({ tamDung: true, baiNgay: 2, tk: [] });
    expect((await ctx.request('/api/hub/seo/agent/cai-dat', { as: USERS.ceo, method: 'PUT', body: { baiNgay: 9 } })).status).toBe(400);
  });

  it('chị giao từ khóa, góp ý thì agent sửa ra bản 2, duyệt đủ 3 mục, ghi đã đăng, bỏ bài', async () => {
    const r = (p: string, body: unknown) => ctx.request('/api/hub/seo/agent' + p, { as: USERS.ceo, method: 'POST', body });
    expect((await r('/them', { tu: 'abc' })).status).toBe(400);
    expect((await r('/them', { tu: 'Máy giặt có mùi hôi' })).status).toBe(200);
    const { cronSeo } = await import('../../src/server/routes/seoAgent');
    await cronSeo(ctx.env, bayGio15);
    let a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    const bai = a.bai[0];
    expect(bai).toMatchObject({ tt: 'Chờ duyệt', nhom: 'Tẩy lồng máy giặt', ver: 1 });

    expect((await r('/gop-y', { ten: bai.ten, gopY: 'Viết ngắn lại' })).status).toBe(200);
    a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.bai[0].sua.gopY).toBe('Viết ngắn lại');
    expect(await cronSeo(ctx.env, bayGio15 + 60 * 60_000)).toBe('da sua ' + bai.ten); // 8:15, không chờ sáng mai
    a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.bai).toHaveLength(1);
    expect(a.bai[0]).toMatchObject({ tt: 'Chờ duyệt', ver: 2, sua: null });
    const ct = (await ctx.request('/api/hub/seo/bai/' + bai.ten, { as: USERS.ceo })).body.data;
    expect(ct.quan_ly.ban_truoc).toBeTruthy();
    expect(ct.quan_ly.lich_su.length).toBe(2);

    expect((await r('/bai', { ten: bai.ten, viec: 'duyet', cong: [true, false, true] })).status).toBe(400);
    expect((await r('/bai', { ten: bai.ten, viec: 'dang', url: 'https://ailla.vn/x' })).status).toBe(400);
    expect((await r('/bai', { ten: bai.ten, viec: 'duyet', cong: [true, true, true] })).status).toBe(200);
    expect((await r('/bai', { ten: bai.ten, viec: 'dang', url: 'https://ailla.vn/x' })).status).toBe(200);
    a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.bai[0]).toMatchObject({ tt: 'Đã đăng', url: 'https://ailla.vn/x' });
    expect(a.bai[0].duyetLuc).toBeTruthy();

    expect((await r('/bai', { ten: bai.ten, viec: 'bo' })).status).toBe(200);
    expect((await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data.bai).toHaveLength(0);
  });
});

describe('Agent SEO: bảng khảo sát từ khóa', () => {
  it('nạp 31 cụm, từ cũ chuyển Đã bỏ (không xóa), từ mới gắn vào cụm, viết bài theo cụm', async () => {
    const goc = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const u = new URL(String(url));
      if (u.hostname === 'suggestqueries.google.com') return new Response(JSON.stringify([u.searchParams.get('q'), [u.searchParams.get('q') + ' tại nhà']]));
      return goc(url, init);
    }));
    const r = (p: string, body: unknown = {}) => ctx.request('/api/hub/seo/agent' + p, { as: USERS.ceo, method: 'POST', body });
    await r('/tim'); // 36 từ cũ vào Chờ duyệt
    const nap = await r('/nap-khao-sat');
    expect(nap.body.data).toMatchObject({ cum: 31, moi: 31, cu: 36 });
    let a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.tk).toHaveLength(67); // không xóa từ nào
    expect(a.tk.filter((t: { tt: string; cum?: string }) => t.tt === 'cho' && t.cum)).toHaveLength(31);
    expect(a.tk.filter((t: { luu?: string }) => t.luu)).toHaveLength(36);
    expect(a.cum.reduce((n: number, c: { phu: unknown[] }) => n + c.phu.length + 1, 0)).toBe(415);
    expect((await r('/nap-khao-sat')).body.data.moi).toBe(0); // bấm lại không nhân đôi

    expect((await r('/tim')).body.data.them).toBeGreaterThan(0);
    a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.tk).toHaveLength(67); // từ mới vào cụm, không thành dòng chờ duyệt
    expect(a.cum.some((c: { phu: Array<{ moi?: string }> }) => c.phu.some((p) => p.moi))).toBe(true);

    const t = a.tk.find((x: { tu: string }) => x.tu === 'nước giặt sỉ');
    await r('/duyet', { ids: [t.id], tt: 'duyet' });
    const { cronSeo } = await import('../../src/server/routes/seoAgent');
    await cronSeo(ctx.env, Date.parse('2026-12-20T00:15:00Z'));
    a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.bai[0]).toMatchObject({ tt: 'Chờ duyệt', nhom: 'Tuyển đại lý, NPP' });
    const bai = (await ctx.request('/api/hub/seo/bai/' + a.bai[0].ten, { as: USERS.ceo })).body.data;
    expect(bai.web).toBe('Tuyển đối tác');
  });
});

describe('Agent SEO: báo cáo tuần', () => {
  it('lập báo cáo từ số thật, đề xuất cụm và tăng bài/ngày; chị đồng ý thì agent làm; thứ Hai 8:00 nhắn chị', async () => {
    const r = (p: string, body: unknown = {}, method = 'POST') => ctx.request('/api/hub/seo/agent' + p, { as: USERS.ceo, method, body });
    await r('/nap-khao-sat');
    // 5 bài agent viết, chị duyệt ngay lần đầu.
    for (let i = 0; i < 5; i++) {
      const v = await ctx.request('/api/hub/seo/viet', { as: USERS.ceo, body: { web: 'Bán lẻ', tuKhoa: 'máy giặt có mùi hôi ' + i, sanPham: 'Bột tẩy lồng máy giặt AILLA 300g' } });
      expect((await r('/bai', { ten: v.body.data.ten, viec: 'duyet', cong: [true, true, true] })).status).toBe(200);
    }
    const { lapBaoCao, cronSeo } = await import('../../src/server/routes/seoAgent');
    const bc = await lapBaoCao(ctx.env.DB); // chị bấm "Lập báo cáo ngay": tuần này đến lúc bấm
    expect(bc.so).toMatchObject({ duyet: 5, lanDau: 5, cumChuaViet: 31, baiNgay: 1 });
    expect(bc.dx.map((d) => d.loai)).toEqual(['baiNgay', 'cum']);
    expect(bc.dx[0]!.gt).toBe(2);

    expect((await r('/de-xuat', { tuan: bc.tuan, id: 'bai-ngay', viec: 'dong_y' })).status).toBe(200);
    expect((await r('/de-xuat', { tuan: bc.tuan, id: 'bai-ngay', viec: 'dong_y' })).status).toBe(400); // bấm rồi
    expect((await r('/de-xuat', { tuan: bc.tuan, id: 'cum', viec: 'dong_y' })).status).toBe(200);
    let a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.baiNgay).toBe(2);
    const ids = bc.dx[1]!.gt as string[];
    expect(a.tk.filter((t: { id: string; tt: string }) => ids.includes(t.id) && t.tt === 'duyet')).toHaveLength(ids.length);

    // Dặn chung, bối cảnh ảnh (để trống thì về mặc định).
    expect((await r('/dan', { chu: 'Viết ngắn gọn, nhiều ví dụ đời thường' })).status).toBe(200);
    const anh = (await r('/anh', { aibio: 'Ảnh tông xanh lá', chung: '' }, 'PUT')).body.data;
    expect(anh.aibio).toBe('Ảnh tông xanh lá');
    expect(anh.chung).toContain('AILLA Việt Nam');
    a = (await ctx.request('/api/hub/seo/agent', { as: USERS.ceo })).body.data;
    expect(a.dan.at(-1).chu).toContain('ví dụ đời thường');
    expect(a.ketNoi.google).toBe(false);

    // Thứ Hai 8:00 VN = 01:00 UTC thứ Hai: lập báo cáo, nhắn chị một lần.
    const thu2 = Date.parse('2026-12-21T01:00:00Z');
    expect(await cronSeo(ctx.env, thu2)).toBe('bao cao 2026-12-14');
    await cronSeo(ctx.env, thu2 + 5 * 60_000);
    const tin = await ctx.db.prepare(`SELECT body FROM agent_chat WHERE agent = 'main' AND source = 'NOTICE'`).all<{ body: string }>();
    expect(tin.results).toHaveLength(1);
    expect(tin.results![0]!.body).toContain('Báo cáo tuần');
  });
});

describe('Agent SEO: lọc gợi ý', () => {
  it('bỏ gợi ý lạc chủ đề, không dấu, tên hãng khác', async () => {
    const { hopNhom, NHOM } = await import('../../src/server/routes/seoAgent');
    const maySay = NHOM.find((n) => n.ten === 'Tẩy lồng máy giặt')!.nhan;
    expect(hopNhom('cách làm sạch gioăng máy giặt bị mốc', maySay)).toBe(true);
    expect(hopNhom('may moc thiet bi chuyen dung', maySay)).toBe(false);
    expect(hopNhom('bột tẩy lồng máy giặt sandokkaebi 450g', maySay)).toBe(false);
    expect(hopNhom('vệ sinh máy giặt giá bao nhiêu tiền', maySay)).toBe(false); // tìm thợ, không mua sản phẩm
    expect(hopNhom('nước giặt omo', NHOM.find((n) => n.ten === 'Nước giặt')!.nhan)).toBe(false);
    const daiLy = NHOM.find((n) => n.ten === 'Tuyển đại lý, NPP')!.nhan;
    expect(hopNhom('doanh nghiệp nước ngoài tại việt nam', daiLy, true)).toBe(false);
    expect(hopNhom('giám đốc kinh doanh online', daiLy, true)).toBe(false);
    expect(hopNhom('có nên kinh doanh nước giặt', daiLy, true)).toBe(true);
    expect(hopNhom('nhập nước giặt giá sỉ', daiLy, true)).toBe(true);
  });
});
