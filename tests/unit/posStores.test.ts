import { describe, expect, it } from 'vitest';
import { storeAccounts } from '../../src/server/services/posStores';
import { checkShops, type BcShop } from '../../src/server/services/bcFiles';

/** Nối nguồn đơn Pancake cho từng shop (chị Hoa 10/12/2026). */
describe('nguồn đơn Pancake từng shop', () => {
  it('đọc ra các shop có đơn trong cửa hàng, đếm đơn theo mã shop', async () => {
    const data = [
      { id: 1, account: '1229028516' },
      { id: 2, account: '1026269', page: { name: 'Ailla Việt Nam' } },
      { id: 3, account: '1026269' },
    ];
    const fetchFn = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ total_pages: 1, data }) });
    const A = await storeAccounts(fetchFn, '430024955', 'k');
    expect(A).toEqual([
      { acc: '1026269', name: 'Ailla Việt Nam', orders: 2 },
      { acc: '1229028516', name: '', orders: 1 },
    ]);
  });

  it('Pancake báo lỗi thì báo kiểm lại mã', async () => {
    const fetchFn = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: false }) });
    await expect(storeAccounts(fetchFn, '1', 'k')).rejects.toThrow(/mã API/);
  });

  it('sửa shop ở Quản lý shop không làm mất nguồn đơn đã nối', () => {
    const cur: BcShop[] = [
      { id: 'a1', kenh: 'tts', ten: 'A', ma: '', tu: '', on: true, thumuc: 'TikTok A', agent: false, pos: { store: '123', acc: '9' } },
    ];
    const out = checkShops(cur, [{ id: 'a1', kenh: 'tts', ten: 'A mới', pos: null }]);
    expect(out[0].pos).toEqual({ store: '123', acc: '9' });
    const add = checkShops(cur, [...cur, { id: 'b2', kenh: 'tts', ten: 'B', pos: { store: '5', acc: '' } }]);
    expect(add[1].pos).toBeNull();
  });
});
