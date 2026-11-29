import { useEffect, useRef, useState } from 'react';
import { ORGS, MY_ORG } from './data.js';

// Map of nearby nonprofits. Matched orgs light up orange with a route from you.
export default function Radar({ hits = [] }) {
  const ref = useRef(null);
  const [size, setSize] = useState({ W: 0, H: 0 });

  useEffect(() => {
    const el = ref.current;
    const ro = new ResizeObserver(() => setSize({ W: el.clientWidth, H: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { W, H } = size;
  const cx = W / 2, cy = H / 2;
  const rad = Math.max(10, Math.min(W, H) / 2 - 26);
  const sc = rad / 5;
  const small = W < 520;
  const pos = (o) => {
    const a = (o.a * Math.PI) / 180;
    return [cx + Math.cos(a) * o.d * sc, cy + Math.sin(a) * o.d * sc];
  };
  const others = Object.entries(ORGS).filter(([k]) => k !== MY_ORG);

  return (
    <div className="fig">
      <svg ref={ref} role="img" aria-label="Map of nearby nonprofits">
        {W > 0 && (
          <>
            {[1.5, 3, 4.5].map((r) => (
              <g key={r}>
                <circle cx={cx} cy={cy} r={r * sc} fill="none" stroke="var(--line)" strokeWidth="1.5" />
                <text x={cx + 4} y={cy - r * sc - 4} fontSize="12" fill="var(--mut)">{r} mi</text>
              </g>
            ))}
            {hits.map((k) => {
              if (!ORGS[k]) return null;
              const [x, y] = pos(ORGS[k]);
              return <line key={'l' + k} className="route-line" x1={cx} y1={cy} x2={x} y2={y} stroke="var(--or)" strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" />;
            })}
            {others.map(([k, o]) => {
              const [x, y] = pos(o);
              const on = hits.includes(k);
              const right = Math.cos((o.a * Math.PI) / 180) >= 0;
              return (
                <g key={k}>
                  <circle cx={x} cy={y} r={on ? 9 : 6} fill={on ? 'var(--or)' : 'var(--mut)'} opacity={on ? 1 : 0.45} />
                  {(on || !small) && (
                    <text x={x + (right ? 13 : -13)} y={y + 4} textAnchor={right ? 'start' : 'end'} fontSize={on ? 14 : 12} fontWeight={on ? 600 : 400} fill={on ? 'var(--ink)' : 'var(--mut)'}>
                      {o.s}
                    </text>
                  )}
                </g>
              );
            })}
            <circle cx={cx} cy={cy} r="13" fill="var(--teal2)" />
            <rect x={cx - 6} y={cy - 5} width="12" height="10" rx="1.5" fill="var(--panel)" />
            <text x={cx} y={cy + 30} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ink)">You</text>
          </>
        )}
      </svg>
    </div>
  );
}
