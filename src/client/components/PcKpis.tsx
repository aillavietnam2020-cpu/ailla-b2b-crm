import type { ReactNode } from 'react';

/** Dải ô số kiểu Pancake, giống trang Tổng quan Content/Marketing (chị Hoa 07/12): icon màu nhỏ, nhãn xám, số đậm vừa. */
const IC: Record<string, ReactNode> = {
  money: (<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /></>),
  up: <path d="M12 19V6M6.5 11.5L12 6l5.5 5.5" />,
  down: <path d="M12 5v13M6.5 12.5L12 18l5.5-5.5" />,
  check: (<><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12.2l2.4 2.4 4.6-5" /></>),
  alert: (<><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></>),
  users: (<><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M15.5 5.6a3 3 0 010 5.8M17.5 14.4c1.7.6 2.8 2.2 3 4.6" /></>),
  gift: (<><rect x="4" y="9" width="16" height="11" rx="1.5" /><path d="M4 13h16M12 9v11M12 9c-2-4-6-3-5 0M12 9c2-4 6-3 5 0" /></>),
  wallet: (<><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M16 12.5h2" /></>),
  cart: (<><path d="M3 4h2l2.4 11h10.2L20 8H6.2" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></>),
  target: (<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.5" /></>),
};

export type PcKpi = { label: string; value: ReactNode; color: string; icon: keyof typeof IC | string; tag?: string; title?: string; onClick?: () => void };

export function PcKpis({ items }: { items: PcKpi[] }) {
  return (
    <div className="pc-k" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((k) => (
        <div key={k.label} className={`pc-c${k.onClick ? ' clk' : ''}`} title={k.title} onClick={k.onClick}>
          <small>
            <span className="pc-ic" style={{ color: k.color, background: `${k.color}1f` }}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {IC[k.icon]}
              </svg>
            </span>
            {k.label}
          </small>
          <b>
            {k.value}
            {k.tag && <em style={{ color: k.color, background: `${k.color}1a` }}>{k.tag}</em>}
          </b>
        </div>
      ))}
    </div>
  );
}
