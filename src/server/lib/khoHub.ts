import { nowIso } from '@shared/datetime';

/**
 * Cất các dòng bị bớt khỏi dữ liệu chung của web vào bảng kho_hub (chị Hoa 19/12/2026: không xóa dữ liệu).
 * Dòng nhận diện theo id / key / k / ma / code; không có thì theo nguyên nội dung. Chỉ thêm, trùng thì bỏ qua.
 */
type Any = Record<string, unknown>;
const isObj = (v: unknown): v is Any => !!v && typeof v === 'object' && !Array.isArray(v);

async function fpOf(x: unknown): Promise<string> {
  if (isObj(x)) for (const k of ['id', 'key', 'k', 'ma', 'code']) if (typeof x[k] === 'string' || typeof x[k] === 'number') return `${k}:${x[k]}`;
  const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(JSON.stringify(x)));
  return 'h:' + [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Cất thẳng một số dòng (máy chủ tự cắt bớt danh sách). */
export async function catKhoHub(db: D1Database, path: string, items: unknown[]): Promise<number> {
  if (!items.length) return 0;
  const at = nowIso();
  const stmts: D1PreparedStatement[] = [];
  for (const x of items) stmts.push(db.prepare('INSERT OR IGNORE INTO kho_hub (path, fp, at, data) VALUES (?, ?, ?, ?)').bind(path, await fpOf(x), at, JSON.stringify(x)));
  for (let i = 0; i < stmts.length; i += 100) await db.batch(stmts.slice(i, i + 100));
  return items.length;
}

/** Cắt danh sách còn `keep` dòng cuối, phần bị cắt cất vào kho. Trả danh sách đã cắt. */
export async function catBotCuoi<T>(db: D1Database, path: string, list: T[], keep: number): Promise<T[]> {
  if (list.length <= keep) return list;
  await catKhoHub(db, path, list.slice(0, list.length - keep)).catch(() => 0);
  return list.slice(-keep);
}

async function bot(oldL: unknown[], newL: unknown[]): Promise<unknown[]> {
  const have = new Set<string>();
  for (const x of newL) have.add(await fpOf(x));
  const out: unknown[] = [];
  for (const x of oldL) if (!have.has(await fpOf(x))) out.push(x);
  return out;
}

/**
 * So bản cũ và bản mới của một ngăn dữ liệu chung: mọi dòng có ở bản cũ mà bản mới không còn (bị cắt bớt, bị xóa, bị thay)
 * thì cất vào kho. Xét danh sách ở tầng 1 và tầng 2 (vd. activity, notifs, cards, chat.<phòng>, fin.pblog) và trao đổi trong thẻ (cards[].chat).
 */
export async function catPhanBot(db: D1Database, ngan: string, oldD: unknown, newD: unknown): Promise<number> {
  if (!isObj(oldD) || !isObj(newD)) return 0;
  const lost: Array<[string, unknown[]]> = [];
  for (const [k, ov] of Object.entries(oldD)) {
    const nv = newD[k];
    if (Array.isArray(ov)) {
      // Ngăn không gửi lên (trang chỉ gửi một phần) thì không coi là bị bớt.
      if (!Array.isArray(nv)) continue;
      const nl = nv;
      if (ov.length && JSON.stringify(ov) !== JSON.stringify(nl)) lost.push([`${ngan}.${k}`, await bot(ov, nl)]);
      if (k === 'cards' && Array.isArray(nv)) {
        const nm = new Map(nv.filter(isObj).map((c) => [c.id, c]));
        const chat: unknown[] = [];
        for (const c of ov.filter(isObj)) {
          const n = nm.get(c.id);
          if (n && Array.isArray(c.chat) && c.chat.length) chat.push(...(await bot(c.chat, Array.isArray(n.chat) ? n.chat : [])).map((m) => ({ the: c.id, ...(isObj(m) ? m : { m }) })));
        }
        lost.push([`${ngan}.cards.chat`, chat]);
      }
    } else if (isObj(ov) && isObj(nv)) {
      for (const [k2, ov2] of Object.entries(ov)) {
        if (!Array.isArray(ov2) || !ov2.length) continue;
        const nv2 = nv[k2];
        if (!Array.isArray(nv2)) continue;
        const nl = nv2;
        if (JSON.stringify(ov2) !== JSON.stringify(nl)) lost.push([`${ngan}.${k}.${k2}`, await bot(ov2, nl)]);
      }
    }
  }
  let n = 0;
  for (const [p, items] of lost) n += await catKhoHub(db, p, items);
  return n;
}
