// واجهة المستخدم العربية: المؤشرات، الحقيبة، الدردشة، الخريطة المصغرة
import { HALF, WORLD_SIZE, zoneAt, groundHeight, WATER_Y, CAVES, buildVillage } from './world-data.js';

const $ = (id) => document.getElementById(id);

export const ITEMS = {
  water: { name: 'ماء', icon: 'drop' },
  wood: { name: 'خشب', icon: 'wood' },
  stone: { name: 'حجر', icon: 'stone' },
  dates: { name: 'تمر', icon: 'food' },
};

export class UI {
  constructor() {
    this.bars = { health: $('stHealth'), hunger: $('stHunger'), thirst: $('stThirst') };
    this.toastTimer = 0;
    this.bannerTimer = 0;
    this.chatLog = $('chatLog');
    this.mm = $('minimap').getContext('2d');
    this.mmBg = this.renderMinimapBg();
    this.lastZone = '';
  }

  setStats(s) {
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

  renderBag(inv) {
    const grid = $('bagGrid');
    grid.replaceChildren();
    for (const [k, info] of Object.entries(ITEMS)) {
      const d = document.createElement('div');
      d.className = 'slot';
      const i = document.createElement('i');
      i.className = 'ic ' + info.icon;
      const b = document.createElement('b');
      b.textContent = inv[k] || 0;
      d.append(i, b, document.createTextNode(info.name));
      grid.appendChild(d);
    }
    $('qWater').textContent = inv.water || 0;
    $('qDates').textContent = inv.dates || 0;
    $('drinkBtn').disabled = !(inv.water > 0);
    $('eatBtn').disabled = !(inv.dates > 0);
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

  drawMinimap(self, others, yaw) {
    const ctx = this.mm;
    const S = 220;
    const toPx = (v) => ((v + HALF) / WORLD_SIZE) * S;
    ctx.drawImage(this.mmBg, 0, 0);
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
