/* المصعد — قصة تفاعلية بستايل كرتوني مسطّح (Canvas 2D) */
'use strict';
const Q = new URLSearchParams(location.search);
const EXPORT = Q.has('export');
if (EXPORT) document.body.classList.add('export');
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const W = 1080, H = 1920;
const dcv = document.createElement('canvas'); dcv.width = W; dcv.height = H; const dctx = dcv.getContext('2d');

/* ================= التوقيت (متزامن مع voice.mp3) ================= */
const LINES = [
  [0.00, 1.62, 'الساعة اثنعش بالليل…'],
  [2.33, 5.49, 'راجع لشقتك في الدور التاسع، والعمارة فاضية.'],
  [6.07, 9.57, 'تضغط زر المصعد… والباب ينفتح.'],
  [10.18, 13.35, 'تدخل، وقبل ما يتسكّر الباب… توقفه يد.'],
  [14.03, 17.65, 'يدخل رجّال لابس هودي أسود، والكبوس مغطي وجهه.'],
  [18.22, 20.79, 'ما يضغط أي دور… يوقف وراك بس.'],
  [21.32, 23.19, 'تضغط تسعة، والمصعد يطلع.'],
  [23.83, 27.46, 'الدور الرابع… الخامس… السادس…'],
  [27.97, 30.98, 'وفجأة… الأنوار تطفي، والمصعد يوقف.'],
  [31.52, 33.62, 'تطلّع جوالك… ما فيه شبكة.'],
  [34.16, 36.20, 'تضغط زر الطوارئ… ولا أحد يرد.'],
  [36.79, 39.57, 'وتسمع صوته وراك: لا تضغط شي.'],
  [40.16, 42.77, 'تلتفت… وتشوفه يطلّع شي من جيبه.'],
  [43.29, 44.01, 'مفك براغي.'],
  [44.51, 48.36, 'يقول لك: أنا أعرف أفتح اللوحة… بس لازم تبعد عنها.'],
  [48.95, 52.05, 'وفوقكم… يطلع صوت حديد يطقطق.'],
  [52.44, 54.49, 'والمصعد ينزل شوي… ويوقف.'],
  [55.00, 56.53, 'الرجّال يقرّب منك خطوة…'],
  [57.08, 59.75, 'وما تدري… هو يبي يساعدك، ولا لا.'],
  [60.41, 60.96, ''], // وش بتسوي؟ — يظهر كعنوان
  [61.76, 64.37, ''],
  [64.81, 67.84, ''],
  [68.39, 70.70, ''],
  [70.84, 74.61, ''],
];
const DURATION = 77.0;

const STICKERS = [ // [من, إلى, نص, لون]
  [0.3, 2.1, '١٢:٠٠ ليلًا', 'navy'],
  [2.9, 5.8, 'الدور ٩', 'navy'],
  [4.4, 5.8, 'ما فيه أحد', 'red', 450],
  [14.4, 18.0, 'غريب', 'red'],
  [18.6, 21.0, 'ما ضغط أي دور', 'navy'],
  [28.9, 31.3, 'عالق!', 'red'],
  [32.9, 33.9, 'لا توجد شبكة ✕', 'red'],
  [35.5, 36.5, 'الطوارئ ✕', 'red'],
  [43.35, 44.3, 'مفك', 'navy'],
  [49.8, 52.3, 'صوت فوق', 'red'],
  [53.1, 54.8, 'نزل ٣٠ سم', 'red'],
  [55.1, 56.9, 'قريب منك', 'red'],
];

/* ================= أدوات ================= */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeOut = (k) => { k = clamp(k); return 1 - Math.pow(1 - k, 3); };
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const seg = (t, a, b) => ease((t - a) / (b - a));
function rng(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function fillRR(x, y, w, h, r, c) { rr(x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); }
function circle(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
function ellipse(x, y, rx, ry, c, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
function poly(pts, c) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }
function line(x1, y1, x2, y2, c, w) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); }
function font(sz, wt = 800) { ctx.font = `${wt} ${sz}px Cairo`; }
let CAM = { x: 540, y: 960, z: 1, sx: 0, sy: 0 };
function setCam(x, y, z, sx = 0, sy = 0) { CAM = { x, y, z, sx, sy }; ctx.setTransform(z, 0, 0, z, 540 - x * z + sx, 960 - y * z + sy); }
const toScreen = (x, y) => [540 + (x - CAM.x) * CAM.z + CAM.sx, 960 + (y - CAM.y) * CAM.z + CAM.sy];
const shake = (t, amt, f = 1) => [Math.sin(t * 61 * f) * amt + Math.sin(t * 23) * amt * 0.5, Math.cos(t * 47 * f) * amt];

/* ================= الشخصيات ================= */
const SKIN = '#f0c39b', SKIN_D = '#d9a57c', HAIR = '#2a1c14', SHIRT = '#3d6fa8', SHIRT_D = '#2f5a8c', PANTS = '#25324a';
// البطل: (x,y) = موضع القدمين
function hero(x, y, s, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const face = o.face || 'front', walk = o.walk ?? null;
  const lp = walk === null ? 0 : Math.sin(walk) * 16;
  // ظل
  ellipse(0, 2, 95, 16, 'rgba(0,0,0,.18)');
  // رجول
  fillRR(-44, -140 + Math.max(0, lp) * 0.3, 40, 140 - Math.max(0, lp) * 0.3, 14, PANTS);
  fillRR(4, -140 + Math.max(0, -lp) * 0.3, 40, 140 - Math.max(0, -lp) * 0.3, 14, PANTS);
  ellipse(-24 - lp * 0.6, -4, 30, 13, '#1b1b1f'); ellipse(24 + lp * 0.6, -4, 30, 13, '#1b1b1f');
  // يد ورا الجسم (للجهة الخلفية)
  const arm = o.arm || 0; // 0..1 مدّ اليد اليمين لقدّام/فوق
  // جسم
  fillRR(-82, -345, 164, 225, 46, SHIRT);
  fillRR(-82, -200, 164, 30, 10, SHIRT_D);
  if (face !== 'back') poly([-30, -345, 0, -305, 30, -345], '#f4f4f4');
  // يد يسار (ثابتة)
  ctx.save(); ctx.translate(-80, -320); ctx.rotate(0.12 + (walk === null ? 0 : Math.sin(walk) * 0.25));
  fillRR(-30, 0, 38, 165, 18, SHIRT_D); circle(-11, 172, 21, SKIN); ctx.restore();
  // يد يمين (تقدر تنمد)
  ctx.save(); ctx.translate(80, -320); ctx.rotate(-0.12 - arm * 1.9 - (walk === null ? 0 : Math.sin(walk + 3.1) * 0.25));
  fillRR(-8, 0, 38, 165, 18, SHIRT_D); circle(11, 172, 21, SKIN);
  if (o.phone) { fillRR(-14, 150, 50, 86, 9, '#111'); fillRR(-9, 156, 40, 74, 6, o.phone); }
  ctx.restore();
  // رقبة + راس
  fillRR(-22, -372, 44, 34, 10, SKIN_D);
  const hy = -455;
  circle(0, hy, 86, SKIN);
  if (face === 'back') {
    circle(0, hy - 4, 88, HAIR);
    ellipse(-86, hy + 6, 14, 20, SKIN_D); ellipse(86, hy + 6, 14, 20, SKIN_D);
  } else {
    const dx = face === 'left' ? -26 : face === 'right' ? 26 : 0;
    // شعر
    ctx.beginPath(); ctx.arc(0, hy - 6, 89, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fillStyle = HAIR; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-88, hy - 10); ctx.quadraticCurveTo(-30 + dx, hy - 40, 20 + dx, hy - 52); ctx.quadraticCurveTo(60, hy - 40, 88, hy - 10); ctx.lineTo(88, hy - 50); ctx.lineTo(-88, hy - 50); ctx.closePath(); ctx.fill();
    if (face === 'front') { ellipse(-86, hy + 8, 13, 19, SKIN_D); ellipse(86, hy + 8, 13, 19, SKIN_D); }
    else ellipse(-dx * 3.1, hy + 8, 13, 19, SKIN_D);
    // عيون
    const ey = hy + 4, ex = 30;
    const eyes = o.eyes || 'n';
    const pl = (o.look || 0) * 6;
    for (const sx of face === 'front' ? [-1, 1] : [Math.sign(dx)]) {
      const cx = dx + sx * (face === 'front' ? ex : 20);
      if (eyes === 'wide') { circle(cx, ey, 17, '#fff'); circle(cx + pl, ey + 1, 8, '#1d1d1f'); }
      else if (eyes === 'closed') line(cx - 10, ey, cx + 10, ey, '#1d1d1f', 5);
      else { ellipse(cx + pl * 0.5, ey, 7.5, 9.5, '#1d1d1f'); }
      // حاجب
      const br = eyes === 'wide' ? -12 : 0;
      line(cx - 14, ey - 26 + br, cx + 14, ey - 28 + br + (o.worry ? sx * 6 : 0), HAIR, 6);
    }
    // فم
    const my = hy + 44;
    if (o.mouth === 'o') ellipse(dx, my, 10, 13, '#5a2b22');
    else if (o.mouth === 'flat') line(dx - 14, my, dx + 14, my, '#7a3b2e', 5);
    else { ctx.beginPath(); ctx.arc(dx, my - 10, 16, 0.25 * Math.PI, 0.75 * Math.PI); ctx.strokeStyle = '#7a3b2e'; ctx.lineWidth = 5; ctx.stroke(); }
    // عرق
    if (o.sweat) { const sy = hy - 30 + (o.sweat * 40) % 40; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(dx + 70, sy - 14); ctx.quadraticCurveTo(dx + 82, sy + 6, dx + 70, sy + 10); ctx.quadraticCurveTo(dx + 58, sy + 6, dx + 70, sy - 14); ctx.fillStyle = '#9fd6ff'; ctx.fill(); ctx.globalAlpha = 1; }
  }
  ctx.restore();
}
// الغريب بالهودي الأسود
const HOOD = '#17191f', HOOD_D = '#0f1014', HOOD_L = '#262a33';
function stranger(x, y, s, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const walk = o.walk ?? null; const lp = walk === null ? 0 : Math.sin(walk) * 16;
  ellipse(0, 2, 110, 18, 'rgba(0,0,0,.2)');
  fillRR(-50, -150, 46, 150, 14, '#1c1f26'); fillRR(4, -150, 46, 150, 14, '#1c1f26');
  ellipse(-26 - lp * 0.6, -4, 33, 14, '#0b0b0d'); ellipse(26 + lp * 0.6, -4, 33, 14, '#0b0b0d');
  fillRR(-98, -380, 196, 255, 56, HOOD);
  fillRR(-60, -230, 120, 62, 20, HOOD_D); // جيب
  line(-14, -360, -18, -280, '#3a3f4a', 4); line(14, -360, 18, -280, '#3a3f4a', 4);
  // يد يسار
  ctx.save(); ctx.translate(-94, -350); ctx.rotate(0.1 + (walk === null ? 0 : Math.sin(walk) * 0.25));
  fillRR(-36, 0, 44, 185, 20, HOOD_D); circle(-14, 192, 24, '#0c0d10'); ctx.restore();
  // يد يمين: none | pocket | screw | point | stop
  const hand = o.hand || 'none';
  ctx.save(); ctx.translate(94, -350);
  let rot = -0.1 - (walk === null ? 0 : Math.sin(walk + 3.1) * 0.25);
  if (hand === 'pocket') rot = 0.55; if (hand === 'screw') rot = -1.2 - (o.handK ?? 1) * 0.6; if (hand === 'point') rot = -1.55; if (hand === 'stop') rot = -1.4;
  ctx.rotate(rot); fillRR(-8, 0, 44, 185, 20, HOOD_D); circle(14, 192, 24, '#0c0d10');
  if (hand === 'screw') { ctx.save(); ctx.translate(14, 196); ctx.rotate(-0.4); fillRR(-12, -10, 24, 70, 8, '#e8b923'); fillRR(-5, 56, 10, 90, 3, '#c5cbd3'); poly([-5, 146, 5, 146, 0, 162], '#c5cbd3'); ctx.restore(); }
  ctx.restore();
  // كبوس
  const hy = -470;
  ctx.beginPath(); ctx.moveTo(-108, hy + 120); ctx.quadraticCurveTo(-125, hy - 40, -40, hy - 105); ctx.quadraticCurveTo(0, hy - 125, 40, hy - 105); ctx.quadraticCurveTo(125, hy - 40, 108, hy + 120); ctx.closePath(); ctx.fillStyle = HOOD; ctx.fill();
  ellipse(0, hy + 10, 66, 80, '#050507');
  ctx.beginPath(); ctx.ellipse(0, hy + 10, 66, 80, 0, 0, Math.PI * 2); ctx.strokeStyle = HOOD_L; ctx.lineWidth = 8; ctx.stroke();
  if (o.eyes) { const a = o.eyes; ctx.globalAlpha = a; ellipse(-22, hy + 4, 9, 6, '#fff'); ellipse(22, hy + 4, 9, 6, '#fff'); ctx.globalAlpha = 1; }
  if (o.q) { font(140, 900); ctx.fillStyle = '#ffd34d'; ctx.textAlign = 'center'; ctx.globalAlpha = o.q; ctx.fillText('؟', 120, hy - 120); ctx.globalAlpha = 1; }
  ctx.restore();
}

/* ================= الأماكن ================= */
const STARS = (() => { const r = rng(7), a = []; for (let i = 0; i < 90; i++) a.push([r() * 1080, r() * 900, 1 + r() * 2.6, r() * 6]); return a; })();
const LIT = (() => { const r = rng(21), a = []; for (let f = 0; f < 11; f++) for (let c = 0; c < 4; c++) a.push(r() < 0.12); return a; })();
function exterior(t, hl9 = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, 1500); g.addColorStop(0, '#0a1030'); g.addColorStop(1, '#25305c');
  ctx.fillStyle = g; ctx.fillRect(-600, -600, 2300, 2300);
  for (const [x, y, r, p] of STARS) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + p); circle(x, y, r, '#fff'); } ctx.globalAlpha = 1;
  circle(830, 300, 78, '#f6eed2'); circle(862, 278, 70, '#18224a');
  const gl = ctx.createRadialGradient(800, 310, 60, 800, 310, 260); gl.addColorStop(0, 'rgba(246,238,210,.18)'); gl.addColorStop(1, 'rgba(246,238,210,0)'); ctx.fillStyle = gl; ctx.fillRect(500, 0, 600, 600);
  // عمارات خلفية
  poly([-200, 1500, -200, 900, 120, 900, 120, 1500], '#161d3a'); poly([900, 1500, 900, 820, 1300, 820, 1300, 1500], '#161d3a');
  // العمارة
  fillRR(250, 400, 580, 1100, 10, '#2b3456'); fillRR(250, 400, 580, 26, 6, '#353f66');
  for (let f = 0; f < 11; f++) for (let c = 0; c < 4; c++) {
    const floor = 11 - f; const x = 300 + c * 135, y = 450 + f * 82;
    let col = LIT[f * 4 + c] ? '#f3c96b' : '#1b2240';
    if (floor === 9 && hl9 > 0) col = `rgba(243,201,107,${0.25 + 0.75 * hl9})`;
    fillRR(x, y, 80, 54, 4, col);
  }
  if (hl9 > 0) { ctx.strokeStyle = `rgba(255,214,90,${hl9})`; ctx.lineWidth = 6; ctx.setLineDash([16, 10]); rr(286, 444, 510, 66, 12); ctx.stroke(); ctx.setLineDash([]); }
  // المدخل
  fillRR(460, 1360, 160, 140, 8, '#f3d08a'); fillRR(470, 1370, 66, 130, 4, '#e6b866'); fillRR(544, 1370, 66, 130, 4, '#e6b866');
  fillRR(440, 1340, 200, 22, 6, '#1d2442');
  // أرض
  ctx.fillStyle = '#1a2038'; ctx.fillRect(-600, 1500, 2300, 800);
  ctx.fillStyle = '#262d48'; ctx.fillRect(-600, 1500, 2300, 90);
  for (let i = -4; i < 14; i++) fillRR(i * 160, 1700, 90, 14, 6, '#c9c9c0');
  // عمود إنارة
  fillRR(118, 1080, 16, 430, 6, '#3a4262'); fillRR(100, 1060, 90, 22, 10, '#3a4262'); ellipse(170, 1086, 26, 10, '#ffe7a8');
  const lg = ctx.createRadialGradient(170, 1100, 10, 170, 1300, 380); lg.addColorStop(0, 'rgba(255,224,150,.28)'); lg.addColorStop(1, 'rgba(255,224,150,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(170, 1090); ctx.lineTo(-60, 1590); ctx.lineTo(420, 1590); ctx.closePath(); ctx.fill();
}
function lobby(t, o) {
  // جدار + أرض
  ctx.fillStyle = '#d9d0bf'; ctx.fillRect(-600, -600, 2300, 2100);
  for (let i = -3; i < 10; i++) { ctx.fillStyle = 'rgba(0,0,0,.035)'; ctx.fillRect(i * 160, -600, 80, 2100); }
  ctx.fillStyle = '#8b8377'; ctx.fillRect(-600, 1500, 2300, 900);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(-600, 1560 + i * i * 22, 2300, 4); }
  ctx.fillStyle = '#6e675c'; ctx.fillRect(-600, 1490, 2300, 16);
  // إضاءة سقف
  const lg = ctx.createRadialGradient(540, 300, 40, 540, 500, 900); lg.addColorStop(0, 'rgba(255,250,230,.45)'); lg.addColorStop(1, 'rgba(255,250,230,0)'); ctx.fillStyle = lg; ctx.fillRect(-600, -600, 2300, 2100);
  // لوحة + نبتة
  fillRR(40, 760, 170, 220, 8, '#6b5a45'); fillRR(54, 774, 142, 192, 4, '#9cc3c9'); poly([54, 966, 120, 860, 196, 966], '#5f8f6b');
  fillRR(890, 1360, 110, 140, 14, '#7b4e33'); circle(945, 1300, 70, '#3f7a4c'); circle(905, 1330, 50, '#4b8a58'); circle(985, 1335, 50, '#356a42');
  // داخل الكابينة
  fillRR(340, 690, 400, 810, 0, '#e8d6ad'); fillRR(340, 690, 400, 60, 0, '#fff6dc');
  fillRR(360, 1150, 360, 14, 7, '#a7acb3');
  // من داخل الكابينة (قبل الأبواب)
  if (o.inside) o.inside();
  // الأبواب
  const op = clamp(o.open ?? 0), half = 200 * (1 - op);
  const dg = ctx.createLinearGradient(340, 0, 740, 0); dg.addColorStop(0, '#b4bac2'); dg.addColorStop(0.5, '#d4d9df'); dg.addColorStop(1, '#b4bac2');
  ctx.fillStyle = dg; ctx.fillRect(340, 690, half, 810); ctx.fillRect(740 - half, 690, half, 810);
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(340 + half - 3, 690, 3, 810); ctx.fillRect(740 - half, 690, 3, 810);
  // الإطار
  ctx.fillStyle = '#8e939b'; ctx.fillRect(300, 650, 480, 40); ctx.fillRect(300, 650, 40, 850); ctx.fillRect(740, 650, 40, 850);
  // مؤشر الدور
  fillRR(470, 560, 140, 70, 10, '#111'); font(46, 900); ctx.fillStyle = '#ff4433'; ctx.textAlign = 'center'; ctx.fillText(o.floorTxt || 'G', 540, 612);
  // زر الطلب
  fillRR(848, 1225, 64, 130, 12, '#9aa0a8'); circle(880, 1290, 22, o.btn ? '#ffb02e' : '#d9dde2');
  if (o.btn) { const bg = ctx.createRadialGradient(880, 1290, 10, 880, 1290, 90); bg.addColorStop(0, 'rgba(255,176,46,.6)'); bg.addColorStop(1, 'rgba(255,176,46,0)'); ctx.fillStyle = bg; ctx.fillRect(780, 1190, 210, 210); }
  poly([880, 1277, 868, 1297, 892, 1297], o.btn ? '#fff' : '#7d838b');
}
// داخل المصعد (منظر من الباب)
function cabin(t, o = {}) {
  ctx.fillStyle = '#e9e2d0'; poly([-300, -300, 1380, -300, 900, 300, 180, 300], '#e9e2d0');
  poly([-300, -300, 180, 300, 180, 1500, -300, 2300], '#b7a47c'); poly([1380, -300, 900, 300, 900, 1500, 1380, 2300], '#ad9a73');
  poly([180, 1500, 900, 1500, 1380, 2300, -300, 2300], '#5e554b');
  ctx.fillStyle = '#cdbb93'; ctx.fillRect(180, 300, 720, 1200);
  ctx.fillStyle = 'rgba(0,0,0,.06)'; for (const x of [360, 540, 720]) ctx.fillRect(x - 2, 300, 4, 1200);
  fillRR(195, 1060, 690, 20, 10, '#9aa1aa'); for (const x of [230, 850]) fillRR(x - 6, 1060, 12, 50, 4, '#8a9199');
  // نور السقف
  const on = o.light ?? 1;
  fillRR(380, 130, 320, 90, 14, on > 0.5 ? '#fffbe8' : '#8d8a80');
  if (on > 0.5) { const lg = ctx.createRadialGradient(540, 180, 30, 540, 600, 1100); lg.addColorStop(0, 'rgba(255,250,225,.35)'); lg.addColorStop(1, 'rgba(255,250,225,0)'); ctx.fillStyle = lg; ctx.fillRect(-300, -300, 1700, 2600); }
  // فتحة السقف
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 4; ctx.strokeRect(420, 10, 240, 90);
  // لوحة الأزرار على الجدار اليمين
  poly([930, 640, 1010, 600, 1010, 1180, 930, 1150], '#9ea4ab');
  poly([940, 655, 1000, 625, 1000, 690, 940, 712], '#111');
  font(40, 900); ctx.fillStyle = '#ff4433'; ctx.textAlign = 'center'; ctx.fillText(o.floorTxt ?? '', 970, 690);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const y = 760 + i * 62 - j * 18, x = 950 + j * 34; const lit = o.lit9 && i === 0 && j === 1; circle(x, y, 12, lit ? '#ffb02e' : '#dfe3e7'); }
  circle(966, 1110, 15, '#d8352a');
}
function shaftCeiling(t, k) { // منظر فوق: سقف المصعد والحبال
  ctx.fillStyle = '#121419'; ctx.fillRect(-300, -300, 1700, 2600);
  for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#1a1d24' : '#161920'; ctx.fillRect(-300, i * 240 - 200, 1700, 120); }
  ctx.fillStyle = '#2c3038'; ctx.fillRect(100, -300, 30, 2600); ctx.fillRect(950, -300, 30, 2600);
  for (const x of [470, 520, 560, 610]) { ctx.fillStyle = '#5a5f68'; ctx.fillRect(x, -300, 10, 1580); }
  fillRR(260, 1260, 560, 90, 14, '#3a3f48'); fillRR(420, 1180, 240, 100, 10, '#4a505a');
  fillRR(0, 1330, 1080, 700, 0, '#6b6458');
  ctx.strokeStyle = '#4a443b'; ctx.lineWidth = 8; ctx.strokeRect(380, 1450, 320, 200);
}

/* ================= لقطات قريبة ================= */
function panelClose(t, o = {}) {
  ctx.fillStyle = '#7b8189'; ctx.fillRect(-300, -300, 1700, 2600);
  const pg = ctx.createLinearGradient(300, 0, 780, 0); pg.addColorStop(0, '#a9afb6'); pg.addColorStop(0.5, '#cfd4da'); pg.addColorStop(1, '#a3a9b0');
  rr(290, 240, 500, 1420, 36); ctx.fillStyle = pg; ctx.fill();
  fillRR(360, 300, 360, 150, 18, '#0d0d0f'); font(110, 900); ctx.fillStyle = '#ff4433'; ctx.textAlign = 'center'; ctx.fillText(o.floorTxt ?? 'G', 540, 412);
  const nums = [[9, 8], [7, 6], [5, 4], [3, 2], [1, 'G']];
  nums.forEach((row, i) => row.forEach((n, j) => {
    const x = 450 + j * 180, y = 560 + i * 180; const lit = o.lit === n;
    if (lit) { const g = ctx.createRadialGradient(x, y, 30, x, y, 130); g.addColorStop(0, 'rgba(255,176,46,.7)'); g.addColorStop(1, 'rgba(255,176,46,0)'); ctx.fillStyle = g; ctx.fillRect(x - 140, y - 140, 280, 280); }
    circle(x, y, 66, '#8e949b'); circle(x, y, 58, lit ? '#ffb02e' : '#e6e9ec');
    font(58, 900); ctx.fillStyle = lit ? '#fff' : '#4a4f56'; ctx.fillText(String(n), x, y + 20);
  }));
  // زر الطوارئ
  const ex = 540, ey = 1490; const eLit = o.emerg || 0;
  if (eLit) { const g = ctx.createRadialGradient(ex, ey, 30, ex, ey, 160); g.addColorStop(0, `rgba(255,60,40,${0.6 * eLit})`); g.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = g; ctx.fillRect(ex - 170, ey - 170, 340, 340); }
  circle(ex, ey, 74, '#7d2018'); circle(ex, ey, 64, eLit ? '#ff4a35' : '#d8352a');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(ex, ey - 6, 22, Math.PI, 0); ctx.lineTo(ex + 26, ey + 16); ctx.lineTo(ex - 26, ey + 16); ctx.closePath(); ctx.stroke(); circle(ex, ey + 24, 6, '#fff');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) circle(680 + j * 14 - 60, 1360 + i * 14 - 300, 3, '#555b62'); // سماعة
}
function finger(x, y, s, sleeve = SHIRT_D, skin = SKIN, rot = -0.5) { // يد تضغط زر (نهايتها عند x,y)
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  fillRR(-26, 0, 52, 120, 26, skin); fillRR(-60, 90, 140, 170, 60, skin); fillRR(-80, 230, 180, 600, 40, sleeve);
  ctx.restore();
}
function phoneClose(t, o = {}) {
  ctx.fillStyle = '#050507'; ctx.fillRect(-300, -300, 1700, 2600);
  const on = o.on || 0;
  if (on) { const g = ctx.createRadialGradient(540, 900, 50, 540, 900, 700); g.addColorStop(0, `rgba(160,190,255,${0.22 * on})`); g.addColorStop(1, 'rgba(160,190,255,0)'); ctx.fillStyle = g; ctx.fillRect(-300, -300, 1700, 2600); }
  fillRR(330, 420, 420, 860, 60, '#0e0f12'); fillRR(348, 440, 384, 820, 46, on ? '#1d2b48' : '#060608');
  if (on) {
    ctx.globalAlpha = on;
    font(40, 800); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('١٢:٠٤', 540, 520);
    for (let i = 0; i < 4; i++) fillRR(620 + i * 22, 500 - i * 12, 14, 20 + i * 12, 3, 'rgba(255,255,255,.25)');
    if (o.x) { line(612, 470, 702, 524, '#ff4a35', 9); line(702, 470, 612, 524, '#ff4a35', 9); }
    font(120, 900); ctx.fillText('١٢:٠٤', 540, 760);
    font(44, 800); ctx.fillStyle = o.x ? '#ff8a7a' : '#cfd7e6'; ctx.fillText(o.x ? 'لا توجد خدمة' : 'جاري البحث…', 540, 880);
    ctx.globalAlpha = 1;
  }
  // يد
  ctx.fillStyle = SKIN; ellipse(330, 1000, 60, 140, SKIN, 0.2); ellipse(760, 950, 50, 110, SKIN, -0.3); fillRR(330, 1150, 430, 420, 120, SKIN); fillRR(300, 1450, 480, 700, 60, SHIRT_D);
}
function screwClose(t, k) {
  ctx.fillStyle = '#1a0606'; ctx.fillRect(-300, -300, 1700, 2600);
  const g = ctx.createRadialGradient(540, 760, 50, 540, 760, 800); g.addColorStop(0, 'rgba(255,70,50,.28)'); g.addColorStop(1, 'rgba(255,70,50,0)'); ctx.fillStyle = g; ctx.fillRect(-300, -300, 1700, 2600);
  ctx.save(); ctx.translate(560, 1180 - easeOut(k * 2) * 160); ctx.rotate(-0.35);
  fillRR(-210, 200, 420, 900, 120, HOOD); // كم
  fillRR(-150, -40, 300, 300, 130, '#0d0e11'); // قبضة
  fillRR(-60, -330, 120, 330, 34, '#e8b923'); fillRR(-60, -260, 120, 26, 6, '#c99a12'); fillRR(-60, -190, 120, 26, 6, '#c99a12');
  fillRR(-22, -700, 44, 380, 10, '#c5cbd3'); poly([-22, -700, 22, -700, 0, -760], '#c5cbd3'); fillRR(-8, -690, 10, 360, 4, 'rgba(255,255,255,.6)');
  ctx.restore();
  const gl = clamp((k - 0.35) / 0.25) * clamp((0.95 - k) / 0.25);
  if (gl > 0) { ctx.save(); ctx.translate(470, 520); ctx.globalAlpha = gl; ctx.fillStyle = '#fff'; for (const r of [0, Math.PI / 2]) { ctx.save(); ctx.rotate(r + t); poly([0, -70, 10, 0, 0, 70, -10, 0], '#fff'); ctx.restore(); } ctx.restore(); }
}
function hoodClose(t, k) {
  ctx.fillStyle = '#140405'; ctx.fillRect(-300, -300, 1700, 2600);
  const g = ctx.createRadialGradient(540, 700, 50, 540, 700, 900); g.addColorStop(0, 'rgba(255,60,40,.22)'); g.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = g; ctx.fillRect(-300, -300, 1700, 2600);
  stranger(540, 2350 + (1 - k) * 60, 3.2, { eyes: clamp((k - 0.3) / 0.2) });
}

/* ================= واجهة: ملصقات، ترجمة، فقاعات ================= */
const STK_COL = { navy: ['#1f2a48', '#3b4f80'], red: ['#c9302c', '#ff6b5e'], green: ['#2e8b57', '#55c486'] };
function sticker(text, col, k, y = 330) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const s = back(k * 1.0); if (s <= 0.01) return;
  font(54, 900); const w = ctx.measureText(text).width + 70;
  ctx.save(); ctx.translate(540, y); ctx.scale(s, s);
  const [c1, c2] = STK_COL[col];
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
  rr(-w / 2, -48, w, 96, 48); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = c2; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(text, 0, 18);
  ctx.restore();
}
function bubble(text, x, y, k, tail = 'down') {
  ctx.setTransform(1, 0, 0, 1, 0, 0); const s = back(k); if (s <= 0.01) return;
  font(50, 800); const w = Math.min(900, ctx.measureText(text).width + 70);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 18;
  rr(-w / 2, -60, w, 110, 34); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent';
  if (tail === 'down') poly([-20, 48, 30, 48, -40, 100], '#fff'); else poly([w / 2 - 70, 48, w / 2 - 20, 48, w / 2 + 10, 110], '#fff');
  ctx.fillStyle = '#16181d'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(text, 0, 14);
  ctx.restore();
}
function splitLine(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return [text];
  const mid = text.length / 2; let best = -1, bd = 1e9;
  for (let i = 0; i < text.length; i++) { const ch = text[i]; if (ch === '…' || ch === '،' || ch === ':') { const d = Math.abs(i - mid); if (d < bd) { bd = d; best = i + 1; } } }
  if (best < 0 || bd > text.length * 0.3) { for (let i = 0; i < text.length; i++) if (text[i] === ' ') { const d = Math.abs(i - mid); if (d < bd) { bd = d; best = i; } } }
  return [text.slice(0, best).trim(), text.slice(best).trim()];
}
function subtitle(t) {
  let idx = -1; for (let i = 0; i < LINES.length; i++) { if (t >= LINES[i][0] - 0.05 && (i + 1 >= LINES.length || t < LINES[i + 1][0] - 0.05)) idx = i; }
  if (idx < 0 || !LINES[idx][2]) return; const [a, b, text] = LINES[idx];
  const fade = clamp((t - a + 0.05) / 0.15) * clamp((b + 0.6 - t) / 0.25);
  if (fade <= 0) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); let sz = 66; font(sz, 900);
  let lines = splitLine(text, 960);
  for (const l of lines) while (ctx.measureText(l).width > 1000 && sz > 40) { sz -= 2; font(sz, 900); }
  ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.lineJoin = 'round'; ctx.globalAlpha = fade;
  const lh = sz * 1.45, y0 = 1560 - (lines.length - 1) * lh / 2;
  lines.forEach((l, i) => {
    const y = y0 + i * lh;
    ctx.strokeStyle = 'rgba(0,0,0,.9)'; ctx.lineWidth = sz * 0.22; ctx.strokeText(l, 540, y);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.fillStyle = '#fff'; ctx.fillText(l, 540, y); ctx.shadowColor = 'transparent';
  });
  ctx.globalAlpha = 1;
}
function darkness(alpha, lights = [], tint = '0,0,0') {
  dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, W, H);
  dctx.fillStyle = `rgba(${tint},${alpha})`; dctx.fillRect(0, 0, W, H);
  dctx.globalCompositeOperation = 'destination-out';
  for (const L of lights) { const g = dctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); g.addColorStop(0, `rgba(0,0,0,${L.a ?? 1})`); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2); }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(dcv, 0, 0);
}
function vignette(a = 0.45) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createRadialGradient(540, 900, 500, 540, 960, 1250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

/* ================= اللقطات ================= */
// موقع البطل والغريب داخل الكابينة
const HERO_IN = [640, 1720, 1.12], STR_IN = [370, 1600, 1.0];
function cabinScene(t, o = {}) {
  cabin(t, o);
  stranger(STR_IN[0] + (o.sx || 0), STR_IN[1] + (o.sy || 0), STR_IN[2] * (o.ss || 1), o.str || {});
  if (!o.noHero) hero(HERO_IN[0], HERO_IN[1], HERO_IN[2], o.hero || {});
}
function redLight(t, base = 0.62, phone = null) {
  const lights = [{ x: 540, y: 150, r: 900, a: 0.55 }];
  if (phone) lights.push(phone);
  darkness(base, lights, '25,0,0');
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(255,120,110,1)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  const p = 0.5 + 0.5 * Math.sin(t * 5); const g = ctx.createRadialGradient(540, 120, 10, 540, 120, 260); g.addColorStop(0, `rgba(255,50,40,${0.45 + 0.25 * p})`); g.addColorStop(1, 'rgba(255,50,40,0)'); ctx.fillStyle = g; ctx.fillRect(280, 0, 520, 400);
}
const SHOTS = [
  { a: 0, draw(t, l) { // ليل — العمارة
    setCam(540, lerp(980, 900, l / 2.1), lerp(1.08, 1.0, l / 2.1)); exterior(t, 0); } },
  { a: 2.1, draw(t, l) { // الدور التاسع + البطل يمشي للمدخل
    const k = l / 3.7; setCam(lerp(540, 520, k), lerp(820, 1180, ease(k)), lerp(1.0, 1.25, ease(k)));
    exterior(t, clamp((l - 0.6) / 0.4) * (0.75 + 0.25 * Math.sin(t * 6)));
    const hx = lerp(-60, 520, clamp(l / 3.4)); hero(hx, 1570, 0.3, { face: 'right', walk: l * 9 }); } },
  { a: 5.8, draw(t, l) { // اللوبي: يضغط الزر والباب ينفتح
    const press = 7.1, z = lerp(1, 1.9, seg(t, 6.4, 7.0)) - lerp(0, 0.9, seg(t, 7.9, 8.5));
    setCam(lerp(540, 800, seg(t, 6.4, 7.0) - seg(t, 7.9, 8.5)), lerp(1000, 1250, seg(t, 6.4, 7.0) - seg(t, 7.9, 8.5)), z);
    lobby(t, { open: seg(t, 8.6, 9.5), btn: t > press });
    const hx = lerp(-160, 640, clamp((t - 5.8) / 1.0)); const walking = t < 6.8;
    hero(hx, 1760, 1.3, { face: walking ? 'right' : 'right', walk: walking ? l * 9 : null, arm: seg(t, 6.75, 7.05) - seg(t, 7.6, 7.9) * 1 }); } },
  { a: 9.9, draw(t, l) { // يدخل… الباب يتسكر… ويد توقفه
    setCam(540, 1080, 1.05);
    const inK = seg(t, 10.2, 10.9);
    const op = 1 - seg(t, 11.1, 12.55) * 0.88 + seg(t, 13.0, 13.6) * 0.88;
    lobby(t, { open: op, inside: () => { if (inK >= 1) hero(560, 1495, 1.08, { face: 'front', eyes: t > 12.8 ? 'wide' : 'n', look: t > 12.8 ? 1 : 0 }); } });
    if (inK < 1) hero(lerp(640, 560, inK), lerp(1760, 1495, inK), lerp(1.3, 1.08, inK), { face: 'back', walk: l * 9 });
    if (t > 12.75) { // اليد
      const hk = easeOut((t - 12.75) / 0.25), gap = 540 + 200 * (1 - op);
      ctx.save(); ctx.translate(gap + 40 - hk * 70, 1120); fillRR(0, -34, 400, 68, 30, HOOD); circle(-6, 0, 40, '#0c0d10'); fillRR(-40, -48, 30, 40, 12, '#0c0d10'); ctx.restore(); }
  } },
  { a: 13.8, draw(t, l) { // يدخل الغريب
    setCam(540, lerp(1080, 1040, l / 4.2), lerp(1.05, 1.15, l / 4.2));
    const ink = seg(t, 15.4, 16.5), inside = t > 16.0;
    const sx = t < 15.4 ? lerp(1200, 650, clamp((t - 13.8) / 1.6)) : lerp(650, 400, ink);
    const sy = lerp(1770, 1500, ink), ss = lerp(1.2, 1.0, ink);
    const strO = { walk: t < 16.5 ? l * 8 : null, q: 0 };
    lobby(t, { open: 1 - seg(t, 16.9, 17.7), inside: () => { if (inside) stranger(sx, sy, ss, strO); hero(610, 1495, 1.08, { face: t < 15.4 ? 'right' : 'front', eyes: 'wide', look: t < 16 ? 1 : -1 }); } });
    if (!inside) stranger(sx, sy, ss, strO);
  } },
  { a: 18.0, draw(t, l) { // ما يضغط أي دور… واقف وراك
    const k = l / 3.0; setCam(lerp(540, 470, k), lerp(1150, 1180, k), lerp(1.0, 1.12, ease(k)));
    cabinScene(t, { floorTxt: 'G', str: { q: clamp((t - 18.8) / 0.3) }, hero: { face: t > 19.8 ? 'left' : 'front', eyes: 'n', look: -1 } });
    vignette(0.35); } },
  { a: 21.0, draw(t, l) { // يضغط تسعة
    setCam(540, lerp(820, 760, l / 2.5), lerp(1.0, 1.08, l / 2.5));
    panelClose(t, { lit: t > 21.85 ? 9 : null, floorTxt: 'G' });
    const pk = seg(t, 21.4, 21.85) - seg(t, 22.2, 22.6) * 0.6;
    finger(450 + 40, 560 + 70 + (1 - pk) * 420, 1.0, SHIRT_D, SKIN, -0.35);
  } },
  { a: 23.5, draw(t, l) { // ٤… ٥… ٦
    const [x, y] = shake(t, 3); setCam(540, 1100, 1.05, x, y);
    const f = t < 25.35 ? '4' : t < 26.6 ? '5' : '6';
    cabinScene(t, { floorTxt: f, lit9: true, hero: { face: 'front', look: 1, worry: true }, str: {} });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const pop = back(clamp(((t < 25.35 ? t - 23.85 : t < 26.6 ? t - 25.35 : t - 26.6)) / 0.3));
    ctx.save(); ctx.translate(540, 420); ctx.scale(pop, pop); fillRR(-170, -130, 340, 230, 30, '#0d0d0f'); ctx.strokeStyle = '#3a3f48'; ctx.lineWidth = 8; ctx.stroke();
    font(170, 900); ctx.fillStyle = '#ff4433'; ctx.textAlign = 'center'; ctx.fillText(f, 0, 60); poly([110, -40, 140, 10, 80, 10], '#ff4433'); ctx.restore();
    vignette(0.35); } },
  { a: 27.8, draw(t, l) { // وفجأة… الأنوار تطفي… يوقف
    const jolt = clamp(1 - Math.abs(t - 30.2) / 0.45); const [x, y] = shake(t, 3 + jolt * 28, 1.4);
    setCam(540, 1100, 1.05 + seg(t, 30.1, 30.4) * 0.06, x, y);
    const fl = t < 28.9 ? 1 : t < 29.7 ? (Math.sin(t * 70) > 0.2 ? 1 : 0) : 0;
    cabinScene(t, { floorTxt: t < 29.7 ? '6' : '', lit9: t < 29.7, light: fl, hero: { face: 'front', eyes: t > 29 ? 'wide' : 'n', mouth: t > 30.2 ? 'o' : 'n' } });
    if (fl < 1) darkness(t < 29.7 ? 0.7 : 0.9, [{ x: 540, y: 1100, r: 700, a: 0.25 }]);
  } },
  { a: 31.3, draw(t, l) { // الجوال: ما فيه شبكة
    setCam(540, lerp(960, 900, l / 2.6), lerp(1.0, 1.1, l / 2.6));
    phoneClose(t, { on: clamp((t - 31.6) / 0.3), x: t > 32.85 });
    vignette(0.6); } },
  { a: 33.9, draw(t, l) { // زر الطوارئ
    setCam(540, lerp(1320, 1400, l / 2.6), lerp(1.4, 1.5, l / 2.6));
    const press = seg(t, 34.25, 34.55) - seg(t, 35.3, 35.6) * 0.6;
    panelClose(t, { floorTxt: '', emerg: t > 34.5 && t < 35.4 ? (Math.sin(t * 18) > 0 ? 1 : 0.4) : 0 });
    finger(540 + 30, 1490 + 30 + (1 - press) * 420, 1.0, SHIRT_D, SKIN, -0.3);
    { const [ex, ey] = toScreen(540, 1440); darkness(0.86, [{ x: ex, y: ey, r: 650, a: 0.95 }]); }
    vignette(0.5); } },
  { a: 36.5, draw(t, l) { // "لا تضغط شي"
    const k = l / 3.4; setCam(lerp(600, 560, k), lerp(1240, 1200, k), lerp(1.15, 1.3, ease(k)));
    cabinScene(t, { light: 0, floorTxt: '', hero: { face: 'front', eyes: t > 38.4 ? 'wide' : 'n', mouth: t > 38.4 ? 'o' : 'flat', phone: '#9db8ee', arm: 0.15, sweat: t > 38.4 ? (t * 0.6) : 0 }, str: { eyes: t > 38.3 ? 0.9 : 0 } });
    const [px, py] = toScreen(700, 1430);
    darkness(0.93, [{ x: px, y: py - 120, r: 520, a: 0.95 }]);
    bubble('لا تضغط شي.', 380, 560, clamp((t - 38.35) / 0.3), 'down');
    vignette(0.4); } },
  { a: 39.9, draw(t, l) { // يلتفت… يطلّع شي من جيبه
    const k = l / 3.2; setCam(lerp(520, 420, ease(k)), lerp(1180, 1220, k), lerp(1.12, 1.35, ease(k)));
    const turned = t > 40.35;
    cabinScene(t, { light: 0, hero: { face: turned ? 'left' : 'front', eyes: 'wide', mouth: 'flat', look: -1 }, str: { hand: t > 41.3 ? 'pocket' : 'none', eyes: 0.9 } });
    redLight(t, 0.6);
  } },
  { a: 43.1, draw(t, l) { // مفك براغي
    setCam(540, 960, lerp(1.0, 1.12, l / 1.2)); screwClose(t, l / 1.2); vignette(0.5); } },
  { a: 44.3, draw(t, l) { // "أنا أعرف أفتح اللوحة… بس لازم تبعد عنها"
    const k = l / 4.4; setCam(lerp(560, 600, k), lerp(1150, 1120, k), lerp(1.0, 1.08, k));
    cabinScene(t, { light: 0, hero: { face: 'left', eyes: 'wide', mouth: 'flat', sweat: t * 0.5 }, str: { hand: t > 47.1 ? 'point' : 'screw', handK: 1, eyes: 0.9 } });
    redLight(t, 0.55);
    bubble('أنا أعرف أفتح اللوحة…', 400, 520, clamp((t - 45.5) / 0.3), 'down');
    if (t > 47.1) bubble('بس لازم تبعد عنها', 470, 680, clamp((t - 47.15) / 0.3), 'down');
  } },
  { a: 48.7, draw(t, l) { // صوت حديد فوق
    const creak = t > 49.8 ? Math.max(0, Math.sin((t - 49.8) * 7)) : 0; const [x, y] = shake(t, 2 + creak * 9);
    setCam(540, lerp(900, 1000, l / 3.6), lerp(1.0, 1.1, l / 3.6), x, y);
    shaftCeiling(t, l);
    darkness(0.55, [{ x: 540, y: 1500, r: 900, a: 0.7 }], '20,0,0');
    if (t > 49.8) { ctx.setTransform(1, 0, 0, 1, 0, 0); font(110, 900); ctx.textAlign = 'center'; ctx.direction = 'rtl';
      const marks = [[300, 640, 49.85], [780, 520, 50.6], [420, 900, 51.3]];
      for (const [mx, my, mt] of marks) { const a = clamp((t - mt) / 0.12) * clamp((mt + 0.9 - t) / 0.3); if (a <= 0) continue; ctx.globalAlpha = a; ctx.save(); ctx.translate(mx, my); ctx.rotate(-0.15); ctx.lineWidth = 16; ctx.strokeStyle = '#000'; ctx.strokeText('طق!', 0, 0); ctx.fillStyle = '#ffd34d'; ctx.fillText('طق!', 0, 0); ctx.restore(); }
      ctx.globalAlpha = 1; }
  } },
  { a: 52.3, draw(t, l) { // ينزل شوي… ويوقف
    const drop = seg(t, 52.9, 53.3) * 140, stop = clamp(1 - Math.abs(t - 54.0) / 0.4);
    const [x, y] = shake(t, (t > 52.9 && t < 53.5 ? 16 : 2) + stop * 26, 1.5);
    setCam(540, 1120 - drop + seg(t, 53.3, 54.0) * 100, 1.05, x, y);
    cabinScene(t, { light: 0, hero: { face: 'front', eyes: 'wide', mouth: 'o', sweat: t * 0.7 }, str: { hand: 'screw', eyes: 0.9 } });
    redLight(t, 0.58);
    if (t > 52.9) { ctx.setTransform(1, 0, 0, 1, 0, 0); const r = rng(5); for (let i = 0; i < 40; i++) { const px = r() * 1080, sp = 300 + r() * 500, py = ((t - 52.9) * sp + r() * 600) % 1920; ctx.globalAlpha = 0.5 * clamp((55 - t) / 1); circle(px, py, 2 + r() * 4, '#d9b8a8'); } ctx.globalAlpha = 1; }
  } },
  { a: 54.8, draw(t, l) { // يقرّب منك خطوة
    const k = seg(t, 55.1, 56.4);
    setCam(lerp(520, 450, k), lerp(1180, 1080, k), lerp(1.05, 1.45, k));
    cabinScene(t, { light: 0, sx: k * 120, sy: k * 60, ss: 1 + k * 0.1, hero: { face: 'left', eyes: 'wide', mouth: 'o', sweat: t * 0.8 }, str: { hand: 'screw', walk: k > 0 && k < 1 ? t * 8 : null, eyes: 1 } });
    redLight(t, 0.6);
  } },
  { a: 56.9, draw(t, l) { // ما تدري… يساعدك ولا لا
    if (t < 58.1) { setCam(540, 960, lerp(1.0, 1.1, (t - 56.9) / 1.2)); hoodClose(t, (t - 56.9) / 1.2); }
    else { const k = (t - 58.1) / 2.1; setCam(560, lerp(1260, 1240, k), lerp(2.0, 2.25, k)); cabinScene(t, { light: 0, noHero: false, hero: { face: 'front', eyes: 'wide', mouth: 'flat', worry: true, sweat: t * 0.8, look: -1 }, str: { eyes: 1, hand: 'screw' } }); redLight(t, 0.55); }
    vignette(0.55); } },
  { a: 60.2, draw(t, l) { // وش بتسوي؟
    setCam(540, 1150, 1.0); cabinScene(t, { light: 0, hero: { face: 'left', eyes: 'wide', mouth: 'flat' }, str: { hand: 'screw', eyes: 1 } }); redLight(t, 0.6);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(8,10,16,.66)'; ctx.fillRect(0, 0, W, H);
    choiceUI(t);
  } },
  { a: 70.8, draw(t, l) { endCard(t, l); } },
];
SHOTS.forEach((s, i) => { s.b = i + 1 < SHOTS.length ? SHOTS[i + 1].a : DURATION; });

function choiceUI(t) {
  const tk = clamp((t - 60.35) / 0.3);
  ctx.textAlign = 'right'; ctx.direction = 'rtl';
  // عداد
  const left = Math.max(0, Math.ceil(10 - (t - 60.45)));
  ctx.save(); ctx.translate(540, 300); const tp = back(tk); ctx.scale(tp, tp);
  font(64, 900); ctx.textAlign = 'center'; ctx.fillStyle = left <= 3 ? '#ff5544' : '#ff8a5c'; ctx.fillText(`0:${String(left).padStart(2, '0')}`, 0, 0);
  // عنوان
  font(118, 900); const w1 = ctx.measureText('وش ').width, w2 = ctx.measureText('بتسوي؟').width, R = (w1 + w2) / 2;
  ctx.textAlign = 'right'; ctx.lineJoin = 'round'; ctx.lineWidth = 18; ctx.strokeStyle = '#000';
  ctx.strokeText('وش', R, 160); ctx.fillStyle = '#fff'; ctx.fillText('وش', R, 160);
  ctx.strokeText('بتسوي؟', R - w1, 160); ctx.fillStyle = '#ffc93c'; ctx.fillText('بتسوي؟', R - w1, 160);
  ctx.restore();
  // حلقة العداد
  const prog = clamp((t - 60.45) / 10);
  ctx.beginPath(); ctx.arc(540, 280, 70, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - prog)); ctx.strokeStyle = tk > 0.5 ? 'rgba(255,138,92,.0)' : 'transparent'; ctx.stroke();
  const OPTS = [
    [61.76, 64.37, 'تبعد وتخليه يفتح اللوحة', '#7a4b22', '#c7843f'],
    [64.81, 67.84, 'تصارخ وتطق الباب', '#22355f', '#4d6fb8'],
    [68.39, 70.70, 'تفتح الباب بيدك وتطلع', '#1f6b3e', '#46b673'],
  ];
  const now = OPTS.findIndex(o => t >= o[0] - 0.1 && t < o[1] + 0.3);
  OPTS.forEach(([a, b, txt, c1, c2], i) => {
    const k = clamp((t - a + 0.15) / 0.35); if (k <= 0) return;
    const y = 760 + i * 220, x = lerp(1400, 540, easeOut(k)); const act = now === i;
    const s = act ? 1 + 0.03 * Math.sin(t * 10) : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; rr(-430, -78, 860, 156, 78); ctx.fillStyle = c1; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = act ? 9 : 5; ctx.strokeStyle = act ? '#fff' : c2; ctx.stroke();
    circle(350, 0, 54, c2); font(62, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(['١', '٢', '٣'][i], 350, 22);
    font(54, 900); ctx.textAlign = 'center'; ctx.fillText(txt, -20, 18);
    ctx.restore();
  });
}
function endCard(t, l) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#15161c'); g.addColorStop(1, '#0b0c10'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.direction = 'rtl';
  const k1 = back(clamp(l / 0.4));
  ctx.save(); ctx.translate(540, 640); ctx.scale(k1, k1);
  font(130, 900); ['١', '٢', '٣'].forEach((n, i) => { ctx.fillStyle = ['#c7843f', '#4d6fb8', '#46b673'][i]; ctx.fillText(n, 170 - i * 170, 0); });
  ctx.restore();
  const k2 = back(clamp((l - 0.2) / 0.4));
  ctx.save(); ctx.translate(540, 860); ctx.scale(k2, k2);
  rr(-70, -55, 140, 100, 30); ctx.fillStyle = '#fff'; ctx.fill(); poly([-30, 40, 10, 40, -40, 80], '#fff'); for (let i = -1; i <= 1; i++) circle(i * 34, -5, 10, '#15161c');
  font(66, 900); ctx.fillStyle = '#fff'; ctx.fillText('اكتب رقمك في التعليقات', 0, 170);
  ctx.restore();
  const k3 = back(clamp((t - 72.6) / 0.4));
  if (k3 > 0.01) { ctx.save(); ctx.translate(540, 1180); ctx.scale(k3, k3); font(58, 900); const w = ctx.measureText('الجواب في الجزء الثاني').width + 90; rr(-w / 2, -55, w, 110, 55); ctx.fillStyle = '#f2b632'; ctx.fill(); ctx.fillStyle = '#1b1406'; ctx.fillText('الجواب في الجزء الثاني', 0, 20); ctx.restore(); }
  const k4 = clamp((t - 74.8) / 0.5);
  if (k4 > 0) { ctx.globalAlpha = k4; font(150, 900); ctx.fillStyle = '#fff'; ctx.fillText('يتبع…', 540, 1500); font(48, 700); ctx.fillStyle = '#9aa0ad'; ctx.fillText('المصعد — الجزء الأول', 540, 1590); ctx.globalAlpha = 1; }
  ctx.globalAlpha = clamp((t - (DURATION - 0.8)) / 0.7); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
}

/* ================= الرسم ================= */
function frame(t) {
  t = clamp(t, 0, DURATION - 0.001);
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].a) i++;
  const s = SHOTS[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save(); s.draw(t, t - s.a); ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const [a, b, txt, col, sy] of STICKERS) if (t >= a && t < b) { const out = clamp((b - t) / 0.18); sticker(txt, col, clamp((t - a) / 0.35) * (out < 1 ? out : 1), sy || 330); }
  subtitle(t);
  // قطع سريع: فلاش أسود خفيف بين اللقطات
  const d = t - s.a; if (i > 0 && d < 0.08) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(0,0,0,${0.5 * (1 - d / 0.08)})`; ctx.fillRect(0, 0, W, H); }
}
window.renderAt = (t) => { frame(t); return true; };
window.__DURATION = DURATION;

(async () => {
  await document.fonts.load('900 60px Cairo'); await document.fonts.load('800 60px Cairo'); await document.fonts.load('700 60px Cairo');
  frame(+Q.get('t') || 0);
  window.__ready = true;
  if (EXPORT) return;
  const ov = document.getElementById('overlay'), au = document.getElementById('voice');
  document.getElementById('load').textContent = 'اضغط للتشغيل';
  let playing = false, t0 = 0, clock = false;
  ov.addEventListener('click', () => { ov.style.opacity = 0; setTimeout(() => ov.style.display = 'none', 500); playing = true; t0 = performance.now(); au.currentTime = 0; au.play().catch(() => clock = true); });
  au.addEventListener('error', () => clock = true);
  const tick = () => { requestAnimationFrame(tick); if (!playing) return; const t = clock || au.ended ? (performance.now() - t0) / 1000 : au.currentTime; frame(Math.min(t, DURATION - 0.01)); };
  tick();
})();
