import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Nợ đầu kỳ của khách gia công / khách mới (chị Hoa 18/11/2026): kế toán, CEO nhập theo sổ MISA, có nhật ký. */
let ctx: TestContext;

beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
});

describe('PUT /api/customers/:id/opening-debt', () => {
  it('CEO nhập nợ đầu kỳ: công nợ chính thức cộng thêm đúng số đó, có nhật ký trước/sau', async () => {
    const before = await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo });
    const r = await ctx.request('/api/customers/cus-thao-1/opening-debt', {
      as: USERS.ceo,
      method: 'PUT',
      body: { amount: 155295438, note: 'Số dư đầu kỳ MISA tháng 10/2026' },
    });
    expect(r.status).toBe(200);
    const after = await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo });
    expect(after.body.data.debt.opening_debt).toBe(155295438);
    expect(after.body.data.debt.official_debt - before.body.data.debt.official_debt).toBe(155295438 - before.body.data.debt.opening_debt);
    const log = await ctx.db
      .prepare("SELECT reason, after_json FROM audit_logs WHERE action = 'CUSTOMER_OPENING_DEBT_SET' AND entity_id = 'cus-thao-1'")
      .first<{ reason: string; after_json: string }>();
    expect(log?.reason).toBe('Số dư đầu kỳ MISA tháng 10/2026');
    expect(JSON.parse(log!.after_json)).toEqual({ opening_debt: 155295438 });
  });

  it('bắt buộc ghi nguồn số; sale không có quyền kế toán thì bị chặn', async () => {
    const noNote = await ctx.request('/api/customers/cus-thao-1/opening-debt', { as: USERS.ceo, method: 'PUT', body: { amount: 1000 } });
    expect(noNote.status).toBe(400);
    const sale = await ctx.request('/api/customers/cus-thao-1/opening-debt', {
      as: USERS.thao,
      method: 'PUT',
      body: { amount: 1000, note: 'thử quyền sale' },
    });
    expect(sale.status).toBe(403);
  });
});

describe('Thu nhập khác của khách (VAT khách lấy hóa đơn...)', () => {
  it('cộng vào công nợ, có trong sổ chi tiết, không tính doanh thu; xóa phải có lý do và trừ lại', async () => {
    const before = (await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo })).body.data;
    const noDesc = await ctx.request('/api/customers/cus-thao-1/other-charges', {
      as: USERS.ceo,
      body: { charge_date: '2026-10-25', amount: 13600000, description: '' },
    });
    expect(noDesc.status).toBe(400);
    const add = await ctx.request('/api/customers/cus-thao-1/other-charges', {
      as: USERS.ceo,
      body: { charge_date: '2026-10-25', amount: 13600000, description: 'Tiền thuế VAT hóa đơn số 94 ngày 18/10/2026', doc_no: 'NVK1728' },
    });
    expect(add.status).toBe(200);
    expect(add.body.data.voucher_no).toBe('PPT2610-001');
    const add2 = await ctx.request('/api/customers/cus-thao-1/other-charges', {
      as: USERS.ceo,
      body: { charge_date: '2026-10-28', amount: 500000, description: 'Phí in tem riêng theo yêu cầu' },
    });
    expect(add2.body.data.voucher_no).toBe('PPT2610-002');
    const all = (await ctx.request('/api/customers/receivables/list', { as: USERS.ceo })).body.data;
    expect(all.map((x: { voucher_no: string }) => x.voucher_no)).toEqual(['PPT2610-002', 'PPT2610-001']);
    await ctx.request(`/api/customers/cus-thao-1/other-charges/${add2.body.data.id}/delete`, { as: USERS.ceo, body: { reason: 'Thử xóa phiếu' } });
    const after = (await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo })).body.data;
    expect(after.debt.official_debt - before.debt.official_debt).toBe(13600000);
    expect(after.debt.other_charges).toBe(13600000);
    // Tuổi nợ: phần nợ chia vào các chứng từ mới nhất (gồm phiếu phải thu), cộng phần nợ đầu kỳ còn lại = công nợ chính thức.
    const aging = (await ctx.request('/api/debts/aging', { as: USERS.ceo })).body.data;
    const ar = aging.rows.find((r: { customer_id: string }) => r.customer_id === 'cus-thao-1');
    expect(ar.open_docs.reduce((t: number, d: { left: number }) => t + d.left, 0) + ar.old).toBe(ar.official_debt);
    expect(ar.open_docs.some((d: { kind: string; ref: string }) => d.kind === 'PPT' && d.ref === 'PPT2610-001')).toBe(true);
    const list = (await ctx.request('/api/customers?page_size=200', { as: USERS.ceo })).body.data.find((c: { id: string }) => c.id === 'cus-thao-1');
    const listBefore = before.debt.posted_charges;
    expect(list.revenue_total).toBe(listBefore);
    expect(list.other_charges).toBe(13600000);
    const sale = await ctx.request('/api/customers/cus-thao-1/other-charges', {
      as: USERS.thao,
      body: { charge_date: '2026-10-25', amount: 1000, description: 'thử quyền sale' },
    });
    expect(sale.status).toBe(403);
    const rows = (await ctx.request('/api/customers/cus-thao-1/other-charges', { as: USERS.ceo })).body.data;
    expect(rows).toHaveLength(1);
    const del0 = await ctx.request(`/api/customers/cus-thao-1/other-charges/${rows[0].id}/delete`, { as: USERS.ceo, body: {} });
    expect(del0.status).toBe(400);
    const del = await ctx.request(`/api/customers/cus-thao-1/other-charges/${rows[0].id}/delete`, { as: USERS.ceo, body: { reason: 'Ghi nhầm khách' } });
    expect(del.status).toBe(200);
    const end = (await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo })).body.data;
    expect(end.debt.official_debt).toBe(before.debt.official_debt);
  });
});

describe('Hóa đơn VAT bán ra (18/12/2026): chỉ ghi phần thuế', () => {
  it('tính thuế 8% trên tiền hàng ghi trên hóa đơn, cộng công nợ, không tính doanh thu, có trong danh sách tháng', async () => {
    const before = (await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo })).body.data;
    const noNo = await ctx.request('/api/customers/cus-thao-1/other-charges', { as: USERS.ceo, body: { kind: 'VAT', charge_date: '2026-11-05', vat_base: 5000000 } });
    expect(noNo.status).toBe(400);
    const add = await ctx.request('/api/customers/cus-thao-1/other-charges', {
      as: USERS.ceo,
      body: { kind: 'VAT', charge_date: '2026-11-05', doc_no: '0000215', vat_base: 5000000, amount: 999 },
    });
    expect(add.status).toBe(200);
    const after = (await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo })).body.data;
    expect(after.debt.official_debt - before.debt.official_debt).toBe(400000);
    const list = (await ctx.request('/api/customers/vat/list?month=2026-11', { as: USERS.ceo })).body.data;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ doc_no: '0000215', vat_base: 5000000, vat_rate: 8, amount: 400000, misa_ok: 0 });
    const m = await ctx.request(`/api/customers/cus-thao-1/other-charges/${add.body.data.id}/misa`, { as: USERS.ceo, body: { ok: true } });
    expect(m.status).toBe(200);
    expect((await ctx.request('/api/customers/vat/list?month=2026-11', { as: USERS.ceo })).body.data[0].misa_ok).toBe(1);
    const e = await ctx.request(`/api/customers/cus-thao-1/other-charges/${add.body.data.id}/edit`, { as: USERS.ceo, body: { charge_date: '2026-10-02', doc_no: '0000216', vat_base: 10000000, vat_rate: 8 } });
    expect(e.status).toBe(200);
    const after2 = (await ctx.request('/api/customers/cus-thao-1', { as: USERS.ceo })).body.data;
    expect(after2.debt.official_debt - before.debt.official_debt).toBe(800000);
    expect((await ctx.request('/api/customers/vat/list?month=2026-10', { as: USERS.ceo })).body.data[0]).toMatchObject({ doc_no: '0000216', amount: 800000 });
    // Thuế VAT bán ra vào doanh thu kênh theo tháng hóa đơn (chị Hoa 18/12/2026).
    const pl = (await ctx.request('/api/dashboards/b2b-sku?from=2026-10-01&to=2026-10-31', { as: USERS.ceo })).body.data;
    expect(pl.vat.reduce((t: number, x: { amount: number }) => t + x.amount, 0)).toBe(800000);
  });
});
