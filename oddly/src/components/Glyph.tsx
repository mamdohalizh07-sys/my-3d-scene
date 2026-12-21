import type { CategoryId } from "@/lib/categories";

export const hues: Record<CategoryId, string> = {
  mind: "#a06bff",
  mystery: "#7466ff",
  universe: "#4f8fff",
  challenge: "#3bbdf5",
  impossible: "#bd62ff",
};

/**
 * The three interlocking faces of a Penrose triangle. `hole` is the inner
 * triangle's side and `w` the width of a face; face k is face 0 turned by 120°.
 */
function penrose(hole = 34, w = 17) {
  const dir = (k: number) => [Math.cos((k * 2 * Math.PI) / 3), -Math.sin((k * 2 * Math.PI) / 3)];
  const at = (p: number[], ...steps: [number, number][]) =>
    steps.reduce(([x, y], [k, n]) => [x + dir(k)[0] * n, y + dir(k)[1] * n], p);
  const corner = at([100 - hole / 2, 100 + hole / (2 * Math.sqrt(3))]);
  return [0, 1, 2].map((k) => {
    const [d0, d1, d2] = [k, k + 1, k + 2];
    let p0 = corner;
    for (let i = 0; i < k; i++) p0 = at(p0, [i, hole]);
    const p1 = at(p0, [d0, hole]);
    const q1 = at(p1, [d0, w], [d1, -w]);
    const q2 = at(q1, [d1, hole + 3 * w]);
    return [p0, at(p1, [d0, w]), at(q2, [d1, w]), at(q2, [d1, w], [d0, w]), at(q1, [d0, w]), at(p0, [d2, w])]
      .map((v) => v.map((n) => n.toFixed(1)).join(","))
      .join(" ");
  });
}
const faces = penrose();

/** Each section's mark. Decorative: always sits beside its name. */
export function Glyph({ id, className = "" }: { id: CategoryId; className?: string }) {
  const hue = hues[id];
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden fill="none" stroke={hue} strokeWidth="1.2">
      {id === "mind" && (
        <g>
          {Array.from({ length: 9 }, (_, i) => (
            <ellipse key={i} cx={100 + Math.sin(i * 0.9) * i * 1.1} cy={100 + Math.cos(i * 0.9) * i * 1.1} rx={12 + i * 9} ry={9 + i * 9.4} opacity={1 - i * 0.08} className="g-spin" style={{ animationDelay: `${-i * 7}s`, animationDuration: `${30 + i * 9}s`, animationDirection: i % 2 ? "reverse" : "normal" }} />
          ))}
          <circle cx="100" cy="100" r="5" fill={hue} stroke="none" />
        </g>
      )}
      {id === "mystery" && (
        <g>
          {Array.from({ length: 13 }, (_, i) => (
            <path key={i} d={`M100 ${100 - 8} L${20 + i * 13.3} 195`} opacity={0.22 + (i % 3) * 0.12} />
          ))}
          <circle cx="100" cy="72" r="34" fill="var(--color-void)" />
          <path d="M88 98 L76 160 H124 L112 98" fill="var(--color-void)" />
          <circle cx="100" cy="72" r="48" opacity="0.45" className="g-breathe" />
          <circle cx="100" cy="72" r="62" opacity="0.25" className="g-breathe" />
          <circle cx="100" cy="72" r="4" fill={hue} stroke="none" />
        </g>
      )}
      {id === "universe" && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`rotate(${-24 + i * 9} 100 100)`}>
              <ellipse cx="100" cy="100" rx={34 + i * 18} ry={9 + i * 7} opacity={0.9 - i * 0.16} />
              <circle cx={100 + (34 + i * 18) * Math.cos(i * 1.9)} cy={100 + (9 + i * 7) * Math.sin(i * 1.9)} r={3.6 - i * 0.4} fill={hue} stroke="none" />
            </g>
          ))}
          <circle cx="100" cy="100" r="16" fill={hue} stroke="none" className="g-breathe" />
          {[[22, 40], [60, 22], [150, 30], [178, 66], [30, 150], [70, 178], [140, 172], [182, 140]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="1.3" fill={hue} stroke="none" />
          ))}
        </g>
      )}
      {id === "challenge" && (
        <g>
          <circle cx="100" cy="100" r="80" strokeDasharray="1.5 9" strokeWidth="9" />
          <circle cx="100" cy="100" r="62" strokeDasharray="250 140" strokeWidth="2.4" className="g-spin fast" />
          <circle cx="100" cy="100" r="48" strokeDasharray="90 212" strokeWidth="2.4" className="g-spin back" />
          <path d="M100 100 L100 58 M100 100 L128 116" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="100" cy="100" r="4" fill={hue} stroke="none" />
        </g>
      )}
      {id === "impossible" && (
        <g strokeLinejoin="round" transform="translate(0 14)">
          {faces.map((f, i) => (
            <polygon key={i} points={f} fill={hue} fillOpacity={0.1 + i * 0.22} />
          ))}
        </g>
      )}
    </svg>
  );
}
