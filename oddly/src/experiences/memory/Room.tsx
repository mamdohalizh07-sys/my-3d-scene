/**
 * The room the player must remember. If you change it, change the answers in
 * score.ts: three candles, no book, the clock at 8:20, a crescent moon.
 */
export function Room({ className }: { className?: string }) {
  const hand = (deg: number, len: number) => [Math.sin((deg * Math.PI) / 180) * len, -Math.cos((deg * Math.PI) / 180) * len];
  const [hx, hy] = hand(250, 17); // 8:20, hour hand a third past eight
  const [mx, my] = hand(120, 26);
  return (
    <svg viewBox="0 0 800 480" className={className} role="img" aria-label="Room">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#17122b" /><stop offset="1" stopColor="#2a2050" /></linearGradient>
        <radialGradient id="flame"><stop offset="0" stopColor="#ffcf7a" stopOpacity=".55" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="800" height="480" fill="url(#wall)" />
      <path d="M0 370h800v110H0z" fill="#120e22" />
      <path d="M0 370h800" stroke="#4a3d80" strokeWidth="2" />
      {/* window, crescent */}
      <rect x="70" y="60" width="170" height="200" fill="#0a1230" stroke="#6c5cb0" strokeWidth="8" />
      <path d="M155 60v200M70 160h170" stroke="#6c5cb0" strokeWidth="5" />
      <path d="M212 84a26 26 0 1 0 8 40a21 21 0 1 1-8-40z" fill="#f1ecd2" />
      <g fill="#cfd8ff"><circle cx="100" cy="92" r="2" /><circle cx="125" cy="130" r="1.6" /><circle cx="95" cy="205" r="1.6" /><circle cx="190" cy="215" r="2" /></g>
      {/* clock, 8:20 */}
      <circle cx="400" cy="105" r="42" fill="#efe9ff" stroke="#8d6bff" strokeWidth="7" />
      {Array.from({ length: 12 }, (_, i) => {
        const [x, y] = hand(i * 30, 34);
        return <circle key={i} cx={400 + x} cy={105 + y} r={i % 3 ? 1.6 : 3} fill="#2a2050" />;
      })}
      <g stroke="#2a2050" strokeLinecap="round"><path d={`M400 105l${hx} ${hy}`} strokeWidth="6" /><path d={`M400 105l${mx} ${my}`} strokeWidth="3.5" /></g>
      {/* red door */}
      <rect x="610" y="110" width="130" height="260" fill="#8e2f45" stroke="#5b1b2b" strokeWidth="6" />
      <rect x="630" y="135" width="90" height="85" fill="none" stroke="#5b1b2b" strokeWidth="4" /><rect x="630" y="245" width="90" height="95" fill="none" stroke="#5b1b2b" strokeWidth="4" />
      <circle cx="627" cy="250" r="7" fill="#e3b45c" />
      {/* table, vase, candles */}
      <path d="M270 320h270v14H270z" fill="#6b4a35" /><path d="M290 334h14v96h-14zM506 334h14v96h-14z" fill="#573b2a" />
      <path d="M312 320c-14-22-14-44 4-54h18c18 10 18 32 4 54z" fill="#3d7fe0" />
      <g stroke="#5fbf8a" strokeWidth="3" fill="none"><path d="M325 266v-44M325 260l-18-34M325 260l18-30" /></g>
      <g fill="#e9a6ff"><circle cx="325" cy="218" r="9" /><circle cx="306" cy="222" r="8" /><circle cx="345" cy="226" r="8" /></g>
      {[[410, 52], [450, 36], [490, 46]].map(([x, h]) => (
        <g key={x}>
          <circle cx={x} cy={320 - h - 12} r="34" fill="url(#flame)" />
          <rect x={x - 6} y={320 - h} width="12" height={h} fill="#f4ead6" />
          <path d={`M${x} ${320 - h - 22}q8 12 0 19q-8-7 0-19z`} fill="#ffb54a" />
        </g>
      ))}
      {/* armchair and cat */}
      <path d="M70 330q0-40 40-40h70q40 0 40 40v90H70z" fill="#5a35b8" /><path d="M50 350q0-16 18-16t18 16v80H50zM204 350q0-16 18-16t18 16v80h-36z" fill="#6d45d2" /><path d="M86 372h118v34H86z" fill="#7d57e0" />
      <g fill="#0d0a16"><ellipse cx="146" cy="358" rx="38" ry="17" /><circle cx="112" cy="348" r="14" /><path d="M101 340l3-15 9 9zM114 335l11-8 1 14z" /><path d="M182 360q22-2 18-24" fill="none" stroke="#0d0a16" strokeWidth="7" strokeLinecap="round" /></g>
    </svg>
  );
}
