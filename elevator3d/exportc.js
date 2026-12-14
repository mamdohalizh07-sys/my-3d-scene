// usage: node exportc.js workerIndex workerCount [outDir] [limit]
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const fs = require('fs');
const FPS = 30, PAGE = 'http://localhost:8124/elevator3d/camels.html?export&w=' + (process.env.W || 1080);
const [wi, wn] = [+process.argv[2], +process.argv[3]]; const OUT = process.argv[4] || '/tmp/cm/fr'; const LIM = +process.argv[5] || 1e9;
const exe = fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
(async () => { fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ ...exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 600, height: 900 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(PAGE); await p.waitForFunction(() => window.__ready, { timeout: 900000 });
  if (wi === 0) fs.writeFileSync(OUT + '/../camels_cues.json', JSON.stringify(await p.evaluate(() => window.__cues())));
  const N = Math.min(LIM, Math.ceil(await p.evaluate(() => window.__DURATION) * FPS)); let n = 0; const t0 = Date.now();
  for (let f = wi; f < N; f += wn) { const fn = `${OUT}/${String(f).padStart(5, '0')}.jpg`; if (fs.existsSync(fn)) continue;
    const b64 = await p.evaluate(t => { window.renderAt(t); return document.getElementById('out').toDataURL('image/jpeg', 0.93).split(',')[1]; }, f / FPS);
    fs.writeFileSync(fn + '.tmp', Buffer.from(b64, 'base64')); fs.renameSync(fn + '.tmp', fn); n++; if (n % 50 == 0) console.log(wi, f, ((Date.now() - t0) / n / 1000).toFixed(2) + 's/f'); }
  console.log('done', wi); await b.close(); })();
