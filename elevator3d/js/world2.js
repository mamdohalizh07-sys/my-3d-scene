// المصعد — الجزء الثاني: بئر المصعد، اللوحة الداخلية، الدرج، الفني، اللافتات
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as W from './world.js';
import * as C from './chars.js';
const { M, rng } = W;
const TL = new THREE.TextureLoader();

const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const cyl = (r, h, m, x = 0, y = 0, z = 0, seg = 12) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.position.set(x, y, z); o.castShadow = true; return o; };

export async function loadTextures2() {
  const jobs = [];
  for (const n of ['concrete_wall_008', 'brushed_concrete']) for (const s of ['diff', 'nor_gl', 'rough'])
    jobs.push(TL.loadAsync(`assets/${n}_${s}_1k.jpg`).then(t => { if (s === 'diff') t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; (W.TEX[n] ||= {})[s] = t; }));
  await Promise.all(jobs);
}
export function buildMaterials2() {
  M.concrete = W.pbr('concrete_wall_008', 1.5, 6, { color: 0xc4bdb2, roughness: 1, normalScale: 1.6 });
  M.concreteF = W.pbr('concrete_wall_008', 1, 1, { color: 0x9a948c, roughness: 1 });
  M.stairC = W.pbr('brushed_concrete', 1, 1, { color: 0xa8a29a, roughness: 0.95 });
  M.rail = new THREE.MeshStandardMaterial({ color: 0x5a5f66, metalness: 0.85, roughness: 0.45 });
  M.railOil = new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.9, roughness: 0.25 });
  M.beam = new THREE.MeshStandardMaterial({ color: 0x2d3138, metalness: 0.6, roughness: 0.55 });
  M.yellow = new THREE.MeshStandardMaterial({ color: 0xe0b020, roughness: 0.5 });
  M.redPaint = new THREE.MeshStandardMaterial({ color: 0xb3221a, roughness: 0.45 });
  M.cable = new THREE.MeshStandardMaterial({ color: 0x222326, metalness: 0.8, roughness: 0.4 });
  M.ldoor = new THREE.MeshStandardMaterial({ color: 0x7c8086, metalness: 0.35, roughness: 0.55 });
  M.cavity = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.8, metalness: 0.3 });
  M.lever = new THREE.MeshStandardMaterial({ color: 0xd8261a, roughness: 0.3, emissive: 0x400000, emissiveIntensity: 0.4 });
  M.bulbOn = new THREE.MeshBasicMaterial({ color: 0xffc67a });
  M.exit = new THREE.MeshBasicMaterial({ map: signTex('مخرج', '#14a55a', '#fff', 256, 128), toneMapped: false });
  M.tube = new THREE.MeshBasicMaterial({ color: 0xeaf3ff });
}

/* ---------------- shaft (around the cabin, cabin stays at the origin) ---------------- */
export const SH = { X: 1.3, ZB: -1.08, ZF: 0.86, FLOOR: 3.4, SILL0: 1.9 };
export function buildShaft() {
  const g = new THREE.Group(); const H = {}; const { X, ZB, ZF, FLOOR, SILL0 } = SH;
  const y0 = -30, y1 = 10, h = y1 - y0, yc = (y0 + y1) / 2;
  const wallT = 0.2;
  g.add(box(wallT, h, ZF - ZB + 0.4, M.concrete, -X - wallT / 2, yc, (ZF + ZB) / 2));
  g.add(box(wallT, h, ZF - ZB + 0.4, M.concrete, X + wallT / 2, yc, (ZF + ZB) / 2));
  g.add(box(2 * X + 0.4, h, wallT, M.concrete, 0, yc, ZB - wallT / 2));
  // front wall: columns + pieces between landing openings
  const DW = W.CAB.DW, DH = W.CAB.DH; const colW = X - DW / 2 - 0.08;
  for (const sx of [-1, 1]) g.add(box(colW, h, wallT, M.concrete, sx * (DW / 2 + 0.08 + colW / 2), yc, ZF + wallT / 2));
  H.landings = [];
  for (let k = -10; k <= 2; k++) {
    const ys = SILL0 + k * FLOOR; // sill of this landing
    // concrete between this lintel and the next sill
    g.add(box(DW + 0.16, FLOOR - DH - 0.1, wallT, M.concrete, 0, ys + DH + 0.05 + (FLOOR - DH - 0.1) / 2, ZF + wallT / 2));
    // landing door backs (closed)
    const dg = new THREE.Group(); dg.position.set(0, ys, 0); g.add(dg);
    for (const sx of [-1, 1]) dg.add(box(DW / 2 + 0.02, DH, 0.03, M.ldoor, sx * (DW / 4 + 0.01), DH / 2, ZF + 0.05));
    dg.add(box(DW + 0.16, 0.1, 0.06, M.beam, 0, DH + 0.05, ZF + 0.03)); // header/track
    dg.add(box(DW + 0.2, 0.03, 0.12, M.rail, 0, -0.015, ZF - 0.03)); // sill
    dg.add(box(DW + 0.1, 0.5, 0.008, M.steelDark, 0, -0.27, ZF - 0.085)); // toe guard of landing
    // floor number stencil
    const n = 6 + k; if (n >= 1 && n <= 12) { const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshStandardMaterial({ map: stencilTex(String(n)), transparent: true, roughness: 1 })); lbl.position.set(DW / 2 + 0.35, 1.0, ZF - 0.002); lbl.rotation.y = Math.PI; dg.add(lbl); }
    H.landings.push(dg);
  }
  // T guide rails on the side walls + brackets
  for (const sx of [-1, 1]) {
    const x = sx * (X - 0.04);
    g.add(box(0.02, h, 0.14, M.rail, x, yc, 0)); // flange against wall (seen edge-on)
    g.add(box(0.14, h, 0.018, M.railOil, sx * (X - 0.12), yc, 0)); // blade
    for (let y = y0 + 1; y < y1; y += 2.5) g.add(box(0.12, 0.08, 0.3, M.beam, x + sx * 0.02, y, 0));
  }
  // counterweight rails + counterweight on back wall
  for (const x of [0.25, 0.95]) g.add(box(0.05, h, 0.05, M.rail, x, yc, ZB + 0.12));
  H.cw = new THREE.Group(); g.add(H.cw);
  H.cw.add(box(0.66, 1.6, 0.16, M.beam, 0.6, 0.8, ZB + 0.14));
  for (let i = 0; i < 10; i++) H.cw.add(box(0.6, 0.12, 0.14, M.steelDark, 0.6, 0.12 + i * 0.145, ZB + 0.14));
  // pit / work lamps down the shaft
  H.lamps = [];
  for (const y of [-3.2, -9.2, -15.2, -21.2, -27.2]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.bulbOn); b.position.set(-X + 0.06, y, ZB + 0.25); g.add(b);
    const cage = box(0.12, 0.16, 0.1, M.beam, -X + 0.05, y, ZB + 0.25); cage.castShadow = false; g.add(cage);
    const L = new THREE.PointLight(0xffb060, 16, 10, 1.5); L.position.set(-X + 0.25, y, ZB + 0.35); g.add(L); H.lamps.push(L);
  }
  H.fill = new THREE.PointLight(0x8fa4c8, 2.2, 6, 1.4); H.fill.position.set(0.95, 2.6, 0.55); g.add(H.fill);
  // hoist cables from cabin to the machine room
  H.cables = new THREE.Group(); g.add(H.cables);
  g.userData.H = H; return g;
}
// parts that ride with the cabin (sling, safety gear, cables, roof kit, apron)
export function buildCarFrame(cabinGroup) {
  const g = new THREE.Group(); const H = {}; const { X } = SH; const CH = W.CAB.H;
  for (const sx of [-1, 1]) {
    g.add(box(0.1, CH + 0.55, 0.1, M.beam, sx * 0.9, (CH + 0.55) / 2 - 0.2, 0));
    // guide shoes on the rails
    for (const y of [-0.12, CH + 0.3]) { g.add(box(X - 0.9 - 0.12, 0.08, 0.08, M.beam, sx * ((X + 0.9 - 0.12) / 2 - 0.02), y, 0)); g.add(box(0.06, 0.16, 0.12, M.yellow, sx * (X - 0.16), y, 0)); }
  }
  g.add(box(1.9, 0.14, 0.14, M.beam, 0, CH + 0.3, 0)); // crosshead
  g.add(box(1.9, 0.12, 0.12, M.beam, 0, -0.16, 0)); // plank
  // hitch + cables
  g.add(box(0.3, 0.12, 0.2, M.steelDark, 0, CH + 0.43, 0));
  for (const dx of [-0.075, -0.025, 0.025, 0.075]) { const c = cyl(0.007, 14, M.cable, dx, CH + 0.5 + 7, 0, 6); g.add(c); }
  // safety-gear (brake) jaws near each rail
  H.brakes = [];
  for (const sx of [-1, 1]) {
    const b = new THREE.Group(); b.position.set(sx * (X - 0.12), -0.02, 0); g.add(b);
    b.add(box(0.12, 0.16, 0.24, M.redPaint, -sx * 0.05, 0, 0));
    for (const sz of [-1, 1]) { const j = box(0.07, 0.2, 0.035, M.steelPolish, sx * 0.04, 0, sz * 0.03); b.add(j); }
    b.userData.sx = sx; H.brakes.push(b);
  }
  // roof kit: inspection box, fan, junction box, balustrade
  g.add(box(0.36, 0.18, 0.22, M.yellow, -0.45, CH + 0.15, -0.35));
  g.add(box(0.06, 0.06, 0.01, M.redPaint, -0.45, CH + 0.2, -0.235));
  const fan = cyl(0.17, 0.08, M.beam, 0.25, CH + 0.1, -0.3, 20); g.add(fan);
  g.add(box(0.2, 0.12, 0.14, M.steelDark, 0.55, CH + 0.12, 0.25));
  for (const [x, z, w, d] of [[0, -0.66, 1.5, 0.03], [-0.76, -0.1, 0.03, 1.1], [0.76, -0.1, 0.03, 1.1]]) g.add(box(w, 0.03, d, M.yellow, x, CH + 0.75, z));
  for (const [x, z] of [[-0.76, -0.66], [0.76, -0.66], [-0.76, 0.45], [0.76, 0.45]]) g.add(box(0.03, 0.72, 0.03, M.yellow, x, CH + 0.39, z));
  // apron below the cabin door
  g.add(box(W.CAB.DW + 0.2, 0.75, 0.01, M.steelDark, 0, -0.375, W.CAB.D / 2 + 0.06));
  // underside of the floor
  g.add(box(W.CAB.W + 0.06, 0.08, W.CAB.D + 0.06, M.beam, 0, -0.04, 0));
  // outer skins of the cabin walls (so it reads as a box from the shaft)
  for (const sx of [-1, 1]) g.add(box(0.02, CH, W.CAB.D, M.steelDark, sx * (W.CAB.W / 2 + 0.06), CH / 2, 0));
  g.add(box(W.CAB.W + 0.1, CH, 0.02, M.steelDark, 0, CH / 2, -W.CAB.D / 2 - 0.06));
  g.visible = false; cabinGroup.add(g); g.userData.H = H; return g;
}

/* ---------------- panel interior: wiring, breakers, the red lever ---------------- */
export function buildPanelKit(H) {
  // swing pivot at the outer edge of the plate
  const pv = new THREE.Group(); const px = H.panel.position.x - 0.1; pv.position.set(px, 0, H.panel.position.z); H.cabin.add(pv);
  const pp = H.panel.position.clone(); H.panel.position.set(pp.x - px, pp.y, 0); pv.add(H.panel); H.panelPivot = pv;
  // screws on the plate corners
  H.screws = [];
  for (const [x, y] of [[-0.08, 0.28], [0.08, 0.28], [-0.08, -0.28], [0.08, -0.28]]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.005, 16).rotateX(Math.PI / 2), M.steelPolish); s.position.set(x, y, 0.008); H.panel.add(s); H.screws.push(s);
  }
  // cavity behind the plate (in cabin coords)
  const cav = new THREE.Group(); cav.position.copy(pp); H.cabin.add(cav); H.cavity = cav;
  const back = box(0.19, 0.6, 0.004, M.cavity, 0, 0, -0.0); back.position.z = 0.0; cav.add(back);
  for (const sx of [-1, 1]) cav.add(box(0.006, 0.6, 0.028, M.cavity, sx * 0.095, 0, -0.014));
  for (const sy of [-1, 1]) cav.add(box(0.19, 0.006, 0.028, M.cavity, 0, sy * 0.3, -0.014));
  const r = rng(5); const wc = [0xc0392b, 0x2e86de, 0xf1c40f, 0x27ae60, 0x111111, 0xecf0f1];
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.3 + r() * 0.2, 6), new THREE.MeshStandardMaterial({ color: wc[i % wc.length], roughness: 0.5 })); c.position.set(-0.07 + i * 0.017, 0.05 + r() * 0.05, -0.006 - r() * 0.006); c.rotation.z = (r() - 0.5) * 0.25; cav.add(c); }
  for (let i = 0; i < 4; i++) { const b = box(0.032, 0.06, 0.018, new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.6 }), -0.06 + i * 0.04, 0.2, -0.01); cav.add(b); const led = new THREE.Mesh(new THREE.PlaneGeometry(0.006, 0.006), new THREE.MeshBasicMaterial({ color: i === 2 ? 0xff3020 : 0x30ff60, toneMapped: false })); led.position.set(-0.06 + i * 0.04, 0.22, -0.0195); led.rotation.y = Math.PI; cav.add(led); }
  // hazard label + lever
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.05), new THREE.MeshBasicMaterial({ map: hazardTex('فرامل يدوية'), toneMapped: false })); lab.position.set(0, -0.2, -0.003); lab.rotation.y = Math.PI; cav.add(lab); H.leverLabel = lab;
  const base = box(0.05, 0.05, 0.02, M.steelDark, 0, -0.08, -0.012); cav.add(base);
  const lv = new THREE.Group(); lv.position.set(0, -0.08, -0.024); cav.add(lv); H.lever = lv;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 10), M.steelPolish); rod.position.y = 0.055; lv.add(rod);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.017, 16, 12), M.lever); knob.position.y = 0.115; lv.add(knob); H.knob = knob;
  cav.visible = false;
  H.setPanel = (open, lever) => { pv.rotation.y = open * 1.75; cav.visible = open > 0.001; lv.rotation.x = -lever * 2.4; };
}

/* ---------------- stairwell (separate set, far from the cabin) ---------------- */
export const ST = { X: 12, Z: 0, RISE: 0.17, RUN: 0.28, N: 16, W: 1.3 };
export function buildStairs() {
  const g = new THREE.Group(); g.position.set(ST.X, 0, ST.Z); const H = {}; const { RISE, RUN, N, W: w } = ST;
  g.add(box(w + 2, 0.1, 3, M.stairC, 0, -0.05, -1.4));
  for (let i = 0; i < N; i++) { const s = box(w, RISE * (i + 1), RUN, M.stairC, 0, RISE * (i + 1) / 2, i * RUN + RUN / 2); g.add(s);
    const nose = box(w, 0.015, 0.03, M.yellow, 0, RISE * (i + 1) + 0.006, i * RUN + 0.015); nose.castShadow = false; g.add(nose); }
  const topZ = N * RUN, topY = N * RISE; g.add(box(w + 0.6, 0.1, 2, M.stairC, 0, topY - 0.05, topZ + 1));
  for (const sx of [-1, 1]) g.add(box(0.12, 8, topZ + 5, M.plaster, sx * (w / 2 + 0.06), 3, topZ / 2));
  g.add(box(w + 0.4, 8, 0.12, M.plaster, 0, 3, topZ + 2.1));
  g.add(box(w + 0.4, 0.1, topZ + 5, M.plasterDark, 0, topY + 2.9, topZ / 2));
  // handrail
  const len = Math.hypot(topZ, topY); const hr = cyl(0.02, len, M.steelPolish, -w / 2 + 0.1, topY / 2 + 0.9, topZ / 2, 10); hr.rotation.x = Math.PI / 2 - Math.atan2(topY, topZ); g.add(hr);
  for (let i = 0; i <= N; i += 4) g.add(cyl(0.012, 0.9, M.steelPolish, -w / 2 + 0.1, RISE * i + 0.45, i * RUN, 8));
  // exit sign + fluorescent tubes
  const ex = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), M.exit); ex.position.set(0, topY + 2.3, topZ + 2.03); ex.rotation.y = Math.PI; g.add(ex);
  H.lights = [];
  for (const z of [0.6, topZ * 0.7, topZ + 1]) { const tb = box(0.08, 0.04, 1.0, M.tube, 0.3, (z / RUN) * RISE + 2.6, z); tb.castShadow = false; g.add(tb);
    const L = new THREE.PointLight(0xe8f0ff, 3.5, 5, 1.5); L.position.set(0.3, (z / RUN) * RISE + 2.45, z); g.add(L); H.lights.push(L); }
  const door = box(0.9, 2.1, 0.05, M.steelDark, 0, 1.05, -2.85); g.add(door);
  g.userData.H = H; return g;
}

/* ---------------- props ---------------- */
export function buildBadge() {
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.115), new THREE.MeshStandardMaterial({ map: badgeTex(), roughness: 0.35, metalness: 0 }));
  g.add(card); const clip = box(0.02, 0.012, 0.004, M.steelPolish, 0, 0.062, 0.002); g.add(clip);
  return g;
}
export function buildSignBoard() { // A-frame "under maintenance"
  const g = new THREE.Group(); const tex = signBoardTex();
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.85, 0.015), [M.yellow, M.yellow, M.yellow, M.yellow, m, m]); p.position.set(0, 0.42, s * 0.13); p.rotation.x = s * 0.28; p.castShadow = true; g.add(p); }
  return g;
}
export function buildPaperSign() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.42), new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.9, color: 0xa8a8a8 }));
  m.castShadow = false; return m;
}
export function buildToolbox() {
  const g = new THREE.Group(); g.add(box(0.5, 0.22, 0.24, M.redPaint, 0, 0.11, 0)); g.add(box(0.5, 0.04, 0.24, M.beam, 0, 0.24, 0));
  g.add(box(0.26, 0.02, 0.03, M.steelPolish, 0, 0.32, 0)); for (const x of [-0.12, 0.12]) g.add(box(0.02, 0.07, 0.02, M.steelPolish, x, 0.285, 0));
  return g;
}

/* ---------------- the real technician (Mixamo-style worker) ---------------- */
export function makeTech(gl) {
  const o = SkeletonUtils.clone(gl.scene); const B = {};
  o.traverse(b => { if (b.isBone) B[b.name.replace(/mixamorig1:?|_\d+$/g, '')] = b;
    if (b.isMesh) { b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; b.material = b.material.clone(); b.material.envMapIntensity = 0.6; if (b.material.alphaTest > 0 || b.material.transparent) { b.material.alphaToCoverage = true; b.material.transparent = false; b.material.alphaTest = Math.max(0.3, b.material.alphaTest); } } });
  // the skeleton is already in metres with feet at y = 0 (the mesh node carries a cm scale that the skin ignores)
  const root = new THREE.Group(); root.add(o);
  root.userData = { B, kind: 'tech', model: o, armDown: 1.3, ...C.rigInfo(root, B) };
  return root;
}

/* ---------------- canvas textures ---------------- */
function ctex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function signTex(txt, bg, fg, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `900 ${h * 0.55}px Cairo`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(txt, w / 2, h * 0.56); return ctex(c); }
function stencilTex(n) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(230,200,60,0.85)'; g.font = '900 110px Cairo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 70); return ctex(c); }
function hazardTex(txt) { const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#f2c200'; g.fillRect(0, 0, 384, 128); g.fillStyle = '#111'; for (let x = -128; x < 384; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 20, 0); g.lineTo(x + 20 - 24, 24); g.lineTo(x - 24, 24); g.fill(); g.beginPath(); g.moveTo(x, 104); g.lineTo(x + 20, 104); g.lineTo(x - 4, 128); g.lineTo(x - 24, 128); g.fill(); }
  g.font = '900 58px Cairo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(txt, 192, 68); return ctex(c); }
function badgeTex() { const c = document.createElement('canvas'); c.width = 340; c.height = 460; const g = c.getContext('2d');
  g.fillStyle = '#f7f7f5'; g.beginPath(); g.roundRect(0, 0, 340, 460, 22); g.fill();
  g.fillStyle = '#1f4fa0'; g.beginPath(); g.roundRect(0, 0, 340, 110, [22, 22, 0, 0]); g.fill();
  g.fillStyle = '#fff'; g.font = '900 40px Cairo'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('صيانة المصاعد', 170, 70);
  g.fillStyle = '#c9ced8'; g.beginPath(); g.roundRect(105, 135, 130, 150, 14); g.fill(); g.fillStyle = '#8a91a0'; g.beginPath(); g.arc(170, 190, 32, 0, 7); g.fill(); g.beginPath(); g.ellipse(170, 285, 55, 45, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#16181d'; g.font = '900 62px Cairo'; g.fillText('فني صيانة', 170, 360);
  g.fillStyle = '#c9302c'; g.fillRect(40, 390, 260, 8); g.fillStyle = '#555'; g.font = '700 30px Cairo'; g.fillText('رقم ٠٤٧', 170, 438);
  return ctex(c); }
function signBoardTex() { const c = document.createElement('canvas'); c.width = 300; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#f5c400'; g.fillRect(0, 0, 300, 512); g.fillStyle = '#111'; g.beginPath(); g.moveTo(150, 40); g.lineTo(250, 210); g.lineTo(50, 210); g.closePath(); g.fill();
  g.fillStyle = '#f5c400'; g.font = '900 120px Cairo'; g.textAlign = 'center'; g.fillText('!', 150, 195);
  g.fillStyle = '#111'; g.font = '900 64px Cairo'; g.direction = 'rtl'; g.fillText('تحت', 150, 320); g.fillText('الصيانة', 150, 400); return ctex(c); }
function paperTex() { const c = document.createElement('canvas'); c.width = 300; c.height = 420; const g = c.getContext('2d');
  g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, 300, 420); g.fillStyle = 'rgba(200,190,160,.5)'; g.fillRect(110, 0, 80, 26);
  g.fillStyle = '#c9302c'; g.font = '900 92px Cairo'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('معطّل', 150, 150);
  g.fillStyle = '#222'; g.font = '800 34px Cairo'; g.fillText('المصعد خارج الخدمة', 150, 225); g.fillText('حتى إشعار آخر', 150, 268);
  g.fillStyle = '#555'; g.font = '700 30px Cairo'; g.fillText('من تاريخ: ٦ / ١٢', 150, 350); g.fillText('— إدارة العمارة', 150, 392); return ctex(c); }
export function skyTex() { const c = document.createElement('canvas'); c.width = 16; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#5f93d0'); gr.addColorStop(0.45, '#9cc2e8'); gr.addColorStop(0.55, '#e9dcc6'); gr.addColorStop(1, '#c8b9a2'); g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
  const t = ctex(c); t.mapping = THREE.EquirectangularReflectionMapping; return t; }
