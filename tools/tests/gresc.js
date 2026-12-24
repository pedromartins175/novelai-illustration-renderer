// 🎮 The game window with its own street: what you do there becomes a turn of the story; the story's text is shown there
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME,VERSION}=require('./oneboot.js');
(async()=>{
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}});
  const errs=[]; P.on('pageerror',e=>errs.push(e.message));
  let dbg=null, replies=[], bodies=[], seq=0;
  await P.exposeFunction('__nodePost',(data)=>new Promise((res,rej)=>{ if(dbg){ const o=JSON.parse(data); o.dbg=dbg; dbg=null; data=JSON.stringify(o); } bodies.push(data); if(bodies.length>600) bodies.shift();
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('aborted',()=>{console.log('   (an answer was cut off)');rej(new Error('cut off'));});x.on('end',()=>{ replies.push(t); seq++; if(replies.length>600) replies.shift(); res(t); });}); r.on('error',rej); r.setTimeout(3000,()=>r.destroy(new Error('timeout'))); r.end(data); }));
  await P.evaluate(()=>{ window.__godotXhr=(o)=>window.__nodePost(o.data).then(t=>o.onload({status:200,responseText:t}),()=>o.onerror()); });
  const st=()=>P.evaluate(()=>window.__NAIIL.godot.state());
  await P.waitForTimeout(6000);
  let s=await st(); console.log('   bridge:',JSON.stringify({connected:s.connected,ver:s.ver,mode:s.mode}));
  ok(s.connected&&s.mode==='native'&&s.ver===VERSION,'connects without the map being open, and knows the window has its own street');
  dbg={day:{phase:'night',calls:9}}; await P.waitForTimeout(900);
  ok(await P.evaluate(()=>!window.__NAIIL.map3dHold),'the browser\'s own 3D view is left alone');
  const last=()=>JSON.parse(replies[replies.length-1]); const lastBody=()=>JSON.parse(bodies[bodies.length-1]);
  let b=lastBody(); console.log('   body:',JSON.stringify(b).slice(0,200));
  ok(b.native&&b.ready===true&&b.heroName==='Selka'&&!b.world&&!b.people,'it sends only the story\'s state (no town, no people): ready, hero '+b.heroName);
  const len0=await P.evaluate(()=>window.__NAIIL.storyText().length);
  ok(last().shown===len0,'the window knows the story up to here ('+last().shown+' of '+len0+')');
  const D=()=>last().dbg||{}; const R=()=>D().resc||{};
  const sent=()=>P.evaluate(()=>window.__sent.slice().map(String));
  const quiet=async()=>{ await P.waitForTimeout(900); await P.evaluate(()=>{ const p=document.createElement('p'); p.textContent='The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); for(let i=0;i<40;i++){ await P.waitForTimeout(300); if(i>8&&D().wait===false) break; } }; // (the page settles, the story's answer is in)
  let r, d, s0, all;
  dbg={zone:'street',goto:[75,103]}; await P.waitForTimeout(1500); r=R(); const base=D().people;
  ok(r.on===true&&r.st===''&&r.wait<=90&&r.wait>30,'at night, with a story listening, the first call is on its way (in '+r.wait+' s); '+base+' people in the town');
  const TOWN=['Riku Okabe','Marcus Vance','Tomas Abe','Jun Park','Daichi Mori','Hugo Tanabe','Goro Kumo','Mikio Hoshino','Leo Navarro','Fumio Arai','Dr. Seiji Mizuno','Isao Kato','Kazu Ibe','Akira Kisaragi','Noel Ibarra','Benji Oda'];
  // by itself
  dbg={rescue:'soon'}; await P.waitForTimeout(3500); r=R(); d=D();
  const LOW=['ramen','tailor','grill','sushi','bakery','home','bar'];
  ok(r.st==='calling'&&LOW.includes(r.lot)&&D().people===base+1,'then someone calls: '+r.n+', '+r.kind+' at '+r.lot+' ('+r.look+')');
  ok(Math.hypot(r.x-d.x,r.z-d.z)>25,'…not near you ('+Math.hypot(r.x-d.x,r.z-d.z).toFixed(0)+' m away)');
  ok(TOWN.includes(r.n)&&(D().known||{}).hidden.join()===r.res,'he is someone of the town, and not at his usual place meanwhile ('+r.n+')');
  ok((d.snd.call||0)>=1&&r.mark===true,'a whistle is heard and the yellow mark shows ('+d.snd.call+' calls, at the edge: '+r.edge+')');
  const c1=d.snd.call; await P.waitForTimeout(6000); ok(D().snd.call>c1,'…and he goes on calling ('+D().snd.call+')');
  // stuck
  dbg={rescue:{kind:'stuck',lot:'ramen'}}; await P.waitForTimeout(900); r=R();
  ok(r.kind==='stuck'&&r.lot==='ramen'&&Math.abs(r.y-10.775)<0.1&&r.x>60.6&&r.x<69.6&&r.z>18&&r.z<26,'stuck: on the roof of Kumo Ramen ('+r.x+','+r.y+','+r.z+')');
  s0=(await sent()).length; dbg={goto:[r.x+1.1,r.z+0.4,r.y+0.1]}; await P.waitForTimeout(900); ok(D().near==='npc','next to him, E is for him ('+D().near+')');
  dbg={act:1}; await quiet(); all=(await sent()).slice(s0); r=R();
  ok(all.length===1&&/stuck up on the roof of Kumo Ramen/.test(all[0])&&all[0].includes(r.n),'E: one turn for the story ('+String(all[0]).slice(0,110)+')');
  ok(r.st==='met'&&r.c.met===1&&r.book===1&&r.mark===false,'he is met: no mark any more, and he is in the record');
  s0=(await sent()).length; dbg={act:1}; await quiet(); all=(await sent()).slice(s0);
  ok(all.length===1&&/^.*Talk to /.test(all[0])&&R().st==='met','E again just talks to him ('+String(all[0]).slice(0,60)+')');
  dbg={goto:[75,103]}; await P.waitForTimeout(1200); ok(R().st==='met','walking off, he is still there for a while');
  dbg={rescue:'gone'}; await P.waitForTimeout(900); r=R();
  ok(r.st===''&&D().people===base&&r.wait>=59&&r.wait<=181,'then he is gone, and the next call is 1 to 3 minutes off ('+r.wait+' s)');
  // hurt, afraid
  dbg={rescue:{kind:'hurt',lot:'tailor'}}; await P.waitForTimeout(900); r=R();
  s0=(await sent()).length; dbg={goto:[r.x+1.1,r.z+0.4,r.y+0.1]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); all=(await sent()).slice(s0);
  ok(all.length===1&&/hurt up on the roof of Hoshi Tailor/.test(all[0])&&R().st==='met','hurt: told as that ('+String(all[0]).slice(0,90)+')');
  dbg={rescue:{kind:'afraid',lot:'sushi'}}; await P.waitForTimeout(900); r=R();
  ok(Math.abs(r.x-81.35)<0.1&&r.y>10,'afraid: at the edge over the street ('+r.x+','+r.y+')');
  s0=(await sent()).length; dbg={goto:[r.x+1.3,r.z,r.y+0.1]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); all=(await sent()).slice(s0);
  ok(all.length===1&&/crouches at the edge of the roof of Nami Sushi/.test(all[0]),'…told as that ('+String(all[0]).slice(0,90)+')');
  let sc=null; for(let i=0;i<14&&!sc;i++){ dbg={rescue:{kind:'afraid',lot:'bakery'}}; await P.waitForTimeout(500); if(R().y<9&&R().lot==='bakery') sc=R(); }
  ok(sc&&(Math.abs(sc.y-4.8)<0.1||Math.abs(sc.y-7.2)<0.1),'afraid at the bakery: sometimes on its scaffold ('+(sc?sc.x+','+sc.y+','+sc.z:'never')+')');
  if(sc){ s0=(await sent()).length; dbg={goto:[sc.x+0.5,sc.z+0.9,sc.y+0.1]}; await P.waitForTimeout(900); const y1=D().y; dbg={act:1}; await quiet(); all=(await sent()).slice(s0);
    ok(Math.abs(y1-sc.y)<0.2&&all.length===1&&/scaffold in front of/.test(all[0]),'…you can stand by him there, and it is told as the scaffold (y '+y1+': '+String(all[0]).slice(0,90)+')'); }
  // something lost
  dbg={goto:[75,103]}; await P.waitForTimeout(700); dbg={rescue:{kind:'lost',lot:'grill'}}; await P.waitForTimeout(900); r=R();
  ok(r.kind==='lost'&&Math.abs(r.y)<0.3&&Math.abs(r.x-70.7)<0.1&&r.thing&&Math.abs(r.thing.y-10.775)<0.1&&!r.thing.shown,'lost: he stands in the street, his '+(r.thing||{}).what+' is on the roof ('+JSON.stringify(r.thing)+')');
  dbg={goto:[r.x+1.4,r.z]}; await P.waitForTimeout(1200); ok(R().thing.shown===true,'near him, he points up (the mark goes to the '+r.thing.what+')');
  s0=(await sent()).length; dbg={act:1}; await quiet(); all=(await sent()).slice(s0);
  ok(all.length===1&&/Talk to/.test(all[0])&&R().st==='calling','E before fetching it: you talk, and he still waits');
  dbg={goto:[r.thing.x+0.8,r.thing.z+0.3,r.thing.y+0.1]}; await P.waitForTimeout(900); ok(D().near==='spot','up at the '+r.thing.what+', E is for it ('+D().near+')');
  s0=(await sent()).length; dbg={act:1}; await P.waitForTimeout(900); ok(R().thing.got===true&&(await sent()).length===s0,'E picks it up (no turn for that)');
  dbg={goto:[r.x+1.4,r.z]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); all=(await sent()).slice(s0);
  ok(all.length===1&&/back from the roof of Taka Grill/.test(all[0])&&R().st==='met','brought down to him: that is the turn ('+String(all[0]).slice(0,90)+')');
  // nobody comes
  dbg={goto:[75,103]}; await P.waitForTimeout(700); dbg={rescue:{kind:'stuck',lot:'ramen'}}; await P.waitForTimeout(900); r=R(); const bk=r.book, who=r.n;
  dbg={goto:[r.x+(r.x<65?3:-3),r.z,r.y+0.1]}; await P.waitForTimeout(700); s0=(await sent()).length; dbg={rescue:'late'}; await P.waitForTimeout(2500);
  ok(R().st==='calling'&&(await sent()).length===s0,'his time is up while you are with him: he stays');
  dbg={goto:[75,103]}; await quiet(); all=(await sent()).slice(s0); r=R();
  ok(all.length===1&&/unanswered/.test(all[0])&&(D().known||{}).hidden.length===0&&r.st===''&&r.c.missed===1&&r.book===bk+1&&D().people===base,'…and when you are not: he is gone, and the story hears that nobody came ('+String(all[0]).slice(0,90)+')');
  // R
  dbg={rescue:{kind:'stuck',lot:'ramen'}}; await P.waitForTimeout(900); dbg={rescue:'key'}; await P.waitForTimeout(900); r=R();
  ok(r.on===false&&r.st==='','R: the calls are off, and whoever was calling is gone');
  dbg={rescue:'soon'}; await P.waitForTimeout(3500); ok(R().st==='','…nobody calls while they are off');
  dbg={rescue:'key'}; await P.waitForTimeout(900); ok(R().on===true,'R again: on');
  // names the story has already
  await P.evaluate(()=>{ const o=window.__NAIIL.storyText; window.__NAIIL.storyText=()=>o()+' Haru and Mr. Ono, Daichi, Kenta and old Mori were there too.'; });
  await P.waitForTimeout(3500); dbg={rescue:'soon'}; await P.waitForTimeout(4000);
  console.log('   story ends:',await P.evaluate(()=>window.__NAIIL.storyText().slice(-50)), '| taken sent', bodies.map(x=>JSON.parse(x)).filter(x=>Array.isArray(x.taken)).length, '| asked', replies.slice(-40).filter(x=>/"names"/.test(x)).length);
  const tk=bodies.map(x=>JSON.parse(x)).filter(x=>Array.isArray(x.taken)); ok(tk.length>=1&&['haru','ono','daichi','kenta','mori'].every(n=>tk[tk.length-1].taken.map(z=>z.toLowerCase()).includes(n)),'the page tells the game which names the story has ('+(tk.length?tk[tk.length-1].taken.join(' '):'-')+')');
  const names=[]; for(let i=0;i<48;i++){ dbg={rescue:{kind:'stuck',lot:''}}; await P.waitForTimeout(320); if(R().n) names.push(R().n); }
  const uniq=[...new Set(names)]; ok(names.length>40&&uniq.length>=7&&uniq.every(n=>TOWN.includes(n)),'forty-eight calls: nobody who is not of the town ('+uniq.length+' of '+TOWN.length+' men; never '+TOWN.filter(n=>!uniq.includes(n)).join(', ')+')');
  dbg={goto:[72.0,31.5]}; await P.waitForTimeout(900); const by=[]; for(let i=0;i<20;i++){ dbg={rescue:{kind:'stuck',lot:''}}; await P.waitForTimeout(320); if(R().n) by.push(R().n); } ok(by.length>15&&!by.includes('Marcus Vance'),'beside Marcus Vance: it is never he who vanishes');
  dbg={rescue:'gone'}; await P.waitForTimeout(500); dbg={bond:{crowd:40}}; await P.waitForTimeout(700); dbg={known:'k'}; await P.waitForTimeout(900); const kt=(D().known||{}).text||''; ok((D().known||{}).n>=40&&!/Haru|\bOno\b|Daichi (?!Mori)|Kenta/.test(kt)&&kt.length>400,'…and new customers get none of the names the story has ('+(D().known||{}).n+' people)');
  await P.waitForTimeout(500);
  console.log('   godot log errors:', out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)).slice(0,4).join(' | ').slice(0,600));
  g.kill(); await browser.close();
})();
