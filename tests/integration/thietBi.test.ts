import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedUsers, type TestContext } from '../helpers/app';
import { pack } from '../../src/server/lib/pack';
import { maTb } from '../../src/server/routes/thietBi';

/** Thiết bị theo từng máy (chị Hoa duyệt demo 11/12/2026). */
let ctx: TestContext;
const NOW = '2026-12-11T01:00:00.000Z';
const HCNS = 'hcns@ailla.vn';
const NV = 'nv@ailla.vn';
const KHO = 'kho@ailla.vn';

const req = (path: string, as: string, body?: unknown, method?: string) => ctx.request('/api/hub/dodung/tb' + path, { as, body, method } as never);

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
  await addUser('user-kho', KHO, 'Kho (test)', ['sx.kiemke']);
  const main = {
    users: [
      { id: 'u_ceo', crm: 'user-ceo', name: 'CEO', role: 'admin', phongBan: 'BDH' },
      { id: 'u_hcns', crm: 'user-hcns', name: 'HCNS', role: 'nhanvien', phongBan: 'HCNS' },
      { id: 'u_nv', crm: 'user-nv', name: 'NV Content', role: 'content', phongBan: 'CONTENT' },
      { id: 'u_kho', crm: 'user-kho', name: 'Kho', role: 'nhanvien', phongBan: 'KHO' },
      { id: 'u_old', crm: 'user-old', name: 'Content cũ', role: 'content', phongBan: 'CONTENT', active: false },
    ],
    notifs: [],
  };
  await ctx.db.prepare("INSERT INTO hub_state (id, version, data, updated_at) VALUES ('main', 1, ?, ?)").bind(await pack(JSON.stringify(main)), NOW).run();
});

const list = async (as = HCNS) => (await req('', as)).body.data;
const them = async (b: Record<string, unknown>, as = HCNS) => req('', as, { noi: 'vp', nhom: 'Laptop', ...b });

describe('thiết bị từng máy', () => {
  it('cấp mã theo nhóm', () => {
    expect(maTb('Laptop', ['LT-001', 'LT-007', 'DT-002'])).toBe('LT-008');
    expect(maTb('Điện thoại', [])).toBe('DT-001');
    expect(maTb('Lạ', [])).toBe('TB-001');
  });

  it('HCNS thêm, cấp phát, người nhận xác nhận, thu hồi; nhân viên chỉ thấy máy mình giữ', async () => {
    expect((await them({ ten: 'Laptop Dell' }, NV)).status).toBe(403);
    const r = await them({ ten: 'Laptop Dell', cho: 'Tủ HCNS' });
    expect(r.status).toBe(200);
    expect(r.body.data.ma).toBe('LT-001');
    await them({ ten: 'MacBook' });
    const id = r.body.data.id;
    expect((await req(`/${id}/cap`, HCNS, { giu_id: 'user-nv' })).status).toBe(200);
    expect((await req(`/${id}/nhan`, HCNS, {})).status).toBe(403);
    expect((await req(`/${id}/nhan`, NV, {})).status).toBe(200);
    const mine = await list(NV);
    expect(mine.tb.map((t: { ma: string }) => t.ma)).toEqual(['LT-001']);
    expect(mine.tb[0].nhan_at).toBeTruthy();
    expect((await req(`/${id}/thu`, HCNS, { tt: 'cu', cho: 'Tủ HCNS' })).status).toBe(200);
    const d = await list();
    const t = d.tb.find((x: { id: string }) => x.id === id);
    expect(t.giu_name).toBe('');
    expect(t.tt).toBe('cu');
    expect(t.ls.map((l: { kind: string }) => l.kind)).toEqual(['them', 'cap', 'nhan', 'thu']);
  });

  it('người giữ đã nghỉ việc được đánh dấu', async () => {
    const id = (await them({ ten: 'Laptop' })).body.data.id;
    await ctx.db.prepare("UPDATE dd_tb SET giu_id = 'user-old', giu_name = 'Content cũ' WHERE id = ?").bind(id).run();
    expect((await list()).tb[0].nghi).toBe(true);
  });

  it('gửi sửa không cấp phát được; nhận về ghi chi phí', async () => {
    const id = (await them({ ten: 'Máy in', nhom: 'Máy in' })).body.data.id;
    expect((await req(`/${id}/sua`, HCNS, { loi: 'Kẹt giấy' })).status).toBe(200);
    expect((await req(`/${id}/cap`, HCNS, { giu_id: 'user-nv' })).status).toBe(409);
    expect((await req(`/${id}/ve`, HCNS, { chi_phi: 350000 })).status).toBe(200);
    const t = (await list()).tb[0];
    expect(t.tt).toBe('tot');
    expect(t.ls.at(-1).chi_phi).toBe(350000);
  });

  it('xóa máy khai nhầm khi chưa có việc gì; đã cấp phát thì không xóa được', async () => {
    const a = (await them({ ten: 'Khai nhầm' })).body.data.id;
    const b = (await them({ ten: 'Đã cấp' })).body.data.id;
    await req(`/${b}/cap`, HCNS, { giu_id: 'user-nv' });
    expect((await req(`/${a}`, NV, undefined, 'DELETE')).status).toBe(403);
    expect((await req(`/${a}`, HCNS, undefined, 'DELETE')).status).toBe(200);
    expect((await req(`/${b}`, HCNS, undefined, 'DELETE')).status).toBe(409);
    expect((await list()).tb.map((t: { id: string }) => t.id)).toEqual([b]);
  });

  it('Kho quản lý máy Nhà máy, không quản lý Văn phòng', async () => {
    expect((await them({ ten: 'Laptop VP' }, KHO)).status).toBe(403);
    expect((await them({ ten: 'Máy hàn', nhom: 'Máy móc xưởng', noi: 'nm' }, KHO)).status).toBe(200);
  });

  it('kiểm kê: quét bằng mã, chốt ghi máy chưa quét là không thấy, máy hỏng cập nhật tình trạng', async () => {
    const a = (await them({ ten: 'A' })).body.data;
    const b = (await them({ ten: 'B' })).body.data;
    const c = (await them({ ten: 'C' })).body.data;
    const k = (await req('/kk', HCNS, { noi: 'vp' })).body.data.id;
    expect((await req('/kk', HCNS, { noi: 'vp' })).status).toBe(409);
    expect((await req(`/kk/${k}/quet`, HCNS, { tb: a.ma.toLowerCase(), kq: 'khop' })).body.data.kq).toBe('khop');
    await req(`/kk/${k}/quet`, HCNS, { tb: b.ma, kq: 'hong' });
    expect((await req(`/kk/${k}/chot`, HCNS, {})).status).toBe(200);
    const d = await list();
    expect(d.kk[0].st).toBe('chot');
    expect(d.kk[0].kq[c.id]).toBe('khong');
    expect(d.tb.find((x: { id: string }) => x.id === b.id).tt).toBe('hong');
    expect((await req(`/kk/${k}/quet`, HCNS, { tb: a.ma })).status).toBe(409);
  });
});
