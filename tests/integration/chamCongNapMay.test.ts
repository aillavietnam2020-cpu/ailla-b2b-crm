import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, seedBusinessData, seedUsers, USERS, type TestContext } from '../helpers/app';

/** Nạp file máy chấm công: file chỉ có một số người thì không được xóa chấm công của người khác cùng kỳ. */
let ctx: TestContext;
beforeEach(async () => {
  ctx = createTestContext();
  await seedUsers(ctx.db);
  await seedBusinessData(ctx.db);
});

const URL = '/api/hub/chamcong/may';
const nap = (ma: string[], ngay: string[]) =>
  ctx.request(URL, {
    as: USERS.ceo,
    method: 'POST',
    body: { may: 'vp', tu: '2026-11-01', den: '2026-11-30', rows: ma.flatMap((m) => ngay.map((n) => ({ ma: m, ten: m, ngay: n, gio: ['08:00', '17:00'] }))), map: {} },
  });
const dong = async () => (await ctx.db.prepare("SELECT ma || ' ' || ngay AS k FROM cc_may WHERE may = 'vp' ORDER BY k").all<{ k: string }>()).results!.map((r) => r.k);

describe('Nạp file máy chấm công', () => {
  it('nạp thêm file của người khác không làm mất người đã nạp; nạp lại một người thì thay dòng của người đó', async () => {
    expect((await nap(['6', '00018'], ['2026-11-02', '2026-11-03'])).status).toBe(200);
    expect((await nap(['00014'], ['2026-11-02'])).status).toBe(200);
    expect(await dong()).toEqual(['00014 2026-11-02', '00018 2026-11-02', '00018 2026-11-03', '6 2026-11-02', '6 2026-11-03']);
    expect((await nap(['6'], ['2026-11-04'])).status).toBe(200);
    expect(await dong()).toEqual(['00014 2026-11-02', '00018 2026-11-02', '00018 2026-11-03', '6 2026-11-04']);
  });

  it('file nhiều người (trên 100 mã) vẫn nạp lại được', async () => {
    const ma = Array.from({ length: 130 }, (_, i) => 'M' + i);
    await nap(ma, ['2026-11-02']);
    expect((await nap(ma, ['2026-11-03'])).status).toBe(200);
    expect((await dong()).length).toBe(130);
  });
});
