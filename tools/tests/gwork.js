// 🎮 The game window with its own street: what you do there becomes a turn of the story; the story's text is shown there
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME,VERSION}=require('./oneboot.js');
(async()=>{
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}}); await require('./oneboot.js').plainMoves(P);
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
  const D=()=>last().dbg||{}; const W=()=>D().work||{}; const Y=()=>D().day||{};
  // (the turns as the NovelAI script gets them, each once: "event | about")
  const lines=async()=>{ const rq=await P.evaluate(()=>window.__castReqs.slice()); const m=new Map(); for(const x of rq){ try{ const f=JSON.parse(x).fightline; if(f) m.set(f.id,f); }catch(e){} } return [...m.values()]; };
  const sent=async()=>(await lines()).map(f=>f.event+' | '+f.about);
  const quiet=async()=>{ for(let i=0;i<20&&(await sent()).length<=s0;i++) await P.waitForTimeout(300); await P.waitForTimeout(900); await P.evaluate(()=>{ const p=document.createElement('p'); p.textContent='The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); for(let i=0;i<40;i++){ await P.waitForTimeout(300); if(i>8&&D().wait===false) break; } };
  const handed=async()=>(await lines()).pop()||{event:'',about:''};
  const DESK={mart:[8.5,7.3],ramen:[6.9,3.2],laundry:[10.6,2.3],bar:[9.7,3.7]};
  const NAME={mart:'Mimasu Mart',ramen:'Kumo Ramen',laundry:'Awa Coin Laundry',bar:'Blue Hour Bar'};
  let w, s0, all, h;
  const S=()=>W().shift||{men:[],acts:[],hold:{}}; const man=id=>S().men.find(m=>m.id===id)||{}; const can=()=>S().acts.filter(a=>!a.no);
  const until=async(f,ms=15000)=>{ const t0=Date.now(); while(Date.now()-t0<ms){ if(f()) return true; await P.waitForTimeout(120); } return !!f(); };
  const settle=async()=>{ await until(()=>!dbg,3000); const q=seq; await P.waitForTimeout(300); await until(()=>seq>=q+3,3000); };
  // go where a step is done and press E there; what E said is returned
  const doit=async(a)=>{ if(!a) throw new Error('nothing like that to do: '+JSON.stringify(S())); dbg={goto:[a.x,a.z]}; await settle(); const p=D().prompt; dbg={act:1}; await settle(); return p; };
  const start=async(place,o={})=>{ dbg={zone:place,goto:DESK[place]}; await P.waitForTimeout(900); dbg={act:1,work:{rush:8,...o}}; await P.waitForTimeout(700); };
  // a whole shift: whatever can be done, the first of it that E really offers there
  const shift=async(place,o={})=>{ await start(place,o); const seen=[]; const seenMax={n:0}; const t0=Date.now();
    while(W().on&&Date.now()-t0<140000){ seenMax.n=Math.max(seenMax.n,S().men.filter(m=>['in','new','on'].includes(m.st)&&m.id!=='chore').length); seen.shut=S().shut||seen.shut; const c=can(); if(!c.length){ await P.waitForTimeout(150); continue; } const a=c[0]; const p=await doit(a); seen.push([a.do,a.label,p]); }
    if(W().on) console.log('   not over:',Math.round((Date.now()-t0)/1000),'s',JSON.stringify(S())); seen.max=seenMax.n; return seen; };
  await P.evaluate(()=>{document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'street',hero:'Selka',sv:'3.70.0',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''}]});}); await P.waitForTimeout(2500);
  dbg={goto:[75,90]}; await P.waitForTimeout(1500); w=W();
  ok(w.job===''&&w.money===12000&&/¥12,000$/.test(Y().label),'¥12,000 in the purse ('+Y().label+')');
  // any of the four, this very morning
  for(const [z,g] of [['mart','a little of everything'],['ramen','courage'],['bar','charm'],['laundry','empathy']]){ dbg={zone:z,goto:DESK[z]}; await P.waitForTimeout(900); ok(D().near==='spot'&&D().prompt==='E · Work here this morning  ('+g+')',NAME[z]+': its counter says what a morning there teaches ('+D().prompt+')'); }
  const ONLY=process.env.ONLY; if(!ONLY){
  // the laundry, by hand: two orders at once
  s0=(await sent()).length; await start('laundry',{orders:['fold','stain','wet','dry']}); dbg={work:{rush:1}};
  ok(W().on&&S().total>=4&&S().total<=6,'E at the counter: the shift is on, '+S().total+' customers this morning');
  ok(await until(()=>can().some(a=>a.do==='talk'),12000),'the first comes in and up to the counter within seconds ('+man('customer.0').n+' at '+man('customer.0').x+','+man('customer.0').z+')');
  ok(await until(()=>man('customer.1').st==='new',45000),'another one comes while he is still there');
  let a=can().find(x=>x.who==='customer.0'); let p=await doit(a);
  ok(/^E · Take .* order$/.test(p)&&S().hold.item==='basket_dirty'&&S().hold.who==='customer.0','E at him takes his order ('+p+'), and his basket is in her arms');
  p=await doit(can().find(x=>x.who==='customer.1'));
  ok(man('customer.1').step==='do'&&S().hold.who==='customer.0','her hands full, the next one\'s order is taken all the same; his basket waits on the counter');
  ok(/is waiting|coffee|wine|soy|paint/.test(man('customer.1').about)&&/a customer at Awa Coin Laundry/.test(man('customer.1').about),'what the story would hear if she talked with him: '+man('customer.1').about.slice(0,230));
  p=await doit(can().find(x=>x.do==='put')); const st0=man('customer.0').station;
  ok(/washing in$/.test(p)&&/^washer\.\d$/.test(st0)&&!S().hold.item&&man('customer.0').left>10,'his washing goes into a free washer: it runs ('+st0+', '+man('customer.0').left+' s)');
  await until(()=>man('customer.0').sit,14000); ok(man('customer.0').sit,'he sits down on the bench meanwhile');
  ok(S().shut.length===0,'every place of the laundry can be walked to from the door ('+S().shut+')');
  // an ordinary talk with him while it runs
  { const m=man('customer.0'); s0=(await sent()).length; for(let i=0;i<4;i++){ dbg={goto:[m.x-0.7,m.z+(m.z<6.5?0.6:-0.3)]}; await settle(); p=D().prompt; if(!/^E · Take/.test(p)) break; dbg={act:1}; await settle(); } dbg={act:1}; await quiet(); all=(await sent()).slice(s0); h=await handed();
    ok(/^E · Talk to /.test(p)&&all.length===1&&h.about.includes('brought washing to be washed, dried and folded')&&/washing machine|ready|taken/.test(h.about),'E at him with nothing to do for him: they talk, and the story knows what he waits for ('+p+': '+h.about.slice(0,300)+')'); }
  p=await doit(can().find(x=>x.do==='pick'&&x.who==='customer.1')); ok(/basket$/.test(p)&&S().hold.who==='customer.1','the basket from the counter ('+p+')');
  p=await doit(can().find(x=>x.do==='do')); ok(/stain remover/.test(p)&&S().busy==='customer.1','a stain: first the machine with the stain remover ('+p+')');
  await until(()=>!S().busy,4000); dbg={work:{rush:8}};
  const ws=can().filter(x=>x.do==='put'); ok(ws.length===5+(man('customer.0').station===''?1:0),'the washer that is taken is not offered ('+ws.length+' free)');
  await doit(ws[0]); ok(man('customer.1').station!==st0&&/^washer/.test(man('customer.1').station),'the second load in another machine');
  await until(()=>man('customer.0').left<=0); await doit(can().find(x=>x.who==='customer.0'&&x.do==='take')); ok(S().hold.item==='basket_wet','out of the washer: wet');
  await until(()=>man('customer.1').left<=0); { const n=S().acts.find(x=>x.who==='customer.1'&&x.do==='take')||{}; if(!n.do) console.log('   ',JSON.stringify(S())); dbg={goto:[n.x,n.z]}; await P.waitForTimeout(900); p=D().prompt; dbg={act:1}; await P.waitForTimeout(600); ok(n.no&&p==='Your hands are full'&&S().hold.who==='customer.0','with her hands full the other machine has to wait ('+p+')'); }
  await doit(can().find(x=>x.do==='put')); ok(/^dryer/.test(man('customer.0').station),'into a dryer');
  await until(()=>man('customer.0').left<=0); await doit(can().find(x=>x.who==='customer.0'&&x.do==='take')); ok(S().hold.item==='basket_dry','out of the dryer: dry');
  dbg={work:{rush:1}}; await doit(can().find(x=>x.do==='do')); const b1=S().busy; dbg={goto:[7,8]}; await P.waitForTimeout(700); ok(b1==='customer.0'&&!S().busy&&man('customer.0').step==='do','walking off while folding: it is still to be done');
  dbg={work:{rush:8}}; await doit(can().find(x=>x.do==='do')); await until(()=>S().hold.item==='parcel',4000); ok(S().hold.item==='parcel','folded: a parcel');
  { await until(()=>man('customer.1').sit&&man('customer.0').sit,9000); const m=man('customer.1'); s0=(await sent()).length;
    for(let i=0;i<4;i++){ dbg={goto:[m.x-0.8,m.z+(m.z<man('customer.0').z?-0.1:0.1)]}; await settle(); p=D().prompt; if(!/^E · Take/.test(p)) break; dbg={act:1}; await settle(); } // (someone new at the counter: his order first)
    dbg={act:1}; await settle(); ok(/^This is .* not his$/.test(p)&&S().hold.item==='parcel'&&(await sent()).length===s0,'the other customer does not get it ('+p+')'); }
  p=await doit(can().find(x=>x.do==='give')); ok(man('customer.0').served&&man('customer.0').st==='out','he does, and goes ('+p+')');
  { const t0=Date.now(); while(W().on&&Date.now()-t0<100000){ const c=can(); if(!c.length){ await P.waitForTimeout(150); continue; } a=c[0]; p=await doit(a); } if(W().on) console.log('   not over:',JSON.stringify(a),p,JSON.stringify(S())); } await quiet(); all=(await sent()).slice(s0); w=W(); h=await handed();
  ok(!w.on&&w.last.served===w.last.total&&w.last.pay===7500+w.last.tips&&w.money===12000+w.last.pay&&w.worked&&w.shifts===1,'all served: ¥7,500 and the tips ('+w.last.served+' of '+w.last.total+', '+w.purse+')');
  ok(all.length===1&&/^work a morning shift as the attendant/.test(all[0]),'…told to the story in one turn');
  { const t=D().traits; ok(t.p.empathy===2&&t.p.charm===0&&t.p.courage===0&&t.s[2]===1&&t.card==='empathy +'&&/you worked a morning at Awa Coin Laundry/.test(t.last.empathy.t)&&/Shift over: \+¥/.test(D().flash),'the laundry teaches empathy, and a card says so ('+JSON.stringify(t.p)+' '+t.card+' '+D().flash+')'); ok(/no fixed job/.test(h.about)&&/first shift here/.test(h.about),'the story hears that it is her first shift there'); }
  ok(h.event.length<260&&h.event===w.last.event&&h.about.length<=900&&h.about.includes('for the story to say')&&/is the .* of day 1/.test(h.about),'…within its limits ('+h.event.length+' and '+h.about.length+'): '+h.event+' | '+h.about);
  ok(Y().phase==='afternoon','…and the morning is over: afternoon ('+Y().label+')');
  await P.waitForTimeout(6000); ok(D().known.hidden.length===0,'nobody of the street is left away from his place');
  dbg={goto:DESK.laundry}; await P.waitForTimeout(900); ok(D().near!=='spot'||!/Work/.test(D().prompt),'in the afternoon the counter has nothing for you ('+D().prompt+')');
  // a morning off
  let m0=W().money; dbg={zone:'street',goto:[75,90]}; await P.waitForTimeout(700); dbg={day:{phase:'morning',day:2}}; await P.waitForTimeout(700); s0=(await sent()).length; dbg={day:{t:358.5}}; await P.waitForTimeout(4500); all=(await sent()).slice(s0); w=W();
  ok(Y().phase==='afternoon'&&w.money===m0&&all.length===0,'a morning without work: no pay, and nobody makes a story of it');
  // one served, one out of patience, then walking out with a basket in her arms
  dbg={day:{phase:'morning',day:3}}; await P.waitForTimeout(700); await start('laundry',{orders:['wet','fold','fold','fold']}); s0=(await sent()).length;
  { const t0=Date.now(); while(!man('customer.0').served&&Date.now()-t0<60000){ const c=can().filter(x=>x.who==='customer.0'); if(!c.length){ await P.waitForTimeout(120); continue; } await doit(c[0]); } }
  ok(man('customer.0').served,'one of them served');
  await until(()=>man('customer.1').st==='new'); await doit(can().find(x=>x.who==='customer.1')); const held=S().hold.who; dbg={work:{pat:['customer.1',30]}}; await P.waitForTimeout(700); const low=man('customer.1').low; dbg={work:{pat:['customer.1',0.2]}}; await P.waitForTimeout(1200);
  ok(held==='customer.1'&&low&&man('customer.1').lost&&!S().hold.item,'his patience running out (first it shows): he leaves, and takes his washing out of her arms');
  await until(()=>man('customer.2').st==='new',20000); await doit(can().find(x=>x.who==='customer.2')); const tot=S().total; m0=W().money;
  await until(()=>!S().men.some(m=>m.st==='out'),15000); dbg={goto:[7,9.3]}; await settle(); await P.waitForTimeout(400); p=D().prompt; dbg={act:1}; await settle(); const stays=W().on; dbg={act:1}; await settle();
  ok(/Go back out \(ends your shift\)/.test(p)&&stays&&!W().on,'the way out: the first E says what it means, the second goes ('+p+')');
  await quiet(); all=(await sent()).slice(s0); w=W(); h=await handed();
  ok(!w.on&&w.last.pay===Math.round(60/tot)*100+w.last.tips&&w.money===m0+w.last.pay&&all.length===1&&Y().phase==='afternoon','walking out: paid for the one of '+tot+' ('+w.last.pay+'), told, and the morning is over');
  ok(w.last.learned===0&&D().traits.p.empathy===2,'…and nothing learned from it');
  ok(/left without it/.test(h.about)&&/still waiting when she walked out/.test(h.about)&&h.event.length<260&&h.about.length<=900,'…the story hears who left and who was still waiting: '+h.event+' | '+h.about);
  ok(D().known.hidden.length===0&&D().people>10,'…and those of the street are back');
  }
  // the other three places: asked, and a whole shift each (ONLY=ramen,bar: just those)
  let dn=4;
  for(const pl of ONLY?ONLY.split(','):['mart','ramen','bar']){ dbg={zone:'street'}; await P.waitForTimeout(500); dbg={day:{phase:'morning',day:dn++}}; await P.waitForTimeout(700); dbg={zone:pl,goto:DESK[pl]}; await P.waitForTimeout(900); const m1=W().money, p0=D().traits.p;
    s0=(await sent()).length; const sn=await shift(pl); await quiet(); w=W(); all=(await sent()).slice(s0); h=await handed();
    const miss=sn.filter(x=>!x[2].endsWith(x[1])); if(miss.length) console.log('   E offered something else there:',JSON.stringify(miss.slice(0,6)));
    { const q=D().traits.p, gain={mart:['charm','courage','empathy'],ramen:['courage'],bar:['charm']}[pl]; ok(['charm','courage','empathy'].every(t=>gain.includes(t)?q[t]>p0[t]:q[t]===p0[t])&&w.been[pl]===1&&w.job===pl,NAME[pl]+': another place every day, each teaches its own ('+JSON.stringify(q)+', '+D().traits.card+')'); }
    ok(!w.on&&sn.shut.length===0&&w.last.served===w.last.total&&w.money===m1+7500+w.last.tips,NAME[pl]+': all '+w.last.total+' served, at most '+sn.max+' there at once, paid '+w.last.pay+' '+sn.shut);
    ok(miss.length<=sn.length*0.15,'…'+sn.length+' steps, E offering just that: '+[...new Set(sn.map(x=>x[2]))].slice(0,12).join(' / ')+' ('+miss.length+' times another)');
    ok(all.length===1&&h.event.length<260&&h.about.length<=900&&/for the story to say/.test(h.about),'…one turn ('+h.event.length+'/'+h.about.length+'): '+h.event+' | '+h.about); }
  // the clock running out on a shift
  dbg={zone:'street'}; await P.waitForTimeout(500); dbg={day:{phase:'morning',day:15}}; await P.waitForTimeout(700); await start('bar'); await until(()=>can().length>0); s0=(await sent()).length; dbg={day:{t:599}}; await P.waitForTimeout(2500); await quiet(); all=(await sent()).slice(s0); h=await handed();
  ok(!W().on&&Y().phase==='afternoon'&&all.length===1&&/when the morning was over/.test(h.about),'the morning over in the middle of it: the shift ends, told ('+h.event+')');
  await P.waitForTimeout(6000); ok(D().known.hidden.length===0,'…and whoever was there has gone');
  if(ONLY){ console.log(out.split('\n').filter(l=>/SCRIPT ERROR/.test(l)).slice(0,4)); g.kill(); await browser.close(); return; }
  // Sunday: the day off, the rent
  dbg={zone:'street'}; await P.waitForTimeout(500); dbg={work:{money:20000},day:{phase:'night',day:6}}; await P.waitForTimeout(700); dbg={zone:'home',goto:[1.6,1.6]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); w=W();
  ok(Y().day===7&&Y().wd==='Sunday'&&w.money===2000&&w.debt===0,'Sunday morning: the rent of ¥18,000 is paid ('+w.purse+')');
  dbg={zone:'street'}; await P.waitForTimeout(500); dbg={zone:'bar',goto:DESK.bar}; await P.waitForTimeout(900); dbg={act:1}; await P.waitForTimeout(900);
  ok(!W().on&&W().circles.length===0&&/Sunday/.test(D().prompt),'…and no shift on your day off ('+D().prompt+')');
  s0=(await sent()).length; dbg={zone:'street'}; await P.waitForTimeout(500); dbg={day:{t:358.5}}; await P.waitForTimeout(3000); await P.waitForTimeout(1500);
  ok(Y().phase==='afternoon'&&(await sent()).length===s0,'a Sunday morning goes by, untold');
  dbg={work:{money:5000},day:{phase:'night',day:13}}; await P.waitForTimeout(700); dbg={zone:'home',goto:[1.6,1.6]}; await P.waitForTimeout(900); s0=(await sent()).length; dbg={act:1}; await quiet(); await quiet(); all=(await sent()).slice(s0); w=W();
  ok(Y().day===14&&w.money===0&&w.debt===13000&&all.some(x=>/^not have enough money for this week/.test(x)),'a Sunday without the rent: ¥13,000 owed, and the story hears of it ('+w.purse+'; '+all.length+' turns)');
  // things cost money
  dbg={zone:'street'}; await P.waitForTimeout(500); dbg={work:{money:1000}}; await P.waitForTimeout(500); dbg={zone:'ramen',goto:[3.4,3.75]}; await P.waitForTimeout(900); s0=(await sent()).length; dbg={act:1}; await quiet(); all=(await sent()).slice(s0); w=W();
  ok(all.length===1&&w.money===100,'a bowl of ramen: ¥900 ('+w.purse+')');
  s0=(await sent()).length; dbg={act:1}; await P.waitForTimeout(1500); ok((await sent()).length===s0&&W().money===100,'…and without the money, no bowl and no turn');
  await P.waitForTimeout(500);
  console.log('   godot log errors:', out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)).slice(0,4).join(' | ').slice(0,600));
  g.kill(); await browser.close();
})();
