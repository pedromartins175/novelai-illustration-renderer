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
  const D=()=>last().dbg||{}; const W=()=>D().work||{}; const Y=()=>D().day||{}; const R=()=>D().resc||{}; const K=()=>D().known||{};
  const sent=()=>P.evaluate(()=>window.__sent.slice().map(String));
  const handed=async()=>{ const rq=await P.evaluate(()=>window.__castReqs.slice(-4)); const f=rq.map(x=>{try{return JSON.parse(x)}catch(e){return {}}}).filter(x=>x.fightline).pop(); return f?f.fightline:{event:'',about:''}; };
  const quiet=async()=>{ await P.waitForTimeout(900); await P.evaluate(()=>{ const p=document.createElement('p'); p.textContent='The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); for(let i=0;i<40;i++){ await P.waitForTimeout(300); if(i>8&&D().wait===false) break; } };
  let h, r, k;
  await P.evaluate(()=>{document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'street',hero:'Selka',sv:'3.70.0',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''}]});}); await P.waitForTimeout(2500);
  dbg={goto:[72.0,31.5]}; await P.waitForTimeout(1500); dbg={act:1}; await quiet(); h=await handed();
  ok(/Marcus Vance/.test(h.event)&&!/What has passed/.test(h.about)&&K().n===1,'the first talk with Marcus Vance: nothing between them yet; he is in the record now');
  dbg={act:1}; await quiet(); h=await handed();
  ok(/What has passed between her and Marcus Vance so far.*they have talked once before/.test(h.about),'the second: the story is told they have talked once before ('+(h.about.match(/What has passed[^.]*\./)||[''])[0]+')');
  // a story of before 0.40.2: the strangers she helped are still about in the afternoon
  dbg={bond:{backs:6}}; await P.waitForTimeout(900); k=K(); const base=D().people, who=k.backs[0]; ok(k.backs.length===6,'the men of an older story are kept ('+k.backs.join(', ')+')');
  dbg={day:{phase:'afternoon',day:2}}; await P.waitForTimeout(1500); k=K();
  ok(k.out.length===3&&k.out.every(n=>k.backs.includes(n))&&D().people===base+3,'three of them are about on an afternoon ('+k.out.join(', ')+')');
  { const spots=[[70.6,24.0],[79.4,45.6],[70.6,60.2],[79.4,82.4],[70.6,92.6],[79.4,56.4],[70.6,78.2],[79.4,28.6]]; let found=null;
    for(const sp of spots){ dbg={goto:[sp[0]+(sp[0]<75?1.2:-1.2),sp[1]]}; await P.waitForTimeout(700); if(D().near==='npc'&&k.out.some(n=>D().prompt.includes(n))){ found=sp; break; } }
    dbg={act:1}; await quiet(); h=await handed(); ok(!!found&&/one night she climbed up to him when he was stuck on the roof of Kumo Ramen/.test(h.about),'talking to one: the story is told what happened that night ('+(h.about.match(/What has passed[^.]*\./)||[''])[0].slice(0,150)+')'); }
  dbg={day:{phase:'night',calls:9}}; await P.waitForTimeout(1500); ok(K().out.length===0&&D().people===base,'at night they are gone from the street again');
  // someone of the street calls
  dbg={goto:[75,103]}; await P.waitForTimeout(700); dbg={rescue:{kind:'hurt',lot:'tailor',res:'juno'}}; await P.waitForTimeout(900); r=R();
  ok(r.n==='Jun Park'&&K().hidden.includes('juno')&&D().people===base+1,'Jun Park calls: he is not at his door meanwhile');
  dbg={goto:[r.x+1.1,r.z+0.4,r.y+0.1]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); h=await handed();
  console.log('   H2',R().st,JSON.stringify(h).slice(0,900));
  ok(R().st==='met'&&/Jun Park/.test(h.event)&&/the two have never spoken/.test(h.about)&&/Jun Park is a neighbour/.test(h.about),'getting to him: the story is told who he is, and that they never spoke ('+h.about.slice(0,110)+')');
  dbg={goto:[75,103]}; await P.waitForTimeout(900); dbg={rescue:'gone'}; await P.waitForTimeout(1200);
  ok(K().hidden.length===0&&!K().backs.includes('Jun Park'),'afterwards he is back at his place (and is not one of the strangers who turn up by day)');
  dbg={goto:[78.0,73.0]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); h=await handed();
  ok(/Jun Park/.test(h.event)&&/one night she climbed up to him when he was hurt on the roof of Hoshi Tailor/.test(h.about),'talking to him at his door later: that night is between them now');
  { const n0=K().n; dbg={goto:[75,60]}; await P.waitForTimeout(700); dbg={day:{phase:'night',calls:9}}; await P.waitForTimeout(700); dbg={rescue:{kind:'stuck',lot:'ramen',res:'mariko'}}; await P.waitForTimeout(900); r=R(); dbg={goto:[r.x+1.1,r.z+0.4,r.y+0.1]}; await P.waitForTimeout(900); dbg={act:1}; await quiet(); h=await handed();
    ok(/She|she knows him from the street/.test(h.about)&&/they have talked/.test(h.about)&&h.about.length<=900&&K().n===n0,'one she has talked with: that is told, too, and nobody new is in the book ('+h.about.length+' characters)'); dbg={goto:[75,103]}; await P.waitForTimeout(700); dbg={rescue:'gone'}; await P.waitForTimeout(700); }
  // customers: people she knows come in, and serving is noted
  dbg={zone:'mart',goto:[9.0,7.6]}; await P.waitForTimeout(900); dbg={act:1}; await quiet();
  const known0=new Set([...K().backs,'Jun Park','Tomas Abe','Kazu Ibe','Noel Ibarra','Marcus Vance']); const custs=[], got=new Set(); let dn=8;
  for(let s=0;s<4;s++){ dbg={zone:'street'}; await P.waitForTimeout(400); dbg={day:{phase:'morning',day:dn++}}; await P.waitForTimeout(600); dbg={zone:'mart',goto:[9.0,7.6]}; await P.waitForTimeout(800); dbg={act:1}; await P.waitForTimeout(800);
    dbg={work:{rush:10}}; { const t0=Date.now(); while(W().on&&Date.now()-t0<60000){ const sh=W().shift||{men:[],acts:[]}; for(const m of sh.men) if(m.id!=='chore'&&!got.has(s+m.id)){ got.add(s+m.id); custs.push(m.n); } const c=sh.acts.filter(x=>!x.no); if(!c.length){ await P.waitForTimeout(120); continue; } dbg={goto:[c[0].x,c[0].z]}; await P.waitForTimeout(450); dbg={act:1}; await P.waitForTimeout(450); } }
    await quiet(); for(const c of custs) known0.has(c)||0; }
  const familiar=custs.filter((c,i)=>known0.has(c)||custs.indexOf(c)<i);
  ok(custs.length>=16&&custs.length<=24&&familiar.length>=1,'over four shifts, '+familiar.length+' of the '+custs.length+' customers were people she knew ('+custs.join(', ')+')');
  await P.waitForTimeout(6000); ok(K().hidden.length===0,'…and nobody of the street is left away from his place ('+JSON.stringify([K().hidden,W().on,(W().shift||{men:[]}).men.map(m=>[m.n,m.st]),(W().shift||{}).total])+')');
  dbg={known:'k'}; await P.waitForTimeout(900); k=K(); { let all=k.text; for(const q of ['juno','tomas','kazu','noel','mariko',...k.text.split('\n').map(l=>l.split(' | ')[1]).filter(Boolean).map(n=>'n:'+n)]){ dbg={known:q}; await P.waitForTimeout(400); all+=K().text; } k={...K(),text:all}; }
  console.log('   K:',k.open,k.text.length,(k.text.match(/== .*/g)||[]).length,(k.text.match(/.*(served him|climbed up).*/gi)||[]).slice(0,4).join(' / '));
  ok(k.open&&/People you know/.test(k.text)&&k.text.includes('Marcus Vance')&&/she served him at Mimasu Mart/i.test(k.text)&&/one night she climbed up to him/i.test(k.text),'K: the people she knows, each with what has passed ('+k.n+' people)');
  dbg={known:'k'}; await P.waitForTimeout(900); ok(K().open===false,'K again closes it');
  await P.waitForTimeout(500);
  console.log('   godot log errors:', out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)).slice(0,4).join(' | ').slice(0,600));
  g.kill(); await browser.close();
})();
