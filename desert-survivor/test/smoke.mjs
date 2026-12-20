// اختبار آلي للخادم: الدخول، الحركة، الدردشة، الجمع، الصناعة، البناء، القتال، الحفظ
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { io } from 'socket.io-client';
import { buildNodes } from '../public/js/world-data.js';
import { ANIMAL_TYPES } from '../public/js/sim.js';

const PORT = 3999;
const DATA_FILE = path.join(os.tmpdir(), `ds-test-${process.pid}.json`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let srv;
const fail = (m) => { console.error('✗', m); srv?.kill(); process.exit(1); };
const ok = (m) => console.log('✓', m);
const within = (pr, ms, msg) => new Promise((res) => {
  const t = setTimeout(() => fail(msg), ms);
  pr.then((v) => { clearTimeout(t); res(v); });
});
const startServer = async () => {
  srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: String(PORT), DATA_FILE }, stdio: 'pipe' });
  await new Promise((r) => srv.stdout.on('data', (d) => d.toString().includes('يعمل') && r()));
};
setTimeout(() => fail('انتهت المهلة'), 120000).unref();

await startServer();
const url = `http://localhost:${PORT}`;
const mk = () => new Promise((r) => { const s = io(url, { transports: ['websocket'] }); s.on('connect', () => r(s)); });
const TOKEN_A = 'tokenAAAAAAAAAAAAAAAAAAA';
let a = await mk();
const b = await mk();
const ja = await a.emitWithAck('join', { name: 'أ', color: '#f4f1ea', token: TOKEN_A });
const jb = await b.emitWithAck('join', { name: 'ب', color: '#2f2f35', token: 'tokenBBBBBBBBBBBBBBBBBBB' });
if (!ja.ok || !jb.ok) fail('الدخول');
if (jb.players.length !== 1 || jb.players[0].name !== 'أ') fail('اللاعب الثاني لا يرى الأول');
if (ja.inv.water !== 2 || ja.stats.health !== 100) fail('البداية ' + JSON.stringify(ja.inv));
ok('الدخول ورؤية اللاعبين والحقيبة الأولية');

// تتبع حالة "أ"
let inv = ja.inv, stats = ja.stats, pos = { x: ja.self.x, z: ja.self.z };
const bindA = (s) => {
  s.on('inv', (v) => { inv = v; });
  s.on('stats', (v) => { stats = v; });
};
bindA(a);

// الحركة
let seen = null, animals = [];
b.on('snapshot', (s) => { const p = s.p.find((x) => x[0] === ja.id); if (p) seen = p; animals = s.n; });
pos = { x: pos.x + 1, z: pos.z + 1 };
a.emit('state', { x: pos.x, y: 1, z: pos.z, ry: 1.2, a: 1 });
await wait(300);
if (!seen || Math.abs(seen[1] - pos.x) > 0.01 || seen[5] !== 1) fail('مزامنة الحركة ' + JSON.stringify(seen));
if (animals.length < 30) fail('الحيوانات في اللقطة ' + animals.length);
ok(`مزامنة الحركة وظهور ${animals.length} حيواناً`);

let corrected = false;
a.once('correct', () => { corrected = true; });
a.emit('state', { x: 150, y: 1, z: 150, ry: 0, a: 0 });
await wait(200);
if (!corrected) fail('لم يتم رفض الانتقال المفاجئ');
ok('الحماية من الانتقال المفاجئ');

const got = new Promise((r) => b.once('chat', r));
a.emit('chat', '  <b>مرحبا</b>  ');
const m = await got;
if (m.text !== 'bمرحبا/b' || m.name !== 'أ') fail('الدردشة ' + JSON.stringify(m));
ok('الدردشة');

// المشي خطوة بخطوة (بسرعة مقبولة لدى الخادم)
async function walkTo(x, z, stop = 2.2) {
  for (let i = 0; i < 600; i++) {
    const d = Math.hypot(x - pos.x, z - pos.z);
    if (d <= stop) return;
    const st = Math.min(1, d - stop + 0.01);
    pos = { x: pos.x + (x - pos.x) / d * st, z: pos.z + (z - pos.z) / d * st };
    a.emit('state', { x: pos.x, y: 1, z: pos.z, ry: Math.atan2(x - pos.x, z - pos.z), a: 1 });
    await wait(110);
  }
  fail('لم يصل اللاعب');
}
const nodes = buildNodes();
const nearest = (type, exclude = []) => nodes.filter((n) => n.type === type && !exclude.includes(n.id))
  .sort((p, q) => Math.hypot(p.x - pos.x, p.z - pos.z) - Math.hypot(q.x - pos.x, q.z - pos.z))[0];
async function harvestAll(node) {
  await walkTo(node.x, node.z, 2.5);
  let n = 0;
  for (let i = 0; i < 8; i++) {
    const r = await a.emitWithAck('harvest', { nodeId: node.id });
    if (r.ok) n++; else if (r.error.includes('نفد')) break;
    await wait(470);
  }
  return n;
}

// جمع الحجر والخشب
const rock = nearest('rock');
const nodeEvt = new Promise((r) => b.on('nodeState', (s) => s.id === rock.id && s.depleted && r(s)));
const hits = await harvestAll(rock);
if (hits !== 6) fail('عدد ضربات الصخرة ' + hits);
await within(nodeEvt, 1000, 'لم يصل نفاد المورد للاعب الآخر');
await wait(100);
if (inv.stone !== 6) fail('الحجر في الحقيبة ' + inv.stone);
ok('جمع الحجر ونفاد المورد ومزامنته');

const bad = await a.emitWithAck('craft', 'campfire');
if (bad.ok) fail('صناعة بدون موارد');
const used = [];
while ((inv.wood || 0) < 8) {
  const t = nearest('tree', used); used.push(t.id);
  await harvestAll(t);
  await wait(100);
}
ok(`جمع الخشب (${inv.wood})`);

// الصناعة
let r = await a.emitWithAck('craft', 'pickaxe');
if (!r.ok) fail('صناعة المعول ' + r.error);
r = await a.emitWithAck('craft', 'pickaxe');
if (r.ok) fail('صناعة معول ثانٍ');
r = await a.emitWithAck('craft', 'campfire');
if (r.ok) fail('موقد بحجر غير كافٍ');
// المعول يضاعف الحجر
const rock2 = nearest('rock', [rock.id]);
await walkTo(rock2.x, rock2.z, 2.5);
r = await a.emitWithAck('harvest', { nodeId: rock2.id });
if (!r.ok || r.items.stone !== 2) fail('المعول لم يضاعف الحجر ' + JSON.stringify(r));
await harvestAll(rock2);
await wait(100);
r = await a.emitWithAck('craft', 'campfire');
if (!r.ok) fail('صناعة الموقد ' + r.error + ' ' + JSON.stringify(inv));
await wait(100);
if (inv.campfire !== 1) fail('الموقد في الحقيبة');
ok('الصناعة (معول يضاعف الحجر، موقد نار)');

// البناء على أرض مفتوحة
await walkTo(pos.x + (pos.x > 0 ? -8 : 8), pos.z + 6, 0.5);
const built = new Promise((res) => b.on('structure', (s) => s.add && res(s.add)));
r = await a.emitWithAck('build', 'campfire');
if (!r.ok) fail('البناء ' + r.error);
const sAdd = await within(built, 1000, 'لم يصل البناء للاعب الآخر');
if (sAdd.type !== 'campfire') fail('نوع البناء');
ok('بناء موقد نار ومزامنته');

// الأكل والشرب
await wait(600);
const before = stats.thirst;
r = await a.emitWithAck('use', 'water');
if (!r.ok) fail('الشرب ' + r.error);
await wait(150);
if (!(stats.thirst > before) || inv.water !== 1) fail(`الشرب لم يؤثر ${before} -> ${stats.thirst}`);
r = await a.emitWithAck('use', 'stone');
if (r.ok) fail('أكل الحجر!');
ok('الشرب ورفض استهلاك غير الطعام');

// القتال: نقترب من أقرب عقرب حتى يلدغنا ثم نقتله
const sIdx = ANIMAL_TYPES.indexOf('scorpion');
const findScorpion = () => animals.filter((x) => x[1] === sIdx && Math.hypot(x[2] - sAdd.x, x[3] - sAdd.z) > 15).sort((p, q) => Math.hypot(p[2] - pos.x, p[3] - pos.z) - Math.hypot(q[2] - pos.x, q[3] - pos.z))[0];
let sc = findScorpion();
let hurt = false;
a.on('hurt', () => { hurt = true; });
for (let i = 0; i < 300 && !hurt; i++) {
  sc = animals.find((x) => x[0] === sc[0]) || findScorpion();
  const d = Math.hypot(sc[2] - pos.x, sc[3] - pos.z);
  if (d > 1.2) {
    const st = Math.min(1, d - 1);
    pos = { x: pos.x + (sc[2] - pos.x) / d * st, z: pos.z + (sc[3] - pos.z) / d * st };
    a.emit('state', { x: pos.x, y: 1, z: pos.z, ry: 0, a: 1 });
  }
  await wait(110);
}
if (!hurt) fail('العقرب لم يهاجم ' + JSON.stringify({ sc, pos }));
ok('العقرب يطارد ويلدغ');
let killed = null;
for (let i = 0; i < 30 && !killed; i++) {
  sc = animals.find((x) => x[0] === sc[0]);
  if (sc) { pos = { x: sc[2] + 1, z: sc[3] }; a.emit('state', { x: pos.x, y: 1, z: pos.z, ry: 0, a: 0 }); }
  await wait(120);
  const res = await a.emitWithAck('attack', sc ? sc[0] : -1);
  if (res.killed) killed = res;
  await wait(450);
}
if (!killed) fail('لم يُقتل العقرب');
ok('قتل العقرب');

// الحفظ: نخرج ونعود بنفس الرمز
const savedInv = JSON.stringify(inv);
a.disconnect();
await wait(300);
a = await mk();
const ja2 = await a.emitWithAck('join', { name: 'أ', color: '#f4f1ea', token: TOKEN_A });
if (!ja2.returning || JSON.stringify(ja2.inv) !== savedInv) fail('لم تُحفظ الحقيبة ' + JSON.stringify(ja2.inv) + ' vs ' + savedInv);
if (!ja2.structures.some((s) => s.id === sAdd.id)) fail('المباني لم تبقَ');
ok('حفظ الحقيبة عند العودة بنفس الرمز');

// إعادة تشغيل الخادم: يبقى التقدم والمباني
a.disconnect(); b.disconnect();
await wait(200);
srv.kill('SIGTERM');
await new Promise((res) => srv.on('exit', res));
if (!fs.existsSync(DATA_FILE)) fail('لم يُكتب ملف الحفظ');
await startServer();
a = await mk();
const ja3 = await a.emitWithAck('join', { name: 'أ', color: '#f4f1ea', token: TOKEN_A });
if (JSON.stringify(ja3.inv) !== savedInv || !ja3.structures.some((s) => s.id === sAdd.id)) fail('ضاع التقدم بعد إعادة التشغيل');
ok('بقاء التقدم والمباني بعد إعادة تشغيل الخادم');

a.disconnect();
srv.kill();
fs.rmSync(DATA_FILE, { force: true });
console.log('كل الاختبارات نجحت');
process.exit(0);
