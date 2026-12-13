// الصوت من المطبخ: غرفة النوم، المطبخ، الأم، الجوال، الباب
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as W from './world.js';
const { M, rng } = W;
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const ctex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

export const ROOM = { X0: -2.2, X1: 2.2, Z0: -1.05, Z1: 3.5, H: 2.8, MT: 0.55 /* mattress top */, DOOR: { x: 1.15, w: 0.9, h: 2.1 } };

export function buildMaterialsK() {
  M.floorK = W.pbr('marble_01', 4, 4, { color: 0xd9d2c6, roughness: 0.3 });
  M.wallK = W.pbr('plastered_wall_04', 3, 1.5, { color: 0xcfc3ae });
  M.ceilK = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.95 });
  M.woodK = new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 0.55 });
  M.woodL = new THREE.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 0.6 });
  M.door = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.5 });
  M.chrome = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 1, roughness: 0.25 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4 });
  M.blanket = new THREE.MeshStandardMaterial({ map: blanketTex(), normalMap: noiseNormal(), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.95, side: THREE.DoubleSide });
  M.sheet = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.95, normalMap: noiseNormal(), normalScale: new THREE.Vector2(0.3, 0.3) });
  M.pillow = new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.95, normalMap: noiseNormal(), normalScale: new THREE.Vector2(0.4, 0.4) });
  M.head = new THREE.MeshStandardMaterial({ map: tuftTex(), roughness: 0.85, color: 0xb8aa98 });
  M.curtain = new THREE.MeshStandardMaterial({ color: 0x3b4660, roughness: 0.9, side: THREE.DoubleSide });
  M.rug = new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1 });
  M.counter = W.pbr('granite_tile', 2, 1, { color: 0x9a948c, roughness: 0.35 });
  M.cab = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.55 });
  M.tileK = W.pbr('granite_tile', 3, 3, { color: 0xbdb7ad, roughness: 0.4 });
  M.plate = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.25 });
  M.glassDark = new THREE.MeshStandardMaterial({ color: 0x0b1424, roughness: 0.1, metalness: 0.2 });
}

/* ---------------- bedroom ---------------- */
export function buildBedroom() {
  const g = new THREE.Group(); const H = {}; const { X0, X1, Z0, Z1, H: RH, MT, DOOR } = ROOM;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), M.floorK); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, (Z0 + Z1) / 2); fl.receiveShadow = true; g.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), M.ceilK); ce.rotation.x = Math.PI / 2; ce.position.set(0, RH, (Z0 + Z1) / 2); g.add(ce);
  g.add(box(X1 - X0, RH, 0.1, M.wallK, 0, RH / 2, Z0 - 0.05));                         // back wall (headboard)
  g.add(box(0.1, RH, Z1 - Z0, M.wallK, X1 + 0.05, RH / 2, (Z0 + Z1) / 2));              // right wall
  // left wall with a window
  const WZ = 1.0, WW = 1.3, WY0 = 0.9, WY1 = 2.2;
  g.add(box(0.1, RH, WZ - WW / 2 - Z0, M.wallK, X0 - 0.05, RH / 2, (Z0 + WZ - WW / 2) / 2));
  g.add(box(0.1, RH, Z1 - (WZ + WW / 2), M.wallK, X0 - 0.05, RH / 2, (Z1 + WZ + WW / 2) / 2));
  g.add(box(0.1, WY0, WW, M.wallK, X0 - 0.05, WY0 / 2, WZ)); g.add(box(0.1, RH - WY1, WW, M.wallK, X0 - 0.05, (RH + WY1) / 2, WZ));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WW, WY1 - WY0), new THREE.MeshBasicMaterial({ color: 0x1c2b4a })); glass.rotation.y = Math.PI / 2; glass.position.set(X0 - 0.06, (WY0 + WY1) / 2, WZ); g.add(glass);
  for (const dz of [-1, 1]) { const c = new THREE.Mesh(curtainGeo(0.55, 2.35), M.curtain); c.position.set(X0 + 0.08, 2.45, WZ + dz * (WW / 2 - 0.05)); c.rotation.y = Math.PI / 2; c.castShadow = true; g.add(c); if (dz > 0) H.curtain = c; }
  g.add(box(0.06, 0.03, WW + 0.8, M.chrome, X0 + 0.08, 2.47, WZ));
  // front wall with the door
  const dx = DOOR.x, dw = DOOR.w, dh = DOOR.h;
  g.add(box(dx - dw / 2 - X0, RH, 0.1, M.wallK, (X0 + dx - dw / 2) / 2, RH / 2, Z1 + 0.05));
  g.add(box(X1 - (dx + dw / 2), RH, 0.1, M.wallK, (X1 + dx + dw / 2) / 2, RH / 2, Z1 + 0.05));
  g.add(box(dw, RH - dh, 0.1, M.wallK, dx, (RH + dh) / 2, Z1 + 0.05));
  for (const sx of [-1, 1]) g.add(box(0.06, dh + 0.04, 0.14, M.door, dx + sx * (dw / 2 + 0.03), dh / 2, Z1 + 0.02));
  g.add(box(dw + 0.18, 0.06, 0.14, M.door, dx, dh + 0.03, Z1 + 0.02));
  const door = box(dw - 0.01, dh - 0.014, 0.04, M.door, dx, dh / 2 + 0.012, Z1 + 0.05); g.add(door); H.door = door;
  for (const [y, h] of [[1.55, 0.6], [0.6, 0.8]]) { const p = box(dw - 0.22, h, 0.006, M.door, dx, y, Z1 + 0.028); g.add(p); }
  // lever handle (room side)
  const hp = new THREE.Group(); hp.position.set(dx + dw / 2 - 0.09, 1.0, Z1 + 0.02); g.add(hp); H.handle = hp;
  hp.add(box(0.05, 0.16, 0.012, M.chrome, 0, -0.02, 0));
  const lev = new THREE.Group(); lev.position.set(0, 0, -0.03); hp.add(lev); H.lever = lev;
  { const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 12).rotateX(Math.PI / 2), M.chrome); hub.position.set(0, 0, 0.012); lev.add(hub); }
  const arm = box(0.12, 0.022, 0.022, M.chrome, -0.055, 0, -0.012); arm.castShadow = false; lev.add(arm);
  // light leaking under the door + spill on the floor
  const [gc, gx] = canvas(256, 16); H.gapTex = ctex(gc); H.gapCtx = gx;
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.02, 0.02), new THREE.MeshBasicMaterial({ map: H.gapTex, color: 0xb09878 })); gap.position.set(dx, 0.01, Z1 + 0.025); gap.rotation.y = Math.PI; g.add(gap); H.gap = gap;
  const [sc, sx2] = canvas(256, 256); H.spillTex = ctex(sc); H.spillCtx = sx2;
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.3), new THREE.MeshBasicMaterial({ map: H.spillTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(dx, 0.003, Z1 - 0.65); g.add(spill); H.spill = spill;
  H.gapLight = new THREE.SpotLight(0xffb468, 0, 3.0, 1.2, 0.9, 1.6); H.gapLight.position.set(dx, 0.02, Z1 + 0.1); H.gapLight.target.position.set(dx, 0, Z1 - 1.5); g.add(H.gapLight, H.gapLight.target);
  // light switch next to the door
  g.add(box(0.08, 0.12, 0.012, M.white, dx - dw / 2 - 0.2, 1.25, Z1 - 0.006));
  // bed
  const BW = 1.6, BL = 2.0, BZ0 = Z0 + 0.02;
  g.add(box(BW + 0.08, 0.3, BL, M.woodK, 0, 0.17, BZ0 + BL / 2));
  g.add(box(BW, 0.24, BL - 0.04, M.sheet, 0, MT - 0.12, BZ0 + BL / 2 + 0.01));
  const hb = box(BW + 0.12, 1.15, 0.1, M.head, 0, 0.62 + 0.5, BZ0 + 0.03); g.add(hb);
  g.add(box(BW + 0.2, 0.06, 0.14, M.woodK, 0, 1.73, BZ0 + 0.04));
  for (const x of [-0.42, 0.4]) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), M.pillow); p.scale.set(0.34, 0.085, 0.22); p.position.set(x, MT + 0.07, BZ0 + 0.28); p.castShadow = p.receiveShadow = true; g.add(p); }
  // blanket (displaced mesh, updated per frame for breathing)
  const bg = new THREE.PlaneGeometry(BW + 0.34, 1.46, 70, 60); bg.rotateX(-Math.PI / 2); bg.translate(0, 0, 0.29);
  H.blanketBase = Float32Array.from(bg.attributes.position.array);
  const blanket = new THREE.Mesh(bg, M.blanket); blanket.castShadow = blanket.receiveShadow = true; g.add(blanket); H.blanket = blanket;
  H.setBlanket = (breath = 0) => blanketShape(bg, H.blanketBase, breath);
  H.setBlanket(0);
  // nightstands, clock, lamps, phone
  for (const sx of [-1, 1]) {
    const x = sx * 1.12; g.add(box(0.48, 0.55, 0.42, M.woodL, x, 0.275, Z0 + 0.25)); g.add(box(0.5, 0.03, 0.44, M.woodK, x, 0.565, Z0 + 0.25));
    g.add(box(0.4, 0.004, 0.005, M.chrome, x, 0.4, Z0 + 0.462));
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.04, 20), M.woodK); lb.position.set(x + sx * 0.1, 0.6, Z0 + 0.18); g.add(lb);
    const ls = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8), M.chrome); ls.position.set(x + sx * 0.1, 0.74, Z0 + 0.18); g.add(ls);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.18, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xe7dcc6, roughness: 0.9, side: THREE.DoubleSide })); sh.position.set(x + sx * 0.1, 0.9, Z0 + 0.18); g.add(sh);
  }
  const [cc, cx] = canvas(256, 96); H.clockCtx = cx; H.clockTex = ctex(cc);
  const clock = new THREE.Group(); clock.position.set(1.06, 0.58, Z0 + 0.33); clock.rotation.y = -0.35; g.add(clock); H.clock = clock;
  clock.add(box(0.16, 0.07, 0.06, M.black, 0, 0.035, 0));
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.05), new THREE.MeshBasicMaterial({ map: H.clockTex, toneMapped: false })); cf.position.set(0, 0.035, 0.031); clock.add(cf);
  H.clockLight = new THREE.PointLight(0xff2a1a, 0.25, 0.8, 2); H.clockLight.position.set(1.0, 0.65, Z0 + 0.45); g.add(H.clockLight);
  H.setClock = (s) => { if (H._clk === s) return; H._clk = s; cx.fillStyle = '#060202'; cx.fillRect(0, 0, 256, 96); cx.fillStyle = '#ff2a1a'; cx.shadowColor = '#ff2a1a'; cx.shadowBlur = 12; cx.font = '700 78px Courier New, monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(s, 128, 52); H.clockTex.needsUpdate = true; };
  H.setClock('3:15');
  // phone (mom's side)
  const phone = new THREE.Group(); phone.position.set(-1.04, 0.584, Z0 + 0.32); phone.rotation.y = 0.25; g.add(phone); H.phone = phone;
  phone.add(box(0.075, 0.009, 0.155, M.black, 0, 0, 0));
  const [pc, px] = canvas(360, 744); H.phoneCtx = px; H.phoneTex = ctex(pc);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.069, 0.149), new THREE.MeshBasicMaterial({ map: H.phoneTex, toneMapped: false, transparent: true })); scr.rotation.x = -Math.PI / 2; scr.position.y = 0.0047; phone.add(scr); H.phoneScr = scr;
  H.phoneLight = new THREE.PointLight(0xbfd4ff, 0, 1.4, 1.8); H.phoneLight.position.set(-1.0, 0.75, Z0 + 0.4); g.add(H.phoneLight);
  // AC split unit on the right wall
  const ac = new THREE.Group(); ac.position.set(X1 - 0.12, 2.35, 0.7); ac.rotation.y = -Math.PI / 2; g.add(ac); H.ac = ac;
  const acb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.2), M.white); acb.castShadow = true; ac.add(acb);
  const vane = box(0.82, 0.02, 0.06, M.white, 0, -0.14, 0.07); vane.rotation.x = 0.5; ac.add(vane); H.vane = vane;
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.008), new THREE.MeshBasicMaterial({ color: 0x40ff70, toneMapped: false })); led.position.set(0.33, -0.06, 0.101); ac.add(led);
  const ledL = new THREE.PointLight(0x40ff70, 0.06, 0.6, 2); ledL.position.set(0.33, -0.06, 0.15); ac.add(ledL);
  // wardrobe on the right wall, rug, picture, ceiling light
  g.add(box(0.6, 2.2, 1.6, M.woodL, X1 - 0.3, 1.1, 2.4)); g.add(box(0.005, 2.0, 0.005, M.woodK, X1 - 0.6, 1.1, 2.4));
  for (const z of [2.3, 2.5]) g.add(box(0.03, 0.25, 0.02, M.chrome, X1 - 0.615, 1.15, z));
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), M.rug); rug.rotation.x = -Math.PI / 2; rug.rotation.z = Math.PI / 2; rug.position.set(0, 0.004, 2.0); rug.receiveShadow = true; g.add(rug);
  const pic = box(0.7, 0.45, 0.03, M.woodK, 0, 2.15, Z0 + 0.02); g.add(pic);
  const pi = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.37), new THREE.MeshStandardMaterial({ map: calligraphyTex(), roughness: 0.6 })); pi.position.set(0, 2.15, Z0 + 0.036); g.add(pi);
  const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 32), M.white); cl.position.set(0, RH - 0.03, 1.2); g.add(cl);
  // moonlight through the window + cool room fill
  H.moon = new THREE.DirectionalLight(0x8aa8ff, 1.1); H.moon.position.set(X0 - 3, 3.2, WZ + 0.6); H.moon.target.position.set(0, 0.5, 0.5); H.moon.castShadow = true; H.moon.shadow.mapSize.set(1024, 1024); Object.assign(H.moon.shadow.camera, { left: -3, right: 3, top: 3, bottom: -2, near: 0.5, far: 10 }); H.moon.shadow.bias = -0.0005; g.add(H.moon, H.moon.target);
  H.fill = new THREE.HemisphereLight(0x5068a0, 0x1a1a24, 0.35); g.add(H.fill);
  H.faceFill = new THREE.PointLight(0x9ab0ff, 0.35, 3.5, 1.6); H.faceFill.position.set(0.6, 1.6, 1.4); g.add(H.faceFill);
  g.userData.H = H; return g;
}
function blanketShape(geo, base, breath) {
  const p = geo.attributes.position.array; const { MT } = ROOM; const BW = 1.6;
  const gs = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  for (let i = 0; i < p.length; i += 3) {
    const x = base[i], z = base[i + 2]; let y = MT + 0.035;
    // hero lying on his back on the right, mom on her side on the left
    const zh = (z + 1.03) / 2.0; // 0 at headboard, blanket starts at ~0.3 (shoulders)
    const heroBody = gs(x - 0.4, 0.2) * (0.24 - 0.08 * Math.max(0, zh - 0.6)) + gs(x - 0.4, 0.12) * gs(zh - 0.9, 0.04) * 0.08;
    const momBody = gs(x + 0.44, 0.24) * (0.3 + 0.08 * gs(zh - 0.52, 0.1) + breath * gs(zh - 0.36, 0.08));
    y += Math.max(heroBody, momBody) + 0.012 * Math.sin(x * 23 + z * 7) * (1 - zh * 0.4) + 0.008 * Math.sin(z * 31 - x * 5);
    // drape over the sides
    const over = Math.abs(x) - BW / 2; if (over > 0) y = MT + 0.03 - over * 3.2;
    const tail = z - (-1.03 + 2.0); if (tail > -0.02) y -= (tail + 0.02) * 3;
    // fold at the top edge
    if (z < -0.36) y -= 0.02;
    p[i + 1] = Math.max(0.25, y);
  }
  geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
}
function curtainGeo(w, h) { const g = new THREE.PlaneGeometry(w, h, 30, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 26) * 0.03); p.setY(i, p.getY(i) - h / 2); } g.computeVertexNormals(); return g; }

/* ---------------- kitchen (separate set) ---------------- */
export const KX = 30;
export function buildKitchen() {
  const g = new THREE.Group(); g.position.set(KX, 0, 0); const H = {};
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), M.tileK); fl.rotation.x = -Math.PI / 2; fl.position.z = 0.5; fl.receiveShadow = true; g.add(fl);
  g.add(box(4, 2.8, 0.1, M.wallK, 0, 1.4, -1.55)); for (const sx of [-1, 1]) g.add(box(0.1, 2.8, 5, M.wallK, sx * 2, 1.4, 0.5));
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), M.ceilK); ce.rotation.x = Math.PI / 2; ce.position.set(0, 2.8, 0.5); g.add(ce);
  // counter run along the back wall
  g.add(box(3.6, 0.86, 0.6, M.cab, 0, 0.43, -1.2)); g.add(box(3.64, 0.04, 0.64, M.counter, 0, 0.88, -1.18));
  for (let i = 0; i < 6; i++) { g.add(box(0.005, 0.7, 0.005, M.woodK, -1.5 + i * 0.6, 0.45, -0.895)); }
  g.add(box(3.6, 0.7, 0.35, M.cab, 0, 1.95, -1.32));
  // sink + tap + window
  const sink = box(0.6, 0.02, 0.42, M.chrome, 0.1, 0.895, -1.18); g.add(sink);
  { const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10), M.chrome); tap.position.set(0.1, 1.05, -1.42); g.add(tap); }
  const spout = box(0.02, 0.02, 0.2, M.chrome, 0.1, 1.2, -1.33); g.add(spout);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), M.glassDark); win.position.set(0.1, 1.38, -1.495); g.add(win);
  // dish rack with plates (they rattle)
  H.plates = [];
  for (let i = 0; i < 5; i++) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.012, 28), M.plate); pl.rotation.x = Math.PI / 2 - 0.2; pl.position.set(-0.45 - i * 0.045, 1.02, -1.2); pl.castShadow = true; g.add(pl); H.plates.push(pl); }
  g.add(box(0.3, 0.02, 0.3, M.chrome, -0.54, 0.91, -1.2));
  // fridge + door frame + switch
  g.add(box(0.75, 1.85, 0.7, M.white, 1.55, 0.925, -1.15));
  H.switchPlate = box(0.08, 0.12, 0.012, M.white, -1.95 + 0.006 + 0.0, 1.25, 1.6); H.switchPlate.rotation.y = Math.PI / 2; g.add(H.switchPlate);
  H.toggle = box(0.012, 0.03, 0.02, M.white, -1.94, 1.25, 1.6); g.add(H.toggle);
  // warm fluorescent light
  const tube = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.12), new THREE.MeshBasicMaterial({ color: 0xfff1d0 })); tube.position.set(0, 2.76, -0.4); g.add(tube); H.tube = tube;
  H.light = new THREE.PointLight(0xffd29a, 5, 6, 1.4); H.light.position.set(0, 2.5, -0.3); H.light.castShadow = true; H.light.shadow.mapSize.set(1024, 1024); g.add(H.light);
  H.light2 = new THREE.PointLight(0xffc888, 2.5, 5, 1.6); H.light2.position.set(0.5, 1.6, 1.2); g.add(H.light2);
  H.setOn = (on) => { H.light.intensity = 5 * on; H.light2.intensity = 2.5 * on; tube.material.color.setHex(on ? 0xfff1d0 : 0x222222); H.toggle.rotation.z = on ? -0.4 : 0.4; };
  g.userData.H = H; return g;
}

/* ---------------- the mother ---------------- */
// aim a bone so that (child - bone) points along dir (world space)
function aim(bone, child, dir) {
  bone.updateWorldMatrix(true, true);
  const a = bone.getWorldPosition(new THREE.Vector3()), b = child.getWorldPosition(new THREE.Vector3());
  const q = new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(), dir.clone().normalize());
  const wq = bone.getWorldQuaternion(new THREE.Quaternion()), pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(q.multiply(wq)));
  bone.updateWorldMatrix(false, true);
}
export function makeMom(gl, mode) { // mode: 'lying' | 'standing'
  const o = SkeletonUtils.clone(gl.scene); const B = {}; const meshes = {};
  o.traverse(b => { if (b.isBone) B[b.name.replace(/_\d+$/, '')] = b;
    if (b.isMesh) { b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; b.material = b.material.clone(); b.material.envMapIntensity = 0.5; meshes[b.name] = b;
      const n = b.material.name || ''; if (/Cornea|EyeReflection|Tear/.test(n)) b.visible = false; } });
  const root = new THREE.Group(); root.add(o); root.updateMatrixWorld(true);
  const D = (x, y, z) => new THREE.Vector3(x, y, z);
  if (mode === 'lying') {
    // arms folded in front, legs slightly bent (she lies on her right side)
    aim(B.upperarm_l, B.lowerarm_l, D(0.25, -0.55, 0.8)); aim(B.lowerarm_l, B.hand_l, D(-0.55, 0.45, 0.7));
    aim(B.upperarm_r, B.lowerarm_r, D(-0.15, -0.5, 0.85)); aim(B.lowerarm_r, B.hand_r, D(0.5, 0.6, 0.6));
    aim(B.thigh_l, B.calf_l, D(0.05, -0.85, 0.5)); aim(B.calf_l, B.foot_l, D(0, -0.9, -0.4));
    aim(B.thigh_r, B.calf_r, D(-0.05, -0.85, 0.45)); aim(B.calf_r, B.foot_r, D(0, -0.9, -0.35));
    // closed eyes: hide iris/pupil, turn the eyeballs into lids the colour of her skin
    o.traverse(b => { if (!b.isMesh) return; const n = b.material.name || '';
      if (/Pupils|Irises|Sclera/.test(n)) { b.material = new THREE.MeshStandardMaterial({ color: 0x9c6f58, roughness: 0.6 }); }
      if (/Eyelashes/.test(n)) { b.scale.set(1, 1, 1); } });
  } else {
    aim(B.upperarm_l, B.lowerarm_l, D(0.12, -0.8, 0.45)); aim(B.lowerarm_l, B.hand_l, D(-0.1, -0.1, 1));
    aim(B.upperarm_r, B.lowerarm_r, D(-0.12, -0.8, 0.45)); aim(B.lowerarm_r, B.hand_r, D(0.1, -0.1, 1));
  }
  root.userData = { B, model: o, headRest: B.head.quaternion.clone(), neckRest: (B.neck_01 || B.head).quaternion.clone() };
  return root;
}

/* ---------------- canvas textures ---------------- */
export function drawGap(H, feet, t) { // feet: [{x(0..1), a(0..1), w}] dark shapes in the strip of light
  const g = H.gapCtx; const fl = 0.92 + 0.08 * Math.sin(t * 50) * Math.sin(t * 13);
  const gr = g.createLinearGradient(0, 0, 0, 16); gr.addColorStop(0, `rgba(255,190,110,${fl})`); gr.addColorStop(1, `rgba(255,150,70,${fl * 0.8})`);
  g.globalCompositeOperation = 'source-over'; g.fillStyle = gr; g.fillRect(0, 0, 256, 16);
  for (const f of feet) { g.fillStyle = `rgba(10,6,3,${f.a})`; const w = f.w * 256; g.fillRect(f.x * 256 - w / 2, 0, w, 16); }
  H.gapTex.needsUpdate = true;
  const s = H.spillCtx; s.clearRect(0, 0, 256, 256);
  const rg = s.createRadialGradient(128, 256, 4, 128, 256, 250); rg.addColorStop(0, `rgba(255,170,90,${0.6 * fl})`); rg.addColorStop(0.35, `rgba(255,150,70,${0.22 * fl})`); rg.addColorStop(1, 'rgba(255,140,60,0)');
  s.fillStyle = rg; s.beginPath(); s.moveTo(128 - 76, 256); s.lineTo(128 + 76, 256); s.lineTo(128 + 200, 0); s.lineTo(128 - 200, 0); s.closePath(); s.fill();
  s.globalCompositeOperation = 'destination-out';
  for (const f of feet) { const x = f.x * 152 + 52, w = f.w * 152; s.fillStyle = `rgba(0,0,0,${f.a * 0.95})`; s.beginPath(); s.moveTo(x - w / 2, 256); s.lineTo(x + w / 2, 256); s.lineTo(x + w * 2.2 + (x - 128) * 1.5, 0); s.lineTo(x - w * 2.2 + (x - 128) * 1.5, 0); s.closePath(); s.fill(); }
  s.globalCompositeOperation = 'source-over'; H.spillTex.needsUpdate = true;
}
export function drawPhone(H, state, t) { // 0 dark, 1 notification, 2 message text
  const g = H.phoneCtx, w = 360, h = 744; const k = state.on;
  if (H._ph === state.key) return; H._ph = state.key;
  g.clearRect(0, 0, w, h); if (k <= 0) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); H.phoneTex.needsUpdate = true; return; }
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#16233f'); gr.addColorStop(1, '#05070d'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = k; g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '300 118px Cairo'; g.fillText('3:16', w / 2, 200);
  g.font = '600 26px Cairo'; g.direction = 'rtl'; g.fillText('الخميس، ١٢ ديسمبر', w / 2, 92);
  if (state.msg > 0) { const y = 290; g.globalAlpha = k * Math.min(1, state.msg);
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.beginPath(); g.roundRect(18, y, w - 36, state.text ? 150 : 96, 26); g.fill();
    g.fillStyle = '#2b9a4c'; g.beginPath(); g.roundRect(w - 76, y + 18, 44, 44, 11); g.fill(); g.fillStyle = '#fff'; g.font = '900 28px Cairo'; g.fillText('✉', w - 54, y + 50);
    g.fillStyle = '#111'; g.textAlign = 'right'; g.font = '800 30px Cairo'; g.fillText('أبوي ❤️', w - 92, y + 50);
    g.fillStyle = '#777'; g.font = '600 22px Cairo'; g.textAlign = 'left'; g.direction = 'ltr'; g.fillText('now', 38, y + 46); g.direction = 'rtl';
    g.textAlign = 'right'; g.fillStyle = '#222'; g.font = '800 30px Cairo'; g.fillText(state.text ? 'لا تطلعون من الغرفة.' : 'رسالة جديدة', w - 40, y + (state.text ? 120 : 84)); }
  g.globalAlpha = 1; H.phoneTex.needsUpdate = true;
}
function blanketTex() { const [c, g] = canvas(1024, 1024); g.fillStyle = '#7d2f35'; g.fillRect(0, 0, 1024, 1024);
  const r = rng(9);
  for (let y = 0; y < 1024; y += 128) for (let x = (y / 128) % 2 ? 64 : 0; x < 1024; x += 128) { g.save(); g.translate(x + 32, y + 32); g.strokeStyle = 'rgba(232,196,140,0.55)'; g.lineWidth = 4;
    for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(18, 0, 16, 6, 0, 0, 7); g.stroke(); } g.fillStyle = 'rgba(232,196,140,0.6)'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = 'rgba(232,196,140,0.5)'; for (const y of [30, 994]) g.fillRect(0, y - 10, 1024, 20);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * 1024, r() * 1024, 2, 2); }
  const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t; }
function tuftTex() { const [c, g] = canvas(512, 512); g.fillStyle = '#cbbfae'; g.fillRect(0, 0, 512, 512);
  for (let y = 32; y < 512; y += 64) for (let x = (y / 64) % 2 ? 64 : 32; x < 512; x += 64) { const rg = g.createRadialGradient(x, y, 1, x, y, 30); rg.addColorStop(0, 'rgba(60,50,40,.7)'); rg.addColorStop(0.2, 'rgba(90,80,70,.25)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(x - 32, y - 32, 64, 64); }
  const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; }
function rugTex() { const [c, g] = canvas(512, 512); g.fillStyle = '#5b2a2a'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#c9a46a'; g.lineWidth = 10; g.strokeRect(24, 24, 464, 464); g.lineWidth = 4; g.strokeRect(48, 48, 416, 416);
  g.fillStyle = '#2d3f5c'; g.beginPath(); g.moveTo(256, 120); g.lineTo(390, 256); g.lineTo(256, 392); g.lineTo(122, 256); g.closePath(); g.fill(); g.strokeStyle = '#c9a46a'; g.stroke(); return ctex(c); }
function calligraphyTex() { const [c, g] = canvas(512, 300); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 512, 300); g.fillStyle = '#1d2a22'; g.font = '900 96px Cairo'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('بسم الله', 256, 180); return ctex(c); }
let _nn = null;
function noiseNormal() { if (_nn) return _nn; const [c, g] = canvas(256, 256); const im = g.createImageData(256, 256); const r = rng(3);
  for (let i = 0; i < 256 * 256; i++) { im.data[i * 4] = 128 + (r() - 0.5) * 50; im.data[i * 4 + 1] = 128 + (r() - 0.5) * 50; im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); _nn = new THREE.CanvasTexture(c); _nn.wrapS = _nn.wrapT = THREE.RepeatWrapping; _nn.repeat.set(6, 6); return _nn; }
