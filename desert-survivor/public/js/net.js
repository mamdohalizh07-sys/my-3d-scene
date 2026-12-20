// الشبكة: يتصل بخادم Socket.IO، وإن لم يتوفر خادم يعمل بوضع فردي محلي بنفس الواجهة.
import {
  buildNodes, NODE_INFO, RESPAWN_MS, SPAWN, DAY_LENGTH, groundHeight, waterSourceNear,
} from './world-data.js';

function loadScript(src, timeout = 6000) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    const timer = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, timeout);
    s.src = src;
    s.onload = () => { clearTimeout(timer); resolve(); };
    s.onerror = () => { clearTimeout(timer); s.remove(); reject(new Error('load')); };
    document.head.appendChild(s);
  });
}

// عنوان الخادم: ?server=https://example.com أو نفس الموقع
function serverUrl() {
  const q = new URLSearchParams(location.search).get('server');
  if (q && /^https?:\/\//.test(q)) return q.replace(/\/$/, '');
  return null;
}

class SocketTransport {
  constructor(socket) {
    this.socket = socket;
    this.online = true;
  }
  on(ev, fn) { this.socket.on(ev, fn); }
  emit(ev, data) { this.socket.emit(ev, data); }
  request(ev, data) {
    return new Promise((resolve) => {
      const t = setTimeout(() => resolve({ ok: false, error: 'انقطع الاتصال' }), 5000);
      this.socket.emit(ev, data, (res) => { clearTimeout(t); resolve(res); });
    });
  }
}

// خادم محلي يحاكي قواعد الخادم الحقيقي (للعب الفردي بدون اتصال)
class LocalTransport {
  constructor() {
    this.online = false;
    this.handlers = {};
    this.nodes = buildNodes();
    this.left = new Map(this.nodes.map((n) => [n.id, NODE_INFO[n.type].amount]));
    this.depleted = new Map();
    this.start = Date.now() - DAY_LENGTH * 1000 * 0.3;
    this.me = { x: SPAWN.x, z: SPAWN.z };
    setInterval(() => this.tick(), 500);
  }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  fire(ev, data) { (this.handlers[ev] || []).forEach((f) => f(data)); }
  emit(ev, data) {
    if (ev === 'state' && data) { this.me.x = data.x; this.me.z = data.z; }
    if (ev === 'chat') {
      const text = String(data || '').trim().slice(0, 120);
      if (text) setTimeout(() => this.fire('chat', { id: this.id, name: this.name, color: this.color, text, t: Date.now() }), 30);
    }
  }
  async request(ev, data) {
    if (ev === 'join') {
      this.id = 'local';
      this.name = String(data?.name || 'مسافر').slice(0, 16);
      this.color = data?.color;
      return {
        ok: true, id: this.id,
        self: { id: this.id, name: this.name, color: this.color, x: SPAWN.x, z: SPAWN.z, y: groundHeight(SPAWN.x, SPAWN.z), ry: 0 },
        players: [], depleted: [], worldTime: ((Date.now() - this.start) / 1000) % DAY_LENGTH, dayLength: DAY_LENGTH,
      };
    }
    if (ev === 'harvest') {
      if (data?.water) {
        const src = waterSourceNear(this.me.x, this.me.z);
        return src ? { ok: true, items: { water: 1 }, label: src.label } : { ok: false, error: 'لا يوجد ماء قريب' };
      }
      const n = this.nodes[data?.nodeId];
      if (!n) return { ok: false, error: 'مورد غير معروف' };
      if (this.depleted.has(n.id)) return { ok: false, error: 'نفد هذا المورد، عُد لاحقاً' };
      if (Math.hypot(n.x - this.me.x, n.z - this.me.z) > 4.2 + n.s) return { ok: false, error: 'اقترب أكثر' };
      const items = { [NODE_INFO[n.type].item]: 1 };
      if (n.type === 'palm' && Math.random() < 0.45) items.dates = 1;
      const left = this.left.get(n.id) - 1;
      this.left.set(n.id, left);
      if (left <= 0) {
        this.depleted.set(n.id, Date.now() + RESPAWN_MS);
        this.fire('nodeState', { id: n.id, depleted: true });
      }
      return { ok: true, items, left: Math.max(0, left), nodeId: n.id };
    }
    return { ok: false };
  }
  tick() {
    const now = Date.now();
    for (const [id, until] of this.depleted) {
      if (now >= until) {
        this.depleted.delete(id);
        this.left.set(id, NODE_INFO[this.nodes[id].type].amount);
        this.fire('nodeState', { id, depleted: false });
      }
    }
  }
}

export async function connect(onStatus) {
  const remote = serverUrl();
  const base = remote ? remote + '/' : '';
  const isStaticHost = !remote && (location.protocol === 'file:' || /claudeusercontent|claude\.ai|github\.io/.test(location.hostname));
  if (!isStaticHost) {
    let socket = null;
    try {
      onStatus?.('جارٍ الاتصال بالخادم…');
      await loadScript(base + 'socket.io/socket.io.js');
      socket = window.io(remote || undefined, { transports: ['websocket', 'polling'], reconnection: true });
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('timeout')), 7000);
        socket.once('connect', () => { clearTimeout(t); resolve(); });
        socket.once('connect_error', (e) => { clearTimeout(t); reject(e); });
      });
      return new SocketTransport(socket);
    } catch (e) {
      console.warn('لا يوجد خادم، التحول للوضع الفردي', e);
      socket?.close();
    }
  }
  return new LocalTransport();
}
