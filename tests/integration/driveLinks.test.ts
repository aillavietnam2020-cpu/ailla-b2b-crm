import { beforeEach, describe, expect, it } from 'vitest';
import { pack } from '../../src/server/lib/pack';
import { createTestContext, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Tài liệu tham khảo: chỉ CEO thêm / gỡ; nhân viên chỉ thấy link phòng mình và link cả công ty. */
let ctx: TestContext;
const NOW = '2026-12-09T01:00:00.000Z';

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await ctx.db
    .prepare("INSERT INTO users (id, email, display_name, role, status, created_at, updated_at) VALUES ('user-nv', 'nv@ailla.vn', 'NV', 'EMPLOYEE', 'ACTIVE', ?, ?)")
    .bind(NOW, NOW)
    .run();
  await ctx.db.prepare("INSERT INTO user_permissions (user_id, permission, granted_by, created_at) VALUES ('user-nv', 'hub.access', 'user-ceo', ?)").bind(NOW).run();
  await ctx.db
    .prepare("INSERT INTO hub_state (id, data, version, updated_at, updated_by) VALUES ('main', ?, 1, ?, 'user-ceo') ON CONFLICT (id) DO UPDATE SET data = excluded.data")
    .bind(await pack(JSON.stringify({ users: [{ id: 'u1', crm: 'user-nv', phongBan: 'CM', role: 'nhanvien' }], departments: [{ k: 'CM', n: 'Content' }] })), NOW)
    .run();
});

describe('/api/drive/links', () => {
  it('CEO thêm, nhân viên chỉ thấy đúng link và không sửa được', async () => {
    const add = (name: string, viewers: string[], as = USERS.ceo) =>
      ctx.request('/api/drive/links', { method: 'POST', body: { name, url: 'https://x.vn/' + name, viewers }, as });
    expect((await add('cm', ['pb:CM'])).status).toBe(200);
    expect((await add('kho', ['pb:KV'])).status).toBe(200);
    expect((await add('x', ['all'], 'nv@ailla.vn')).status).toBe(403);

    const nv = await ctx.request('/api/drive/links', { as: 'nv@ailla.vn' });
    expect(nv.body.data.can_manage).toBe(false);
    expect(nv.body.data.links.map((l: { name: string }) => l.name)).toEqual(['cm']);

    const ceo = await ctx.request('/api/drive/links', { as: USERS.ceo });
    expect(ceo.body.data.links).toHaveLength(2);
    const id = ceo.body.data.links[0].id;
    expect((await ctx.request('/api/drive/links/' + id, { method: 'DELETE', as: 'nv@ailla.vn' })).status).toBe(403);
    expect((await ctx.request('/api/drive/links/' + id, { method: 'DELETE', as: USERS.ceo })).body.data.links).toHaveLength(1);
  });
});

describe('/api/drive/upload', () => {
  it('nhân viên không tải được vào thư mục phòng khác hay thư mục chung', async () => {
    await ctx.db
      .prepare("INSERT INTO hub_blobs (key, data, admin_only, updated_at, updated_by) VALUES ('drive_teams', ?, 1, ?, 'user-ceo')")
      .bind(JSON.stringify({ teams: [{ pb: 'KV', folderId: '1ZyXwVuTsRqPoNmLkJiHgFe', viewers: ['all'] }] }), NOW)
      .run();
    const r = await ctx.request('/api/drive/upload?pb=KV&name=a.txt', { method: 'POST', body: { a: 1 }, as: 'nv@ailla.vn' });
    expect(r.status).toBe(403);
  });
});
