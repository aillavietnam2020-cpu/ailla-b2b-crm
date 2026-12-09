import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Cài đặt lương: ai xem, ai lập, ai duyệt. */
let ctx: TestContext;
const cfg = new Function(`${readFileSync('hub/src/luongcalc.js', 'utf8')}return LC_macdinh();`)() as Record<string, unknown>;
const staff = (ma: string, pb: string) => ({ ma, ten: ma, pb, tt: 'Chính thức' });

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
  for (const id of ['user-thao', 'user-huyen', 'user-manager']) {
    await ctx.request(`/api/admin/users/${id}/marketing`, { as: USERS.ceo, body: { mode: 'only' } });
  }
  const data = {
    users: [
      { id: 'u_chi', name: 'CEO', role: 'admin', crm: 'user-ceo', phongBan: '', perms: [], active: true },
      { id: 'u_lead', name: 'Lead Content', role: 'lead', crm: 'user-manager', phongBan: 'CM', maNS: 'NV01', perms: [], active: true },
      { id: 'u_nv', name: 'NV Content', role: 'content', crm: 'user-thao', phongBan: 'CM', maNS: 'NV02', perms: [], active: true },
      { id: 'u_hr', name: 'HCNS', role: 'nhanvien', crm: 'user-huyen', phongBan: 'HCNS', maNS: 'NV03', perms: [], active: true },
    ],
    staff: [staff('NV01', 'CM'), staff('NV02', 'CM'), staff('NV04', 'SX')],
    cards: [],
    tasks: [],
    hr: { loaded: true, ns: {} },
  };
  expect((await ctx.request('/api/hub/state', { as: USERS.ceo, method: 'PUT', body: { version: 0, data } })).status).toBe(200);
});

const post = (path: string, as: (typeof USERS)[keyof typeof USERS], body: unknown) => ctx.request(`/api/hub/luong${path}`, { as, method: 'POST', body });

describe('Cài đặt lương trên máy chủ', () => {
  it('đổi công thức: HCNS gửi, chỉ CEO duyệt; người thường không xem được', async () => {
    const body = { tu: '2027-01', ly: 'áp dụng lần đầu', R: [], cfg };
    expect((await post('/de-xuat', USERS.thao, body)).status).toBe(403);
    const g = await post('/de-xuat', USERS.huyen, body);
    expect(g.status).toBe(200);
    expect((await post('/de-xuat', USERS.huyen, body)).status).toBe(409);
    expect((await post('/de-xuat/xu-ly', USERS.huyen, { so: 1, viec: 'duyet' })).status).toBe(403);
    const d = await post('/de-xuat/xu-ly', USERS.ceo, { so: 1, viec: 'duyet' });
    expect(d.body.data.ban).toHaveLength(1);
    expect(d.body.data.px).toBeNull();
    const nv = await ctx.request('/api/hub/luong', { as: USERS.thao });
    expect(nv.body.data).toEqual({ full: false, ceo: false, me: 'user-thao', thuong: [] });
  });

  it('có người duyệt lương: nhân viên HCNS gửi thì người duyệt lương duyệt trước, rồi CEO duyệt mới áp dụng', async () => {
    const st = (await ctx.request('/api/hub/state', { as: USERS.ceo })).body.data;
    const data = st.data ?? st;
    data.users = data.users.map((u: { id: string }) => (u.id === 'u_lead' ? { ...u, perms: ['luong.duyetbac', 'luong.quanly'] } : u));
    expect((await ctx.request('/api/hub/state', { as: USERS.ceo, method: 'PUT', body: { version: st.version ?? 1, data } })).status).toBe(200);
    const g = await post('/de-xuat', USERS.huyen, { tu: '2027-01', ly: 'đổi KPI', R: [], cfg });
    expect(g.body.data.px).toMatchObject({ canLead: true });
    expect((await post('/de-xuat/xu-ly', USERS.huyen, { so: 1, viec: 'lead' })).status).toBe(403);
    const l = await post('/de-xuat/xu-ly', USERS.manager, { so: 1, viec: 'lead' });
    expect(l.status).toBe(200);
    expect(l.body.data.px.lead).toBeTruthy();
    expect(l.body.data.ban).toHaveLength(0);
    expect((await post('/de-xuat/xu-ly', USERS.manager, { so: 1, viec: 'duyet' })).status).toBe(403);
    expect((await post('/de-xuat/xu-ly', USERS.manager, { so: 1, viec: 'tra', ly: 'x' })).status).toBe(409);
    const d = await post('/de-xuat/xu-ly', USERS.ceo, { so: 1, viec: 'duyet' });
    expect(d.body.data.ban).toHaveLength(1);
    expect(d.body.data.px).toBeNull();
    const g2 = await post('/de-xuat', USERS.manager, { tu: '2027-02', ly: 'người duyệt lương tự gửi', R: [], cfg });
    expect(g2.body.data.px.canLead).toBeUndefined();
  });

  it('phiếu điều chỉnh thang lương: số đề nghị còn trên phiếu bị trả để sửa và gửi lại', async () => {
    const thang = [{ k: 'bn:L2a', v: 8_000_000 }];
    expect((await post('/de-xuat', USERS.huyen, { tu: '2027-01', ly: 'tăng L2a', R: [], cfg, thang })).body.data.px.thang).toEqual(thang);
    const tra = await post('/de-xuat/xu-ly', USERS.ceo, { so: 1, viec: 'tra', ly: 'xem lại' });
    expect(tra.body.data.nk[0]).toMatchObject({ st: 'tra', tra: 'xem lại', thang });
    expect(tra.body.data.nk[0].cfg).toBeUndefined();
    expect(tra.body.data.ban).toHaveLength(0);
  });

  it('bậc và deal riêng: deal phải có lý do, chỉ CEO duyệt', async () => {
    const dong = { ma: 'NV02', vt: 'Content', bac: 'L2a', deal: 9_000_000 };
    expect((await post('/bac', USERS.huyen, { tu: '2027-01', dong: [dong] })).status).toBe(400);
    const g = await post('/bac', USERS.huyen, { tu: '2027-01', dong: [{ ...dong, ly: 'tay nghề' }] });
    expect(g.status).toBe(200);
    const cu = g.body.data.ganPx[0].id as string;
    expect(g.body.data.gan).toHaveLength(0);
    const moi = { id: cu, ...dong, bac: 'L2b', ly: 'nhập lại', pc: { dh: 500_000 } };
    expect((await post('/bac/sua', USERS.huyen, { ...moi, deal: 0, ly: '' })).status).toBe(400);
    expect((await post('/bac/sua', USERS.thao, moi)).status).toBe(403);
    expect((await post('/bac/sua', USERS.huyen, { ...moi, ly: '' })).status).toBe(400);
    const s = await post('/bac/sua', USERS.huyen, moi);
    expect(s.body.data.ganPx[0].dong[0]).toMatchObject({ bac: 'L2b', st: 'cho', pc: { dh: 500_000 } });
    expect((await post('/bac/xu-ly', USERS.ceo, { id: cu, viec: 'duyet' })).status).toBe(404);
    const id = s.body.data.ganPx[0].id as string;
    expect((await post('/bac/xu-ly', USERS.huyen, { id, viec: 'duyet' })).status).toBe(403);
    const d = await post('/bac/xu-ly', USERS.ceo, { id, viec: 'duyet' });
    expect(d.body.data.gan[0]).toMatchObject({ ma: 'NV02', deal: 9_000_000, tu: '2027-01' });
  });

  it('thưởng: trưởng phòng duyệt người phòng mình; phòng chưa có trưởng phòng và chính trưởng phòng thì CEO', async () => {
    const g = await post('/thuong', USERS.huyen, {
      loai: 'nong', ten: 'Đơn gấp', thang: '2027-01', ly: 'chạy đơn', dong: ['NV01', 'NV02', 'NV04'].map((ma) => ({ ma, tien: 100_000 })),
    });
    expect(g.status).toBe(200);
    const p = g.body.data.thuong[0];
    expect(p.dong.map((r: { ai: string }) => r.ai)).toEqual(['', 'user-manager', '']);
    const lead = await ctx.request('/api/hub/luong', { as: USERS.manager });
    if (!lead.body.data.full) expect(lead.body.data.thuong[0].dong.map((r: { ma: string }) => r.ma)).toEqual(['NV02']);
    expect((await post('/thuong/duyet', USERS.manager, { id: p.id, ma: 'NV04', dong_y: true })).status).toBe(403);
    expect((await post('/thuong/duyet', USERS.thao, { id: p.id, ma: 'NV02', dong_y: true })).status).toBe(403);
    expect((await post('/thuong/duyet', USERS.manager, { id: p.id, ma: 'NV02', dong_y: true })).status).toBe(200);
    expect((await post('/thuong/duyet', USERS.ceo, { id: p.id, ma: 'NV04', dong_y: true })).status).toBe(200);
    expect((await post('/thuong/rut', USERS.huyen, { id: p.id })).status).toBe(409);
  });

  it('kỳ lương đã chốt thì không nhận thêm thưởng', async () => {
    const st = await ctx.request('/api/hub/state', { as: USERS.ceo });
    const data = st.body.data.data;
    data.hr.payroll = { '2027-01': { st: 'chot', rows: [] } };
    expect((await ctx.request('/api/hub/state', { as: USERS.ceo, method: 'PUT', body: { version: st.body.data.version, data, hr: true } })).status).toBe(200);
    const r = await post('/thuong', USERS.huyen, { loai: 'le', ten: 'Tết', thang: '2027-01', ly: 'Tết', dong: [{ ma: 'NV02', tien: 1 }] });
    expect(r.status).toBe(409);
    expect((await post('/de-xuat', USERS.huyen, { tu: '2027-01', ly: 'x', R: [], cfg })).status).toBe(409);
    /* kỳ trước chưa chốt thì vẫn chọn được: đầu tháng mới còn tính lương tháng cũ */
    expect((await post('/de-xuat', USERS.huyen, { tu: '2026-01', ly: 'áp dụng lùi', R: [], cfg })).status).toBe(200);
  });

  it('số KPI tháng: trưởng phòng gửi người phòng mình, chỉ HCNS xác nhận và chốt, chốt mới vào số tính lương', async () => {
    const thang = '2027-01';
    const dong = [{ ma: 'NV02', k: 'tcan', v: 1000 }];
    expect((await post('/kpi/gui', USERS.thao, { thang, src: 'tay', ghi: 'báo cáo', dong })).status).toBe(403);
    expect((await post('/kpi/gui', USERS.manager, { thang, src: 'tay', dong })).status).toBe(400);
    expect((await post('/kpi/gui', USERS.manager, { thang, src: 'tay', ghi: 'bc', dong: [{ ma: 'NV04', k: 'ds', v: 1 }] })).status).toBe(403);
    const g = await post('/kpi/gui', USERS.manager, { thang, src: 'tay', ghi: 'báo cáo tuần', dong });
    expect(g.status).toBe(200);
    expect(g.body.data.nhom.kpi[thang].o['NV02|tcan']).toMatchObject({ v: 1000, st: 'cho' });
    expect(g.body.data.nhom.staff.map((x: { ma: string }) => x.ma)).toEqual(['NV01', 'NV02']);
    const so = ['dtg', 'dth', 'cpqc'].map((k, i) => ({ ma: 'NV04', k, v: [1000, 100, 250][i] }));
    expect((await post('/kpi/gui', USERS.huyen, { thang, src: 'tay', ghi: 'bc', dong: so })).status).toBe(200);
    const khoa = ['NV02|tcan', 'NV04|dtg', 'NV04|dth', 'NV04|cpqc'];
    expect((await post('/kpi/xu-ly', USERS.manager, { thang, viec: 'ok', khoa })).status).toBe(403);
    expect((await post('/kpi/chot', USERS.huyen, { thang })).status).toBe(409);
    expect((await post('/kpi/xu-ly', USERS.huyen, { thang, viec: 'tra', khoa: ['NV02|tcan'] })).status).toBe(400);
    expect((await post('/kpi/xu-ly', USERS.huyen, { thang, viec: 'ok', khoa })).status).toBe(200);
    expect((await post('/kpi/gui', USERS.manager, { thang, src: 'tay', ghi: 'bc', dong })).status).toBe(409);
    expect((await post('/kpi/chot', USERS.huyen, { thang, can: ['NV01|ds'] })).status).toBe(409);
    const c = await post('/kpi/chot', USERS.huyen, { thang, can: khoa });
    expect(c.status).toBe(200);
    expect(c.body.data.so[thang].NV04).toMatchObject({ ds: 900, qc: 25 });
    expect((await post('/kpi/gui', USERS.huyen, { thang, src: 'tay', ghi: 'bc', dong })).status).toBe(409);
    expect((await post('/kpi/chot', USERS.huyen, { thang, mo: true })).status).toBe(400);
    const mo = await post('/kpi/chot', USERS.huyen, { thang, mo: true, ly: 'số sai' });
    expect(mo.body.data.so[thang]).toBeUndefined();
  });

  it('KPI áp riêng cho một người: máy chủ giữ lại, công thức người đó có thêm khoản', async () => {
    const c = JSON.parse(JSON.stringify(cfg)) as { K: { id: string; nv?: unknown }[] };
    const k = c.K.find((x) => x.id === 'vd');
    if (!k) throw new Error('thiếu khoản');
    k.nv = [{ ma: 'NV02', ten: 'NV02' }];
    const g = await post('/de-xuat', USERS.huyen, { tu: '2027-01', ly: 'x', R: [], cfg: c });
    expect(g.status).toBe(200);
    expect(g.body.data.px.cfg.K.find((x: { id: string }) => x.id === 'vd').nv).toEqual([{ ma: 'NV02', ten: 'NV02' }]);
    const tinh = new Function(`${readFileSync('hub/src/luongcalc.js', 'utf8')}return (c,vt,ma)=>LC_vtNguoi(c,vt,ma).L.map(x=>x.id);`)() as (c: unknown, vt: string, ma: string) => string[];
    expect(tinh(c, 'Kế toán', 'NV02')).toContain('vd');
    expect(tinh(c, 'Kế toán', 'NV01')).not.toContain('vd');
  });
});
