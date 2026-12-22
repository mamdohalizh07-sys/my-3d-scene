/* ROOM 404 — حالة اللعبة، الحفظ، المؤقت، الواجهة، النهايات */
'use strict';
const SAVE = 'room404.save', META = 'room404.meta';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const asset = n => (window.EMBED && window.EMBED[n]) || 'assets/img/' + n;
const fresh = () => ({ v: 1, left: TOTAL_MS, power: false, solved: {}, items: [], used: [], ev: [], glow: [], hints: {}, hintN: 0, yaw: 0.72, pitch: -0.02, torch: false });
let S = fresh(), meta = Object.assign({ endings: [], vol: 80, muted: false }, store.get(META));
let mode = 'title', view = null, onClose = null, lastTick = 0, lastSave = 0, images = {};

const has = id => S.items.includes(id);
function save() { if (mode === 'title' || mode === 'end') return; S.yaw = Room.cam.yaw; S.pitch = Room.cam.pitch; store.set(SAVE, S); lastSave = Date.now(); }
const cur = () => PUZZLES.find(p => !S.solved[p.id]);

/* ---------- الواجهة ---------- */
let sayT;
function say(t) { const n = $('#say'); $('p', n).textContent = t; n.classList.toggle('up', !!view); n.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => n.classList.remove('on'), 2200 + t.length * 45); }
function fmt(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return String(s / 60 | 0).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function hud() {
  const c = cur(), i = c ? PUZZLES.indexOf(c) + 1 : 10;
  $('#goal').innerHTML = c ? `<b>${N(i + '/10')}</b><span>${c.goal}</span>` : `<span>الباب مفتوح. القرار لك.</span>`;
  $('#evn').textContent = `${S.ev.length}/${EV_TOTAL}`; $('#torch').hidden = !has('uv'); $('#torch').classList.toggle('on', S.torch); $('#torch').setAttribute('aria-pressed', S.torch);
  Room.light.torch = S.power ? (S.torch ? 2 : 0) : (S.torch ? 2 : 1);
  document.querySelectorAll('.spot').forEach(n => n.classList.toggle('done', isDone(n.dataset.id)));
}
function isDone(id) {
  const m = { panel: S.solved.power && !(has('uv') && !S.solved.glow) && S.power, clock: S.solved.clock, letter: S.ev.includes('letter'), drawer: S.solved.page, radio: S.solved.radio, phone: S.solved.phone, moons: S.solved.moons && has('uv'), safe: S.solved.ledger, night: S.ev.includes('news') && (S.fuseIn || has('fuse')), mirror: S.ev.includes('breath'), tv: S.ev.includes('tape'), case: S.ev.includes('tag'), shelf: S.ev.includes('volume'), window: S.seenWin };
  return !!m[id];
}
function tickTimer() { const t = $('#timer'); t.textContent = fmt(S.left); t.classList.toggle('low', S.left < 300000); $('#flash').classList.toggle('on', S.left < 120000 && mode !== 'end'); }

/* ---------- تقدم اللاعب ---------- */
function solve(id) { if (S.solved[id]) return; S.solved[id] = TOTAL_MS - S.left; Sound.play('solve'); save(); hud(); }
function addEv(id) {
  if (S.ev.includes(id)) return; S.ev.push(id); Sound.play('evidence'); save(); hud();
  const b = $('#evb'); b.classList.remove('new'); void b.offsetWidth; b.classList.add('new');
  const host = $('#body>div'); if (view && host) { const old = $('.got', host); if (old) old.remove(); setTimeout(() => { const h2 = $('#body>div'); if (view && h2 && !$('.got', h2)) h2.prepend(el(`<div class="got"><b>دليل جديد ${N(S.ev.length + '/' + EV_TOTAL)}</b><strong>${EVIDENCE[id].t}</strong><span>حُفظ في قائمة الأدلة.</span></div>`)); }, 0); }
}
function addItem(id, quiet) { if (has(id)) return; S.items.push(id); Sound.play('click'); save(); hud(); if (!quiet) say(`أخذت: ${ITEMS[id].t}.`); }
function useItem(id) { if (!S.used.includes(id)) S.used.push(id); }
function setPower(on) { S.power = on; Room.light.target = on ? 1 : 0; Sound.play(on ? 'powerUp' : 'powerDown'); Sound.hum(on); save(); hud(); }

/* ---------- الفحص عن قرب ---------- */
function openView(id) {
  const sp = SPOTS.find(s => s.id === id);
  if (id === 'door' && S.solved.door) { doorChoice(); return; }
  if (sp && !sp.dark && !S.power) { Sound.play('tap'); say(S.solved.power ? 'لا أرى ما يكفي. أحتاج إلى إعادة الكهرباء.' : 'الظلام كثيف هنا. أحتاج إلى الكهرباء أولاً.'); return; }
  closeView(true); $('#say').classList.remove('on'); view = id; mode = 'view'; if (id === 'window') S.seenWin = true; Sound.play('tap');
  const title = sp ? sp.name : 'سجل النزلاء';
  const v = el(`<section id="view" role="dialog" aria-label="${title}"><button class="back"><svg class="i"><use href="#i-bk"/></svg>رجوع</button><div class="vt">${title}</div><div class="pic"></div><div id="body"><div></div></div></section>`);
  $('#game').append(v); $('.back', v).onclick = () => { Sound.play('tap'); if (view === 'ledger') openView('safe'); else closeView(); }; rerender(); $('.back', v).focus({ preventScroll: true });
}
function rerender() {
  const v = $('#view'); if (!v) return; if (onClose) { const f = onClose; onClose = null; f(); }
  let p = PICS[view]; if (typeof p === 'function') p = p();
  v.dataset.v = view; v.classList.toggle('nopic', !p); v.classList.toggle('dim', !S.power); if (p) $('.pic', v).style.backgroundImage = `url(${asset(p + '.jpg')})`;
  const old = $('#body>div'), b = document.createElement('div'); old.replaceWith(b); $('#body').scrollTop = 0; Views[view](b);
}
function closeView(silent) { if (onClose) { const f = onClose; onClose = null; f(); } const v = $('#view'); if (v) v.remove(); view = null; if (!silent) { mode = 'play'; hud(); save(); } }

/* ---------- الأدراج ---------- */
function sheet(title, html) {
  closeSheet(); $('#say').classList.remove('on'); const v = el(`<div class="veil"><div class="sheet" role="dialog" aria-label="${title}"><header><h2>${title}</h2><button class="ib" aria-label="أغلق"><svg class="i"><use href="#i-x"/></svg></button></header></div></div>`);
  const d = document.createElement('div'); d.className = 'stack'; d.innerHTML = html; $('.sheet', v).append(d);
  v.onclick = e => { if (e.target === v) closeSheet(); }; $('header button', v).onclick = closeSheet; document.body.append(v); $('header button', v).focus({ preventScroll: true }); return d;
}
let paused = false;
function closeSheet() { const v = $('.veil'); if (v) v.remove(); if (paused) { paused = false; Sound.resume(); lastTick = performance.now(); } }
function showEvidence() {
  Sound.play('paper'); const it = S.items.filter(i => !S.used.includes(i));
  const row = id => S.ev.includes(id) ? `<details><summary>${EVIDENCE[id].t}</summary><p>${EVIDENCE[id].b}</p></details>` : `<div class="miss">${EVIDENCE[id].x ? 'دليل مخفي' : 'لم يُكتشف بعد'}</div>`;
  const list = [...S.ev, ...Object.keys(EVIDENCE).filter(i => !S.ev.includes(i))];
  sheet('ملف الأدلة', `${it.length ? `<h3>معك الآن</h3><div class="ev">${it.map(i => `<details><summary>${ITEMS[i].t}</summary><p>${ITEMS[i].b}</p></details>`).join('')}</div>` : ''}<h3>الأدلة ${N(S.ev.length + '/' + EV_TOTAL)}</h3><div class="ev">${list.map(row).join('')}</div>`);
}
function showHints() {
  Sound.play('tap'); const p = cur(); if (!p) { sheet('التلميحات', '<p>لا ألغاز باقية. اذهب إلى الباب.</p>'); return; }
  const n = S.hints[p.id] || 0, names = ['اطلب تلميحاً بسيطاً', 'اطلب تلميحاً أوضح', 'اكشف الحل'];
  const d = sheet(`اللغز ${PUZZLES.indexOf(p) + 1}`, `<p>${p.goal}</p>${p.hints.slice(0, n).map(h => `<div class="hint">${h}</div>`).join('')}${n < 3 ? `<button class="btn" id="hb"><span>${names[n]}<small>يخصم ${[`${N(30)} ثانية`, 'دقيقة واحدة', 'دقيقتين'][n]} من الوقت</small></span></button>` : ''}`);
  if (n < 3) $('#hb', d).onclick = () => { S.hints[p.id] = n + 1; S.hintN++; S.left = Math.max(1000, S.left - HINT_COST[n] * 1000); tickTimer(); save(); showHints(); };
}
function showPause() {
  save(); const d = sheet('اللعبة متوقفة', `<p>الوقت المتبقي ${N(fmt(S.left))}. تقدمك محفوظ على هذا الجهاز.</p><div class="row"><span>مستوى الصوت</span><input type="range" id="vol" min="0" max="100" value="${meta.vol}" aria-label="مستوى الصوت"></div><button class="btn" id="c">أكمل اللعب</button><button class="btn alt" id="m">${meta.muted ? 'شغّل الصوت' : 'اكتم الصوت'}</button><button class="btn alt" id="q">احفظ واخرج إلى البداية</button>`);
  paused = true; const ap = () => { Sound.set(meta.vol / 100, meta.muted); store.set(META, meta); };
  $('#vol', d).oninput = e => { meta.vol = +e.target.value; meta.muted = false; $('#m', d).textContent = 'اكتم الصوت'; ap(); Sound.play('tap'); };
  $('#c', d).onclick = closeSheet; $('#m', d).onclick = e => { meta.muted = !meta.muted; e.target.textContent = meta.muted ? 'شغّل الصوت' : 'اكتم الصوت'; ap(); };
  $('#q', d).onclick = () => { closeSheet(); closeView(); showTitle(); };
}

/* ---------- الباب والنهايات ---------- */
function doorChoice() {
  closeView(true); mode = 'choice'; $('#say').classList.remove('on'); Sound.play('ring'); const full = S.ev.length >= EV_TOTAL;
  const c = el(`<section id="choice" class="screen"><div class="bgimg" style="background-image:url(${asset('c_dooropen.jpg')})"></div><h2>الباب مفتوح</h2><p>خلفك يرن الهاتف. وفي يدك سجل ما زال فيه سطر فارغ.</p><div class="stack">
    <button class="btn alt opt" id="e1">اخرج ولا تلتفت<small>الممر أمامك.</small></button><button class="btn alt opt" id="e2">أجب الهاتف<small>ربما تكون مريم.</small></button>
    <button class="btn opt" id="e3" ${full ? '' : 'disabled'}>اكتب اسمها في السجل<small>${full ? 'معك كل الأدلة.' : `تحتاج إلى الأدلة كلها. معك ${N(S.ev.length + '/' + EV_TOTAL)}.`}</small></button>
    ${full ? '' : '<button class="btn alt" id="e0">عد وابحث عن بقية الأدلة</button>'}</div></section>`);
  document.body.append(c); $('#e1').onclick = () => finish('exit'); $('#e2').onclick = () => finish('stay'); $('#e3').onclick = () => finish('truth');
  if (!full) $('#e0').onclick = () => { c.remove(); mode = 'play'; hud(); say('الأدلة الباقية في أشياء لم أفحصها جيداً.'); };
}
function finish(id) {
  document.querySelectorAll('#choice,#end').forEach(n => n.remove()); closeSheet(); closeView(true); mode = 'end'; const e = id === 'lose' ? LOSE : ENDINGS[id];
  store.del(SAVE); if (e.n && !meta.endings.includes(e.n)) meta.endings.push(e.n); store.set(META, meta);
  Sound.tick(false); Sound.hum(false); Sound.play(id === 'lose' ? 'lose' : 'end'); if (id !== 'lose') Sound.play('door');
  const used = TOTAL_MS - S.left, solved = Object.keys(S.solved).length;
  const n = el(`<section id="end" class="screen ${id === 'lose' ? 'lose' : ''}"><div class="bgimg" style="background-image:url(${asset(e.img)})"></div><div class="kind">${e.kind}${e.n ? ` · النهاية ${N(e.n + '/3')}` : ''}</div><h2>${e.t}</h2><div class="txt">${e.b.map(p => `<p>${p}</p>`).join('')}</div>
    <div class="stats"><div><b class="num">${id === 'lose' ? solved + '/10' : fmt(used)}</b><span>${id === 'lose' ? 'ألغاز محلولة' : 'وقت الهروب'}</span></div><div><b class="num">${S.ev.length}/${EV_TOTAL}</b><span>أدلة</span></div><div><b class="num">${S.hintN}</b><span>تلميحات</span></div></div>
    <div class="stack"><button class="btn" id="again">${id === 'lose' ? 'حاول مجدداً' : 'العب من جديد'}</button><button class="btn alt" id="home">عد إلى شاشة البداية</button></div>${foundHTML()}</section>`);
  document.body.append(n); $('#again').onclick = () => { n.remove(); newGame(); }; $('#home').onclick = () => { n.remove(); showTitle(); };
  Room.run(false); $('#game').hidden = true;
}
const foundHTML = () => `<div class="found"><span>النهايات المكتشفة</span>${[1, 2, 3].map(i => `<b class="${meta.endings.includes(i) ? 'on' : ''}">${i}</b>`).join('')}</div>`;

/* ---------- البداية ---------- */
function showTitle() {
  mode = 'title'; Room.run(false); $('#game').hidden = true; $('#title').hidden = false; Sound.tick(false); Sound.hum(false);
  const s = store.get(SAVE), ok = s && s.v === 1 && s.left > 0;
  $('#menu').innerHTML = `${ok ? `<button class="btn" id="cont"><span>أكمل اللعب<small>${N(fmt(s.left))} متبقية، ${N(Object.keys(s.solved).length + '/10')} ألغاز</small></span></button>` : ''}<button class="btn ${ok ? 'alt' : ''}" id="newg">${ok ? 'ابدأ لعبة جديدة' : 'ادخل الغرفة'}</button><button class="btn alt" id="how">كيف تلعب</button>`;
  $('#fnd').innerHTML = foundHTML();
  if (ok) $('#cont').onclick = () => { Sound.unlock(); S = Object.assign(fresh(), s); enter(); };
  $('#newg').onclick = () => {
    Sound.unlock(); if (!ok) { newGame(); return; }
    const d = sheet('تبدأ من جديد؟', '<p>سيُمحى تقدمك المحفوظ في اللعبة الحالية. النهايات المكتشفة تبقى.</p><button class="btn" id="y">امسح التقدم وابدأ</button><button class="btn alt" id="n">احتفظ بتقدمي</button>'); $('#y', d).onclick = () => { closeSheet(); newGame(); }; $('#n', d).onclick = closeSheet;
  };
  $('#how').onclick = () => sheet('كيف تلعب', `<p>أمامك ${N(30)} دقيقة لتحل عشرة ألغاز وتفتح الباب.</p><div class="hint">اسحب بإصبعك لتنظر حولك، وباعد بين إصبعين للتقريب.</div><div class="hint">المس النقاط البيضاء لتفحص الأشياء.</div><div class="hint">كل دليل تجده يُحفظ في ملف الأدلة. أربعة منها مخفية، ومن يجمعها كلها يصل إلى النهاية الثالثة.</div><div class="hint">التلميحات متاحة دائماً، لكنها تخصم من الوقت.</div><div class="hint">سماعات الأذن تزيد التجربة، وكل صوت مهم له علامة مرئية أيضاً.</div>`);
}
async function newGame() {
  S = fresh(); store.del(SAVE); $('#title').hidden = true; mode = 'intro'; Sound.unlock();
  const n = el(`<section id="intro" class="screen"><div class="lines"><p>حجزت الغرفة 403 في فندق الأفق.</p><p>في منتصف الليل أيقظك صوت هاتف لا تذكر أنه كان في غرفتك.</p><p>الباب مغلق من الخارج. والرقم المحفور على المفتاح في يدك: ${N(404)}.</p><p>لا توجد في هذا الفندق غرفة بهذا الرقم.</p></div><button class="btn" id="skip">افتح عينيك</button></section>`);
  document.body.append(n); let gone = false; const go = () => { if (gone) return; gone = true; n.remove(); enter(true); }; $('#skip').onclick = go;
  Sound.play('ring'); for (const p of n.querySelectorAll('p')) { await wait(500); p.classList.add('on'); await wait(1300); }
}
function enter(first) {
  $('#title').hidden = true; $('#game').hidden = false; mode = 'play'; view = null;
  Room.cam.yaw = S.yaw; Room.cam.pitch = S.pitch; Room.cam.fov = 78; Room.light.power = Room.light.target = S.power ? 1 : 0; Room.openSafe(!!S.solved.safe);
  Sound.set(meta.vol / 100, meta.muted); Sound.hum(S.power); Sound.tick(!!S.solved.clock); lastTick = performance.now(); Room.run(true); hud(); tickTimer(); save();
  $('#lookhint').hidden = !first; if (first) say('ظلام. لا يضيء إلا ولاعتي وضوء أحمر فوق الباب.');
}

/* ---------- الحلقة ---------- */
let beatT = 0, glowT = 0;
function frame(dt) {
  if ($('#lookhint') && !$('#lookhint').hidden && Room.moved() > 60) $('#lookhint').hidden = true;
  const n = performance.now(), d = Math.min(1000, n - lastTick); lastTick = n;
  if ((mode === 'play' || mode === 'view' || mode === 'choice') && !paused) {
    S.left -= d; tickTimer(); if (S.left <= 0) { S.left = 0; finish('lose'); return; }
    if (S.left < 120000 && n - beatT > 1000) { beatT = n; Sound.play('beat'); }
    if (Date.now() - lastSave > 4000) save();
  }
  if (mode === 'view') return;
  for (const s of spotEls) {
    const q = Room.project(s.p), on = q && q.x > -30 && q.x < innerWidth + 30 && q.y > 40 && q.y < innerHeight - 90;
    if (s.vis !== !!on) { s.vis = !!on; s.n.style.display = on ? '' : 'none'; }
    if (on) { s.n.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; s.x = q.x; s.y = q.y; const near = q.c > 0.955; if (near !== s.near) { s.near = near; s.n.classList.toggle('near', near); } }
  }
  /* 7 — الكتابة البنفسجية */
  if (S.torch && !S.power && !S.solved.glow && !paused) {
    let hit = -1; GLOW.forEach((g, i) => { if (S.glow.includes(i)) return; const q = Room.project(g.p); if (q && q.c > 0.982) hit = i; });
    glowT = hit < 0 ? 0 : glowT + dt;
    if (glowT > 550) { glowT = 0; S.glow.push(hit); Sound.play('glow'); if (S.glow.length === 4) { solve('glow'); addEv('glow'); say('هذه أربعة أرقام، وتحت كل رقم نقاط. حفظتها في الأدلة.'); } else { say(`رقم مكتوب بحبر لا يُرى. وجدت ${S.glow.length} من 4.`); save(); } }
  }
}
let spotEls = [];
function tap(x, y) {
  if (mode !== 'play') return; let best = null, bd = 46;
  for (const s of spotEls) if (s.vis) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  if (best) openView(best.id);
}

async function load() {
  const cube = []; for (const k of 'neswud') cube.push('lit_' + k, 'dark_' + k); cube.push('open_w');
  const rest = ['h_title', 'c_panel', 'c_night', 'c_letter', 'c_clock', 'c_phone', 'c_radio', 'c_safe', 'c_moons', 'c_door', 'm1', 'm2', 'm3', 'm4', 'm5'];
  let n = 0; const all = cube.length + rest.length + 1, step = () => { n++; $('#load i').style.width = n / all * 100 + '%'; $('#loadt').textContent = `تجهيز الغرفة ${Math.round(n / all * 100)}%`; };
  const get = async (k, must) => {
    for (let a = 0; ; a++) { const i = new Image(); i.src = asset(k + '.jpg'); try { await i.decode(); images[k] = i; step(); return; } catch (e) { if (a >= 2) { if (must) throw new Error('تعذر تحميل ' + k); step(); return; } await wait(600); } }
  };
  await Promise.all([...cube.map(k => get(k, true)), ...rest.map(k => get(k)), Promise.all(['800 20px Kufi', '400 20px Plex', '700 20px Plex', '20px Ruqaa', '20px Elite'].map(f => document.fonts.load(f, 'ا A 4').catch(() => {}))).then(step)]);
}
async function boot() {
  $('#title .bgimg').style.backgroundImage = `url(${asset('h_title.jpg')})`;
  try { await load(); Room.init($('#gl'), images, frame); images = {}; }
  catch (e) {
    console.error(e); $('#loadw').innerHTML = `<p>${e.message === 'webgl' ? 'متصفحك لا يدعم العرض ثلاثي الأبعاد. حدّث النظام أو جرّب Safari.' : 'لم تكتمل ملفات الغرفة. تحقق من الاتصال ثم أعد المحاولة.'}</p><button class="btn" id="rl">أعد التحميل</button>`; $('#rl').onclick = () => location.reload(); return;
  }
  spotEls = SPOTS.map(s => { const n = el(`<button class="spot" data-id="${s.id}" aria-label="${s.name}"><span>${s.name}</span></button>`); $('#spots').append(n); n.addEventListener('click', e => { if (e.detail === 0) openView(s.id); }); return { ...s, n }; });
  Room.input($('#game'), (x, y) => { const t = document.elementFromPoint(x, y); if (t && t.closest('.hud button,#view')) return; tap(x, y); });
  $('#evb').onclick = showEvidence; $('#hib').onclick = showHints; $('#pau').onclick = showPause;
  $('#torch').onclick = () => { S.torch = !S.torch; Sound.play('click'); hud(); save(); if (S.torch && S.power) say('ضوء الغرفة أقوى من البنفسجي. أطفئ الكهرباء من اللوحة.'); };
  document.addEventListener('thunder', () => { if (mode === 'play' && !Room.calm()) Room.light.flash = 0.9; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if ($('.veil')) closeSheet(); else if (view) closeView(); else if (mode === 'play') showPause(); return; }
    if (mode !== 'play') return; const k = { ArrowLeft: ['yaw', -0.12], ArrowRight: ['yaw', 0.12], ArrowUp: ['pitch', 0.1], ArrowDown: ['pitch', -0.1] }[e.key]; if (k) Room.cam[k[0]] += k[1];
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); Sound.suspend(); } else { lastTick = performance.now(); if (!paused) Sound.resume(); } });
  addEventListener('pagehide', save); document.addEventListener('pointerup', () => { if (mode !== 'title') Sound.unlock(); });
  $('#loadw').hidden = true; showTitle();
}
boot();
