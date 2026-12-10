/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Nạp báo cáo sàn + Quản lý shop + TikTok nhiều shop (chị Hoa chốt 08/12/2026). */
let ctx: TestContext;
let drive: any[] = [];

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  ctx.env.BC_DRIVE_URL = 'https://script.example/exec';
  ctx.env.BC_DRIVE_KEY = 'k';
  drive = [];
  vi.stubGlobal('fetch', async (_u: string, init: any) => {
    const b = JSON.parse(init.body);
    drive.push(b);
    return new Response(JSON.stringify({ id: 'f' + drive.length, url: 'https://drive.google.com/f', folderUrl: 'https://drive.google.com/d', size: 3 }));
  });
});
afterEach(() => vi.unstubAllGlobals());

async function agentCall(token: string, path: string, method = 'GET', body?: unknown) {
  const res = await ctx.app.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    ctx.env,
    { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
  );
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
async function makeAgent(scopes: string[]) {
  const res = await ctx.request('/api/admin/agents', { as: USERS.ceo, body: { name: 'Kế toán trưởng thử', scopes } });
  return res.body.data as { id: string; token: string };
}

describe('Quản lý shop', () => {
  it('chưa sửa thì có sẵn 2 shop TikTok, 2 shop Shopee, Facebook; nhân viên Marketing đọc và sửa được (ngắt agent), không xoá được', async () => {
    await ctx.db
      .prepare("INSERT INTO user_permissions (user_id, permission, granted_by, created_at) VALUES ('user-thao', 'hub.access', 'user-ceo', '2026-12-08')")
      .run();
    const r = await ctx.request('/api/hub/bc-file/shops', { as: USERS.thao });
    expect(r.status).toBe(200);
    expect(r.body.data.map((s: any) => s.id)).toEqual(['aillavietnamstore', 'donnhalade', 'aillavn', 'aillavn1', 'fb']);
    expect(r.body.data[0].agent).toBe(true);
    const cut = r.body.data.map((s: any) => (s.id === 'aillavietnamstore' ? { ...s, agent: false } : s));
    const put = await ctx.request('/api/hub/bc-file/shops', { method: 'PUT', as: USERS.thao, body: { shops: cut } });
    expect(put.status).toBe(200);
    expect(put.body.data[0].agent).toBe(false);
    const del = await ctx.request('/api/hub/bc-file/shops', { method: 'PUT', as: USERS.thao, body: { shops: cut.slice(1) } });
    expect(del.status).toBe(400);
  });
  it('shop TikTok đã nối tài khoản thì kèm tên TikTok trả về (tenTT); chưa nối giữ tên đặt', async () => {
    const st = { stores: [{ id: '7495907204128409981', name: 'Tẩy lồng máy giặt Aibio', advertiser_id: 'a' }] };
    await ctx.db.prepare('INSERT INTO app_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('ttads_status', JSON.stringify(st), '2026-12-08').run();
    const r = (await ctx.request('/api/hub/bc-file/shops', { as: USERS.ceo })).body.data;
    expect(r.find((s: any) => s.id === 'donnhalade')).toMatchObject({ ten: 'Gia Dụng Aibio', tenTT: 'Tẩy lồng máy giặt Aibio', thumuc: 'TikTok Dọn Nhà Là Dễ' });
    expect(r.find((s: any) => s.id === 'aillavietnamstore').tenTT).toBeUndefined();
  });
  it('CEO thêm, đổi tên, tắt shop; không xoá được; đổi tên không đổi thư mục Drive', async () => {
    const cur = (await ctx.request('/api/hub/bc-file/shops', { as: USERS.ceo })).body.data;
    const next = cur.map((s: any) => (s.id === 'aillavn1' ? { ...s, ten: 'Ailla VN1 mới', on: false } : s));
    next.push({ id: 'shop3', kenh: 'spe', ten: 'Ailla Store 3', ma: 'ailla3', tu: '2026-12', on: true });
    const r = await ctx.request('/api/hub/bc-file/shops', { method: 'PUT', as: USERS.ceo, body: { shops: next } });
    expect(r.status).toBe(200);
    const s1 = r.body.data.find((s: any) => s.id === 'aillavn1');
    expect(s1).toMatchObject({ ten: 'Ailla VN1 mới', on: false, thumuc: 'Shopee Aillavn1' });
    expect(r.body.data.find((s: any) => s.id === 'shop3').thumuc).toBe('Shopee Ailla Store 3');
    const del = await ctx.request('/api/hub/bc-file/shops', { method: 'PUT', as: USERS.ceo, body: { shops: next.filter((s: any) => s.id !== 'fb') } });
    expect(del.status).toBe(400);
    const doi = await ctx.request('/api/hub/bc-file/shops', { method: 'PUT', as: USERS.ceo, body: { shops: next.map((s: any) => (s.id === 'fb' ? { ...s, kenh: 'tts' } : s)) } });
    expect(doi.status).toBe(400);
  });
});

describe('Nạp báo cáo: cất file vào Drive theo shop, ghi lịch sử', () => {
  it('người tải: file vào thư mục shop, ghi loại báo cáo, khoảng ngày, vai trò; sửa trạng thái nạp', async () => {
    const r = await ctx.request('/api/hub/bc-file', {
      as: USERS.ceo,
      body: { ky: '2026-12', kenh: 'tts', shop: 'donnhalade', loai: 'goc', name: 'a.xlsx', data: 'QUJD', rtype: 'Quảng cáo', from: '2026-12-02', to: '2026-12-02', nap: 'no' },
    });
    expect(r.status).toBe(200);
    expect(drive[0].path).toEqual(['2026-12', 'TikTok Dọn Nhà Là Dễ', '1. File gốc']);
    expect(r.body.data).toMatchObject({ shop: 'donnhalade', rtype: 'Quảng cáo', from: '2026-12-02', to: '2026-12-02', nap: 'no', vai: 'CEO' });
    const n = await ctx.request('/api/hub/bc-file/nap', { method: 'PATCH', as: USERS.ceo, body: { id: r.body.data.id, nap: 'ok' } });
    expect(n.body.data.nap).toBe('ok');
    const list = await ctx.request('/api/hub/bc-file?ky=2026-12', { as: USERS.ceo });
    expect(list.body.data.files).toHaveLength(1);
    const sai = await ctx.request('/api/hub/bc-file', { as: USERS.ceo, body: { ky: '2026-12', kenh: 'spe', shop: 'donnhalade', loai: 'goc', name: 'a.xlsx', data: 'QUJD' } });
    expect(sai.status).toBe(400);
  });
  it('vận hành cất file tiền ở trạng thái chờ đối chiếu; mở lại file chỉ CEO/kế toán và chỉ file có trong lịch sử', async () => {
    const r = await ctx.request('/api/hub/bc-file', { as: USERS.ceo, body: { ky: '2026-11', kenh: 'spe', shop: 'aillavn', loai: 'goc', name: 'don.xlsx', data: 'QUJD', nap: 'cho' } });
    expect(r.body.data.nap).toBe('cho');
    const nv = await ctx.request('/api/hub/bc-file/file/' + r.body.data.id, { as: USERS.thao });
    expect(nv.status).toBe(403);
    const la = await ctx.request('/api/hub/bc-file/file/khong-co', { as: USERS.ceo });
    expect(la.status).toBe(400);
    const n = await ctx.request('/api/hub/bc-file/nap', { method: 'PATCH', as: USERS.ceo, body: { id: r.body.data.id, nap: 'ok' } });
    expect(n.body.data.nap).toBe('ok');
  });

  it('agent gửi file qua web (bắt buộc kèm shop), không có phạm vi Báo cáo sàn thì bị chặn', async () => {
    const no = await makeAgent(['orders']);
    expect((await agentCall(no.token, '/api/agent/bc-file', 'POST', { ky: '2026-12', kenh: 'spe', shop: 'aillavn', loai: 'goc', name: 'b.xlsx', data: 'QUJD' })).status).toBe(403);
    const a = await makeAgent(['baocao_san']);
    expect((await agentCall(a.token, '/api/agent/bc-file', 'POST', { ky: '2026-12', kenh: 'spe', loai: 'goc', name: 'b.xlsx', data: 'QUJD' })).status).toBe(400);
    const r = await agentCall(a.token, '/api/agent/bc-file', 'POST', { ky: '2026-12', kenh: 'spe', shop: 'aillavn', loai: 'goc', name: 'b.xlsx', data: 'QUJD', rtype: 'Tài chính', nap: 'ok' });
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ vai: 'Agent', shop: 'aillavn', nhom: 'Shopee Aillavn' });
  });
});

describe('TikTok nhiều shop', () => {
  const month = (ky: string, dt: number) => ({ data: { ky, M: { ky } }, summary: { dt, lai: 1 } });
  it('số cũ là của shop đầu; shop khác ghi riêng; không kèm shop vẫn chỉ thấy shop đầu; shop=all cộng theo ngày', async () => {
    await ctx.request('/api/hub/tiktok/days', { method: 'PUT', as: USERS.ceo, body: { src: 'km', days: { '2026-12-01': { gmv: 100, don: 2 } } } });
    await ctx.request('/api/hub/tiktok/days', { method: 'PUT', as: USERS.ceo, body: { src: 'km', shop: 'donnhalade', days: { '2026-12-01': { gmv: 30, don: 1 } } } });
    let r = await ctx.request('/api/hub/tiktok/days?from=2026-12-01&to=2026-12-31', { as: USERS.ceo });
    expect(r.body.data.days['2026-12-01'].km).toEqual({ gmv: 100, don: 2 });
    r = await ctx.request('/api/hub/tiktok/days?from=2026-12-01&to=2026-12-31&shop=donnhalade', { as: USERS.ceo });
    expect(r.body.data.days['2026-12-01'].km).toEqual({ gmv: 30, don: 1 });
    r = await ctx.request('/api/hub/tiktok/days?from=2026-12-01&to=2026-12-31&shop=all', { as: USERS.ceo });
    expect(r.body.data.days['2026-12-01'].km).toEqual({ gmv: 130, don: 3 });
    expect(r.body.data.byShop.donnhalade['2026-12-01'].km.gmv).toBe(30);
    const bad = await ctx.request('/api/hub/tiktok/days', { method: 'PUT', as: USERS.ceo, body: { src: 'km', shop: 'khongco', days: { '2026-12-01': { gmv: 1 } } } });
    expect(bad.status).toBe(400);

    expect((await ctx.request('/api/hub/tiktok/month/2026-11', { method: 'PUT', as: USERS.ceo, body: month('2026-11', 500) })).status).toBe(200);
    expect((await ctx.request('/api/hub/tiktok/month/2026-11?shop=donnhalade', { method: 'PUT', as: USERS.ceo, body: month('2026-11', 70) })).status).toBe(200);
    r = await ctx.request('/api/hub/tiktok/months', { as: USERS.ceo });
    expect(r.body.data).toHaveLength(1);
    expect(r.body.data[0]).toMatchObject({ ky: '2026-11', shop: 'aillavietnamstore', summary: { dt: 500 } });
    r = await ctx.request('/api/hub/tiktok/months?shop=all', { as: USERS.ceo });
    expect(r.body.data.map((x: any) => [x.ky, x.shop, x.summary.dt])).toEqual([
      ['2026-11', 'aillavietnamstore', 500],
      ['2026-11', 'donnhalade', 70],
    ]);
    r = await ctx.request('/api/hub/tiktok/month/2026-11?shop=donnhalade', { as: USERS.ceo });
    expect(r.body.data.data.ky).toBe('2026-11');
    // khoá sổ theo từng shop
    await ctx.request('/api/hub/tiktok/month/2026-11/lock?shop=donnhalade', { method: 'POST', as: USERS.ceo, body: { lock: true } });
    expect((await ctx.request('/api/hub/tiktok/month/2026-11?shop=donnhalade', { method: 'PUT', as: USERS.ceo, body: month('2026-11', 71) })).status).toBe(409);
    expect((await ctx.request('/api/hub/tiktok/month/2026-11', { method: 'PUT', as: USERS.ceo, body: month('2026-11', 501) })).status).toBe(200);
  });
  it('agent không kèm shop vẫn chỉ đọc / ghi shop đầu như trước', async () => {
    const a = await makeAgent(['baocao_san']);
    await agentCall(a.token, '/api/agent/tiktok/month/2026-11?shop=donnhalade', 'PUT', { data: { ky: '2026-11', M: { den: null } }, summary: { ky: '2026-11', den: null, dt: 70 } });
    let r = await agentCall(a.token, '/api/agent/tiktok/months');
    expect(r.body.data).toHaveLength(0);
    r = await agentCall(a.token, '/api/agent/tiktok/months?shop=donnhalade');
    expect(r.body.data[0]).toMatchObject({ ky: '2026-11', shop: 'donnhalade', dt: 70 });
  });
});

describe('Quảng cáo TikTok tự lấy theo shop (chị Hoa 10/12: quảng cáo tự lấy thì không cần nạp file)', () => {
  it('daily?shop= chỉ cộng quảng cáo của cửa hàng TikTok gắn với shop; shop chưa gắn cửa hàng thì rỗng', async () => {
    const ins = (day: string, store: string, spend: number) =>
      ctx.db
        .prepare(
          "INSERT INTO ttads_daily (day, advertiser_id, source, level, item_key, campaign_id, store_id, spend, pulled_at) VALUES (?, 'adv', 'gmvmax', 'campaign', ?, ?, ?, ?, '2026-12-10')",
        )
        .bind(day, 'c' + store, 'c' + store, store, spend)
        .run();
    await ins('2026-11-01', '7494981351886522432', 100);
    await ins('2026-11-01', '7495907204128409981', 30);
    const all = (await ctx.request('/api/hub/tiktok-ads/daily?from=2026-11-01&to=2026-11-30', { as: USERS.ceo })).body.data;
    expect(all.days['2026-11-01'].chi).toBe(130);
    const s2 = (await ctx.request('/api/hub/tiktok-ads/daily?from=2026-11-01&to=2026-11-30&shop=donnhalade', { as: USERS.ceo })).body.data;
    expect(s2.days['2026-11-01'].chi).toBe(30);
    expect(s2.first).toBe('2026-11-01');
    const s3 = (await ctx.request('/api/hub/tiktok-ads/daily?from=2026-11-01&to=2026-11-30&shop=aillavn', { as: USERS.ceo })).body.data;
    expect(s3).toEqual({ days: {}, first: null, last: null });
  });
  it('quảng cáo thường (không ghi cửa hàng) tính cho shop có cùng tài khoản quảng cáo', async () => {
    const ins = (adv: string, source: string, store: string, spend: number) =>
      ctx.db
        .prepare(
          "INSERT INTO ttads_daily (day, advertiser_id, source, level, item_key, campaign_id, store_id, spend, pulled_at) VALUES ('2026-11-02', ?, ?, 'campaign', ?, ?, ?, ?, '2026-12-10')",
        )
        .bind(adv, source, adv + source, adv + source, store, spend)
        .run();
    await ins('a1', 'gmvmax', '7494981351886522432', 100);
    await ins('a1', 'ads', '', 7);
    await ins('a2', 'gmvmax', '7495907204128409981', 30);
    await ins('a2', 'ads', '', 5);
    const q = async (shop: string) => (await ctx.request(`/api/hub/tiktok-ads/daily?from=2026-11-01&to=2026-11-30&shop=${shop}`, { as: USERS.ceo })).body.data.days['2026-11-02'].chi;
    expect(await q('aillavietnamstore')).toBe(107);
    expect(await q('donnhalade')).toBe(35);
  });
});
