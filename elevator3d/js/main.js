// المصعد — الجزء الأول (3D). Timeline synced to voice.mp3
import * as THREE from 'three';
import * as W from './world.js';
import * as E from './engine.js';
import * as C from './chars.js';
const { V, clamp, lerp, ease, easeOut, rng } = W;
const { scene, camera, renderer, composer, grade, bloom } = E;
if (E.EXPORT) document.body.classList.add('export');
const seg = (t, a, b) => ease((t - a) / (b - a));
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

/* ================= timing ================= */
const LINES = [
  [0.00, 1.62, 'الساعة اثنعش بالليل…'],
  [2.33, 5.49, 'راجع لشقتك في الدور التاسع، والعمارة فاضية.'],
  [6.07, 9.57, 'تضغط زر المصعد… والباب ينفتح.'],
  [10.18, 13.35, 'تدخل، وقبل ما يتسكّر الباب… توقفه يد.'],
  [14.03, 17.65, 'يدخل رجّال لابس هودي أسود، والكبوس مغطي وجهه.'],
  [18.22, 20.79, 'ما يضغط أي دور… يوقف وراك بس.'],
  [21.32, 23.19, 'تضغط تسعة، والمصعد يطلع.'],
  [23.83, 27.46, 'الدور الرابع… الخامس… السادس…'],
  [27.97, 30.98, 'وفجأة… الأنوار تطفي، والمصعد يوقف.'],
  [31.52, 33.62, 'تطلّع جوالك… ما فيه شبكة.'],
  [34.16, 36.20, 'تضغط زر الطوارئ… ولا أحد يرد.'],
  [36.79, 39.57, 'وتسمع صوته وراك: لا تضغط شي.'],
  [40.16, 42.77, 'تلتفت… وتشوفه يطلّع شي من جيبه.'],
  [43.29, 44.01, 'مفك براغي.'],
  [44.51, 48.36, 'يقول لك: أنا أعرف أفتح اللوحة… بس لازم تبعد عنها.'],
  [48.95, 52.05, 'وفوقكم… يطلع صوت حديد يطقطق.'],
  [52.44, 54.49, 'والمصعد ينزل شوي… ويوقف.'],
  [55.00, 56.53, 'الرجّال يقرّب منك خطوة…'],
  [57.08, 59.75, 'وما تدري… هو يبي يساعدك، ولا لا.'],
  [60.41, 60.96, ''], [61.76, 64.37, ''], [64.81, 67.84, ''], [68.39, 70.70, ''], [70.84, 74.61, ''],
];
const DURATION = 77.0;
const STICKERS = [
  [0.3, 2.1, '١٢:٠٠ ليلًا', 'navy'],
  [2.9, 5.8, 'الدور ٩', 'navy'],
  [4.4, 5.8, 'ما فيه أحد', 'red', 450],
  [14.4, 18.0, 'غريب', 'red'],
  [18.6, 21.0, 'ما ضغط أي دور', 'navy'],
  [28.9, 31.3, 'عالق!', 'red'],
  [32.9, 33.9, 'لا توجد شبكة ✕', 'red'],
  [35.5, 36.5, 'الطوارئ ✕', 'red'],
  [43.35, 44.3, 'مفك', 'navy'],
  [49.8, 52.3, 'صوت فوق', 'red'],
  [53.1, 54.8, 'نزل ٣٠ سم', 'red'],
  [55.1, 56.9, 'قريب منك', 'red'],
];

/* ================= setup ================= */
const out = document.getElementById('out'), ctx = out.getContext('2d');
const OW = 1080, OH = 1920;
E.sizeTo(E.RW, E.RH);
await document.fonts.load('900 40px Cairo'); await document.fonts.load('800 40px Cairo'); await document.fonts.load('700 40px Cairo');
await E.loadEnv(); await W.loadTextures(); W.buildMaterials();
const set = W.buildSet(); scene.add(set); const H = set.userData.H;
const extScene = new THREE.Scene(); const ext = W.buildExterior(); extScene.add(ext); const X = ext.userData.H;
extScene.background = E.hdrNight; extScene.backgroundIntensity = 0.35; extScene.environment = E.envNight; extScene.environmentIntensity = 0.5;
extScene.add(new THREE.HemisphereLight(0x8090b0, 0x101015, 0.35));
const moon = new THREE.DirectionalLight(0xa8b8e0, 0.6); moon.position.set(-20, 40, 30); extScene.add(moon);
scene.environment = E.envStudio; scene.environmentIntensity = 0.9; scene.background = new THREE.Color(0x030303);
const MD = await C.loadModels();
const hero = C.makeHero(MD.clark), str = C.makeStranger(MD.sty);
scene.add(hero, str); C.fixAttachments(hero); C.fixAttachments(str);
const U = { hero: hero.userData, str: str.userData };

// classify cabin parts so "cheat" cameras can see through a wall
const parts = { front: [], left: [], right: [] };
H.cabin.children.forEach(o => { if (!o.isMesh) return; const p = o.position;
  if (p.z > CABD() / 2 - 0.01) parts.front.push(o); else if (p.x < -0.79 && p.z > -0.69) parts.left.push(o); else if (p.x > 0.79 && p.z > -0.69) parts.right.push(o); });
function CABD() { return W.CAB.D; }
parts.front.push(H.panel);
const showParts = (k, v) => parts[k].forEach(o => o.visible = v);

// phone screen
const phC = document.createElement('canvas'); phC.width = 256; phC.height = 512; const phX = phC.getContext('2d');
const phTex = new THREE.CanvasTexture(phC); phTex.colorSpace = THREE.SRGBColorSpace;
const phScr = U.hero.phoneInner.userData.scr; phScr.material = new THREE.MeshBasicMaterial({ map: phTex, toneMapped: false });
let phState = '';
function drawPhone(noSig, on) {
  const key = noSig + ':' + on; if (key === phState) return; phState = key;
  const g = phX; const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#1b2a4a'); gr.addColorStop(1, '#0a0f1c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 64px Cairo'; g.fillText('12:07', 128, 150); g.font = '700 20px Cairo'; g.fillStyle = '#c8d4ee'; g.fillText('الخميس', 128, 182);
  // signal bars
  for (let i = 0; i < 4; i++) { g.fillStyle = noSig ? '#55607a' : '#fff'; g.fillRect(24 + i * 9, 34 - i * 5, 6, 8 + i * 5); }
  if (noSig) { g.strokeStyle = '#ff4a3d'; g.lineWidth = 4; g.beginPath(); g.moveTo(22, 14); g.lineTo(60, 44); g.moveTo(60, 14); g.lineTo(22, 44); g.stroke();
    g.fillStyle = 'rgba(255,74,61,.18)'; g.beginPath(); g.roundRect(28, 250, 200, 92, 20); g.fill();
    g.fillStyle = '#ff6a5e'; g.font = '900 30px Cairo'; g.fillText('لا توجد شبكة', 128, 302); g.font = '700 18px Cairo'; g.fillStyle = '#ffb3ab'; g.fillText('SOS فقط', 128, 330); }
  g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(98, 480, 60, 5);
  phTex.needsUpdate = true;
}
const phoneW = U.hero.phone, screwW = U.str.screw; scene.add(phoneW, screwW); phoneW.scale.setScalar(1); screwW.scale.setScalar(1); U.str.screwInner.position.set(0, -0.04, 0);
function holdProps(t) {
  const hp = hero.userData.lastP || {}, sp = str.userData.lastP || {};
  if (hero.visible && hp.phoneR > 0) { reach(hero, 'R', hero.localToWorld(V(-0.03, 1.3, 0.34)), hp.phoneR, { ...hp, phoneR: 0 }, t); }
  if (str.visible && sp.screwR > 0) { reach(str, 'R', str.localToWorld(V(-0.12, 1.12, 0.36)), sp.screwR, { ...sp, screwR: 0 }, t); }
  if (U.hero.phoneInner.visible) { hero.updateMatrixWorld(true); C.handTip(hero, 'R', phoneW.position); phoneW.lookAt(head(hero, _tv)); phoneW.rotateX(-0.2); phoneW.translateZ(0.015); phLight.position.copy(phoneW.position).lerp(head(hero, _tv), 0.25); }
  if (U.str.screwInner.visible) { str.updateMatrixWorld(true); const hb = U.str.B.RightHand.getWorldPosition(new THREE.Vector3()), fb = U.str.B.RightForeArm.getWorldPosition(new THREE.Vector3()); screwW.position.copy(hb).addScaledVector(hb.clone().sub(fb).normalize(), 0.05); screwW.position.y -= 0.025; screwW.lookAt(str.localToWorld(V(0.25, 1.55, 1.4))); }
}
const phLight = new THREE.PointLight(0x9fc0ff, 0, 1.6, 2); scene.add(phLight);
// dust
const dustN = 260, dustG = new THREE.BufferGeometry(); const dustP = new Float32Array(dustN * 3); dustG.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ color: 0xffb0a0, size: 0.008, transparent: true, opacity: 0.8, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
const dustR = (() => { const r = rng(33), a = []; for (let i = 0; i < dustN; i++) a.push([r() * 1.5 - 0.75, r() * 1.3 - 0.6, 0.3 + r() * 0.8, r() * 3, r()]); return a; })();
function setDust(t, t0, amt) { dust.visible = amt > 0; if (!amt) return; dust.material.opacity = 0.8 * amt;
  for (let i = 0; i < dustN; i++) { const [x, z, sp, ph, w] = dustR[i]; const y = 2.28 - (((t - t0) * sp + ph) % 2.3); dustP[i * 3] = x + Math.sin(t * 1.3 + ph * 4) * 0.03; dustP[i * 3 + 1] = y; dustP[i * 3 + 2] = z; }
  dustG.attributes.position.needsUpdate = true; }
// red emergency extra fill (so faces read in the red)
const redFill = new THREE.PointLight(0xff3020, 0, 3, 2); redFill.position.set(0.3, 1.6, 0.5); H.cabin.add(redFill);
const redRim = new THREE.PointLight(0xff4a30, 0, 2.2, 2); redRim.position.set(0.25, 2.1, -0.62); H.cabin.add(redRim);
const faceKey = new THREE.PointLight(0xff5a40, 0, 1.2, 2); scene.add(faceKey);

/* ================= helpers ================= */
const _tv = new THREE.Vector3(), _hv = new THREE.Vector3();
function cam(p, look, fov, t = 0, hand = 0.006, roll = 0) {
  const n1 = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.4, n2 = Math.cos(t * 0.7 + 2) * 0.6 + Math.sin(t * 1.9) * 0.4;
  camera.position.set(p[0] + n1 * hand, p[1] + n2 * hand, p[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(look[0] + n2 * hand * 0.5, look[1] + n1 * hand * 0.5, look[2]); camera.fov = fov; camera.updateProjectionMatrix();
}
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function shake(t, amt, f = 1) { return [Math.sin(t * 61 * f) * amt + Math.sin(t * 23) * amt * 0.5, Math.cos(t * 47 * f) * amt]; }
function camShake(t, amt, f = 1) { if (!amt) return; const [a, b] = shake(t, amt, f); camera.position.x += a; camera.position.y += b; camera.rotation.z += a * 2; }
function place(ch, x, z, ry, p = {}, t = 0, y = 0) { ch.position.set(x, y, z); ch.rotation.set(0, ry, 0); ch.visible = true; ch.userData.lastP = p; C.pose(ch, p, t); }
function reach(ch, side, target, w, base = {}, t = 0, key = '') {
  if (w <= 0) { C.pose(ch, base, t); return; }
  ch.updateMatrixWorld(true);
  const k = key || [ch.position.x, ch.position.z, ch.rotation.y, target.x, target.y, target.z].map(v => v.toFixed(3)).join(',');
  const sol = C.solveArm(ch, side, target, base, k).v;
  ch.userData.lastP = { ...base, [side === 'L' ? 'armL' : 'armR']: sol.map(v => v * w) }; C.pose(ch, ch.userData.lastP, t);
}
const walkTo = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const head = (ch, o = new THREE.Vector3()) => ch.userData.B.Head.getWorldPosition(o);
const btnPos = (b) => b.getWorldPosition(new THREE.Vector3());
// door open amount over time (cabin + landing doors move together)
function doors(t) {
  if (t < 8.62) return 0;
  if (t < 11.1) return seg(t, 8.62, 9.5);
  if (t < 12.81) return lerp(1, 0.13, seg(t, 11.1, 12.55) / seg(12.55, 11.1, 12.55));
  if (t < 13.0) return 0.13;
  if (t < 16.9) return lerp(0.13, 1, seg(t, 13.0, 13.6));
  return 1 - seg(t, 16.9, 17.7);
}
function floorTxt(t) {
  if (t < 21.9) return ['G', false];
  if (t < 23.83) return [String(1 + Math.min(2, Math.floor((t - 21.9) / 0.65))), true];
  if (t < 25.41) return ['4', true]; if (t < 26.65) return ['5', true]; if (t < 29.7) return ['6', true];
  return ['', false];
}
let lastDisp = '';
function setDisplay(t) { const [f, up] = floorTxt(t); const k = f + up; if (k !== lastDisp) { lastDisp = k; H.dispTex.userData.draw(f, up); H.lDispTex.userData.draw(t < 9 ? 'G' : f, false); } }
const strDefault = [-0.4, -0.36, 0.12];
const heroDefault = [0.24, 0.1, -0.05];

/* lighting presets for the cabin */
function cabinLights(t) {
  let on = 1;
  if (t >= 28.92 && t < 29.7) { const f = Math.sin(t * 61) + Math.sin(t * 23.7); on = f > 0.4 ? 1 : f > -0.2 ? 0.25 : 0; }
  if (t >= 29.7) on = 0;
  H.led.material = on > 0.5 ? W.M.led : W.M.ledOff; W.M.led.emissiveIntensity = 1.3 * Math.max(on, 0.0);
  H.cabArea.intensity = 7 * on; H.cabLight.intensity = 2.3 * on; H.cabFill.intensity = 0.7 * on;
  const red = t > 30.45 ? seg(t, 30.45, 31.0) * (0.92 + 0.08 * Math.sin(t * 9)) : 0;
  H.emLamp.material.emissiveIntensity = 5 * red; H.emLight.intensity = 4.0 * red; redFill.intensity = 1.1 * red; redRim.intensity = 1.0 * red;
  scene.environmentIntensity = 0.9 * on + 0.05;
  grade.uniforms.red.value = 0.25 * red;
  return { on, red };
}

/* ================= shots ================= */
let curScene = scene;
function useScene(s) { curScene = s; E.renderPass.scene = s; }
function common(t) {
  useScene(scene); if (hero.parent !== scene) scene.add(hero); ext.visible = true; H.lobby.visible = true; H.cabin.visible = true;
  showParts('front', true); showParts('left', true); showParts('right', true);
  hero.visible = str.visible = true; U.hero.phoneInner.visible = false; U.str.screwInner.visible = false; U.str.eyeM.opacity = 0;
  phLight.intensity = 0; faceKey.intensity = 0; dust.visible = false; bloom.strength = 0.25; grade.uniforms.vig.value = 0.34;
  const o = doors(t); H.setDoors(o); H.setLDoors(o); setDisplay(t);
  H.buttons[9].material = t > 21.85 && t < 29.7 ? W.M.btnLit : H.buttons.G.material;
  H.callBtn.material = t > 7.1 && t < 9.6 ? W.M.btnLit : H.buttons.G.material;
  W.M.btnRed.emissiveIntensity = t > 34.45 && t < 35.5 ? (Math.sin(t * 22) > 0 ? 3 : 0.6) : 0.15;
  for (const L of H.lobbyLights) L.intensity = 14;
  return cabinLights(t);
}
function cheat(sides = ['front']) { for (const s of sides) showParts(s, false); H.lobby.visible = false; }
function strEyes(t, a = 38.3) { U.str.eyeM.opacity = t > a ? 0.85 * clamp((t - a) / 0.3) * (0.85 + 0.15 * Math.sin(t * 3)) : 0; }

const SHOTS = [
  { a: 0, f(t, l) { // night building, slow tilt
    useScene(extScene); extScene.add(hero); hero.visible = false; X.hl.material.opacity = 0;
    const k = l / 2.1; cam(L3([6, 1.7, 52], [5, 2.6, 47], ease(k)), L3([0, 12, 0], [0, 16, 0], ease(k)), 42, t, 0.02);
  } },
  { a: 2.1, f(t, l) { // floor 9 + hero walks to the entrance
    useScene(extScene); extScene.add(hero);
    X.hl.material.opacity = clamp((t - 2.7) / 0.4) * (0.32 + 0.12 * Math.sin(t * 6));
    const k = clamp(l / 3.7); const [x, z] = walkTo([-4.5, 7.4], [-0.3, 2.6], k);
    place(hero, x, z, Math.atan2(4.2, -4.8) , { walk: t * 8.4 }, t, 0.15);
    cam(L3([-3.2, 0.9, 13.5], [-2.0, 1.0, 11.5], ease(k)), L3([-1.0, 6.5, 0], [0, 8.5, 0], ease(k)), 58, t, 0.015);
  } },
  { a: 5.8, f(t, l) { // lobby: walk in, press call button
    scene.add(hero); common(t); str.visible = false;
    const k = clamp((t - 5.8) / 1.0); const [x, z] = walkTo([0.8, 4.4], [0.4, 1.4], easeOut(k));
    hero.position.set(x, 0, z); hero.rotation.set(0, Math.PI, 0);
    const w = seg(t, 6.75, 7.05) - seg(t, 7.6, 7.95);
    const tgt = btnPos(H.callBtn); tgt.z += 0.01 - (t > 7.0 && t < 7.2 ? 0.004 : 0);
    const base = k < 1 ? { walk: t * 8.4, walkAmt: 1 - seg(t, 6.5, 6.8) } : { headPitch: 0.1 };
    if (w > 0) reach(hero, 'R', tgt, w, base, t); else C.pose(hero, base, t);
    if (t < 6.75) cam([-1.5, 1.55, 4.6], [0.25, 1.15, 1.2], 42, t);
    else cam(L3([1.05, 1.28, 1.5], [1.0, 1.26, 1.42], seg(t, 6.75, 8.5)), [0.74, 1.13, 0.95], 36, t, 0.003);
  } },
  { a: 8.5, f(t, l) { // doors open
    common(t); str.visible = false;
    place(hero, 0.38, 1.55, Math.PI, { headPitch: -0.05 }, t);
    const k = l / 1.4; cam(L3([0.75, 1.55, 3.6], [0.6, 1.5, 3.1], ease(k)), [0.05, 1.2, 0.6], 40, t);
  } },
  { a: 9.9, f(t, l) { // enters; doors close; a hand stops them
    common(t);
    const wk = seg(t, 10.1, 10.95); const [x, z] = walkTo([0.42, 1.62], [0.2, 0.05], wk);
    const turn = seg(t, 10.75, 11.3); const ry = lerp(Math.PI, Math.PI * 2, turn);
    place(hero, x, z, ry, wk > 0 && wk < 1 ? { walk: t * 8.4 } : { headYaw: t > 12.8 ? 0.25 : 0, headPitch: t > 12.8 ? 0.06 : 0 }, t);
    // stranger outside, hand into the gap
    str.position.set(0.15, 0, 1.12); str.rotation.set(0, Math.PI, 0);
    const hk = easeOut((t - 12.72) / 0.22);
    if (t > 12.72) { const gap = 0.13 * (W.CAB.DW / 2); const tgt = V(lerp(0.4, 0.07, hk), 1.12, 0.79); reach(str, 'R', tgt, 1, {}, t); } else { C.pose(str, {}, t); str.visible = t > 12.5; }
    if (t < 11.1) { const hp = head(hero, _hv); cam(L3([-0.58, 1.62, -0.58], [-0.52, 1.6, -0.52], l / 1.2), [lerp(0.0, hp.x, 0.5), lerp(1.2, hp.y, 0.4), lerp(0.85, hp.z, 0.5)], 54, t); }
    else if (t < 12.5) { str.visible = false; cam(L3([0.12, 1.55, 2.7], [0.13, 1.56, 2.45], (t - 11.1) / 1.4), [0.18, 1.45, 0.0], 30, t); }
    else cam(L3([-0.28, 1.22, 0.22], [-0.25, 1.2, 0.27], (t - 12.5) / 1.3), [0.05, 1.13, 0.79], 36, t, 0.003);
  } },
  { a: 13.8, f(t, l) { // the stranger steps in
    common(t);
    const hs = seg(t, 13.9, 14.6); place(hero, lerp(0.2, 0.48, hs), lerp(0.05, 0.3, hs), 0, { headYaw: t < 15.4 ? 0.35 : -0.6, headPitch: 0.05 }, t);
    const k = seg(t, 14.0, 15.6); let x, z;
    if (k < 0.5) [x, z] = walkTo([0.15, 1.12], [-0.12, 0.42], k * 2); else [x, z] = walkTo([-0.12, 0.42], [strDefault[0], strDefault[1]], (k - 0.5) * 2);
    const ry = lerp(Math.PI + 0.35, Math.PI * 2 + strDefault[2], seg(t, 15.4, 16.2));
    place(str, x, z, ry, k > 0 && k < 1 ? { walk: t * 7.5, headPitch: 0.15 } : { headPitch: 0.15 }, t);
    if (t < 15.4) cam(L3([-0.05, 0.95, -0.6], [-0.05, 1.0, -0.55], l / 1.6), [-0.05, 1.45, 0.85], 62, t);
    else { cheat(['front']); const hp = head(str, _hv); cam(L3([0.05, 1.62, 1.35], [0.0, 1.62, 1.2], (t - 15.4) / 2.6), [hp.x, hp.y + 0.02, hp.z], 26, t); }
  } },
  { a: 18.0, f(t, l) { // does not press any floor, stands behind you
    common(t); cheat(['front']);
    place(hero, ...heroDefault, { headYaw: t > 19.8 ? -0.9 * seg(t, 19.8, 20.2) : 0, headPitch: 0.04 }, t);
    place(str, ...strDefault, { headPitch: 0.2 }, t);
    const k = l / 3.0; cam(L3([0.35, 1.5, 2.2], [0.25, 1.52, 1.75], ease(k)), [-0.05, 1.32, -0.15], 36, t);
  } },
  { a: 21.0, f(t, l) { // presses 9
    common(t);
    place(hero, -0.18, 0.12, 0, {}, t); place(str, ...strDefault, { headPitch: 0.2 }, t);
    const tgt = btnPos(H.buttons[9]); tgt.z -= 0.012 - (t > 21.75 && t < 21.95 ? 0.006 : 0);
    const w = seg(t, 21.3, 21.75) - seg(t, 22.3, 22.8);
    if (w > 0) reach(hero, 'R', tgt, w, {}, t);
    cam(L3([-0.3, 1.33, 0.2], [-0.33, 1.32, 0.26], l / 2.5), [-0.6, 1.2, 0.69], 34, t, 0.003);
  } },
  { a: 23.5, f(t, l) { // 4… 5… 6…
    common(t);
    place(hero, ...heroDefault, { headPitch: -0.25, headYaw: -0.25 }, t); place(str, ...strDefault, { headPitch: 0.2 }, t);
    const dp = btnPos(H.panel); dp.y += 0.24;
    if (t < 25.35 || t >= 26.6) { const kk = t < 25.35 ? (t - 23.5) / 1.85 : (t - 26.6) / 1.2; cam(L3([dp.x + 0.04, dp.y - 0.02, dp.z - 0.36], [dp.x + 0.03, dp.y - 0.01, dp.z - 0.3], kk), [dp.x, dp.y, dp.z], 30, t, 0.002); }
    else { cheat(['front']); cam(L3([-0.1, 1.45, 2.1], [-0.05, 1.45, 1.9], (t - 25.35) / 1.25), [0.0, 1.3, -0.1], 40, t); }
    camShake(t, 0.0015);
  } },
  { a: 27.8, f(t, l) { // lights die, the car stops
    const st = common(t); cheat(['front']);
    const jolt = clamp(1 - Math.abs(t - 30.2) / 0.45);
    place(hero, ...heroDefault, { headPitch: t > 29 ? -0.35 : 0, headYaw: t > 29 ? 0.2 : 0, slump: jolt * 0.8, armR: [jolt * 0.3, 0, 0], armL: [jolt * 0.3, 0, 0] }, t);
    place(str, ...strDefault, { headPitch: 0.2, slump: jolt * 0.5 }, t);
    cam(L3([0.35, 1.3, 2.0], [0.3, 1.35, 1.8], l / 3.5), [-0.05, 1.45, -0.2], 42, t);
    camShake(t, 0.002 + jolt * 0.035, 1.4);
    if (t > 30.2) strEyes(t, 30.6);
  } },
  { a: 31.3, f(t, l) { // phone: no signal
    common(t);
    place(hero, ...heroDefault, {}, t); place(str, ...strDefault, { headPitch: 0.2 }, t);
    const pk = seg(t, 31.35, 31.75);
    hero.userData.lastP = { phoneR: pk, headPitch: 0.35 * pk }; C.pose(hero, hero.userData.lastP, t);
    U.hero.phoneInner.visible = true; drawPhone(t > 32.9, true);
    hero.updateMatrixWorld(true); const pp = hero.localToWorld(V(-0.03, 1.3, 0.34));
    phLight.intensity = 0.3 * pk;
  }, post(t, l) { const ph = phoneW.position; const c = hero.localToWorld(V(-0.2, 1.66, 0.02)); const c2 = hero.localToWorld(V(-0.16, 1.6, 0.1));
    const k = l / 2.6; cam(L3(c.toArray(), c2.toArray(), k), [ph.x, ph.y, ph.z], 34, t, 0.003); } },
  { a: 33.9, f(t, l) { // emergency button
    common(t);
    place(hero, -0.16, 0.16, 0, {}, t); place(str, ...strDefault, { headPitch: 0.2 }, t);
    const tgt = btnPos(H.alarmBtn); tgt.z -= 0.014 - (t > 34.35 && t < 34.6 ? 0.007 : 0);
    const w = seg(t, 34.0, 34.4) - seg(t, 35.3, 35.8);
    if (w > 0) reach(hero, 'R', tgt, w, { headPitch: 0.3 }, t);
    phLight.position.copy(tgt).add(V(0.15, 0.2, -0.3)); phLight.intensity = 0.25;
    cam(L3([-0.36, 1.1, 0.26], [-0.4, 1.08, 0.3], l / 2.6), [-0.62, 0.92, 0.69], 34, t, 0.003);
  } },
  { a: 36.5, f(t, l) { // "don't press anything"
    common(t); cheat(['front']);
    place(hero, ...heroDefault, { phoneR: 0.55, headPitch: t > 38.4 ? 0 : 0.25, headYaw: t > 38.4 ? -0.15 : 0 }, t);
    place(str, ...strDefault, { headPitch: 0.1, headYaw: 0.2 }, t); strEyes(t, 38.3);
    U.hero.phoneInner.visible = true; drawPhone(true, true);
    hero.updateMatrixWorld(true); const pp = hero.localToWorld(V(-0.03, 1.3, 0.34)); phLight.position.copy(pp).add(V(0, 0.08, 0.08)); phLight.intensity = 0.55;
    const hp = head(hero, _hv); const k = l / 3.4;
    cam(L3([0.42, 1.62, 1.35], [0.36, 1.63, 1.1], ease(k)), [hp.x - 0.12, hp.y - 0.02, hp.z - 0.1], 30, t);
  } },
  { a: 39.9, f(t, l) { // turns; he pulls something from his pocket
    common(t);
    const tk = seg(t, 40.2, 40.7);
    place(hero, ...heroDefault, { spineYaw: -0.55 * tk, headYaw: -1.0 * tk, headPitch: 0.05 }, t);
    hero.rotation.y = -0.35 * tk;
    const pk = seg(t, 40.9, 41.35) - seg(t, 41.5, 41.9), sk = seg(t, 41.5, 42.0);
    place(str, ...strDefault, { headPitch: 0.15, headYaw: 0.25, pocketR: pk, screwR: sk, fistR: sk }, t); strEyes(t, 0);
    U.str.screwInner.visible = t > 41.45;
    const k = l / 3.2; cam(L3([0.45, 1.45, 0.58], [0.42, 1.42, 0.52], ease(k)), [-0.5, 1.12, -0.36], 44, t);
  } },
  { a: 43.1, f(t, l) { // the screwdriver
    common(t);
    place(hero, ...heroDefault, { spineYaw: -0.55, headYaw: -1.0 }, t); hero.rotation.y = -0.35;
    place(str, ...strDefault, { headPitch: 0.25, headYaw: 0.25, screwR: 1, fistR: 1 }, t); strEyes(t, 0); U.str.screwInner.visible = true;
  }, post(t, l) { const sp = screwW.position;
    faceKey.position.copy(sp).add(V(0.3, 0.25, 0.25)); faceKey.intensity = 0.6;
    const k = l / 1.2; cam(L3([sp.x + 0.5, sp.y + 0.12, sp.z + 0.42], [sp.x + 0.4, sp.y + 0.1, sp.z + 0.33], ease(k)), [sp.x, sp.y + 0.05, sp.z], 30, t, 0.002); } },
  { a: 44.3, f(t, l) { // "I know how to open the panel… but stay away from it"
    common(t);
    place(hero, ...heroDefault, { spineYaw: -0.55, headYaw: -1.0 }, t); hero.rotation.y = -0.35;
    const pt = seg(t, 47.1, 47.5);
    place(str, ...strDefault, { headPitch: 0.1 - 0.05 * Math.sin(t * 5) * (t < 48.4 ? 1 : 0), headYaw: 0.35 - 0.2 * pt, screwR: 1 - pt * 0.4, pointR: 0, guardL: pt * 0 }, t);
    if (pt > 0) { const tgt = btnPos(H.panel); reach(str, 'L', V(lerp(-0.5, tgt.x + 0.12, pt), lerp(0.95, 1.3, pt), lerp(-0.1, 0.3, pt)), pt, { headPitch: 0.1, headYaw: 0.15, screwR: 0.6 }, t); }
    strEyes(t, 0); U.str.screwInner.visible = true;
    const sh = head(str, _hv); const k = l / 4.4;
    cam(L3([0.45, 1.6, 0.6], [0.4, 1.62, 0.5], ease(k)), [sh.x + 0.05, sh.y - 0.12, sh.z], 38, t);
  } },
  { a: 48.7, f(t, l) { // metal creaks above
    common(t);
    place(hero, ...heroDefault, { headPitch: -0.6, headYaw: -0.3 }, t); place(str, ...strDefault, { headPitch: -0.5, screwR: 1, fistR: 1 }, t); strEyes(t, 0); U.str.screwInner.visible = true;
    const creak = t > 49.8 ? Math.max(0, Math.sin((t - 49.8) * 7)) : 0;
    cam(L3([0.05, 0.85, 0.6], [0.05, 0.9, 0.55], l / 3.6), [-0.05, 1.95, -0.25], 62, t, 0.004);
    camShake(t, 0.002 + creak * 0.012);
    setDust(t, 48.7, t > 49.8 ? 0.35 : 0);
  } },
  { a: 52.3, f(t, l) { // drops a bit… and stops
    common(t); cheat(['front']);
    const drop = t > 52.9 && t < 53.5 ? 1 : 0, stop = clamp(1 - Math.abs(t - 54.0) / 0.4);
    const sl = seg(t, 52.9, 53.2) - seg(t, 54.3, 54.8) * 0.5;
    place(hero, ...heroDefault, { slump: sl, headPitch: -0.2, armL: [0.4 * sl, -0.3 * sl, 0.4 * sl], armR: [0.4 * sl, -0.3 * sl, 0.4 * sl] }, t);
    place(str, ...strDefault, { slump: sl * 0.6, screwR: 1, fistR: 1, headPitch: 0.1 }, t); strEyes(t, 0); U.str.screwInner.visible = true;
    const yo = -seg(t, 52.9, 53.3) * 0.12 + seg(t, 53.3, 54.0) * 0.05;
    cam([0.3, 1.38 + yo, 2.05], [-0.05, 1.35 + yo, -0.2], 42, t);
    camShake(t, 0.002 + drop * 0.02 + stop * 0.03, 1.5);
    setDust(t, 52.3, t > 52.9 ? clamp((55 - t) / 1) : 0);
  } },
  { a: 54.8, f(t, l) { // he takes a step closer
    common(t);
    place(hero, ...heroDefault, { spineYaw: -0.4, headYaw: -0.9, headPitch: 0.02 }, t); hero.rotation.y = -0.45;
    const k = seg(t, 55.1, 56.4); const [x, z] = walkTo([strDefault[0], strDefault[1]], [-0.2, -0.12], k);
    place(str, x, z, lerp(strDefault[2], 0.75, k), k > 0 && k < 1 ? { walk: t * 6.5, walkAmt: 0.7, screwR: 1, fistR: 1, headPitch: 0.1 } : { screwR: 1, fistR: 1, headPitch: 0.1 }, t); strEyes(t, 0); U.str.screwInner.visible = true;
    cheat(['right']); const kk = l / 2.1;
    cam(L3([1.75, 1.5, -0.05], [1.5, 1.5, -0.05], ease(kk)), [-0.05, 1.32, -0.05], 38, t);
  } },
  { a: 56.9, f(t, l) { // can't tell: help or not
    common(t);
    place(hero, ...heroDefault, { spineYaw: -0.4, headYaw: -0.9, headPitch: 0.02 }, t); hero.rotation.y = -0.45;
    place(str, -0.2, -0.12, 0.75, { screwR: 1, fistR: 1, headPitch: 0.12 }, t); strEyes(t, 0); U.str.screwInner.visible = true;
    const who = t < 58.1 ? str : hero; who.updateMatrixWorld(true); const hb = who.userData.B.Head; const hp = hb.getWorldPosition(new THREE.Vector3());
    const fwd = who === str ? V(Math.sin(str.rotation.y), 0, Math.cos(str.rotation.y)) : hb.getWorldDirection(new THREE.Vector3()); fwd.y = 0; fwd.normalize(); const sd = V(fwd.z, 0, -fwd.x);
    const k = t < 58.1 ? (t - 56.9) / 1.2 : (t - 58.1) / 2.1; const d = t < 58.1 ? lerp(1.0, 0.85, k) : lerp(0.7, 0.58, k);
    const cp = hp.clone().addScaledVector(fwd, d).addScaledVector(sd, t < 58.1 ? -0.15 : 0.1); cp.y += who === str ? 0.0 : 0.1;
    if (cp.z > 0.68) cheat(['front']); if (who === str) hero.visible = false;
    cam(cp.toArray(), [hp.x, hp.y + (who === str ? 0.02 : 0.08), hp.z], who === str ? 38 : 28, t, 0.002);
    if (who === str) { faceKey.position.copy(hp).addScaledVector(fwd, -0.25).addScaledVector(sd, 0.35); faceKey.position.y += 0.25; faceKey.intensity = 1.2; grade.uniforms.vig.value = 0.6; }
    else { faceKey.position.copy(hp).addScaledVector(fwd, 0.4).addScaledVector(sd, -0.2); faceKey.intensity = 0.35; }
  } },
  { a: 60.2, f(t, l) { // what would you do?
    common(t); cheat(['front']);
    place(hero, ...heroDefault, { spineYaw: -0.4, headYaw: -0.9 }, t); hero.rotation.y = -0.45;
    place(str, -0.2, -0.12, 0.75, { screwR: 1, fistR: 1, headPitch: 0.12 }, t); strEyes(t, 0); U.str.screwInner.visible = true;
    const a = 0.25 - l * 0.035; cam([Math.sin(a) * 2.3, 1.75, 0.0 + Math.cos(a) * 2.3], [0.0, 1.2, -0.1], 42, t);
  } },
  { a: 70.8, f(t, l) { /* end card is 2D */ } },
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
function bubble(text, x, y, k) {
  const s = back(k); if (s <= 0.01) return;
  font(50, 800); const w = Math.min(900, ctx.measureText(text).width + 70);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 18; rr(-w / 2, -60, w, 110, 34); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent';
  poly([-20, 48, 30, 48, -40, 100], '#fff');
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
function choiceUI(t) {
  const tk = clamp((t - 60.35) / 0.3); const left = Math.max(0, Math.ceil(10 - (t - 60.45)));
  ctx.save(); ctx.translate(540, 300); const tp = back(tk); ctx.scale(tp, tp);
  font(64, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillStyle = left <= 3 ? '#ff5544' : '#ff8a5c'; ctx.fillText(`0:${String(left).padStart(2, '0')}`, 0, 0);
  font(118, 900); const w1 = ctx.measureText('وش ').width, w2 = ctx.measureText('بتسوي؟').width, R = (w1 + w2) / 2;
  ctx.textAlign = 'right'; ctx.lineJoin = 'round'; ctx.lineWidth = 18; ctx.strokeStyle = '#000';
  ctx.strokeText('وش', R, 160); ctx.fillStyle = '#fff'; ctx.fillText('وش', R, 160);
  ctx.strokeText('بتسوي؟', R - w1, 160); ctx.fillStyle = '#ffc93c'; ctx.fillText('بتسوي؟', R - w1, 160);
  ctx.restore();
  const OPTS = [
    [61.76, 64.37, 'تبعد وتخليه يفتح اللوحة', '#7a4b22', '#c7843f'],
    [64.81, 67.84, 'تصارخ وتطق الباب', '#22355f', '#4d6fb8'],
    [68.39, 70.70, 'تفتح الباب بيدك وتطلع', '#1f6b3e', '#46b673'],
  ];
  const now = OPTS.findIndex(o => t >= o[0] - 0.1 && t < o[1] + 0.3);
  OPTS.forEach(([a, b, txt, c1, c2], i) => {
    const k = clamp((t - a + 0.15) / 0.35); if (k <= 0) return;
    const y = 760 + i * 220, x = lerp(1400, 540, easeOut(k)); const act = now === i; const s = act ? 1 + 0.03 * Math.sin(t * 10) : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; rr(-430, -78, 860, 156, 78); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = act ? 9 : 5; ctx.strokeStyle = act ? '#fff' : c2; ctx.stroke();
    circle(350, 0, 54, c2); font(62, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(['١', '٢', '٣'][i], 350, 22);
    font(54, 900); ctx.fillText(txt, -20, 18); ctx.restore();
  });
}
function endCard(t, l) {
  const g = ctx.createLinearGradient(0, 0, 0, OH); g.addColorStop(0, '#15161c'); g.addColorStop(1, '#0b0c10'); ctx.fillStyle = g; ctx.fillRect(0, 0, OW, OH);
  ctx.textAlign = 'center'; ctx.direction = 'rtl';
  const k1 = back(clamp(l / 0.4)); ctx.save(); ctx.translate(540, 640); ctx.scale(k1, k1);
  font(130, 900); ['١', '٢', '٣'].forEach((n, i) => { ctx.fillStyle = ['#c7843f', '#4d6fb8', '#46b673'][i]; ctx.fillText(n, 170 - i * 170, 0); }); ctx.restore();
  const k2 = back(clamp((l - 0.2) / 0.4)); ctx.save(); ctx.translate(540, 860); ctx.scale(k2, k2);
  rr(-70, -55, 140, 100, 30); ctx.fillStyle = '#fff'; ctx.fill(); poly([-30, 40, 10, 40, -40, 80], '#fff'); for (let i = -1; i <= 1; i++) circle(i * 34, -5, 10, '#15161c');
  font(66, 900); ctx.fillStyle = '#fff'; ctx.fillText('اكتب رقمك في التعليقات', 0, 170); ctx.restore();
  const k3 = back(clamp((t - 72.6) / 0.4));
  if (k3 > 0.01) { ctx.save(); ctx.translate(540, 1180); ctx.scale(k3, k3); font(58, 900); const w = ctx.measureText('الجواب في الجزء الثاني').width + 90; rr(-w / 2, -55, w, 110, 55); ctx.fillStyle = '#f2b632'; ctx.fill(); ctx.fillStyle = '#1b1406'; ctx.fillText('الجواب في الجزء الثاني', 0, 20); ctx.restore(); }
  const k4 = clamp((t - 74.8) / 0.5);
  if (k4 > 0) { ctx.globalAlpha = k4; font(150, 900); ctx.fillStyle = '#fff'; ctx.fillText('يتبع…', 540, 1500); font(48, 700); ctx.fillStyle = '#9aa0ad'; ctx.fillText('المصعد — الجزء الأول', 540, 1590); ctx.globalAlpha = 1; }
  ctx.globalAlpha = clamp((t - (DURATION - 0.8)) / 0.7); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, OW, OH); ctx.globalAlpha = 1;
}
function knocks(t) {
  if (t < 49.8 || t > 52.4) return; font(110, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl';
  for (const [mx, my, mt] of [[300, 640, 49.85], [780, 520, 50.6], [420, 900, 51.3]]) { const a = clamp((t - mt) / 0.12) * clamp((mt + 0.9 - t) / 0.3); if (a <= 0) continue;
    ctx.globalAlpha = a; ctx.save(); ctx.translate(mx, my); ctx.rotate(-0.15); ctx.lineWidth = 16; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.strokeText('طق!', 0, 0); ctx.fillStyle = '#ffd34d'; ctx.fillText('طق!', 0, 0); ctx.restore(); }
  ctx.globalAlpha = 1;
}

/* ================= frame ================= */
function frame(t) {
  t = clamp(t, 0, DURATION - 0.001);
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].a) i++;
  const s = SHOTS[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  if (t >= 70.8) { endCard(t, t - 70.8); return; }
  grade.uniforms.seed.value = (Math.floor(t * 30) % 97) * 0.731; grade.uniforms.fade.value = 0; grade.uniforms.red.value = 0;
  phLight.color.setHex(0x9fc0ff);
  s.f(t, t - s.a);
  holdProps(t);
  if (s.post) s.post(t, t - s.a);
  if (window.__camO) { const c = window.__camO; showParts('front', false); H.lobby.visible = false; camera.position.set(c[0], c[1], c[2]); camera.up.set(0, 1, 0); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6]; camera.updateProjectionMatrix(); }
  // start-of-film fade in
  if (t < 0.5) grade.uniforms.fade.value = 1 - t / 0.5;
  composer.render();
  ctx.drawImage(renderer.domElement, 0, 0, OW, OH);
  if (t >= 60.2) { ctx.fillStyle = `rgba(8,10,16,${0.62 * clamp((t - 60.2) / 0.3)})`; ctx.fillRect(0, 0, OW, OH); choiceUI(t); }
  for (const [a, b, txt, col, sy] of STICKERS) if (t >= a && t < b) { const o = clamp((b - t) / 0.18); sticker(txt, col, clamp((t - a) / 0.35) * (o < 1 ? o : 1), sy || 330); }
  if (t > 38.35 && t < 39.95) bubble('لا تضغط شي.', 470, 560, clamp((t - 38.35) / 0.3));
  if (t > 45.5 && t < 48.75) bubble('أنا أعرف أفتح اللوحة…', 470, 520, clamp((t - 45.5) / 0.3));
  if (t > 47.1 && t < 48.75) bubble('بس لازم تبعد عنها', 540, 690, clamp((t - 47.15) / 0.3));
  knocks(t);
  subtitle(t);
  const d = t - s.a; if (i > 0 && d < 0.07) { ctx.fillStyle = `rgba(0,0,0,${0.45 * (1 - d / 0.07)})`; ctx.fillRect(0, 0, OW, OH); }
}
window.renderAt = (t) => { frame(t); return true; };
window.__DURATION = DURATION;
window.__dbg = { THREE, W, E, C, hero, str, H, scene, camera, SHOTS };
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
