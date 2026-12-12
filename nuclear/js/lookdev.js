// Look-development stills for the nuclear plant video: ?shot=cast | site | core
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Water } from 'three/addons/objects/Water.js';
import * as TX from './tex.js';

const Q = new URLSearchParams(location.search);
const SHOT = Q.get('shot') || 'site';
const W = 1080, H = 1920;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const stage = document.getElementById('stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
stage.appendChild(renderer.domElement);

// ------------------------------------------------------------ assets
const texLoader = new THREE.TextureLoader();
// every texture is fully loaded before any material is built (clones of unloaded textures render black)
const TEX = {};
await Promise.all(['concrete_wall_008', 'brushed_concrete', 'corrugated_iron', 'coast_sand_01', 'asphalt_01'].flatMap(n => ['diff', 'nor_gl', 'rough'].map(async k => {
  const t = await texLoader.loadAsync(`assets/${n}_${k}_1k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace; (TEX[n] ||= {})[k] = t;
})));
function pbr(name, rep = 1, extra = {}) {
  const ld = (k) => { const t = TEX[name][k].clone(); t.repeat.set(rep, rep); t.needsUpdate = true; return t; };
  return new THREE.MeshStandardMaterial({ map: ld('diff'), normalMap: ld('nor_gl'), roughnessMap: ld('rough'), ...extra });
}
const gltf = new GLTFLoader();
const loadGLB = (f) => gltf.loadAsync(`models/${f}.glb`);
const hdr = await new HDRLoader().loadAsync('assets/kloppenheim_06_puresky_2k.hdr');
hdr.mapping = THREE.EquirectangularReflectionMapping;
const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromEquirectangular(hdr).texture;

function fit(obj, size, axis = 'y') {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj), s = b.getSize(V());
  obj.scale.multiplyScalar(size / s[axis]); obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj), c = b2.getCenter(V());
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
  const g = new THREE.Group(); g.add(obj); return g;
}
const shadowAll = (o) => o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });

function label(xPx, yPx, title, sub) {
  const d = document.createElement('div'); d.className = 'lab';
  d.style.left = xPx + 'px'; d.style.top = yPx + 'px';
  d.innerHTML = `<b>${title}</b>${sub ? `<i>${sub}</i>` : ''}`; stage.appendChild(d);
}
function title(t) { const d = document.createElement('div'); d.className = 'title'; d.textContent = t; stage.appendChild(d); }

// direction of the brightest pixel in the HDR (the sun), after rotating the sky by rotY
function hdrSunDir(tex, rotY) {
  const { data, width, height } = tex.image; let best = -1, bi = 0;
  const f = (v) => data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(v) : v;
  for (let y = 0; y < height / 2; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 4; const l = f(data[i]) + f(data[i + 1]) + f(data[i + 2]); if (l > best) { best = l; bi = y * width + x; } }
  const u = (bi % width) / width, v = Math.floor(bi / width) / height;
  const phi = u * Math.PI * 2, th = v * Math.PI; // equirect: u -> azimuth, v -> polar
  const d = V(-Math.sin(th) * Math.cos(phi), Math.cos(th), Math.sin(th) * Math.sin(phi));
  d.applyAxisAngle(V(0, 1, 0), rotY); window.__sun = { u, v, d: d.toArray() }; return d.normalize();
}
// ------------------------------------------------------------ shared builders
const concreteMat = pbr('concrete_wall_008', 1, { color: 0xf3efe8 });
const floorMat = pbr('brushed_concrete', 1, { color: 0xd8d4cc });
// clone a textured material with its own tiling
function tiled(base, rx, ry = rx, extra = {}) {
  const m = base.clone(); const { color, ...rest } = extra; Object.assign(m, rest); if (color !== undefined) m.color = new THREE.Color(color);
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (base[k]) { m[k] = base[k].clone(); m[k].repeat.set(rx, ry); m[k].needsUpdate = true; }
  return m;
}
const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xb4b9bf, metalness: 0.9, roughness: 0.32, clearcoat: 0.3 });
const paintWhite = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, metalness: 0.1, roughness: 0.5 });
const darkSteel = new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.9, roughness: 0.35 });
const linerMat = new THREE.MeshStandardMaterial({ color: 0x7d838a, metalness: 0.6, roughness: 0.45 });
const zirc = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.28 });

// hyperboloid cooling tower (hollow shell with lip and support columns)
function coolingTower(Ht = 120, rBase = 50, rThroat = 30, rTop = 34) {
  const g = new THREE.Group();
  const yT = Ht * 0.78; // throat height
  const pts = [];
  const N = 40;
  // r(y) hyperbola through base / throat / top
  const cB = (yT) / Math.sqrt((rBase / rThroat) ** 2 - 1);
  const cT = (Ht - yT) / Math.sqrt((rTop / rThroat) ** 2 - 1);
  for (let i = 0; i <= N; i++) {
    const y = (i / N) * Ht, c = y < yT ? cB : cT;
    pts.push(new THREE.Vector2(rThroat * Math.sqrt(1 + ((y - yT) / c) ** 2), y));
  }
  const outer = new THREE.LatheGeometry(pts, 96);
  const mat = tiled(concreteMat, 40, 20, { side: THREE.DoubleSide });
  // weathering streaks via vertex color (darker near bottom & under the lip)
  const p = outer.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / Ht, a = Math.atan2(p.getZ(i), p.getX(i)); const s = 0.86 + 0.06 * Math.sin(a * 37) * Math.sin(a * 11 + 1) + 0.08 * y; col.push(s, s * 0.99, s * 0.97); }
  outer.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); mat.vertexColors = true;
  const shell = new THREE.Mesh(outer, mat); shell.castShadow = shell.receiveShadow = true; g.add(shell);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.8, 8, 96), mat); lip.rotation.x = Math.PI / 2; lip.position.y = Ht; g.add(lip);
  // diagonal support columns at the base
  const colG = new THREE.CylinderGeometry(0.5, 0.5, 9, 6);
  const cols = new THREE.InstancedMesh(colG, darkSteel.clone(), 96);
  cols.material.color.set(0x8a857d); cols.material.metalness = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2, lean = (i % 2 ? 1 : -1) * 0.35;
    q.setFromEuler(new THREE.Euler(0, -a, lean, 'YXZ'));
    m4.compose(V(Math.cos(a) * rBase * 1.01, 4.2, Math.sin(a) * rBase * 1.01), q, V(1, 1, 1)); cols.setMatrixAt(i, m4);
  }
  cols.castShadow = true; g.add(cols);
  shell.position.y = 8.5; lip.position.y += 8.5;
  g.userData.top = Ht + 8.5; g.userData.rTop = rTop;
  return g;
}

// soft steam plume made of lit billboard puffs
function puffTexture() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N - .5, v = j / N - .5, r = Math.hypot(u, v) * 2;
    const n = TX.fbm(i / 32, j / 32, 5, 8, 3);
    const a = Math.max(0, 1 - r * (1.05 - 0.55 * n)) ** 1.6;
    const k = (j * N + i) * 4; const sh = 205 + 50 * (1 - v - .5) * .6 + n * 30;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.min(255, sh); img.data[k + 3] = a * 255;
  }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const PUFF = puffTexture();
function plume(base, rTop, height = 170, count = 110, tint = 0xfff1e2, drift = V(60, 0, -20)) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const k = i / count, h = Math.pow(k, 0.85) * height;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: tint, transparent: true, depthWrite: false, opacity: Math.min(1, (1 - k) ** 1.5 * 1.1), fog: true }));
    const s = rTop * (1.1 + k * 3.2) * (0.8 + Math.random() * 0.5);
    sp.scale.set(s, s, 1);
    sp.material.rotation = Math.random() * 6.28;
    sp.position.copy(base).add(V((Math.random() - .5) * rTop * (0.6 + k * 2), h, (Math.random() - .5) * rTop * (0.6 + k * 2))).addScaledVector(drift, k * k);
    sp.renderOrder = 10 + i; g.add(sp);
  }
  return g;
}

// catenary wire between two points
function wire(a, b, sag, mat) {
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.09, 4), mat);
}

// ============================================================ SHOT: site
async function shotSite() {
  const scene = new THREE.Scene();
  scene.background = hdr; scene.environment = envMap;
  scene.backgroundRotation.y = scene.environmentRotation.y = 5.58;
  scene.environmentIntensity = 0.8; scene.backgroundIntensity = 0.75;
  scene.fog = new THREE.Fog(0xd9ae8c, 900, 5200);
  const sunDir = hdrSunDir(hdr, scene.backgroundRotation.y);
  const sun = new THREE.DirectionalLight(0xffc996, 3.2);
  sun.position.copy(sunDir).multiplyScalar(600); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -320, right: 320, top: 320, bottom: -320, near: 10, far: 1400 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);

  // ground (sand + asphalt pads)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), pbr('coast_sand_01', 220, { color: 0xd8c3a3 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(520, 300), pbr('asphalt_01', 40, { color: 0x9a948c }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.05, -40); pad.receiveShadow = true; scene.add(pad);

  // sea in the foreground-left
  const water = new Water(new THREE.PlaneGeometry(4000, 2000), {
    textureWidth: 1024, textureHeight: 1024, waterNormals: (() => { const t = TX.waterNormals(512); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })(),
    sunDirection: sunDir.clone(), sunColor: 0xffd2a0, waterColor: 0x0d3442, distortionScale: 2.2, fog: true
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.3, 1150); water.material.uniforms.size.value = 6; scene.add(water);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(900, 6, 14), tiled(concreteMat, 150, 1)); quay.position.set(0, 1, 150); quay.receiveShadow = quay.castShadow = true; scene.add(quay);

  // reactor containment buildings (two units)
  function containment(x, z) {
    const g = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 44, 96, 1, true), tiled(concreteMat, 23, 7)); cyl.position.y = 22;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(22, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2), tiled(concreteMat, 23, 12)); dome.position.y = 44;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(22.3, 0.6, 8, 96), darkSteel); ring.rotation.x = Math.PI / 2; ring.position.y = 44;
    [cyl, dome, ring].forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); });
    g.position.set(x, 0, z); return g;
  }
  scene.add(containment(-60, -10), containment(10, -10));
  // turbine hall + aux buildings
  const corr = pbr('corrugated_iron', 1, { color: 0xc8ccd0, metalness: 0.5 });
  corr.map.repeat.set(16, 3); corr.normalMap.repeat.set(16, 3); corr.roughnessMap.repeat.set(16, 3);
  function box(w, h, d, x, z, mat = corr) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }
  box(150, 32, 46, -25, -78);              // turbine hall
  box(150, 4, 50, -25, -78 + 0, darkSteel).position.y = 33; // roof edge
  box(30, 24, 30, -95, 30, tiled(concreteMat, 6, 5));   // aux building
  box(26, 18, 40, 55, 32, tiled(concreteMat, 7, 4));    // fuel building (spent fuel pool)
  box(18, 14, 18, 95, -60, tiled(concreteMat, 4, 3));   // diesel generator building
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 75, 32), tiled(concreteMat, 3, 15)); stack.position.set(-24, 37.5, 15); stack.castShadow = true; scene.add(stack);
  // red aviation lights (bloom)
  const red = new THREE.MeshBasicMaterial({ color: 0xff2a1a }); red.color.multiplyScalar(6);
  const addLight = (p) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), red); s.position.copy(p); scene.add(s); };
  addLight(V(-24, 75.5, 15));

  // cooling towers with plumes
  const towers = [[-190, -230], [-40, -300]];
  for (const [x, z] of towers) {
    const t = coolingTower(); t.position.set(x, 0, z); scene.add(t);
    scene.add(plume(V(x, t.userData.top, z), t.userData.rTop));
    addLight(V(x + t.userData.rTop, t.userData.top + 1.2, z));
  }

  // transmission line from the model
  const tw = await loadGLB('transmission_tower'); shadowAll(tw.scene);
  tw.scene.traverse(m => { if (m.isMesh) { m.material = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.45 }); } });
  const towerProto = fit(tw.scene, 42);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.5, roughness: 0.6 });
  const line = [[140, -40], [230, 10], [330, 60], [440, 115], [560, 175], [690, 240]];
  let prev = null;
  for (const [x, z] of line) {
    const t = towerProto.clone(); t.position.set(x, 0, z); t.rotation.y = -0.47; scene.add(t);
    if (prev) for (const off of [-8, 8]) for (const hy of [27, 34, 40]) {
      const d = V(Math.cos(-0.47 + Math.PI / 2), 0, Math.sin(-0.47 + Math.PI / 2)).multiplyScalar(off);
      scene.add(wire(V(prev[0], hy, prev[1]).add(d), V(x, hy, z).add(d), 3, wireMat));
    }
    prev = [x, z];
  }
  // substation: power boxes + portable generator
  const pb = await loadGLB('power_box'); shadowAll(pb.scene); const pbP = fit(pb.scene, 2.2);
  for (let i = 0; i < 10; i++) { const c = pbP.clone(); c.position.set(110 + (i % 5) * 5, 0, -10 + Math.floor(i / 5) * 6); scene.add(c); }
  const fence = new THREE.Mesh(new THREE.BoxGeometry(520, 3, 0.2), new THREE.MeshStandardMaterial({ color: 0x777, metalness: .7, roughness: .5, transparent: true, opacity: .45 }));
  fence.position.set(0, 1.5, 95); scene.add(fence);

  // camera: low, portrait, sea in foreground, towers rising
  const cam = new THREE.PerspectiveCamera(40, W / H, 1, 6000);
  cam.position.set(210, 24, 420); cam.lookAt(-80, 78, -160);
  water.material.uniforms.eye && water.material.uniforms.eye.value.copy(cam.position);
  sun.target.position.set(-40, 0, -100);
  return { scene, cam, bloom: [0.22, 0.4, 1.4] };
}

// ============================================================ SHOT: core (cutaway)
function sectionShape(outerPts, innerPts) {
  // outerPts/innerPts are [r, y] profiles from bottom to top (r>=0). section is in the (x=r, y) plane on both sides.
  const s = new THREE.Shape();
  const full = (pts) => [...pts.map(([r, y]) => [-r, y]).reverse(), ...pts.map(([r, y]) => [r, y])];
  const o = full(outerPts); s.moveTo(o[0][0], o[0][1]); o.slice(1).forEach(([x, y]) => s.lineTo(x, y)); s.closePath();
  const h = new THREE.Path(); const i = full(innerPts); h.moveTo(i[0][0], i[0][1]); i.slice(1).forEach(([x, y]) => h.lineTo(x, y)); h.closePath();
  s.holes.push(h); return s;
}
function capsuleProfile(r, h0, h1, n = 24, closedBottom = true) {
  const pts = [];
  if (closedBottom) for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI / 2; pts.push([Math.max(0.001, Math.cos(a) * r), h0 + Math.sin(a) * r]); }
  else pts.push([r, h0]);
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; pts.push([Math.max(0.001, Math.cos(a) * r), h1 + Math.sin(a) * r]); }
  return pts;
}
async function shotCore() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05080c);
  scene.environment = envMap; scene.environmentIntensity = 0.35;
  scene.fog = new THREE.FogExp2(0x05080c, 0.002);
  const clip = [new THREE.Plane(V(0, 0, -1), 0)]; // keep z<0 half (camera looks from +z)
  const cutMat = (m) => { const c = m.clone(); c.clippingPlanes = clip; c.side = THREE.DoubleSide; c.clipShadows = true; return c; };

  const key = new THREE.DirectionalLight(0xffe6cc, 2.2); key.position.set(30, 60, 50); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -40, right: 40, top: 60, bottom: -10 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fb6ff, 1.2); rim.position.set(-40, 30, -30); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xcfd8e6, 0x3a332c, 0.5));
  for (const x of [-14, 0, 14]) { const l = new THREE.PointLight(0xffe2b8, 28, 45, 1.2); l.position.set(x, 26, -14); scene.add(l); }

  const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 64), tiled(floorMat, 80, 80, { color: 0x9a958d }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // containment: concrete (thick) cut in half, with section cap
  const cOut = capsuleProfile(24, 0, 34, 24, false), cIn = capsuleProfile(22.2, 1.5, 34, 24, false);
  cIn[0] = [22.2, 1.5];
  const shell = (pts, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 128), mat);
  const cm = cutMat(tiled(concreteMat, 25, 10));
  const contO = shell(cOut, cm), contI = shell(cIn, cm);
  [contO, contI].forEach(m => { m.castShadow = m.receiveShadow = true; scene.add(m); });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xb8afa3, roughness: 0.95 });
  const cap = new THREE.Mesh(new THREE.ShapeGeometry(sectionShape(cOut, cIn), 4), capMat); scene.add(cap);
  // steel liner (thin, inside)
  const liner = shell(capsuleProfile(22.1, 1.5, 34, 24, false), cutMat(linerMat)); scene.add(liner);

  // reactor pressure vessel, cut
  const vOut = capsuleProfile(2.6, 6, 15), vIn = capsuleProfile(2.25, 6, 15);
  const vm = cutMat(steelMat); const vesO = shell(vOut, vm), vesI = shell(vIn, vm);
  [vesO, vesI].forEach(m => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });
  const vcap = new THREE.Mesh(new THREE.ShapeGeometry(sectionShape(vOut, vIn), 4), new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.9, roughness: 0.3 })); scene.add(vcap);
  // concrete shield around vessel (biological shield)
  const bsO = [[5.5, 0], [5.5, 13]], bsI = [[3.2, 0], [3.2, 13]];
  const bsm = cutMat(tiled(concreteMat, 6, 3)); const bs = new THREE.Group(); bs.add(shell(bsO, bsm), shell(bsI, bsm));
  bs.add(new THREE.Mesh(new THREE.ShapeGeometry(sectionShape(bsO, bsI)), capMat)); scene.add(bs);

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 1.2, 96, 1, false), cutMat(tiled(floorMat, 10, 10, { color: 0xa8a39a })));
  deck.position.y = 15.4; deck.receiveShadow = deck.castShadow = true;
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 1.25, 48, 1, true), cutMat(darkSteel)); hole.position.y = 15.4;
  // carve the vessel opening out of the deck with a stencil-free trick: draw the deck as a ring instead
  deck.geometry = new THREE.LatheGeometry([new THREE.Vector2(3.4, -0.6), new THREE.Vector2(22, -0.6), new THREE.Vector2(22, 0.6), new THREE.Vector2(3.4, 0.6), new THREE.Vector2(3.4, -0.6)], 96);
  scene.add(deck, hole);
  const deckCap = new THREE.Mesh(new THREE.ShapeGeometry(sectionShape([[22, 14.8], [22, 16]], [[3.4, 14.8], [3.4, 16]])), capMat); scene.add(deckCap);
  // water inside vessel + Cherenkov glow
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3fa9ff, roughness: 0.05, transparent: true, opacity: 0.3, emissive: 0x2a7dff, emissiveIntensity: 0.6, clippingPlanes: clip, side: THREE.DoubleSide, depthWrite: false });
  const waterCol = new THREE.Mesh(new THREE.CylinderGeometry(2.24, 2.24, 9.5, 64), waterMat); waterCol.position.y = 10.5; scene.add(waterCol);
  // fuel assemblies: square bundles of rods (instanced)
  const rodG = new THREE.CylinderGeometry(0.035, 0.035, 4, 6);
  const rods = new THREE.InstancedMesh(rodG, zirc, 9000);
  const glow = new THREE.MeshBasicMaterial({ color: 0x3d8bff }); glow.color.multiplyScalar(2.2);
  const m4 = new THREE.Matrix4(); let n = 0;
  const asmPitch = 0.42, rodPitch = 0.042;
  for (let ax = -4; ax <= 4; ax++) for (let az = -4; az <= 0; az++) {
    const cx = ax * asmPitch, cz = az * asmPitch; if (Math.hypot(cx, cz) > 1.85) continue;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      const x = cx + (i - 4) * rodPitch, z = cz + (j - 4) * rodPitch; if (z > 0.01 || n >= 9000) continue;
      m4.makeTranslation(x, 9.2, z); rods.setMatrixAt(n++, m4);
    }
  }
  rods.count = n; rods.castShadow = true; scene.add(rods);
  const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 4.2, 48, 1, true, Math.PI / 2, Math.PI), new THREE.MeshBasicMaterial({ color: 0x2f7dff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  coreGlow.position.y = 9.2; scene.add(coreGlow);
  const coreLight = new THREE.PointLight(0x4a90ff, 60, 18, 1.6); coreLight.position.set(0, 9.5, -0.5); scene.add(coreLight);
  // control rods partially inserted, drive mechanisms on the head
  const crG = new THREE.CylinderGeometry(0.05, 0.05, 6, 8);
  const crMat = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.7, roughness: 0.4 });
  for (let ax = -3; ax <= 3; ax += 2) for (let az = -3; az <= -1; az += 2) {
    const r = new THREE.Mesh(crG, crMat); r.position.set(ax * asmPitch, 13.2, az * asmPitch); r.castShadow = true; scene.add(r);
    const drv = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 12), steelMat); drv.position.set(ax * asmPitch, 19.4, az * asmPitch); drv.castShadow = true; scene.add(drv);
  }
  // steam generators + pressurizer + pumps, connected with loops
  const sgMat = paintWhite;
  function vesselTall(x, z, r, h0, h1, mat) { const m = new THREE.Mesh(new THREE.LatheGeometry(capsuleProfile(r, h0, h1).map(([a, b]) => new THREE.Vector2(a, b)), 64), mat); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }
  vesselTall(-11, -3, 2.0, 6, 20, sgMat); vesselTall(11, -3, 2.0, 6, 20, sgMat);
  vesselTall(-6, -11, 1.2, 10, 19, sgMat);
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xc7533f, metalness: 0.6, roughness: 0.4 });
  const coldMat = new THREE.MeshStandardMaterial({ color: 0x3f74c7, metalness: 0.6, roughness: 0.4 });
  const pipe = (pts, mat, r = 0.55) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 48, r, 16), mat); m.castShadow = true; scene.add(m); };
  for (const s of [-1, 1]) {
    pipe([[s * 2.5, 12.5, -1], [s * 6, 12.5, -2], [s * 9.2, 9, -3], [s * 10.5, 6.5, -3]], pipeMat);
    pipe([[s * 11, 5, -3], [s * 8, 3.5, -5], [s * 4.5, 4, -4], [s * 2.5, 9.8, -1.2]], coldMat);
  }
  // steam line out to the turbine hall
  pipe([[11, 21, -3], [11, 26, -6], [24, 26, -6], [40, 26, -6]], new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: .5, roughness: .4 }), 0.7);
  // polar crane rails
  const crane = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0xe0b020, metalness: .4, roughness: .5 })); crane.position.set(0, 32, -6); crane.castShadow = true; scene.add(crane);

  const cam = new THREE.PerspectiveCamera(38, W / H, 0.5, 2000);
  cam.position.set(46, 40, 128); cam.lookAt(0, 22, -4);
  return { scene, cam, bloom: [0.7, 0.5, 0.85] };
}

// ============================================================ SHOT: cast (characters)
function studio(scene, tint = 0x0e141c) {
  scene.background = new THREE.Color(tint); scene.environment = envMap; scene.environmentIntensity = 0.6;
  const k = new THREE.DirectionalLight(0xfff0e0, 2.6); k.position.set(3, 5, 4); scene.add(k);
  const r = new THREE.DirectionalLight(0x8fc4ff, 2.0); r.position.set(-4, 2, -3); scene.add(r);
}
function cellPellet() {
  const scene = new THREE.Scene(); studio(scene);
  const g = new THREE.Group();
  // UO2 pellet: dark ceramic, dished ends with chamfer
  const pts = [[0, 0.02], [0.33, 0.0], [0.4, 0.04], [0.41, 0.07], [0.41, 0.93], [0.4, 0.96], [0.33, 1.0], [0, 0.98]];
  const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 96);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x2b2b2e, roughness: 0.55, metalness: 0.25, clearcoat: 0.2, sheen: 0.4, sheenColor: 0x6688aa });
  const nrm = TX.ground ? null : null; // keep it clean ceramic
  const pel = new THREE.Mesh(geo, mat); pel.position.y = -0.5; g.add(pel);
  // faint warm inner energy (rim glow)
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.rotation.set(0.35, 0.3, -0.25); scene.add(g);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0.6, 4.2); cam.lookAt(0, 0, 0);
  return { scene, cam };
}
function nucleus(nProt = 46, nNeu = 70, R = 1) {
  const g = new THREE.Group();
  const pm = new THREE.MeshPhysicalMaterial({ color: 0xff4a3a, roughness: 0.3, clearcoat: 0.6, emissive: 0x400800 });
  const nm = new THREE.MeshPhysicalMaterial({ color: 0x9fb6c9, roughness: 0.35, clearcoat: 0.6 });
  const N = nProt + nNeu, sg = new THREE.SphereGeometry(0.16 * R, 24, 16);
  const ip = new THREE.InstancedMesh(sg, pm, nProt), inn = new THREE.InstancedMesh(sg, nm, nNeu);
  // jittered lattice points nearest the centre form a lumpy ball
  const pts = []; const st = 0.27 * R;
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let k = -6; k <= 6; k++) {
    const p = V(i + ((j + k) & 1) * 0.5, j * 0.87, k * 0.87).multiplyScalar(st); p.x += (Math.random() - .5) * .04; pts.push(p);
  }
  pts.sort((p, q) => p.length() - q.length());
  const m4 = new THREE.Matrix4(); let a = 0, b = 0;
  pts.slice(0, N).forEach((p) => { m4.makeTranslation(p.x, p.y, p.z); if ((Math.random() < nProt / N && a < nProt) || b >= nNeu) ip.setMatrixAt(a++, m4); else inn.setMatrixAt(b++, m4); });
  ip.count = a; inn.count = b;
  g.add(ip, inn); return g;
}
function cellAtom() {
  const scene = new THREE.Scene(); studio(scene, 0x120d16);
  const g = nucleus(); g.scale.setScalar(0.9); scene.add(g);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 16), new THREE.MeshBasicMaterial({ color: 0xff6040, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(glow);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0.4, 5.2); cam.lookAt(0, 0, 0);
  return { scene, cam };
}
function cellNeutron() {
  const scene = new THREE.Scene(); studio(scene, 0x0a1220);
  const n = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0x8fd0ff, emissive: 0x2a8cff, emissiveIntensity: 0.5, roughness: 0.2, clearcoat: 1 }));
  n.position.x = 0.25; scene.add(n);
  // speed trail
  const trailMat = new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.4 * (1 - i / 16), 24, 16), trailMat.clone()); s.material.opacity = 0.35 * (1 - i / 14); s.position.x = 0.25 - i * 0.16; scene.add(s); }
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0.3, 5.2); cam.lookAt(-0.3, 0, 0);
  return { scene, cam };
}
function cellWater() {
  const scene = new THREE.Scene(); studio(scene, 0x07161c);
  const O = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xff3b30, roughness: 0.25, clearcoat: 1 }));
  scene.add(O);
  for (const s of [-1, 1]) {
    const Hm = new THREE.Mesh(new THREE.SphereGeometry(0.36, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xf2f4f7, roughness: 0.25, clearcoat: 1 }));
    const a = s * 52.25 * Math.PI / 180; Hm.position.set(Math.sin(a) * 0.62, -Math.cos(a) * 0.62, 0.05); scene.add(Hm);
  }
  // bubble field
  const bm = new THREE.MeshPhysicalMaterial({ color: 0x9fe6ff, transmission: 1, roughness: 0, thickness: 0.2, transparent: true, opacity: 0.5 });
  for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.08, 16, 12), bm); b.position.set((Math.random() - .5) * 3, (Math.random() - .5) * 2.2, -0.5 - Math.random()); scene.add(b); }
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0, 4.4); cam.lookAt(0, -0.15, 0);
  return { scene, cam };
}
function cellRods() {
  const scene = new THREE.Scene(); studio(scene);
  const g = new THREE.Group();
  // control rod cluster ("spider") above a fuel assembly
  const asm = new THREE.Group();
  const rodG = new THREE.CylinderGeometry(0.03, 0.03, 4, 8);
  const rods = new THREE.InstancedMesh(rodG, zirc, 289); const m4 = new THREE.Matrix4(); let n = 0;
  for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) { m4.makeTranslation((i - 8) * 0.075, 0, (j - 8) * 0.075); rods.setMatrixAt(n++, m4); }
  asm.add(rods);
  for (const y of [-1.8, -0.9, 0, 0.9, 1.8]) { const grid = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 1.32), new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: .9, roughness: .3, transparent: true, opacity: .9 })); grid.position.y = y; asm.add(grid); }
  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.25, 1.36), steelMat); nozzle.position.y = 2.1; asm.add(nozzle);
  g.add(asm);
  const spider = new THREE.Group(); const crMat = new THREE.MeshStandardMaterial({ color: 0x1f2226, metalness: .8, roughness: .35 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 16), steelMat); spider.add(hub);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), steelMat); arm.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); arm.rotation.y = -a; spider.add(arm);
    for (const rr of [0.22, 0.45]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 3.2, 8), crMat); r.position.set(Math.cos(a) * rr, -1.6, Math.sin(a) * rr); spider.add(r); } }
  spider.position.y = 3.6; g.add(spider);
  g.rotation.set(0.25, 0.6, 0); scene.add(g);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 2.4, 13); cam.lookAt(0, 1.6, 0);
  return { scene, cam };
}
function cellCoal() {
  const scene = new THREE.Scene(); studio(scene, 0x14100c);
  // one pellet vs. a ton of coal (to scale-ish: pile ~ 1.1 m wide)
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55, metalness: 0.15, flatShading: true });
  const g = new THREE.DodecahedronGeometry(1, 0); const inst = new THREE.InstancedMesh(g, coalMat, 700); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 700; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 1.2, h = (1 - r / 1.2) * 0.9 * Math.random() + 0.04; const s = 0.05 + Math.random() * 0.06;
    q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3)); m4.compose(V(Math.cos(a) * r, h, Math.sin(a) * r), q, V(s, s * 0.8, s)); inst.setMatrixAt(i, m4); }
  scene.add(inst);
  const pel = new THREE.Mesh(new THREE.CylinderGeometry(0.0041 * 8, 0.0041 * 8, 0.01 * 8, 32), new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: .5 }));
  pel.position.set(1.65, 0.04, 0.4); scene.add(pel);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.12, 48), new THREE.MeshBasicMaterial({ color: 0xffb340 })); ring.material.color.multiplyScalar(3); ring.rotation.x = -Math.PI / 2; ring.position.set(1.65, 0.005, 0.4); scene.add(ring);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshStandardMaterial({ color: 0x2a241e, roughness: 1 })); fl.rotation.x = -Math.PI / 2; scene.add(fl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0.9, 2.2, 5.2); cam.lookAt(0.55, 0.3, 0);
  return { scene, cam };
}

// ------------------------------------------------------------ render
async function main() {
  if (SHOT === 'cast') {
    title('الشخصيات');
    const cells = [
      [cellPellet(), 'حبة الوقود', 'أصغر من إصبعك'],
      [cellCoal(), 'حبة مقابل طن فحم', 'المقارنة'],
      [cellAtom(), 'ذرة اليورانيوم', 'النواة الثقيلة'],
      [cellNeutron(), 'النيوترون', 'سريع… ونادراً يقسم'],
      [cellWater(), 'الموية', 'تهدّي النيوترونات'],
      [cellRods(), 'قضبان التحكم', 'فوق حزمة الوقود'],
    ];
    renderer.setScissorTest(true);
    const cw = W / 2, ch = (H - 200) / 3;
    cells.forEach(([c, t, s], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = col * cw, yTop = 200 + row * ch;
      c.cam.aspect = cw / ch; c.cam.updateProjectionMatrix();
      renderer.setViewport(x, H - yTop - ch, cw, ch); renderer.setScissor(x, H - yTop - ch, cw, ch);
      renderer.render(c.scene, c.cam);
      label(W - (x + cw / 2), yTop + ch - 120, t, s); // RTL page: left = W - x
    });
    document.querySelectorAll('.lab').forEach(l => { l.style.left = ''; });
    cells.forEach((_, i) => { const col = i % 2, row = Math.floor(i / 2); const l = document.querySelectorAll('.lab')[i]; l.style.left = (col * cw + cw / 2) + 'px'; l.style.right = 'auto'; });
    window.__done = true; return;
  }
  const { scene, cam, bloom } = SHOT === 'core' ? await shotCore() : await shotSite();
  title(SHOT === 'core' ? 'داخل المفاعل' : 'المكان');
  const composer = new EffectComposer(renderer);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  // guard: stray NaN/Inf pixels would be smeared over the whole frame by the bloom blur
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = min(c, vec4(64.0)); }' }));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), ...bloom));
  composer.addPass(new OutputPass());
  // let textures arrive
  await new Promise(r => setTimeout(r, 1500));
  if (Q.has('raw')) renderer.render(scene, cam); else composer.render();
  window.__dbg = { scene, cam, renderer };
  window.__done = true;
}
main().catch(e => { console.error(e); window.__err = String(e && e.stack || e); });
