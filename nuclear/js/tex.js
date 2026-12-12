// Procedural PBR textures (generated at load; no external image files)
import * as THREE from 'three';

function hash2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
// tileable value noise
export function vnoise(x, y, period, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const p = period, m = (a) => ((a % p) + p) % p;
  const a = hash2(m(xi), m(yi), seed), b = hash2(m(xi + 1), m(yi), seed), c = hash2(m(xi), m(yi + 1), seed), d = hash2(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct, period, seed = 0, gain = 0.5) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f, period * f, seed + i * 17); n += amp; amp *= gain; f *= 2; }
  return s / n;
}
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function toTex(data, N, srgb, repeat = true) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = 8; t.needsUpdate = true; return t;
}
function normalFromHeight(h, N, strength) {
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = h[y * N + (x + N - 1) % N], r = h[y * N + (x + 1) % N], dn = h[((y + N - 1) % N) * N + x], up = h[((y + 1) % N) * N + x];
    const nx = (l - r) * strength, ny = (dn - up) * strength, il = 1 / Math.hypot(nx, ny, 1), o = (y * N + x) * 4;
    d[o] = (nx * il * 0.5 + 0.5) * 255; d[o + 1] = (ny * il * 0.5 + 0.5) * 255; d[o + 2] = (il * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  return toTex(d, N, false);
}
// generic builder: fn(u,v) -> {c:[r,g,b] 0..1, r: rough, h: height, m: metal}
function build(N, fn, nStrength) {
  const col = new Uint8Array(N * N * 4), rgh = new Uint8Array(N * N * 4), hgt = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x, s = fn(x / N, y / N);
    col[o * 4] = clamp(s.c[0]) * 255; col[o * 4 + 1] = clamp(s.c[1]) * 255; col[o * 4 + 2] = clamp(s.c[2]) * 255; col[o * 4 + 3] = 255;
    rgh[o * 4] = 0; rgh[o * 4 + 1] = clamp(s.r) * 255; rgh[o * 4 + 2] = clamp(s.m || 0) * 255; rgh[o * 4 + 3] = 255; // G=rough, B=metal (glTF)
    hgt[o] = s.h;
  }
  return { map: toTex(col, N, true), roughnessMap: toTex(rgh, N, false), normalMap: normalFromHeight(hgt, N, nStrength) };
}

// Cast-in-place concrete: mottled grey, stains, pores, formwork joints (texture spans 4m)
export function concrete(N = 1024, seed = 1, jk = 1) {
  return build(N, (u, v) => {
    const big = fbm(u * 3, v * 3, 4, 3, seed), mid = fbm(u * 12, v * 12, 4, 12, seed + 5), fine = vnoise(u * 180, v * 180, 180, seed + 9);
    const pores = hash2(Math.floor(u * 400), Math.floor(v * 400), seed) > 0.985 ? 1 : 0;
    const jointV = Math.min(Math.abs(u - 0.5), u, 1 - u) * 4, jointH = Math.min(v, 1 - v) * 4; // metres from joint
    const joint = 1 - sstep(0.0, 0.025, Math.min(jointV, jointH));
    const tie = (Math.hypot(((u * 4) % 1) - 0.25, ((v * 4) % 1) - 0.5) < 0.012) ? 1 : 0;
    let g = 0.56 + (big - 0.5) * 0.16 + (mid - 0.5) * 0.10 + (fine - 0.5) * 0.06;
    const stain = sstep(0.55, 0.8, fbm(u * 5 + 3, v * 2, 5, 5, seed + 2)); g -= stain * 0.12;
    const streak = sstep(0.62, 0.9, fbm(u * 40, v * 1.5, 3, 40, seed + 3)) * 0.07; g -= streak;
    g -= pores * 0.18 + joint * 0.12 * jk + tie * 0.2 * jk;
    const warm = (big - 0.5) * 0.04;
    return { c: [g * (1.0 + warm), g * 0.985, g * (0.955 - warm)], r: 0.82 + mid * 0.12 - stain * 0.06, h: mid * 0.5 + fine * 0.3 - pores * 0.8 - (joint * 0.6 + tie) * jk };
  }, 3);
}
// Weathered painted steel with rust streaks & patches
export function rustSteel(N = 1024, seed = 3, paint = [0.30, 0.31, 0.30]) {
  return build(N, (u, v) => {
    const n1 = fbm(u * 6, v * 6, 5, 6, seed), n2 = fbm(u * 24, v * 24, 4, 24, seed + 4);
    const streak = fbm(u * 30, v * 2, 4, 30, seed + 7);
    const rust = clamp(sstep(0.55, 0.72, n1 * 0.7 + n2 * 0.3) + sstep(0.58, 0.8, streak) * 0.6);
    const pit = vnoise(u * 300, v * 300, 300, seed + 2);
    const rc = [0.40 + n2 * 0.12, 0.18 + n2 * 0.06, 0.07 + n2 * 0.02];
    const dirt = (n2 - 0.5) * 0.08;
    const c = [mix(paint[0] + dirt, rc[0], rust), mix(paint[1] + dirt, rc[1], rust), mix(paint[2] + dirt, rc[2], rust)];
    // welded plate seams every 1/4
    const seam = 1 - sstep(0, 0.006, Math.min(Math.abs(((u * 4) % 1)), Math.abs(((v * 2) % 1))));
    return { c: c.map(x => x * (1 - seam * 0.3)), r: mix(0.55, 0.92, rust) + pit * 0.05, m: mix(0.35, 0.0, rust), h: rust * (0.4 + pit * 0.6) + seam * 0.5 };
  }, 4);
}
// Timber (oak/hardwood blocks): grain along U
export function wood(N = 512, seed = 5) {
  return build(N, (u, v) => {
    const grain = fbm(u * 2, v * 40, 4, 2, seed) * 0.6 + fbm(u * 1, v * 90, 3, 1, seed + 3) * 0.4;
    const ring = 0.5 + 0.5 * Math.sin((v * 60 + grain * 12) * 1.0);
    const plank = Math.floor(v * 4), pk = hash2(plank, 0, seed);
    const gap = 1 - sstep(0, 0.012, Math.abs(((v * 4) % 1) - 0.0));
    const w = 0.85 + (pk - 0.5) * 0.25;
    const weather = fbm(u * 8, v * 8, 3, 8, seed + 9);
    const base = [0.42 * w, 0.29 * w, 0.17 * w];
    const g = 0.8 + ring * 0.25 - weather * 0.15;
    return { c: [base[0] * g - gap * 0.15, base[1] * g - gap * 0.12, base[2] * g - gap * 0.08], r: 0.8 + weather * 0.15, h: ring * 0.4 + grain * 0.4 - gap };
  }, 3);
}
// Sand/soil/mud mixes. kind: 'sand' | 'mud' | 'soil' | 'gravel'
export function ground(kind, N = 1024, seed = 7) {
  const P = {
    sand: { a: [0.60, 0.51, 0.38], b: [0.51, 0.42, 0.31], r: 0.95, ns: 2.5 },
    soil: { a: [0.47, 0.37, 0.27], b: [0.36, 0.28, 0.20], r: 0.95, ns: 3.5 },
    mud: { a: [0.30, 0.25, 0.19], b: [0.20, 0.17, 0.13], r: 0.55, ns: 3 },
    gravel: { a: [0.55, 0.53, 0.50], b: [0.38, 0.36, 0.33], r: 0.9, ns: 6 },
    apron: { a: [0.58, 0.56, 0.52], b: [0.48, 0.46, 0.43], r: 0.88, ns: 2 },
  }[kind];
  return build(N, (u, v) => {
    const big = fbm(u * 4, v * 4, 5, 4, seed), mid = fbm(u * 16, v * 16, 4, 16, seed + 3);
    let pebble = 0;
    { const cx = u * 90, cy = v * 90, ix = Math.floor(cx), iy = Math.floor(cy);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const jx = ix + ox, jy = iy + oy; const pr = hash2(((jx % 90) + 90) % 90, ((jy % 90) + 90) % 90, seed + 11);
        if (pr < (kind === 'gravel' ? 0.95 : 0.25)) continue;
        const px = jx + hash2(jx, jy, seed + 12), py = jy + hash2(jx, jy, seed + 13), rr = 0.15 + pr * 0.25;
        const d = Math.hypot(cx - px, cy - py) / rr; if (d < 1) pebble = Math.max(pebble, Math.sqrt(1 - d * d));
      } }
    if (kind === 'gravel') { // dense stones
      const cx = u * 60, cy = v * 60; let best = 9, cell = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const jx = Math.floor(cx) + ox, jy = Math.floor(cy) + oy, m = (a) => ((a % 60) + 60) % 60;
        const px = jx + hash2(m(jx), m(jy), seed), py = jy + hash2(m(jx), m(jy), seed + 1), d = Math.hypot(cx - px, cy - py); if (d < best) { best = d; cell = hash2(m(jx), m(jy), seed + 2); } }
      pebble = clamp(1 - best * 1.3); const t = cell;
      return { c: P.a.map((x, i) => mix(P.b[i], x, t) * (0.6 + pebble * 0.5)), r: 0.85, h: pebble };
    }
    const t = clamp(big * 0.7 + mid * 0.5 - 0.1);
    let c = P.a.map((x, i) => mix(P.b[i], x, t) + (mid - 0.5) * 0.06);
    if (kind === 'apron') { const j = 1 - sstep(0, 0.01, Math.min(u % 0.5, v % 0.5, 0.5 - u % 0.5, 0.5 - v % 0.5)); c = c.map(x => x - j * 0.15 - sstep(0.6, 0.8, big) * 0.08); }
    c = c.map((x, i) => mix(x, [0.5, 0.47, 0.42][i], pebble * 0.5) - pebble * 0.02);
    return { c, r: P.r - (kind === 'mud' ? sstep(0.5, 0.7, big) * 0.35 : 0), h: big * 0.3 + mid * 0.4 + pebble * 0.8 };
  }, P.ns);
}
// tileable foam / turbulence texture (R channel)
export function foamTex(N = 512, seed = 21) {
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    const a = fbm(u * 8, v * 8, 5, 8, seed), b = fbm(u * 24, v * 24, 3, 24, seed + 1);
    const cells = Math.abs(fbm(u * 6, v * 6, 4, 6, seed + 2) - 0.5) * 2; // ridged: foam streaks
    const f = clamp(sstep(0.35, 0.85, a * 0.6 + b * 0.4) * (1 - cells * 0.7) + (1 - sstep(0.0, 0.12, cells)) * 0.5);
    const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = f * 255; d[o + 3] = 255;
  }
  return toTex(d, N, false);
}
// water normal map (sum of periodic waves)
export function waterNormals(N = 512) {
  const h = new Float32Array(N * N), waves = [];
  for (let i = 0; i < 40; i++) {
    const kx = Math.round((hash2(i, 1, 3) - 0.5) * 2 * (2 + i * 0.7)), ky = Math.round((hash2(i, 2, 3) - 0.5) * 2 * (2 + i * 0.7));
    if (!kx && !ky) continue; const k = Math.hypot(kx, ky); waves.push([kx, ky, 1 / Math.pow(k, 1.25), hash2(i, 3, 3) * 6.283]);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; const u = x / N * 6.2832, v = y / N * 6.2832; for (const w of waves) s += w[2] * Math.sin(w[0] * u + w[1] * v + w[3]); h[y * N + x] = s; }
  return normalFromHeight(h, N, 9);
}
// Crack mask (R) – branching dark cracks; G = reveal order (0 first .. 1 last)
export function crackTex(N = 1024, seed = 31) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  let rs = seed; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const segs = [];
  function crack(x, y, ang, len, w, t0, depth) {
    let t = t0;
    for (let i = 0; i < len; i++) {
      const nx = x + Math.cos(ang) * 6, ny = y + Math.sin(ang) * 6; t += 1;
      segs.push([x, y, nx, ny, w, t]); x = nx; y = ny; ang += (rnd() - 0.5) * 0.7; w *= 0.992;
      if (depth < 2 && rnd() < 0.035) crack(x, y, ang + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.6), len * 0.5, w * 0.7, t, depth + 1);
    }
  }
  for (let k = 0; k < 4; k++) { const a0 = rnd() * 6.28; const x0 = N * (0.42 + rnd() * 0.16), y0 = N * (0.42 + rnd() * 0.16);
    crack(x0, y0, a0, 85 + rnd() * 50, 13, 0, 0); crack(x0, y0, a0 + Math.PI + (rnd() - 0.5) * 0.6, 60 + rnd() * 40, 11, 0, 1); }
  const tmax = Math.max(...segs.map(s => s[5]));
  g.lineCap = 'round';
  // wet halo in B (blurred), then crack lines (R = line, G = reveal order)
  { const hc = document.createElement('canvas'); hc.width = hc.height = N; const hg = hc.getContext('2d'); hg.lineCap = 'round'; hg.strokeStyle = 'rgb(0,0,255)';
    for (const s of segs) { hg.lineWidth = s[4] * 5; hg.beginPath(); hg.moveTo(s[0], s[1]); hg.lineTo(s[2], s[3]); hg.stroke(); }
    g.filter = 'blur(18px)'; g.drawImage(hc, 0, 0); g.filter = 'none'; }
  g.globalCompositeOperation = 'lighter';
  for (const s of segs) { const ord = Math.round(s[5] / tmax * 255); g.strokeStyle = `rgb(255,${ord},0)`; g.lineWidth = s[4]; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke(); }
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
  t.userData = { segs: segs.map(s => [s[0] / N, s[1] / N, s[5] / tmax, s[4]]) }; return t;
}
// soft radial sprite for spray / particles
export function sprite(N = 64) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N); const t = new THREE.CanvasTexture(c); return t;
}
// caustics pattern (animated by sampling with two offsets in shader) – tileable
export function causticTex(N = 512, seed = 41) {
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 8, v = y / N * 8; let best = 9, second = 9;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const jx = Math.floor(u) + ox, jy = Math.floor(v) + oy, m = (a) => ((a % 8) + 8) % 8;
      const px = jx + hash2(m(jx), m(jy), seed), py = jy + hash2(m(jx), m(jy), seed + 1), dd = Math.hypot(u - px, v - py);
      if (dd < best) { second = best; best = dd; } else if (dd < second) second = dd; }
    const e = Math.pow(clamp(1 - (second - best) * 3.0), 6);
    const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = e * 255; d[o + 3] = 255;
  }
  return toTex(d, N, false);
}
