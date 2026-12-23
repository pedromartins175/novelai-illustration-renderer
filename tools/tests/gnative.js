// 🎮 The game window with its own street: what you do there becomes a turn of the story; the story's text is shown there
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME,VERSION}=require('./oneboot.js');
(async()=>{
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}});
  const errs=[]; P.on('pageerror',e=>errs.push(e.message));
  let dbg=null, replies=[], bodies=[];
  await P.exposeFunction('__nodePost',(data)=>new Promise((res,rej)=>{ if(dbg){ const o=JSON.parse(data); o.dbg=dbg; dbg=null; data=JSON.stringify(o); } bodies.push(data); if(bodies.length>600) bodies.shift();
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('aborted',()=>{console.log('   (an answer was cut off)');rej(new Error('cut off'));});x.on('end',()=>{ replies.push(t); if(replies.length>600) replies.shift(); res(t); });}); r.on('error',rej); r.setTimeout(3000,()=>r.destroy(new Error('timeout'))); r.end(data); }));
  await P.evaluate(()=>{ window.__godotXhr=(o)=>window.__nodePost(o.data).then(t=>o.onload({status:200,responseText:t}),()=>o.onerror()); });
  const st=()=>P.evaluate(()=>window.__NAIIL.godot.state());
  await P.waitForTimeout(6000);
  let s=await st(); console.log('   bridge:',JSON.stringify({connected:s.connected,ver:s.ver,mode:s.mode}));
  ok(s.connected&&s.mode==='native'&&s.ver===VERSION,'connects without the map being open, and knows the window has its own street');
  dbg={day:{phase:'night',sky:'rain'}}; await P.waitForTimeout(900);
  ok(await P.evaluate(()=>!window.__NAIIL.map3dHold),'the browser\'s own 3D view is left alone');
  const last=()=>JSON.parse(replies[replies.length-1]); const lastBody=()=>JSON.parse(bodies[bodies.length-1]);
  let b=lastBody(); console.log('   body:',JSON.stringify(b).slice(0,200));
  ok(b.native&&b.ready===true&&b.heroName==='Selka'&&!b.world&&!b.people,'it sends only the story\'s state (no town, no people): ready, hero '+b.heroName);
  const len0=await P.evaluate(()=>window.__NAIIL.storyText().length);
  ok(last().shown===len0,'the window knows the story up to here ('+last().shown+' of '+len0+')');
  ok(bodies.slice(-12).every(x=>!JSON.parse(x).story.tail),'…and the text is not sent again and again');
  // E next to a person
  dbg={goto:[78.0,34.0],act:1}; await P.waitForTimeout(3500);
  let sent=await P.evaluate(()=>window.__sent.slice()); console.log('   sent:',JSON.stringify(sent));
  ok(sent.length===1&&/Do :: Talk to Riku Okabe\./.test(sent[0]),'E next to Rin: "Talk to Riku Okabe." goes into ✍️ Your turn as a Do');
  await P.waitForTimeout(4000); const len1=await P.evaluate(()=>window.__NAIIL.storyText().length);
  ok(len1>len0&&last().shown===len1,'the new text of the story reaches the window once it stops growing ('+len0+' → '+last().shown+')');
  const withTail=bodies.map(x=>JSON.parse(x)).filter(x=>x.story&&x.story.tail); console.log('   tails sent:',withTail.length, JSON.stringify(withTail.slice(-1)[0].story.tail.slice(-90)));
  ok(/dusty room/.test(withTail.slice(-1)[0].story.tail),'…with the AI\'s answer in it');
  // E at a door
  dbg={goto:[72.0,51.5],act:1}; await P.waitForTimeout(3500);
  sent=await P.evaluate(()=>window.__sent.slice()); console.log('   sent:',JSON.stringify(sent.slice(1)));
  ok(sent.some(x=>/Go into Awa Coin Laundry\./.test(x))||sent.some(x=>/Talk to Tomas Abe/.test(x)),'E at the laundry: a turn about the laundry (its door or its regular)');
  // typed line, as Say
  dbg={say:'Is the bar open tonight?'}; await P.waitForTimeout(3000);
  sent=await P.evaluate(()=>window.__sent.slice()); ok(/Say :: Is the bar open tonight\?/.test(sent[sent.length-1]),'a line you type and Say goes in as ▶ Say');
  // newer NovelAI script: the AI writes your move into the story itself (event + about are handed over)
  // (…here its AI has nothing to give each time, so the move then goes in as it is; the next one waits until the story has been written on)
  await P.evaluate(()=>document.getElementById('castApply').addEventListener('click',()=>{ let r; try{ r=JSON.parse(document.getElementById('castIn').value).fightline; }catch(e){ return; } if(!r) return; setTimeout(()=>{ const d=document.createElement('div'); d.textContent='[[illustration-map:'+r.id+':1/1]] '+JSON.stringify({err:'the AI gave no usable text'}); document.getElementById('panel').appendChild(d); },150); }));
  await P.evaluate(()=>{document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'street',hero:'Selka',sv:'3.70.0',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''}]});}); await P.waitForTimeout(2500);
  dbg={goto:[72.0,31.5],act:1}; await P.waitForTimeout(3000);
  const reqs=await P.evaluate(()=>window.__castReqs.slice(-3)); const fl=reqs.map(x=>{try{return JSON.parse(x)}catch(e){return {}}}).find(x=>x.fightline);
  console.log('   handed to the script:',fl?JSON.stringify(fl.fightline).slice(0,330):reqs);
  ok(fl&&/Marcus Vance/.test(fl.fightline.event)&&/owner of Blue Hour Bar/.test(fl.fightline.about)&&/raining/i.test(fl.fightline.about),'with the current NovelAI script: who Mariko is, where, and the weather are handed to the AI to write the move itself');
  // rooms: E at a door takes you in (and tells the story), E inside does what the room offers, E at the door takes you out
  await P.evaluate(()=>{document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'street',hero:'Selka',sv:'3.26.0',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''}]});}); await P.waitForTimeout(2500);
  const where=()=>last().where;
  ok(where()==='street','the window says where you are: '+where());
  dbg={goto:[78.8,33.1],act:1}; await P.waitForTimeout(5000); sent=await P.evaluate(()=>window.__sent.slice());
  ok(where()==='mart'&&/Go into Mimasu Mart\./.test(sent[sent.length-1]),'E at the door of Mimasu Mart: you are inside, and the story is told ('+where()+')');
  dbg={goto:[3.4,4.3],act:1}; await P.waitForTimeout(5000); sent=await P.evaluate(()=>window.__sent.slice());
  ok(/Look along the shelves\./.test(sent[sent.length-1]),'E at the shelves inside: '+sent[sent.length-1]);
  dbg={goto:[10.9,6.6],act:1}; await P.waitForTimeout(5000); sent=await P.evaluate(()=>window.__sent.slice());
  ok(/Talk to Daichi Mori\./.test(sent[sent.length-1]),'E next to the clerk inside: '+sent[sent.length-1]);
  const n0=sent.length; dbg={goto:[6.0,8.4],act:1}; await P.waitForTimeout(1500); sent=await P.evaluate(()=>window.__sent.slice());
  ok(where()==='street'&&sent.length===n0,'E at the door inside: back on the street, without a turn');
  dbg={goto:[82.2,108.9],act:1}; await P.waitForTimeout(5000); sent=await P.evaluate(()=>window.__sent.slice());
  ok(where()==='roof'&&/Climb the stairs to the roof/.test(sent[sent.length-1]),'E at the roof door of Kaze Mansion: you are on the roof');
  dbg={goto:[82.0,105.5],act:1}; await P.waitForTimeout(1500); ok(where()==='street','…and E at its hut brings you down again');
  dbg={goto:[51.0,101.1],act:1}; await P.waitForTimeout(5000); sent=await P.evaluate(()=>window.__sent.slice());
  ok(/ring the bell and pray/.test(sent[sent.length-1]),'E in front of the shrine: '+sent[sent.length-1]);
  dbg={goto:[85.3,111.25],act:1}; await P.waitForTimeout(5000); sent=await P.evaluate(()=>window.__sent.slice());
  ok(/oden stall/.test(sent[sent.length-1]),'E at the night stall (it is night): '+sent[sent.length-1]);
  await P.evaluate(()=>{document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'street',hero:'Selka',sv:'3.70.0',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''}]});}); await P.waitForTimeout(2500);
  dbg={goto:[71.2,22.0],act:1}; await P.waitForTimeout(5000); dbg={goto:[3.4,3.75],act:1}; await P.waitForTimeout(5000);
  { const rq=await P.evaluate(()=>window.__castReqs.slice(-3)); const f2=rq.map(x=>{try{return JSON.parse(x)}catch(e){return {}}}).filter(x=>x.fightline).pop();
    console.log('   inside, handed to the script:',f2?JSON.stringify(f2.fightline).slice(0,300):rq);
    ok(f2&&/inside Kumo Ramen/.test(f2.fightline.event),'inside a room the AI is told where you are'); }
  await P.waitForTimeout(2500); { const a=(last().dbg||{}).amb||{}; ok(a.amb_room>0.3&&a.amb_city_night<0.12&&a.amb_city_day<0.12,'inside a room: its own hum, the street only faintly (room '+(+a.amb_room).toFixed(2)+', street '+(+a.amb_city_night+ +a.amb_city_day).toFixed(2)+')'); }
  dbg={goto:[5.8,5.4],act:1}; await P.waitForTimeout(1500);
  // no turn box → the window is told
  await P.evaluate(()=>{ [...document.querySelectorAll('div')].find(d=>d.textContent==='✍️ Your turn').textContent='x'; }); await P.waitForTimeout(1500);
  ok(lastBody().ready===false,'the ✍️ Your turn box is gone: the window is told (it shows a hint)');
  dbg={say:'Hello?'}; await P.waitForTimeout(1500);
  ok(bodies.map(x=>JSON.parse(x)).some(x=>/Can't find the ✍️ Your turn box/.test(x.turnError||'')),'…and a turn sent anyway comes back with the reason');
  // 💨 dash and 🤫 sneak (in a room again: go out first)
  { const D=()=>last().dbg||{};
    dbg={zone:'street',goto:[75,60]}; await P.waitForTimeout(700); const a0=D();
    dbg={dash:1}; await P.waitForTimeout(1150); const a1=D(); const far=Math.hypot(a1.x-a0.x,a1.z-a0.z);
    ok(far>6.0&&far<9.2,'Q: a dash carries you about 5 m and its momentum 2 m more ('+far.toFixed(2)+' m)');
    dbg={dash:1}; await P.waitForTimeout(150); dbg={dash:1}; await P.waitForTimeout(900); const a2=D(); const far2=Math.hypot(a2.x-a1.x,a2.z-a1.z);
    ok(far2>6.0&&far2<9.2,'…and a second press right away does not dash twice ('+far2.toFixed(2)+' m)');
    dbg={sneak:true}; await P.waitForTimeout(900); ok(D().sneak===true&&D().crouch>0.9,'C: sneaking – the figure crouches ('+D().crouch+')');
    dbg={sneak:false}; await P.waitForTimeout(900); ok(D().sneak===false&&D().crouch<0.1,'C again: standing');
  }
  // 🪑 sitting down
  { const D=()=>last().dbg||{};
    const n0=(await P.evaluate(()=>window.__sent.slice())).length;
    dbg={zone:'street',goto:[98.1,99.0]}; await P.waitForTimeout(700); ok(D().near==='seat','next to a park bench, E offers the seat ('+D().near+')');
    dbg={act:1}; await P.waitForTimeout(900); let d=D(); ok(d.sat==='bench'&&Math.abs(d.x-98.1)<0.06&&Math.abs(d.z-98.63)<0.06,'E: sitting on the bench, moved onto it ('+d.sat+' '+d.x+','+d.z+')');
    ok(d.sp<0.05,'…and not moving ('+d.sp+')');
    dbg={act:1}; await P.waitForTimeout(700); d=D(); ok(d.sat===''&&d.z>99.1,'E again: up, in front of the bench ('+d.x+','+d.z+')');
    dbg={goto:[98.1,99.0],act:1}; await P.waitForTimeout(800); const sat2=D().sat; dbg={to:[98.1,103]}; await P.waitForTimeout(900); d=D();
    ok(sat2==='bench'&&d.sat===''&&d.z>100,'walking gets you up as well ('+sat2+' → "'+d.sat+'", z '+d.z+')');
    const n1=(await P.evaluate(()=>window.__sent.slice())).length; ok(n1===n0,'sitting on a plain seat sends nothing to the story ('+(n1-n0)+')');
    dbg={to:[98.1,D().z-0.05]}; await P.waitForTimeout(400);
  }
  // 🏃 pace and curves
  { const D=()=>last().dbg||{}; const adiff=(a,b)=>{ let d=a-b; while(d>Math.PI) d-=2*Math.PI; while(d<-Math.PI) d+=2*Math.PI; return Math.abs(d); };
    const pace=async(extra)=>{ dbg=Object.assign({goto:[75,95]},extra.pre||{}); await P.waitForTimeout(500); dbg=Object.assign({to:[75,40]},extra.go||{}); await P.waitForTimeout(1300); const v=D().sp; dbg=Object.assign({to:[75,D().z-0.1]},extra.post||{}); await P.waitForTimeout(500); return v; };
    let v=await pace({}); ok(Math.abs(v-5)<0.3,'default pace: an easy run of 5 m/s ('+v+')');
    v=await pace({go:{fast:true},post:{fast:false}}); ok(Math.abs(v-8)<0.4,'Shift: a sprint of 8 m/s ('+v+')');
    v=await pace({go:{stroll:true},post:{stroll:false}}); ok(Math.abs(v-1.5)<0.2,'Alt: walking pace, 1.5 m/s ('+v+')');
    v=await pace({go:{sneak:true},post:{sneak:false}}); ok(Math.abs(v-1.5)<0.2,'sneaking: 1.5 m/s ('+v+')');
    // a right-angle curve at a run: the way she goes swings round over a few steps, and she faces the way she goes
    dbg={goto:[75,95]}; await P.waitForTimeout(500); dbg={to:[75,40]}; await P.waitForTimeout(1200);
    const before=D(); dbg={to:[110,before.z-3]}; let worst=0, slow=9, fastest=0, turning=0; const t0=Date.now(); let seenR=new Set();
    while(Date.now()-t0<800){ const r=last(), d=r.dbg||{}; const key=JSON.stringify(d); if(!seenR.has(key)){ seenR.add(key); if(d.sp>0.5) worst=Math.max(worst,adiff(d.dir,d.face)); slow=Math.min(slow,d.slow); fastest=Math.max(fastest,d.turn); if(d.turn>1) turning++; } await P.waitForTimeout(25); }
    ok(fastest>4&&fastest<=8.6,'a curve: the way she goes turns at a limited rate, not at once (at most '+fastest+' rad/s)');
    ok(worst<0.5,'…she faces the way she is going all through it (at most '+worst.toFixed(2)+' rad off)');
    ok(slow>3,'…and hardly slows down ('+slow+' m/s at the slowest)');
    ok(Math.abs(D().dir-Math.PI/2)<0.15,'…ending up going east');
    // right about: brake, swing round, off again
    dbg={goto:[75,95]}; await P.waitForTimeout(500); dbg={to:[75,40]}; await P.waitForTimeout(1200); const z1=D().z; dbg={to:[75,120]}; let minsp=9, far=z1; const t1=Date.now();
    while(Date.now()-t1<900){ const d=D(); minsp=Math.min(minsp,d.slow); far=Math.min(far,d.z); await P.waitForTimeout(25); }
    ok(minsp<2&&z1-far<1.2&&D().z>z1&&D().sp>4.5,'turning right round: she brakes (down to '+minsp+' m/s), goes on '+(z1-far).toFixed(2)+' m, and runs back');
    dbg={goto:[75,60]}; await P.waitForTimeout(400);
  }
  // 🦘 jump
  { const D=()=>last().dbg||{}; const track=async(ms)=>{ let top=-9, air=0; const t0=Date.now(); while(Date.now()-t0<ms){ const d=D(); if(d.y>top) top=d.y; if(d.ground===false) air++; await P.waitForTimeout(40); } return {top,air}; };
    dbg={goto:[75,60]}; await P.waitForTimeout(600); const g0=D();
    ok(g0.ground===true&&Math.abs(g0.y+0.16)<0.01,'standing in the road: on the ground, a step below the pavement ('+g0.y+')');
    dbg={jump:true}; let r=await track(1500); let d1=D();
    r.top+=0.16; ok(r.top>1.1&&r.top<1.5&&r.air>3,'Space held: a jump about 1.3 m high ('+r.top.toFixed(2)+' m)');
    ok(d1.ground===true&&Math.abs(d1.y+0.16)<0.01,'…and down on the street again');
    dbg={jump:'tap'}; await P.waitForTimeout(150); dbg={}; r=await track(1200); r.top+=0.16; ok(r.top>0.25&&r.top<0.85,'Space tapped: a short hop ('+r.top.toFixed(2)+' m)');
    // onto the crates of the alley (1 m high), then off them again
    dbg={goto:[83.45,50.0],face:Math.PI}; await P.waitForTimeout(500); dbg={to:[83.45,47.7]}; for(let i=0;i<60&&!(D().z<49.75);i++) await P.waitForTimeout(20); console.log('   jump from z '+D().z); dbg={jump:true}; const tr=[]; for(let i=0;i<32;i++){ const q=D(); tr.push([q.x,q.z,q.y,q.pk||'',q.near||''].join(' ')); await P.waitForTimeout(50); } r={}; d1=D(); console.log('   path '+[...new Set(tr)].join(' | '));
    ok(d1.ground===true&&Math.abs(d1.y-1.0)<0.06,'a running jump at the crates of the alley lands on top of them (height '+d1.y+')');
    // the kerb: up and down it at a walk, a run and a sprint
    for(const [nm,o] of [['walking',{stroll:true}],['running',{}],['at a sprint',{fast:true}]]){ const off=async()=>{ dbg={fast:false,stroll:false}; await P.waitForTimeout(250); };
      dbg={goto:[75,47.4]}; await P.waitForTimeout(600); dbg={to:[79,47.4],...o}; let air=0,lo=9,hi=-9; for(let i=0;i<70;i++){ const d=D(); if(d.ground===false) air++; lo=Math.min(lo,d.y); hi=Math.max(hi,d.y); await P.waitForTimeout(40); } const a=D();
      dbg={to:[75,47.4],...o}; let air2=0; for(let i=0;i<70;i++){ if(D().ground===false) air2++; await P.waitForTimeout(40); } const b2=D(); await off();
      ok(Math.abs(a.y)<0.01&&a.x>78.5&&Math.abs(b2.y+0.16)<0.01&&b2.x<75.6&&air+air2===0&&hi<0.01,nm+': up onto the pavement and down again without a stumble (y '+a.y+' / '+b2.y+', in the air '+(air+air2)+')'); }
    dbg={to:[83.45,49.8]}; r=await track(1500); d1=D(); ok(d1.ground===true&&Math.abs(d1.y)<0.01,'walking off the edge: down on the ground again');
    dbg={goto:[75,60]}; await P.waitForTimeout(300);
  }
  // 🔊 what you hear
  { const D=()=>last().dbg||{}; const C=(k)=>(D().snd||{})[k]||0;
    dbg={goto:[75,95]}; await P.waitForTimeout(600); let c0=Object.assign({},D().snd);
    dbg={to:[75,75]}; await P.waitForTimeout(4600); let steps=C('step')-(c0.step||0);
    ok(steps>=11&&steps<=17,'running 20 m: a step is heard every stride (about 1.5 m: '+steps+' steps)');
    dbg={jump:false}; await P.waitForTimeout(300); c0=Object.assign({},D().snd); dbg={jump:true}; await P.waitForTimeout(1500);
    ok(C('jump')-(c0.jump||0)===1&&(C('land')-(c0.land||0))+(C('land_hard')-(c0.land_hard||0))===1,'a jump: one sound of leaving the ground, one of landing');
    { const b=C('voice_jump'); dbg={jump:true}; await P.waitForTimeout(1300); ok(C('voice_jump')===b,'she has no voice of her own: a jump is heard without one'); }
    const a=D().amb; ok(a.amb_city_night>0.3&&a.amb_room<0.02&&a.amb_wind<0.02,'on the street at night: the night city is heard ('+JSON.stringify(Object.fromEntries(Object.entries(a).map(([k,v])=>[k.slice(4),+v.toFixed(2)])))+')');
  }
  // 🖼 the scene's picture
  ok(lastBody().pic&&lastBody().pic.drawing===false,'the window is told nothing is being drawn');
  const imgs=()=>bodies.map(x=>JSON.parse(x)).filter(x=>x.image&&x.image.jpg).map(x=>x.image); const before=imgs().length;
  await P.evaluate(()=>new Promise((res)=>{ const S=window.__NAIIL, mk=(col)=>new Promise((r)=>{ const c=document.createElement('canvas'); c.width=1600; c.height=900; const x=c.getContext('2d'); x.fillStyle=col; x.fillRect(0,0,1600,900); x.fillStyle='#fff'; x.font='90px sans-serif'; x.fillText('scene',600,450); c.toBlob((b)=>r(URL.createObjectURL(b)),'image/png'); });
    mk('#2b6cb0').then((u)=>{ window.__pic1=u; S.sceneNowUrl=async()=>window.__picNow; window.__picNow=u; window.__mk=mk; res(); }); }));
  await P.evaluate(()=>{ window.__NAIIL.jobs.set("t1",{state:"loading"}); });
  await P.waitForTimeout(3000);
  let withImg=imgs().slice(before).map(image=>({image}));
  ok(withImg.length===1&&withImg[0].image.w===1280&&withImg[0].image.h===720&&withImg[0].image.jpg.length>2000,'a new picture of the scene is sent to the window once, no wider than 1280 ('+withImg.length+', '+(withImg[0]&&withImg[0].image.jpg.length)+' chars)');
  console.log('   reply:', JSON.stringify(last()).slice(0,300), '| ids', withImg.map(x=>x.image.id).join(','));
  ok(last().pic===withImg[0].image.id,'…and the window says it has it');
  ok(lastBody().pic.drawing===true,'while the renderer draws, the window is told');
  await P.evaluate(()=>{ window.__NAIIL.jobs.delete('t1'); return window.__mk('#b0452b').then((u)=>{ window.__picNow=u; }); });
  await P.waitForTimeout(4500);
  withImg=imgs().slice(before).map(image=>({image}));
  ok(withImg.length===2&&last().pic===withImg[1].image.id&&withImg[1].image.id!==withImg[0].image.id,'the next picture replaces it');
  g.kill(); await P.waitForTimeout(4500); s=await st(); ok(!s.connected,'close the window: the bridge notices');
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  console.log('   pic log:', out.split('\n').filter(l=>/picture/.test(l)).slice(0,3).join(' | ')); const bad=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); console.log('   godot log errors:',bad.length, bad.slice(0,3).join(' | ').slice(0,400));
  ok(bad.length===0,'no errors in the game window\'s log');
  await browser.close();
})();
