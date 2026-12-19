import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';
import { pack, unpack } from '../../src/server/lib/pack';
import { doDungReminders } from '../../src/server/routes/doDung';

/** Đồ dùng văn phòng & nhà máy (chị Hoa duyệt demo 11/11/2026). */
let ctx: TestContext;
const NOW = '2026-11-11T01:00:00.000Z';
const HCNS = 'hcns@ailla.vn';
const NV = 'nv@ailla.vn';
const LEAD = 'lead@ailla.vn';
const KHO = 'kho@ailla.vn';
const QL = 'qlmh@ailla.vn';

const req = (path: string, as: string, body?: unknown, method?: string) => ctx.request('/api/hub/dodung' + path, { as, body, method } as never);

async function addUser(id: string, email: string, name: string, perms: string[]) {
  await ctx.db.prepare("INSERT INTO users (id, email, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'EMPLOYEE', 'ACTIVE', ?, ?)").bind(id, email, name, NOW, NOW).run();
  for (const p of ['hub.access', ...perms])
    await ctx.db.prepare('INSERT INTO user_permissions (user_id, permission, granted_by, created_at) VALUES (?, ?, ?, ?)').bind(id, p, 'user-ceo', NOW).run();
}

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await addUser('user-hcns', HCNS, 'HCNS (test)', []);
  await addUser('user-nv', NV, 'NV Content (test)', []);
  await addUser('user-lead', LEAD, 'Lead Content (test)', []);
  await addUser('user-kho', KHO, 'Kế toán kho (test)', ['sx.kiemke']);
  await addUser('user-ql', QL, 'Quản lý mua hàng (test)', ['order.approve.normal']);
  const main = {
    users: [
      { id: 'u_ceo', crm: 'user-ceo', name: 'CEO', role: 'admin', phongBan: 'BDH' },
      { id: 'u_hcns', crm: 'user-hcns', name: 'HCNS', role: 'nhanvien', phongBan: 'HCNS' },
      { id: 'u_nv', crm: 'user-nv', name: 'NV Content', role: 'content', phongBan: 'CONTENT' },
      { id: 'u_lead', crm: 'user-lead', name: 'Lead Content', role: 'lead', phongBan: 'CONTENT' },
      { id: 'u_kho', crm: 'user-kho', name: 'Kho', role: 'nhanvien', phongBan: 'KHO', title: 'Kế toán kho' },
      { id: 'u_ql', crm: 'user-ql', name: 'QLMH', role: 'nhanvien', phongBan: 'SX' },
    ],
    notifs: [],
  };
  await ctx.db.prepare("INSERT INTO hub_state (id, version, data, updated_at) VALUES ('main', 1, ?, ?)").bind(await pack(JSON.stringify(main)), NOW).run();
  await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, grp, min_stock, active, created_at) VALUES ('TDGS500', 'Tinh dầu giặt sấy 500ml', 'chai', 'TP', '', 0, 1, ?)").bind(NOW).run();
  await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, grp, min_stock, active, created_at) VALUES ('SLES', 'SLES', 'kg', 'NVL', '', 0, 1, ?)").bind(NOW).run();
});

const all = async (as = HCNS) => (await req('/all', as)).body.data;
const notifs = async () => {
  const r = await ctx.db.prepare("SELECT data FROM hub_state WHERE id = 'main'").first<{ data: string }>();
  return (JSON.parse(await unpack(r!.data)).notifs ?? []) as Array<{ to: string; text: string }>;
};

describe('danh mục và tồn theo nơi', () => {
  it('HCNS thêm đồ có tồn văn phòng / nhà máy; nhân viên không thêm được; kiểm kê ghi chênh', async () => {
    expect((await req('/item', NV, { ten: 'Đèn', loai: 'tb' })).status).toBe(403);
    let r = await req('/item', HCNS, { ten: 'Đèn LED 60W', loai: 'tb', dvt: 'bộ', ton_vp: 3, ton_nm: 1, gia: 1650000 });
    expect(r.status).toBe(200);
    expect(r.body.data.ma).toBe('TB-001');
    r = await req('/item', HCNS, { loai: 'mau', kho_code: 'TDGS500' });
    expect(r.body.data.ma).toBe('TDGS500');
    expect((await req('/item', HCNS, { loai: 'mau', kho_code: 'TDGS500' })).body.error.code).toBe('DA_CO');
    expect((await req('/item', HCNS, { loai: 'mau', kho_code: 'KHONGCO' })).body.error.code).toBe('BAD_KHO_CODE');
    r = await req('/item', HCNS, { ten: 'Giấy ăn rút', loai: 'th', dvt: 'gói', ton_vp: 18, min_vp: 10 });
    const giay = r.body.data.id;
    const d = await all();
    const den = d.items.find((i: { ma: string }) => i.ma === 'TB-001');
    expect(den.ton).toEqual({ vp: 3, nm: 1 });
    expect(d.me.hr).toBe(true);
    expect((await req('/kk', HCNS, { noi: 'vp', ngay: '2026-11-11', lines: [{ item_id: giay, dem: 14 }] })).body.data.chenh).toBe(1);
    expect((await all()).items.find((i: { id: string }) => i.id === giay).ton.vp).toBe(14);
  });

  it('đổi loại công cụ sang đồ tiêu hao; hàng mẫu không đổi được', async () => {
    const id = (await req('/item', HCNS, { ten: 'Găng tay', loai: 'cc', dvt: 'đôi', ton_nm: 100 })).body.data.id;
    expect((await req('/item/' + id, HCNS, { loai: 'th' }, 'PATCH')).status).toBe(200);
    const it2 = (await all()).items.find((i: { id: string }) => i.id === id);
    expect([it2.loai, it2.ten, it2.ton.nm]).toEqual(['th', 'Găng tay', 100]);
    expect((await req('/item/' + id, HCNS, { loai: 'mau' }, 'PATCH')).status).toBe(400);
  });
});

describe('phiếu lấy đồ: ký mượn / trả', () => {
  it('nhân viên xin → HCNS giao (trừ kệ) → người lấy ký nhận → khai trả → HCNS nhận lại; hỏng thì không về kệ', async () => {
    const den = (await req('/item', HCNS, { ten: 'Đèn LED', loai: 'tb', ton_vp: 2 })).body.data.id;
    const mau = (await req('/item', HCNS, { loai: 'mau', kho_code: 'TDGS500', ton_vp: 5 })).body.data.id;
    expect((await req('/lay', NV, { noi: 'vp', lines: [{ item_id: den, sl: 1 }] })).body.error.code).toBe('NO_MUC_DICH');
    expect((await req('/lay', NV, { noi: 'vp', shoot_txt: 'x', lines: [{ item_id: den, sl: 3 }] })).body.error.code).toBe('KHONG_DU');
    let r = await req('/lay', NV, { noi: 'vp', shoot_id: 'sq1', shoot_txt: 'T5 13/11 · Văn phòng', han: '2026-11-13T18:00', lines: [{ item_id: den, sl: 2 }, { item_id: mau, sl: 3 }] });
    expect(r.status).toBe(200);
    const id = r.body.data.id;
    expect(id).toMatch(/^PL\d{4}-001$/);
    expect(r.body.data.st).toBe('cho');
    expect((await notifs()).some((n) => n.to === 'u_hcns' && n.text.includes(id))).toBe(true);
    expect((await req(`/lay/${id}/giao`, NV, {})).status).toBe(403);
    expect((await req(`/lay/${id}/ky`, NV, {})).body.error.code).toBe('SAI_BUOC');
    expect((await req(`/lay/${id}/giao`, HCNS, {})).status).toBe(200);
    let d = await all();
    expect(d.items.find((i: { id: string }) => i.id === den).ton.vp).toBe(0);
    expect((await req(`/lay/${id}/ky`, HCNS, {})).status).toBe(403);
    expect((await req(`/lay/${id}/ky`, NV, {})).status).toBe(200);
    const p = d.lay.find((x: { id: string }) => x.id === id);
    const lDen = p.lines.find((l: { item_id: string }) => l.item_id === den).id;
    const lMau = p.lines.find((l: { item_id: string }) => l.item_id === mau).id;
    // Thiết bị trả thiếu phải ghi Hỏng / Mất.
    expect((await req(`/lay/${id}/tra`, NV, { lines: [{ id: lDen, tra: 1 }, { id: lMau, tra: 1 }] })).body.error.code).toBe('BAD_TRA');
    r = await req(`/lay/${id}/tra`, NV, { lines: [{ id: lDen, tra: 1, tinh: 'Hỏng', note: 'vỡ bóng' }, { id: lMau, tra: 1 }] });
    expect(r.body.data.st).toBe('tra_cho');
    expect((await all()).items.find((i: { id: string }) => i.id === den).ton.vp).toBe(0); // chưa nhận lại thì chưa về kệ
    r = await req(`/lay/${id}/tra`, HCNS, {});
    expect(r.body.data.st).toBe('tra');
    d = await all();
    expect(d.items.find((i: { id: string }) => i.id === den).ton.vp).toBe(1); // 1 tốt về kệ, 1 hỏng bỏ ra
    expect(d.items.find((i: { id: string }) => i.id === mau).ton.vp).toBe(3); // 5 − 3 + 1 trả lại, 2 dùng hết
    const line = d.lay.find((x: { id: string }) => x.id === id).lines.find((l: { id: number }) => l.id === lMau);
    expect(line.dung).toBe(2);
  });

  it('HCNS lập và giao luôn cho người khác; quá hạn thì nhắc 8 giờ', async () => {
    const den = (await req('/item', HCNS, { ten: 'Tripod', loai: 'tb', ton_nm: 1 })).body.data.id;
    const r = await req('/lay', HCNS, { noi: 'nm', user_id: 'user-nv', giao: true, muc_dich: 'Quay nhà máy', han: '2026-11-10T17:00', lines: [{ item_id: den, sl: 1 }] });
    expect(r.body.data.st).toBe('dang');
    const d = await all(NV);
    expect(d.lay[0].user_name).toBe('NV Content');
    expect(d.lay[0].qua_han).toBe(true);
    const k = await doDungReminders(ctx.db as unknown as D1Database, new Date('2026-11-11T01:00:00Z'));
    expect(k.qua_han).toBe(1);
    expect((await notifs()).some((n) => n.to === 'u_nv' && n.text.includes('quá hạn'))).toBe(true);
  });
});

describe('yêu cầu hàng mẫu từ xưởng', () => {
  it('Lead duyệt → kho lập phiếu xuất kho thật (trừ kho thành phẩm) → HCNS nhận về văn phòng', async () => {
    expect((await req('/mau', NV, { noi: 'vp', kho_code: 'SLES', sl: 1, shoot_txt: 'x' })).body.error.code).toBe('BAD_KHO_CODE');
    let r = await req('/mau', NV, { noi: 'vp', kho_code: 'TDGS500', sl: 6, shoot_txt: 'T5 13/11 quay so sánh mùi', can_ngay: '2026-11-12' });
    const id = r.body.data.id;
    expect(r.body.data.st).toBe('lead');
    expect((await notifs()).some((n) => n.to === 'u_lead' && n.text.includes(id))).toBe(true);
    expect((await req(`/mau/${id}/duyet`, HCNS, {})).status).toBe(403);
    expect((await req(`/mau/${id}/duyet`, LEAD, {})).body.data.st).toBe('kho');
    expect((await notifs()).some((n) => n.to === 'u_kho' && n.text.includes(id))).toBe(true);
    expect((await req(`/mau/${id}/nhan`, HCNS, {})).body.error.code).toBe('CHUA_XUAT');
    // Kho lập phiếu xuất khác (XK) ở Kho thành phẩm, gắn mã yêu cầu.
    const xk = await ctx.request('/api/hub/kho/docs', { as: KHO, body: { type: 'XK', date: '2026-11-11', partner: 'Văn phòng (HCNS)', ref_no: id, kind: 'Hàng mẫu Marketing', lines: [{ item: 'TDGS500', qty: 5 }] } } as never);
    expect(xk.status).toBe(200);
    let d = await all();
    expect(d.mau[0].xk.sl).toBe(5);
    expect((await req(`/mau/${id}/huy`, NV, {})).body.error.code).toBe('DA_XUAT');
    const ton = await ctx.db.prepare("SELECT SUM(qty) AS q FROM kho_ledger WHERE item = 'TDGS500'").first<{ q: number }>();
    expect(ton!.q).toBe(-5);
    expect((await req(`/mau/${id}/nhan`, NV, {})).status).toBe(403);
    r = await req(`/mau/${id}/nhan`, HCNS, {});
    expect(r.body.data.sl).toBe(5);
    d = await all();
    expect(d.mau[0].st).toBe('xong');
    const it = d.items.find((i: { kho_code: string }) => i.kho_code === 'TDGS500');
    expect(it.loai).toBe('mau');
    expect(it.ton.vp).toBe(5);
  });

  it('Lead tự xin thì chuyển thẳng kho; trả lại phải có lý do', async () => {
    let r = await req('/mau', LEAD, { noi: 'nm', kho_code: 'TDGS500', sl: 2, ghi_chu: 'mẫu cho khách' });
    expect(r.body.data.st).toBe('kho');
    r = await req('/mau', NV, { noi: 'vp', kho_code: 'TDGS500', sl: 2, shoot_txt: 'x' });
    expect((await req(`/mau/${r.body.data.id}/duyet`, LEAD, { ok: false })).body.error.code).toBe('NO_REASON');
    expect((await req(`/mau/${r.body.data.id}/duyet`, LEAD, { ok: false, ly_do: 'văn phòng còn đủ' })).body.data.st).toBe('tl');
  });
});

describe('đề nghị mua đồ dùng', () => {
  it('Lead phòng → Quản lý mua hàng duyệt → mua về nhập tồn, thêm vào danh mục', async () => {
    let r = await req('/mua', NV, { noi: 'vp', ten: 'Micro không dây', loai: 'tb', sl: 2, gia: 1290000, ly_do: 'Quay 2 người' });
    const id = r.body.data.id;
    expect(r.body.data.st).toBe('lead');
    expect((await req(`/mua/${id}/duyet`, QL, {})).status).toBe(403);
    expect((await req(`/mua/${id}/duyet`, LEAD, {})).body.data.st).toBe('ql');
    expect((await notifs()).some((n) => n.to === 'u_ql' && n.text.includes(id))).toBe(true);
    expect((await req(`/mua/${id}/xong`, HCNS, { thuc_sl: 2, thuc_tien: 2500000 })).body.error.code).toBe('SAI_BUOC');
    expect((await req(`/mua/${id}/duyet`, LEAD, {})).status).toBe(403);
    expect((await req(`/mua/${id}/duyet`, QL, {})).body.data.st).toBe('mua');
    expect((await req(`/mua/${id}/xong`, NV, { thuc_sl: 2, thuc_tien: 2500000 })).status).toBe(403);
    r = await req(`/mua/${id}/xong`, HCNS, { thuc_sl: 2, thuc_tien: 2500000, tra_bang: 'Chuyển khoản', pc_id: 'pc_x1', cho: 'Tủ thiết bị' });
    expect(r.status).toBe(200);
    const d = await all();
    const it = d.items.find((i: { id: string }) => i.id === r.body.data.item_id);
    expect(it.ma).toBe('TB-001');
    expect(it.ton.vp).toBe(2);
    expect(it.gia).toBe(1250000);
    expect(d.mua[0].pc_id).toBe('pc_x1');
  });

  it('Quản lý mua hàng tự đề nghị (không có Lead) thì duyệt luôn; cần sửa rồi gửi lại', async () => {
    let r = await req('/mua', QL, { noi: 'nm', ten: 'Găng tay', sl: 10, gia: 20000, ly_do: 'xưởng' });
    expect(r.body.data.st).toBe('mua');
    r = await req('/mua', NV, { noi: 'vp', ten: 'Giấy A4', sl: 10, gia: 65000, ly_do: 'hết' });
    expect((await req(`/mua/${r.body.data.id}/duyet`, LEAD, { ok: false, ly_do: 'xin báo giá thứ hai' })).body.data.st).toBe('tl');
    expect((await req(`/mua/${r.body.data.id}/gui-lai`, NV, { gia: 60000 })).body.data.st).toBe('lead');
    const c = (await req('/cho', LEAD)).body.data;
    expect(c.mua).toBe(1);
  });

  it('CEO xem được mọi việc', async () => {
    const d = (await req('/all', USERS.ceo)).body.data;
    expect(d.me).toMatchObject({ ceo: true, hr: true, kho: true, ql: true });
  });
});

describe('mua đồ → Thiết bị – đồ dùng, Tài sản & CCDC đọc cùng danh sách (chị Hoa duyệt 02/12/2026)', () => {
  const KT = 'ketoan@ailla.vn';
  beforeEach(async () => {
    await addUser('user-kt', KT, 'Kế toán (test)', ['order.accounting.confirm']);
  });
  type It = { id: string; ma: string; ten: string; kt: string | null; gia: number | null; loai: string; ton: { vp: number; nm: number } };
  const mon = async (ten: string, as = HCNS) => ((await all(as)).items as It[]).find((i) => i.ten === ten)!;

  it('phiếu chi có món: chỉ Kế toán ghi; tài sản, công cụ có kt; HCNS không thấy giá trị; gọi lại không cộng hai lần', async () => {
    const body = {
      ref: 'pc1', ct: 'PC2612-001', ngay: '2026-12-02',
      lines: [
        { ten: 'Máy đóng nắp', mua: 'ts', noi: 'nm', sl: 1, gia: 48000000 },
        { ten: 'Đèn live 100W', mua: 'tb', noi: 'vp', sl: 2, gia: 1880000 },
        { ten: 'Găng tay', mua: 'th', noi: 'nm', sl: 100, gia: 14000, dvt: 'đôi' },
        { ten: 'Sai loại', mua: 'xx', noi: 'vp', sl: 1 },
      ],
    };
    expect((await req('/nhap-mua', HCNS, body)).status).toBe(403);
    expect((await req('/nhap-mua', KT, body)).body.data.n).toBe(3);
    expect((await req('/nhap-mua', KT, body)).body.data.skip).toBe(true);
    const may = await mon('Máy đóng nắp');
    expect(may.ma).toBe('TS-001');
    expect(may.kt).toBe('TS');
    expect(may.gia).toBeNull();
    expect(may.ton).toEqual({ vp: 0, nm: 1 });
    expect((await mon('Đèn live 100W')).kt).toBe('CC');
    expect((await mon('Đèn live 100W', KT)).gia).toBe(1880000);
    const gang = await mon('Găng tay');
    expect(gang.kt).toBeNull();
    expect(gang.gia).toBe(14000);
    expect(gang.ton.nm).toBe(100);
    // Lần mua sau cùng tên, cùng loại: cộng vào món cũ, không tạo món mới.
    await req('/nhap-mua', KT, { ref: 'pc2', lines: [{ ten: 'găng tay', mua: 'th', noi: 'nm', sl: 50, gia: 15000 }] });
    expect((await mon('Găng tay')).ton.nm).toBe(150);
    // Trang Tài sản & CCDC: chỉ món có ở sổ, có giá từng lần mua; HCNS không mở được.
    expect((await req('/kt', HCNS)).status).toBe(403);
    const k = (await req('/kt', KT)).body.data;
    expect(k.items.map((i: It) => i.ten).sort()).toEqual(['Máy đóng nắp', 'Đèn live 100W']);
    expect(k.vao.map((m: { gia: number }) => m.gia).sort()).toEqual([1880000, 48000000]);
  });

  it('Kế toán ghi tăng không qua phiếu chi có món: tạo món ở Thiết bị – đồ dùng; báo hỏng hiện cho Kế toán', async () => {
    const r = await req('/tu-taisan', KT, { ref: 'ts1', kt: 'CC', ten: 'Laptop Dell', sl: 2, noi: 'vp', gia: 15500000 });
    expect(r.status).toBe(200);
    expect((await req('/tu-taisan', KT, { ref: 'ts1', kt: 'CC', ten: 'Laptop Dell', sl: 2, noi: 'vp' })).body.data.item_id).toBe(r.body.data.item_id);
    expect((await mon('Laptop Dell')).ton.vp).toBe(2);
    await req('/hong', HCNS, { item_id: r.body.data.item_id, noi: 'vp', sl: 1, ly_do: 'Vỡ màn hình' });
    const k = (await req('/kt', KT)).body.data;
    expect(k.hong[0].note).toBe('Vỡ màn hình');
    expect(k.items[0].ton.vp).toBe(1);
  });

  it('kho nhận hàng đơn mua tài sản / công cụ: vào Thiết bị – đồ dùng ở nơi kho chọn, giá theo đơn; hủy lần nhận thì bỏ ra', async () => {
    const MH = '/api/hub/kho/mh';
    await ctx.db.prepare("INSERT INTO kho_items (code, name, unit, cls, grp, min_stock, active, created_at) VALUES ('MAYDONGNAP', 'Máy đóng nắp tự động', 'cái', 'CCDC', 'Tài sản cố định', 0, 1, ?)").bind(NOW).run();
    const sup = await ctx.request(`${MH}/suppliers`, { as: USERS.ceo, body: { name: 'Ezpack' } });
    const po = await ctx.request(`${MH}/orders`, { as: USERS.ceo, body: { supplier_id: sup.body.data.id, order_date: '2026-12-01', lines: [{ item: 'MAYDONGNAP', qty: 1, unit_price: 48000000 }, { item: 'SLES', qty: 5 }] } });
    const rc = await ctx.request(`${MH}/orders/${po.body.data.id}/receipts`, { as: USERS.ceo, body: { receipt_date: '2026-12-02', noi: 'nm', lines: [{ item: 'MAYDONGNAP', qty: 1 }, { item: 'SLES', qty: 5 }] } });
    expect(rc.status).toBe(200);
    const may = await mon('Máy đóng nắp tự động', KT);
    expect(may.kt).toBe('TS');
    expect(may.ton).toEqual({ vp: 0, nm: 1 });
    expect(may.gia).toBe(48000000);
    expect(((await all()).items as It[]).some((i) => i.ten === 'SLES')).toBe(false);
    expect((await ctx.request(`${MH}/receipts/${rc.body.data.id}/cancel`, { as: USERS.ceo, body: { reason: 'Nhầm' } })).status).toBe(200);
    expect((await mon('Máy đóng nắp tự động')).ton.nm).toBe(0);
  });
});

/** Phiếu hàng mẫu / mua thiết bị / mượn đồ (chị Hoa duyệt demo 19/12/2026). */
describe('phiếu đồ dùng: CEO duyệt khoản lớn, giao rồi nhận, gửi lại', () => {
  it('đề nghị mua từ 5 triệu: Lead → Quản lý mua hàng → CEO duyệt rồi mới mua', async () => {
    const id = (await req('/mua', NV, { noi: 'vp', ten: 'Đèn LED quay', loai: 'tb', sl: 2, gia: 3200000, ly_do: 'Đèn cũ hỏng' })).body.data.id;
    expect((await req(`/mua/${id}/duyet`, LEAD, {})).body.data.st).toBe('ql');
    expect((await req(`/mua/${id}/duyet`, QL, {})).body.data.st).toBe('ceo');
    expect((await notifs()).some((n) => n.to === 'u_ceo' && n.text.includes(id) && n.text.includes('CEO duyệt'))).toBe(true);
    expect((await req(`/mua/${id}/duyet`, QL, {})).status).toBe(403);
    expect((await req(`/mua/${id}/xong`, HCNS, { thuc_sl: 2, thuc_tien: 6400000 })).body.error.code).toBe('SAI_BUOC');
    expect((await req('/cho', USERS.ceo)).body.data.duyet).toBe(1);
    expect((await req(`/mua/${id}/duyet`, USERS.ceo, {})).body.data.st).toBe('mua');
    const x = (await all()).mua.find((m: { id: string }) => m.id === id);
    expect([x.st, x.ceo_name !== null]).toEqual(['mua', true]);
  });

  it('dưới 5 triệu không qua CEO; Quản lý mua hàng tự gửi khoản lớn thì chờ CEO', async () => {
    const id = (await req('/mua', NV, { noi: 'vp', ten: 'Micro', loai: 'tb', sl: 1, gia: 1200000, ly_do: 'x' })).body.data.id;
    await req(`/mua/${id}/duyet`, LEAD, {});
    expect((await req(`/mua/${id}/duyet`, QL, {})).body.data.st).toBe('mua');
    expect((await req('/mua', QL, { noi: 'nm', ten: 'Máy dán màng', sl: 1, gia: 9000000, ly_do: 'xưởng' })).body.data.st).toBe('ql');
    expect((await req('/cho', USERS.ceo)).body.data.duyet).toBe(1);
  });

  it('hàng mẫu: bị trả lại → sửa gửi lại → … → HCNS giao → người xin bấm Đã nhận', async () => {
    const id = (await req('/mau', NV, { noi: 'vp', kho_code: 'TDGS500', sl: 6, shoot_txt: 'quay so sánh' })).body.data.id;
    await req(`/mau/${id}/duyet`, LEAD, { ok: false, ly_do: 'ghi rõ buổi quay' });
    expect((await req(`/mau/${id}/gui-lai`, LEAD, {})).status).toBe(403);
    expect((await req(`/mau/${id}/gui-lai`, NV, { sl: 4, ghi_chu: 'quay thứ 5' })).body.data.st).toBe('lead');
    await req(`/mau/${id}/duyet`, LEAD, {});
    await ctx.request('/api/hub/kho/docs', { as: KHO, body: { type: 'XK', date: '2026-11-11', partner: 'HCNS', ref_no: id, kind: 'Hàng mẫu Marketing', lines: [{ item: 'TDGS500', qty: 4 }] } } as never);
    await req(`/mau/${id}/nhan`, HCNS, {});
    expect((await req(`/mau/${id}/giao`, NV, {})).status).toBe(403);
    const lay = (await req(`/mau/${id}/giao`, HCNS, {})).body.data.lay_id;
    expect((await req(`/mau/${id}/giao`, HCNS, {})).body.error.code).toBe('DA_GIAO');
    let d = await all();
    let x = d.mau.find((m: { id: string }) => m.id === id);
    expect([x.giao.kind, x.giao.nhan]).toEqual(['lay', false]);
    expect(d.items.find((i: { kho_code: string }) => i.kho_code === 'TDGS500').ton.vp).toBe(0);
    expect((await req(`/lay/${lay}/ky`, NV, {})).status).toBe(200);
    d = await all(NV);
    x = d.mau.find((m: { id: string }) => m.id === id);
    expect(x.giao.nhan).toBe(true);
    // Trả về (chị Hoa 19/12): 1 chai còn nguyên, 2 chỉ còn vỏ, 1 hết. Vỏ cất lại kệ thành món riêng.
    const lid = d.lay.find((p: { id: string }) => p.id === lay).lines[0].id;
    expect((await req(`/lay/${lay}/tra`, HCNS, { lines: [{ id: lid, tra: 1, vo: 4 }] })).body.error.code).toBe('BAD_TRA');
    expect((await req(`/lay/${lay}/tra`, NV, { lines: [{ id: lid, tra: 1, vo: 2 }] })).body.data.st).toBe('tra_cho');
    expect((await req(`/lay/${lay}/tra`, HCNS, {})).body.data.st).toBe('tra');
    d = await all();
    const l = d.lay.find((p: { id: string }) => p.id === lay).lines[0];
    expect([l.tra, l.dung, l.note]).toEqual([1, 1, 'Còn vỏ 2']);
    expect(d.items.find((i: { kho_code: string }) => i.kho_code === 'TDGS500').ton.vp).toBe(1);
    const vo = d.items.find((i: { ten: string }) => i.ten.startsWith('Vỏ chai '));
    expect([vo.loai, vo.ton.vp]).toEqual(['mau', 2]);
  });

  it('đồ mua về: giao đồ đếm bằng phiếu lấy đồ, hoặc ghi máy có mã đã cấp phát', async () => {
    const id = (await req('/mua', LEAD, { noi: 'vp', ten: 'Chân máy', loai: 'tb', sl: 1, gia: 800000, ly_do: 'x' })).body.data.id;
    await req(`/mua/${id}/duyet`, QL, {});
    expect((await req(`/mua/${id}/giao`, HCNS, {})).body.error.code).toBe('SAI_BUOC');
    await req(`/mua/${id}/xong`, HCNS, { thuc_sl: 1, thuc_tien: 800000 });
    expect((await req(`/mua/${id}/giao`, HCNS, { tb_ids: ['khong-co'] })).body.error.code).toBe('BAD_TB');
    const r = await req(`/mua/${id}/giao`, HCNS, {});
    expect(r.status).toBe(200);
    const x = (await all()).mua.find((m: { id: string }) => m.id === id);
    expect([x.giao.kind, x.giao.nhan]).toEqual(['lay', false]);
  });
});
