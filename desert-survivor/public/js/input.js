// التحكم: عصا لمس للحركة، سحب لتدوير الكاميرا، أزرار، ولوحة مفاتيح للحاسب
export class Input {
  constructor(canvas) {
    this.move = { x: 0, y: 0 };      // x يمين/يسار، y أمام/خلف
    this.look = { dx: 0, dy: 0 };
    this.run = false;
    this.runToggle = false;
    this.jump = false;
    this.keys = new Set();
    this.enabled = true;
    this.stickId = null;
    this.lookId = null;
    this.stick = document.getElementById('stick');
    this.knob = document.getElementById('stickKnob');
    this.canvas = canvas;
    this.bind();
  }

  bind() {
    const stick = this.stick;
    const R = 46;
    let cx = 0, cy = 0;
    const setKnob = (dx, dy) => {
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const zone = document.getElementById('stickZone');
    const home = () => { stick.style.left = ''; stick.style.top = ''; stick.style.bottom = ''; };
    const stickStart = (e) => {
      e.preventDefault();
      if (this.stickId !== null) return;
      const t = e.changedTouches ? e.changedTouches[0] : e;
      this.stickId = e.changedTouches ? t.identifier : 'mouse';
      // العصا تظهر حيث يلمس الإبهام
      const z = zone.getBoundingClientRect();
      const half = stick.offsetWidth / 2;
      const x = Math.max(z.left + half, Math.min(z.right - half, t.clientX));
      const y = Math.max(z.top + half, Math.min(innerHeight - half - 4, t.clientY));
      stick.style.left = (x - half) + 'px';
      stick.style.top = (y - half) + 'px';
      stick.style.bottom = 'auto';
      stick.classList.add('active');
      cx = x; cy = y;
      stickMove(e);
    };
    const stickMove = (e) => {
      if (this.stickId === null) return;
      const list = e.changedTouches ? [...e.changedTouches] : [e];
      for (const t of list) {
        if ((e.changedTouches ? t.identifier : 'mouse') !== this.stickId) continue;
        let dx = t.clientX - cx, dy = t.clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        setKnob(dx, dy);
        this.move.x = dx / R;
        this.move.y = -dy / R;
        // دفع العصا للنهاية = ركض
        this.run = d > R * 1.25;
      }
    };
    const stickEnd = (e) => {
      const list = e.changedTouches ? [...e.changedTouches] : [e];
      for (const t of list) {
        if ((e.changedTouches ? t.identifier : 'mouse') !== this.stickId) continue;
        this.stickId = null;
        this.move.x = 0; this.move.y = 0; this.run = false;
        setKnob(0, 0);
        stick.classList.remove('active');
        home();
      }
    };
    zone.addEventListener('touchstart', stickStart, { passive: false });
    window.addEventListener('touchmove', stickMove, { passive: false });
    window.addEventListener('touchend', stickEnd);
    window.addEventListener('touchcancel', stickEnd);
    zone.addEventListener('mousedown', stickStart);
    window.addEventListener('mousemove', stickMove);
    window.addEventListener('mouseup', stickEnd);

    // تدوير الكاميرا بالسحب على الشاشة
    let lx = 0, ly = 0;
    const c = this.canvas;
    c.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.lookId !== null) return;
      const t = e.changedTouches[0];
      this.lookId = t.identifier; lx = t.clientX; ly = t.clientY;
    }, { passive: false });
    c.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== this.lookId) continue;
        this.look.dx += t.clientX - lx; this.look.dy += t.clientY - ly;
        lx = t.clientX; ly = t.clientY;
      }
    }, { passive: false });
    const lookEnd = (e) => {
      for (const t of e.changedTouches) if (t.identifier === this.lookId) this.lookId = null;
    };
    c.addEventListener('touchend', lookEnd);
    c.addEventListener('touchcancel', lookEnd);
    let mdown = false;
    c.addEventListener('mousedown', (e) => { mdown = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener('mouseup', () => { mdown = false; });
    window.addEventListener('mousemove', (e) => {
      if (!mdown) return;
      this.look.dx += e.clientX - lx; this.look.dy += e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
    });

    // لوحة المفاتيح
    window.addEventListener('keydown', (e) => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'Space') { this.jump = true; e.preventDefault(); }
      if (e.code === 'Enter' || e.code === 'Tab') e.preventDefault();
      this.onKey?.(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    // منع التكبير بالضغط المزدوج في iOS
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }

  // يدمج اللمس مع لوحة المفاتيح
  read() {
    let x = this.move.x, y = this.move.y;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    const run = this.run || this.runToggle || k.has('ShiftLeft') || k.has('ShiftRight');
    const jump = this.jump;
    this.jump = false;
    const look = { dx: this.look.dx, dy: this.look.dy };
    this.look.dx = 0; this.look.dy = 0;
    if (!this.enabled) return { x: 0, y: 0, run: false, jump: false, look };
    return { x, y, run, jump, look };
  }
}
