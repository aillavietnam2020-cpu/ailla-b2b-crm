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
