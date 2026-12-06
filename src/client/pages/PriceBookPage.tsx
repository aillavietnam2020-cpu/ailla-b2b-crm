import { useSearchParams } from 'react-router-dom';
import { PricesPage } from './PricesPage';
import { CustomerPricesPage } from './admin/CustomerPricesPage';
import { useAuth } from '../components/AuthProvider';

/**
 * Bảng giá một trang, hai phần (chị Hoa duyệt bản mẫu 06/12): giá theo cấp cho Kênh phân phối,
 * giá riêng từng khách cho Kênh OEM (trước là trang "Bảng giá Kênh OEM" riêng). Phần đang xem lưu ở ?kenh=.
 */
export function PriceBookPage() {
  const { me, can } = useAuth();
  const [params, setParams] = useSearchParams();
  const showOem = (me?.user.role ?? 'EMPLOYEE') !== 'EMPLOYEE' || can('debt.read.all');
  const oem = showOem && params.get('kenh') === 'oem';
  const pick = (k: 'pp' | 'oem') => {
    const p = new URLSearchParams(params);
    if (k === 'oem') p.set('kenh', 'oem');
    else p.delete('kenh');
    setParams(p, { replace: true });
  };
  return (
    <>
      {showOem && (
        <div className="dash-tabs" style={{ marginBottom: 12 }}>
          <button className={oem ? '' : 'on'} onClick={() => pick('pp')}>
            Kênh phân phối · giá theo cấp
          </button>
          <button className={oem ? 'on' : ''} onClick={() => pick('oem')}>
            Kênh OEM · giá riêng từng khách
          </button>
        </div>
      )}
      {oem ? <CustomerPricesPage /> : <PricesPage />}
    </>
  );
}
