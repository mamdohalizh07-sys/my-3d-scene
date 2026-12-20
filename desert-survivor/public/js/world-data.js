// بيانات العالم المشتركة بين الخادم والمتصفح.
// كل شيء هنا حتمي (deterministic): نفس البذرة = نفس الخريطة عند الجميع.

export const WORLD_SIZE = 400;          // طول ضلع الخريطة بالوحدات
export const HALF = WORLD_SIZE / 2;
export const GRID = 160;                 // عدد خلايا شبكة التضاريس في كل اتجاه
export const STEP = WORLD_SIZE / GRID;
export const LIMIT = HALF - 12;          // حدود الحركة
export const WATER_Y = -1.2;             // منسوب ماء الواحة
export const SPAWN = { x: 0, z: 30 };
export const DAY_LENGTH = 600;           // طول اليوم الكامل بالثواني (10 دقائق)

export const OASIS = { x: 105, z: 15, r: 24 };
export const VILLAGE = { x: -105, z: 20 };
export const CAVES = [
  { id: 0, x: -30, z0: -90, z1: -124, hw: 4.2 },
  { id: 1, x: 52, z0: -97, z1: -127, hw: 4.2 },
];

export const ZONES = {
  desert: 'الصحراء',
  oasis: 'الواحة',
  village: 'القرية المهجورة',
  mountains: 'الجبال والكهوف',
  cave: 'الكهف',
};

// ---------- أرقام عشوائية حتمية ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t) { return t * t * (3 - 2 * t); }

export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  const u = smooth(fx), v = smooth(fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, z, oct = 4) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += amp * noise2(x * f, z * f);
    n += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return s / n;
}

export function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// ---------- الكهوف ----------
// يرجع 1 داخل نفق الكهف و0 خارجه (مع تدرج عند الأطراف)
export function caveCarve(x, z) {
  let best = 0;
  for (const c of CAVES) {
    const dx = Math.abs(x - c.x);
    if (z > c.z0 + 16 || z < c.z1 - 4) continue;
    // ممر منحوت أمام المدخل يتسع تدريجياً
    const front = Math.max(0, z - c.z0);
    const across = 1 - smoothstep(c.hw + 1.5 + front * 0.25, c.hw + 5 + front * 0.4, dx);
    const along = (z <= c.z0 + 4 ? 1 : 1 - smoothstep(c.z0 + 4, c.z0 + 16, z)) *
      (z >= c.z1 ? 1 : 1 - smoothstep(c.z1, c.z1 - 4, z));
    best = Math.max(best, across * along);
  }
  return best;
}

export function caveAt(x, z) {
  for (const c of CAVES) {
    if (Math.abs(x - c.x) < c.hw + 0.5 && z < c.z0 && z > c.z1 - 1) return c;
  }
  return null;
}

// ---------- الارتفاع التحليلي ----------
export function rawHeight(x, z) {
  // كثبان رملية
  const duneMask = smoothstep(-82, -55, z);
  const dOasis = Math.hypot(x - OASIS.x, z - OASIS.z);
  const dVillage = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
  const flatOasis = smoothstep(OASIS.r + 4, OASIS.r + 34, dOasis);
  const flatVillage = smoothstep(30, 55, dVillage);
  const flatSpawn = smoothstep(8, 30, Math.hypot(x - SPAWN.x, z - SPAWN.z));
  const warp = fbm(x * 0.012 + 7.1, z * 0.012 - 3.3, 3) * 6;
  const ridge = 1 - Math.abs(Math.sin(x * 0.045 + z * 0.018 + warp));
  let dunes = (ridge * ridge * 5.5 + fbm(x * 0.03, z * 0.03, 3) * 4) * duneMask;
  dunes *= flatOasis * (0.25 + 0.75 * flatVillage) * (0.35 + 0.65 * flatSpawn);
  let h = dunes + fbm(x * 0.06, z * 0.06, 2) * 0.8;

  // منخفض الواحة
  if (dOasis < OASIS.r + 14) {
    const k = 1 - smoothstep(OASIS.r - 8, OASIS.r + 12, dOasis);
    h = h * (1 - k) + (-3.4 + dOasis * 0.06) * k;
  }

  // الجبال شمالاً
  const t = smoothstep(-74, -112, z);
  if (t > 0) {
    const r = 1 - Math.abs(fbm(x * 0.022 + 11, z * 0.022 + 5, 4) * 2 - 1);
    const m = t * (14 + 34 * r * r + 10 * fbm(x * 0.07, z * 0.07, 2));
    h = Math.max(h, h * (1 - t) + m);
  }

  // جبال تحيط بأطراف الخريطة لإخفاء الحافة
  const edge = Math.max(Math.abs(x), Math.abs(z));
  const e = smoothstep(HALF - 40, HALF - 6, edge);
  if (e > 0) h = h + e * (16 + 22 * fbm(x * 0.05 + 3, z * 0.05 + 9, 3));

  // نفق الكهف
  const cv = caveCarve(x, z);
  if (cv > 0) h = h * (1 - cv) + 0.4 * cv;
  return h;
}

// ---------- شبكة الارتفاعات (مطابقة لمثلثات الأرض المرسومة) ----------
let heights = null;
export function getHeights() {
  if (heights) return heights;
  const n = GRID + 1;
  heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      heights[j * n + i] = rawHeight(-HALF + i * STEP, -HALF + j * STEP);
    }
  }
  return heights;
}

export function groundHeight(x, z) {
  const H = getHeights();
  const n = GRID + 1;
  let fx = (x + HALF) / STEP, fz = (z + HALF) / STEP;
  fx = Math.min(GRID - 1e-4, Math.max(0, fx));
  fz = Math.min(GRID - 1e-4, Math.max(0, fz));
  const i = Math.floor(fx), j = Math.floor(fz);
  const u = fx - i, v = fz - j;
  const hA = H[j * n + i];          // (i, j)
  const hB = H[(j + 1) * n + i];    // (i, j+1)
  const hC = H[j * n + i + 1];      // (i+1, j)
  const hD = H[(j + 1) * n + i + 1];
  if (u + v <= 1) return hA + u * (hC - hA) + v * (hB - hA);
  return hD + (1 - u) * (hB - hD) + (1 - v) * (hC - hD);
}

export function zoneAt(x, z) {
  if (caveAt(x, z)) return 'cave';
  if (z < -72) return 'mountains';
  if (Math.hypot(x - OASIS.x, z - OASIS.z) < 58) return 'oasis';
  if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 58) return 'village';
  return 'desert';
}

// ---------- مباني القرية ----------
export function buildVillage() {
  const rnd = mulberry32(4242);
  const houses = [];
  const layout = [
    [-128, -4, 9, 7], [-112, -6, 7, 6], [-96, -3, 8, 8], [-80, 2, 6, 6],
    [-130, 14, 7, 9], [-84, 20, 8, 7], [-128, 34, 8, 7], [-112, 42, 9, 6],
    [-94, 40, 7, 7], [-80, 36, 6, 8], [-120, 56, 7, 6], [-98, 58, 8, 7],
  ];
  layout.forEach(([x, z, w, d], i) => {
    houses.push({
      id: i, x, z, w, d,
      h: 3.6 + rnd() * 1.6,
      ruined: rnd() < 0.35,
      door: Math.floor(rnd() * 4),
    });
  });
  // أسوار متهدمة
  const walls = [
    { x: -140, z: 20, w: 1, d: 40 },
    { x: -105, z: -16, w: 28, d: 1 },
    { x: -105, z: 70, w: 30, d: 1 },
  ];
  const wells = [
    { x: -104, z: 24, r: 1.3 },
    { x: 20, z: -20, r: 1.3 },
  ];
  return { houses, walls, wells };
}

// ---------- نقاط الموارد ----------
// الأنواع: palm (خشب + تمر)، tree (خشب)، rock (حجر)
export const NODE_INFO = {
  palm: { amount: 5, item: 'wood', label: 'نخلة', action: 'اقطع' },
  tree: { amount: 4, item: 'wood', label: 'شجرة سمر', action: 'اقطع' },
  rock: { amount: 6, item: 'stone', label: 'صخرة', action: 'اكسر' },
};
export const RESPAWN_MS = 90_000;

let nodesCache = null;
export function buildNodes() {
  if (nodesCache) return nodesCache;
  const rnd = mulberry32(1337);
  const village = buildVillage();
  const nodes = [];
  const ok = (x, z, minDist) => {
    if (Math.abs(x) > LIMIT - 8 || Math.abs(z) > LIMIT - 8) return false;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 6) return false;
    for (const n of nodes) if (Math.hypot(n.x - x, n.z - z) < minDist) return false;
    for (const h of village.houses) {
      if (Math.abs(x - h.x) < h.w / 2 + 2.5 && Math.abs(z - h.z) < h.d / 2 + 2.5) return false;
    }
    for (const w of village.wells) if (Math.hypot(x - w.x, z - w.z) < 4) return false;
    for (const c of CAVES) {
      if (Math.abs(x - c.x) < c.hw + 8 && z < c.z0 + 10 && z > c.z1 - 8 && !caveAt(x, z)) return false;
    }
    return true;
  };
  const add = (type, x, z, s) => {
    nodes.push({ id: nodes.length, type, x, z, s, r: rnd() * Math.PI * 2 });
  };
  const scatter = (type, count, gen, minDist, tries = 3000) => {
    let placed = 0;
    for (let t = 0; t < tries && placed < count; t++) {
      const p = gen();
      if (!p) continue;
      if (!ok(p.x, p.z, minDist)) continue;
      add(type, p.x, p.z, p.s ?? 0.8 + rnd() * 0.5);
      placed++;
    }
  };

  // نخيل حول الواحة
  scatter('palm', 34, () => {
    const a = rnd() * Math.PI * 2, d = OASIS.r + 2 + rnd() * 22;
    const x = OASIS.x + Math.cos(a) * d, z = OASIS.z + Math.sin(a) * d;
    if (groundHeight(x, z) < WATER_Y + 0.4) return null;
    return { x, z };
  }, 4.5);
  // نخيل قليل في القرية
  scatter('palm', 8, () => ({ x: VILLAGE.x + (rnd() - 0.5) * 80, z: VILLAGE.z + (rnd() - 0.5) * 80 }), 6);
  // أشجار سمر في الصحراء
  scatter('tree', 42, () => {
    const x = (rnd() - 0.5) * (WORLD_SIZE - 50), z = -60 + rnd() * 230;
    if (zoneAt(x, z) !== 'desert') return null;
    return { x, z };
  }, 10);
  // صخور في الصحراء
  scatter('rock', 30, () => {
    const x = (rnd() - 0.5) * (WORLD_SIZE - 50), z = -70 + rnd() * 240;
    if (zoneAt(x, z) === 'oasis') return null;
    return { x, z, s: 0.7 + rnd() * 0.7 };
  }, 8);
  // صخور عند سفوح الجبال
  scatter('rock', 40, () => {
    const x = (rnd() - 0.5) * (WORLD_SIZE - 50), z = -70 - rnd() * 45;
    const h = groundHeight(x, z);
    if (h > 12) return null;
    return { x, z, s: 0.8 + rnd() * 0.9 };
  }, 6);
  // صخور داخل الكهوف (حجر وفير)
  for (const c of CAVES) {
    for (let k = 0; k < 4; k++) {
      const z = c.z0 - 8 - k * ((c.z0 - c.z1 - 10) / 3);
      const x = c.x + (k % 2 ? 1 : -1) * (c.hw - 1.4);
      add('rock', x, z, 0.75);
    }
  }
  nodesCache = nodes;
  return nodes;
}

// مصادر الماء: بركة الواحة، الآبار، عين داخل الكهف الأول
export function waterSourceNear(x, z) {
  const d = Math.hypot(x - OASIS.x, z - OASIS.z);
  if (d < OASIS.r + 3.5 && groundHeight(x, z) < WATER_Y + 1.4) return { kind: 'pond', label: 'بركة الواحة' };
  for (const w of buildVillage().wells) {
    if (Math.hypot(x - w.x, z - w.z) < w.r + 2.2) return { kind: 'well', label: 'بئر' };
  }
  const c = CAVES[0];
  if (Math.hypot(x - c.x, z - (c.z1 + 2)) < 3.5) return { kind: 'spring', label: 'عين ماء' };
  return null;
}

// عوائق دائرية/مستطيلة للتصادم
let collidersCache = null;
export function buildColliders() {
  if (collidersCache) return collidersCache;
  const v = buildVillage();
  const boxes = [];
  for (const h of v.houses) boxes.push({ x: h.x, z: h.z, hw: h.w / 2, hd: h.d / 2 });
  for (const w of v.walls) boxes.push({ x: w.x, z: w.z, hw: w.w / 2, hd: w.d / 2 });
  for (const c of CAVES) {
    const len = c.z0 - c.z1;
    const mz = (c.z0 + c.z1) / 2;
    boxes.push({ x: c.x - c.hw - 1, z: mz, hw: 1, hd: len / 2 });
    boxes.push({ x: c.x + c.hw + 1, z: mz, hw: 1, hd: len / 2 });
    boxes.push({ x: c.x, z: c.z1 - 1, hw: c.hw + 2, hd: 1 });
  }
  const circles = [];
  for (const w of v.wells) circles.push({ x: w.x, z: w.z, r: w.r, node: -1 });
  for (const n of buildNodes()) {
    const r = n.type === 'rock' ? 1.1 * n.s : n.type === 'palm' ? 0.55 : 0.45;
    circles.push({ x: n.x, z: n.z, r, node: n.id });
  }
  collidersCache = { boxes, circles };
  return collidersCache;
}
