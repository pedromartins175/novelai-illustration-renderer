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
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('end',()=>{ replies.push(t); seq++; if(replies.length>600) replies.shift(); res(t); });}); r.on('error',rej); r.setTimeout(3000,()=>r.destroy(new Error('timeout'))); r.end(data); }));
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
  const D=()=>last().dbg||{}; const W=()=>D().work||{}; const Y=()=>D().day||{};
  const sent=()=>P.evaluate(()=>window.__sent.slice().map(String));
  const quiet=async()=>{ await P.waitForTimeout(900); await P.evaluate(()=>{ const p=document.createElement('p'); p.textContent='The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); for(let i=0;i<40;i++){ await P.waitForTimeout(300); if(i>8&&D().wait===false) break; } };
  const DESK={mart:[8.5,7.3],ramen:[6.9,3.2],laundry:[3.2,5.0],bar:[9.7,3.7]};
  const NAME={mart:'Mimasu Mart',ramen:'Kumo Ramen',laundry:'Awa Coin Laundry',bar:'Blue Hour Bar'};
  let w, s0, all;
  // a whole shift: every thing to do in turn; returns what E was for at each
  const shift=async(place)=>{ const seen=[]; dbg={zone:place,goto:DESK[place]}; await P.waitForTimeout(900); seen.push(D().near); dbg={act:1}; await P.waitForTimeout(900);
    for(let i=0;i<4&&W().on;i++){ const t=W(); await P.waitForTimeout(t.kind==='cust'?2600:300); dbg={goto:[t.x+(t.kind==='cust'?-0.9:0.3),t.z+0.2]}; await P.waitForTimeout(900); seen.push(t.kind+':'+D().near); dbg={act:1}; await P.waitForTimeout(900); }
    return seen; };
  dbg={goto:[75,90]}; await P.waitForTimeout(1500); w=W();
  ok(w.job===''&&w.money===12000&&/¥12,000$/.test(Y().label),'no job yet, ¥12,000 in the purse ('+Y().label+')');
  // getting the job
  dbg={zone:'mart',goto:DESK.mart}; await P.waitForTimeout(900); ok(D().near==='spot','at the counter of Mimasu Mart, E is for asking ('+D().near+')');
  s0=(await sent()).length; dbg={act:1}; await quiet(); all=(await sent()).slice(s0); w=W();
  ok(all.length===1&&/Ask for work at Mimasu Mart/.test(all[0])&&w.job==='mart','E: one turn, and the job is yours ('+String(all[0]).slice(0,60)+')');
  // the shift
  s0=(await sent()).length; const seen=await shift('mart'); await quiet(); all=(await sent()).slice(s0); w=W();
  ok(seen.join(' ')==='spot cust:npc point:spot cust:npc point:spot','the shift: start, a customer, the shelves, a customer, the floor ('+seen.join(' ')+')');
  ok(!w.on&&w.money===19500&&w.worked===true&&w.shifts===1,'all four done: ¥7,500 paid ('+w.purse+')');
  ok(all.length===1&&/Work the morning shift at Mimasu Mart/.test(all[0]),'…told to the story in one turn ('+String(all[0]).slice(0,70)+')');
  ok(Y().phase==='afternoon','…and the morning is over: afternoon ('+Y().label+')');
  dbg={goto:DESK.mart}; await P.waitForTimeout(900); ok(D().near!=='spot','in the afternoon the counter has nothing for you ('+D().near+')');
  // not turning up
  dbg={zone:'street',goto:[75,90]}; await P.waitForTimeout(700); dbg={day:{phase:'morning',day:2}}; await P.waitForTimeout(700); s0=(await sent()).length; dbg={day:{t:358.5}}; await P.waitForTimeout(3000); await quiet(); all=(await sent()).slice(s0); w=W();
  ok(Y().phase==='afternoon'&&w.misses===1&&w.money===19500&&all.length===1&&/Not go to work at Mimasu Mart/.test(all[0]),'a morning without going: no pay, and the story hears of it ('+String(all[0]).slice(0,60)+')');
  // walking out
  dbg={day:{phase:'morning',day:3}}; await P.waitForTimeout(700); dbg={zone:'mart',goto:DESK.mart}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(3600); let t=W();
  dbg={goto:[t.x-0.9,t.z+0.2]}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900); const mid=W().i; s0=(await sent()).length;
  dbg={zone:'street'}; await P.waitForTimeout(1200); await quiet(); all=(await sent()).slice(s0); w=W();
  ok(mid===1&&!w.on&&w.money===21000&&all.length===1&&/Work the morning shift/.test(all[0])&&Y().phase==='afternoon','walking out after one thing: ¥1,500, told, and the morning is over ('+w.purse+')');
  // the other three places: asked, and a whole shift each
  let dn=4;
  for(const pl of ['ramen','laundry','bar']){ dbg={zone:'street'}; await P.waitForTimeout(500); dbg={day:{phase:'morning',day:dn++}}; await P.waitForTimeout(700); dbg={zone:pl,goto:DESK[pl]}; await P.waitForTimeout(900); s0=(await sent()).length; dbg={act:1}; await quiet(); const got=W().job, m0=W().money, askt=(await sent()).slice(s0);
    const sn=await shift(pl); await quiet(); w=W();
    ok(got===pl&&/leave|Ask for work/.test(String(askt[0]))&&sn.filter(x=>/cust:npc|point:spot/.test(x)).length===4&&w.money===m0+7500,NAME[pl]+': taken on, four things done, paid ('+sn.slice(1).join(' ')+'; '+w.purse+')'); }
  // Sunday: the day off, the rent
  dbg={zone:'street'}; await P.waitForTimeout(500); dbg={work:{money:20000},day:{phase:'night',day:6}}; await P.waitForTimeout(700); dbg={zone:'home',goto:[1.6,1.6]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); w=W();
  ok(Y().day===7&&Y().wd==='Sunday'&&w.money===2000&&w.debt===0,'Sunday morning: the rent of ¥18,000 is paid ('+w.purse+')');
  dbg={zone:'street'}; await P.waitForTimeout(500); dbg={zone:'bar',goto:DESK.bar}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900);
  ok(!W().on,'…and no shift on your day off');
  s0=(await sent()).length; const ms0=W().misses; dbg={zone:'street'}; await P.waitForTimeout(500); dbg={day:{t:358.5}}; await P.waitForTimeout(3000); await P.waitForTimeout(1500);
  ok(W().misses===ms0&&Y().phase==='afternoon'&&(await sent()).length===s0,'a Sunday morning without work is no missed shift');
  dbg={work:{money:5000},day:{phase:'night',day:13}}; await P.waitForTimeout(700); dbg={zone:'home',goto:[1.6,1.6]}; await P.waitForTimeout(900); s0=(await sent()).length; dbg={act:1}; await quiet(); await quiet(); all=(await sent()).slice(s0); w=W();
  ok(Y().day===14&&w.money===0&&w.debt===13000&&all.some(x=>/Fail to pay the rent/.test(x)),'a Sunday without the rent: ¥13,000 owed, and the story hears of it ('+w.purse+'; '+all.length+' turns)');
  // things cost money
  dbg={zone:'street'}; await P.waitForTimeout(500); dbg={work:{money:1000}}; await P.waitForTimeout(500); dbg={zone:'ramen',goto:[3.4,3.75]}; await P.waitForTimeout(900); s0=(await sent()).length; dbg={act:1}; await quiet(); all=(await sent()).slice(s0); w=W();
  ok(all.length===1&&w.money===100,'a bowl of ramen: ¥900 ('+w.purse+')');
  s0=(await sent()).length; dbg={act:1}; await P.waitForTimeout(1500); ok((await sent()).length===s0&&W().money===100,'…and without the money, no bowl and no turn');
  await P.waitForTimeout(500);
  console.log('   godot log errors:', out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)).slice(0,4).join(' | ').slice(0,600));
  g.kill(); await browser.close();
})();
