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
  ok(await P.evaluate(()=>!window.__NAIIL.map3dHold),'the browser\'s own 3D view is left alone');
  const last=()=>JSON.parse(replies[replies.length-1]); const lastBody=()=>JSON.parse(bodies[bodies.length-1]);
  let b=lastBody(); console.log('   body:',JSON.stringify(b).slice(0,200));
  ok(b.native&&b.ready===true&&b.heroName==='Selka'&&!b.world&&!b.people,'it sends only the story\'s state (no town, no people): ready, hero '+b.heroName);
  const len0=await P.evaluate(()=>window.__NAIIL.storyText().length);
  ok(last().shown===len0,'the window knows the story up to here ('+last().shown+' of '+len0+')');
  const D=()=>last().dbg||{}; const Y=()=>D().day||{}; const R=()=>D().resc||{};
  const sent=()=>P.evaluate(()=>window.__sent.slice().map(String));
  const quiet=async()=>{ await P.waitForTimeout(900); await P.evaluate(()=>{ const p=document.createElement('p'); p.textContent='The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); for(let i=0;i<40;i++){ await P.waitForTimeout(300); if(i>8&&D().wait===false) break; } };
  let y, d, s0, all;
  dbg={zone:'street',goto:[75,90]}; await P.waitForTimeout(1500); y=Y(); d=D();
  ok(y.day===1&&y.wd==='Monday'&&y.phase==='morning'&&y.t>0&&y.t<60,'it begins on the morning of day 1, a Monday ('+y.label+')');
  ok(/^Day 1 · Monday · Morning · /.test(y.label),'…written in the corner ('+y.label+')');
  const t0=y.t; await P.waitForTimeout(2000); ok(Y().t>t0+1.2,'the clock runs ('+t0+' → '+Y().t+')');
  ok(d.mood.time==='dawn'||d.mood.time==='day','early morning: dawn turning to day ('+d.mood.time+')');
  dbg={day:{t:200}}; await P.waitForTimeout(900); ok(D().mood.time==='day','later in the morning it is day');
  // the story is told the day with a turn, and does not set it
  s0=(await sent()).length; dbg={goto:[70.8,31.5]}; await P.waitForTimeout(900); dbg={act:1}; await quiet();
  const fl=await P.evaluate(()=>{ try{ return window.__lively&&window.__lively[window.__lively.length-1]; }catch(e){ return null; } });
  ok((await sent()).length===s0+1,'a turn by day goes to the story as before');
  ok(/morning of day 1, a Monday/.test(Y().line),'…with the clock\'s line ('+Y().line+')');
  // nobody calls by day
  dbg={rescue:'soon'}; await P.waitForTimeout(4000); ok(R().st===''&&Y().calls===0,'by day nobody calls for help');
  // the morning ends by itself; G lets the afternoon pass
  dbg={day:{t:358}}; await P.waitForTimeout(3500); y=Y(); ok(y.phase==='afternoon'&&y.t<4,'after its time the morning turns into the afternoon by itself ('+y.label+')');
  dbg={day:'g'}; await P.waitForTimeout(900); ok(Y().phase==='afternoon','G standing in the street does nothing');
  dbg={day:{t:300}}; await P.waitForTimeout(900); ok(D().mood.time==='day'&&Y().part==='afternoon','mid-afternoon: still day');
  dbg={day:{t:370}}; await P.waitForTimeout(900); ok(Y().part==='evening'&&(D().mood.time==='dusk'||D().mood.time==='day'),'towards its end: evening, the light going ('+Y().label+', '+D().mood.time+')');
  dbg={day:{t:300},goto:[98.1,99.0]}; await P.waitForTimeout(800); dbg={act:1}; await P.waitForTimeout(900); const sat=D().sat;
  dbg={day:'g'}; await P.waitForTimeout(1200); y=Y();
  ok(sat==='bench'&&y.phase==='night'&&y.calls>=1&&y.calls<=3&&D().mood.time==='night','sitting on a bench, G lets the time pass: night, with '+y.calls+' call(s) to come ('+y.label+')');
  dbg={act:1}; await P.waitForTimeout(600);
  // the night: they call now, so many, then the street is quiet
  dbg={day:{calls:1},goto:[75,90]}; await P.waitForTimeout(700); dbg={rescue:'soon'}; await P.waitForTimeout(4000); let r=R(); y=Y();
  ok(r.st==='calling'&&y.calls===0&&y.made===1,'at night someone calls ('+r.n+'; '+y.calls+' more tonight)');
  dbg={rescue:{kind:'stuck',lot:'ramen'}}; await P.waitForTimeout(900); r=R();
  dbg={goto:[r.x+1.2,r.z+0.3,r.y+0.1]}; await P.waitForTimeout(900); console.log('   at him:',JSON.stringify({near:D().near,wait:D().wait,x:D().x,y:D().y,z:D().z,r:[r.x,r.y,r.z,r.kind]})); s0=(await sent()).length; dbg={act:1}; await quiet(); console.log('   after:',JSON.stringify(R()).slice(0,200), (await sent()).slice(-1));
  dbg={goto:[75,103]}; await P.waitForTimeout(900); dbg={rescue:'gone'}; await P.waitForTimeout(1500); y=Y();
  ok(R().st===''&&y.met===1&&y.quiet===true,'after the last one of the night the street is quiet (met '+y.met+')');
  dbg={rescue:'soon'}; await P.waitForTimeout(3500); ok(R().st==='','…and nobody else calls tonight');
  // bed
  dbg={zone:'home',goto:[1.6,1.6]}; await P.waitForTimeout(900); ok(D().near==='spot','at home, at the bed ('+D().near+')');
  s0=(await sent()).length; dbg={act:1}; await quiet(); all=(await sent()).slice(s0); y=Y();
  ok(all.length===1&&/Go to bed/.test(all[0])&&y.day===2&&y.wd==='Tuesday'&&y.phase==='morning','E at the bed at night: one turn, and it is the morning of day 2, a Tuesday ('+y.label+')');
  dbg={act:1}; await P.waitForTimeout(900); y=Y(); ok(y.phase==='afternoon'&&y.day===2&&(await sent()).length===s0+1,'E at the bed by day only lets the time pass, without a turn ('+y.label+')');
  // going to bed while someone calls
  dbg={zone:'street',goto:[75,90]}; await P.waitForTimeout(700); dbg={day:{phase:'night',calls:2}}; await P.waitForTimeout(700); dbg={rescue:'soon'}; await P.waitForTimeout(4000); const who=R().n, bk=R().book;
  dbg={zone:'home',goto:[1.6,1.6]}; await P.waitForTimeout(900); s0=(await sent()).length; dbg={act:1}; await quiet(); all=(await sent()).slice(s0); y=Y(); r=R();
  ok(!!who&&all.length===1&&/Go to bed/.test(all[0])&&r.st===''&&r.book===bk+1&&y.day===3,'bed while '+who+' is still calling: he is left unanswered, in the same one turn (day '+y.day+')');
  // no bed at all
  dbg={day:{phase:'night',calls:0}}; await P.waitForTimeout(700); dbg={day:{t:838}}; s0=(await sent()).length; await quiet(); all=(await sent()).slice(s0); y=Y();
  ok(all.length===1&&/Stay up until morning/.test(all[0])&&y.day===4&&y.phase==='morning','a night without bed: the morning comes anyway, and the story hears of it ('+y.label+')');
  // the week, the weather
  dbg={day:{day:7}}; await P.waitForTimeout(900); y=Y(); ok(y.wd==='Sunday'&&y.off===true&&/day off/.test(y.line),'day 7 is a Sunday, her day off ('+y.line+')');
  dbg={day:{day:8}}; await P.waitForTimeout(900); ok(Y().wd==='Monday'&&Y().off===false,'day 8 is a Monday again');
  const sk0=Y().sky; dbg={day:'sky'}; await P.waitForTimeout(900); y=Y(); ok(y.sky!==sk0&&D().mood.sky===y.sky&&y.phase==='morning','N changes the weather only ('+sk0+' → '+y.sky+', still '+y.phase+')');
  // a run against the clock: the day waits
  dbg={zone:'street',goto:[77.0,81.5]}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900); const tA=Y().t; await P.waitForTimeout(2500); const tB=Y().t; dbg={course:'x'}; await P.waitForTimeout(1500);
  ok((D().crs||{}).run===''&&Math.abs(tB-tA)<0.2&&Y().t>tB+0.5,'during a run against the clock the day waits ('+tA+' → '+tB+', then '+Y().t+')');
  await P.waitForTimeout(500);
  console.log('   godot log errors:', out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)).slice(0,4).join(' | ').slice(0,600));
  g.kill(); await browser.close();
})();
