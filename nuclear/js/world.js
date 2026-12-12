// Sets for the nuclear plant video. Every set is a THREE.Group toggled per shot.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Water } from 'three/addons/objects/Water.js';
import * as TX from './tex.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => { t = clamp(t); return 1 - (1 - t) ** 3; };
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6D2B79F5 >>> 0) / 4294967296); }

// ------------------------------------------------------------ assets
const texLoader = new THREE.TextureLoader();
export const TEX = {};
export async function loadTextures() {
  await Promise.all(['concrete_wall_008', 'brushed_concrete', 'corrugated_iron', 'coast_sand_01', 'asphalt_01'].flatMap(n => ['diff', 'nor_gl', 'rough'].map(async k => {
    const t = await texLoader.loadAsync(`assets/${n}_${k}_1k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace; (TEX[n] ||= {})[k] = t;
  })));
}
export function pbr(name, rx = 1, ry = rx, extra = {}) {
  const ld = (k) => { const t = TEX[name][k].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  const { color, ...rest } = extra;
  const m = new THREE.MeshStandardMaterial({ map: ld('diff'), normalMap: ld('nor_gl'), roughnessMap: ld('rough'), ...rest });
  if (color !== undefined) m.color = new THREE.Color(color);
  return m;
}
const gltf = new GLTFLoader();
export const loadGLB = (f) => gltf.loadAsync(`models/${f}.glb`);
export function fit(obj, size, axis = 'y') {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj), s = b.getSize(V());
  obj.scale.multiplyScalar(size / s[axis]); obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj), c = b2.getCenter(V());
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
  const g = new THREE.Group(); g.add(obj); return g;
}
export const shadowAll = (o) => o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });

// ------------------------------------------------------------ shared materials (built after textures load)
export const M = {};
export function buildMaterials() {
  M.concrete = (rx, ry, ex) => pbr('concrete_wall_008', rx, ry, { color: 0xf3efe8, ...ex });
  M.floor = (rx, ry, ex) => pbr('brushed_concrete', rx, ry, { color: 0xd0ccc4, ...ex });
  M.steel = new THREE.MeshPhysicalMaterial({ color: 0xb4b9bf, metalness: 0.9, roughness: 0.32, clearcoat: 0.3 });
  M.darkSteel = new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.9, roughness: 0.35 });
  M.liner = new THREE.MeshStandardMaterial({ color: 0x7d838a, metalness: 0.6, roughness: 0.45 });
  M.paint = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, metalness: 0.1, roughness: 0.5 });
  M.zirc = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.28 });
  M.rod = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.7, roughness: 0.4 });
  M.hot = new THREE.MeshStandardMaterial({ color: 0xc7533f, metalness: 0.6, roughness: 0.4 });
  M.cold = new THREE.MeshStandardMaterial({ color: 0x3f74c7, metalness: 0.6, roughness: 0.4 });
  M.yellow = new THREE.MeshStandardMaterial({ color: 0xe0b020, metalness: 0.4, roughness: 0.5 });
  M.cap = new THREE.MeshStandardMaterial({ color: 0xb8afa3, roughness: 0.95 });
  M.steelCap = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.9, roughness: 0.3 });
}

// ------------------------------------------------------------ helpers
export function tube(pts, r, mat, seg = 48) {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p))), seg, r, 16), mat);
  m.castShadow = true; return m;
}
export function capsuleProfile(r, h0, h1, n = 24, closedBottom = true) {
  const pts = [];
  if (closedBottom) for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI / 2; pts.push([Math.max(0.001, Math.cos(a) * r), h0 + Math.sin(a) * r]); }
  else pts.push([r, h0]);
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; pts.push([Math.max(0.001, Math.cos(a) * r), h1 + Math.sin(a) * r]); }
  return pts;
}
export function sectionShape(outerPts, innerPts) {
  const s = new THREE.Shape();
  const full = (pts) => [...pts.map(([r, y]) => [-r, y]).reverse(), ...pts.map(([r, y]) => [r, y])];
  const o = full(outerPts); s.moveTo(o[0][0], o[0][1]); o.slice(1).forEach(([x, y]) => s.lineTo(x, y)); s.closePath();
  const h = new THREE.Path(); const i = full(innerPts); h.moveTo(i[0][0], i[0][1]); i.slice(1).forEach(([x, y]) => h.lineTo(x, y)); h.closePath();
  s.holes.push(h); return s;
}
export const lathe = (pts, mat, seg = 96) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
// keep z<0 half
export const CLIP = [new THREE.Plane(V(0, 0, -1), 0)];
export const cut = (m) => { const c = m.clone(); c.clippingPlanes = CLIP; c.side = THREE.DoubleSide; c.clipShadows = true; return c; };

export function glowMat(color, k = 1, opacity = 1) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: true }); m.color.multiplyScalar(k); return m;
}
export function softSprite(N = 128, inner = 0.0) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const gr = g.createRadialGradient(N / 2, N / 2, N * inner / 2, N / 2, N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N); return new THREE.CanvasTexture(c);
}
export const GLOW = softSprite();
export function addSprite(parent, color, size, op = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); parent.add(s); return s;
}
// text sprite (Arabic) for small 3D labels
export function textSprite(text, { size = 64, color = '#fff', bg = 'rgba(6,10,14,0.55)', h = 1 } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  g.font = `900 ${size}px Cairo`; const w = Math.ceil(g.measureText(text).width) + size;
  c.width = w; c.height = Math.ceil(size * 1.7);
  g.font = `900 ${size}px Cairo`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (bg) { g.fillStyle = bg; const r = size * 0.35; g.beginPath(); g.roundRect(0, 0, c.width, c.height, r); g.fill(); }
  g.fillStyle = color; g.fillText(text, c.width / 2, c.height * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
  s.renderOrder = 50; s.scale.set(h * c.width / c.height, h, 1); return s;
}
export function arrow(color, len = 1, r = 0.08) {
  const g = new THREE.Group(); const m = glowMat(color, 1.6);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12), m); shaft.position.y = 0.5; shaft.name = 'shaft';
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 6, 16), m); head.name = 'head';
  g.add(shaft, head); g.userData.set = (L) => { shaft.scale.y = Math.max(0.001, L - r * 6); shaft.position.y = shaft.scale.y / 2; head.position.y = shaft.scale.y + r * 3; };
  g.userData.set(len); g.userData.mat = m; return g;
}

// ------------------------------------------------------------ steam plume (animated, deterministic in t)
function puffTexture() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N - .5, v = j / N - .5, r = Math.hypot(u, v) * 2;
    const n = TX.fbm(i / 32, j / 32, 5, 8, 3);
    const a = Math.max(0, 1 - r * (1.05 - 0.55 * n)) ** 1.6;
    const k = (j * N + i) * 4; const sh = 205 + 50 * (0.5 - v) * .6 + n * 30;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.min(255, sh); img.data[k + 3] = a * 255;
  }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const PUFF = puffTexture();
export function makePlume(base, rTop, { height = 170, count = 90, tint = 0xfff1e2, drift = V(60, 0, -20), life = 14, opacity = 1 } = {}) {
  const g = new THREE.Group(); const R = rng(base.x * 7 + base.z * 13 + 5);
  const puffs = [];
  for (let i = 0; i < count; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: tint, transparent: true, depthWrite: false, fog: true }));
    sp.material.rotation = R() * 6.28; sp.renderOrder = 10;
    puffs.push({ sp, ph: i / count, jx: R() - .5, jz: R() - .5, s: 0.8 + R() * 0.5, rot: (R() - .5) * 0.3 }); g.add(sp);
  }
  g.userData.update = (t) => {
    for (const p of puffs) {
      const k = ((t / life + p.ph) % 1), h = Math.pow(k, 0.85) * height;
      const s = rTop * (1.1 + k * 3.2) * p.s; p.sp.scale.set(s, s, 1);
      p.sp.material.rotation += 0; p.sp.material.rotation = p.rot * t + p.ph * 6.28;
      p.sp.material.opacity = opacity * Math.min(1, (1 - k) ** 1.5 * 1.1) * clamp(k * 12);
      p.sp.position.copy(base).add(V(p.jx * rTop * (0.6 + k * 2), h, p.jz * rTop * (0.6 + k * 2))).addScaledVector(drift, k * k);
    }
  };
  g.userData.update(0); return g;
}

// ------------------------------------------------------------ SITE (exterior)
export function coolingTower(Ht = 120, rBase = 50, rThroat = 30, rTop = 34) {
  const g = new THREE.Group(); const yT = Ht * 0.78, pts = [], N = 40;
  const cB = yT / Math.sqrt((rBase / rThroat) ** 2 - 1), cT = (Ht - yT) / Math.sqrt((rTop / rThroat) ** 2 - 1);
  for (let i = 0; i <= N; i++) { const y = (i / N) * Ht, c = y < yT ? cB : cT; pts.push([rThroat * Math.sqrt(1 + ((y - yT) / c) ** 2), y]); }
  const mat = M.concrete(40, 20, { side: THREE.DoubleSide });
  const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 96);
  const p = geo.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / Ht, a = Math.atan2(p.getZ(i), p.getX(i)); const s = 0.86 + 0.06 * Math.sin(a * 37) * Math.sin(a * 11 + 1) + 0.08 * y; col.push(s, s * 0.99, s * 0.97); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); mat.vertexColors = true;
  const shell = new THREE.Mesh(geo, mat); shell.castShadow = shell.receiveShadow = true; shell.position.y = 8.5; g.add(shell);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.8, 8, 96), mat); lip.rotation.x = Math.PI / 2; lip.position.y = Ht + 8.5; g.add(lip);
  const cols = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 9, 6), new THREE.MeshStandardMaterial({ color: 0x8a857d, roughness: .8 }), 96);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2, lean = (i % 2 ? 1 : -1) * 0.35; q.setFromEuler(new THREE.Euler(0, -a, lean, 'YXZ')); m4.compose(V(Math.cos(a) * rBase * 1.01, 4.2, Math.sin(a) * rBase * 1.01), q, V(1, 1, 1)); cols.setMatrixAt(i, m4); }
  cols.castShadow = true; g.add(cols);
  g.userData.top = Ht + 8.5; g.userData.rTop = rTop; return g;
}
function wire(a, b, sag, mat) {
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.12, 4), mat);
}
function house(w, d, h, wallColor) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: wallColor, roughness: .85 })); wall.position.y = h / 2;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6), new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: .9 })); roof.position.y = h + 0.25;
  [wall, roof].forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1b2430, emissive: 0xffc36a, emissiveIntensity: 0, roughness: .3 });
  for (let f = 0; f < Math.floor(h / 3.2); f++) for (let i = 0; i < Math.floor(w / 3); i++) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), winMat); win.position.set(-w / 2 + 1.5 + i * 3, 1.8 + f * 3.2, d / 2 + 0.02); g.add(win);
    const w2 = win.clone(); w2.position.z = -d / 2 - 0.02; w2.rotation.y = Math.PI; g.add(w2);
  }
  g.userData.win = winMat; return g;
}
export async function buildSite(sunDir) {
  const g = new THREE.Group(); const H = {};
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), pbr('coast_sand_01', 280, 280, { color: 0xd8c3a3 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(520, 300), pbr('asphalt_01', 40, 40, { color: 0x9a948c }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.05, -40); pad.receiveShadow = true; g.add(pad);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 900), pbr('asphalt_01', 2, 120, { color: 0x6e6a66 }));
  road.rotation.x = -Math.PI / 2; road.rotation.z = -0.47 + Math.PI / 2; road.position.set(420, 0.06, 150); road.receiveShadow = true; g.add(road);
  const water = new Water(new THREE.PlaneGeometry(5000, 2400), {
    textureWidth: 512, textureHeight: 512, waterNormals: (() => { const t = TX.waterNormals(512); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })(),
    sunDirection: sunDir.clone(), sunColor: 0xffd2a0, waterColor: 0x0d3442, distortionScale: 2.2, fog: true
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.3, 1360); water.material.uniforms.size.value = 6; g.add(water); H.water = water;
  const quay = new THREE.Mesh(new THREE.BoxGeometry(1200, 6, 14), M.concrete(200, 1)); quay.position.set(0, 1, 160); quay.receiveShadow = quay.castShadow = true; g.add(quay);
  function containment(x, z) {
    const c = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 44, 96, 1, true), M.concrete(23, 7)); cyl.position.y = 22;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(22, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2), M.concrete(23, 12)); dome.position.y = 44;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(22.3, 0.6, 8, 96), M.darkSteel); ring.rotation.x = Math.PI / 2; ring.position.y = 44;
    [cyl, dome, ring].forEach(m => { m.castShadow = m.receiveShadow = true; c.add(m); });
    c.position.set(x, 0, z); return c;
  }
  H.domes = [containment(-60, -10), containment(10, -10)]; H.domes.forEach(d => g.add(d));
  const corr = pbr('corrugated_iron', 16, 3, { color: 0xc8ccd0, metalness: 0.5 });
  const box = (w, h, d, x, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  box(150, 32, 46, -25, -78, corr);
  box(150, 4, 50, -25, -78, M.darkSteel).position.y = 33;
  box(30, 24, 30, -95, 30, M.concrete(6, 5));
  H.fuelBldg = box(26, 18, 40, 55, 32, M.concrete(7, 4));
  box(18, 14, 18, 95, -60, M.concrete(4, 3));
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 75, 32), M.concrete(3, 15)); stack.position.set(-24, 37.5, 15); stack.castShadow = true; g.add(stack);
  const red = glowMat(0xff2a1a, 6); H.redLights = [];
  const addLight = (p) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), red); s.position.copy(p); g.add(s); H.redLights.push(s); };
  addLight(V(-24, 75.5, 15));
  H.plumes = []; H.towers = [];
  for (const [x, z] of [[-190, -230], [-40, -300]]) {
    const t = coolingTower(); t.position.set(x, 0, z); g.add(t); H.towers.push(t);
    const pl = makePlume(V(x, t.userData.top, z), t.userData.rTop); g.add(pl); H.plumes.push(pl);
    addLight(V(x + t.userData.rTop, t.userData.top + 1.2, z));
  }
  // transmission line → town
  const tw = await loadGLB('transmission_tower'); shadowAll(tw.scene);
  tw.scene.traverse(m => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.45 }); });
  const towerProto = fit(tw.scene, 42);
  H.wireMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.5, roughness: 0.6, emissive: 0x7fd6ff, emissiveIntensity: 0 });
  const line = [[140, -40], [230, 10], [330, 60], [440, 115], [560, 175], [690, 240]];
  let prev = null; H.line = line;
  for (const [x, z] of line) {
    const t = towerProto.clone(); t.position.set(x, 0, z); t.rotation.y = -0.47; g.add(t);
    if (prev) for (const off of [-8, 8]) for (const hy of [27, 34, 40]) {
      const d = V(Math.cos(-0.47 + Math.PI / 2), 0, Math.sin(-0.47 + Math.PI / 2)).multiplyScalar(off);
      g.add(wire(V(prev[0], hy, prev[1]).add(d), V(x, hy, z).add(d), 3, H.wireMat));
    }
    prev = [x, z];
  }
  // a small neighbourhood at the end of the line
  H.houses = []; const R = rng(11);
  for (let i = 0; i < 22; i++) {
    const hh = house(8 + R() * 6, 8 + R() * 5, 3.2 * (1 + Math.floor(R() * 2)) + 0.4, [0xe8dcc6, 0xd9c7a8, 0xf0e8da][i % 3]);
    const col = i % 6, row = Math.floor(i / 6); hh.position.set(720 + col * 22 + R() * 5, 0, 200 + row * 24 + R() * 5); hh.rotation.y = -0.47 + (R() - .5) * 0.1;
    g.add(hh); H.houses.push(hh);
  }
  H.hero = H.houses[7];
  // substation boxes
  const pb = await loadGLB('power_box'); shadowAll(pb.scene); const pbP = fit(pb.scene, 2.2);
  for (let i = 0; i < 10; i++) { const c = pbP.clone(); c.position.set(110 + (i % 5) * 5, 0, -10 + Math.floor(i / 5) * 6); g.add(c); }
  // dry cask storage pad next to the fuel building
  const casks = new THREE.Group(); const caskMat = M.concrete(2, 3, { color: 0xdedbd4 });
  const lidMat = M.steel;
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 5.8, 40), caskMat); c.position.set((i % 6) * 4.6, 2.9, Math.floor(i / 6) * 4.6); c.castShadow = c.receiveShadow = true;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.25, 40), lidMat); lid.position.y = 3.0; c.add(lid);
    for (const a of [0, Math.PI]) { const vent = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.1), M.darkSteel); vent.position.set(Math.cos(a) * 1.7, -2.4, Math.sin(a) * 1.7); vent.rotation.y = -a + Math.PI / 2; c.add(vent); }
    casks.add(c);
  }
  const caskPad = new THREE.Mesh(new THREE.BoxGeometry(30, 0.6, 16), M.floor(6, 3)); caskPad.position.set(11.5, 0.3, 4.6); caskPad.receiveShadow = true; casks.add(caskPad);
  casks.position.set(80, 0, 70); g.add(casks); H.casks = casks;
  const fence = new THREE.Mesh(new THREE.BoxGeometry(520, 3, 0.2), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: .7, roughness: .5, transparent: true, opacity: .45 }));
  fence.position.set(0, 1.5, 100); g.add(fence);
  g.userData.H = H; return g;
}

// ------------------------------------------------------------ CUTAWAY (containment)
export function buildCutaway() {
  const g = new THREE.Group(); const H = {};
  const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 64), M.floor(80, 80, { color: 0x9a958d })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const shell = (pts, mat) => lathe(pts, mat, 128);
  const cOut = capsuleProfile(24, 0, 34, 24, false), cIn = capsuleProfile(22.2, 1.5, 34, 24, false); cIn[0] = [22.2, 1.5];
  H.concMat = cut(M.concrete(25, 10));
  const contO = shell(cOut, H.concMat), contI = shell(cIn, H.concMat);
  [contO, contI].forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); });
  H.capMat = M.cap.clone();
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(sectionShape(cOut, cIn), 4), H.capMat));
  H.linerMat = cut(M.liner); g.add(shell(capsuleProfile(22.1, 1.5, 34, 24, false), H.linerMat));
  // pressure vessel
  const vOut = capsuleProfile(2.6, 6, 15), vIn = capsuleProfile(2.25, 6, 15);
  H.vesMat = cut(M.steel); [shell(vOut, H.vesMat), shell(vIn, H.vesMat)].forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); });
  H.vesCapMat = M.steelCap.clone(); g.add(new THREE.Mesh(new THREE.ShapeGeometry(sectionShape(vOut, vIn), 4), H.vesCapMat));
  const bsO = [[5.5, 0], [5.5, 13]], bsI = [[3.2, 0], [3.2, 13]]; const bsm = cut(M.concrete(6, 3));
  g.add(shell(bsO, bsm), shell(bsI, bsm), new THREE.Mesh(new THREE.ShapeGeometry(sectionShape(bsO, bsI)), H.capMat));
  const deck = lathe([[3.4, -0.6], [22, -0.6], [22, 0.6], [3.4, 0.6], [3.4, -0.59]], cut(M.floor(10, 10, { color: 0xa8a39a }))); deck.position.y = 15.4; deck.receiveShadow = deck.castShadow = true; g.add(deck);
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(sectionShape([[22, 14.8], [22, 16]], [[3.4, 14.8], [3.4, 16]])), H.capMat));
  // water + core
  H.water = new THREE.Mesh(new THREE.CylinderGeometry(2.24, 2.24, 1, 64), new THREE.MeshStandardMaterial({ color: 0x3fa9ff, roughness: 0.05, transparent: true, opacity: 0.3, emissive: 0x2a7dff, emissiveIntensity: 0.6, clippingPlanes: CLIP, side: THREE.DoubleSide, depthWrite: false }));
  H.setWater = (top) => { const bot = 5.75; const h = Math.max(0.01, top - bot); H.water.scale.y = h; H.water.position.y = bot + h / 2; H.water.visible = top > bot + 0.02; };
  H.setWater(15.2); g.add(H.water);
  H.fuelMat = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.28, emissive: 0xff6a20, emissiveIntensity: 0 });
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 4, 6), H.fuelMat, 9000); const m4 = new THREE.Matrix4(); let n = 0;
  const asmPitch = 0.42, rodPitch = 0.042; H.rodBase = [];
  for (let ax = -4; ax <= 4; ax++) for (let az = -4; az <= 0; az++) {
    const cx = ax * asmPitch, cz = az * asmPitch; if (Math.hypot(cx, cz) > 1.85) continue;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = cx + (i - 4) * rodPitch, z = cz + (j - 4) * rodPitch; if (z > 0.01 || n >= 9000) continue; m4.makeTranslation(x, 9.2, z); rods.setMatrixAt(n++, m4); H.rodBase.push([x, z]); }
  }
  rods.count = n; rods.castShadow = true; g.add(rods); H.rods = rods;
  // melt: rods slump into a glowing puddle
  H.melt = (k, t = 0) => {
    for (let i = 0; i < n; i++) { const [x, z] = H.rodBase[i]; const s = 1 - 0.75 * k * (0.7 + 0.3 * Math.sin(i * 1.7)); const sag = k * 0.25 * Math.sin(i * 0.37 + t);
      m4.compose(V(x + sag * 0.3, 7.2 + 2 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(sag * 0.4, 0, sag * 0.6)), V(1, s, 1)); rods.setMatrixAt(i, m4); }
    rods.instanceMatrix.needsUpdate = true; H.puddle.visible = k > 0.02; H.puddle.scale.set(1, Math.max(0.01, k), 1);
  };
  H.puddle = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.15, 0.9, 48, 1, false, Math.PI / 2, Math.PI), glowMat(0xff7a2a, 3)); H.puddle.position.y = 6.3; H.puddle.visible = false; g.add(H.puddle);
  H.coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 4.2, 48, 1, true, Math.PI / 2, Math.PI), new THREE.MeshBasicMaterial({ color: 0x2f7dff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  H.coreGlow.position.y = 9.2; g.add(H.coreGlow);
  H.coreLight = new THREE.PointLight(0x4a90ff, 60, 18, 1.6); H.coreLight.position.set(0, 9.5, -0.5); g.add(H.coreLight);
  H.ctrl = [];
  for (let ax = -3; ax <= 3; ax += 2) for (let az = -3; az <= -1; az += 2) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 8), M.rod); r.position.set(ax * asmPitch, 13.2, az * asmPitch); r.castShadow = true; g.add(r); H.ctrl.push(r);
    const drv = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 12), M.steel); drv.position.set(ax * asmPitch, 19.4, az * asmPitch); drv.castShadow = true; g.add(drv);
  }
  H.setCtrl = (ins) => H.ctrl.forEach(r => r.position.y = 13.2 - 3.6 * ins);
  const vesselTall = (x, z, r, h0, h1, mat) => { const m = lathe(capsuleProfile(r, h0, h1), mat, 64); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  vesselTall(-11, -3, 2.0, 6, 20, M.paint); vesselTall(11, -3, 2.0, 6, 20, M.paint); vesselTall(-6, -11, 1.2, 10, 19, M.paint);
  H.hotMat = M.hot.clone(); H.coldMat = M.cold.clone();
  for (const s of [-1, 1]) {
    g.add(tube([[s * 2.5, 12.5, -1], [s * 6, 12.5, -2], [s * 9.2, 9, -3], [s * 10.5, 6.5, -3]], 0.55, H.hotMat));
    g.add(tube([[s * 11, 5, -3], [s * 8, 3.5, -5], [s * 4.5, 4, -4], [s * 2.5, 9.8, -1.2]], 0.55, H.coldMat));
  }
  g.add(tube([[11, 21, -3], [11, 26, -6], [24, 26, -6], [40, 26, -6]], 0.7, new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: .5, roughness: .4 })));
  const crane = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 1.4), M.yellow); crane.position.set(0, 32, -6); crane.castShadow = true; g.add(crane);
  // pressure arrows around the vessel
  H.pArrows = [];
  for (let i = 0; i < 10; i++) { const a = arrow(0xffd24a, 1.6, 0.09); const ang = Math.PI + (i % 5) / 4 * Math.PI, y = 8 + Math.floor(i / 5) * 4;
    a.position.set(Math.cos(ang) * 4.6, y, Math.sin(ang) * 4.6 * 0 - 0.2); a.lookAt(V(0, y, -0.2)); a.rotateX(Math.PI / 2); a.userData.ang = ang; a.userData.y = y; g.add(a); H.pArrows.push(a); }
  // passive gravity tank above the deck
  const tankO = [[3, 22], [3, 28]], tankI = [[2.7, 22.3], [2.7, 27.7]];
  H.tank = new THREE.Group(); const tm = cut(M.paint);
  H.tank.add(lathe([[0.01, 22], [3, 22], [3, 28], [0.01, 28]], tm, 64)); H.tank.add(new THREE.Mesh(new THREE.ShapeGeometry(sectionShape([[3, 22], [3, 28]], [[2.75, 22.25], [2.75, 27.75]])), M.cap));
  H.tankWater = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1, 48), new THREE.MeshStandardMaterial({ color: 0x3fa9ff, transparent: true, opacity: 0.55, clippingPlanes: CLIP, side: THREE.DoubleSide, depthWrite: false })); H.tank.add(H.tankWater);
  H.tankPipe = tube([[-1, 22, -1], [-1.5, 19, -1.2], [-1.6, 16.5, -0.8], [-1.2, 15, -0.5]], 0.28, cut(M.steel)); H.tank.add(H.tankPipe);
  H.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 12), new THREE.MeshStandardMaterial({ color: 0x7fd0ff, emissive: 0x2a8cff, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 })); H.tank.add(H.stream);
  H.tank.position.set(-6, 0, -1); g.add(H.tank);
  H.setTank = (lvl, flow) => { const h = Math.max(0.01, 5.4 * lvl); H.tankWater.scale.y = h; H.tankWater.position.y = 22.3 + h / 2; H.stream.visible = flow > 0.01; H.stream.scale.set(flow, 6, flow); H.stream.position.set(-1.2 + 6, 13, -0.5 + 1); };
  // alarm beacons
  H.alarm = []; for (const x of [-16, 16]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), glowMat(0xff2a1a, 0)); b.position.set(x, 30, -10); g.add(b); const l = new THREE.PointLight(0xff3020, 0, 40, 1.5); l.position.copy(b.position); g.add(l); H.alarm.push([b, l]); }
  // radiation particles (inside the containment)
  const rp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 8), glowMat(0xb6ff3a, 2.5), 140); rp.visible = false; g.add(rp); H.rad = rp;
  H.radSeed = Array.from({ length: 140 }, (_, i) => { const R = rng(i + 77); return [R() * 6.28, R() * 6.28, 0.4 + R() * 0.8, R()]; });
  // interior lights
  for (const x of [-14, 0, 14]) { const l = new THREE.PointLight(0xffe2b8, 28, 45, 1.2); l.position.set(x, 26, -14); g.add(l); }
  g.userData.H = H; return g;
}

// ------------------------------------------------------------ CORE close-up (fuel lattice in water)
export function buildCoreClose() {
  const g = new THREE.Group(); const H = {};
  const N = 11, P = 1.26, R = 0.47, L = 26;
  H.fuelMat = new THREE.MeshStandardMaterial({ color: 0xc6c9cf, metalness: 1, roughness: 0.25, emissive: 0xff5a1a, emissiveIntensity: 0 });
  const rodG = new THREE.CylinderGeometry(R, R, L, 24); const rods = new THREE.InstancedMesh(rodG, H.fuelMat, N * N); const m4 = new THREE.Matrix4(); let n = 0;
  H.guide = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i - (N - 1) / 2) * P, z = (j - (N - 1) / 2) * P;
    if ((i % 3 === 1) && (j % 3 === 1)) { H.guide.push([x, z]); continue; }
    m4.makeTranslation(x, 0, z); rods.setMatrixAt(n++, m4);
  }
  rods.count = n; g.add(rods);
  for (const y of [-9, -3, 3, 9]) { const grid = new THREE.Mesh(new THREE.BoxGeometry(N * P + 0.2, 0.5, N * P + 0.2), new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: .9, roughness: .3, wireframe: false, transparent: true, opacity: 0.35 })); grid.position.y = y; g.add(grid); }
  const guideTubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.56, 0.56, L, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xaab0b8, metalness: .9, roughness: .3, transparent: true, opacity: 0.25, side: THREE.DoubleSide }), H.guide.length);
  H.guide.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); guideTubes.setMatrixAt(i, m4); }); g.add(guideTubes);
  H.ctrl = new THREE.Group();
  const crMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.75, roughness: 0.35 });
  H.guide.forEach(([x, z]) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, L, 20), crMat); r.position.set(x, 0, z); H.ctrl.add(r);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, Math.hypot(x, z) + 0.01), M.steel); arm.position.set(x / 2, L / 2 + 0.3, z / 2); arm.lookAt(V(x, L / 2 + 0.3, z)); H.ctrl.add(arm); });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.6, 24), M.steel); hub.position.y = L / 2 + 0.8; H.ctrl.add(hub);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 40, 16), M.steel); shaft.position.y = L / 2 + 20; H.ctrl.add(shaft);
  g.add(H.ctrl);
  H.setCtrl = (ins) => { H.ctrl.position.y = (1 - ins) * (L + 1.5); };
  // Cherenkov water volume
  H.waterGlow = new THREE.Mesh(new THREE.BoxGeometry(N * P + 6, L + 10, N * P + 6), new THREE.MeshBasicMaterial({ color: 0x1e64ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  g.add(H.waterGlow);
  H.light = new THREE.PointLight(0x3d8bff, 300, 60, 1.4); H.light.position.set(0, 4, 0); g.add(H.light);
  H.heatLight = new THREE.PointLight(0xff6a2a, 0, 60, 1.4); H.heatLight.position.set(0, -2, 0); g.add(H.heatLight);
  // neutrons (glowing) bouncing between rods
  const NN = 90; H.neu = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 12, 8), glowMat(0x8fd8ff, 4), NN); H.neu.frustumCulled = false; g.add(H.neu);
  H.neuPath = Array.from({ length: NN }, (_, i) => { const r = rng(i * 31 + 7); const pts = []; for (let k = 0; k < 40; k++) pts.push(V((r() - .5) * N * P, (r() - .5) * L * 0.9, (r() - .5) * N * P)); return { pts, ph: r(), sp: 0.8 + r() * 0.8, abs: r() }; });
  H.flashes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), 60); H.flashes.frustumCulled = false; g.add(H.flashes);
  // power(0..2): neutron density & glow; absorb(0..1): share of neutrons swallowed by control rods
  H.set = (t, power, heat = 0) => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(); let vis = 0;
    H.neuPath.forEach((p, i) => {
      const on = p.abs < power * 0.5; const s = on ? 1 : 0;
      const u = (t * p.sp * 1.6 + p.ph * 40) % 39, k = Math.floor(u), f = u - k;
      const pos = p.pts[k].clone().lerp(p.pts[k + 1], f);
      m.compose(pos, q, V(s, s, s)); H.neu.setMatrixAt(i, m); vis += s;
    });
    H.neu.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 60; i++) { const r = rng(i * 13 + Math.floor(t * 3 + i * 0.37)); const ph = (t * 3 + i * 0.37) % 1; const on = r() < power * 0.35;
      const s = on ? (1 - ph) * 1.4 : 0; m.compose(V((r() - .5) * N * P, (r() - .5) * L * 0.8, (r() - .5) * N * P), q, V(s, s, s)); H.flashes.setMatrixAt(i, m); }
    H.flashes.instanceMatrix.needsUpdate = true;
    H.light.intensity = 80 + 220 * Math.min(power, 1.6); H.waterGlow.material.opacity = 0.06 + 0.08 * Math.min(power, 1.6);
    H.fuelMat.emissiveIntensity = heat * 0.7; H.heatLight.intensity = heat * 80;
  };
  g.userData.H = H; return g;
}

// ------------------------------------------------------------ MACRO (atoms)
const sph = new THREE.SphereGeometry(1, 14, 10);
export function nucleusGeo(nProt, nNeu, R, seed = 1) {
  const r = rng(seed), N = nProt + nNeu, pts = [], st = 0.27 * R;
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let k = -6; k <= 6; k++) { const p = V(i + ((j + k) & 1) * 0.5, j * 0.87, k * 0.87).multiplyScalar(st); p.x += (r() - .5) * .04 * R; pts.push(p); }
  pts.sort((p, q) => p.length() - q.length());
  const red = new THREE.Color(0xff4a3a), grey = new THREE.Color(0xa9bccb); let a = 0;
  const geos = pts.slice(0, N).map((p) => { const g = sph.clone(); g.scale(0.16 * R, 0.16 * R, 0.16 * R); g.translate(p.x, p.y, p.z);
    const isP = (r() < nProt / N && a < nProt); if (isP) a++; const c = isP ? red : grey; const col = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g; });
  return mergeGeometries(geos);
}
export function buildMacro() {
  const g = new THREE.Group(); const H = {};
  H.nucMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6, emissive: 0xff5a20, emissiveIntensity: 0 });
  H.nucGeo = nucleusGeo(46, 70, 1, 3); H.fragGeoA = nucleusGeo(22, 34, 0.8, 5); H.fragGeoB = nucleusGeo(20, 30, 0.76, 9);
  H.nuclei = Array.from({ length: 70 }, () => { const m = new THREE.Mesh(H.nucGeo, H.nucMat); m.visible = false; g.add(m); return m; });
  H.frags = Array.from({ length: 140 }, (_, i) => { const m = new THREE.Mesh(i % 2 ? H.fragGeoA : H.fragGeoB, H.nucMat); m.visible = false; g.add(m); return m; });
  H.neuMat = new THREE.MeshPhysicalMaterial({ color: 0x8fd0ff, emissive: 0x2a8cff, emissiveIntensity: 1.2, roughness: 0.2, clearcoat: 1 });
  H.neutrons = Array.from({ length: 120 }, () => {
    const n = new THREE.Group(); const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), H.neuMat); n.add(core);
    const trail = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.rotation.x = Math.PI / 2; trail.position.z = -0.5; n.add(trail); n.userData.trail = trail; n.visible = false; g.add(n); return n;
  });
  H.flashes = Array.from({ length: 70 }, () => { const s = addSprite(g, 0xffb24a, 1, 0); s.visible = false; return s; });
  H.flashLights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffa040, 0, 25, 1.6); g.add(l); return l; });
  // water molecules (moderator)
  const O = new THREE.SphereGeometry(0.42, 20, 14), Hg = new THREE.SphereGeometry(0.28, 16, 12);
  H.wO = new THREE.InstancedMesh(O, new THREE.MeshPhysicalMaterial({ color: 0xff3b30, roughness: 0.25, clearcoat: 1 }), 120);
  H.wH = new THREE.InstancedMesh(Hg, new THREE.MeshPhysicalMaterial({ color: 0xf2f4f7, roughness: 0.25, clearcoat: 1 }), 240);
  H.wO.frustumCulled = H.wH.frustumCulled = false; g.add(H.wO, H.wH);
  H.wSeed = Array.from({ length: 120 }, (_, i) => { const r = rng(i * 5 + 1); return { p: V((r() - .5) * 16, (r() - .5) * 10, (r() - .5) * 8 - 2), q: new THREE.Euler(r() * 6, r() * 6, r() * 6), w: r() * 6 }; });
  H.setWater = (k, t, n = 120) => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = clamp(k);
    H.wO.count = n; H.wH.count = n * 2;
    H.wSeed.slice(0, n).forEach((w, i) => { const e = new THREE.Euler(w.q.x + t * 0.3, w.q.y + t * 0.2, w.q.z); q.setFromEuler(e);
      const p = w.p.clone().add(V(Math.sin(t * 0.6 + w.w) * 0.2, Math.cos(t * 0.5 + w.w) * 0.2, 0)); const sc = s * ease(clamp(k * 3 - i / n * 2));
      m.compose(p, q, V(sc, sc, sc)); H.wO.setMatrixAt(i, m);
      for (const sg of [-1, 1]) { const a = sg * 52.25 * Math.PI / 180; const o = V(Math.sin(a) * 0.5, -Math.cos(a) * 0.5, 0.05).applyQuaternion(q).multiplyScalar(sc); m.compose(p.clone().add(o), q, V(sc, sc, sc)); H.wH.setMatrixAt(i * 2 + (sg > 0 ? 1 : 0), m); }
    });
    H.wO.instanceMatrix.needsUpdate = H.wH.instanceMatrix.needsUpdate = true; H.wO.visible = H.wH.visible = k > 0.001;
  };
  // pellet + coal (true scale: metres)
  const pts = [[0, 0.0002], [0.0034, 0], [0.0040, 0.0004], [0.0041, 0.0007], [0.0041, 0.0093], [0.0040, 0.0096], [0.0034, 0.01], [0, 0.0098]];
  H.pellet = lathe(pts, new THREE.MeshPhysicalMaterial({ color: 0x2b2b2e, roughness: 0.5, metalness: 0.25, clearcoat: 0.25, sheen: 0.4, sheenColor: 0x6688aa }), 96);
  H.pellet.castShadow = true; g.add(H.pellet);
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5, metalness: 0.2, flatShading: true });
  H.coal = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), coalMat, 2600); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); const r = rng(4);
  for (let i = 0; i < 2600; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * 0.75, h = Math.max(0.02, (1 - rr / 0.75) ** 1.2 * 0.55 * (0.6 + 0.4 * r())); const s = 0.025 + r() * 0.035;
    q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)); m4.compose(V(Math.cos(a) * rr - 0.95, h * r(), Math.sin(a) * rr), q, V(s, s * 0.8, s)); H.coal.setMatrixAt(i, m4); }
  H.coal.castShadow = H.coal.receiveShadow = true; g.add(H.coal);
  H.floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshPhysicalMaterial({ color: 0x15181d, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 })); H.floor.rotation.x = -Math.PI / 2; H.floor.receiveShadow = true; g.add(H.floor);
  H.coalTag = textSprite('≈ طن فحم', { size: 64, h: 0.16 }); H.coalTag.position.set(-0.95, 0.78, 0); g.add(H.coalTag);
  H.pelTag = textSprite('حبة وحدة', { size: 64, h: 0.05, color: '#ffd27a' }); H.pelTag.position.set(0, 0.03, 0); g.add(H.pelTag);
  // dust motes
  const dp = new Float32Array(600 * 3); const rr = rng(8); for (let i = 0; i < 600; i++) { dp[i * 3] = (rr() - .5) * 30; dp[i * 3 + 1] = (rr() - .5) * 20; dp[i * 3 + 2] = (rr() - .5) * 30; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  H.motes = new THREE.Points(dg, new THREE.PointsMaterial({ map: GLOW, size: 0.08, color: 0x6fa8ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(H.motes);
  // mass-chain flashes (exponential)
  const cp = new Float32Array(900 * 3); const cr = rng(19); for (let i = 0; i < 900; i++) { const v = V(cr() - .5, cr() - .5, cr() - .5).normalize().multiplyScalar(Math.cbrt(cr()) * 14); cp.set([v.x, v.y, v.z], i * 3); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  const ca = new Float32Array(900); cg.setAttribute('alpha', new THREE.BufferAttribute(ca, 1));
  H.chainPts = new THREE.Points(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: GLOW }, scale: { value: 1600 } },
    vertexShader: 'attribute float alpha; varying float vA; uniform float scale; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = scale * (0.4 + alpha) / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vec3(1.0,0.62,0.25) * 2.5, c.a * vA); }' }));
  H.chainPts.frustumCulled = false; g.add(H.chainPts);
  g.userData.H = H; return g;
}

// ------------------------------------------------------------ STEAM GENERATOR cutaway (close)
export function buildSG() {
  const g = new THREE.Group(); const H = {};
  const out = capsuleProfile(4.2, 2, 26), inn = capsuleProfile(3.85, 2, 26);
  const shellMat = cut(M.paint); [lathe(out, shellMat), lathe(inn, shellMat)].forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); });
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(sectionShape(out, inn), 4), M.steelCap));
  // secondary water
  H.water = new THREE.Mesh(new THREE.CylinderGeometry(3.84, 3.84, 15, 64), new THREE.MeshStandardMaterial({ color: 0x3f9fff, transparent: true, opacity: 0.28, clippingPlanes: CLIP, side: THREE.DoubleSide, depthWrite: false, roughness: 0.1 }));
  H.water.position.y = 9.5; g.add(H.water);
  // U-tubes (primary, hot) — inverted U loops in planes along x
  H.tubeMat = new THREE.MeshStandardMaterial({ color: 0xd8573a, metalness: 0.6, roughness: 0.35, emissive: 0xff3a10, emissiveIntensity: 0.35 });
  for (let i = 0; i < 9; i++) { const r = 0.6 + i * 0.32; for (const z of [-2.4, -1.6, -0.8, -0.05]) {
    const c = new THREE.CatmullRomCurve3([V(-r, 1.6, z), V(-r, 12, z), V(-r * 0.7, 12 + r * 0.7, z), V(0, 12 + r, z), V(r * 0.7, 12 + r * 0.7, z), V(r, 12, z), V(r, 1.6, z)]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.1, 8), H.tubeMat); g.add(m); } }
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(3.84, 3.84, 0.5, 48, 1, false, Math.PI / 2, Math.PI), M.steelCap); plate.position.y = 1.5; g.add(plate);
  // primary inlet/outlet below
  g.add(tube([[-1.6, 1.0, -0.5], [-2.5, -1, -0.5], [-8, -1.5, -0.5]], 0.75, M.hot), tube([[1.6, 1.0, -0.5], [2.5, -1, -0.5], [8, -1.5, -0.5]], 0.75, M.cold));
  // steam outlet at the top
  g.add(tube([[0, 30, -1], [0, 33, -1], [3, 35, -1], [12, 35, -1]], 0.9, new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: .5, roughness: .4 })));
  // bubbles (secondary boiling)
  const NB = 260; H.bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, roughness: 0.05, transparent: true, opacity: 0.75, clearcoat: 1 }), NB); H.bub.frustumCulled = false; g.add(H.bub);
  H.bSeed = Array.from({ length: NB }, (_, i) => { const r = rng(i * 3 + 2); return [(r() - .5) * 6.6, -r() * 3.6, r(), 0.5 + r() * 0.9]; });
  H.steam = []; for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.6 })); g.add(s); H.steam.push(s); }
  H.set = (t, boil) => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    H.bSeed.forEach(([x, z, ph, sp], i) => { const u = ((t * sp * 0.25 + ph) % 1); const y = 2 + u * 15; const s = boil * (0.6 + u) * clamp(u * 10) * clamp((1 - u) * 8); m.compose(V(x * Math.sqrt(1 - Math.min(0.9, (z * z) / 14)), y, z), q, V(s, s, s)); H.bub.setMatrixAt(i, m); });
    H.bub.instanceMatrix.needsUpdate = true;
    H.steam.forEach((s, i) => { const u = (t * 0.35 + i / H.steam.length) % 1; s.position.set((i % 5 - 2) * 0.7, 18 + u * 12, -1); const sc = 2 + u * 3; s.scale.set(sc, sc, 1); s.material.opacity = boil * 0.55 * Math.sin(u * Math.PI); });
  };
  g.userData.H = H; return g;
}

// ------------------------------------------------------------ TURBINE HALL + condenser
export function buildTurbine() {
  const g = new THREE.Group(); const H = {};
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 70), M.floor(24, 8, { color: 0xb8b2a8 })); floor.rotation.x = -Math.PI / 2; floor.position.z = -25;
  const lip = new THREE.Mesh(new THREE.BoxGeometry(200, 1.2, 0.6), M.concrete(30, 1)); lip.position.set(0, -0.6, 10.3); g.add(lip); floor.receiveShadow = true; g.add(floor);
  // hall walls (back + side)
  const wallMat = pbr('corrugated_iron', 20, 4, { color: 0xb9c2c9, metalness: 0.5, side: THREE.DoubleSide });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(200, 40), wallMat); back.position.set(0, 20, -30); back.receiveShadow = true; g.add(back);
  // yellow rails + crane
  const crane = new THREE.Mesh(new THREE.BoxGeometry(2, 2.4, 60), M.yellow); crane.position.set(-10, 30, 0); crane.castShadow = true; g.add(crane);
  // rotor: shaft along x, three stages of blade rings
  H.rotor = new THREE.Group(); g.add(H.rotor); H.rotor.position.y = 8;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 70, 32), M.steel); shaft.rotation.z = Math.PI / 2; H.rotor.add(shaft);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 1, roughness: 0.22 });
  const stages = [[-22, 2.6, 36], [-17, 3.0, 40], [-12, 3.5, 44], [-6, 4.2, 48], [0, 5.0, 54], [6, 5.8, 60]];
  for (const [x, rr, n] of stages) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.45, rr * 0.45, 0.7, 40), M.steel); disc.rotation.z = Math.PI / 2; disc.position.x = x; H.rotor.add(disc);
    const bl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, rr * 0.6, 0.55), bladeMat, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; q.setFromEuler(new THREE.Euler(a, 0, 0.5)); m4.compose(V(x, Math.cos(a) * rr * 0.72, Math.sin(a) * rr * 0.72), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0.45, 0, 'XYZ')), V(1, 1, 1)); bl.setMatrixAt(i, m4); }
    bl.castShadow = true; H.rotor.add(bl);
  }
  // casing: lower half solid, upper half removed (cutaway)
  const casingMat = new THREE.MeshStandardMaterial({ color: 0x6b7f8f, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide });
  const casing = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 3.6, 34, 48, 1, true, Math.PI / 2, Math.PI), casingMat); casing.rotation.z = Math.PI / 2; casing.rotation.y = 0; casing.position.set(-8, 8, 0);
  casing.rotation.set(0, 0, Math.PI / 2); casing.rotateY(Math.PI); g.add(casing);
  const ped = new THREE.Mesh(new THREE.BoxGeometry(80, 3, 16), M.concrete(16, 1)); ped.position.set(5, 1.5, 0); ped.castShadow = ped.receiveShadow = true; g.add(ped);
  // generator
  const gen = new THREE.Group(); gen.position.set(26, 8, 0); g.add(gen);
  const gbody = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 18, 48, 1, true, Math.PI / 2, Math.PI * 1.5), new THREE.MeshStandardMaterial({ color: 0x2e5f8a, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide })); gbody.rotation.z = Math.PI / 2; gen.add(gbody);
  H.coilMat = new THREE.MeshStandardMaterial({ color: 0xb8692f, metalness: 0.9, roughness: 0.3, emissive: 0x4ab8ff, emissiveIntensity: 0 });
  H.genRotor = new THREE.Group(); gen.add(H.genRotor);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 16, 40), H.coilMat); core.rotation.z = Math.PI / 2; H.genRotor.add(core);
  for (let i = 0; i < 12; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.4, 0.5), M.darkSteel); const a = i / 12 * Math.PI * 2; bar.position.set(0, Math.cos(a) * 3.25, Math.sin(a) * 3.25); bar.rotation.x = a; H.genRotor.add(bar); }
  H.spark = addSprite(gen, 0x6fd0ff, 14, 0);
  // steam inlet pipe + steam puffs along the rotor
  g.add(tube([[-40, 30, -6], [-34, 22, -6], [-30, 12, -4], [-25, 9, -2]], 1.2, new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: .5, roughness: .4 })));
  H.steam = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.5 })); g.add(s); H.steam.push(s); }
  // power cables out of the generator
  H.cableMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x6fd6ff, emissiveIntensity: 0 });
  for (const z of [-2, 0, 2]) g.add(tube([[35, 8, z], [40, 10, z], [44, 22, z], [60, 34, z]], 0.35, H.cableMat));
  // condenser below the low-pressure end (pit under floor level shown as a cut box)
  const cond = new THREE.Group(); cond.position.set(2, -14, 0); g.add(cond); H.cond = cond;
  const shellO = new THREE.Mesh(new THREE.BoxGeometry(26, 12, 14), new THREE.MeshStandardMaterial({ color: 0x8a96a0, metalness: .6, roughness: .45, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })); cond.add(shellO);
  const ctube = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.18, 25, 10), new THREE.MeshStandardMaterial({ color: 0x5aa0ff, metalness: .7, roughness: .3, emissive: 0x1a58ff, emissiveIntensity: 0.35 }), 120);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)); let k = 0;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 10; j++) { m4.compose(V(0, -4 + i * 0.75, -5 + j * 1.1), q, V(1, 1, 1)); ctube.setMatrixAt(k++, m4); }
  cond.add(ctube);
  H.hotwell = new THREE.Mesh(new THREE.BoxGeometry(25.6, 1.6, 13.6), new THREE.MeshStandardMaterial({ color: 0x3f9fff, transparent: true, opacity: 0.6, roughness: 0.1 })); H.hotwell.position.y = -5.1; cond.add(H.hotwell);
  const ND = 220; H.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x2a8cff, emissiveIntensity: 0.4, roughness: .1 }), ND); H.drops.frustumCulled = false; cond.add(H.drops);
  H.dSeed = Array.from({ length: ND }, (_, i) => { const r = rng(i * 7 + 3); return [(r() - .5) * 24, (r() - .5) * 12, r(), 0.6 + r() * 0.8]; });
  H.condSteam = []; for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.5 })); cond.add(s); H.condSteam.push(s); }
  // return line back toward the steam generator, with flow arrows
  H.retPipe = tube([[14, -19, 0], [24, -19, 0], [30, -12, 0], [30, 2, 0], [36, 4, 0]], 0.7, M.cold.clone()); g.add(H.retPipe);
  H.flowArrows = []; const curve = new THREE.CatmullRomCurve3([V(14, -19, 1.1), V(24, -19, 1.1), V(30, -12, 1.1), V(30, 2, 1.1), V(36, 4, 1.1)]); H.retCurve = curve;
  for (let i = 0; i < 8; i++) { const a = arrow(0x6fd0ff, 1.8, 0.14); g.add(a); H.flowArrows.push(a); }
  // lights
  for (const x of [-30, 0, 30]) { const l = new THREE.PointLight(0xfff0dc, 160, 70, 1.3); l.position.set(x, 26, 8); g.add(l); }
  H.set = (t, spin, elec, steam = 1, cond = 0, flow = 0) => {
    H.rotor.rotation.x = t * 6 * spin; H.genRotor.rotation.x = t * 6 * spin;
    H.coilMat.emissiveIntensity = elec * (0.6 + 0.4 * Math.sin(t * 40)); H.spark.material.opacity = elec * (0.25 + 0.2 * Math.sin(t * 33));
    H.cableMat.emissiveIntensity = elec * 1.4;
    H.steam.forEach((s, i) => { const u = (t * 0.5 + i / H.steam.length) % 1; const x = -24 + u * 32; const r = 2.4 + u * 3; const a = i * 2.4 + t;
      s.position.set(x, 8 + Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); const sc = 2.2 + u * 2.5; s.scale.set(sc, sc, 1); s.material.opacity = steam * 0.42 * Math.sin(u * Math.PI); });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    H.dSeed.forEach(([x, z, ph, sp], i) => { const u = ((t * sp * 0.35 + ph) % 1); const s = cond * clamp(u * 5) ; m.compose(V(x, 4.5 - u * 9.5, z * 0.5), q, V(s, s * (1 + u), s)); H.drops.setMatrixAt(i, m); });
    H.drops.instanceMatrix.needsUpdate = true;
    H.condSteam.forEach((s, i) => { const u = (t * 0.4 + i / H.condSteam.length) % 1; s.position.set((i % 6 - 2.5) * 4, 7 - u * 5, (Math.floor(i / 6) - 1) * 3); const sc = 3 - u * 1.8; s.scale.set(sc, sc, 1); s.material.opacity = cond * 0.5 * (1 - u); });
    H.flowArrows.forEach((a, i) => { const u = (t * 0.25 + i / H.flowArrows.length) % 1; const p = H.retCurve.getPointAt(u), tg = H.retCurve.getTangentAt(u); a.position.copy(p); a.quaternion.setFromUnitVectors(V(0, 1, 0), tg); a.visible = flow > 0.01; a.userData.mat.opacity = flow; a.userData.mat.transparent = true; });
  };
  g.userData.H = H; return g;
}

// ------------------------------------------------------------ BACKUP generators room
export async function buildBackup() {
  const g = new THREE.Group(); const H = {};
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), M.floor(10, 8, { color: 0xbab4aa })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.6), new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: .7 })); stripe.rotation.x = -Math.PI / 2; stripe.position.set(0, 0.02, 5); g.add(stripe);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(80, 24), M.concrete(16, 5)); back.position.set(0, 12, -12); back.receiveShadow = true; g.add(back);
  const gl = await loadGLB('generator'); shadowAll(gl.scene); const proto = fit(gl.scene, 4.2, 'x');
  H.gens = [];
  for (let i = 0; i < 3; i++) { const c = proto.clone(); c.position.set(-14 + i * 14, 0, -3); c.rotation.y = -0.35; g.add(c); H.gens.push(c);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), glowMat(0x3fe07c, 0)); lamp.position.set(-14 + i * 14, 4.6, -3); g.add(lamp); c.userData.lamp = lamp; }
  // pumps: motor + volute + pipes
  H.pumps = [];
  for (let i = 0; i < 2; i++) { const p = new THREE.Group(); p.position.set(-7 + i * 14, 0, 6);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3, 32), new THREE.MeshStandardMaterial({ color: 0x2f6fb0, metalness: .4, roughness: .45 })); motor.rotation.z = Math.PI / 2; motor.position.set(0, 1.6, 0);
    const vol = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1.2, 32), M.steel); vol.rotation.z = Math.PI / 2; vol.position.set(2.3, 1.6, 0);
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.12, 8, 24), M.darkSteel); fan.position.set(-1.6, 1.6, 0); fan.rotation.y = Math.PI / 2; p.userData.fan = fan;
    [motor, vol, fan].forEach(m => { m.castShadow = true; p.add(m); });
    p.add(tube([[2.3, 2.8, 0], [2.3, 5, 0], [2.3, 7, -4], [2.3, 9, -11]], 0.4, M.cold));
    g.add(p); H.pumps.push(p); }
  H.pipeFlow = []; for (let i = 0; i < 6; i++) { const a = arrow(0x6fd0ff, 1.2, 0.1); g.add(a); H.pipeFlow.push(a); }
  for (const x of [-20, 0, 20]) { const l = new THREE.PointLight(0xfff2de, 90, 40, 1.3); l.position.set(x, 14, 6); g.add(l); }
  H.set = (t, on) => {
    H.gens.forEach((c, i) => { const k = clamp(on * 3 - i * 0.8); c.position.y = Math.sin(t * 60 + i) * 0.015 * k; c.userData.lamp.material.color.setHex(0x3fe07c).multiplyScalar(3 * k); });
    H.pumps.forEach((p) => { p.userData.fan.rotation.x = t * 20 * on; });
    H.pipeFlow.forEach((a, i) => { const u = (t * 0.4 + i / 6) % 1; const pump = i % 2; a.position.set(-7 + pump * 14 + 2.3, 3 + u * 4, -u * 4); a.rotation.x = -0.5; a.visible = on > 0.3; });
  };
  g.userData.H = H; return g;
}

// ------------------------------------------------------------ SPENT FUEL POOL
export function buildPool() {
  const g = new THREE.Group(); const H = {};
  const W = 14, D = 24, Hh = 12;
  const tile = M.floor(8, 6, { color: 0xe6eef2 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), tile); floor.rotation.x = -Math.PI / 2; floor.position.y = -Hh; g.add(floor);
  for (const [x, z, ry, w] of [[-W / 2, 0, Math.PI / 2, D], [W / 2, 0, -Math.PI / 2, D], [0, -D / 2, 0, W]]) { const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, Hh), tile); wall.position.set(x, -Hh / 2, z); wall.rotation.y = ry; g.add(wall); }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 60), M.floor(10, 10, { color: 0xb6b0a6 })); deck.position.y = -0.5; g.add(deck); deck.visible = false;
  for (const [x, z, w, d] of [[-W / 2 - 10, 0, 20, 60], [W / 2 + 10, 0, 20, 60], [0, -D / 2 - 10, W, 20]]) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), M.floor(4, 6, { color: 0xb6b0a6 })); s.position.set(x, -0.5, z); s.receiveShadow = true; g.add(s); }
  // racks of assemblies, glowing blue
  H.asmMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: .9, roughness: .3, emissive: 0x2a7dff, emissiveIntensity: 0.6 });
  const racks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 4.2, 0.9), H.asmMat, 140); const m4 = new THREE.Matrix4(); let n = 0;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 14; j++) { m4.makeTranslation(-4.5 + i * 1.0, -Hh + 2.2, -9 + j * 1.25); racks.setMatrixAt(n++, m4); }
  g.add(racks);
  H.water = new THREE.Mesh(new THREE.BoxGeometry(W - 0.05, Hh - 0.6, D - 0.05), new THREE.MeshStandardMaterial({ color: 0x2a8cff, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false, emissive: 0x0a3a9a, emissiveIntensity: 0.4 }));
  H.water.position.y = -Hh / 2 - 0.3; g.add(H.water);
  H.glow = new THREE.PointLight(0x3d8bff, 260, 40, 1.2); H.glow.position.set(0, -Hh + 4, 0); g.add(H.glow);
  // lifted assembly + crane
  H.lift = new THREE.Group(); const asm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 0.9), H.asmMat.clone()); asm.material.emissiveIntensity = 1.2; H.lift.add(asm); H.liftAsm = asm;
  H.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), M.darkSteel); g.add(H.cable);
  H.lift.position.set(0.5, -Hh + 2.2, 4); g.add(H.lift);
  H.bridge = new THREE.Mesh(new THREE.BoxGeometry(W + 6, 1.2, 1.6), M.yellow); H.bridge.position.set(0, 11, 4); H.bridge.castShadow = true; g.add(H.bridge);
  H.setLift = (y) => { H.lift.position.y = y; const top = y + 2.1, h = 11 - top; H.cable.scale.y = h; H.cable.position.set(0.5, top + h / 2, 4); };
  for (const x of [-12, 12]) { const l = new THREE.PointLight(0xfff0dc, 120, 50, 1.3); l.position.set(x, 10, 0); g.add(l); }
  g.userData.H = H; return g;
}
