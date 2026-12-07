import { Hono, type Context } from 'hono';
import type { AppEnv } from '../env';
import { forbidden, ok } from '../lib/http';
import { hubPeople } from '../lib/hubBell';
import { requirePermission } from '../middleware/rbac';
import { connectionInfo, finishConnect, pullTiktokAds, startConnect } from '../services/tiktokAds';

/** Kết nối TikTok Ads: chỉ CEO hoặc Lead Ads (CEO 07/12). Không đường nào trả mã truy cập ra trình duyệt. */
export const tiktokAdsRoutes = new Hono<AppEnv>();
tiktokAdsRoutes.use('*', requirePermission('hub.access'));

async function allowed(c: Context<AppEnv>) {
  const u = c.get('auth').user;
  // Agent đi bằng giấy ủy quyền không được đụng vào kết nối quảng cáo.
  if (c.get('auth').delegation) return false;
  if (u.role === 'CEO') return true;
  const p = (await hubPeople(c.env.DB)).get(u.id);
  return !!p && ['lead', 'truongphong'].includes(p.role) && /digital|ads|quảng cáo/i.test(p.pb);
}
const guard = async (c: Context<AppEnv>) => {
  if (!(await allowed(c))) throw forbidden('Chỉ CEO hoặc Lead Ads được kết nối TikTok Ads');
};
const redirectUri = (c: Context<AppEnv>) => `${new URL(c.req.url).origin}/api/hub/tiktok-ads/callback`;

tiktokAdsRoutes.get('/status', async (c) => {
  if (!(await allowed(c))) return ok(c, { can: false });
  return ok(c, { can: true, ...(await connectionInfo(c.env.DB, c.env.INGEST_KEY)) });
});

tiktokAdsRoutes.post('/connect', async (c) => {
  await guard(c);
  try {
    return ok(c, { url: await startConnect(c.env.DB, c.env.INGEST_KEY, redirectUri(c), c.get('auth').user.id) });
  } catch (e) {
    return ok(c, { error: e instanceof Error ? e.message : String(e) });
  }
});

/** TikTok trả người dùng về đây sau khi bấm cho phép. */
tiktokAdsRoutes.get('/callback', async (c) => {
  await guard(c);
  const code = c.req.query('code') ?? '';
  let fail = '';
  try {
    if (!code) throw new Error(c.req.query('error_description') ?? c.req.query('error') ?? 'TikTok chưa cấp quyền');
    await finishConnect(c.env.DB, c.env.INGEST_KEY, code, c.req.query('state') ?? '', c.get('auth').user.id);
    c.executionCtx.waitUntil(pullTiktokAds(c.env.DB, c.env.INGEST_KEY));
  } catch (e) {
    fail = e instanceof Error ? e.message : String(e);
  }
  return c.redirect(`/hub/?ttads=${encodeURIComponent(fail || 'ok')}`);
});

tiktokAdsRoutes.post('/sync', async (c) => {
  await guard(c);
  return ok(c, { status: await pullTiktokAds(c.env.DB, c.env.INGEST_KEY) });
});
