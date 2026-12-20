// اختبارات سريعة لقواعد المحاكاة مباشرة (بدون شبكة)
import { Sim } from '../public/js/sim.js';
import { DAY_LENGTH, CAVES, groundHeight } from '../public/js/world-data.js';

const fail = (m) => { console.error('✗', m); process.exit(1); };
const ok = (m) => console.log('✓', m);
const at = (sim, frac) => { sim.worldStart = Date.now() - DAY_LENGTH * 1000 * frac; };
const run = (sim, secs) => { for (let i = 0; i < secs * 10; i++) sim.tick(0.1); };
const freeze = (sim) => { for (const a of sim.animals) { a.alive = false; a.respawnAt = Infinity; } };
const events = [];
const mk = () => { const s = new Sim({ seed: 7, emit: (to, ev, d) => events.push([to, ev, d]) }); freeze(s); s.weather.until = Infinity; return s; };

// الحرارة: ظهيرة الصحراء ترفعها، الليل يخفضها، والنار تدفئ
{
  const s = mk(); at(s, 0.5);
  s.addPlayer('p', { name: 'x' }); const p = s.players.get('p'); p.x = 0; p.z = 60;
  run(s, 120);
  if (!(p.stats.temp > 70)) fail('حرارة الظهيرة ' + p.stats.temp);
  ok(`ظهيرة الصحراء ترفع الحرارة إلى ${p.stats.temp.toFixed(0)}`);
  at(s, 0.0); p.stats.temp = 50; p.stats.thirst = p.stats.hunger = 100;
  run(s, 120);
  const cold = p.stats.temp;
  if (!(cold < 30)) fail('برد الليل ' + cold);
  s.structures.push({ id: 99, type: 'campfire', x: p.x + 2, z: p.z, ry: 0, owner: 'p' });
  run(s, 120);
  if (!(p.stats.temp > 45)) fail('النار لم تدفئ ' + p.stats.temp);
  ok(`الليل يبرّد إلى ${cold.toFixed(0)} والنار تدفئ إلى ${p.stats.temp.toFixed(0)}`);
}

// الذئب لا يقترب من النار ويهاجم بعيداً عنها
{
  const s = mk(); at(s, 0.0);
  s.addPlayer('p', { name: 'x' }); const p = s.players.get('p'); p.x = 0; p.z = -80;
  const w = s.animals.find((a) => a.type === 'wolf');
  Object.assign(w, { alive: true, x: 12, z: -80, hp: 45, st: 'idle', wait: 9, target: null, lastBite: 0, respawnAt: 0 });
  s.structures.push({ id: 1, type: 'campfire', x: 1.5, z: -80, ry: 0, owner: 'p' });
  const h0 = p.stats.health; run(s, 5);
  if (p.stats.health < h0 - 0.01 || Math.hypot(w.x - 1.5, w.z + 80) < 7) fail('الذئب اقترب من النار');
  s.structures = [];
  run(s, 5);
  if (!(p.stats.health < h0 - 5)) fail('الذئب لم يهاجم بعيداً عن النار ' + p.stats.health);
  ok('الذئب يخاف النار ويهاجم من دونها');
}

// الغزال يهرب
{
  const s = mk(); at(s, 0.5);
  s.addPlayer('p', { name: 'x' }); const p = s.players.get('p'); p.x = 140; p.z = 15;
  const g = s.animals.find((a) => a.type === 'gazelle');
  Object.assign(g, { alive: true, x: 145, z: 15, hp: 22, st: 'idle', wait: 9, fleeUntil: 0, respawnAt: 0 });
  run(s, 2);
  if (!(Math.hypot(g.x - p.x, g.z - p.z) > 10)) fail('الغزال لم يهرب');
  ok('الغزال يهرب من اللاعب');
}

// العاصفة تضر المكشوف ولا تضر من في الكهف
{
  const s = mk(); at(s, 0.35); s.forceWeather('storm'); s.weather.until = Infinity;
  s.addPlayer('a', { name: 'a' }); s.addPlayer('b', { name: 'b' });
  const A = s.players.get('a'), B = s.players.get('b');
  A.x = 0; A.z = 60; B.x = CAVES[0].x; B.z = CAVES[0].z0 - 10;
  run(s, 20);
  if (!(A.stats.health < B.stats.health - 3)) fail(`العاصفة: مكشوف ${A.stats.health} كهف ${B.stats.health}`);
  ok(`العاصفة: المكشوف ${A.stats.health.toFixed(0)} والمحتمي بالكهف ${B.stats.health.toFixed(0)}`);
}

// بيت الشعر: البناء ثم العودة إليه بعد الموت
{
  const s = mk(); at(s, 0.35);
  s.addPlayer('p', { name: 'x', token: 'tttttttttttttttttttt' }); const p = s.players.get('p');
  p.x = 10; p.z = 50; p.ry = 0;
  p.inv = { tent: 1, wood: 3, axe: 1 };
  const r = s.build('p', 'tent');
  if (!r.ok) fail('بناء بيت الشعر ' + r.error);
  p.stats.health = 0; s.checkDeath(p);
  if (!p.dead || p.inv.wood || !p.inv.axe) fail('الموت: الموارد/الأدوات ' + JSON.stringify(p.inv));
  const rr = s.respawn('p');
  const d = Math.hypot(p.x - r.structure.x, p.z - r.structure.z);
  if (!rr.atTent || d > 4) fail('العودة لبيت الشعر ' + d);
  if (s.shelter(p) !== 1) fail('بيت الشعر لا يحمي');
  ok('بيت الشعر: بناء، حماية، وعودة إليه بعد الموت مع بقاء الأدوات');
}

// لا بناء على الماء ولا فوق بناء آخر
{
  const s = mk();
  s.addPlayer('p', { name: 'x' }); const p = s.players.get('p');
  p.inv = { campfire: 3 }; p.x = 105; p.z = 15 + 5; p.ry = Math.PI;
  if (s.build('p', 'campfire').ok) fail('بناء على الماء');
  p.x = 5; p.z = 50; p.ry = 0;
  if (!s.build('p', 'campfire').ok) fail('بناء موقد');
  if (s.build('p', 'campfire').ok) fail('بناء فوق بناء');
  ok('رفض البناء على الماء أو فوق بناء آخر');
}
console.log('كل اختبارات المحاكاة نجحت');
