/* مؤثرات صوتية مولّدة مباشرة بـ WebAudio، بلا ملفات خارجية */
'use strict';
const Sound = (() => {
  let ctx, master, amb, noiseBuf, hum, volume = 0.8, muted = false, tickOn = false, timers = [];
  const now = () => ctx.currentTime;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      ctx = new AC();
      master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      apply(); ambience();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function apply() { if (ctx) master.gain.setTargetAtTime(muted ? 0 : volume, now(), 0.05); }

  function noise(dest, loop) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop; s.connect(dest); return s;
  }
  function filt(type, f, q, dest) {
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; b.connect(dest); return b;
  }
  function gain(v, dest) { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }

  /* نغمة قصيرة */
  function tone(f, dur, o = {}) {
    if (!ctx || muted) return;
    const t = now() + (o.at || 0), g = gain(0, o.dest || master), osc = ctx.createOscillator();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || 0.2, t + (o.a || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); osc.start(t); osc.stop(t + dur + 0.05);
  }
  /* دفعة ضجيج: نقرات، ورق، معدن */
  function burst(f, dur, o = {}) {
    if (!ctx || muted) return;
    const t = now() + (o.at || 0), g = gain(0, master), s = noise(filt(o.type || 'bandpass', f, o.q || 1, g));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || 0.3, t + (o.a || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }

  function ambience() {
    amb = gain(1, master);
    [[41.2, 0.13], [61.9, 0.06], [82.7, 0.035]].forEach(([f, v], i) => {
      const o = ctx.createOscillator(), g = gain(v, amb), l = ctx.createOscillator(), lg = gain(v * 0.5, g.gain);
      o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; o.connect(g); o.start();
      l.frequency.value = 0.05 + i * 0.031; l.connect(lg); l.start();
    });
    noise(filt('lowpass', 210, 0.5, gain(0.1, amb)), true).start();   // ريح
    noise(filt('highpass', 3200, 0.5, gain(0.011, amb)), true).start(); // مطر
    const h = ctx.createOscillator(); h.type = 'sawtooth'; h.frequency.value = 100;
    hum = gain(0, amb); h.connect(filt('lowpass', 320, 2, hum)); h.start();
    const loop = () => { timers.push(setTimeout(() => { if (!document.hidden) [creak, thunder, creak, drip][Math.random() * 4 | 0](); loop(); }, 11000 + Math.random() * 17000)); };
    loop();
    setInterval(() => { if (tickOn && !document.hidden) burst(2600, 0.03, { v: 0.05, q: 6 }); }, 1000);
  }
  function creak() { const b = 90 + Math.random() * 60; for (let i = 0; i < 9; i++) burst(b * 5 + i * 25, 0.05, { at: i * (0.05 + Math.random() * 0.03), v: 0.06, q: 14 }); }
  function drip() { tone(900, 0.09, { to: 1700, v: 0.03 }); tone(850, 0.08, { to: 1500, v: 0.015, at: 0.22 }); }
  function thunder() { burst(90, 3.2, { type: 'lowpass', v: 0.5, a: 0.25 }); document.dispatchEvent(new Event('thunder')); }

  /* همس بلا كلمات: تيارات صوتية بمرشحات تشبه الحنجرة */
  function murmur(sec) {
    if (!ctx || muted) return;
    for (let t = 0; t < sec; t += 0.13 + Math.random() * 0.12) {
      if (Math.random() < 0.18) continue;
      const s = now() + t, d = 0.09 + Math.random() * 0.1, g = gain(0, master), o = ctx.createOscillator();
      const f = [[700, 1150], [320, 2200], [480, 900], [560, 1750]][Math.random() * 4 | 0];
      o.type = 'sawtooth'; o.frequency.setValueAtTime(165 + Math.random() * 45, s); o.frequency.linearRampToValueAtTime(150 + Math.random() * 30, s + d);
      f.forEach(x => o.connect(filt('bandpass', x, 9, g)));
      noise(filt('bandpass', 2400, 1, gain(0.12, g))).start(s, Math.random(), d);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.32, s + d * 0.3); g.gain.linearRampToValueAtTime(0, s + d);
      o.start(s); o.stop(s + d);
    }
  }

  /* ضجيج المذياع المستمر أثناء البحث عن الموجة */
  let rad;
  function radio(on, near) {
    if (!ctx) return;
    if (!on) { if (rad) { rad.s.stop(); rad.o.stop(); rad = null; } return; }
    if (!rad) {
      const g = gain(0, master), g2 = gain(0, master), s = noise(filt('bandpass', 1500, 0.6, g), true), o = ctx.createOscillator();
      o.frequency.value = 600; o.connect(g2); s.start(); o.start(); rad = { g, g2, s, o };
    }
    rad.g.gain.setTargetAtTime(0.12 * (1 - near * 0.85), now(), 0.05);
    rad.g2.gain.setTargetAtTime(near > 0 && near < 1 ? 0.02 : 0, now(), 0.05);
    rad.o.frequency.setTargetAtTime(300 + (1 - near) * 1500, now(), 0.05);
  }

  const fx = {
    tap: () => burst(1800, 0.04, { v: 0.12, q: 2 }),
    click: () => { burst(2500, 0.03, { v: 0.35, q: 3 }); tone(170, 0.05, { v: 0.1, type: 'square' }); },
    breaker: () => { burst(900, 0.07, { v: 0.6 }); tone(95, 0.09, { v: 0.3, type: 'square' }); },
    paper: () => { for (let i = 0; i < 4; i++) burst(3500 + Math.random() * 2500, 0.09, { at: i * 0.05, v: 0.13 }); },
    wrong: () => { tone(140, 0.25, { v: 0.22, type: 'sawtooth', to: 85 }); },
    evidence: () => { [392, 466, 587].forEach((f, i) => tone(f, 1.3, { at: i * 0.12, v: 0.1, type: 'triangle' })); },
    solve: () => { [196, 294, 392, 466].forEach((f, i) => tone(f, 2.2, { at: i * 0.09, v: 0.11, type: 'triangle' })); burst(400, 0.12, { v: 0.4 }); },
    powerUp: () => { burst(300, 0.2, { v: 0.9 }); tone(45, 1.4, { to: 100, v: 0.35, type: 'sawtooth' }); },
    powerDown: () => { burst(250, 0.15, { v: 0.8 }); tone(110, 1.2, { to: 32, v: 0.3, type: 'sawtooth' }); },
    chime: () => { for (let i = 0; i < 4; i++) [220, 277, 440, 661].forEach((f, k) => tone(f, 2.4, { at: i * 0.95, v: 0.15 / (k + 1) })); },
    ratchet: () => burst(3200, 0.025, { v: 0.2, q: 5 }),
    dial: n => { for (let i = 0; i < n; i++) burst(2100, 0.022, { at: 0.34 + i * 0.05, v: 0.2, q: 4 }); },
    ring: () => { for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) tone(i % 2 ? 1180 : 940, 0.08, { at: k * 1.1 + i * 0.05, v: 0.12, type: 'triangle' }); },
    dead: () => tone(425, 0.9, { v: 0.09 }),
    pulse: () => { tone(740, 0.13, { v: 0.22, type: 'square' }); },
    drawer: () => { burst(500, 0.4, { v: 0.35, a: 0.15 }); burst(200, 0.12, { at: 0.38, v: 0.6 }); },
    safe: () => { burst(700, 0.1, { v: 0.7 }); tone(70, 0.5, { v: 0.4 }); for (let i = 0; i < 6; i++) burst(500 + i * 40, 0.06, { at: 0.35 + i * 0.09, v: 0.12, q: 12 }); },
    key: () => tone(680, 0.09, { v: 0.1, type: 'square' }),
    door: () => { burst(300, 0.15, { v: 0.9 }); for (let i = 0; i < 18; i++) burst(420 + i * 22, 0.08, { at: 0.4 + i * 0.09, v: 0.1, q: 13 }); },
    beat: () => { tone(58, 0.16, { v: 0.5 }); tone(50, 0.18, { v: 0.35, at: 0.24 }); },
    stat: () => burst(3000, 0.35, { v: 0.16, q: 0.4 }),
    glow: () => { tone(1320, 1.1, { v: 0.06 }); tone(1976, 1.3, { v: 0.04, at: 0.08 }); },
    end: () => { [98, 147, 196, 233].forEach((f, i) => tone(f, 6, { a: 1.2, at: i * 0.25, v: 0.13, type: 'triangle' })); },
    lose: () => { tone(110, 5, { to: 38, v: 0.4, type: 'sawtooth' }); burst(120, 4, { type: 'lowpass', v: 0.6, a: 0.4 }); },
  };
  const api = {
    unlock, murmur, radio,
    play: (n, a) => { if (ctx && !muted) fx[n](a); },
    set: (v, m) => { volume = v; muted = m; apply(); },
    hum: on => { if (ctx) hum.gain.setTargetAtTime(on ? 0.02 : 0, now(), 0.3); },
    tick: on => { tickOn = on; },
    suspend: () => { if (ctx) ctx.suspend().catch(() => {}); },
    resume: () => { if (ctx) ctx.resume().catch(() => {}); },
  };
  return api;
})();
