import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Ăn trưa, chuyên cần theo số đã chốt công (hub/src/chamcong.js). */
const src = readFileSync('hub/src/chamcong.js', 'utf8');
const ma = src.slice(src.indexOf('function ccTheoChot'), src.indexOf('{const o=PAGES.hr_bl'));
const q = { tienTrua: 25000, tienCC: 200000, ccLan: 3, ccNghi: 2 };
/* Chấm công: 18 ngày có chấm (1 ngày nửa buổi nghỉ không lương), 1 lễ, 1 phép; vắng 6 ngày. */
const e = { bua: 18, cc: false, congHL: 19.5, leHL: 1, phepHL: 1, nghi: 6, viPham: 1, xetCC: true };
const tinh = (c: object | null, ee: object = e, coCham = true) => {
  const f = new Function('CCL', 'HRD', `${ma};return ccLuong('NV1','2026-11')`) as (a: unknown, b: unknown) => { bua: number | null; cc: boolean | null };
  return f({ '2026-11': { q, by: { NV1: ee }, coCham } }, () => ({ cc: { '2026-11': c ? { NV1: c } : {} } }));
};
const goc = { cong: 19.5, le: 1, phep: 1, muon: 1 };

describe('Ăn trưa, chuyên cần theo chốt công', () => {
  it('chưa chốt, hoặc chốt mà không sửa: giữ đúng số của chấm công', () => {
    expect(tinh(null)).toMatchObject({ bua: 18, cc: false });
    expect(tinh(goc)).toMatchObject({ bua: 18, cc: false });
  });
  it('thêm công ngày máy hỏng: thêm bữa, đủ điều kiện thì được chuyên cần', () => {
    expect(tinh({ ...goc, cong: 25.5 })).toMatchObject({ bua: 24, cc: true });
    expect(tinh({ ...goc, cong: 22.5 })).toMatchObject({ bua: 21, cc: false });
  });
  it('bớt công thì bớt bữa; muộn quá số lần thì mất chuyên cần', () => {
    expect(tinh({ ...goc, cong: 17.5 }).bua).toBe(16);
    expect(tinh({ ...goc, cong: 25.5, muon: 4 }).cc).toBe(false);
  });
  it('ngày vắng đổi thành phép: không thêm bữa, bớt ngày nghỉ tính chuyên cần', () => {
    expect(tinh({ ...goc, cong: 23.5, phep: 5 })).toMatchObject({ bua: 18, cc: true });
  });
  it('người không có chấm công, gõ tay đủ công: tính theo số gõ', () => {
    const trong = { bua: null, cc: null, congHL: 0, leHL: 0, phepHL: 0, nghi: 22, xetCC: true };
    expect(tinh({ cong: 25, phep: 0, muon: 0 }, trong)).toMatchObject({ bua: 25, cc: true });
    expect(tinh(null, trong)).toMatchObject({ bua: null, cc: null });
    expect(tinh({ cong: 25, phep: 0, muon: 0 }, trong, false)).toMatchObject({ bua: null, cc: null });
  });
  it('lịch không xét chuyên cần: để Bảng lương xét theo số lần muộn như cũ', () => {
    expect(tinh({ ...goc, cong: 25.5 }, { ...e, xetCC: false }).cc).toBeNull();
  });
});
