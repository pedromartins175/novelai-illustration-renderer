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
  const D=()=>last().dbg||{}; const C=()=>D().crs||{};
  const sent=()=>P.evaluate(()=>window.__sent.slice().map(String));
  const E=Math.PI/2, N=Math.PI, W=-Math.PI/2, S=0;
  const ROUTES={dash:{start:[77.0,81.5],rings:[[78.7,1.9,78.4],[77.3,1.1,70.0],[79.7,1.1,68.6],[79.7,1.1,62.4],[77.3,1.1,59.8],[79.1,1.1,56.5],[82.0,1.1,48.8],[91.4,1.1,48.8]]},
    scaffold:{start:[77.6,74.5],rings:[[79.6,3.3,74.5],[79.6,5.7,73.5],[79.6,8.1,75.5],[79.6,10.5,73.5],[83.6,11.7,73.6],[84.9,11.4,67.0],[81.6,8.4,66.0],[77.8,1.1,65.5]]},
    roofs:{start:[71.8,56.35],rings:[[70.05,3.35,56.35],[70.05,5.43,57.9],[70.05,7.5,56.35],[70.05,9.6,57.9],[67.6,11.7,59.0],[65.1,13.75,62.4],[66.6,15.8,62.5],[66.6,17.9,64.2],[63.2,17.9,68.8],[65.1,17.9,63.9],[65.1,11.7,58.5],[65.1,13.25,55.6],[65.1,14.8,51.0]]}};
  const through=async(id,from,pause)=>{ const rr=ROUTES[id].rings; for(let i=from;i<rr.length;i++){ dbg={goto:[rr[i][0],rr[i][2],rr[i][1]-0.9]}; await P.waitForTimeout(pause||450); } };
  let c, d, s0=(await sent()).length;
  dbg={zone:'street',goto:[75,90]}; await P.waitForTimeout(1200); c=C();
  ok(c.run===''&&Object.keys(c.best).length===0&&c.label==='','no run is on, no times yet');
  // the easy one, start to end
  dbg={goto:ROUTES.dash.start}; await P.waitForTimeout(900); ok(D().near==='spot','at the flag of the Street Dash, E is for the run ('+D().near+')');
  dbg={act:1}; await P.waitForTimeout(1500); c=C(); d=D();
  ok(c.run==='dash'&&c.i===0&&c.n===8&&c.t===0&&c.going===false&&c.ring===true,'E: the run is on, at ring 1 of 8, and the clock waits ('+JSON.stringify({i:c.i,t:c.t,going:c.going})+')');
  ok(/Street Dash\s+ring 1 of 8\s+0:00\.00/.test(c.label)&&/Z · back to the start\s+X · give up/.test(c.label),'…and it says so at the top ('+c.label.replace(/\n/g,' / ')+')');
  await P.waitForTimeout(1500); ok(C().t===0,'standing still, no time passes');
  dbg={to:[77.0,80.0]}; await P.waitForTimeout(1200); c=C(); ok(c.going===true&&c.t>0.5&&c.t<1.6,'with the first step the clock runs ('+c.t+' s)');
  dbg={goto:[78.7,78.4,1.0]}; await P.waitForTimeout(600); c=C(); ok(c.i===1&&(D().snd.ring||0)===1,'through the first ring: on to the second, with a chime ('+c.i+')');
  dbg={goto:[75,75]}; await P.waitForTimeout(1500); ok(C().i===1&&C().run==='dash','off the way, nothing is lost but time');
  await through('dash',1); await P.waitForTimeout(600); c=C(); const t1=c.last.t;
  ok(c.run===''&&c.last.id==='dash'&&c.last.new===true&&Math.abs(c.best.dash-t1)<0.011&&t1>3,'the last ring ends it: '+t1+' s, your first time, kept as the best');
  ok(/Street Dash – 0:\d\d\.\d\d\s+·\s+your first time/.test(c.label)&&(D().snd.finish||0)===1,'…shown at the top, with a little fanfare ('+c.label+')');
  // again, slower, then faster
  dbg={goto:ROUTES.dash.start}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900); dbg={to:[77.0,80.0]}; await P.waitForTimeout(3000);
  dbg={goto:[78.7,78.4,1.0]}; await P.waitForTimeout(600); c=C(); ok(/^\+\d+\.\d\d s$/.test(c.note)&&c.label.includes(c.note),'slower at the first ring than the best run: it says how much ('+c.note+')');
  await through('dash',1,700); await P.waitForTimeout(600); c=C();
  ok(c.last.new===false&&Math.abs(c.best.dash-t1)<0.011&&/behind your best/.test(c.label),'a slower run does not replace the best ('+c.last.t+' against '+c.best.dash+')');
  dbg={goto:ROUTES.dash.start}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900);
  dbg={goto:[78.7,78.4,1.0]}; await P.waitForTimeout(450); const n2=C().note; await through('dash',1,330); await P.waitForTimeout(600); c=C();
  ok(/^−/.test(n2)&&c.last.new===true&&c.best.dash<t1&&/new best/.test(c.label),'a faster one does ('+n2+' at ring 1; '+c.best.dash+' s: '+c.label+')');
  // Z and X
  dbg={goto:ROUTES.dash.start}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900); dbg={goto:[78.7,78.4,1.0]}; await P.waitForTimeout(500); dbg={goto:[76,72]}; await P.waitForTimeout(900);
  dbg={course:'z'}; await P.waitForTimeout(900); c=C(); d=D();
  ok(c.run==='dash'&&c.i===0&&c.t===0&&Math.abs(d.x-77.0)<0.1&&Math.abs(d.z-81.5)<0.1,'Z: back at the line, ring 1, the clock at nothing');
  dbg={course:'x'}; await P.waitForTimeout(900); c=C(); ok(c.run===''&&c.last.t===-1,'X: the run is over, without a time');
  dbg={goto:ROUTES.dash.start}; await P.waitForTimeout(900); ok(D().near==='spot','…and the flag can be used again');
  // the other two: every ring in turn
  for(const id of ['scaffold','roofs']){ dbg={goto:ROUTES[id].start}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900); const on=C().run; await through(id,0); await P.waitForTimeout(700); c=C();
    ok(on===id&&c.run===''&&c.last.id===id&&c.best[id]>2,id+': '+ROUTES[id].rings.length+' rings, a time at the end ('+c.best[id]+' s)'); }
  // nothing of it goes to the story; nobody calls meanwhile
  ok((await sent()).length===s0,'up on roofs during runs: nothing was told to the story ('+((await sent()).length-s0)+' turns)');
  dbg={goto:ROUTES.roofs.start}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900); dbg={rescue:'soon'}; await P.waitForTimeout(4000);
  ok(C().run==='roofs'&&(D().resc||{}).st==='','during a run nobody calls for help');
  dbg={goto:[66.6,64.2,25.0]}; await P.waitForTimeout(3500); d=D();
  ok(d.landed==='bad'&&(await sent()).length===s0,'a bad fall during a run is not told either ('+d.landed+')');
  dbg={course:'x'}; await P.waitForTimeout(5000); ok((D().resc||{}).st==='calling','…and afterwards the calls come again');
  dbg={rescue:'key'}; await P.waitForTimeout(600);
  // the ways that were not tried before: the front of Hoshi Tailor, the wall of the laundry
  const climbTo=async(from,face,to,want,what)=>{ dbg={jump:false,goto:from,face}; await P.waitForTimeout(800); dbg={jump:true,to}; await P.waitForTimeout(1100); const h=D().pk; dbg={jump:false,up:1}; await P.waitForTimeout(2000); const d=D(); ok((h==='hang'||h==='climb')&&Math.abs(d.y-want)<0.08&&d.ground,what+' ('+h+', y '+d.y+')'); };
  await climbTo([71.7,56.35],W,[70.9,56.35],2.45,'Hoshi Tailor from the street: the first grating');
  await climbTo([70.05,56.35,2.5],S,[70.05,56.8],4.531,'…the second');
  await climbTo([70.05,57.9,4.6],N,[70.05,57.4],6.613,'…the third');
  await climbTo([70.05,56.35,6.7],S,[70.05,56.8],8.694,'…the fourth');
  await climbTo([70.05,57.9,8.75],W,[69.95,57.9],10.775,'…and its roof');
  await climbTo([65.1,56.5,10.85],N,[65.1,56.1],12.325,'from that roof up the wall of the laundry: the air conditioner');
  await climbTo([65.1,55.35,12.4],N,[65.1,55.2],13.875,'…and the roof of the laundry');
  dbg={goto:[65.1,63.6,17.0],face:N}; await P.waitForTimeout(700); dbg={to:[65.1,58.5],rollkey:true}; await P.waitForTimeout(2600); d=D();
  ok(d.ground&&Math.abs(d.y-10.775)<0.1&&d.z<61.5&&d.landed!=='bad','off the roof of Sora Cafe down onto Hoshi Tailor, with C held: no bad fall ('+d.landed+', y '+d.y+', z '+d.z+')');
  dbg={rollkey:false}; await P.waitForTimeout(500);
  console.log('   godot log errors:', out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)).slice(0,4).join(' | ').slice(0,600));
  g.kill(); await browser.close();
})();
