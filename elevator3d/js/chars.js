// Characters: Clark (rigged, hero) + stylized hoodie man (auto-rigged here, stranger)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { M } from './world.js';

const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export async function loadModels() {
  const L = new GLTFLoader();
  const [clark, sty] = await Promise.all([L.loadAsync('models/clark.glb'), L.loadAsync('models/stylized.glb')]);
  return { clark, sty };
}

/* compute the frame data used by pose(): rest local quats, rest model-space world quats, T-pose fixes for arms */
export function rigInfo(root, B) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Quaternion(); root.getWorldQuaternion(inv).invert();
  const rest = {}, Rw = {}, RwI = {}, P = {};
  for (const k in B) { rest[k] = B[k].quaternion.clone(); const q = new THREE.Quaternion(); B[k].getWorldQuaternion(q); q.premultiply(inv); Rw[k] = q; RwI[k] = q.clone().invert(); P[k] = B[k].getWorldPosition(new THREE.Vector3()); root.worldToLocal(P[k]); }
  const fix = {};
  for (const s of ['Left', 'Right']) {
    const tA = new THREE.Vector3(s === 'Left' ? 1 : -1, 0, 0);
    const dA = P[s + 'ForeArm'].clone().sub(P[s + 'Arm']).normalize();
    const dF = P[s + 'Hand'].clone().sub(P[s + 'ForeArm']).normalize();
    fix[s + 'Arm'] = new THREE.Quaternion().setFromUnitVectors(dA, tA);
    fix[s + 'ForeArm'] = new THREE.Quaternion().setFromUnitVectors(dF, dA);
  }
  return { rest, Rw, RwI, fix };
}

function attachProps(root, kind) {
  const { B } = root.userData;
  if (kind === 'stranger') {
    const hood = new THREE.Group(); B.Head.add(hood); root.userData.hood = hood;
    const hs = new THREE.Mesh(hoodGeometry(), M.hood); hs.scale.set(0.13, 0.15, 0.158); hs.position.set(0, 0.1, 0.018); hs.rotation.x = 0.1; hs.castShadow = true; hood.add(hs);
    const rim = new THREE.Mesh(hoodRim(), M.hood); rim.scale.copy(hs.scale); rim.position.copy(hs.position); rim.rotation.copy(hs.rotation); hood.add(rim);
    root.userData.hoodMesh = hs;
    const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false }); root.userData.eyeM = eyeM;
    for (const x of [-0.033, 0.033]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 12, 8), eyeM); e.scale.set(1.5, 0.75, 0.5); e.position.set(x, 0.075, 0.125); hood.add(e); }
    const sd = new THREE.Group(); const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.105, 16), new THREE.MeshStandardMaterial({ color: 0xe0b020, roughness: 0.35 })); sd.add(hnd);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 10), M.steelPolish); shaft.position.y = 0.12; sd.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.012, 10), M.steelPolish); tip.position.y = 0.196; sd.add(tip);
    sd.rotation.x = Math.PI / 2; sd.position.set(-0.075, -0.035, -0.03); sd.visible = false; const sdw = new THREE.Group(); sdw.add(sd); B.RightHand.add(sdw); root.userData.screw = sdw; root.userData.screwInner = sd;
  } else {
    const ph = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.15, 0.009), new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.3, metalness: 0.6 })); ph.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.14), new THREE.MeshBasicMaterial({ color: 0x9fc0ff, toneMapped: false })); scr.position.z = 0.0051; ph.add(scr);
    ph.userData.scr = scr; ph.visible = false; const phw = new THREE.Group(); phw.add(ph); B.RightHand.add(phw); root.userData.phone = phw; root.userData.phoneInner = ph;
  }
}

function hoodShape(v) { // deform a unit-sphere point into a hood
  if (v.y < 0) { const k = 1 + 0.28 * (-v.y); v.x *= k; v.z = v.z < 0 ? v.z * (1 + 0.35 * (-v.y)) : v.z * (1 + 0.1 * (-v.y)); }
  if (v.y > 0.3 && v.z < 0.1) v.y += 0.09 * (v.y - 0.3) * Math.min(1, (0.1 - v.z) * 1.5);
  return v;
}
const inHole = (c) => c.z > 0.15 && (c.x / 0.6) ** 2 + ((c.y + 0.12) / 0.8) ** 2 < 1;
function hoodGeometry() {
  const g = new THREE.SphereGeometry(1, 72, 44).toNonIndexed(); const P = g.attributes.position; const keep = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); m.copy(a).add(b).add(c).divideScalar(3).normalize();
    if (inHole(m) || m.y < -0.72) continue; for (const v of [a, b, c]) { hoodShape(v); keep.push(v.x, v.y, v.z); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); o.computeVertexNormals(); return o;
}
function hoodRim() {
  const pts = [];
  for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; const x = 0.6 * Math.sin(a), y = -0.12 + 0.8 * Math.cos(a); if (y < -0.72) continue;
    const z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y)); pts.push(hoodShape(new THREE.Vector3(x, y, z).normalize().multiplyScalar(0.985))); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.07, 10, false);
}

export function fixAttachments(ch) {
  ch.updateMatrixWorld(true);
  for (const k of ['hood', 'screw', 'phone']) { const a = ch.userData[k]; if (!a) continue; a.parent.getWorldScale(_v); a.scale.setScalar(ch.scale.x / _v.x); }
}

/* ---------- hero ---------- */
export function makeHero(gl) {
  const o = SkeletonUtils.clone(gl.scene); const B = {};
  o.traverse(b => { if (b.isBone) B[b.name.replace(/_\d+$/, '')] = b;
    if (b.isMesh) { b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false;
      const mn = b.material.name; b.material = b.material.clone();
      if (mn === 'Wolf3D_Outfit_Bottom') b.material.color.setHex(0x6d7894);
      if (mn === 'Wolf3D_Outfit_Top') b.material.color.setHex(0xd8d8dc);
      b.material.envMapIntensity = 0.6; } });
  const bb = new THREE.Box3().setFromObject(o); const s = 1.76 / (bb.max.y - bb.min.y);
  const root = new THREE.Group(); o.scale.setScalar(s); o.position.y = -bb.min.y * s; root.add(o);
  root.userData = { B, kind: 'hero', model: o, armDown: 1.3, ...rigInfo(root, B) };
  attachProps(root, 'hero');
  return root;
}

/* ---------- stranger (auto-rig a static T-pose mesh) ---------- */
const J = { // joint positions after normalisation (height 1.84, feet at 0, facing +z)
  Hips: [0, 0.95, 0.02], Spine: [0, 1.08, 0.02], Spine1: [0, 1.22, 0.02], Spine2: [0, 1.36, 0.01], Neck: [0, 1.54, -0.01], Head: [0, 1.62, 0.0],
  LeftArm: [0.2, 1.465, -0.02], LeftForeArm: [0.5, 1.465, -0.02], LeftHand: [0.735, 1.46, -0.02], LeftFingers: [0.79, 1.455, -0.02],
  RightArm: [-0.2, 1.465, -0.02], RightForeArm: [-0.5, 1.465, -0.02], RightHand: [-0.735, 1.46, -0.02], RightFingers: [-0.79, 1.455, -0.02],
  LeftUpLeg: [0.11, 0.86, 0.02], LeftLeg: [0.12, 0.47, 0.03], LeftFoot: [0.13, 0.09, 0.0],
  RightUpLeg: [-0.11, 0.86, 0.02], RightLeg: [-0.12, 0.47, 0.03], RightFoot: [-0.13, 0.09, 0.0],
};
const PARENT = { Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', LeftArm: 'Spine2', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm', RightArm: 'Spine2', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftFingers: 'LeftHand', RightFingers: 'RightHand',
  LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg' };
const NAMES = Object.keys(J);

function weights(x, y, z) { // returns [[boneIndex, w], ...]
  const w = {}; const add = (n, v) => { if (v > 1e-4) w[n] = (w[n] || 0) + v; };
  const ax = Math.abs(x), side = x > 0 ? 'Left' : 'Right';
  const armness = y > 1.28 ? ss(0.16, 0.31, ax) * ss(1.28, 1.36, y) : 0;
  let body = 1 - armness;
  if (armness) { const s1 = ss(0.44, 0.56, ax), s2 = ss(0.69, 0.75, ax);
    add(side + 'Arm', armness * (1 - s1)); add(side + 'ForeArm', armness * s1 * (1 - s2)); const s3 = ss(0.775, 0.8, ax); add(side + 'Hand', armness * s2 * (1 - s3)); add(side + 'Fingers', armness * s2 * s3); }
  const legness = 1 - ss(0.78, 0.97, y);
  if (legness > 0) { const lw = body * legness; body -= lw;
    const r = y > 0.5 ? ss(0.035, -0.035, x) : (x < 0 ? 1 : 0);
    const low = ss(0.53, 0.41, y), foot = ss(0.15, 0.07, y);
    for (const [sd, k] of [['Right', r], ['Left', 1 - r]]) { if (!k) continue;
      add(sd + 'UpLeg', lw * k * (1 - low)); add(sd + 'Leg', lw * k * low * (1 - foot)); add(sd + 'Foot', lw * k * foot); } }
  if (body > 0) { // spine chain blend by height
    const head = ss(1.55, 1.63, y), neck = ss(1.47, 1.55, y) * (1 - head);
    const rest = 1 - head - neck;
    const s2 = ss(1.22, 1.32, y), s1 = ss(1.08, 1.18, y) * (1 - s2), sp = ss(0.95, 1.05, y) * (1 - s1 - s2);
    add('Head', body * head); add('Neck', body * neck);
    add('Spine2', body * rest * s2); add('Spine1', body * rest * s1); add('Spine', body * rest * sp); add('Hips', body * rest * Math.max(0, 1 - s1 - s2 - sp)); }
  return Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

function darkMaterial(src) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap || null, roughness: 0.92, metalness: 0, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 dk; varying vec3 vDk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDk = dk;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDk;').replace('#include <map_fragment>',
      '#include <map_fragment>\nfloat lum = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6 + 0.4 * lum) * vDk.y, vDk.x);').replace('#include <opaque_fragment>', 'outgoingLight *= vDk.z;\n#include <opaque_fragment>');
  };
  return m;
}

export function makeStranger(gl) {
  const src = gl.scene; src.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(src); const s = 1.84 / (bb.max.y - bb.min.y);
  const cx = (bb.max.x + bb.min.x) / 2, cz = (bb.max.z + bb.min.z) / 2;
  const norm = new THREE.Matrix4().makeScale(s, s, s).premultiply(new THREE.Matrix4().makeTranslation(-cx * s, -bb.min.y * s, -cz * s));
  const root = new THREE.Group(); const holder = new THREE.Group(); root.add(holder);
  // bones
  const B = {}; for (const n of NAMES) { B[n] = new THREE.Bone(); B[n].name = n; }
  for (const n of NAMES) { const p = J[n], par = PARENT[n];
    if (par) { const q = J[par]; B[n].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); B[par].add(B[n]); } else { B[n].position.set(...p); holder.add(B[n]); } }
  holder.updateMatrixWorld(true);
  const bones = NAMES.map(n => B[n]); const skel = new THREE.Skeleton(bones);
  const idx = Object.fromEntries(NAMES.map((n, i) => [n, i]));
  let mat = null;
  src.traverse(m => { if (!m.isMesh) return;
    const g = m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(norm, m.matrixWorld));
    const P = g.attributes.position, N = P.count;
    const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), dk = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const W = weights(x, y, z); let t = 0; for (const [, v] of W) t += v;
      W.forEach(([n, v], j) => { si[i * 4 + j] = idx[n]; sw[i * 4 + j] = v / t; });
      const ax = Math.abs(x);
      let a = 1, b = 0.014, c = 1; // hoodie: near black
      if (y < 0.93) b = 0.03; // trousers: charcoal
      if (y < 0.16) b = 0.02; // shoes
      if (ax > 0.745 && y > 1.3) { a = 0.3; b = 0.4; } // hands: keep skin, dimmed
      if (y > 1.56 && ax < 0.13 && z > -0.02) { a = 1; b = 0.008; c = 0.18; } // face: deep shadow
      if (y > 1.56 && (z <= -0.02 || ax >= 0.13)) { a = 1; b = 0.01; c = 0.4; } // hair
      dk[i * 3] = a; dk[i * 3 + 1] = b; dk[i * 3 + 2] = c; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setAttribute('dk', new THREE.Float32BufferAttribute(dk, 3));
    if (!mat) mat = darkMaterial(m.material);
    const sm = new THREE.SkinnedMesh(g, mat); sm.castShadow = true; sm.receiveShadow = true; sm.frustumCulled = false;
    holder.add(sm); sm.bind(skel, new THREE.Matrix4()); });
  root.userData = { B, kind: 'stranger', model: holder, armDown: 1.32, ...rigInfo(root, B) };
  attachProps(root, 'stranger');
  return root;
}

/* ---------- procedural posing in character (T-pose) frame ----------
   x: character's left, y: up, z: forward. Arm gestures are composed after the arms are lowered. */
const GEST = {
  // arm: [forward raise, inward swing, extra down], elbow bend, forearm twist
  reachR: { R: [1.25, 0.32, 0], e: 0.25 },
  pointR: { R: [1.35, 0.15, 0], e: 0.05 },
  phoneR: { R: [0.45, 0.55, 0], e: 1.95, tw: -0.9 },
  pocketR: { R: [-0.15, -0.05, 0.08], e: 0.45 },
  screwR: { R: [0.35, 0.25, 0], e: 1.35, tw: -0.4 },
  guardL: { L: [0.95, 0.6, 0], e: 1.7 },
  armsCross: { R: [0.55, 0.85, 0], L: [0.55, 0.85, 0], e: 1.9 },
  handsUp: { R: [0.5, -0.2, -1.6], L: [0.5, -0.2, -1.6], e: 1.3 },
};
export function pose(ch, p = {}, t = 0) {
  const u = ch.userData, { B } = u; const acc = {};
  for (const k in B) acc[k] = new THREE.Quaternion();
  const R = (bn, axis, ang) => { if (!ang || !acc[bn]) return; acc[bn].premultiply(_q.setFromAxisAngle(axis, ang)); };
  for (const k in u.fix) acc[k].premultiply(u.fix[k]);
  // per-arm parameters
  const arm = { L: { f: 0, i: 0, d: 0, e: 0.22, tw: 0 }, R: { f: 0, i: 0, d: 0, e: 0.22, tw: 0 } };
  for (const key in GEST) { const w = p[key]; if (!w) continue; const G = GEST[key];
    for (const sd of ['L', 'R']) { if (!G[sd]) continue; const a = arm[sd]; a.f += G[sd][0] * w; a.i += G[sd][1] * w; a.d += G[sd][2] * w; a.e += (G.e - 0.22) * w; a.tw += (G.tw || 0) * w; } }
  if (p.armL) { const a = arm.L; a.f += p.armL[0] || 0; a.i += p.armL[1] || 0; a.e += p.armL[2] || 0; }
  if (p.armR) { const a = arm.R; a.f += p.armR[0] || 0; a.i += p.armR[1] || 0; a.e += p.armR[2] || 0; }
  const wk = p.walkAmt ?? (p.walk !== undefined ? 1 : 0), ws = Math.sin(p.walk || 0), wc = Math.cos(p.walk || 0);
  const down = (p.armDown ?? u.armDown);
  for (const sd of ['L', 'R']) { const a = arm[sd], sg = sd === 'L' ? -1 : 1, n = sd === 'L' ? 'Left' : 'Right';
    R(n + 'ForeArm', X, a.tw * sg); // twist around the forearm (x) axis in T-pose
    R(n + 'ForeArm', Y, a.e * sg);
    R(n + 'Arm', Z, (down + a.d) * sg);
    R(n + 'Arm', X, -(a.f + (wk ? 0.3 * ws * wk * (sd === 'L' ? -1 : 1) : 0)));
    R(n + 'Arm', Y, a.i * sg); }
  if (B.RightFingers) { R('RightFingers', Z, (p.fistR ?? 0.25) * 1.15); R('LeftFingers', Z, -(p.fistL ?? 0.25) * 1.15); }
  const br = Math.sin(t * 1.6) * 0.012; R('Spine1', X, br); R('Spine2', X, br);
  if (wk) {
    R('LeftUpLeg', X, -0.42 * ws * wk); R('RightUpLeg', X, 0.42 * ws * wk);
    R('LeftLeg', X, 0.75 * Math.max(0, wc) * wk); R('RightLeg', X, 0.75 * Math.max(0, -wc) * wk);
    R('Spine', Y, 0.05 * ws * wk); }
  if (p.spineYaw) R('Spine1', Y, p.spineYaw);
  if (p.lean) R('Spine', X, p.lean);
  if (p.slump) { R('Spine1', X, p.slump * 0.14); R('Neck', X, p.slump * 0.12); }
  const hy = p.headYaw || 0, hp = p.headPitch || 0, hr = p.headRoll || 0;
  R('Neck', X, hp * 0.4); R('Neck', Y, hy * 0.45); R('Head', X, hp * 0.6); R('Head', Y, hy * 0.55); R('Head', Z, hr);
  for (const k in B) B[k].quaternion.copy(u.rest[k]).multiply(_q2.copy(u.RwI[k]).multiply(acc[k]).multiply(u.Rw[k]));
}

/* ---------- tiny IK: find arm params so the hand tip reaches a world target ---------- */
const _cache = new Map();
export function handTip(ch, side, out = new THREE.Vector3()) {
  const { B } = ch.userData; const n = side === 'L' ? 'Left' : 'Right';
  const mid = B[n + 'HandMiddle2'];
  if (mid) return mid.getWorldPosition(out);
  const h = B[n + 'Hand'].getWorldPosition(out), f = B[n + 'ForeArm'].getWorldPosition(_v);
  return h.add(h.clone().sub(f).normalize().multiplyScalar(0.09 * ch.scale.x));
}
export function solveArm(ch, side, target, base = {}, key = null) {
  if (key && _cache.has(key)) return _cache.get(key);
  const k = side === 'L' ? 'armL' : 'armR';
  let x = [1.0, 0.1, 0.3]; const lo = [-0.6, -1.0, 0.0], hi = [2.8, 1.6, 2.3];
  const tip = new THREE.Vector3();
  const err = (v) => { pose(ch, { ...base, [k]: v }, 0); ch.updateMatrixWorld(true); handTip(ch, side, tip); return tip.distanceTo(target) + 0.002 * v[2]; };
  let e = err(x);
  for (let step = 0.5; step > 0.004; step *= 0.6) {
    for (let it = 0; it < 6; it++) { let moved = false;
      for (let d = 0; d < 3; d++) for (const s of [-1, 1]) { const y = x.slice(); y[d] = Math.min(hi[d], Math.max(lo[d], y[d] + s * step)); const ey = err(y); if (ey < e) { e = ey; x = y; moved = true; } }
      if (!moved) break; } }
  const r = { v: x, err: e }; if (key) _cache.set(key, r); return r;
}
