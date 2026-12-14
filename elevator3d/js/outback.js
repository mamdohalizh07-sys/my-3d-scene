// The Camel Pool — outback world: red desert, sky presets, the pool + trap yard, the town, tanks, utes, road train, camels (hero + instanced herd)
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import * as W from './world.js';
const { rng } = W;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const ctex = (c, srgb = true, rep = 1) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
export function mesh(g, m, x = 0, y = 0, z = 0, cast = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; }
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (r1, r2, h, m, seg = 24, x = 0, y = 0, z = 0, open = false) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), m, x, y, z);

/* ---------------- textures ---------------- */
function heightToNormal(H, size, s = 2) {
  const [c, g] = canvas(size, size); const im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const hx = H[y * size + (x + 1) % size] - H[y * size + (x - 1 + size) % size], hy = H[((y + 1) % size) * size + x] - H[((y - 1 + size) % size) * size + x];
    const nx = -hx * s, ny = -hy * s, l = Math.hypot(nx, ny, 1); const i = (y * size + x) * 4;
    im.data[i] = (nx / l * 0.5 + 0.5) * 255; im.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[i + 2] = 255 / l; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
function valueNoise(size, cells, seed) { const r = rng(seed); const G = []; for (let i = 0; i < cells * cells; i++) G.push(r());
  const out = new Float32Array(size * size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const a = G[(iy % cells) * cells + ix % cells], b = G[(iy % cells) * cells + (ix + 1) % cells], c = G[((iy + 1) % cells) * cells + ix % cells], d = G[((iy + 1) % cells) * cells + (ix + 1) % cells];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); out[y * size + x] = (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy; }
  return out; }
export const T = {};
function buildTextures() {
  // red sand: colour blotches + wind ripples
  const S = 512; const n1 = valueNoise(S, 8, 3), n2 = valueNoise(S, 32, 7), n3 = valueNoise(S, 128, 11);
  const [c, g] = canvas(S, S); const im = g.createImageData(S, S); const H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0; const v = n1[i] * 0.5 + n2[i] * 0.3 + n3[i] * 0.2;
    const rip = Math.sin((y * 0.9 + n2[i] * 40 + x * 0.12) * 0.55) * 0.5 + 0.5; H[i] = rip * 0.6 + n3[i] * 0.6;
    const k = 0.82 + v * 0.3 + (rip - 0.5) * 0.05; im.data[i * 4] = Math.min(255, 178 * k); im.data[i * 4 + 1] = Math.min(255, 84 * k); im.data[i * 4 + 2] = Math.min(255, 46 * k); im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); T.sand = ctex(c, true, 1); T.sandN = ctex(heightToNormal(H, S, 1.6), false, 1);
  // corrugated iron (vertical ribs) with rust
  const mkCorr = (base, rust, seed) => { const [c, g] = canvas(256, 256); const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${120 + r() * 60},${50 + r() * 25},${20},${r() * 0.25 * rust})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 4 + r() * 22, 3 + r() * 10, r() * 3, 0, 7); g.fill(); }
    for (let x = 0; x < 256; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fillRect(x, 0, 16, 256); }
    return ctex(c); };
  T.roofRust = mkCorr('#8a8f94', 1.0, 4); T.roofGalv = mkCorr('#a9b0b6', 0.25, 5); T.roofRed = mkCorr('#7d3b2b', 0.5, 6); T.roofGreen = mkCorr('#3f6b4f', 0.4, 8);
  const [cn, gn] = canvas(64, 64); const HC = new Float32Array(64 * 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) HC[y * 64 + x] = Math.sin(x / 64 * Math.PI * 8) * 0.5;
  T.corrN = ctex(heightToNormal(HC, 64, 3), false);
  // tank ribs (horizontal)
  const [ct, gt] = canvas(64, 256); gt.fillStyle = '#b8bec3'; gt.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 16) { const gr = gt.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, 'rgba(0,0,0,.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); gt.fillStyle = gr; gt.fillRect(0, y, 64, 16); }
  T.tank = ctex(ct);
  // weatherboard walls
  const mkWall = (col) => { const [c, g] = canvas(128, 128); g.fillStyle = col; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, y + 13, 128, 3); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, y, 128, 2); } return ctex(c); };
  T.wallCream = mkWall('#e8dcc0'); T.wallWhite = mkWall('#eeeeea'); T.wallBlue = mkWall('#b9c9cf'); T.wallGreen = mkWall('#c9d3b5'); T.wallPeach = mkWall('#e6c7a6');
  // pool water normal
  const PN = 256; const wv = new Float32Array(PN * PN); const r = rng(21); const waves = []; for (let i = 0; i < 18; i++) { const a = r() * 6.28, f = 1 + Math.floor(r() * 7); waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.28, 1 / f]); }
  for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) { let h = 0; for (const [kx, ky, ph, am] of waves) h += Math.sin((kx * x + ky * y) / PN * 6.283 + ph) * am; wv[y * PN + x] = h; }
  T.waterN = ctex(heightToNormal(wv, PN, 1.2), false);
  // soft round sprite (dust / water / stars)
  const [cs, gs] = canvas(64, 64); const gr = gs.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gs.fillStyle = gr; gs.fillRect(0, 0, 64, 64); T.dot = ctex(cs);
}

/* ---------------- materials ---------------- */
export const MO = {};
function buildMats() {
  MO.sand = std({ map: T.sand, normalMap: T.sandN, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1 });
  MO.galv = std({ color: 0xc9cfd4, metalness: 0.6, roughness: 0.38 });
  MO.white = std({ color: 0xf2f2ee, metalness: 0.3, roughness: 0.4 });
  MO.poolWall = std({ color: 0x1f56b8, roughness: 0.45, metalness: 0.1 });
  MO.poolRim = std({ color: 0xf4f6f8, roughness: 0.35, metalness: 0.2 });
  MO.poolIn = std({ color: 0x5aa9e6, roughness: 0.6, side: THREE.BackSide });
  MO.water = new THREE.MeshPhysicalMaterial({ color: 0x2c8fd6, roughness: 0.06, metalness: 0, normalMap: T.waterN, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: 0.88, envMapIntensity: 1.2 });
  MO.tank = std({ map: T.tank, color: 0xffffff, metalness: 0.55, roughness: 0.42 });
  MO.tankTop = std({ color: 0xa4abb1, metalness: 0.55, roughness: 0.45 });
  MO.wood = std({ color: 0x6b4a31, roughness: 0.9 });
  MO.trunk = std({ color: 0xd9d3c4, roughness: 0.8 });
  MO.leaf = std({ color: 0x6f8a55, roughness: 0.95 });
  MO.spin = std({ color: 0x8a9a5b, roughness: 1 });
  MO.spin2 = std({ color: 0x6d7d45, roughness: 1 });
  MO.dark = std({ color: 0x1a1c20, roughness: 0.6 });
  MO.glass = std({ color: 0x223040, roughness: 0.08, metalness: 0.3, envMapIntensity: 1.5 });
  MO.windowLit = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc06a, emissiveIntensity: 0 });
  MO.ute = std({ color: 0xf1f1ef, metalness: 0.45, roughness: 0.3 });
  MO.tyre = std({ color: 0x141414, roughness: 0.9 });
  MO.chrome = std({ color: 0xdddddd, metalness: 1, roughness: 0.2 });
  MO.red = std({ color: 0xb8322a, roughness: 0.5 });
  MO.brass = std({ color: 0xc9a14a, metalness: 1, roughness: 0.3 });
  MO.ac = std({ color: 0xe6e6e0, roughness: 0.5 });
  MO.hat = std({ color: 0x6b5236, roughness: 0.85 });
  MO.hatBand = std({ color: 0x2a1d12, roughness: 0.7 });
  MO.hose = std({ color: 0x2f7d3b, roughness: 0.6 });
  MO.trailer = std({ color: 0x9aa1a7, metalness: 0.6, roughness: 0.4 });
  MO.cab = std({ color: 0xc23b22, metalness: 0.4, roughness: 0.35 });
  MO.fibro = std({ color: 0xe9e2d0, roughness: 0.9 });
  for (const k of ['Rust', 'Galv', 'Red', 'Green']) MO['roof' + k] = std({ map: T['roof' + k], normalMap: T.corrN, normalScale: new THREE.Vector2(0.8, 0.8), metalness: 0.45, roughness: 0.5 });
  for (const k of ['Cream', 'White', 'Blue', 'Green', 'Peach']) MO['wall' + k] = std({ map: T['wall' + k], roughness: 0.85 });
}

/* ---------------- sky ---------------- */
export function buildSky(renderer) {
  const sky = new Sky(); sky.scale.setScalar(20000); const u = sky.material.uniforms;
  const pm = new THREE.PMREMGenerator(renderer); const skyScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(20000); skyScene.add(sky2);
  const PRE = {
    day: { elev: 38, az: 215, turb: 3.2, ray: 1.15, mie: 0.004, g: 0.8, sun: 0xfff4e2, si: 4.0, hemi: [0xbcd6f2, 0x8a4a2a, 0.4], fog: 0xd9c3a8, exp: 0.32, fogD: [250, 2600] },
    hot: { elev: 55, az: 200, turb: 4, ray: 1.0, mie: 0.005, g: 0.8, sun: 0xffffff, si: 4.2, hemi: [0xc8dcf2, 0x9a5532, 0.4], fog: 0xe2cdb0, exp: 0.3, fogD: [200, 2200] },
    sunset: { elev: 3.5, az: 262, turb: 6, ray: 2.6, mie: 0.008, g: 0.88, sun: 0xffa868, si: 2.6, hemi: [0x8f8fb5, 0x6a3422, 0.6], fog: 0xd09070, exp: 0.62, fogD: [200, 2200] },
    morning: { elev: 12, az: 80, turb: 4, ray: 1.6, mie: 0.005, g: 0.82, sun: 0xffe0b8, si: 3.6, hemi: [0xb3c8e6, 0x7a4026, 0.4], fog: 0xdcc2a6, exp: 0.36, fogD: [250, 2600] },
    night: { elev: -6, az: 250, turb: 2, ray: 0.5, mie: 0.002, g: 0.8, sun: 0xa9c0ff, si: 2.2, hemi: [0x6f88c8, 0x4a2a22, 1.5], fog: 0x1c2846, exp: 0.95, fogD: [150, 1800] },
  };
  const env = {}; const apply = (U, p) => { const phi = THREE.MathUtils.degToRad(90 - p.elev), th = THREE.MathUtils.degToRad(p.az); U.sunPosition.value.setFromSphericalCoords(1, phi, th);
    U.turbidity.value = p.turb; U.rayleigh.value = p.ray; U.mieCoefficient.value = p.mie; U.mieDirectionalG.value = p.g; if (U.cloudCoverage) { U.cloudCoverage.value = 0.12; U.cloudDensity.value = 0.35; } };
  for (const k in PRE) { apply(sky2.material.uniforms, PRE[k]); env[k] = pm.fromScene(skyScene, 0, 1, 30000).texture; }
  sky.userData = { PRE, env, set: (k) => apply(u, PRE[k]) };
  return sky;
}
export function buildDome() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x2f6fc4) }, mid: { value: new THREE.Color(0x8fbbe6) }, hor: { value: new THREE.Color(0xe9d6c0) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff2d8) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top, mid, hor, sunDir, sunCol; varying vec3 vD;
      void main(){ float h = max(vD.y, 0.0); vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.15, 0.75, h));
        float s = max(dot(normalize(vD), normalize(sunDir)), 0.0); c += sunCol * (pow(s, 600.0) * 6.0 + pow(s, 12.0) * 0.25);
        if (vD.y < 0.0) c = hor; gl_FragColor = vec4(c, 1.0);
 #include <colorspace_fragment>
 }` }); m.toneMapped = false;
  const d = new THREE.Mesh(new THREE.SphereGeometry(15000, 32, 16), m); d.frustumCulled = false; d.renderOrder = -1;
  const SK = { day: [0x2a66c0, 0x86b4e4, 0xe6d2bc], hot: [0x3a76c8, 0x9cc3ea, 0xeedcc4], morning: [0x3d6fb8, 0x9ab8de, 0xf0cfa8] };
  d.userData.set = (k, dir) => { const c = SK[k]; if (!c) return false; m.uniforms.top.value.setHex(c[0]); m.uniforms.mid.value.setHex(c[1]); m.uniforms.hor.value.setHex(c[2]); m.uniforms.sunDir.value.copy(dir); return true; };
  return d;
}
export function buildStars(n = 2500) {
  const r = rng(77); const p = []; const c = [];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = Math.asin(0.05 + r() * 0.95); const R = 9000; p.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); const b = 0.4 + r() * 0.6; c.push(b, b, b * (0.9 + r() * 0.15)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, map: T.dot, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
}

/* ---------------- terrain + vegetation ---------------- */
export function buildGround() {
  const g = new THREE.Group();
  const pg = new THREE.PlaneGeometry(6000, 6000, 1, 1); pg.rotateX(-Math.PI / 2);
  const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6000 / 9, uv.getY(i) * 6000 / 9);
  const ground = mesh(pg, MO.sand, 0, 0, 0, false); g.add(ground);
  // far macro tint: a second large plane with lower-frequency tiling blended by distance is costly; instead tint via vertex-free trick: dunes along the horizon
  const r = rng(5);
  const dune = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = 900 + r() * 1400; const m = mesh(dune, MO.sand, Math.cos(a) * d, -2, Math.sin(a) * d, false); m.scale.set(120 + r() * 260, 8 + r() * 26, 90 + r() * 160); m.rotation.y = r() * 3; g.add(m); }
  return g;
}
function spinifexGeo() { const g = new THREE.IcosahedronGeometry(1, 1); const P = g.attributes.position; const r = rng(9);
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); const k = 0.75 + r() * 0.5; P.setXYZ(i, P.getX(i) * k, Math.max(0, y) * (0.55 + r() * 0.25), P.getZ(i) * k); } g.computeVertexNormals(); return g; }
export function buildScrub(cx, cz, radius, n, seed, avoid = []) { // instanced spinifex clumps + a few low bushes
  const r = rng(seed); const g = new THREE.Group(); const geo = spinifexGeo();
  const a = new THREE.InstancedMesh(geo, MO.spin, n), b = new THREE.InstancedMesh(geo, MO.spin2, n); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let ia = 0, ib = 0;
  for (let i = 0; i < n * 2; i++) { const ang = r() * Math.PI * 2, d = Math.sqrt(r()) * radius; const x = cx + Math.cos(ang) * d, z = cz + Math.sin(ang) * d;
    if (avoid.some(([ax, az, ar]) => (x - ax) ** 2 + (z - az) ** 2 < ar * ar)) continue;
    const sc = 0.35 + r() * 0.6; q.setFromAxisAngle(V(0, 1, 0), r() * 6.28); m.compose(V(x, 0, z), q, s.set(sc * (1 + r() * 0.5), sc * (0.6 + r() * 0.5), sc * (1 + r() * 0.5)));
    if (r() < 0.55) { if (ia < n) a.setMatrixAt(ia++, m); } else if (ib < n) b.setMatrixAt(ib++, m); }
  a.count = ia; b.count = ib; a.receiveShadow = b.receiveShadow = true; a.castShadow = b.castShadow = true; g.add(a, b); return g;
}
export function gumTree(h = 7, seed = 1) {
  const r = rng(seed); const g = new THREE.Group();
  const tr = cyl(0.12, 0.22, h * 0.6, MO.trunk, 8, 0, h * 0.3, 0); tr.rotation.z = (r() - 0.5) * 0.25; g.add(tr);
  for (let i = 0; i < 3; i++) { const br = cyl(0.05, 0.09, h * 0.35, MO.trunk, 6); br.position.set((r() - 0.5) * 0.6, h * 0.62, (r() - 0.5) * 0.6); br.rotation.set((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9); g.add(br); }
  const lg = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 6; i++) { const l = mesh(lg, MO.leaf, (r() - 0.5) * h * 0.4, h * (0.72 + r() * 0.25), (r() - 0.5) * h * 0.4); l.scale.set(h * 0.16 + r(), h * 0.07 + r() * 0.3, h * 0.16 + r()); g.add(l); }
  return g;
}

/* ---------------- the pool + trap yard ---------------- */
export const POOL = { R: 2.9, H: 1.25, YARD: 15, GATE_Z: -15 };
export function buildPool() {
  const g = new THREE.Group(); const H = {};
  const { R, H: h } = POOL;
  g.add(cyl(R, R, h, MO.poolWall, 64, 0, h / 2, 0, true)); const inner = cyl(R - 0.02, R - 0.02, h, MO.poolIn, 64, 0, h / 2, 0, true); inner.castShadow = false; g.add(inner);
  const rim = mesh(new THREE.TorusGeometry(R, 0.07, 8, 96), MO.poolRim, 0, h, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const p = box(0.12, h, 0.08, MO.poolRim, Math.cos(a) * (R + 0.04), h / 2, Math.sin(a) * (R + 0.04)); p.rotation.y = -a; g.add(p); }
  const floor = mesh(new THREE.CircleGeometry(R, 48), MO.poolIn, 0, 0.02, 0, false); floor.rotation.x = -Math.PI / 2; floor.material = std({ color: 0x4f9fe0 }); g.add(floor);
  const water = mesh(new THREE.CircleGeometry(R - 0.03, 64), MO.water, 0, h - 0.12, 0, false); water.rotation.x = -Math.PI / 2; g.add(water); H.water = water;
  // ladder (A-frame) on the +x side
  const lad = new THREE.Group(); for (const s of [-1, 1]) { for (const z of [-0.25, 0.25]) { const rl = cyl(0.025, 0.025, 1.8, MO.chrome, 8); rl.position.set(s * 0.45, 0.85, z); rl.rotation.z = s * 0.45; lad.add(rl); } }
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) lad.add(box(0.18, 0.03, 0.5, MO.white, s * (0.45 - i * 0.12) * 1.0 + s * 0.05, i * 0.33, 0));
  lad.position.set(R + 0.05, 0, 0); g.add(lad);
  g.userData.H = H; return g;
}
function railPanel(len, h = 1.7, rails = 5, mat = MO.galv) { // a steel yard panel along +x
  const g = new THREE.Group();
  for (const x of [0, len]) g.add(cyl(0.045, 0.045, h, mat, 8, x, h / 2, 0));
  for (let i = 0; i < rails; i++) { const y = 0.25 + i * (h - 0.35) / (rails - 1); const r = box(len, 0.1, 0.05, mat, len / 2, y, 0); g.add(r); }
  return g;
}
export function buildYard() { // square yard around the pool, trap ("spear") gate on the -z side
  const g = new THREE.Group(); const H = {}; const Y = POOL.YARD; const P = 3; H.panels = [];
  const addRun = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0); const n = Math.round(len / P); const dx = (x1 - x0) / n, dz = (z1 - z0) / n; const a = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) { const p = railPanel(P); p.position.set(x0 + dx * i, 0, z0 + dz * i); p.rotation.y = a; g.add(p); H.panels.push(p); } };
  addRun(-Y, Y, Y, Y); addRun(Y, Y, Y, -Y); addRun(-Y, -Y, -Y, Y);
  addRun(Y, -Y, 1.6, -Y); addRun(-1.6, -Y, -Y, -Y);
  // trap: two converging spear rails into a narrow gap, plus spring fingers that swing inward only
  const trap = new THREE.Group(); trap.position.set(0, 0, -Y); g.add(trap); H.trap = trap;
  for (const s of [-1, 1]) { const p = railPanel(3.2); p.position.set(s * 1.6, 0, 0); p.rotation.y = s > 0 ? -Math.PI / 2 - 0.42 : Math.PI / 2 + 0.42 - Math.PI; trap.add(p); }
  H.fingers = [];
  for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(s * 0.42, 0, 2.6);
    for (let i = 0; i < 4; i++) { const r = cyl(0.03, 0.02, 1.0, MO.galv, 6); r.rotation.z = Math.PI / 2; r.position.set(-s * 0.5, 0.35 + i * 0.38, 0); f.add(r); }
    f.add(cyl(0.04, 0.04, 1.6, MO.galv, 8, 0, 0.8, 0)); trap.add(f); H.fingers.push(f); }
  g.userData.H = H; return g;
}

/* ---------------- town ---------------- */
const ROOFS = ['roofRust', 'roofGalv', 'roofRed', 'roofGreen', 'roofRust'];
const WALLS = ['wallCream', 'wallWhite', 'wallBlue', 'wallGreen', 'wallPeach'];
export function house(o = {}) { // returns group; door faces +z (local)
  const { w = 10, d = 8, h = 2.8, wall = 'wallCream', roof = 'roofRust', seed = 1, verandah = true, ac = true, tank = true, tap = true } = o; const r = rng(seed);
  const g = new THREE.Group(); const H = {};
  g.add(box(w + 0.3, 0.5, d + 0.3, MO.wood, 0, 0.25, 0));
  const body = box(w, h, d, MO[wall], 0, 0.5 + h / 2, 0); g.add(body);
  // gable roof
  const rh = 1.6; const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.5, 0); sh.lineTo(w / 2 + 0.5, 0); sh.lineTo(0, rh); sh.closePath();
  const gab = mesh(new THREE.ExtrudeGeometry(sh, { depth: d - 0.02, bevelEnabled: false }), MO[wall], 0, 0.5 + h, -d / 2 + 0.01); gab.scale.x = w / (w + 1); g.add(gab);
  const sl = Math.hypot(w / 2 + 0.6, rh); const ang = Math.atan2(rh, w / 2 + 0.6);
  for (const s of [-1, 1]) { const rf = box(sl, 0.06, d + 1.2, MO[roof], s * (w / 4 + 0.3), 0.5 + h + rh / 2, 0); rf.rotation.z = -s * ang; rf.geometry = rf.geometry.clone(); const uv = rf.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2); g.add(rf); }
  // windows + door on the front
  const fz = d / 2 + 0.01;
  H.windows = [];
  for (const x of [-w * 0.3, w * 0.3]) { const fr = box(1.5, 1.2, 0.08, MO.white, x, 0.5 + h * 0.55, fz); g.add(fr); const gl = box(1.3, 1.0, 0.1, MO.glass, x, 0.5 + h * 0.55, fz); g.add(gl); H.windows.push(gl); }
  g.add(box(1.0, 2.1, 0.1, MO.wood, 0, 0.5 + 1.05, fz));
  if (verandah) { g.add(box(w + 0.6, 0.12, 2.2, MO.wood, 0, 0.45, fz + 1.1)); const vr = box(w + 0.6, 0.05, 2.4, MO[roof], 0, 0.5 + h - 0.15, fz + 1.2); vr.rotation.x = 0.12; g.add(vr);
    for (const x of [-w / 2, -w / 6, w / 6, w / 2]) g.add(cyl(0.06, 0.06, h - 0.2, MO.white, 8, x, 0.5 + (h - 0.2) / 2, fz + 2.2)); }
  // side wall (+x): AC unit, tap, tank
  const sx = w / 2 + 0.01;
  if (ac) { const A = new THREE.Group(); A.position.set(sx + 0.35, 0.5 + h * 0.42, d * 0.1); const bodyA = box(0.7, 0.45, 0.6, MO.ac); A.add(bodyA);
    for (let i = 0; i < 6; i++) A.add(box(0.02, 0.35, 0.5, MO.dark, 0.36, 0, -0.2 + i * 0.08)); g.add(A); H.ac = A;
    const hole = box(0.04, 0.47, 0.62, MO.dark, sx + 0.005, 0.5 + h * 0.42, d * 0.1); hole.visible = false; g.add(hole); H.acHole = hole; }
  if (tap) { const tp = new THREE.Group(); tp.position.set(sx + 0.6, 0, -d * 0.2); tp.add(box(0.08, 1.05, 0.08, MO.wood, 0, 0.525, 0));
    const spout = cyl(0.02, 0.02, 0.14, MO.brass, 8); spout.rotation.z = Math.PI / 2; spout.position.set(0.09, 0.97, 0); tp.add(spout);
    const handle = new THREE.Group(); handle.position.set(0.09, 1.05, 0); handle.add(cyl(0.01, 0.01, 0.06, MO.brass, 6, 0, 0.0, 0)); const wheel = mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), MO.red); wheel.rotation.x = Math.PI / 2; wheel.position.y = 0.035; handle.add(wheel); tp.add(handle);
    g.add(tp); H.tap = tp; H.tapHandle = handle; H.spout = V(sx + 0.6 + 0.16, 0.95, -d * 0.2); }
  if (tank) { const t = waterTank(1.4, 2.4); t.position.set(-sx - 1.8, 0, -d * 0.25); t.rotation.y = Math.PI; g.add(t); H.tank = t; }
  g.userData.H = H; return g;
}
export function waterTank(r = 1.4, h = 2.4) {
  const g = new THREE.Group(); const body = cyl(r, r, h, MO.tank, 40, 0, h / 2 + 0.3, 0); g.add(body);
  const top = mesh(new THREE.ConeGeometry(r * 1.02, 0.35, 40), MO.tankTop, 0, h + 0.3 + 0.17, 0); g.add(top);
  g.add(cyl(r + 0.1, r + 0.1, 0.3, MO.wood, 20, 0, 0.15, 0));
  const tp = new THREE.Group(); tp.position.set(r + 0.02, 1.0, 0); const sp = cyl(0.025, 0.025, 0.16, MO.brass, 8); sp.rotation.z = Math.PI / 2; sp.position.x = 0.08; tp.add(sp); g.add(tp);
  const crack = box(0.06, h * 0.7, 0.02, MO.dark, 0, h * 0.5 + 0.3, r + 0.01); crack.visible = false; g.add(crack);
  g.userData = { body, r, h, tap: tp, crack };
  return g;
}
export function padlock() { const g = new THREE.Group(); g.add(box(0.07, 0.07, 0.03, MO.brass)); const sh = mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 16, Math.PI), MO.chrome, 0, 0.035, 0); g.add(sh); return g; }
export function waterTower() { const g = new THREE.Group(); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) g.add(cyl(0.1, 0.1, 12, MO.galv, 6, x, 6, z)); const t = waterTank(2.6, 3.2); t.position.y = 12; g.add(t); return g; }
export function powerPole(h = 9) { const g = new THREE.Group(); g.add(cyl(0.13, 0.17, h, MO.wood, 8, 0, h / 2, 0)); g.add(box(2.2, 0.12, 0.12, MO.wood, 0, h - 0.6, 0)); return g; }
export function ute(col = 0xf1f1ef) {
  const g = new THREE.Group(); const m = col === 0xf1f1ef ? MO.ute : std({ color: col, metalness: 0.45, roughness: 0.35 });
  g.add(box(1.9, 0.75, 5.2, m, 0, 0.85, 0)); g.add(box(1.8, 0.75, 2.0, m, 0, 1.55, 0.6)); g.add(box(1.75, 0.6, 1.9, MO.glass, 0, 1.58, 0.62));
  g.add(box(1.9, 0.1, 2.4, MO.dark, 0, 1.24, -1.3));
  for (const [x, z] of [[-0.95, 1.6], [0.95, 1.6], [-0.95, -1.7], [0.95, -1.7]]) { const w = cyl(0.42, 0.42, 0.3, MO.tyre, 16, x, 0.42, z); w.rotation.z = Math.PI / 2; g.add(w); }
  g.add(box(1.92, 0.2, 0.1, MO.chrome, 0, 0.6, 2.62)); return g;
}
export function roadTrain(n = 2) { // prime mover + n livestock trailers along -z
  const g = new THREE.Group(); const H = { slots: [] };
  const cab = new THREE.Group(); cab.add(box(2.5, 1.2, 6.0, MO.dark, 0, 1.0, 0)); cab.add(box(2.5, 2.4, 2.4, MO.cab, 0, 2.4, 1.6)); cab.add(box(2.3, 1.0, 0.1, MO.glass, 0, 3.0, 2.82)); cab.add(box(2.6, 1.0, 0.3, MO.chrome, 0, 1.5, 3.0));
  for (const z of [2.0, -1.0, -2.4]) for (const s of [-1, 1]) { const w = cyl(0.55, 0.55, 0.5, MO.tyre, 16, s * 1.05, 0.55, z); w.rotation.z = Math.PI / 2; cab.add(w); }
  g.add(cab);
  for (let i = 0; i < n; i++) { const tr = new THREE.Group(); const z0 = -4.5 - i * 13.5; tr.position.z = z0;
    tr.add(box(2.5, 0.3, 12.5, MO.dark, 0, 1.2, -6.25));
    for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) tr.add(box(0.06, 0.18, 12.5, MO.trailer, s * 1.25, 1.6 + k * 0.6, -6.25)); for (let k = 0; k <= 10; k++) tr.add(box(0.08, 2.9, 0.1, MO.trailer, s * 1.25, 2.8, -k * 1.25)); }
    tr.add(box(2.5, 0.06, 12.5, MO.trailer, 0, 4.2, -6.25));
    for (const z of [-9, -10.3, -11.6]) for (const s of [-1, 1]) { const w = cyl(0.55, 0.55, 0.5, MO.tyre, 16, s * 1.05, 0.55, z); w.rotation.z = Math.PI / 2; tr.add(w); }
    for (let k = 0; k < 4; k++) H.slots.push(V(0, 1.35, z0 - 1.6 - k * 3.0));
    g.add(tr); }
  g.userData.H = H; return g;
}
export function hat() { // wide-brim akubra, local to head bone (y up, z forward), metres
  const g = new THREE.Group(); const brim = mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.01, 32), MO.hat, 0, 0, 0); brim.scale.z = 1.12; g.add(brim);
  const crown = mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.12, 24), MO.hat, 0, 0.065, 0); crown.scale.z = 1.18; g.add(crown);
  const band = mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.025, 24, 1, true), MO.hatBand, 0, 0.02, 0); band.scale.z = 1.18; g.add(band);
  const dent = mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), MO.hat, 0, 0.115, 0); dent.scale.set(0.95, 0.25, 1.1); g.add(dent);
  return g;
}

/* ---------------- particles ---------------- */
export function particles(n, color, size, opacity = 0.8, additive = false) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.PointsMaterial({ color, size, map: T.dot, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const p = new THREE.Points(g, m); p.frustumCulled = false; const r = rng(n + 13); p.userData.seed = Array.from({ length: n }, () => [r(), r(), r(), r()]); return p;
}

/* ---------------- camels ---------------- */
export const CAMEL = { gl: null, lod: null };
export async function loadCamels() { const L = new GLTFLoader(); [CAMEL.gl, CAMEL.lod] = await Promise.all([L.loadAsync('models/camel.glb'), L.loadAsync('models/camel_lod.glb')]);
  CAMEL.gl.scene.traverse(m => { if (m.isMesh) { m.material.color.setRGB(1.15, 1.04, 0.94); if (m.material.transparent) { m.material.alphaTest = 0.35; m.material.transparent = false; m.material.alphaToCoverage = true; } } }); }
const clipBy = (gl, s) => gl.animations.find(a => a.name.includes(s));
export function makeCamel(scale = 1) { // hero camel: skinned, own mixer. faces -z in model space -> we wrap so it faces +z
  const o = SkeletonUtils.clone(CAMEL.gl.scene); const B = {};
  o.traverse(b => { if (b.isBone) B[b.name.replace(/_\d+$/, '')] = b; if (b.isMesh) { b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; } });
  const root = new THREE.Group(); const inner = new THREE.Group(); inner.rotation.y = Math.PI; inner.add(o); root.add(inner); root.scale.setScalar(scale);
  const mx = new THREE.AnimationMixer(o); const A = { walk: mx.clipAction(clipBy(CAMEL.gl, 'Walk')), idle: mx.clipAction(clipBy(CAMEL.gl, 'Idle_01')), idle2: mx.clipAction(clipBy(CAMEL.gl, 'Idle_02')) };
  for (const k in A) { A[k].play(); A[k].weight = 0; }
  const rest = []; o.traverse(b => { if (b.isBone) rest.push([b, b.quaternion.clone(), b.position.clone()]); });
  root.userData = { B, mx, A, o, rest };
  return root;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
/* drive a hero camel. s: { walk: phase seconds, idle: seconds, mix: 0 walk..1 idle, which: 'idle'|'idle2', neck: 0..1 lower to drink, head: yaw, jaw: 0..1, lip: 0..1 } */
export function camelPose(c, s = {}) {
  const { mx, A, B, rest } = c.userData; if (rest) for (const [b, q, p] of rest) { b.quaternion.copy(q); b.position.copy(p); }
  const m = s.mix ?? (s.walk !== undefined ? 0 : 1);
  A.walk.weight = 1 - m; A.idle.weight = s.which === 'idle2' ? 0 : m; A.idle2.weight = s.which === 'idle2' ? m : 0;
  A.walk.time = ((s.walk || 0) % 1.625 + 1.625) % 1.625; A.idle.time = A.idle2.time = ((s.idle || 0) % 4.54 + 4.54) % 4.54;
  mx.update(0);
  const nk = s.neck || 0; if (nk) { // bend the neck chain down (local x)
    const amt = [0.05, 0.2, 0.25, 0.28, 0.3, 0.32]; ['Neck001', 'Neck002', 'Neck003', 'Neck004', 'Neck005', 'Neck006'].forEach((n, i) => { const b = B[n]; if (b) b.quaternion.multiply(_q.setFromAxisAngle(V(1, 0, 0), amt[i] * nk * (s.neckSign ?? -1))); });
    if (B.Head) B.Head.quaternion.multiply(_q.setFromAxisAngle(V(1, 0, 0), -0.6 * nk * (s.neckSign ?? -1))); }
  if (s.head) { for (const n of ['Neck003', 'Neck005']) if (B[n]) B[n].quaternion.multiply(_q.setFromAxisAngle(V(0, 0, 1), s.head * 0.5)); }
  if (s.jaw && B.Jaw) B.Jaw.quaternion.multiply(_q.setFromAxisAngle(V(1, 0, 0), s.jaw * 0.35));
}
/* far herd: bake a few poses of the LOD model into static geometry, then instance them */
export function bakeHerd(capacity) {
  const src = SkeletonUtils.clone(CAMEL.lod.scene); let sm = null; src.traverse(m => { if (m.isSkinnedMesh && !sm) sm = m; });
  const mx = new THREE.AnimationMixer(src); const walk = mx.clipAction(clipBy(CAMEL.lod, 'Walk')); walk.play(); const idle = mx.clipAction(clipBy(CAMEL.lod, 'Idle_01')); idle.play();
  const mat = sm.material.clone(); mat.color.setRGB(0.92, 0.82, 0.72); mat.envMapIntensity = 0.6;
  const poses = []; const NW = 6;
  const bake = () => { src.updateMatrixWorld(true); const g = sm.geometry.clone(); const P = g.attributes.position; const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(sm.geometry.attributes.position, i); sm.applyBoneTransform(i, v); v.applyMatrix4(sm.matrixWorld); P.setXYZ(i, -v.x, v.y, -v.z); }
    g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
  for (let i = 0; i < NW; i++) { walk.weight = 1; idle.weight = 0; walk.time = i / NW * 1.625; mx.update(0); poses.push(bake()); }
  for (let i = 0; i < 2; i++) { walk.weight = 0; idle.weight = 1; idle.time = i * 2.2; mx.update(0); poses.push(bake()); }
  // drinking pose: idle with the neck bent
  { walk.weight = 0; idle.weight = 1; idle.time = 0; mx.update(0); const B = {}; src.traverse(b => { if (b.isBone) B[b.name.replace(/_\d+$/, '')] = b; });
    camelPose({ userData: { mx: { update() {} }, A: { walk: {}, idle: {}, idle2: {} }, B } }, { neck: 1.35, mix: 1 }); poses.push(bake()); }
  const meshes = poses.map(g => { const im = new THREE.InstancedMesh(g, mat, capacity); im.count = 0; im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false; return im; });
  const grp = new THREE.Group(); meshes.forEach(m => grp.add(m));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  /* list: [{x,z,yaw,phase(0..1 walk) | state:'idle'|'drink', s}] */
  grp.userData.set = (list) => { meshes.forEach(m => m.count = 0);
    for (const c of list) { let k; if (c.state === 'drink') k = NW + 2; else if (c.state === 'idle') k = NW + ((c.v || 0) > 0.5 ? 1 : 0); else k = Math.floor((((c.phase % 1) + 1) % 1) * NW) % NW;
      const im = meshes[k]; if (im.count >= capacity) continue; q.setFromAxisAngle(V(0, 1, 0), c.yaw || 0); m4.compose(V(c.x, c.y || 0, c.z), q, sc.setScalar(c.s || 1)); im.setMatrixAt(im.count++, m4); }
    meshes.forEach(m => { m.instanceMatrix.needsUpdate = true; }); };
  grp.userData.meshes = meshes; return grp;
}

export async function init(renderer) { buildTextures(); buildMats(); await loadCamels(); }
