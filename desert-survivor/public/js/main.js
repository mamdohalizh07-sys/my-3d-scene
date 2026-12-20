// DESERT SURVIVOR ONLINE — الملف الرئيسي
import * as THREE from 'three';
import { World } from './world.js';
import { createCharacter, animateCharacter, makeLabel, disposeLabel } from './character.js';
import { Input } from './input.js';
import { UI, ITEMS } from './ui.js';
import { connect } from './net.js';
import { Animals, Structures } from './creatures.js';
import { ANIMALS } from './sim.js';
import {
  groundHeight, zoneAt, caveAt, ZONES, LIMIT, WATER_Y, SPAWN, DAY_LENGTH,
  buildColliders, NODE_INFO, waterSourceNear,
} from './world-data.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const COLORS = ['#f4f1ea', '#e8dcc4', '#d9c3a0', '#c9d6df', '#e3c9c9', '#cfe0c3', '#2f2f35', '#5a4632'];
const SAVE_KEY = 'desert-survivor-v1';

// ---------- التخزين المحلي ----------
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; }
}
function writeSave(data) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* تجاهل */ }
}
// رمز سري يميّز اللاعب ليحتفظ الخادم بتقدمه بين الزيارات
function getToken() {
  const KEY = 'desert-survivor-token';
  try {
    let t = localStorage.getItem(KEY);
    if (!t || !/^[A-Za-z0-9_-]{16,40}$/.test(t)) {
      const a = new Uint8Array(18);
      crypto.getRandomValues(a);
      t = [...a].map((b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'[b & 63]).join('');
      localStorage.setItem(KEY, t);
    }
    return t;
  } catch { return null; }
}

// ---------- المحرك ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch || devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 900);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

const world = new World(scene, renderer);
const colliders = buildColliders();
const animals = new Animals(scene);
const structures = new Structures(scene);
let structColliders = [];
const ui = new UI();
const input = new Input(canvas);

// ---------- شاشة الدخول ----------
const save = loadSave();
let chosenColor = COLORS.includes(save.color) ? save.color : COLORS[0];
$('nameInput').value = save.name || '';
const colorsEl = $('colors');
for (const c of COLORS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.background = c;
  b.setAttribute('aria-label', 'لون ' + c);
  if (c === chosenColor) b.classList.add('on');
  b.onclick = () => {
    chosenColor = c;
    colorsEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  };
  colorsEl.appendChild(b);
}
$('loginStatus').textContent = 'العالم جاهز';

// ---------- حالة اللاعب ----------
const player = {
  id: null, name: '', color: chosenColor,
  x: SPAWN.x, y: groundHeight(SPAWN.x, SPAWN.z), z: SPAWN.z,
  vy: 0, onGround: true, ry: Math.PI, speed: 0, a: 0, actionT: 0,
  inCave: false, dead: false,
};
const stats = { health: 100, hunger: 100, thirst: 100, temp: 50 };   // من الخادم
const shown = { ...stats };                                          // للعرض بنعومة
const inv = {};                                                      // من الخادم
const token = getToken();
let weather = 'clear';
const cam = { yaw: 0, pitch: 0.32, dist: 7.5 };
let net = null;
let character = null;
let myLabel = null;
let myBubble = null, myBubbleT = 0;
const remotes = new Map();
let timeBase = 0.3 * DAY_LENGTH, timeAt = performance.now();
let target = null;

let timeOverride = null;
function worldT() {
  if (timeOverride !== null) return timeOverride;
  return ((timeBase + (performance.now() - timeAt) / 1000) % DAY_LENGTH) / DAY_LENGTH;
}

// ---------- اللاعبون الآخرون ----------
function addRemote(p) {
  if (!p || p.id === player.id || remotes.has(p.id)) return;
  const obj = createCharacter(p.color);
  obj.position.set(p.x, p.y, p.z);
  obj.rotation.y = p.ry || 0;
  const label = makeLabel(p.name, '#fff');
  label.position.y = 2.75;
  obj.add(label);
  scene.add(obj);
  remotes.set(p.id, { obj, label, name: p.name, color: p.color, tx: p.x, ty: p.y, tz: p.z, try: p.ry || 0, a: 0, speed: 0, bubble: null, bubbleT: 0 });
}
function removeRemote(id) {
  const r = remotes.get(id);
  if (!r) return;
  scene.remove(r.obj);
  disposeLabel(r.label);
  disposeLabel(r.bubble);
  remotes.delete(id);
}
function showBubble(holder, text, isMe) {
  const sp = makeLabel(text, '#2b1d12', true);
  sp.position.y = 3.35;
  if (isMe) {
    if (myBubble) { character.remove(myBubble); disposeLabel(myBubble); }
    myBubble = sp; myBubbleT = 5;
    character.add(sp);
  } else {
    if (holder.bubble) { holder.obj.remove(holder.bubble); disposeLabel(holder.bubble); }
    holder.bubble = sp; holder.bubbleT = 5;
    holder.obj.add(sp);
  }
}

// ---------- بدء اللعب ----------
let starting = false;
async function start() {
  if (starting) return;
  starting = true;
  const name = $('nameInput').value.trim().slice(0, 16);
  $('playBtn').disabled = true;
  try { await document.fonts.load('800 34px Cairo'); } catch { /* الخط اختياري */ }
  net = await connect((s) => { $('loginStatus').textContent = s; });
  const res = await net.request('join', { name, color: chosenColor, token });
  if (!res?.ok) {
    $('loginStatus').textContent = res?.error || 'تعذر الدخول';
    $('playBtn').disabled = false;
    starting = false;
    return;
  }
  player.id = res.id;
  player.name = res.self.name;
  player.color = chosenColor;
  player.x = res.self.x; player.z = res.self.z;
  player.y = groundHeight(player.x, player.z);
  applyJoin(res);
  timeBase = res.worldTime; timeAt = performance.now();

  character = createCharacter(chosenColor);
  myLabel = makeLabel(player.name, '#ffd9a8');
  myLabel.position.y = 2.75;
  character.add(myLabel);
  scene.add(character);

  net.on('playerJoined', (p) => { addRemote(p); ui.addChat('', '', `انضم ${p.name} إلى الصحراء`, true); });
  net.on('playerLeft', (p) => { removeRemote(p.id); ui.addChat('', '', `غادر ${p.name}`, true); });
  net.on('nodeState', (s) => world.setDepleted(s.id, s.depleted));
  net.on('correct', (p) => { player.x = p.x; player.y = p.y; player.z = p.z; });
  net.on('stats', (s) => {
    Object.assign(stats, s);
    if (s.dead && !player.dead) onDied();
  });
  net.on('inv', (v) => { setInv(v); });
  net.on('died', () => onDied());
  net.on('hurt', (h) => {
    ui.hurt();
    ui.toast(`لدغك ${h.src}! -${h.dmg}`);
    camShake = 0.25;
  });
  net.on('structure', (m) => {
    if (m.add) structures.add(m.add);
    if (m.remove) structures.remove(m.remove);
    structColliders = structures.colliders();
  });
  net.on('animalDied', (m) => {
    animals.remove(m.id);
    if (m.by !== player.name) ui.addChat('', '', `اصطاد ${m.by} ${ANIMALS[m.type].name}`, true);
  });
  net.on('weather', (w) => setWeather(w.state, true));
  net.on('snapshot', (s) => {
    timeBase = s.t; timeAt = performance.now();
    if (s.n) animals.update(s.n);
    for (const [id, x, y, z, ry, a] of s.p) {
      if (id === player.id) continue;
      const r = remotes.get(id);
      if (!r) continue;
      r.tx = x; r.ty = y; r.tz = z; r.try = ry; r.a = a;
    }
  });
  net.on('chat', (m) => {
    ui.addChat(m.name, m.color, m.text);
    if (m.id === player.id) showBubble(null, m.text, true);
    else { const r = remotes.get(m.id); if (r) showBubble(r, m.text, false); }
  });
  if (net.socket) {
    net.socket.on('disconnect', () => ui.addChat('', '', 'انقطع الاتصال… جارٍ إعادة المحاولة', true));
    net.socket.io.on('reconnect', async () => {
      for (const id of [...remotes.keys()]) removeRemote(id);
      const r = await net.request('join', { name: player.name, color: chosenColor, token });
      if (r?.ok) {
        player.id = r.id;
        applyJoin(r);
        ui.addChat('', '', 'عاد الاتصال', true);
      }
    });
  }

  document.activeElement?.blur();
  $('login').hidden = true;
  $('hud').hidden = false;
  if (!isTouch) {
    $('help').hidden = false;
    setTimeout(() => { $('help').hidden = true; }, 20000);
  }
  ui.renderBag(inv, bagActions);
  if (player.dead) onDied();
  if (res.returning) ui.addChat('', '', 'أهلاً بعودتك! حقيبتك وتقدمك محفوظان.', true);
  ui.addChat('', '', net.online ? `مرحباً ${player.name}! أنت متصل بالخادم.` : 'لا يوجد خادم متصل: تلعب الآن بالوضع الفردي.', true);
  ui.addChat('', '', 'اتجه شرقاً إلى الواحة للماء، وغرباً إلى القرية، وشمالاً إلى الجبال والكهوف.', true);
  last = performance.now();
  requestAnimationFrame(loop);
}
$('playBtn').onclick = start;
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') start(); });

function applyJoin(res) {
  for (const id of res.depleted) world.setDepleted(id, true);
  for (const p of res.players) addRemote(p);
  structures.set(res.structures || []);
  structColliders = structures.colliders();
  setInv(res.inv || {});
  Object.assign(stats, res.stats || {});
  Object.assign(shown, stats);
  player.dead = !!res.stats?.dead;
  setWeather(res.weather || 'clear', false);
}
function setInv(v) {
  for (const k of Object.keys(inv)) delete inv[k];
  Object.assign(inv, v);
  ui.renderBag(inv);
}
function setWeather(state, announce) {
  weather = state;
  ui.setWeather(state);
  world.stormTarget = state === 'storm' ? 1 : 0;
  if (!announce) return;
  if (state === 'warning') ui.addChat('', '', 'عاصفة رملية تقترب! احتمِ في كهف أو بيت شعر.', true);
  if (state === 'storm') ui.addChat('', '', 'هبّت العاصفة الرملية!', true);
  if (state === 'clear') ui.addChat('', '', 'هدأت العاصفة.', true);
}
let camShake = 0;
function onDied() {
  player.dead = true;
  const tent = [...structures.map.values()].some((s) => s.type === 'tent' && s.ownerName === player.name);
  $('deadMsg').textContent = 'فقدت مواردك واحتفظت بأدواتك.' + (tent ? ' ستعود إلى بيت الشعر.' : '');
  $('dead').hidden = false;
  toggleBag(false);
}

// ---------- الأزرار ----------
function toggleBag(force, tab) {
  const bag = $('bag');
  const show = force ?? bag.hidden;
  bag.hidden = !show;
  if (tab) showTab(tab);
  if (show) ui.renderBag(inv);
}
function showTab(tab) {
  $('bagView').hidden = tab !== 'bag';
  $('craftView').hidden = tab !== 'craft';
  $('tabBag').classList.toggle('on', tab === 'bag');
  $('tabCraft').classList.toggle('on', tab === 'craft');
}
async function useItem(item) {
  if (player.dead) return;
  const r = await net.request('use', item);
  ui.toast(r?.ok ? r.msg : r?.error || 'تعذر ذلك');
}
async function craft(id) {
  const r = await net.request('craft', id);
  if (r?.ok) ui.toast(`صنعت ${ITEMS[id].name}` + (ITEMS[id].place ? ' — ضعه من الحقيبة' : ''));
  else ui.toast(r?.error || 'تعذرت الصناعة');
}
async function build(type) {
  // نرسل الاتجاه الحالي أولاً ليبني الخادم أمام اللاعب تماماً
  net.emit('state', { x: player.x, y: player.y, z: player.z, ry: player.ry, a: player.a });
  const r = await net.request('build', type);
  if (r?.ok) { ui.toast(`بنيت ${ITEMS[type].name}`); toggleBag(false); }
  else ui.toast(r?.error || 'تعذر البناء');
}
const bagActions = { use: useItem, build, craft };
function openChat() {
  const f = $('chatForm');
  f.hidden = false;
  input.enabled = false;
  $('chatInput').focus();
}
function closeChat() {
  $('chatForm').hidden = true;
  $('chatInput').blur();
  input.enabled = true;
}
function drink() {
  if (inv.water > 0) useItem('water');
  else ui.toast('ليس معك ماء — ابحث عن بئر أو الواحة');
}
function eat() {
  const item = inv.cooked > 0 ? 'cooked' : inv.dates > 0 ? 'dates' : inv.meat > 0 ? 'meat' : null;
  if (item) useItem(item);
  else ui.toast('ليس معك طعام — اقطف التمر أو اصطد');
}

let harvesting = false;
async function act() {
  target = player.dead ? null : findTarget();
  if (!target || harvesting || player.dead) return;
  harvesting = true;
  player.a = 3; player.actionT = 0.55;
  const face = target.node || target.animal?.obj.position;
  if (face) player.ry = Math.atan2(face.x - player.x, face.z - player.z);
  let res;
  if (target.animal) res = await net.request('attack', target.animal.id);
  else if (target.cook) res = await net.request('cook');
  else res = await net.request('harvest', target.water ? { water: true } : { nodeId: target.node.id });
  harvesting = false;
  if (!res?.ok) { if (res?.error) ui.toast(res.error); return; }
  if (target.animal) {
    animals.hit(target.animal.id);
    if (!res.killed) { ui.toast(`ضربت ${res.name} (${Math.round(res.hp * 100)}%)`); return; }
  }
  const got = [];
  for (const [k, v] of Object.entries(res.items || {})) got.push(`+${v} ${ITEMS[k].name}`);
  if (res.killed) got.unshift(`اصطدت ${res.name}!`);
  if (res.nodeId !== undefined) {
    world.shake(res.nodeId, 0.08);
    setTimeout(() => world.shake(res.nodeId, 0), 120);
  }
  ui.toast(got.join('  '));
}

const press = (id, fn) => {
  const el = $(id);
  el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false });
  el.addEventListener('click', fn);
};
press('actBtn', act);
press('jumpBtn', () => { input.jump = true; });
press('runBtn', () => { input.runToggle = !input.runToggle; $('runBtn').classList.toggle('on', input.runToggle); });
press('drinkBtn', drink);
press('eatBtn', eat);
press('bagBtn', () => toggleBag());
press('bagClose', () => toggleBag(false));
press('tabBag', () => showTab('bag'));
press('tabCraft', () => showTab('craft'));
press('chatBtn', () => ($('chatForm').hidden ? openChat() : closeChat()));
$('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('chatInput').value.trim();
  if (text) net.emit('chat', text);
  $('chatInput').value = '';
  closeChat();
});
$('chatInput').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeChat(); });
$('respawnBtn').onclick = respawn;
input.onKey = (code) => {
  if (!net || player.dead && code !== 'Enter') return;
  if (code === 'KeyE') act();
  else if (code === 'KeyQ') drink();
  else if (code === 'KeyF') eat();
  else if (code === 'KeyI' || code === 'Tab') toggleBag(undefined, 'bag');
  else if (code === 'KeyC') toggleBag(undefined, 'craft');
  else if (code === 'Enter') openChat();
};

async function respawn() {
  const r = await net.request('respawn');
  if (r?.ok === false && !player.dead) return;
  player.dead = false;
  player.vy = 0; player.onGround = true;
  $('dead').hidden = true;
  if (r?.atTent) ui.toast('عدت إلى بيت الشعر');
}

// ---------- الحركة والتصادم ----------
const RADIUS = 0.38;
function blocked(x, z, fromH) {
  if (Math.abs(x) > LIMIT || Math.abs(z) > LIMIT) return true;
  const h = groundHeight(x, z);
  if (h < WATER_Y - 0.55) return true;               // ماء عميق
  const step = Math.hypot(x - player.x, z - player.z);
  if (step > 1e-4 && (h - fromH) / step > 1.15) return true; // منحدر شديد (أكثر من 49°)
  return false;
}
function pushCircle(c) {
  const dx = player.x - c.x, dz = player.z - c.z;
  const rr = c.r + RADIUS;
  const d2 = dx * dx + dz * dz;
  if (d2 < rr * rr && d2 > 1e-6) {
    const d = Math.sqrt(d2);
    player.x = c.x + (dx / d) * rr;
    player.z = c.z + (dz / d) * rr;
  }
}
function resolveCollisions() {
  for (const c of structColliders) pushCircle(c);
  for (const c of colliders.circles) {
    if (c.node >= 0 && world.depleted.has(c.node)) continue;
    const dx = player.x - c.x, dz = player.z - c.z;
    const rr = c.r + RADIUS;
    const d2 = dx * dx + dz * dz;
    if (d2 < rr * rr && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      player.x = c.x + (dx / d) * rr;
      player.z = c.z + (dz / d) * rr;
    }
  }
  for (const b of colliders.boxes) {
    const cx = Math.max(b.x - b.hw, Math.min(player.x, b.x + b.hw));
    const cz = Math.max(b.z - b.hd, Math.min(player.z, b.z + b.hd));
    const dx = player.x - cx, dz = player.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < RADIUS * RADIUS) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        player.x = cx + (dx / d) * RADIUS;
        player.z = cz + (dz / d) * RADIUS;
      } else {
        // داخل الصندوق: ادفع لأقرب حافة
        const ex = b.hw - Math.abs(player.x - b.x), ez = b.hd - Math.abs(player.z - b.z);
        if (ex < ez) player.x = b.x + Math.sign(player.x - b.x || 1) * (b.hw + RADIUS);
        else player.z = b.z + Math.sign(player.z - b.z || 1) * (b.hd + RADIUS);
      }
    }
  }
}

function updatePlayer(dt, inp) {
  // الكاميرا
  cam.yaw -= inp.look.dx * 0.0065;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch + inp.look.dy * 0.004, -0.15, 1.15);

  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  let mx = fx * inp.y + rx * inp.x, mz = fz * inp.y + rz * inp.x;
  const mag = Math.min(1, Math.hypot(mx, mz));
  const running = inp.run && mag > 0.3;
  const sp = (running ? 8.2 : 4.6) * mag * (player.inCave ? 0.9 : 1);
  if (mag > 0.05) {
    const len = Math.hypot(mx, mz); mx /= len; mz /= len;
    const want = Math.atan2(mx, mz);
    let d = want - player.ry;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    player.ry += d * Math.min(1, dt * 12);
  }
  const fromH = groundHeight(player.x, player.z);
  const nx = player.x + mx * sp * dt, nz = player.z + mz * sp * dt;
  if (!blocked(nx, nz, fromH)) { player.x = nx; player.z = nz; }
  else if (!blocked(nx, player.z, fromH)) player.x = nx;
  else if (!blocked(player.x, nz, fromH)) player.z = nz;
  resolveCollisions();
  player.speed = sp;

  // القفز والجاذبية
  const g = groundHeight(player.x, player.z);
  if (inp.jump && player.onGround) { player.vy = 6.5; player.onGround = false; }
  if (!player.onGround) {
    player.vy -= 18 * dt;
    player.y += player.vy * dt;
    if (player.y <= g) { player.y = g; player.vy = 0; player.onGround = true; }
  } else {
    player.y = g;
  }

  if (player.actionT > 0) { player.actionT -= dt; player.a = 3; }
  else if (!player.onGround) player.a = 4;
  else player.a = sp > 0.3 ? (running ? 2 : 1) : 0;

  player.inCave = !!caveAt(player.x, player.z);
}

function updateCamera(dt) {
  const cave = caveAt(player.x, player.z);
  const want = cave ? 4.2 : cam.dist;
  const pitch = cave ? Math.min(cam.pitch, 0.25) : cam.pitch;
  const tx = player.x, ty = player.y + 1.7, tz = player.z;
  let cx = tx + Math.sin(cam.yaw) * Math.cos(pitch) * want;
  let cz = tz + Math.cos(cam.yaw) * Math.cos(pitch) * want;
  let cy = ty + Math.sin(pitch) * want;
  if (cave) {
    cx = THREE.MathUtils.clamp(cx, cave.x - cave.hw + 0.9, cave.x + cave.hw - 0.9);
    cy = Math.min(cy, 3.6);
  }
  const gh = groundHeight(cx, cz) + 0.6;
  if (cy < gh) cy = gh;
  const k = 1 - Math.exp(-dt * 10);
  camera.position.x += (cx - camera.position.x) * k;
  camera.position.y += (cy - camera.position.y) * k;
  camera.position.z += (cz - camera.position.z) * k;
  camera.lookAt(tx, ty, tz);
}

// ---------- هدف الزر الرئيسي (ضرب، شواء، جمع، ماء) ----------
function findTarget() {
  const reach = (inv.spear ? 3.3 : 2.4) + 0.4;
  const an = animals.nearest(player.x, player.z, reach);
  if (an) return { animal: an, label: `اضرب ${ANIMALS[an.type].name}` };
  if (inv.meat > 0 && structures.nearest('campfire', player.x, player.z, 3.4)) return { cook: true, label: 'اشوِ اللحم' };
  let best = null, bd = Infinity;
  for (const n of world.nodes) {
    if (world.depleted.has(n.id)) continue;
    const d = Math.hypot(n.x - player.x, n.z - player.z) - n.s;
    if (d < 3.4 && d < bd) { bd = d; best = n; }
  }
  if (best) return { node: best, label: `${NODE_INFO[best.type].action} ${NODE_INFO[best.type].label}` };
  if (waterSourceNear(player.x, player.z)) return { water: true, label: 'املأ الماء' };
  return null;
}

// ---------- الحلقة الرئيسية ----------
let last = performance.now();
let sendT = 0, uiT = 0, saveT = 0, mmT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const inp = input.read();
  if (!player.dead) updatePlayer(dt, inp);
  else { cam.yaw -= inp.look.dx * 0.0065; }

  character.position.set(player.x, player.y, player.z);
  character.rotation.y = player.ry;
  animateCharacter(character, dt, player.speed, player.a);
  if (myBubble && (myBubbleT -= dt) <= 0) { character.remove(myBubble); disposeLabel(myBubble); myBubble = null; }

  // تنعيم حركة اللاعبين الآخرين
  const k = 1 - Math.exp(-dt * 10);
  for (const r of remotes.values()) {
    const o = r.obj;
    const ox = o.position.x, oz = o.position.z;
    o.position.x += (r.tx - o.position.x) * k;
    o.position.y += (r.ty - o.position.y) * k;
    o.position.z += (r.tz - o.position.z) * k;
    let d = r.try - o.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    o.rotation.y += d * k;
    const spd = Math.hypot(o.position.x - ox, o.position.z - oz) / Math.max(dt, 1e-3);
    r.speed += (spd - r.speed) * k;
    animateCharacter(o, dt, r.a === 1 || r.a === 2 ? Math.max(r.speed, 1) : r.speed * 0.3, r.a);
    if (r.bubble && (r.bubbleT -= dt) <= 0) { o.remove(r.bubble); disposeLabel(r.bubble); r.bubble = null; }
  }

  animals.frame(dt, player);
  updateCamera(dt);
  if (camShake > 0) {
    camShake -= dt;
    camera.position.x += (Math.random() - 0.5) * camShake * 0.6;
    camera.position.y += (Math.random() - 0.5) * camShake * 0.6;
  }
  const t = worldT();
  const { darkness } = world.update(t, dt, player, camera);
  structures.frame(dt, player, darkness);
  // تنعيم المؤشرات بين تحديثات الخادم
  for (const key of ['health', 'hunger', 'thirst', 'temp']) shown[key] += (stats[key] - shown[key]) * Math.min(1, dt * 4);

  sendT -= dt;
  if (sendT <= 0 && net) {
    sendT = 0.1;
    net.emit('state', { x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2), ry: +player.ry.toFixed(2), a: player.a });
  }
  uiT -= dt;
  if (uiT <= 0) {
    uiT = 0.2;
    ui.setStats(shown);
    ui.setZone(ZONES[zoneAt(player.x, player.z)]);
    ui.setClock(t);
    ui.setNet(net.online, remotes.size + 1);
    target = player.dead ? null : findTarget();
    $('actBtn').disabled = !target;
    $('actLabel').textContent = target ? target.label : 'اجمع';
  }
  mmT -= dt;
  if (mmT <= 0) {
    mmT = 0.25;
    const st = [...structures.map.values()].map((x) => ({ x: x.x, z: x.z, type: x.type, mine: x.ownerName === player.name }));
    ui.drawMinimap(player, [...remotes.values()].map((r) => r.obj.position), player.ry, st);
  }
  saveT -= dt;
  if (saveT <= 0) {
    saveT = 5;
    writeSave({ name: player.name, color: chosenColor });
  }
  renderer.render(scene, camera);
}

// لأغراض الاختبار الآلي
window.__game = {
  player, stats, inv, remotes, world, cam, animals, structures, get net() { return net; },
  act, drink, eat, respawn, craft, build, findTarget, setTime: (t) => { timeOverride = t; },
};
