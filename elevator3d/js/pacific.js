// الرحلة التي لم تعد — المحيط، السماء، الغيوم، الطيارة، الكرة الأرضية، الجزر، السفن، الكابينة، غرفة الراديو
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import * as W from './world.js';
const { rng } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ctex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const std = (o) => new THREE.MeshStandardMaterial(o);
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);

/* ---------------- sky + environment presets ---------------- */
export function buildSky(renderer) {
  const sky = new Sky(); sky.scale.setScalar(45000); const u = sky.material.uniforms;
  const pm = new THREE.PMREMGenerator(renderer); const skyScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(45000); skyScene.add(sky2);
  const PRE = {
    dawn: { elev: 4, az: 95, turb: 6, ray: 2.2, mie: 0.006, g: 0.85, cov: 0.45, sun: 0xffc08a, si: 2.2, hemi: [0x9fb4d8, 0x2a3440, 0.6], fog: 0xb9a99a, exp: 0.55 },
    morning: { elev: 22, az: 110, turb: 4, ray: 1.4, mie: 0.004, g: 0.8, cov: 0.35, sun: 0xfff1dc, si: 3.0, hemi: [0xbcd3f0, 0x37506a, 0.8], fog: 0xc4d4e2, exp: 0.5 },
    noon: { elev: 55, az: 140, turb: 3, ray: 1.0, mie: 0.003, g: 0.8, cov: 0.3, sun: 0xffffff, si: 3.4, hemi: [0xcfe2ff, 0x3f5d75, 0.9], fog: 0xcfdcea, exp: 0.42 },
    grey: { elev: 14, az: 100, turb: 12, ray: 0.6, mie: 0.01, g: 0.7, cov: 0.85, sun: 0xdde4ea, si: 1.4, hemi: [0xb5bec8, 0x3a4048, 0.9], fog: 0x9aa4ad, exp: 0.6 },
    dusk: { elev: 1.5, az: 260, turb: 8, ray: 3.0, mie: 0.008, g: 0.9, cov: 0.4, sun: 0xff9a5a, si: 1.8, hemi: [0x6a6f98, 0x201a22, 0.5], fog: 0x8a6a68, exp: 0.6 },
  };
  const env = {};
  const apply = (U, p) => { const phi = THREE.MathUtils.degToRad(90 - p.elev), th = THREE.MathUtils.degToRad(p.az); U.sunPosition.value.setFromSphericalCoords(1, phi, th);
    U.turbidity.value = p.turb; U.rayleigh.value = p.ray; U.mieCoefficient.value = p.mie; U.mieDirectionalG.value = p.g; if (U.cloudCoverage) { U.cloudCoverage.value = p.cov; U.cloudDensity.value = 0.5; } };
  for (const k in PRE) { apply(sky2.material.uniforms, PRE[k]); env[k] = pm.fromScene(skyScene, 0, 1, 50000).texture; }
  sky.userData = { PRE, env, set: (k, t = 0) => { apply(u, PRE[k]); if (u.time) u.time.value = t; } };
  return sky;
}

/* ---------------- ocean (animated two-layer normal map + gentle vertex swell) ---------------- */
function waveNormalTex(size = 512, seed = 1) {
  const r = rng(seed); const H = new Float32Array(size * size); const waves = [];
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, f = 1 + Math.floor(r() * (i < 6 ? 4 : 18)); waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.28, 1 / (f ** 1.1)]); }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let h = 0; const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
    for (const [kx, ky, ph, am] of waves) h += Math.sin(kx * u + ky * v + ph) * am; H[y * size + x] = h; }
  const [c, g] = canvas(size, size); const im = g.createImageData(size, size); const s = 2.2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const hx = H[y * size + (x + 1) % size] - H[y * size + (x - 1 + size) % size], hy = H[((y + 1) % size) * size + x] - H[((y - 1 + size) % size) * size + x];
    let nx = -hx * s, ny = -hy * s, nz = 1; const l = Math.hypot(nx, ny, nz); const i = (y * size + x) * 4;
    im.data[i] = (nx / l * 0.5 + 0.5) * 255; im.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = ctex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function buildOcean() {
  const geo = new THREE.PlaneGeometry(60000, 60000, 1, 1); geo.rotateX(-Math.PI / 2);
  const nrm = waveNormalTex(512, 4);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x0b2c40, roughness: 0.12, metalness: 0, normalMap: nrm, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 0.0, envMapIntensity: 1.0 });
  const U = { uTime: { value: 0 }, uScale: { value: 1 / 38 }, uScale2: { value: 1 / 9 }, uDeep: { value: new THREE.Color(0x07202f) }, uShallow: { value: new THREE.Color(0x1a6a78) } };
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uTime, uScale, uScale2; uniform vec3 uDeep, uShallow;')
      .replace('#include <normal_fragment_maps>', `
        vec2 wp = vWp.xz;
        vec3 n1 = texture2D(normalMap, wp * uScale + vec2(uTime * 0.012, uTime * 0.007)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(normalMap, wp * uScale2 * vec2(1.0, 1.3) + vec2(-uTime * 0.03, uTime * 0.021)).xyz * 2.0 - 1.0;
        vec3 n3 = texture2D(normalMap, wp * uScale * 0.13 + vec2(uTime * 0.002, -uTime * 0.003)).xyz * 2.0 - 1.0;
        float dist = length(vWp - cameraPosition);
        float fade = clamp(1.0 - dist / 9000.0, 0.15, 1.0);
        vec3 mapN = normalize(vec3((n1.xy * 0.6 + n2.xy * 0.4 * fade + n3.xy * 0.8) * normalScale * fade, 1.0));
        normal = normalize( tbn * mapN );`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float facing = clamp(dot(normalize(cameraPosition - vWp), vec3(0.0,1.0,0.0)), 0.0, 1.0);
        diffuseColor.rgb = mix(uShallow, uDeep, pow(1.0 - facing, 0.6) * 0.6 + 0.4);`); };
  const o = new THREE.Mesh(geo, mat); o.receiveShadow = true; o.userData = { U, mat };
  return o;
}

/* ---------------- clouds ---------------- */
function cloudTex(seed) {
  const [c, g] = canvas(512, 256); const r = rng(seed);
  for (let i = 0; i < 70; i++) { const x = 70 + r() * 372, y = 110 + (r() - 0.5) * 90 * (1 - Math.abs(x - 256) / 256), rad = 25 + r() * 60 * (1 - Math.abs(x - 256) / 300);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); const a = 0.18 + r() * 0.2; gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.6, `rgba(255,255,255,${a * 0.5})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  // shade the underside
  g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(0, 60, 0, 230); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(90,100,120,0.55)'); g.fillStyle = sh; g.fillRect(0, 0, 512, 256);
  return ctex(c);
}
export function buildClouds(n = 220, seed = 2, spread = 9000, alt = [380, 900]) {
  const g = new THREE.Group(); const texs = [cloudTex(11), cloudTex(23), cloudTex(37), cloudTex(41)]; const r = rng(seed); g.userData.sprites = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: texs[i % 4], color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: true });
    const s = new THREE.Sprite(m); const sz = 200 + r() * 520; s.scale.set(sz * 2, sz, 1);
    s.position.set((r() - 0.5) * spread, alt[0] + r() * (alt[1] - alt[0]), (r() - 0.5) * spread); g.add(s); g.userData.sprites.push(s);
  }
  return g;
}
export function cloudWall(seed = 5) { // a dense bank to fly into
  const g = new THREE.Group(); const texs = [cloudTex(51), cloudTex(52), cloudTex(53)]; const r = rng(seed);
  for (let i = 0; i < 90; i++) { const m = new THREE.SpriteMaterial({ map: texs[i % 3], transparent: true, opacity: 0.95, depthWrite: false, fog: true });
    const s = new THREE.Sprite(m); const sz = 60 + r() * 160; s.scale.set(sz * 2, sz, 1); s.position.set((r() - 0.5) * 500, (r() - 0.5) * 120, -r() * 600); g.add(s); }
  return g;
}

/* ---------------- the Electra ---------------- */
export function prepPlane(gl) {
  const o = gl.scene.clone(true); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.material = m.material.clone();
    const n = m.material.name || ''; if (!/canopy|tyre|uc6|Spline/.test(n)) { m.material.metalness = 0.85; m.material.roughness = 0.28; } m.material.envMapIntensity = 1.2; } });
  // the model is yawed: find nose (canopy) and tail, turn so the nose points to +z
  const cen = (re) => { const b = new THREE.Box3(); o.traverse(m => { if (m.isMesh && re.test(m.material.name || '')) b.expandByObject(m); }); return b.getCenter(new THREE.Vector3()); };
  o.updateMatrixWorld(true); const nose = cen(/canopy/), tail = cen(/^tail|fin/); const d = nose.clone().sub(tail);
  const yaw = Math.atan2(d.x, d.z); const inner = new THREE.Group(); inner.add(o); inner.rotation.y = -yaw; inner.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(inner); const size = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3());
  const s = 16.76 / size.x; const holder = new THREE.Group(); holder.add(inner); inner.position.sub(ctr); holder.scale.setScalar(s);
  const root = new THREE.Group(); const flip = new THREE.Group(); flip.add(holder); root.add(flip);
  const gear = []; o.traverse(m => { if (m.isMesh && [m, m.parent, m.parent && m.parent.parent].some(x => x && /^(tyre|hub|uc|mud)/.test(x.name || ''))) gear.push(m); });
  root.userData = { flip, size: size.clone().multiplyScalar(s), props: [], gear, setGear: (v) => gear.forEach(m => m.visible = v) };
  root.updateMatrixWorld(true);
  // propeller blur discs in front of each nacelle
  const [c, g] = canvas(256, 256); const gr = g.createRadialGradient(128, 128, 10, 128, 128, 126); gr.addColorStop(0, 'rgba(30,30,30,0.0)'); gr.addColorStop(0.15, 'rgba(30,30,30,0.32)'); gr.addColorStop(0.85, 'rgba(50,50,50,0.22)'); gr.addColorStop(1, 'rgba(50,50,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const pm = new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const nb = []; o.traverse(m => { if (m.isMesh && /cowl/.test(m.material.name || '')) { const b = new THREE.Box3().setFromObject(m); nb.push(b); } });
  const fronts = nb.map(b => { const cc = b.getCenter(new THREE.Vector3()); return V(cc.x, cc.y, b.max.z + 0.15); });
  const L = fronts.filter(f => f.x < 0).sort((a, b2) => b2.z - a.z)[0], Rr = fronts.filter(f => f.x > 0).sort((a, b2) => b2.z - a.z)[0];
  for (const f of [L, Rr]) { if (!f) continue; const dd = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), pm); dd.position.copy(f); root.add(dd); root.userData.props.push(dd); }
  return root;
}

/* ---------------- globe with the 1937 route ---------------- */
export function buildGlobe(topo, topojson) {
  const land = topojson.feature(topo, topo.objects.land);
  const [c, g] = canvas(4096, 2048);
  const oc = g.createLinearGradient(0, 0, 0, 2048); oc.addColorStop(0, '#163a58'); oc.addColorStop(0.5, '#1f5578'); oc.addColorStop(1, '#163a58'); g.fillStyle = oc; g.fillRect(0, 0, 4096, 2048);
  g.strokeStyle = 'rgba(200,220,240,0.10)'; g.lineWidth = 2; for (let lo = -180; lo <= 180; lo += 15) { const x = (lo + 180) / 360 * 4096; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 2048); g.stroke(); } for (let la = -75; la <= 75; la += 15) { const y = (90 - la) / 180 * 2048; g.beginPath(); g.moveTo(0, y); g.lineTo(4096, y); g.stroke(); }
  const P = ([lo, la]) => [(lo + 180) / 360 * 4096, (90 - la) / 180 * 2048];
  g.fillStyle = '#d6c49a'; g.strokeStyle = '#8a7650'; g.lineWidth = 3;
  for (const f of land.features) { const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) { g.beginPath(); for (const ring of poly) { let prev = null; ring.forEach((pt, i) => { const [x, y] = P(pt); if (i === 0 || (prev && Math.abs(x - prev) > 2000)) g.moveTo(x, y); else g.lineTo(x, y); prev = x; }); g.closePath(); } g.fill('evenodd'); g.stroke(); } }
  // paper grain
  const r = rng(8); for (let i = 0; i < 60000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.06})`; g.fillRect(r() * 4096, r() * 2048, 2, 2); }
  const tex = ctex(c); const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), std({ map: tex, roughness: 0.75, metalness: 0 }));
  const grp = new THREE.Group(); grp.add(sph);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.025, 64, 32), new THREE.MeshBasicMaterial({ color: 0x5fa8ff, transparent: true, opacity: 0.12, side: THREE.BackSide })); grp.add(atm);
  const ll = (la, lo, r = 1.004) => { const phi = (90 - la) * Math.PI / 180, th = (lo + 180) * Math.PI / 180; return V(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)); };
  const STOPS = [[37.8, -122.3], [25.8, -80.2], [18.4, -66.1], [-5.8, -35.2], [16.0, -16.5], [15.6, 32.5], [24.9, 67.0], [22.6, 88.4], [13.7, 100.5], [1.3, 103.8], [-6.9, 107.6], [-12.5, 130.8], [-6.7, 147.0]];
  const HOWLAND = [0.8, -176.6];
  const pts = []; const gc = (a, b, n) => { const A = ll(...a, 1), B = ll(...b, 1); for (let i = 0; i <= n; i++) { const p = A.clone().lerp(B, i / n).normalize(); const lift = 1.004 + 0.03 * Math.sin(Math.PI * i / n); pts.push(p.multiplyScalar(lift)); } };
  for (let i = 0; i + 1 < STOPS.length; i++) gc(STOPS[i], STOPS[i + 1], 40);
  const curve = new THREE.CatmullRomCurve3(pts); const tube = new THREE.TubeGeometry(curve, pts.length * 2, 0.0045, 6, false);
  const route = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: 0xff7a3c, toneMapped: false })); grp.add(route);
  const last = []; { const A = ll(...STOPS[STOPS.length - 1], 1), B = ll(...HOWLAND, 1); for (let i = 0; i <= 50; i++) { const p = A.clone().lerp(B, i / 50).normalize().multiplyScalar(1.004 + 0.03 * Math.sin(Math.PI * i / 50)); last.push(p); } }
  const lastC = new THREE.CatmullRomCurve3(last); const lastT = new THREE.TubeGeometry(lastC, 100, 0.0045, 6, false);
  const lastM = new THREE.Mesh(lastT, new THREE.MeshBasicMaterial({ color: 0xffd34d, toneMapped: false, transparent: true })); grp.add(lastM);
  const dot = (la, lo, col, s = 0.012) => { const d = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 8), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); d.position.copy(ll(la, lo, 1.006)); grp.add(d); return d; };
  const dots = STOPS.map(s => dot(...s, 0xffe2b0, 0.008)); const howland = dot(...HOWLAND, 0xff4030, 0.014);
  grp.userData = { route, lastM, dots, howland, ll, HOWLAND, LAE: STOPS[STOPS.length - 1], routeCount: tube.index.count, lastCount: lastT.index.count };
  return grp;
}

/* ---------------- palms (instanced) ---------------- */
function frondTex() { const [c, g] = canvas(128, 512); g.clearRect(0, 0, 128, 512); g.strokeStyle = '#4d6b2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 512); g.stroke();
  for (let y = 10; y < 500; y += 9) { const w = 58 * Math.sin(Math.PI * y / 512) + 6; g.strokeStyle = `rgb(${60 + (y % 3) * 8},${105 + (y % 5) * 6},40)`; g.lineWidth = 4; g.beginPath(); g.moveTo(64, y); g.lineTo(64 - w, y + 26); g.moveTo(64, y); g.lineTo(64 + w, y + 26); g.stroke(); }
  const t = ctex(c); return t; }
export function buildPalms(positions, seed = 3) {
  const r = rng(seed); const trunkGeos = [], frondGeos = [];
  const fm = std({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  const tm = std({ color: 0x7a6650, roughness: 0.9 });
  // one template palm, merged
  const segs = 8, Hh = 9; let pos = V(0, 0, 0); const lean = 0.18;
  for (let i = 0; i < segs; i++) { const a = V(lean * (i / segs) ** 2 * Hh, i * Hh / segs, 0), b = V(lean * ((i + 1) / segs) ** 2 * Hh, (i + 1) * Hh / segs, 0);
    const cg = new THREE.CylinderGeometry(0.17 - i * 0.008, 0.2 - i * 0.008, a.distanceTo(b) * 1.04, 8); cg.translate(0, a.distanceTo(b) / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); cg.applyQuaternion(q); cg.translate(a.x, a.y, a.z); trunkGeos.push(cg); pos = b; }
  for (let k = 0; k < 11; k++) { const pg = new THREE.PlaneGeometry(1.1, 4.4, 1, 10); pg.translate(0, 2.2, 0); const p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -0.09 * y * y); } pg.rotateX(-1.1 + (k % 3) * 0.25); pg.rotateY(k / 11 * Math.PI * 2); pg.translate(pos.x, pos.y, pos.z); pg.computeVertexNormals(); frondGeos.push(pg); }
  const TG = BGU.mergeGeometries(trunkGeos), FG = BGU.mergeGeometries(frondGeos);
  const tI = new THREE.InstancedMesh(TG, tm, positions.length), fI = new THREE.InstancedMesh(FG, fm, positions.length); tI.castShadow = fI.castShadow = true; tI.receiveShadow = fI.receiveShadow = true;
  const M4 = new THREE.Matrix4(); positions.forEach((p, i) => { const s = 0.7 + r() * 0.5; M4.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.12)), V(s, s * (0.85 + r() * 0.3), s)); tI.setMatrixAt(i, M4); fI.setMatrixAt(i, M4); });
  const g = new THREE.Group(); g.add(tI, fI); return g;
}

/* ---------------- islands ---------------- */
function sandTex(seed = 2, tint = [226, 210, 170]) { const [c, g] = canvas(512, 512); const r = rng(seed); g.fillStyle = `rgb(${tint})`; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40000; i++) { const v = (r() - 0.5) * 40; g.fillStyle = `rgba(${tint[0] + v},${tint[1] + v},${tint[2] + v},0.5)`; g.fillRect(r() * 512, r() * 512, 2, 2); }
  const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function islandGeo(rx, rz, h, seg = 96, ring = 18, noise = 0.08, seed = 1) {
  const r = rng(seed); const harm = []; for (let i = 0; i < 6; i++) harm.push([1 + Math.floor(r() * 6), r() * 6.28, r() * noise]);
  const g = new THREE.CircleGeometry(1, seg, 0, Math.PI * 2); const p = g.attributes.position; const pos = [], idx = [];
  // radial grid: rings of vertices, height falls off to the shore
  for (let j = 0; j <= ring; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, t = j / ring; let k = 1; for (const [f, ph, am] of harm) k += Math.sin(a * f + ph) * am;
    const rr = t * k; const y = h * Math.pow(Math.max(0, 1 - t), 0.35) - (t > 0.97 ? (t - 0.97) * 30 * h : 0); pos.push(Math.cos(a) * rr * rx, y, Math.sin(a) * rr * rz); }
  for (let j = 0; j < ring; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(idx);
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] / 300, pos[i + 2] / 300); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.computeVertexNormals(); return G;
}
export function buildHowland() { // flat sandy island ~2.5 x 0.8 km with a reef shelf
  const g = new THREE.Group();
  const sand = std({ roughness: 1, color: 0xe9dcbc });
  const isl = mesh(islandGeo(1250, 420, 4, 128, 24, 0.06, 5), sand, 0, 0.2, 0, false); g.add(isl);
  const scrub = std({ color: 0x6e8446, roughness: 1 }); const sc = mesh(islandGeo(800, 230, 1.5, 96, 10, 0.12, 7), scrub, 80, 3.6, -20, false); g.add(sc);
  const reef = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ color: 0x47c9c0, transparent: true, opacity: 0.55, depthWrite: false })); reef.rotation.x = -Math.PI / 2; reef.scale.set(1500, 620, 1); reef.position.y = 0.15; g.add(reef);
  const reef2 = reef.clone(); reef2.material = reef.material.clone(); reef2.material.opacity = 0.25; reef2.scale.set(1800, 860, 1); reef2.position.y = 0.1; g.add(reef2);
  return g;
}
export function buildAtoll(seed = 9) { // Nikumaroro: ring of land around a lagoon, palms
  const g = new THREE.Group(); const r = rng(seed);
  const shape = new THREE.Shape(); const hole = new THREE.Path(); const N = 120;
  const R = (a, base, n) => base * (1 + Math.sin(a * 3 + 1) * 0.08 + Math.sin(a * 7) * 0.03 + n);
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; const ro = R(a, 1, 0); const x = Math.cos(a) * ro * 2400, z = Math.sin(a) * ro * 900; i ? shape.lineTo(x, z) : shape.moveTo(x, z); }
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; const ri = R(a, 1, 0) * (0.78 - 0.05 * Math.sin(a * 2)); const x = Math.cos(a) * ri * 2400, z = Math.sin(a) * ri * 900; i ? hole.lineTo(x, z) : hole.moveTo(x, z); }
  shape.holes.push(hole);
  const eg = new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: true, bevelThickness: 1, bevelSize: 30, bevelSegments: 3, curveSegments: 4 }); eg.rotateX(Math.PI / 2); eg.translate(0, 3, 0);
  const sand = std({ map: sandTex(6), roughness: 1, color: 0xf2e6c6 }); g.add(mesh(eg, sand, 0, 0, 0, false));
  const greenG = new THREE.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: true, bevelThickness: 0.5, bevelSize: -60, bevelSegments: 1, curveSegments: 4 }); greenG.rotateX(Math.PI / 2); greenG.translate(0, 5.2, 0);
  g.add(mesh(greenG, std({ color: 0x3e5e2a, roughness: 1 }), 0, 0, 0, false));
  const lag = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ color: 0x4fd0c8, transparent: true, opacity: 0.7, depthWrite: false })); lag.rotation.x = -Math.PI / 2; lag.scale.set(2400 * 0.8, 900 * 0.76, 1); lag.position.y = 0.3; g.add(lag);
  const reef = lag.clone(); reef.material = lag.material.clone(); reef.material.opacity = 0.35; reef.scale.set(2400 * 1.12, 900 * 1.3, 1); reef.position.y = 0.12; g.add(reef);
  // palms along the ring
  const P = []; for (let i = 0; i < 260; i++) { const a = r() * Math.PI * 2; const ro = R(a, 1, 0), ri = ro * 0.8; const t = ri + (ro - ri) * (0.2 + r() * 0.6); P.push(V(Math.cos(a) * t * 2400, 6, Math.sin(a) * t * 900)); }
  g.add(buildPalms(P, seed));
  return g;
}
export function buildBeach(seed = 4) { // a close-up stretch of shore with palms (Lae / Nikumaroro / Marshalls)
  const g = new THREE.Group(); const r = rng(seed);
  const gg = new THREE.PlaneGeometry(400, 240, 160, 96); gg.rotateX(-Math.PI / 2); const p = gg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const sh = z + 20 * Math.sin(x / 40) ; let y = sh < 0 ? -1.5 + sh * 0.02 : Math.min(2.2, sh * 0.06) + Math.sin(x * 0.3) * Math.cos(z * 0.27) * 0.08; p.setY(i, y); }
  gg.computeVertexNormals(); g.add(mesh(gg, std({ map: sandTex(9), roughness: 1, color: 0xf3e3bf }), 0, 0, 0, false));
  const P = []; for (let i = 0; i < 70; i++) P.push(V((r() - 0.5) * 380, 1.6, 40 + r() * 90)); g.add(buildPalms(P, seed));
  return g;
}
export function buildRunway() { // Lae: grass field with a dirt strip, jungle edge, hills
  const g = new THREE.Group();
  const [c, gx] = canvas(512, 512); const r = rng(12); gx.fillStyle = '#4e6b30'; gx.fillRect(0, 0, 512, 512); for (let i = 0; i < 50000; i++) { gx.fillStyle = `rgba(${60 + r() * 40},${90 + r() * 50},${30 + r() * 20},0.6)`; gx.fillRect(r() * 512, r() * 512, 2, 3); }
  const gt = ctex(c); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(60, 60);
  g.add(mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), std({ map: gt, roughness: 1 }), 0, 0, 0, false));
  const st = sandTex(14, [150, 120, 85]); st.repeat.set(4, 80); g.add(mesh(new THREE.PlaneGeometry(40, 1200).rotateX(-Math.PI / 2), std({ map: st, roughness: 1 }), 0, 0.03, 0, false));
  const P = []; for (let i = 0; i < 220; i++) { const side = i % 2 ? 1 : -1; P.push(V(side * (60 + r() * 120), 0, (r() - 0.5) * 1400)); } g.add(buildPalms(P, 21));
  const hm = std({ color: 0x2f4a32, roughness: 1 }); for (let i = 0; i < 14; i++) { const h = 150 + r() * 300; const m = mesh(new THREE.ConeGeometry(300 + r() * 300, h, 24), hm, (r() - 0.5) * 3000, h / 2 - 20, -900 - r() * 900, false); g.add(m); }
  return g;
}

/* ---------------- ships ---------------- */
function hullGeo(L, B, D) { // simple ship hull, bow at +z
  const sh = new THREE.Shape(); sh.moveTo(-B / 2, D); sh.quadraticCurveTo(-B / 2, 0, 0, 0); sh.quadraticCurveTo(B / 2, 0, B / 2, D); sh.lineTo(-B / 2, D);
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const z = -L / 2 + t * L; const w = t > 0.7 ? Math.cos((t - 0.7) / 0.3 * Math.PI / 2) ** 0.8 : (t < 0.08 ? 0.75 + t / 0.08 * 0.25 : 1); pts.push([z, Math.max(0.02, w)]); }
  const pos = [], idx = []; const prof = []; for (let k = 0; k <= 16; k++) { const a = Math.PI * k / 16; prof.push([Math.cos(a), 1 - Math.sin(a)]); }
  for (const [z, w] of pts) for (const [x, y] of prof) pos.push(-x * w * B / 2, y * D, z);
  const n = prof.length; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(idx); G.computeVertexNormals(); return G;
}
export function buildCutter(paint = 0xf2f0ea, dark = false) { // ~76 m 1930s cutter
  const g = new THREE.Group(); const L = 76, B = 12.5, D = 7;
  const hullM = std({ color: paint, roughness: 0.5, side: THREE.DoubleSide }), boot = std({ color: dark ? 0x2a2c30 : 0x8a2a24, roughness: 0.6, side: THREE.DoubleSide });
  const hull = mesh(hullGeo(L, B, D), hullM, 0, -3.2, 0); g.add(hull);
  const bt = mesh(hullGeo(L * 0.995, B * 1.002, 3.3), boot, 0, -3.25, 0); g.add(bt);
  const deck = std({ color: dark ? 0x55585c : 0x9a8a72, roughness: 0.9 });
  g.add(box(B * 0.92, 0.3, L * 0.86, deck, 0, 3.8, -2));
  const sup = std({ color: paint, roughness: 0.5 });
  g.add(box(8, 3.2, 18, sup, 0, 5.5, 8)); g.add(box(7, 2.6, 8, sup, 0, 8.4, 12));
  const win = std({ color: 0x1a2430, roughness: 0.2, metalness: 0.5 }); g.add(box(7.05, 0.8, 1, win, 0, 8.8, 16.05));
  for (let i = -3; i <= 3; i++) g.add(box(0.05, 0.8, 0.02, win, i * 0.9, 8.8, 16.6));
  const fun = mesh(new THREE.CylinderGeometry(1.5, 1.7, 7, 24), std({ color: dark ? 0x3a3c40 : 0xc9a46a, roughness: 0.5 }), 0, 9.5, 0); g.add(fun);
  g.add(mesh(new THREE.CylinderGeometry(1.52, 1.52, 1.2, 24), std({ color: 0x1a1a1a, roughness: 0.6 }), 0, 12.4, 0));
  const mastM = std({ color: 0xd8d4c8, roughness: 0.6 });
  for (const z of [20, -18]) { g.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 22, 10), mastM, 0, 14, z)); g.add(box(5, 0.2, 0.2, mastM, 0, 20, z)); }
  // radio aerial wires between the masts
  const wireM = new THREE.LineBasicMaterial({ color: 0x222222 }); const wg = new THREE.BufferGeometry().setFromPoints([V(-2.2, 20, 20), V(-2.2, 19.4, -18), V(2.2, 20, 20), V(2.2, 19.4, -18)]); g.add(new THREE.LineSegments(wg, wireM));
  for (const sx of [-1, 1]) for (const z of [-6, 2]) { const lb = mesh(new THREE.CapsuleGeometry(0.9, 4.5, 4, 8).rotateX(Math.PI / 2), std({ color: 0xffffff, roughness: 0.5 }), sx * 5.4, 6.0, z); g.add(lb); }
  g.add(box(3, 1.5, 6, sup, 0, 4.7, -24));
  g.userData = { funnelTop: V(0, 13.2, 0), bridge: V(0, 8.8, 16) };
  return g;
}
export function buildResearchShip() { // modern survey vessel with an A-frame and tow cable
  const g = new THREE.Group(); const L = 50, B = 11;
  g.add(mesh(hullGeo(L, B, 6), std({ color: 0xe9ecef, roughness: 0.4, side: THREE.DoubleSide }), 0, -2.8, 0));
  g.add(mesh(hullGeo(L * 0.995, B * 1.002, 2.9), std({ color: 0x1f3d6b, roughness: 0.5, side: THREE.DoubleSide }), 0, -2.85, 0));
  const w = std({ color: 0xf4f4f2, roughness: 0.4 }); g.add(box(9, 4, 14, w, 0, 5, 10)); g.add(box(8, 2.6, 7, w, 0, 8.3, 13));
  g.add(box(8.05, 0.9, 0.5, std({ color: 0x111820, roughness: 0.1, metalness: 0.6 }), 0, 8.6, 16.5));
  const or = std({ color: 0xe8701e, roughness: 0.5 }); g.add(box(0.5, 7, 0.5, or, -4, 6.5, -24)); g.add(box(0.5, 7, 0.5, or, 4, 6.5, -24)); g.add(box(8.5, 0.6, 0.6, or, 0, 10, -24));
  const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 10, -24), V(0, 2, -60), V(0, -30, -160)]), new THREE.LineBasicMaterial({ color: 0x111111 })); g.add(cable);
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 8), std({ color: 0xcccccc }), 0, 15, 12));
  return g;
}
export function buildSeaplane() { // a simple navy biplane on floats (seen at a distance)
  const g = new THREE.Group(); const m = std({ color: 0xb8bcc0, roughness: 0.5, metalness: 0.3 }), y = std({ color: 0xd8b030, roughness: 0.5 });
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.25, 8, 12).rotateX(Math.PI / 2), m));
  g.add(box(11, 0.15, 1.6, y, 0, 0.9, 0.8)); g.add(box(11, 0.15, 1.6, y, 0, -0.4, 0.6));
  for (const sx of [-1, 1]) for (const z of [0.2, 1.4]) g.add(box(0.08, 1.3, 0.08, m, sx * 3.5, 0.25, z));
  g.add(box(3.5, 0.12, 1, y, 0, 0.2, -3.6)); g.add(box(0.12, 1.4, 1, m, 0, 0.8, -3.6));
  g.add(mesh(new THREE.CapsuleGeometry(0.35, 5, 4, 8).rotateX(Math.PI / 2), m, 0, -1.8, 0.4));
  return g;
}

/* ---------------- cockpit (sits inside the plane frame) ---------------- */
export function buildCockpit() {
  const g = new THREE.Group(); const H = {};
  const dark = std({ color: 0x1b1d20, roughness: 0.7 }), metal = std({ color: 0x5c6066, metalness: 0.7, roughness: 0.4 }), leather = std({ color: 0x4a2f22, roughness: 0.8 });
  // instrument panel
  const [c, gx] = canvas(1024, 384); H.panelCtx = gx; H.panelTex = ctex(c);
  const panel = mesh(new THREE.BoxGeometry(1.5, 0.55, 0.06), [dark, dark, dark, dark, dark, std({ map: H.panelTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: H.panelTex, emissiveIntensity: 0.35 })], 0, 1.05, 0.9); g.add(panel); H.panel = panel;
  // frame + windshield posts
  for (const sx of [-1, 0, 1]) { const p = box(0.06, 0.6, 0.06, dark, sx * 0.72, 1.6, 1.0 + Math.abs(sx) * -0.08); p.rotation.x = -0.35; g.add(p); }
  g.add(box(1.6, 0.06, 0.08, dark, 0, 1.92, 0.88)); g.add(box(1.6, 0.25, 0.6, dark, 0, 1.25, 1.15));
  for (const sx of [-1, 1]) { g.add(box(0.06, 0.9, 1.8, dark, sx * 0.82, 1.45, 0.1)); const w = box(0.02, 0.35, 0.9, std({ color: 0x223, transparent: true, opacity: 0.0 }), sx * 0.81, 1.55, 0.3); g.add(w); }
  g.add(box(1.7, 0.06, 2.0, dark, 0, 2.0, 0)); g.add(box(1.7, 0.06, 2.0, dark, 0, 0.45, 0));
  // control yoke
  const yk = new THREE.Group(); yk.position.set(-0.36, 0.95, 0.62); g.add(yk); H.yoke = yk;
  yk.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 10).rotateX(Math.PI / 2 - 0.3), metal, 0, 0, 0.12));
  { const wh = mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 24, Math.PI * 1.3), leather, 0, 0.02, -0.06); wh.rotation.z = Math.PI * 0.85; yk.add(wh); }
  // seats
  for (const sx of [-1, 1]) { g.add(box(0.5, 0.12, 0.5, leather, sx * 0.36, 0.62, -0.25)); const bk = box(0.5, 0.7, 0.1, leather, sx * 0.36, 1.0, -0.52); bk.rotation.x = -0.12; g.add(bk); }
  // radio + microphone on the side
  g.add(box(0.3, 0.2, 0.25, metal, 0.62, 0.8, 0.45));
  H.mic = mesh(new THREE.CapsuleGeometry(0.03, 0.07, 4, 8), dark, -0.25, 1.38, 0.2); g.add(H.mic);
  g.userData.H = H; return g;
}
export function drawPanel(H, fuel, t) { // fuel 0..1
  const g = H.panelCtx; g.fillStyle = '#17191c'; g.fillRect(0, 0, 1024, 384);
  const gauge = (x, y, r, val, label, warn) => { g.save(); g.translate(x, y); g.fillStyle = '#0b0b0b'; g.beginPath(); g.arc(0, 0, r + 8, 0, 7); g.fill(); g.strokeStyle = '#8a8f96'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#e8e2cf'; g.font = `700 ${r * 0.28}px Cairo`; g.textAlign = 'center'; g.fillText(label, 0, r * 0.55);
    for (let i = 0; i <= 10; i++) { const a = -Math.PI * 0.75 + i / 10 * Math.PI * 1.5; g.strokeStyle = i < 2 && warn ? '#d33' : '#e8e2cf'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.sin(a) * r * 0.78, -Math.cos(a) * r * 0.78); g.lineTo(Math.sin(a) * r * 0.95, -Math.cos(a) * r * 0.95); g.stroke(); }
    const a = -Math.PI * 0.75 + val * Math.PI * 1.5; g.strokeStyle = '#ffb347'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * r * 0.8, -Math.cos(a) * r * 0.8); g.stroke(); g.restore(); };
  gauge(140, 190, 95, 0.55 + Math.sin(t * 0.7) * 0.01, 'ALT');
  gauge(370, 190, 95, 0.62, 'MPH');
  gauge(620, 190, 120, fuel, 'FUEL', true);
  gauge(880, 190, 95, 0.5 + Math.sin(t * 0.3) * 0.05, 'N');
  if (fuel < 0.18 && Math.sin(t * 9) > 0) { g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(620, 340, 14, 0, 7); g.fill(); }
  H.panelTex.needsUpdate = true;
}

/* ---------------- radio room aboard the cutter ---------------- */
export function buildRadioRoom() {
  const g = new THREE.Group(); const H = {};
  const wall = std({ color: 0x8b8f86, roughness: 0.8 }), wood = std({ color: 0x5a3c26, roughness: 0.6 }), steel = std({ color: 0x3e4247, roughness: 0.5, metalness: 0.5 });
  g.add(box(4, 2.6, 0.1, wall, 0, 1.3, -0.9)); g.add(box(0.1, 2.6, 3, wall, -1.8, 1.3, 0.5)); g.add(box(4, 0.1, 3, std({ color: 0x3b3a36, roughness: 0.9 }), 0, 0, 0.5));
  g.add(box(2.4, 0.06, 0.9, wood, 0, 0.78, -0.4)); for (const sx of [-1, 1]) g.add(box(0.06, 0.78, 0.8, wood, sx * 1.15, 0.39, -0.4));
  // receiver set with dials + signal meter
  const [c, gx] = canvas(1024, 512); H.rxCtx = gx; H.rxTex = ctex(c);
  const rx = mesh(new THREE.BoxGeometry(1.4, 0.6, 0.45), [steel, steel, steel, steel, std({ map: H.rxTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: H.rxTex, emissiveIntensity: 0.25 }), steel], -0.15, 1.12, -0.6); g.add(rx); H.rx = rx;
  H.drawRx = (sig, t) => { const g2 = gx; g2.fillStyle = '#2a2d30'; g2.fillRect(0, 0, 1024, 512);
    for (const [x, y] of [[150, 300], [380, 300], [880, 300]]) { g2.fillStyle = '#111'; g2.beginPath(); g2.arc(x, y, 70, 0, 7); g2.fill(); g2.strokeStyle = '#999'; g2.lineWidth = 6; g2.stroke(); g2.save(); g2.translate(x, y); g2.rotate(t * 0.0 + x); g2.fillStyle = '#ddd'; g2.fillRect(-4, -60, 8, 30); g2.restore(); }
    // signal meter
    g2.fillStyle = '#e9dfc0'; g2.fillRect(520, 110, 260, 170); g2.strokeStyle = '#444'; g2.lineWidth = 6; g2.strokeRect(520, 110, 260, 170);
    g2.fillStyle = '#333'; g2.font = '700 26px Cairo'; g2.textAlign = 'center'; g2.fillText('SIGNAL', 650, 150);
    for (let i = 0; i <= 5; i++) { const a = -1.1 + i / 5 * 2.2; g2.strokeStyle = i >= 4 ? '#b22' : '#333'; g2.lineWidth = 4; g2.beginPath(); g2.moveTo(650 + Math.sin(a) * 95, 270 - Math.cos(a) * 95); g2.lineTo(650 + Math.sin(a) * 115, 270 - Math.cos(a) * 115); g2.stroke(); g2.fillText(String(i), 650 + Math.sin(a) * 75, 280 - Math.cos(a) * 75); }
    const a = -1.1 + sig * 2.2; g2.strokeStyle = '#111'; g2.lineWidth = 5; g2.beginPath(); g2.moveTo(650, 270); g2.lineTo(650 + Math.sin(a) * 118, 270 - Math.cos(a) * 118); g2.stroke();
    g2.fillStyle = `rgba(255,170,60,${0.5 + 0.5 * Math.sin(t * 7)})`; g2.beginPath(); g2.arc(520, 440, 16, 0, 7); g2.fill();
    g2.fillStyle = '#ddd'; g2.font = '700 34px Courier New'; g2.textAlign = 'left'; g2.fillText('KHAQQ  3105 kc', 560, 452);
    H.rxTex.needsUpdate = true; };
  H.drawRx(0.2, 0);
  // headphones, morse key, log book, lamp
  const hp = new THREE.Group(); hp.position.set(0.75, 0.84, -0.3); g.add(hp);
  hp.add(mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24, Math.PI), steel)); for (const sx of [-1, 1]) hp.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16).rotateZ(Math.PI / 2), std({ color: 0x111111 }), sx * 0.1, 0, 0));
  hp.rotation.x = -Math.PI / 2;
  const key = new THREE.Group(); key.position.set(0.45, 0.82, -0.1); g.add(key); H.key = key;
  key.add(box(0.16, 0.02, 0.08, wood, 0, 0, 0)); const lev = new THREE.Group(); lev.position.set(0, 0.03, 0); key.add(lev); H.keyLever = lev;
  lev.add(box(0.12, 0.008, 0.012, std({ color: 0xb08a40, metalness: 0.8, roughness: 0.3 }), 0.02, 0, 0)); lev.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 16), std({ color: 0x111111 }), 0.075, 0.008, 0));
  const [lc, lg] = canvas(512, 360); lg.fillStyle = '#efe8d6'; lg.fillRect(0, 0, 512, 360); lg.fillStyle = '#334'; lg.font = '600 22px Courier New';
  ['0742 KHAQQ: WE MUST BE ON YOU', 'BUT CANNOT SEE U  GAS RUNNING LOW', '0758 KHAQQ: WE ARE CIRCLING', '0843 KHAQQ: WE ARE ON THE LINE', '157 337 ... RUNNING N AND S'].forEach((s, i) => lg.fillText(s, 20, 50 + i * 52));
  const log = mesh(new THREE.PlaneGeometry(0.42, 0.3).rotateX(-Math.PI / 2), std({ map: ctex(lc), roughness: 0.9 }), -0.3, 0.812, -0.15); log.rotation.y = 0.1; g.add(log); H.log = log;
  const lampL = new THREE.PointLight(0xffc68a, 3.5, 4, 1.6); lampL.position.set(0.6, 1.7, 0.2); g.add(lampL); H.lamp = lampL;
  g.add(mesh(new THREE.ConeGeometry(0.14, 0.15, 16, 1, true), std({ color: 0x2d4a32, side: THREE.DoubleSide }), 0.6, 1.78, 0.2));
  // wall clock
  const clk = new THREE.Group(); clk.position.set(0.95, 1.85, -0.84); g.add(clk); H.clock = clk;
  const [cc, cg] = canvas(256, 256); cg.fillStyle = '#f2ecdc'; cg.beginPath(); cg.arc(128, 128, 124, 0, 7); cg.fill(); cg.fillStyle = '#222'; cg.font = '700 30px Cairo'; cg.textAlign = 'center'; cg.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; cg.fillText(String(i), 128 + Math.sin(a) * 95, 128 - Math.cos(a) * 95); }
  clk.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 40).rotateX(Math.PI / 2), steel)); const face = mesh(new THREE.CircleGeometry(0.18, 40), std({ map: ctex(cc), roughness: 0.6 }), 0, 0, 0.021); clk.add(face);
  H.hh = box(0.012, 0.09, 0.005, std({ color: 0x111111 }), 0, 0.04, 0.03); H.mh = box(0.008, 0.14, 0.005, std({ color: 0x111111 }), 0, 0.065, 0.032);
  const hhP = new THREE.Group(), mhP = new THREE.Group(); hhP.position.z = mhP.position.z = 0; hhP.add(H.hh); mhP.add(H.mh); clk.add(hhP, mhP);
  H.setClock = (h, m) => { mhP.rotation.z = -m / 60 * Math.PI * 2; hhP.rotation.z = -((h % 12) + m / 60) / 12 * Math.PI * 2; };
  // porthole with daylight
  const ph = mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshBasicMaterial({ color: 0xcfe6ff }), -1.74, 1.6, 0.4, false); ph.rotation.y = Math.PI / 2; g.add(ph);
  const phL = new THREE.SpotLight(0xcfe6ff, 6, 4, 0.6, 0.7, 1.2); phL.position.set(-1.6, 1.6, 0.4); phL.target.position.set(0.3, 0.8, -0.3); g.add(phL, phL.target);
  g.userData.H = H; return g;
}

/* ---------------- props on the castaway island ---------------- */
export function buildCastawayProps() {
  const g = new THREE.Group(); const H = {};
  const char = std({ color: 0x1a1612, roughness: 1 }), stone = std({ color: 0x8a8378, roughness: 0.95 }), bone = std({ color: 0xd9cfb8, roughness: 0.7 });
  // campfire ring
  const fire = new THREE.Group(); g.add(fire); H.fire = fire;
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; const gg = new THREE.IcosahedronGeometry(0.085 + (i % 3) * 0.015, 2); const pp = gg.attributes.position; const rr2 = rng(i + 3); for (let j = 0; j < pp.count; j++) { const f = 0.85 + rr2() * 0.25; pp.setXYZ(j, pp.getX(j) * f, pp.getY(j) * f * 0.7, pp.getZ(j) * f); } gg.computeVertexNormals(); const st = mesh(gg, stone, Math.cos(a) * 0.38, 0.04, Math.sin(a) * 0.38); st.rotation.set(i, i * 2, 0); fire.add(st); }
  fire.add(mesh(new THREE.CircleGeometry(0.35, 24).rotateX(-Math.PI / 2), char, 0, 0.01, 0, false));
  for (let i = 0; i < 6; i++) { const l = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.45, 6), char, (i % 3 - 1) * 0.08, 0.04, (i - 3) * 0.04); l.rotation.set(Math.PI / 2, 0, i * 0.9); fire.add(l); }
  // a few weathered bones half buried in the sand (kept discreet)
  const bones = new THREE.Group(); bones.position.set(1.2, 0, 0.4); g.add(bones); H.bones = bones;
  for (const [x, z, r, l] of [[0, 0, 0.3, 0.42], [0.25, 0.18, 1.2, 0.36], [-0.2, 0.3, 2.1, 0.28], [0.1, -0.25, 0.7, 0.22]]) { const b = mesh(new THREE.CapsuleGeometry(0.022, l, 4, 8), bone, x, 0.012, z); b.rotation.set(Math.PI / 2, 0, r); bones.add(b); }
  // woman's shoe sole
  const so = new THREE.Shape(); so.moveTo(0, 0); so.bezierCurveTo(0.05, 0, 0.055, 0.1, 0.045, 0.16); so.bezierCurveTo(0.04, 0.25, -0.04, 0.25, -0.045, 0.16); so.bezierCurveTo(-0.055, 0.1, -0.05, 0, 0, 0);
  const sole = mesh(new THREE.ExtrudeGeometry(so, { depth: 0.015, bevelEnabled: false }).rotateX(-Math.PI / 2), std({ color: 0x3b2a22, roughness: 0.9 }), -1.0, 0.02, 0.9); sole.rotation.y = 0.6; g.add(sole); H.shoe = sole;
  // navigator's sextant box (wooden, empty, lid open)
  const sb = new THREE.Group(); sb.position.set(-1.4, 0, -0.6); sb.rotation.y = -0.4; g.add(sb); H.box = sb;
  const wd = std({ color: 0x6b4428, roughness: 0.6 }); sb.add(box(0.3, 0.12, 0.26, wd, 0, 0.06, 0)); 
  sb.add(box(0.27, 0.005, 0.23, std({ color: 0x5a1a1a, roughness: 1 }), 0, 0.118, 0));
  // palm-frond shelter
  const sh = new THREE.Group(); sh.position.set(3.5, 0, -2.5); sh.rotation.y = 0.5; sh.scale.setScalar(1.6); g.add(sh); H.shelter = sh;
  const pole = std({ color: 0x6d5a44, roughness: 1 }); for (const x of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 6), pole, x, 0.9, 0); sh.add(p); }
  sh.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6).rotateZ(Math.PI / 2), pole, 0, 1.8, 0));
  const fr = std({ map: frondTex(), alphaTest: 0.35, color: 0xb59a5a, roughness: 1, side: THREE.DoubleSide }); for (let i = 0; i < 9; i++) { const roof = mesh(new THREE.PlaneGeometry(0.7, 2.4), fr, -1.05 + i * 0.26, 0.95, -0.85); roof.rotation.set(0.95, 0, (i % 2 - 0.5) * 0.15); sh.add(roof); }
  g.userData.H = H; return g;
}

/* ---------------- splash / bubbles / smoke ---------------- */
function softDot(col = '255,255,255') { const [c, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return ctex(c); }
export function buildParticles(n, col, size, additive = false) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: softDot(col), size, transparent: true, depthWrite: false, sizeAttenuation: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })); p.frustumCulled = false;
  const r = rng(n); p.userData.seed = Array.from({ length: n }, () => [r(), r(), r(), r()]); return p;
}
