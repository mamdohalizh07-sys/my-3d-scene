const { chromium } = require('playwright'); const fs=require('fs');
const FPS=30, OUT='/tmp/claude-0/s/780187162437/scratchpad/el/fr3'; const [wi,wn]=[+process.argv[2],+process.argv[3]]; const LIM=+process.argv[4]||1e9;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const p=await b.newPage({viewport:{width:600,height:900}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8124/elevator3d/index.html?export&w=1080'); await p.waitForFunction(()=>window.__ready,{timeout:900000});
const N=Math.min(LIM,Math.ceil(77*FPS)); let n=0; const t0=Date.now();
for(let f=wi;f<N;f+=wn){ const fn=`${OUT}/${String(f).padStart(5,'0')}.jpg`; if(fs.existsSync(fn)) continue;
 const b64=await p.evaluate(t=>{window.renderAt(t);return document.getElementById('out').toDataURL('image/jpeg',0.93).split(',')[1];},f/FPS);
 fs.writeFileSync(fn,Buffer.from(b64,'base64')); n++; if(n%50==0) console.log(wi, f, ((Date.now()-t0)/n/1000).toFixed(2)+'s/f'); }
console.log('done',wi); await b.close();})();
