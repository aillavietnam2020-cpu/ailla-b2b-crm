import { diffTargets } from '../../src/server/services/tiktokAdsData';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toTx, callTool, parseToolResponse, pkceChallenge, READ_TOOLS, toRow, type ReadTool } from '../../src/server/services/tiktokAds';

const rpc = (data: unknown, code = 0) => JSON.stringify({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: JSON.stringify({ code, message: code ? 'loi' : 'OK', data }) }] } });

afterEach(() => vi.unstubAllGlobals());

describe('TikTok Ads chỉ đọc', () => {
  it('danh sách tool chỉ gồm tool đọc', () => {
    for (const t of READ_TOOLS) expect(t).toMatch(/_get$/);
  });

  it('tool ngoài danh sách bị chặn trước khi gọi mạng', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    for (const bad of ['campaign_create', 'campaign_status_update', 'ad_update', 'gmv_max_campaign_update']) {
      await expect(callTool('x', bad as ReadTool, {})).rejects.toThrow('Không được phép');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('đọc được câu trả lời JSON thường và dạng sự kiện', () => {
    expect(parseToolResponse(rpc({ a: 1 }))).toEqual({ a: 1 });
    expect(parseToolResponse(`event: message\ndata: ${rpc({ a: 2 })}\n\n`)).toEqual({ a: 2 });
    expect(() => parseToolResponse(rpc({}, 40001))).toThrow('loi');
    expect(() => parseToolResponse('{"error":{"message":"het quyen"}}')).toThrow('het quyen');
  });

  it('PKCE S256 đúng ví dụ trong chuẩn RFC 7636', async () => {
    expect(await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('đổi dòng báo cáo quảng cáo thường và GMV Max', () => {
    const ads = toRow(
      { dimensions: { campaign_id: '9', stat_time_day: '2026-12-06 00:00:00' }, metrics: { campaign_name: 'A', spend: '100000', impressions: '50', clicks: '4', onsite_shopping: '2', total_onsite_shopping_value: '300000' } },
      'adv', 'ads', 'campaign',
    );
    expect(ads).toMatchObject({ day: '2026-12-06', item_key: '9', name: 'A', spend: 100000, orders: 2, revenue: 300000 });
    const gmv = toRow(
      { dimensions: { campaign_id: '9', item_group_id: 'g', item_id: 'v', stat_time_day: '2026-12-06' }, metrics: { cost: '5', orders: '1', gross_revenue: '20', product_impressions: '7', product_clicks: '1' } },
      'adv', 'gmvmax', 'video',
    );
    expect(gmv).toMatchObject({ item_key: '9:g:v', spend: 5, orders: 1, revenue: 20, impressions: 7, clicks: 1 });
    expect(toRow({ dimensions: { campaign_id: '9', stat_time_day: '2026-12-06' }, metrics: { spend: '0' } }, 'adv', 'ads', 'campaign')).toBeNull();
  });

  it('bị từ chối vì hỏi dồn thì chờ rồi hỏi lại; lỗi khác báo ngay', async () => {
    const reply = (code: number, message: string) => new Response(JSON.stringify({ result: { content: [{ type: 'text', text: JSON.stringify({ code, message, data: { ok: 1 } }) }] } }));
    let n = 0;
    vi.stubGlobal('fetch', async () => (++n < 3 ? reply(40100, 'reaches the QPS limit 50, current QPS is 51.') : reply(0, 'OK')));
    expect(await callTool('t', 'bc_get', {}, 1)).toEqual({ ok: 1 });
    expect(n).toBe(3);
    n = 0;
    vi.stubGlobal('fetch', async () => (++n, reply(40105, 'token sai')));
    await expect(callTool('t', 'bc_get', {}, 1)).rejects.toThrow('token sai');
    expect(n).toBe(1);
    vi.unstubAllGlobals();
  });

  it('đọc giao dịch; thiếu giờ hoặc số tiền thì bỏ', () => {
    expect(toTx({ transaction_id: 'T1', create_time: '2026-12-03 10:00:00', account_id: 9, account_name: 'A', transaction_type: 'ADD_BALANCE', amount: '500000', currency: 'VND' }, 'ADVERTISER')).toMatchObject({ id: 'T1', acc: '9', amount: 500000, type: 'ADD_BALANCE' });
    expect(toTx({ amount: 1 }, 'BC')).toBeNull();
  });
});

describe('lịch sử đổi mục tiêu', () => {
  const t = { gid: '1', name: 'Tinh dầu', link: '', floor: 2, expect: 0, budget: 0, cpo: 0 };
  it('ghi đúng mục đã đổi, số cũ và số mới', () => {
    expect(diffTargets([t], [{ ...t, floor: 2.5 }], 'x')).toEqual([{ at: 'x', gid: '1', name: 'Tinh dầu', f: 'floor', from: 2, to: 2.5 }]);
    expect(diffTargets([t], [t], 'x')).toEqual([]);
  });
  it('xóa hết dòng vẫn ghi lại số cũ', () => {
    expect(diffTargets([t], [], 'x').map((l) => [l.f, l.from, l.to])).toEqual([['floor', 2, 0], ['name', 'Tinh dầu', '']]);
  });
});
