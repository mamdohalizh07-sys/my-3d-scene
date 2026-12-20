// خادم DESERT SURVIVOR ONLINE
// Express يقدّم ملفات اللعبة، وSocket.IO ينقل الأحداث، وقواعد اللعبة كلها في public/js/sim.js
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { Sim } from './public/js/sim.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const TICK_MS = 100;
const MAX_PLAYERS = 40;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'world.json');
const COLORS = ['#f4f1ea', '#e8dcc4', '#d9c3a0', '#c9d6df', '#e3c9c9', '#cfe0c3', '#2f2f35', '#5a4632'];

// ---------- الحفظ ----------
function loadData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return {}; }
}
function saveData() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(sim.saveData()));
    fs.renameSync(tmp, DATA_FILE);
  } catch (e) {
    console.error('تعذر الحفظ:', e.message);
  }
}

const app = express();
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.get('/health', (_req, res) => res.json({ ok: true, players: sim.players.size }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, pingInterval: 10000, pingTimeout: 8000 });

const saved = loadData();
const sim = new Sim({
  seed: Date.now() & 0x7fffffff,
  records: saved.records,
  structures: saved.structures,
  emit: (to, ev, data) => (to ? io.to(to).emit(ev, data) : io.emit(ev, data)),
});
sim.allowTeleport = process.env.DEV_TELEPORT === '1'; // للاختبار فقط

const clean = (s, max) => String(s ?? '')
  .replace(/[\u0000-\u001f\u007f<>]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

io.on('connection', (socket) => {
  let joined = false;
  let lastChat = 0;
  const reply = (ack, res) => { if (typeof ack === 'function') ack(res); };

  socket.on('join', (data, ack) => {
    if (joined) return;
    if (sim.players.size >= MAX_PLAYERS) return reply(ack, { ok: false, error: 'الخادم ممتلئ، حاول لاحقاً' });
    const token = /^[A-Za-z0-9_-]{16,40}$/.test(data?.token || '') ? data.token : null;
    // نفس الحساب في نافذة أخرى: نخرج النافذة القديمة
    if (token) {
      for (const p of sim.players.values()) {
        if (p.token === token) io.sockets.sockets.get(p.id)?.disconnect(true);
      }
    }
    const name = clean(data?.name, 16) || `مسافر ${Math.floor(Math.random() * 900 + 100)}`;
    const color = COLORS.includes(data?.color) ? data.color : COLORS[0];
    const res = sim.addPlayer(socket.id, { name, color, token });
    joined = true;
    reply(ack, { ok: true, id: socket.id, ...res });
    socket.broadcast.emit('playerJoined', res.self);
    console.log(`+ ${name} (${sim.players.size} لاعب)`);
  });

  socket.on('state', (s) => sim.setState(socket.id, s));
  socket.on('harvest', (d, ack) => reply(ack, sim.harvest(socket.id, d)));
  socket.on('use', (item, ack) => reply(ack, sim.use(socket.id, String(item))));
  socket.on('cook', (_d, ack) => reply(ack, sim.cook(socket.id)));
  socket.on('craft', (id, ack) => reply(ack, sim.craft(socket.id, String(id))));
  socket.on('build', (type, ack) => reply(ack, sim.build(socket.id, String(type))));
  socket.on('attack', (id, ack) => reply(ack, sim.attack(socket.id, id)));
  socket.on('respawn', (_d, ack) => reply(ack, sim.respawn(socket.id)));

  socket.on('chat', (text) => {
    const p = sim.players.get(socket.id);
    if (!p) return;
    const now = Date.now();
    if (now - lastChat < 700) return;
    const msg = clean(text, 120);
    if (!msg) return;
    lastChat = now;
    io.emit('chat', { id: p.id, name: p.name, color: p.color, text: msg, t: now });
  });

  socket.on('disconnect', () => {
    const p = sim.removePlayer(socket.id);
    if (!p) return;
    io.emit('playerLeft', { id: socket.id, name: p.name });
    console.log(`- ${p.name} (${sim.players.size} لاعب)`);
  });
});

let last = Date.now();
setInterval(() => {
  const now = Date.now();
  sim.tick(Math.min(0.25, (now - last) / 1000));
  last = now;
  if (sim.players.size) io.volatile.emit('snapshot', sim.snapshot());
}, TICK_MS);
setInterval(saveData, 30000);

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { saveData(); process.exit(0); });
}

server.listen(PORT, () => {
  console.log(`DESERT SURVIVOR ONLINE يعمل على http://localhost:${PORT}`);
});
