// الصوت من المطبخ — الجزء الأول (3D). Timeline synced to kitchen_voice.mp3
import * as THREE from 'three';
import * as W from './world.js';
import * as K from './bedroom.js';
import * as E from './engine.js';
import * as C from './chars.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const { V, clamp, lerp, ease, easeOut } = W;
const { scene, camera, renderer, composer, grade, bloom } = E;
if (E.EXPORT) document.body.classList.add('export');
const seg = (t, a, b) => ease((t - a) / (b - a));
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

/* ================= timing ================= */
const LINES = [
  [0.13, 1.80, 'الساعة ثلاث وربع الفجر.'],
  [2.52, 3.93, 'أمك تناديك من المطبخ…'],
  [4.30, 6.68, 'بس أمك… نايمة جنبك.'],
  [7.12, 8.97, 'أبوك مسافر، وأمك طلبت تنام عندها الليلة.'],
  [10.10, 12.99, 'البيت ساكت… ما فيه إلا صوت المكيف.'],
  [13.95, 17.29, 'تسمع اسمك مرة ثانية… بنفس صوتها بالضبط.'],
  [17.86, 19.59, 'تعال يا حبيبي… ساعدني.'],
  [20.56, 21.46, 'تلتفت لأمك…'],
  [22.00, 24.17, 'عيونها مغمضة… ونفَسها هادي.'],
  [24.92, 27.03, 'تحت الباب… نور المطبخ شغّال.'],
  [27.49, 29.67, 'وأنت متأكد إنك طفيته قبل لا تنام.'],
  [30.32, 31.78, 'تسمع صحون تتحرك…'],
  [32.30, 34.46, 'والصوت يقول: ليش ما ترد علي؟'],
  [35.12, 36.63, 'تمد يدك تبي تصحّيها…'],
  [37.15, 38.94, 'وجوالها يهتز على الكومدينة.'],
  [39.52, 41.11, 'رسالة… من رقم أبوك:'],
  [41.60, 42.88, 'لا تطلعون من الغرفة.'],
  [43.77, 44.59, 'الصوت سكت.'],
  [45.15, 46.70, 'وبعدها… خطوات.'],
  [47.13, 47.91, 'جاية للغرفة.'],
  [48.47, 50.26, 'تقرب… وتقرب…'],
  [50.72, 51.69, 'وتوقف عند الباب.'],
  [52.02, 54.05, 'ومقبض الباب… يبدأ يتحرك.'],
  [54.39, 56.78, 'لو كنت مكانه… وش بتسوي؟'],
  [57.31, 60.69, ''], [61.20, 63.16, ''], [63.64, 66.35, ''], [66.79, 69.93, ''],
];
const DURATION = 72.5, CHOICE_AT = 54.3, END_AT = 66.6;
const STICKERS = [
  [0.35, 2.3, '٣:١٥ الفجر', 'red'],
  [5.85, 7.1, 'نايمة جنبك؟!', 'red', 470],
  [7.3, 9.8, 'أبوك مسافر ✈', 'navy'],
  [27.6, 29.8, 'قبل لا تنام', 'navy'],
  [39.6, 41.4, 'رسالة من أبوك', 'navy'],
];
const OPTS = [
  [57.31, 60.69, 'تفتح الباب وتشوف مين', '#7a4b22', '#c7843f'],
  [61.20, 63.16, 'تصحّي أمك بسرعة', '#22355f', '#4d6fb8'],
  [63.64, 66.35, 'تقفل الباب وتتصل على أبوك', '#1f6b3e', '#46b673'],
];

/* ================= setup ================= */
const out = document.getElementById('out'), ctx = out.getContext('2d');
const OW = 1080, OH = 1920;
E.sizeTo(E.RW, E.RH);
await document.fonts.load('900 40px Cairo'); await document.fonts.load('800 40px Cairo'); await document.fonts.load('300 40px Cairo');
await E.loadEnv(); await W.loadTextures(); W.buildMaterials(); K.buildMaterialsK();
scene.environment = E.envNight || E.envStudio; scene.environmentIntensity = 0.12; scene.background = new THREE.Color(0x020203);
const room = K.buildBedroom(); scene.add(room); const R = room.userData.H;
const kitchen = K.buildKitchen(); scene.add(kitchen); const KH = kitchen.userData.H;
const MD = await C.loadModels();
const momGl = await new GLTFLoader().loadAsync('models/mom.glb');
const hero = C.makeHero(MD.clark); scene.add(hero); C.fixAttachments(hero);
const mom = K.makeMom(momGl, 'lying'); scene.add(mom);
const ghost = K.makeMom(momGl, 'standing'); scene.add(ghost);
const handHero = C.makeHero(MD.clark); scene.add(handHero); C.fixAttachments(handHero); // the hero earlier tonight (switch flashback)
const U = { hero: hero.userData, mom: mom.userData, ghost: ghost.userData };
hero.userData.phoneInner.visible = false; handHero.userData.phoneInner.visible = false;

// mom lies on her right side facing the hero: her up → -z, her front → +x
{ const m = new THREE.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, -1), V(1, 0, 0)); mom.quaternion.setFromRotationMatrix(m); mom.position.set(-0.47, K.ROOM.MT + 0.15, 0.98); }
// hero lies on his back, head on the pillow
const HERO_POS = V(0.4, K.ROOM.MT + 0.08, 0.9);
function layHero(p = {}, t = 0) { C.pose(hero, p, t); hero.position.copy(HERO_POS); hero.rotation.set(-Math.PI / 2, 0, 0); hero.userData.lastP = p; }
ghost.position.set(K.KX + 0.1, 0, -0.62); ghost.rotation.y = Math.PI;
const gB = U.ghost.B, mB = U.mom.B;

/* ================= helpers ================= */
const _hv = new THREE.Vector3();
let upZ = false;
function cam(p, look, fov, t = 0, hand = 0.004, roll = 0) {
  const n1 = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.4, n2 = Math.cos(t * 0.7 + 2) * 0.6 + Math.sin(t * 1.9) * 0.4;
  camera.position.set(p[0] + n1 * hand, p[1] + n2 * hand, p[2]);
  if (upZ) camera.up.set(Math.sin(roll), 0, -Math.cos(roll)); else camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(look[0] + n2 * hand * 0.5, look[1] + n1 * hand * 0.5, look[2]); camera.fov = fov; camera.updateProjectionMatrix();
}
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
const head = (ch) => ch.userData.B.Head.getWorldPosition(new THREE.Vector3());
const momHead = () => { mom.updateMatrixWorld(true); return mB.head.getWorldPosition(new THREE.Vector3()).add(V(0.075, 0.0, -0.075)); }; // face centre
function reach(ch, side, target, w, base = {}, t = 0, key = '') {
  if (w <= 0) return; ch.updateMatrixWorld(true);
  const k = key || [target.x, target.y, target.z, side].map(v => typeof v === 'number' ? v.toFixed(3) : v).join(',');
  const sol = C.solveArm(ch, side, target, base, k).v;
  ch.userData.lastP = { ...base, [side === 'L' ? 'armL' : 'armR']: sol.map(v => v * w) }; C.pose(ch, ch.userData.lastP, t);
}
function ghostHead(yaw) { gB.head.quaternion.copy(U.ghost.headRest); gB.head.rotateY(yaw); }
const DOOR = K.ROOM.DOOR, Z1 = K.ROOM.Z1;
// shadows of feet under the door
function feetAt(t) {
  if (t < 45.9) return [];
  const steps = []; // approach from the right of the corridor, stop centred at 50.72
  const pos = t < 50.7 ? lerp(0.78, 0.5, seg(t, 46.0, 50.7)) : 0.5; const near = t < 50.7 ? lerp(0.35, 1, seg(t, 46.0, 50.7)) : 1;
  const ph = t < 50.7 ? Math.sin(t * 6.5) : 0;
  steps.push({ x: pos - 0.09 + ph * 0.03, a: 0.9 * near, w: 0.08 + 0.06 * near }, { x: pos + 0.09 - ph * 0.03, a: 0.9 * near, w: 0.08 + 0.06 * near });
  return steps;
}
function common(t, o = {}) {
  room.visible = o.set !== 'kitchen'; kitchen.visible = o.set === 'kitchen';
  hero.visible = room.visible; mom.visible = room.visible; ghost.visible = o.set === 'kitchen'; handHero.visible = false;
  ghost.visible = o.set === 'kitchen' && !o.noGhost;
  const lit = o.gapOn ?? 1;
  R.gap.visible = R.spill.visible = lit > 0; R.gapLight.intensity = 0.0 * lit;
  K.drawGap(R, feetAt(t), t);
  R.lever.rotation.z = o.lever || 0;
  R.vane.rotation.x = 0.5 + Math.sin(t * 0.8) * 0.06;
  R.curtain.rotation.z = Math.sin(t * 0.9) * 0.015;
  R.setBlanket(Math.sin(t * 1.5) * 0.012);
  R.setClock(t < 37 ? '3:15' : '3:16');
  R.phoneLight.intensity = 0; K.drawPhone(R, { on: 0, key: 'off' }, t); R.phone.position.x = -1.04;
  grade.uniforms.vig.value = 0.42; grade.uniforms.red.value = 0; bloom.strength = 0.35;
  scene.environmentIntensity = 0.12;
  KH.setOn(1); KH.plates.forEach((p, i) => { p.rotation.z = 0; p.position.y = 1.02; });
  ghostHead(0);
  layHero(o.hp || {}, t);
}
function phoneState(t) {
  if (t < 37.2) return { on: 0, key: 'off' };
  const msg = t > 37.25 ? 1 : 0, text = t > 41.55;
  return { on: 1, msg, text, key: 'on' + msg + text };
}

/* ================= shots ================= */
const SHOTS = [
  { a: 0, f(t, l) { // 3:15 — the clock, then his eyes open
    common(t);
    if (t < 1.2) { const cp = wpos(R.clock); cam(L3([cp.x - 0.05, cp.y + 0.06, cp.z + 0.3], [cp.x - 0.04, cp.y + 0.05, cp.z + 0.22], l / 1.2), [cp.x, cp.y + 0.035, cp.z], 32, t, 0.001); }
    else { layHero({ headYaw: 0.05 }, t); const hp = head(hero); upZ = true; cam(L3([hp.x + 0.03, hp.y + 0.45, hp.z + 0.18], [hp.x + 0.02, hp.y + 0.33, hp.z + 0.12], ease((t - 1.2) / 1.2)), [hp.x, hp.y, hp.z], 36, t, 0.002, 0); }
  } },
  { a: 2.4, f(t, l) { // the door: a strip of kitchen light underneath
    common(t); const k = l / 1.85;
    cam(L3([0.55, 0.95, -0.35], [0.6, 0.9, -0.1], ease(k)), [DOOR.x, 0.6, Z1], 46, t);
  } },
  { a: 4.25, f(t, l) { // …but mom is asleep right next to you
    const turn = seg(t, 4.35, 5.2);
    common(t, { hp: { headYaw: 0.95 * turn } });
    const mh = momHead();
    if (t < 5.8) { const hp = head(hero); cam(L3([hp.x + 0.3, hp.y + 0.4, hp.z - 0.1], [hp.x + 0.22, hp.y + 0.36, hp.z - 0.08], l / 1.5), L3([hp.x, hp.y, hp.z], [mh.x, mh.y, mh.z], seg(t, 4.5, 5.6)), 40, t, 0.002); }
    else { const k = (t - 5.8) / 1.3; cam(L3([mh.x + 0.6, mh.y + 0.16, mh.z + 0.02], [mh.x + 0.36, mh.y + 0.08, mh.z + 0.0], ease(k)), [mh.x, mh.y - 0.01, mh.z], 34, t, 0.0015); }
  } },
  { a: 7.1, f(t, l) { // dad is travelling — top-down over the bed
    common(t, { hp: { headYaw: 0.3 } }); const k = l / 2.8;
    upZ = true; cam([0.0, 2.75 - k * 0.25, 0.45 + k * 0.1], [0.0, 0.6, -0.15], 50, t, 0.002, -0.12 + k * 0.2);
  } },
  { a: 9.9, f(t, l) { // only the hum of the AC
    common(t); const ap = wpos(R.ac); const k = l / 3.7;
    if (t < 11.5) cam(L3([-1.5, 1.35, 1.9], [-1.35, 1.38, 1.75], ease(k * 3.7 / 1.6)), [ap.x, ap.y - 0.25, ap.z], 42, t, 0.002);
    else cam(L3([-1.7, 1.55, 2.9], [-1.6, 1.5, 2.7], (t - 11.5) / 2.1), [0.1, 0.65, 0.3], 44, t, 0.003);
  } },
  { a: 13.6, f(t, l) { // your name again… in exactly her voice
    common(t, { hp: { headYaw: 0.05, headPitch: -0.15 * seg(t, 15.7, 16.4) } });
    const hp = head(hero); const k = l / 4.0; upZ = true;
    cam(L3([hp.x + 0.03, hp.y + 0.6, hp.z + 0.2], [hp.x + 0.02, hp.y + 0.3, hp.z + 0.1], ease(k)), [hp.x, hp.y, hp.z], 36, t, 0.0015);
  } },
  { a: 17.6, f(t, l) { // "come, darling… help me"
    common(t); const k = l / 2.6;
    cam(L3([DOOR.x - 0.25, 0.12, Z1 - 1.3], [DOOR.x - 0.2, 0.1, Z1 - 0.9], ease(k)), [DOOR.x, 0.08, Z1], 44, t, 0.002);
  } },
  { a: 20.2, f(t, l) { // you look at her: eyes closed, breathing slowly
    const turn = seg(t, 20.4, 21.2);
    common(t, { hp: { headYaw: 0.95 * turn } });
    R.setBlanket(Math.sin(t * 1.5) * 0.035);
    const mh = momHead();
    if (t < 21.9) { const hp = head(hero); cam([hp.x - 0.02, hp.y + 0.26, hp.z + 0.5], L3([DOOR.x, 0.8, Z1], [mh.x, mh.y, mh.z], seg(t, 20.3, 21.4)), 38, t, 0.002); }
    else if (t < 23.3) { const k = (t - 21.9) / 1.4; cam(L3([mh.x + 0.4, mh.y + 0.06, mh.z - 0.02], [mh.x + 0.28, mh.y + 0.04, mh.z - 0.02], ease(k)), [mh.x, mh.y - 0.005, mh.z], 30, t, 0.001); }
    else { const k = (t - 23.3) / 1.3; cam(L3([0.15, 0.98, 0.95], [0.12, 0.96, 0.85], k), [-0.45, 0.8, 0.0], 40, t, 0.0015); }
  } },
  { a: 24.6, f(t, l) { // under the door the kitchen light is on
    common(t);
    if (t < 27.3) { const k = l / 2.7; bloom.strength = 0.15; cam(L3([DOOR.x - 0.1, 0.09, Z1 - 0.95], [DOOR.x - 0.05, 0.08, Z1 - 0.65], ease(k)), [DOOR.x, 0.03, Z1], 42, t, 0.0015); }
    else if (t < 29.75) { // flashback: you switched it off before bed
      common(t, { set: 'kitchen', noGhost: true }); const on = t < 28.45 ? 1 : 0; KH.setOn(on ? 1 : 0.05);
      handHero.visible = true; handHero.position.set(K.KX - 1.45, 0, 1.75); handHero.rotation.set(0, -Math.PI / 2 + 0.3, 0); C.pose(handHero, {}, t);
      const sp = wpos(KH.toggle); const w = seg(t, 27.6, 28.3) * (1 - seg(t, 28.9, 29.5));
      reach(handHero, 'R', sp.clone().add(V(0.03, 0, 0)), w, {}, t, 'sw' + w.toFixed(2));
      cam(L3([K.KX - 0.85, 1.5, 1.2], [K.KX - 0.95, 1.48, 1.25], (t - 27.3) / 2.4), [sp.x, sp.y - 0.05, sp.z + 0.05], 46, t, 0.002);
    } else { const k = (t - 29.75) / 0.6; cam([DOOR.x - 0.05, 0.05, Z1 - 0.6], [DOOR.x, 0.02, Z1], 42, t, 0.0015); }
  } },
  { a: 29.9, f(t, l) { // dishes moving… "why don't you answer me?"
    common(t, { set: 'kitchen' });
    KH.plates.forEach((p, i) => { const j = t > 30.3 && t < 32.2 ? Math.sin(t * 40 + i * 2) * 0.03 : 0; p.rotation.z = j; p.position.y = 1.02 + Math.abs(j) * 0.08; });
    // she stops… then turns her head towards the hallway (never towards us fully)
    ghostHead(seg(t, 33.55, 34.5) * 0.55);
    gB.spine_03 && gB.spine_03.rotation.set(0, 0, 0);
    const k = l / 5.0; cam(L3([K.KX - 0.35, 1.5, 2.6], [K.KX - 0.2, 1.48, 1.55], ease(k)), [K.KX + 0.1, 1.35, -0.7], 42, t, 0.003);
    grade.uniforms.vig.value = 0.55;
  } },
  { a: 34.9, f(t, l) { // you reach out to wake her
    common(t, { hp: { headYaw: 0.9 } });
    const sh = wpos(mB.upperarm_l).add(V(0.06, 0.06, 0.03)); const w = seg(t, 35.1, 36.6);
    reach(hero, 'L', sh, w, { headYaw: 0.9 }, t, 'wk' + w.toFixed(2));
    hero.position.copy(HERO_POS); hero.rotation.set(-Math.PI / 2, 0, 0);
    const k = l / 2.1; cam(L3([0.75, 1.45, -0.88], [0.7, 1.4, -0.82], ease(k)), [-0.1, 0.72, -0.45], 46, t, 0.002);
  } },
  { a: 37.0, f(t, l) { // the phone buzzes on the nightstand
    common(t, { hp: { headYaw: 0.9 } });
    const st = phoneState(t); K.drawPhone(R, st, t);
    const buzz = t > 37.2 && ((t - 37.2) % 1.1) < 0.45 && t < 41.4; R.phone.position.x = -1.04 + (buzz ? Math.sin(t * 160) * 0.0015 : 0);
    R.phoneLight.intensity = st.on ? 0.9 : 0;
    reach(hero, 'L', wpos(mB.upperarm_l).add(V(0.06, 0.06, 0.03)), 1, { headYaw: 0.9 }, t, 'wk1');
    hero.position.copy(HERO_POS); hero.rotation.set(-Math.PI / 2, 0, 0);
    const pp = wpos(R.phone);
    if (t < 39.4) { const k = l / 2.4; cam(L3([pp.x + 0.45, pp.y + 0.3, pp.z + 0.5], [pp.x + 0.3, pp.y + 0.22, pp.z + 0.35], ease(k)), [pp.x, pp.y, pp.z], 36, t, 0.002); }
    else { const k = (t - 39.4) / 4.2; cam(L3([pp.x + 0.02, pp.y + 0.3, pp.z + 0.04], [pp.x + 0.015, pp.y + 0.22, pp.z + 0.03], ease(k)), [pp.x, pp.y, pp.z], 34, t, 0.001, -0.25); }
  } },
  { a: 43.6, f(t, l) { // the voice stops
    common(t, { hp: { headYaw: 0.25, headPitch: -0.1 } }); R.phoneLight.intensity = 0.6; K.drawPhone(R, phoneState(t), t);
    const hp = head(hero); const k = l / 1.5; upZ = true;
    cam(L3([hp.x + 0.02, hp.y + 0.45, hp.z + 0.05], [hp.x + 0.02, hp.y + 0.38, hp.z + 0.04], k), [hp.x, hp.y, hp.z], 34, t, 0.001);
  } },
  { a: 45.0, f(t, l) { // then… footsteps, coming to the room
    common(t, { hp: { headYaw: 0.1, headPitch: -0.3 } });
    const k = l / 3.0; bloom.strength = 0.15; cam(L3([DOOR.x - 0.12, 0.09, Z1 - 1.0], [DOOR.x - 0.1, 0.08, Z1 - 0.7], ease(k)), [DOOR.x, 0.03, Z1], 40, t, 0.0015);
  } },
  { a: 48.0, f(t, l) { // closer… and closer…
    common(t, { hp: { headYaw: 0.05, headPitch: -0.45 } });
    if (t < 49.4) { const hp = head(hero); upZ = true; cam(L3([hp.x + 0.02, hp.y + 0.36, hp.z + 0.1], [hp.x + 0.02, hp.y + 0.3, hp.z + 0.09], l / 1.4), [hp.x, hp.y + 0.02, hp.z + 0.05], 32, t, 0.0015); }
    else { bloom.strength = 0.15; cam(L3([DOOR.x - 0.05, 0.08, Z1 - 0.75], [DOOR.x - 0.04, 0.07, Z1 - 0.55], (t - 49.4) / 1.1), [DOOR.x, 0.03, Z1], 42, t, 0.0015); }
  } },
  { a: 50.5, f(t, l) { // …and stops at the door
    common(t, { hp: { headPitch: -0.45 } }); const k = l / 1.4;
    cam(L3([DOOR.x - 0.6, 0.5, Z1 - 2.4], [DOOR.x - 0.5, 0.55, Z1 - 2.1], k), [DOOR.x, 0.4, Z1], 44, t, 0.002);
  } },
  { a: 51.9, f(t, l) { // the handle starts to move
    const lv = t > 53.1 ? seg(t, 53.1, 54.4) * 0.55 + Math.sin(t * 30) * 0.01 : 0;
    common(t, { lever: lv, hp: { headPitch: -0.45 } });
    const hp = wpos(R.handle); const k = l / 2.4;
    cam(L3([hp.x - 0.3, hp.y + 0.05, hp.z - 0.6], [hp.x - 0.22, hp.y + 0.03, hp.z - 0.42], ease(k)), [hp.x - 0.03, hp.y, hp.z], 36, t, 0.0015);
  } },
  { a: CHOICE_AT, f(t, l) { // what would you do? (door seen from the bed)
    const lv = 0.55 + Math.sin(t * 2.3) * 0.08 + Math.sin(t * 31) * 0.01;
    common(t, { lever: lv, hp: { headPitch: -0.45 } });
    cam(L3([0.35, 1.05, -0.55], [0.4, 1.02, -0.4], clamp(l / 12)), [DOOR.x - 0.2, 0.9, Z1], 46, t, 0.003);
  } },
  { a: END_AT, f() {} },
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
function whisper(text, x, y, k, t) { // the voice from the kitchen: shaky, warm
  if (k <= 0) return; font(64, 900); ctx.save(); ctx.translate(x + Math.sin(t * 23) * 2, y + Math.cos(t * 19) * 2); ctx.globalAlpha = k;
  ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.shadowColor = 'rgba(255,150,60,.9)'; ctx.shadowBlur = 30; ctx.fillStyle = '#ffd9a8'; ctx.fillText(text, 0, 0);
  ctx.shadowColor = 'transparent'; ctx.restore(); ctx.globalAlpha = 1;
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
  const tk = clamp((t - (CHOICE_AT + 0.1)) / 0.3); const left = Math.max(0, Math.ceil(10 - (t - 56.0)));
  ctx.save(); ctx.translate(540, 300); const tp = back(tk); ctx.scale(tp, tp);
  font(64, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillStyle = left <= 3 ? '#ff5544' : '#ff8a5c'; ctx.fillText(`0:${String(Math.min(10, left)).padStart(2, '0')}`, 0, 0);
  font(118, 900); const w1 = ctx.measureText('وش ').width, w2 = ctx.measureText('بتسوي؟').width, Rr = (w1 + w2) / 2;
  ctx.textAlign = 'right'; ctx.lineJoin = 'round'; ctx.lineWidth = 18; ctx.strokeStyle = '#000';
  ctx.strokeText('وش', Rr, 160); ctx.fillStyle = '#fff'; ctx.fillText('وش', Rr, 160);
  ctx.strokeText('بتسوي؟', Rr - w1, 160); ctx.fillStyle = '#ffc93c'; ctx.fillText('بتسوي؟', Rr - w1, 160);
  ctx.restore();
  const now = OPTS.findIndex(o => t >= o[0] - 0.1 && t < o[1] + 0.3);
  OPTS.forEach(([a, b, txt, c1, c2], i) => {
    const k = clamp((t - a + 0.15) / 0.35); if (k <= 0) return;
    const y = 760 + i * 220, x = lerp(1400, 540, easeOut(k)); const act = now === i; const s = act ? 1 + 0.03 * Math.sin(t * 10) : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; rr(-430, -78, 860, 156, 78); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = act ? 9 : 5; ctx.strokeStyle = act ? '#fff' : c2; ctx.stroke();
    circle(350, 0, 54, c2); font(62, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(['١', '٢', '٣'][i], 350, 22);
    let fs = 52; font(fs, 900); while (ctx.measureText(txt).width > 640 && fs > 36) { fs -= 2; font(fs, 900); } ctx.fillText(txt, -30, 18); ctx.restore();
  });
}
function endCard(t, l) {
  const g = ctx.createLinearGradient(0, 0, 0, OH); g.addColorStop(0, '#15161c'); g.addColorStop(1, '#0b0c10'); ctx.fillStyle = g; ctx.fillRect(0, 0, OW, OH);
  ctx.textAlign = 'center'; ctx.direction = 'rtl';
  // a door with light underneath and two feet shadows
  const k0 = back(clamp(l / 0.4)); ctx.save(); ctx.translate(540, 470); ctx.scale(k0, k0);
  rr(-130, -230, 260, 440, 8); ctx.fillStyle = '#23252c'; ctx.fill(); ctx.strokeStyle = '#3a3d47'; ctx.lineWidth = 8; ctx.stroke();
  circle(90, 10, 12, '#9aa0ad'); ctx.fillStyle = '#ffb35c'; ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 40; ctx.fillRect(-130, 214, 260, 12); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#0b0c10'; ctx.fillRect(-48, 214, 32, 12); ctx.fillRect(16, 214, 32, 12); ctx.restore();
  const k1 = back(clamp((l - 0.15) / 0.4)); ctx.save(); ctx.translate(540, 860); ctx.scale(k1, k1);
  font(130, 900); ['١', '٢', '٣'].forEach((n, i) => { ctx.fillStyle = ['#c7843f', '#4d6fb8', '#46b673'][i]; ctx.fillText(n, 170 - i * 170, 0); }); ctx.restore();
  const k2 = back(clamp((l - 0.3) / 0.4)); ctx.save(); ctx.translate(540, 1050); ctx.scale(k2, k2);
  rr(-70, -55, 140, 100, 30); ctx.fillStyle = '#fff'; ctx.fill(); poly([-30, 40, 10, 40, -40, 80], '#fff'); for (let i = -1; i <= 1; i++) circle(i * 34, -5, 10, '#15161c');
  font(66, 900); ctx.fillStyle = '#fff'; ctx.fillText('اكتب رقمك في التعليقات', 0, 170); ctx.restore();
  const k3 = back(clamp((t - 68.45) / 0.4));
  if (k3 > 0.01) { ctx.save(); ctx.translate(540, 1370); ctx.scale(k3, k3); font(58, 900); const w = ctx.measureText('الجواب في الجزء الثاني').width + 90; rr(-w / 2, -55, w, 110, 55); ctx.fillStyle = '#f2b632'; ctx.fill(); ctx.fillStyle = '#1b1406'; ctx.fillText('الجواب في الجزء الثاني', 0, 20); ctx.restore(); }
  const k4 = clamp((t - 70.1) / 0.5);
  if (k4 > 0) { ctx.globalAlpha = k4; font(130, 900); ctx.fillStyle = '#fff'; ctx.fillText('يتبع…', 540, 1640); font(48, 700); ctx.fillStyle = '#9aa0ad'; ctx.fillText('الصوت من المطبخ — الجزء الأول', 540, 1720); ctx.globalAlpha = 1; }
  ctx.globalAlpha = clamp((t - (DURATION - 0.8)) / 0.7); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, OW, OH); ctx.globalAlpha = 1;
}

/* ================= frame ================= */
function frame(t) {
  t = clamp(t, 0, DURATION - 0.001);
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].a) i++;
  const s = SHOTS[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none';
  if (t >= END_AT) { endCard(t, t - END_AT); return; }
  grade.uniforms.seed.value = (Math.floor(t * 30) % 97) * 0.731; grade.uniforms.fade.value = 0;
  upZ = false; s.f(t, t - s.a);
  if (window.__camO) { const c = window.__camO; camera.position.set(c[0], c[1], c[2]); camera.up.set(0, 1, 0); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6]; camera.updateProjectionMatrix(); }
  if (t < 0.35) grade.uniforms.fade.value = 1 - t / 0.35;
  composer.render();
  const flash = t >= 27.3 && t < 29.75; // flashback in black & white
  if (flash) ctx.filter = 'grayscale(1) contrast(1.15)';
  ctx.drawImage(renderer.domElement, 0, 0, OW, OH); ctx.filter = 'none';
  if (flash) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, 0, OW, OH); }
  if (t >= CHOICE_AT) { ctx.fillStyle = `rgba(8,10,16,${0.62 * clamp((t - CHOICE_AT) / 0.3)})`; ctx.fillRect(0, 0, OW, OH); choiceUI(t); }
  for (const [a, b, txt, col, sy] of STICKERS) if (t >= a && t < b) { const o = clamp((b - t) / 0.18); sticker(txt, col, clamp((t - a) / 0.35) * (o < 1 ? o : 1), sy || 330); }
  whisper('يا حبيبي…', 540, 620, clamp((t - 2.5) / 0.3) * clamp((4.1 - t) / 0.3), t);
  whisper('تعال يا حبيبي… ساعدني', 540, 620, clamp((t - 17.85) / 0.3) * clamp((20.0 - t) / 0.3), t);
  whisper('ليش ما ترد علي؟', 540, 560, clamp((t - 33.55) / 0.3) * clamp((34.9 - t) / 0.3), t);
  subtitle(t);
  const d = t - s.a; if (i > 0 && d < 0.07) { ctx.fillStyle = `rgba(0,0,0,${0.45 * (1 - d / 0.07)})`; ctx.fillRect(0, 0, OW, OH); }
}
window.renderAt = (t) => { frame(t); return true; };
window.__DURATION = DURATION;
window.__dbg = { THREE, W, K, E, C, hero, mom, ghost, R, KH, scene, camera, SHOTS };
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
