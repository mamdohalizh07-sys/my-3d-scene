/* عارض الغرفة 360°: مكعب من صور مصيّرة، مع إضاءة ومصباح في المظلل (WebGL خام) */
'use strict';
const Room = (() => {
  const FACES = { // الاتجاه، يمين الصورة، أعلى الصورة
    n: [[0, 1, 0], [1, 0, 0], [0, 0, 1]], e: [[1, 0, 0], [0, -1, 0], [0, 0, 1]],
    s: [[0, -1, 0], [-1, 0, 0], [0, 0, 1]], w: [[-1, 0, 0], [0, 1, 0], [0, 0, 1]],
    u: [[0, 0, 1], [1, 0, 0], [0, -1, 0]], d: [[0, 0, -1], [1, 0, 0], [0, 1, 0]],
  };
  const EYE = [0, 0, 1.5], KEYS = Object.keys(FACES);
  const cam = { yaw: 0, pitch: 0, fov: 78, vy: 0, vp: 0 };
  const light = { power: 0, target: 0, torch: 1, flash: 0 }; // torch: 0 بلا، 1 ولاعة، 2 بنفسجي
  let cv, gl, prog, U, tex = {}, imgs = {}, W = 1, H = 1, running = false, raf = 0, last = 0, onFrame = () => {}, safeOpen = false, calm = false;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const VS = `attribute vec3 p;attribute vec2 t;uniform vec3 r,u,f;uniform vec2 k;varying vec2 v;varying vec3 d;
  void main(){v=t;d=p;gl_Position=vec4(dot(p,r)*k.x,dot(p,u)*k.y,0.,dot(p,f));}`;
  const FS = `precision highp float;varying vec2 v;varying vec3 d;uniform sampler2D A,B,G;uniform vec3 f;uniform vec2 res;uniform float pw,fl,T,tm;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
  void main(){vec3 L=texture2D(A,v).rgb,D=texture2D(B,v).rgb;float c=dot(normalize(d),f);
  vec3 o=mix(D,L,pw);o+=L*vec3(.42,.55,.85)*fl*(1.-pw*.8);
  if(T>.5&&T<1.5){float s=smoothstep(.80,1.,c);o+=L*vec3(1.05,.82,.58)*s*(.8+.12*sin(tm*9.)+.08*sin(tm*23.))*(1.-pw);}
  if(T>1.5){float s=smoothstep(.87,.985,c);vec4 g=texture2D(G,v);o+=(L*vec3(.35,.12,1.1)+vec3(.05,.0,.12))*s*(1.-pw*.75);o+=g.rgb*g.a*s*1.5*(1.-pw);}
  vec2 q=gl_FragCoord.xy/res-.5;o*=1.-dot(q,q)*.75;o+=(h(gl_FragCoord.xy+fract(tm)*91.)-.5)*.035;
  gl_FragColor=vec4(o,1.);}`;

  /* الكتابة البنفسجية: تُرسم على لوحة لكل وجه */
  function glowCanvas(key) {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d'), [F, R, UP] = FACES[key];
    const put = (p, fn) => {
      const v = p.map((a, i) => a - EYE[i]), z = dot(v, F); if (z <= 0) return;
      const a = dot(v, R) / z, b = dot(v, UP) / z; if (Math.abs(a) > 1 || Math.abs(b) > 1) return;
      x.save(); x.translate(512 + a * 512, 512 - b * 512); x.scale(2.2 / z, 2.2 / z); x.fillStyle = '#b8ffe6'; x.shadowColor = '#5cf'; x.shadowBlur = 16; x.textAlign = 'center'; x.textBaseline = 'middle'; fn(); x.restore();
    };
    GLOW.forEach(g => put(g.p, () => {
      if (key === 'd') x.rotate(-1.07);
      x.rotate(g.dots % 2 ? -0.09 : 0.07); x.font = '110px Elite,monospace'; x.fillText(g.d, 0, 0);
      for (let i = 0; i < g.dots; i++) { x.beginPath(); x.arc((i - (g.dots - 1) / 2) * 24, 78, 7, 0, 7); x.fill(); }
    }));
    x.direction = 'rtl';
    const say = (t, s) => () => { x.font = s + 'px Ruqaa'; x.globalAlpha = 0.75; x.rotate(-0.06); x.fillText(t, 0, 0); };
    put([-0.4, 3, 1.62], say('مريم كانت هنا', 46)); put([2.6, 1.75, 1.75], say('لا تنسَ اسمي', 50)); put([-2.6, -2.3, 1.4], say('هو يسمع', 46));
    return c;
  }
  function texture(src) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(a => gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]));
    return t;
  }
  function setup() {
    gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('webgl');
    const sh = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    U = {}; ['r', 'u', 'f', 'k', 'A', 'B', 'G', 'res', 'pw', 'fl', 'T', 'tm'].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
    const data = [];
    KEYS.forEach(k => { const [F, R, Up] = FACES[k]; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => data.push(...F.map((v, i) => v + R[i] * a + Up[i] * b), (a + 1) / 2, (1 - b) / 2)); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'), t = gl.getAttribLocation(prog, 't');
    gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(t); gl.vertexAttribPointer(t, 2, gl.FLOAT, false, 20, 12);
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.G, 2);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    tex = {};
    KEYS.forEach(k => { tex['lit_' + k] = texture(imgs['lit_' + k]); tex['dark_' + k] = texture(imgs['dark_' + k]); tex['g_' + k] = texture(glowCanvas(k)); });
    tex.open_w = texture(imgs.open_w);
  }
  function resize() {
    W = cv.clientWidth || 1; H = cv.clientHeight || 1; const d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * d; cv.height = H * d;
  }
  function basis() {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    return { f: [sy * cp, cy * cp, sp], r: [cy, -sy, 0], u: [-sy * sp, -cy * sp, cp] };
  }
  function scale() {
    let v = cam.fov * Math.PI / 180; const a = W / H, maxH = 100 * Math.PI / 180;
    if (2 * Math.atan(Math.tan(v / 2) * a) > maxH) v = 2 * Math.atan(Math.tan(maxH / 2) / a);
    const ky = 1 / Math.tan(v / 2); return [ky / a, ky];
  }
  function draw(t) {
    if (gl.isContextLost()) return;
    const b = basis(), k = scale();
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(U.r, b.r); gl.uniform3fv(U.u, b.u); gl.uniform3fv(U.f, b.f); gl.uniform2fv(U.k, k); gl.uniform2f(U.res, cv.width, cv.height);
    let p = light.power; if (!calm && p > 0.9 && Math.sin(t / 7300) > 0.985) p *= 0.65 + 0.35 * Math.random();
    gl.uniform1f(U.pw, p); gl.uniform1f(U.fl, light.flash); gl.uniform1f(U.T, light.torch); gl.uniform1f(U.tm, calm ? 0 : (t / 1000) % 1000);
    KEYS.forEach((key, i) => {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, key === 'w' && safeOpen ? tex.open_w : tex['lit_' + key]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex['dark_' + key]);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex['g_' + key]);
      gl.drawArrays(gl.TRIANGLE_STRIP, i * 4, 4);
    });
  }
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < 15) return; const dt = Math.min(50, t - last); last = t;
    if (cv.clientWidth !== W || cv.clientHeight !== H) resize();
    if (!drag) { cam.yaw += cam.vy * dt; cam.pitch += cam.vp * dt; const q = Math.pow(0.94, dt / 16); cam.vy *= q; cam.vp *= q; }
    clampCam();
    light.power += (light.target - light.power) * Math.min(1, dt / 160); if (Math.abs(light.target - light.power) < 0.004) light.power = light.target;
    light.flash *= Math.pow(0.9, dt / 16); if (light.flash < 0.01) light.flash = 0;
    draw(t); onFrame(dt);
  }
  function clampCam() { cam.pitch = Math.max(-1.15, Math.min(1.1, cam.pitch)); cam.yaw = (cam.yaw + Math.PI * 5) % (Math.PI * 2) - Math.PI; }

  /* إسقاط نقطة ثلاثية الأبعاد على الشاشة */
  function project(p) {
    const b = basis(), k = scale(), v = p.map((a, i) => a - EYE[i]), z = dot(v, b.f);
    if (z <= 0.05) return null;
    const l = Math.hypot(...v);
    return { x: W / 2 * (1 + dot(v, b.r) * k[0] / z), y: H / 2 * (1 - dot(v, b.u) * k[1] / z), c: z / l };
  }
  function lookAt(p) { const v = p.map((a, i) => a - EYE[i]); cam.yaw = Math.atan2(v[0], v[1]); cam.pitch = Math.atan2(v[2], Math.hypot(v[0], v[1])); cam.vy = cam.vp = 0; }

  let drag = null, moved = 0; const pts = new Map(); let pinch = 0;
  function input(el, onTap) {
    el.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; moved = 0; cam.vy = cam.vp = 0; } else { pinch = 0; moved = 99; }
    });
    window.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) cam.fov = Math.max(42, Math.min(88, cam.fov * pinch / d)); pinch = d; return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, e.timeStamp - drag.t), s = 2 / (scale()[1] * H);
      moved += Math.abs(dx) + Math.abs(dy); cam.yaw -= dx * s; cam.pitch += dy * s;
      cam.vy = cam.vy * 0.6 - dx * s / dt * 0.4; cam.vp = cam.vp * 0.6 + dy * s / dt * 0.4; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    });
    const up = e => {
      if (!pts.delete(e.pointerId)) return;
      if (!pts.size) { if (drag && e.timeStamp - drag.t > 90) cam.vy = cam.vp = 0; if (drag && moved < 9 && e.type === 'pointerup') onTap(e.clientX, e.clientY); drag = null; }
      else { const q = [...pts.values()][0]; drag = { x: q[0], y: q[1], t: e.timeStamp }; }
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); cam.fov = Math.max(42, Math.min(88, cam.fov + e.deltaY * 0.04)); }, { passive: false });
    for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault());
  }
  return {
    cam, light, project, lookAt, input,
    init(canvas, images, frame) {
      cv = canvas; imgs = images; onFrame = frame; calm = matchMedia('(prefers-reduced-motion:reduce)').matches; setup(); resize();
      cv.addEventListener('webglcontextlost', e => e.preventDefault());
      cv.addEventListener('webglcontextrestored', setup);
    },
    run(on) { if (on === running) return; running = on; if (on) { last = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf); },
    openSafe(v) { safeOpen = v; },
    moved: () => moved, calm: () => calm,
  };
})();
