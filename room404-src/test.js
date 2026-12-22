const {chromium,devices}=require('playwright');const fs=require('fs');
const url=process.argv[2],tag=process.argv[3]||'a',devn=process.argv[4]||'iPhone 13',shots=process.argv[5]!=='noshot';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({...devices[devn],deviceScaleFactor:1});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push('PE '+e.stack));p.on('console',m=>{if(m.type()==='error')errs.push('CE '+m.text())});p.on('requestfailed',r=>errs.push('RF '+r.url().slice(0,100)));
const ok=(n,v)=>console.log(v?'ok  ':'FAIL',n);const sh=n=>shots?p.screenshot({path:`s/${tag}_${n}.png`}):0;const E=f=>p.evaluate(f);const W=ms=>p.waitForTimeout(ms);
const tap=s=>p.locator(s).first().click({timeout:8000});
const look=id=>p.evaluate(id=>{const s=SPOTS.find(q=>q.id===id);Room.lookAt(s.p)},id);
const go=async id=>{await look(id);await W(250);const q=await p.evaluate(id=>{const s=spotEls.find(q=>q.id===id);return[s.x,s.y]},id);await p.mouse.click(q[0],q[1]);await p.waitForSelector('#view',{timeout:4000})};
const back=async()=>{await tap('#view .back');await W(120)};
const overflow=async n=>{const o=await E(()=>{const w=innerWidth;return [...document.querySelectorAll('button,p,h1,h2,.paper,.brk,.moons,.wheels,.pad,.tiles,.rot')].filter(e=>{if(e.closest('#spots,.sc'))return false;const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>w+1)}).map(e=>e.tagName+'.'+e.className)});if(o.length)console.log('FAIL overflow',n,o)};
await p.goto(url);await sh('00load');await p.waitForSelector('#newg',{timeout:60000});await W(400);await sh('01title');await overflow('title');
await tap('#newg');await W(2500);await sh('02intro');await tap('#skip');await W(900);await sh('03dark');
ok('timer starts',await E(()=>S.left<1800000&&S.left>1790000));
// gating
await look('clock');await W(200);{const q=await E(()=>{const s=spotEls.find(q=>q.id==='clock');return[s.x,s.y]});await p.mouse.click(...q)}await W(200);ok('dark gate',!await p.$('#view'));
// drag pans
const y0=await E(()=>Room.cam.yaw);await p.mouse.move(200,400);await p.mouse.down();await p.mouse.move(120,400,{steps:5});await p.mouse.up();ok('drag pans',await E(()=>Room.cam.yaw)>y0+.05&&!await p.$('#view'));
await go('letter');await sh('04letter');await back();
await go('panel');ok('no fuse btn',!await p.$('#putfuse'));await back();
await go('night');await sh('05night');await tap('#takefuse');await back();
await go('panel');await tap('#putfuse');await tap('.brk button >> nth=0');await tap('#go');ok('wrong load rejected',!await E(()=>S.power));for(const i of[3,6])await tap(`.brk button >> nth=${i}`);await sh('06panel');await overflow('panel');await tap('#go');await W(1200);ok('p1',await E(()=>S.power&&!!S.solved.power));
for(const f of['clock','radio','moons','window']){await look(f);await W(250);await sh('07lit_'+f)}
await go('keypad');ok('keypad gated',!await p.$('.pad'));await back();
await go('clock');await tap('#go');ok('wrong time',!await E(()=>S.solved.clock));await tap('#sh button >> nth=0');for(let i=0;i<21;i++)await tap('#sm button >> nth=0');await sh('08clock');await overflow('clock');await tap('#go');ok('p2',await E(()=>!!S.solved.clock&&has('key')));await back();
await go('drawer');await tap('#unlock');await sh('09tiles');await overflow('tiles');for(let i=0;i<9;i++){const j=await p.evaluate(i=>S.tiles.indexOf(i),i);if(j!==i){await tap(`.tiles button >> nth=${i}`);await tap(`.tiles button >> nth=${j}`)}}await W(700);await sh('10page');ok('p3',await E(()=>!!S.solved.page));await back();
await go('phone');for(const n of'3152'){await tap(`[data-n="${n}"]`);await W(800)}await W(1200);ok('phone gated',!await E(()=>S.solved.phone));await back();
await go('radio');await sh('11radio');await overflow('radio');{const bb=await p.locator('.band').boundingBox();await p.mouse.move(bb.x+300,bb.y+40);await p.mouse.down();await p.mouse.move(bb.x+60,bb.y+40,{steps:6});await p.mouse.up()}
for(let i=0;i<120&&await E(()=>S.freq)!==1010;i++)await tap(await E(()=>S.freq)<1010?'#up':'#dn');await p.waitForFunction(()=>S.solved.radio,null,{timeout:20000});await W(300);await sh('12radio');ok('p4',true);await back();
await go('phone');for(const n of'3152'){await tap(`[data-n="${n}"]`);await W(850)}await sh('13phone');await overflow('phone');await p.waitForFunction(()=>S.solved.phone,null,{timeout:9000});ok('p5',true);await W(200);await sh('14call');await back();
await go('moons');await sh('15moons');await overflow('moons');await tap('[data-m=m5]');await W(500);ok('decoy resets',!await p.$('.moons .on'));for(const m of['m1','m2','m3','m4'])await tap(`[data-m=${m}]`);await W(700);ok('p6',await E(()=>!!S.solved.moons));await sh('16niche');await tap('#takeuv');
// save & resume
await W(200);await p.reload();await p.waitForSelector('#cont',{timeout:60000});await W(300);await sh('17resume');await overflow('resume');await tap('#cont');await W(500);ok('resume state',await E(()=>has('uv')&&S.power&&Object.keys(S.solved).length===6));
await tap('#torch');await go('safe');await tap('#go');await back();
await go('panel');await tap('#main');await W(900);for(let i=0;i<4;i++){await p.evaluate(i=>Room.lookAt(GLOW[i].p),i);await W(1100);await sh('18glow'+i)}ok('p7',await E(()=>!!S.solved.glow));
await go('panel');await tap('#main');await W(800);
await go('safe');const nums=[7,3,8,5];for(let i=0;i<4;i++)for(let k=0;k<nums[i];k++)await tap(`[data-i="${i}"][data-d="1"]`);await sh('19safe');await overflow('safe');await tap('#go');await W(300);ok('p8',await E(()=>!!S.solved.safe));await sh('20safeopen');await tap('#lg');await W(200);await overflow('ledger');
for(const n of['نبيل','هالة','فارس','مريم','سعاد'])await tap(`[data-g="${n}"]`);await sh('21ledger');await tap('#go');ok('wrong names',!await E(()=>S.solved.ledger));for(const[r,n]of[[401,'هالة'],[402,'نبيل'],[403,'فارس'],[404,'مريم'],[405,'سعاد']]){await tap(`[data-r="${r}"]`);if(await p.evaluate(r=>S.names[r],r)!==n)await tap(`[data-g="${n}"]`)}
await tap('#go');ok('p9',await E(()=>!!S.solved.ledger));await W(200);await sh('22last');await back();await back();
await go('keypad');for(const n of'1111')await tap(`[data-k="${n}"]`);await tap('[data-k=OK]');for(const n of'4274')await tap(`[data-k="${n}"]`);await sh('23keypad');await overflow('keypad');await tap('[data-k=OK]');await p.waitForSelector('#choice');await W(1000);await sh('24choice');await overflow('choice');ok('p10',await E(()=>!!S.solved.door));ok('truth locked, ev='+await E(()=>S.ev.length),await p.locator('#e3').isDisabled()&&await E(()=>S.ev.length===8));
await tap('#e0');
await go('mirror');{const bb=await p.locator('#fog').boundingBox();await sh('25mirror');await p.mouse.move(bb.x+5,bb.y+10);await p.mouse.down();for(let y=10;y<bb.height;y+=26){await p.mouse.move(bb.x+5,bb.y+y,{steps:4});await p.mouse.move(bb.x+bb.width-5,bb.y+y,{steps:10})}await p.mouse.up();await sh('26mirror')}await back();
await go('tv');for(let i=0;i<5;i++)await tap('#p');await W(400);await sh('27tv');await back();
await go('case');await tap('.latch button >> nth=0');await tap('.latch button >> nth=1');await W(200);await sh('28case');await back();
await go('shelf');await tap('[data-y="1984"]');await W(200);await sh('29shelf');await overflow('shelf');await back();
await go('window');await sh('30window');await back();ok('12 evidence',await E(()=>S.ev.length===12));
await tap('#evb');await W(300);await sh('31evidence');await tap('.sheet header button');await tap('#hib');await W(200);await tap('.sheet header button');await tap('#pau');await W(300);const l1=await E(()=>S.left);await W(900);ok('pause stops timer',await E(()=>S.left)===l1);await sh('32pause');await tap('#c');
// three endings from the same state
const st=await E(()=>JSON.stringify(S));
for(const[i,k]of[[1,'exit'],[2,'stay'],[3,'truth']]){await p.evaluate(s=>{document.querySelectorAll('#end').forEach(n=>n.remove());S=JSON.parse(s);enter()},st);await look('door');await W(300);const q=await E(()=>{const s=spotEls.find(q=>q.id==='door');return[s.x,s.y]});await p.mouse.click(...q);await tap('#e'+i);await W(1100);await sh('33end_'+k);await overflow('end');ok('ending '+k,await E(()=>meta.endings.length)===i&&!await E(()=>localStorage.getItem('room404.save')))}
await tap('#home');await W(400);await sh('34home');await tap('#newg');await tap('#skip');await W(300);
// hints
const l0=await E(()=>S.left);await tap('#hib');for(let i=0;i<3;i++)await tap('#hb');await W(200);await sh('35hints');const l2=await E(()=>S.left);ok('hints cost',Math.abs(l0-l2-210000)<6000&&!await p.$('#hb'));await tap('.sheet header button');
await E(()=>{S.left=1500});await W(300);await sh('36low');await p.waitForSelector('#end.lose',{timeout:5000});await W(1000);await sh('37lose');ok('lose',true);await tap('#again');ok('restart',!!await p.waitForSelector('#intro'));
console.log(errs.length?'ERRORS '+[...new Set(errs)].join('\n'):'no console errors');await b.close()})().catch(e=>{console.log('CRASH',e.message.slice(0,500));process.exit(1)})
