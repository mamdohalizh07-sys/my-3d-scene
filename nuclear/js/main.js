// كيف تشتغل محطة الكهرباء النووية — فيديو three.js طولي (بدون أدوات بناء)
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as W from './world.js';
const { V, clamp, lerp, ease, easeOut, rng } = W;

const Q = new URLSearchParams(location.search);
const EXPORT = Q.has('export');
if (EXPORT) document.documentElement.classList.add('export');
const easeIO = (t) => { t = clamp(t); return 0.5 - 0.5 * Math.cos(Math.PI * t); };

/* ================= النص والتوقيت =================
   التوقيت مقدّر من عدد الكلمات لين يوصل voice.mp3 — بعدها يتعدل من تحليل الصوت. */
const LINES = [
  [0.05, 4.50, 'حبة أصغر من إصبعك…|تعطي طاقة تقريباً مثل طن فحم'],
  [5.02, 7.69, 'طيب كيف تطلع منها كهربا…|توصل لبيتك؟'],
  [8.08, 12.54, 'داخلها ذرات يورانيوم ثقيلة…|ولما يضربها نيوترون، تنقسم'],
  [12.99, 17.57, 'والانقسام يطلّع حرارة…|ونيوترونات جديدة تقسم ذرات ثانية'],
  [17.98, 23.53, 'بس هنا أول <b>مشكلة</b>…|النيوترونات تطلع سريعة مرة، ونادراً تقسم شي'],
  [23.95, 29.57, '<g>فنحط الوقود في موية</g>…|والموية تهدّي النيوترونات لين تصير تقسم الذرات'],
  [29.96, 33.49, 'طيب لو كل انقسام سبّب انقسامين…|وش يصير؟'],
  [33.86, 38.70, 'التفاعل يكبر بسرعة… وهنا <b>المشكلة</b>|المفاعل يطلع عن السيطرة'],
  [39.10, 42.95, '<g>فنحط قضبان تحكم</g> بين الوقود…|تمتص النيوترونات الزايدة'],
  [43.31, 50.16, 'ننزّلها يهدأ… نرفعها يزيد|والهدف إن كل انقسام يسبب انقسام واحد بس'],
  [50.55, 54.32, 'الحين عندنا حرارة ثابتة…|بس كيف نحوّلها لكهربا؟'],
  [54.69, 60.36, 'الموية اللي حول الوقود تسخن مرة…|بس ليش ما تغلي؟ لأنها تحت ضغط عالي'],
  [60.72, 65.48, 'تمر في أنابيب داخل خزان فيه موية ثانية…|وتغلّيها بدون ما تلمسها'],
  [65.91, 70.72, 'والبخار يدوّر توربين…|والتوربين يدوّر مولّد يطلّع الكهربا'],
  [71.26, 73.64, 'طيب والبخار بعد التوربين…|وين يروح؟'],
  [74.00, 77.99, 'يمر على أنابيب باردة، يرجع موية…|ويعيد الدورة من جديد'],
  [78.41, 84.10, 'والغريب إن الغيمة البيضا فوق المحطة مو دخان…|هذي بخار موية من أبراج التبريد'],
  [84.62, 89.62, 'لكن فيه <b>مشكلة أخطر</b>…|الوقود يظل يسخن حتى بعد ما نطفي المفاعل'],
  [89.92, 93.83, 'لو وقف التبريد، الوقود يذوب…|وهذا اللي صار في فوكوشيما'],
  [94.26, 100.35, '<g>فنحط مضخات ومولّدات احتياطية</g>…|وبعض المحطات الحديثة عندها موية تنزل بالجاذبية'],
  [100.77, 102.97, 'طيب وكيف نمنع الإشعاع|يطلع برا؟'],
  [103.30, 109.22, 'الوقود داخل أنابيب معدن…|داخل وعاء فولاذ سميك، داخل مبنى خرسانة ضخم'],
  [109.56, 113.66, 'وآخر <b>مشكلة</b>…|الوقود المستعمل يظل مشع سنين طويلة'],
  [113.94, 119.28, '<g>فنبرّده في أحواض موية عميقة</g>…|وبعدين نخزّنه في حاويات فولاذ وخرسانة'],
  [119.61, 122.35, 'مبروك…|صار عندك محطة كهربا نووية'],
];
const DURATION = 124.2;
const S = LINES.map((l, i) => i === 0 ? 0 : l[0] - 0.12); // each shot starts just before its sentence
function lineHTML(s) {
  return s.split('|').map(p => `<span class="t">${p.replace(/<b>/g, '<span class="bad">').replace(/<\/b>/g, '</span>').replace(/<g>/g, '<span class="good">').replace(/<\/g>/g, '</span>')}</span>`).join('<br>');
}
const subEl = document.getElementById('sub');
let subIdx = -2;
function updateSub(t) {
  let idx = -1, op = 0;
  for (let i = 0; i < LINES.length; i++) {
    const a = LINES[i][0] - 0.04, nb = i + 1 < LINES.length ? LINES[i + 1][0] - 0.06 : DURATION;
    const b = Math.min(LINES[i][1] + 0.45, nb);
    if (t >= a && t < b) { idx = i; op = Math.min(clamp((t - a) / 0.1), clamp((b - t) / 0.12)); break; }
  }
  if (idx !== subIdx) { subIdx = idx; subEl.innerHTML = idx >= 0 ? lineHTML(LINES[idx][2]) : '';
    const spans = [...subEl.querySelectorAll('.t')]; const avail = subEl.clientWidth;
    let mx = 0; for (const sp of spans) { sp.style.fontSize = ''; mx = Math.max(mx, sp.getBoundingClientRect().width); }
    const k = mx > avail ? avail / mx : 1; for (const sp of spans) sp.style.fontSize = `calc(3.5cqh * ${k.toFixed(3)})`; }
  subEl.style.opacity = op.toFixed(3);
}

/* ================= المحرّك ================= */
const stage = document.getElementById('stage');
const loadEl = document.getElementById('load');
const RW = EXPORT ? (+Q.get('w') || 1080) : 0, RH = Math.round(RW * 16 / 9);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: EXPORT });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
stage.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 9 / 16, 0.002, 8000);

function sizeNow() {
  if (EXPORT) return [RW, RH];
  const r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  return [Math.round(r.width * dpr), Math.round(r.height * dpr)];
}
let WD = 0, HT = 0;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
// guard: stray NaN/Inf pixels would be smeared over the whole frame by the bloom blur
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = min(c, vec4(64.0)); }' }));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.3, 0.15, 1.0); composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, vig: { value: 0.3 }, red: { value: 0 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, red, fade; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 d = (vUv - 0.5) * vec2(0.9, 1.0); float r = length(d) * 1.25;
      c *= 1.0 - vig * smoothstep(0.25, 0.85, r);
      float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(c, vec3(l * 1.25, l * 0.35, l * 0.25) + vec3(0.12, 0.0, 0.0) * smoothstep(0.3, 0.9, r), red * 0.55);
      c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(c, 1.0); }` });
composer.addPass(grade);
function resize() {
  const [w, h] = sizeNow(); if (w === WD && h === HT) return; WD = w; HT = h;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  composer.setPixelRatio(1); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* ================= ضوء ================= */
const sun = new THREE.DirectionalLight(0xffc996, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(EXPORT ? 4096 : 2048, EXPORT ? 4096 : 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0x8fc4ff, 0); scene.add(rim);
let SUNDIR = V(0.6, 0.5, 0.6).normalize();
function shadowAt(c, r, dir = SUNDIR, dist = 500) {
  sun.position.copy(c).addScaledVector(dir, dist); sun.target.position.copy(c);
  const s = sun.shadow.camera; s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = Math.max(0.001, dist - r * 3); s.far = dist + r * 3; s.updateProjectionMatrix();
  sun.shadow.normalBias = r * 0.0004;
}
let hdr, envMap;
const ENV = {
  site() { scene.background = hdr; scene.environment = envMap; scene.backgroundRotation.y = scene.environmentRotation.y = 5.58; scene.backgroundIntensity = 0.75; scene.environmentIntensity = 0.8;
    scene.fog = FOG.site; sun.color.set(0xffc996); sun.intensity = 3.2; rim.intensity = 0; renderer.toneMappingExposure = 1.0; bloom.strength = 0.22; bloom.threshold = 1.4; },
  dark() { scene.background = BG.dark; scene.environment = envMap; scene.environmentRotation.y = 0; scene.environmentIntensity = 0.45; scene.fog = null;
    sun.color.set(0xfff0e0); sun.intensity = 2.4; rim.intensity = 1.8; rim.position.set(-4, 2, -3); renderer.toneMappingExposure = 1.0; bloom.strength = 0.4; bloom.threshold = 1.0; },
  indoor() { scene.background = BG.indoor; scene.environment = envMap; scene.environmentRotation.y = 0; scene.environmentIntensity = 0.35; scene.fog = FOG.indoor;
    sun.color.set(0xffe6cc); sun.intensity = 2.2; rim.intensity = 1.0; rim.position.set(-40, 30, -30); renderer.toneMappingExposure = 1.0; bloom.strength = 0.28; bloom.threshold = 1.1; },
};
const BG = { dark: new THREE.Color(0x04070c), indoor: new THREE.Color(0x05080c) };
const FOG = { site: new THREE.Fog(0xd9ae8c, 900, 5200), indoor: new THREE.FogExp2(0x05080c, 0.0008) };

/* ================= المجموعات ================= */
const G = {};
let SITE, CUT, CORE, MAC, SG, TUR, BAK, POOL;
// pellets sliding into a fuel tube (macro scale, metres)
function buildRodInsert() {
  const g = new THREE.Group();
  const tubeM = new THREE.MeshPhysicalMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.25, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.16, 48, 1, true), tubeM); tb.rotation.z = Math.PI / 2; tb.position.x = 0.06; g.add(tb);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.004, 48), W.M.steel); cap.rotation.z = Math.PI / 2; cap.position.x = 0.14; g.add(cap);
  const pel = MAC.userData.H.pellet;
  g.userData.pellets = Array.from({ length: 12 }, () => { const p = pel.clone(); p.rotation.z = -Math.PI / 2; g.add(p); return p; });
  return g;
}

async function init() {
  hdr = await new HDRLoader().loadAsync('assets/kloppenheim_06_puresky_2k.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer); envMap = pm.fromEquirectangular(hdr).texture;
  await document.fonts.load('900 64px Cairo'); await document.fonts.load('800 32px Cairo');
  await W.loadTextures(); W.buildMaterials();
  SUNDIR = hdrSunDir(hdr, 5.58);
  loadEl.textContent = 'جاري بناء المحطة…';
  SITE = await W.buildSite(SUNDIR); CUT = W.buildCutaway(); CORE = W.buildCoreClose(); MAC = W.buildMacro();
  SG = W.buildSG(); TUR = W.buildTurbine(); BAK = await W.buildBackup(); POOL = W.buildPool();
  G.rodIns = buildRodInsert();
  Object.assign(G, { site: SITE, cut: CUT, core: CORE, macro: MAC, sg: SG, turbine: TUR, backup: BAK, pool: POOL });
  for (const k in G) { scene.add(G[k]); G[k].visible = false; }
  G.rodIns.visible = false;
  resize();
  // warm up: compile every set once
  for (const k in G) { setVis({ [k]: 1 }); renderer.compile(scene, camera); }
  window.__ready = true;
  if (!EXPORT) { loadEl.textContent = ''; const b = document.getElementById('play'); b.disabled = false; }
}
function hdrSunDir(tex, rotY) {
  const { data, width, height } = tex.image; let best = -1, bi = 0;
  const f = (v) => data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(v) : v;
  for (let y = 0; y < height / 2; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 4; const l = f(data[i]) + f(data[i + 1]) + f(data[i + 2]); if (l > best) { best = l; bi = y * width + x; } }
  const u = (bi % width) / width, v = Math.floor(bi / width) / height, phi = u * Math.PI * 2, th = v * Math.PI;
  return V(-Math.sin(th) * Math.cos(phi), Math.cos(th), Math.sin(th) * Math.sin(phi)).applyAxisAngle(V(0, 1, 0), rotY).normalize();
}
function setVis(v) { for (const k in G) G[k].visible = !!v[k]; }

/* ================= أدوات اللقطات ================= */
function camKeys(keys, k) {
  if (k <= keys[0][0]) return { p: keys[0][1], t: keys[0][2], fov: keys[0][3] };
  for (let i = 0; i < keys.length - 1; i++) {
    const [ka, pa, ta, fa] = keys[i], [kb, pb, tb, fb] = keys[i + 1];
    if (k <= kb) { const u = easeIO((k - ka) / (kb - ka)); return { p: pa.clone().lerp(pb, u), t: ta.clone().lerp(tb, u), fov: lerp(fa, fb, u) }; }
  }
  const l = keys[keys.length - 1]; return { p: l[1], t: l[2], fov: l[3] };
}
const shake = (c, amt, t) => { c.p = c.p.clone().add(V(Math.sin(t * 37) * amt, Math.sin(t * 29 + 1) * amt, Math.sin(t * 23 + 2) * amt * 0.5)); return c; };

/* ---------- الانشطار: أحداث محددة مسبقاً تتقيّم عند أي وقت ---------- */
function resetMacro() {
  const H = MAC.userData.H;
  H.nuclei.forEach(n => n.visible = false); H.frags.forEach(n => n.visible = false); H.neutrons.forEach(n => n.visible = false);
  H.flashes.forEach(f => f.visible = false); H.flashLights.forEach(l => l.intensity = 0);
  H.pellet.visible = H.coal.visible = H.floor.visible = H.coalTag.visible = H.pelTag.visible = false;
  H.setWater(0, 0); H.chainPts.visible = false; H.motes.visible = true; H.nucMat.emissiveIntensity = 0;
}
function runFission(ev, l) {
  const H = MAC.userData.H; let ni = 0, fi = 0, ui = 0, xi = 0, li = 0;
  const flashes = [];
  ev.nuc.forEach((n, idx) => {
    const appear = n.tA ?? -99; if (l < appear) return;
    const sIn = easeOut((l - appear) / 0.5);
    if (l < n.tS) {
      const m = H.nuclei[ni++]; if (!m) return; m.visible = true; m.position.copy(n.p);
      const w = clamp(1 - (n.tS - l) / 0.4); const wob = Math.sin(l * 40) * 0.12 * w;
      m.scale.set(sIn * (1 + wob + w * 0.25), sIn * (1 - wob * 0.6), sIn * (1 - wob * 0.6));
      m.rotation.set(idx * 1.3 + l * 0.2, idx * 0.7 + l * 0.3, 0);
    } else {
      const u = l - n.tS, d = n.dir || (n.dir = V(Math.cos(idx * 2.1), Math.sin(idx * 1.7) * 0.6, Math.sin(idx * 2.1) * 0.5).normalize());
      const dist = easeOut(u / 1.4) * (n.fragDist ?? 3.0); const fade = 1 - clamp((u - (n.fragLife ?? 2.2)) / 0.5);
      if (fade > 0) for (const s of [-1, 1]) { const m = H.frags[fi++]; if (!m) break; m.visible = true; m.position.copy(n.p).addScaledVector(d, s * dist); m.scale.setScalar(fade); m.rotation.set(u * s, u * 0.7, idx); }
      if (u < 1.2) flashes.push([n.p, u]);
    }
  });
  for (const [p, u] of flashes) {
    const f = H.flashes[xi++]; if (!f) break; f.visible = true; f.position.copy(p);
    const a = u < 0.08 ? u / 0.08 : Math.max(0, 1 - (u - 0.08) / 1.1); f.scale.setScalar(2 + u * 9); f.material.opacity = a * 0.9;
    if (li < H.flashLights.length) { const L = H.flashLights[li++]; L.position.copy(p); L.intensity = a * 120; }
  }
  ev.neu.forEach(n => {
    if (l < n.ts[0] || l >= (n.tEnd ?? n.ts[n.ts.length - 1])) return;
    let k = 0; while (k < n.ts.length - 2 && l > n.ts[k + 1]) k++;
    const f = clamp((l - n.ts[k]) / (n.ts[k + 1] - n.ts[k])); const a = n.pts[k], b = n.pts[k + 1] || a;
    const m = H.neutrons[ui++]; if (!m) return; m.visible = true; m.position.copy(a).lerp(b, f);
    const dir = b.clone().sub(a), sp = dir.length() / Math.max(0.01, n.ts[k + 1] - n.ts[k]);
    if (dir.lengthSq() > 1e-6) m.lookAt(m.position.clone().add(dir));
    const tl = clamp(sp / 6, 0.1, n.maxTrail ?? 6); m.userData.trail.scale.set(1, tl, 1); m.userData.trail.position.z = -tl / 2; m.userData.trail.material.opacity = 0.35 + 0.25 * clamp(sp / 20);
  });
}
// neutron straight line helper
const ray = (a, b, t0, t1, extra = {}) => ({ pts: [a, b], ts: [t0, t1], ...extra });
const EV = {};
function evAtom() { // single split (line 3)
  return { nuc: [{ p: V(0, 0, 0), tS: 3.25 }], neu: [ray(V(-14, 1.2, 0), V(-0.15, 0.02, 0), 1.6, 3.25)] };
}
function evChainStart() { // line 4: heat + new neutrons split neighbours
  const targets = [V(6, 2.6, -3), V(5, -3, 1.5), V(-3, 4, -5)];
  const nuc = [{ p: V(0, 0, 0), tS: 0.08, fragDist: 3.4 }], neu = [];
  targets.forEach((p, i) => { const tS = 1.25 + i * 0.25; nuc.push({ p, tS, tA: -1 });
    neu.push(ray(V(0, 0, 0), p, 0.12, tS));
    const out1 = p.clone().add(V(8, 3 - i * 2, -4)), out2 = p.clone().add(V(6, -5 + i, 5));
    neu.push(ray(p, out1, tS + 0.04, tS + 1.2), ray(p, out2, tS + 0.04, tS + 1.3)); });
  return { nuc, neu };
}
function evFast() { // line 5: fast neutrons miss
  const r = rng(51), nuc = [];
  for (let i = 0; i < 16; i++) nuc.push({ p: V((i % 4 - 1.5) * 6 + (r() - .5) * 2, (Math.floor(i / 4) - 1.5) * 4.6 + (r() - .5) * 1.5, (r() - .5) * 6), tS: Infinity, tA: -1 });
  const neu = []; for (let i = 0; i < 7; i++) { const y = (r() - .5) * 14, z = (r() - .5) * 4, t0 = 0.5 + i * 0.62; neu.push(ray(V(-26, y, z), V(26, y + (r() - .5) * 4, z), t0, t0 + 0.7, { maxTrail: 9 })); }
  return { nuc, neu };
}
function evModerate() { // line 6: neutron slowed by water, then splits
  const target = V(5.5, -0.5, 0);
  const pts = [V(-18, 2, 0), V(-8, 3.2, 0.5), V(-4.5, -1.5, -0.6), V(-1, 2.2, 0.4), V(1.6, -1.2, -0.2), V(3.4, 1.0, 0.3), target];
  const ts = [1.0, 1.35, 1.75, 2.3, 2.95, 3.65, 4.6];
  return { nuc: [{ p: target, tS: 4.6, tA: -1 }, { p: V(-6, -4.5, -3), tS: Infinity, tA: -1 }, { p: V(-2, 5, -4), tS: Infinity, tA: -1 }, { p: V(9, 4, -4), tS: Infinity, tA: -1 }],
    neu: [{ pts, ts, maxTrail: 9 }] };
}
function evTree() { // lines 7–8: branching chain, time measured from line 7 start
  const nuc = [], neu = [], r = rng(77);
  const gT = [0.5, 1.45, 2.4, 3.35, 4.55, 5.45]; const step = [0, 5.2, 4.6, 4.0, 3.6, 3.2];
  let gen = [{ p: V(-8, 0, 0), d: V(1, 0, 0) }]; nuc.push({ p: gen[0].p, tS: gT[0], tA: -1, fragDist: 1.6, fragLife: 1.2 });
  for (let g = 1; g < gT.length; g++) {
    const next = [];
    for (const n of gen) for (const s of [-1, 1]) {
      const ax = V(r() - .5, r() - .5, r() - .5).cross(n.d).normalize(); const d = n.d.clone().applyAxisAngle(ax, s * (0.55 + r() * 0.25)).normalize();
      const p = n.p.clone().addScaledVector(d, step[g]); next.push({ p, d });
      nuc.push({ p, tS: gT[g] + r() * 0.15, tA: gT[g - 1] - 0.6, fragDist: 1.5, fragLife: 1.0 });
      neu.push(ray(n.p, p, gT[g - 1] + 0.03, nuc[nuc.length - 1].tS, { maxTrail: 3 }));
    }
    gen = next;
  }
  return { nuc, neu };
}

/* ---------- لقطات ---------- */
const H = () => ({ site: SITE.userData.H, cut: CUT.userData.H, core: CORE.userData.H, mac: MAC.userData.H, sg: SG.userData.H, tur: TUR.userData.H, bak: BAK.userData.H, pool: POOL.userData.H });
function siteState(t, { windows = 0, wires = 0, plume = 1 } = {}) {
  const h = SITE.userData.H; h.plumes.forEach(p => { p.userData.update(t); p.children.forEach(s => s.material.opacity *= plume); });
  h.houses.forEach((hh, i) => hh.userData.win.emissiveIntensity = windows * (1.2 + (i % 3) * 0.4));
  h.wireMat.emissiveIntensity = wires * (0.6 + 0.4 * Math.sin(t * 6)); h.redLights.forEach(l => l.material.color.setHex(0xff2a1a).multiplyScalar(3 + 4 * (0.5 + 0.5 * Math.sin(t * 3))));
  h.water.material.uniforms.time.value = t * 0.6;
}
function cutState(t, o = {}) {
  const h = CUT.userData.H;
  h.setWater(o.water ?? 15.2); h.melt(o.melt ?? 0, t); h.setCtrl(o.ctrl ?? 0.35);
  const heat = o.heat ?? 0; h.fuelMat.emissiveIntensity = heat * 1.1; h.fuelMat.emissive.setHex(heat > 0.8 ? 0xffd2a0 : 0xff6a20);
  const glow = o.glow ?? 1; h.coreGlow.material.opacity = 0.12 * glow; h.coreLight.intensity = 60 * glow + heat * 30; h.coreLight.color.setHex(heat > 0.3 ? 0xff8a40 : 0x4a90ff);
  const hw = o.hotWater ?? 0; h.water.material.color.setHex(0x3fa9ff).lerp(new THREE.Color(0xff9a5a), hw * 0.6); h.water.material.emissive.setHex(0x2a7dff).lerp(new THREE.Color(0xff5a20), hw * 0.7);
  const pa = o.arrows ?? 0; h.pArrows.forEach((a, i) => { a.visible = pa > 0.01; const L = (1.6 + 0.25 * Math.sin(t * 6 + i)) * pa; a.userData.set(Math.max(0.05, L));
    a.position.set(Math.cos(a.userData.ang) * (2.7 + L), a.userData.y, Math.sin(a.userData.ang) * 0 - 0.2); });
  h.tank.visible = !!o.tank; if (o.tank) h.setTank(o.tankLvl ?? 1, o.flow ?? 0);
  const al = o.alarm ?? 0; h.alarm.forEach(([b, l], i) => { const on = al * (Math.sin(t * 9 + i * Math.PI) > 0 ? 1 : 0.1); b.material.color.setHex(0xff2a1a).multiplyScalar(4 * on); l.intensity = 120 * on; });
  h.rad.visible = !!o.rad;
  if (o.rad) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(); h.radSeed.forEach(([a, b, sp, ph], i) => {
    const u = (t * sp * 0.25 + ph) % 1; const r0 = 2.5 + u * 18.5; const bounce = r0 > 19.5 ? 19.5 - (r0 - 19.5) : r0; const th = a, el = 0.2 + 1.2 * ((b / 6.28) % 1);
    const p = V(Math.cos(th) * Math.cos(el) * bounce, 10 + Math.sin(el) * bounce * 0.9, -Math.abs(Math.sin(th) * Math.cos(el) * bounce) - 0.5);
    const s = o.rad * (0.6 + 0.4 * Math.sin(t * 7 + i)); m.compose(p, q, V(s, s, s)); h.rad.setMatrixAt(i, m); }); h.rad.instanceMatrix.needsUpdate = true; }
  const hl = o.hiVessel ?? 0, hc = o.hiConc ?? 0;
  h.vesCapMat.emissive.setHex(0x4ab8ff); h.vesCapMat.emissiveIntensity = hl * (0.8 + 0.4 * Math.sin(t * 6));
  h.capMat.emissive.setHex(0xffc36a); h.capMat.emissiveIntensity = hc * (0.5 + 0.3 * Math.sin(t * 6));
}
const tags = {};
function tag(name, text, opts) { if (!tags[name]) { tags[name] = W.textSprite(text, opts); scene.add(tags[name]); } return tags[name]; }
function hideTags() { for (const k in tags) tags[k].visible = false; }

const SHOTS = [
  { // 0 — حبة الوقود مقابل طن فحم
    env: 'dark', vis: { macro: 1 },
    upd(t, l, k) { resetMacro(); const h = MAC.userData.H; h.pellet.visible = h.coal.visible = h.floor.visible = true; h.motes.visible = false;
      h.pellet.position.set(0, 0, 0); h.pellet.rotation.y = l * 0.4;
      h.pelTag.visible = true; h.pelTag.material.opacity = clamp(1 - (k - 0.25) / 0.15); h.pelTag.position.set(0, 0.016, 0); h.pelTag.scale.set(0.012 * 2.6, 0.012, 1);
      h.coalTag.visible = true; h.coalTag.material.opacity = clamp((k - 0.62) / 0.15);
      shadowAt(V(-0.4, 0, 0), 1.6, V(0.4, 0.8, 0.45).normalize(), 10);
      // logarithmic pull-back: 3 cm → 3 m
      const u = easeIO(clamp((k - 0.18) / 0.72)); const dist = Math.exp(lerp(Math.log(0.034), Math.log(3.1), u));
      const tgt = V(lerp(0, -0.45, u), lerp(0.005, 0.22, u), 0); const dir = V(lerp(0.35, 0.3, u), lerp(0.25, 0.32, u), 1).normalize();
      return { p: tgt.clone().addScaledVector(dir, dist), t: tgt, fov: 34 }; }
  },
  { // 1 — من المحطة على طول الأسلاك إلى البيوت
    env: 'site', vis: { site: 1 },
    upd(t, l, k) { siteState(t, { windows: clamp((k - 0.72) / 0.2), wires: clamp((k - 0.3) / 0.3) }); shadowAt(V(250, 0, 60), 520);
      return camKeys([[0, V(210, 24, 420), V(-80, 78, -160), 40], [0.55, V(420, 60, 330), V(560, 30, 170), 40], [1, V(640, 30, 360), V(790, 12, 240), 38]], k); }
  },
  { // 2 — ندخل في الحبة → نواة اليورانيوم ونيوترون يضربها
    env: 'dark', vis: { macro: 1 },
    upd(t, l, k) { resetMacro(); const h = MAC.userData.H;
      if (l < 1.25) { h.pellet.visible = true; h.pellet.position.set(0, 0, 0); h.pellet.rotation.y = 2 + l * 0.3; shadowAt(V(0, 0, 0), 0.02, V(0.4, 0.8, 0.45).normalize(), 1);
        const u = easeIO(l / 1.25); const d = Math.exp(lerp(Math.log(0.03), Math.log(0.0045), u)); const tg = V(0, 0.006, 0);
        return { p: tg.clone().add(V(0.25, 0.2, 1).normalize().multiplyScalar(d)), t: tg, fov: 34 }; }
      runFission(EV.atom ||= evAtom(), l); shadowAt(V(0, 0, 0), 10, V(0.4, 0.8, 0.45).normalize(), 40);
      return camKeys([[0, V(0.4, 0.8, 5.8), V(0, 0, 0), 36], [1, V(-0.6, 0.6, 4.8), V(-0.4, 0, 0), 36]], (l - 1.25) / (this.b - this.a - 1.25)); }
  },
  { // 3 — حرارة + نيوترونات جديدة تقسم ذرات ثانية
    env: 'dark', vis: { macro: 1 },
    upd(t, l, k) { resetMacro(); runFission(EV.chain ||= evChainStart(), l);
      MAC.userData.H.nucMat.emissiveIntensity = 0.0; shadowAt(V(2, 0, -1), 14, V(0.4, 0.8, 0.45).normalize(), 40);
      return camKeys([[0, V(0.2, 0.6, 6.5), V(0, 0, 0), 38], [1, V(4, 2.5, 19), V(2.2, 0.4, -1), 40]], k); }
  },
  { // 4 — مشكلة: النيوترونات سريعة وتفوّت
    env: 'dark', vis: { macro: 1 },
    upd(t, l, k) { resetMacro(); runFission(EV.fast ||= evFast(), l); shadowAt(V(0, 0, 0), 20, V(0.4, 0.8, 0.45).normalize(), 40);
      return camKeys([[0, V(-3, 2, 27), V(0, 0, 0), 42], [1, V(3, 1, 24), V(0, 0, 0), 42]], k); }
  },
  { // 5 — الموية تهدّي النيوترون لين يقسم
    env: 'dark', vis: { macro: 1 },
    upd(t, l, k) { resetMacro(); const h = MAC.userData.H; h.setWater(clamp(l / 1.0), t); runFission(EV.mod ||= evModerate(), l); shadowAt(V(0, 0, 0), 20, V(0.4, 0.8, 0.45).normalize(), 40);
      return camKeys([[0, V(-4, 1.5, 17), V(-2, 0, -1), 40], [1, V(3, 1, 14), V(2.5, 0, -1), 40]], k); }
  },
  { // 6 — لو كل انقسام سبّب انقسامين؟
    env: 'dark', vis: { macro: 1 },
    upd(t, l, k) { resetMacro(); runFission(EV.tree ||= evTree(), l); shadowAt(V(0, 0, 0), 30, V(0.4, 0.8, 0.45).normalize(), 60);
      return camKeys([[0, V(-6, 1, 10), V(-6, 0, 0), 40], [1, V(2, 3, 30), V(4, 0, 0), 42]], k); }
  },
  { // 7 — يكبر بسرعة… يطلع عن السيطرة
    env: 'dark', vis: { macro: 1 },
    upd(t, l, k) { resetMacro(); const off = S[7] - S[6]; runFission(EV.tree ||= evTree(), l + off);
      const h = MAC.userData.H; h.chainPts.visible = true; const a = h.chainPts.geometry.attributes.alpha; const n = Math.floor(Math.pow(2, clamp((l - 1.4) / 2.8) * 9.8));
      for (let i = 0; i < 900; i++) { const ph = (t * 2.5 + i * 0.618) % 1; a.array[i] = i < n ? (1 - ph) * 0.9 : 0; } a.needsUpdate = true; h.chainPts.position.set(14, 0, 0);
      grade.uniforms.red.value = clamp((l - 1.2) / 2.5); shadowAt(V(10, 0, 0), 40, V(0.4, 0.8, 0.45).normalize(), 80);
      return shake(camKeys([[0, V(2, 3, 30), V(4, 0, 0), 42], [1, V(12, 6, 52), V(12, 0, 0), 46]], k), clamp((l - 2) / 2) * 0.35, t); }
  },
  { // 8 — قضبان التحكم تنزل وتمتص النيوترونات
    env: 'indoor', vis: { core: 1 },
    upd(t, l, k) { const h = CORE.userData.H; const ins = 0.75 * ease((l - 0.5) / 3); h.setCtrl(ins); h.set(t, 1.7 - 1.2 * ins / 0.75);
      return camKeys([[0, V(17, 24, 21), V(0, 6, 0), 40], [1, V(12, 18, 16), V(0, 4, 0), 40]], k); }
  },
  { // 9 — ننزّلها يهدأ، نرفعها يزيد، والهدف واحد بواحد
    env: 'indoor', vis: { core: 1 },
    upd(t, l, k) { const h = CORE.userData.H;
      const ins = l < 1.4 ? lerp(0.75, 1.0, ease(l / 1.0)) : l < 3.0 ? lerp(1.0, 0.25, ease((l - 1.6) / 1.1)) : lerp(0.25, 0.6, ease((l - 3.4) / 1.2));
      const power = l < 1.4 ? lerp(0.5, 0.15, ease(l / 1.0)) : l < 3.0 ? lerp(0.15, 1.6, ease((l - 1.7) / 1.2)) : lerp(1.6, 0.9, ease((l - 3.4) / 1.4));
      h.setCtrl(ins); h.set(t, power);
      return camKeys([[0, V(-14, 16, 18), V(0, 3, 0), 42], [1, V(-11, 10, 15), V(0, 2, 0), 42]], k); }
  },
  { // 10 — حرارة ثابتة… كيف نحوّلها لكهربا؟ (المقطع الكامل)
    env: 'indoor', vis: { cut: 1 },
    upd(t, l, k) { cutState(t, { glow: 1 }); shadowAt(V(0, 18, 0), 40, V(0.35, 0.75, 0.55).normalize(), 120);
      return camKeys([[0, V(46, 40, 128), V(0, 22, -4), 38], [1, V(34, 32, 100), V(0, 19, -4), 38]], k); }
  },
  { // 11 — الموية تسخن… ما تغلي لأنها تحت ضغط
    env: 'indoor', vis: { cut: 1 },
    upd(t, l, k) { const hw = ease((l - 0.3) / 2.5), pa = ease((l - 3.6) / 0.8); cutState(t, { hotWater: hw, arrows: pa, glow: 1 }); shadowAt(V(0, 10, 0), 20, V(0.35, 0.75, 0.55).normalize(), 80);
      hideTags(); const t1 = tag('temp', 'حرارة ≈ ٣٢٠°م', { h: 1.1, color: '#ffb48a' }); t1.visible = hw > 0.3; t1.material.opacity = clamp((hw - 0.3) * 3); t1.position.set(-5.2, 15.8, 0.5);
      const t2 = tag('pres', 'ضغط ≈ ١٥٥ ضعف الجو', { h: 1.1, color: '#ffe08a' }); t2.visible = pa > 0.01; t2.material.opacity = pa; t2.position.set(4.6, 4.6, 0.5);
      return camKeys([[0, V(10, 13, 24), V(0, 10.5, -0.5), 40], [1, V(7, 11.5, 19), V(0, 10, -0.5), 40]], k); }
  },
  { // 12 — مولّد البخار: أنابيب حارة تغلّي موية ثانية
    env: 'indoor', vis: { sg: 1 },
    upd(t, l, k) { SG.userData.H.set(t, ease((l - 0.8) / 2)); shadowAt(V(0, 14, 0), 30, V(0.35, 0.75, 0.55).normalize(), 100);
      return camKeys([[0, V(9, 10, 26), V(0, 9, -1), 42], [1, V(6, 17, 21), V(0, 15, -1), 42]], k); }
  },
  { // 13 — البخار يدوّر التوربين والمولّد يطلّع كهربا
    env: 'indoor', vis: { turbine: 1 },
    upd(t, l, k) { TUR.userData.H.set(t, lerp(0.4, 1, ease(l / 1.5)), ease((l - 1.9) / 0.8), 1, 0, 0); shadowAt(V(0, 8, 0), 50, V(0.35, 0.75, 0.55).normalize(), 120);
      return camKeys([[0, V(-30, 15, 22), V(-14, 8, 0), 42], [1, V(30, 14, 26), V(24, 8, 0), 42]], k); }
  },
  { // 14 — والبخار بعد التوربين؟
    env: 'indoor', vis: { turbine: 1 },
    upd(t, l, k) { TUR.userData.H.set(t, 1, 1, 1, ease((l - 1.4) / 1), 0); shadowAt(V(0, 0, 0), 50, V(0.35, 0.75, 0.55).normalize(), 120);
      return camKeys([[0, V(8, 14, 30), V(4, 8, 0), 44], [0.35, V(8, 12, 30), V(4, 6, 0), 44], [1, V(7, -4, 30), V(4, -12, 0), 44]], k); }
  },
  { // 15 — المكثّف: يرجع موية ويعيد الدورة
    env: 'indoor', vis: { turbine: 1 },
    upd(t, l, k) { TUR.userData.H.set(t, 1, 1, 0.6, 1, ease((l - 1.8) / 0.8)); shadowAt(V(10, -10, 0), 40, V(0.35, 0.75, 0.55).normalize(), 120);
      return camKeys([[0, V(6, -6, 28), V(4, -13, 0), 42], [1, V(30, -6, 30), V(22, -10, 0), 44]], k); }
  },
  { // 16 — الغيمة البيضا بخار موية من أبراج التبريد
    env: 'site', vis: { site: 1 },
    upd(t, l, k) { siteState(t, { plume: 0.75 }); shadowAt(V(-110, 0, -240), 260);
      return camKeys([[0, V(60, 14, 160), V(-110, 70, -260), 40], [1, V(40, 30, 130), V(-110, 230, -260), 44]], k); }
  },
  { // 17 — مشكلة أخطر: الوقود يظل يسخن بعد الإطفاء
    env: 'indoor', vis: { core: 1 },
    upd(t, l, k) { const h = CORE.userData.H; h.setCtrl(1); h.set(t, 0.02, ease((l - 0.8) / 2.8));
      return camKeys([[0, V(-9, 6, 20), V(0, 0, 0), 40], [1, V(-6, 3, 14), V(0, -1, 0), 40]], k); }
  },
  { // 18 — لو وقف التبريد: الوقود يذوب
    env: 'indoor', vis: { cut: 1 },
    upd(t, l, k) { const lv = lerp(15.2, 7.4, ease((l - 0.3) / 2.6)), m = ease((l - 2.3) / 2.6);
      cutState(t, { water: lv, ctrl: 1, glow: 0.2, heat: 0.4 + 0.8 * ease((l - 1.2) / 2.6), melt: m, alarm: 1 });
      grade.uniforms.red.value = 0.35 * ease((l - 0.5) / 1.5); shadowAt(V(0, 10, 0), 20, V(0.35, 0.75, 0.55).normalize(), 80);
      return camKeys([[0, V(9, 12, 24), V(0, 10, -0.5), 40], [1, V(6, 10.5, 17), V(0, 9, -0.5), 40]], k); }
  },
  { // 19 — مضخات ومولّدات احتياطية + موية بالجاذبية
    env: 'indoor', vis: { backup: 1 },
    upd(t, l, k) { const sp = 2.9;
      if (l < sp) { setVis({ backup: 1 }); BAK.userData.H.set(t, ease((l - 0.3) / 1.2)); shadowAt(V(0, 2, 0), 30, V(0.35, 0.75, 0.55).normalize(), 80);
        return camKeys([[0, V(-22, 6, 18), V(-6, 2, -3), 42], [1, V(8, 5, 17), V(6, 2, -3), 42]], l / sp); }
      setVis({ cut: 1 }); const u = (l - sp) / (this.b - this.a - sp);
      cutState(t, { tank: 1, tankLvl: lerp(1, 0.35, ease(u)), flow: 0.6 + 0.2 * Math.sin(t * 9), water: lerp(10, 15.2, ease(u)), ctrl: 1, glow: 0.3, heat: lerp(0.5, 0.15, ease(u)) });
      shadowAt(V(0, 16, 0), 24, V(0.35, 0.75, 0.55).normalize(), 80);
      return camKeys([[0, V(14, 20, 34), V(-2, 17, -1), 40], [1, V(10, 17, 28), V(-2, 15, -1), 40]], u); }
  },
  { // 20 — كيف نمنع الإشعاع يطلع برا؟
    env: 'indoor', vis: { cut: 1 },
    upd(t, l, k) { cutState(t, { rad: ease(l / 0.6), glow: 1 }); shadowAt(V(0, 18, 0), 40, V(0.35, 0.75, 0.55).normalize(), 120);
      return camKeys([[0, V(30, 26, 84), V(0, 18, -4), 40], [1, V(38, 32, 100), V(0, 20, -4), 40]], k); }
  },
  { // 21 — أنبوب معدن ← وعاء فولاذ ← مبنى خرسانة
    env: 'indoor', vis: { macro: 1 },
    upd(t, l, k) { const D = this.b - this.a, b1 = D * 0.33, b2 = D * 0.64;
      if (l < b1) { setVis({ macro: 1, rodIns: 1 }); ENV.dark(); resetMacro(); MAC.userData.H.motes.visible = false;
        G.rodIns.userData.pellets.forEach((p, i) => { const tgt = 0.0005 + i * 0.0102; const st = 0.18 + i * 0.03 + 0.12; const u = ease((l - i * 0.06) / 0.9); p.position.set(lerp(-0.12 - i * 0.012, tgt, u), 0, 0); });
        shadowAt(V(0.05, 0, 0), 0.15, V(0.4, 0.8, 0.45).normalize(), 2);
        return camKeys([[0, V(0.01, 0.025, 0.09), V(0.02, 0, 0), 34], [1, V(0.06, 0.03, 0.13), V(0.05, 0, 0), 34]], l / b1); }
      setVis({ cut: 1 }); ENV.indoor();
      if (l < b2) { cutState(t, { hiVessel: ease((l - b1) / 0.4), glow: 1 }); shadowAt(V(0, 10, 0), 20, V(0.35, 0.75, 0.55).normalize(), 80);
        return camKeys([[0, V(7, 12, 18), V(0, 10.5, -0.5), 40], [1, V(9, 13, 23), V(0, 10.5, -0.5), 40]], (l - b1) / (b2 - b1)); }
      cutState(t, { hiConc: ease((l - b2) / 0.4), glow: 1 }); shadowAt(V(0, 18, 0), 40, V(0.35, 0.75, 0.55).normalize(), 120);
      return camKeys([[0, V(34, 32, 100), V(0, 19, -4), 38], [1, V(48, 42, 134), V(0, 22, -4), 38]], (l - b2) / (D - b2)); }
  },
  { // 22 — الوقود المستعمل يظل مشع
    env: 'indoor', vis: { pool: 1 },
    upd(t, l, k) { const h = POOL.userData.H; h.setLift(lerp(-9.8, -4.2, ease((l - 0.4) / 3.2))); h.liftAsm.material.emissiveIntensity = 1.0 + 0.3 * Math.sin(t * 5);
      shadowAt(V(0, -4, 0), 20, V(0.35, 0.75, 0.55).normalize(), 80);
      return camKeys([[0, V(5, -2, 26), V(0.5, -6.5, 3), 40], [1, V(3, -3, 21), V(0.5, -5, 3), 40]], k); }
  },
  { // 23 — أحواض موية عميقة ← حاويات فولاذ وخرسانة
    env: 'indoor', vis: { pool: 1 },
    upd(t, l, k) { const sp = (this.b - this.a) * 0.48;
      if (l < sp) { setVis({ pool: 1 }); ENV.indoor(); POOL.userData.H.setLift(-9.8); shadowAt(V(0, -4, 0), 20, V(0.35, 0.75, 0.55).normalize(), 80);
        return camKeys([[0, V(2, 16, 14), V(0, -10, 0), 40], [1, V(-2, 12, 12), V(0, -10, -1), 40]], l / sp); }
      setVis({ site: 1 }); ENV.site(); siteState(t, {}); shadowAt(V(92, 0, 75), 40);
      return camKeys([[0, V(112, 7, 108), V(92, 3.5, 76), 40], [1, V(124, 10, 100), V(92, 3, 76), 40]], (l - sp) / (this.b - this.a - sp)); }
  },
  { // 24 — مبروك، صار عندك محطة كهربا نووية
    env: 'site', vis: { site: 1 },
    upd(t, l, k) { siteState(t, { windows: 1, wires: 1 }); shadowAt(V(200, 0, 60), 600);
      grade.uniforms.fade.value = clamp((t - (DURATION - 0.9)) / 0.8);
      return camKeys([[0, V(330, 40, 520), V(40, 70, -120), 40], [0.6, V(470, 120, 760), V(220, 50, 40), 40], [1, V(470, 120, 760), V(220, 50, 40), 40]], k); }
  },
];
// زوايا متعددة: قطع داخل كل لقطة إلى زاوية ثانية (k, yaw°, نسبة المسافة, ارتفاع)
const ALT = { 2: [0.62, 70, 0.8, 0.3], 3: [0.5, -60, 0.9, 0.25], 4: [0.5, 35, 0.85, 0.2], 5: [0.5, -45, 0.8, 0.2], 6: [0.5, 50, 0.9, 0.3],
  7: [0.45, -40, 0.85, 0.4], 8: [0.5, 70, 0.75, -0.2], 9: [0.5, -80, 0.8, 0.1], 10: [0.5, -30, 0.7, -0.1], 11: [0.5, -35, 0.85, 0.1],
  12: [0.5, 30, 0.8, 0.2], 13: [0.5, 40, 0.7, 0.3], 15: [0.5, -30, 0.8, 0.2], 16: [0.5, -55, 1.9, -0.05], 17: [0.5, 90, 0.8, 0.2],
  18: [0.5, 30, 0.75, 0.15], 20: [0.5, 30, 0.85, 0.1], 22: [0.5, -30, 0.85, 0.2], 24: [0.45, -50, 0.8, 0.1] };
function applyAlt(c, a, k) {
  const off = c.p.clone().sub(c.t); const drift = (k - a[0]) * 10;
  off.applyAxisAngle(V(0, 1, 0), (a[1] + drift) * Math.PI / 180).multiplyScalar(a[2]); off.y += a[3] * off.length();
  const p = c.t.clone().add(off); return { p, t: c.t, fov: c.fov };
}
SHOTS.forEach((s, i) => { s.alt = ALT[i]; s.a = S[i]; s.b = i + 1 < S.length ? S[i + 1] : DURATION; });

/* ================= الحلقة ================= */
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i].b) return i; return SHOTS.length - 1; }
function renderAt(t) {
  resize();
  const i = shotAt(t), s = SHOTS[i];
  grade.uniforms.red.value = 0; grade.uniforms.fade.value = 0; hideTags();
  ENV[s.env](); setVis(s.vis);
  const l = t - s.a, k = clamp(l / (s.b - s.a));
  let c = s.upd(t, l, k);
  if (s.alt && k >= s.alt[0]) { c = applyAlt(c, s.alt, k); if (s.env === 'site') c.p.y = Math.max(c.p.y, 4); }
  camera.position.copy(c.p); camera.lookAt(c.t); camera.fov = c.fov;
  const d = c.p.distanceTo(c.t); camera.near = Math.max(0.0005, d * 0.01); camera.far = Math.max(50, d * 400); camera.updateProjectionMatrix();
  if (SITE.visible) SITE.userData.H.water.material.uniforms.eye && SITE.userData.H.water.material.uniforms.eye.value.copy(camera.position);
  composer.render();
  updateSub(t);
}
window.renderAt = (t) => { renderAt(t); return true; };
window.__DURATION = DURATION; window.__S = S;
window.__dbg = () => ({ scene, G, camera, THREE, renderer, sun, SHOTS, H: H() });

if (!EXPORT) {
  const audio = document.getElementById('voice'), btn = document.getElementById('play'), ov = document.getElementById('overlay');
  let playing = false, t0 = 0, useClock = false;
  audio.addEventListener('error', () => { useClock = true; });
  btn.addEventListener('click', () => { ov.style.opacity = 0; setTimeout(() => ov.style.display = 'none', 600); t0 = performance.now(); playing = true;
    audio.currentTime = 0; audio.play().catch(() => { useClock = true; }); });
  const tick = () => {
    requestAnimationFrame(tick); if (!window.__ready) return;
    let t;
    if (!playing) t = +Q.get('t') || 0;
    else if (useClock || audio.ended || !audio.duration) t = (performance.now() - t0) / 1000;
    else t = audio.currentTime;
    renderAt(Math.min(t, DURATION - 0.01));
  };
  requestAnimationFrame(tick);
}
init().catch(e => { console.error(e); loadEl.textContent = 'خطأ في التحميل'; window.__error = String(e && e.stack || e); });
