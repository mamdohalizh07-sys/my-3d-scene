// شخصية منخفضة التفاصيل: ثوب وشماغ وعقال، مع حركة مشي بسيطة
import * as THREE from 'three';

const shared = {};
function mats(color) {
  const key = color;
  if (!shared[key]) {
    shared[key] = new THREE.MeshLambertMaterial({ color, flatShading: true });
  }
  return shared[key];
}
const skin = new THREE.MeshLambertMaterial({ color: 0xb98560, flatShading: true });
const shemagh = new THREE.MeshLambertMaterial({ color: 0xc8312e, flatShading: true, side: THREE.DoubleSide });
const agal = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
const sandal = new THREE.MeshLambertMaterial({ color: 0x4b3424 });
const beard = new THREE.MeshLambertMaterial({ color: 0x241a14 });

const G = {
  robe: new THREE.CylinderGeometry(0.26, 0.42, 1.25, 8),
  chest: new THREE.CylinderGeometry(0.3, 0.27, 0.45, 8),
  arm: (() => { const g = new THREE.CylinderGeometry(0.085, 0.1, 0.62, 6); g.translate(0, -0.31, 0); return g; })(),
  hand: new THREE.SphereGeometry(0.075, 6, 4),
  head: new THREE.SphereGeometry(0.19, 10, 8),
  cloth: (() => { const g = new THREE.CylinderGeometry(0.22, 0.4, 0.62, 10, 1, true, 0.75, Math.PI * 2 - 1.5); g.translate(0, -0.2, -0.03); return g; })(),
  clothTop: new THREE.SphereGeometry(0.225, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  agal: new THREE.TorusGeometry(0.19, 0.03, 5, 14),
  foot: new THREE.BoxGeometry(0.13, 0.08, 0.28),
  beard: new THREE.SphereGeometry(0.13, 6, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
};

export function createCharacter(color = '#f4f1ea') {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const robeMat = mats(color);

  const robe = new THREE.Mesh(G.robe, robeMat);
  robe.position.y = 0.72;
  const chest = new THREE.Mesh(G.chest, robeMat);
  chest.position.y = 1.55;
  body.add(robe, chest);

  const footL = new THREE.Mesh(G.foot, sandal);
  const footR = new THREE.Mesh(G.foot, sandal);
  footL.position.set(-0.13, 0.04, 0.02);
  footR.position.set(0.13, 0.04, 0.02);
  body.add(footL, footR);

  const armL = new THREE.Group(), armR = new THREE.Group();
  for (const [arm, s] of [[armL, -1], [armR, 1]]) {
    const sleeve = new THREE.Mesh(G.arm, robeMat);
    const hand = new THREE.Mesh(G.hand, skin);
    hand.position.y = -0.66;
    arm.add(sleeve, hand);
    arm.position.set(s * 0.36, 1.72, 0);
    arm.rotation.z = s * 0.12;
    body.add(arm);
  }

  const head = new THREE.Group();
  head.position.y = 2.0;
  const face = new THREE.Mesh(G.head, skin);
  const b = new THREE.Mesh(G.beard, beard);
  b.position.set(0, -0.03, 0.07);
  const cloth = new THREE.Mesh(G.cloth, shemagh);
  const top = new THREE.Mesh(G.clothTop, shemagh);
  top.position.y = 0.04;
  const band = new THREE.Mesh(G.agal, agal);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.12;
  const band2 = band.clone();
  band2.position.y = 0.17;
  band2.scale.setScalar(0.95);
  head.add(face, b, cloth, top, band, band2);
  body.add(head);


  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.userData = { body, armL, armR, footL, footR, head, phase: 0, action: 0 };
  return root;
}

// a: 0 واقف، 1 مشي، 2 ركض، 3 جمع، 4 قفز
export function animateCharacter(ch, dt, speed, a) {
  const u = ch.userData;
  const moving = speed > 0.3;
  u.phase += dt * (a === 2 ? 11 : 7.5) * (moving ? 1 : 0);
  const sw = moving ? Math.sin(u.phase) * (a === 2 ? 0.9 : 0.6) : 0;
  u.footL.position.z = 0.02 + sw * 0.28;
  u.footR.position.z = 0.02 - sw * 0.28;
  u.footL.position.y = 0.04 + Math.max(0, Math.cos(u.phase)) * 0.08 * (moving ? 1 : 0);
  u.footR.position.y = 0.04 + Math.max(0, -Math.cos(u.phase)) * 0.08 * (moving ? 1 : 0);
  u.armL.rotation.x = -sw * 0.8;
  u.armR.rotation.x = sw * 0.8;
  u.body.position.y = moving ? Math.abs(Math.cos(u.phase)) * 0.06 : 0;
  u.body.rotation.x = a === 2 ? 0.12 : 0;
  if (a === 3) {
    u.action += dt * 12;
    u.armR.rotation.x = -1.6 + Math.sin(u.action) * 0.9;
    u.armL.rotation.x = -0.6 + Math.sin(u.action) * 0.4;
  } else if (a === 4) {
    u.armL.rotation.x = -2.4; u.armR.rotation.x = -2.4;
  }
}

// لوحة الاسم وفقاعة الدردشة فوق الرأس
export function makeLabel(text, color = '#ffffff', bubble = false) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = bubble ? '600 34px Cairo, sans-serif' : '800 34px Cairo, sans-serif';
  ctx.font = font;
  const w = Math.min(560, Math.ceil(ctx.measureText(text).width) + 40);
  canvas.width = w; canvas.height = 64;
  ctx.font = font;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = bubble ? 'rgba(255,248,234,0.95)' : 'rgba(30,20,12,0.55)';
  const r = 26;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(2, 4, w - 4, 56, r) : ctx.rect(2, 4, w - 4, 56);
  ctx.fill();
  ctx.fillStyle = bubble ? '#2b1d12' : color;
  let t = text;
  while (ctx.measureText(t).width > w - 30 && t.length > 2) t = t.slice(0, -2) + '…';
  ctx.fillText(t, w / 2, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true, transparent: true, fog: false }));
  const scale = 0.0085;
  sp.scale.set(w * scale, 64 * scale, 1);
  sp.renderOrder = 5;
  return sp;
}

export function disposeLabel(sp) {
  if (!sp) return;
  sp.material.map.dispose();
  sp.material.dispose();
}
