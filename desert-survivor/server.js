// خادم DESERT SURVIVOR ONLINE
// Express يقدّم ملفات اللعبة، وSocket.IO يزامن اللاعبين والموارد والدردشة.
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import {
  buildNodes, NODE_INFO, RESPAWN_MS, SPAWN, LIMIT, DAY_LENGTH,
  groundHeight, waterSourceNear, mulberry32,
} from './public/js/world-data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const TICK_MS = 100;           // 10 تحديثات في الثانية
const MAX_PLAYERS = 40;
const DEV_TELEPORT = process.env.DEV_TELEPORT === '1'; // للاختبار فقط
const HARVEST_RANGE = 4.2;
const COLORS = ['#f4f1ea', '#e8dcc4', '#d9c3a0', '#c9d6df', '#e3c9c9', '#cfe0c3', '#2f2f35', '#5a4632'];

const app = express();
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.get('/health', (_req, res) => res.json({ ok: true, players: players.size }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 10000,
  pingTimeout: 8000,
});

// ---------- حالة العالم ----------
const nodes = buildNodes();
const nodeLeft = new Map(nodes.map((n) => [n.id, NODE_INFO[n.type].amount]));
const depleted = new Map(); // nodeId -> وقت العودة
const players = new Map();
const rnd = mulberry32(Date.now() & 0xffffffff);
// يبدأ العالم صباحاً (30% من اليوم)
const worldStart = Date.now() - DAY_LENGTH * 1000 * 0.3;
const worldTime = () => ((Date.now() - worldStart) / 1000) % DAY_LENGTH;

const clean = (s, max) => String(s ?? '')
  .replace(/[\u0000-\u001f\u007f<>]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);
const num = (v, lo, hi, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};

function publicPlayer(p) {
  return { id: p.id, name: p.name, color: p.color, x: p.x, y: p.y, z: p.z, ry: p.ry, a: p.a };
}

io.on('connection', (socket) => {
  let me = null;
  let lastChat = 0;
  let lastHarvest = 0;

  socket.on('join', (data, ack) => {
    if (me) return;
    if (players.size >= MAX_PLAYERS) {
      ack?.({ ok: false, error: 'الخادم ممتلئ، حاول لاحقاً' });
      return;
    }
    const name = clean(data?.name, 16) || `مسافر ${Math.floor(rnd() * 900 + 100)}`;
    const color = COLORS.includes(data?.color) ? data.color : COLORS[0];
    const ox = (rnd() - 0.5) * 6, oz = (rnd() - 0.5) * 6;
    me = {
      id: socket.id, name, color,
      x: SPAWN.x + ox, z: SPAWN.z + oz, y: groundHeight(SPAWN.x + ox, SPAWN.z + oz),
      ry: 0, a: 0, lastMove: Date.now(),
    };
    players.set(socket.id, me);
    ack?.({
      ok: true,
      id: socket.id,
      self: publicPlayer(me),
      players: [...players.values()].filter((p) => p !== me).map(publicPlayer),
      depleted: [...depleted.keys()],
      worldTime: worldTime(),
      dayLength: DAY_LENGTH,
    });
    socket.broadcast.emit('playerJoined', publicPlayer(me));
    console.log(`+ ${name} (${players.size} لاعب)`);
  });

  socket.on('state', (s) => {
    if (!me || !s) return;
    const x = num(s.x, -LIMIT, LIMIT, me.x);
    const z = num(s.z, -LIMIT, LIMIT, me.z);
    // منع القفز غير المنطقي (حماية بسيطة من الغش)
    const now = Date.now();
    const dt = Math.max(0.05, (now - me.lastMove) / 1000);
    const dist = Math.hypot(x - me.x, z - me.z);
    if (!DEV_TELEPORT && dist > 14 * dt + 2) {
      socket.emit('correct', { x: me.x, y: me.y, z: me.z });
      return;
    }
    me.x = x; me.z = z;
    me.y = num(s.y, -20, 120, me.y);
    me.ry = num(s.ry, -100, 100, 0);
    me.a = num(s.a, 0, 4, 0) | 0;
    me.lastMove = now;
  });

  socket.on('respawn', () => {
    if (!me) return;
    me.x = SPAWN.x + (rnd() - 0.5) * 4;
    me.z = SPAWN.z + (rnd() - 0.5) * 4;
    me.y = groundHeight(me.x, me.z);
    me.lastMove = Date.now();
    socket.emit('correct', { x: me.x, y: me.y, z: me.z });
  });

  socket.on('harvest', (data, ack) => {
    if (!me || typeof ack !== 'function') return;
    const now = Date.now();
    if (now - lastHarvest < 450) return ack({ ok: false, error: 'تمهّل قليلاً' });
    lastHarvest = now;

    if (data?.water) {
      const src = waterSourceNear(me.x, me.z);
      if (!src) return ack({ ok: false, error: 'لا يوجد ماء قريب' });
      return ack({ ok: true, items: { water: 1 }, label: src.label });
    }
    const id = Number(data?.nodeId);
    const node = nodes[id];
    if (!node) return ack({ ok: false, error: 'مورد غير معروف' });
    if (depleted.has(id)) return ack({ ok: false, error: 'نفد هذا المورد، عُد لاحقاً' });
    if (Math.hypot(node.x - me.x, node.z - me.z) > HARVEST_RANGE + node.s) {
      return ack({ ok: false, error: 'اقترب أكثر' });
    }
    const info = NODE_INFO[node.type];
    const items = { [info.item]: 1 };
    if (node.type === 'palm' && rnd() < 0.45) items.dates = 1;
    const left = nodeLeft.get(id) - 1;
    nodeLeft.set(id, left);
    if (left <= 0) {
      depleted.set(id, now + RESPAWN_MS);
      io.emit('nodeState', { id, depleted: true });
    }
    ack({ ok: true, items, left: Math.max(0, left), nodeId: id });
  });

  socket.on('chat', (text) => {
    if (!me) return;
    const now = Date.now();
    if (now - lastChat < 700) return;
    const msg = clean(text, 120);
    if (!msg) return;
    lastChat = now;
    io.emit('chat', { id: me.id, name: me.name, color: me.color, text: msg, t: now });
  });

  socket.on('disconnect', () => {
    if (!me) return;
    players.delete(socket.id);
    io.emit('playerLeft', { id: socket.id, name: me.name });
    console.log(`- ${me.name} (${players.size} لاعب)`);
  });
});

// بث حالة جميع اللاعبين وإعادة الموارد
setInterval(() => {
  const now = Date.now();
  for (const [id, until] of depleted) {
    if (now >= until) {
      depleted.delete(id);
      nodeLeft.set(id, NODE_INFO[nodes[id].type].amount);
      io.emit('nodeState', { id, depleted: false });
    }
  }
  if (players.size === 0) return;
  const snap = [];
  for (const p of players.values()) snap.push([p.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.ry.toFixed(2), p.a]);
  io.volatile.emit('snapshot', { t: worldTime(), p: snap });
}, TICK_MS);

server.listen(PORT, () => {
  console.log(`DESERT SURVIVOR ONLINE يعمل على http://localhost:${PORT}`);
});
