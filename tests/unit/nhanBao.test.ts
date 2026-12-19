import { describe, expect, it } from 'vitest';
import { chonNhanBao } from '../../src/server/lib/nhanBao';

const U = [
  { crm: 'ceo', title: 'CEO', role: 'admin' },
  { crm: 'ha', title: 'Quản đốc', role: 'truongphong' },
  { crm: 'duc', title: 'Trưởng kỹ thuật', role: 'truongphong' },
  { crm: 'hoi', title: 'Kỹ thuật sản xuất', role: 'nhanvien' },
  { crm: 'thao', title: 'Quản lý', role: 'truongphong' },
  { crm: 'uyen', title: 'Trưởng nhóm', role: 'lead' },
  { crm: 'cu', title: 'Quản đốc', role: 'truongphong', active: false },
];

describe('ai nhận báo theo chức vụ (CEO chốt 19/12)', () => {
  it('kho báo Quản đốc và Quản lý, không báo người nghỉ', () => expect(chonNhanBao(U, 'kho').sort()).toEqual(['ha', 'thao']));
  it('pha chế báo Trưởng kỹ thuật và Kỹ thuật sản xuất', () => expect(chonNhanBao(U, 'phache').sort()).toEqual(['duc', 'hoi']));
  it('không ai giữ chức vụ thì báo CEO', () => expect(chonNhanBao(U, 'tienve')).toEqual(['ceo']));
  it('trưởng nhóm phòng khác không bị báo việc kho', () => expect(chonNhanBao(U, 'kho')).not.toContain('uyen'));
});
