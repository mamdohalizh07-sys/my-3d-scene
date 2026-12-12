// الحوض الجاف — مشهد three.js سينمائي طولي (بدون أدوات بناء)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { FoamWater } from './water.js';
import * as TX from './tex.js';

const Q = new URLSearchParams(location.search);
const EXPORT = Q.has('export');
if (EXPORT) document.documentElement.classList.add('export');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeIO = (t) => { t = clamp(t); return 0.5 - 0.5 * Math.cos(Math.PI * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/* ================= النص والتوقيت (من تحليل الصوت) ================= */
const LINES = [
  [0.05, 2.71, 'لو تحفر حفرة جنب البحر…|وش يصير؟'],
  [3.17, 5.14, 'البحر يدخل… وتمتلي'],
  [5.15, 8.29, 'بس هذي الحفرة…|ممكن تصلّح سفن عملاقة'],
  [8.82, 13.26, '<b>المشكلة:</b> السفينة تحت الماء…|مغطاة بالقواقع والصدأ'],
  [13.56, 15.51, 'وما تقدر تصلّحها وهي في البحر'],
  [16.01, 19.73, '<g>الحل:</g> تحفر حفرة كبيرة…|تدخّل السفينة فيها'],
  [19.84, 22.49, 'وتسكّر البوابة…|وتشفط الماء برا'],
  [22.92, 27.35, 'بس طلعت <b>مشكلة:</b> لما ينزل الماء…|السفينة تطيح على جنبها'],
  [27.81, 32.62, '<g>الحل:</g> قبل لا تدخل السفينة…|ترص صفوف من الكتل في قاع الحفرة'],
  [32.97, 36.06, 'ولما ينزل الماء…|السفينة تقعد عليها بالضبط'],
  [36.28, 38.51, 'وتسندها من الجوانب…|بدعامات خشب'],
  [39.06, 41.58, '<b>المشكلة</b> الثانية: البوابة'],
  [41.58, 44.92, 'لازم تتحمل ضغط البحر كله…|وتنفتح وتتسكّر'],
  [45.37, 47.84, '<g>الحل:</g> بوابة تطفو مثل السفينة'],
  [48.19, 50.96, 'تعبّيها ماء…|تنزل في مكانها وتسكّر'],
  [51.36, 53.42, 'تفضّيها… تطفو وتطلع'],
  [53.87, 55.90, '<b>المشكلة</b> الثالثة: تحت الأرض'],
  [56.02, 59.15, 'المي الجوفية حول الحفرة…|أعلى من أرضيتها'],
  [59.51, 61.43, 'تضغط من تحت… وتبي تطلع'],
  [61.80, 64.75, 'وكل ما فضّيت الحفرة أكثر…|الضغط يزيد'],
  [64.75, 66.29, 'لين تتشقق الأرضية'],
  [66.72, 71.25, '<g>الحل:</g> أرضية خرسانة سميكة وثقيلة…|أثقل من ضغط الماء'],
  [71.60, 74.81, 'وأنابيب تصرّف المي الجوفية…|قبل لا توصل لها'],
  [75.19, 77.36, 'ومبروك… سويت حوض جاف'],
];
const DURATION = 78.6;
const S = LINES.map((l, i) => i === 0 ? 0 : l[0]); // scene i starts with its sentence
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
    let mx = 0; for (const sp of spans) mx = Math.max(mx, sp.getBoundingClientRect().width);
    const k = mx > avail ? avail / mx : 1; for (const sp of spans) sp.style.fontSize = `calc(3.5cqh * ${k.toFixed(3)})`; }
  subEl.style.opacity = op.toFixed(3);
}

/* ================= المحرّك ================= */
const stage = document.getElementById('stage');
const RW = EXPORT ? (+Q.get('w') || 1080) : 0, RH = Math.round(RW * 16 / 9);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: EXPORT });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
stage.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 9 / 16, 0.3, 6000); camera.layers.enable(2);

function sizeNow() {
  if (EXPORT) return [RW, RH];
  const r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  return [Math.round(r.width * dpr), Math.round(r.height * dpr)];
}
let W = 0, H = 0;
const rtOpts = { type: THREE.HalfFloatType, samples: 4 };
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(16, 16, rtOpts));
composer.renderToScreen = false;
const renderPass = new RenderPass(scene, camera); composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.12, 0.35, 0.93); composer.addPass(bloom);
composer.addPass(new OutputPass());
const rtA = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
const blendMat = new THREE.ShaderMaterial({
  uniforms: { tA: { value: null }, tB: { value: null }, f: { value: 0 }, vig: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform sampler2D tA,tB; uniform float f,vig; varying vec2 vUv;
    void main(){ vec3 c=mix(texture2D(tA,vUv).rgb,texture2D(tB,vUv).rgb,f);
      vec2 d=(vUv-0.5)*vec2(0.9,1.0); c*=1.0-vig*smoothstep(0.25,0.85,length(d)*1.25);
      gl_FragColor=vec4(c,1.0);} `, depthTest: false, depthWrite: false
});
const copyMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: blendMat.vertexShader,
  fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=texture2D(t,vUv); }', depthTest: false, depthWrite: false });
const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blendMat); fsScene.add(fsQuad);
function resize() {
  const [w, h] = sizeNow(); if (w === W && h === H) return; W = w; H = h;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  composer.setPixelRatio(1); composer.setSize(w, h); rtA.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* ================= ضوء وسماء (sky.hdr) ================= */
const SUN = V(0.555, 0.743, 0.374).normalize();
const sun = new THREE.DirectionalLight(0xfff1df, 3.1);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2.5;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 1200;
scene.add(sun, sun.target);
const uwHemi = new THREE.HemisphereLight(0x7fd3dc, 0x1f5a52, 0); scene.add(uwHemi);
function shadowAt(c, r) {
  sun.position.copy(c).addScaledVector(SUN, 500); sun.target.position.copy(c);
  const s = sun.shadow.camera; s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.updateProjectionMatrix();
}

/* ================= مواد مشتركة + باتش للشيدر ================= */
const U = {
  uTime: { value: 0 }, uWetTop: { value: -100 }, uWaterY: { value: -100 }, uMacro: { value: null },
  uCapOn: { value: 0 }, uCapPlane: { value: new THREE.Vector4(1, 0, 0, 1e6) }, uCaustic: { value: 0 }, uCausticTex: { value: null },
  uFoul: { value: 0 }, uCapLight: { value: 1.0 }, uFresh: { value: 0 },
};
const CLIP = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6);
const clipMats = new Set(), capMats = new Set();
function setClip(n, c) { // keep side where n·p + c >= 0
  const side = n ? THREE.DoubleSide : THREE.FrontSide;
  for (const m of capMats) if (m.side !== side) { m.side = side; m.needsUpdate = true; }
  if (!n) { CLIP.normal.set(-1, 0, 0); CLIP.constant = 1e6; U.uCapOn.value = 0; return; }
  CLIP.normal.copy(n); CLIP.constant = c; U.uCapOn.value = 1; U.uCapPlane.value.set(n.x, n.y, n.z, c);
}
const CAPGLSL = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 capColor(int kind, vec3 p){
  vec2 q = abs(uCapPlane.x)>0.5 ? p.zy : p.xy;
  float n = vn(q*1.3)*0.6+vn(q*4.1)*0.4;
  if(kind==1){ // soil strata: topsoil / sand / silty clay / sand+gravel / clay / rock
    float y = p.y + (vn(vec2(q.x*0.045,3.))-0.5)*2.2 + (n-0.5)*0.45;
    float peb = smoothstep(0.82,0.86, vn(q*3.1+7.))*0.7 ; float peb2 = smoothstep(0.86,0.9, vn(q*1.4+3.))*0.6;
    vec3 c;
    if(y>1.0) c=mix(vec3(0.20,0.14,0.09),vec3(0.27,0.19,0.12),n);
    else if(y>-5.5) { c=mix(vec3(0.70,0.57,0.38),vec3(0.62,0.50,0.33),smoothstep(0.35,0.65,fract(y*0.9+n*0.4))); c=mix(c,vec3(0.5,0.47,0.42),peb*0.4); }
    else if(y>-9.5) c=mix(vec3(0.44,0.35,0.26),vec3(0.38,0.30,0.22),fract(y*1.3+n*0.6));
    else if(y>-20.) { c=vec3(0.56,0.48,0.36); c=mix(c,vec3(0.40,0.39,0.37),peb); c=mix(c,vec3(0.30,0.29,0.28),peb2*0.7); }
    else if(y>-30.) c=mix(vec3(0.36,0.30,0.25),vec3(0.31,0.26,0.22),smoothstep(0.4,0.6,fract(y*0.4+n*0.3)));
    else { float rk=vn(q*0.35)*0.6+vn(q*1.1)*0.4; c=mix(vec3(0.42,0.40,0.37),vec3(0.33,0.32,0.30),smoothstep(0.3,0.7,rk)); }
    return c*(0.9+n*0.2);
  }
  if(kind==2){ // concrete with aggregate
    float a = smoothstep(0.7,0.85, vn(q*6.))*0.05;
    vec3 c = vec3(0.40,0.40,0.395)*(0.94+n*0.1) - a;
    return mix(c, vec3(0.42,0.43,0.44), uFresh);
  }
  if(kind==3) return vec3(0.17,0.17,0.18)*(0.9+n*0.2); // steel
  if(kind==4){ float r=0.5+0.5*sin(length(q*3.)*9.); return vec3(0.46,0.33,0.2)*(0.85+r*0.2); } // wood
  if(kind==5){ float g=vn(q*5.); return mix(vec3(0.24,0.23,0.21),vec3(0.46,0.44,0.41),smoothstep(0.4,0.55,g))*(0.85+n*0.25); } // gravel
  if(kind==6) return vec3(0.12,0.13,0.14); // pipe
  if(kind==7){ float a = smoothstep(0.7,0.85, vn(q*6.))*0.04; return vec3(0.30,0.31,0.32)*(0.95+n*0.08) - a; } // fresh concrete
  return vec3(0.5);
}`;
function patch(mat, o = {}) {
  mat.userData.patch = o;
  if (o.cap) { mat.clippingPlanes = [CLIP]; mat.shadowSide = THREE.FrontSide; clipMats.add(mat); capMats.add(mat); }
  else if (o.clip) { mat.clippingPlanes = [CLIP]; clipMats.add(mat); }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp4 = vec4(transformed,1.0);
          #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
          #endif
          vWP = (modelMatrix * wp4).xyz; }`);
    let pre = `varying vec3 vWP; uniform float uTime,uWetTop,uWaterY,uCapOn,uCaustic,uFoul,uCapLight,uFresh; uniform vec4 uCapPlane; uniform sampler2D uMacro,uCausticTex; uniform mat4 projectionMatrix;\n${CAPGLSL}\n`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + pre);
    let mapAdd = '';
    if (o.macro) mapAdd += `diffuseColor.rgb *= mix(0.80, 1.14, texture2D(uMacro, vWP.xz*${o.macro.toFixed(5)}).r);\n`;
    if (o.stain) mapAdd += `{ float sn = texture2D(uMacro, vec2(vWP.x+vWP.z, vWP.y*2.0)*0.035).r;
        float alg = 1.0 - smoothstep(-1.8, 0.2, vWP.y + (sn-0.5)*1.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.74,0.77,0.64), alg*0.7);
        float band = smoothstep(0.25,0.0,abs(vWP.y+0.35+(sn-0.5)*0.3)); diffuseColor.rgb *= 1.0-band*0.25;
        float low = 1.0 - smoothstep(-13.0, -9.0, vWP.y); diffuseColor.rgb *= 1.0-low*0.18*sn; }\n`;
    if (o.wet) mapAdd += `float wetM = step(vWP.y, uWetTop) * step(uWaterY-0.05, vWP.y); diffuseColor.rgb *= mix(1.0, 0.58, wetM);\n`;
    if (o.foul) mapAdd += `{ float fn = texture2D(uMacro, vWP.xz*0.09+vWP.y*0.05).r; float fn2 = texture2D(uMacro, vWP.xy*0.37).r;
        float under = 1.0 - smoothstep(-0.9, -0.2, vWP.y);
        float m = under * uFoul * smoothstep(0.35, 0.65, fn*0.7+fn2*0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.27,0.31,0.16), vec3(0.50,0.25,0.10), smoothstep(0.3,0.7,fn2)), m*0.92);
        float rs = smoothstep(0.55, 0.75, texture2D(uMacro, vec2(vWP.x*0.6+vWP.z*0.6, vWP.y*0.15)).r) * under * uFoul; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42,0.20,0.08), rs*0.7); }\n`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + mapAdd);
    if (o.wet) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(1.0, 0.3, wetM);');
    let tail = '';
    if (o.caustic) tail += `{ vec2 cu = vWP.xz*0.06 + vec2(vWP.y*0.03);
        float c1 = texture2D(uCausticTex, cu + vec2(uTime*0.021, uTime*0.013)).r, c2 = texture2D(uCausticTex, cu*1.31 - vec2(uTime*0.017,-uTime*0.019)).r;
        vec3 wN = inverseTransformDirection(normal, viewMatrix); float up = clamp(wN.y, 0.0, 1.0);
        float depthF = exp(-max(0.0,-vWP.y)*0.06);
        outgoingLight += diffuseColor.rgb * min(c1,c2) * 5.0 * uCaustic * up * depthF; }\n`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', tail + '#include <opaque_fragment>');
    if (o.holeKill) sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (uCapOn > 0.5 && gl_FrontFacing && abs(vWP.z) < 22.8 && vWP.x > -206.6 && vWP.y < 2.4) discard;`);
    if (o.cap) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
        if (uCapOn > 0.5 && !gl_FrontFacing) {
          vec3 n = uCapPlane.xyz; vec3 dir = vWP - cameraPosition;
          float tt = -(dot(n, cameraPosition) + uCapPlane.w) / dot(n, dir);
          vec3 pc = cameraPosition + dir * tt;
          gl_FragColor = vec4(capColor(${o.cap}, pc) * uCapLight, 1.0);
        }`);
    }
  };
  mat.customProgramCacheKey = () => JSON.stringify(o);
  return mat;
}
const CAP = { soil: 1, concrete: 2, steel: 3, wood: 4, gravel: 5, pipe: 6, fresh: 7 };

// box-projected world UVs (metres / scale)
function boxUV(geo, scale = 4, mtx) {
  const p = geo.attributes.position, n = geo.attributes.normal; const uv = new Float32Array(p.count * 2);
  const v = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i); if (mtx) { v.applyMatrix4(mtx); nn.transformDirection(mtx); }
    const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z);
    let a, b; if (ay >= ax && ay >= az) { a = v.x; b = v.z; } else if (ax >= az) { a = v.z; b = v.y; } else { a = v.x; b = v.y; }
    uv[i * 2] = a / scale; uv[i * 2 + 1] = b / scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}

/* ================= تحميل ================= */
const loadEl = document.getElementById('load');
const gl = new GLTFLoader();
async function init() {
  resize();
  const pm = new THREE.PMREMGenerator(renderer);
  const [hdr, shipG, craneG, whG, wa, wb] = await Promise.all([
    new HDRLoader().loadAsync('sky.hdr'), gl.loadAsync('ship.glb'), gl.loadAsync('crane.glb'),
    gl.loadAsync('warehouse.glb'), gl.loadAsync('worker_a.glb'), gl.loadAsync('worker_b.glb')]);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  SKY.bg = hdr; scene.background = hdr; scene.backgroundIntensity = 1.0;
  scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = 0.9;
  buildTextures();
  buildWorld();
  buildShip(shipG);
  buildProps(craneG, whG, wa, wb);
  buildBlocksAndShores();
  buildUnderwater();
  buildSection();
  // warm up: compile every program once
  for (const s of SHOTS) { applyShot(s, s.a + 0.01); renderer.compile(scene, camera); }
  window.__ready = true;
  if (!EXPORT) { loadEl.textContent = ''; const b = document.getElementById('play'); b.disabled = false; }
}
const SKY = { bg: null };

/* ================= نسيج ================= */
const T = {};
function rep(set, r) { for (const k in set) { set[k] = set[k].clone(); set[k].repeat.set(r, r); set[k].needsUpdate = true; } return set; }
function buildTextures() {
  T.concrete = TX.concrete(1024, 1);
  T.concrete2 = TX.concrete(1024, 7, 0.3);
  T.rust = TX.rustSteel(1024, 3, [0.24, 0.25, 0.25]);
  T.wood = TX.wood(512, 5);
  T.sand = TX.ground('sand', 1024, 7);
  T.soil = TX.ground('soil', 1024, 9);
  T.mud = TX.ground('mud', 512, 11);
  T.gravel = TX.ground('gravel', 512, 13);
  T.apron = TX.ground('apron', 1024, 15);
  T.foam = TX.foamTex(512);
  T.waterN = TX.waterNormals(512);
  T.crack = TX.crackTex(1024);
  T.sprite = TX.sprite(64);
  T.caustic = TX.causticTex(512);
  // macro variation noise
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = TX.fbm(x / N * 4, y / N * 4, 6, 4, 77); const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = v * 255; d[o + 3] = 255; }
  const mt = new THREE.DataTexture(d, N, N); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.magFilter = THREE.LinearFilter; mt.minFilter = THREE.LinearMipmapLinearFilter; mt.generateMipmaps = true; mt.needsUpdate = true;
  U.uMacro.value = mt; U.uCausticTex.value = T.caustic;
}
function stdMat(set, extra = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ map: set.map, roughnessMap: set.roughnessMap, normalMap: set.normalMap, metalnessMap: set.roughnessMap, roughness: 1, metalness: 0 }, extra));
}

/* ================= العالم ================= */
const G = {}; // groups
const M = {}; // materials
const FLOOR = -13, COPE = 2.5, DW = 18; // dock floor top, coping, half width at floor
const DX0 = -200, DX1 = 0; // dock head .. entrance
const GATE = { x0: -6.5, x1: -1.5, y0: -13, y1: 3, z: 21.4 };
const SIT_KEEL = -10.8; // keel height when sitting on blocks
const DRAFT = 6.5;
let sea, dockWater, pitWater;

function group(name) { const g = new THREE.Group(); g.name = name; scene.add(g); G[name] = g; return g; }

function buildWorld() {
  group('coast'); group('dock'); group('always'); group('under'); group('section'); group('zsec');
  // ---------- materials
  M.concrete = patch(stdMat(rep(T.concrete, 1), { color: 0xe6e2da }), { stain: true, wet: true, cap: CAP.concrete });
  M.floor = patch(stdMat(rep(T.concrete2, 1 / 2), { color: 0xc4c0b8 }), { wet: true, cap: CAP.concrete, macro: 0.02 });
  M.quay = patch(stdMat(rep(T.concrete, 1)), { stain: true, cap: CAP.soil, holeKill: true });
  M.land = patch(stdMat(rep(T.soil, 1 / 8), { color: 0xc9b9a4 }), { macro: 0.004, cap: CAP.soil });
  M.apron = patch(stdMat(rep(T.apron, 1 / 6), { color: 0xd0cbc2 }), { macro: 0.01, clip: true });
  M.seabed = patch(stdMat(rep(T.sand, 1 / 6), { color: 0xd8d0c0 }), { macro: 0.01, cap: CAP.soil, caustic: true });
  M.subsoil = patch(new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 1 }), { cap: CAP.soil });
  M.gravel = patch(stdMat(rep(T.gravel, 1 / 2)), { cap: CAP.gravel });
  M.gate = patch(stdMat(rep(T.rust, 1 / 3), { metalness: 1 }), { cap: CAP.steel, wet: true });
  M.gateDeck = patch(stdMat(rep(T.rust, 1 / 4), { color: 0x9a9a9a, metalness: 1 }), { cap: CAP.steel });
  M.wood = patch(stdMat(rep(T.wood, 1 / 1.2)), { cap: CAP.wood, wet: true });
  M.blockC = patch(stdMat(rep(T.concrete2, 1 / 2)), { cap: CAP.concrete, wet: true, stain: false });
  M.coast = patch(new THREE.MeshStandardMaterial({ map: rep(T.sand, 1 / 7).map, normalMap: T.sand.normalMap, roughnessMap: T.sand.roughnessMap, vertexColors: true, roughness: 1 }), { macro: 0.006 });
  M.coast.normalMap = M.coast.map.clone(); M.coast.normalMap = rep({ n: T.sand.normalMap }, 1 / 7).n; M.coast.roughnessMap = rep({ r: T.sand.roughnessMap }, 1 / 7).r;
  M.steelPaint = patch(new THREE.MeshStandardMaterial({ color: 0xd8b21c, roughness: 0.55, metalness: 0.3 }), {});
  M.bollard = patch(stdMat(rep(T.rust, 1), { color: 0x555555, metalness: 1 }), {});

  // ---------- sea (x > 0) with notch into the dock entrance
  const sh = new THREE.Shape();
  sh.moveTo(0, -4000); sh.lineTo(4000, -4000); sh.lineTo(4000, 4000); sh.lineTo(0, 4000); sh.lineTo(0, 22.5);
  sh.lineTo(0, DW + 3); sh.lineTo(-1.45, DW + 3); sh.lineTo(-1.45, -DW - 3); sh.lineTo(0, -DW - 3); sh.lineTo(0, -4000);
  const seaGeo = new THREE.ShapeGeometry(sh, 4); seaGeo.rotateX(Math.PI / 2); // shape y -> world z
  fixPlaneUp(seaGeo);
  sea = makeWater(seaGeo, { color: 0x0f4a55, size: 1.0, dist: 1.6 });
  G.always.add(sea);
  // foam masks
  FOAM.coast = foamMask('coast'); FOAM.dock = foamMask('dock'); FOAM.gate = foamMask('gate');
  // dock water (inside dock)
  const dg = new THREE.PlaneGeometry(DX1 - 1.55 - DX0, 43); dg.rotateX(-Math.PI / 2); dg.translate((DX0 + DX1 - 1.55) / 2, 0, 0);
  dockWater = makeWater(dg, { color: 0x2b6e69, size: 1.3, dist: 0.5, alpha: 0.999 }); dockWater.material.uniforms.deepColor.value.set(0x123f3d);
  G.dock.add(dockWater);

  // ---------- seabed (sea side), deep soil block for sections
  const sb = new THREE.Mesh(boxUV(new THREE.BoxGeometry(1600, 66, 3000), 6), M.seabed); sb.position.set(800, -14 - 33, 0); sb.receiveShadow = true; sb.layers.set(2); G.always.add(sb);
  // ---------- far land beyond the near area (both eras)
  const far = new THREE.Shape(); far.moveTo(-4000, -4000); far.lineTo(0, -4000); far.lineTo(0, 4000); far.lineTo(-4000, 4000); far.lineTo(-4000, -4000);
  const hole = new THREE.Path(); hole.moveTo(-420, -420); hole.lineTo(-420, 420); hole.lineTo(0.0, 420); hole.lineTo(0.0, -420); hole.lineTo(-420, -420);
  far.holes.push(hole);
  const farG = new THREE.ShapeGeometry(far, 2); farG.rotateX(Math.PI / 2); fixPlaneUp(farG); farG.translate(0, COPE, 0);
  setUVfromXZ(farG, 1);
  const farM = new THREE.Mesh(farG, M.land); farM.receiveShadow = true; G.always.add(farM);

  buildCoast();
  buildDock();
}
function fixPlaneUp(g) { // after rotateX(+PI/2) normals point down; flip faces
  const idx = g.index; if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } }
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  setUVfromXZ(g, 1);
}
function setUVfromXZ(g, s) { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / s; uv[i * 2 + 1] = p.getZ(i) / s; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
function makeWater(geo, o) {
  const w = new FoamWater(geo, {
    textureWidth: EXPORT ? 540 : 512, textureHeight: EXPORT ? 960 : 512, waterNormals: T.waterN, sunDirection: SUN.clone(), sunColor: 0xfff3e2,
    waterColor: o.color, distortionScale: o.dist, alpha: o.alpha ?? 1.0, fog: false
  });
  const u = w.material.uniforms; u.size.value = o.size; u.foamTex.value = T.foam; u.foamAmount.value = 1;
  w.material.clippingPlanes = [CLIP];
  w.receiveShadow = true;
  return w;
}
const FOAM = {};
function foamMask(kind) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const rect = kind === 'coast' ? [-160, -240, 320, 480] : kind === 'gate' ? [0, -40, 80, 90] : [-215, -120, 335, 240];
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  const P = (x, z) => [(x - rect[0]) / rect[2] * N, (z - rect[1]) / rect[3] * N];
  const line = (pts, w, a, blur) => { g.filter = `blur(${blur}px)`; g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); };
  if (kind === 'coast') {
    // shoreline foam: where terrain crosses 0
    const pts = []; for (let z = -240; z <= 240; z += 3) { let x0 = 0; for (let x = -20; x < 60; x += 0.25) { if (coastH(x, z, 0) < 0.05) { x0 = x; break; } } pts.push([x0 + Math.sin(z * 0.11) * 2.5 + Math.sin(z * 0.37) * 1.2, z]); }
    line(pts, 7, 0.55, 4); line(pts, 18, 0.2, 10);
    // breach: channel + radial plume into the pit
    line([[10, 0], [-30, 0]], 30, 1.0, 8);
    { g.filter = 'blur(10px)'; const c0 = P(-38, 0); const gr = g.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], 26 / rect[2] * N);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
    // pit rim
    { const rim = []; for (let a = 0; a <= 6.3; a += 0.05) { const c = Math.cos(a), s2 = Math.sin(a); const k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s2), 4), -0.25) * 0.93; rim.push([PIT.cx + PIT.a * c * k, PIT.b * s2 * k]); } line(rim, 7, 0.6, 5); }
  } else if (kind === 'gate') {
    const th = 0.35, c = Math.cos(th), s2 = Math.sin(th);
    const W = (lx, lz) => [38 + lx * c + lz * s2, 4 - lx * s2 + lz * c];
    const ring = [W(-6.5, -21.4), W(-1.5, -21.4), W(-1.5, 21.4), W(-6.5, 21.4), W(-6.5, -21.4)];
    line(ring, 5, 0.95, 3); line(ring, 16, 0.4, 9);
  } else {
    const q = [[0, -120], [0, -22.5], [-1.5, -21], [-1.5, 21], [0, 22.5], [0, 120]];
    line(q, 9, 0.85, 4); line(q, 22, 0.3, 9);
    // dock interior walls
    const wall = [[-1.6, -21], [-200, -21], [-200, 21], [-1.6, 21]];
    line(wall, 8, 0.8, 4); line(wall, 18, 0.3, 8);
  }
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return { tex: t, rect: new THREE.Vector4(...rect) };
}
function useFoam(w, f) { w.material.uniforms.foamMask.value = f.tex; w.material.uniforms.foamRect.value.copy(f.rect); }

/* ---------- الساحل والحفرة (المشاهد ١-٣) ---------- */
const PIT = { cx: -78, a: 46, b: 28, bottom: -9 };
let breachK = 0;
function coastH(x, z, b) {
  // plateau 2.5 → beach → underwater slope
  let h = 2.5;
  const n = (TX.fbm(x * 0.02 + 10, z * 0.02 + 10, 4, 1e6, 3) - 0.5) * 1.2;
  if (x > -14) h = lerp(2.5, 0.5, sstep(-14, 2, x)) - Math.max(0, x - 2) * 0.17;
  h = Math.max(h, -16);
  h += n * sstep(-30, -16, x) * (1 - sstep(10, 30, x)) * 0.6 + (x < -14 ? n * 0.5 : 0);
  // pit (rounded rectangle, dug with 1:1.4 slopes)
  const dx = (x - PIT.cx) / PIT.a, dz = z / PIT.b;
  const d = Math.pow(Math.pow(Math.abs(dx), 4) + Math.pow(Math.abs(dz), 4), 0.25);
  // earth barrier between pit and sea (compacted berm)
  { const bz = 1 - sstep(70, 95, Math.abs(z)); h += 3.4 * Math.exp(-Math.pow((x + 22) / 6.5, 2)) * bz * (0.92 + 0.16 * TX.vnoise(x * 0.25, z * 0.25, 1e6, 4)); }
  if (d < 1.0) {
    const rough = (TX.vnoise(x * 0.45, z * 0.45, 1e6, 6) - 0.5) * 0.9 + (TX.vnoise(x * 1.3, z * 1.3, 1e6, 8) - 0.5) * 0.35;
    const benchY = -3.2 + rough * 0.4;
    h = lerp(h, benchY, sstep(1.0, 0.915, d + rough * 0.006));                // upper cut wall
    h = lerp(h, PIT.bottom + (TX.vnoise(x * 0.3, z * 0.3, 1e6, 5) - 0.5) * 0.45, sstep(0.875, 0.8, d + rough * 0.006)); // lower wall
  }
  // spoil heaps
  for (const [hx, hz, r, hh] of [[-82, 47, 17, 5.5], [-120, 40, 13, 4], [-60, -46, 15, 4.5], [-135, -30, 11, 3.5]]) {
    const q = Math.hypot(x - hx, z - hz) / r; if (q < 1) h += hh * Math.pow(Math.cos(q * Math.PI / 2), 1.6) * (0.85 + 0.3 * TX.vnoise(x * 0.4, z * 0.4, 1e6, 9));
  }
  // breach channel: from sea (x≈+6) through the barrier into the pit
  if (b > 0) {
    const w = 4.0 + 6 * b, prof = Math.exp(-Math.pow(z / w, 4));
    const along = sstep(8, -2, x) * sstep(-46, -36, x);
    const floor = lerp(0.0, -3.0, sstep(-12, -34, x));
    const reach = sstep(-36 + 46 * (1 - b), -36 + 46 * (1 - b) + 6, -x * -1 + 0) ; // unused smoothing
    const target = Math.min(h, floor);
    h = lerp(h, target, prof * along * clamp(b * 1.6) * (x > 6 - 50 * b ? 1 : 0));
  }
  return h;
}
let coastMesh, coastGeo;
function buildCoast() {
  // non-uniform grid: dense around the pit/barrier
  const xs = [], zs = [];
  const fx = (u) => { const t = u * 2 - 1; return -150 + (t + 1) / 2 * 230; }; // -150..80 (dense)
  for (let i = 0; i <= 230; i++) xs.push(-150 + i);
  for (let x = -155; x >= -420; x -= 5 + (-x - 155) * 0.05) xs.unshift(x); xs.unshift(-420);
  for (let x = 82; x <= 140; x += 3) xs.push(x);
  for (let i = -80; i <= 80; i++) zs.push(i);
  for (let z = 82; z <= 420; z += 2 + (z - 80) * 0.05) { zs.push(z); zs.unshift(-z); } zs.push(420); zs.unshift(-420);
  const nx = xs.length, nz = zs.length; const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; pos[k * 3] = xs[i]; pos[k * 3 + 2] = zs[j]; uv[k * 2] = xs[i]; uv[k * 2 + 1] = zs[j]; }
  const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
  coastGeo = new THREE.BufferGeometry(); coastGeo.setIndex(idx);
  coastGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); coastGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); coastGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  coastGeo.userData = { nx, nz };
  updateCoast(0, true);
  coastMesh = new THREE.Mesh(coastGeo, M.coast); coastMesh.layers.set(2); coastMesh.receiveShadow = true; coastMesh.castShadow = true; G.coast.add(coastMesh);
  // pit water
  const pg = new THREE.PlaneGeometry(110, 70); pg.rotateX(-Math.PI / 2); pg.translate(PIT.cx + 18, 0, 0);
  pitWater = makeWater(pg, { color: 0x4d4a3a, size: 1.2, dist: 1.2 }); pitWater.material.uniforms.deepColor.value.set(0x2b291f);
  G.coast.add(pitWater);
  buildBreachFX();
}
function coastColor(x, z, h) {
  // dry sand → darker damp soil in the pit, wet sand near water line
  const pitK = (() => { const dx = (x - PIT.cx) / PIT.a, dz = z / PIT.b; const d = Math.pow(Math.pow(Math.abs(dx), 4) + Math.pow(Math.abs(dz), 4), 0.25); return sstep(1.03, 0.92, d); })();
  const n = TX.vnoise(x * 0.15, z * 0.15, 1e6, 2);
  let c = [0.93 + n * 0.08, 0.86 + n * 0.07, 0.74 + n * 0.05];
  const soil = [0.78, 0.62, 0.47]; const dampSoil = [0.52, 0.42, 0.32];
  const sk = Math.max(pitK, 0);
  { // exposed strata on the pit walls
    const yy = h + (TX.vnoise(x * 0.05, z * 0.05, 1e6, 3) - 0.5) * 1.2;
    let st = yy > 1.2 ? [0.42, 0.31, 0.21] : yy > -1.4 ? [0.74, 0.58, 0.40] : yy > -3.6 ? [0.56, 0.44, 0.33] : yy > -6.4 ? [0.66, 0.55, 0.42] : [0.47, 0.39, 0.31];
    const band = 0.92 + 0.12 * Math.sin(yy * 5.3 + n * 3);
    st = st.map(v => v * band);
    const wetB = sstep(-6.8, -8.9, h); st = st.map((v, i) => lerp(v, dampSoil[i] * 0.9, wetB));
    c = c.map((v, i) => lerp(v, st[i], sk));
  }
  { const bk = Math.exp(-Math.pow((x + 22) / 7, 2)) * (1 - sstep(70, 95, Math.abs(z))) * (1 - sk); c = c.map((v, i) => lerp(v, [0.70, 0.57, 0.42][i] * (0.9 + n * 0.2), bk * 0.85)); }
  if (h < 1.1 && x > -20) { const w = sstep(1.1, 0.3, h); c = c.map(v => v * (1 - 0.38 * w)); }
  // heaps: slightly redder fresh soil
  return c;
}
function updateCoast(b, full) {
  const p = coastGeo.attributes.position, c = coastGeo.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (!full && !(x > -45 && x < 12 && Math.abs(z) < 26)) continue;
    const h = coastH(x, z, b); p.setY(i, h);
    const cc = coastColor(x, z, h); c.setXYZ(i, cc[0], cc[1], cc[2]);
  }
  p.needsUpdate = true; c.needsUpdate = true; coastGeo.computeVertexNormals(); coastGeo.computeBoundingSphere();
}
// breach: flowing sheet + spray
let flowMesh, sprayPts;
function buildBreachFX() {
  // flow sheet along channel centre, x from +7 down into pit
  const segs = 90, ws = 10, pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) for (let j = 0; j <= ws; j++) { pos.push(0, 0, 0); uv.push(i / segs, j / ws); }
  for (let i = 0; i < segs; i++) for (let j = 0; j < ws; j++) { const a = i * (ws + 1) + j, b = a + 1, c = a + ws + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { foam: { value: T.foam }, nrm: { value: T.waterN }, time: { value: 0 }, front: { value: 0 }, sunDir: { value: SUN }, env: { value: null }, fade: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D foam,nrm; uniform float time,front,fade; uniform vec3 sunDir; varying vec2 vUv; varying vec3 vW;
      void main(){
        float along=vUv.x; if(along>front) discard;
        float edge=smoothstep(0.0,0.18,vUv.y)*smoothstep(1.0,0.82,vUv.y);
        vec2 fu=vec2(vUv.x*6.0 - time*1.9, vUv.y*1.3);
        float f1=texture2D(foam,fu).r, f2=texture2D(foam,fu*vec2(2.1,1.7)+vec2(-time*0.7,0.3)).r;
        float churn=clamp(f1*0.7+f2*0.6,0.,1.);
        vec3 n=normalize(vec3((texture2D(nrm,fu*0.5).rg-0.5)*1.4,1.));
        vec3 base=mix(vec3(0.20,0.27,0.24),vec3(0.42,0.44,0.38),0.4);
        float lit=0.55+0.45*max(dot(n.xzy,sunDir),0.);
        vec3 col=mix(base, vec3(0.92,0.94,0.93), smoothstep(0.35,0.75,churn))*lit*1.25;
        float fr=smoothstep(front, front-0.05, along);
        float a=edge*fr*fade*mix(0.75,1.0,churn);
        gl_FragColor=vec4(col,a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false
  });
  flowMesh = new THREE.Mesh(g, mat); flowMesh.frustumCulled = false; flowMesh.renderOrder = 2; G.coast.add(flowMesh);
  // spray particles
  const N = 3000, sp = new Float32Array(N * 3), seed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { seed[i * 4] = hash(i * 1.3); seed[i * 4 + 1] = hash(i * 2.7); seed[i * 4 + 2] = hash(i * 4.1); seed[i * 4 + 3] = hash(i * 5.9); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); pg.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const pmat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: T.sprite }, time: { value: 0 }, amt: { value: 0 }, src: { value: V(-30, 0, 0) }, scale: { value: 900 } },
    vertexShader: `attribute vec4 seed; uniform float time,amt,scale; uniform vec3 src; varying float vA; float b_w(float v){ return v; }
      void main(){ float life=fract(seed.x+time*(0.55+seed.y*0.5)); vec3 p=src;
        float ang=seed.z*6.283; float sp=2.0+seed.w*7.0;
        float along = fract(seed.x*7.13); p.x += 14.0 - along*16.0; p.y += (along<0.5? 2.5 : 0.0);
        p += vec3(-abs(cos(ang))*sp*life*2.2 - seed.y*4.0, (8.0+seed.w*9.0)*life - 13.0*life*life, (seed.z-0.5)*(8.0+10.0*b_w(seed.y)) + sin(ang)*sp*life*1.3);
        vA = amt*(1.0-life)*smoothstep(0.0,0.08,life);
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=scale*(0.35+seed.y*0.9)/-mv.z; }`,
    fragmentShader: `uniform sampler2D tex; varying float vA; void main(){ float a=texture2D(tex,gl_PointCoord).a*vA; if(a<0.01) discard; gl_FragColor=vec4(vec3(0.90,0.92,0.91)*1.05,a*0.6); }`,
    transparent: true, depthWrite: false
  });
  sprayPts = new THREE.Points(pg, pmat); sprayPts.frustumCulled = false; sprayPts.renderOrder = 3; G.coast.add(sprayPts);
}
function updateFlow(b, front, level, t) {
  const p = flowMesh.geometry.attributes.position; const segs = 90, ws = 10;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, x = lerp(8, -44, u);
    const w = (3.0 + 4.5 * b) * (1 + sstep(-26, -44, x) * 1.6);
    for (let j = 0; j <= ws; j++) {
      const v = j / ws, z = (v - 0.5) * 2 * w;
      let y = coastH(x, z, b) + 0.35 + 0.25 * Math.sin(u * 40 - t * 9 + v * 3);
      y = Math.max(y, level + 0.08);
      if (x > 0) y = Math.max(y, 0.12);
      p.setXYZ(i * (ws + 1) + j, x, y, z);
    }
  }
  p.needsUpdate = true;
  flowMesh.material.uniforms.front.value = front; flowMesh.material.uniforms.time.value = t;
}

/* ---------- الحوض الخرساني ---------- */
const quayBoll = [];
let slabSides = [], landBlock, floorSlab, subSoil, gravelLayer, gateGroup, gateWater, gateShell;
function wallShape(inner, outer, slot) {
  // profile in (z, y) for +z wall; inner face steps (altars)
  const s = new THREE.Shape();
  if (slot) { s.moveTo(21.5, FLOOR); s.lineTo(21.5, COPE); }
  else { s.moveTo(DW, FLOOR); s.lineTo(DW, -6); s.lineTo(19.5, -6); s.lineTo(19.5, -2); s.lineTo(21, -2); s.lineTo(21, COPE); }
  s.lineTo(22.5, COPE); s.lineTo(22.5, FLOOR - 1.2); s.lineTo(slot ? 21.5 : DW, FLOOR - 1.2); s.closePath();
  return s;
}
function extrudeX(shape, x0, x1, mirror) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false, curveSegments: 2 });
  g.rotateY(-Math.PI / 2); g.translate(x1, 0, 0); // local z (0..depth) -> x (x1..x0)
  if (mirror) { g.scale(1, 1, -1); const idx = g.index; if (idx) for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } else { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { for (const att of Object.values(g.attributes)) { const sz = att.itemSize; for (let k = 0; k < sz; k++) { const t1 = att.array[(i + 1) * sz + k]; att.array[(i + 1) * sz + k] = att.array[(i + 2) * sz + k]; att.array[(i + 2) * sz + k] = t1; } } } } }
  g.computeVertexNormals();
  return g;
}
function buildDock() {
  const D = G.dock;
  // land block (plan with dock hole), extruded downward
  const pl = new THREE.Shape(); pl.moveTo(-420, -420); pl.lineTo(0, -420); pl.lineTo(0, 420); pl.lineTo(-420, 420); pl.lineTo(-420, -420);
  const hp = new THREE.Path(); hp.moveTo(-206, -22.5); hp.lineTo(-206, 22.5); hp.lineTo(0, 22.5); hp.lineTo(0, -22.5); hp.lineTo(-206, -22.5); pl.holes.push(hp);
  const lg = new THREE.ExtrudeGeometry(pl, { depth: 82.5, bevelEnabled: false }); lg.rotateX(Math.PI / 2); lg.translate(0, COPE, 0);
  // fix UVs: caps use (x,z); sides box-projected
  boxUV(lg, 1);
  landBlock = new THREE.Mesh(lg, [M.land, M.quay]); landBlock.receiveShadow = true; D.add(landBlock);
  // because boxUV assigned all, sides use quay concrete at 1/4 scale via material repeat
  M.quay.map.repeat.set(1 / 4, 1 / 4); M.quay.normalMap.repeat.set(1 / 4, 1 / 4); M.quay.roughnessMap.repeat.set(1 / 4, 1 / 4);
  // apron strip around the dock
  const ap = new THREE.Shape(); ap.moveTo(-232, -48); ap.lineTo(0, -48); ap.lineTo(0, 48); ap.lineTo(-232, 48); ap.lineTo(-232, -48);
  const ah = new THREE.Path(); ah.moveTo(-206, -22.5); ah.lineTo(-206, 22.5); ah.lineTo(0, 22.5); ah.lineTo(0, -22.5); ah.lineTo(-206, -22.5); ap.holes.push(ah);
  const ag = new THREE.ShapeGeometry(ap); ag.rotateX(Math.PI / 2); fixPlaneUp(ag); ag.translate(0, COPE + 0.02, 0);
  const apron = new THREE.Mesh(ag, M.apron); apron.receiveShadow = true; D.add(apron);
  // walls
  const parts = [[DX0 + 0.08, -7, false], [-7, -1, true], [-1, 0, false]];
  for (const [a, b, slot] of parts) for (const m of [false, true]) {
    const g = extrudeX(wallShape(0, 0, slot), a, b, m); boxUV(g, 4);
    const w = new THREE.Mesh(g, M.concrete); w.castShadow = w.receiveShadow = true; D.add(w);
  }
  // head wall
  const hw = new THREE.Mesh(boxUV(new THREE.BoxGeometry(6, COPE - FLOOR + 1.2, 45), 4), M.concrete); hw.position.set(-203, (COPE + FLOOR - 1.2) / 2, 0); hw.castShadow = hw.receiveShadow = true; D.add(hw);
  // floor slab (thickness animated in section)
  floorSlab = new THREE.Mesh(boxUV(new THREE.BoxGeometry(199.9, 1, 2 * DW - 0.1), 4), M.floor); floorSlab.receiveShadow = true; D.add(floorSlab);
  slabSides = [-1, 1].map(sd => { const m = new THREE.Mesh(boxUV(new THREE.BoxGeometry(199.9, 1, 4.45), 4), M.floor); m.userData.z = sd * 20.25; D.add(m); return m; });
  gravelLayer = new THREE.Mesh(boxUV(new THREE.BoxGeometry(199.9, 1, 44.9), 2), M.gravel); D.add(gravelLayer);
  subSoil = new THREE.Mesh(new THREE.BoxGeometry(205.8, 1, 44.9), M.subsoil); D.add(subSoil);
  setSlab(1.2);
  // bollards along coping
  const bg = new THREE.CylinderGeometry(0.28, 0.34, 0.8, 16); bg.translate(0, 0.4, 0);
  const capG = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16); capG.translate(0, 0.86, 0);
  const bm = new THREE.InstancedMesh(bg, M.bollard, 40), cm = new THREE.InstancedMesh(capG, M.bollard, 40); let k = 0;
  const mm = new THREE.Matrix4();
  for (let x = -190; x <= -15; x += 25) for (const z of [-23.3, 23.3]) { mm.makeTranslation(x, COPE, z); bm.setMatrixAt(k, mm); cm.setMatrixAt(k, mm); k++; }
  for (const z of [-30, -45, 30, 45]) { mm.makeTranslation(-0.9, COPE, z); bm.setMatrixAt(k, mm); cm.setMatrixAt(k, mm); k++; }
  bm.count = cm.count = k; quayBoll.push(bm, cm); bm.castShadow = cm.castShadow = true; D.add(bm, cm);
  // yellow safety edge line
  const ylM = new THREE.MeshStandardMaterial({ color: 0xc9a420, roughness: 0.7 });
  for (const z of [-22.9, 22.9]) { const yl = new THREE.Mesh(new THREE.PlaneGeometry(204, 0.25), ylM); yl.rotation.x = -Math.PI / 2; yl.position.set(-104, COPE + 0.035, z); D.add(yl); }
  // caisson gate
  buildGate();
}
function setSlab(th) { // slab from FLOOR down by th, then gravel 1m, then subsoil to -80
  floorSlab.scale.y = th; floorSlab.position.set(-99.95, FLOOR - th / 2, 0);
  const wb = FLOOR - 1.2, sh = Math.max(0.001, th - 1.2);
  for (const m of slabSides) { m.scale.y = sh; m.position.set(-99.95, wb - sh / 2, m.userData.z); m.visible = th > 1.21; }
  const gb = FLOOR - th; gravelLayer.scale.y = 1.8; gravelLayer.position.set(-99.95, gb - 0.9, 0);
  const st = gb - 1.8, sbt = -80; subSoil.scale.y = st - sbt; subSoil.position.set(-102.9, (st + sbt) / 2, 0);
}
function buildGate() {
  gateGroup = new THREE.Group(); G.always.add(gateGroup);
  const { x0, x1, y0, y1, z } = GATE, t = 0.45;
  const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
  const h = new THREE.Path(); h.moveTo(x0 + t, y0 + t); h.lineTo(x0 + t, y1 - t); h.lineTo(x1 - t, y1 - t); h.lineTo(x1 - t, y0 + t); h.closePath(); s.holes.push(h);
  // internal stiffening deck
  const g = new THREE.ExtrudeGeometry(s, { depth: 2 * z, bevelEnabled: false }); g.translate(0, 0, -z); boxUV(g, 4);
  gateShell = new THREE.Mesh(g, M.gate); gateShell.castShadow = gateShell.receiveShadow = true; gateGroup.add(gateShell);
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(boxUV(new THREE.BoxGeometry(x1 - x0, y1 - y0, t), 4), M.gate); e.position.set((x0 + x1) / 2, (y0 + y1) / 2, sd * (z - t / 2)); e.castShadow = e.receiveShadow = true; gateGroup.add(e); }
  // horizontal frames inside (visible in section)
  for (const yy of [-8.5, -3.5]) { const f = new THREE.Mesh(boxUV(new THREE.BoxGeometry(x1 - x0 - 2 * t, 0.25, 2 * z - 0.2), 2), M.gate); f.position.set((x0 + x1) / 2, yy, 0); gateGroup.add(f);
    // openings so water can pass: represent as gap in middle (two halves)
  }
  // deck fittings: pump house + bollards
  const ph = new THREE.Mesh(boxUV(new THREE.BoxGeometry(3.2, 2.2, 6), 2), M.gateDeck); ph.position.set((x0 + x1) / 2, y1 + 1.1, -12); ph.castShadow = true; gateGroup.add(ph);
  for (const zz of [-17, -6, 5, 16]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.6, 12), M.bollard); b.position.set(x1 - 0.5, y1 + 0.3, zz); gateGroup.add(b); }
  // ballast water inside (section view)
  const wm = new THREE.MeshPhysicalMaterial({ color: 0x2a8fa8, roughness: 0.15, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  gateWater = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 2 * t - 0.02, 1, z - 0.6), wm); gateWater.position.set((x0 + x1) / 2, 0, -(z - 0.6) / 2 - 0.01); gateWater.renderOrder = 4;
  gateGroup.add(gateWater);
}
function setGateWater(level01) { // fraction of inner height
  const inner = GATE.y1 - GATE.y0 - 0.9, h = Math.max(0.01, inner * level01);
  gateWater.scale.y = h; gateWater.position.y = GATE.y0 + 0.45 + h / 2; gateWater.visible = level01 > 0.004;
}

/* ================= السفينة ================= */
let ship, shipRoll, shipModel, hullMeshes = [], barnacles, shipWake;
function buildShip(g) {
  ship = new THREE.Group(); shipRoll = new THREE.Group(); const sc = new THREE.Group(); sc.scale.setScalar(1.18);
  shipModel = g.scene; shipModel.position.set(-3.115, -33.66, -13.55);
  sc.add(shipModel); shipRoll.add(sc); ship.add(shipRoll); scene.add(ship);
  shipModel.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true; hullMeshes.push(o);
      const m = o.material; m.envMapIntensity = 1.0;
      patch(m, { foul: m.name === '1002', caustic: true, wet: m.name === '1002' });
    }
  });
  // wake / bow wave (scene 3)
  const wg = new THREE.PlaneGeometry(60, 260, 1, 1); wg.rotateX(-Math.PI / 2);
  const wmat = new THREE.ShaderMaterial({
    uniforms: { foam: { value: T.foam }, time: { value: 0 }, amt: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D foam; uniform float time,amt; varying vec2 vUv;
      void main(){ float y=vUv.y; // 1 = bow end
        float x=(vUv.x-0.5)*2.0; float hull = 0.40 + (1.0-y)*0.5; // widening V
        float d=abs(abs(x)-hull*0.9); float kel=exp(-d*d*60.0)*(1.0-y)*smoothstep(1.0,0.7,y);
        float side=exp(-pow(abs(x)-0.38,2.0)*90.0)*smoothstep(0.42,0.6,y)*smoothstep(0.98,0.92,y);
        float trail=exp(-x*x*40.0)*smoothstep(0.44,0.0,y)*smoothstep(0.0,0.1,y)*1.2;
        float f=texture2D(foam,vec2(vUv.x*3.0,vUv.y*12.0-time*0.4)).r;
        float a=clamp((kel*0.8+side+trail)*(0.35+f),0.,1.)*amt;
        gl_FragColor=vec4(vec3(0.9,0.93,0.94),a*0.9);
        #include <colorspace_fragment>
      }`, transparent: true, depthWrite: false
  });
  shipWake = new THREE.Mesh(wg, wmat); shipWake.renderOrder = 2; scene.add(shipWake);
}
function setShip(x, keelY, z, yaw, roll = 0, pitch = 0) {
  ship.position.set(x, keelY, z); ship.rotation.set(0, yaw, 0); shipRoll.rotation.set(pitch, 0, roll); ship.updateMatrixWorld(true);
}

/* ================= رافعة ومبنى وعمّال ================= */
let crane, warehouse, workersWalk = [], workersStand = [];
function buildProps(cg, wg, wa, wb) {
  crane = cg.scene; crane.scale.setScalar(1.25); crane.position.set(-128, COPE, 36); crane.rotation.y = Math.PI * 1.04;
  crane.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; patch(o.material, { clip: true }); } });
  G.dock.add(crane);
  warehouse = wg.scene; warehouse.scale.setScalar(2.1); warehouse.rotation.y = -Math.PI / 2; warehouse.position.set(-40, COPE + 0.95 * 2.1, -52);
  warehouse.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; patch(o.material, { clip: true }); } });
  G.dock.add(warehouse);
  // walking workers (worker_b + procedural walk)
  wb.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  // [x, z, dir, phase, axis(0 = along x, 1 = along z)] — open floor in front of the bow and along the hull sides
  const lanes = [[-186, -12, 1, 0.0, 1], [-181, 10, -1, 0.35, 1], [-192, 3, 1, 0.7, 1], [-150, -14.6, 1, 0.15, 0], [-118, 14.6, -1, 0.5, 0], [-176, -4, 1, 0.25, 1]];
  for (const [x, z, dir, ph, axis] of lanes) {
    const o = SkeletonUtils.clone(wb.scene); const B = {}; o.traverse(b => { if (b.isBone) B[b.name.replace(/mixamorig1|_\d+$/g, '').replace(':', '')] = b; });
    const rest = {}; for (const k in B) rest[k] = B[k].rotation.clone();
    o.userData = { B, rest, x, z, dir, ph, axis }; G.dock.add(o); workersWalk.push(o);
  }
  // standing workers (worker_a)
  wa.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  const stands = [[-194, -7, 1.2], [-192.6, -5.8, -2.0], [-184, 14.5, 0.4], [-170, -15.2, 2.6], [-132, 15.4, -1.0]];
  for (const [x, z, ry] of stands) { const o = wa.scene.clone(); o.scale.setScalar(0.95); o.position.set(x, FLOOR + 0.95 * 0.95, z); o.rotation.y = ry; G.dock.add(o); workersStand.push(o); }
}
function animateWorkers(t) {
  for (const o of workersWalk) {
    const { B, rest, x, z, dir, ph, axis } = o.userData; const speed = 1.25, cyc = 1.05;
    if (axis) { o.position.set(x, FLOOR, z + dir * speed * t); o.rotation.y = dir > 0 ? 0 : Math.PI; }
    else { o.position.set(x + dir * speed * t, FLOOR, z); o.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
    const a = (t / cyc + ph) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    for (const k in rest) B[k].rotation.copy(rest[k]);
    B.LeftArm.rotation.x += 1.25; B.RightArm.rotation.x += 1.25; B.LeftForeArm.rotation.z += 0.3; B.RightForeArm.rotation.z -= 0.3;
    B.LeftUpLeg.rotation.x += 0.42 * s; B.RightUpLeg.rotation.x -= 0.42 * s;
    B.LeftLeg.rotation.x += -0.75 * Math.max(0, -c); B.RightLeg.rotation.x += -0.75 * Math.max(0, c);
    B.LeftArm.rotation.z += -0.32 * s; B.RightArm.rotation.z += -0.32 * s;
    o.position.y = FLOOR + Math.abs(Math.sin(a)) * 0.03;
  }
}

/* ================= الكتل والدعامات ================= */
let blocksC, blocksW, shores = [];
const ray = new THREE.Raycaster();
function hullHitUp(x, z) { // lowest hull point above (x,z) with ship in sitting pose
  ray.set(V(x, -40, z), V(0, 1, 0)); ray.far = 60; const h = ray.intersectObjects(hullMeshes, false); return h.length ? h[0].point.y : null;
}
function buildBlocksAndShores() {
  setShip(-95, SIT_KEEL, 0, Math.PI);
  const list = [];
  for (let x = -166; x <= -26; x += 2.6) for (const z of [0, -5.6, 5.6]) {
    const hy = hullHitUp(x, z); if (hy === null) continue; const H = hy - FLOOR; if (H < 1.8 || H > 4.2) continue;
    list.push([x, z, H]);
  }
  const n = list.length;
  blocksC = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.blockC, n);
  blocksW = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.wood, n * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  list.forEach(([x, z, H], i) => {
    const wH = 0.42, cH = H - wH;
    p.set(x, FLOOR + cH / 2, z); s.set(1.5, cH, 1.6); m.compose(p, q, s); blocksC.setMatrixAt(i, m);
    p.set(x, FLOOR + cH + 0.11, z); s.set(1.4, 0.22, 1.75); m.compose(p, q, s); blocksW.setMatrixAt(i * 2, m);
    p.set(x, FLOOR + cH + 0.22 + 0.1, z); s.set(1.3, 0.2, 1.75); m.compose(p, q, s); blocksW.setMatrixAt(i * 2 + 1, m);
  });
  blocksC.castShadow = blocksC.receiveShadow = blocksW.castShadow = blocksW.receiveShadow = true;
  boxUV(blocksC.geometry, 1.5); boxUV(blocksW.geometry, 1.2);
  G.blocks = new THREE.Group(); G.blocks.add(blocksC, blocksW); G.dock.add(G.blocks);
  BLOCKN = n;
  // shores: from altar faces to hull, inclined
  const sg = new THREE.BoxGeometry(0.6, 0.6, 1); sg.translate(0, 0, 0.5); boxUV(sg, 1.2);
  G.shores = new THREE.Group(); G.dock.add(G.shores);
  let k = 0;
  for (let x = -152; x <= -40; x += 5.6) for (const side of [-1, 1]) for (const tier of [0, 1, 2]) {
    const o = tier === 1 ? V(x, -1.8, side * 20.75) : tier === 0 ? V(x, -5.8, side * 19.25) : V(x + 2.8, -9.6, side * 17.75);
    const dir = tier === 1 ? V(0, -0.42, -side).normalize() : tier === 0 ? V(0, -0.12, -side).normalize() : V(0, 0.06, -side).normalize();
    ray.set(o, dir); ray.far = 16; const h = ray.intersectObjects(hullMeshes, false); if (!h.length) continue;
    const L = h[0].distance; if (L < 3) continue;
    const mesh = new THREE.Mesh(sg, M.wood); mesh.position.copy(o); mesh.lookAt(o.clone().add(dir)); mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData = { L, order: (x + 152) / 112 * 0.66 + tier * 0.08 + (side > 0 ? 0.04 : 0) + hash(k) * 0.05 };
    mesh.scale.z = L; G.shores.add(mesh); shores.push(mesh); k++;
    // wall pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 0.2), M.wood); pad.position.copy(o).add(V(0, 0, side * 0.08)); G.shores.add(pad); pad.userData.pad = mesh;
  }
}
let BLOCKN = 0;
function setShores(p) {
  for (const s of shores) { const k = clamp((p - s.userData.order) / 0.18); s.scale.z = Math.max(0.001, s.userData.L * easeIO(k)); s.visible = k > 0; }
  for (const c of G.shores.children) if (c.userData.pad) c.visible = c.userData.pad.visible;
}

/* ================= تحت الماء ================= */
let underSurf, rays = [], motes;
function buildUnderwater() {
  const UG = G.under;
  const sm = new THREE.ShaderMaterial({
    uniforms: { nrm: { value: T.waterN }, time: { value: 0 }, sunDir: { value: SUN } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D nrm; uniform float time; uniform vec3 sunDir; varying vec3 vW;
      void main(){
        vec2 uv=vW.xz*0.035; vec3 n1=texture2D(nrm,uv+vec2(time*0.012,time*0.009)).rgb*2.-1.; vec3 n2=texture2D(nrm,uv*1.9-vec2(time*0.016,-time*0.01)).rgb*2.-1.;
        vec3 n=normalize(vec3((n1.xy+n2.xy)*0.55,1.)).xzy; n.y=-n.y;
        vec3 v=normalize(vW-cameraPosition); // looking up
        float cosT=dot(-n, -v); // angle to normal
        float window_=smoothstep(0.66,0.78, v.y + (n.x+n.z)*0.25);
        vec3 deep=vec3(0.015,0.09,0.11);
        vec3 sky=vec3(0.55,0.85,0.92)*2.4;
        vec3 col=mix(deep*1.4, sky, window_);
        float sunS=pow(max(dot(v, sunDir),0.),24.);
        col+=vec3(1.,0.97,0.9)*sunS*6.0*window_;
        float d=length(vW-cameraPosition); col=mix(col, vec3(0.012,0.06,0.075), clamp(1.-exp(-d*0.025),0.,1.));
        gl_FragColor=vec4(col,1.);
      }`, side: THREE.DoubleSide
  });
  underSurf = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), sm); underSurf.rotation.x = Math.PI / 2; underSurf.position.y = -0.05; UG.add(underSurf);
  // god rays
  const rm = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float time; varying vec2 vUv; void main(){ float a=smoothstep(0.,0.5,vUv.x)*smoothstep(1.,0.5,vUv.x); a*=smoothstep(0.,0.3,vUv.y)*vUv.y; a*=0.5+0.5*sin(vUv.x*7.+time*0.7); gl_FragColor=vec4(vec3(0.6,0.9,0.95),a*0.05); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
  for (let i = 0; i < 10; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(2.5 + hash(i) * 4, 34), rm);
    r.position.set(150 + (hash(i * 3) - 0.5) * 120, -17, 40 + (hash(i * 7) - 0.5) * 120);
    r.rotation.set(0, hash(i * 11) * Math.PI, 0); r.rotateOnAxis(V(1, 0, 0), -0.15); r.rotateOnWorldAxis(V(0, 0, 1), SUN.x * 0.35);
    r.userData.b = r.position.clone(); UG.add(r); rays.push(r);
  }
  // suspended particles
  const N = 2500, p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { p[i * 3] = 150 + (hash(i) - 0.5) * 90; p[i * 3 + 1] = -1 - hash(i * 2.3) * 13; p[i * 3 + 2] = 40 + (hash(i * 3.7) - 0.5) * 90; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3));
  motes = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.07, color: 0x9fd6d0, transparent: true, opacity: 0.55, map: T.sprite, depthWrite: false, fog: true }));
  UG.add(motes);
}
function buildBarnacles() {
  // place on hull bottom/lower sides (ship in sea pose)
  const geo = new THREE.LatheGeometry([new THREE.Vector2(0.0, 0.0), new THREE.Vector2(1.0, 0.0), new THREE.Vector2(0.85, 0.45), new THREE.Vector2(0.5, 0.8), new THREE.Vector2(0.3, 0.75), new THREE.Vector2(0.22, 0.6), new THREE.Vector2(0.0, 0.62)], 9);
  geo.rotateX(Math.PI / 2); // axis +z = surface normal
  const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const k = 1 + (hash(i * 3.3) - 0.5) * 0.25; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i)); } geo.computeVertexNormals();
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.85, map: T.concrete2.map, emissive: 0x1b2a26, emissiveIntensity: 1 }), { caustic: true });
  const N = 7000; barnacles = new THREE.InstancedMesh(geo, mat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), z = V(0, 0, 1), col = new THREE.Color();
  let k = 0, tries = 0; ship.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(ship.matrixWorld).invert();
  while (k < N && tries < 5000) {
    tries++;
    // cluster centres
    const cx = (hash(tries * 1.7) - 0.5) * 130, cz = (hash(tries * 2.9) - 0.5) * 24;
    const lp = V(cx, -10, cz).applyMatrix4(ship.matrixWorld); const dir = hash(tries * 5.1) < 0.65 ? V(0, 1, 0) : V(0, 0.25, 0);
    let o, d;
    if (dir.y > 0.5) { o = lp; d = dir; } else { const sd = hash(tries * 7.7) < 0.5 ? -1 : 1; o = V(cx, -3 - hash(tries * 9.1) * 3.5, sd * 20).applyMatrix4(ship.matrixWorld); d = V(0, 0, -sd).transformDirection(ship.matrixWorld); }
    ray.set(o, d.normalize()); ray.far = 40; const h = ray.intersectObjects(hullMeshes, false); if (!h.length) continue;
    const hp = h[0].point; if (hp.y > -0.7) continue;
    const nrm = h[0].face.normal.clone().transformDirection(h[0].object.matrixWorld);
    const cl = 14 + Math.floor(hash(tries * 3.1) * 30);
    for (let c = 0; c < cl && k < N; c++) {
      const off = V((hash(k * 1.9) - 0.5), (hash(k * 2.3) - 0.5), (hash(k * 4.7) - 0.5)).multiplyScalar(2.4);
      off.addScaledVector(nrm, -off.dot(nrm));
      const pp = hp.clone().add(off).addScaledVector(nrm, -0.02);
      q.setFromUnitVectors(z, nrm); const r = 0.08 + Math.pow(hash(k * 6.1), 2) * 0.26; s.set(r, r, r * (0.6 + hash(k) * 0.4));
      m.compose(pp.applyMatrix4(inv), q.premultiply(new THREE.Quaternion().setFromRotationMatrix(inv)), s);
      barnacles.setMatrixAt(k, m); col.setHSL(0.1 + hash(k * 7) * 0.04, 0.08 + hash(k * 8) * 0.16, 0.45 + hash(k * 9) * 0.35); barnacles.setColorAt(k, col); k++;
    }
  }
  barnacles.count = k; barnacles.castShadow = false; barnacles.receiveShadow = true; ship.add(barnacles);
}

/* ================= المقطع العرضي (أسهم، مي جوفية، تشققات، أنابيب) ================= */
const XC = -12; // cross-section plane for scenes 17-23
let gwGroup, gwMat, upArrows = [], pressArrows = [], crackMat, crackCap, pipes, dropPts, slabFresh;
function makeArrow(mat) {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-0.75, 0); sh.lineTo(0.75, 0); sh.lineTo(0, 1.1); sh.closePath();
  const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 }); hg.translate(0, 0, -0.125);
  const head = new THREE.Mesh(hg, mat), shaft = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1, 0.3), mat);
  shaft.position.y = 0.5; g.add(shaft, head); g.userData = { head, shaft }; g.renderOrder = 6; head.renderOrder = shaft.renderOrder = 6;
  return g;
}
function setArrow(a, L, w = 1) { // total length L along local +y, base at origin
  const hl = Math.min(1.1 * w, L * 0.6), sl = Math.max(0.001, L - hl);
  a.userData.shaft.scale.set(w, sl, 1); a.userData.shaft.position.y = sl / 2;
  a.userData.head.scale.set(w, hl / 1.1, 1); a.userData.head.position.y = sl;
}
function buildSection() {
  const SG = G.section;
  // groundwater overlay (on the cut face, x = XC + 0.03)
  gwMat = new THREE.ShaderMaterial({
    uniforms: { level: { value: -4 }, time: { value: 0 }, op: { value: 0 }, slabBot: { value: -14.2 }, fill: { value: 1 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float level,time,op,slabBot,fill; varying vec3 vW;
      float h(float x){ return fract(sin(x*12.9898)*43758.5453); }
      void main(){
        float z=vW.z, y=vW.y;
        float inside = abs(z) > 22.5 ? 1.0 : step(y, slabBot - 1.0);
        float L = level + sin(z*0.6 + time*1.6)*0.12 + sin(z*1.7 - time*2.3)*0.05;
        if (y > L || inside < 0.5) discard;
        float top = smoothstep(L-0.25, L, y);
        float ripple = 0.5+0.5*sin(y*2.1 - z*0.3 + time*1.2 + sin(z*0.7+time)*1.5);
        float sp = step(0.985, h(floor(z*3.0)*17.0 + floor(y*3.0 - time*2.0)));
        vec3 c = mix(vec3(0.10,0.42,0.85), vec3(0.55,0.85,1.0), top);
        float a = (0.26 + 0.06*ripple + top*0.45 + sp*0.35) * op;
        gl_FragColor = vec4(c*(1.0+top*0.5), a);
      }`, transparent: true, depthWrite: false
  });
  const gw = new THREE.Mesh(new THREE.PlaneGeometry(240, 90), gwMat); gw.rotation.y = Math.PI / 2; gw.position.set(XC + 0.05, -35, 0); gw.renderOrder = 5; SG.add(gw);
  // upward arrows under slab
  const am = new THREE.MeshStandardMaterial({ color: 0x2f8cff, emissive: 0x0b4fc0, emissiveIntensity: 0.9, roughness: 0.4 });
  for (let i = 0; i < 5; i++) { const a = makeArrow(am); a.rotation.y = Math.PI / 2; a.position.set(XC + 0.4, -20, -15 + i * 7.5); a.renderOrder = 6; SG.add(a); upArrows.push(a); }
  for (const z of [-30, -40, 30, 40]) { const a = makeArrow(am); a.rotation.y = Math.PI / 2; a.position.set(XC + 0.4, -20, z); a.renderOrder = 6; SG.add(a); upArrows.push(a); }
  // cracks on the floor top (decal) and on the slab cut face
  crackMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: T.crack }, prog: { value: 0 }, wet: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tex; uniform float prog,wet; varying vec2 vUv;
      void main(){ vec4 c=texture2D(tex,vUv); float on=c.r*step(c.g, prog*1.02); float halo=c.b*clamp(prog*1.6-0.25,0.,1.)*wet;
        if(on<0.05 && halo<0.03) discard;
        vec3 col = on>0.05 ? vec3(0.02,0.025,0.03) : vec3(0.10,0.16,0.19);
        gl_FragColor=vec4(col, max(on*0.97, halo*0.55)); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
  });
  const CS = 40, CX = XC - 20;
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(CS, CS), crackMat); cf.rotation.x = -Math.PI / 2; cf.position.set(CX, FLOOR + 0.02, 0); cf.renderOrder = 3; SG.add(cf);
  const cf2 = new THREE.Mesh(new THREE.PlaneGeometry(CS, CS), crackMat); cf2.rotation.x = -Math.PI / 2; cf2.rotation.z = 1.3; cf2.position.set(XC - 60, FLOOR + 0.02, 2); cf2.renderOrder = 3; cf2.visible = false; SG.add(cf2);
  { // water seeping / spurting out of the cracks
    const segs = T.crack.userData.segs.filter(sg => sg[3] > 6 && Math.abs((sg[1] - 0.5) * CS) < 15).filter((sg, i) => i % 3 === 0).slice(0, 90);
    const NP = segs.length * 14, pp = new Float32Array(NP * 3), sd = new Float32Array(NP * 4);
    segs.forEach((sg, i) => { for (let j = 0; j < 14; j++) { const k = i * 14 + j; pp[k * 3] = CX + (sg[0] - 0.5) * CS; pp[k * 3 + 1] = FLOOR + 0.05; pp[k * 3 + 2] = (sg[1] - 0.5) * CS; sd[k * 4] = sg[2]; sd[k * 4 + 1] = hash(k * 1.7); sd[k * 4 + 2] = hash(k * 2.9); sd[k * 4 + 3] = hash(k * 4.3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pp, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 4));
    G.crackWater = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { tex: { value: T.sprite }, time: { value: 0 }, prog: { value: 0 }, scale: { value: 500 } },
      vertexShader: `attribute vec4 sd; uniform float time,prog,scale; varying float vA;
        void main(){ float on = step(sd.x, prog*1.02 - 0.08); float life = fract(sd.y + time*(0.9+sd.z*0.6));
          float hgt = 0.5 + sd.w*1.1; vec3 p = position + vec3((sd.z-0.5)*0.9*life, (2.6*life - 2.6*life*life)*hgt*2.0, (sd.w-0.5)*0.9*life);
          vA = on * smoothstep(0.0,0.1,life) * smoothstep(1.0,0.7,life);
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = scale*(0.12+sd.z*0.14)/-mv.z; }`,
      fragmentShader: `uniform sampler2D tex; varying float vA; void main(){ float a=texture2D(tex,gl_PointCoord).a*vA; if(a<0.02) discard; gl_FragColor=vec4(0.62,0.82,0.95,a*0.85); }`,
      transparent: true, depthWrite: false }));
    G.crackWater.frustumCulled = false; G.crackWater.renderOrder = 7; SG.add(G.crackWater);
  }
  // vertical cracks on the slab cut face
  crackCap = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), crackMat); crackCap.rotation.y = Math.PI / 2; crackCap.position.set(XC + 0.06, FLOOR - 1.2, 0); crackCap.scale.set(1, 0.07, 1); crackCap.renderOrder = 6; SG.add(crackCap);
  // drainage pipes under slab (along x) + collector
  const pm = patch(new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.55, metalness: 0.2 }), { cap: CAP.pipe });
  pipes = new THREE.Group(); SG.add(pipes);
  for (const z of [-14, -7, 0, 7, 14]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 180, 20, 1, false), pm); c.rotation.z = Math.PI / 2; c.position.set(-100, 0, z); c.userData.lat = true; pipes.add(c); }
  const hm = patch(new THREE.MeshStandardMaterial({ color: 0x9aa3aa, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide }), { clip: true });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 61, 28, 1, true), hm); col.rotation.x = Math.PI / 2; col.position.set(XC, 0, 0); pipes.add(col);
  for (const sd of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1, 28, 1, true), hm); r.position.set(XC, 0, sd * 30.2); r.userData.riser = true; pipes.add(r); }
  const flowM = (axis) => new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, op: { value: 0 }, axis: { value: axis } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float time,op,axis; varying vec3 vW;
      void main(){ float s = axis<0.5 ? abs(vW.z) : vW.y; float a = fract(s*0.32 - time*1.7);
        float streak = smoothstep(0.0,0.12,a)*smoothstep(0.55,0.2,a);
        vec3 c = mix(vec3(0.10,0.45,0.85), vec3(0.75,0.92,1.0), streak*0.8);
        gl_FragColor = vec4(c, op*0.92); }`, transparent: true, depthWrite: false });
  G.flowC = new THREE.Mesh(new THREE.PlaneGeometry(60.4, 1.1), flowM(0)); G.flowC.rotation.y = Math.PI / 2; G.flowC.position.set(XC - 0.3, 0, 0); G.flowC.renderOrder = 6; pipes.add(G.flowC);
  G.flowR = [-1, 1].map(sd => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1), flowM(1)); m.rotation.y = Math.PI / 2; m.position.set(XC - 0.3, 0, sd * 30.2); m.renderOrder = 6; pipes.add(m); return m; });
  // weight arrows (slab pushing down)
  const wm2 = new THREE.MeshStandardMaterial({ color: 0xd9d9d9, emissive: 0x555555, emissiveIntensity: 0.6, roughness: 0.5 });
  G.weight = [-11, 0, 11].map(z => { const a = makeArrow(wm2); a.rotation.set(0, Math.PI / 2, Math.PI); a.position.set(XC + 0.4, 0, z); a.renderOrder = 6; SG.add(a); return a; });
  // fresh thick slab poured on top of the old floor, plus pump boom & hose
  M.fresh = patch(stdMat(rep(T.concrete2, 1 / 2), { color: 0x9a9893, roughness: 0.55 }), { cap: CAP.fresh });
  G.pour = new THREE.Mesh(boxUV(new THREE.BoxGeometry(197, 1, 2 * DW - 0.12), 4), M.fresh); G.pour.position.set(-101.5, FLOOR, 0); G.pour.receiveShadow = true; G.dock.add(G.pour);
  const boomM = patch(new THREE.MeshStandardMaterial({ color: 0xd8b21c, roughness: 0.55, metalness: 0.3 }), { clip: true });
  const hoseM = patch(new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.8 }), { clip: true });
  G.boom = new THREE.Group(); G.dock.add(G.boom);
  { const mast = new THREE.Mesh(new THREE.BoxGeometry(1.2, 13, 1.2), boomM); mast.position.set(-26, COPE + 6.5, -31); G.boom.add(mast);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 36), boomM); arm.position.set(-26, COPE + 13, -13); G.boom.add(arm);
    G.hose = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1, 14), hoseM); G.boom.add(G.hose);
    G.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 1, 14), patch(new THREE.MeshStandardMaterial({ color: 0x8a8781, roughness: 0.35 }), { clip: true })); G.boom.add(G.stream); }
  // water droplets flowing into pipes (on the face)
  const N = 700, p = new Float32Array(N * 3), sd = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { sd[i * 2] = hash(i * 1.1); sd[i * 2 + 1] = hash(i * 2.9); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(p, 3)); dg.setAttribute('sd', new THREE.BufferAttribute(sd, 2));
  dropPts = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: { tex: { value: T.sprite }, time: { value: 0 }, op: { value: 0 }, pipeY: { value: -16 }, scale: { value: 600 } },
    vertexShader: `attribute vec2 sd; uniform float time,pipeY,scale; varying float vA;
      void main(){ float z0=(sd.x-0.5)*110.0; float pz = clamp(z0, -29.0, 29.0);
        float life=fract(sd.y+time*0.35); vec3 a=vec3(${(XC + 0.3).toFixed(2)}, pipeY-2.0-sd.y*14.0, z0); vec3 b=vec3(${(XC + 0.3).toFixed(2)}, pipeY, pz);
        if(abs(z0)>22.0) a.y = -6.0 - sd.y*30.0;
        vec3 p=mix(a,b,life*life*(3.0-2.0*life)); vA=smoothstep(0.,0.1,life)*smoothstep(1.,0.85,life);
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=scale/-mv.z; }`,
    fragmentShader: `uniform sampler2D tex; uniform float op; varying float vA; void main(){ float a=texture2D(tex,gl_PointCoord).a*vA*op; if(a<0.02) discard; gl_FragColor=vec4(0.35,0.7,1.0,a); }`,
    transparent: true, depthWrite: false
  }));
  dropPts.frustumCulled = false; dropPts.renderOrder = 7; SG.add(dropPts);
  // red pressure arrows on the gate (z-section, sea side)
  const rm = new THREE.MeshStandardMaterial({ color: 0xff4234, emissive: 0xb01a10, emissiveIntensity: 0.8, roughness: 0.4 });
  for (let y = -11.5; y <= -0.8; y += 1.55) { const a = makeArrow(rm); a.rotation.z = Math.PI / 2; a.userData.d = -y; a.position.set(0, y, 0.5); a.renderOrder = 6; G.zsec.add(a); pressArrows.push(a); }
  // sea water body for z-section (cut face at z = 0)
  const vm = new THREE.MeshPhysicalMaterial({ color: 0x1a6f86, roughness: 0.1, transparent: true, opacity: 0.62, depthWrite: false });
  const sv = new THREE.Mesh(new THREE.BoxGeometry(400, 14, 400), vm); sv.position.set(GATE.x1 + 200 + 0.02, -7, -200); sv.renderOrder = 4; G.zsec.add(sv); G.seaVol = sv;
  // jets into / out of the gate (z-section)
  const JN = 500, jp = new Float32Array(JN * 3), js = new Float32Array(JN);
  for (let i = 0; i < JN; i++) js[i] = hash(i * 3.3);
  const jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.BufferAttribute(jp, 3)); jg.setAttribute('sd', new THREE.BufferAttribute(js, 1));
  G.jet = new THREE.Points(jg, new THREE.ShaderMaterial({
    uniforms: { tex: { value: T.sprite }, time: { value: 0 }, op: { value: 0 }, dir: { value: 1 }, gy: { value: 0 }, scale: { value: 700 } },
    vertexShader: `attribute float sd; uniform float time,dir,gy,scale; varying float vA;
      void main(){ float life=fract(sd*7.31+time*1.2*dir); if(dir<0.) life=1.0-fract(sd*7.31-time*1.2);
        vec3 a=vec3(${(GATE.x1 + 3).toFixed(2)}, ${(GATE.y0 + 1.6).toFixed(2)}+gy+ (fract(sd*13.)-0.5)*0.8, 0.6);
        vec3 b=vec3(${((GATE.x0 + GATE.x1) / 2).toFixed(2)}+(fract(sd*31.)-0.5)*2.5, ${(GATE.y0 + 0.9).toFixed(2)}+gy+fract(sd*17.)*1.5, 0.6);
        vec3 p=mix(a,b,life); vA=smoothstep(0.,0.15,life)*smoothstep(1.,0.8,life);
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=scale*(0.25+fract(sd*5.)*0.35)/-mv.z; }`,
    fragmentShader: `uniform sampler2D tex; uniform float op; varying float vA; void main(){ float a=texture2D(tex,gl_PointCoord).a*vA*op; if(a<0.02) discard; gl_FragColor=vec4(0.55,0.85,1.0,a*0.7); }`,
    transparent: true, depthWrite: false
  }));
  G.jet.frustumCulled = false; G.jetScale = G.jet.material.uniforms.scale; G.jet.renderOrder = 7; G.zsec.add(G.jet);
}

/* ================= الحالة العامة لكل لقطة ================= */
function setVis(o) {
  for (const k of ['coast', 'dock', 'under', 'section', 'zsec']) G[k].visible = !!o[k];
  sea.visible = o.sea !== false; dockWater.visible = !!o.dockWater; gateGroup.visible = !!o.gate;
  G.blocks.visible = !!o.blocks; G.shores.visible = !!o.shores; ship.visible = o.ship !== false;
  barnacles && (barnacles.visible = !!o.barn); shipWake.visible = !!o.wake; quayBoll.forEach(b => b.visible = !o.zsec);
  crane.visible = warehouse.visible = o.props !== false;
  for (const w of workersWalk) w.visible = !!o.workers; for (const w of workersStand) w.visible = !!o.workers;
  pipes.visible = !!o.pipes; G.pour.visible = !!o.pour; G.boom.visible = !!o.boom; G.crackWater.visible = !!o.crackWater;
  G.weight.forEach(a => a.visible = false);
}
function baseState(t) {
  scene.fog = null; scene.background = SKY.bg; scene.environmentIntensity = 1.15; sun.intensity = 3.1; uwHemi.intensity = 0;
  U.uCaustic.value = 0; U.uFoul.value = 0; U.uWetTop.value = -100; U.uWaterY.value = -100; U.uFresh.value = 0; U.uCapLight.value = 1.0;
  setClip(null); useFoam(sea, FOAM.dock); useFoam(dockWater, FOAM.dock);
  for (const w of [sea, dockWater, pitWater]) { const u = w.material.uniforms; u.time.value = t * 0.9; u.churn.value = 0; u.foamAmount.value = 1; u.alpha.value = 1; w.userData.noMirror = false; u.mirrorMix.value = 1; u.reflectivity.value = 1; } sea.material.uniforms.distortionScale.value = 1.6;
  dockWater.material.uniforms.mirrorMix.value = 0.45; dockWater.material.uniforms.skyRefl.value.set(0x8fa9b4);
  dockWater.material.transparent = false; dockWater.material.depthWrite = true;
  sea.position.y = 0; gateGroup.position.set(0, 0, 0); gateGroup.rotation.set(0, 0, 0); setGateWater(0);
  setSlab(1.2); setShores(1);
  bloom.strength = 0.12;
}
function bob(t, a = 1) { return { y: Math.sin(t * 0.7) * 0.12 * a, r: Math.sin(t * 0.53 + 1) * 0.006 * a, p: Math.sin(t * 0.41) * 0.004 * a }; }
function dockWaterAt(y, alpha = 1) {
  dockWater.position.y = y; const u = dockWater.material.uniforms; u.alpha.value = alpha;
  dockWater.material.transparent = alpha < 0.99; dockWater.material.depthWrite = alpha >= 0.99; U.uWaterY.value = y;
}

/* ================= اللقطات ================= */
// each shot: a (start), b (end), vis, update(t,lt,k) sets state & returns camera {p,t,fov}
const camKeys = (keys, k) => { // keys: [[k, p, t, fov]] with smooth interpolation
  let i = 0; while (i < keys.length - 2 && k > keys[i + 1][0]) i++;
  const A = keys[i], B = keys[Math.min(i + 1, keys.length - 1)]; const u = B[0] === A[0] ? 0 : easeIO((k - A[0]) / (B[0] - A[0]));
  return { p: A[1].clone().lerp(B[1], u), t: A[2].clone().lerp(B[2], u), fov: lerp(A[3] ?? 42, B[3] ?? 42, u) };
};
const SEA_SHIP = { x: 175, z: 30 };
const TILT = 0.3, GFLOAT = 8.5;
const shipEntryX = (t) => lerp(5, -95, Math.sin(clamp((t - S[5]) / 5.7) * Math.PI / 2));
const SHOTS = [
  { // 1 — حفرة ترابية فاضية جنب البحر
    a: 0, b: S[1], vis: { coast: 1, ship: false, props: false },
    upd(t, k) { breach(0, t); pitLevel(-30, 0); shadowAt(V(-50, 0, 0), 120);
      return camKeys([[0, V(-156, 21, 40), V(-70, -6, 2), 46], [1, V(-146, 17, 35), V(-66, -6, 2), 46]], k); }
  },
  { // 2 — البحر يكسر الحاجز ويملي الحفرة
    a: S[1], b: S[2], vis: { coast: 1, ship: false, props: false },
    upd(t, k) { const lt = t - this.a; const b = ease(lt / 1.1); breach(b, t);
      const lvl = lerp(PIT.bottom - 0.6, -0.15, ease((lt - 0.35) / 1.75)); pitLevel(lvl, clamp(1.2 - lt * 0.15), t);
      shadowAt(V(-40, 0, 0), 90);
      return camKeys([[0, V(-74, 15, 46), V(-34, -3, 0), 46], [1, V(-70, 13, 42), V(-33, -3, 0), 46]], k); }
  },
  { // 3 — السفينة تظهر في البحر
    a: S[2], b: S[3], vis: { coast: 1, wake: 1 },
    upd(t, k) { breach(1, t); pitLevel(-0.12, clamp(0.9 - (t - this.a) * 0.25), t);
      const lt = t - this.a, sz = SEA_SHIP.z + 60 - lt * 7.0; sea.material.uniforms.reflectivity.value = 0.35; sea.material.uniforms.distortionScale.value = 1.2; const bb = bob(t); setShip(SEA_SHIP.x, -DRAFT + bb.y, sz, Math.PI / 2, bb.r, bb.p);
      shipWake.position.set(SEA_SHIP.x, 0.07, sz + 58); shipWake.rotation.y = 0; shipWake.material.uniforms.time.value = t;
      shadowAt(V(SEA_SHIP.x, 0, sz + 10), 120);
      const c = V(SEA_SHIP.x, 0, sz);
      return camKeys([[0, c.clone().add(V(34, 62, -170)), c.clone().add(V(0, 2, 28)), 44], [1, c.clone().add(V(22, 52, -158)), c.clone().add(V(0, 3, 24)), 44]], k); }
  },
  { // 4-5 — تحت الماء: قاع السفينة بالقواقع والصدأ، والموج يتحرك
    a: S[3], b: S[5], vis: { under: 1, sea: false, barn: 1 },
    upd(t, k) { underState(t); const bb = bob(t, 1.4); setShip(SEA_SHIP.x, -DRAFT + bb.y, SEA_SHIP.z, Math.PI / 2, bb.r, bb.p);
      shadowAt(V(SEA_SHIP.x, -8, SEA_SHIP.z), 90);
      const zc = SEA_SHIP.z + lerp(52, 8, k);
      return { p: V(SEA_SHIP.x + 7.5, -10.4 + Math.sin(t * 0.6) * 0.12, zc), t: V(SEA_SHIP.x + 0.5, -6.9, zc - 10), fov: 56 }; }
  },
  { // 6 — حوض خرسانة مليان ماء والسفينة تدخل ببطء
    a: S[5], b: S[6], vis: { dock: 1, dockWater: 1 },
    upd(t, k) { dockWaterAt(0); const x = shipEntryX(t); const bb = bob(t, 0.5); setShip(x, -DRAFT + bb.y, 0, Math.PI, bb.r);
      shadowAt(V(x + 10, 0, 0), 120);
      return camKeys([[0, V(112, 50, -30), V(8, -2, 0), 44], [1, V(58, 44, -27), V(-62, -4, 0), 44]], k); }
  },
  { // 7 — البوابة تتسكّر ومستوى الماء ينزل
    a: S[6], b: S[7], vis: { dock: 1, dockWater: 1, gate: 1 },
    upd(t, k) { const lt = t - this.a; const x = shipEntryX(t);
      const gb = bob(t, 1.2); gateGroup.position.set(lerp(38, 0, easeIO(lt / 1.7)), lerp(4.2, 0, easeIO((lt - 1.65) / 0.9)) + gb.y * (1 - clamp((lt - 1.6) / 0.6)), 0);
      gateGroup.rotation.set(0, 0, gb.r * 2 * (1 - clamp((lt - 1.6) / 0.6)));
      const lvl = lerp(0, -2.2, ease((lt - 2.45) / 0.65)); dockWaterAt(lvl); U.uWetTop.value = 0.05;
      const bb = bob(t, 0.4); setShip(x, lvl - DRAFT + bb.y, 0, Math.PI, bb.r);
      shadowAt(V(-10, 0, 0), 90);
      return camKeys([[0, V(72, 36, -60), V(-8, -3, 0), 44], [1, V(64, 31, -54), V(-12, -4, 0), 44]], k); }
  },
  { // 8 — السفينة تميل على جنبها
    a: S[7], b: S[8], vis: { dock: 1, dockWater: 1, gate: 1 },
    upd(t, k) { const lt = t - this.a, du = this.b - this.a; const lvl = lerp(-2.2, -12.4, sstep(0, 1, lt / (du - 0.5)));
      dockWaterAt(lvl); U.uWetTop.value = 0.05;
      const touch = FLOOR + 0.02; let keel = lvl - DRAFT, roll = 0;
      if (keel < touch) { const sink = touch - keel; keel = touch; roll = TILT * sstep(0, 4.6, sink); }
      const hb = 8.6; setShip(-95, keel + Math.sin(roll) * hb * 0.92, 0, Math.PI, roll);
      shadowAt(V(-50, -2, 0), 90);
      return camKeys([[0, V(-22, 32, -70), V(-44, 2, 0), 44], [1, V(-28, 30, -66), V(-46, 1, 0), 44]], k); }
  },
  { // 9 — الحوض فاضي وصفوف الكتل في النص
    a: S[8], b: S[9], vis: { dock: 1, gate: 1, blocks: 1, ship: false },
    upd(t, k) { dockWaterAt(-30); shadowAt(V(-80, -10, 0), 100);
      return camKeys([[0, V(-14, 6, -11), V(-70, -12, 1.5), 48], [1, V(-30, 3, -9), V(-95, -12, 1), 48]], k); }
  },
  { // 10 — السفينة تنزل وتقعد على الكتل
    a: S[9], b: S[10], vis: { dock: 1, dockWater: 1, gate: 1, blocks: 1 },
    upd(t, k) { const lt = t - this.a, du = this.b - this.a; const lvl = lerp(-1.5, -12.3, ease(lt / (du - 0.2)));
      dockWaterAt(lvl, 0.58); U.uWetTop.value = 0.05;
      const keel = Math.max(SIT_KEEL, lvl - DRAFT); const bb = bob(t, keel > SIT_KEEL + 0.05 ? 0.3 : 0); setShip(-95, keel + bb.y, 0, Math.PI, bb.r);
      shadowAt(V(-60, -8, 0), 70);
      const cy = Math.max(lvl + 2.2, -9.2); return { p: V(lerp(-10, -13, k), cy, -16.2), t: V(-82, cy - 4.5 - k * 2, -1), fov: 58 }; }
  },
  { // 11 — دعامات خشب مايلة بين الجدران والسفينة
    a: S[10], b: S[11], vis: { dock: 1, gate: 1, blocks: 1, shores: 1 },
    upd(t, k) { const lt = t - this.a; setShores(lerp(-0.1, 1.0, lt / 2.3)); dockWaterAt(-30); U.uWetTop.value = -8;
      setShip(-95, SIT_KEEL, 0, Math.PI); shadowAt(V(-80, -5, -14), 80);
      return camKeys([[0, V(-40, 8, -25), V(-82, -7, -14), 46], [1, V(-46, 6.5, -24.5), V(-90, -8, -13), 46]], k); }
  },
  { // 12 — لقطة على البوابة
    a: S[11], b: S[12], vis: { dock: 1, gate: 1, blocks: 1, shores: 1 },
    upd(t, k) { dockWaterAt(-30); setShip(-95, SIT_KEEL, 0, Math.PI); shadowAt(V(-10, -4, 0), 60);
      return camKeys([[0, V(-30, 21, 36), V(-4, -4, 0), 44], [1, V(-27, 18, 33), V(-4, -4.5, 0), 44]], k); }
  },
  { // 13 — البحر من جهة والحوض الفاضي من الجهة الثانية، وأسهم ضغط
    a: S[12], b: S[13], vis: { dock: 1, gate: 1, zsec: 1, ship: false, props: false },
    upd(t, k) { const lt = t - this.a; zSection(); dockWaterAt(-30);
      pressArrows.forEach((a, i) => { const g = easeIO((lt - 0.2 - i * 0.07) / 0.6); const L = (1.4 + a.userData.d * 0.42) * g; setArrow(a, Math.max(0.01, L), 0.85); a.position.x = GATE.x1 + 0.15 + L; a.visible = g > 0.01; });
      shadowAt(V(-5, -6, 0), 50);
      return camKeys([[0, V(2, -3, 58), V(-4, -6, 0), 40], [1, V(0, -4, 52), V(-4, -6.5, 0), 40]], k); }
  },
  { // 14 — بوابة صندوقية حديد تطفو
    a: S[13], b: S[14], vis: { dock: 1, gate: 1, ship: false },
    upd(t, k) { dockWaterAt(-30); const bb = bob(t, 2.2); gateGroup.position.set(38, 4.2 + bb.y * 1.6, 4); gateGroup.rotation.set(bb.p * 6, 0.35, bb.r * 4.5);
      const u = sea.material.uniforms; u.mirrorMix.value = 0; u.skyRefl.value.set(0x8ea6b2); u.distortionScale.value = 1.0; useFoam(sea, FOAM.gate);
      shadowAt(V(36, 0, 4), 50);
      return camKeys([[0, V(6, 9, -40), V(36, 1.5, 6), 46], [1, V(10, 8, -36), V(37, 1.5, 6), 46]], k); }
  },
  { // 15-16 — مقطع عرضي: الماء يدخلها وتنزل في الفتحة، ثم تتفضى وتطفو
    a: S[14], b: S[16], vis: { dock: 1, gate: 1, zsec: 1, ship: false, props: false },
    upd(t, k) { zSection(); dockWaterAt(-30); pressArrows.forEach(a => a.visible = false);
      const lt = t - this.a, mid = S[15] - this.a; let w, y, jet = 0, dir = 1;
      if (lt < mid) { w = lerp(0.05, 0.62, ease((lt - 0.2) / (mid - 0.4))); y = lerp(GFLOAT, 0, ease((lt - 0.4) / (mid - 0.5))); jet = sstep(0.0, 0.3, lt) * sstep(mid, mid - 0.4, lt); dir = 1; }
      else { const l2 = lt - mid; w = lerp(0.62, 0.05, ease((l2) / 1.7)); y = lerp(0, GFLOAT, ease((l2 - 0.2) / 1.7)); jet = sstep(0, 0.3, l2) * sstep(2.0, 1.6, l2); dir = -1; }
      setGateWater(w); gateGroup.position.y = y; const ju = G.jet.material.uniforms; ju.time.value = t; ju.op.value = jet; ju.dir.value = dir; ju.gy.value = y; ju.scale.value = H * 0.28;
      shadowAt(V(-5, -6, 0), 50);
      return camKeys([[0, V(1, 0, 56), V(-4, -2.5, 0), 44], [1, V(0, -1, 52), V(-4, -3, 0), 44]], k); }
  },
  { // 17 — الكاميرا تنزل تحت أرضية الحوض
    a: S[16], b: S[17], vis: { dock: 1, section: 1, blocks: 1, shores: 1 },
    upd(t, k) { xSection(t); setShip(-95, SIT_KEEL, 0, Math.PI); groundwater(-60, 0); arrows(0, 0); cracks(0); dockWaterAt(-30);
      shadowAt(V(-60, -6, 0), 90);
      return camKeys([[0, V(40, 24, 12), V(-40, -8, 4), 42], [1, V(74, -11, 16), V(-12, -15, 16), 42]], k); }
  },
  { // 18 — المي الجوفية ترتفع حول الحفرة
    a: S[17], b: S[18], vis: { dock: 1, section: 1, blocks: 1, shores: 1 },
    upd(t, k) { under(t); groundwater(lerp(-58, -4, ease((t - this.a) / 2.4)), clamp((t - this.a) / 0.5)); arrows(0, 0); cracks(0);
      return camKeys([[0, V(82, -6, 8), V(-12, -17, 2), 46], [1, V(75, -7.5, 6), V(-12, -17.5, 2), 46]], k); }
  },
  { // 19 — تضغط من تحت
    a: S[18], b: S[19], vis: { dock: 1, section: 1, blocks: 1, shores: 1 },
    upd(t, k) { under(t); groundwater(-4, 1); arrows(clamp((t - this.a) / 0.6), 1, t); cracks(0);
      return camKeys([[0, V(46, -19, -36), V(-12, -16.5, -3), 42], [1, V(41, -18, -31), V(-12, -16.5, -3), 42]], k); }
  },
  { // 20 — الضغط يزيد
    a: S[19], b: S[20], vis: { dock: 1, section: 1, blocks: 1, shores: 1 },
    upd(t, k) { under(t); groundwater(-4, 1); arrows(1, lerp(1, 2.0, ease((t - this.a) / 2.6)), t); cracks(0);
      return camKeys([[0, V(48, -11, 40), V(-12, -17.5, 5), 42], [1, V(42, -13, 34), V(-12, -18, 5), 42]], k); }
  },
  { // 21 — الأرضية تتشقق والماء يطلع
    a: S[20], b: S[21], vis: { dock: 1, section: 1, blocks: 1, shores: 1, crackWater: 1 },
    upd(t, k) { under(t); groundwater(-4, 1); arrows(1, 2.0, t); const p = ease((t - this.a + 0.05) / 1.5); cracks(p);
      const cu = G.crackWater.material.uniforms; cu.prog.value = p; cu.time.value = t; cu.scale.value = H * 0.9;
      return camKeys([[0, V(3, 6.5, -10), V(-30, -13, 1.5), 50], [1, V(1, 5, -9), V(-31, -13, 1.5), 50]], k); }
  },
  { // 22 — أرضية خرسانة سميكة تنصب فوق الأرضية
    a: S[21], b: S[22], vis: { dock: 1, section: 1, ship: false, pour: 1, boom: 1 },
    upd(t, k) { under(t); const l = t - this.a; const ph = lerp(0.02, POUR, ease((l - 0.3) / 3.4)); setPour(ph, t, l < 4.0);
      cracks(1 - ease((l - 0.2) / 0.6)); groundwater(-4, 1, FLOOR - 1.2);
      arrows(1, lerp(2.0, 0.9, ease((l - 1.0) / 3.0)), t);
      const wo = ease((l - 1.2) / 0.8); G.weight.forEach((a, i) => { a.visible = wo > 0.01; const L = 3.2 * wo; setArrow(a, Math.max(0.01, L), 1.6); a.position.y = FLOOR + ph + 0.4 + L; });
      return camKeys([[0, V(64, 4, 24), V(-12, -11.5, 2), 46], [1, V(56, 1, 20), V(-12, -12, 2), 46]], k); }
  },
  { // 23 — أنابيب تصرّف المي الجوفية لبرا
    a: S[22], b: S[23], vis: { dock: 1, section: 1, ship: false, pour: 1, pipes: 1 },
    upd(t, k) { under(t); const l = t - this.a; setPour(POUR, t, false); const py = FLOOR - 1.2 - 0.95;
      const lv = lerp(-4, -22, ease((l - 0.6) / 2.6)); groundwater(lv, 1, FLOOR - 1.2); arrows(clamp(1 - l / 0.8), 0.9, t);
      pipes.children.forEach(c => { if (c.userData.riser) { const h = COPE + 0.6 - py; c.scale.y = h; c.position.y = py + h / 2; } else if (c !== G.flowC && !G.flowR.includes(c)) c.position.y = py; });
      const fo = clamp((l - 0.4) / 0.5); G.flowC.position.y = py - 0.15; G.flowC.material.uniforms.op.value = fo; G.flowC.material.uniforms.time.value = t;
      G.flowR.forEach(m => { const h = COPE + 0.6 - py; m.scale.y = h; m.position.y = py + h / 2; m.material.uniforms.op.value = fo; m.material.uniforms.time.value = t; });
      const du = dropPts.material.uniforms; du.op.value = clamp((l - 0.3) / 0.5) * (1 - clamp((l - 3.2) / 0.4)); du.time.value = t; du.pipeY.value = py; du.scale.value = H * 0.3;
      return camKeys([[0, V(60, -6, 17), V(-12, -12.5, 15), 46], [1, V(53, -8, 15.5), V(-12, -13, 15), 46]], k); }
  },
  { // 24 — لقطة واسعة من فوق: الحوض كامل، السفينة على الكتل، الرافعة والمبنى والعمّال، والبحر خلف البوابة
    a: S[23], b: DURATION, vis: { dock: 1, gate: 1, blocks: 1, shores: 1, workers: 1 },
    upd(t, k) { dockWaterAt(-30); setShip(-95, SIT_KEEL, 0, Math.PI); animateWorkers(t - this.a + 1.5);
      shadowAt(V(-110, -4, 0), 150);
      const m = 1.4 / (this.b - this.a); // move 1.4 s, then hold still to the end
      return camKeys([[0, V(-284, 90, 4), V(-92, -2, 8), 50], [m, V(-300, 102, 4), V(-90, -2, 8), 50], [1, V(-300, 102, 4), V(-90, -2, 8), 50]], k); }
  },
];
let barnBuilt = false;
function underState(t) {
  scene.fog = new THREE.FogExp2(0x08323b, 0.03); scene.background = new THREE.Color(0x072a32); scene.environmentIntensity = 0.35;
  sun.intensity = 2.0; uwHemi.intensity = 3.6; U.uCaustic.value = 1; U.uFoul.value = 1;
  underSurf.material.uniforms.time.value = t; rays.forEach((r, i) => { r.position.x = r.userData.b.x + Math.sin(t * 0.3 + i) * 1.5; r.material.uniforms.time.value = t; });
  motes.position.set(Math.sin(t * 0.1) * 0.6, Math.sin(t * 0.15) * 0.3, t * 0.12);
  if (!barnBuilt) { barnBuilt = true; const bb = bob(0, 0); setShip(SEA_SHIP.x, -DRAFT, SEA_SHIP.z, Math.PI / 2); buildBarnacles(); }
}
function breach(b, t) {
  if (Math.abs(b - breachK) > 1e-4) { breachK = b; updateCoast(b, false); }
  const vis = b > 0.001; flowMesh.visible = vis; sprayPts.visible = vis;
  useFoam(sea, FOAM.coast);
}
function pitLevel(y, churn, t = 0) {
  pitWater.position.y = y; pitWater.visible = y > PIT.bottom - 0.5;
  pitWater.material.uniforms.churn.value = clamp(churn) * 0.03; pitWater.material.uniforms.foamAmount.value = 0.2 + clamp(churn) * 0.55; useFoam(pitWater, FOAM.coast);
  const b = breachK; if (b > 0.001) {
    updateFlow(b, clamp(0.15 + b * 1.2), y, t);
    const sp = sprayPts.material.uniforms; sp.time.value = t; sp.amt.value = clamp(b * 2) * clamp((-y - 0.5) / 3);
    sp.src.value.set(-31, Math.max(y, -7) + 0.5, 0); sp.scale.value = H * 0.5;
    flowMesh.material.uniforms.fade.value = clamp((-y + 0.3) / 1.5) * 0.9 + 0.1;
  }
}
const POUR = 3.0;
function under(t) { xSection(t); setShip(-95, SIT_KEEL, 0, Math.PI); dockWaterAt(-30); shadowAt(V(-40, -8, 0), 90); G.weight.forEach(a => a.visible = false); }
function setPour(h, t, hose) {
  G.pour.scale.y = Math.max(0.01, h); G.pour.position.y = FLOOR + h / 2;
  const top = FLOOR + h, hx = -26, hz = 4; G.hose.visible = G.stream.visible = hose;
  const hl = COPE + 13 - (top + 2.2); G.hose.scale.y = hl; G.hose.position.set(hx, top + 2.2 + hl / 2, hz);
  G.stream.scale.y = 2.2; G.stream.position.set(hx, top + 1.1, hz);
}
function zSection() { setClip(V(0, 0, -1), 0); U.uCapLight.value = 0.95; for (const w of [sea]) { w.userData.noMirror = false; } }
function xSection(t) { setClip(V(-1, 0, 0), XC); U.uCapLight.value = 0.95; gateGroup.visible = false; }
function groundwater(level, op, slabBot) { const u = gwMat.uniforms; u.level.value = level; u.op.value = op; u.time.value = U.uTime.value; u.slabBot.value = slabBot ?? (FLOOR - 1.2); }
function arrows(op, sc, t = 0, slabBot) {
  const sb = slabBot ?? (FLOOR - 1.2);
  upArrows.forEach((a, i) => { const pulse = 1 + 0.05 * Math.sin(t * 5 + i); const side = Math.abs(a.position.z) > 25;
    const L = (side ? 3.2 : 3.6) * sc * pulse * clamp(op * 1.2); setArrow(a, Math.max(0.01, L), side ? 1.3 : 1.6);
    a.position.y = side ? -22 - L * 0.3 : sb - 1.3 - L; a.visible = op > 0.01; });
}
function cracks(p) { crackMat.uniforms.prog.value = p; crackMat.uniforms.wet.value = p; crackCap.parent.visible; }

/* ================= الحلقة ================= */
let curT = 0;
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i].b) return i; return SHOTS.length - 1; }
function applyShot(s, t) {
  baseState(t); U.uTime.value = t; setVis(s.vis);
  const k = clamp((t - s.a) / (s.b - s.a));
  const c = s.upd(t, k);
  camera.position.copy(c.p); camera.lookAt(c.t); camera.fov = c.fov; camera.updateProjectionMatrix();
  if (scene.fog && !s.vis.under) scene.fog = null;
  if (window.__hook) window.__hook();
}
const XF = 0; // hard cuts: never two images on top of each other
function renderAt(t) {
  curT = t; resize();
  const i = shotAt(t), s = SHOTS[i];
  let prev = null, next = null, f = 0;
  if (XF > 0 && i > 0 && t < s.a + XF / 2) { prev = SHOTS[i - 1]; next = s; f = (t - (s.a - XF / 2)) / XF; }
  else if (XF > 0 && i < SHOTS.length - 1 && t > s.b - XF / 2) { prev = s; next = SHOTS[i + 1]; f = (t - (s.b - XF / 2)) / XF; }
  if (prev) {
    applyShot(prev, Math.min(t, prev.b - 0.001)); composer.render();
    copyMat.uniforms.t.value = composer.readBuffer.texture; fsQuad.material = copyMat; renderer.setRenderTarget(rtA); renderer.render(fsScene, fsCam);
    applyShot(next, Math.max(t, next.a)); composer.render();
    blendMat.uniforms.tA.value = rtA.texture; blendMat.uniforms.tB.value = composer.readBuffer.texture; blendMat.uniforms.f.value = easeIO(f);
  } else {
    applyShot(s, t); composer.render();
    blendMat.uniforms.tA.value = composer.readBuffer.texture; blendMat.uniforms.tB.value = composer.readBuffer.texture; blendMat.uniforms.f.value = 0;
  }
  fsQuad.material = blendMat; renderer.setRenderTarget(null); renderer.render(fsScene, fsCam);
  updateSub(t);
}
window.renderAt = (t) => { renderAt(t); return true; };
window.__DURATION = DURATION; window.__S = S;
window.__dbg = () => ({ scene, G, sea, coastMesh, pitWater, ship, camera, THREE, renderer, sun, U, M, gateGroup });

if (!EXPORT) {
  const audio = document.getElementById('voice'), btn = document.getElementById('play'), ov = document.getElementById('overlay');
  let playing = false, t0 = 0;
  btn.addEventListener('click', () => { ov.style.opacity = 0; setTimeout(() => ov.style.display = 'none', 600); audio.currentTime = 0; audio.play(); playing = true; t0 = performance.now(); });
  const tick = () => {
    requestAnimationFrame(tick); if (!window.__ready) return;
    let t = playing ? (audio.ended ? Math.min(DURATION, audio.duration + (performance.now() - t0) / 1000 - audio.duration) : audio.currentTime) : (+Q.get('t') || 0);
    if (playing && audio.ended) t = Math.min(DURATION, (performance.now() - t0) / 1000);
    renderAt(t);
  };
  requestAnimationFrame(tick);
}
init().catch(e => { console.error(e); loadEl.textContent = 'خطأ في التحميل'; window.__error = String(e && e.stack || e); });
