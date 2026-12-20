// واجهة المستخدم العربية: المؤشرات، الحقيبة، الدردشة، الخريطة المصغرة
import { HALF, WORLD_SIZE, zoneAt, groundHeight, WATER_Y, CAVES, buildVillage } from './world-data.js';
import { ITEMS as SIM_ITEMS, RECIPES, MAX_WATER, MAX_WATER_SKIN } from './sim.js';

const $ = (id) => document.getElementById(id);

const ICONS = {
  water: 'drop', wood: 'wood', stone: 'stone', dates: 'food', meat: 'meat', cooked: 'cooked', hide: 'hide',
  axe: 'axe', pickaxe: 'pickaxe', spear: 'spear', waterskin: 'waterskin', campfire: 'campfire', tent: 'tent',
};
export const ITEMS = Object.fromEntries(Object.entries(SIM_ITEMS).map(([k, v]) => [k, { ...v, icon: ICONS[k] }]));
const BASE_SLOTS = ['water', 'wood', 'stone', 'dates'];

export class UI {
  constructor() {
    this.bars = { health: $('stHealth'), hunger: $('stHunger'), thirst: $('stThirst'), temp: $('stTemp') };
    this.toastTimer = 0;
    this.bannerTimer = 0;
    this.chatLog = $('chatLog');
    this.mm = $('minimap').getContext('2d');
    this.mmBg = this.renderMinimapBg();
    this.lastZone = '';
  }

  setStats(s) {
    const tm = this.bars.temp.querySelector('u');
    tm.style.left = Math.max(2, Math.min(98, s.temp)) + '%';
    this.bars.temp.classList.toggle('low', s.temp < 22 || s.temp > 80);
    for (const k of ['health', 'hunger', 'thirst']) {
      const el = this.bars[k];
      const v = Math.max(0, Math.min(100, s[k]));
      el.querySelector('b').style.width = v.toFixed(1) + '%';
      el.classList.toggle('low', v < 25);
    }
  }

  setZone(label) {
    if (label === this.lastZone) return;
    const first = !this.lastZone;
    this.lastZone = label;
    $('zoneName').textContent = label;
    if (first) return;
    const b = $('banner');
    b.textContent = label;
    b.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('show'), 2200);
  }

  setClock(t) {
    const mins = Math.floor(t * 24 * 60);
    const h = Math.floor(mins / 60), m = mins % 60;
    $('timeText').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    let label = 'نهار';
    if (t < 0.22 || t > 0.8) label = 'ليل';
    else if (t < 0.3) label = 'فجر';
    else if (t > 0.72) label = 'غروب';
    else if (t > 0.45 && t < 0.6) label = 'ظهيرة حارّة';
    $('timeLabel').textContent = label;
  }

  setNet(online, count) {
    const el = $('netStatus');
    el.classList.toggle('off', !online);
    el.textContent = online ? `متصل · ${count} لاعب` : 'وضع فردي (بدون خادم)';
  }

  toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  }

  addChat(name, color, text, sys = false) {
    const div = document.createElement('div');
    if (sys) {
      div.className = 'sys';
      div.textContent = text;
    } else {
      const b = document.createElement('b');
      b.style.color = color && color !== '#2f2f35' ? color : '#f2d49b';
      b.textContent = name + ': ';
      div.append(b, document.createTextNode(text));
    }
    this.chatLog.appendChild(div);
    while (this.chatLog.children.length > 6) this.chatLog.firstChild.remove();
    setTimeout(() => { div.style.opacity = '0'; }, 14000);
    setTimeout(() => div.remove(), 15500);
  }

  // actions: { use(item), build(item) }
  renderBag(inv, actions) {
    this.lastInv = inv;
    if (actions) this.actions = actions;
    const grid = $('bagGrid');
    grid.replaceChildren();
    const keys = [...BASE_SLOTS, ...Object.keys(ITEMS).filter((k) => !BASE_SLOTS.includes(k) && inv[k] > 0)];
    for (const k of keys) {
      const info = ITEMS[k];
      const d = document.createElement('div');
      d.className = 'slot' + (info.tool ? ' tool' : '');
      const i = document.createElement('i');
      i.className = 'ic ' + info.icon;
      const b = document.createElement('b');
      if (info.tool) b.textContent = 'أداة';
      else if (k === 'water') b.textContent = `${inv.water || 0}/${inv.waterskin ? MAX_WATER_SKIN : MAX_WATER}`;
      else b.textContent = inv[k] || 0;
      d.append(i, b, document.createTextNode(info.name));
      let act = null;
      if (inv[k] > 0 && (info.food || k === 'water')) act = [k === 'water' ? 'اشرب' : 'كُل', () => this.actions?.use(k)];
      if (inv[k] > 0 && info.place) act = ['ضعه أمامك', () => this.actions?.build(k)];
      if (act) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = act[0];
        btn.onclick = act[1];
        d.appendChild(btn);
      }
      grid.appendChild(d);
    }
    const food = (inv.cooked || 0) + (inv.dates || 0) + (inv.meat || 0);
    $('qWater').textContent = inv.water || 0;
    $('qDates').textContent = food;
    $('drinkBtn').disabled = !(inv.water > 0);
    $('eatBtn').disabled = !(food > 0);
    this.renderCraft(inv);
  }

  renderCraft(inv) {
    const list = $('craftList');
    list.replaceChildren();
    for (const r of RECIPES) {
      const info = ITEMS[r.id];
      const row = document.createElement('div');
      row.className = 'recipe';
      const i = document.createElement('i');
      i.className = 'ic ' + info.icon;
      const mid = document.createElement('div');
      const h = document.createElement('h3');
      h.textContent = info.name + (info.place && inv[r.id] ? ` (معك ${inv[r.id]})` : '');
      const p = document.createElement('p');
      p.textContent = r.desc;
      const cost = document.createElement('div');
      cost.className = 'cost';
      let can = true;
      for (const [k, v] of Object.entries(r.cost)) {
        const have = inv[k] || 0;
        const sp = document.createElement('span');
        sp.textContent = `${ITEMS[k].name} ${Math.min(have, v)}/${v}`;
        if (have < v) { sp.className = 'miss'; can = false; }
        cost.appendChild(sp);
      }
      mid.append(h, p, cost);
      const btn = document.createElement('button');
      btn.type = 'button';
      const owned = info.tool && inv[r.id];
      btn.textContent = owned ? 'لديك' : 'اصنع';
      btn.disabled = !can || !!owned;
      btn.onclick = () => this.actions?.craft(r.id);
      row.append(i, mid, btn);
      list.appendChild(row);
    }
  }

  setWeather(state) {
    const el = $('weather');
    el.hidden = state === 'clear';
    el.textContent = state === 'warning' ? 'عاصفة رملية تقترب!' : 'عاصفة رملية! احتمِ';
  }

  hurt() {
    const h = $('hurt');
    h.classList.add('on');
    clearTimeout(this.hurtT);
    this.hurtT = setTimeout(() => h.classList.remove('on'), 120);
  }

  renderMinimapBg() {
    const S = 220;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const col = { desert: [222, 178, 118], oasis: [126, 150, 72], village: [188, 146, 98], mountains: [120, 82, 58], cave: [60, 45, 35] };
    for (let py = 0; py < S; py++) {
      for (let px = 0; px < S; px++) {
        const x = -HALF + (px / S) * WORLD_SIZE, z = -HALF + (py / S) * WORLD_SIZE;
        const h = groundHeight(x, z);
        let c3 = col[zoneAt(x, z)];
        if (h < WATER_Y) c3 = [60, 150, 190];
        const shade = Math.max(0.6, Math.min(1.25, 0.9 + h * 0.012));
        const i = (py * S + px) * 4;
        img.data[i] = c3[0] * shade; img.data[i + 1] = c3[1] * shade; img.data[i + 2] = c3[2] * shade; img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const toPx = (v) => ((v + HALF) / WORLD_SIZE) * S;
    ctx.fillStyle = '#5b3d27';
    for (const h of buildVillage().houses) {
      ctx.fillRect(toPx(h.x - h.w / 2), toPx(h.z - h.d / 2), (h.w / WORLD_SIZE) * S, (h.d / WORLD_SIZE) * S);
    }
    ctx.fillStyle = '#1b120c';
    for (const cv of CAVES) ctx.fillRect(toPx(cv.x - 2), toPx(cv.z0 - 2), 4, 4);
    return c;
  }

  drawMinimap(self, others, yaw, structs = []) {
    const ctx = this.mm;
    const S = 220;
    const toPx = (v) => ((v + HALF) / WORLD_SIZE) * S;
    ctx.drawImage(this.mmBg, 0, 0);
    for (const s of structs) {
      if (s.type === 'tent') { ctx.fillStyle = s.mine ? '#e0662d' : '#2b1d12'; ctx.fillRect(toPx(s.x) - 4, toPx(s.z) - 4, 8, 8); }
      else { ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(toPx(s.x), toPx(s.z), 2.5, 0, Math.PI * 2); ctx.fill(); }
    }
    for (const o of others) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(toPx(o.x), toPx(o.z), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b1d12';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    const x = toPx(self.x), y = toPx(self.z);
    ctx.save();
    ctx.translate(x, y);
    // اتجاه نظر اللاعب
    ctx.rotate(-yaw + Math.PI);
    ctx.fillStyle = '#e0662d';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}
