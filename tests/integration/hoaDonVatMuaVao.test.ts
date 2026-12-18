/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Hóa đơn VAT mua vào (chị Hoa duyệt 18/12/2026): chỉ ghi phần thuế, cộng công nợ phải trả nhà cung cấp, không gắn phiếu nhập. */
let ctx: TestContext;
beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
});

describe('POST /api/hub/kho/mh/invoices/vat-only', () => {
  it('cộng đúng tiền thuế 8% vào công nợ nhà cung cấp, không có tiền hàng, có trong danh sách tháng', async () => {
    const sup = await ctx.request('/api/hub/kho/mh/suppliers', { as: USERS.ceo, body: { name: 'In bao bì thử' } });
    expect(sup.status).toBe(200);
    const sid = sup.body.data.id;
    const bad = await ctx.request('/api/hub/kho/mh/invoices/vat-only', { as: USERS.ceo, body: { supplier_id: sid, invoice_date: '2026-11-28', vat_base: 600000 } });
    expect(bad.status).toBe(400);
    const r = await ctx.request('/api/hub/kho/mh/invoices/vat-only', { as: USERS.ceo, body: { supplier_id: sid, invoice_date: '2026-11-28', invoice_no: '0001907', vat_base: 600000, note: '2.000 tem' } });
    expect(r.status).toBe(200);
    expect(r.body.data.vat).toBe(48000);
    const debts = (await ctx.request('/api/hub/kho/mh/debts', { as: USERS.ceo })).body.data;
    expect(debts.find((d: any) => d.id === sid).balance).toBe(48000);
    const list = (await ctx.request('/api/hub/kho/mh/vat-invoices?month=2026-11', { as: USERS.ceo })).body.data;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ invoice_no: '0001907', vat_base: 600000, vat_rate: 8, vat_amount: 48000, misa_ok: 0 });
    const inv = await ctx.db.prepare('SELECT goods_amount, total, receipt_ids FROM po_invoices WHERE id = ?').bind(r.body.data.id).first<any>();
    expect(inv).toEqual({ goods_amount: 0, total: 48000, receipt_ids: '[]' });
    expect((await ctx.request(`/api/hub/kho/mh/invoices/${r.body.data.id}/misa`, { as: USERS.ceo, body: { ok: true } })).status).toBe(200);
    // Sửa ngày sang tháng 10 và tiền thuế: công nợ tính lại, hóa đơn chuyển sang danh sách tháng 10.
    const e = await ctx.request(`/api/hub/kho/mh/invoices/${r.body.data.id}/vat-edit`, { as: USERS.ceo, body: { invoice_date: '2026-10-02', invoice_no: '146', vat_base: 32368000, vat_rate: 8 } });
    expect(e.status).toBe(200);
    expect(e.body.data.vat).toBe(2589440);
    expect((await ctx.request('/api/hub/kho/mh/debts', { as: USERS.ceo })).body.data.find((d: any) => d.id === sid).balance).toBe(2589440);
    expect((await ctx.request('/api/hub/kho/mh/vat-invoices?month=2026-11', { as: USERS.ceo })).body.data).toHaveLength(0);
    expect((await ctx.request('/api/hub/kho/mh/vat-invoices?month=2026-10', { as: USERS.ceo })).body.data[0].invoice_no).toBe('146');
    expect((await ctx.request(`/api/hub/kho/mh/invoices/${r.body.data.id}/cancel`, { as: USERS.ceo, body: {} })).status).toBe(200);
    expect((await ctx.request('/api/hub/kho/mh/debts', { as: USERS.ceo })).body.data.find((d: any) => d.id === sid).balance).toBe(0);
  });
});
