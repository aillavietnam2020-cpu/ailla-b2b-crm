import { useSearchParams } from 'react-router-dom';

/**
 * Ô tích Kênh phân phối / Kênh OEM cho các danh sách chung hai kênh (chị Hoa duyệt bản mẫu 06/12).
 * Mặc định tích cả hai. Lưu ở ô ?kenh= trên đường dẫn để menu mở thẳng một kênh (kenh=pp | kenh=oem).
 */
export function useChannel() {
  const [params, setParams] = useSearchParams();
  const k = params.get('kenh');
  const pp = k !== 'oem';
  const oem = k !== 'pp';
  const set = (next: { pp: boolean; oem: boolean }) => {
    if (!next.pp && !next.oem) return;
    const p = new URLSearchParams(params);
    if (next.pp && next.oem) p.delete('kenh');
    else p.set('kenh', next.pp ? 'pp' : 'oem');
    setParams(p, { replace: true });
  };
  /** Giá trị gửi máy chủ: '' = cả hai kênh. */
  const channel = pp && oem ? '' : pp ? 'pp' : 'oem';
  return { pp, oem, channel, set };
}

export function ChannelTicks({ ch }: { ch: ReturnType<typeof useChannel> }) {
  return (
    <div className="dq-ticks" role="group" aria-label="Chọn kênh">
      <span className="muted">Loại khách:</span>
      <label>
        <input type="checkbox" checked={ch.pp} disabled={ch.pp && !ch.oem} onChange={(e) => ch.set({ pp: e.target.checked, oem: ch.oem })} />
        Kênh phân phối
      </label>
      <label>
        <input type="checkbox" checked={ch.oem} disabled={ch.oem && !ch.pp} onChange={(e) => ch.set({ pp: ch.pp, oem: e.target.checked })} />
        Kênh OEM
      </label>
    </div>
  );
}

export function ChannelTag({ oem }: { oem: boolean | number | null | undefined }) {
  return <span className={`dq-kt${oem ? ' oem' : ''}`}>{oem ? 'Kênh OEM' : 'Kênh phân phối'}</span>;
}

/** Mở một trang của khung chung (hub) khi trang này đang nằm trong khung, ví dụ trang nhập nợ đầu kỳ khách OEM. */
export function hubGo(page: 'gc_cn' | 'gc_don') {
  if (window.self !== window.top) window.parent.postMessage({ hubGo: page }, window.location.origin);
}
