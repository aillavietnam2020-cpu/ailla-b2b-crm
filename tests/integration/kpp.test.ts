import { beforeEach, describe, expect, it } from 'vitest';
import { vnDate, vnDateOffset } from '@shared/datetime';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

let ctx: TestContext;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
});

const addLead = async (as: string, body: Record<string, unknown>) => {
  const r = await ctx.request('/api/kpp/leads', { as, body });
  expect(r.status).toBe(201);
  return r.body.data as { id: string; code: string };
};

describe('Khách tiềm năng là danh sách riêng (chị Hoa 05/12)', () => {
  it('mã TN tự tăng, không vào danh sách khách hàng; sale chỉ thấy khách của mình', async () => {
    const a = await addLead(USERS.thao, { name: 'Đại lý Hoa Mai', phone_text: '0901000001', province: 'Nghệ An' });
    const b = await addLead(USERS.huyen, { name: 'Tạp hóa Bình An', phone_text: '0901000002' });
    expect(a.code).toBe('TN0001');
    expect(b.code).toBe('TN0002');

    const custs = await ctx.request('/api/customers?page_size=200', { as: USERS.ceo });
    expect(custs.body.data.some((c: { name: string }) => c.name === 'Đại lý Hoa Mai')).toBe(false);

    const mine = await ctx.request('/api/kpp/leads', { as: USERS.thao });
    expect(mine.body.data.map((l: { id: string }) => l.id)).toEqual([a.id]);
    const other = await ctx.request('/api/kpp/leads/' + b.id, { as: USERS.thao });
    expect(other.status).toBe(403);
  });

  it('trùng số điện thoại với khách tiềm năng hoặc khách hàng thì báo', async () => {
    await addLead(USERS.thao, { name: 'Khách A', phone_text: '0901000003' });
    const dup = await ctx.request('/api/kpp/leads', { as: USERS.huyen, body: { name: 'Khách B', phone_text: '0901 000 003' } });
    expect(dup.status).toBe(400);
    expect(dup.body.error.message).toMatch(/TN0001/);
  });

  it('dán data vào Data chưa chia, chia cho sale thì khách vào luồng "khách tiềm năng mới" và hiện ở việc hôm nay', async () => {
    const bulk = await ctx.request('/api/kpp/leads/bulk', {
      as: USERS.manager,
      body: { rows: [{ name: 'Data 1', phone_text: '0902000001' }, { name: 'Data 2', phone_text: '0902000001' }, { name: 'x' }] },
    });
    expect(bulk.body.data.added).toBe(1);
    expect(bulk.body.data.skipped).toHaveLength(2);
    const un = await ctx.request('/api/kpp/leads?view=unassigned', { as: USERS.manager });
    expect(un.body.data).toHaveLength(1);
    const id = un.body.data[0].id;

    const denied = await ctx.request('/api/kpp/leads/assign', { as: USERS.thao, body: { ids: [id], owner_id: 'user-thao' } });
    expect(denied.status).toBe(403);
    const asg = await ctx.request('/api/kpp/leads/assign', { as: USERS.manager, body: { ids: [id], owner_id: 'user-thao' } });
    expect(asg.status).toBe(200);

    const today = await ctx.request('/api/kpp/today', { as: USERS.thao });
    expect(today.body.data).toHaveLength(1);
    expect(today.body.data[0]).toMatchObject({ kind: 'lead', source: 'flow', job: 'Gọi giới thiệu, hỏi nhu cầu', channel: 'Gọi điện' });
  });

  it('ghi chăm: Mới vào → Đã liên hệ, việc luồng hôm nay xong, lịch hẹn hiện lại đúng ngày', async () => {
    const l = await addLead(USERS.thao, { name: 'Khách chăm', phone_text: '0903000001' });
    const bad = await ctx.request(`/api/kpp/leads/${l.id}/care`, { as: USERS.thao, body: { channel: 'Gọi điện', result: 'Quan tâm', content: '' } });
    expect(bad.status).toBe(400);
    const r = await ctx.request(`/api/kpp/leads/${l.id}/care`, {
      as: USERS.thao,
      body: { channel: 'Gọi điện', result: 'Quan tâm', content: 'Khách hỏi giá nước giặt', next_date: vnDate() },
    });
    expect(r.status).toBe(201);
    const d = await ctx.request('/api/kpp/leads/' + l.id, { as: USERS.thao });
    expect(d.body.data.stage).toBe('CONTACTED');
    expect(d.body.data.logs).toHaveLength(1);
    expect(d.body.data.run.done_day).toBe(1);
    const today = await ctx.request('/api/kpp/today', { as: USERS.thao });
    // Việc luồng ngày 1 đã xong, chỉ còn lịch hẹn hôm nay.
    expect(today.body.data.map((i: { source: string }) => i.source)).toEqual(['appointment']);
  });

  it('luồng quá hạn: báo quản lý hiện ở việc hôm nay; luồng "Không thành" tự chuyển khách', async () => {
    const l = await addLead(USERS.thao, { name: 'Khách lâu', phone_text: '0904000001' });
    await ctx.db.prepare('UPDATE kpp_flow_runs SET start_date = ? WHERE lead_id = ?').bind(vnDateOffset(-20), l.id).run();
    let today = await ctx.request('/api/kpp/today', { as: USERS.thao });
    expect(today.body.data[0]).toMatchObject({ source: 'flow_end' });

    await ctx.db.prepare("UPDATE kpp_flows SET end_action = 'LOST' WHERE id = 'moi'").run();
    today = await ctx.request('/api/kpp/today', { as: USERS.thao });
    expect(today.body.data).toHaveLength(0);
    const d = await ctx.request('/api/kpp/leads/' + l.id, { as: USERS.thao });
    expect(d.body.data.stage).toBe('LOST');
    expect(d.body.data.run).toBeNull();
  });
});

describe('Báo giá chỉ ghi lại, lên đơn mở trang Tạo đơn có sẵn', () => {
  it('báo lẻ 1 mã không cần số lượng, kèm ảnh; khách sang Đã báo giá và luồng báo giá', async () => {
    const l = await addLead(USERS.thao, { name: 'Khách báo giá', phone_text: '0905000001' });
    const q = await ctx.request('/api/kpp/quotes', {
      as: USERS.thao,
      body: { lead_id: l.id, sent_via: 'Zalo', items: [{ product_id: 'prod-full', qty: '', price: 120000 }] },
    });
    expect(q.status).toBe(201);
    expect(q.body.data.total).toBe(0);
    const img = await ctx.request(`/api/kpp/quotes/${q.body.data.id}/files`, {
      as: USERS.thao,
      body: { name: 'bg.png', mime: 'image/png', data: 'data:image/png;base64,iVBORw0KGgo=' },
    });
    expect(img.status).toBe(200);
    const d = await ctx.request('/api/kpp/leads/' + l.id, { as: USERS.thao });
    expect(d.body.data.stage).toBe('QUOTED');
    expect(d.body.data.run.flow_id).toBe('bg');
    expect(d.body.data.run.done_day).toBe(1);
    expect(d.body.data.quotes[0]).toMatchObject({ file_count: 1, items: [{ sku: 'TEST-FULL', qty: null, price: 120000 }] });
  });

  it('lên đơn: thành khách hàng mã KPP, báo giá đi theo khách để điền sẵn trang Tạo đơn', async () => {
    const l = await addLead(USERS.thao, { name: 'Khách chốt', phone_text: '0906000001', province: 'Hà Nội' });
    const q = await ctx.request('/api/kpp/quotes', {
      as: USERS.thao,
      body: { lead_id: l.id, items: [{ product_id: 'prod-full', qty: 5, price: 100000 }] },
    });
    const noTier = await ctx.request(`/api/kpp/leads/${l.id}/convert`, { as: USERS.thao, body: {} });
    expect(noTier.status).toBe(400);
    const cv = await ctx.request(`/api/kpp/leads/${l.id}/convert`, { as: USERS.thao, body: { tier_id: 'tier-npp' } });
    expect(cv.status).toBe(200);
    const cid = cv.body.data.customer_id;
    const cust = await ctx.request('/api/customers/' + cid, { as: USERS.thao });
    expect(cust.body.data.code).toMatch(/^KPP\d{4}$/);
    expect(cust.body.data.owner_id).toBe('user-thao');

    const pre = await ctx.request('/api/kpp/quotes/' + q.body.data.id, { as: USERS.thao });
    expect(pre.body.data.customer_id).toBe(cid);
    expect(pre.body.data.items[0]).toMatchObject({ product: { id: 'prod-full', sku: 'TEST-FULL' }, qty: 5 });

    // Khách tiềm năng đã lên đơn rời danh sách, việc chăm lần đầu tự tạo kèm khách mới bị hủy.
    const mine = await ctx.request('/api/kpp/leads', { as: USERS.thao });
    expect(mine.body.data).toHaveLength(0);
    const tasks = await ctx.request('/api/tasks?filter=open', { as: USERS.thao });
    expect(tasks.body.data.some((t: { customer_id: string }) => t.customer_id === cid)).toBe(false);
  });
});

describe('Khách cũ tự vào luồng quá hạn / ngủ đông', () => {
  it('quá chu kỳ đặt lại thì vào luồng quá hạn; đặt hàng lại thì luồng tự kết thúc', async () => {
    const c = await ctx.request('/api/customers', { as: USERS.thao, body: { name: 'Đại lý cũ', phone_text: '0907000001', tier_id: 'tier-npp' } });
    const cid = c.body.data.id;
    await ctx.db.prepare("UPDATE tasks SET status = 'DONE' WHERE customer_id = ?").bind(cid).run();
    await ctx.db.prepare('UPDATE customers SET last_order_date = ?, reorder_cycle_days = 20 WHERE id = ?').bind(vnDateOffset(-25), cid).run();
    let today = await ctx.request('/api/kpp/today', { as: USERS.thao });
    expect(today.body.data).toHaveLength(1);
    expect(today.body.data[0]).toMatchObject({ kind: 'customer', target_id: cid, flow_name: 'Khách quá hạn đặt lại' });

    const done = await ctx.request(`/api/kpp/runs/${today.body.data[0].run_id}/done`, { as: USERS.thao, body: {} });
    expect(done.body.data.done_day).toBe(1);
    today = await ctx.request('/api/kpp/today', { as: USERS.thao });
    expect(today.body.data).toHaveLength(0);

    await ctx.db.prepare('UPDATE customers SET last_order_date = ? WHERE id = ?').bind(vnDate(), cid).run();
    await ctx.request('/api/kpp/today', { as: USERS.thao });
    const run = await ctx.request(`/api/kpp/customers/${cid}/run`, { as: USERS.thao });
    expect(run.body.data).toBeNull();
  });

  it('CEO sửa luồng ở Cài đặt; sale không sửa được', async () => {
    const body = {
      name: 'Luồng thử',
      apply_on: 'MANUAL',
      steps: [{ day: 1, job: 'Gọi', channel: 'Gọi điện' }],
      every_days: 1,
      every_job: 'Nhắn Zalo',
      until_days: 10,
      end_action: 'STOP',
    };
    expect((await ctx.request('/api/kpp/flows/new', { as: USERS.thao, method: 'PUT', body })).status).toBe(403);
    const r = await ctx.request('/api/kpp/flows/new', { as: USERS.ceo, method: 'PUT', body });
    expect(r.status).toBe(200);
    const bad = await ctx.request('/api/kpp/flows/new', { as: USERS.ceo, method: 'PUT', body: { ...body, steps: [] } });
    expect(bad.status).toBe(400);
    const list = await ctx.request('/api/kpp/flows', { as: USERS.thao });
    expect(list.body.data.map((f: { name: string }) => f.name)).toContain('Luồng thử');
  });
});

describe('Báo cáo Kênh phân phối: doanh số theo ngày kho xuất (chị Hoa 05/12)', () => {
  const addOrder = async (id: string, customer: string, day: string, amount: number, delivery = 'DA_GIAO') =>
    ctx.db
      .prepare(
        `INSERT INTO orders (id, order_no, customer_id, owner_id, order_date, subtotal, total_amount,
           approval_status, delivery_status, payment_status, accounting_status, created_at, updated_at)
         VALUES (?, ?, ?, 'user-thao', ?, ?, ?, 'APPROVED', ?, 'CHUA_THU', 'DA_XAC_NHAN', ?, ?)`,
      )
      .bind(id, 'DH-' + id, customer, day, amount, amount, delivery, day + 'T00:00:00.000Z', day + 'T00:00:00.000Z')
      .run();

  it('đơn chưa xuất không tính; so kỳ trước; khách cũ quay lại; chỉ tiêu chia theo số ngày', async () => {
    const to = vnDate();
    const from = vnDateOffset(-9);
    await addOrder('o1', 'cus-thao-1', vnDateOffset(-15), 1_000_000); // kỳ trước
    await addOrder('o2', 'cus-thao-2', vnDateOffset(-14), 2_000_000); // kỳ trước
    await addOrder('o3', 'cus-thao-1', vnDateOffset(-2), 3_000_000); // kỳ này, khách cũ quay lại
    await addOrder('o4', 'cus-thao-2', vnDateOffset(-1), 9_000_000, 'CHUA_XUAT'); // chưa xuất: không tính
    const put = await ctx.request('/api/kpp/targets', {
      as: USERS.ceo,
      method: 'PUT',
      body: { targets: { 'user-thao': 30_000_000 }, thresholds: { returning_pct: 70, appt_ontime_pct: 90, new_first_per_sale: 3, sku_per_order: 4, late_max_per_sale: 2, speed_days: 1, care_per_day: 5, quote_to_order_pct: 30, debt30_pct: 10 } },
    });
    expect(put.status).toBe(200);
    expect((await ctx.request('/api/kpp/targets', { as: USERS.thao, method: 'PUT', body: {} })).status).toBe(403);

    const r = await ctx.request(`/api/kpp/report?from=${from}&to=${to}&owner=user-thao`, { as: USERS.ceo });
    expect(r.status).toBe(200);
    const d = r.body.data;
    expect(d.revenue).toBe(3_000_000);
    expect(d.tiles.buyers).toBe(1);
    expect(d.tiles.prev_buyers).toBe(2);
    expect(d.rings.returning_pct).toBe(50);
    const days = new Date(Date.UTC(+to.slice(0, 4), +to.slice(5, 7), 0)).getUTCDate();
    expect(d.target).toBe(Math.round((30_000_000 * 10) / days));
    expect(d.metrics.find((m: { key: string }) => m.key === 'returning').ok).toBe(false);
    expect(d.drills.notReturned.map((x: { id: string }) => x.id)).toEqual(['cus-thao-2']);
    expect(d.weeks).toHaveLength(8);

    // Sale chỉ xem được số của mình, không có bảng so sánh nhân sự.
    const mine = await ctx.request(`/api/kpp/report?from=${from}&to=${to}&owner=user-huyen`, { as: USERS.thao });
    expect(mine.body.data.revenue).toBe(3_000_000);
    expect(mine.body.data.staff).toEqual([]);
    const all = await ctx.request(`/api/kpp/report?from=${from}&to=${to}`, { as: USERS.ceo });
    expect(all.body.data.staff.find((s: { id: string }) => s.id === 'user-thao').revenue).toBe(3_000_000);
  });

  it('Dashboard quản trị chọn kênh: Kênh OEM tách khỏi Kênh phân phối, sale có đủ 15 chỉ số KPI (chị Hoa 06/12)', async () => {
    const to = vnDate();
    const from = vnDateOffset(-9);
    // cus-thao-2 thành khách Kênh OEM: chỉ dùng giá riêng, không có cấp.
    await ctx.db.prepare("UPDATE customers SET price_mode = 'CUSTOM', tier_id = NULL WHERE id = 'cus-thao-2'").run();
    await addOrder('k1', 'cus-thao-1', vnDateOffset(-2), 3_000_000);
    await addOrder('k2', 'cus-thao-2', vnDateOffset(-1), 5_000_000);
    const get = async (ch: string) => (await ctx.request(`/api/kpp/report?from=${from}&to=${to}&channel=${ch}`, { as: USERS.ceo })).body.data;
    const pp = await get('pp');
    const oem = await get('oem');
    const all = await get('all');
    expect(pp.revenue).toBe(3_000_000);
    expect(oem.revenue).toBe(5_000_000);
    expect(all.revenue).toBe(8_000_000);
    expect(all.seg.kind).toBe('channel');
    expect(all.seg.rows.map((r: { name: string }) => r.name).sort()).toEqual(['Kênh OEM', 'Kênh phân phối']);
    expect(oem.seg.kind).toBe('customer');
    expect(oem.debt.total).toBe(5_000_000);
    const thao = all.staff.find((s: { id: string }) => s.id === 'user-thao');
    expect(thao.metrics).toHaveLength(15);
    expect(thao.rated_n).toBeGreaterThan(0);
    // Mặc định (không ghi kênh) vẫn là Kênh phân phối như trước.
    expect((await ctx.request(`/api/kpp/report?from=${from}&to=${to}`, { as: USERS.ceo })).body.data.revenue).toBe(3_000_000);
  });

  it('Dashboard quản trị thêm số từ bảng số cũ: tiền đã thu, khách phụ trách, việc quá hạn (chị Hoa duyệt bản mẫu 07/12)', async () => {
    const to = vnDate();
    const from = vnDateOffset(-9);
    await ctx.db.prepare("UPDATE customers SET price_mode = 'CUSTOM', tier_id = NULL WHERE id = 'cus-thao-2'").run();
    const pay = (id: string, customer: string, amount: number, status: string, day = vnDateOffset(-1)) =>
      ctx.db
        .prepare(
          `INSERT INTO payments (id, customer_id, amount, paid_at, accounting_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(id, customer, amount, day, status, day + 'T00:00:00.000Z', day + 'T00:00:00.000Z')
        .run();
    await pay('p1', 'cus-thao-1', 4_000_000, 'DA_XAC_NHAN');
    await pay('p2', 'cus-thao-1', 9_000_000, 'CHUA_XAC_NHAN'); // kế toán chưa xác nhận: không tính
    await pay('p3', 'cus-thao-1', 7_000_000, 'DA_XAC_NHAN', vnDateOffset(-40)); // ngoài kỳ
    await pay('p4', 'cus-thao-2', 6_000_000, 'DA_XAC_NHAN'); // khách Kênh OEM
    const task = (id: string, due: string) =>
      ctx.db
        .prepare(
          `INSERT INTO tasks (id, customer_id, assignee_id, type, title, due_at, status, created_at, updated_at)
           VALUES (?, 'cus-thao-1', 'user-thao', 'FOLLOW_UP', 'Gọi hỏi đơn', ?, 'OPEN', ?, ?)`,
        )
        .bind(id, due, due + 'T00:00:00.000Z', due + 'T00:00:00.000Z')
        .run();
    await task('t1', vnDateOffset(-3)); // quá hạn
    await task('t2', vnDateOffset(2)); // còn hạn
    const get = async (ch: string) => (await ctx.request(`/api/kpp/report?from=${from}&to=${to}&channel=${ch}`, { as: USERS.ceo })).body.data;
    const pp = await get('pp');
    const all = await get('all');
    expect(pp.collected).toBe(4_000_000);
    expect((await get('oem')).collected).toBe(6_000_000);
    expect(all.collected).toBe(10_000_000);
    const thao = all.staff.find((s: { id: string }) => s.id === 'user-thao');
    expect(thao.collected).toBe(10_000_000);
    expect(thao.open_tasks).toBe(2);
    expect(thao.overdue_tasks).toBe(1);
    const owned = await ctx.db.prepare("SELECT COUNT(*) AS n FROM customers WHERE owner_id = 'user-thao' AND deleted_at IS NULL").first<{ n: number }>();
    expect(thao.customers).toBe(owned?.n);
    expect(all.sales.length).toBeGreaterThan(0);
  });
});

describe('Khuyến mại Kênh phân phối (chị Hoa 06/12)', () => {
  const addOrder = async (id: string, customer: string, day: string, amount: number, code: string | null) =>
    ctx.db
      .prepare(
        `INSERT INTO orders (id, order_no, customer_id, owner_id, order_date, subtotal, total_amount,
           approval_status, delivery_status, payment_status, accounting_status, promotion_code, created_at, updated_at)
         VALUES (?, ?, ?, 'user-thao', ?, ?, ?, 'APPROVED', 'DA_GIAO', 'CHUA_THU', 'DA_XAC_NHAN', ?, ?, ?)`,
      )
      .bind(id, 'DH-' + id, customer, day, amount, amount, code, day + 'T00:00:00.000Z', day + 'T00:00:00.000Z')
      .run();

  it('tạo chương trình, gợi ý đúng cấp khách, đếm đơn + quà, so với kỳ trước cùng số ngày', async () => {
    const from = vnDateOffset(-4);
    const to = vnDateOffset(5);
    const body = {
      name: 'Mua 10 tặng 1',
      kind: 'GIFT',
      config: { buy_id: 'prod-full', buy_qty: 10, gift_id: 'prod-full', gift_qty: 1 },
      tier_ids: ['tier-dlc1'],
      valid_from: from,
      valid_to: to,
      per_customer_limit: 2,
    };
    expect((await ctx.request('/api/kpp/promotions', { as: USERS.thao, method: 'POST', body })).status).toBe(403);
    const c = await ctx.request('/api/kpp/promotions', { as: USERS.ceo, method: 'POST', body });
    expect(c.status).toBe(201);
    const id = c.body.data.id;

    // Khách cấp Đại lý cấp 1 được gợi ý, khách cấp NPP thì không.
    const f1 = await ctx.request(`/api/kpp/promotions/for-order?customer_id=cus-thao-1&date=${vnDate()}`, { as: USERS.thao });
    expect(f1.body.data.items.map((x: { id: string }) => x.id)).toEqual([id]);
    const f2 = await ctx.request(`/api/kpp/promotions/for-order?customer_id=cus-huyen-1&date=${vnDate()}`, { as: USERS.huyen });
    expect(f2.body.data.items).toEqual([]);

    await addOrder('p0', 'cus-thao-1', vnDateOffset(-7), 1_000_000, null); // kỳ trước (5 ngày trước khi chạy)
    await addOrder('p1', 'cus-thao-1', vnDateOffset(-2), 4_000_000, id);
    await addOrder('p2', 'cus-thao-1', vnDateOffset(-1), 2_000_000, id);
    await ctx.db
      .prepare(
        `INSERT INTO order_items (id, order_id, product_id, qty, base_price, applied_price, line_total, tier_id_snapshot, is_gift, gift_qty, created_at)
         VALUES ('pi1', 'p1', 'prod-full', 11, 50000, 50000, 500000, 'tier-dlc1', 0, 1, ?)`,
      )
      .bind(vnDate() + 'T00:00:00.000Z')
      .run();
    // Đã dùng 2 lần = hết lượt của khách này.
    const f3 = await ctx.request(`/api/kpp/promotions/for-order?customer_id=cus-thao-1&date=${vnDate()}`, { as: USERS.thao });
    expect(f3.body.data.items).toEqual([]);

    const l = await ctx.request('/api/kpp/promotions', { as: USERS.ceo });
    expect(l.status).toBe(200);
    const p = l.body.data.items[0];
    expect(p.state).toBe('RUN');
    expect(p.orders).toBe(2);
    expect(p.gift_qty).toBe(1);
    expect(p.gift_value).toBe(50000);
    expect(p.stats.revenue).toBe(6_000_000);
    expect(p.stats.prev_revenue).toBe(1_000_000);
    expect(p.stats.returning).toBe(100);
    expect(p.stats.aov).toBe(3_000_000);

    // Tắt thì không gợi ý nữa.
    expect((await ctx.request(`/api/kpp/promotions/${id}/toggle`, { as: USERS.ceo, method: 'POST', body: { active: false } })).status).toBe(200);
    const l2 = await ctx.request('/api/kpp/promotions', { as: USERS.ceo });
    expect(l2.body.data.items[0].state).toBe('OFF');
  });
});

describe('Danh sách chung hai kênh, tích chọn Kênh phân phối / Kênh OEM (chị Hoa 06/12)', () => {
  it('khách hàng, đơn, công nợ, hàng trả lọc đúng kênh; bỏ trống là cả hai kênh', async () => {
    // cus-thao-2 thành khách Kênh OEM: chỉ dùng bảng giá riêng, không có cấp.
    await ctx.db.prepare("UPDATE customers SET price_mode = 'CUSTOM', tier_id = NULL WHERE id = 'cus-thao-2'").run();
    const day = vnDateOffset(-1);
    for (const [id, cus] of [['c1', 'cus-thao-1'], ['c2', 'cus-thao-2']]) {
      await ctx.db
        .prepare(
          `INSERT INTO orders (id, order_no, customer_id, owner_id, order_date, subtotal, total_amount,
             approval_status, delivery_status, payment_status, accounting_status, need_date, created_at, updated_at)
           VALUES (?, ?, ?, 'user-thao', ?, 1000, 1000, 'APPROVED', 'CHUA_XUAT', 'CHUA_THU', 'CHUA_XAC_NHAN', ?, ?, ?)`,
        )
        .bind(id, 'DH-' + id, cus, day, day, day + 'T00:00:00.000Z', day + 'T00:00:00.000Z')
        .run();
    }
    const ids = async (url: string, key = 'id') =>
      ((await ctx.request(url, { as: USERS.ceo })).body.data as Array<Record<string, string>>).map((x) => x[key]);

    const kh = (ch: string) => ids(`/api/customers?page_size=200${ch}`);
    expect(await kh('&channel=oem')).toEqual(['cus-thao-2']);
    expect(await kh('&channel=pp')).not.toContain('cus-thao-2');
    expect(await kh('&channel=kpp')).not.toContain('cus-thao-2');
    expect(await kh('')).toEqual(expect.arrayContaining(['cus-thao-1', 'cus-thao-2']));

    expect(await ids('/api/orders?channel=oem')).toEqual(['c2']);
    expect(await ids('/api/orders?channel=pp')).toEqual(['c1']);
    expect((await ids('/api/orders')).sort()).toEqual(['c1', 'c2']);
    const oemOrder = (await ctx.request('/api/orders?channel=oem', { as: USERS.ceo })).body.data[0];
    expect(oemOrder).toMatchObject({ is_oem: 1, need_date: day });

    expect(await ids('/api/debts?channel=oem', 'customer_id')).toEqual(['cus-thao-2']);
    expect(await ids('/api/debts?channel=pp', 'customer_id')).not.toContain('cus-thao-2');
    expect((await ctx.request('/api/returns?channel=oem', { as: USERS.ceo })).status).toBe(200);
  });

  it('khách tiềm năng có kênh và bước Đã gửi mẫu cho cả hai kênh; khách OEM lên đơn thành khách bảng giá riêng', async () => {
    const pp = await addLead(USERS.thao, { name: 'Đại lý tiềm năng', phone_text: '0907000001' });
    const oem = await addLead(USERS.thao, { name: 'Xưởng đặt OEM', phone_text: '0907000002', channel: 'oem' });
    const list = async (ch: string) =>
      ((await ctx.request(`/api/kpp/leads?channel=${ch}`, { as: USERS.thao })).body.data as Array<{ id: string; channel: string }>).map((l) => l.id);
    expect(await list('oem')).toEqual([oem.id]);
    expect(await list('pp')).toEqual([pp.id]);

    for (const id of [pp.id, oem.id]) {
      const s = await ctx.request('/api/kpp/leads/' + id, { as: USERS.thao, method: 'PATCH', body: { stage: 'SAMPLED' } });
      expect(s.status).toBe(200);
    }
    const board = await ctx.request('/api/kpp/board?channel=oem', { as: USERS.thao });
    expect(board.body.data.SAMPLED.map((x: { id: string }) => x.id)).toEqual([oem.id]);

    const cv = await ctx.request(`/api/kpp/leads/${oem.id}/convert`, { as: USERS.thao, body: {} });
    expect(cv.status).toBe(200);
    const cust = await ctx.request('/api/customers/' + cv.body.data.customer_id, { as: USERS.thao });
    expect(cust.body.data).toMatchObject({ price_mode: 'CUSTOM', tier_id: null });
    // Khách tiềm năng Kênh phân phối vẫn phải chọn cấp giá.
    expect((await ctx.request(`/api/kpp/leads/${pp.id}/convert`, { as: USERS.thao, body: {} })).status).toBe(400);
  });
});

describe('Đợt 3: khuyến mại, mục tiêu, luồng chăm mỗi kênh riêng (chị Hoa duyệt bản mẫu 06/12)', () => {
  it('chương trình thuộc đúng một kênh: khách OEM chỉ thấy chương trình Kênh OEM, khách phân phối chỉ thấy Kênh phân phối', async () => {
    await ctx.db.prepare("UPDATE customers SET price_mode = 'CUSTOM', tier_id = NULL WHERE id = 'cus-thao-2'").run();
    const base = { kind: 'ORDER_VALUE', config: { min_amount: 1_000_000, off_amount: 50_000 }, valid_from: vnDateOffset(-1), valid_to: vnDateOffset(5) };
    const pp = (await ctx.request('/api/kpp/promotions', { as: USERS.ceo, method: 'POST', body: { ...base, name: 'Phân phối', channel: 'pp' } })).body.data.id;
    const oemAll = (await ctx.request('/api/kpp/promotions', { as: USERS.ceo, method: 'POST', body: { ...base, name: 'OEM mọi khách', channel: 'oem' } })).body.data.id;
    const oemOther = (
      await ctx.request('/api/kpp/promotions', { as: USERS.ceo, method: 'POST', body: { ...base, name: 'OEM khách khác', channel: 'oem', customer_ids: ['cus-khac'] } })
    ).body.data.id;
    const ids = async (cus: string) =>
      (await ctx.request(`/api/kpp/promotions/for-order?customer_id=${cus}&date=${vnDate()}`, { as: USERS.thao })).body.data.items.map((x: { id: string }) => x.id).sort();
    expect(await ids('cus-thao-1')).toEqual([pp]);
    expect(await ids('cus-thao-2')).toEqual([oemAll]);
    const list = (await ctx.request('/api/kpp/promotions', { as: USERS.ceo })).body.data.items;
    expect(list.find((x: { id: string }) => x.id === oemOther)).toMatchObject({ channel: 'oem', customer_ids: ['cus-khac'], tier_ids: [] });
    expect(list.find((x: { id: string }) => x.id === pp).channel).toBe('pp');
  });

  it('mục tiêu mỗi kênh riêng; xem Tất cả thì cộng hai kênh', async () => {
    const th = { returning_pct: 70, appt_ontime_pct: 90, new_first_per_sale: 3, sku_per_order: 4, late_max_per_sale: 2, speed_days: 1, care_per_day: 5, quote_to_order_pct: 30, debt30_pct: 10 };
    await ctx.request('/api/kpp/targets', { as: USERS.ceo, method: 'PUT', body: { targets: { 'user-thao': 30_000_000 }, thresholds: th } });
    const o = await ctx.request('/api/kpp/targets', { as: USERS.ceo, method: 'PUT', body: { channel: 'oem', targets: { 'user-thao': 50_000_000 }, thresholds: { ...th, care_per_day: 3 } } });
    expect(o.body.data.targets['user-thao']).toBe(50_000_000);
    expect((await ctx.request('/api/kpp/targets', { as: USERS.ceo })).body.data.targets['user-thao']).toBe(30_000_000);
    expect((await ctx.request('/api/kpp/targets?channel=oem', { as: USERS.ceo })).body.data.thresholds.care_per_day).toBe(3);
    const rep = async (ch: string) => (await ctx.request(`/api/kpp/report?from=${vnDateOffset(-5)}&to=${vnDate()}&channel=${ch}&owner=user-thao`, { as: USERS.ceo })).body.data;
    expect((await rep('pp')).month_target).toBe(30_000_000);
    expect((await rep('oem')).month_target).toBe(50_000_000);
    expect((await rep('all')).month_target).toBe(80_000_000);
  });

  it('khách tiềm năng Kênh OEM vào luồng chăm của Kênh OEM; danh sách luồng lọc theo kênh', async () => {
    const oemFlows = (await ctx.request('/api/kpp/flows?channel=oem', { as: USERS.ceo })).body.data;
    expect(oemFlows.map((f: { id: string }) => f.id)).toContain('oem_moi');
    expect(oemFlows.every((f: { sales_channel: string }) => f.sales_channel === 'oem')).toBe(true);
    const r = await ctx.request('/api/kpp/leads', { as: USERS.thao, body: { name: 'Xưởng gia công A', phone_text: '0903000001', channel: 'oem' } });
    expect(r.status).toBe(201);
    const today = (await ctx.request('/api/kpp/today', { as: USERS.thao })).body.data;
    expect(today[0]).toMatchObject({ kind: 'lead', source: 'flow', apply_on: 'LEAD_ASSIGNED', flow_name: 'Khách tiềm năng OEM mới' });
    // Ngưỡng ngủ đông Kênh OEM lưu riêng.
    await ctx.request('/api/kpp/settings', { as: USERS.ceo, method: 'PUT', body: { channel: 'oem', dormant_days: 150 } });
    const s = (await ctx.request('/api/kpp/settings', { as: USERS.ceo })).body.data;
    expect(s.dormant_days_oem).toBe(150);
    expect(s.dormant_days).toBe(90);
  });
});
