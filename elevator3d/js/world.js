// المصعد ثلاثي الأبعاد — المواد والأماكن والشخصيات
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
RectAreaLightUniformsLib.init();

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const easeOut = (k) => { k = clamp(k); return 1 - Math.pow(1 - k, 3); };
export function rng(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

/* ---------------- textures ---------------- */
const TL = new THREE.TextureLoader();
export const TEX = {};
export async function loadTextures() {
  const names = ['marble_01', 'granite_tile', 'plastered_wall_04', 'metal_plate_02'];
  const jobs = [];
  for (const n of names) for (const s of ['diff', 'nor_gl', 'rough']) jobs.push(TL.loadAsync(`assets/${n}_${s}_1k.jpg`).then(t => { if (s === 'diff') t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; (TEX[n] ||= {})[s] = t; }));
  await Promise.all(jobs);
}
function rep(t, rx, ry) { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; }
export function pbr(name, rx, ry, o = {}) {
  const T = TEX[name]; const m = new THREE.MeshStandardMaterial({ map: rep(T.diff, rx, ry), normalMap: rep(T.nor_gl, rx, ry), roughnessMap: rep(T.rough, rx, ry), roughness: o.roughness ?? 1, metalness: o.metalness ?? 0 });
  if (o.color !== undefined) m.color = new THREE.Color(o.color);
  if (o.normalScale) m.normalScale.setScalar(o.normalScale);
  return m;
}
// brushed stainless steel (procedural, vertical grain)
function brushedTex(seed = 3) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 2600; i++) { const x = r() * 256, v = Math.floor(90 + r() * 80); g.fillStyle = `rgba(${v},${v},${v},${0.08 + r() * 0.18})`; g.fillRect(x, 0, 0.6 + r() * 1.2, 1024); }
  for (let i = 0; i < 40; i++) { const y = r() * 1024; g.fillStyle = `rgba(255,255,255,${r() * 0.04})`; g.fillRect(0, y, 256, 1 + r() * 30); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
export const M = {};
export function buildMaterials() {
  const br = brushedTex();
  M.steel = new THREE.MeshStandardMaterial({ color: 0xc4c9cf, metalness: 0.9, roughness: 0.62, roughnessMap: br, envMapIntensity: 2.0 });
  M.steelWall = new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.75, roughness: 0.82, roughnessMap: br, envMapIntensity: 1.6 });
  M.steelDark = new THREE.MeshStandardMaterial({ color: 0x7a8088, metalness: 1, roughness: 0.38, roughnessMap: br });
  M.steelPolish = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 1, roughness: 0.2, envMapIntensity: 2 });
  M.seam = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7, metalness: 0.4 });
  M.cabFloor = pbr('granite_tile', 1.4, 1.2, { color: 0x8c8a88, roughness: 0.85 });
  M.ceil = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.6, metalness: 0.5 });
  M.led = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff4e0, emissiveIntensity: 1.3 });
  M.ledOff = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.3, metalness: 0.2 });
  M.marble = pbr('marble_01', 5, 5, { color: 0xe8e2d8, roughness: 0.35 });
  M.plaster = pbr('plastered_wall_04', 4, 2, { color: 0xd8cbb6 });
  M.plasterDark = pbr('plastered_wall_04', 4, 2, { color: 0x8f8476 });
  M.trim = new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.55 });
  M.black = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.4 });
  M.btn = new THREE.MeshStandardMaterial({ color: 0xe8ebee, metalness: 0.6, roughness: 0.25 });
  M.btnLit = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xff9a1f, emissiveIntensity: 3 });
  M.btnRed = new THREE.MeshStandardMaterial({ color: 0xc92a1e, roughness: 0.35, emissive: 0xff2a10, emissiveIntensity: 0 });
  M.wood = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.6 });
  M.leaf = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.7, side: THREE.DoubleSide });
  M.pot = new THREE.MeshStandardMaterial({ color: 0x2a2725, roughness: 0.5 });
  M.hood = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.95, envMapIntensity: 0.4, side: THREE.DoubleSide });
  M.void = new THREE.MeshBasicMaterial({ color: 0x000000 });
}
// canvas display (floor indicator)
export function displayTex(w = 256, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.userData.draw = (txt, arrow = 0, color = '#ff3b2a') => {
    g.fillStyle = '#050505'; g.fillRect(0, 0, w, h);
    g.fillStyle = color; g.font = `900 ${h * 0.78}px Cairo, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 12; g.fillText(txt, w * 0.45, h * 0.55);
    if (arrow) { g.beginPath(); const ax = w * 0.82, ay = h * 0.5; if (arrow > 0) { g.moveTo(ax, ay - 26); g.lineTo(ax + 20, ay + 10); g.lineTo(ax - 20, ay + 10); } else { g.moveTo(ax, ay + 26); g.lineTo(ax + 20, ay - 10); g.lineTo(ax - 20, ay - 10); } g.fill(); }
    t.needsUpdate = true;
  };
  return t;
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };

/* ---------------- the cabin + lobby (one set) ----------------
   cabin interior: x ∈ [-0.8,0.8], z ∈ [-0.7,0.7], y ∈ [0,2.3]; doors at z = +0.7; lobby is z > 0.78 */
export const CAB = { W: 1.6, D: 1.4, H: 2.3, DW: 0.9, DH: 2.1 };
export function buildSet() {
  const g = new THREE.Group(); const H = {}; const { W, D, H: CH, DW, DH } = CAB;
  H.cabin = new THREE.Group(); g.add(H.cabin);
  const cab = H.cabin;
  // floor
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.cabFloor); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; cab.add(fl);
  // back wall: 3 brushed panels with seams
  const pw = W / 3;
  for (let i = 0; i < 3; i++) cab.add(box(pw - 0.008, CH, 0.03, M.steelWall, -W / 2 + pw * (i + 0.5), CH / 2, -D / 2 - 0.015));
  cab.add(box(W, CH, 0.01, M.seam, 0, CH / 2, -D / 2 - 0.035));
  // side walls: 2 panels each
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 2; i++) cab.add(box(0.03, CH, D / 2 - 0.008, M.steelWall, sx * (W / 2 + 0.015), CH / 2, -D / 2 + D / 4 * (2 * i + 1)));
    cab.add(box(0.01, CH, D, M.seam, sx * (W / 2 + 0.035), CH / 2, 0));
  }
  // skirting + handrails
  for (const [w, x, z, ry] of [[W, 0, -D / 2 + 0.005, 0], [D, -W / 2 + 0.005, 0, Math.PI / 2], [D, W / 2 - 0.005, 0, Math.PI / 2]]) { const s = box(w, 0.1, 0.012, M.steelDark, x, 0.05, z); s.rotation.y = ry; cab.add(s); }
  const railG = new THREE.CylinderGeometry(0.018, 0.018, 1, 16); railG.rotateZ(Math.PI / 2);
  const rail = (len, x, z, ry) => { const r = new THREE.Mesh(railG, M.steelPolish); r.scale.x = len; r.position.set(x, 0.92, z); r.rotation.y = ry; r.castShadow = true; cab.add(r); };
  rail(W - 0.16, 0, -D / 2 + 0.06, 0); rail(D - 0.3, -W / 2 + 0.06, -0.05, Math.PI / 2); rail(D - 0.3, W / 2 - 0.06, -0.05, Math.PI / 2);
  // ceiling + LED panel
  cab.add(box(W + 0.08, 0.06, D + 0.08, M.ceil, 0, CH + 0.03, 0));
  H.led = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), M.led); H.led.rotation.x = Math.PI / 2; H.led.position.set(0, CH - 0.002, -0.05); cab.add(H.led);
  const ledFrame = box(1.06, 0.02, 0.86, M.steelDark, 0, CH - 0.01, -0.05); ledFrame.castShadow = false; cab.add(ledFrame);
  H.hatch = box(0.5, 0.012, 0.5, M.ceil, 0.42, CH - 0.004, 0.42); H.hatch.castShadow = false; cab.add(H.hatch);
  // front wall pieces (inside), door opening centered
  const side = (W - DW) / 2;
  for (const sx of [-1, 1]) cab.add(box(side, CH, 0.06, M.steel, sx * (DW / 2 + side / 2), CH / 2, D / 2 + 0.03));
  cab.add(box(DW, CH - DH, 0.06, M.steel, 0, DH + (CH - DH) / 2, D / 2 + 0.03));
  // button panel (inside, right of the door as you face it from inside → x<0 side)
  H.panel = new THREE.Group(); H.panel.position.set(-(DW / 2 + side / 2), 1.12, D / 2 - 0.002); H.panel.rotation.y = Math.PI; cab.add(H.panel);
  H.panel.add(box(0.2, 0.62, 0.012, M.steelPolish, 0, 0, 0));
  H.dispTex = displayTex(); H.dispTex.userData.draw('G');
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.07), new THREE.MeshBasicMaterial({ map: H.dispTex, toneMapped: false })); disp.position.set(0, 0.24, 0.008); H.panel.add(disp);
  H.buttons = {}; const btnG = new THREE.CylinderGeometry(0.018, 0.018, 0.01, 24); btnG.rotateX(Math.PI / 2);
  const labels = [[9, 8], [7, 6], [5, 4], [3, 2], [1, 'G']];
  labels.forEach((row, i) => row.forEach((n, j) => { const b = new THREE.Mesh(btnG, M.btn.clone()); b.position.set(-0.045 + j * 0.09, 0.14 - i * 0.07, 0.008); H.panel.add(b); H.buttons[n] = b;
    const lt = labelTex(String(n)); const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), new THREE.MeshBasicMaterial({ map: lt, transparent: true })); lp.position.set(b.position.x + (j ? 0.034 : -0.034), b.position.y, 0.007); H.panel.add(lp); }));
  H.alarmBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 24).rotateX(Math.PI / 2), M.btnRed); H.alarmBtn.position.set(0, -0.24, 0.008); H.panel.add(H.alarmBtn);
  const bell = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), new THREE.MeshBasicMaterial({ map: labelTex('🔔'), transparent: true })); bell.position.set(0.045, -0.24, 0.007); H.panel.add(bell);
  // doors (slide along x), cabin doors at z = D/2+0.07, landing doors at z = D/2+0.12
  H.doors = []; const dW = DW / 2 + 0.02;
  for (const sx of [-1, 1]) { const d = box(dW, DH, 0.03, M.steel, sx * dW / 2, DH / 2, D / 2 + 0.085); d.userData.sx = sx; cab.add(d); H.doors.push(d); }
  H.setDoors = (open) => { for (const d of H.doors) d.position.x = d.userData.sx * (dW / 2 + open * (dW - 0.02)); };
  // lights (cabin)
  H.cabArea = new THREE.RectAreaLight(0xfff1dc, 9, 1.0, 0.8); H.cabArea.position.set(0, CH - 0.01, -0.05); H.cabArea.rotation.x = -Math.PI / 2; cab.add(H.cabArea);
  H.cabLight = new THREE.SpotLight(0xfff1dc, 2.5, 6, 1.25, 0.9, 1.6); H.cabLight.position.set(0, CH - 0.05, -0.05); H.cabLight.target.position.set(0, 0, 0.1);
  H.cabLight.castShadow = true; H.cabLight.shadow.mapSize.set(2048, 2048); H.cabLight.shadow.bias = -0.0004; H.cabLight.shadow.normalBias = 0.02; H.cabLight.shadow.camera.near = 0.1;
  cab.add(H.cabLight, H.cabLight.target);
  H.cabFill = new THREE.PointLight(0xfff1dc, 0.8, 4, 2); H.cabFill.position.set(0, 1.7, 0.6); cab.add(H.cabFill);
  // emergency light (red) — small lamp near ceiling
  H.emLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.06), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1a0a, emissiveIntensity: 0 })); H.emLamp.position.set(0, CH - 0.03, D / 2 - 0.05); cab.add(H.emLamp);
  H.emLight = new THREE.PointLight(0xff2a14, 0, 5, 1.4); H.emLight.position.set(0, CH - 0.12, D / 2 - 0.2); H.emLight.castShadow = true; H.emLight.shadow.mapSize.set(1024, 1024); H.emLight.shadow.bias = -0.002; cab.add(H.emLight);

  /* ---- lobby ---- */
  H.lobby = new THREE.Group(); g.add(H.lobby); const lb = H.lobby; const LZ = D / 2 + 0.135; // wall plane
  const lf = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), M.marble); lf.rotation.x = -Math.PI / 2; lf.position.set(0, 0.001, LZ + 4); lf.receiveShadow = true; lb.add(lf);
  const wallH = 3.0;
  const wl = (w, x) => { const m = box(w, wallH, 0.1, M.plaster, x, wallH / 2, LZ + 0.05); lb.add(m); };
  wl(4.5, -(DW / 2 + 2.25)); wl(4.5, DW / 2 + 2.25); lb.add(box(DW, wallH - DH, 0.1, M.plaster, 0, DH + (wallH - DH) / 2, LZ + 0.05));
  // side walls + ceiling of lobby
  lb.add(box(0.1, wallH, 6, M.plaster, -3.2, wallH / 2, LZ + 3)); lb.add(box(0.1, wallH, 6, M.plaster, 3.2, wallH / 2, LZ + 3));
  lb.add(box(7, 0.1, 6.5, M.plasterDark, 0, wallH + 0.05, LZ + 3));
  lb.add(box(6.5, wallH, 0.1, M.plaster, 0, wallH / 2, LZ + 6.0));
  lb.add(box(1.0, 2.2, 0.06, M.wood, -1.6, 1.1, LZ + 5.94)); lb.add(box(1.0, 2.2, 0.06, M.wood, 1.6, 1.1, LZ + 5.94));
  lb.add(box(7, 0.12, 0.02, M.trim, 0, 0.06, LZ + 0.11));
  // landing doors
  H.ldoors = [];
  for (const sx of [-1, 1]) { const d = box(dW, DH, 0.03, M.steel, sx * dW / 2, DH / 2, LZ - 0.02); d.userData.sx = sx; lb.add(d); H.ldoors.push(d); }
  H.setLDoors = (open) => { for (const d of H.ldoors) d.position.x = d.userData.sx * (dW / 2 + open * (dW - 0.02)); };
  // steel frame around opening
  for (const sx of [-1, 1]) lb.add(box(0.09, DH + 0.09, 0.05, M.steelPolish, sx * (DW / 2 + 0.045), (DH + 0.09) / 2, LZ + 0.11));
  lb.add(box(DW + 0.18, 0.09, 0.05, M.steelPolish, 0, DH + 0.045, LZ + 0.11));
  // floor indicator above
  H.lDispTex = displayTex(); H.lDispTex.userData.draw('G');
  lb.add(box(0.36, 0.16, 0.03, M.black, 0, DH + 0.3, LZ + 0.115));
  const ld = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.13), new THREE.MeshBasicMaterial({ map: H.lDispTex, toneMapped: false })); ld.position.set(0, DH + 0.3, LZ + 0.132); lb.add(ld);
  // call button
  H.call = new THREE.Group(); H.call.position.set(0.78, 1.12, LZ + 0.105); lb.add(H.call);
  H.call.add(box(0.1, 0.2, 0.012, M.steelPolish));
  H.callBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24).rotateX(Math.PI / 2), M.btn.clone()); H.callBtn.position.z = 0.01; H.call.add(H.callBtn);
  // decor: plant + picture + bench
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.5, 24), M.pot); pot.position.set(-1.9, 0.25, LZ + 0.5); pot.castShadow = true; lb.add(pot);
  const r = rng(9); const leafG = new THREE.PlaneGeometry(0.12, 0.6); leafG.translate(0, 0.3, 0);
  for (let i = 0; i < 26; i++) { const l = new THREE.Mesh(leafG, M.leaf); l.position.set(-1.9, 0.48, LZ + 0.5); l.rotation.set(-0.3 - r() * 0.6, r() * 6.28, 0, 'YXZ'); l.scale.setScalar(0.7 + r() * 0.8); l.castShadow = true; lb.add(l); }
  const pic = box(0.7, 0.5, 0.03, M.trim, 1.9, 1.6, LZ + 0.12); lb.add(pic);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshStandardMaterial({ map: artTex(), roughness: 0.6 })); art.position.set(1.9, 1.6, LZ + 0.137); lb.add(art);
  // lobby downlights
  H.lobbyLights = [];
  for (const [x, z] of [[-1.2, LZ + 1.2], [1.2, LZ + 1.2], [0, LZ + 2.6]]) {
    const L = new THREE.SpotLight(0xffe2bd, 14, 7, 0.95, 0.85, 1.5); L.position.set(x, wallH - 0.05, z); L.target.position.set(x, 0, z - 0.3);
    L.castShadow = x === 0; if (L.castShadow) { L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0004; }
    lb.add(L, L.target); H.lobbyLights.push(L);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24), new THREE.MeshBasicMaterial({ color: 0xfff1d8 })); disc.rotation.x = Math.PI / 2; disc.position.set(x, wallH - 0.001, z); lb.add(disc);
  }
  g.userData.H = H; return g;
}
function labelTex(s) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#2a2d31'; g.font = '800 44px Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 32, 36);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function artTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 170; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 170); gr.addColorStop(0, '#d8a46a'); gr.addColorStop(1, '#7c4a2e'); g.fillStyle = gr; g.fillRect(0, 0, 256, 170);
  g.fillStyle = '#4b2c1d'; g.beginPath(); g.moveTo(0, 130); g.quadraticCurveTo(80, 90, 140, 120); g.quadraticCurveTo(200, 150, 256, 110); g.lineTo(256, 170); g.lineTo(0, 170); g.fill();
  g.fillStyle = '#f5e2b8'; g.beginPath(); g.arc(190, 55, 22, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------------- exterior (night building) ---------------- */
export function buildExterior() {
  const g = new THREE.Group(); const H = {};
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.85 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const walk = box(60, 0.15, 4, new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.9 }), 0, 0.075, 6); g.add(walk);
  // building with window grid texture
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x2 = c.getContext('2d'); const r = rng(14);
  x2.fillStyle = '#3c3a38'; x2.fillRect(0, 0, 512, 1024);
  const floors = 11, cols = 5; H.win = [];
  for (let f = 0; f < floors; f++) for (let k = 0; k < cols; k++) { const x = 30 + k * 96, y = 30 + f * 90; const lit = r() < 0.13; x2.fillStyle = lit ? '#f2c071' : '#151820'; x2.fillRect(x, y, 70, 60); x2.fillStyle = '#2a2826'; x2.fillRect(x + 33, y, 4, 60); }
  const bt = new THREE.CanvasTexture(c); bt.colorSpace = THREE.SRGBColorSpace;
  const em = new THREE.CanvasTexture(c); em.colorSpace = THREE.SRGBColorSpace;
  H.bmat = new THREE.MeshStandardMaterial({ map: bt, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.8 });
  const side = new THREE.MeshStandardMaterial({ color: 0x34322f, roughness: 0.9 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(14, 33, 10), [side, side, side, side, H.bmat, side]); b.position.set(0, 16.5, -5); b.castShadow = b.receiveShadow = true; g.add(b);
  // floor 9 highlight frame
  H.hl = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 2.2), new THREE.MeshBasicMaterial({ color: 0xffd45a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); H.hl.position.set(0, 33 - (2 + 2 * 90 / 1024 * 33) - 0.2, 0.06); g.add(H.hl);
  // entrance
  const ent = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.6), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc77a, emissiveIntensity: 1.6 })); ent.position.set(0, 1.3, 0.02); g.add(ent);
  g.add(box(4, 0.25, 1.4, new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.5 }), 0, 2.85, 0.6));
  H.entLight = new THREE.PointLight(0xffc77a, 18, 14, 1.6); H.entLight.position.set(0, 2.4, 1.6); g.add(H.entLight);
  // other buildings
  for (const [x, z, w, h] of [[-22, -12, 12, 22], [20, -14, 12, 28], [-38, -20, 14, 18], [36, -22, 12, 16]]) { const o = box(w, h, 10, side, x, h / 2, z); g.add(o); }
  // street lamps
  H.lamps = [];
  for (const x of [-9, 9]) {
    g.add(box(0.15, 5, 0.15, M.black, x, 2.5, 7.5)); g.add(box(1.2, 0.12, 0.2, M.black, x - 0.5 * Math.sign(x), 5, 7.5));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); bulb.position.set(x - 1.0 * Math.sign(x), 4.9, 7.5); g.add(bulb);
    const L = new THREE.SpotLight(0xffd59a, 40, 18, 0.9, 0.7, 1.4); L.position.copy(bulb.position); L.target.position.set(bulb.position.x, 0, 7); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); g.add(L, L.target); H.lamps.push(L);
  }
  g.userData.H = H; return g;
}

/* ---------------- characters ---------------- */
export async function loadPete() { const gl = await new GLTFLoader().loadAsync('models/pete.glb'); return gl; }
export function makeCharacter(gl, kind) {
  const o = SkeletonUtils.clone(gl.scene); const B = {};
  o.traverse(b => { if (b.isBone) B[b.name.replace(/mixamorig1|_\d+$/g, '').replace(':', '')] = b; if (b.isMesh) { b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; } });
  o.traverse(m => { if (!m.isMesh) return; const n = m.geometry.attributes.position.count;
    if (n === 3754) m.visible = false;
    if (n === 2768) m.material = new THREE.MeshStandardMaterial({ color: kind === 'stranger' ? 0x0f1013 : 0x2a2e36, roughness: 0.8, normalMap: m.material.normalMap });
    if (n === 4193) { m.material = m.material.clone(); m.material.color.setHex(0x55596a); }
    if (n === 2540) { m.material = m.material.clone(); m.material.color.setHex(0x3a3330); } });
  // normalize to ~1.78 m, feet at y=0
  o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o); const h = bb.max.y - bb.min.y;
  const s = (kind === 'stranger' ? 1.84 : 1.76) / h; const root = new THREE.Group(); o.scale.multiplyScalar(s); o.position.y = -bb.min.y * s; root.add(o);
  const rest = {}; for (const k in B) rest[k] = B[k].quaternion.clone();
  root.userData = { B, rest, kind, model: o };
  if (kind === 'stranger') {
    o.traverse(m => { if (m.isMesh) { const mats = Array.isArray(m.material) ? m.material : [m.material]; m.material = mats.map(mm => { const n = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 1, metalness: 0, envMapIntensity: 0.25, normalMap: mm.normalMap || null }); return n; }); if (m.material.length === 1) m.material = m.material[0]; } });
    // hood on head bone
    const hood = new THREE.Group(); B.Head.add(hood); root.userData.hood = hood;
    const hs = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.84), M.hood); hs.scale.set(0.135, 0.165, 0.15); hs.position.set(0, 0.1, -0.015); hs.castShadow = true; hood.add(hs);
    const face = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), M.void); face.scale.set(0.09, 0.11, 0.08); face.position.set(0, 0.09, 0.075); hood.add(face);
    root.userData.hoodMesh = hs; root.userData.face = face;
    const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }); root.userData.eyeM = eyeM;
    for (const x of [-0.028, 0.028]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), eyeM); e.scale.set(1.3, 0.8, 0.6); e.position.set(x, 0.115, 0.152); hood.add(e); }
    // screwdriver in right hand
    const sd = new THREE.Group(); const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: 0.4 })); sd.add(hnd);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 10), M.steelPolish); shaft.position.y = 0.115; sd.add(shaft);
    sd.visible = false; B.RightHand.add(sd); root.userData.screw = sd;
  } else {
    const hair = new THREE.Group(); B.Head.add(hair); root.userData.hair = hair;
    const hm = new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.95 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), hm); cap.scale.set(0.1, 0.118, 0.114); cap.position.set(0, 0.112, -0.006); cap.rotation.x = -0.18; cap.castShadow = true; hair.add(cap);
    const ph = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.155, 0.009), new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.3, metalness: 0.6 })); ph.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.146), new THREE.MeshBasicMaterial({ color: 0x9fc0ff, toneMapped: false })); scr.position.z = 0.0051; ph.add(scr);
    ph.userData.scr = scr; ph.visible = false; B.RightHand.add(ph); root.userData.phone = ph;
  }
  return root;
}
// fix child scale under (possibly cm-scaled) bones
export function fixAttachments(ch) {
  const v = new THREE.Vector3(); ch.updateMatrixWorld(true);
  for (const k of ['hood', 'screw', 'phone', 'hair']) { const a = ch.userData[k]; if (!a) continue; a.parent.getWorldScale(v); a.scale.setScalar(1 / v.x); }
}

/* pose offsets (radians, local bone axes) — tuned against renders */
export const POSE = {
  armDown: { L: [1.25, 0, 0], R: [1.25, 0, 0] },
  foreArm: { L: [0, 0, 0.3], R: [0, 0, -0.3] },
  swing: [0, 0, -0.32],
  reachR: { RightArm: [-0.9, 0, 0], RightForeArm: [0, 0, -0.6] },
  phoneR: { RightArm: [-0.4, 0, 0], RightForeArm: [0, 0, -1.6] },
  pocketR: { RightArm: [0, 0, 0.2], RightForeArm: [0, 0, -0.6] },
  pointR: { RightArm: [-1.1, 0, 0], RightForeArm: [0, 0, -0.1] },
  screwR: { RightArm: [-0.5, 0, 0], RightForeArm: [0, 0, -1.4] },
  guardL: { LeftArm: [-0.4, 0, 0], LeftForeArm: [0, 0, 1.2] },
};
