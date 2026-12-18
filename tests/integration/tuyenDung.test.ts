import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedUsers, type TestContext } from '../helpers/app';
import { pack } from '../../src/server/lib/pack';

/** Tuyển dụng (CEO duyệt demo 12/12/2026). */
let ctx: TestContext;
const NOW = '2026-12-12T01:00:00.000Z';
const HCNS = 'hcns@ailla.vn';
const NV = 'nv@ailla.vn';

const req = (path: string, as: string, body?: unknown, method?: string) => ctx.request('/api/hub/tuyendung' + path, { as, body, method } as never);

async function addUser(id: string, email: string, name: string) {
  await ctx.db.prepare("INSERT INTO users (id, email, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'EMPLOYEE', 'ACTIVE', ?, ?)").bind(id, email, name, NOW, NOW).run();
  await ctx.db.prepare('INSERT INTO user_permissions (user_id, permission, granted_by, created_at) VALUES (?, ?, ?, ?)').bind(id, 'hub.access', 'user-ceo', NOW).run();
}

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await addUser('user-hcns', HCNS, 'HCNS (test)');
  await addUser('user-nv', NV, 'Nhân viên mới (test)');
  const main = {
    users: [
      { id: 'u_ceo', crm: 'user-ceo', name: 'CEO', role: 'admin', phongBan: 'BDH' },
      { id: 'u_hcns', crm: 'user-hcns', name: 'HCNS', role: 'nhanvien', phongBan: 'HCNS' },
      { id: 'u_nv', crm: 'user-nv', name: 'NV', role: 'nhanvien', phongBan: 'B2B' },
    ],
  };
  await ctx.db.prepare("INSERT INTO hub_state (id, version, data, updated_at) VALUES ('main', 1, ?, ?)").bind(await pack(JSON.stringify(main)), NOW).run();
});

describe('tuyển dụng', () => {
  it('có sẵn kế hoạch 16 vị trí; nhân viên thường không xem được', async () => {
    expect((await req('/all', NV)).status).toBe(403);
    const r = await req('/all', HCNS);
    expect(r.status).toBe(200);
    expect(r.body.data.vitri).toHaveLength(16);
    expect(r.body.data.vitri.filter((v: { tt: number }) => v.tt === 1)).toHaveLength(6);
  });

  it('HCNS thêm vị trí, ứng viên, sửa bước, phiếu chấm; nhân viên mới tự xác nhận onboarding', async () => {
    let r = await req('/vitri', HCNS, { ten: 'Thủ kho', th: '2027-01', can_sl: 1, pb: 'Sản xuất & kho' });
    expect(r.status).toBe(200);
    const vt = r.body.data.id;
    expect((await req('/vitri/' + vt, HCNS, { tt: 1, bai: [{ kenh: 'TopCV', link: 'https://x' }] }, 'PUT')).status).toBe(200);

    r = await req('/uv', HCNS, { ten: 'Nguyễn Văn A', vitri_id: vt, nguon: 'TopCV' });
    expect(r.status).toBe(200);
    const uv = r.body.data.id;
    expect((await req('/uv/' + uv, HCNS, { buoc: 'xx' }, 'PUT')).status).toBe(400);
    expect((await req('/uv/' + uv, HCNS, { buoc: 'tv', user_id: 'user-nv', pv_cham: { tong: 80 }, ob: { h: { thu: NOW }, n: {}, log: [] } }, 'PUT')).status).toBe(200);

    const all = (await req('/all', HCNS)).body.data;
    const a = all.ungvien.find((x: { id: string }) => x.id === uv);
    expect(a.pv_cham.tong).toBe(80);
    expect(a.buoc).toBe('tv');

    // Nhân viên mới thấy onboarding của mình, xác nhận được mục HCNS đã làm, không xác nhận được mục chưa làm.
    const me = (await req('/me', NV)).body.data;
    expect(me.rows).toHaveLength(1);
    expect((await req(`/me/${uv}/xac-nhan`, NV, { key: 'tk' })).status).toBe(400);
    expect((await req(`/me/${uv}/xac-nhan`, NV, { key: 'thu' })).status).toBe(200);
    expect((await req(`/me/${uv}/xac-nhan`, HCNS, { key: 'thu' })).status).toBe(403);
    const after = (await req('/all', HCNS)).body.data.ungvien.find((x: { id: string }) => x.id === uv);
    expect(after.ob.n.thu).toBeTruthy();

    // Đã nhận việc thì không xóa; vị trí có ứng viên thì không xóa.
    expect((await req('/uv/' + uv, HCNS, undefined, 'DELETE')).status).toBe(400);
    expect((await req('/vitri/' + vt, HCNS, undefined, 'DELETE')).status).toBe(400);
  });
});
