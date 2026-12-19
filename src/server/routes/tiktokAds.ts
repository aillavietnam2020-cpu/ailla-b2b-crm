import { Hono, type Context } from 'hono';
import type { AppEnv } from '../env';
import { badRequest, forbidden, ok } from '../lib/http';
import { hubPeople } from '../lib/hubBell';
import { requirePermission } from '../middleware/rbac';
import { connectionInfo, finishConnect, listNewShops, kvJson, kvPut, pullTiktokAds, startConnect } from '../services/tiktokAds';
import { TT_STORE } from '../services/bcFiles';
import { applyGoals, NO_GOALS, tiktokAdsDaily, tiktokAdsData, tiktokMoneyData, type Goals, type GoalLog, type Target } from '../services/tiktokAdsData';

/**
 * Vận hành TikTok Shop › TikTok Ads (CEO duyệt 07/12). CEO xem hết và thao tác; Lead Content chỉ xem Video cắn GMV;
 * đội Digital không phụ trách nên không thấy. Không đường nào trả mã truy cập ra trình duyệt.
 */
export const tiktokAdsRoutes = new Hono<AppEnv>();
tiktokAdsRoutes.use('*', requirePermission('hub.access'));

// Agent đi bằng giấy ủy quyền không được đụng vào phần quảng cáo này.
const isCeo = (c: Context<AppEnv>) => c.get('auth').user.role === 'CEO' && !c.get('auth').delegation;
const guard = (c: Context<AppEnv>) => {
  if (!isCeo(c)) throw forbidden('Chỉ CEO được thao tác phần TikTok Ads');
};
/** Kế toán (quyền debt.read.all, không phải CEO): chỉ XEM số và tiền quảng cáo, mọi đường ghi vẫn chỉ CEO (chị Hoa 19/12). */
const isAccountant = (c: Context<AppEnv>) =>
  !c.get('auth').delegation && c.get('auth').user.role !== 'CEO' && c.get('auth').permissions.includes('debt.read.all');
async function isContentLead(c: Context<AppEnv>) {
  if (c.get('auth').delegation) return false;
  const p = (await hubPeople(c.env.DB)).get(c.get('auth').user.id);
  if (!p) return false;
  return (p.role === 'lead' && ['CM', 'MKT', ''].includes(p.pb)) || (p.role === 'truongphong' && p.pb === 'CM');
}
const redirectUri = (c: Context<AppEnv>) => `${new URL(c.req.url).origin}/api/hub/tiktok-ads/callback`;
const body = async (c: Context<AppEnv>) => (await c.req.json().catch(() => ({}))) as Record<string, unknown>;

tiktokAdsRoutes.get('/status', async (c) => {
  if (!isCeo(c)) return ok(c, { can: false });
  return ok(c, { can: true, ...(await connectionInfo(c.env.DB, c.env.INGEST_KEY)) });
});

tiktokAdsRoutes.get('/data', async (c) => {
  const ceo = isCeo(c);
  const acct = isAccountant(c);
  if (!ceo && !acct && !(await isContentLead(c))) throw forbidden('Bạn không xem được phần TikTok Ads');
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(from) || !re.test(to) || from > to) throw badRequest('BAD_RANGE', 'Khoảng thời gian không hợp lệ');
  return ok(c, await tiktokAdsData(c.env.DB, from, to, !ceo && !acct));
});

/** Tiền quảng cáo theo ngày (chỉ tổng tiền, không chi tiết chiến dịch): sổ chi phí, lãi lỗ, tổng quan dùng chung. */
tiktokAdsRoutes.get('/daily', async (c) => {
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(from) || !re.test(to) || from > to) throw badRequest('BAD_RANGE', 'Khoảng thời gian không hợp lệ');
  const shop = c.req.query('shop');
  if (shop) {
    const store = TT_STORE[shop];
    return ok(c, store ? await tiktokAdsDaily(c.env.DB, from, to, store) : { days: {}, first: null, last: null });
  }
  return ok(c, await tiktokAdsDaily(c.env.DB, from, to));
});

tiktokAdsRoutes.get('/money', async (c) => {
  if (!isAccountant(c)) guard(c);
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(from) || !re.test(to) || from > to) throw badRequest('BAD_RANGE', 'Khoảng thời gian không hợp lệ');
  return ok(c, await tiktokMoneyData(c.env.DB, from, to));
});

tiktokAdsRoutes.post('/connect', async (c) => {
  guard(c);
  const replace = String((await body(c)).replace ?? '');
  try {
    return ok(c, { url: await startConnect(c.env.DB, c.env.INGEST_KEY, redirectUri(c), c.get('auth').user.id, replace) });
  } catch (e) {
    return ok(c, { error: e instanceof Error ? e.message : String(e) });
  }
});

/** TikTok trả người dùng về đây sau khi bấm cho phép. */
tiktokAdsRoutes.get('/callback', async (c) => {
  guard(c);
  const code = c.req.query('code') ?? '';
  let fail = '';
  try {
    if (!code) throw new Error(c.req.query('error_description') ?? c.req.query('error') ?? 'TikTok chưa cấp quyền');
    const connId = await finishConnect(c.env.DB, c.env.INGEST_KEY, code, c.req.query('state') ?? '', c.get('auth').user.id);
    // Lấy tên shop chưa được thì kết nối vẫn giữ, lượt kéo số sau sẽ có.
    await listNewShops(c.env.DB, c.env.INGEST_KEY, connId).catch(() => undefined);
  } catch (e) {
    fail = e instanceof Error ? e.message : String(e);
  }
  return c.redirect(`/hub/?ttads=${encodeURIComponent(fail || 'ok')}`);
});

tiktokAdsRoutes.post('/sync', async (c) => {
  guard(c);
  // Chạy trong chính lượt gọi này: chạy ngầm sau khi trả lời sẽ bị máy chủ cắt sau khoảng 30 giây.
  // 30 ngày là mức tối đa TikTok cho một lượt hỏi theo ngày.
  const b = await body(c);
  const days = Math.min(30, Math.max(1, Math.floor(Number(b.days)) || 8));
  // Lấy bù ngày cũ: `to` = ngày cuối cần lấy (giờ VN). Sau lượt bù nên kéo lại một lượt thường để "lần kéo cuối" về hiện tại.
  const to = String(b.to ?? '');
  const now = /^\d{4}-\d{2}-\d{2}$/.test(to) ? Date.parse(`${to}T00:00:00Z`) + 86_400_000 - 6 * 3_600_000 : Date.now();
  return ok(c, { status: await pullTiktokAds(c.env.DB, c.env.INGEST_KEY, now, days) });
});

/** Bật / tắt theo dõi một tài khoản quảng cáo. */
tiktokAdsRoutes.post('/track', async (c) => {
  guard(c);
  const b = await body(c);
  const id = String(b.advertiser_id ?? '');
  if (!/^\d{5,30}$/.test(id)) throw badRequest('BAD_ID', 'Mã tài khoản không hợp lệ');
  const off = new Set(await kvJson<string[]>(c.env.DB, 'ttads_off', []));
  if (b.on) off.delete(id);
  else off.add(id);
  await kvPut(c.env.DB, 'ttads_off', JSON.stringify([...off]));
  return ok(c, { off: [...off] });
});

tiktokAdsRoutes.put('/targets', async (c) => {
  guard(c);
  const list = (await body(c)).targets;
  if (!Array.isArray(list) || list.length > 500) throw badRequest('BAD_LIST', 'Danh sách mục tiêu không hợp lệ');
  const targets: Target[] = list.map((x: Record<string, unknown>) => ({
    gid: String(x.gid ?? '').slice(0, 40),
    name: String(x.name ?? '').slice(0, 120),
    link: String(x.link ?? '').slice(0, 500),
  }));
  await kvPut(c.env.DB, 'ttads_targets', JSON.stringify(targets));
  return ok(c, { targets });
});

/** Mục tiêu % chi phí quảng cáo theo tháng và nhóm sản phẩm; mỗi lần đổi ghi vào lịch sử. */
tiktokAdsRoutes.put('/goals', async (c) => {
  guard(c);
  const b = await body(c);
  const month = String(b.month ?? '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !Array.isArray(b.groups) || b.groups.length > 100) throw badRequest('BAD_GOALS', 'Mục tiêu không hợp lệ');
  const pc = (v: unknown) => Math.min(1000, Math.max(0, Number(v) || 0));
  const used = new Set<string>();
  const groups = (b.groups as Record<string, unknown>[]).map((x) => ({
    id: String(x.id ?? '').slice(0, 20),
    name: String(x.name ?? '').trim().slice(0, 80) || 'Nhóm',
    // Một link chỉ nằm trong một nhóm để không cộng hai lần.
    gids: (Array.isArray(x.gids) ? x.gids : []).map((g) => String(g).slice(0, 40)).filter((g) => /^\d{5,}$/.test(g) && !used.has(g) && used.add(g)),
  }));
  const raw = (b.pct ?? {}) as Record<string, unknown>;
  const g = Object.fromEntries(groups.flatMap((x) => (pc(raw[x.id]) ? [[x.id, pc(raw[x.id])]] : [])));
  const r = applyGoals(await kvJson<Goals>(c.env.DB, 'ttads_goals', NO_GOALS), month, groups, { total: pc(b.total), g }, new Date().toISOString());
  const log = [...r.changes, ...(await kvJson<GoalLog[]>(c.env.DB, 'ttads_goal_log', []))].slice(0, 1000);
  await kvPut(c.env.DB, 'ttads_goals', JSON.stringify(r.goals));
  await kvPut(c.env.DB, 'ttads_goal_log', JSON.stringify(log));
  return ok(c, { goals: r.goals, log });
});

/** Đánh dấu đề xuất: "Đã làm" / "Bỏ qua"; st rỗng là hoàn tác. */
tiktokAdsRoutes.post('/done', async (c) => {
  guard(c);
  const b = await body(c);
  const key = String(b.key ?? '').slice(0, 80);
  const st = String(b.st ?? '');
  if (!key || !['', 'Đã làm', 'Bỏ qua'].includes(st)) throw badRequest('BAD_MARK', 'Đánh dấu không hợp lệ');
  const done = await kvJson<Record<string, { st: string; at: string }>>(c.env.DB, 'ttads_done', {});
  if (st) done[key] = { st, at: new Date().toISOString() };
  else delete done[key];
  await kvPut(c.env.DB, 'ttads_done', JSON.stringify(done));
  return ok(c, { ok: true });
});
