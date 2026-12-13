// المصعد — الجزء الثاني (3D). Timeline synced to voice2.mp3
import * as THREE from 'three';
import * as W from './world.js';
import * as W2 from './world2.js';
import * as E from './engine.js';
import * as C from './chars.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const { V, clamp, lerp, ease, easeOut, rng } = W;
const { scene, camera, renderer, composer, grade, bloom } = E;
if (E.EXPORT) document.body.classList.add('export');
const seg = (t, a, b) => ease((t - a) / (b - a));
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

/* ================= timing ================= */
const LINES = [
  [0.14, 3.77, 'أغلبكم اخترتوا… بس واحد بس فيهم يطلّعك حي.'],
  [4.86, 8.58, 'لو فتحت الباب بيدك… بتلقى قدامك جدار إسمنت.'],
  [9.06, 12.03, 'وتحت رجولك… فراغ المصعد، تسع أدوار.'],
  [12.49, 16.24, 'ولو صرخت وطقيت الباب… الهزّة تفك آخر فرامل.'],
  [16.80, 18.92, 'والمصعد ينزل… وما يوقف.'],
  [19.40, 21.56, 'الصح إنك تبعد… وتخليه يشتغل.'],
  [21.98, 24.85, 'يفك اللوحة بالمفك… ويسحب ذراع حمرا.'],
  [25.25, 26.30, 'الفرامل اليدوية.'],
  [26.77, 30.84, 'المصعد يطلع شوي شوي… لين يوقف عند الدور الخامس.'],
  [31.18, 32.69, 'والباب… ينفتح.'],
  [33.36, 36.11, 'تطلع وتلتفت تبي تشكره…'],
  [36.46, 38.15, 'يشيل الكبوس، ويبتسم.'],
  [38.53, 40.71, 'وعلى صدره بطاقة: فني صيانة.'],
  [41.09, 44.27, 'يقول لك: كانت بتطيح فيك… الحمد لله على السلامة.'],
  [44.69, 46.12, 'وتطلع لشقتك على الدرج.'],
  [46.83, 49.65, 'الصبح، تنزل وتلقى فني صيانة عند المصعد.'],
  [50.07, 53.32, 'تقول له: الله يعطيكم العافية، زميلك أمس أنقذني.'],
  [53.67, 54.74, 'يطالعك ويقول…'],
  [55.12, 56.67, 'ما أحد من عندنا طلع أمس.'],
  [57.00, 59.21, 'والمصعد هذا… معطّل من أسبوع.'],
  [59.71, 61.92, 'طيب… مين اللي كان معك في المصعد؟'],
  [62.36, 64.27, ''],
];
const DURATION = 67.0, END_AT = 62.2;
const STICKERS = [
  [0.3, 3.9, 'الجزء الثاني', 'navy'],
  [6.95, 8.9, 'جدار إسمنت', 'navy', 470],
  [10.3, 12.2, 'فراغ ٩ أدوار', 'red', 470],
  [14.6, 16.4, 'الفرامل ✕', 'red', 470],
  [17.0, 18.9, 'سقوط!', 'red', 470],
  [19.6, 21.7, 'الصح ✓', 'green', 470],
  [25.3, 26.6, 'فرامل يدوية', 'navy', 470],
  [29.65, 31.0, 'الدور ٥', 'navy', 470],
  [39.9, 41.0, 'فني صيانة', 'navy'],
  [46.45, 47.7, 'اليوم التالي', 'navy'],
  [46.75, 47.7, '٨:٠٠ صباحًا', 'red', 450],
  [58.2, 59.5, 'معطّل من أسبوع', 'red'],
];
// which option is being shown: [from, to, index, verdict time, verdict]
const OPT = [
  [4.4, 12.4, 2, 11.3, false],
  [12.4, 19.25, 1, 18.15, false],
  [19.25, 31.0, 0, 19.55, true],
];
const OPTS = [['تبعد وتخليه يفتح اللوحة', '#7a4b22', '#c7843f'], ['تصارخ وتطق الباب', '#22355f', '#4d6fb8'], ['تفتح الباب بيدك وتطلع', '#1f6b3e', '#46b673']];

/* ================= setup ================= */
const out = document.getElementById('out'), ctx = out.getContext('2d');
const OW = 1080, OH = 1920;
E.sizeTo(E.RW, E.RH);
await document.fonts.load('900 40px Cairo'); await document.fonts.load('800 40px Cairo'); await document.fonts.load('700 40px Cairo');
await E.loadEnv(); await W.loadTextures(); await W2.loadTextures2(); W.buildMaterials(); W2.buildMaterials2();
const set = W.buildSet(); scene.add(set); const H = set.userData.H;
// classify cabin parts (before adding new groups)
const parts = { front: [], left: [], right: [] };
H.cabin.children.forEach(o => { if (!o.isMesh) return; const p = o.position;
  if (p.z > W.CAB.D / 2 - 0.01) parts.front.push(o); else if (p.x < -0.79 && p.z > -0.69) parts.left.push(o); else if (p.x > 0.79 && p.z > -0.69) parts.right.push(o); });
W2.buildPanelKit(H); parts.front.push(H.panelPivot, H.cavity);
const showParts = (k, v) => parts[k].forEach(o => o.visible = v);
const frameCar = W2.buildCarFrame(H.cabin); const FH = frameCar.userData.H;
const shaft = W2.buildShaft(); scene.add(shaft); const S = shaft.userData.H;
const stairs = W2.buildStairs(); scene.add(stairs);
const extScene = new THREE.Scene(); const ext = W.buildExterior(); extScene.add(ext); const X = ext.userData.H;
extScene.background = W2.skyTex(); extScene.environment = E.envStudio; extScene.environmentIntensity = 0.9;
extScene.add(new THREE.HemisphereLight(0xcfe2ff, 0x6b5a48, 1.4));
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.position.set(-25, 40, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 30, bottom: -5 }); extScene.add(sun);
X.bmat.emissiveIntensity = 0; X.entLight.intensity = 0; X.lamps.forEach(L => L.intensity = 0); X.hl.material.opacity = 0;
extScene.traverse(o => { if (o.isMesh && o.material && o.material.emissive && o.material.emissiveIntensity > 1) o.material.emissiveIntensity = 0.15; });
scene.environment = E.envStudio; scene.environmentIntensity = 0.9; scene.background = new THREE.Color(0x030303);
const MD = await C.loadModels();
const petGl = await new GLTFLoader().loadAsync('models/pete.glb');
const hero = C.makeHero(MD.clark), str = C.makeStranger(MD.sty), tech = W2.makeTech(petGl);
scene.add(hero, str, tech); C.fixAttachments(hero); C.fixAttachments(str);
const U = { hero: hero.userData, str: str.userData, tech: tech.userData };
// badge on the stranger's chest
const badge = W2.buildBadge(); U.str.B.Spine2.add(badge); badge.position.set(0.085, 0.02, 0.165); badge.rotation.x = -0.12; badge.visible = false;
// lobby props (morning)
const LZ = W.CAB.D / 2 + 0.135;
const board = W2.buildSignBoard(); board.position.set(0.85, 0, LZ + 0.75); board.rotation.y = -0.5; H.lobby.add(board);
const toolbox = W2.buildToolbox(); toolbox.position.set(-0.85, 0, LZ + 0.45); toolbox.rotation.y = 0.3; H.lobby.add(toolbox);
const paper = W2.buildPaperSign(); H.ldoors[1].add(paper); paper.position.set(-0.08, 0.35, 0.017);
const dayFill = new THREE.HemisphereLight(0xeaf2ff, 0x8a7a66, 0); H.lobby.add(dayFill);
const dayKey = new THREE.DirectionalLight(0xfff4e6, 0); dayKey.position.set(-2, 3, 5); dayKey.target.position.set(0, 1, 1); H.lobby.add(dayKey, dayKey.target);

// stranger reveal: blend the baked darkening back to the texture
const dkMeshes = []; U.str.model.traverse(m => { if (m.isSkinnedMesh && m.geometry.attributes.dk) { const a = m.geometry.attributes.dk; const o = Float32Array.from(a.array), r = Float32Array.from(a.array);
  for (let i = 0; i < a.count; i++) { const c = o[i * 3 + 2], aa = o[i * 3];
    if (Math.abs(c - 0.18) < 1e-3 || Math.abs(c - 0.4) < 1e-3) { r[i * 3] = Math.abs(c - 0.4) < 1e-3 ? 0.15 : 0; r[i * 3 + 1] = 0.2; r[i * 3 + 2] = 1; }
    else if (Math.abs(aa - 0.3) < 1e-3) { r[i * 3] = 0; r[i * 3 + 2] = 1; } }
  dkMeshes.push({ a, o, r }); } });
let revK = -1;
function setReveal(k) { k = Math.round(clamp(k) * 40) / 40; if (k === revK) return; revK = k;
  for (const { a, o, r } of dkMeshes) { for (let i = 0; i < o.length; i++) a.array[i] = o[i] + (r[i] - o[i]) * k; a.needsUpdate = true; }
  const h = U.str.hood; h.rotation.x = -1.7 * ease(k); h.position.set(0, -0.06 * ease(k), -0.1 * ease(k)); h.visible = k < 0.97; }

// screwdriver + phone props (as in part 1)
const phoneW = U.hero.phone, screwW = U.str.screw; scene.add(phoneW, screwW); U.str.screwInner.position.set(0, -0.04, 0);
// sparks
const spN = 160, spG = new THREE.BufferGeometry(); const spP = new Float32Array(spN * 3); spG.setAttribute('position', new THREE.BufferAttribute(spP, 3));
const sparks = new THREE.Points(spG, new THREE.PointsMaterial({ color: 0xffb040, size: 0.012, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sparks.frustumCulled = false; scene.add(sparks);
const spR = (() => { const r = rng(71), a = []; for (let i = 0; i < spN; i++) a.push([r() * 2 - 1, r(), r() * 2 - 1, r()]); return a; })();
const spLight = new THREE.PointLight(0xff9a30, 0, 2.5, 2); scene.add(spLight);
function setSparks(t, origin, amt, life = 0.45, dirx = 0) {
  sparks.visible = amt > 0; spLight.intensity = 0; if (!amt) return;
  for (let i = 0; i < spN; i++) { const [a, b, c, ph] = spR[i]; const tt = ((t * 1.0 + ph * life) % life);
    const vx = a * 1.4 + dirx, vy = 0.6 + b * 1.5, vz = c * 1.4;
    spP[i * 3] = origin.x + vx * tt; spP[i * 3 + 1] = origin.y + vy * tt - 4.9 * tt * tt; spP[i * 3 + 2] = origin.z + vz * tt; }
  spG.attributes.position.needsUpdate = true; sparks.material.opacity = amt; spLight.position.copy(origin); spLight.intensity = 2.5 * amt * (0.7 + 0.3 * Math.sin(t * 80)); }
// dust
const dustN = 260, dustG = new THREE.BufferGeometry(); const dustP = new Float32Array(dustN * 3); dustG.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ color: 0xffb0a0, size: 0.008, transparent: true, opacity: 0.8, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
const dustR = (() => { const r = rng(33), a = []; for (let i = 0; i < dustN; i++) a.push([r() * 1.5 - 0.75, r() * 1.3 - 0.6, 0.3 + r() * 0.8, r() * 3, r()]); return a; })();
function setDust(t, t0, amt) { dust.visible = amt > 0; if (!amt) return; dust.material.opacity = 0.8 * amt;
  for (let i = 0; i < dustN; i++) { const [x, z, sp, ph] = dustR[i]; const y = 2.28 - (((t - t0) * sp + ph) % 2.3); dustP[i * 3] = x + Math.sin(t * 1.3 + ph * 4) * 0.03; dustP[i * 3 + 1] = y; dustP[i * 3 + 2] = z; }
  dustG.attributes.position.needsUpdate = true; }
const redFill = new THREE.PointLight(0xff3020, 0, 3, 2); redFill.position.set(0.3, 1.6, 0.5); H.cabin.add(redFill);
const redRim = new THREE.PointLight(0xff4a30, 0, 2.2, 2); redRim.position.set(0.25, 2.1, -0.62); H.cabin.add(redRim);
const faceKey = new THREE.PointLight(0xff5a40, 0, 1.2, 2); scene.add(faceKey);
const lobbySpill = new THREE.SpotLight(0xffe2bd, 0, 4, 0.7, 0.8, 1.4); lobbySpill.position.set(0, 1.9, 2.4); lobbySpill.target.position.set(0, 1.0, -0.2); scene.add(lobbySpill, lobbySpill.target);
const fog = new THREE.FogExp2(0x050302, 0.09);
const camFill = new THREE.PointLight(0xffd2a8, 0, 2.2, 1.6); scene.add(camFill);

/* ================= helpers ================= */
const _tv = new THREE.Vector3(), _hv = new THREE.Vector3();
function cam(p, look, fov, t = 0, hand = 0.006, roll = 0) {
  const n1 = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.4, n2 = Math.cos(t * 0.7 + 2) * 0.6 + Math.sin(t * 1.9) * 0.4;
  camera.position.set(p[0] + n1 * hand, p[1] + n2 * hand, p[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(look[0] + n2 * hand * 0.5, look[1] + n1 * hand * 0.5, look[2]); camera.fov = fov; camera.updateProjectionMatrix();
}
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function camShake(t, amt, f = 1) { if (!amt) return; const a = Math.sin(t * 61 * f) * amt + Math.sin(t * 23) * amt * 0.5, b = Math.cos(t * 47 * f) * amt; camera.position.x += a; camera.position.y += b; camera.rotation.z += a * 2; }
function place(ch, x, z, ry, p = {}, t = 0, y = 0) { ch.position.set(x, y, z); ch.rotation.set(0, ry, 0); ch.visible = true; ch.userData.lastP = p; C.pose(ch, p, t); }
function reach(ch, side, target, w, base = {}, t = 0, key = '') {
  if (w <= 0) { C.pose(ch, base, t); ch.userData.lastP = base; return; }
  ch.updateMatrixWorld(true);
  const k = key || [ch.position.x, ch.position.y, ch.position.z, ch.rotation.y, target.x, target.y, target.z, side].map(v => typeof v === 'number' ? v.toFixed(3) : v).join(',');
  const sol = C.solveArm(ch, side, target, base, k).v;
  ch.userData.lastP = { ...base, [side === 'L' ? 'armL' : 'armR']: sol.map(v => v * w) }; C.pose(ch, ch.userData.lastP, t);
}
const walkTo = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const head = (ch, o = new THREE.Vector3()) => ch.userData.B.Head.getWorldPosition(o);
const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
const heroDefault = [0.24, 0.1, -0.05], strDefault = [-0.4, -0.36, 0.12];
const heroCorner = [0.42, -0.4, -0.35], strPanel = [-0.36, 0.36, -0.55];
const strIdle = { screwR: 1, fistR: 1, headPitch: 0.12 };

let lastDisp = '';
function setDisplay(f, arrow) { const k = f + ':' + arrow; if (k !== lastDisp) { lastDisp = k; H.dispTex.userData.draw(f, arrow); } }
let lastL = '';
function setLDisplay(f) { if (f !== lastL) { lastL = f; H.lDispTex.userData.draw(f, 0); } }

/* lighting modes for the cabin */
function cabinLights(t, mode) { // mode: 'red' | 'on' | 'flicker'
  let on = mode === 'on' ? 1 : 0, red = mode === 'red' ? 0.92 + 0.08 * Math.sin(t * 9) : 0;
  if (mode === 'flicker') { const f = Math.sin(t * 53) + Math.sin(t * 21.7); on = f > 0.6 ? 0.8 : 0; red = 0.9; }
  H.led.material = on > 0.5 ? W.M.led : W.M.ledOff; W.M.led.emissiveIntensity = 1.3;
  H.cabArea.intensity = 7 * on; H.cabLight.intensity = 2.3 * on; H.cabFill.intensity = 0.7 * on;
  H.emLamp.material.emissiveIntensity = 5 * red; H.emLight.intensity = 4.0 * red; redFill.intensity = 1.1 * red; redRim.intensity = 1.0 * red;
  scene.environmentIntensity = 0.9 * on + 0.05;
  grade.uniforms.red.value = 0.25 * red;
  return { on, red };
}

/* ================= shots ================= */
let curScene = scene;
function useScene(s) { curScene = s; E.renderPass.scene = s; }
// set: 'lobby' | 'shaft' | 'none' | 'stairs'
function common(t, o = {}) {
  useScene(scene); scene.fog = null; scene.background.setHex(0x030303);
  const setm = o.set || 'none';
  H.lobby.visible = setm === 'lobby'; shaft.visible = setm === 'shaft'; stairs.visible = setm === 'stairs'; H.cabin.visible = setm !== 'stairs'; frameCar.visible = setm === 'shaft';
  shaft.position.y = o.shaftY || 0;
  showParts('front', true); showParts('left', true); showParts('right', true);
  hero.visible = str.visible = true; tech.visible = false; badge.visible = false;
  U.hero.phoneInner.visible = false; U.str.screwInner.visible = false; U.str.eyeM.opacity = 0; U.str.screwInner.position.set(0, -0.04, 0);
  faceKey.intensity = 0; dust.visible = false; sparks.visible = false; spLight.intensity = 0; lobbySpill.intensity = 0; bloom.strength = 0.25; grade.uniforms.vig.value = 0.34;
  H.setDoors(o.doors || 0); H.setLDoors(o.ldoors ?? o.doors ?? 0);
  H.setPanel(o.panel || 0, o.lever || 0);
  setDisplay(o.disp ?? '', o.arrow || 0); setLDisplay(o.ldisp ?? '5');
  for (const L of H.lobbyLights) L.intensity = o.lobbyI ?? 14;
  dayFill.intensity = 0; dayKey.intensity = 0; board.visible = toolbox.visible = paper.visible = !!o.morning;
  W.M.btnRed.emissiveIntensity = 0.15;
  setReveal(o.reveal || 0);
  return cabinLights(t, o.light || 'red');
}
function softCab() { H.cabFill.intensity = 0; H.cabLight.intensity = 0.7; H.cabArea.intensity = 2.5; }
function cheat(sides = ['front']) { for (const s of sides) showParts(s, false); H.lobby.visible = false; }
function strEyes(t, a = 0) { U.str.eyeM.opacity = t > a ? 0.85 * clamp((t - a) / 0.3) * (0.85 + 0.15 * Math.sin(t * 3)) : 0; }
const screwOn = () => { U.str.screwInner.visible = true; };
function holdProps(t) {
  if (U.str.screwInner.visible && !U.str.manualScrew) { str.updateMatrixWorld(true); const hb = U.str.B.RightHand.getWorldPosition(new THREE.Vector3()), fb = U.str.B.RightForeArm.getWorldPosition(new THREE.Vector3()); screwW.position.copy(hb).addScaledVector(hb.clone().sub(fb).normalize(), 0.05); screwW.position.y -= 0.025; screwW.lookAt(str.localToWorld(V(0.25, 1.55, 1.4))); }
}
const doorHands = (o) => [V(-(0.02 + o * 0.43), 1.22, 0.75), V(0.02 + o * 0.43, 1.22, 0.75)];

const SHOTS = [
  { a: 0, f(t, l) { // recap: the three choices over the frozen red cabin
    common(t); cheat(['front']);
    place(hero, ...heroDefault, { spineYaw: -0.4, headYaw: -0.9 }, t); hero.rotation.y = -0.45;
    place(str, -0.2, -0.12, 0.75, strIdle, t); strEyes(t); screwOn();
    const a = 0.25 - (l + 10.6) * 0.035; cam([Math.sin(a) * 2.3, 1.75, Math.cos(a) * 2.3], [0.0, 1.2, -0.1], 42, t);
  } },
  { a: 4.4, f(t, l) { // option 3: pry the doors open with your hands
    const o = seg(t, 4.95, 6.5) * 0.62;
    common(t, { set: 'shaft', doors: o });
    place(str, ...strDefault, strIdle, t); strEyes(t); screwOn();
    const base = { headPitch: 0.05, slump: 0.15 }; place(hero, -0.08, 0.26, 0, base, t);
    const [hl, hr] = doorHands(Math.max(0.02, o)); const w = seg(t, 4.5, 4.9);
    reach(hero, 'L', hl, w, base, t); reach(hero, 'R', hr, w, hero.userData.lastP, t);
    if (t < 5.9) cam(L3([0.55, 1.5, 0.12], [0.52, 1.48, 0.18], l / 1.5), [-0.12, 1.3, 0.78], 46, t);
    else cam(L3([0.38, 1.95, -0.25], [0.36, 1.92, -0.18], (t - 5.9) / 0.9), [0.0, 1.15, 0.9], 44, t, 0.004);
    camShake(t, o > 0 && o < 0.6 ? 0.003 : 0, 1.6);
  } },
  { a: 6.8, f(t, l) { // concrete wall in front of you
    common(t, { set: 'shaft', doors: 0.62 });
    place(str, ...strDefault, strIdle, t); strEyes(t); screwOn();
    const base = { headPitch: t < 7.9 ? -0.05 : 0.45 * seg(t, 8.2, 8.7), slump: 0.15 };
    place(hero, -0.08, 0.26, 0, base, t);
    const [hl, hr] = doorHands(0.62); reach(hero, 'L', hl, 1 - seg(t, 7.9, 8.3) * 0.6, base, t); reach(hero, 'R', hr, 1 - seg(t, 7.9, 8.3) * 0.6, hero.userData.lastP, t);
    if (t < 7.9) { const k = l / 1.1; cam(L3([0.2, 1.88, -0.22], [0.18, 1.85, -0.12], ease(k)), [0.02, 1.5, 0.9], 44, t); }
    else { const hp = head(hero, _hv); cam(L3([-0.55, 1.5, 0.52], [-0.52, 1.52, 0.5], (t - 7.9) / 1.1), [hp.x + 0.15, hp.y - 0.05, hp.z + 0.15], 44, t, 0.002);
      faceKey.position.set(-0.2, 1.8, 0.65); faceKey.intensity = 0.5; }
  } },
  { a: 8.95, f(t, l) { // ...and under your feet: the shaft
    common(t, { set: 'shaft', doors: 0.62 });
    place(str, ...strDefault, strIdle, t); strEyes(t); screwOn();
    place(hero, 0.0, 0.26, 0, { headPitch: 0.6, slump: 0.3 }, t);
    scene.fog = fog;
    if (t < 10.2) { const k = l / 1.25; cam(L3([0.08, 0.55, 0.62], [0.06, 0.4, 0.7], ease(k)), [0.06, -3, 0.83], 62, t, 0.003); }
    else { const k = (t - 10.2) / 2.2; cam(L3([1.06, -0.25, 0.62], [1.05, -1.0, 0.6], ease(k)), [0.35, -26, 0.3], 58, t, 0.004, 0.0); }
  } },
  { a: 12.4, f(t, l) { // option 2: scream and bang the doors
    common(t, { set: 'none' });
    place(str, ...strDefault, strIdle, t); strEyes(t); screwOn();
    const KN = [12.72, 13.08, 13.44, 13.8, 14.12]; let hit = 0, side = 'R', w = 0;
    for (let i = 0; i < KN.length; i++) { const d = t - KN[i]; if (d > -0.18 && d < 0.18) { w = d < 0 ? ease((d + 0.18) / 0.18) : 1 - ease(d / 0.18) * 0.7; side = i % 2 ? 'L' : 'R'; } if (d > 0 && d < 0.12) hit = 1 - d / 0.12; }
    const base = { headPitch: -0.1, slump: 0.1, lean: 0.08 }; place(hero, 0.0, 0.4, 0, base, t);
    if (t < 14.3 && w > 0) reach(hero, side, V(side === 'R' ? -0.1 : 0.1, 1.42, 0.77), w, base, t);
    if (t < 13.5) cam(L3([0.62, 1.48, 0.15], [0.6, 1.5, 0.2], l / 1.1), [0.0, 1.4, 0.7], 44, t);
    else { cheat(['front']); const hp = head(hero, _hv); cam([0.18, 1.62, 0.83], [hp.x, hp.y, hp.z], 40, t, 0.004); faceKey.position.set(0.2, 1.9, 0.6); faceKey.intensity = 0.7; }
    camShake(t, 0.002 + hit * 0.012, 1.3);
  } },
  { a: 14.3, f(t, l) { // the jolt releases the last brake
    common(t, { set: 'shaft', shaftY: 0.0 });
    const rel = seg(t, 15.45, 15.6); const vib = t < 15.45 ? Math.sin(t * 90) * 0.003 * seg(t, 14.4, 14.8) : 0;
    const drop = -seg(t, 15.5, 16.2) * 0.06; common(t, { set: 'shaft', shaftY: -drop });
    for (const b of FH.brakes) { b.children.forEach((j, i) => { if (i) { j.position.x = b.userData.sx * (0.04 + rel * 0.05) + vib; } }); b.position.y = -0.02 + vib; }
    hero.visible = str.visible = false;
    const bp = wpos(FH.brakes[1]);
    setSparks(t, V(bp.x, bp.y + 0.05, bp.z), t > 15.4 && t < 16.3 ? clamp((16.3 - t) / 0.4) : (t > 14.6 && t < 15.45 ? 0.35 : 0), 0.4, -0.6);
    scene.fog = fog; fog.density = 0.06;
    const k = l / 2.3; cam(L3([0.97, 0.55, 0.6], [0.97, 0.48, 0.52], ease(k)), [bp.x, bp.y + 0.05, bp.z], 42, t, 0.003);
    camShake(t, 0.002 + (t > 15.45 && t < 15.9 ? 0.02 : 0), 1.4);
  } },
  { a: 16.6, f(t, l) { // the car drops… and does not stop
    if (t < 17.85) {
      const n = ['6', '5', '4', '3', '2', '1'][Math.min(5, Math.floor((t - 16.6) / 0.22))];
      common(t, { light: 'flicker', disp: n, arrow: -1 }); cheat(['front']);
      const fl = seg(t, 16.65, 16.9);
      place(hero, ...heroDefault, { slump: -0.3 * fl, headPitch: -0.5 * fl, handsUp: 0.6 * fl }, t, 0.04 * fl);
      place(str, ...strDefault, { slump: -0.2 * fl, screwR: 1, fistR: 1, headPitch: -0.2 }, t, 0.03 * fl); strEyes(t); screwOn();
      cam(L3([0.3, 1.38, 2.05], [0.3, 1.3, 1.9], l / 1.25), [-0.05, 1.4, -0.2], 44, t);
      camShake(t, 0.012, 1.8); setDust(t, 16.6, 1);
    } else {
      const tt = t - 17.85, fall = 0.5 * 11 * tt * tt + 1.2 * tt;
      common(t, { set: 'shaft', shaftY: fall, light: 'red' }); hero.visible = str.visible = false;
      scene.fog = fog; fog.density = 0.07;
      const sy = fall; cam([0.35, 5.2 + sy, 0.25], [0.0, -6 + sy, 0.0], 55, t, 0.002);
      for (const b of FH.brakes) setSparks(t, wpos(b).add(V(0, 0.1, 0)), 1, 0.25, 0);
    }
  } },
  { a: 19.25, f(t, l) { // option 1: step back and let him work
    common(t); cheat(['front']);
    const hk = seg(t, 19.6, 20.6), sk = seg(t, 20.0, 21.4);
    const [hx, hz] = walkTo([heroDefault[0], heroDefault[1]], [heroCorner[0], heroCorner[1]], hk);
    place(hero, hx, hz, lerp(-0.45, heroCorner[2], hk), hk > 0 && hk < 1 ? { walk: -t * 7, walkAmt: 0.6, headYaw: -0.6 } : { headYaw: -0.6 + 0.3 * hk, guardL: 0.2 }, t);
    const [sx, sz] = walkTo([-0.2, -0.12], [strPanel[0], strPanel[1]], sk);
    place(str, sx, sz, lerp(0.75, strPanel[2], sk), sk > 0 && sk < 1 ? { walk: t * 7, walkAmt: 0.7, ...strIdle } : strIdle, t); strEyes(t); screwOn();
    const k = l / 2.6; cam(L3([0.55, 1.62, 2.1], [0.45, 1.6, 1.85], ease(k)), [-0.05, 1.25, -0.05], 42, t);
  } },
  { a: 21.8, f(t, l) { // unscrews the panel
    const pan = seg(t, 23.1, 23.6);
    common(t, { panel: pan });
    place(hero, ...heroCorner, { headYaw: -0.3 }, t);
    const RM = [22.3, 22.55, 22.8, 23.02];
    H.screws.forEach((s, i) => { const d = t - RM[i]; s.visible = d < 0.08; s.rotation.z = d > -0.25 ? (d + 0.25) * 30 : 0; s.position.z = 0.008 + clamp(d / 0.08) * 0.01; });
    const cur = RM.findIndex(x => t < x + 0.08); const si = cur < 0 ? 3 : cur;
    const sp = wpos(H.screws[si]); const dir = V(0.15, 0.05, -1).normalize();
    const work = t < 23.1; U.str.manualScrew = work; screwOn();
    place(str, ...strPanel, strIdle, t);
    if (work) { U.str.screwInner.position.set(0, 0, 0); screwW.position.copy(sp).addScaledVector(dir, 0.205); screwW.lookAt(sp); screwW.rotateZ(t * 25);
      reach(str, 'R', screwW.position.clone().addScaledVector(dir, 0.0), 1, { headPitch: 0.25, screwR: 0, fistR: 1 }, t); }
    else { const pk = seg(t, 23.1, 23.5); reach(str, 'L', V(lerp(-0.62, -0.5, pk), 1.12, lerp(0.68, 0.55, pk)), 1, { ...strIdle, headPitch: 0.2 }, t); }
    hero.visible = false;
    const pc = wpos(H.panel);
    if (t < 23.1) { const fc = L3(pc.toArray(), [-0.625, 1.12, 0.6], 0.0); const cy = lerp(1.38, 0.86, seg(t, 22.62, 22.75)); cam([-0.77, cy - 0.12, 0.38], [-0.64, cy, 0.69], 50, t, 0.002); showParts('left', false); }
    else cam([-0.3, 1.2, 0.3], [-0.6, 1.1, 0.68], 42, t, 0.003);
  } },
  { a: 23.6, f(t, l) { // pulls a red lever
    const lv = seg(t, 24.05, 24.55);
    common(t, { panel: 1, lever: lv }); place(hero, ...heroCorner, {}, t); hero.visible = false;
    place(str, ...strPanel, strIdle, t); screwOn(); U.str.manualScrew = false;
    const kp = wpos(H.knob); const w = seg(t, 23.65, 24.0);
    reach(str, 'L', kp, w, { ...strIdle, headPitch: 0.3 }, t, '');
    faceKey.color.setHex(0xff5a40); faceKey.position.copy(kp).add(V(0.15, 0.2, -0.25)); faceKey.intensity = 0.5;
    cam(L3([-0.38, 1.18, 0.38], [-0.4, 1.16, 0.42], l / 1.5), [-0.62, 1.02, 0.68], 34, t, 0.002);
    camShake(t, t > 24.5 && t < 24.8 ? 0.006 : 0);
  } },
  { a: 25.1, f(t, l) { // the hand brake: label + jaws clamp the rail
    if (t < 25.7) {
      common(t, { panel: 1, lever: 1 }); place(hero, ...heroCorner, {}, t); hero.visible = false;
      place(str, ...strPanel, strIdle, t); str.visible = false;
      const lp = wpos(H.leverLabel); cam(L3([lp.x + 0.14, lp.y + 0.08, lp.z - 0.36], [lp.x + 0.12, lp.y + 0.07, lp.z - 0.32], l / 0.6), [lp.x, lp.y + 0.04, lp.z], 32, t, 0.0015);
    } else {
      common(t, { set: 'shaft' }); hero.visible = str.visible = false;
      const cl = seg(t, 25.75, 25.9);
      for (const b of FH.brakes) b.children.forEach((j, i) => { if (i) j.position.x = b.userData.sx * (0.09 - cl * 0.05); });
      const bp = wpos(FH.brakes[1]); setSparks(t, V(bp.x, bp.y + 0.05, bp.z), t > 25.8 && t < 26.4 ? clamp((26.4 - t) / 0.4) : 0, 0.35, -0.5);
      scene.fog = fog; fog.density = 0.06;
      cam([0.97, 0.5, 0.55], [bp.x, bp.y + 0.05, bp.z], 42, t, 0.002); camShake(t, t > 25.8 && t < 26.1 ? 0.025 : 0.001, 1.5);
    }
  } },
  { a: 26.6, f(t, l) { // creeping down to floor 5
    const mv = seg(t, 26.75, 30.5), sy = 1.5 * mv;
    const disp = t < 29.6 ? '6' : '5', arrow = t < 30.5 ? -1 : 0;
    if (t < 27.9) { // shaft: the car slides past a landing
      common(t, { set: 'shaft', shaftY: sy, panel: 1, lever: 1, disp, arrow }); hero.visible = str.visible = false; scene.fog = fog; fog.density = 0.07;
      const k = (t - 26.6) / 1.3; cam(L3([1.05, -1.3 + sy, 0.55], [1.05, -1.35 + sy, 0.55], k), [0.3, 0.4, 0.2], 58, t, 0.002);
    } else if (t < 29.0) { // faces look up
      common(t, { panel: 1, lever: 1, disp, arrow }); cheat(['front']);
      place(hero, ...heroCorner, { headPitch: -0.35, headYaw: -0.2 }, t); place(str, ...strPanel, { ...strIdle, headPitch: -0.3 }, t); strEyes(t); screwOn();
      cam(L3([0.2, 1.5, 1.9], [0.18, 1.52, 1.75], (t - 27.9) / 1.1), [0.0, 1.45, -0.1], 40, t);
      camShake(t, 0.0015, 1.2);
    } else { // the display: 6 → 5
      common(t, { panel: 0, disp, arrow }); place(hero, ...heroCorner, {}, t); place(str, ...strPanel, strIdle, t); hero.visible = str.visible = false;
      const dp = wpos(H.dispTex ? H.panel : H.panel); dp.y += 0.24;
      cam(L3([dp.x + 0.05, dp.y - 0.02, dp.z - 0.34], [dp.x + 0.03, dp.y - 0.01, dp.z - 0.27], (t - 29) / 2), [dp.x, dp.y, dp.z], 30, t, 0.0015);
    }
  } },
  { a: 31.0, f(t, l) { // the door opens: warm light floods in
    const o = seg(t, 31.55, 32.5), on = t > 31.95 ? (t < 32.3 ? (Math.sin(t * 70) > 0 ? 1 : 0) : 1) : 0;
    common(t, { set: 'lobby', doors: o, light: on ? 'on' : 'red', disp: '5', panel: 0 });
    if (on) { grade.uniforms.red.value = 0; softCab(); }
    place(hero, ...heroCorner, { headPitch: 0.05, headYaw: 0.2 }, t); place(str, ...strPanel, strIdle, t); screwOn(); strEyes(t); U.str.eyeM.opacity *= 1 - o;
    lobbySpill.intensity = 1.5 * o;
    const k = l / 2.0; cam(L3([0.15, 1.55, 3.0], [0.12, 1.55, 2.7], ease(k)), [0.0, 1.25, 0.0], 44, t);
  } },
  { a: 33.0, f(t, l) { // you walk out and turn to thank him
    common(t, { set: 'lobby', doors: 1, light: 'on', disp: '5' }); grade.uniforms.red.value = 0; softCab();
    const wk = seg(t, 33.15, 34.7), tn = seg(t, 34.6, 35.4);
    const [x, z] = walkTo([0.35, -0.2], [0.55, 2.0], wk);
    place(hero, x, z, lerp(0.1, Math.PI + 0.25, tn), wk > 0 && wk < 1 ? { walk: t * 8.2 } : { headYaw: 0.1 }, t);
    const sk = seg(t, 33.6, 35.0); const [sx, sz] = walkTo([strPanel[0], strPanel[1]], [-0.05, 0.42], sk);
    place(str, sx, sz, lerp(strPanel[2], 0.15, sk), sk > 0 && sk < 1 ? { walk: t * 7, walkAmt: 0.6, ...strIdle } : strIdle, t); screwOn();
    const k = l / 3.2; cam(L3([-1.45, 1.5, 3.7], [-1.25, 1.48, 3.45], ease(k)), [0.15, 1.15, 1.0], 44, t);
  } },
  { a: 36.3, f(t, l) { // he pulls back the hood… and smiles
    const hk = seg(t, 36.85, 37.45);
    common(t, { set: 'lobby', doors: 1, light: 'on', disp: '5', reveal: hk }); grade.uniforms.red.value = 0; softCab();
    place(hero, 0.55, 2.0, Math.PI + 0.25, {}, t); hero.visible = false;
    const base = { headPitch: 0.1 - 0.15 * seg(t, 37.5, 38.0), headRoll: 0.06 * seg(t, 37.5, 38.0), headYaw: 0.05 };
    place(str, -0.05, 0.42, 0.15, base, t);
    const up = seg(t, 36.4, 36.85) - seg(t, 37.35, 37.8);
    if (up > 0) { str.updateMatrixWorld(true); const hp = head(str, _hv).clone(); const fw = V(Math.sin(0.15), 0, Math.cos(0.15));
      const tl = hp.clone().add(V(0.1, 0.12, 0)).addScaledVector(fw, -0.02 - 0.1 * hk), tr = hp.clone().add(V(-0.1, 0.12, 0)).addScaledVector(fw, -0.02 - 0.1 * hk);
      reach(str, 'L', tl, up, base, t, 'hl' + hk.toFixed(2)); reach(str, 'R', tr, up, str.userData.lastP, t, 'hr' + hk.toFixed(2)); }
    lobbySpill.intensity = 1.2;
    const hp = head(str, _hv); const k = l / 2.0;
    cam(L3([0.08, 1.66, 1.45], [0.07, 1.66, 1.3], ease(k)), [hp.x, hp.y + 0.02, hp.z], 32, t, 0.002);
  } },
  { a: 38.3, f(t, l) { // the badge: maintenance technician
    common(t, { set: 'lobby', doors: 1, light: 'on', disp: '5', reveal: 1 }); grade.uniforms.red.value = 0; softCab(); badge.visible = true;
    place(hero, 0.55, 2.0, Math.PI + 0.25, {}, t); hero.visible = false;
    place(str, -0.05, 0.42, 0.15, { headPitch: -0.05 }, t); lobbySpill.intensity = 1.2;
    str.updateMatrixWorld(true); const bp = wpos(badge); const k = l / 2.6;
    const hp = head(str, _hv);
    if (t < 39.2) cam(L3([0.1, 1.55, 1.35], [0.08, 1.5, 1.15], ease(k * 2.6 / 0.9)), L3([hp.x, hp.y, hp.z], [bp.x, bp.y, bp.z], seg(t, 38.4, 39.1)), 32, t, 0.002);
    else cam(L3([bp.x + 0.03, bp.y + 0.02, bp.z + 0.36], [bp.x + 0.02, bp.y + 0.01, bp.z + 0.28], (t - 39.2) / 1.7), [bp.x, bp.y, bp.z], 30, t, 0.0015);
  } },
  { a: 40.9, f(t, l) { // "it was about to drop on you… thank God you're safe"
    common(t, { set: 'lobby', doors: 1, light: 'on', disp: '5', reveal: 1 }); grade.uniforms.red.value = 0; softCab(); badge.visible = true;
    place(hero, 0.45, 1.75, Math.PI + 0.3, { headPitch: 0.05 }, t);
    const nod = t > 41.9 ? Math.sin((t - 41.9) * 6) * 0.06 * clamp((44.2 - t) / 0.3) : 0;
    place(str, -0.05, 0.42, 0.2, { headPitch: 0.05 + nod, headYaw: 0.1, headRoll: 0.04, armR: [0.25, 0.2, 0.6 * seg(t, 43.3, 43.7)] }, t);
    lobbySpill.intensity = 1.2;
    const hp = head(hero, _hv); const sp = head(str, new THREE.Vector3()); const k = l / 3.6;
    cam(L3([hp.x + 0.28, hp.y + 0.02, hp.z + 0.42], [hp.x + 0.24, hp.y + 0.02, hp.z + 0.3], ease(k)), [sp.x, sp.y - 0.05, sp.z], 36, t);
  } },
  { a: 44.5, f(t, l) { // you take the stairs home
    common(t, { set: 'stairs' }); grade.uniforms.red.value = 0; str.visible = false;
    const k = seg(t, 44.5, 46.35) * 0.92; const z = lerp(-0.4, 2.6, k); const y = clamp(z / W2.ST.RUN, 0, W2.ST.N) * W2.ST.RISE;
    place(hero, W2.ST.X - 0.1, z, 0, { walk: t * 7.5, walkAmt: 1, lean: 0.12 }, t, Math.max(0, y - 0.02));
    cam(L3([W2.ST.X + 0.35, 0.55, -1.7], [W2.ST.X + 0.3, 0.8, -1.4], l / 1.9), [W2.ST.X - 0.05, 1.6, 2.4], 46, t, 0.004);
  } },
  { a: 46.3, f(t, l) { // next morning: the building in daylight
    useScene(extScene); hero.visible = false;
    const k = l / 1.4; cam(L3([5, 1.6, 40], [5, 2.0, 37], ease(k)), L3([0, 10, 0], [0, 8, 0], ease(k)), 44, t, 0.01);
  } },
  { a: 47.7, f(t, l) { // the real technician at the lift
    common(t, { set: 'lobby', doors: 0, light: 'on', morning: true, ldisp: '', lobbyI: 18 }); cheat([]); H.lobby.visible = true; grade.uniforms.red.value = 0;
    dayFill.intensity = 0.9; dayKey.intensity = 1.1; str.visible = false;
    place(tech, -0.3, LZ + 0.42, Math.PI, { headPitch: 0.15 }, t);
    const tw = Math.sin(t * 7) * 0.04; reach(tech, 'R', V(-0.2 + tw, 1.15, LZ + 0.02), 1, { headPitch: 0.2 }, t, 'tw' + tw.toFixed(3));
    const wk = seg(t, 47.75, 49.8); const [x, z] = walkTo([1.15, 3.9], [0.75, 1.95], wk);
    place(hero, x, z, lerp(Math.PI + 0.2, -2.2, seg(t, 49.3, 49.9)), wk > 0 && wk < 1 ? { walk: t * 8.2 } : {}, t);
    const k = l / 2.3; cam(L3([1.45, 1.75, 5.0], [1.3, 1.7, 4.6], ease(k)), [-0.1, 1.15, 1.2], 46, t, 0.004);
  } },
  { a: 50.0, f(t, l) { // "God give you strength… your colleague saved me yesterday"
    common(t, { set: 'lobby', doors: 0, light: 'on', morning: true, ldisp: '', lobbyI: 18 }); H.lobby.visible = true; grade.uniforms.red.value = 0;
    dayFill.intensity = 0.9; dayKey.intensity = 1.1; str.visible = false;
    const turn = seg(t, 52.6, 53.3);
    place(tech, -0.3, LZ + 0.42, Math.PI, { headPitch: 0.15 * (1 - turn), headYaw: -0.9 * turn, spineYaw: -0.3 * turn }, t);
    if (turn < 0.5) { const tw = Math.sin(t * 7) * 0.04; reach(tech, 'R', V(-0.2 + tw, 1.15, LZ + 0.02), 1 - turn * 2, tech.userData.lastP, t, 'tw2' + tw.toFixed(3) + turn.toFixed(2)); }
    place(hero, 0.9, 1.9, -2.2, { headYaw: 0.15, armR: [0.3 * seg(t, 50.3, 50.7), 0.3, 0.5] }, t);
    const hp = head(hero, _hv); const k = l / 3.5;
    cam(L3([-1.0, 1.62, 1.85], [-0.9, 1.62, 1.95], ease(k)), [hp.x, hp.y - 0.1, hp.z], 34, t);
  } },
  { a: 53.5, f(t, l) { // he looks at you…
    common(t, { set: 'lobby', doors: 0, light: 'on', morning: true, ldisp: '', lobbyI: 18 }); H.lobby.visible = true; grade.uniforms.red.value = 0;
    dayFill.intensity = 0.9; dayKey.intensity = 1.1; str.visible = false;
    const turn = 1; place(tech, -0.3, LZ + 0.42, Math.PI - 0.9 * seg(t, 53.6, 54.3), { headYaw: -0.9 + 0.5 * seg(t, 53.6, 54.3), spineYaw: -0.3 }, t);
    place(hero, 0.9, 1.9, -2.2, {}, t);
    const hp = head(tech, _hv); const fw = V(0.9 - hp.x, 0, 1.9 - hp.z).normalize();
    const cp = hp.clone().addScaledVector(fw, 0.75); cp.x += 0.12;
    cam(L3(cp.toArray(), cp.clone().addScaledVector(fw, -0.08).toArray(), l / 1.5), [hp.x, hp.y + 0.02, hp.z], 34, t, 0.002);
  } },
  { a: 54.95, f(t, l) { // "nobody from our team came out yesterday"
    common(t, { set: 'lobby', doors: 0, light: 'on', morning: true, ldisp: '', lobbyI: 18 }); H.lobby.visible = true; grade.uniforms.red.value = 0;
    dayFill.intensity = 0.9; dayKey.intensity = 1.1; str.visible = false; grade.uniforms.vig.value = 0.5;
    place(tech, -0.3, LZ + 0.42, Math.PI - 0.9, { headYaw: -0.4, spineYaw: -0.3, headPitch: 0.04 }, t);
    place(hero, 0.9, 1.9, -2.2, {}, t); hero.visible = false;
    const hp = head(tech, _hv); const fw = V(0.9 - hp.x, 0, 1.9 - hp.z).normalize();
    const k = l / 1.9; const cp = hp.clone().addScaledVector(fw, lerp(0.62, 0.42, ease(k))); cp.x += 0.04;
    cam(cp.toArray(), [hp.x, hp.y + 0.03, hp.z], 32, t, 0.0015);
  } },
  { a: 56.85, f(t, l) { // "and this lift has been out of order for a week"
    common(t, { set: 'lobby', doors: 0, light: 'on', morning: true, ldisp: '', lobbyI: 18 }); H.lobby.visible = true; grade.uniforms.red.value = 0;
    dayFill.intensity = 0.9; dayKey.intensity = 1.1; str.visible = false;
    const pp = wpos(paper);
    place(tech, -0.3, LZ + 0.42, Math.PI - 0.5, { headYaw: -0.3, spineYaw: -0.2 }, t);
    const tap = seg(t, 57.4, 57.8) * (1 - seg(t, 59.0, 59.4)); const tk = t > 57.9 && t < 58.8 ? Math.max(0, Math.sin((t - 57.9) * 14)) * 0.012 : 0;
    reach(tech, 'L', pp.clone().add(V(-0.08, -0.08, 0.04 - tk)), tap, tech.userData.lastP, t);
    place(hero, 0.9, 1.9, -2.2, {}, t); hero.visible = false;
    const k = l / 2.6; cam(L3([pp.x + 0.35, pp.y + 0.05, pp.z + 1.25], [pp.x + 0.3, pp.y + 0.03, pp.z + 1.0], ease(k)), [pp.x - 0.05, pp.y - 0.05, pp.z], 36, t, 0.002);
  } },
  { a: 59.5, f(t, l) { // who was with you in the lift?
    const crack = seg(t, 60.9, 61.5) * 0.16;
    common(t, { set: 'lobby', doors: crack, light: 'red', morning: true, ldisp: '', lobbyI: 18 * (t > 60.85 ? (Math.sin(t * 47) > -0.2 ? 0.9 : 0.3) : 1) }); H.lobby.visible = true;
    grade.uniforms.red.value = 0;
    dayFill.intensity = 0.9; dayKey.intensity = 1.1; tech.visible = false;
    place(str, 0.02, 0.0, 0, { headPitch: 0.15 }, t); strEyes(t, 61.2); U.str.screwInner.visible = false;
    if (t < 60.4) { place(hero, 0.9, 1.9, -2.2 - 0.6 * seg(t, 59.6, 60.2), { headYaw: 0.3 }, t); const hp = head(hero, _hv);
      cam(L3([hp.x - 0.55, hp.y + 0.02, hp.z - 0.45], [hp.x - 0.5, hp.y + 0.02, hp.z - 0.4], l / 0.9), [hp.x, hp.y, hp.z], 34, t, 0.002); }
    else { hero.visible = false; const k = (t - 60.4) / 1.8; cam(L3([0.0, 1.55, 3.4], [0.0, 1.5, 2.25], ease(k)), [0.0, 1.45, 0.6], 40, t, 0.003);
      grade.uniforms.vig.value = lerp(0.34, 0.65, k); }
  } },
  { a: END_AT, f() { /* end card is 2D */ } },
];
SHOTS.forEach((s, i) => { s.b = i + 1 < SHOTS.length ? SHOTS[i + 1].a : DURATION; });

/* ================= 2D overlay ================= */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circle(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
function poly(pts, c) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }
function font(sz, wt = 800) { ctx.font = `${wt} ${sz}px Cairo`; }
const STK_COL = { navy: ['#1f2a48', '#3b4f80'], red: ['#c9302c', '#ff6b5e'], green: ['#2e8b57', '#55c486'] };
function sticker(text, col, k, y = 330) {
  const s = back(k); if (s <= 0.01) return;
  font(54, 900); const w = ctx.measureText(text).width + 70;
  ctx.save(); ctx.translate(540, y); ctx.scale(s, s); const [c1, c2] = STK_COL[col];
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
  rr(-w / 2, -48, w, 96, 48); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = c2; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(text, 0, 18); ctx.restore();
}
function bubble(text, x, y, k, flip = false) {
  const s = back(k); if (s <= 0.01) return;
  font(50, 800); const w = Math.min(900, ctx.measureText(text).width + 70);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 18; rr(-w / 2, -60, w, 110, 34); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent';
  if (flip) poly([20, 48, -30, 48, 40, 100], '#fff'); else poly([-20, 48, 30, 48, -40, 100], '#fff');
  ctx.fillStyle = '#16181d'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(text, 0, 14); ctx.restore();
}
function splitLine(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return [text];
  const mid = text.length / 2; let best = -1, bd = 1e9;
  for (let i = 0; i < text.length; i++) { const ch = text[i]; if (ch === '…' || ch === '،' || ch === ':') { const d = Math.abs(i - mid); if (d < bd) { bd = d; best = i + 1; } } }
  if (best < 0 || bd > text.length * 0.3) { for (let i = 0; i < text.length; i++) if (text[i] === ' ') { const d = Math.abs(i - mid); if (d < bd) { bd = d; best = i; } } }
  return [text.slice(0, best).trim(), text.slice(best).trim()];
}
function subtitle(t) {
  let idx = -1; for (let i = 0; i < LINES.length; i++) { if (t >= LINES[i][0] - 0.05 && (i + 1 >= LINES.length || t < LINES[i + 1][0] - 0.05)) idx = i; }
  if (idx < 0 || !LINES[idx][2]) return; const [a, b, text] = LINES[idx];
  const fade = clamp((t - a + 0.05) / 0.15) * clamp((b + 0.6 - t) / 0.25); if (fade <= 0) return;
  let sz = 66; font(sz, 900); const lines = splitLine(text, 960);
  for (const l of lines) while (ctx.measureText(l).width > 1000 && sz > 40) { sz -= 2; font(sz, 900); }
  ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.lineJoin = 'round'; ctx.globalAlpha = fade;
  const lh = sz * 1.45, y0 = 1560 - (lines.length - 1) * lh / 2;
  lines.forEach((l, i) => { const y = y0 + i * lh;
    ctx.strokeStyle = 'rgba(0,0,0,.92)'; ctx.lineWidth = sz * 0.24; ctx.strokeText(l, 540, y);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.fillStyle = '#fff'; ctx.fillText(l, 540, y); ctx.shadowColor = 'transparent'; });
  ctx.globalAlpha = 1;
}
function optCard(i, x, y, s, act, t) { const [txt, c1, c2] = OPTS[i];
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; rr(-430, -78, 860, 156, 78); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = act ? 9 : 5; ctx.strokeStyle = act ? '#fff' : c2; ctx.stroke();
  circle(350, 0, 54, c2); font(62, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillStyle = '#fff'; ctx.fillText(['١', '٢', '٣'][i], 350, 22);
  font(54, 900); ctx.fillText(txt, -20, 18); ctx.restore(); }
function recapUI(t) { // 0 → 4.4
  const out = clamp((4.4 - t) / 0.25);
  ctx.globalAlpha = out;
  const pk = back(clamp((t - 1.75) / 0.35)); // "only one of them"
  ctx.save(); ctx.translate(540, 560); ctx.scale(pk, pk); font(150, 900); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 20; ctx.strokeStyle = '#000'; ctx.strokeText('؟', 0, 0); ctx.fillStyle = '#ffc93c'; ctx.fillText('؟', 0, 0); ctx.restore();
  for (let i = 0; i < 3; i++) { const k = clamp((t - 0.2 - i * 0.18) / 0.35); if (k <= 0) continue;
    optCard(i, lerp(1400, 540, easeOut(k)), 780 + i * 220, 1 + (t > 1.77 && t < 3.8 ? 0.02 * Math.sin(t * 9 + i * 2) : 0), false, t); }
  ctx.globalAlpha = 1;
}
function optHeader(t) { // the option under discussion, pinned top, with its verdict
  const o = OPT.find(o => t >= o[0] && t < o[1]); if (!o) return; const [a, b, i, vt, ok] = o;
  const k = clamp((t - a) / 0.35) * clamp((b - t) / 0.2); if (k <= 0) return;
  const s = 0.78 * back(clamp((t - a) / 0.35));
  optCard(i, 540, 210, s * (b - t < 0.2 ? clamp((b - t) / 0.2) : 1), true, t);
  const vk = clamp((t - vt) / 0.25); if (vk <= 0) return;
  const vs = vk < 1 ? lerp(2.4, 1, easeOut(vk)) : 1; ctx.save(); ctx.translate(880, 150); ctx.rotate(-0.25); ctx.scale(vs, vs); ctx.globalAlpha = vk * clamp((b - t) / 0.2);
  circle(0, 0, 70, ok ? '#2e8b57' : '#c9302c'); ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.stroke();
  font(96, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(ok ? '✓' : '✕', 0, 32); ctx.restore(); ctx.globalAlpha = 1;
}
function knocks(t) {
  if (t < 12.7 || t > 14.6) return; font(110, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl';
  for (const [mx, my, mt] of [[300, 700, 12.72], [760, 560, 13.08], [380, 980, 13.44], [720, 880, 13.8], [520, 640, 14.12]]) { const a = clamp((t - mt) / 0.08) * clamp((mt + 0.6 - t) / 0.25); if (a <= 0) continue;
    ctx.globalAlpha = a; ctx.save(); ctx.translate(mx, my); ctx.rotate(mx < 540 ? -0.15 : 0.12); const s = 1 + 0.25 * clamp(1 - (t - mt) / 0.12); ctx.scale(s, s); ctx.lineWidth = 16; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.strokeText('طق!', 0, 0); ctx.fillStyle = '#ffd34d'; ctx.fillText('طق!', 0, 0); ctx.restore(); }
  ctx.globalAlpha = 1;
}
function endCard(t, l) {
  const g = ctx.createLinearGradient(0, 0, 0, OH); g.addColorStop(0, '#15161c'); g.addColorStop(1, '#0b0c10'); ctx.fillStyle = g; ctx.fillRect(0, 0, OW, OH);
  ctx.textAlign = 'center'; ctx.direction = 'rtl';
  // hooded silhouette with glowing eyes
  const k1 = back(clamp(l / 0.4)); ctx.save(); ctx.translate(540, 560); ctx.scale(k1, k1);
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, -40, 120, 150, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-210, 260); ctx.quadraticCurveTo(-200, 60, -60, 70); ctx.lineTo(60, 70); ctx.quadraticCurveTo(200, 60, 210, 260); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a2c33'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, -40, 120, 150, 0, 0, Math.PI * 2); ctx.stroke();
  const ey = 0.6 + 0.4 * Math.sin(t * 3); ctx.shadowColor = '#fff'; ctx.shadowBlur = 30; for (const x of [-38, 38]) { ctx.fillStyle = `rgba(255,255,255,${ey})`; ctx.beginPath(); ctx.ellipse(x, -20, 14, 6, 0, 0, Math.PI * 2); ctx.fill(); } ctx.shadowColor = 'transparent'; ctx.restore();
  const k2 = back(clamp((l - 0.15) / 0.4)); ctx.save(); ctx.translate(540, 930); ctx.scale(k2, k2);
  font(82, 900); ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = '#000'; ctx.strokeText('مين كان معك في المصعد؟', 0, 0); ctx.fillStyle = '#fff'; ctx.fillText('مين كان معك في المصعد؟', 0, 0); ctx.restore();
  const k3 = back(clamp((t - 62.4) / 0.4));
  if (k3 > 0.01) { ctx.save(); ctx.translate(540, 1100); ctx.scale(k3, k3); font(58, 900); const w = ctx.measureText('الجواب في الجزء الثالث').width + 90; rr(-w / 2, -55, w, 110, 55); ctx.fillStyle = '#f2b632'; ctx.fill(); ctx.fillStyle = '#1b1406'; ctx.fillText('الجواب في الجزء الثالث', 0, 20); ctx.restore(); }
  const k5 = back(clamp((t - 63.3) / 0.4));
  if (k5 > 0.01) { ctx.save(); ctx.translate(540, 1265); ctx.scale(k5, k5); rr(-48, -36, 96, 66, 20); ctx.fillStyle = '#fff'; ctx.fill(); poly([-20, 28, 6, 28, -26, 54], '#fff'); for (let i = -1; i <= 1; i++) circle(i * 22, -3, 7, '#15161c');
    font(54, 900); ctx.fillStyle = '#fff'; ctx.fillText('اكتب توقعك في التعليقات', 0, 120); ctx.restore(); }
  const k4 = clamp((t - 64.4) / 0.5);
  if (k4 > 0) { ctx.globalAlpha = k4; font(150, 900); ctx.fillStyle = '#fff'; ctx.fillText('يتبع…', 540, 1600); font(48, 700); ctx.fillStyle = '#9aa0ad'; ctx.fillText('المصعد — الجزء الثاني', 540, 1690); ctx.globalAlpha = 1; }
  ctx.globalAlpha = clamp((t - (DURATION - 0.8)) / 0.7); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, OW, OH); ctx.globalAlpha = 1;
}

/* ================= frame ================= */
function frame(t) {
  t = clamp(t, 0, DURATION - 0.001);
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].a) i++;
  const s = SHOTS[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  if (t >= END_AT) { endCard(t, t - END_AT); return; }
  grade.uniforms.seed.value = (Math.floor(t * 30) % 97) * 0.731; grade.uniforms.fade.value = 0; grade.uniforms.red.value = 0;
  faceKey.color.setHex(0xff5a40); fog.density = 0.09; U.str.manualScrew = false;
  s.f(t, t - s.a);
  holdProps(t);
  if (s.post) s.post(t, t - s.a);
  camFill.intensity = shaft.visible ? 1.4 : 0; camFill.position.copy(camera.position);
  if (window.__camO) { const c = window.__camO; camera.position.set(c[0], c[1], c[2]); camera.up.set(0, 1, 0); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6]; camera.updateProjectionMatrix(); }
  // fades: film start, into the fall's blackout, into the morning
  if (t < 0.4) grade.uniforms.fade.value = 1 - t / 0.4;
  if (t > 18.75 && t < 19.25) grade.uniforms.fade.value = clamp((t - 18.75) / 0.3);
  if (t >= 19.25 && t < 19.5) grade.uniforms.fade.value = 1 - (t - 19.25) / 0.25;
  if (t > 46.0 && t < 46.3) grade.uniforms.fade.value = (t - 46.0) / 0.3;
  if (t >= 46.3 && t < 46.6) grade.uniforms.fade.value = 1 - (t - 46.3) / 0.3;
  composer.render();
  ctx.drawImage(renderer.domElement, 0, 0, OW, OH);
  if (t < 4.4) { ctx.fillStyle = `rgba(8,10,16,${0.62 * clamp((4.4 - t) / 0.25)})`; ctx.fillRect(0, 0, OW, OH); recapUI(t); }
  if (t >= 46.3 && t < 46.75) { ctx.fillStyle = `rgba(255,255,255,${0.7 * clamp(1 - (t - 46.3) / 0.45)})`; ctx.fillRect(0, 0, OW, OH); }
  optHeader(t);
  for (const [a, b, txt, col, sy] of STICKERS) if (t >= a && t < b) { const o = clamp((b - t) / 0.18); sticker(txt, col, clamp((t - a) / 0.35) * (o < 1 ? o : 1), sy || 330); }
  if (t > 41.85 && t < 43.25) bubble('كانت بتطيح فيك…', 560, 560, clamp((t - 41.85) / 0.3));
  if (t > 43.3 && t < 44.6) bubble('الحمد لله على السلامة', 540, 560, clamp((t - 43.3) / 0.3));
  if (t > 50.8 && t < 52.05) bubble('الله يعطيكم العافية', 560, 560, clamp((t - 50.8) / 0.3), true);
  if (t > 52.1 && t < 53.45) bubble('زميلك أمس أنقذني', 560, 560, clamp((t - 52.1) / 0.3), true);
  if (t > 55.1 && t < 56.85) bubble('ما أحد من عندنا طلع أمس.', 520, 600, clamp((t - 55.1) / 0.3));
  knocks(t);
  subtitle(t);
  const d = t - s.a; if (i > 0 && d < 0.07) { ctx.fillStyle = `rgba(0,0,0,${0.45 * (1 - d / 0.07)})`; ctx.fillRect(0, 0, OW, OH); }
}
window.renderAt = (t) => { frame(t); return true; };
window.__DURATION = DURATION;
window.__dbg = { THREE, W, W2, E, C, hero, str, tech, H, S, FH, shaft, scene, camera, SHOTS, badge };
frame(+E.Q.get('t') || 0);
window.__ready = true;
if (!E.EXPORT) {
  const ov = document.getElementById('overlay'), au = document.getElementById('voice');
  document.getElementById('load').textContent = 'اضغط للتشغيل';
  let playing = false, t0 = 0, clock = false;
  ov.addEventListener('click', () => { ov.style.opacity = 0; setTimeout(() => ov.style.display = 'none', 500); playing = true; t0 = performance.now(); au.currentTime = 0; au.play().catch(() => clock = true); });
  au.addEventListener('error', () => clock = true);
  const tick = () => { requestAnimationFrame(tick); if (!playing) return; const t = clock || au.ended ? (performance.now() - t0) / 1000 : au.currentTime; frame(Math.min(t, DURATION - 0.01)); };
  tick();
}
