/* مشاهد الفحص والألغاز. كل دالة ترسم محتوى شاشة الفحص داخل el */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const N = s => `<span class="num">${s}</span>`;
const shake = n => { n.classList.remove('err'); void n.offsetWidth; n.classList.add('err'); };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* مستندات */
const paperHTML = {
  letter: `<div class="paper hand">إلى من يفتح هذه الغرفة بعدي،<br>بدأتُ أكتب عند الثالثة وعشر دقائق.<br>بعد خمسين دقيقة دقّت الساعة، وبعدها بأربع دقائق انطفأ كل شيء.<br>لم يتحرك العقرب منذ ذلك الحين.<br>أعِد إليه وقته.<br><br>مريم</div>`,
  news: `<div class="paper"><h3>اختفاء صحفية في فندق الأفق</h3>الخميس 5 أبريل 1984. دخلت الصحفية مريم الوادي فندق الأفق لتكتب عن نزلائه المختفين، ولم تخرج منه. وقال مدير الفندق عادل النجار: «لا توجد لدينا غرفة تحمل الرقم 404، ولم تنزل عندنا سيدة بهذا الاسم».</div>`,
};

const Views = {
  /* 1 — الكهرباء */
  panel(b) {
    if (!S.solved.power && !S.fuseIn) {
      b.innerHTML = `<h2>لوحة الكهرباء</h2><p class="c">القواطع كلها ميتة. مكان الفيوز الرئيسي فارغ.</p>`;
      if (has('fuse')) {
        const k = el(`<button class="btn" id="putfuse">ركّب الفيوز</button>`); b.append(k);
        k.onclick = () => { S.fuseIn = true; useItem('fuse'); Sound.play('click'); save(); rerender(); };
      } else b.append(el(`<p class="c">لا بد أن الفيوز ما زال في الغرفة.</p>`));
      return;
    }
    if (S.solved.power) {
      b.innerHTML = `<h2>لوحة الكهرباء</h2><p class="c">${S.power ? 'الأنوار تعمل. يمكنك إطفاؤها من القاطع الرئيسي.' : 'الغرفة مظلمة الآن.'}</p><button class="btn" id="main">${S.power ? 'أطفئ الكهرباء' : 'أعد الكهرباء'}</button>`;
      $('#main', b).onclick = () => { setPower(!S.power); closeView(); say(S.power ? 'عاد النور.' : has('uv') ? 'ظلام تام. الآن يصلح المصباح البنفسجي.' : 'ظلام تام.'); };
      return;
    }
    b.innerHTML = `<h2>الحمل المطلوب ${N(LOAD)} واط</h2><p class="c">على الباب ملصق: «بالضبط، لا أكثر ولا أقل. زيادة واط واحد تفصل الغرفة».</p>
      <div class="brk">${BREAKERS.map((w, i) => `<button data-i="${i}" aria-pressed="false" aria-label="قاطع ${w} واط">${w}</button>`).join('')}</div>
      <div class="meter"><span>الحمل الآن</span><span class="num" id="sum">0</span></div><button class="btn" id="go">شغّل الكهرباء</button>`;
    const on = new Set(), sum = () => [...on].reduce((a, i) => a + BREAKERS[i], 0);
    b.querySelectorAll('.brk button').forEach(k => k.onclick = () => {
      const i = +k.dataset.i; on.has(i) ? on.delete(i) : on.add(i); k.classList.toggle('on', on.has(i)); k.setAttribute('aria-pressed', on.has(i)); Sound.play('breaker');
      const s = $('#sum', b); s.textContent = sum(); s.className = 'num ' + (sum() === LOAD ? 'ok' : sum() > LOAD ? 'over' : '');
    });
    $('#go', b).onclick = () => {
      if (sum() === LOAD) { solve('power'); setPower(true); closeView(); say('عاد النور. الغرفة أكبر مما ظننت، وعلى المكتب رسالة.'); }
      else { Sound.play('wrong'); shake($('.brk', b)); say(sum() > LOAD ? 'حمل زائد. انفصل التيار.' : 'الحمل لا يكفي.'); }
    };
  },
  night(b) {
    b.innerHTML = `<h2>طاولة السرير</h2>${paperHTML.news}`;
    if (!S.solved.power && !has('fuse') && !S.fuseIn) {
      const k = el(`<button class="btn" id="takefuse">خذ الفيوز</button>`); b.prepend(k); b.prepend(el(`<p class="c">تحت الجريدة فيوز خزفي سليم.</p>`));
      b.querySelector('h2').after(b.querySelector('p.c'), k);
      k.onclick = () => { addItem('fuse'); rerender(); };
    }
    addEv('news');
  },
  letter(b) { b.innerHTML = paperHTML.letter; addEv('letter'); },
  window(b) {
    b.innerHTML = `<h2>النافذة</h2><p class="c">مدينة تحت المطر. الزجاج لا ينكسر، والمقبض بلا مفصلات، كأن النافذة رُسمت على الجدار.</p><p class="c">تعدّ الطوابق المقابلة: واحد، اثنان، ثلاثة… ثم خمسة.</p>`;
  },

  /* 2 — الساعة */
  clock(b) {
    if (S.solved.clock) { b.innerHTML = `<h2>${N('4:04')}</h2><p class="c">البندول يتحرك من جديد، والعقارب لا تبرح مكانها.</p>`; return; }
    let h = 5, m = 25;
    b.innerHTML = `<h2>أعد للساعة وقتها</h2><div class="dial"></div><div class="two"><div class="step" id="sh"><button aria-label="أنقص الساعة">−</button><div><small>الساعة</small><b class="num"></b></div><button aria-label="زد الساعة">+</button></div><div class="step" id="sm"><button aria-label="أنقص الدقائق">−</button><div><small>الدقيقة</small><b class="num"></b></div><button aria-label="زد الدقائق">+</button></div></div><button class="btn" id="go">اضبط الوقت</button>`;
    const R = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    $('.dial', b).innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="97" fill="#6e4b1d"/><circle r="91" fill="#aeb9d6"/><circle r="55" fill="#a98a5b"/><g fill="#15161c" font-family="Georgia,serif" font-size="15" font-weight="bold" text-anchor="middle">${R.map((t, i) => `<text transform="rotate(${i * 30}) translate(0 -70)">${t}</text>`).join('')}</g><g stroke="#15161c">${Array.from({ length: 60 }, (_, i) => `<path transform="rotate(${i * 6})" d="M0-90V-86" stroke-width="${i % 5 ? 0.8 : 2.4}"/>`).join('')}</g><path id="hh" d="M-4 9L0-48 4 9Z" fill="#111"/><path id="mh" d="M-3 12L0-80 3 12Z" fill="#111"/><circle r="6" fill="#c79a55"/></svg>`;
    const show = () => { $('#sh b', b).textContent = h; $('#sm b', b).textContent = String(m).padStart(2, '0'); $('#hh', b).setAttribute('transform', `rotate(${h * 30 + m / 2})`); $('#mh', b).setAttribute('transform', `rotate(${m * 6})`); };
    const hold = (btn, fn) => { // ضغط مطوّل للتغيير السريع
      let t, held = false; const stop = () => clearTimeout(t);
      btn.addEventListener('pointerdown', () => { held = false; const rep = d => { t = setTimeout(() => { held = true; fn(); rep(70); }, d); }; rep(420); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => btn.addEventListener(e, stop)); btn.onclick = () => { if (!held) fn(); held = false; };
    };
    const bind = (id, f) => { const q = b.querySelectorAll(id + ' button'); [-1, 1].forEach((d, i) => hold(q[i], () => { f(d); Sound.play('ratchet'); show(); })); };
    bind('#sh', d => { h = (h + d + 11) % 12 + 1; }); bind('#sm', d => { m = (m + d + 60) % 60; }); show();
    $('#go', b).onclick = () => {
      if (h === CLOCK.h && m === CLOCK.m) {
        Sound.play('chime'); Sound.tick(true); solve('clock'); addItem('key', true); rerender(); say('دقّت الساعة أربع مرات، وسقط من جوفها مفتاح نحاسي.');
      } else { Sound.play('wrong'); shake($('.dial', b)); say('العقارب ترتد إلى مكانها. ليس هذا الوقت.'); }
    };
  },

  /* 3 — الورقة الممزقة */
  drawer(b) {
    if (!S.drawerOpen) {
      b.innerHTML = `<h2>درج المكتب</h2><p class="c">مقفل. ثقب المفتاح صغير.</p>`;
      if (has('key')) { const k = el(`<button class="btn" id="unlock">افتح بالمفتاح النحاسي</button>`); b.append(k); k.onclick = () => { S.drawerOpen = true; useItem('key'); Sound.play('drawer'); save(); rerender(); }; }
      return;
    }
    const src = pageImage();
    if (S.solved.page) { b.innerHTML = `<h2>الورقة بعد جمعها</h2><img alt="ورقة: غرفتان تحرسان غرفة 403 و405. اجمعهما ثم اقسم على ثمانية فتجد الموجة" src="${src}" style="width:100%;border-radius:2px">`; return; }
    if (!S.tiles) { S.tiles = [4, 0, 7, 2, 8, 1, 3, 6, 5]; save(); }
    let sel = -1;
    b.innerHTML = `<h2>ورقة ممزقة</h2><p class="c">المس قطعتين لتبديل مكانيهما.</p><div class="tiles"></div>`;
    const g = $('.tiles', b);
    const draw = () => {
      g.innerHTML = ''; S.tiles.forEach((v, i) => {
        const k = el(`<button aria-label="قطعة ${v + 1} في الموضع ${i + 1}"></button>`); k.style.backgroundImage = `url(${src})`; k.style.backgroundPosition = `${v % 3 * 50}% ${(v / 3 | 0) * 50}%`; k.dataset.v = v; if (i === sel) k.className = 'sel';
        k.onclick = () => {
          Sound.play('paper'); if (sel < 0) sel = i; else { [S.tiles[sel], S.tiles[i]] = [S.tiles[i], S.tiles[sel]]; sel = -1; save(); }
          draw(); if (S.tiles.every((x, j) => x === j)) { g.classList.add('done'); solve('page'); addEv('page'); setTimeout(rerender, 500); }
        }; g.append(k);
      });
    }; draw();
  },

  /* 4 — المذياع */
  radio(b) {
    let f = S.solved.radio ? FREQ : S.freq || 924, playing = false, alive = true, lockT = 0;
    b.innerHTML = `<h2 class="num" id="fq"></h2><div class="band" role="slider" tabindex="0" aria-label="موجة المذياع" aria-valuemin="880" aria-valuemax="1080"><div class="sc"></div></div><div class="sig"><i></i></div>
      <div class="two"><button class="btn alt" id="dn">− ${N('0.1')}</button><button class="btn alt" id="up">+ ${N('0.1')}</button></div><div class="lamp" aria-hidden="true"></div><p class="c" id="st">اسحب الشريط لتغيير الموجة.</p>`;
    const sc = $('.sc', b), band = $('.band', b), PX = 9;
    let h = ''; for (let i = 880; i <= 1080; i += 2) h += `<i style="left:${(i - 880) * PX}px;${i % 10 ? '' : 'height:30px'}"></i>` + (i % 10 ? '' : `<span style="left:${(i - 880) * PX}px">${i / 10}</span>`); sc.innerHTML = h;
    b.querySelector('.two').style.direction = 'ltr';
    const show = () => {
      sc.style.transform = `translateX(${-(f - 880) * PX}px)`; $('#fq', b).textContent = (f / 10).toFixed(1); band.setAttribute('aria-valuenow', f);
      const near = Math.max(0, 1 - Math.abs(f - FREQ) / 14); $('.sig i', b).style.width = near * 100 + '%'; if (!playing) Sound.radio(true, near);
      clearTimeout(lockT); if (f === FREQ && !playing) lockT = setTimeout(play, 650);
    };
    const set = v => { if (playing) return; const n = Math.max(880, Math.min(1080, Math.round(v))); if (n !== f) { f = n; S.freq = f; show(); } };
    const play = async () => {
      if (!alive) return;
      if (!S.solved.page) { $('#st', b).textContent = 'صوت خافت تحت التشويش، ثم يختفي. لا أعرف بعد عمّ أبحث.'; return; }
      playing = true; Sound.radio(true, 1); const st = $('#st', b), lamp = $('.lamp', b); st.textContent = 'صوت امرأة تتنفس، ثم نقرات…'; Sound.murmur(1); await wait(1500);
      for (const n of PULSES) { for (let i = 0; i < n; i++) { if (!alive) return; Sound.play('pulse'); lamp.classList.add('on'); await wait(190); lamp.classList.remove('on'); await wait(230); } await wait(1050); }
      if (!alive) return; playing = false;
      if (!S.solved.radio) { solve('radio'); addEv('radio'); }
      st.innerHTML = 'أربع دفعات من النقرات. '; const k = el(`<button class="btn" id="again">أعد البث</button>`); st.after(k); k.onclick = () => { k.remove(); play(); };
    };
    let d = null; band.addEventListener('pointerdown', e => { d = { x: e.clientX, f }; band.setPointerCapture(e.pointerId); });
    band.addEventListener('pointermove', e => { if (d) set(d.f - (e.clientX - d.x) / PX); });
    ['pointerup', 'pointercancel'].forEach(t => band.addEventListener(t, () => { d = null; save(); }));
    band.onkeydown = e => { if (e.key === 'ArrowRight') set(f + 1); if (e.key === 'ArrowLeft') set(f - 1); e.stopPropagation(); };
    $('#dn', b).onclick = () => set(f - 1); $('#up', b).onclick = () => set(f + 1); show();
    onClose = () => { alive = false; clearTimeout(lockT); Sound.radio(false); save(); };
  },

  /* 5 — الهاتف */
  phone(b) {
    if (S.solved.phone) {
      b.innerHTML = `<h2>الخط مفتوح</h2><p class="c">«${EVIDENCE.call.b.replace(/[«»]/g, '')}»</p><button class="btn alt" id="re">اسمع المكالمة مجدداً</button>`;
      $('#re', b).onclick = () => Sound.murmur(5); return;
    }
    let num = '', busy = false, alive = true; onClose = () => { alive = false; };
    b.innerHTML = `<div class="disp">${'<i></i>'.repeat(4)}</div><div class="rot"><div class="disc"></div><div class="mid">فندق<br>الأفق</div></div><p class="c" id="st">المس الأرقام لتطلب رقماً داخلياً من أربع خانات.</p>`;
    const disc = $('.disc', b), rot = $('.rot', b);
    for (let i = 0; i < 10; i++) {
      const n = (i + 1) % 10, a = (60 - i * 30) * Math.PI / 180, k = el(`<button aria-label="${n}" data-n="${n}">${n}</button>`);
      k.style.left = 50 + 37 * Math.cos(a) + '%'; k.style.top = 50 - 37 * Math.sin(a) + '%'; rot.append(k);
      k.onclick = async () => {
        if (busy) return; busy = true; num += n; b.querySelectorAll('.disp i')[num.length - 1].textContent = n;
        const turn = 60 + (i + 1) * 28; disc.className = 'disc'; disc.style.transform = `rotate(${turn}deg)`; Sound.play('ratchet'); Sound.play('dial', i + 1); await wait(330); disc.className = 'disc ret'; disc.style.transform = 'none'; await wait(380);
        if (!alive) return; if (num.length < 4) { busy = false; return; }
        const st = $('#st', b);
        if (num === PULSES.join('') && S.solved.radio) {
          st.textContent = 'يرن…'; Sound.play('ring'); await wait(2500); if (!alive) return; st.textContent = 'تُرفع السماعة. تنفّس، ثم همس:'; Sound.murmur(5); await wait(1300); if (!alive) return;
          solve('phone'); addEv('call'); rerender();
        } else { await wait(300); Sound.play('dead'); st.textContent = S.solved.radio ? 'لا أحد. نغمة الخط الميت.' : 'الخط مشوّش. شيء ما في الغرفة يشغله.'; shake($('.disp', b)); await wait(700); num = ''; b.querySelectorAll('.disp i').forEach(x => { x.textContent = ''; }); busy = false; }
      };
    }
  },

  /* 6 — الأقمار */
  moons(b) {
    if (S.solved.moons) {
      b.innerHTML = `<h2>تجويف خلف البدر</h2><p class="c">${has('uv') ? 'التجويف فارغ الآن.' : 'مصباح يدوي، وزجاجه بنفسجي داكن.'}</p>`;
      if (!has('uv')) { const k = el(`<button class="btn" id="takeuv">خذ المصباح</button>`); b.append(k); k.onclick = () => { addItem('uv'); closeView(); say('الضوء البنفسجي لا يُرى والأنوار مضاءة.'); }; }
      return;
    }
    b.innerHTML = `<h2>خمسة أقمار</h2><p class="c">${S.solved.phone ? 'اللوحات تنضغط قليلاً تحت الإصبع.' : 'لوحات قديمة، لكل واحدة قمر مختلف.'}</p><div class="moons">${WALL_MOONS.map(m => `<button data-m="${m}" aria-label="${MOON_NAMES[m]}" style="background-image:url(${asset(m + '.jpg')})"></button>`).join('')}</div>`;
    let seq = [];
    b.querySelectorAll('.moons button').forEach(k => k.onclick = () => {
      if (!S.solved.phone) { Sound.play('tap'); say('مجرد لوحات. لا أعرف ما المطلوب منها بعد.'); return; }
      if (k.classList.contains('on')) return; k.classList.add('on'); Sound.play('click'); seq.push(k.dataset.m);
      if (seq[seq.length - 1] !== MOON_ORDER[seq.length - 1]) { setTimeout(() => { Sound.play('wrong'); shake($('.moons', b)); b.querySelectorAll('.on').forEach(x => x.classList.remove('on')); say('عادت اللوحات كلها إلى مكانها.'); seq = []; }, 250); }
      else if (seq.length === 4) setTimeout(() => { solve('moons'); Sound.play('drawer'); rerender(); }, 450);
    });
  },

  /* 8 — الخزنة */
  safe(b) {
    if (S.solved.safe) {
      const l = S.solved.ledger; b.innerHTML = `<h2>الخزنة مفتوحة</h2><p class="c">رزم نقود، وورقة رسمية، وسجل جلدي قديم.</p><div class="paper"><h3>أمر إداري</h3>تُغلق الغرفة، ويُرفع رقمها من الباب، ويُمحى اسمها من السجل.<br>عادل النجار، مدير الفندق</div><button class="btn" id="lg">${l ? 'راجع سجل النزلاء' : 'افتح سجل النزلاء'}</button>`;
      addEv('order'); $('#lg', b).onclick = () => openView('ledger'); return;
    }
    const v = [0, 0, 0, 0];
    b.innerHTML = `<p class="c">لوحة نحاسية: «ما كُتب في الظلام يُقرأ من آخره»</p><div class="wheels">${v.map((_, i) => `<div><button data-i="${i}" data-d="1" aria-label="زد العجلة ${i + 1}"><svg class="i"><use href="#i-up"/></svg></button><b>0</b><button data-i="${i}" data-d="-1" aria-label="أنقص العجلة ${i + 1}"><svg class="i"><use href="#i-dn"/></svg></button></div>`).join('')}</div><button class="btn" id="go">أدر المقبض</button>`;
    b.querySelectorAll('.wheels button').forEach(k => k.onclick = () => { const i = +k.dataset.i; v[i] = (v[i] + +k.dataset.d + 10) % 10; b.querySelectorAll('.wheels b')[i].textContent = v[i]; Sound.play('ratchet'); });
    $('#go', b).onclick = () => {
      if (!S.solved.glow) { Sound.play('wrong'); shake($('.wheels', b)); say('المقبض لا يتحرك. لم أقرأ بعد ما كُتب في الظلام.'); return; }
      if (v.join('') === SAFE_CODE) { Sound.play('safe'); solve('safe'); Room.openSafe(true); rerender(); }
      else { Sound.play('wrong'); shake($('.wheels', b)); say('تكّة، ثم لا شيء.'); }
    };
  },

  /* 9 — سجل النزلاء */
  ledger(b) {
    if (S.solved.ledger) {
      b.innerHTML = `<h2>الصفحة الأخيرة</h2><div class="paper hand">الباب يسأل عن أربعة أرقام:<br>الدقيقة التي توقفت عندها الساعة،<br>ثم آخر رقم طلبته في الهاتف،<br>ثم أول رقم فتح الخزنة،<br>ثم عدد الأقمار التي أيقظتها.</div><p class="c">نزيلة الغرفة ${N(404)}: مريم الوادي.</p>`; return;
    }
    S.names = S.names || {}; let room = ROOMS.find(r => !S.names[r]) || 401;
    b.innerHTML = `<h2>من كان في الغرفة ${N(404)}؟</h2><div class="paper"><h3>ملاحظات خدمة الغرف</h3><ul>${LEDGER_CLUES.map(c => `<li>${c}</li>`).join('')}</ul><div class="ltab" style="margin-top:14px"></div></div><div class="names"></div><button class="btn" id="go">ثبّت الأسماء</button>`;
    const draw = () => {
      const t = $('.ltab', b), n = $('.names', b); t.innerHTML = n.innerHTML = '';
      ROOMS.forEach(r => { const k = el(`<button class="${r === room ? 'sel' : ''}" data-r="${r}"><b class="num">${r}</b><span>${S.names[r] || (r === 404 ? '▒▒▒▒▒' : '…')}</span></button>`); k.onclick = () => { if (r === room && S.names[r]) delete S.names[r]; room = r; Sound.play('tap'); draw(); }; t.append(k); });
      GUESTS.forEach(g => { const used = Object.values(S.names).includes(g), k = el(`<button class="${used ? 'used' : ''}" data-g="${g}">${g}</button>`); k.onclick = () => { for (const r in S.names) if (S.names[r] === g) delete S.names[r]; S.names[room] = g; room = ROOMS.find(r => !S.names[r]) || room; Sound.play('paper'); save(); draw(); }; n.append(k); });
    }; draw();
    $('#go', b).onclick = () => {
      if (ROOMS.every(r => S.names[r] === LEDGER[r])) { solve('ledger'); addEv('ledger'); rerender(); }
      else { Sound.play('wrong'); shake($('.ltab', b)); say(ROOMS.every(r => S.names[r]) ? 'الحبر يسيل ويمحو الأسماء. ملاحظة ما لا تتفق معها.' : 'ما زالت هناك غرف بلا أسماء.'); }
    };
  },

  /* 10 — قفل الباب */
  keypad(b) {
    if (S.solved.door) { b.innerHTML = `<h2>القفل مفتوح</h2><button class="btn" id="d">اذهب إلى الباب</button>`; $('#d', b).onclick = () => { closeView(); doorChoice(); }; return; }
    if (!S.solved.ledger) { b.innerHTML = `<h2>قفل الباب</h2><div class="disp"><i>-</i><i>-</i><i>-</i><i>-</i></div><p class="c">الشاشة تكتب: «اسم النزيل غير موجود في السجل».</p><p class="c">الأزرار لا تستجيب.</p>`; return; }
    let c = '';
    b.innerHTML = `<div class="disp">${'<i></i>'.repeat(4)}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'OK'].map(k => `<button data-k="${k}" aria-label="${k === 'C' ? 'امسح' : k === 'OK' ? 'افتح' : k}">${k}</button>`).join('')}</div>`;
    const show = () => b.querySelectorAll('.disp i').forEach((x, i) => { x.textContent = c[i] || ''; });
    b.querySelectorAll('.pad button').forEach(k => k.onclick = () => {
      const q = k.dataset.k; Sound.play('key');
      if (q === 'C') c = ''; else if (q !== 'OK') { if (c.length < 4) c += q; }
      else if (c === DOOR_CODE) { solve('door'); Sound.play('door'); closeView(); doorChoice(); return; }
      else { Sound.play('wrong'); shake($('.disp', b)); say('رمز خاطئ.'); c = ''; }
      show();
    });
  },
  door(b) {
    b.innerHTML = `<h2>الباب مغلق</h2><p class="c">${S.power ? 'المقبض لا يدور. بجانبه قفل بأربعة أرقام.' : 'المقبض لا يدور. فوقه ضوء أحمر، وعلى يمينه لوحة كهرباء.'}</p><p class="c">من العين السحرية ترى الممر: باب 403، ثم باب 405.</p>`;
  },

  /* أدلة مخفية */
  mirror(b) {
    b.innerHTML = `<h2>${S.ev.includes('breath') ? 'كلمات في البخار' : 'المرآة مغطاة بالبخار'}</h2><canvas id="fog" width="640" height="480"></canvas><p class="c">${S.ev.includes('breath') ? '«ما دام أحدٌ يذكر اسمي، فالباب يُفتح»' : 'امسحها بإصبعك.'}</p>`;
    const c = $('#fog', b), x = c.getContext('2d'), done = S.ev.includes('breath'), im = new Image();
    const under = () => { x.globalCompositeOperation = 'destination-over'; x.drawImage(im, 0, 140, im.width, im.width * 0.75, 0, 0, 640, 480); x.globalCompositeOperation = 'source-over'; };
    const fog = () => { const g = x.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#8f979b'); g.addColorStop(1, '#6f787d'); x.fillStyle = g; x.fillRect(0, 0, 640, 480); };
    if (!done) fog();
    const base = document.createElement('canvas'); base.width = 640; base.height = 480; const y = base.getContext('2d');
    im.onload = () => {
      y.filter = 'none'; y.drawImage(im, im.width * 0.2, im.height * 0.3, im.width * 0.6, im.width * 0.45, 0, 0, 640, 480); y.fillStyle = '#0007'; y.fillRect(0, 0, 640, 480);
      y.fillStyle = '#fff'; y.font = '64px Ruqaa'; y.textAlign = 'center'; y.direction = 'rtl'; y.fillText('ما دام أحدٌ يذكر اسمي', 320, 210); y.fillText('فالباب يُفتح', 320, 320); c.style.background = `url(${base.toDataURL('image/jpeg', 0.8)}) center/cover`;
    }; im.src = asset('c_mirror.jpg');
    if (done) return; let dn = false, n = 0;
    const rub = e => { if (!dn) return; const r = c.getBoundingClientRect(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc((e.clientX - r.left) * 640 / r.width, (e.clientY - r.top) * 480 / r.height, 52, 0, 7); x.fill(); if (++n % 12 === 0) { const d = x.getImageData(0, 0, 640, 480).data; let k = 0; for (let i = 3; i < d.length; i += 1600) if (d[i] < 40) k++; if (k / (d.length / 1600) > 0.5) { dn = false; x.clearRect(0, 0, 640, 480); addEv('breath'); $('h2', b).textContent = 'كلمات في البخار'; $('p.c', b).textContent = 'كتبتها يد من الجهة الأخرى للزجاج.'; } } };
    c.onpointerdown = e => { dn = true; c.setPointerCapture(e.pointerId); rub(e); }; c.onpointermove = rub; c.onpointerup = c.onpointercancel = () => { dn = false; };
  },
  tv(b) {
    let ch = S.ch || 9, raf, alive = true; b.innerHTML = `<div class="crt"><canvas width="160" height="120"></canvas><b class="num"></b></div><div class="two"><button class="btn alt" id="p">القناة السابقة</button><button class="btn alt" id="n">القناة التالية</button></div><p class="c" id="st"></p>`;
    const c = $('canvas', b), x = c.getContext('2d'), im = x.createImageData(160, 120), pic = new Image(); pic.src = asset('h_title.jpg'); let t0 = 0;
    const tick = t => {
      if (!alive) return; raf = requestAnimationFrame(tick); if (t - t0 < 60) return; t0 = t;
      if (ch === 4 && pic.complete) { x.filter = 'none'; x.drawImage(pic, 0, pic.height * 0.24, pic.width, pic.width * 0.75, 0, 0, 160, 120); x.fillStyle = '#020403'; x.beginPath(); const s = 8 + Math.sin(t / 900) * 2; x.ellipse(82 + s, 58, 6, 7, 0, 0, 7); x.fill(); x.fillRect(73 + s, 63, 18, 36); const d = x.getImageData(0, 0, 160, 120), q = d.data; for (let i = 0; i < q.length; i += 4) { const g = Math.min(255, (q[i] + q[i + 1] + q[i + 2]) * 0.95 + Math.random() * 38); q[i] = g * 0.75; q[i + 1] = g; q[i + 2] = g * 0.85; } x.putImageData(d, 0, 0); x.fillStyle = '#cfe'; x.font = '9px monospace'; x.fillText('04:04 AM', 8, 112); }
      else { const q = im.data; for (let i = 0; i < q.length; i += 4) { const g = Math.random() * 190; q[i] = q[i + 1] = q[i + 2] = g; q[i + 3] = 255; } x.putImageData(im, 0, 0); }
    }; raf = requestAnimationFrame(tick);
    const show = () => { $('.crt b', b).textContent = String(ch).padStart(2, '0'); S.ch = ch; $('#st', b).textContent = ch === 4 ? 'كاميرا الممر، 4:04 فجراً. رجل يخرج من الغرفة وفي يده لوحة رقمها.' : 'تشويش.'; if (ch === 4) addEv('tape'); };
    const go = d => { ch = (ch + d + 11) % 12 + 1; Sound.play('stat'); show(); }; $('#n', b).onclick = () => go(1); $('#p', b).onclick = () => go(-1); show();
    onClose = () => { alive = false; cancelAnimationFrame(raf); };
  },
  case(b) {
    if (S.ev.includes('tag')) { b.innerHTML = `<h2>حقيبة مريم</h2><p class="c">${EVIDENCE.tag.b}</p>`; return; }
    b.innerHTML = `<h2>حقيبة سفر قديمة</h2><p class="c">قفلان نابضان. يبدو أنهما يُفتحان معاً.</p><div class="latch"><button class="btn alt">القفل الأيمن</button><button class="btn alt">القفل الأيسر</button></div>`;
    const t = [0, 0]; b.querySelectorAll('.latch button').forEach((k, i) => k.onclick = () => { Sound.play('click'); t[i] = Date.now(); if (Math.abs(t[0] - t[1]) < 1300) { Sound.play('drawer'); addEv('tag'); rerender(); } else say('انفتح القفل، ثم عاد وانغلق. جرّب الآخر بسرعة.'); });
  },
  shelf(b) {
    const ys = [1979, 1980, 1981, 1982, 1983, 1984, 1985, 1986, 1987];
    b.innerHTML = `<h2>سجلات الفندق</h2><div class="spines">${ys.map((y, i) => `<button class="${y === 1984 ? 'flip' : ''}" style="height:${[92, 88, 95, 90, 93, 89, 94, 87, 91][i]}%" data-y="${y}" aria-label="مجلد ${y}"><span>${y}</span></button>`).join('')}</div><p class="c" id="st">${S.ev.includes('volume') ? EVIDENCE.volume.b : 'تسعة مجلدات، مجلد لكل سنة.'}</p>`;
    b.querySelectorAll('.spines button').forEach(k => k.onclick = () => { Sound.play('paper'); if (k.dataset.y === '1984') { $('#st', b).textContent = EVIDENCE.volume.b; addEv('volume'); } else $('#st', b).textContent = `${k.dataset.y}: أسماء وتواريخ وتوقيعات. لا شيء غريب.`; });
  },
};

/* صورة كل مشهد */
const PICS = { panel: 'c_panel', night: 'c_night', letter: 'c_letter', clock: 'c_clock', drawer: 'c_drawer', radio: 'c_radio', phone: 'c_phone', moons: () => S.solved.moons ? 'c_niche' : 'c_moons', safe: () => S.solved.safe ? 'c_safeopen' : 'c_safe', ledger: null, keypad: 'c_keypad', door: 'c_door', mirror: null, tv: 'c_tv', case: 'c_case', shelf: 'c_shelf', window: 'c_window' };

let pageURL;
function pageImage() {
  if (pageURL) return pageURL;
  const c = document.createElement('canvas'); c.width = c.height = 720; const x = c.getContext('2d');
  x.fillStyle = '#dccda8'; x.fillRect(0, 0, 720, 720); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(110,80,30,${R() * 0.07})`; x.beginPath(); x.arc(R() * 720, R() * 720, R() * 70, 0, 7); x.fill(); }
  x.strokeStyle = '#7d1414'; x.lineWidth = 5; x.strokeRect(22, 22, 676, 676); x.lineWidth = 1.5; x.strokeRect(34, 34, 652, 652);
  x.fillStyle = '#7d1414'; x.textAlign = 'center'; x.direction = 'rtl'; x.font = '800 44px Kufi'; x.fillText('فندق الأفق', 360, 110);
  x.fillRect(200, 138, 320, 3); x.fillStyle = '#2a1d18'; x.font = '54px Ruqaa';
  ['غرفتان تحرسان غرفة:', '403 و 405', 'اجمعهما، ثم اقسم على ثمانية،', 'فتجد الموجة التي أتكلم عليها.'].forEach((t, i) => x.fillText(t, 360, 230 + i * 100));
  x.font = '60px Ruqaa'; x.fillText('مريم', 190, 640); return pageURL = c.toDataURL('image/jpeg', 0.88);
}
