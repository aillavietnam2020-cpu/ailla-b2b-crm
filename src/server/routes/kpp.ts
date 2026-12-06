/**
 * CRM Kênh phân phối (chị Hoa duyệt bản demo 05/12/2026):
 * khách tiềm năng (mã TN, danh sách riêng), chia data, nhật ký chăm, ghi báo giá kèm ảnh,
 * luồng chăm cài đặt được sinh việc hôm nay, và "Lên đơn" biến khách tiềm năng thành khách hàng thật.
 * Không đụng luồng đơn: lên đơn chỉ tạo khách rồi mở trang Tạo đơn có sẵn.
 */
import { Hono, type Context } from 'hono';
import type { AppEnv, AuthContext } from '../env';
import { nowIso, vnDate } from '@shared/datetime';
import { normalizePhone } from '@shared/phone';
import {
  CARE_CHANNELS,
  FLOW_APPLY,
  FLOW_ENDS,
  LEAD_STAGES,
  checkFlow,
  daysBetween,
  flowDay,
  flowDoneUpTo,
  flowTask,
  leadChannel,
  type FlowApply,
  type FlowEnd,
  type KppFlow,
  type LeadStage,
} from '@shared/kpp';
import { auditStatement, clientIp } from '../lib/audit';
import { badRequest, created, forbidden, notFound, ok } from '../lib/http';
import { newId } from '../lib/ids';
import { loadConfig } from '../lib/settings';
import { requirePermission } from '../middleware/rbac';
import { createCustomer } from '../services/customers';
import { OEM_CUSTOMER } from '../services/channel';
import { type Channel, channelSql, DEFAULT_THRESHOLDS, kppReport, loadKppTargets, targetKeys } from '../services/kppReport';
import { PROMO_KINDS, promoList, promoOut, type PromoKind, type PromoRow } from '../services/kppPromo';

export const kppRoutes = new Hono<AppEnv>();

type C = Context<AppEnv>;
type Body = Record<string, unknown>;
const str = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isManager = (auth: AuthContext) => auth.user.role !== 'EMPLOYEE';

interface LeadRow {
  id: string;
  code: string;
  name: string;
  phone_text: string | null;
  province: string | null;
  address: string | null;
  source: string | null;
  need: string | null;
  owner_id: string | null;
  stage: LeadStage;
  channel: 'pp' | 'oem';
  next_date: string | null;
  customer_id: string | null;
}

interface RunRow {
  id: string;
  lead_id: string | null;
  customer_id: string | null;
  flow_id: string;
  owner_id: string | null;
  start_date: string;
  done_day: number;
  status: string;
}

interface FlowRow {
  id: string;
  name: string;
  apply_on: FlowApply;
  steps_json: string;
  every_days: number | null;
  every_job: string | null;
  until_days: number;
  end_action: FlowEnd;
  sort: number;
  active: number;
  sales_channel: 'pp' | 'oem';
}

const toFlow = (r: FlowRow): KppFlow => ({
  id: r.id,
  name: r.name,
  apply_on: r.apply_on,
  steps: JSON.parse(r.steps_json || '[]'),
  every_days: r.every_days,
  every_job: r.every_job,
  until_days: r.until_days,
  end_action: r.end_action,
  sort: r.sort,
  active: r.active,
  sales_channel: r.sales_channel === 'oem' ? 'oem' : 'pp',
});

async function loadFlows(db: D1Database, onlyActive = false): Promise<KppFlow[]> {
  const rows = await db
    .prepare(`SELECT * FROM kpp_flows ${onlyActive ? 'WHERE active = 1' : ''} ORDER BY sort, name`)
    .all<FlowRow>();
  return (rows.results ?? []).map(toFlow);
}

/** Luồng đầu tiên đang bật cho một tình huống (chia data, báo giá, quá hạn, ngủ đông) của một kênh (mỗi kênh luồng riêng, 07/12). */
async function flowFor(db: D1Database, apply: FlowApply, channel: 'pp' | 'oem' = 'pp'): Promise<KppFlow | null> {
  const r = await db
    .prepare('SELECT * FROM kpp_flows WHERE active = 1 AND apply_on = ? AND sales_channel = ? ORDER BY sort LIMIT 1')
    .bind(apply, channel)
    .first<FlowRow>();
  return r ? toFlow(r) : null;
}

/** Câu lệnh kết thúc luồng đang chạy của một khách (tiềm năng hoặc thật). */
function endRunsStmt(db: D1Database, target: { lead_id?: string | null; customer_id?: string | null }, note: string) {
  const col = target.lead_id ? 'lead_id' : 'customer_id';
  return db
    .prepare(`UPDATE kpp_flow_runs SET status = 'ENDED', end_note = ?, ended_at = ? WHERE ${col} = ? AND status = 'ACTIVE'`)
    .bind(note, nowIso(), target.lead_id ?? target.customer_id);
}

function startRunStmt(
  db: D1Database,
  target: { lead_id?: string | null; customer_id?: string | null },
  flowId: string,
  ownerId: string | null,
  doneDay = 0,
) {
  return db
    .prepare(
      `INSERT INTO kpp_flow_runs (id, lead_id, customer_id, flow_id, owner_id, start_date, done_day, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`,
    )
    .bind(newId(), target.lead_id ?? null, target.customer_id ?? null, flowId, ownerId, vnDate(), doneDay, nowIso());
}

async function getLead(c: C, id: string): Promise<LeadRow> {
  const auth = c.get('auth');
  const lead = await c.env.DB.prepare('SELECT * FROM kpp_leads WHERE id = ? AND deleted_at IS NULL').bind(id).first<LeadRow>();
  if (!lead) throw notFound('Không tìm thấy khách tiềm năng');
  if (!isManager(auth) && lead.owner_id !== auth.user.id) throw forbidden('Khách tiềm năng này không thuộc bạn phụ trách');
  return lead;
}

async function getCustomerLite(c: C, id: string) {
  const auth = c.get('auth');
  const cust = await c.env.DB.prepare('SELECT id, name, owner_id FROM customers WHERE id = ? AND deleted_at IS NULL')
    .bind(id)
    .first<{ id: string; name: string; owner_id: string | null }>();
  if (!cust) throw notFound('Không tìm thấy khách hàng');
  if (auth.scope === 'OWN' && cust.owner_id !== auth.user.id) throw forbidden('Khách này không thuộc bạn phụ trách');
  return cust;
}

async function dupPhone(db: D1Database, normalized: string | null, exceptLead?: string): Promise<string | null> {
  if (!normalized) return null;
  const l = await db
    .prepare("SELECT code, name FROM kpp_leads WHERE phone_normalized = ? AND deleted_at IS NULL AND stage <> 'WON' AND id <> ?")
    .bind(normalized, exceptLead ?? '')
    .first<{ code: string; name: string }>();
  if (l) return `Số điện thoại đã có ở khách tiềm năng ${l.code} - ${l.name}`;
  const cu = await db
    .prepare('SELECT code, name FROM customers WHERE phone_normalized = ? AND deleted_at IS NULL')
    .bind(normalized)
    .first<{ code: string; name: string }>();
  if (cu) return `Số điện thoại đã là khách hàng ${cu.code ?? ''} - ${cu.name}`;
  return null;
}

async function activeUser(db: D1Database, id: string) {
  return db
    .prepare("SELECT id, display_name FROM users WHERE id = ? AND status = 'ACTIVE' AND deleted_at IS NULL AND kind = 'HUMAN'")
    .bind(id)
    .first<{ id: string; display_name: string }>();
}

/* ------------------------------------------------------------------ Luồng chăm sóc */

kppRoutes.get('/flows', requirePermission('price.read'), async (c) => {
  const ch = c.req.query('channel');
  const flows = await loadFlows(c.env.DB, c.req.query('all') !== '1');
  return ok(c, ch === 'pp' || ch === 'oem' ? flows.filter((f) => f.sales_channel === ch) : flows);
});

/** Thêm / sửa một luồng (Cài đặt › Luồng chăm sóc). */
kppRoutes.put('/flows/:id', requirePermission('dashboard.manager'), async (c) => {
  const auth = c.get('auth');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const id = c.req.param('id') === 'new' ? newId() : c.req.param('id');
  const steps = (Array.isArray(b.steps) ? b.steps : []).map((s: Body) => ({
    day: Number(s?.day),
    job: str(s?.job, 200),
    channel: str(s?.channel, 40) || 'Gọi điện',
  }));
  steps.sort((a, x) => a.day - x.day);
  const flow = {
    name: str(b.name, 120),
    apply_on: (FLOW_APPLY as readonly string[]).includes(String(b.apply_on)) ? (b.apply_on as FlowApply) : 'MANUAL',
    steps,
    every_days: b.every_days === null || b.every_days === '' || b.every_days === undefined ? null : Number(b.every_days),
    every_job: str(b.every_job, 200) || null,
    until_days: Number(b.until_days),
    end_action: (FLOW_ENDS as readonly string[]).includes(String(b.end_action)) ? (b.end_action as FlowEnd) : 'REPORT',
  };
  const err = checkFlow(flow);
  if (err) throw badRequest('BAD_FLOW', err);
  const before = await c.env.DB.prepare('SELECT * FROM kpp_flows WHERE id = ?').bind(id).first<FlowRow>();
  // Kênh của luồng: luồng cũ giữ kênh đang có; luồng mới theo kênh đang chọn ở trang.
  const salesChannel = before?.sales_channel ?? (b.sales_channel === 'oem' ? 'oem' : 'pp');
  const sort = before?.sort ?? ((await c.env.DB.prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS n FROM kpp_flows').first<{ n: number }>())?.n ?? 1);
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO kpp_flows (id, name, apply_on, steps_json, every_days, every_job, until_days, end_action, sort, active, updated_by, updated_at, sales_channel)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, apply_on = excluded.apply_on, steps_json = excluded.steps_json,
         every_days = excluded.every_days, every_job = excluded.every_job, until_days = excluded.until_days,
         end_action = excluded.end_action, active = 1, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    ).bind(id, flow.name, flow.apply_on, JSON.stringify(flow.steps), flow.every_days, flow.every_job, flow.until_days, flow.end_action, sort, auth.user.id, nowIso(), salesChannel),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: before ? 'KPP_FLOW_UPDATED' : 'KPP_FLOW_CREATED',
      entityType: 'KPP_FLOW',
      entityId: id,
      before: before ? toFlow(before) : undefined,
      after: flow,
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  ]);
  return ok(c, { id });
});

/** Tắt một luồng: khách đang đi luồng này vẫn chạy nốt, khách mới không vào nữa. */
kppRoutes.post('/flows/:id/off', requirePermission('dashboard.manager'), async (c) => {
  const auth = c.get('auth');
  const r = await c.env.DB.prepare('UPDATE kpp_flows SET active = 0, updated_by = ?, updated_at = ? WHERE id = ?')
    .bind(auth.user.id, nowIso(), c.req.param('id'))
    .run();
  if (!r.meta.changes) throw notFound('Không tìm thấy luồng');
  return ok(c, { id: c.req.param('id') });
});

/** Ngưỡng ngủ đông (ngày không đặt hàng); chu kỳ đặt lại mặc định dùng cấu hình chung đang có. */
kppRoutes.get('/settings', requirePermission('price.read'), async (c) => {
  return ok(c, await kppSettings(c.env.DB));
});

kppRoutes.put('/settings', requirePermission('dashboard.manager'), async (c) => {
  const auth = c.get('auth');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const dormant = Number(b.dormant_days);
  if (!Number.isInteger(dormant) || dormant < 15 || dormant > 365) throw badRequest('BAD_DAYS', 'Số ngày ngủ đông phải từ 15 đến 365');
  // Mỗi kênh một ngưỡng ngủ đông (07/12): Kênh OEM lưu khóa riêng.
  const key = b.channel === 'oem' ? 'kppDormantDaysOem' : 'kppDormantDays';
  await c.env.DB.prepare(
    `INSERT INTO app_settings (key, value_json, version, updated_by, updated_at) VALUES (?, ?, 1, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, version = version + 1, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
  )
    .bind(key, JSON.stringify(dormant), auth.user.id, nowIso())
    .run();
  return ok(c, await kppSettings(c.env.DB));
});

async function kppSettings(db: D1Database) {
  const rows = await db
    .prepare("SELECT key, value_json FROM app_settings WHERE key IN ('kppDormantDays', 'kppDormantDaysOem')")
    .all<{ key: string; value_json: string }>();
  const get = (k: string, d: number) => {
    const r = (rows.results ?? []).find((x) => x.key === k);
    return r ? Number(JSON.parse(r.value_json)) || d : d;
  };
  const config = await loadConfig(db);
  return { dormant_days: get('kppDormantDays', 90), dormant_days_oem: get('kppDormantDaysOem', 120), reorder_default_days: config.reorderDefaultCycleDays };
}

/* ------------------------------------------------------------------ Khách tiềm năng */

kppRoutes.get('/leads', requirePermission('price.read'), async (c) => {
  const auth = c.get('auth');
  const view = c.req.query('view') ?? 'mine';
  const where: string[] = ['l.deleted_at IS NULL'];
  const params: unknown[] = [];
  if (!isManager(auth)) {
    where.push('l.owner_id = ?');
    params.push(auth.user.id);
  } else if (view === 'unassigned') {
    where.push('l.owner_id IS NULL');
  } else if (view === 'mine') {
    where.push('l.owner_id IS NOT NULL');
  }
  const stage = c.req.query('stage');
  if (stage && (LEAD_STAGES as readonly string[]).includes(stage)) {
    where.push('l.stage = ?');
    params.push(stage);
  } else if (view !== 'unassigned') {
    where.push("l.stage <> 'WON'");
  }
  const lch = c.req.query('channel');
  if (lch === 'pp' || lch === 'oem') {
    where.push('l.channel = ?');
    params.push(lch);
  }
  const q = str(c.req.query('q'), 80);
  if (q) {
    where.push('(l.name LIKE ? OR l.code LIKE ? OR l.phone_text LIKE ? OR l.province LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = await c.env.DB.prepare(
    `SELECT l.id, l.code, l.name, l.phone_text, l.province, l.source, l.need, l.owner_id, u.display_name AS owner_name,
            l.stage, l.channel, l.next_date, l.last_care_at, l.created_at, l.customer_id,
            r.flow_id, f.name AS flow_name, r.start_date AS flow_start, r.done_day AS flow_done, f.until_days AS flow_until
     FROM kpp_leads l
     LEFT JOIN users u ON u.id = l.owner_id
     LEFT JOIN kpp_flow_runs r ON r.lead_id = l.id AND r.status = 'ACTIVE'
     LEFT JOIN kpp_flows f ON f.id = r.flow_id
     WHERE ${where.join(' AND ')}
     ORDER BY CASE WHEN l.next_date IS NULL THEN 1 ELSE 0 END, l.next_date, l.created_at DESC LIMIT 500`,
  )
    .bind(...params)
    .all<Record<string, unknown>>();
  const today = vnDate();
  return ok(
    c,
    (rows.results ?? []).map((r) => ({
      ...r,
      flow_day: r.flow_start ? flowDay(String(r.flow_start), today) : null,
    })),
  );
});

kppRoutes.post('/leads', requirePermission('customer.create'), async (c) => {
  const auth = c.get('auth');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const name = str(b.name, 200);
  if (name.length < 2) throw badRequest('BAD_NAME', 'Tên khách tối thiểu 2 ký tự', { name: 'Tên khách tối thiểu 2 ký tự' });
  const phone = normalizePhone(str(b.phone_text, 30) || null);
  const dup = await dupPhone(c.env.DB, phone.normalized);
  if (dup) throw badRequest('DUPLICATE_PHONE', dup, { phone_text: dup });
  let ownerId: string | null = isManager(auth) ? str(b.owner_id, 60) || null : auth.user.id;
  if (ownerId && ownerId !== auth.user.id && !(await activeUser(c.env.DB, ownerId))) throw badRequest('BAD_OWNER', 'Sale được chọn không còn làm việc');
  if (!ownerId) ownerId = null;
  const id = newId();
  const now = nowIso();
  const stmts = [
    c.env.DB.prepare(
      `INSERT INTO kpp_leads (id, name, phone_text, phone_normalized, province, address, source, need, owner_id, assigned_at, stage, channel, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW', ?, ?, ?, ?)`,
    ).bind(id, name, phone.text, phone.normalized, str(b.province, 100) || null, str(b.address, 300) || null, str(b.source, 100) || null,
      str(b.need, 500) || null, ownerId, ownerId ? now : null, leadChannel(b.channel), auth.user.id, now, now),
  ];
  const flow = ownerId ? await flowFor(c.env.DB, 'LEAD_ASSIGNED', leadChannel(b.channel)) : null;
  if (flow) stmts.push(startRunStmt(c.env.DB, { lead_id: id }, flow.id, ownerId));
  await c.env.DB.batch(stmts);
  return created(c, await c.env.DB.prepare('SELECT id, code FROM kpp_leads WHERE id = ?').bind(id).first());
});

/** Dán cả danh sách data (tên, số điện thoại, tỉnh, nguồn): vào Data chưa chia, số trùng thì bỏ qua. */
kppRoutes.post('/leads/bulk', requirePermission('customer.reassign'), async (c) => {
  const auth = c.get('auth');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const rows = (Array.isArray(b.rows) ? b.rows : []) as Body[];
  if (!rows.length) throw badRequest('EMPTY', 'Chưa có dòng nào');
  if (rows.length > 500) throw badRequest('TOO_MANY', 'Mỗi lần tối đa 500 dòng');
  const added: string[] = [];
  const skipped: Array<{ name: string; reason: string }> = [];
  const seen = new Set<string>();
  const now = nowIso();
  const stmts: D1PreparedStatement[] = [];
  for (const r of rows) {
    const name = str(r.name, 200);
    if (name.length < 2) {
      skipped.push({ name, reason: 'Thiếu tên' });
      continue;
    }
    const phone = normalizePhone(str(r.phone_text, 30) || null);
    if (phone.normalized && seen.has(phone.normalized)) {
      skipped.push({ name, reason: 'Số điện thoại lặp trong danh sách' });
      continue;
    }
    const dup = await dupPhone(c.env.DB, phone.normalized);
    if (dup) {
      skipped.push({ name, reason: dup });
      continue;
    }
    if (phone.normalized) seen.add(phone.normalized);
    const id = newId();
    added.push(id);
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO kpp_leads (id, name, phone_text, phone_normalized, province, source, need, stage, channel, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'NEW', ?, ?, ?, ?)`,
      ).bind(id, name, phone.text, phone.normalized, str(r.province, 100) || null, str(r.source, 100) || null, str(r.need, 500) || null,
        leadChannel(r.channel ?? b.channel), auth.user.id, now, now),
    );
  }
  for (let i = 0; i < stmts.length; i += 50) await c.env.DB.batch(stmts.slice(i, i + 50));
  return ok(c, { added: added.length, skipped });
});

/** Chia data cho sale: khách vào luồng "khi chia data" ngay hôm nay. */
kppRoutes.post('/leads/assign', requirePermission('customer.reassign'), async (c) => {
  const auth = c.get('auth');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map((x) => String(x)))].filter(Boolean).slice(0, 300);
  if (!ids.length) throw badRequest('EMPTY', 'Chưa chọn khách nào');
  const owner = await activeUser(c.env.DB, str(b.owner_id, 60));
  if (!owner) throw badRequest('BAD_OWNER', 'Chưa chọn sale nhận data');
  const flowBy = { pp: await flowFor(c.env.DB, 'LEAD_ASSIGNED', 'pp'), oem: await flowFor(c.env.DB, 'LEAD_ASSIGNED', 'oem') };
  const chOf = new Map(
    ((await c.env.DB.prepare(`SELECT id, channel FROM kpp_leads WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<{ id: string; channel: string }>()).results ?? []).map(
      (r) => [r.id, r.channel === 'oem' ? ('oem' as const) : ('pp' as const)],
    ),
  );
  const now = nowIso();
  const stmts: D1PreparedStatement[] = [];
  for (const id of ids) {
    const flow = flowBy[chOf.get(id) ?? 'pp'];
    stmts.push(
      c.env.DB.prepare(
        "UPDATE kpp_leads SET owner_id = ?, assigned_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL AND stage <> 'WON'",
      ).bind(owner.id, now, now, id),
      endRunsStmt(c.env.DB, { lead_id: id }, 'Chia lại cho sale khác'),
    );
    if (flow) stmts.push(startRunStmt(c.env.DB, { lead_id: id }, flow.id, owner.id));
  }
  stmts.push(
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'KPP_LEAD_ASSIGNED',
      entityType: 'KPP_LEAD',
      entityId: ids.length === 1 ? ids[0] : 'bulk',
      after: { owner_id: owner.id, owner: owner.display_name, ids: ids.slice(0, 50) },
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  );
  for (let i = 0; i < stmts.length; i += 60) await c.env.DB.batch(stmts.slice(i, i + 60));
  return ok(c, { assigned: ids.length, owner: owner.display_name });
});

kppRoutes.get('/leads/:id', requirePermission('price.read'), async (c) => {
  const lead = await getLead(c, c.req.param('id'));
  const db = c.env.DB;
  const [logs, quotes, run, owner] = await Promise.all([
    db.prepare(
      `SELECT k.id, k.channel, k.result, k.content, k.next_date, k.created_at, u.display_name AS user_name
       FROM kpp_care_logs k LEFT JOIN users u ON u.id = k.user_id WHERE k.lead_id = ? ORDER BY k.created_at DESC LIMIT 100`,
    ).bind(lead.id).all(),
    listQuotes(db, { lead_id: lead.id }),
    runOf(db, { lead_id: lead.id }),
    lead.owner_id ? db.prepare('SELECT display_name FROM users WHERE id = ?').bind(lead.owner_id).first<{ display_name: string }>() : null,
  ]);
  return ok(c, { ...lead, owner_name: owner?.display_name ?? null, logs: logs.results ?? [], quotes, run });
});

kppRoutes.patch('/leads/:id', requirePermission('customer.update'), async (c) => {
  const lead = await getLead(c, c.req.param('id'));
  if (lead.stage === 'WON') throw badRequest('WON', 'Khách đã lên đơn, sửa ở hồ sơ khách hàng');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const sets: string[] = [];
  const vals: unknown[] = [];
  const set = (col: string, v: unknown) => {
    sets.push(`${col} = ?`);
    vals.push(v);
  };
  if ('name' in b) {
    const name = str(b.name, 200);
    if (name.length < 2) throw badRequest('BAD_NAME', 'Tên khách tối thiểu 2 ký tự');
    set('name', name);
  }
  if ('phone_text' in b) {
    const phone = normalizePhone(str(b.phone_text, 30) || null);
    const dup = await dupPhone(c.env.DB, phone.normalized, lead.id);
    if (dup) throw badRequest('DUPLICATE_PHONE', dup);
    set('phone_text', phone.text);
    set('phone_normalized', phone.normalized);
  }
  for (const [k, max] of [['province', 100], ['address', 300], ['source', 100], ['need', 500]] as const) {
    if (k in b) set(k, str(b[k], max) || null);
  }
  if ('channel' in b) set('channel', leadChannel(b.channel));
  const stmts: D1PreparedStatement[] = [];
  if ('stage' in b) {
    const stage = String(b.stage) as LeadStage;
    if (!(LEAD_STAGES as readonly string[]).includes(stage) || stage === 'WON') throw badRequest('BAD_STAGE', 'Bước không hợp lệ');
    if (stage === 'LOST') {
      const reason = str(b.lost_reason, 300);
      if (reason.length < 3) throw badRequest('MISSING_REASON', 'Ghi lý do không thành');
      set('lost_reason', reason);
      stmts.push(endRunsStmt(c.env.DB, { lead_id: lead.id }, 'Không thành: ' + reason));
    } else {
      set('lost_reason', null);
    }
    set('stage', stage);
  }
  if (!sets.length) throw badRequest('EMPTY', 'Không có gì để sửa');
  set('updated_at', nowIso());
  stmts.unshift(c.env.DB.prepare(`UPDATE kpp_leads SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, lead.id));
  await c.env.DB.batch(stmts);
  return ok(c, { id: lead.id });
});

/** Ghi một lần chăm: tự chuyển Mới vào → Đã liên hệ, đánh dấu việc luồng hôm nay đã làm, đặt ngày hẹn tiếp. */
kppRoutes.post('/leads/:id/care', requirePermission('activity.create'), async (c) => {
  const auth = c.get('auth');
  const lead = await getLead(c, c.req.param('id'));
  if (lead.stage === 'WON' || lead.stage === 'LOST') throw badRequest('CLOSED', 'Khách đã lên đơn hoặc không thành');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const channel = (CARE_CHANNELS as readonly string[]).includes(String(b.channel)) ? String(b.channel) : 'Khác';
  const result = str(b.result, 100);
  const content = str(b.content, 1000);
  const next = str(b.next_date, 10);
  if (!result) throw badRequest('MISSING_RESULT', 'Chọn kết quả lần chăm');
  if (content.length < 3) throw badRequest('MISSING_CONTENT', 'Ghi nội dung đã trao đổi');
  if (next && (!isDate(next) || next < vnDate())) throw badRequest('BAD_DATE', 'Ngày hẹn phải từ hôm nay trở đi');
  const now = nowIso();
  const stage: LeadStage = lead.stage === 'NEW' ? 'CONTACTED' : String(b.stage) === 'NEGOTIATING' ? 'NEGOTIATING' : lead.stage;
  const stmts = [
    c.env.DB.prepare(
      'INSERT INTO kpp_care_logs (id, lead_id, user_id, channel, result, content, next_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(newId(), lead.id, auth.user.id, channel, result, content, next || null, now),
    c.env.DB.prepare('UPDATE kpp_leads SET stage = ?, last_care_at = ?, next_date = ?, updated_at = ? WHERE id = ?').bind(
      stage, now, next || null, now, lead.id,
    ),
  ];
  const run = await runOf(c.env.DB, { lead_id: lead.id });
  if (run?.flow) {
    const done = flowDoneUpTo(run.flow, run.start_date, vnDate(), run.done_day);
    stmts.push(c.env.DB.prepare('UPDATE kpp_flow_runs SET done_day = ? WHERE id = ?').bind(done, run.id));
  }
  await c.env.DB.batch(stmts);
  return created(c, { stage });
});

/**
 * Lên đơn: khách tiềm năng thành khách hàng thật (mã KPP), rồi trang mở Tạo đơn có sẵn với khách này
 * (kèm hàng của báo giá nếu có). Không tạo đơn ở đây.
 */
kppRoutes.post('/leads/:id/convert', requirePermission('customer.create'), async (c) => {
  const auth = c.get('auth');
  const lead = await getLead(c, c.req.param('id'));
  if (lead.stage === 'WON' && lead.customer_id) return ok(c, { customer_id: lead.customer_id });
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  // Khách Kênh OEM không có cấp giá: thành khách dùng bảng giá riêng (chị Hoa 06/12).
  const oem = lead.channel === 'oem';
  const tierId = oem ? null : str(b.tier_id, 60);
  if (!oem && !tierId) throw badRequest('MISSING_TIER', 'Chọn cấp giá cho khách trước khi lên đơn', { tier_id: 'Chọn cấp giá' });
  const { id: customerId } = await createCustomer(
    c.env.DB,
    auth,
    {
      name: lead.name,
      phone_text: lead.phone_text,
      province: lead.province,
      address: lead.address,
      tier_id: tierId,
      source: lead.source ? `${lead.source} (${lead.code})` : `Khách tiềm năng ${lead.code}`,
      interested_products: lead.need,
      owner_id: lead.owner_id ?? auth.user.id,
      stage: 'NEGOTIATING',
    },
    { requestId: c.get('requestId'), ip: clientIp(c.req.raw.headers) },
  );
  const now = nowIso();
  await c.env.DB.batch([
    ...(oem ? [c.env.DB.prepare("UPDATE customers SET price_mode = 'CUSTOM' WHERE id = ?").bind(customerId)] : []),
    c.env.DB.prepare("UPDATE kpp_leads SET stage = 'WON', customer_id = ?, won_at = ?, next_date = NULL, updated_at = ? WHERE id = ?").bind(
      customerId, now, now, lead.id,
    ),
    // Việc "chăm sóc lần đầu" tạo kèm khách mới không cần nữa: sale đang lên đơn ngay.
    c.env.DB.prepare("UPDATE tasks SET status = 'CANCELLED', updated_at = ? WHERE customer_id = ? AND status = 'OPEN'").bind(now, customerId),
    c.env.DB.prepare('UPDATE kpp_quotes SET customer_id = ? WHERE lead_id = ? AND customer_id IS NULL').bind(customerId, lead.id),
    endRunsStmt(c.env.DB, { lead_id: lead.id }, 'Đã lên đơn'),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'KPP_LEAD_CONVERTED',
      entityType: 'KPP_LEAD',
      entityId: lead.id,
      after: { code: lead.code, customer_id: customerId },
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  ]);
  return ok(c, { customer_id: customerId });
});

/* ------------------------------------------------------------------ Báo giá (chỉ ghi lại) */

async function listQuotes(db: D1Database, by: { lead_id?: string; customer_id?: string }) {
  const col = by.lead_id ? 'q.lead_id' : 'q.customer_id';
  const rows = await db
    .prepare(
      `SELECT q.id, q.lead_id, q.customer_id, q.sent_via, q.note, q.items_json, q.total, q.created_at, u.display_name AS user_name,
              (SELECT COUNT(*) FROM kpp_quote_files f WHERE f.quote_id = q.id) AS file_count
       FROM kpp_quotes q LEFT JOIN users u ON u.id = q.user_id
       WHERE ${col} = ? AND q.deleted_at IS NULL ORDER BY q.created_at DESC LIMIT 50`,
    )
    .bind(by.lead_id ?? by.customer_id)
    .all<Record<string, unknown> & { items_json: string }>();
  return (rows.results ?? []).map(({ items_json, ...q }) => ({ ...q, items: JSON.parse(items_json || '[]') }));
}

kppRoutes.get('/quotes', requirePermission('price.read'), async (c) => {
  const leadId = c.req.query('lead_id');
  const customerId = c.req.query('customer_id');
  if (leadId) {
    await getLead(c, leadId);
    return ok(c, await listQuotes(c.env.DB, { lead_id: leadId }));
  }
  if (customerId) {
    await getCustomerLite(c, customerId);
    return ok(c, await listQuotes(c.env.DB, { customer_id: customerId }));
  }
  throw badRequest('MISSING', 'Thiếu khách');
});

/** Một báo giá kèm thông tin mã hàng, để trang Tạo đơn điền sẵn dòng hàng. */
kppRoutes.get('/quotes/:id', requirePermission('price.read'), async (c) => {
  const q = await c.env.DB.prepare('SELECT * FROM kpp_quotes WHERE id = ? AND deleted_at IS NULL')
    .bind(c.req.param('id'))
    .first<{ id: string; lead_id: string | null; customer_id: string | null; items_json: string; note: string | null }>();
  if (!q) throw notFound('Không tìm thấy báo giá');
  if (q.customer_id) await getCustomerLite(c, q.customer_id);
  else if (q.lead_id) await getLead(c, q.lead_id);
  const items = JSON.parse(q.items_json || '[]') as Array<{ product_id: string; qty: number | null; price: number | null }>;
  const ids = items.map((i) => i.product_id);
  const prods = ids.length
    ? (
        await c.env.DB.prepare(`SELECT id, sku, name, unit, pack_size FROM products WHERE id IN (${ids.map(() => '?').join(',')}) AND deleted_at IS NULL`)
          .bind(...ids)
          .all<{ id: string; sku: string; name: string; unit: string | null; pack_size: string | null }>()
      ).results ?? []
    : [];
  const byId = new Map(prods.map((p) => [p.id, p]));
  return ok(c, {
    id: q.id,
    customer_id: q.customer_id,
    note: q.note,
    items: items.filter((i) => byId.has(i.product_id)).map((i) => ({ product: byId.get(i.product_id), qty: i.qty, price: i.price })),
  });
});

kppRoutes.post('/quotes', requirePermission('price.read'), async (c) => {
  const auth = c.get('auth');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const leadId = str(b.lead_id, 60) || null;
  const customerId = str(b.customer_id, 60) || null;
  let lead: LeadRow | null = null;
  if (leadId) {
    lead = await getLead(c, leadId);
    if (lead.stage === 'WON' || lead.stage === 'LOST') throw badRequest('CLOSED', 'Khách đã lên đơn hoặc không thành');
  } else if (customerId) await getCustomerLite(c, customerId);
  else throw badRequest('MISSING', 'Thiếu khách');
  const raw = (Array.isArray(b.items) ? b.items : []) as Body[];
  const wanted = raw
    .map((i) => ({
      product_id: str(i.product_id, 60),
      qty: i.qty === '' || i.qty == null ? null : Number(i.qty),
      price: i.price === '' || i.price == null ? null : Math.round(Number(i.price)),
    }))
    .filter((i) => i.product_id);
  if (!wanted.length) throw badRequest('EMPTY', 'Chọn ít nhất một mã hàng khách quan tâm');
  if (wanted.length > 60) throw badRequest('TOO_MANY', 'Tối đa 60 mã một lần báo giá');
  for (const i of wanted) {
    if (i.qty !== null && !(Number.isFinite(i.qty) && i.qty > 0 && i.qty <= 100000)) throw badRequest('BAD_QTY', 'Số lượng không hợp lệ');
    if (i.price !== null && !(Number.isFinite(i.price) && i.price >= 0 && i.price <= 1e9)) throw badRequest('BAD_PRICE', 'Giá báo không hợp lệ');
  }
  const ids = [...new Set(wanted.map((i) => i.product_id))];
  const prods = (
    await c.env.DB.prepare(`SELECT id, sku, name FROM products WHERE id IN (${ids.map(() => '?').join(',')}) AND deleted_at IS NULL`)
      .bind(...ids)
      .all<{ id: string; sku: string; name: string }>()
  ).results ?? [];
  const byId = new Map(prods.map((p) => [p.id, p]));
  const items = wanted.filter((i) => byId.has(i.product_id)).map((i) => ({ ...i, sku: byId.get(i.product_id)!.sku, name: byId.get(i.product_id)!.name }));
  if (!items.length) throw badRequest('EMPTY', 'Mã hàng không có trong danh mục');
  const total = items.reduce((s, i) => s + (i.qty && i.price ? Math.round(i.qty * i.price) : 0), 0);
  const id = newId();
  const now = nowIso();
  const stmts = [
    c.env.DB.prepare(
      'INSERT INTO kpp_quotes (id, lead_id, customer_id, user_id, sent_via, note, items_json, total, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(id, leadId, lead?.customer_id ?? customerId, auth.user.id, str(b.sent_via, 40) || 'Zalo', str(b.note, 1000) || null, JSON.stringify(items), total, now),
  ];
  if (lead) {
    // Ghi báo giá = khách đã được báo giá; chuyển sang luồng "đã báo giá" (ngày 1 là ngày gửi báo giá, coi như đã làm).
    if (lead.stage === 'NEW' || lead.stage === 'CONTACTED') {
      stmts.push(c.env.DB.prepare("UPDATE kpp_leads SET stage = 'QUOTED', last_care_at = ?, updated_at = ? WHERE id = ?").bind(now, now, lead.id));
    }
    const flow = await flowFor(c.env.DB, 'QUOTED', lead.channel === 'oem' ? 'oem' : 'pp');
    const run = await runOf(c.env.DB, { lead_id: lead.id });
    if (flow && run?.flow_id !== flow.id) {
      stmts.push(endRunsStmt(c.env.DB, { lead_id: lead.id }, 'Đã báo giá, sang luồng báo giá'));
      stmts.push(startRunStmt(c.env.DB, { lead_id: lead.id }, flow.id, lead.owner_id, 1));
    }
  }
  await c.env.DB.batch(stmts);
  return created(c, { id, total });
});

const QUOTE_MIME = /^image\/(jpeg|png|webp)$/;
kppRoutes.post('/quotes/:id/files', requirePermission('price.read'), async (c) => {
  const auth = c.get('auth');
  const q = await c.env.DB.prepare('SELECT id, user_id FROM kpp_quotes WHERE id = ? AND deleted_at IS NULL').bind(c.req.param('id')).first<{ id: string; user_id: string }>();
  if (!q) throw notFound('Không tìm thấy báo giá');
  if (!isManager(auth) && q.user_id !== auth.user.id) throw forbidden();
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const mime = String(b.mime ?? '');
  const data = String(b.data ?? '').replace(/^data:[^,]*,/, '');
  if (!QUOTE_MIME.test(mime)) throw badRequest('BAD_FILE', 'Chỉ nhận ảnh JPG, PNG');
  if (!data || data.length > 1_400_000) throw badRequest('TOO_BIG', 'Ảnh quá lớn (tối đa khoảng 1 MB)');
  const n = (await c.env.DB.prepare('SELECT COUNT(*) AS n FROM kpp_quote_files WHERE quote_id = ?').bind(q.id).first<{ n: number }>())?.n ?? 0;
  if (n >= 10) throw badRequest('TOO_MANY', 'Mỗi báo giá tối đa 10 ảnh');
  const fid = newId();
  await c.env.DB.prepare('INSERT INTO kpp_quote_files (id, quote_id, name, mime, size, data, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(fid, q.id, str(b.name, 120), mime, Math.round((data.length * 3) / 4), data, auth.user.id, nowIso())
    .run();
  return ok(c, { id: fid });
});

kppRoutes.get('/quotes/:id/files', requirePermission('price.read'), async (c) => {
  const rows = await c.env.DB.prepare('SELECT id, name, mime, size FROM kpp_quote_files WHERE quote_id = ? ORDER BY created_at').bind(c.req.param('id')).all();
  return ok(c, rows.results ?? []);
});

kppRoutes.get('/quotes/:id/files/:fid', requirePermission('price.read'), async (c) => {
  const f = await c.env.DB.prepare('SELECT mime, data FROM kpp_quote_files WHERE id = ? AND quote_id = ?')
    .bind(c.req.param('fid'), c.req.param('id'))
    .first<{ mime: string; data: string }>();
  if (!f) throw notFound('Không tìm thấy ảnh');
  const bin = Uint8Array.from(atob(f.data), (ch) => ch.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=3600' } });
});

/* ------------------------------------------------------------------ Luồng của từng khách + việc hôm nay */

async function runOf(db: D1Database, target: { lead_id?: string; customer_id?: string }) {
  const col = target.lead_id ? 'r.lead_id' : 'r.customer_id';
  const r = await db
    .prepare(`SELECT r.*, f.name AS flow_name FROM kpp_flow_runs r JOIN kpp_flows f ON f.id = r.flow_id WHERE ${col} = ? AND r.status = 'ACTIVE' ORDER BY r.created_at DESC LIMIT 1`)
    .bind(target.lead_id ?? target.customer_id)
    .first<RunRow & { flow_name: string }>();
  if (!r) return null;
  const f = await db.prepare('SELECT * FROM kpp_flows WHERE id = ?').bind(r.flow_id).first<FlowRow>();
  const flow = f ? toFlow(f) : null;
  const today = vnDate();
  return { ...r, flow, day: flowDay(r.start_date, today), task: flow ? flowTask(flow, r.start_date, r.done_day, today) : null };
}

kppRoutes.get('/customers/:id/run', requirePermission('price.read'), async (c) => {
  await getCustomerLite(c, c.req.param('id'));
  return ok(c, await runOf(c.env.DB, { customer_id: c.req.param('id') }));
});

/** Đổi luồng cho một khách (hoặc dừng luồng khi flow_id rỗng). */
kppRoutes.post('/runs', requirePermission('activity.create'), async (c) => {
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const leadId = str(b.lead_id, 60);
  const customerId = str(b.customer_id, 60);
  let owner: string | null;
  if (leadId) {
    const lead = await getLead(c, leadId);
    if (lead.stage === 'WON' || lead.stage === 'LOST') throw badRequest('CLOSED', 'Khách đã lên đơn hoặc không thành');
    owner = lead.owner_id;
  } else if (customerId) owner = (await getCustomerLite(c, customerId)).owner_id;
  else throw badRequest('MISSING', 'Thiếu khách');
  const target = leadId ? { lead_id: leadId } : { customer_id: customerId };
  const flowId = str(b.flow_id, 60);
  const stmts = [endRunsStmt(c.env.DB, target, flowId ? 'Đổi luồng' : 'Dừng luồng')];
  if (flowId) {
    const f = await c.env.DB.prepare('SELECT id FROM kpp_flows WHERE id = ? AND active = 1').bind(flowId).first();
    if (!f) throw badRequest('BAD_FLOW', 'Luồng không còn dùng');
    stmts.push(startRunStmt(c.env.DB, target, flowId, owner));
  }
  await c.env.DB.batch(stmts);
  return ok(c, { ok: true });
});

/** Bấm "Xong" một việc luồng (khách hàng cũ, hoặc khách tiềm năng không cần ghi nhật ký). */
kppRoutes.post('/runs/:id/done', requirePermission('activity.create'), async (c) => {
  const auth = c.get('auth');
  const r = await c.env.DB.prepare("SELECT * FROM kpp_flow_runs WHERE id = ? AND status = 'ACTIVE'").bind(c.req.param('id')).first<RunRow>();
  if (!r) throw notFound('Luồng này đã kết thúc');
  if (!isManager(auth) && r.owner_id !== auth.user.id) throw forbidden();
  const f = await c.env.DB.prepare('SELECT * FROM kpp_flows WHERE id = ?').bind(r.flow_id).first<FlowRow>();
  if (!f) throw notFound('Không tìm thấy luồng');
  const done = flowDoneUpTo(toFlow(f), r.start_date, vnDate(), r.done_day);
  await c.env.DB.prepare('UPDATE kpp_flow_runs SET done_day = ? WHERE id = ?').bind(done, r.id).run();
  return ok(c, { done_day: done });
});

/**
 * Khách hàng cũ tự vào luồng: quá chu kỳ đặt lại → luồng "quá hạn đặt lại"; quá số ngày ngủ đông → luồng "ngủ đông".
 * Mỗi loại chỉ chạy một lần cho mỗi lần đặt hàng; khách đặt hàng lại thì luồng tự kết thúc.
 */
async function syncCustomerRuns(db: D1Database, ownerId: string | null) {
  const today = vnDate();
  const s = await kppSettings(db);
  // Mỗi kênh luồng riêng + ngưỡng ngủ đông riêng (07/12).
  const FL = {
    pp: { late: await flowFor(db, 'REORDER_LATE', 'pp'), dormant: await flowFor(db, 'DORMANT', 'pp'), days: s.dormant_days },
    oem: { late: await flowFor(db, 'REORDER_LATE', 'oem'), dormant: await flowFor(db, 'DORMANT', 'oem'), days: s.dormant_days_oem },
  };
  const ownerSql = ownerId ? 'AND c.owner_id = ?' : '';
  const ownerParams = ownerId ? [ownerId] : [];
  // Khách đã đặt lại sau ngày bắt đầu luồng: kết thúc luồng.
  await db
    .prepare(
      `UPDATE kpp_flow_runs SET status = 'ENDED', end_note = 'Khách đã đặt hàng', ended_at = ?
       WHERE status = 'ACTIVE' AND customer_id IN (
         SELECT r.customer_id FROM kpp_flow_runs r JOIN customers c ON c.id = r.customer_id
         WHERE r.status = 'ACTIVE' AND c.last_order_date >= r.start_date ${ownerSql})`,
    )
    .bind(nowIso(), ...ownerParams)
    .run();
  if (!FL.pp.late && !FL.pp.dormant && !FL.oem.late && !FL.oem.dormant) return;
  const rows = await db
    .prepare(
      `SELECT c.id, c.owner_id, c.last_order_date, COALESCE(c.reorder_cycle_days, ?) AS cycle, ${OEM_CUSTOMER} AS is_oem,
              (SELECT GROUP_CONCAT(f.apply_on) FROM kpp_flow_runs r JOIN kpp_flows f ON f.id = r.flow_id
                WHERE r.customer_id = c.id AND r.start_date > c.last_order_date) AS had,
              (SELECT COUNT(*) FROM kpp_flow_runs r WHERE r.customer_id = c.id AND r.status = 'ACTIVE') AS active_runs
       FROM customers c
       WHERE c.deleted_at IS NULL AND c.last_order_date IS NOT NULL AND c.stage <> 'LOST' ${ownerSql}`,
    )
    .bind(s.reorder_default_days, ...ownerParams)
    .all<{ id: string; owner_id: string | null; last_order_date: string; cycle: number; is_oem: number; had: string | null; active_runs: number }>();
  const stmts: D1PreparedStatement[] = [];
  for (const c of rows.results ?? []) {
    const { late, dormant, days: dormantDays } = FL[c.is_oem ? 'oem' : 'pp'];
    const days = daysBetween(c.last_order_date.slice(0, 10), today);
    const had = (c.had ?? '').split(',');
    let flow: KppFlow | null = null;
    if (days > dormantDays) flow = dormant && !had.includes('DORMANT') ? dormant : null;
    else if (days > c.cycle) flow = late && !had.includes('REORDER_LATE') ? late : null;
    if (!flow) continue;
    if (c.active_runs) {
      // Đang đi luồng quá hạn mà nay đã sang ngủ đông: đổi luồng; đang đi luồng khác (sale tự chọn) thì giữ.
      if (flow.apply_on !== 'DORMANT') continue;
      stmts.push(
        db
          .prepare(
            `UPDATE kpp_flow_runs SET status = 'ENDED', end_note = 'Sang ngủ đông', ended_at = ?
             WHERE customer_id = ? AND status = 'ACTIVE' AND flow_id IN (SELECT id FROM kpp_flows WHERE apply_on = 'REORDER_LATE')`,
          )
          .bind(nowIso(), c.id),
      );
      const other = await db
        .prepare(
          `SELECT COUNT(*) AS n FROM kpp_flow_runs r JOIN kpp_flows f ON f.id = r.flow_id
           WHERE r.customer_id = ? AND r.status = 'ACTIVE' AND f.apply_on <> 'REORDER_LATE'`,
        )
        .bind(c.id)
        .first<{ n: number }>();
      if (other?.n) continue;
    }
    stmts.push(startRunStmt(db, { customer_id: c.id }, flow.id, c.owner_id));
  }
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
}

export interface KppTodayItem {
  key: string;
  kind: 'lead' | 'customer';
  target_id: string;
  code: string | null;
  name: string;
  owner_name: string | null;
  run_id: string | null;
  source: 'flow' | 'appointment' | 'flow_end';
  flow_name: string | null;
  /** Luồng dùng cho tình huống nào (để Việc của tôi chia 4 cột); lịch hẹn = null. */
  apply_on: FlowApply | null;
  job: string;
  channel: string | null;
  detail: string;
  late: number;
  stage: string | null;
}

/** Việc hôm nay từ luồng chăm + lịch hẹn của khách tiềm năng (cả khách mới lẫn khách cũ). */
kppRoutes.get('/today', requirePermission('price.read'), async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  const ownerId = isManager(auth) && c.req.query('all') === '1' ? null : auth.user.id;
  await syncCustomerRuns(db, ownerId);
  const today = vnDate();
  const ownerSql = ownerId ? 'AND r.owner_id = ?' : '';
  const runs = await db
    .prepare(
      `SELECT r.*, f.name AS flow_name, u.display_name AS owner_name,
              COALESCE(l.name, cu.name) AS target_name, COALESCE(l.code, cu.code) AS target_code, l.stage AS lead_stage
       FROM kpp_flow_runs r
       JOIN kpp_flows f ON f.id = r.flow_id
       LEFT JOIN users u ON u.id = r.owner_id
       LEFT JOIN kpp_leads l ON l.id = r.lead_id
       LEFT JOIN customers cu ON cu.id = r.customer_id
       WHERE r.status = 'ACTIVE' ${ownerSql}`,
    )
    .bind(...(ownerId ? [ownerId] : []))
    .all<RunRow & { flow_name: string; owner_name: string | null; target_name: string; target_code: string | null; lead_stage: string | null }>();
  const flows = new Map((await loadFlows(db)).map((f) => [f.id, f]));
  const items: KppTodayItem[] = [];
  const ends: D1PreparedStatement[] = [];
  for (const r of runs.results ?? []) {
    const f = flows.get(r.flow_id);
    if (!f) continue;
    const t = flowTask(f, r.start_date, r.done_day, today);
    if (!t) continue;
    const base = {
      kind: (r.lead_id ? 'lead' : 'customer') as 'lead' | 'customer',
      target_id: (r.lead_id ?? r.customer_id)!,
      code: r.target_code,
      name: r.target_name,
      owner_name: r.owner_name,
      run_id: r.id,
      flow_name: f.name,
      apply_on: f.apply_on,
      stage: r.lead_stage,
    };
    if (t.kind === 'step') {
      items.push({
        ...base,
        key: 'f' + r.id,
        source: 'flow',
        job: t.job,
        channel: t.channel,
        detail: `Luồng "${f.name}" · ngày ${t.day}/${f.until_days}${t.late > 0 ? ` · trễ ${t.late} ngày` : ''}`,
        late: t.late,
      });
    } else if (t.action === 'REPORT') {
      items.push({
        ...base,
        key: 'e' + r.id,
        source: 'flow_end',
        job: 'Báo quản lý: quá hạn luồng chưa chốt',
        channel: null,
        detail: `Luồng "${f.name}" quá ${f.until_days} ngày. Đổi luồng, chốt hoặc chuyển Không thành.`,
        late: flowDay(r.start_date, today) - f.until_days,
      });
    } else {
      const note = `Quá ${f.until_days} ngày luồng "${f.name}"`;
      ends.push(db.prepare("UPDATE kpp_flow_runs SET status = 'ENDED', end_note = ?, ended_at = ? WHERE id = ?").bind(note, nowIso(), r.id));
      if (t.action === 'LOST' && r.lead_id) {
        ends.push(
          db
            .prepare("UPDATE kpp_leads SET stage = 'LOST', lost_reason = ?, updated_at = ? WHERE id = ? AND stage NOT IN ('WON','LOST')")
            .bind(note + ' chưa chốt', nowIso(), r.lead_id),
        );
      }
    }
  }
  if (ends.length) await db.batch(ends);
  // Lịch hẹn: khách tiềm năng có ngày hẹn chăm tới hôm nay (không trùng với việc luồng đã có).
  const appts = await db
    .prepare(
      `SELECT l.id, l.code, l.name, l.next_date, l.stage, u.display_name AS owner_name
       FROM kpp_leads l LEFT JOIN users u ON u.id = l.owner_id
       WHERE l.deleted_at IS NULL AND l.stage NOT IN ('WON','LOST') AND l.next_date IS NOT NULL AND l.next_date <= ? ${ownerId ? 'AND l.owner_id = ?' : ''}`,
    )
    .bind(today, ...(ownerId ? [ownerId] : []))
    .all<{ id: string; code: string; name: string; next_date: string; stage: string; owner_name: string | null }>();
  const withFlow = new Set(items.filter((i) => i.kind === 'lead').map((i) => i.target_id));
  for (const a of appts.results ?? []) {
    if (withFlow.has(a.id)) continue;
    const late = daysBetween(a.next_date, today);
    items.push({
      key: 'h' + a.id,
      kind: 'lead',
      target_id: a.id,
      code: a.code,
      name: a.name,
      owner_name: a.owner_name,
      run_id: null,
      source: 'appointment',
      flow_name: null,
      apply_on: null,
      job: 'Chăm lại theo lịch hẹn',
      channel: null,
      detail: late > 0 ? `Hẹn ngày ${a.next_date.split('-').reverse().join('/')} · trễ ${late} ngày` : 'Hẹn hôm nay',
      late,
      stage: a.stage,
    });
  }
  items.sort((a, b) => (a.source === 'flow_end' ? -1 : 0) - (b.source === 'flow_end' ? -1 : 0) || b.late - a.late);
  return ok(c, items);
});

/** Vòng đời: khách tiềm năng theo bước + khách hàng theo nhóm mua. */
kppRoutes.get('/board', requirePermission('price.read'), async (c) => {
  const auth = c.get('auth');
  const db = c.env.DB;
  // Sale chỉ thấy khách mình; quản lý xem cả công ty hoặc một sale (?owner=).
  const ownerId = !isManager(auth) ? auth.user.id : str(c.req.query('owner'), 60) || null;
  const own = Boolean(ownerId);
  const today = vnDate();
  const s = await kppSettings(db);
  const chq = str(c.req.query('channel'), 5);
  const channel: Channel = chq === 'oem' || chq === 'pp' ? chq : 'all';
  const leads = await db
    .prepare(
      `SELECT l.id, l.code, l.name, l.stage, u.display_name AS owner_name FROM kpp_leads l LEFT JOIN users u ON u.id = l.owner_id
       WHERE l.deleted_at IS NULL AND l.owner_id IS NOT NULL AND l.stage <> 'WON' ${channel === 'all' ? '' : `AND l.channel = '${channel}'`} ${own ? 'AND l.owner_id = ?' : ''}
       ORDER BY l.updated_at DESC LIMIT 600`,
    )
    .bind(...(own ? [ownerId] : []))
    .all<{ id: string; code: string; name: string; stage: string; owner_name: string | null }>();
  const custs = await db
    .prepare(
      `SELECT c.id, c.code, c.name, c.stage, c.last_order_date, COALESCE(c.reorder_cycle_days, ?) AS cycle, u.display_name AS owner_name, ${OEM_CUSTOMER} AS is_oem
       FROM customers c LEFT JOIN users u ON u.id = c.owner_id
       WHERE c.deleted_at IS NULL AND c.last_order_date IS NOT NULL AND ${channelSql(channel)} ${own ? 'AND c.owner_id = ?' : ''} LIMIT 1000`,
    )
    .bind(s.reorder_default_days, ...(own ? [ownerId] : []))
    .all<{ id: string; code: string; name: string; stage: string; last_order_date: string; cycle: number; owner_name: string | null; is_oem: number }>();
  const cols: Record<string, Array<{ id: string; kind: 'lead' | 'customer'; code: string; name: string; owner_name: string | null; info?: string }>> = {
    NEW: [], CONTACTED: [], QUOTED: [], SAMPLED: [], NEGOTIATING: [], FIRST: [], REGULAR: [], LATE: [], DORMANT: [], LOST_LEAD: [], LOST_CUSTOMER: [],
  };
  for (const l of leads.results ?? []) {
    (cols[l.stage === 'LOST' ? 'LOST_LEAD' : l.stage] ?? cols.NEW).push({ id: l.id, kind: 'lead', code: l.code, name: l.name, owner_name: l.owner_name });
  }
  for (const cu of custs.results ?? []) {
    const days = daysBetween(cu.last_order_date.slice(0, 10), today);
    const col = cu.stage === 'LOST' ? 'LOST_CUSTOMER' : days > (cu.is_oem ? s.dormant_days_oem : s.dormant_days) ? 'DORMANT' : days > cu.cycle ? 'LATE' : cu.stage === 'REGULAR' ? 'REGULAR' : 'FIRST';
    cols[col].push({ id: cu.id, kind: 'customer', code: cu.code, name: cu.name, owner_name: cu.owner_name, info: `${days} ngày chưa đặt` });
  }
  return ok(c, cols);
});

/* ------------------------------------------------------------------ Báo cáo + chỉ tiêu */

/** Báo cáo (quản lý: cả công ty hoặc một sale; sale: chỉ mình). Doanh số theo ngày kho xuất. */
kppRoutes.get('/report', requirePermission('price.read'), async (c) => {
  const auth = c.get('auth');
  const from = str(c.req.query('from'), 10);
  const to = str(c.req.query('to'), 10);
  if (!isDate(from) || !isDate(to) || from > to || daysBetween(from, to) > 366) throw badRequest('BAD_RANGE', 'Khoảng thời gian không hợp lệ');
  const owner = !isManager(auth) ? auth.user.id : str(c.req.query('owner'), 60) || null;
  const s = await kppSettings(c.env.DB);
  const ch = str(c.req.query('channel'), 5);
  const channel = ch === 'all' || ch === 'oem' ? ch : 'pp';
  return ok(c, await kppReport(c.env.DB, { from, to, owner, reorderDefault: s.reorder_default_days, dormantDays: s.dormant_days, dormantDaysOem: s.dormant_days_oem, channel }));
});

kppRoutes.get('/targets', requirePermission('dashboard.manager'), async (c) => {
  return ok(c, await loadKppTargets(c.env.DB, c.req.query('channel') === 'oem' ? 'oem' : 'pp'));
});

/** Cài đặt: chỉ tiêu doanh số tháng từng sale (đồng) + mức cần đạt các chỉ số. */
kppRoutes.put('/targets', requirePermission('dashboard.manager'), async (c) => {
  const auth = c.get('auth');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const targets: Record<string, number> = {};
  for (const [k, v] of Object.entries((b.targets ?? {}) as Body)) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > 1e12) throw badRequest('BAD_TARGET', 'Chỉ tiêu không hợp lệ');
    if (n > 0) targets[str(k, 60)] = n;
  }
  const thresholds: Record<string, number> = {};
  for (const k of Object.keys(DEFAULT_THRESHOLDS)) {
    const v = Number(((b.thresholds ?? {}) as Body)[k]);
    if (!Number.isFinite(v) || v < 0 || v > 1000) throw badRequest('BAD_THRESHOLD', 'Mức cần đạt không hợp lệ');
    thresholds[k] = v;
  }
  // Mỗi kênh mục tiêu riêng (07/12): ?channel / body.channel = 'oem' lưu khóa Kênh OEM, còn lại Kênh phân phối.
  const ch = b.channel === 'oem' ? 'oem' : 'pp';
  const keys = targetKeys(ch);
  const now = nowIso();
  const put = (key: string, value: unknown) =>
    c.env.DB.prepare(
      `INSERT INTO app_settings (key, value_json, version, updated_by, updated_at) VALUES (?, ?, 1, ?, ?)
       ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, version = version + 1, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    ).bind(key, JSON.stringify(value), auth.user.id, now);
  await c.env.DB.batch([
    put(keys.t, targets),
    put(keys.th, thresholds),
    auditStatement(c.env.DB, {
      actorId: auth.user.id,
      action: 'KPP_TARGETS_UPDATED',
      entityType: 'APP_SETTING',
      entityId: keys.t,
      after: { channel: ch, targets, thresholds },
      requestId: c.get('requestId'),
      ip: clientIp(c.req.raw.headers),
    }),
  ]);
  return ok(c, await loadKppTargets(c.env.DB, ch));
});

/* ---------- Khuyến mại (chị Hoa duyệt bản mẫu 06/12/2026) ---------- */

/** Danh sách chương trình kèm số theo dõi. Sale chỉ thấy số của khách mình. */
kppRoutes.get('/promotions', requirePermission('price.read'), async (c) => {
  const auth = c.get('auth');
  return ok(c, await promoList(c.env.DB, isManager(auth) ? null : auth.user.id));
});

/** Chương trình khách được hưởng khi lên đơn: đang bật, đúng thời gian, đúng cấp, chưa quá số lần mỗi khách. */
kppRoutes.get('/promotions/for-order', requirePermission('price.read'), async (c) => {
  const customerId = str(c.req.query('customer_id'), 60);
  const day = str(c.req.query('date'), 10) || vnDate();
  const orderId = str(c.req.query('order_id'), 60);
  if (!customerId || !isDate(day)) return ok(c, { items: [] });
  const cust = await c.env.DB.prepare('SELECT tier_id, price_mode FROM customers WHERE id = ?').bind(customerId).first<{ tier_id: string | null; price_mode: string | null }>();
  if (!cust) return ok(c, { items: [] });
  // Khách chỉ thấy chương trình đúng kênh mình (07/12): khách Kênh OEM = giá riêng, không cấp.
  const custCh = cust.price_mode === 'CUSTOM' && !cust.tier_id ? 'oem' : 'pp';
  const rows =
    (
      await c.env.DB.prepare(
        `SELECT p.*, (SELECT COUNT(*) FROM orders o WHERE o.customer_id = ? AND o.promotion_code = p.id AND o.deleted_at IS NULL
                  AND o.approval_status <> 'REJECTED' AND o.id <> ?) AS used
         FROM kpp_promotions p WHERE p.deleted_at IS NULL AND p.status = 'ACTIVE' AND p.channel = ? AND p.valid_from <= ? AND p.valid_to >= ?
         ORDER BY p.valid_to`,
      )
        .bind(customerId, orderId, custCh, day, day)
        .all<PromoRow & { used: number }>()
    ).results ?? [];
  const items = rows
    .map((r) => ({ ...promoOut(r), used: r.used }))
    .filter((p) =>
      custCh === 'oem'
        ? !p.customer_ids.length || p.customer_ids.includes(customerId)
        : !p.tier_ids.length || (cust.tier_id != null && p.tier_ids.includes(cust.tier_id)),
    )
    .filter((p) => !p.per_customer_limit || p.used < p.per_customer_limit);
  // Hết ngân sách quà thì không gợi ý nữa (giá trị quà tính như ở báo cáo: số tặng × giá chuẩn lúc lên đơn).
  const budgeted = items.filter((p) => p.gift_budget);
  const spent = new Map<string, number>();
  if (budgeted.length) {
    const qs = budgeted.map(() => '?').join(',');
    const r = await c.env.DB.prepare(
      `SELECT o.promotion_code AS code,
              SUM((CASE WHEN oi.is_gift = 1 THEN oi.qty ELSE COALESCE(oi.gift_qty, 0) END) * COALESCE(NULLIF(oi.base_price, 0),
                (SELECT pp.amount FROM product_prices pp WHERE pp.product_id = oi.product_id AND pp.tier_id = oi.tier_id_snapshot
                   AND pp.status = 'ACTIVE' ORDER BY pp.valid_from DESC LIMIT 1), 0)) AS v
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.deleted_at IS NULL AND o.approval_status <> 'REJECTED' AND o.promotion_code IN (${qs}) GROUP BY o.promotion_code`,
    )
      .bind(...budgeted.map((p) => p.id))
      .all<{ code: string; v: number }>();
    for (const x of r.results ?? []) spent.set(x.code, Number(x.v) || 0);
  }
  return ok(c, { items: items.filter((p) => !p.gift_budget || (spent.get(p.id) ?? 0) < p.gift_budget) });
});

function readPromo(b: Body) {
  const name = str(b.name, 120);
  if (!name) throw badRequest('NO_NAME', 'Nhập tên chương trình');
  const kind = str(b.kind, 20) as PromoKind;
  if (!PROMO_KINDS.includes(kind)) throw badRequest('BAD_KIND', 'Kiểu chương trình không hợp lệ');
  const from = str(b.valid_from, 10);
  const to = str(b.valid_to, 10);
  if (!isDate(from) || !isDate(to) || from > to) throw badRequest('BAD_RANGE', 'Thời gian chạy không hợp lệ');
  const config = b.config && typeof b.config === 'object' && !Array.isArray(b.config) ? b.config : {};
  const cfg = JSON.stringify(config);
  if (cfg.length > 4000) throw badRequest('BAD_CONFIG', 'Điều kiện chương trình quá dài');
  const channel = b.channel === 'oem' ? 'oem' : 'pp';
  const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x, 60)).filter(Boolean).slice(0, 300) : []);
  // Kênh phân phối áp theo cấp khách; Kênh OEM áp theo khách chọn. Phần không thuộc kênh để rỗng.
  const tiers = channel === 'pp' ? list(b.tier_ids) : [];
  const customers = channel === 'oem' ? list(b.customer_ids) : [];
  const num = (v: unknown) => {
    if (v == null || v === '') return null;
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > 1e12) throw badRequest('BAD_NUMBER', 'Số nhập không hợp lệ');
    return n || null;
  };
  return { name, kind, cfg, tiers: JSON.stringify(tiers), customers: JSON.stringify(customers), channel, from, to, limit: num(b.per_customer_limit), budget: num(b.gift_budget) };
}

const promoAudit = (c: Context<AppEnv>, action: string, id: string, after: unknown) =>
  auditStatement(c.env.DB, {
    actorId: c.get('auth').user.id,
    action,
    entityType: 'KPP_PROMOTION',
    entityId: id,
    after,
    requestId: c.get('requestId'),
    ip: clientIp(c.req.raw.headers),
  });

kppRoutes.post('/promotions', requirePermission('dashboard.manager'), async (c) => {
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const v = readPromo(b);
  const id = newId();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO kpp_promotions (id, name, kind, config_json, tier_ids, valid_from, valid_to, per_customer_limit, gift_budget, status, created_by, created_at, updated_at, channel, customer_ids)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?)`,
    ).bind(id, v.name, v.kind, v.cfg, v.tiers, v.from, v.to, v.limit, v.budget, c.get('auth').user.id, now, now, v.channel, v.customers),
    promoAudit(c, 'KPP_PROMOTION_CREATED', id, v),
  ]);
  return created(c, { id });
});

kppRoutes.put('/promotions/:id', requirePermission('dashboard.manager'), async (c) => {
  const id = c.req.param('id');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const v = readPromo(b);
  const r = await c.env.DB.prepare(
    `UPDATE kpp_promotions SET name = ?, kind = ?, config_json = ?, tier_ids = ?, customer_ids = ?, channel = ?, valid_from = ?, valid_to = ?, per_customer_limit = ?, gift_budget = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(v.name, v.kind, v.cfg, v.tiers, v.customers, v.channel, v.from, v.to, v.limit, v.budget, nowIso(), id)
    .run();
  if (!r.meta.changes) throw notFound('Không tìm thấy chương trình');
  await promoAudit(c, 'KPP_PROMOTION_UPDATED', id, v).run();
  return ok(c, { id });
});

/** Bật / tắt chương trình. Tắt thì không gợi ý khi lên đơn nữa, đơn cũ vẫn giữ. */
kppRoutes.post('/promotions/:id/toggle', requirePermission('dashboard.manager'), async (c) => {
  const id = c.req.param('id');
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Body;
  const status = b.active ? 'ACTIVE' : 'OFF';
  const r = await c.env.DB.prepare('UPDATE kpp_promotions SET status = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
    .bind(status, nowIso(), id)
    .run();
  if (!r.meta.changes) throw notFound('Không tìm thấy chương trình');
  await promoAudit(c, 'KPP_PROMOTION_TOGGLED', id, { status }).run();
  return ok(c, { id, status });
});
