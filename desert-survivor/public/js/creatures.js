// الحيوانات والمباني التي يضعها اللاعبون — مجسمات منخفضة التفاصيل مبنية بالكود
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { groundHeight } from './world-data.js';
import { ANIMAL_TYPES, ANIMALS } from './sim.js';
import { makeLabel } from './character.js';

function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
const merge = (parts) => { const m = mergeGeometries(parts, false); m.computeVertexNormals(); return m; };
const vmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const P = (g, x, y, z) => { g.translate(x, y, z); return g; };

// ---------- نماذج الحيوانات ----------
// كل نموذج: جسم مدمج + أرجل منفصلة للتحريك. الوجه نحو +z
function scorpionModel() {
  const c = '#6e4a22', d = '#4a3015';
  const parts = [];
  const body = new THREE.SphereGeometry(0.28, 7, 5); body.scale(1, 0.45, 1.5);
  parts.push(paint(P(body, 0, 0.16, 0), c));
  // الذيل المقوّس
  for (let i = 0; i < 5; i++) {
    const a = i / 4 * Math.PI * 0.85;
    const s = new THREE.SphereGeometry(0.11 - i * 0.012, 5, 4);
    parts.push(paint(P(s, 0, 0.18 + Math.sin(a) * 0.5, -0.38 - Math.sin(a * 0.9) * 0.18 + (1 - Math.cos(a)) * 0.12 * (i > 2 ? 1.6 : 1)), i % 2 ? c : d));
  }
  const sting = new THREE.ConeGeometry(0.05, 0.18, 4); sting.rotateX(Math.PI * 0.75);
  parts.push(paint(P(sting, 0, 0.72, -0.2), '#2a1a0c'));
  // الكلابات
  for (const s of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.03, 0.04, 0.32, 4); arm.rotateX(Math.PI / 2); arm.rotateY(s * 0.5);
    parts.push(paint(P(arm, s * 0.2, 0.14, 0.42), c));
    const claw = new THREE.SphereGeometry(0.09, 5, 4); claw.scale(0.8, 0.5, 1.4);
    parts.push(paint(P(claw, s * 0.3, 0.14, 0.6), d));
  }
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const g = new THREE.BoxGeometry(0.34, 0.03, 0.03); g.translate(s * 0.17, 0, 0); g.rotateZ(-s * 0.4);
    legs.push({ geo: paint(g, d), x: s * 0.12, y: 0.15, z: 0.15 - i * 0.17, side: s, i });
  }
  return { body: merge(parts), legs, scale: 1.3, labelY: 1.0 };
}

function wolfModel() {
  const c = '#8b7c66', d = '#5e5345', l = '#c9bba2';
  const parts = [];
  const body = new THREE.SphereGeometry(0.34, 8, 6); body.scale(0.9, 0.85, 1.9);
  parts.push(paint(P(body, 0, 0.78, 0), c));
  const belly = new THREE.SphereGeometry(0.28, 6, 4); belly.scale(0.85, 0.6, 1.6);
  parts.push(paint(P(belly, 0, 0.66, 0.05), l));
  const neck = new THREE.CylinderGeometry(0.17, 0.24, 0.4, 6); neck.rotateX(-0.9);
  parts.push(paint(P(neck, 0, 0.98, 0.58), c));
  const head = new THREE.SphereGeometry(0.2, 7, 5); head.scale(0.9, 0.85, 1.1);
  parts.push(paint(P(head, 0, 1.1, 0.78), c));
  const snout = new THREE.ConeGeometry(0.1, 0.32, 5); snout.rotateX(Math.PI / 2);
  parts.push(paint(P(snout, 0, 1.04, 1.02), d));
  for (const s of [-1, 1]) {
    const ear = new THREE.ConeGeometry(0.06, 0.16, 4);
    parts.push(paint(P(ear, s * 0.1, 1.3, 0.72), d));
    const eye = new THREE.SphereGeometry(0.025, 4, 3);
    parts.push(paint(P(eye, s * 0.09, 1.15, 0.94), '#f0c040'));
  }
  const tail = new THREE.CylinderGeometry(0.05, 0.1, 0.6, 5); tail.rotateX(-2.2);
  parts.push(paint(P(tail, 0, 0.8, -0.85), d));
  const legs = [];
  for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.42], [0.17, -0.42]]) {
    const g = new THREE.CylinderGeometry(0.05, 0.065, 0.62, 5); g.translate(0, -0.31, 0);
    legs.push({ geo: paint(g, d), x, y: 0.66, z, side: x > 0 ? 1 : -1, i: z > 0 ? 0 : 1 });
  }
  return { body: merge(parts), legs, scale: 1, labelY: 1.7 };
}

function gazelleModel() {
  const c = '#c99a5a', w = '#f2e8d8', d = '#3a2a1a';
  const parts = [];
  const body = new THREE.SphereGeometry(0.3, 8, 6); body.scale(0.8, 0.8, 1.7);
  parts.push(paint(P(body, 0, 0.95, 0), c));
  const belly = new THREE.SphereGeometry(0.25, 6, 4); belly.scale(0.75, 0.5, 1.5);
  parts.push(paint(P(belly, 0, 0.84, 0), w));
  const neck = new THREE.CylinderGeometry(0.08, 0.13, 0.6, 6); neck.rotateX(-0.45);
  parts.push(paint(P(neck, 0, 1.3, 0.42), c));
  const head = new THREE.SphereGeometry(0.13, 6, 5); head.scale(0.8, 0.85, 1.5);
  parts.push(paint(P(head, 0, 1.6, 0.6), c));
  for (const s of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.025, 0.42, 4); horn.rotateX(-0.45);
    parts.push(paint(P(horn, s * 0.05, 1.86, 0.5), d));
    const ear = new THREE.ConeGeometry(0.04, 0.14, 4); ear.rotateZ(s * 0.9);
    parts.push(paint(P(ear, s * 0.1, 1.68, 0.52), c));
    const stripe = new THREE.BoxGeometry(0.02, 0.06, 0.5);
    parts.push(paint(P(stripe, s * 0.235, 0.9, 0), d));
  }
  const tail = new THREE.ConeGeometry(0.04, 0.2, 4); tail.rotateX(-2.4);
  parts.push(paint(P(tail, 0, 1.0, -0.52), d));
  const legs = [];
  for (const [x, z] of [[-0.12, 0.36], [0.12, 0.36], [-0.12, -0.36], [0.12, -0.36]]) {
    const g = new THREE.CylinderGeometry(0.025, 0.035, 0.85, 4); g.translate(0, -0.42, 0);
    legs.push({ geo: paint(g, '#a8804a'), x, y: 0.85, z, side: x > 0 ? 1 : -1, i: z > 0 ? 0 : 1 });
  }
  return { body: merge(parts), legs, scale: 1, labelY: 2.1 };
}

const MODELS = { scorpion: scorpionModel(), wolf: wolfModel(), gazelle: gazelleModel() };

function createAnimal(type) {
  const m = MODELS[type];
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(m.scale);
  root.add(inner);
  const body = new THREE.Mesh(m.body, vmat);
  body.castShadow = true;
  inner.add(body);
  const legs = m.legs.map((L) => {
    const mesh = new THREE.Mesh(L.geo, vmat);
    mesh.position.set(L.x, L.y, L.z);
    mesh.castShadow = true;
    inner.add(mesh);
    return { mesh, L };
  });
  root.userData = { legs, inner, phase: Math.random() * 6, hitT: 0 };
  return root;
}

export class Animals {
  constructor(scene) {
    this.scene = scene;
    this.map = new Map();
  }
  update(list) {
    const seen = new Set();
    for (const [id, ti, x, z, ry, anim] of list) {
      seen.add(id);
      const type = ANIMAL_TYPES[ti];
      let a = this.map.get(id);
      if (a && a.type !== type) { this.remove(id); a = null; }
      if (!a) {
        const obj = createAnimal(type);
        obj.position.set(x, groundHeight(x, z), z);
        obj.rotation.y = ry;
        this.scene.add(obj);
        a = { id, type, obj, tx: x, tz: z, try: ry, anim };
        this.map.set(id, a);
      }
      a.tx = x; a.tz = z; a.try = ry; a.anim = anim;
    }
    for (const id of [...this.map.keys()]) if (!seen.has(id)) this.remove(id);
  }
  remove(id) {
    const a = this.map.get(id);
    if (!a) return;
    this.scene.remove(a.obj);
    this.map.delete(id);
  }
  hit(id) {
    const a = this.map.get(id);
    if (a) a.obj.userData.hitT = 0.25;
  }
  frame(dt, focus) {
    const k = 1 - Math.exp(-dt * 10);
    for (const a of this.map.values()) {
      const o = a.obj;
      const far = Math.hypot(o.position.x - focus.x, o.position.z - focus.z) > 120;
      o.visible = !far;
      o.position.x += (a.tx - o.position.x) * k;
      o.position.z += (a.tz - o.position.z) * k;
      o.position.y = groundHeight(o.position.x, o.position.z);
      let d = a.try - o.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      o.rotation.y += d * k;
      if (far) continue;
      const u = o.userData;
      const speed = a.anim === 2 ? 16 : a.anim === 1 ? 8 : 0;
      u.phase += dt * speed;
      const amp = a.anim ? (a.type === 'scorpion' ? 0.35 : 0.55) : 0;
      for (const { mesh, L } of u.legs) {
        const ph = u.phase + (L.side > 0 ? Math.PI : 0) + L.i * Math.PI;
        if (a.type === 'scorpion') mesh.rotation.y = Math.sin(ph) * amp;
        else mesh.rotation.x = Math.sin(ph) * amp;
      }
      u.inner.position.y = a.anim === 2 ? Math.abs(Math.sin(u.phase)) * 0.08 : 0;
      if (u.hitT > 0) {
        u.hitT -= dt;
        const s = 1 + Math.sin(u.hitT * 40) * 0.08;
        u.inner.scale.setScalar(MODELS[a.type].scale * s);
      }
    }
  }
  nearest(x, z, range) {
    let best = null, bd = Infinity;
    for (const a of this.map.values()) {
      const d = Math.hypot(a.obj.position.x - x, a.obj.position.z - z) - ANIMALS[a.type].r;
      if (d < range && d < bd) { bd = d; best = a; }
    }
    return best;
  }
}

// ---------- المباني ----------
function campfireModel() {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = new THREE.DodecahedronGeometry(0.17, 0);
    parts.push(paint(P(s, Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55), i % 2 ? '#7d7266' : '#958a7c'));
  }
  for (let i = 0; i < 4; i++) {
    const log = new THREE.CylinderGeometry(0.06, 0.07, 0.9, 5);
    log.rotateZ(Math.PI / 2 - 0.45); log.rotateY((i / 4) * Math.PI * 2);
    parts.push(paint(P(log, 0, 0.22, 0), '#5a3a22'));
  }
  const g = new THREE.Group();
  const base = new THREE.Mesh(merge(parts), vmat);
  base.castShadow = true;
  g.add(base);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  flame.position.y = 0.55;
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 5), new THREE.MeshBasicMaterial({ color: 0xffe07a }));
  core.position.y = 0.45;
  g.add(flame, core);
  g.userData.flames = [flame, core];
  return g;
}

// بيت الشعر البدوي: سقف أسود منسوج بخطوط وفراش أحمر
function tentModel() {
  const parts = [];
  const W = 4.4, D = 3.2, H = 1.9, E = 1.05;
  const strips = 8;
  for (const side of [-1, 1]) {
    for (let i = 0; i < strips; i++) {
      const w = W / strips;
      const len = Math.hypot(D / 2, H - E);
      const g = new THREE.BoxGeometry(w * 0.98, 0.05, len);
      g.rotateX(side * Math.atan2(H - E, D / 2));
      const col = i % 3 === 1 ? '#5a4634' : i % 4 === 3 ? '#cdbb98' : '#262019';
      parts.push(paint(P(g, -W / 2 + w * (i + 0.5), (H + E) / 2, side * D / 4), col));
    }
  }
  const back = new THREE.BoxGeometry(W, E, 0.05);
  parts.push(paint(P(back, 0, E / 2, -D / 2), '#2e2720'));
  for (const s of [-1, 1]) {
    const wall = new THREE.BoxGeometry(0.05, E, D);
    parts.push(paint(P(wall, s * W / 2, E / 2, 0), '#2e2720'));
  }
  for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1]) {
    const pole = new THREE.CylinderGeometry(0.04, 0.05, x === 0 ? H : E + 0.1, 5);
    parts.push(paint(P(pole, x, (x === 0 ? H : E + 0.1) / 2, x === 0 ? 0 : D / 2), '#6b4a2c'));
  }
  const rug = new THREE.BoxGeometry(W - 0.6, 0.03, D - 0.6);
  parts.push(paint(P(rug, 0, 0.03, 0), '#8e2b22'));
  const rug2 = new THREE.BoxGeometry(W - 1.2, 0.035, 0.25);
  parts.push(paint(P(rug2, 0, 0.035, 0.6), '#d8a640'));
  const cushion = new THREE.BoxGeometry(1.6, 0.3, 0.4);
  parts.push(paint(P(cushion, 0, 0.18, -D / 2 + 0.35), '#6f1f1a'));
  const mesh = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

export class Structures {
  constructor(scene) {
    this.scene = scene;
    this.map = new Map();
    this.fireLight = new THREE.PointLight(0xff9a40, 0, 22, 1.5);
    scene.add(this.fireLight);
  }
  set(list) {
    for (const id of [...this.map.keys()]) this.remove(id);
    list.forEach((s) => this.add(s));
  }
  add(s) {
    if (this.map.has(s.id)) return;
    const obj = s.type === 'tent' ? tentModel() : campfireModel();
    obj.position.set(s.x, groundHeight(s.x, s.z) - 0.05, s.z);
    obj.rotation.y = s.ry || 0;
    if (s.type === 'tent' && s.ownerName) {
      const label = makeLabel('بيت ' + s.ownerName, '#f2d49b');
      label.scale.multiplyScalar(0.8);
      label.position.y = 2.6;
      obj.add(label);
    }
    this.scene.add(obj);
    this.map.set(s.id, { ...s, obj });
  }
  remove(id) {
    const s = this.map.get(id);
    if (!s) return;
    this.scene.remove(s.obj);
    s.obj.traverse((o) => { if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } });
    this.map.delete(id);
  }
  // دوائر تصادم للمواقد وأعمدة بيوت الشعر
  colliders() {
    const out = [];
    for (const s of this.map.values()) {
      if (s.type === 'campfire') out.push({ x: s.x, z: s.z, r: 0.65 });
      else {
        const c = Math.cos(s.ry || 0), sn = Math.sin(s.ry || 0);
        // الجدار الخلفي والجانبين كدوائر صغيرة متتالية
        for (let i = -4; i <= 4; i++) {
          const lx = i * 0.52, lz = -1.6;
          out.push({ x: s.x + lx * c + lz * sn, z: s.z - lx * sn + lz * c, r: 0.3 });
        }
        for (const sx of [-2.2, 2.2]) for (let j = -2; j <= 1; j++) {
          const lz = j * 0.55;
          out.push({ x: s.x + sx * c + lz * sn, z: s.z - sx * sn + lz * c, r: 0.3 });
        }
      }
    }
    return out;
  }
  nearest(type, x, z, r) {
    let best = null, bd = r;
    for (const s of this.map.values()) {
      if (s.type !== type) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  frame(dt, focus, darkness) {
    const t = performance.now() * 0.001;
    for (const s of this.map.values()) {
      if (s.type !== 'campfire') continue;
      const [f, c] = s.obj.userData.flames;
      const k = 1 + Math.sin(t * 13 + s.id) * 0.12 + Math.sin(t * 7.3 + s.id * 2) * 0.08;
      f.scale.set(1, k, 1);
      c.scale.set(1, 2 - k, 1);
    }
    const fire = this.nearest('campfire', focus.x, focus.z, 40);
    if (fire) {
      this.fireLight.position.set(fire.x, groundHeight(fire.x, fire.z) + 1.2, fire.z);
      this.fireLight.intensity = (4 + darkness * 22) * (1 + Math.sin(t * 17) * 0.1);
    } else this.fireLight.intensity = 0;
  }
}
