import { useState } from 'react';
import { formatPhone } from '@shared/phone';

/** Ô số điện thoại: khách có nhiều số chỉ hiện số đầu, bấm "+N" mới hiện hết (chị Hoa 07/12). */
export function PhoneCell({ text, empty = '—' }: { text: string | null | undefined; empty?: string }) {
  const [all, setAll] = useState(false);
  if (!text) return <>{empty}</>;
  const parts = text.split(/\s*(?:[-,;/|]|\s{2,})\s*(?=\+?\d)/).map((x) => x.trim()).filter(Boolean);
  // Chỉ tách khi mỗi phần đủ một số (≥ 9 chữ số), tránh cắt "0968-673-987" thành ba.
  const nums = parts.every((x) => x.replace(/\D/g, '').length >= 9) ? parts : [text];
  if (nums.length < 2 || all) return <>{nums.map(formatPhone).join(' · ')}</>;
  return (
    <>
      {formatPhone(nums[0])}{' '}
      <button type="button" className="ph-more" title={nums.slice(1).map(formatPhone).join(' · ')} onClick={(e) => { e.stopPropagation(); setAll(true); }}>
        +{nums.length - 1}
      </button>
    </>
  );
}
