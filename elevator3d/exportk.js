// usage: node export2.js workerIndex workerCount [outDir] [limit]
const { chromium } = require('playwright'); const fs = require('fs');
const FPS = 30, PAGE = 'http://localhost:8124/elevator3d/kitchen.html?export&w=1080';
const [wi, wn] = [+process.argv[2], +process.argv[3]]; const OUT = process.argv[4] || '/tmp/el2/fr'; const LIM = +process.argv[5] || 1e9;
const exe = fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
(async () => { fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ ...exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 600, height: 900 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(PAGE); await p.waitForFunction(() => window.__ready, { timeout: 900000 });
  const N = Math.min(LIM, Math.ceil(await p.evaluate(() => window.__DURATION) * FPS)); let n = 0; const t0 = Date.now();
  for (let f = wi; f < N; f += wn) { const fn = `${OUT}/${String(f).padStart(5, '0')}.jpg`; if (fs.existsSync(fn)) continue;
    const b64 = await p.evaluate(t => { window.renderAt(t); return document.getElementById('out').toDataURL('image/jpeg', 0.93).split(',')[1]; }, f / FPS);
    fs.writeFileSync(fn + '.tmp', Buffer.from(b64, 'base64')); fs.renameSync(fn + '.tmp', fn); n++; if (n % 50 == 0) console.log(wi, f, ((Date.now() - t0) / n / 1000).toFixed(2) + 's/f'); }
  console.log('done', wi); await b.close(); })();
