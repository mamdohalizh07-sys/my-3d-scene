// The Camel Pool (3D, English). Timeline synced to camels_voice.mp3
import * as THREE from 'three';
import * as W from './world.js';
import * as E from './engine.js';
import * as C from './chars.js';
import * as O from './outback.js';
const { V, clamp, lerp, ease, easeOut, rng } = W;
const { scene, camera, renderer, composer, grade, bloom } = E;
if (E.EXPORT) document.body.classList.add('export');
const seg = (t, a, b) => ease((t - a) / (b - a));
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

/* ================= timing ================= */
let LINES = [
  [0.12, 3.59, 'Out in the Australian desert, a rancher fills a swimming pool…'],
  [4.18, 6.15, "and the whole town thinks he's crazy."],
  [6.89, 8.38, "But he knows something they don't:"],
  [8.51, 11.85, 'six thousand thirsty camels are on their way.'],
  [12.44, 13.77, 'So he fences the pool,'],
  [14.18, 15.84, 'with a gate that lets camels in…'],
  [16.22, 17.47, 'and never lets them out.'],
  [18.20, 20.02, 'His neighbor locks up his water tank.'],
  [20.57, 23.23, '"You\'re watering them? Now we\'ll never get rid of them!"'],
  [24.04, 24.52, "He's right."],
  [25.03, 27.47, 'At sunset, the herd floods into town.'],
  [28.08, 30.51, 'Camels twist garden taps with their lips.'],
  [30.94, 33.66, 'A huge bull tears an air conditioner off a wall,'],
  [33.95, 35.63, 'just to lick the water dripping out.'],
  [36.15, 38.48, 'Another splits a water tank wide open.'],
  [39.13, 42.03, 'A thirsty camel will smash through a wall for a drink.'],
  [42.66, 44.10, 'Meanwhile, out at the pool,'],
  [44.41, 46.59, 'they squeeze through the gate one at a time.'],
  [47.24, 50.28, 'One camel can drink over a hundred liters in minutes.'],
  [50.92, 53.23, 'By morning, the town goes looking for the herd…'],
  [53.72, 57.20, 'and finds it standing quietly in his yard, like it always lived there.'],
  [57.99, 61.70, 'Australia is home to the biggest herd of wild camels on the planet.'],
  [62.22, 64.71, 'Ranchers trap them with water, just like this.'],
  [65.22, 65.58, 'And then?'],
  [66.20, 68.32, 'He sells them… to Saudi Arabia.'],
];
// shot starts are tied to line starts so a retime only touches LINES
const L = (i, d = -0.25) => LINES[i][0] + d;
let DURATION = 70.2;

/* ================= setup ================= */
const out = document.getElementById('out'), ctx = out.getContext('2d');
const OW = 1080, OH = 1920;
E.sizeTo(E.RW, E.RH); camera.near = 0.1; camera.far = 25000; camera.updateProjectionMatrix();
await document.fonts.load('900 40px Cairo'); await document.fonts.load('800 40px Cairo');
await E.loadEnv(); await W.loadTextures(); W.buildMaterials(); await O.init(renderer);
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const sky = O.buildSky(renderer); scene.add(sky); const SK = sky.userData;
const stars = O.buildStars(); scene.add(stars);
const dome = O.buildDome(); scene.add(dome);
scene.fog = new THREE.Fog(0xd9c3a8, 300, 2600);
const hemi = new THREE.HemisphereLight(0xbcd6f2, 0x8a4a2a, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
const ground = O.buildGround(); scene.add(ground);
const AVOID = [[0, 0, 17], [-26, 6, 9], [32, 0, 10]];
scene.add(O.buildScrub(0, 0, 420, 4200, 3, AVOID));
const RT = rng(41); for (let i = 0; i < 40; i++) { const a = RT() * 6.28, d = 60 + RT() * 500; const tr = O.gumTree(5 + RT() * 5, i + 2); tr.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); if (AVOID.some(([x, z, r]) => (tr.position.x - x) ** 2 + (tr.position.z - z) ** 2 < (r + 6) ** 2) || (tr.position.x > 20 && tr.position.x < 140 && Math.abs(tr.position.z) < 60)) continue; scene.add(tr); }

// the rancher's pool + trap yard at the origin; herd arrives from -z
const pool = O.buildPool(); scene.add(pool); const PH = pool.userData.H;
const yard = O.buildYard(); scene.add(yard); const YH = yard.userData.H;
const lampPole = O.powerPole(6.5); lampPole.position.set(-5, 0, -5); scene.add(lampPole);
const lamp = new THREE.PointLight(0xffc68a, 0, 40, 1.4); lamp.position.set(-4.2, 6.1, -5); scene.add(lamp);
const lampBulb = O.mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0 }), -4.2, 6.05, -5); scene.add(lampBulb);
const ute = O.ute(); ute.position.set(-6.5, 0, 3.5); ute.rotation.y = 0.5; scene.add(ute);
const ranchHouse = O.house({ w: 11, d: 8, wall: 'wallCream', roof: 'roofRust', seed: 2, ac: false, tap: false }); ranchHouse.position.set(-27, 0, 6); ranchHouse.rotation.y = Math.PI / 2; scene.add(ranchHouse);
// hose: from the ute tray over the rim
const hoseCurve = new THREE.CatmullRomCurve3([V(-6.0, 1.3, 2.6), V(-5.2, 0.05, 1.5), V(-4.0, 0.05, 0.6), V(-3.3, 0.6, 0.2), V(-3.05, 1.45, 0.1), V(-2.6, 1.5, 0.05)]);
const hose = O.mesh(new THREE.TubeGeometry(hoseCurve, 60, 0.03, 8, false), O.MO.hose); scene.add(hose);
const stream = O.particles(260, 0xcfe8ff, 0.09, 0.75); scene.add(stream);

// the town (+x): neighbor first, then two rows along a street running along z
const town = new THREE.Group(); scene.add(town); const HOUSES = [];
const neighbor = O.house({ w: 10, d: 8, wall: 'wallWhite', roof: 'roofGalv', seed: 5 }); neighbor.position.set(32, 0, 0); neighbor.rotation.y = -Math.PI / 2; town.add(neighbor); HOUSES.push(neighbor); const NH = neighbor.userData.H;
const lock = O.padlock(); NH.tank.add(lock);
{ const r = rng(12); let i = 0;
  for (const z of [-26, 26]) for (let x = 52; x < 150; x += 17 + r() * 5) { const h = O.house({ w: 9 + r() * 3, d: 7 + r() * 2, wall: ['wallCream', 'wallWhite', 'wallBlue', 'wallGreen', 'wallPeach'][i % 5], roof: ['roofRust', 'roofGalv', 'roofRed', 'roofGreen'][(i * 3 + 1) % 4], seed: 20 + i });
    h.position.set(x, 0, z); h.rotation.y = z < 0 ? 0 : Math.PI; town.add(h); HOUSES.push(h); i++; } }
const wt = O.waterTower(); wt.position.set(120, 0, 60); town.add(wt);
for (let x = 40; x < 160; x += 30) { const p = O.powerPole(); p.position.set(x, 0, -8); town.add(p); }
for (const [x, z, c] of [[70, -14, 0xf1f1ef], [98, 12, 0x8b2d23], [125, -13, 0x2f4d6b]]) { const u = O.ute(c); u.position.set(x, 0, z); u.rotation.y = x % 2 ? 0.2 : Math.PI - 0.1; town.add(u); }
for (let i = 0; i < 9; i++) { const tr = O.gumTree(6 + (i % 3) * 2, 50 + i); tr.position.set(48 + i * 12, 0, i % 2 ? -40 : 42); town.add(tr); }
// featured houses for the town gags (left row, x≈ 52..)
const hTap = HOUSES[1], hAC = HOUSES[2], hTank = HOUSES[3];
// a fibro shed whose wall breaks
const shed = new THREE.Group(); shed.position.set(80, 0, -48); town.add(shed);
shed.add(O.box(6, 3, 0.12, O.MO.fibro, 0, 1.5, -2.5)); shed.add(O.box(0.12, 3, 5, O.MO.fibro, -3, 1.5, 0)); shed.add(O.box(0.12, 3, 5, O.MO.fibro, 3, 1.5, 0));
{ const rf = O.box(6.6, 0.06, 5.6, O.MO.roofGalv, 0, 3.1, 0); rf.rotation.x = 0.06; shed.add(rf); }
const shedLight = new THREE.PointLight(0xffb070, 0, 12, 1.5); shedLight.position.set(0, 2.6, 0); shed.add(shedLight);
const chunks = []; { const r = rng(31); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const c = O.box(1, 0.75, 0.1, O.MO.fibro, -2.5 + i, 0.375 + j * 0.75, 2.5); c.userData = { p: c.position.clone(), v: V((r() - 0.5) * 3, 1 + r() * 3, 3 + r() * 5), w: V(r() * 6, r() * 6, r() * 6) }; shed.add(c); chunks.push(c); } }
const shedTank = O.waterTank(1.1, 2); shedTank.position.set(1.7, 0, -1.3); shed.add(shedTank);

// road train on the highway (+z far side)
const train = O.roadTrain(2); scene.add(train);

// particles: dust behind the herd, water bursts, drips
const dust = O.particles(500, 0xd8a47a, 60, 0.35); scene.add(dust);
const burst = O.particles(400, 0xd8efff, 0.12, 0.8); scene.add(burst);
const drips = O.particles(40, 0xd8efff, 0.05, 0.9); scene.add(drips);

// characters
const MD = await C.loadModels();
function person(top, bottom, withHat) { const p = C.makeHero(MD.clark); p.traverse(m => { if (!m.isMesh) return; const n = m.material.name; if (n === 'Wolf3D_Outfit_Top') m.material.color.setHex(top); if (n === 'Wolf3D_Outfit_Bottom') m.material.color.setHex(bottom); });
  scene.add(p); C.fixAttachments(p);
  if (withHat) { p.updateMatrixWorld(true); const hb = p.userData.B.Head; const ws = hb.getWorldScale(new THREE.Vector3()).x; const wrap = new THREE.Group(); wrap.scale.setScalar(1 / ws); const h = O.hat(); h.position.set(0, 0.165, 0.012); h.rotation.x = -0.08; wrap.add(h); hb.add(wrap); p.userData.hat = h; }
  return p; }
const rancher = person(0xb7a27a, 0x3b4a66, true);
const nb = person(0xb43a32, 0x5b5a55, false);
const folk = [person(0x6f8fb0, 0x3a3a3a, true), person(0xe0d6c0, 0x2d3a55, false), person(0x5a7a4a, 0x4a3b2e, true)];
rancher.userData.phone.visible = false;

// camels: hero (skinned) pool + instanced herd
const HERO_N = 10; const heroes = []; for (let i = 0; i < HERO_N; i++) { const c = O.makeCamel(0.95 + (i % 3) * 0.05); scene.add(c); heroes.push(c); }
const herd = O.bakeHerd(2600); scene.add(herd);

/* ================= helpers ================= */
function cam(p, look, fov, t = 0, hand = 0.02, roll = 0) {
  const n1 = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.4, n2 = Math.cos(t * 0.7 + 2) * 0.6 + Math.sin(t * 1.9) * 0.4;
  camera.position.set(p[0] + n1 * hand, p[1] + n2 * hand, p[2]); camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(look[0] + n2 * hand * 0.5, look[1] + n1 * hand * 0.5, look[2]); camera.fov = fov; camera.updateProjectionMatrix();
}
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const A3 = (v) => v.toArray();
const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
const headOf = (ch) => ch.userData.B.Head.getWorldPosition(new THREE.Vector3());
function preset(k) { const p = SK.PRE[k]; SK.set(k); scene.environment = SK.env[k]; scene.environmentIntensity = k === 'night' ? 0.35 : 1;
  sun.color.setHex(p.sun); sun.intensity = p.si; hemi.color.setHex(p.hemi[0]); hemi.groundColor.setHex(p.hemi[1]); hemi.intensity = p.hemi[2];
  scene.fog.color.setHex(p.fog); scene.fog.near = p.fogD[0]; scene.fog.far = p.fogD[1]; renderer.toneMappingExposure = p.exp;
  const phi = THREE.MathUtils.degToRad(90 - Math.max(p.elev, k === 'night' ? 35 : 2)), th = THREE.MathUtils.degToRad(p.az); sun.userData.dir = new THREE.Vector3().setFromSphericalCoords(1, phi, th);
  stars.visible = k === 'night'; if (k === 'night') scene.background = new THREE.Color(0x0b1124); else scene.background = null;
  const useDome = dome.userData.set(k, sun.userData.dir); dome.visible = useDome; sky.visible = k === 'sunset'; lampPole.visible = k === 'night'; }
function sunAt(target, span = 40) { const d = sun.userData.dir; sun.position.copy(target).addScaledVector(d, 400); sun.target.position.copy(target); const sc = sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 10; sc.far = 1200; sc.updateProjectionMatrix(); }
function placeP(ch, x, z, yaw, p = {}, t = 0) { ch.visible = true; ch.position.set(x, 0, z); ch.rotation.set(0, yaw, 0); C.pose(ch, p, t); ch.updateMatrixWorld(true); }
// shift a placed camel so its head lands on target (horizontally)
function headTo(c, target, k = 1) { c.updateMatrixWorld(true); const h = c.userData.B.Head.getWorldPosition(new THREE.Vector3()); c.position.x += (target.x - h.x) * k; c.position.z += (target.z - h.z) * k; c.updateMatrixWorld(true); }
function placeC(c, x, z, yaw, s = {}) { c.visible = true; c.position.set(x, s.y || 0, z); c.rotation.set(0, yaw, 0); O.camelPose(c, s); c.updateMatrixWorld(true); }
function reach(ch, side, target, w, base = {}, t = 0, key = '') { if (w <= 0) { C.pose(ch, base, t); return; } ch.updateMatrixWorld(true);
  const sol = C.solveArm(ch, side, target, base, key || [target.x, target.y, target.z, side].map(v => typeof v === 'number' ? v.toFixed(2) : v).join(',')).v;
  C.pose(ch, { ...base, [side === 'L' ? 'armL' : 'armR']: sol.map(v => v * w) }, t); }
let herdList = [];
const STRIDE = 2.4, CYC = 1.625; // metres per walk cycle
function walker(x, z, yaw, t, off = 0, s = 1) { return { x, z, yaw, phase: t / CYC + off, s }; }
// a big herd field: n camels spread in a rectangle moving along +z (yaw 0) at speed
function herdField(list, n, x0, x1, z0, z1, t, speed = 1.4, seed = 1, idleFrac = 0) {
  const r = rng(seed); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()) + t * speed * (0.85 + r() * 0.3), yaw = (r() - 0.5) * 0.5, off = r(), s = 0.9 + r() * 0.2;
    if (r() < idleFrac) list.push({ x, z: z - t * speed, yaw: r() * 6.28, state: 'idle', v: r(), s }); else list.push({ x, z, yaw, phase: (t * speed / STRIDE) + off, s }); } }
function dustAt(cx, cz, w, d, t, h = 12, op = 0.35, size = 60) { dust.visible = true; dust.material.size = size; const p = dust.geometry.attributes.position.array;
  dust.userData.seed.forEach(([a, b, c, e], i) => { const life = (t * 0.15 + e) % 1; p[i * 3] = cx + (a - 0.5) * w + life * 8; p[i * 3 + 1] = 1 + life * h * (0.5 + b); p[i * 3 + 2] = cz + (c - 0.5) * d; });
  dust.geometry.attributes.position.needsUpdate = true; dust.material.opacity = op; }
function waterArc(from, to, t, n = 260, spread = 0.05, g = 4) { stream.visible = true; const p = stream.geometry.attributes.position.array; const d = to.clone().sub(from);
  stream.userData.seed.forEach(([a, b, c, e], i) => { const k = (t * 1.6 + e) % 1; const x = from.x + d.x * k + (a - 0.5) * spread * k, y = from.y + d.y * k + Math.sin(k * Math.PI) * 0.25 - g * 0.05 * k * k + (b - 0.5) * spread * k, z = from.z + d.z * k + (c - 0.5) * spread * k; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; });
  stream.geometry.attributes.position.needsUpdate = true; }
function burstAt(o, dir, t, t0, power = 4, size = 0.12) { burst.visible = true; burst.material.size = size; const p = burst.geometry.attributes.position.array; const dt = Math.max(0, t - t0);
  burst.userData.seed.forEach(([a, b, c, e], i) => { const age = (dt * 1.2 + e) % 0.9; const v = dir.clone().multiplyScalar(power * (0.7 + a * 0.5)); v.x += (b - 0.5) * 1.5; v.y += (c - 0.2) * 1.2; v.z += (e - 0.5) * 1.5;
    p[i * 3] = o.x + v.x * age; p[i * 3 + 1] = Math.max(0.02, o.y + v.y * age - 4.9 * age * age); p[i * 3 + 2] = o.z + v.z * age; });
  burst.geometry.attributes.position.needsUpdate = true; }
function dripAt(o, t) { drips.visible = true; const p = drips.geometry.attributes.position.array; drips.userData.seed.forEach(([a, b, c, e], i) => { const k = (t * 1.3 + e) % 1; p[i * 3] = o.x + (a - 0.5) * 0.25; p[i * 3 + 1] = o.y - k * k * 0.9; p[i * 3 + 2] = o.z + (c - 0.5) * 0.25; }); drips.geometry.attributes.position.needsUpdate = true; }

function common(t, k = 'day') {
  preset(k); yard.visible = t >= L(4, 1.25); lamp.intensity = k === 'night' ? 60 : 0; lampBulb.visible = k === 'night';
  if (k === 'night') { scene.environment = E.envNight; scene.environmentIntensity = 0.5; } herdList = []; for (const c of heroes) c.visible = false; for (const p of [rancher, nb, ...folk]) p.visible = false;
  stream.visible = dust.visible = burst.visible = drips.visible = false; hose.visible = false; train.visible = false; lock.visible = false;
  PH.water.position.y = O.POOL.H - 0.12; PH.water.material.normalMap.offset.set(t * 0.02, t * 0.013);
  YH.fingers.forEach((f, i) => f.rotation.y = 0); YH.panels.forEach(p => p.visible = true); YH.trap.visible = true;
  for (const h of HOUSES) { const H = h.userData.H; if (H.tapHandle) H.tapHandle.rotation.y = 0; if (H.ac) { H.ac.position.copy(H.acBase); H.ac.rotation.set(0, 0, 0); H.acHole.visible = false; } }
  chunks.forEach(c => { c.position.copy(c.userData.p); c.rotation.set(0, 0, 0); }); shedLight.intensity = 0; HOUSES.forEach(h => { if (h.userData.H.tank) h.userData.H.tank.userData.crack.visible = false; });
  const night = k === 'night'; HOUSES.forEach(h => h.userData.H.windows.forEach(w => { w.material = night || k === 'sunset' ? O.MO.windowLit : O.MO.glass; })); O.MO.windowLit.emissiveIntensity = night ? 1.6 : 0.6;
  grade.uniforms.vig.value = 0.3; grade.uniforms.red.value = 0; bloom.strength = 0.0; bloom.threshold = 1.3;
}
HOUSES.forEach(h => { const H = h.userData.H; if (H.ac) H.acBase = H.ac.position.clone(); });
const worldOf = (h, v) => h.localToWorld(v.clone());
scene.updateMatrixWorld(true);

/* ================= shots ================= */
const SHOTS = [
  { a: 0, f(t, l) { // the rancher fills a pool in the middle of the desert (aerial push-in)
    common(t, 'day'); sunAt(V(0, 0, 0), 30); hose.visible = true;
    PH.water.position.y = lerp(0.35, 0.95, seg(t, 0, 7));
    placeP(rancher, -3.6, 0.4, Math.PI / 2 - 0.1, {}, t); reach(rancher, 'R', V(-3.05, 1.45, 0.1), 1, { headPitch: 0.2 }, t, 'hoseR'); reach(rancher, 'L', V(-3.35, 1.1, 0.15), 1, { headPitch: 0.2, armR: C.solveArm(rancher, 'R', V(-3.05, 1.45, 0.1), {}, 'hoseR0').v }, t, 'hoseL');
    waterArc(V(-2.6, 1.5, 0.05), V(-1.4, PH.water.position.y, 0.0), t, 260, 0.08, 4);
    if (t < 3.7) { const k = l / 3.7; cam(L3([-18, 22, 34], [-9, 9, 15], ease(k)), [-1.5, 0.6, 0], 40, t, 0.05); }
    else { // the town laughs: neighbors at the fence line
      const k = (t - 3.7) / 2.2; placeP(nb, 9, 9, -2.3, { pointR: 1, headYaw: 0.1, lean: -0.05 + Math.sin(t * 9) * 0.03 }, t); placeP(folk[0], 10.5, 10.5, -2.5, { headPitch: -0.1 + Math.sin(t * 10) * 0.05, armsCross: 1 }, t); placeP(folk[1], 7.5, 11, -2.6, { headPitch: -0.15 + Math.sin(t * 11 + 1) * 0.06 }, t);
      cam(L3([14, 2.0, 16.5], [13, 1.9, 15.5], k), [5, 1.4, 5], 36, t, 0.01); }
  } },
  { a: L(2), f(t, l) { // he knows something: the rancher looks to the horizon
    common(t, 'day'); sunAt(V(0, 0, 0), 30); hose.visible = true; PH.water.position.y = 0.95; waterArc(V(-2.6, 1.5, 0.05), V(-1.4, 0.95, 0.0), t);
    placeP(rancher, -3.6, 0.4, Math.PI + 0.1, { headPitch: -0.05, headYaw: 0.1 }, t);
    const hp = headOf(rancher); const k = l / 1.8; cam(L3([hp.x + 0.5, hp.y + 0.05, hp.z - 1.6], [hp.x + 0.35, hp.y + 0.03, hp.z - 1.25], ease(k)), [hp.x, hp.y - 0.02, hp.z], 30, t, 0.004);
  } },
  { a: L(3), f(t, l) { // 6,000 thirsty camels on the horizon, dust cloud
    common(t, 'hot'); sunAt(V(0, 0, -200), 80);
    herdField(herdList, 2400, -220, 220, -520, -150, t, 1.5, 7); dustAt(0, -380, 600, 300, t, 22, 0.22);
    const k = l / 2.7; cam(L3([10, 3.2, -40], [6, 5, -60], ease(k)), [-5, 3, -300], 30, t, 0.03);
  } },
  { a: L(4, -0.1), f(t, l) { // close: hero camels walking toward camera through scrub
    common(t, 'hot'); sunAt(V(0, 0, -200), 30);
    const z0 = -215 + l * 1.5; heroes.slice(0, 6).forEach((c, i) => placeC(c, -6 + i * 2.4 + (i % 2) * 0.6, z0 - (i % 3) * 3.5 - (i * 7 % 5), 0.05 * (i - 3), { walk: t + i * 0.37 }));
    herdField(herdList, 900, -60, 60, -330, -230, t, 1.5, 9); dustAt(0, -260, 160, 80, t, 10, 0.2);
    cam([2, 1.0, z0 + 14], [-1, 1.8, z0 - 4], 34, t, 0.02);
  } },
  { a: L(4, 1.25), f(t, l) { // "So he fences the pool" — panels appear around the pool (time-lapse aerial)
    common(t, 'day'); sunAt(V(0, 0, 0), 30);
    const k = seg(t, L(4, 1.25) + 0.2, L(5, 0.6)); YH.panels.forEach((p, i) => { p.visible = i / YH.panels.length < k; }); YH.trap.visible = k > 0.98;
    placeP(rancher, lerp(-14, 14, k), lerp(14, 14, k), Math.PI / 2, { walk: t * 7, walkAmt: 1 }, t);
    const kk = l / 3.4; cam(L3([22, 20, 22], [19, 16, 19], ease(kk)), [0, 0, -2], 38, t, 0.05);
  } },
  { a: L(5, 0.4), f(t, l) { // the trap gate: camels can push in…
    common(t, 'day'); sunAt(V(0, 0, -15), 15);
    const tz = -O.POOL.YARD; const push = seg(t, L(5, 0.6), L(5, 1.4)) * (1 - seg(t, L(6, -0.2), L(6, 0.3)));
    YH.fingers.forEach((f, i) => f.rotation.y = (i ? -1 : 1) * 1.1 * push);
    const cz = lerp(tz - 4, tz + 4.2, seg(t, L(5, 0.4), L(6, 0.1))); placeC(heroes[0], 0, cz, 0, { walk: t });
    // …but not back out
    if (t > L(6, -0.1)) { const k = seg(t, L(6, 0.1), L(6, 0.9)); placeC(heroes[0], 0.15, tz + 4.6 - k * 0.6, Math.PI, { walk: t, mix: k * 0.6 }); heroes[0].rotation.y = Math.PI; YH.fingers.forEach((f, i) => f.rotation.y = 0); }
    const k = l / 3.8; cam(L3([5.5, 2.6, tz + 7.5], [4.6, 2.3, tz + 6.6], ease(k)), [0, 1.0, tz + 2.2], 38, t, 0.01);
  } },
  { a: L(7, -0.2), f(t, l) { // the neighbor padlocks his tank
    common(t, 'day'); const tk = NH.tank; lock.visible = true;
    lock.position.set(tk.userData.r + 0.06, 0.93, 0.0); lock.rotation.set(0, Math.PI / 2, 0); tk.updateMatrixWorld(true);
    const lockW = wpos(lock); const fw = worldOf(tk, V(1, 0, 0)).sub(wpos(tk)).normalize(); sunAt(lockW, 12);
    const stand = lockW.clone().addScaledVector(fw, 0.62); const yaw = Math.atan2(-fw.x, -fw.z);
    placeP(nb, stand.x, stand.z, yaw, { headPitch: 0.45 }, t); const w = seg(t, L(7, -0.1), L(7, 0.5));
    reach(nb, 'R', lockW.clone().addScaledVector(fw, 0.03), w, { headPitch: 0.45, lean: 0.1 }, t, 'lock' + w.toFixed(2));
    lock.children[1].position.y = 0.035 + (1 - seg(t, L(7, 1.0), L(7, 1.3))) * 0.02;
    const side = V(fw.z, 0, -fw.x); const k = l / 2.4;
    const c0 = lockW.clone().addScaledVector(fw, 0.75).addScaledVector(side, 0.55).add(V(0, 0.45, 0)), c1 = lockW.clone().addScaledVector(fw, 0.55).addScaledVector(side, 0.4).add(V(0, 0.3, 0));
    cam(L3(A3(c0), A3(c1), ease(k)), [lockW.x, lockW.y + 0.02, lockW.z], 34, t, 0.003);
  } },
  { a: L(8, -0.15), f(t, l) { // "You're watering them?" — neighbor shouts over the fence
    common(t, 'day'); sunAt(V(10, 0, 0), 30); hose.visible = true; PH.water.position.y = 1.05; waterArc(V(-2.6, 1.5, 0.05), V(-1.4, 1.05, 0.0), t);
    placeP(nb, 15.55, 2.0, -Math.PI / 2, { pointR: 1 * seg(t, L(8, 0.2), L(8, 0.6)), headPitch: Math.sin(t * 8) * 0.04, lean: 0.08 }, t);
    placeP(rancher, -3.6, 0.4, Math.PI / 2 + 0.3, { headYaw: 0.3 }, t);
    const k = l / 3.6; const hp = headOf(nb); cam(L3([hp.x - 3.0, hp.y + 0.15, hp.z + 1.6], [hp.x - 2.4, hp.y + 0.1, hp.z + 1.3], ease(k)), [hp.x, hp.y - 0.2, hp.z], 34, t, 0.006);
    BUBBLE = { at: headOf(nb).add(V(0, 0.45, 0)), text: ["You're watering them?", "Now we'll never", "get rid of them!"], k: clamp((t - L(8, 0.1)) / 0.3) * clamp((L(9, -0.1) - t) / 0.2) };
  } },
  { a: L(9, -0.2), f(t, l) { // He's right. — the sky turns to sunset, herd on the ridge
    common(t, 'sunset'); sunAt(V(40, 0, -60), 60);
    herdField(herdList, 1600, -40, 200, -320, -120, t, 1.6, 11); dustAt(80, -160, 300, 160, t, 14, 0.25);
    const k = l / 1.2; cam(L3([60, 30, 40], [62, 26, 30], k), [80, 0, -60], 40, t, 0.05);
  } },
  { a: L(10, -0.2), f(t, l) { // at sunset the herd floods into town (aerial over the street)
    common(t, 'sunset'); sunAt(V(90, 0, 0), 70);
    herdField(herdList, 1400, 40, 160, -140, -10, t, 1.6, 13); herdField(herdList, 600, 30, 170, -40, 60, t, 0.5, 14, 0.4);
    dustAt(100, -80, 160, 120, t, 10, 0.2);
    const k = l / 2.8; cam(L3([70, 26, 70], [80, 22, 52], ease(k)), [95, 0, -10], 44, t, 0.05);
  } },
  { a: L(11, -0.2), f(t, l) { // a camel twists the garden tap with its lips
    common(t, 'sunset'); const H = hTap.userData.H; const sp = worldOf(hTap, H.spout); sunAt(sp, 12);
    const hw = worldOf(hTap, V(H.tap.position.x + 0.09, 1.05, H.tap.position.z)); const turn = seg(t, L(11, 0.6), L(11, 1.9)); H.tapHandle.rotation.y = turn * 4.5;
    const c = heroes[0]; const yaw = -Math.PI / 2 + 0.25;
    placeC(c, hw.x + 1.6, hw.z + 0.3, yaw, { idle: t, neck: 1.25 + Math.sin(t * 4) * 0.04, jaw: 0.3 + 0.3 * Math.sin(t * 9), head: 0.1, mix: 1 }); headTo(c, hw.clone().add(V(0.14, 0, 0)));
    if (turn > 0.3) burstAt(sp, V(0.25, -0.1, 0), t, L(11, 0.8), 1.0, 0.045);
    herdField(herdList, 160, 45, 130, -70, -6, t, 0.6, 15, 0.4);
    const k = l / 2.6; cam(L3([hw.x + 1.1, hw.y + 0.35, hw.z + 2.4], [hw.x + 0.9, hw.y + 0.3, hw.z + 1.9], ease(k)), [hw.x + 0.3, hw.y - 0.05, hw.z], 40, t, 0.006);
  } },
  { a: L(12, -0.2), f(t, l) { // a big bull rips the AC unit off the wall…
    common(t, 'sunset'); const H = hAC.userData.H; const base = worldOf(hAC, H.acBase); sunAt(base, 12);
    const pull = seg(t, L(12, 1.0), L(12, 1.9)); const fall = clamp((t - L(12, 1.9)) / 0.5);
    H.ac.position.copy(H.acBase).add(V(0.15 + pull * 0.7 + fall * 0.3, -fall * fall * (H.acBase.y - 0.25), 0)); H.ac.rotation.z = -fall * 1.3; H.acHole.visible = pull > 0.05;
    const c = heroes[1]; c.scale.setScalar(1.15); const yaw = -Math.PI / 2;
    const lick = t > L(13, -0.3);
    placeC(c, base.x + 2.2, base.z + 0.2, yaw, lick ? { idle: t, neck: 0.45, jaw: 0.35 + 0.35 * Math.sin(t * 7) } : { idle: t, neck: 0.12, jaw: t < L(12, 1.0) ? 0.55 : 0.15, head: Math.sin(t * 6) * 0.06 * (1 - pull) });
    if (!lick) headTo(c, wpos(H.ac).add(V(0.45, 0, 0))); else { headTo(c, base.clone().add(V(0.35, 0, 0))); dripAt(base.clone().add(V(0.05, -0.15, 0)), t); }
    herdField(herdList, 120, 45, 130, -70, -6, t, 0.6, 16, 0.4);
    const k = l / 4.6; cam(L3([base.x + 3.2, base.y - 0.2, base.z + 4.2], [base.x + 2.6, base.y - 0.25, base.z + 3.4], ease(k)), [base.x + 0.9, base.y - 0.35, base.z], 44, t, 0.008);
  } },
  { a: L(14, -0.2), f(t, l) { // another splits a water tank wide open
    common(t, 'sunset'); const tk = hTank.userData.H.tank; const tw = wpos(tk); sunAt(tw, 12);
    const fw = worldOf(tk, V(0, 0, 1)).sub(tw).normalize(); const c = heroes[2]; const yaw = Math.atan2(-fw.x, -fw.z);
    const hit = seg(t, L(14, 0.3), L(14, 0.7)) * (1 - seg(t, L(14, 0.8), L(14, 1.3)) * 0.6);
    placeC(c, tw.x + fw.x * 3.2, tw.z + fw.z * 3.2, yaw, { idle: t, neck: 0.5 + hit * 0.2, head: 0.1 }); headTo(c, tw.clone().addScaledVector(fw, 1.45 + 0.4 * (1 - hit)));
    const cr = t > L(14, 0.7); tk.userData.crack.visible = cr;
    if (cr) burstAt(tw.clone().addScaledVector(fw, 1.45).setY(1.0), fw.clone().add(V(0, 0.15, 0)), t, L(14, 0.7), 4.5, 0.16);
    herdField(herdList, 120, 45, 130, -70, -6, t, 0.6, 18, 0.4);
    const side = V(fw.z, 0, -fw.x); const k = l / 2.4; const c0 = tw.clone().addScaledVector(fw, 5.5).addScaledVector(side, 4.5).setY(2.2);
    cam(L3(A3(c0), A3(c0.clone().addScaledVector(fw, -0.8).setY(2.0)), ease(k)), [tw.x + fw.x * 1.6, 1.2, tw.z + fw.z * 1.6], 42, t, 0.01);
  } },
  { a: L(15, -0.2), f(t, l) { // a thirsty camel smashes through a wall (seen from inside the shed)
    common(t, 'sunset'); const sw = wpos(shed); sunAt(sw, 15);
    const hitT = L(15, 0.9); const c = heroes[3]; const z = lerp(sw.z + 9, sw.z + 2.6, seg(t, L(15, -0.2), hitT)) - Math.max(0, t - hitT) * 1.4;
    placeC(c, sw.x - 0.2, z, Math.PI, { walk: t * 1.4, neck: 0.2 });
    const dt = Math.max(0, t - hitT); chunks.forEach((ch) => { const u = ch.userData; const hit = Math.abs(u.p.x + 0.2) < 1.6 && u.p.y < 2.4;
      if (dt > 0 && hit) { ch.position.set(u.p.x + u.v.x * dt * 0.5, Math.max(0.05, u.p.y + u.v.y * dt - 4.9 * dt * dt), u.p.z - u.v.z * dt * 0.6); ch.rotation.set(u.w.x * dt, u.w.y * dt, u.w.z * dt); } });
    if (dt > 0) dustAt(sw.x, sw.z + 2.0, 4, 2, t, 2.5, 0.3 * clamp(1 - dt / 2), 1.2);
    shedLight.intensity = 6;
    const k = l / 3.2; cam(L3([sw.x - 2.0, 1.6, sw.z - 2.0], [sw.x - 1.7, 1.5, sw.z - 1.6], ease(k)), [sw.x - 0.2, 1.3, sw.z + 2.5], 56, t, 0.01);
  } },
  { a: L(16, -0.25), f(t, l) { // night: meanwhile at the pool, they squeeze in one by one
    common(t, 'night'); sunAt(V(0, 0, -10), 25);
    const tz = -O.POOL.YARD;
    for (let i = 0; i < 6; i++) { const ph = (t - L(16, -0.4) + i * 1.1) / 5.2; const z = lerp(tz - 7, tz + 6, clamp(ph)); const inside = clamp((z - tz - 2.6) / 3); placeC(heroes[i], lerp(0, (i - 2.5) * 1.6, inside), z, lerp(0, (i - 2.5) * 0.25, inside), { walk: t + i * 0.4 }); }
    const push = (Math.sin(t * 3.2) * 0.5 + 0.5) * 0.9; YH.fingers.forEach((f, i) => f.rotation.y = (i ? -1 : 1) * push);
    herdField(herdList, 500, -30, 30, tz - 60, tz - 9, 0, 0, 17, 0.75);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; herdList.push({ x: Math.cos(a) * 4.2, z: Math.sin(a) * 4.2, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), state: 'drink' }); }
    if (t < L(17, -0.3)) { const k = l / 2.0; cam(L3([-16, 10, 6], [-13, 8.5, 4], ease(k)), [0, 0.8, -4], 40, t, 0.02); }
    else { const k = (t - L(17, -0.3)) / 2.8; cam(L3([4.5, 2.6, tz + 7.5], [3.8, 2.3, tz + 6.4], ease(k)), [0, 1.2, tz + 1], 40, t, 0.006); }
  } },
  { a: L(18, -0.25), f(t, l) { // top-down: camels ringed around the pool, the water level drops
    common(t, 'night'); sunAt(V(0, 0, 0), 20);
    const drop = seg(t, L(18), L(19, -0.3)); PH.water.position.y = lerp(1.05, 0.55, drop);
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; herdList.push({ x: Math.cos(a) * 4.2, z: Math.sin(a) * 4.2, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), state: 'drink' }); }
    herdField(herdList, 200, -14, 14, -14, 14, 0, 0, 19, 1); herdList = herdList.filter(c => c.state === 'drink' || Math.hypot(c.x, c.z) > 5.6);
    const k = l / 3.6; cam([0.01, lerp(26, 17, ease(k)), 0.02], [0, 0, 0], 40, t, 0.03, k * 0.5);
  } },
  { a: L(19, -0.25), f(t, l) { // morning: the town goes looking — they find the yard full of camels
    common(t, 'morning'); sunAt(V(8, 0, 0), 30); PH.water.position.y = 0.45;
    herdField(herdList, 240, -14, 14, -14, 14, 0, 0, 21, 1); herdList = herdList.filter(c => Math.hypot(c.x, c.z) > 4.6 && !(c.x > 3 && c.x < 15 && c.z > -12 && c.z < -2));
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; herdList.push({ x: Math.cos(a) * 4.2, z: Math.sin(a) * 4.2, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), state: i % 3 ? 'drink' : 'idle' }); }
    const stop = seg(t, L(19, 1.8), L(19, 2.3)); const wk = clamp((t - L(19, -0.25)) / 2.3);
    placeP(nb, lerp(30, 17.5, wk), lerp(-8, -4, wk), -Math.PI / 2 + 0.25, { walk: t * 7, walkAmt: 1 - stop, headPitch: -0.05 }, t);
    placeP(folk[0], lerp(31, 18, wk), lerp(-5.5, -1.8, wk), -Math.PI / 2 + 0.1, { walk: t * 7 + 1, walkAmt: 1 - stop }, t);
    placeP(folk[1], lerp(32, 18.6, wk), lerp(-10, -6.5, wk), -Math.PI / 2 + 0.3, { walk: t * 7 + 2, walkAmt: 1 - stop }, t);
    for (let i = 0; i < 4; i++) placeC(heroes[i], 6 + i * 2.4, -9 + (i % 2) * 3.4, -Math.PI / 2 + 0.6 - i * 0.35, { idle: t + i, which: i % 2 ? 'idle2' : 'idle', mix: 1 });
    placeP(rancher, 13.6, -13.3, -0.9, { armsCross: 1, headYaw: -0.3 }, t);
    if (t < L(20, 0.3)) { const k = seg(t, L(19, -0.25), L(20, 0.3)); cam(L3([34, 2.0, -9.5], [31, 1.9, -8.5], k), [16, 1.4, -4], 40, t, 0.01); }
    else { const k = (t - L(20, 0.3)) / 3.6; cam(L3([17.0, 2.1, 1.5], [16.5, 2.4, 0.5], ease(k)), [6, 1.0, -8], 40, t, 0.01); }
  } },
  { a: L(21, -0.25), f(t, l) { // the biggest wild herd on the planet (wide aerial + map)
    common(t, 'day'); sunAt(V(0, 0, -200), 80);
    herdField(herdList, 2600, -300, 300, -560, -110, t, 1.2, 23, 0.3); dustAt(0, -400, 700, 400, t, 20, 0.16);
    const k = l / 3.6; cam(L3([0, 30, -40], [0, 42, -30], ease(k)), [0, 0, -260], 42, t, 0.05);
    MAP = clamp((t - L(21, 0.2)) / 0.4) * clamp((L(22, -0.3) - t) / 0.3);
  } },
  { a: L(22, -0.3), f(t, l) { // ranchers trap them with water, just like this (aerial of the yard)
    common(t, 'morning'); sunAt(V(0, 0, 0), 30); PH.water.position.y = 0.45;
    herdField(herdList, 260, -14, 14, -14, 14, 0, 0, 21, 1); herdList = herdList.filter(c => Math.hypot(c.x, c.z) > 4.5);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; herdList.push({ x: Math.cos(a) * 4.2, z: Math.sin(a) * 4.2, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), state: 'drink' }); }
    const k = l / 3.0; cam(L3([-40, 46, 40], [-30, 36, 30], ease(k)), [0, 0, 0], 40, t, 0.05);
  } },
  { a: L(23, -0.3), f(t, l) { // and then? the road trains pull out — to Saudi Arabia
    common(t, 'day'); const z = -30 + (t - L(23)) * 6; train.visible = true; train.position.set(-60, 0, z); train.rotation.y = 0; sunAt(train.position, 40);
    train.userData.H.slots.forEach((s, i) => { const p = train.localToWorld(s.clone()); herdList.push({ x: p.x - 0.45, z: p.z, y: 1.35, yaw: 0.1, state: 'idle', v: i % 2, s: 0.9 }, { x: p.x + 0.5, z: p.z - 1.2, y: 1.35, yaw: -0.1, state: 'idle', v: (i + 1) % 2, s: 0.9 }); });
    dustAt(-60, z - 34, 8, 30, t, 4, 0.12, 6);
    const k = l / 5.4; cam(L3([-46, 6, z + 20], [-48, 5, z + 14], ease(k)), [-60, 2.2, z - 8], 40, t, 0.03);
    SAUDI = clamp((t - L(24, 1.4)) / 0.35);
  } },
];
SHOTS.forEach((s, i) => { s.b = i + 1 < SHOTS.length ? SHOTS[i + 1].a : DURATION; });
let BUBBLE = null, MAP = 0, SAUDI = 0;

/* ================= 2D overlay ================= */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function font(sz, wt = 800) { ctx.font = `${wt} ${sz}px Cairo`; }
const STK_COL = { navy: ['#1f2a48', '#3b4f80'], red: ['#c9302c', '#ff6b5e'], gold: ['#b8860b', '#f2c94c'], green: ['#1e6b3e', '#46b673'] };
const STICKERS = [];
function sticker(text, col, k, y = 330) {
  const s = back(k); if (s <= 0.01) return; font(58, 900); const w = ctx.measureText(text).width + 80;
  ctx.save(); ctx.translate(540, y); ctx.scale(s, s); const [c1, c2] = STK_COL[col];
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6; rr(-w / 2, -50, w, 100, 50); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = c2; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.direction = 'ltr'; ctx.fillText(text, 0, 20); ctx.restore();
}
function splitLine(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return [text];
  const words = text.split(' '); let best = null, bd = 1e9;
  for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '); const d = Math.abs(ctx.measureText(a).width - ctx.measureText(b).width) - (/[,…:?]$/.test(a) ? 120 : 0); if (d < bd) { bd = d; best = [a, b]; } }
  return best;
}
function subtitle(t) {
  let idx = -1; for (let i = 0; i < LINES.length; i++) if (t >= LINES[i][0] - 0.05 && (i + 1 >= LINES.length || t < LINES[i + 1][0] - 0.05)) idx = i;
  if (idx < 0) return; const [a, b, text] = LINES[idx]; const fade = clamp((t - a + 0.05) / 0.12) * clamp((b + 0.5 - t) / 0.2); if (fade <= 0) return;
  let sz = 68; font(sz, 900); let lines = splitLine(text, 900); while (lines.some(l => ctx.measureText(l).width > 980) && sz > 44) { sz -= 2; font(sz, 900); lines = splitLine(text, 900); }
  ctx.textAlign = 'center'; ctx.direction = 'ltr'; ctx.lineJoin = 'round'; ctx.globalAlpha = fade; const lh = sz * 1.25, y0 = 1240 - (lines.length - 1) * lh / 2;
  lines.forEach((l, i) => { const y = y0 + i * lh; ctx.strokeStyle = 'rgba(0,0,0,.95)'; ctx.lineWidth = sz * 0.2; ctx.strokeText(l, 540, y); ctx.fillStyle = '#fff'; ctx.fillText(l, 540, y); });
  ctx.globalAlpha = 1;
}
function bubble(b) { if (!b || b.k <= 0) return; const p = b.at.clone().project(camera); let x = (p.x * 0.5 + 0.5) * OW, y = (-p.y * 0.5 + 0.5) * OH; x = clamp(x, 330, 750); y = clamp(y - 190, 250, 800);
  const s = back(b.k); ctx.save(); ctx.translate(x, y); ctx.scale(s, s); font(52, 900); const w = Math.max(...b.text.map(l => ctx.measureText(l).width)) + 80, h = b.text.length * 62 + 50;
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff'; rr(-w / 2, -h / 2, w, h, 40); ctx.fill(); ctx.beginPath(); ctx.moveTo(-30, h / 2 - 4); ctx.lineTo(10, h / 2 - 4); ctx.lineTo(-40, h / 2 + 50); ctx.closePath(); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#16181d'; ctx.textAlign = 'center'; ctx.direction = 'ltr'; b.text.forEach((l, i) => ctx.fillText(l, 0, -h / 2 + 70 + i * 62)); ctx.restore(); }
// a stylised Australia outline (lon/lat polygon, rough) for the "largest herd" card
const AUS = [[113.5, -22], [114, -26], [115, -31], [115.7, -34], [118, -35], [121, -33.8], [124, -33], [126.5, -32.3], [129, -31.6], [131.5, -31.5], [134, -32.5], [135.5, -34.8], [137.6, -35.6], [138.5, -34.8], [139.6, -37.3], [141, -38.2], [143.5, -38.8], [146.3, -39.1], [148, -37.8], [150, -37.4], [150.8, -34.5], [152.5, -32.3], [153.6, -28.5], [153.1, -25.5], [150.8, -22.6], [149, -20.3], [146.3, -19], [145.4, -16], [143.6, -14], [142.5, -10.7], [141.6, -12.9], [141.5, -16.5], [140.5, -17.6], [139.2, -17.3], [137.7, -16.2], [136, -15], [136.8, -12.2], [135.6, -12], [133, -11.4], [131, -12.2], [129.5, -14.9], [128, -14.8], [126.1, -14], [124.4, -16.3], [122.2, -17.7], [121.5, -19.5], [119, -20.1], [116.7, -20.6], [114.1, -21.8]];
function mapCard(k) { if (k <= 0) return; const s = back(k); ctx.save(); ctx.translate(540, 560); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24; ctx.fillStyle = 'rgba(20,24,36,.82)'; rr(-400, -300, 800, 600, 40); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.beginPath(); AUS.forEach(([lo, la], i) => { const x = (lo - 133.5) * 15, y = -(la + 26) * 15 - 20; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = '#c4622d'; ctx.fill(); ctx.strokeStyle = '#ffd7b0'; ctx.lineWidth = 4; ctx.stroke();
  const r = rng(5); ctx.fillStyle = '#fff4dc'; for (let i = 0; i < 220; i++) { const x = (r() - 0.5) * 330 - 60, y = (r() - 0.45) * 220 - 30; if (ctx.isPointInPath(x, y)) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill(); } }
  font(54, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('WORLD\'S LARGEST', 0, 225); ctx.fillStyle = '#ffc93c'; ctx.fillText('WILD CAMEL HERD', 0, 280); ctx.restore(); }
function saudiCard(k) { if (k <= 0) return; const s = back(k); ctx.save(); ctx.translate(540, 420); ctx.scale(s, s);
  font(62, 900); const txt = 'SHIPPED TO SAUDI ARABIA'; const w = ctx.measureText(txt).width + 200; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 20; ctx.fillStyle = '#0d6b3a'; rr(-w / 2, -60, w, 120, 60); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); // arrow
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-w / 2 + 40, -12); ctx.lineTo(-w / 2 + 90, -12); ctx.lineTo(-w / 2 + 90, -32); ctx.lineTo(-w / 2 + 130, 0); ctx.lineTo(-w / 2 + 90, 32); ctx.lineTo(-w / 2 + 90, 12); ctx.lineTo(-w / 2 + 40, 12); ctx.closePath(); ctx.fill();
  ctx.textAlign = 'center'; ctx.fillText(txt, 60, 22); ctx.restore(); }
function counter(t) { // litres counter during the drinking shot
  const a = L(18, 0.2), b = L(19, -0.4); if (t < a || t > b + 0.3) return; const k = clamp((t - a) / (b - a - 0.6)); const v = Math.round(easeOut(k) * 100);
  const o = clamp((t - a) / 0.3) * clamp((b + 0.3 - t) / 0.3); ctx.save(); ctx.globalAlpha = o; ctx.translate(540, 360); const s = back(clamp((t - a) / 0.35)); ctx.scale(s, s);
  font(130, 900); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = 22; ctx.strokeText(v + (v >= 100 ? '+' : '') + ' L', 0, 0); ctx.fillStyle = '#7fd3ff'; ctx.fillText(v + (v >= 100 ? '+' : '') + ' L', 0, 0);
  font(50, 900); ctx.lineWidth = 12; ctx.strokeText('PER CAMEL, IN MINUTES', 0, 70); ctx.fillStyle = '#fff'; ctx.fillText('PER CAMEL, IN MINUTES', 0, 70); ctx.restore(); }

/* ================= frame ================= */
function stickersAt() { return [
  [L(3, 0.25), L(4, -0.1), '6,000 THIRSTY CAMELS', 'red'],
  [L(5, 0.5), L(7, -0.2), 'ONE-WAY GATE', 'navy'],
  [L(7, 0.6), L(8, -0.2), 'LOCKED', 'red'],
  [L(15, 0.3), L(16, -0.3), 'THROUGH A WALL', 'red'],
]; }
function frame(t) {
  t = clamp(t, 0, DURATION - 0.001); let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].a) i++; const s = SHOTS[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none';
  grade.uniforms.seed.value = (Math.floor(t * 30) % 97) * 0.731; grade.uniforms.fade.value = 0; BUBBLE = null; MAP = 0; SAUDI = 0;
  s.f(t, t - s.a); herd.userData.set(herdList);
  if (window.__camO) { const c = window.__camO; camera.position.set(c[0], c[1], c[2]); camera.up.set(0, 1, 0); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6]; camera.updateProjectionMatrix(); }
  if (t < 0.3) grade.uniforms.fade.value = 1 - t / 0.3; if (t > DURATION - 0.8) grade.uniforms.fade.value = clamp((t - (DURATION - 0.8)) / 0.7);
  composer.render(); ctx.drawImage(renderer.domElement, 0, 0, OW, OH);
  for (const [a, b, txt, col] of stickersAt()) if (t >= a && t < b) { const o = clamp((b - t) / 0.18); sticker(txt, col, clamp((t - a) / 0.35) * (o < 1 ? o : 1)); }
  bubble(BUBBLE); mapCard(MAP); saudiCard(SAUDI); counter(t); subtitle(t);
  const d = t - s.a; if (i > 0 && d < 0.06) { ctx.fillStyle = `rgba(0,0,0,${0.35 * (1 - d / 0.06)})`; ctx.fillRect(0, 0, OW, OH); }
}
window.renderAt = (t) => { frame(t); return true; };
window.__DURATION = DURATION;
window.__cues = () => ({ DURATION, lines: LINES.map(l => [l[0], l[1]]), shots: SHOTS.map(s => s.a),
  hose: [0, L(3, -0.25)], herd: [L(3), L(5, 0.2)], fence: [L(4, 1.45), L(5, 0.5)], gateIn: [L(5, 0.6), L(5, 1.4)], lock: L(7, 1.15),
  sunset: [L(9, -0.2), L(16, -0.25)], flood: [L(10, -0.2), L(11, -0.2)], tap: L(11, 0.6), spray: L(11, 0.8), acRip: L(12, 1.0), acCrash: L(12, 2.4), drips: [L(13, -0.3), L(14, -0.2)],
  tank: L(14, 0.7), wall: L(15, 0.9), night: [L(16, -0.25), L(19, -0.25)], slurp: [L(18, -0.25), L(19, -0.25)], morning: [L(19, -0.25), L(21, -0.25)],
  pops: [L(3, 0.25), L(5, 0.5), L(7, 0.6), L(15, 0.3), L(21, 0.2), L(24, 1.4), L(18, 0.2)], truck: [L(23, -0.3), DURATION], wide: [L(21, -0.25), L(22, -0.3)] });
window.__dbg = { THREE, scene, camera, SHOTS, heroes, herd, O, LINES, nb, rancher, folk, lock, NH, hTap, shed, chunks };
frame(+E.Q.get('t') || 0);
window.__ready = true;
if (!E.EXPORT) {
  const ov = document.getElementById('overlay'), au = document.getElementById('voice');
  document.getElementById('load').textContent = 'Tap to play';
  let playing = false, t0 = 0, clock = false;
  ov.addEventListener('click', () => { ov.style.opacity = 0; setTimeout(() => ov.style.display = 'none', 500); playing = true; t0 = performance.now(); au.currentTime = 0; au.play().catch(() => clock = true); });
  au.addEventListener('error', () => clock = true);
  const tick = () => { requestAnimationFrame(tick); if (!playing) return; const t = clock || au.ended ? (performance.now() - t0) / 1000 : au.currentTime; frame(Math.min(t, DURATION - 0.01)); };
  tick();
}
