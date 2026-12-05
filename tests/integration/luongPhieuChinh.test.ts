import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Giải trình phiếu lương → phiếu điều chỉnh công / KPI → duyệt → số tự đổi; đã trả lương thì khóa. */
let ctx: TestContext;
const KY = '2026-11';
type U = (typeof USERS)[keyof typeof USERS];
const dongLuong = (ma: string) => ({ ma, ten: ma, cong: 24, bua: 24, lCong: 9000000, pcT: 600000, ot: 0, kpi: 0, khac: 0, tong: 9600000, bh: 500000, tnTT: 0, thue: 0, tu: 0, mh: 0, thucLinh: 9100000, pc: { anTrua: 600000, cc: 0 }, chiTiet: [['Lương theo công', 9000000], ['Ăn trưa', 600000]] });
const du = () => ({
  users: [
    { id: 'u_chi', name: 'CEO', role: 'admin', crm: 'user-ceo', phongBan: '', perms: [], active: true },
    { id: 'u_nv', name: 'NV Content', role: 'content', crm: 'user-thao', phongBan: 'CM', maNS: 'NV02', perms: [], active: true },
    { id: 'u_hr', name: 'Trưởng phòng', role: 'truongphong', crm: 'user-huyen', phongBan: 'HCNS', maNS: 'NV03', perms: ['luong.duyetbac'], active: true },
  ],
  staff: [
    { ma: 'NV02', ten: 'Nhân viên B', pb: 'CM' },
    { ma: 'NV03', ten: 'Nhân viên C', pb: 'HCNS' },
  ],
  cards: [],
  tasks: [],
  hr: {
    loaded: true,
    ns: {},
    cc: { [KY]: { NV02: { cong: 24, muon: 2 }, NV03: { cong: 24, muon: 0 } } },
    thuong: {},
    payroll: { [KY]: { st: 'phathanh', ph: '05/12', rows: [dongLuong('NV02'), dongLuong('NV03')] } },
  },
});
const goi = (path: string, as: U, body: unknown) => ctx.request(`/api/hub/luong${path}`, { as, method: 'POST', body });
const state = async () => (await ctx.request('/api/hub/state', { as: USERS.ceo })).body.data;
const ghi = async (data: unknown, version: number) => ctx.request('/api/hub/state', { as: USERS.ceo, method: 'PUT', body: { version, data, hr: true } });
const cuaToi = async () => (await ctx.request('/api/hub/luong/pl/cua-toi', { as: USERS.thao })).body.data;
const phieu = (ma: string, gt = '', them = {}) => ({
  ky: KY,
  ly: 'Máy chấm công hỏng',
  gt,
  dong: [{ ma, kieu: 'them', ngay: `${KY}-12`, so: 1 }],
  hang: [{ ma, goc: 9100000, truoc: dongLuong(ma), sau: { ...dongLuong(ma), cong: 25, bua: 25, lCong: 9375000, pcT: 625000, tong: 10000000, thucLinh: 9500000, pc: { anTrua: 625000, cc: 0 }, chiTiet: [['Lương theo công', 9375000], ['Ăn trưa', 625000]] } }],
  ...them,
});

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
  for (const id of ['user-thao', 'user-huyen']) await ctx.request(`/api/admin/users/${id}/marketing`, { as: USERS.ceo, body: { mode: 'only' } });
  expect((await ghi(du(), 0)).status).toBe(200);
});

describe('Giải trình và phiếu điều chỉnh công, KPI', () => {
  it('xác nhận, giải trình, lập phiếu, duyệt: chấm công và phiếu lương tự đổi', async () => {
    expect((await goi('/pl/xac-nhan', USERS.thao, { ky: KY })).status).toBe(200);
    expect((await cuaToi()).xn[KY]).toBeTruthy();
    expect((await goi('/pl/giai-trinh', USERS.thao, { ky: KY, loai: 'cong', ngay: `${KY}-12`, noi: 'Thiếu 1 công' })).status).toBe(200);
    let me = await cuaToi();
    expect(me.xn[KY]).toBeUndefined();
    expect((await goi('/pl/xac-nhan', USERS.thao, { ky: KY })).status).toBe(409);
    expect((await goi('/pdc', USERS.thao, phieu('NV02'))).status).toBe(403);
    const tao = await goi('/pdc', USERS.huyen, phieu('NV02', me.gt[0].id));
    expect(tao.status).toBe(200);
    const id = tao.body.data.pdc[0].id as string;
    expect(tao.body.data.gt[0].st).toBe('lap');
    expect((await goi('/pdc', USERS.huyen, phieu('NV02'))).status).toBe(409);
    expect((await goi('/pdc/xu-ly', USERS.thao, { id, viec: 'duyet' })).status).toBe(403);
    const truoc = (await state()).version as number;
    const ok = await goi('/pdc/xu-ly', USERS.huyen, { id, viec: 'duyet' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.pdc[0].st).toBe('ok');
    expect(ok.body.data.gt[0].st).toBe('xong');
    const s = await state();
    expect(s.version).toBeGreaterThan(truoc);
    expect(s.data.hr.cc[KY].NV02).toEqual({ cong: 25, muon: 2 });
    const r = s.data.hr.payroll[KY].rows[0];
    expect(r).toMatchObject({ cong: 25, bua: 25, lCong: 9375000, tong: 10000000, thucLinh: 9500000, pc: { anTrua: 625000 } });
    expect(r.chiTiet).toEqual([['Lương theo công', 9375000], ['Ăn trưa', 625000]]);
    expect(s.data.hr.payroll[KY].rows[1].thucLinh).toBe(9100000);
    expect((await goi('/pdc/xu-ly', USERS.ceo, { id, viec: 'duyet' })).status).toBe(404);
    me = await cuaToi();
    expect(me.pdc).toHaveLength(1);
    expect((await goi('/pl/xac-nhan', USERS.thao, { ky: KY })).status).toBe(200);
    // màn hình cũ chưa tải lại thì không ghi đè được số vừa chỉnh
    expect((await ghi(du(), truoc)).status).toBe(409);
  });

  it('dòng lương của chính người duyệt chỉ CEO duyệt; trả lại thì giải trình mở lại, số không đổi', async () => {
    const tao = await goi('/pdc', USERS.huyen, phieu('NV03'));
    const id = tao.body.data.pdc[0].id as string;
    expect((await goi('/pdc/xu-ly', USERS.huyen, { id, viec: 'duyet' })).status).toBe(403);
    expect((await goi('/pdc/xu-ly', USERS.ceo, { id, viec: 'tra' })).status).toBe(400);
    expect((await goi('/pdc/xu-ly', USERS.ceo, { id, viec: 'tra', ly: 'Sai ngày' })).body.data.pdc[0]).toMatchObject({ st: 'tra', tra: 'Sai ngày' });
    expect((await state()).data.hr.cc[KY].NV03.cong).toBe(24);
    await goi('/pl/giai-trinh', USERS.thao, { ky: KY, loai: 'cong', noi: 'Thiếu công' });
    const gt = (await cuaToi()).gt[0].id as string;
    expect((await goi('/pl/gt-khong', USERS.huyen, { id: gt, tl: 'Hôm đó nghỉ' })).status).toBe(200);
    expect((await cuaToi()).gt[0]).toMatchObject({ st: 'khong', tl: 'Hôm đó nghỉ' });
  });

  it('bảng lương đổi sau khi lập phiếu thì không duyệt được', async () => {
    const id = (await goi('/pdc', USERS.huyen, phieu('NV02'))).body.data.pdc[0].id as string;
    const s = await state();
    s.data.hr.payroll[KY].rows[0].thucLinh = 8000000;
    expect((await ghi(s.data, s.version)).status).toBe(200);
    expect((await goi('/pdc/xu-ly', USERS.ceo, { id, viec: 'duyet' })).status).toBe(409);
    expect((await state()).data.hr.cc[KY].NV02.cong).toBe(24);
  });

  it('đã trả lương thì khóa: không giải trình, không lập phiếu, không mở lại hay sửa công của người đó', async () => {
    let s = await state();
    s.data.hr.payroll[KY].chi = { list: { NV02: { st: 'da', at: '2026-12-10' } } };
    await ghi(s.data, s.version);
    expect((await goi('/pl/giai-trinh', USERS.thao, { ky: KY, loai: 'cong', noi: 'x' })).status).toBe(409);
    expect((await goi('/pl/xac-nhan', USERS.thao, { ky: KY })).status).toBe(409);
    expect((await goi('/pdc', USERS.ceo, phieu('NV02'))).status).toBe(409);
    s = await state();
    delete s.data.hr.payroll[KY];
    s.data.hr.cc[KY].NV02.cong = 10;
    s.data.hr.cc[KY].NV03.cong = 20;
    expect((await ghi(s.data, s.version)).status).toBe(200);
    s = await state();
    expect(s.data.hr.payroll[KY].rows[0].thucLinh).toBe(9100000);
    expect(s.data.hr.cc[KY].NV02.cong).toBe(24);
    expect(s.data.hr.cc[KY].NV03.cong).toBe(20);
    // bỏ đánh dấu đã chi (bấm nhầm) vẫn làm được
    s.data.hr.payroll[KY].chi.list = {};
    await ghi(s.data, s.version);
    expect((await goi('/pdc', USERS.ceo, phieu('NV02'))).status).toBe(200);
  });

  it('phiếu KPI: sửa chỉ số đã chốt và tiền KPI nhập tay', async () => {
    const t = createTestContext();
    ctx = t;
    await seedUsers(ctx.db);
    await seedBusinessData(ctx.db);
    for (const id of ['user-thao', 'user-huyen']) await ctx.request(`/api/admin/users/${id}/marketing`, { as: USERS.ceo, body: { mode: 'only' } });
    const d = du();
    const luong = d.hr.payroll;
    d.hr.payroll = {} as typeof luong;
    await ghi(d, 0);
    await goi('/kpi/gui', USERS.huyen, { thang: KY, src: 'tay', ghi: 'báo cáo', dong: [{ ma: 'NV02', k: 'video', v: 10 }] });
    await goi('/kpi/xu-ly', USERS.huyen, { thang: KY, viec: 'ok', khoa: ['NV02|video'] });
    await goi('/kpi/chot', USERS.huyen, { thang: KY });
    const tao = await goi('/pdc', USERS.huyen, { ky: KY, ly: 'Sót video', dong: [{ ma: 'NV02', kieu: 'kpiso', code: 'video', moi: 12 }, { ma: 'NV02', kieu: 'kpi', moi: 500000 }] });
    expect(tao.status).toBe(200);
    expect(tao.body.data.pdc[0]).toMatchObject({ loai: 'KPI' });
    const ok = await goi('/pdc/xu-ly', USERS.ceo, { id: tao.body.data.pdc[0].id, viec: 'duyet' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.so[KY].NV02.video).toBe(12);
    expect(ok.body.data.kpi[KY].o['NV02|video']).toMatchObject({ v: 12, st: 'ok', goc: 10 });
    expect((await state()).data.hr.thuong[KY].NV02.kpi).toBe(500000);
  });
});
