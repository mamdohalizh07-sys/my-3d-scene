// اختبار آلي للخادم: لاعبان، مزامنة الحركة، الدردشة، جمع الموارد
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import { buildNodes } from '../public/js/world-data.js';

const PORT = 3999;
const srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (m) => { console.error('✗', m); srv.kill(); process.exit(1); };
const ok = (m) => console.log('✓', m);

await new Promise((r) => srv.stdout.on('data', (d) => d.toString().includes('يعمل') && r()));
const url = `http://localhost:${PORT}`;
const mk = () => new Promise((r) => { const s = io(url, { transports: ['websocket'] }); s.on('connect', () => r(s)); });
const a = await mk(), b = await mk();
const ja = await a.emitWithAck('join', { name: 'أ', color: '#f4f1ea' });
const jb = await b.emitWithAck('join', { name: 'ب', color: '#2f2f35' });
if (!ja.ok || !jb.ok) fail('الدخول');
if (jb.players.length !== 1 || jb.players[0].name !== 'أ') fail('اللاعب الثاني لا يرى الأول');
ok('الدخول ورؤية اللاعبين');

// الحركة
let seen = null;
b.on('snapshot', (s) => { const p = s.p.find((x) => x[0] === ja.id); if (p) seen = p; });
a.emit('state', { x: ja.self.x + 1, y: 1, z: ja.self.z + 1, ry: 1.2, a: 1 });
await wait(300);
if (!seen || Math.abs(seen[1] - (ja.self.x + 1)) > 0.01 || seen[5] !== 1) fail('مزامنة الحركة ' + JSON.stringify(seen));
ok('مزامنة الحركة');

// منع الانتقال المفاجئ
let corrected = false;
a.once('correct', () => { corrected = true; });
a.emit('state', { x: 150, y: 1, z: 150, ry: 0, a: 0 });
await wait(200);
if (!corrected) fail('لم يتم رفض الانتقال المفاجئ');
ok('الحماية من الانتقال المفاجئ');

// الدردشة مع تنظيف النص
const got = new Promise((r) => b.once('chat', r));
a.emit('chat', '  <b>مرحبا</b>  ');
const m = await got;
if (m.text !== 'bمرحبا/b' || m.name !== 'أ') fail('الدردشة ' + JSON.stringify(m));
ok('الدردشة');

// جمع الموارد: نقترب من أقرب صخرة خطوة بخطوة
const node = buildNodes().filter((n) => n.type === 'rock').sort((p, q) => Math.hypot(p.x - ja.self.x, p.z - ja.self.z) - Math.hypot(q.x - ja.self.x, q.z - ja.self.z))[0];
let far = await a.emitWithAck('harvest', { nodeId: node.id });
if (far.ok && Math.hypot(node.x - ja.self.x, node.z - ja.self.z) > 6) fail('جمع من بعيد');
let x = ja.self.x + 1, z = ja.self.z + 1;
while (Math.hypot(node.x - x, node.z - z) > 2.5) {
  const d = Math.hypot(node.x - x, node.z - z), st = Math.min(1, d - 2);
  x += (node.x - x) / d * st; z += (node.z - z) / d * st;
  a.emit('state', { x, y: 1, z, ry: 0, a: 1 });
  await wait(110);
}
const nodeEvt = new Promise((r) => b.on('nodeState', (s) => s.id === node.id && s.depleted && r(s)));
let stones = 0;
for (let i = 0; i < 6; i++) {
  const r = await a.emitWithAck('harvest', { nodeId: node.id });
  if (r.ok) stones += r.items.stone || 0;
  await wait(470);
}
if (stones !== 6) fail('عدد الحجارة ' + stones);
await Promise.race([nodeEvt, wait(1000).then(() => fail('لم يصل نفاد المورد للاعب الآخر'))]);
const again = await a.emitWithAck('harvest', { nodeId: node.id });
if (again.ok) fail('جمع من مورد نافد');
ok('جمع الحجر ونفاد المورد ومزامنته');

// الخروج
const left = new Promise((r) => b.once('playerLeft', r));
a.disconnect();
await left;
ok('مغادرة اللاعب');
b.disconnect();
srv.kill();
console.log('كل الاختبارات نجحت');
process.exit(0);
