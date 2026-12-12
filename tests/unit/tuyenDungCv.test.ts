import { describe, expect, it } from 'vitest';
import { driveFileId, folderKey, monthFolder } from '../../src/server/routes/tuyenDung';

describe('Tuyển dụng: thư mục CV trên Drive', () => {
  it('tên thư mục tháng theo kiểu chị đặt: Tháng 12', () => {
    expect(monthFolder('2026-12')).toBe('Tháng 12');
    expect(monthFolder('2027-01')).toBe('Tháng 1');
  });
  it('so tên thư mục bỏ hoa/thường và khoảng trắng thừa', () => {
    expect(folderKey('Sales B2B ')).toBe(folderKey('sales  b2b'));
    expect(folderKey('Sale B2B')).not.toBe(folderKey('Sales B2B'));
    expect(folderKey('THÁNG 12')).toBe(folderKey('Tháng 12'));
  });
  it('lấy mã file Drive từ link CV', () => {
    expect(driveFileId('https://drive.google.com/file/d/1R5Urxiy0Fv2ETlLniqTEYJgqXcbx2Q_H/view?usp=drivesdk')).toBe('1R5Urxiy0Fv2ETlLniqTEYJgqXcbx2Q_H');
    expect(driveFileId('https://drive.google.com/open?id=1R5Urxiy0Fv2ETlLniqTEYJgqXcbx2Q_H')).toBe('1R5Urxiy0Fv2ETlLniqTEYJgqXcbx2Q_H');
    expect(driveFileId('https://topcv.vn/abc')).toBeNull();
  });
});
