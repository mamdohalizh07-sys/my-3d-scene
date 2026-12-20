// محاكاة اللعبة المشتركة: يشغّلها الخادم (اللعب الجماعي) والمتصفح (الوضع الفردي) بنفس القواعد.
// لا تعتمد على المتصفح ولا على Node: أرقام وقواعد فقط.
import {
  buildNodes, NODE_INFO, RESPAWN_MS, SPAWN, LIMIT, DAY_LENGTH, WATER_Y, OASIS,
  groundHeight, waterSourceNear, mulberry32, zoneAt, caveAt, buildColliders,
} from './world-data.js';

export const ITEMS = {
  water: { name: 'ماء' },
  wood: { name: 'خشب' },
  stone: { name: 'حجر' },
  dates: { name: 'تمر', food: 22 },
  meat: { name: 'لحم نيء', food: 12 },
  cooked: { name: 'لحم مشوي', food: 38 },
  hide: { name: 'جلد' },
  axe: { name: 'فأس', tool: true },
  pickaxe: { name: 'معول', tool: true },
  spear: { name: 'رمح', tool: true },
  waterskin: { name: 'قربة', tool: true },
  campfire: { name: 'موقد نار', place: true },
  tent: { name: 'بيت شعر', place: true },
};

export const RECIPES = [
  { id: 'axe', cost: { wood: 3, stone: 2 }, desc: 'خشب مضاعف من النخيل والسمر' },
  { id: 'pickaxe', cost: { wood: 3, stone: 3 }, desc: 'حجر مضاعف من الصخور' },
  { id: 'spear', cost: { wood: 4, stone: 1 }, desc: 'ضربة أقوى ومدى أطول للصيد والدفاع' },
  { id: 'waterskin', cost: { hide: 2 }, desc: 'تحمل 15 ماء بدل 5' },
  { id: 'campfire', cost: { wood: 5, stone: 4 }, desc: 'دفء ليلاً، شواء اللحم، ويُبعد الذئاب والعقارب' },
  { id: 'tent', cost: { wood: 6, hide: 3 }, desc: 'مأوى من العاصفة والبرد، وتعود إليه بعد الموت' },
];

export const ANIMALS = {
  scorpion: { name: 'عقرب', hp: 18, walk: 1.6, run: 3.8, aggro: 6, dmg: 6, range: 1.3, cd: 1.3, r: 0.5, drops: {}, count: 16 },
  wolf: { name: 'ذئب', hp: 45, walk: 2.6, run: 7.2, aggro: 13, aggroNight: 22, dmg: 9, range: 1.8, cd: 1.1, r: 0.7, drops: { meat: 2, hide: 1 }, count: 9 },
  gazelle: { name: 'غزال', hp: 22, walk: 2.2, run: 8.8, aware: 11, r: 0.6, drops: { meat: 2, hide: 1 }, count: 10 },
};
export const ANIMAL_TYPES = Object.keys(ANIMALS);

export const MAX_WATER = 5, MAX_WATER_SKIN = 15;
const HARVEST_RANGE = 4.2;
const FIRE_FEAR = 7;
const FIRE_WARM = 6;
const TENT_SHELTER = 3;

const START_INV = () => ({ water: 2, dates: 2 });
const START_STATS = () => ({ health: 100, hunger: 100, thirst: 100, temp: 50 });

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, lo, hi, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(n, lo, hi) : def;
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Sim {
  constructor(opts = {}) {
    this.emit = opts.emit || (() => {});      // emit(to, ev, data): to = null للجميع
    this.rnd = mulberry32(opts.seed ?? 20260101);
    this.nodes = buildNodes();
    this.nodeLeft = new Map(this.nodes.map((n) => [n.id, NODE_INFO[n.type].amount]));
    this.depleted = new Map();
    this.colliders = buildColliders();
    this.players = new Map();
    this.records = opts.records || {};
    this.structures = (opts.structures || []).filter((s) => s && ITEMS[s.type]?.place);
    this.nextStructId = this.structures.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    this.worldStart = Date.now() - DAY_LENGTH * 1000 * (opts.startFrac ?? 0.3);
    this.weather = { state: 'clear', until: Date.now() + (240 + this.rnd() * 180) * 1000 };
    this.animals = [];
    let id = 0;
    for (const type of ANIMAL_TYPES) {
      for (let i = 0; i < ANIMALS[type].count; i++) {
        const a = { id: id++, type, alive: false, respawnAt: 0 };
        this.spawnAnimal(a);
        this.animals.push(a);
      }
    }
    this.statT = 0;
  }

  // ---------- الوقت ----------
  worldTime() { return ((Date.now() - this.worldStart) / 1000) % DAY_LENGTH; }
  sunElev() { return Math.sin((this.worldTime() / DAY_LENGTH - 0.25) * Math.PI * 2); }
  isNight() { return this.sunElev() < -0.05; }

  // ---------- اللاعبون ----------
  addPlayer(id, { name, color, token }) {
    const rec = token && this.records[token];
    const p = {
      id, token, name, color,
      x: SPAWN.x + (this.rnd() - 0.5) * 6, z: SPAWN.z + (this.rnd() - 0.5) * 6, y: 0,
      ry: 0, a: 0, lastMove: Date.now(),
      stats: START_STATS(), inv: START_INV(), dead: false,
      lastHarvest: 0, lastAttack: 0, lastUse: 0, dirtyInv: false,
    };
    if (rec) {
      p.inv = { ...rec.inv };
      p.stats = { ...START_STATS(), ...rec.stats };
      p.dead = !!rec.dead;
      if (rec.pos && Number.isFinite(rec.pos.x) && !p.dead) { p.x = clamp(rec.pos.x, -LIMIT, LIMIT); p.z = clamp(rec.pos.z, -LIMIT, LIMIT); }
    }
    p.y = groundHeight(p.x, p.z);
    this.players.set(id, p);
    return {
      self: this.publicPlayer(p),
      players: [...this.players.values()].filter((o) => o !== p).map((o) => this.publicPlayer(o)),
      depleted: [...this.depleted.keys()],
      structures: this.structures,
      worldTime: this.worldTime(),
      dayLength: DAY_LENGTH,
      weather: this.weather.state,
      inv: p.inv,
      stats: this.packStats(p),
      returning: !!rec,
    };
  }

  saveRecord(p) {
    if (!p.token) return;
    this.records[p.token] = {
      name: p.name, color: p.color, inv: p.inv, stats: p.stats, dead: p.dead,
      pos: { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }, seen: Date.now(),
    };
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return null;
    this.saveRecord(p);
    this.players.delete(id);
    return p;
  }

  saveData() {
    for (const p of this.players.values()) this.saveRecord(p);
    // نحذف سجلات من غاب أكثر من 30 يوماً
    const cutoff = Date.now() - 30 * 86400_000;
    for (const [k, r] of Object.entries(this.records)) if (r.seen < cutoff) delete this.records[k];
    return { records: this.records, structures: this.structures };
  }

  publicPlayer(p) {
    return { id: p.id, name: p.name, color: p.color, x: p.x, y: p.y, z: p.z, ry: p.ry, a: p.a };
  }

  packStats(p) {
    const s = p.stats;
    return {
      health: +s.health.toFixed(1), hunger: +s.hunger.toFixed(1), thirst: +s.thirst.toFixed(1),
      temp: +s.temp.toFixed(1), dead: p.dead, shelter: this.shelter(p), env: p.env ?? 50,
    };
  }

  sendInv(p) { this.emit(p.id, 'inv', p.inv); }

  setState(id, s) {
    const p = this.players.get(id);
    if (!p || !s || p.dead) return;
    const x = num(s.x, -LIMIT, LIMIT, p.x);
    const z = num(s.z, -LIMIT, LIMIT, p.z);
    const now = Date.now();
    const dt = Math.max(0.05, (now - p.lastMove) / 1000);
    if (!this.allowTeleport && Math.hypot(x - p.x, z - p.z) > 14 * dt + 2) {
      this.emit(id, 'correct', { x: p.x, y: p.y, z: p.z });
      return;
    }
    p.x = x; p.z = z;
    p.y = num(s.y, -20, 120, p.y);
    p.ry = num(s.ry, -100, 100, 0);
    p.a = num(s.a, 0, 4, 0) | 0;
    p.lastMove = now;
  }

  // ---------- الأماكن الآمنة ----------
  nearStructure(p, type, r) {
    let best = null, bd = r;
    for (const s of this.structures) {
      if (s.type !== type) continue;
      const d = dist(s, p);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  // 0 مكشوف تماماً، 1 محمي تماماً
  shelter(p) {
    if (caveAt(p.x, p.z)) return 1;
    if (this.nearStructure(p, 'tent', TENT_SHELTER)) return 1;
    const z = zoneAt(p.x, p.z);
    if (z === 'village' || z === 'oasis') return 0.5;
    return 0;
  }

  // ---------- الموارد ----------
  harvest(id, data) {
    const p = this.players.get(id);
    if (!p || p.dead) return { ok: false, error: 'لا يمكنك ذلك الآن' };
    const now = Date.now();
    if (now - p.lastHarvest < 450) return { ok: false, error: 'تمهّل قليلاً' };
    p.lastHarvest = now;
    if (data?.water) {
      const src = waterSourceNear(p.x, p.z);
      if (!src) return { ok: false, error: 'لا يوجد ماء قريب' };
      const cap = p.inv.waterskin ? MAX_WATER_SKIN : MAX_WATER;
      if ((p.inv.water || 0) >= cap) return { ok: false, error: p.inv.waterskin ? 'قربتك ممتلئة' : 'لا تستطيع حمل أكثر — اصنع قربة' };
      const add = Math.min(cap - (p.inv.water || 0), p.inv.waterskin ? 3 : 1);
      p.inv.water = (p.inv.water || 0) + add;
      this.sendInv(p);
      return { ok: true, items: { water: add }, label: src.label };
    }
    const nid = Number(data?.nodeId);
    const node = this.nodes[nid];
    if (!node) return { ok: false, error: 'مورد غير معروف' };
    if (this.depleted.has(nid)) return { ok: false, error: 'نفد هذا المورد، عُد لاحقاً' };
    if (Math.hypot(node.x - p.x, node.z - p.z) > HARVEST_RANGE + node.s) return { ok: false, error: 'اقترب أكثر' };
    const info = NODE_INFO[node.type];
    let amount = 1;
    if (info.item === 'wood' && p.inv.axe) amount = 2;
    if (info.item === 'stone' && p.inv.pickaxe) amount = 2;
    const items = { [info.item]: amount };
    if (node.type === 'palm' && this.rnd() < 0.45) items.dates = 1;
    for (const [k, v] of Object.entries(items)) p.inv[k] = (p.inv[k] || 0) + v;
    const left = this.nodeLeft.get(nid) - 1;
    this.nodeLeft.set(nid, left);
    if (left <= 0) {
      this.depleted.set(nid, now + RESPAWN_MS);
      this.emit(null, 'nodeState', { id: nid, depleted: true });
    }
    this.sendInv(p);
    return { ok: true, items, left: Math.max(0, left), nodeId: nid };
  }

  // ---------- الاستهلاك ----------
  use(id, item) {
    const p = this.players.get(id);
    if (!p || p.dead) return { ok: false, error: 'لا يمكنك ذلك الآن' };
    const now = Date.now();
    if (now - p.lastUse < 250) return { ok: false, error: 'تمهّل' };
    p.lastUse = now;
    if (!(p.inv[item] > 0)) return { ok: false, error: `ليس معك ${ITEMS[item]?.name || 'هذا'}` };
    const s = p.stats;
    let msg = '';
    if (item === 'water') { s.thirst = Math.min(100, s.thirst + 28); s.temp = Math.max(0, s.temp - 4); msg = 'شربت ماءً منعشاً'; }
    else if (item === 'dates') { s.hunger = Math.min(100, s.hunger + 22); s.thirst = Math.max(0, s.thirst - 2); msg = 'أكلت تمراً'; }
    else if (item === 'meat') { s.hunger = Math.min(100, s.hunger + 12); s.health = Math.max(1, s.health - 4); msg = 'لحم نيء… معدتك لم ترتح'; }
    else if (item === 'cooked') { s.hunger = Math.min(100, s.hunger + 38); s.health = Math.min(100, s.health + 6); msg = 'وجبة مشوية لذيذة'; }
    else return { ok: false, error: 'لا يؤكل ولا يُشرب' };
    p.inv[item]--;
    this.sendInv(p);
    this.emit(id, 'stats', this.packStats(p));
    return { ok: true, msg };
  }

  cook(id) {
    const p = this.players.get(id);
    if (!p || p.dead) return { ok: false, error: 'لا يمكنك ذلك الآن' };
    if (!(p.inv.meat > 0)) return { ok: false, error: 'ليس معك لحم' };
    if (!this.nearStructure(p, 'campfire', 3.6)) return { ok: false, error: 'اقترب من موقد نار' };
    p.inv.meat--;
    p.inv.cooked = (p.inv.cooked || 0) + 1;
    this.sendInv(p);
    return { ok: true, items: { cooked: 1 } };
  }

  // ---------- الصناعة والبناء ----------
  craft(id, rid) {
    const p = this.players.get(id);
    if (!p || p.dead) return { ok: false, error: 'لا يمكنك ذلك الآن' };
    const r = RECIPES.find((x) => x.id === rid);
    if (!r) return { ok: false, error: 'وصفة غير معروفة' };
    if (ITEMS[rid].tool && p.inv[rid]) return { ok: false, error: `لديك ${ITEMS[rid].name} مسبقاً` };
    for (const [k, v] of Object.entries(r.cost)) {
      if ((p.inv[k] || 0) < v) return { ok: false, error: `تحتاج ${v} ${ITEMS[k].name}` };
    }
    for (const [k, v] of Object.entries(r.cost)) p.inv[k] -= v;
    p.inv[rid] = (p.inv[rid] || 0) + 1;
    this.sendInv(p);
    return { ok: true, item: rid };
  }

  build(id, type) {
    const p = this.players.get(id);
    if (!p || p.dead) return { ok: false, error: 'لا يمكنك ذلك الآن' };
    if (!ITEMS[type]?.place) return { ok: false, error: 'لا يمكن بناؤه' };
    if (!(p.inv[type] > 0)) return { ok: false, error: `اصنع ${ITEMS[type].name} أولاً` };
    const d = type === 'tent' ? 3.4 : 2.2;
    const x = p.x + Math.sin(p.ry) * d, z = p.z + Math.cos(p.ry) * d;
    const r = type === 'tent' ? 2.2 : 0.8;
    if (Math.abs(x) > LIMIT - 3 || Math.abs(z) > LIMIT - 3) return { ok: false, error: 'بعيد جداً' };
    if (type === 'tent' && caveAt(x, z)) return { ok: false, error: 'لا يتسع الكهف لبيت شعر' };
    const h = groundHeight(x, z);
    if (h < WATER_Y + 0.2) return { ok: false, error: 'لا يمكن البناء على الماء' };
    let hmin = h, hmax = h;
    for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      const hh = groundHeight(x + ox, z + oz);
      hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh);
    }
    if (hmax - hmin > (type === 'tent' ? 1.4 : 0.9)) return { ok: false, error: 'الأرض شديدة الانحدار هنا' };
    for (const c of this.colliders.circles) {
      if (c.node >= 0 && this.depleted.has(c.node)) continue;
      if (Math.hypot(c.x - x, c.z - z) < c.r + r) return { ok: false, error: 'المكان مشغول' };
    }
    for (const b of this.colliders.boxes) {
      if (Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r) return { ok: false, error: 'المكان مشغول' };
    }
    for (const s of this.structures) {
      if (Math.hypot(s.x - x, s.z - z) < r + (s.type === 'tent' ? 2.2 : 0.8) + 0.4) return { ok: false, error: 'قريب جداً من بناء آخر' };
    }
    // حدود: بيت شعر واحد و3 مواقد لكل لاعب
    const mine = this.structures.filter((s) => s.type === type && s.owner === (p.token || p.id));
    const limit = type === 'tent' ? 1 : 3;
    while (mine.length >= limit) this.removeStructure(mine.shift().id);
    if (this.structures.length >= 400) this.removeStructure(this.structures[0].id);
    // بيت الشعر يُفتح باتجاه اللاعب
    const ry = type === 'tent' ? Math.atan2(Math.sin(p.ry + Math.PI), Math.cos(p.ry + Math.PI)) : p.ry;
    const s = { id: this.nextStructId++, type, x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(2), owner: p.token || p.id, ownerName: p.name, t: Date.now() };
    this.structures.push(s);
    p.inv[type]--;
    this.sendInv(p);
    this.emit(null, 'structure', { add: s });
    return { ok: true, structure: s };
  }

  removeStructure(sid) {
    const i = this.structures.findIndex((s) => s.id === sid);
    if (i < 0) return;
    this.structures.splice(i, 1);
    this.emit(null, 'structure', { remove: sid });
  }

  // ---------- القتال ----------
  attack(id, aid) {
    const p = this.players.get(id);
    if (!p || p.dead) return { ok: false, error: 'لا يمكنك ذلك الآن' };
    const now = Date.now();
    if (now - p.lastAttack < 550) return { ok: false, error: '' };
    p.lastAttack = now;
    const a = this.animals[Number(aid)];
    if (!a || !a.alive) return { ok: false, error: 'لا يوجد هدف' };
    const info = ANIMALS[a.type];
    const range = (p.inv.spear ? 3.3 : 2.4) + info.r;
    if (dist(a, p) > range) return { ok: false, error: 'اقترب أكثر' };
    const dmg = p.inv.spear ? 16 : p.inv.axe ? 10 : 5;
    a.hp -= dmg;
    a.target = id;
    if (a.type === 'gazelle') a.fleeUntil = now + 6000;
    if (a.hp <= 0) {
      a.alive = false;
      a.respawnAt = now + (45 + this.rnd() * 30) * 1000;
      const items = { ...info.drops };
      for (const [k, v] of Object.entries(items)) p.inv[k] = (p.inv[k] || 0) + v;
      this.sendInv(p);
      this.emit(null, 'animalDied', { id: a.id, by: p.name, type: a.type });
      return { ok: true, killed: true, items, name: info.name };
    }
    return { ok: true, hit: dmg, hp: a.hp / info.hp, name: info.name };
  }

  respawn(id) {
    const p = this.players.get(id);
    if (!p || !p.dead) return { ok: false };
    const tent = this.structures.find((s) => s.type === 'tent' && s.owner === (p.token || p.id));
    if (tent) {
      // داخل بيت الشعر قرب مدخله
      p.x = tent.x + Math.sin(tent.ry) * 0.6; p.z = tent.z + Math.cos(tent.ry) * 0.6;
    } else {
      p.x = SPAWN.x + (this.rnd() - 0.5) * 4; p.z = SPAWN.z + (this.rnd() - 0.5) * 4;
    }
    p.y = groundHeight(p.x, p.z);
    p.stats = { health: 100, hunger: 80, thirst: 80, temp: 50 };
    p.dead = false;
    p.lastMove = Date.now();
    this.emit(id, 'correct', { x: p.x, y: p.y, z: p.z });
    this.emit(id, 'stats', this.packStats(p));
    return { ok: true, atTent: !!tent };
  }

  // ---------- الحيوانات ----------
  animalAllowed(type, x, z, night) {
    if (Math.abs(x) > LIMIT - 6 || Math.abs(z) > LIMIT - 6) return false;
    const h = groundHeight(x, z);
    if (h < WATER_Y + 0.15) return false;
    if (caveAt(x, z)) return false;
    for (const b of this.colliders.boxes) if (Math.abs(x - b.x) < b.hw + 0.6 && Math.abs(z - b.z) < b.hd + 0.6) return false;
    const ds = Math.hypot(x - SPAWN.x, z - SPAWN.z);
    const zn = zoneAt(x, z);
    if (type === 'scorpion') return zn === 'desert' && ds > 18;
    if (type === 'wolf') return z < (night ? -10 : -62) && h < 16 && ds > 22;
    return zn !== 'mountains' && zn !== 'village' && h < 9 && ds > 15;
  }

  spawnAnimal(a) {
    const info = ANIMALS[a.type];
    for (let t = 0; t < 400; t++) {
      let x, z;
      if (a.type === 'scorpion') { x = (this.rnd() - 0.5) * 360; z = -60 + this.rnd() * 240; }
      else if (a.type === 'wolf') { x = (this.rnd() - 0.5) * 340; z = -72 - this.rnd() * 40; }
      else { const ang = this.rnd() * Math.PI * 2, d = 32 + this.rnd() * 45; x = OASIS.x + Math.cos(ang) * d; z = OASIS.z + Math.sin(ang) * d; }
      if (!this.animalAllowed(a.type, x, z, false)) continue;
      if (a.type === 'wolf' && groundHeight(x, z) > 12) continue;
      Object.assign(a, { x, z, ry: this.rnd() * 6.28, hp: info.hp, alive: true, st: 'idle', wait: 1 + this.rnd() * 3, tx: x, tz: z, target: null, lastBite: 0, fleeUntil: 0, anim: 0 });
      return;
    }
  }

  nearestPlayer(a, r) {
    let best = null, bd = r;
    for (const p of this.players.values()) {
      if (p.dead) continue;
      const d = dist(a, p);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  safeFromPredators(p) {
    return !!(this.nearStructure(p, 'campfire', FIRE_FEAR) || this.nearStructure(p, 'tent', TENT_SHELTER) || caveAt(p.x, p.z));
  }

  moveAnimal(a, dx, dz, speed, dt, night) {
    const len = Math.hypot(dx, dz);
    if (len < 1e-3) return false;
    const step = Math.min(len, speed * dt);
    const nx = a.x + (dx / len) * step, nz = a.z + (dz / len) * step;
    const h0 = groundHeight(a.x, a.z), h1 = groundHeight(nx, nz);
    // الذئب يُسمح له بالحركة في نطاقه الليلي دائماً حتى يستطيع العودة لموطنه نهاراً
    const leash = a.type === 'wolf' ? true : night;
    if (!this.animalAllowed(a.type, nx, nz, leash) || (h1 - h0) / step > 1.0) return false;
    // الذئاب والعقارب تخاف النار
    if (a.type !== 'gazelle') {
      for (const s of this.structures) {
        if (s.type === 'campfire' && Math.hypot(nx - s.x, nz - s.z) < FIRE_FEAR) return false;
      }
    }
    a.x = nx; a.z = nz;
    const want = Math.atan2(dx, dz);
    let d = want - a.ry;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    a.ry += d * Math.min(1, dt * 8);
    return true;
  }

  tickAnimal(a, dt, now, night) {
    if (!a.alive) {
      if (now >= a.respawnAt) this.spawnAnimal(a);
      return;
    }
    const info = ANIMALS[a.type];
    // حيوان الذئب يعود لموطنه في النهار
    if (a.type === 'wolf' && !night && a.z > -55 && a.st !== 'chase') { a.tx = a.x; a.tz = -80; a.st = 'walk'; }

    if (a.type === 'gazelle') {
      const threat = this.nearestPlayer(a, info.aware);
      if (threat || now < a.fleeUntil) {
        const src = threat || this.players.get(a.target) || a;
        let dx = a.x - src.x, dz = a.z - src.z;
        if (Math.hypot(dx, dz) < 0.1) { dx = Math.cos(a.ry); dz = Math.sin(a.ry); }
        if (!this.moveAnimal(a, dx, dz, info.run, dt, night)) {
          // جرّب جانباً
          if (!this.moveAnimal(a, dz, -dx, info.run, dt, night)) this.moveAnimal(a, -dz, dx, info.run, dt, night);
        }
        a.anim = 2;
        return;
      }
    } else {
      const aggro = night && info.aggroNight ? info.aggroNight : info.aggro;
      let target = a.target ? this.players.get(a.target) : null;
      if (target && (target.dead || dist(a, target) > aggro * 1.7 || this.safeFromPredators(target))) target = null;
      if (!target) {
        const cand = this.nearestPlayer(a, aggro);
        if (cand && !this.safeFromPredators(cand)) target = cand;
      }
      a.target = target ? target.id : null;
      if (target) {
        const d = dist(a, target);
        if (d > info.range) {
          if (!this.moveAnimal(a, target.x - a.x, target.z - a.z, info.run, dt, night)) a.target = null;
          a.anim = 2;
        } else {
          a.anim = 0;
          a.ry = Math.atan2(target.x - a.x, target.z - a.z);
          if (now - a.lastBite > info.cd * 1000) {
            a.lastBite = now;
            target.stats.health -= info.dmg;
            this.emit(target.id, 'hurt', { dmg: info.dmg, src: info.name });
            this.checkDeath(target);
          }
        }
        return;
      }
    }
    // التجول
    if (a.st === 'idle') {
      a.anim = 0;
      a.wait -= dt;
      if (a.wait <= 0) {
        for (let t = 0; t < 6; t++) {
          const ang = this.rnd() * Math.PI * 2, d = 4 + this.rnd() * 14;
          const tx = a.x + Math.cos(ang) * d, tz = a.z + Math.sin(ang) * d;
          if (this.animalAllowed(a.type, tx, tz, night)) { a.tx = tx; a.tz = tz; a.st = 'walk'; break; }
        }
        a.wait = 1 + this.rnd() * 3;
      }
    } else {
      a.anim = 1;
      const dx = a.tx - a.x, dz = a.tz - a.z;
      if (Math.hypot(dx, dz) < 0.5 || !this.moveAnimal(a, dx, dz, info.walk, dt, night)) {
        a.st = 'idle'; a.wait = 1 + this.rnd() * 4;
      }
    }
  }

  // ---------- الطقس ----------
  tickWeather(now) {
    const w = this.weather;
    if (now < w.until) return;
    if (w.state === 'clear') { w.state = 'warning'; w.until = now + 15000; }
    else if (w.state === 'warning') { w.state = 'storm'; w.until = now + (70 + this.rnd() * 30) * 1000; }
    else { w.state = 'clear'; w.until = now + (300 + this.rnd() * 240) * 1000; }
    this.emit(null, 'weather', { state: w.state });
  }

  // للاختبار والتجربة: يبدأ العاصفة فوراً
  forceWeather(state) {
    this.weather.state = state;
    this.weather.until = Date.now() + (state === 'storm' ? 80000 : 300000);
    this.emit(null, 'weather', { state });
  }

  // ---------- البقاء ----------
  envTemp(p, elev) {
    let env = elev > 0 ? 50 + 38 * elev : 50 + 40 * elev;
    const zn = zoneAt(p.x, p.z);
    if (zn === 'oasis') env = 50 + (env - 50) * 0.65;
    if (zn === 'mountains') env -= 6;
    if (caveAt(p.x, p.z)) env = 46;
    if (this.weather.state === 'storm') env += 5;
    if (this.nearStructure(p, 'tent', TENT_SHELTER)) env = 50 + (env - 50) * 0.45;
    const fire = this.nearStructure(p, 'campfire', FIRE_WARM);
    if (fire) {
      const k = 1 - dist(fire, p) / FIRE_WARM;
      env = Math.max(env, env + (62 - env) * Math.min(1, k * 1.6));
    }
    return env;
  }

  checkDeath(p) {
    if (p.dead || p.stats.health > 0) return;
    p.stats.health = 0;
    p.dead = true;
    // يفقد الموارد ويحتفظ بالأدوات
    for (const k of Object.keys(p.inv)) if (!ITEMS[k]?.tool) delete p.inv[k];
    this.sendInv(p);
    this.emit(p.id, 'stats', this.packStats(p));
    this.emit(p.id, 'died', {});
  }

  tickPlayer(p, dt, elev) {
    if (p.dead) return;
    const s = p.stats;
    const env = this.envTemp(p, elev);
    p.env = Math.round(env);
    s.temp += (env - s.temp) * Math.min(1, dt * 0.035);
    const storm = this.weather.state === 'storm' ? 1 - this.shelter(p) : 0;
    const exert = p.a === 2 ? 1.5 : 1;
    const heat = s.temp > 65 ? 1 + (s.temp - 65) / 20 : s.temp < 35 ? 0.7 : 1;
    s.thirst -= (100 / 360) * heat * exert * (1 + storm * 0.4) * dt;
    s.hunger -= (100 / 540) * exert * (s.temp < 30 ? 1.3 : 1) * dt;
    s.thirst = Math.max(0, s.thirst);
    s.hunger = Math.max(0, s.hunger);
    let dh = 0;
    if (s.thirst <= 0) dh -= 1.4;
    if (s.hunger <= 0) dh -= 0.9;
    if (s.temp > 85) dh -= (s.temp - 85) * 0.12;
    if (s.temp < 15) dh -= (15 - s.temp) * 0.12;
    dh -= storm * 0.35;
    if (s.thirst > 50 && s.hunger > 50 && s.temp > 25 && s.temp < 75 && storm === 0) dh += 0.6;
    s.health = Math.min(100, s.health + dh * dt);
    this.checkDeath(p);
  }

  tick(dt) {
    const now = Date.now();
    for (const [nid, until] of this.depleted) {
      if (now >= until) {
        this.depleted.delete(nid);
        this.nodeLeft.set(nid, NODE_INFO[this.nodes[nid].type].amount);
        this.emit(null, 'nodeState', { id: nid, depleted: false });
      }
    }
    this.tickWeather(now);
    const elev = this.sunElev();
    const night = elev < -0.05;
    for (const a of this.animals) this.tickAnimal(a, dt, now, night);
    for (const p of this.players.values()) this.tickPlayer(p, dt, elev);
    this.statT -= dt;
    if (this.statT <= 0) {
      this.statT = 0.5;
      for (const p of this.players.values()) this.emit(p.id, 'stats', this.packStats(p));
    }
  }

  snapshot() {
    const p = [];
    for (const o of this.players.values()) p.push([o.id, +o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2), +o.ry.toFixed(2), o.a]);
    const n = [];
    for (const a of this.animals) if (a.alive) n.push([a.id, ANIMAL_TYPES.indexOf(a.type), +a.x.toFixed(2), +a.z.toFixed(2), +a.ry.toFixed(2), a.anim]);
    return { t: this.worldTime(), p, n };
  }
}
