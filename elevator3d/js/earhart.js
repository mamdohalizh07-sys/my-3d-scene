// الرحلة التي لم تعد — أميليا إيرهارت (3D). Timeline synced to earhart_voice.mp3
import * as THREE from 'three';
import * as W from './world.js';
import * as P from './pacific.js';
import * as E from './engine.js';
import * as C from './chars.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const { clamp, lerp, ease, easeOut, rng } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { scene, camera, renderer, composer, grade, bloom } = E;
if (E.EXPORT) document.body.classList.add('export');
const seg = (t, a, b) => ease((t - a) / (b - a));
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

/* ================= timing ================= */
const LINES = [
  [2.37, 4.89, ''],
  [6.42, 10.95, 'هذي آخر كلمات قالتها أشهر طيارة في العالم… وبعدها اختفت.'],
  [11.40, 11.95, 'أميليا إيرهارت.'],
  [12.39, 19.51, 'سنة ١٩٣٧… كانت بتصير أول امرأة تلف العالم بطيارة.'],
  [20.01, 22.89, 'ما بقى لها إلا آخر جزء… وهو الأصعب.'],
  [23.42, 26.58, 'طلعت من غينيا الجديدة، ومعها الملاح فريد نونان.'],
  [27.04, 30.52, 'قدامهم أكثر من أربعة آلاف كيلو فوق المحيط…'],
  [30.92, 33.51, 'والهدف جزيرة صغيرة اسمها هاولاند.'],
  [34.05, 35.56, 'طولها ثلاث كيلو بس.'],
  [35.93, 39.38, 'عند الجزيرة، سفينة خفر سواحل تنتظرها على الراديو.'],
  [39.76, 43.89, 'الساعة سبعة الصبح… صوتها يوصل قوي. يعني إنها قريبة.'],
  [44.31, 49.24, 'تقول: «لازم إننا فوقكم… بس ما نشوفكم. والوقود قاعد يخلص.»'],
  [49.62, 52.50, 'السفينة ترد عليها… بس هي ما تسمعهم.'],
  [53.01, 55.18, 'الساعة ثمان وثلاث وأربعين دقيقة…'],
  [55.63, 61.97, 'آخر رسالة: «إحنا على الخط ١٥٧، ٣٣٧… رايحين شمال وجنوب.»'],
  [62.53, 64.43, 'وبعدها… صمت.'],
  [64.94, 67.64, 'سفن وطيارات دورت عليها أسابيع…'],
  [68.10, 71.03, 'لا طيارة… ولا جثة… ولا قطعة حديد.'],
  [71.63, 73.21, 'النظرية الأولى… الأبسط:'],
  [73.70, 76.68, 'الوقود خلص، وطاحت في المحيط قريب من الجزيرة.'],
  [77.11, 80.33, 'وفيه فريق للحين يمشط قاع البحر هناك بالسونار.'],
  [80.72, 82.44, 'النظرية الثانية… الأغرب:'],
  [82.90, 87.02, 'بعد أسبوع، طيارات البحرية مرت فوق جزيرة مهجورة جنوب هاولاند…'],
  [87.48, 90.03, 'وشافوا آثار إن أحد كان عايش هناك.'],
  [90.39, 94.57, 'وبعد ثلاث سنين… لقوا في نفس الجزيرة عظام جنب بقايا نار.'],
  [94.92, 98.17, 'وجنبها جزمة امرأة… وصندوق أداة ملاحة.'],
  [98.62, 101.55, 'العظام انرسلت لطبيب… وبعدها ضاعت.'],
  [102.07, 103.38, 'ولا أحد يعرف وينها إلى اليوم.'],
  [103.55, 105.43, 'النظرية الثالثة… الأخطر:'],
  [105.78, 108.86, 'إنها نزلت في جزر يحكمها اليابانيين…'],
  [109.24, 110.77, 'وأخذوها على إنها جاسوسة.'],
  [111.22, 114.68, 'بس اليابان تقول: ما عندنا أي سجل إنها كانت عندنا.'],
  [115.17, 118.28, 'وقبل شهرين بس… رجعت بعثة للجزيرة المهجورة.'],
  [118.69, 120.06, 'ورجعت… بدون دليل.'],
  [120.55, 124.03, 'تسعين سنة تقريبًا… وأميليا للحين ما وصلت.'],
  [124.69, 125.77, ''],
  [126.27, 127.74, ''], [128.26, 130.50, ''], [131.18, 132.89, ''], [133.37, 134.73, ''],
];
const DURATION = 137.0, CHOICE_AT = 124.5, END_AT = 133.2;
const STICKERS = [
  [12.35, 14.0, '١٩٣٧', 'navy', 500],
  [20.1, 22.2, 'آخر مرحلة', 'navy'], [22.3, 23.1, 'الأصعب', 'red'],
  [23.45, 24.95, 'لاي — غينيا الجديدة', 'navy'], [25.0, 26.7, 'فريد نونان — الملاح', 'navy'],
  [28.6, 30.7, '٤١١٣ كم', 'navy'],
  [31.8, 33.6, 'جزيرة هاولاند', 'navy'], [34.05, 35.7, '٣ كم بس', 'red'],
  [36.0, 37.6, 'السفينة إيتاسكا', 'navy'],
  [39.8, 41.1, '٧:٤٢ صباحًا', 'navy'],
  [47.95, 49.4, 'الوقود ينفد', 'red'],
  [53.05, 55.3, '٨:٤٣ صباحًا', 'navy'],
  [82.95, 84.4, 'بعد أسبوع', 'navy'], [84.5, 87.1, 'جزيرة غاردنر', 'navy'],
  [87.6, 90.1, 'آثار سكن', 'navy'],
  [90.4, 91.9, '١٩٤٠', 'navy'],
  [94.95, 96.6, 'جزمة امرأة', 'navy'], [96.85, 98.3, 'صندوق سكستانت', 'navy'],
  [105.85, 108.9, 'جزر مارشال', 'navy'], [109.3, 110.85, 'جاسوسة؟', 'red'],
  [115.2, 118.3, 'أكتوبر ٢٠٢٦', 'navy'], [118.7, 120.2, 'بدون دليل', 'red'],
];
const THEORIES = [[71.45, 73.4, '١', 'المحيط', '#22355f', '#4d6fb8'], [80.65, 82.6, '٢', 'الجزيرة المهجورة', '#1f6b3e', '#46b673'], [103.45, 105.55, '٣', 'اليابانيين', '#7a2222', '#d0574f']];
const OPTS = [[126.27, 127.74, 'طاحت في المحيط', '#22355f', '#4d6fb8'], [128.26, 130.50, 'عاشت على الجزيرة لين ماتت', '#1f6b3e', '#46b673'], [131.18, 132.89, 'أخذوها اليابانيين', '#7a2222', '#d0574f']];

/* ================= setup ================= */
const out = document.getElementById('out'), ctx = out.getContext('2d');
const OW = 1080, OH = 1920;
E.sizeTo(E.RW, E.RH); camera.near = 0.05; camera.far = 120000; camera.updateProjectionMatrix();
await document.fonts.load('900 40px Cairo'); await document.fonts.load('800 40px Cairo'); await document.fonts.load('700 40px Cairo');
await E.loadEnv(); await W.loadTextures(); W.buildMaterials();
const sky = P.buildSky(renderer); scene.add(sky); const SK = sky.userData;
const ocean = P.buildOcean(); scene.add(ocean); ocean.userData.mat.envMapIntensity = 0.6; ocean.userData.mat.roughness = 0.15;
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd3f0, 0x37506a, 0.8); scene.add(hemi);
scene.fog = new THREE.Fog(0xa8bccf, 3000, 50000);
const clouds = P.buildClouds(260, 2, 9000, [380, 1100]); scene.add(clouds);
const wall = P.cloudWall(5); scene.add(wall);
const gl = await new GLTFLoader().loadAsync('models/electra.glb');
const plane = P.prepPlane(gl); scene.add(plane); const PU = plane.userData;
const sinkPlane = P.prepPlane(gl); // for the underwater scene
const howland = P.buildHowland(); scene.add(howland);
const atoll = P.buildAtoll(9); scene.add(atoll);
const beach = P.buildBeach(4); scene.add(beach);
const runway = P.buildRunway(); scene.add(runway);
const cutter = P.buildCutter(); scene.add(cutter);
const warship = P.buildCutter(0x5d6166, true); scene.add(warship);
const research = P.buildResearchShip(); scene.add(research);
const seaplanes = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = P.buildSeaplane(); s.position.set((i - 1) * 22, (i % 2) * 4, -Math.abs(i - 1) * 18); seaplanes.add(s); } scene.add(seaplanes);
const props = P.buildCastawayProps(); scene.add(props); const PR = props.userData.H;
const cockpit = P.buildCockpit(); scene.add(cockpit); const CK = cockpit.userData.H; const ckFill = new THREE.PointLight(0xffc89a, 0, 2.5, 1.5); cockpit.add(ckFill); ckFill.position.set(0.3, 1.7, -0.6);
const smoke = P.buildParticles(120, '120,120,120', 9); scene.add(smoke);
const splash = P.buildParticles(500, '255,255,255', 2.2); scene.add(splash);
const sparks = P.buildParticles(80, '255,250,240', 1.2, true); scene.add(sparks);
const rings = []; for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 96), new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); r.rotation.x = Math.PI / 2; scene.add(r); rings.push(r); }
const chartLine = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 12000), new THREE.MeshBasicMaterial({ color: 0xffc04a, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false })); scene.add(chartLine);
const trail = new THREE.Mesh(new THREE.BoxGeometry(8, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false })); scene.add(trail);
const searchBeam = new THREE.Mesh(new THREE.ConeGeometry(9, 120, 24, 1, true).translate(0, -60, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); scene.add(searchBeam);
const searchLight = new THREE.SpotLight(0xfff2c0, 0, 400, 0.12, 0.5, 1); scene.add(searchLight, searchLight.target);
// pilot (seen from behind, backlit) with a leather flying helmet
const MD = await C.loadModels(); const pilot = C.makeHero(MD.clark); scene.add(pilot); C.fixAttachments(pilot); pilot.userData.phoneInner.visible = false;
const op = C.makeHero(MD.clark); C.fixAttachments(op); op.userData.phoneInner.visible = false; // radio operator's hand
{ const hb = pilot.userData.B.Head; pilot.updateMatrixWorld(true); const ws = new THREE.Vector3(); hb.getWorldScale(ws);
  const cap = new THREE.Group(); const lth = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.7 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.118, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), lth); cap.add(dome);
  for (const sx of [-1, 1]) { const flap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.07), lth); flap.position.set(sx * 0.105, -0.06, 0); cap.add(flap); const gg = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 16), new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 0.8, roughness: 0.3 })); gg.position.set(sx * 0.04, 0.07, 0.09); gg.rotation.x = -0.6; cap.add(gg); }
  cap.scale.setScalar(1 / ws.x); cap.position.set(0, 0.1 / ws.x, 0.0); hb.add(cap); }

// separate scenes: globe in space, radio room, underwater
const globeScene = new THREE.Scene(); globeScene.background = new THREE.Color(0x02040a);
const topo = await (await fetch('assets/geo/land-110m.json')).json();
const globe = P.buildGlobe(topo, window.topojson); globeScene.add(globe); const GU = globe.userData;
globeScene.add(new THREE.AmbientLight(0xffffff, 0.35)); const gsun = new THREE.DirectionalLight(0xfff4e0, 2.4); gsun.position.set(3, 2, 4); globeScene.add(gsun);
{ const n = 1600, pos = new Float32Array(n * 3), r = rng(77); for (let i = 0; i < n; i++) { const v = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(40 + r() * 20); pos.set(v.toArray(), i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); globeScene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, sizeAttenuation: true }))); }
const roomScene = new THREE.Scene(); roomScene.background = new THREE.Color(0x0a0a0a); roomScene.environment = E.envStudio; roomScene.environmentIntensity = 0.25;
const room = P.buildRadioRoom(); roomScene.add(room); const RR = room.userData.H; roomScene.add(new THREE.AmbientLight(0x404040, 0.6));
const seaScene = new THREE.Scene(); seaScene.background = new THREE.Color(0x03213a); seaScene.fog = new THREE.FogExp2(0x063457, 0.045);
seaScene.add(sinkPlane); seaScene.add(new THREE.HemisphereLight(0x5fb0e0, 0x021018, 1.2)); const seaSun = new THREE.DirectionalLight(0x9fd8ff, 1.5); seaSun.position.set(0, 50, 10); seaScene.add(seaSun);
const bubbles = P.buildParticles(200, '170,215,240', 0.12); seaScene.add(bubbles);
const rays = new THREE.Group(); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 60), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set((i - 4) * 4, 0, -6 + (i % 3) * 3); m.rotation.z = 0.25; rays.add(m); } seaScene.add(rays);
sinkPlane.userData.setGear(false);

/* ================= helpers ================= */
let curScene = scene;
const BLOOM_T = bloom.threshold;
function useScene(s) { curScene = s; E.renderPass.scene = s; if (s !== scene) bloom.threshold = BLOOM_T; camera.near = s === scene ? 0.6 : 0.03; }
function cam(p, look, fov, t = 0, hand = 0.004, roll = 0) {
  const n1 = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.4, n2 = Math.cos(t * 0.7 + 2) * 0.6 + Math.sin(t * 1.9) * 0.4;
  camera.position.set(p[0] + n1 * hand, p[1] + n2 * hand, p[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(look[0] + n2 * hand * 0.5, look[1] + n1 * hand * 0.5, look[2]); camera.fov = fov; camera.updateProjectionMatrix();
}
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const A = (v) => v.toArray();
function preset(k, t) { const p = SK.PRE[k]; SK.set(k, t); scene.environment = SK.env[k]; sun.color.setHex(p.sun); sun.intensity = p.si; hemi.color.setHex(p.hemi[0]); hemi.groundColor.setHex(p.hemi[1]); hemi.intensity = p.hemi[2];
  scene.fog.color.setHex(p.fog); scene.fog.near = 3000; scene.fog.far = 50000; renderer.toneMappingExposure = p.exp;
  const phi = THREE.MathUtils.degToRad(90 - p.elev), th = THREE.MathUtils.degToRad(p.az); sun.userData.dir = new THREE.Vector3().setFromSphericalCoords(1, phi, th); }
function sunAt(target, span = 60) { const d = sun.userData.dir; sun.position.copy(target).addScaledVector(d, 800); sun.target.position.copy(target); const sc = sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 10; sc.far = 2000; sc.updateProjectionMatrix(); }
// fly the plane: position + heading (yaw), pitch, roll
function flyPlane(pos, yaw = 0, pitch = 0, roll = 0, t = 0) { plane.visible = true; plane.position.copy(pos); plane.rotation.set(0, 0, 0); plane.rotation.order = 'YXZ'; plane.rotation.y = yaw; plane.rotation.x = -pitch; plane.rotation.z = roll; PU.props.forEach((d, i) => d.rotation.z = t * 40 + i); plane.updateMatrixWorld(true); }
const planeLocal = (x, y, z) => plane.localToWorld(V(x, y, z));
function hideAll() { for (const o of [plane, howland, atoll, beach, runway, cutter, warship, research, seaplanes, props, cockpit, pilot, smoke, splash, sparks, wall, chartLine, trail, searchBeam, ...rings]) o.visible = false; ocean.visible = true; clouds.visible = true; sky.visible = true; searchLight.intensity = 0; }
function common(t, k = 'morning') {
  useScene(scene); hideAll(); preset(k, t); ocean.userData.U.uTime.value = t; clouds.position.set(0, 0, 0);
  grade.uniforms.vig.value = 0.38; grade.uniforms.red.value = 0; bloom.strength = 0.0; PU.setGear(false); ckFill.intensity = 0;
}
function smokeAt(base, t, wind = V(6, 2, -3)) { smoke.visible = true; const p = smoke.geometry.attributes.position.array;
  smoke.userData.seed.forEach(([a, b, c, d], i) => { const life = (t * 0.25 + d) % 1; p[i * 3] = base.x + wind.x * life * 8 + (a - 0.5) * 4 * life; p[i * 3 + 1] = base.y + life * 25 + wind.y * life; p[i * 3 + 2] = base.z + wind.z * life * 8 + (c - 0.5) * 4 * life; });
  smoke.geometry.attributes.position.needsUpdate = true; smoke.material.opacity = 0.35; smoke.material.size = 9; }
function cutterAt(x, z, yaw, t) { cutter.visible = true; cutter.position.set(x, Math.sin(t * 0.8) * 0.25, z); cutter.rotation.set(Math.sin(t * 0.6) * 0.01, yaw, Math.sin(t * 0.7) * 0.015); cutter.updateMatrixWorld(true); smokeAt(cutter.localToWorld(cutter.userData.funnelTop.clone()), t); }
// pilot inside the cockpit (cockpit group follows the plane frame)
function placeCockpit(t, roll = 0) {
  cockpit.visible = true; pilot.visible = true; plane.updateMatrixWorld(true);
  cockpit.position.copy(planeLocal(0, 0.2, 3.0)); cockpit.quaternion.copy(plane.quaternion); cockpit.updateMatrixWorld(true);
  pilot.position.copy(cockpit.localToWorld(V(-0.36, -0.2, -0.28))); pilot.quaternion.copy(plane.quaternion); C.pose(pilot, { headPitch: 0.05, headYaw: Math.sin(t * 0.5) * 0.08 }, t); pilot.updateMatrixWorld(true);
}
function pilotHands(t, mic = 0) {
  const yk = cockpit.localToWorld(V(-0.36, 1.0, 0.52));
  const base = { headPitch: 0.05 };
  let sol = C.solveArm(pilot, 'R', yk.clone().add(cockpit.localToWorld(V(0.1, 0, 0)).sub(cockpit.position)), base, 'pR' + t.toFixed(1)).v;
  let p1 = { ...base, armR: sol };
  const micT = mic > 0 ? cockpit.localToWorld(V(-0.3, 1.5, -0.05)) : yk.clone().add(cockpit.localToWorld(V(-0.1, 0, 0)).sub(cockpit.position));
  const sl = C.solveArm(pilot, 'L', micT, p1, 'pL' + mic.toFixed(2) + t.toFixed(1)).v; p1 = { ...p1, armL: sl }; C.pose(pilot, p1, t);
  if (mic > 0) { CK.mic.position.copy(cockpit.worldToLocal(pilot.userData.B.LeftHand.getWorldPosition(new THREE.Vector3()))); }
}

/* ================= shots ================= */
const FLY = V(0, 650, 0);
const SHOTS = [
  { a: 0, f(t, l) { // 2 July 1937 — inside the cockpit at dawn
    common(t, 'dawn'); const z = t * 60; flyPlane(V(0, 820, z), 0, 0.02, Math.sin(t * 0.4) * 0.05, t); clouds.position.set(0, 0, z); sunAt(plane.position, 30);
    if (t < 4.2) { const k = ease(clamp(t / 4.2)); cam(A(planeLocal(lerp(-30, -14, k), lerp(8, 3, k), lerp(-40, -22, k))), A(planeLocal(0, 0.5, 4)), 38, t, 0.03); }
    else { const k = (t - 4.2) / 2.1; cam(A(planeLocal(lerp(14, 10, k), lerp(2.5, 2, k), lerp(16, 11, k))), A(planeLocal(0, 0.6, -1)), 36, t, 0.02); }
    grade.uniforms.vig.value = 0.5;
  } },
  { a: 6.3, f(t, l) { // the plane flies into a bank of cloud… and is gone
    common(t, 'morning'); const z = 600 + (t - 6.3) * 70; flyPlane(V(0, 700, z), 0, 0, -0.04, t); sunAt(plane.position, 30); wall.scale.setScalar(3);
    clouds.position.set(0, 50, z + 1500); wall.visible = true; wall.position.set(0, 700, z + 260 - (t - 6.3) * 22);
    const into = seg(t, 9.6, 10.6); scene.fog.color.setHex(0xe6e9ee); scene.fog.near = lerp(3000, 2, into); scene.fog.far = lerp(50000, 60, into);
    const k = (t - 6.3) / 4.9; cam(A(planeLocal(lerp(-18, -9, k), lerp(3, 1.5, k), lerp(-26, -34, k))), A(planeLocal(0, 0, 18)), 40, t, 0.02);
  } },
  { a: 11.2, f(t, l) { // the globe: Amelia Earhart, 1937, round the world
    useScene(globeScene); renderer.toneMappingExposure = 1.0; bloom.strength = 0.3;
    const k = seg(t, 13.9, 19.5); GU.route.geometry.setDrawRange(0, Math.floor(GU.routeCount * k / 3) * 3); GU.lastM.visible = false;
    GU.dots.forEach((d, i) => d.visible = k * (GU.dots.length - 1) >= i - 0.01); GU.howland.visible = false;
    const lon = lerp(-122, 147, k), lat = lerp(30, -5, k) + Math.sin(k * Math.PI) * 10;
    const target = GU.ll(lat, lon, 1); const dist = lerp(3.6, 2.7, seg(t, 11.2, 14));
    cam(A(target.clone().normalize().multiplyScalar(dist).add(V(0, 0.25, 0))), [0, 0, 0], 40, t, 0.002);
    globe.rotation.y = 0;
  } },
  { a: 19.8, f(t, l) { // the last leg: Lae → Howland
    useScene(globeScene); renderer.toneMappingExposure = 1.0; bloom.strength = 0.35;
    GU.route.geometry.setDrawRange(0, GU.routeCount); GU.dots.forEach(d => d.visible = true);
    const k = seg(t, 20.0, 22.6); GU.lastM.visible = true; GU.lastM.geometry.setDrawRange(0, Math.floor(GU.lastCount * k / 3) * 3);
    GU.lastM.material.opacity = 0.65 + 0.35 * Math.sin(t * 8); GU.howland.visible = t > 21.8; GU.howland.scale.setScalar(1 + 0.4 * Math.sin(t * 6));
    const mid = GU.ll(-6, 166, 1); const dist = lerp(2.9, 2.2, seg(t, 19.8, 23.2));
    cam(A(mid.clone().normalize().multiplyScalar(dist).add(V(0, 0.15, 0))), A(mid.clone().multiplyScalar(0.8)), 40, t, 0.002);
  } },
  { a: 23.2, f(t, l) { // take-off from Lae
    common(t, 'morning'); runway.visible = true; ocean.visible = false; clouds.position.set(0, 300, 0);
    const roll = clamp((t - 23.3) / 3.4); const z = -300 + 260 * roll * roll; const lift = Math.max(0, (t - 25.3)) ** 2 * 3.2;
    flyPlane(V(0, 1.9 + lift, z), 0, lift > 0 ? 0.08 : 0, 0, t); PU.setGear(true); sunAt(plane.position, 30);
    const k = (t - 23.2) / 3.6; cam([lerp(-15, -12, k), lerp(1.6, 3.0, k), plane.position.z + lerp(38, 26, k)], A(plane.position.clone().add(V(0, 1.5, 0))), 34, t, 0.01);
  } },
  { a: 26.8, f(t, l) { // over 4,000 km of open ocean
    common(t, 'morning'); const z = (t - 26.8) * 75; flyPlane(V(0, 520, z), 0, 0, 0, t); clouds.position.set(0, 0, z); sunAt(plane.position, 30);
    const k = (t - 26.8) / 3.9; cam([lerp(240, 300, k), lerp(900, 1100, k), z - lerp(500, 600, k)], A(plane.position), 22, t, 0.5);
  } },
  { a: 30.7, f(t, l) { // Howland: a speck in the ocean
    common(t, 'morning'); howland.visible = true; howland.position.set(0, 0, 0); clouds.visible = false; cutterAt(900, 900, 2.4, t);
    const k = seg(t, 31.6, 35.6); const alt = lerp(700, 9000, k);
    cam([lerp(-1600, 0, k), alt, lerp(1800, 120, k)], [0, 0, 0], lerp(42, 48, k), t, 0.5);
    scene.fog.near = 20000; scene.fog.far = 90000;
  } },
  { a: 35.8, f(t, l) { // the cutter Itasca waits by the island
    if (t < 37.7) { common(t, 'morning'); howland.visible = true; cutterAt(900, 900, 2.4, t); sunAt(cutter.position, 70);
      const k = (t - 35.8) / 1.9; cam([lerp(820, 790, k), 6, lerp(1010, 1030, k)], [905, 10, 880], 38, t, 0.05); }
    else { useScene(roomScene); renderer.toneMappingExposure = 1.0; bloom.strength = 0.25; RR.drawRx(0.25 + Math.sin(t * 3) * 0.03, t); RR.setClock(7, 40);
      const k = (t - 37.7) / 1.9; cam([lerp(1.3, 1.1, k), 1.55, lerp(1.2, 1.0, k)], [-0.1, 1.0, -0.5], 44, t, 0.002); }
  } },
  { a: 39.6, f(t, l) { // 7:42 — her voice comes in strong
    useScene(roomScene); renderer.toneMappingExposure = 1.0; bloom.strength = 0.25;
    const sig = t < 41.1 ? 0.3 : lerp(0.3, 0.95, seg(t, 41.2, 43.4)) + Math.sin(t * 17) * 0.02; RR.drawRx(sig, t); RR.setClock(7, 42);
    if (t < 41.1) { const c = RR.clock.getWorldPosition(new THREE.Vector3()); cam([c.x - 0.1, c.y - 0.05, c.z + 0.75], A(c), 34, t, 0.001); }
    else { const k = (t - 41.1) / 3.0; cam([lerp(0.05, 0.0, k), 1.2, lerp(0.15, 0.0, k)], [0.0, 1.14, -0.4], 36, t, 0.0015); }
  } },
  { a: 44.1, f(t, l) { // "we must be on you but cannot see you… gas is running low"
    common(t, 'grey'); const z = t * 60; flyPlane(V(0, 520, z), 0, 0.0, Math.sin(t * 0.5) * 0.06, t); clouds.position.set(0, 0, z); sunAt(plane.position, 30);
    const fuel = lerp(0.2, 0.06, seg(t, 44.1, 49.4)); P.drawPanel(CK, fuel, t);
    if (t < 47.8) { const k = (t - 44.1) / 3.7; cam(A(planeLocal(lerp(-9, -7, k), lerp(1.2, 1.0, k), lerp(9, 7, k))), A(planeLocal(0, 0.6, 2)), 38, t, 0.02); }
    else { placeCockpit(t); pilot.visible = false; ckFill.intensity = 1.2; renderer.toneMappingExposure = 0.7; camera.near = 0.03; const g = cockpit.localToWorld(V(-0.158, 1.053, 0.87)); cam(A(cockpit.localToWorld(V(-0.13, 1.09, 0.17))), A(g), 36, t, 0.0015); }
    grade.uniforms.vig.value = 0.5;
  } },
  { a: 49.5, f(t, l) { // the ship answers… she can't hear them
    if (t < 50.9) { useScene(roomScene); renderer.toneMappingExposure = 1.0; RR.drawRx(0.8, t); RR.setClock(7, 50);
      const press = Math.sin(t * 22) > 0.2 ? 1 : 0; RR.keyLever.rotation.z = -press * 0.06;
      const kp = RR.key.getWorldPosition(new THREE.Vector3()); cam([kp.x + 0.35, kp.y + 0.35, kp.z + 0.55], A(kp), 34, t, 0.001); }
    else { common(t, 'grey'); howland.visible = true; cutterAt(900, 900, 2.4, t); sunAt(cutter.position, 70);
      const mast = cutter.localToWorld(V(0, 20, 20)); rings.forEach((r, i) => { const ph = ((t - 50.9) * 0.6 + i / rings.length) % 1; r.visible = true; r.position.copy(mast); r.scale.setScalar(5 + ph * 900); r.material.opacity = 0.5 * (1 - ph) * (1 - ph); });
      const z = 600 + t * 60; flyPlane(V(-2600, 760, -1800 + (t - 50.9) * 60), 0.6, 0, 0, t);
      const k = (t - 50.9) / 1.9; cam([lerp(1500, 1550, k), lerp(380, 420, k), lerp(1900, 1950, k)], [600, 150, 400], 46, t, 0.2); }
  } },
  { a: 52.8, f(t, l) { // 8:43
    useScene(roomScene); renderer.toneMappingExposure = 1.0; RR.drawRx(0.6 + Math.sin(t * 9) * 0.1, t); RR.setClock(8, 43);
    const c = RR.clock.getWorldPosition(new THREE.Vector3()); const k = (t - 52.8) / 2.6; cam([c.x - 0.05, c.y - 0.03, c.z + lerp(0.8, 0.55, k)], A(c), 34, t, 0.001);
  } },
  { a: 55.4, f(t, l) { // the line 157/337 through Howland, running north and south
    common(t, 'morning'); howland.visible = true; cutterAt(900, 900, 2.4, t); clouds.visible = false;
    const th = THREE.MathUtils.degToRad(157); const dir = V(Math.sin(th), 0, -Math.cos(th)); chartLine.visible = true; chartLine.position.set(0, 3, 0); chartLine.rotation.y = Math.atan2(dir.x, dir.z);
    chartLine.material.opacity = 0.85 * seg(t, 55.7, 56.6);
    // the plane flies up and down a parallel line ~ 9 km off the island
    const off = V(dir.z, 0, -dir.x).multiplyScalar(-1300); const s = Math.sin((t - 56.0) * 0.9) * 3200; const p = off.clone().addScaledVector(dir, s).setY(300);
    const vdir = Math.cos((t - 56.0) * 0.9) >= 0 ? dir : dir.clone().negate();
    flyPlane(p, Math.atan2(vdir.x, vdir.z), 0, 0, t); plane.scale.setScalar(40);
    trail.visible = true; trail.position.copy(off).setY(299); trail.rotation.y = Math.atan2(dir.x, dir.z); trail.scale.set(1, 1, 6400); trail.material.opacity = 0.35;
    cam([0, 16000, 1], [0, 0, 0], 34, t, 0.5, 0); scene.fog.near = 30000; scene.fog.far = 90000; grade.uniforms.vig.value = 0.5;
  }, post() { plane.scale.setScalar(1); } },
  { a: 62.3, f(t, l) { // …and then silence
    useScene(roomScene); renderer.toneMappingExposure = 1.0; const sig = lerp(0.6, 0.0, seg(t, 62.4, 63.4)); RR.drawRx(sig, t); RR.setClock(8, 44);
    RR.lamp.intensity = 3.5;
    cam([0.15, 1.25, 0.05], [0.0, 1.12, -0.4], 32, t, 0.001);
    grade.uniforms.fade.value = seg(t, 63.5, 63.9);
  } },
  { a: 64.9, f(t, l) { // ships and planes searched for weeks
    common(t, 'morning');
    if (t < 67.9) { cutterAt(0, 0, 0.3, t); sunAt(cutter.position, 70); seaplanes.visible = true; seaplanes.position.set(-200 + (t - 64.9) * 55, 60, 260); seaplanes.rotation.y = Math.PI / 2;
      const k = (t - 64.9) / 3.0; cam([lerp(-140, -120, k), 18, lerp(170, 150, k)], [0, 20, 60], 42, t, 0.05); }
    else { // three empty ocean views
      const i = t < 69.15 ? 0 : t < 70.2 ? 1 : 2;
      const V3 = [[[0, 4, 0], [0, 2, 60], 40], [[0, 400, 0], [200, 0, 900], 50], [[0, 900, 0], [1, 0, 0], 50]][i];
      cam(V3[0], V3[1], V3[2], t, 0.1); if (i === 2) { camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0); }
    }
  } },
  { a: 71.4, f(t, l) { // theory 1: the ocean (header over a grey sea)
    common(t, 'grey'); cam([0, 30, 0], [0, 10, 500], 46, t, 0.2); grade.uniforms.vig.value = 0.55;
  } },
  { a: 73.5, f(t, l) { // out of fuel, she ditches near the island
    common(t, 'grey'); const k = clamp((t - 73.5) / 2.6); const z = (t - 73.5) * 55; const y = Math.max(1.2, 140 * (1 - k) * (1 - k));
    const touched = t > 76.0; flyPlane(V(0, touched ? 1.0 - (t - 76.0) * 0.4 : y, touched ? 143 + (t - 76.0) * 8 : z), 0, touched ? -0.05 : 0.12 * (1 - k), 0.03, t);
    PU.props.forEach(d => d.visible = !touched); sunAt(plane.position, 30);
    if (touched) { splash.visible = true; const p = splash.geometry.attributes.position.array; const dt = t - 76.0;
      splash.userData.seed.forEach(([a, b, c, d], i) => { const tt = dt - d * 0.25; if (tt < 0) { p[i * 3 + 1] = -100; return; } const vx = (a - 0.5) * 22, vy = 6 + b * 14, vz = 6 + c * 10;
        p[i * 3] = plane.position.x + vx * tt; p[i * 3 + 1] = Math.max(-1, 0.5 + vy * tt - 4.9 * tt * tt); p[i * 3 + 2] = 140 + vz * tt; });
      splash.geometry.attributes.position.needsUpdate = true; splash.material.opacity = clamp(1 - dt / 0.9); }
    cam([-38, 6, 120], A(plane.position.clone().add(V(0, 2, 0))), 34, t, 0.05);
  }, post() { PU.props.forEach(d => d.visible = true); } },
  { a: 76.7, f(t, l) { // sinking… then the sonar search today
    if (t < 78.0) { useScene(seaScene); renderer.toneMappingExposure = 1.0; bloom.strength = 0.2;
      const k = (t - 76.7) / 1.3; sinkPlane.position.set(0, -2 - k * 6, 0); sinkPlane.rotation.set(0.35 + k * 0.1, 0.4, 0.15);
      const p = bubbles.geometry.attributes.position.array; bubbles.userData.seed.forEach(([a, b, c, d], i) => { const life = (t * 0.6 + d) % 1; p[i * 3] = (a - 0.5) * 14; p[i * 3 + 1] = sinkPlane.position.y + life * 12; p[i * 3 + 2] = (c - 0.5) * 10; }); bubbles.geometry.attributes.position.needsUpdate = true;
      rays.children.forEach((r, i) => r.material.opacity = 0.05 + 0.03 * Math.sin(t * 1.3 + i));
      cam([10, 2, 16], A(sinkPlane.position), 46, t, 0.02);
    } else { common(t, 'morning'); research.visible = true; research.position.set(0, Math.sin(t) * 0.2, 0); research.rotation.y = 0.4; sunAt(research.position, 50);
      const k = (t - 78.0) / 2.6; cam([lerp(-70, -60, k), lerp(22, 18, k), lerp(-50, -40, k)], [0, 5, -10], 40, t, 0.05); }
  } },
  { a: 80.6, f(t, l) { // theory 2: the deserted island (header)
    common(t, 'morning'); atoll.visible = true; atoll.position.set(0, 0, 0); clouds.visible = false; cam([-3500, 900, 3000], [0, 0, 0], 40, t, 0.5);
  } },
  { a: 82.7, f(t, l) { // navy planes fly over Gardner Island
    common(t, 'morning'); atoll.visible = true; clouds.visible = false; seaplanes.visible = true; const x = -1800 + (t - 82.7) * 60; seaplanes.position.set(x, 260, 700); seaplanes.rotation.y = Math.PI / 2; sunAt(seaplanes.position, 60);
    const k = (t - 82.7) / 4.6; cam([x - 120, 300, 820], [x + 30, 250, 640], 36, t, 0.3);
    if (t > 84.6) cam([lerp(-1400, -900, k), 700, 1600], [0, 0, 300], 42, t, 0.3);
  } },
  { a: 87.3, f(t, l) { // signs that someone had been living there
    common(t, 'morning'); beach.visible = true; ocean.visible = true; props.visible = true; props.position.set(0, 2.2, 60); sunAt(props.position, 25);
    const k = (t - 87.3) / 2.9; cam([lerp(-10, -4, k), lerp(4, 2.6, k), lerp(46, 52, k)], [3, 1.6, 58], 40, t, 0.02);
  } },
  { a: 90.2, f(t, l) { // three years later: bones next to the remains of a fire
    common(t, 'morning'); beach.visible = true; props.visible = true; props.position.set(0, 2.2, 60); sunAt(props.position, 10);
    const f = PR.fire.getWorldPosition(new THREE.Vector3()); const b = PR.bones.getWorldPosition(new THREE.Vector3());
    const k = (t - 90.2) / 4.5; const tg = L3(A(f), A(b), seg(t, 91.8, 93.4)); cam([tg[0] - 2.2 + k * 0.5, tg[1] + 1.7 - k * 0.3, tg[2] - 2.0 + k * 0.5], tg, 36, t, 0.004);
  } },
  { a: 94.7, f(t, l) { // a woman's shoe… and a navigator's box
    common(t, 'morning'); beach.visible = true; props.visible = true; props.position.set(0, 2.2, 60); sunAt(props.position, 10);
    const o = t < 96.6 ? PR.shoe : PR.box; const p = o.getWorldPosition(new THREE.Vector3()); const k = t < 96.6 ? (t - 94.7) / 1.9 : (t - 96.6) / 1.8;
    cam([p.x + lerp(0.8, 0.6, k), p.y + lerp(0.6, 0.45, k), p.z + lerp(0.8, 0.6, k)], [p.x, p.y + 0.04, p.z], 34, t, 0.002);
  } },
  { a: 98.4, f(t, l) { // the bones were sent to a doctor… then lost (document over the beach)
    common(t, 'grey'); beach.visible = true; props.visible = true; props.position.set(0, 2.2, 60); cam([2, 1.4, 56], [1.2, 1.0, 60.4], 40, t, 0.01); grade.uniforms.vig.value = 0.6;
  } },
  { a: 103.4, f(t, l) { // theory 3: the Japanese (header over a dusk sea)
    common(t, 'dusk'); cam([0, 20, 0], [0, 5, 600], 44, t, 0.2);
  } },
  { a: 105.6, f(t, l) { // she lands on an island held by Japan
    common(t, 'dusk'); beach.visible = true; flyPlane(V(-20, 3.4, 30), 1.2, 0.05, 0.02, 0); PU.setGear(true); PU.props.forEach(d => d.visible = false); sunAt(plane.position, 30);
    const k = (t - 105.6) / 3.4; cam([lerp(-60, -48, k), lerp(5, 4, k), lerp(-10, -2, k)], [-18, 3, 30], 38, t, 0.02);
  }, post() { PU.props.forEach(d => d.visible = true); } },
  { a: 109.0, f(t, l) { // a patrol ship comes for her: a spy?
    common(t, 'dusk'); warship.visible = true; warship.position.set(0, 0, 0); warship.rotation.y = -2.2; sunAt(warship.position, 70); smokeAt(warship.localToWorld(warship.userData.funnelTop.clone()), t);
    const lp = warship.localToWorld(V(0, 10, 17)); searchBeam.visible = true; searchBeam.position.copy(lp); const tgt = V(-260, 0, -300 + Math.sin(t) * 40); searchBeam.lookAt(tgt);
    searchLight.intensity = 60; searchLight.position.copy(lp); searchLight.target.position.copy(tgt);
    const k = (t - 109.0) / 1.9; cam([-240, 6, -280], [0, 12, 0], lerp(30, 26, k), t, 0.05);
  } },
  { a: 110.9, f(t, l) { // "we have no record of her" (document over the sea)
    common(t, 'dusk'); warship.visible = true; warship.rotation.y = -2.2; cam([-240, 6, -280], [0, 12, 0], 26, t, 0.05); grade.uniforms.vig.value = 0.6;
  } },
  { a: 114.9, f(t, l) { // two months ago an expedition went back… and found nothing
    common(t, 'morning'); atoll.visible = true; research.visible = true; research.position.set(1500, 0, 1200); research.rotation.y = -0.6; sunAt(research.position, 50);
    const k = (t - 114.9) / 5.4; cam([lerp(1580, 1620, k), lerp(30, 45, k), lerp(1300, 1340, k)], [1300, 10, 900], 40, t, 0.08);
    if (t > 118.6) grade.uniforms.vig.value = 0.55;
  } },
  { a: 120.3, f(t, l) { // nearly ninety years… and Amelia still hasn't arrived
    common(t, 'dusk'); howland.visible = true; cutterAt(900, 900, 2.4, t); sunAt(cutter.position, 70);
    const k = (t - 120.3) / 4.2; cam([lerp(760, 600, k), lerp(12, 60, k), lerp(1060, 1200, k)], [1100, lerp(30, 120, k), 500], 44, t, 0.05);
  } },
  { a: CHOICE_AT, f(t, l) { // what do you think happened?
    common(t, 'dusk'); cam([0, 12, 0], [0, 8 + l * 0.6, 600], 46, t, 0.2);
  } },
  { a: END_AT, f() {} },
];
SHOTS.forEach((s, i) => { s.b = i + 1 < SHOTS.length ? SHOTS[i + 1].a : DURATION; });

/* ================= 2D overlay ================= */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circle(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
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
  let sz = 64; font(sz, 900); let lines = splitLine(text, 960); if (lines.length > 1) lines = lines.flatMap(l => ctx.measureText(l).width > 980 ? splitLine(l, 960) : [l]);
  for (const l of lines) while (ctx.measureText(l).width > 1000 && sz > 40) { sz -= 2; font(sz, 900); }
  ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.lineJoin = 'round'; ctx.globalAlpha = fade;
  const lh = sz * 1.45, y0 = 1560 - (lines.length - 1) * lh / 2;
  lines.forEach((l, i) => { const y = y0 + i * lh;
    ctx.strokeStyle = 'rgba(0,0,0,.92)'; ctx.lineWidth = sz * 0.24; ctx.strokeText(l, 540, y);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.fillStyle = '#fff'; ctx.fillText(l, 540, y); ctx.shadowColor = 'transparent'; });
  ctx.globalAlpha = 1;
}
function radioCard(t, a, b, quote, label) { // radio transcript with a live waveform
  const k = clamp((t - a) / 0.3) * clamp((b - t) / 0.3); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; const y = 560;
  rr(90, y - 150, 900, 300, 30); ctx.fillStyle = 'rgba(10,14,20,0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,190,90,0.6)'; ctx.lineWidth = 3; ctx.stroke();
  font(34, 700); ctx.textAlign = 'right'; ctx.direction = 'rtl'; ctx.fillStyle = '#ffbe5a'; ctx.fillText(label, 950, y - 95);
  circle(140, y - 108, 10, Math.sin(t * 8) > 0 ? '#ff4a3a' : '#5a1a14');
  ctx.strokeStyle = '#ffbe5a'; ctx.lineWidth = 4; ctx.beginPath();
  for (let i = 0; i <= 160; i++) { const x = 130 + i * 5.1; const amp = (Math.sin(i * 0.37 + t * 23) * 0.6 + Math.sin(i * 0.11 - t * 9) * 0.4) * (14 + 26 * Math.abs(Math.sin(t * 5 + i * 0.05))); i ? ctx.lineTo(x, y - 30 + amp) : ctx.moveTo(x, y - 30 + amp); } ctx.stroke();
  font(54, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(quote, 540, y + 85);
  ctx.restore();
}
function typeDate(t) { // opening: date typed on black
  if (t > 2.4) return; const s = '٢ يوليو ١٩٣٧'; const n = Math.floor(clamp((t - 0.2) / 1.0) * s.length); const a = clamp((2.4 - t) / 0.3);
  ctx.fillStyle = `rgba(0,0,0,${clamp((2.2 - t) / 0.6)})`; ctx.fillRect(0, 0, OW, OH);
  ctx.globalAlpha = a; font(84, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillStyle = '#ffbe5a'; ctx.fillText(s.slice(0, n), 540, 900);
  font(40, 700); ctx.fillStyle = '#9aa0ad'; ctx.fillText('المحيط الهادئ', 540, 980); ctx.globalAlpha = 1;
}
function titleCard(t) { // "Amelia Earhart" over the globe
  const k = clamp((t - 11.3) / 0.4) * clamp((14.0 - t) / 0.5); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.direction = 'rtl';
  font(120, 900); ctx.lineJoin = 'round'; ctx.lineWidth = 16; ctx.strokeStyle = '#000'; ctx.strokeText('أميليا إيرهارت', 540, 330); ctx.fillStyle = '#fff'; ctx.fillText('أميليا إيرهارت', 540, 330);
  font(44, 700); ctx.fillStyle = '#ffbe5a'; ctx.fillText('١٨٩٧ — ؟', 540, 400); ctx.restore();
}
function theoryCard(t) {
  const th = THEORIES.find(o => t >= o[0] && t < o[1]); if (!th) return; const [a, b, n, name, c1, c2] = th;
  const k = clamp((t - a) / 0.3) * clamp((b - t) / 0.25);
  ctx.fillStyle = `rgba(6,8,14,${0.55 * k})`; ctx.fillRect(0, 0, OW, OH);
  const s = back(clamp((t - a) / 0.4)); ctx.save(); ctx.translate(540, 820); ctx.scale(s, s); ctx.globalAlpha = k;
  font(46, 800); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillStyle = '#c9ced8'; ctx.fillText('النظرية', 0, -170);
  circle(0, -40, 95, c2); ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -40, 95, 0, 7); ctx.stroke();
  font(130, 900); ctx.fillStyle = '#fff'; ctx.fillText(n, 0, 5);
  font(76, 900); const w = ctx.measureText(name).width + 90; rr(-w / 2, 105, w, 120, 60); ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = c2; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(name, 0, 192);
  ctx.restore();
}
function crosses(t) { // "no plane… no body… no piece of metal"
  const items = [[68.1, 'لا طيارة'], [69.2, 'ولا جثة'], [70.2, 'ولا قطعة حديد']];
  items.forEach(([a, txt], i) => { if (t < a || t > 71.4) return; const k = back(clamp((t - a) / 0.25)); ctx.save(); ctx.translate(540, 560 + i * 170); ctx.scale(k, k);
    font(62, 900); const w = ctx.measureText(txt).width + 170; rr(-w / 2, -60, w, 120, 60); ctx.fillStyle = 'rgba(10,12,18,0.82)'; ctx.fill();
    circle(w / 2 - 60, 0, 38, '#c9302c'); font(56, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('✕', w / 2 - 60, 20);
    ctx.direction = 'rtl'; font(62, 900); ctx.fillText(txt, -30, 22); ctx.restore(); });
}
function sonar(t) { // 77.11–80.33 sonar display over the survey ship
  if (t < 79.2 || t > 80.65) return; const k = clamp((t - 79.2) / 0.25) * clamp((80.65 - t) / 0.2);
  ctx.save(); ctx.globalAlpha = k; rr(90, 330, 900, 900, 40); ctx.fillStyle = '#04140c'; ctx.fill(); ctx.strokeStyle = '#2bd17a'; ctx.lineWidth = 4; ctx.stroke();
  const r = rng(Math.floor(t * 30)); for (let y = 360; y < 1200; y += 6) { for (let x = 120; x < 960; x += 6) { const v = r() * 0.25 + 0.15 * Math.sin(x * 0.01 + y * 0.003); if (v > 0.25) { ctx.fillStyle = `rgba(80,220,140,${(v - 0.25) * 2})`; ctx.fillRect(x, y, 5, 5); } } }
  const sy = 360 + ((t - 79.2) / 1.4) * 840; ctx.fillStyle = 'rgba(43,209,122,0.35)'; ctx.fillRect(120, sy, 840, 8);
  ctx.strokeStyle = 'rgba(43,209,122,0.25)'; ctx.lineWidth = 2; for (let x = 180; x < 960; x += 120) { ctx.beginPath(); ctx.moveTo(x, 360); ctx.lineTo(x, 1200); ctx.stroke(); }
  font(38, 800); ctx.fillStyle = '#2bd17a'; ctx.textAlign = 'left'; ctx.direction = 'ltr'; ctx.fillText('SONAR  ·  5,500 m', 130, 1185);
  ctx.textAlign = 'right'; ctx.fillText('NO CONTACT', 950, 1185); ctx.restore();
}
function documentCard(t, a, b, title, lines, stamp, stampAt) {
  const k = clamp((t - a) / 0.35) * clamp((b - t) / 0.3); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; ctx.translate(540, 820 + (1 - easeOut(clamp((t - a) / 0.5))) * 300); ctx.rotate(-0.04);
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.fillStyle = '#ece3cd'; ctx.fillRect(-380, -470, 760, 940); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(80,60,30,.35)'; ctx.lineWidth = 3; ctx.strokeRect(-350, -440, 700, 880);
  font(50, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillStyle = '#2b2418'; ctx.fillText(title, 0, -360);
  ctx.fillStyle = 'rgba(43,36,24,0.5)'; for (let i = 0; i < 11; i++) { const w = 560 - (i % 3) * 90; ctx.fillRect(-w / 2 + (i % 2) * 20, -270 + i * 58, w, 10); }
  font(40, 800); ctx.fillStyle = '#2b2418'; lines.forEach((l, i) => ctx.fillText(l, 0, 380 + i * 52 - lines.length * 52));
  const sk = clamp((t - stampAt) / 0.18); if (sk > 0) { const s = lerp(2.4, 1, easeOut(sk)); ctx.save(); ctx.translate(30, 40); ctx.rotate(-0.22); ctx.scale(s, s); ctx.globalAlpha = k * sk;
    font(96, 900); const w = ctx.measureText(stamp).width + 80; ctx.strokeStyle = '#c0261f'; ctx.lineWidth = 10; ctx.strokeRect(-w / 2, -80, w, 140); ctx.fillStyle = '#c0261f'; ctx.fillText(stamp, 0, 25); ctx.restore(); }
  ctx.restore();
}
function chartLabels(t) { // 157° / 337° on the chart
  if (t < 55.8 || t > 62.4) return; const k = clamp((t - 55.9) / 0.4) * clamp((62.4 - t) / 0.3); ctx.save(); ctx.globalAlpha = k;
  font(58, 900); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = '#000';
  for (const [x, y, s] of [[760, 1300, '١٥٧°'], [300, 820, '٣٣٧°']]) { ctx.strokeText(s, x, y); ctx.fillStyle = '#ffc04a'; ctx.fillText(s, x, y); }
  ctx.translate(900, 360); circle(0, 0, 70, 'rgba(10,14,20,0.7)'); ctx.fillStyle = '#fff'; font(40, 900); ctx.fillText('N', 0, -18); ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(14, -10); ctx.lineTo(-14, -10); ctx.closePath(); ctx.fillStyle = '#ff5a4a'; ctx.fill();
  ctx.restore();
  const k2 = clamp((t - 57.0) / 0.4) * clamp((62.4 - t) / 0.3); if (k2 > 0) { ctx.save(); ctx.globalAlpha = k2; font(44, 800); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillStyle = '#fff'; ctx.lineWidth = 10; ctx.strokeStyle = '#000'; ctx.strokeText('هاولاند', 540, 1010); ctx.fillText('هاولاند', 540, 1010); ctx.restore(); }
}
function choiceUI(t) {
  const tk = clamp((t - (CHOICE_AT + 0.1)) / 0.3);
  ctx.save(); ctx.translate(540, 360); const tp = back(tk); ctx.scale(tp, tp);
  font(104, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.lineJoin = 'round'; ctx.lineWidth = 18; ctx.strokeStyle = '#000';
  ctx.strokeText('وش تتوقع صار لها؟', 0, 0); ctx.fillStyle = '#ffc93c'; ctx.fillText('وش تتوقع صار لها؟', 0, 0); ctx.restore();
  const now = OPTS.findIndex(o => t >= o[0] - 0.1 && t < o[1] + 0.3);
  OPTS.forEach(([a, b, txt, c1, c2], i) => {
    const k = clamp((t - a + 0.15) / 0.35); if (k <= 0) return;
    const y = 700 + i * 220, x = lerp(1400, 540, easeOut(k)); const act = now === i; const s = act ? 1 + 0.03 * Math.sin(t * 10) : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; rr(-430, -78, 860, 156, 78); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = act ? 9 : 5; ctx.strokeStyle = act ? '#fff' : c2; ctx.stroke();
    circle(350, 0, 54, c2); font(62, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(['١', '٢', '٣'][i], 350, 22);
    let fs = 52; font(fs, 900); while (ctx.measureText(txt).width > 640 && fs > 36) { fs -= 2; font(fs, 900); } ctx.direction = 'rtl'; ctx.fillText(txt, -30, 18); ctx.restore();
  });
}
function endCard(t, l) {
  const g = ctx.createLinearGradient(0, 0, 0, OH); g.addColorStop(0, '#15161c'); g.addColorStop(1, '#0b0c10'); ctx.fillStyle = g; ctx.fillRect(0, 0, OW, OH);
  ctx.textAlign = 'center'; ctx.direction = 'rtl';
  const k0 = back(clamp(l / 0.4)); ctx.save(); ctx.translate(540, 560); ctx.scale(k0, k0); // plane silhouette
  ctx.fillStyle = '#c9ced8'; ctx.beginPath(); ctx.ellipse(0, 0, 26, 170, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-260, 10); ctx.lineTo(260, 10); ctx.lineTo(240, -30); ctx.lineTo(-240, -30); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-90, 150); ctx.lineTo(90, 150); ctx.lineTo(80, 125); ctx.lineTo(-80, 125); ctx.closePath(); ctx.fill(); for (const x of [-75, 75]) { ctx.beginPath(); ctx.ellipse(x, -40, 18, 50, 0, 0, Math.PI * 2); ctx.fill(); }
  font(120, 900); ctx.fillStyle = '#ffc93c'; ctx.fillText('؟', 0, -200); ctx.restore();
  const k1 = back(clamp((l - 0.15) / 0.4)); ctx.save(); ctx.translate(540, 920); ctx.scale(k1, k1);
  font(130, 900); ['١', '٢', '٣'].forEach((n, i) => { ctx.fillStyle = ['#4d6fb8', '#46b673', '#d0574f'][i]; ctx.fillText(n, 170 - i * 170, 0); }); ctx.restore();
  const k2 = back(clamp((l - 0.3) / 0.4)); ctx.save(); ctx.translate(540, 1110); ctx.scale(k2, k2);
  rr(-70, -55, 140, 100, 30); ctx.fillStyle = '#fff'; ctx.fill(); for (let i = -1; i <= 1; i++) circle(i * 34, -5, 10, '#15161c');
  font(66, 900); ctx.fillStyle = '#fff'; ctx.fillText('اكتب رقمك في التعليقات', 0, 170); ctx.restore();
  const k4 = clamp((l - 1.2) / 0.5);
  if (k4 > 0) { ctx.globalAlpha = k4; font(92, 900); ctx.fillStyle = '#fff'; ctx.fillText('الرحلة التي لم تعد', 540, 1600); font(46, 700); ctx.fillStyle = '#9aa0ad'; ctx.fillText('أميليا إيرهارت — ١٩٣٧', 540, 1680); ctx.globalAlpha = 1; }
  ctx.globalAlpha = clamp((t - (DURATION - 0.8)) / 0.7); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, OW, OH); ctx.globalAlpha = 1;
}

/* ================= frame ================= */
function frame(t) {
  t = clamp(t, 0, DURATION - 0.001);
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].a) i++;
  const s = SHOTS[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none';
  if (t >= END_AT) { endCard(t, t - END_AT); return; }
  grade.uniforms.seed.value = (Math.floor(t * 30) % 97) * 0.731; grade.uniforms.fade.value = 0; plane.scale.setScalar(1); camera.near = 0.6;
  s.f(t, t - s.a);
  if (window.__camO) { const c = window.__camO; camera.position.set(c[0], c[1], c[2]); camera.up.set(0, 1, 0); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6]; camera.updateProjectionMatrix(); }
  composer.render();
  if (s.post) s.post(t, t - s.a);
  ctx.drawImage(renderer.domElement, 0, 0, OW, OH);
  if (t > 63.9 && t < 64.95) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, OW, OH); }
  if (t > 10.3 && t < 11.2) { ctx.fillStyle = `rgba(235,238,242,${clamp((t - 10.3) / 0.4) * clamp((11.25 - t) / 0.35)})`; ctx.fillRect(0, 0, OW, OH); }
  if (t >= CHOICE_AT) { ctx.fillStyle = `rgba(8,10,16,${0.6 * clamp((t - CHOICE_AT) / 0.3)})`; ctx.fillRect(0, 0, OW, OH); choiceUI(t); }
  typeDate(t); titleCard(t); theoryCard(t); crosses(t); sonar(t); chartLabels(t);
  radioCard(t, 2.3, 6.25, '«لازم إننا فوقكم… بس ما نشوفكم»', 'KHAQQ · ٧:٤٢ ص');
  radioCard(t, 45.0, 47.75, '«والوقود قاعد يخلص»', 'KHAQQ · ٧:٤٢ ص');
  radioCard(t, 56.6, 61.9, '«على الخط ١٥٧ ٣٣٧… شمال وجنوب»', 'KHAQQ · ٨:٤٣ ص');
  documentCard(t, 98.5, 103.4, 'فيجي — ١٩٤١', ['فحص ١٣ عظمة', 'من جزيرة غاردنر'], 'مفقودة', 100.45);
  documentCard(t, 111.0, 114.85, 'سجلات اليابان', ['أميليا إيرهارت', 'فريد نونان'], 'لا يوجد سجل', 112.5);
  for (const [a, b, txt, col, sy] of STICKERS) if (t >= a && t < b) { const o = clamp((b - t) / 0.18); sticker(txt, col, clamp((t - a) / 0.35) * (o < 1 ? o : 1), sy || 330); }
  subtitle(t);
  const d = t - s.a; if (i > 0 && d < 0.07) { ctx.fillStyle = `rgba(0,0,0,${0.45 * (1 - d / 0.07)})`; ctx.fillRect(0, 0, OW, OH); }
}
window.renderAt = (t) => { frame(t); return true; };
window.__DURATION = DURATION;
window.__dbg = { THREE, P, E, C, plane, pilot, cockpit, globe, scene, camera, SHOTS, cutter, howland, atoll, props };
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
