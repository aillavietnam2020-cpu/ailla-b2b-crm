import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Trang Phê duyệt (hub/src/pdcalc.js): gom việc chờ duyệt từ các nguồn và chỉ giữ việc người xem duyệt được. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T: any = new Function(
  `${readFileSync('hub/src/pdcalc.js', 'utf8')}
  return {pdBuild,pdFilter,pdCounts,pdAge,pdTs,pdRights,pdNeedCeo};`,
)();

const NOW = Date.parse('2026-10-27T10:00:00Z');
const S = {
  approvals: [
    { id: 'a1', entity_type: 'ORDER', entity_id: 'o1', rule_code: 'PRICE_OVERRIDE_MANAGER', required_role: 'MANAGER', status: 'PENDING', reason: 'Giá dưới bảng', requester_name: 'Sale A', entity_label: 'DH-01 · NPP Hà Nội', order_total: 5000000, created_at: '2026-10-26T10:00:00Z' },
    { id: 'a2', entity_type: 'ORDER', entity_id: 'o2', rule_code: 'DEBT_LIMIT_EXCEEDED', required_role: 'CEO', status: 'PENDING', reason: 'Vượt hạn mức nợ', requester_name: 'Sale B', created_at: '2026-10-27T08:00:00Z' },
    { id: 'a3', entity_type: 'ORDER', entity_id: 'o3', rule_code: 'X', required_role: 'MANAGER', status: 'APPROVED', created_at: '2026-10-20T08:00:00Z' },
  ],
  shipEdits: [{ id: 's1', order_id: 'o9', order_no: 'DH-09', customer_name: 'NPP X', reason: 'nhập nhầm 20 thành 2', status: 'CHO_DUYET', requested_by_name: 'Kho', requested_at: '2026-10-25 09:00:00' }],
  proposals: [{ id: 'p1', title: 'Giao bổ sung', entity_type: 'ORDER', entity_id: 'o1', status: 'PENDING', agent_name: 'Agent kho', created_at: '2026-10-27T09:00:00Z' }],
  gifts: [
    { id: 'g1', voucher_no: 'PQ-1', customer_name: 'NPP Y', status: 'CHO_DUYET', items: '[{"name":"Áo","qty":2}]', created_at: '2026-10-24T00:00:00Z' },
    { id: 'g2', voucher_no: 'PQ-2', status: 'DA_DUYET', created_at: '2026-10-24T00:00:00Z' },
  ],
  cash: [
    { id: 'c1', voucher_no: 'PC-1', customer_name: 'NPP Y', amount: 2000000, status: 'CHO_DUYET', created_by: 'u_mgr', created_by_name: 'Thảo', created_at: '2026-10-26T00:00:00Z' },
    { id: 'c2', voucher_no: 'PC-2', customer_name: 'NPP Z', amount: 1000000, status: 'CHO_DUYET', created_by: 'u_other', created_by_name: 'Sale', created_at: '2026-10-26T00:00:00Z' },
  ],
  pcCho: [{ id: 'pc1', dg: 'Cước xe NPP', t: 300000, ct: 'PC-2026-10-0001', k: 'NPP', by: 'Thảo', at: NOW - 2 * 3600e3 }],
  costsCho: [
    { id: 'cp1', note: 'Mua quạt', tien: 500000, by: 'Thảo', at: NOW - 3600e3, de: { cat: 'TBI', chac: true, ly: 'mua sắm thiết bị' } },
    { id: 'cp2', note: 'Khoản lạ', tien: 100000, by: 'Thảo', at: NOW - 3600e3, de: { cat: 'CHUA-ROAT', chac: false } },
  ],
  thuCho: [{ id: 't1', note: 'Khách lẻ CK', tien: 800000, by: 'Thảo', at: NOW - 600e3 }],
  hrDon: [
    { id: 'd1', ma: 'NV01', loai: 'Tạm ứng lương', tu: '2026-10-27', den: '2026-10-27', sl: 2000000, tt: 'cho', gui: '09:15:00 27/10/2026', by: 'Lan' },
    { id: 'd2', ma: 'NV02', loai: 'Nghỉ ốm', tt: 'duyet' },
  ],
  hrTu: [],
  staffName: (ma: string) => ({ NV01: 'Nguyễn Lan' } as Record<string, string>)[ma] ?? ma,
};

const kinds = (rows: Array<{ k: string }>) => [...new Set(rows.map((r) => r.k))].sort();
const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

describe('Phê duyệt: lọc theo quyền', () => {
  it('CEO thấy mọi việc chờ, bỏ việc đã xử lý', () => {
    const r = T.pdBuild(S, { role: 'CEO', uid: 'u_ceo', perms: ['order.approve.normal', 'order.approve.exception', 'order.accounting.confirm'], admin: true, ns: true });
    expect(kinds(r)).toEqual(['chi', 'don', 'dx', 'ns', 'thu', 'thuong', 'xuat']);
    expect(ids(r).filter((x) => x.startsWith('ap:'))).toEqual(['ap:a2']); // cấp Quản lý là việc của Quản lý, CEO chỉ thấy cấp CEO
    expect(r.some((x: { id: string }) => x.id === 'gi:g2' || x.id === 'dn:d2')).toBe(false);
  });

  it('quản lý duyệt đơn: không thấy yêu cầu cấp CEO, không thấy phiếu chi thưởng do mình lập, không thấy chi phí / nhân sự', () => {
    const r = T.pdBuild(S, { role: 'MANAGER', uid: 'u_mgr', perms: ['order.approve.normal'], admin: false, ns: false });
    expect(ids(r)).toEqual(['ap:a1', 'ca:c2', 'dx:p1', 'gi:g1', 'se:s1']);
  });

  it('quản lý có quyền duyệt ngoại lệ thì thấy cả yêu cầu cấp CEO', () => {
    const r = T.pdBuild(S, { role: 'MANAGER', uid: 'u_mgr', perms: ['order.approve.exception'], admin: false, ns: false });
    expect(ids(r).filter((x) => x.startsWith('ap:'))).toEqual(['ap:a1', 'ap:a2']);
    expect(r.some((x: { k: string }) => x.k === 'xuat' || x.k === 'thuong')).toBe(false);
  });

  it('kế toán (nhân viên + quyền xác nhận kế toán): chỉ phiếu chi, phiếu thu; không đơn hàng', () => {
    const r = T.pdBuild({ ...S, proposals: [] }, { role: 'EMPLOYEE', uid: 'u_kt', perms: ['order.accounting.confirm', 'order.approve.normal'], admin: false, ns: false });
    expect(kinds(r)).toContain('chi');
    expect(kinds(r)).toContain('thu');
    expect(r.some((x: { k: string }) => x.k === 'don')).toBe(false); // vai nhân viên: máy chủ không cho duyệt yêu cầu đơn
  });

  it('người duyệt nhân sự chỉ thấy đơn nhân sự (máy chủ đã lọc đề xuất theo người duyệt)', () => {
    const r = T.pdBuild({ ...S, proposals: [] }, { role: 'EMPLOYEE', uid: 'u_hr', perms: [], admin: false, ns: true });
    expect(ids(r)).toEqual(['dn:d1']);
    expect(r[0].nd).toBe('Nguyễn Lan');
    expect(r[0].tien).toBe(2000000);
    expect(r[0].act).toBe(''); // chưa có nút duyệt dùng chung: chỉ mở trang gốc
  });

  it('người không có quyền duyệt nào: danh sách trống', () => {
    expect(T.pdBuild({ ...S, proposals: [] }, { role: 'EMPLOYEE', uid: 'x', perms: ['debt.read.own'], admin: false, ns: false })).toEqual([]);
  });
});

describe('Phê duyệt: nội dung dòng', () => {
  const r = T.pdBuild(S, { role: 'CEO', uid: 'u_ceo', perms: ['order.approve.normal', 'order.approve.exception', 'order.accounting.confirm'], admin: true, ns: true });
  const by = (id: string) => r.find((x: { id: string }) => x.id === id);

  it('đơn hàng có số tiền, người gửi, mở đúng đơn gốc; yêu cầu cấp CEO ghi rõ', () => {
    expect(by('ap:a1')).toBeUndefined(); // cấp Quản lý: CEO không thấy (14/11)
    expect(by('ap:a2').loai).toContain('CEO duyệt');
  });

  it('chi phí chờ phân bổ: chỉ dòng web đoán chắc mới có nút Duyệt; phiếu thu xác nhận được trên dòng', () => {
    expect(by('cp:cp1').act).toBe('fn');
    expect(by('cp:cp2').act).toBe('');
    expect(by('th:t1').act).toBe('fn'); // xác nhận bằng hàm của trang gốc (cptXacNhan)
    expect(by('pc:pc1')).toMatchObject({ act: 'fn', tien: 300000 });
  });

  it('chờ lâu nhất lên đầu, đọc được giờ SQLite và giờ kiểu Việt Nam', () => {
    expect(r[0].id).toBe('gi:g1');
    expect(T.pdTs('2026-10-25 09:00:00')).toBe(Date.parse('2026-10-25T09:00:00Z'));
    expect(T.pdTs('09:15:00 27/10/2026')).toBe(Date.parse('2026-10-27T02:15:00Z'));
    expect(T.pdTs('không rõ')).toBe(0);
  });

  it('lọc theo loại và đếm', () => {
    expect(T.pdFilter(r, 'thuong').map((x: { id: string }) => x.id).sort()).toEqual(['ca:c1', 'ca:c2', 'gi:g1']);
    expect(T.pdCounts(r)).toMatchObject({ don: 1, xuat: 1, dx: 1, thuong: 3, chi: 3, thu: 1, ns: 1 });
    expect(T.pdAge(NOW - 30 * 60e3, NOW)).toBe('30 phút');
    expect(T.pdAge(NOW - 5 * 3600e3, NOW)).toBe('5 giờ');
    expect(T.pdAge(NOW - 3 * 864e5, NOW)).toBe('3 ngày');
  });
});

describe('Phê duyệt: ngưỡng chi phải CEO duyệt, tiền về, hàng trả lại', () => {
  const S2 = {
    th: 5_000_000,
    pcCho: [
      { id: 'p1', dg: 'Thuê kho', t: 6_000_000, at: NOW - 3600e3 },
      { id: 'p2', dg: 'Thuê kho đã qua Huệ', t: 7_000_000, at: NOW - 3600e3, ceoCho: 1, ktDuyet: 'Huệ' },
      { id: 'p3', dg: 'Cước nhỏ', t: 200_000, at: NOW - 3600e3 },
    ],
    cash: [
      { id: 'c1', status: 'CHO_DUYET', amount: 6_000_000, ceo_status: 'CHO', created_by: 'u_x', created_at: '2026-10-26T00:00:00Z' },
      { id: 'c2', status: 'CHO_DUYET', amount: 6_000_000, ceo_status: '', created_by: 'u_x', created_at: '2026-10-26T00:00:00Z' },
    ],
    ceoSpend: [{ kind: 'ship', id: 's1', no: 'PCVC2610-001', title: 'Xe 29C', amount: 5_500_000, created_at: '2026-10-27T00:00:00Z' }],
    payConfirm: [{ id: 'pm1', customer_name: 'NPP A', amount: 3_000_000, day: '2026-10-26', method: 'CHUYEN_KHOAN', entered_at: '2026-10-26T03:00:00Z' }],
    returns: [{ id: 'r1', return_no: 'TH-01', customer_name: 'NPP B', status: 'DA_NHAN_KHO', credit_amount: 400_000, kho_at: '2026-10-26T05:00:00Z' }],
  };
  const KT = { role: 'EMPLOYEE', uid: 'u_hue', perms: ['order.accounting.confirm'], admin: false, ns: false };
  const QL = { role: 'MANAGER', uid: 'u_thao', perms: ['order.approve.normal'], admin: false, ns: false };
  const CEO = { role: 'CEO', uid: 'u_ceo', perms: ['order.approve.normal', 'order.accounting.confirm'], admin: true, ns: false };

  it('quy tắc ngưỡng giống máy chủ', () => {
    expect(T.pdNeedCeo(5_000_000, 5_000_000, false)).toBe(true);
    expect(T.pdNeedCeo(4_999_999, 5_000_000, false)).toBe(false);
    expect(T.pdNeedCeo(9e9, 5_000_000, true)).toBe(false);
    expect(T.pdNeedCeo(9e9, 0, false)).toBe(false);
  });

  it('kế toán: thấy phiếu chưa duyệt (ghi rõ duyệt xong chuyển CEO), không thấy phiếu đã chuyển CEO; thấy tiền về, hàng trả lại', () => {
    const r = T.pdBuild(S2, KT);
    expect(ids(r)).toEqual(['pc:p1', 'pc:p3', 'pm:pm1', 'rt:r1']);
    expect(r.find((x: { id: string }) => x.id === 'pc:p1').loai).toContain('chuyển CEO');
    expect(r.find((x: { id: string }) => x.id === 'pc:p3').loai).toBe('Phiếu chi');
    expect(r.find((x: { id: string }) => x.id === 'pm:pm1')).toMatchObject({ k: 'tien', act: 'api', ok: 'Xác nhận', tien: 3_000_000 });
    expect(r.find((x: { id: string }) => x.id === 'rt:r1')).toMatchObject({ k: 'hoan', tien: 400_000 });
  });

  it('quản lý duyệt thưởng: không thấy phiếu thưởng đang chờ CEO', () => {
    expect(ids(T.pdBuild(S2, QL))).toEqual(['ca:c2']);
  });

  it('CEO: thấy mọi khoản chờ CEO có nhãn, cả phiếu chi vận chuyển từ ngưỡng', () => {
    const r = T.pdBuild(S2, CEO);
    const ceoRows = r.filter((x: { ceoCho?: boolean }) => x.ceoCho).map((x: { id: string }) => x.id).sort();
    expect(ceoRows).toEqual(['ca:c1', 'cs:ship:s1', 'pc:p2']);
    expect(r.find((x: { id: string }) => x.id === 'cs:ship:s1')).toMatchObject({ k: 'chi', act: 'api', src: 'ceo_ship', tien: 5_500_000 });
    expect(T.pdBuild(S2, { ...CEO, perms: ['order.approve.normal'] }).some((x: { k: string }) => x.k === 'hoan')).toBe(false); // hàng trả lại: chỉ người có quyền xác nhận kế toán (máy chủ)
  });
});

describe('Combo mới chờ kế toán nhập (Sản phẩm & combo, 28/10)', () => {
  const combo = [
    { channel: 'SHOPEE', sku: '2TL', orders: 3, first_day: '2026-10-22' },
    { channel: 'TIKTOK', sku: '3TVN', orders: 2, first_day: '2026-10-23' },
  ];
  it('CEO và kế toán thấy một dòng gộp, chỉ mở trang; người khác không thấy', () => {
    const r = T.pdBuild({ combo }, { role: 'CEO', uid: 'u', perms: [], admin: false, ns: false });
    expect(r).toEqual([expect.objectContaining({ k: 'combo', act: '', nd: '2 mã · 5 đơn chưa tính giá vốn', open: { page: 'spcombo' } })]);
    expect(T.pdBuild({ combo }, { role: 'EMPLOYEE', uid: 'u', perms: ['order.accounting.confirm'] })).toHaveLength(1);
    expect(T.pdBuild({ combo }, { role: 'MANAGER', uid: 'u', perms: ['order.approve.normal'] })).toHaveLength(0);
  });
});

describe('Phê duyệt: phiếu combo Digital (thêm combo mới / dừng chạy) và combo chờ mã MISA', () => {
  const cb = {
    cbPhieu: [{ id: 'ph1', ten: 'Sale 11/11', by: 'Ads', at: '2026-11-03T04:00:00Z', tt: 'cho', items: [{ loai: 'moi', id: 'n1' }, { loai: 'moi', id: 'n2' }, { loai: 'dung', id: 'd1' }] }],
    cbMisa: [{ id: 'n0', at: '2026-11-02T04:00:00Z' }],
  };
  it('kế toán thấy phiếu (duyệt được ngay trên dòng) và một dòng gộp combo chờ mã MISA', () => {
    const r = T.pdBuild(cb, { role: 'EMPLOYEE', uid: 'u', perms: ['order.accounting.confirm'] });
    expect(r).toEqual([
      expect.objectContaining({ id: 'cbmisa', k: 'cbdx', act: '', nd: '1 combo đã duyệt chưa có mã MISA' }),
      expect.objectContaining({ id: 'cbp:ph1', k: 'cbdx', src: 'cbPhieu', act: 'fn', nd: 'Sale 11/11', sub: '2 combo mới · 1 combo dừng chạy', by: 'Ads' }),
    ]);
  });
  it('người không phải kế toán không thấy', () => {
    expect(T.pdBuild(cb, { role: 'MANAGER', uid: 'u', perms: ['order.approve.normal'] })).toHaveLength(0);
  });
});

describe('hàng về lệch đơn mua (04/11)', () => {
  const lech = [
    { id: 'l1', po_id: 'po1', po_no: 'PM2609-001', supplier_name: 'MAMA', name: 'Sáp thơm hương đào', ordered: 2000, received: 2016, diff: 16, unit_price: 15000, status: 'CHO', kho_doc_no: 'PN2611-001', created_at: '2026-11-04T02:00:00Z' },
    { id: 'l2', po_id: 'po1', diff: -5, ordered: 10, received: 5, status: 'XONG', created_at: '2026-11-04T02:00:00Z' },
  ];
  it('người mua hàng thấy dòng đang chờ chốt, tiền phần lệch theo giá đơn; kho không thấy', () => {
    const rows = T.pdBuild({ mhLech: lech }, { role: 'MANAGER', perms: ['order.approve.normal'] });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ k: 'mh', src: 'mhLech', tien: 240000, act: 'fn', nd: 'PM2609-001 · MAMA' });
    expect(rows[0].sub).toMatch(/đặt 2000, nhận 2016 \(dư 16\)/);
    expect(T.pdBuild({ mhLech: lech }, { role: 'EMPLOYEE', perms: ['order.kho.process'] })).toHaveLength(0);
  });
});

describe('Mã bán Kênh phân phối chờ duyệt (05/11)', () => {
  const kppCode = [{ id: 'p1', sku: 'QUA-NOIDIEN', name: 'Nồi điện', kho: 'NOIDIEN', by_name: 'Sale A', orders: 1, created_at: '2026-11-05T02:00:00Z' }];
  it('Trưởng phòng (quyền duyệt đơn) và CEO thấy, bấm Duyệt mở hộp duyệt; kế toán không thấy', () => {
    const r = T.pdBuild({ kppCode }, { role: 'MANAGER', uid: 'u', perms: ['order.approve.normal'] });
    expect(r).toEqual([expect.objectContaining({ k: 'ma', src: 'kppCode', act: 'fn', nd: 'QUA-NOIDIEN · Nồi điện' })]);
    expect(T.pdBuild({ kppCode }, { role: 'CEO', uid: 'u', perms: [] })).toHaveLength(1);
    expect(T.pdBuild({ kppCode }, { role: 'EMPLOYEE', uid: 'u', perms: ['order.accounting.confirm'] })).toHaveLength(0);
  });
});

describe('Khuyến mại và combo TikTok mới chờ kế toán (16/11)', () => {
  const S = { kmCho: [{ id: 'k1', ten: 'Sale 11/11', ap: 'Tẩy lồng', gia: 99000, tu: '2026-11-11', by: 'Ads A', at: '2026-11-10T01:00:00Z' }], ttCho: [{ id: 't1', sku: '2TL', gom: '2 Tẩy lồng', by: 'Content B', at: '2026-11-10T02:00:00Z' }] };
  it('kế toán thấy cả hai, bấm mở hộp xử lý; Trưởng phòng không có quyền kế toán thì không thấy', () => {
    const r = T.pdBuild(S, { role: 'EMPLOYEE', uid: 'u', perms: ['order.accounting.confirm'] });
    expect(r.map((x: { k: string; src: string; act: string }) => [x.k, x.src, x.act])).toEqual([['km', 'kmCat', 'fn'], ['ttcb', 'ttCombo', 'fn']]);
    expect(T.pdBuild(S, { role: 'MANAGER', uid: 'u', perms: ['order.approve.normal'] })).toHaveLength(0);
  });
});

describe('Sửa giá chờ CEO duyệt (PRICE_CHANGE, chị Hoa 03/12)', () => {
  const ap = { id: 'pc1', entity_type: 'PRICE_CHANGE', entity_id: 'CHUNG', rule_code: 'ADJ_CREATE', required_role: 'CEO', status: 'PENDING', requester_name: 'Thảo', created_at: '2026-12-03T08:00:00Z', payload: { title: 'Thêm giá điều chỉnh: Tăng 2%', text: '+2% cho mọi sản phẩm', page: 'cr_dc' } };
  it('chỉ CEO thấy, mở đúng trang giá', () => {
    const ceo = T.pdBuild({ approvals: [ap] }, { role: 'CEO', perms: ['order.approve.normal', 'order.approve.exception'] });
    expect(ceo).toHaveLength(1);
    expect(ceo[0]).toMatchObject({ nd: 'Thêm giá điều chỉnh: Tăng 2%', sub: '+2% cho mọi sản phẩm', open: { page: 'cr_dc', path: '/admin/price-adjustments' } });
    expect(T.pdBuild({ approvals: [ap] }, { role: 'MANAGER', perms: ['order.approve.normal', 'order.approve.exception'] })).toHaveLength(0);
  });
});
