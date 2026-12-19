import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';
import { aiMask, aiSensitive, responseStats } from '@shared/zalo';
import { zaloWaitBell } from '@server/routes/zaloInsight';

/** Zalo trong CRM, đợt 2 (27/11): chat đầy đủ, AI soạn nháp, đo sale. */
let ctx: TestContext;
let nick = '';
let conv = '';
beforeEach(async () => {
  // Tin trong bài ghi ngày 27/11: cho đồng hồ đứng ở 9h sáng 27/11 (giờ VN), để bài không hỏng khi chạy ngày sau (quá hạn 7 ngày) hay buổi tối.
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-11-27T02:00:00Z') });
  ctx = createTestContext();
  ctx.env.AGENT_RELAY_KEY = 'khoa-thu';
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
  await ctx.db.prepare("UPDATE customers SET phone_normalized = '0912345678' WHERE id = 'cus-thao-1'").run();
  const r = await ctx.request('/api/zalo/nicks', { as: USERS.ceo, body: { name: 'Zalo Sale 1', owner_id: 'user-thao' } });
  nick = r.body.data.id;
  // Bài thử không phụ thuộc giờ chạy: mở AI cả ngày, không hết hạn, không chờ. Phải cài TRƯỚC tin đầu tiên,
  // vì tin khách tới mới xếp lệnh nhờ agent theo khung giờ (chạy sau 21h từng làm hỏng 3 bài, chặn deploy của chat khác).
  await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { hour_start: 0, hour_end: 24, ttl_min: 10080, min_gap_sec: 0, skip_staff_min: 0 } });
  await relay('/state', { nick_id: nick, status: 'ON' });
  await relay('/events', { nick_id: nick, events: [msg()] });
  conv = (await ctx.request('/api/zalo/convs', { as: USERS.thao })).body.data[0].id;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/* eslint-disable @typescript-eslint/no-explicit-any */
const relay = async (path: string, body?: unknown): Promise<{ status: number; body: any; raw: Response }> => {
  const r = await ctx.app.fetch(
    new Request(`http://localhost/api/zalo-nick-relay${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'X-Relay-Key': 'khoa-thu', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    ctx.env,
    { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
  );
  const ct = r.headers.get('content-type') ?? '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : null, raw: r };
};
/* eslint-enable @typescript-eslint/no-explicit-any */
const msg = (over: Record<string, unknown> = {}) => ({
  type: 'msg',
  thread_id: 'u-khach',
  thread_name: 'Anh Minh',
  peer_phone: '0912345678',
  msg_id: 'm1',
  cli_msg_id: 'c1',
  from_me: false,
  sender_uid: 'u-khach',
  sender_name: 'Anh Minh',
  kind: 'text',
  text: 'Nước giặt 3.6kg giá sao em?',
  raw: JSON.stringify({ msgType: 'webchat', content: 'Nước giặt 3.6kg giá sao em?', ts: '1' }),
  at: Date.parse('2026-11-27T01:10:00Z'),
  ...over,
});
const firstRow = async (id = 'm1') => (await ctx.db.prepare('SELECT id FROM zalo_msgs WHERE msg_id = ?').bind(id).first<{ id: string }>())!.id;
const takeCmds = async () => ((await relay('/poll')).body.data.cmds as Array<{ id: string; kind: string; payload: string; thread_id: string }>).filter((x) => x.kind !== 'AGENT');

describe('tính toán đợt 2', () => {
  it('che số điện thoại / số tài khoản trước khi gửi AI', () => {
    expect(aiMask('gọi 0912 345 678 hoặc +84912345678, STK 1903456789012, giá 95.000')).toBe('gọi [SĐT] hoặc [SĐT], STK [số], giá 95.000');
  });
  it('từ nhạy cảm (bỏ dấu khi so), "kiện hàng" không tính', () => {
    expect(aiSensitive('em muốn HOAN TIEN')).toBe('hoàn tiền');
    expect(aiSensitive('giao 2 kiện hàng nhé')).toBeNull();
  });
  it('thời gian trả lời tính từ tin khách đầu tiên chưa trả lời', () => {
    const t = (m: number) => new Date(Date.UTC(2026, 10, 27, 1, m)).toISOString();
    const s = responseStats([
      { conv_id: 'a', from_me: 0, at: t(0), owner_id: 'u1' },
      { conv_id: 'a', from_me: 0, at: t(5), owner_id: 'u1' },
      { conv_id: 'a', from_me: 1, at: t(10), owner_id: 'u1' },
      { conv_id: 'b', from_me: 0, at: t(0), owner_id: 'u1' },
      { conv_id: 'b', from_me: 1, at: t(90), owner_id: 'u1' },
    ]);
    expect(s.u1!.replies).toBe(2);
    expect(s.u1!.medianMin).toBe(50);
    expect(s.u1!.within15).toBe(50);
    expect(s.u1!.over60).toBe(1);
  });
});

describe('chat đầy đủ', () => {
  it('trả lời trích dẫn: lệnh mang dữ liệu tin gốc, tin gửi xong hiện khối trích dẫn', async () => {
    const id = await firstRow();
    const s = await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { text: 'Dạ 95k ạ', quote_id: id } });
    expect(s.status).toBe(200);
    const cmd = (await takeCmds())[0]!;
    const pl = JSON.parse(cmd.payload);
    expect(pl.quote.msg_id).toBe('m1');
    expect(JSON.parse(pl.quote.raw).msgType).toBe('webchat');
    await relay(`/cmd/${cmd.id}/done`, { ok: true, msg_id: 'm2', cli_msg_id: 'c2' });
    const d = await ctx.request(`/api/zalo/convs/${conv}`, { as: USERS.thao });
    expect(d.body.data.msgs[1].quote_text).toBe('Nước giặt 3.6kg giá sao em?');
  });

  it('gửi ảnh: tải lên, máy Zalo lấy tệp, gửi xong xóa nội dung tệp', async () => {
    const up = await ctx.request('/api/zalo/files', { as: USERS.thao, body: { nick_id: nick, name: 'bao-gia.png', mime: 'image/png', b64: btoa('PNGDATA') } });
    expect(up.status).toBe(200);
    expect((await ctx.request('/api/zalo/files', { as: USERS.huyen, body: { nick_id: nick, name: 'x', b64: btoa('x') } })).status).toBe(403);
    await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { text: '', file_id: up.body.data.id } });
    const cmd = (await takeCmds())[0]!;
    const f = await relay(`/file/${JSON.parse(cmd.payload).file.id}`);
    expect(f.status).toBe(200);
    expect(await f.raw.text()).toBe('PNGDATA');
    await relay(`/cmd/${cmd.id}/done`, { ok: true, msg_id: 'm3' });
    expect((await relay(`/file/${JSON.parse(cmd.payload).file.id}`)).status).toBe(404);
    const d = await ctx.request(`/api/zalo/convs/${conv}`, { as: USERS.thao });
    expect(d.body.data.msgs[1].kind).toBe('image');
  });

  it('thu hồi tin mình gửi, thả cảm xúc, ẩn phía mình (Lead vẫn thấy)', async () => {
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'm5', cli_msg_id: 'c5', from_me: true, text: 'nhầm giá' })] });
    const mine = await firstRow('m5');
    expect((await ctx.request(`/api/zalo/msgs/${await firstRow()}/undo`, { as: USERS.thao, body: {} })).status).toBe(400); // tin khách
    expect((await ctx.request(`/api/zalo/msgs/${mine}/undo`, { as: USERS.thao, body: {} })).status).toBe(200);
    expect((await ctx.request(`/api/zalo/msgs/${await firstRow()}/react`, { as: USERS.thao, body: { icon: '/-heart' } })).status).toBe(200);
    for (const c of await takeCmds()) await relay(`/cmd/${c.id}/done`, { ok: true });
    // khách thả cảm xúc vào tin mình
    await relay('/events', { nick_id: nick, events: [{ type: 'react', thread_id: 'u-khach', msg_id: 'm5', uid: 'u-khach', name: 'Anh Minh', icon: '/-strong' }] });
    const d = await ctx.request(`/api/zalo/convs/${conv}`, { as: USERS.thao });
    const byId = Object.fromEntries(d.body.data.msgs.map((m: { id: string }) => [m.id, m]));
    expect(byId[mine].recalled).toBe(true);
    expect(byId[mine].reacts[0].icon).toBe('/-strong');
    expect(byId[await firstRow()].reacts[0]).toMatchObject({ icon: '/-heart', from_me: 1 });
    await ctx.request(`/api/zalo/msgs/${mine}/hide`, { as: USERS.thao, body: {} });
    expect((await ctx.request(`/api/zalo/convs/${conv}`, { as: USERS.thao })).body.data.msgs).toHaveLength(1);
    expect((await ctx.request(`/api/zalo/convs/${conv}`, { as: USERS.ceo })).body.data.msgs).toHaveLength(2);
  });

  it('chuyển tiếp sang hội thoại khác; ghim lên đầu', async () => {
    await relay('/events', { nick_id: nick, events: [msg({ thread_id: 'u-2', thread_name: 'Chị Hà', peer_phone: '', msg_id: 'n1', at: Date.parse('2026-11-27T02:00:00Z') })] });
    const list = (await ctx.request('/api/zalo/convs', { as: USERS.thao })).body.data;
    const other = list.find((x: { id: string }) => x.id !== conv).id;
    const f = await ctx.request(`/api/zalo/msgs/${await firstRow()}/forward`, { as: USERS.thao, body: { conv_ids: [other] } });
    expect(f.body.data.ids).toHaveLength(1);
    const cmd = (await takeCmds())[0]!;
    expect(cmd.thread_id).toBe('u-2');
    await ctx.request(`/api/zalo/convs/${conv}/pin`, { as: USERS.thao, body: { on: true } });
    expect((await ctx.request('/api/zalo/convs', { as: USERS.thao })).body.data[0].id).toBe(conv);
  });

  it('kết bạn: người bấm gửi lời mời; lời mời đến thì Đồng ý; danh bạ, nhóm, tin cũ, đang gõ', async () => {
    expect((await ctx.request(`/api/zalo/convs/${conv}/friend`, { as: USERS.thao, body: {} })).status).toBe(200);
    await relay('/events', {
      nick_id: nick,
      events: [
        { type: 'fr_req', thread_id: 'u-moi', name: 'Đại lý Mới', text: 'Kết bạn với em nhé' },
        { type: 'friends', thread_id: 'list', list: [{ uid: 'u-khach', name: 'Anh Minh', phone: '84912345678' }] },
        { type: 'groups', thread_id: 'list', list: [{ id: 'g-1', name: 'AILLA – Đại lý miền Bắc' }] },
        msg({ msg_id: 'old1', text: 'tin cũ', old: true, at: Date.parse('2026-10-01T01:00:00Z') }),
        { type: 'typing', thread_id: 'u-khach' },
      ],
    });
    const reqs = (await ctx.request('/api/zalo/friend-reqs', { as: USERS.thao })).body.data;
    expect(reqs[0]).toMatchObject({ uid: 'u-moi', name: 'Đại lý Mới' });
    expect((await ctx.request('/api/zalo/friend-reqs', { as: USERS.huyen })).body.data).toHaveLength(0);
    await ctx.request(`/api/zalo/friend-reqs/${nick}/u-moi`, { as: USERS.thao, body: { accept: true } });
    const cmds = await takeCmds();
    expect(cmds.map((c) => c.kind).sort()).toEqual(['FRIEND_ACCEPT', 'FRIEND_REQ']);
    for (const c of cmds) await relay(`/cmd/${c.id}/done`, { ok: true });
    expect((await ctx.request('/api/zalo/friend-reqs', { as: USERS.thao })).body.data).toHaveLength(0);
    const list = (await ctx.request('/api/zalo/convs', { as: USERS.thao })).body.data;
    const k = list.find((x: { id: string }) => x.id === conv);
    expect(k.is_friend).toBe(1);
    expect(k.unread).toBe(1); // tin cũ không cộng chưa đọc
    expect(k.typing_at).toBeTruthy();
    expect(list.some((x: { is_group: number }) => x.is_group)).toBe(false); // nhóm chưa có tin: không liệt kê
    const found = (await ctx.request('/api/zalo/convs?q=' + encodeURIComponent('miền Bắc'), { as: USERS.thao })).body.data;
    expect(found.some((x: { is_group: number }) => x.is_group)).toBe(true);
  });
});

describe('AI và đo sale', () => {
  it('AI soạn nháp có bảng giá đúng cấp, che SĐT; giữ nháp, soạn lại khi bấm', async () => {
    ctx.env.AI_BASE_URL = 'https://ai.test';
    ctx.env.AI_API_KEY = 'k';
    const fake = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '"Dạ 20 thùng em để 110.000đ/thùng ạ."' } }] })));
    vi.stubGlobal('fetch', fake);
    // Có mục kịch bản khớp thì mới đưa bảng giá (kho trống / không khớp thì AI không nêu con số).
    await ctx.request('/api/zalo/playbook', { as: USERS.manager, body: { title: 'Bảng giá theo cấp', keywords: ['số'], content: 'Giá lấy theo bảng giá đúng cấp của khách.' } });
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'm7', text: 'số anh 0987 654 321 nhé', at: Date.parse('2026-11-27T01:20:00Z') })] });
    const r = await ctx.request(`/api/zalo/convs/${conv}/ai?plain=1`, { as: USERS.thao });
    expect(r.body.data.text).toBe('Dạ 20 thùng em để 110.000đ/thùng ạ.');
    const prompt = JSON.parse((fake.mock.calls[0] as unknown as [string, { body: string }])[1].body).messages[0].content[0].text as string;
    expect(prompt).toContain('Nước giặt test 5L');
    expect(prompt).toContain('[SĐT]');
    expect(prompt).not.toContain('0987 654 321');
    await ctx.request(`/api/zalo/convs/${conv}/ai?plain=1`, { as: USERS.thao });
    expect(fake).toHaveBeenCalledTimes(1); // dùng lại nháp
    await ctx.request(`/api/zalo/convs/${conv}/ai?redo=1&plain=1`, { as: USERS.thao });
    expect(fake).toHaveBeenCalledTimes(2);
  });

  it('tin nhạy cảm thì AI không soạn', async () => {
    ctx.env.AI_BASE_URL = 'https://ai.test';
    ctx.env.AI_API_KEY = 'k';
    const fake = vi.fn();
    vi.stubGlobal('fetch', fake);
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'm8', text: 'hàng lỗi, chị muốn hoàn tiền' })] });
    const r = await ctx.request(`/api/zalo/convs/${conv}/ai?plain=1`, { as: USERS.thao });
    expect(r.body.data.text).toBe('');
    expect(r.body.data.note).toContain('hoàn tiền');
    expect(fake).not.toHaveBeenCalled();
  });

  it('khách hôm nay, đo sale (chỉ Lead), chuông khách chờ quá 30 phút', async () => {
    const b = await ctx.request('/api/zalo/brief', { as: USERS.thao });
    expect(b.body.data.waiting).toHaveLength(1);
    expect((await ctx.request('/api/zalo/report', { as: USERS.thao })).status).toBe(403);
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'm9', from_me: true, text: 'Dạ', at: Date.parse('2026-11-27T01:25:00Z') })] });
    const rep = await ctx.request('/api/zalo/report?from=2026-11-27&to=2026-11-27', { as: USERS.manager });
    const p = rep.body.data.people.find((x: { owner_id: string }) => x.owner_id === 'user-thao');
    expect(p.replies).toBe(1);
    expect(p.medianMin).toBe(15);
    // chờ lại, quá 30 phút thì chuông (một lần mỗi đợt chờ)
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'm10', text: 'em ơi', at: Date.now() - 40 * 60_000 })] });
    expect(await zaloWaitBell(ctx.env.DB)).toBe(1);
    expect(await zaloWaitBell(ctx.env.DB)).toBe(0);
  });
});

describe('agent CSKH B2B soạn nháp cho khách kênh phân phối', () => {
  const agentCmd = async () => ((await relay('/poll')).body.data.cmds as Array<{ id: string; kind: string }>).find((x) => x.kind === 'AGENT');
  it('tin khách KPP → lệnh nhờ agent; lời nhờ có bảng giá đúng cấp, che SĐT, cấm gửi / tạo đơn; chỉ trả câu trả lời nháp, không gợi ý đơn', async () => {
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'm20', text: 'lấy anh 10 thùng nước giặt 5L, số anh 0987 654 321', at: Date.parse('2026-11-27T01:30:00Z') })] });
    const pend = await ctx.request(`/api/zalo/convs/${conv}/ai`, { as: USERS.thao });
    expect(pend.body.data.pending).toBe(true);
    const cmd = (await agentCmd())!;
    expect(cmd).toBeTruthy();
    const cx = await relay(`/agent-ctx/${cmd.id}`);
    expect(cx.body.data.agent).toBe('cskh-b2b-ailla');
    const pr = cx.body.data.prompt as string;
    expect(pr).toContain('TEST-FULL');
    expect(pr).toContain('KHÔNG gửi gì cho khách');
    expect(pr).toContain('[SĐT]');
    expect(pr).not.toContain('0987 654 321');
    await relay(`/cmd/${cmd.id}/done`, { ok: true, text: 'Dạ đây ạ: {"reply":"Dạ em lên đơn 10 thùng ạ.","order":{"lines":[{"sku":"TEST-FULL","qty":10},{"sku":"KHONG-CO","qty":1}],"note":"giao chiều"}}' });
    const r = await ctx.request(`/api/zalo/convs/${conv}/ai`, { as: USERS.thao });
    expect(r.body.data.source).toBe('agent');
    expect(r.body.data.text).toBe('Dạ em lên đơn 10 thùng ạ.');
    // Chị Hoa 27/11: tắt đơn nháp do agent gợi ý; agent có lỡ đưa đơn thì web cũng bỏ, chỉ giữ câu trả lời.
    expect(r.body.data.order).toBeUndefined();
    expect(pr).toContain('KHÔNG đề xuất đơn hàng');
    const row = await ctx.db.prepare('SELECT order_json FROM zalo_ai WHERE conv_id = ?').bind(conv).first<{ order_json: string }>();
    expect(row?.order_json).toBe('');
  });

  it('agent không trả lời kịp hoặc lỗi thì dùng AI soạn nháp thường', async () => {
    ctx.env.AI_BASE_URL = 'https://ai.test';
    ctx.env.AI_API_KEY = 'k';
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Dạ em kiểm lại giá rồi báo anh ạ.' } }] }))));
    const cmd = (await agentCmd())!;
    await relay(`/cmd/${cmd.id}/done`, { ok: false, error: 'agent bận' });
    const r = await ctx.request(`/api/zalo/convs/${conv}/ai`, { as: USERS.thao });
    expect(r.body.data.source).toBeUndefined();
    expect(r.body.data.text).toBe('Dạ em kiểm lại giá rồi báo anh ạ.');
    expect(r.body.data.note).toContain('Agent CSKH B2B chưa trả lời kịp');
  });

  it('khách lẻ / chưa gắn khách thì không nhờ agent', async () => {
    await relay('/events', { nick_id: nick, events: [msg({ thread_id: 'u-la', peer_phone: '', msg_id: 'x1' })] });
    const all = (await relay('/poll')).body.data.cmds as Array<{ kind: string }>;
    expect(all.filter((x) => x.kind === 'AGENT')).toHaveLength(1); // chỉ lệnh của khách KPP lúc đầu
  });
});

describe('Cài AI soạn sẵn + kho kịch bản (theo mẫu ZL-CRM)', () => {
  const ai = () => ctx.request(`/api/zalo/convs/${conv}/ai?plain=1`, { as: USERS.thao });
  it('chỉ Lead / CEO sửa; tắt thì không soạn; ngoài giờ, từ khóa riêng thì báo lý do', async () => {
    ctx.env.AI_BASE_URL = 'https://ai.test';
    ctx.env.AI_API_KEY = 'k';
    const fake = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Dạ ạ.' } }] })));
    vi.stubGlobal('fetch', fake);
    expect((await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.thao, body: { enabled: false } })).status).toBe(403);
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { enabled: false } });
    expect((await ai()).body.data.off).toBe(true);
    const h = new Date(Date.now() + 7 * 3600_000).getUTCHours();
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { enabled: true, hour_start: (h + 2) % 24, hour_end: (h + 3) % 24 || 24 } });
    expect((await ai()).body.data.note).toContain('Ngoài giờ');
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { enabled: true, hour_start: 0, hour_end: 24, blocked: ['giá sao'] } });
    expect((await ai()).body.data.note).toContain('giá sao');
    expect(fake).not.toHaveBeenCalled();
  });

  it('kịch bản khớp từ khóa và lời dặn riêng đi vào lời nhắc AI; thống kê dùng / bỏ', async () => {
    ctx.env.AI_BASE_URL = 'https://ai.test';
    ctx.env.AI_API_KEY = 'k';
    const fake = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Dạ nước giặt 3.6kg 95k ạ.' } }] })));
    vi.stubGlobal('fetch', fake);
    expect((await ctx.request('/api/zalo/playbook', { as: USERS.thao, body: { title: 'x', content: 'y' } })).status).toBe(403);
    await ctx.request('/api/zalo/playbook', { as: USERS.manager, body: { title: 'Bảng giá nước giặt', keywords: ['giá', 'nước giặt'], content: 'Nước giặt 3.6kg: 95.000đ/thùng cho NPP.', priority: 80 } });
    await ctx.request('/api/zalo/playbook', { as: USERS.manager, body: { title: 'Chính sách đổi trả', keywords: ['đổi hàng'], content: 'Đổi trong 7 ngày.' } });
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { extra: 'Luôn mời khách lấy thêm nước xả.' } });
    const r = await ai();
    expect(r.body.data.playbook_used).toEqual(['Bảng giá nước giặt']);
    const prompt = JSON.parse((fake.mock.calls[0] as unknown as [string, { body: string }])[1].body).messages[0].content[0].text as string;
    expect(prompt).toContain('Nước giặt 3.6kg: 95.000đ/thùng');
    expect(prompt).not.toContain('Đổi trong 7 ngày');
    expect(prompt).toContain('Luôn mời khách lấy thêm nước xả');
    await ctx.request(`/api/zalo/convs/${conv}/ai-mark`, { as: USERS.thao, body: { action: 'used' } });
    const cfg = await ctx.request('/api/zalo/ai-cfg', { as: USERS.thao });
    expect(cfg.body.data.stats).toMatchObject({ total: 1, used: 1 });
    expect(cfg.body.data.playbook).toHaveLength(2);
  });

  it('tắt nhờ agent thì khách KPP dùng AI thường, không xếp lệnh agent', async () => {
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { agent_b2b: false } });
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'k1', text: 'cho anh 5 thùng' })] });
    const all = (await relay('/poll')).body.data.cmds as Array<{ kind: string }>;
    expect(all.filter((x) => x.kind === 'AGENT')).toHaveLength(1); // chỉ lệnh lúc đầu (trước khi tắt)
    const r = await ctx.request(`/api/zalo/convs/${conv}/ai`, { as: USERS.thao });
    expect(r.body.data.pending).toBeUndefined();
  });
});

describe('bản Cài AI soạn sẵn chị Hoa duyệt 27/11', () => {
  it('gợi ý lên đơn chỉ khi khách nói rõ; đợi khách nhắn xong; tin cũ thì ẩn; cờ đỏ ở Hộp tin; Thử AI', async () => {
    ctx.env.AI_BASE_URL = 'https://ai.test';
    ctx.env.AI_API_KEY = 'k';
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"reply":"Dạ em nhận rồi ạ.","rationale":"x"}' } }] }))));
    const ai = () => ctx.request(`/api/zalo/convs/${conv}/ai?plain=1`, { as: USERS.thao });
    // hỏi giá: không gợi ý đơn
    let r = await ai();
    expect(r.body.data.text).toBe('Dạ em nhận rồi ạ.');
    expect(r.body.data.order_hint.kind).toBeNull();
    // nói rõ muốn đặt: có gợi ý (chỉ nút, không tạo đơn)
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'o1', text: 'Chốt cho anh 10 thùng lau sàn', at: Date.parse('2026-11-27T01:40:00Z') })] });
    r = await ai();
    expect(r.body.data.order_hint).toMatchObject({ kind: 'order', word: 'chốt' });
    expect(r.body.data.order_text).toBe('Chốt cho anh 10 thùng lau sàn');
    expect((await ctx.db.prepare("SELECT COUNT(*) AS n FROM orders WHERE customer_id = 'cus-thao-1'").first<{ n: number }>())?.n).toBe(0);
    // chế độ Tắt: không nhắc đơn
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { order_mode: 'off' } });
    expect((await ai()).body.data.order_hint).toBeNull();
    // tin khách cũ quá hạn (tin trên đã cũ vài giờ): ẩn
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { ttl_min: 5 } });
    expect((await ai()).body.data.expired).toBe(true);
    // khách vừa nhắn: đợi khách nhắn xong
    await ctx.request('/api/zalo/ai-cfg', { method: 'PUT', as: USERS.manager, body: { min_gap_sec: 90, ttl_min: 120 } });
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'o2', text: 'à thêm 2 thùng nữa', at: Date.now() - 10_000 })] });
    expect((await ai()).body.data.wait).toBeGreaterThan(0);
    // cờ đỏ
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'o4', text: 'hàng lỗi, chị muốn trả hàng', at: Date.now() })] });
    const list = (await ctx.request('/api/zalo/convs', { as: USERS.thao })).body.data;
    expect(list.find((x: { id: string }) => x.id === conv).flag).toBe('trả hàng');
    // Thử AI
    const t1 = await ctx.request('/api/zalo/ai-try', { as: USERS.thao, body: { text: 'Lấy cho anh 30 thùng nước giặt, ship luôn nhé', cfg: { order_mode: 'clear' } } });
    expect(t1.body.data.order_hint.kind).toBe('order');
    expect(t1.body.data.text).toBe('Dạ em nhận rồi ạ.');
    const t2 = await ctx.request('/api/zalo/ai-try', { as: USERS.thao, body: { text: 'chị sẽ kiện' } });
    expect(t2.body.data.blocked).toBe('kiện');
  });
});

describe('Zalo CEO 18/12: nhãn khách, ghim tin, video, tin mẫu riêng', () => {
  it('nhãn: nhân viên tick cho hội thoại của nick mình, lọc theo nhãn; chỉ Lead sửa danh sách nhãn', async () => {
    const L = (await ctx.request('/api/zalo/labels', { as: USERS.thao })).body.data as Array<{ id: string }>;
    expect(L.map((x) => x.id)).toContain('cho');
    const r = await ctx.request(`/api/zalo/convs/${conv}/labels`, { as: USERS.thao, body: { ids: ['cho', 'vip', 'khong-co'] } });
    expect(r.body.data.labels).toEqual(['cho', 'vip']);
    expect((await ctx.request(`/api/zalo/convs/${conv}/labels`, { as: USERS.huyen, body: { ids: ['moi'] } })).status).toBe(403);
    expect((await ctx.request('/api/zalo/convs?lab=vip', { as: USERS.thao })).body.data.map((x: { id: string }) => x.id)).toEqual([conv]);
    expect((await ctx.request('/api/zalo/convs?lab=moi', { as: USERS.thao })).body.data).toEqual([]);
    expect((await ctx.request('/api/zalo/labels', { method: 'PUT', as: USERS.thao, body: { items: [] } })).status).toBe(403);
    await ctx.request('/api/zalo/labels', { method: 'PUT', as: USERS.manager, body: { items: [{ id: 'vip', name: 'VIP', color: '#ff0000' }, { name: 'Sỉ lẻ', color: 'xanh' }] } });
    const L2 = (await ctx.request('/api/zalo/labels', { as: USERS.thao })).body.data as Array<{ id: string; name: string; color: string }>;
    expect(L2.map((x) => [x.name, x.color])).toEqual([['VIP', '#ff0000'], ['Sỉ lẻ', '#6b7090']]);
  });

  it('ghim tin: mỗi hội thoại một tin ghim, hiện ở chi tiết hội thoại', async () => {
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'm2', cli_msg_id: 'c2', text: 'Địa chỉ: 25 Nguyễn Khánh Toàn' })] });
    const m1 = await firstRow('m1');
    const m2 = await firstRow('m2');
    await ctx.request(`/api/zalo/msgs/${m1}/pin`, { as: USERS.thao, body: { on: true } });
    await ctx.request(`/api/zalo/msgs/${m2}/pin`, { as: USERS.thao, body: { on: true } });
    let d = (await ctx.request(`/api/zalo/convs/${conv}`, { as: USERS.thao })).body.data;
    expect(d.pinned.id).toBe(m2);
    expect(d.msgs.filter((x: { pinned_at: string | null }) => x.pinned_at).length).toBe(1);
    await ctx.request(`/api/zalo/msgs/${m2}/pin`, { as: USERS.thao, body: { on: false } });
    d = (await ctx.request(`/api/zalo/convs/${conv}`, { as: USERS.thao })).body.data;
    expect(d.pinned).toBeNull();
    expect((await ctx.request(`/api/zalo/msgs/${m1}/pin`, { as: USERS.huyen, body: { on: true } })).status).toBe(403);
  });

  it('video lớn: tải nhiều phần, thiếu phần thì không cho gửi, máy Zalo lấy đủ rồi xóa', async () => {
    const up = await ctx.request('/api/zalo/files', { as: USERS.thao, body: { nick_id: nick, name: 'demo.mp4', mime: 'video/mp4', b64: btoa('AAA'), parts: 3, size: 9 } });
    const id = up.body.data.id;
    await ctx.request(`/api/zalo/files/${id}/part`, { as: USERS.thao, body: { idx: 1, b64: btoa('BBB') } });
    expect((await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { file_id: id } })).body.error.code).toBe('PART_MISSING');
    await ctx.request(`/api/zalo/files/${id}/part`, { as: USERS.thao, body: { idx: 2, b64: btoa('CCC') } });
    expect((await ctx.request(`/api/zalo/files/${id}/part`, { as: USERS.thao, body: { idx: 3, b64: btoa('D') } })).status).toBe(400);
    const th = (await ctx.request('/api/zalo/files', { as: USERS.thao, body: { nick_id: nick, name: 'demo.jpg', mime: 'image/jpeg', b64: btoa('JPG') } })).body.data.id;
    await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { text: 'Video hướng dẫn', file_id: id, video: { thumb_id: th, duration: 5500.4, width: 720, height: 1280 } } });
    const cmd = (await takeCmds())[0]!;
    const pl = JSON.parse(cmd.payload);
    expect(pl.video).toEqual({ thumb_id: th, duration: 5500, width: 720, height: 1280 });
    expect(await (await relay(`/file/${id}`)).raw.text()).toBe('AAABBBCCC');
    expect(await (await relay(`/file/${th}`)).raw.text()).toBe('JPG');
    await relay(`/cmd/${cmd.id}/done`, { ok: true, msg_id: 'mv' });
    expect((await relay(`/file/${id}`)).status).toBe(404);
    expect((await relay(`/file/${th}`)).status).toBe(404);
    expect((await ctx.db.prepare('SELECT COUNT(*) AS n FROM zalo_file_parts').first<{ n: number }>())!.n).toBe(0);
    expect((await ctx.request('/api/zalo/files', { as: USERS.thao, body: { nick_id: nick, name: 'to.mp4', mime: 'video/mp4', b64: btoa('A'), parts: 40, size: 60e6 } })).body.error.code).toBe('TOO_BIG');
  });

  it('tin mẫu riêng: mỗi người thấy tin chung + của mình; xin đưa thành tin chung thì Lead duyệt; tin kèm ảnh gửi được ảnh', async () => {
    await ctx.request('/api/zalo/templates', { method: 'PUT', as: USERS.manager, body: { items: [{ code: 'chao', text: 'Dạ AILLA xin chào' }] } });
    const mk = await ctx.request('/api/zalo/templates/mine', { as: USERS.thao, body: { code: '/Gia', text: 'Combo 199k', img_b64: btoa('IMG'), img_mime: 'image/jpeg', share: true } });
    expect(mk.status).toBe(200);
    expect((await ctx.request('/api/zalo/templates/mine', { as: USERS.thao, body: { code: 'gia', text: 'trùng' } })).body.error.code).toBe('DUP');
    // Người khác cùng mã /gia riêng vẫn được.
    expect((await ctx.request('/api/zalo/templates/mine', { as: USERS.huyen, body: { code: 'gia', text: 'của Huyền' } })).status).toBe(200);
    const T = (await ctx.request('/api/zalo/templates', { as: USERS.thao })).body.data as Array<{ id: string; code: string; mine: boolean; shared: boolean; req: boolean; img: string }>;
    expect(T.map((x) => [x.code, x.mine, x.shared, x.req])).toEqual([['gia', true, false, true], ['chao', false, true, false]]);
    // Sửa bộ tin chung không xóa tin riêng.
    await ctx.request('/api/zalo/templates', { method: 'PUT', as: USERS.manager, body: { items: [{ code: 'chao', text: 'Chào' }] } });
    const LT = (await ctx.request('/api/zalo/templates', { as: USERS.manager })).body.data as Array<{ id: string; code: string; req: boolean; owner_name: string }>;
    const req = LT.find((x) => x.req)!;
    expect(req.code).toBe('gia');
    expect((await ctx.request(`/api/zalo/templates/${req.id}/review`, { as: USERS.thao, body: { ok: true } })).status).toBe(403);
    await ctx.request(`/api/zalo/templates/${req.id}/review`, { as: USERS.manager, body: { ok: true } });
    const T2 = (await ctx.request('/api/zalo/templates', { as: USERS.huyen })).body.data as Array<{ code: string; shared: boolean; img: string; text: string }>;
    const chung = T2.find((x) => x.code === 'gia' && x.shared)!;
    expect(chung.text).toBe('Combo 199k');
    expect((await ctx.request(`/api/zalo/templates/${T[0]!.id}`, { method: 'DELETE', as: USERS.huyen })).status).toBe(403);
    // Gửi tin mẫu có ảnh: máy Zalo nhận ảnh như tệp.
    await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { text: 'Combo 199k', tpl_img: chung.img } });
    const cmd = (await takeCmds())[0]!;
    expect(await (await relay(`/file/${JSON.parse(cmd.payload).file.id}`)).raw.text()).toBe('IMG');
  });
});

describe('Zalo CEO 18/12: Kho ảnh, video mẫu', () => {
  it('tải lên kho, gửi nhiều ảnh một lần, gửi video kèm ảnh đầu; gửi xong kho vẫn còn', async () => {
    const K0 = (await ctx.request('/api/zalo/kho', { as: USERS.thao })).body.data;
    expect(K0.folders.map((f: { id: string }) => f.id)).toEqual(['sp', 'hd', 'gia', 'fb', 'ct']);
    const a = (await ctx.request('/api/zalo/kho', { as: USERS.thao, body: { folder_id: 'sp', name: 'XCLEAN', mime: 'image/jpeg', b64: btoa('A1') } })).body.data.id;
    const b = (await ctx.request('/api/zalo/kho', { as: USERS.huyen, body: { folder_id: 'sp', name: 'Combo', mime: 'image/png', b64: btoa('B1') } })).body.data.id;
    const v = (await ctx.request('/api/zalo/kho', { as: USERS.thao, body: { folder_id: 'hd', name: 'Hướng dẫn', mime: 'video/mp4', b64: btoa('V0'), parts: 2, size: 4, thumb_b64: btoa('TH'), duration: 38000, width: 720, height: 1280 } })).body.data.id;
    expect((await ctx.request('/api/zalo/kho', { as: USERS.thao, body: { name: 'x', mime: 'application/pdf', b64: btoa('x') } })).body.error.code).toBe('BAD_KIND');
    // Video chưa đủ phần thì chưa hiện trong kho.
    expect((await ctx.request('/api/zalo/kho', { as: USERS.thao })).body.data.items.map((x: { id: string }) => x.id)).not.toContain(v);
    expect((await ctx.request(`/api/zalo/kho/${v}/part`, { as: USERS.thao, body: { idx: 1, b64: btoa('V1') } })).body.data.ready).toBe(true);
    const K = (await ctx.request('/api/zalo/kho', { as: USERS.thao })).body.data.items as Array<{ id: string; mine: boolean; has_thumb: number }>;
    expect(K.map((x) => x.id).sort()).toEqual([a, b, v].sort());
    expect(K.find((x) => x.id === b)!.mine).toBe(false);
    expect(K.find((x) => x.id === a)!.has_thumb).toBeTruthy();
    // Hai ảnh: một lệnh gửi chung.
    await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { text: '', kho_ids: [a, b] } });
    let cmd = (await takeCmds())[0]!;
    const pl = JSON.parse(cmd.payload);
    expect(pl.files.map((f: { name: string }) => f.name)).toEqual(['XCLEAN.jpg', 'Combo.png']);
    expect(await (await relay(`/file/${pl.files[1].id}`)).raw.text()).toBe('B1');
    await relay(`/cmd/${cmd.id}/done`, { ok: true, msg_id: 'mk1' });
    // Ảnh + video chung một lần: không cho.
    expect((await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { kho_ids: [a, v] } })).body.error.code).toBe('ONE_VIDEO');
    await ctx.request(`/api/zalo/convs/${conv}/send`, { as: USERS.thao, body: { text: 'Video', kho_ids: [v] } });
    cmd = (await takeCmds())[0]!;
    const pv = JSON.parse(cmd.payload);
    expect(pv.video).toEqual({ thumb_id: 'khot:' + v, duration: 38000, width: 720, height: 1280 });
    expect(await (await relay(`/file/${pv.file.id}`)).raw.text()).toBe('V0V1');
    expect(await (await relay(`/file/${pv.video.thumb_id}`)).raw.text()).toBe('TH');
    await relay(`/cmd/${cmd.id}/done`, { ok: true, msg_id: 'mk2' });
    expect(await (await relay(`/file/kho:${v}`)).raw.text()).toBe('V0V1');
  });

  it('quyền: xóa mục của mình (Lead xóa được hết), chỉ Lead sửa thư mục; bỏ thư mục thì mục về Tất cả', async () => {
    const a = (await ctx.request('/api/zalo/kho', { as: USERS.thao, body: { folder_id: 'fb', name: 'Khen', mime: 'image/jpeg', b64: btoa('A') } })).body.data.id;
    expect((await ctx.request(`/api/zalo/kho/${a}`, { method: 'DELETE', as: USERS.huyen })).status).toBe(403);
    expect((await ctx.request('/api/zalo/kho/folders', { method: 'PUT', as: USERS.thao, body: { items: [] } })).status).toBe(403);
    await ctx.request('/api/zalo/kho/folders', { method: 'PUT', as: USERS.manager, body: { items: [{ id: 'sp', name: 'Ảnh SP' }, { name: 'Video Tết' }] } });
    const K = (await ctx.request('/api/zalo/kho', { as: USERS.thao })).body.data;
    expect(K.folders.map((f: { name: string }) => f.name)).toEqual(['Ảnh SP', 'Video Tết']);
    expect(K.items.find((x: { id: string }) => x.id === a).folder_id).toBe('');
    await ctx.request(`/api/zalo/kho/${a}/edit`, { as: USERS.thao, body: { name: 'Khách khen', folder_id: 'sp' } });
    expect((await ctx.request('/api/zalo/kho', { as: USERS.thao })).body.data.items[0]).toMatchObject({ name: 'Khách khen', folder_id: 'sp' });
    expect((await ctx.request(`/api/zalo/kho/${a}`, { method: 'DELETE', as: USERS.manager })).status).toBe(200);
  });

  it('lưu ảnh trong tin nhắn vào kho', async () => {
    await relay('/events', { nick_id: nick, events: [msg({ msg_id: 'mi', cli_msg_id: 'ci', kind: 'image', text: '', url: 'https://zalo.example/anh.jpg' })] });
    vi.stubGlobal('fetch', async () => new Response('ANHKHACH', { headers: { 'content-type': 'image/jpeg' } }));
    const r = await ctx.request('/api/zalo/kho/from-msg', { as: USERS.thao, body: { msg_id: await firstRow('mi'), name: 'Bếp khách', folder_id: 'fb' } });
    expect(r.status).toBe(200);
    expect(await (await relay(`/file/kho:${r.body.data.id}`)).raw.text()).toBe('ANHKHACH');
  });
});
