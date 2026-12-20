// بناء العالم ثلاثي الأبعاد بمجسمات منخفضة التفاصيل (كلها من الكود، بدون نماذج ثقيلة)
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import {
  GRID, STEP, HALF, WATER_Y, OASIS, CAVES, getHeights, groundHeight, zoneAt,
  buildVillage, buildNodes, fbm, mulberry32, caveCarve, DAY_LENGTH,
} from './world-data.js';

const C = (hex) => new THREE.Color(hex);

// يضيف لوناً ثابتاً لكل رؤوس الشكل ويحوله لغير مفهرس حتى يمكن دمجه
function paint(geo, color, jitter = 0, rnd = Math.random) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = C(color);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (rnd() - 0.5) * jitter;
    for (let v = 0; v < 3 && i + v < n; v++) {
      arr[(i + v) * 3] = c.r * k; arr[(i + v) * 3 + 1] = c.g * k; arr[(i + v) * 3 + 2] = c.b * k;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
const merge = (list) => {
  const m = mergeGeometries(list, false);
  m.computeVertexNormals();
  return m;
};

// ---------------- التضاريس ----------------
function terrainColor(x, z, h, slope, out) {
  const zone = zoneAt(x, z);
  const n = fbm(x * 0.08, z * 0.08, 2);
  const sand = C('#e5b97c').lerp(C('#d29a5c'), n * 0.9);
  let col = sand;
  const dO = Math.hypot(x - OASIS.x, z - OASIS.z);
  if (dO < OASIS.r + 34) {
    const g = 1 - THREE.MathUtils.smoothstep(dO, OASIS.r - 2, OASIS.r + 32);
    const grass = C('#8d9a46').lerp(C('#6f8236'), n);
    col = col.clone().lerp(grass, g * 0.95);
    if (h < WATER_Y + 0.35) col = C('#9c8656');
  }
  if (zone === 'village') col = col.clone().lerp(C('#c79f6c'), 0.55);
  const rockT = THREE.MathUtils.smoothstep(h, 4, 14) * 0.6 + THREE.MathUtils.smoothstep(slope, 0.45, 1.0) * 0.8;
  if (rockT > 0) {
    const rock = C('#8a5a3e').lerp(C('#5b3c2c'), fbm(x * 0.05 + 4, z * 0.05, 2));
    col = col.clone().lerp(rock, Math.min(1, rockT));
  }
  if (caveCarve(x, z) > 0.5) col = C('#5c4535');
  out.copy(col);
}

function createTerrain() {
  const H = getHeights();
  const n = GRID + 1;
  const pos = new Float32Array(n * n * 3);
  const col = new Float32Array(n * n * 3);
  const tmp = new THREE.Color();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const x = -HALF + i * STEP, z = -HALF + j * STEP;
      const h = H[k];
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      const hx = H[j * n + Math.min(n - 1, i + 1)] - H[j * n + Math.max(0, i - 1)];
      const hz = H[Math.min(n - 1, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i];
      const slope = Math.hypot(hx, hz) / (2 * STEP);
      terrainColor(x, z, h, slope, tmp);
      col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
    }
  }
  const idx = new Uint32Array(GRID * GRID * 6);
  let p = 0;
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const a = j * n + i, b = (j + 1) * n + i, c = j * n + i + 1, d = (j + 1) * n + i + 1;
      idx[p++] = a; idx[p++] = b; idx[p++] = c;
      idx[p++] = c; idx[p++] = b; idx[p++] = d;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

// ---------------- الماء ----------------
function createWater() {
  const geo = new THREE.CircleGeometry(OASIS.r + 6, 48);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhongMaterial({
    color: 0x2f9db8, transparent: true, opacity: 0.82, shininess: 90, specular: 0xffffff,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(OASIS.x, WATER_Y, OASIS.z);
  m.receiveShadow = true;
  return m;
}

// ---------------- مجسمات الموارد ----------------
function palmGeometry() {
  const rnd = mulberry32(7);
  const parts = [];
  const seg = 6;
  let x = 0, y = 0;
  for (let i = 0; i < seg; i++) {
    const g = new THREE.CylinderGeometry(0.2 - i * 0.012, 0.26 - i * 0.012, 1.1, 6);
    const lean = 0.06 * i;
    g.translate(0, 0.55, 0);
    g.rotateZ(-lean * 0.5);
    g.translate(x, y, 0);
    parts.push(paint(g, i % 2 ? '#7a5634' : '#8b6440', 0.1, rnd));
    x += Math.sin(lean) * 1.1 * 0.5; y += 1.05;
  }
  // سعف النخل
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const f = new THREE.ConeGeometry(0.42, 3.2, 3, 1);
    f.scale(1, 1, 0.18);
    f.translate(0, 1.6, 0);
    f.rotateZ(-Math.PI / 2 + 0.55 + (i % 2) * 0.25);
    f.rotateY(a);
    f.translate(x, y, 0);
    parts.push(paint(f, i % 3 ? '#4f7a2a' : '#3f6624', 0.15, rnd));
  }
  // عذوق التمر
  for (let i = 0; i < 3; i++) {
    const d = new THREE.IcosahedronGeometry(0.28, 0);
    const a = i * 2.1;
    d.translate(x + Math.cos(a) * 0.35, y - 0.35, Math.sin(a) * 0.35);
    parts.push(paint(d, '#a5531f', 0.2, rnd));
  }
  return merge(parts);
}

function acaciaGeometry() {
  const rnd = mulberry32(9);
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 2.2, 5);
  trunk.translate(0, 1.1, 0);
  parts.push(paint(trunk, '#6b4a30', 0.1, rnd));
  for (let i = 0; i < 3; i++) {
    const b = new THREE.CylinderGeometry(0.06, 0.1, 1.5, 4);
    b.translate(0, 0.75, 0);
    b.rotateZ(0.7);
    b.rotateY(i * 2.1);
    b.translate(0, 1.9, 0);
    parts.push(paint(b, '#6b4a30', 0.1, rnd));
  }
  const crown = new THREE.SphereGeometry(1.9, 7, 4);
  crown.scale(1, 0.32, 1);
  crown.translate(0, 2.9, 0);
  parts.push(paint(crown, '#6e7d36', 0.25, rnd));
  const crown2 = new THREE.SphereGeometry(1.2, 6, 3);
  crown2.scale(1, 0.3, 1);
  crown2.translate(0.6, 3.15, -0.3);
  parts.push(paint(crown2, '#7d8a3e', 0.25, rnd));
  return merge(parts);
}

function rockGeometry() {
  const rnd = mulberry32(11);
  const g = new THREE.IcosahedronGeometry(1.2, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const k = 0.75 + fbm(v.x * 1.3 + 5, v.z * 1.3 + v.y, 2) * 0.55;
    v.multiplyScalar(k);
    v.y *= 0.7;
    p.setXYZ(i, v.x, v.y + 0.35, v.z);
  }
  const top = paint(g, '#8e6b52', 0.22, rnd);
  return merge([top]);
}

class NodeLayer {
  constructor(geo, nodes, mat) {
    this.nodes = nodes;
    this.mesh = new THREE.InstancedMesh(geo, mat, nodes.length);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.index = new Map();
    this.matrices = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    nodes.forEach((n, i) => {
      p.set(n.x, groundHeight(n.x, n.z) - 0.1, n.z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), n.r);
      s.setScalar(n.s);
      m.compose(p, q, s);
      this.mesh.setMatrixAt(i, m);
      this.matrices.push(m.clone());
      this.index.set(n.id, i);
    });
    this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.mesh.computeBoundingSphere();
  }
  setVisible(id, vis) {
    const i = this.index.get(id);
    if (i === undefined) return;
    this.mesh.setMatrixAt(i, vis ? this.matrices[i] : this.zero);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  shake(id, amount) {
    const i = this.index.get(id);
    if (i === undefined) return;
    const m = this.matrices[i].clone();
    const t = new THREE.Matrix4().makeRotationZ(amount);
    m.multiply(t);
    this.mesh.setMatrixAt(i, m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------- القرية المهجورة ----------------
function createVillage() {
  const rnd = mulberry32(99);
  const v = buildVillage();
  const parts = [];
  const mud = ['#b98a5b', '#c49766', '#a97c50'];
  for (const h of v.houses) {
    const y0 = groundHeight(h.x, h.z) - 0.6;
    const hh = h.ruined ? h.h * 0.7 : h.h;
    const color = mud[h.id % 3];
    const body = new THREE.BoxGeometry(h.w, hh + 0.6, h.d);
    body.translate(h.x, y0 + (hh + 0.6) / 2, h.z);
    parts.push(paint(body, color, 0.06, rnd));
    // شرفات نجدية مثلثة على السطح
    const per = 2 * (h.w + h.d);
    const count = Math.floor(per / 1.2);
    for (let i = 0; i < count; i++) {
      if (h.ruined && rnd() < 0.5) continue;
      let t = (i + 0.5) * per / count, px, pz;
      if (t < h.w) { px = h.x - h.w / 2 + t; pz = h.z - h.d / 2; }
      else if ((t -= h.w) < h.d) { px = h.x + h.w / 2; pz = h.z - h.d / 2 + t; }
      else if ((t -= h.d) < h.w) { px = h.x + h.w / 2 - t; pz = h.z + h.d / 2; }
      else { t -= h.w; px = h.x - h.w / 2; pz = h.z + h.d / 2 - t; }
      const tooth = new THREE.ConeGeometry(0.32, 0.7, 4);
      tooth.rotateY(Math.PI / 4);
      tooth.translate(px, y0 + hh + 0.6 + 0.35, pz);
      parts.push(paint(tooth, color, 0.06, rnd));
    }
    // باب ونوافذ مثلثة
    const side = h.door;
    const dx = side === 1 ? h.w / 2 + 0.02 : side === 3 ? -h.w / 2 - 0.02 : 0;
    const dz = side === 0 ? h.d / 2 + 0.02 : side === 2 ? -h.d / 2 - 0.02 : 0;
    const door = new THREE.BoxGeometry(side % 2 ? 0.1 : 1.3, 2.2, side % 2 ? 1.3 : 0.1);
    door.translate(h.x + dx, y0 + 0.6 + 1.1, h.z + dz);
    parts.push(paint(door, '#4a3020', 0.05, rnd));
    for (let k = -1; k <= 1; k += 2) {
      const win = new THREE.ConeGeometry(0.28, 0.5, 3);
      if (side % 2) win.rotateY(Math.PI / 2);
      const off = k * Math.min(h.w, h.d) * 0.3;
      win.translate(h.x + dx + (side % 2 ? 0 : off), y0 + hh - 0.6, h.z + dz + (side % 2 ? off : 0));
      parts.push(paint(win, '#3b271a', 0.05, rnd));
    }
    // ركام عند البيوت المتهدمة
    if (h.ruined) {
      for (let k = 0; k < 5; k++) {
        const r = new THREE.DodecahedronGeometry(0.35 + rnd() * 0.4, 0);
        const rx = h.x + (rnd() - 0.5) * (h.w + 3), rz = h.z + (h.d / 2 + 0.8) * (rnd() < 0.5 ? 1 : -1);
        r.translate(rx, groundHeight(rx, rz) + 0.1, rz);
        parts.push(paint(r, color, 0.1, rnd));
      }
    }
  }
  for (const w of v.walls) {
    const segs = Math.max(1, Math.floor(Math.max(w.w, w.d) / 3));
    for (let i = 0; i < segs; i++) {
      if (rnd() < 0.25) continue;
      const t = (i + 0.5) / segs - 0.5;
      const x = w.x + (w.w > 1 ? t * w.w : 0), z = w.z + (w.d > 1 ? t * w.d : 0);
      const hgt = 1.2 + rnd() * 1.4;
      const g = new THREE.BoxGeometry(w.w > 1 ? 3 : 0.9, hgt, w.d > 1 ? 3 : 0.9);
      g.translate(x, groundHeight(x, z) + hgt / 2 - 0.3, z);
      parts.push(paint(g, '#a97c50', 0.08, rnd));
    }
  }
  for (const w of v.wells) {
    const y = groundHeight(w.x, w.z);
    const ring = new THREE.CylinderGeometry(w.r, w.r * 1.1, 1, 10, 1, true);
    ring.translate(w.x, y + 0.3, w.z);
    parts.push(paint(ring, '#9a8470', 0.1, rnd));
    const inner = new THREE.CircleGeometry(w.r * 0.95, 10);
    inner.rotateX(-Math.PI / 2);
    inner.translate(w.x, y + 0.45, w.z);
    parts.push(paint(inner, '#1f4f63', 0, rnd));
    for (const s of [-1, 1]) {
      const post = new THREE.BoxGeometry(0.18, 2.2, 0.18);
      post.translate(w.x + s * w.r, y + 1.1, w.z);
      parts.push(paint(post, '#5d4128', 0.1, rnd));
    }
    const beam = new THREE.BoxGeometry(w.r * 2 + 0.4, 0.16, 0.16);
    beam.translate(w.x, y + 2.2, w.z);
    parts.push(paint(beam, '#5d4128', 0.1, rnd));
  }
  const mesh = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------- الكهوف ----------------
function createCaves() {
  const group = new THREE.Group();
  const rnd = mulberry32(55);
  const parts = [];
  for (const c of CAVES) {
    const len = c.z0 - c.z1 + 2;
    const R = c.hw + 0.8;
    const g = new THREE.CylinderGeometry(R, R, len, 14, 10, true, -Math.PI / 2, Math.PI);
    // نجعل محور الأسطوانة على امتداد z وقوسها للأعلى
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + (fbm(x * 0.6 + c.id * 9, z * 0.5 + y, 2) - 0.5) * 0.35;
      p.setXYZ(i, x * k, Math.max(0, y) * k * 1.05, z);
    }
    // الأسطوانة بعد التدوير: y≥0 قوس. نرفعها فوق أرضية الكهف
    g.translate(c.x, 0.2, (c.z0 + c.z1) / 2 - 0.5);
    parts.push(paint(g, '#5a4234', 0.25, rnd));
    // جدار النهاية
    const end = new THREE.CircleGeometry(R * 1.05, 12, 0, Math.PI);
    end.translate(c.x, 0.2, c.z1 - 1.2);
    parts.push(paint(end, '#4a372b', 0.2, rnd));
    // صخور حول المدخل
    for (let k = 0; k < 9; k++) {
      const a = (k / 8) * Math.PI;
      const r = new THREE.DodecahedronGeometry(1 + rnd() * 0.9, 0);
      r.translate(c.x + Math.cos(a) * (R + 0.6), 0.2 + Math.sin(a) * (R + 0.3), c.z0 + 0.6);
      parts.push(paint(r, '#6b4b38', 0.2, rnd));
    }
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(merge(parts), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // فوانيس متوهجة داخل الكهوف وعين الماء
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffb35c });
  const glowGeo = new THREE.OctahedronGeometry(0.22, 0);
  for (const c of CAVES) {
    for (let z = c.z0 - 6; z > c.z1 + 2; z -= 9) {
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(glowGeo, glowMat);
        m.position.set(c.x + s * (c.hw - 0.2), 2.2, z + (s > 0 ? 4 : 0));
        group.add(m);
      }
    }
  }
  const spring = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16),
    new THREE.MeshBasicMaterial({ color: 0x3aa6c8, transparent: true, opacity: 0.85 }));
  spring.rotation.x = -Math.PI / 2;
  spring.position.set(CAVES[0].x, groundHeight(CAVES[0].x, CAVES[0].z1 + 2) + 0.06, CAVES[0].z1 + 2);
  group.add(spring);
  return group;
}

// ---------------- زينة غير تفاعلية ----------------
function createDecor() {
  const group = new THREE.Group();
  const rnd = mulberry32(321);
  // عشب الواحة
  const grassGeo = paint(new THREE.ConeGeometry(0.25, 0.9, 3), '#7a9a3a', 0.3, rnd);
  const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, 220);
  const m = new THREE.Matrix4();
  let gi = 0;
  for (let t = 0; t < 2000 && gi < 220; t++) {
    const a = rnd() * Math.PI * 2, d = OASIS.r - 1 + rnd() * 20;
    const x = OASIS.x + Math.cos(a) * d, z = OASIS.z + Math.sin(a) * d;
    const y = groundHeight(x, z);
    if (y < WATER_Y + 0.1) continue;
    m.makeScale(1, 0.6 + rnd(), 1).setPosition(x, y + 0.3, z);
    grass.setMatrixAt(gi++, m);
  }
  grass.count = gi;
  group.add(grass);
  // شجيرات صحراوية جافة
  const bushGeo = paint(new THREE.IcosahedronGeometry(0.5, 0), '#9b8a4e', 0.3, rnd);
  const bush = new THREE.InstancedMesh(bushGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 160);
  let bi = 0;
  for (let t = 0; t < 3000 && bi < 160; t++) {
    const x = (rnd() - 0.5) * 360, z = -70 + rnd() * 250;
    const zn = zoneAt(x, z);
    if (zn === 'oasis' || zn === 'cave') continue;
    const y = groundHeight(x, z);
    const s = 0.5 + rnd() * 0.8;
    m.makeScale(s, s * 0.6, s).setPosition(x, y + 0.1, z);
    bush.setMatrixAt(bi++, m);
  }
  bush.count = bi;
  group.add(bush);
  return group;
}

// ---------------- السماء ودورة الليل والنهار ----------------
const skyVert = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const skyFrag = `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunSize;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(horizon, top, pow(max(h,0.0), 0.55));
  float s = max(dot(d, sunDir), 0.0);
  col += sunColor * (pow(s, 600.0) * 2.0 * sunSize + pow(s, 12.0) * 0.25);
  gl_FragColor = vec4(col, 1.0);
}`;

const KEYS = [
  // ارتفاع الشمس، السماء العليا، الأفق، لون الضوء، شدة الشمس، شدة السماء
  { e: -1.0, top: '#060b1e', hor: '#141d36', light: '#8ea6ff', sun: 0.32, hemi: 0.32 },
  { e: -0.12, top: '#0d1734', hor: '#29304d', light: '#9aaeff', sun: 0.3, hemi: 0.34 },
  { e: 0.02, top: '#4a5f93', hor: '#f08b4f', light: '#ffae6b', sun: 0.8, hemi: 0.5 },
  { e: 0.18, top: '#4f8fd0', hor: '#f3c99a', light: '#ffe2b8', sun: 1.7, hemi: 0.8 },
  { e: 1.0, top: '#3d86d6', hor: '#e8dccb', light: '#fff6e6', sun: 2.3, hemi: 0.95 },
];

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.nodes = buildNodes();
    this.terrain = createTerrain();
    scene.add(this.terrain);
    this.water = createWater();
    scene.add(this.water);
    scene.add(createVillage());
    scene.add(createCaves());
    scene.add(createDecor());

    const nodeMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.layers = {
      palm: new NodeLayer(palmGeometry(), this.nodes.filter((n) => n.type === 'palm'), nodeMat),
      tree: new NodeLayer(acaciaGeometry(), this.nodes.filter((n) => n.type === 'tree'), nodeMat),
      rock: new NodeLayer(rockGeometry(), this.nodes.filter((n) => n.type === 'rock'), nodeMat),
    };
    for (const l of Object.values(this.layers)) scene.add(l.mesh);
    this.depleted = new Set();

    // الإضاءة
    this.hemi = new THREE.HemisphereLight(0xdfeaff, 0xc99a66, 0.9);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -35; sc.right = 35; sc.top = 35; sc.bottom = -35; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.torch = new THREE.PointLight(0xffa860, 0, 18, 1.6);
    scene.add(this.torch);

    // السماء والنجوم
    this.skyU = {
      top: { value: C('#3d86d6') }, horizon: { value: C('#e8dccb') },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: C('#fff1c9') }, sunSize: { value: 1 },
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12),
      new THREE.ShaderMaterial({ uniforms: this.skyU, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false }));
    sky.frustumCulled = false;
    sky.renderOrder = -1;
    this.sky = sky;
    scene.add(sky);

    const starPos = [];
    const r = mulberry32(5);
    for (let i = 0; i < 700; i++) {
      const u = r() * Math.PI * 2, v = Math.acos(r() * 0.95);
      starPos.push(Math.sin(v) * Math.cos(u) * 450, Math.cos(v) * 450, Math.sin(v) * Math.sin(u) * 450);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 20), new THREE.MeshBasicMaterial({ color: 0xf4f1e0, fog: false, transparent: true }));
    scene.add(this.moon);

    scene.fog = new THREE.Fog(0xe8dccb, 70, 260);
    this.tmpA = new THREE.Color(); this.tmpB = new THREE.Color();
    this.timeOfDay = 0.3;
    this.caveDark = 0;

    // العاصفة الرملية: جزيئات غبار حول الكاميرا
    this.storm = 0;
    this.stormTarget = 0;
    const dustN = 900;
    const dp = new Float32Array(dustN * 3);
    const dr = mulberry32(77);
    for (let i = 0; i < dustN; i++) { dp[i * 3] = (dr() - 0.5) * 60; dp[i * 3 + 1] = dr() * 14; dp[i * 3 + 2] = (dr() - 0.5) * 60; }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dustMat = new THREE.PointsMaterial({ color: 0xd9a86a, size: 0.35, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.dust = new THREE.Points(dg, this.dustMat);
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    scene.add(this.dust);
  }

  setDepleted(id, dep) {
    const n = this.nodes[id];
    if (!n) return;
    if (dep) this.depleted.add(id); else this.depleted.delete(id);
    this.layers[n.type].setVisible(id, !dep);
  }

  shake(id, amount) {
    const n = this.nodes[id];
    if (n && !this.depleted.has(id)) this.layers[n.type].shake(id, amount);
  }

  // t: من 0 إلى 1 (0 = منتصف الليل، 0.5 = الظهر)
  update(t, dt, focus, camera) {
    this.timeOfDay = t;
    const ang = (t - 0.25) * Math.PI * 2;
    const elev = Math.sin(ang);
    const sunDir = new THREE.Vector3(Math.cos(ang), elev, -0.35).normalize();

    // مزج ألوان السماء
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (elev >= KEYS[i].e && elev <= KEYS[i + 1].e) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    }
    const k = THREE.MathUtils.clamp((elev - a.e) / (b.e - a.e), 0, 1);
    this.skyU.top.value.set(a.top).lerp(this.tmpA.set(b.top), k);
    this.skyU.horizon.value.set(a.hor).lerp(this.tmpA.set(b.hor), k);
    const lightCol = this.tmpB.set(a.light).lerp(this.tmpA.set(b.light), k);

    const night = elev < 0;
    // في الليل يصبح القمر هو مصدر الضوء
    const lightDir = night ? sunDir.clone().negate() : sunDir;
    this.skyU.sunDir.value.copy(sunDir);
    this.skyU.sunSize.value = night ? 0 : 1;

    const cave = this.caveDark = THREE.MathUtils.lerp(this.caveDark, focus.inCave ? 1 : 0, Math.min(1, dt * 3));
    this.storm += (this.stormTarget - this.storm) * Math.min(1, dt * 0.6);
    const storm = this.storm * (1 - cave);
    const sunI = THREE.MathUtils.lerp(a.sun, b.sun, k) * (1 - cave * 0.85) * (1 - storm * 0.6);
    const hemiI = THREE.MathUtils.lerp(a.hemi, b.hemi, k) * (1 - cave * 0.6);
    this.sun.color.copy(lightCol);
    this.sun.intensity = sunI;
    this.hemi.intensity = hemiI;
    this.hemi.color.copy(this.skyU.top.value).lerp(this.tmpA.set('#ffffff'), 0.5);

    this.sun.position.set(focus.x + lightDir.x * 100, focus.y + Math.max(0.15, lightDir.y) * 100, focus.z + lightDir.z * 100);
    this.sun.target.position.set(focus.x, focus.y, focus.z);

    const fogCol = this.skyU.horizon.value;
    this.scene.fog.color.copy(fogCol).lerp(this.tmpA.set('#120c08'), cave * 0.85);
    this.scene.fog.near = THREE.MathUtils.lerp(90, 8, cave);
    this.scene.fog.far = THREE.MathUtils.lerp(night ? 220 : 340, 45, cave);
    if (storm > 0.01) {
      this.scene.fog.color.lerp(this.tmpA.set(night ? '#4a3626' : '#c08a52'), storm);
      this.scene.fog.near = THREE.MathUtils.lerp(this.scene.fog.near, 2, storm);
      this.scene.fog.far = THREE.MathUtils.lerp(this.scene.fog.far, 38, storm);
      this.skyU.horizon.value.lerp(this.tmpA.set('#c08a52'), storm * 0.8);
      this.skyU.top.value.lerp(this.tmpA.set('#a87a4c'), storm * 0.8);
    }
    // حركة الغبار مع الرياح
    this.dust.visible = storm > 0.02;
    if (this.dust.visible) {
      this.dustMat.opacity = storm * 0.8;
      const arr = this.dust.geometry.attributes.position.array;
      const ox = camera.position.x, oz = camera.position.z, oy = camera.position.y - 4;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += dt * 22; arr[i + 2] += dt * 6; arr[i + 1] -= dt * 1.5;
        if (arr[i] > 30) arr[i] -= 60;
        if (arr[i + 2] > 30) arr[i + 2] -= 60;
        if (arr[i + 1] < 0) arr[i + 1] += 14;
      }
      this.dust.geometry.attributes.position.needsUpdate = true;
      this.dust.position.set(ox, oy, oz);
    }

    this.starMat.opacity = THREE.MathUtils.clamp(-elev * 4, 0, 1);
    this.moon.material.opacity = THREE.MathUtils.clamp(-elev * 5 + 0.2, 0, 1);
    this.moon.position.copy(camera.position).addScaledVector(sunDir, -420);
    this.moon.lookAt(camera.position);
    this.sky.position.copy(camera.position);
    this.stars.position.copy(camera.position);

    // شعلة اللاعب في الليل أو داخل الكهف
    const torchOn = Math.max(cave, THREE.MathUtils.clamp(-elev * 5, 0, 1));
    this.torch.intensity = torchOn * 14;
    this.torch.position.set(focus.x, focus.y + 2.2, focus.z);

    // تموج لون الماء
    this.water.material.color.setHSL(0.53, 0.55, 0.38 + Math.sin(performance.now() * 0.0012) * 0.02);
    return { elev, night, darkness: Math.max(cave, THREE.MathUtils.clamp(-elev * 4, 0, 1)) };
  }
}

export { DAY_LENGTH };
