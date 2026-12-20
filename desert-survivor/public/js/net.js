// الشبكة: يتصل بخادم Socket.IO، وإن لم يتوفر خادم يعمل بوضع فردي محلي بنفس الواجهة.
import { Sim } from './sim.js';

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

// خادم محلي: يشغّل نفس المحاكاة المشتركة داخل المتصفح (للعب الفردي بدون اتصال)
const LOCAL_KEY = 'desert-survivor-world-v2';
class LocalTransport {
  constructor() {
    this.online = false;
    this.handlers = {};
    this.id = 'local';
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(LOCAL_KEY)) || {}; } catch { /* لا يوجد حفظ */ }
    this.sim = new Sim({
      seed: Date.now() & 0x7fffffff,
      records: saved.records,
      structures: saved.structures,
      emit: (to, ev, data) => { if (!to || to === this.id) setTimeout(() => this.fire(ev, data), 0); },
    });
    let last = performance.now();
    setInterval(() => {
      const now = performance.now();
      this.sim.tick(Math.min(0.25, (now - last) / 1000));
      last = now;
      this.fire('snapshot', this.sim.snapshot());
    }, 100);
    const save = () => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.sim.saveData())); } catch { /* تجاهل */ } };
    setInterval(save, 10000);
    addEventListener('pagehide', save);
  }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  fire(ev, data) { (this.handlers[ev] || []).forEach((f) => f(data)); }
  emit(ev, data) {
    if (ev === 'state') this.sim.setState(this.id, data);
    else if (ev === 'chat') {
      const p = this.sim.players.get(this.id);
      const text = String(data || '').trim().slice(0, 120);
      if (p && text) setTimeout(() => this.fire('chat', { id: this.id, name: p.name, color: p.color, text, t: Date.now() }), 30);
    }
  }
  async request(ev, data) {
    const s = this.sim, id = this.id;
    switch (ev) {
      case 'join': return { ok: true, id, ...s.addPlayer(id, { name: String(data?.name || 'مسافر').slice(0, 16), color: data?.color, token: data?.token }) };
      case 'harvest': return s.harvest(id, data);
      case 'use': return s.use(id, data);
      case 'cook': return s.cook(id);
      case 'craft': return s.craft(id, data);
      case 'build': return s.build(id, data);
      case 'attack': return s.attack(id, data);
      case 'respawn': return s.respawn(id);
      default: return { ok: false };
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
