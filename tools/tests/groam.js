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
  const DESK={mart:[8.5,7.3]}; const D=()=>last().dbg||{}; const W=()=>D().work||{}; const Y=()=>D().day||{};
  const sent=()=>P.evaluate(()=>window.__sent.slice().map(String));
  const quiet=async()=>{ await P.waitForTimeout(900); await P.evaluate(()=>{ const p=document.createElement('p'); p.textContent='The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); for(let i=0;i<40;i++){ await P.waitForTimeout(300); if(i>8&&D().wait===false) break; } };
  //{mart:[8.5,7.3],ramen:[6.9,3.2],laundry:[3.2,5.0],bar:[9.7,3.7]};
  const NAME={mart:'Mimasu Mart',ramen:'Kumo Ramen',laundry:'Awa Coin Laundry',bar:'Blue Hour Bar'};
  const go=async z=>{ dbg={zone:z}; await P.waitForTimeout(900); };
  // the circle
  await go('street'); dbg={day:{phase:'morning',t:5,sky:'clear'},work:{worked_day:0}}; await P.waitForTimeout(900);
  ok(W().circles.length===4&&W().circles.map(c=>c[0]).sort().join()==='bar,laundry,mart,ramen'&&W().circles.some(c=>c[1]==='Work · courage'),'morning, in the street: a circle at the door of each of the four places ('+JSON.stringify(W().circles)+')');
  await go('mart'); ok(W().circles.length===1&&W().circles[0][1]==='Work here','inside: a circle where the shift starts ('+JSON.stringify(W().circles)+')');
  dbg={goto:DESK.mart}; await P.waitForTimeout(700); ok(JSON.stringify(D()).includes('work.desk.mart')||D().near==='spot','standing in it, E is the shift ('+JSON.stringify(D().near)+')');
  dbg={act:true}; await P.waitForTimeout(900); ok(W().on===true&&W().circles.length===0,'E there starts the shift, and the circle is gone');
  await go('street'); await P.waitForTimeout(700); ok(W().circles.length===0,'the shift done with: no circle any more today');
  dbg={day:{phase:'afternoon',t:5}}; await P.waitForTimeout(700); ok(W().circles.length===0,'in the afternoon: none');
  await go('arcade'); dbg={day:{phase:'morning',day:3,t:5}}; await P.waitForTimeout(700); ok(W().circles.length===0,'nor in a room where there is no such work');
  // the strolling
  const zs=['street','mart','bar','laundry','ramen','arcade','karaoke','sento','clinic','koban'];
  await go('street'); dbg={goto:[75,104]}; await P.waitForTimeout(400); dbg={roam:true}; await P.waitForTimeout(300);
  const max={}, road=[], far=[], jump=[]; let prev={};
  for(const z of zs){ await go(z); dbg={goto:{street:[75,104],mart:[2,7.4],bar:[2,9.5],laundry:[7,4.6],ramen:[1.2,4.2],arcade:[10,8],karaoke:[7,8],sento:[7,10.5],clinic:[8.8,7.4],koban:[1.2,4.6]}[z]}; prev={}; const n=z==='street'?300:170;
    for(let k=0;k<n;k++){ const r=D().roam||{}; for(const id in r){ const [x,zz,d]=r[id]; max[id]=Math.max(max[id]||0,d); if(z==='street'){ if(x>72.1&&x<77.9&&zz>12&&zz<115) road.push(id); if(d>3.1) far.push(id+d); } if(prev[id]&&Math.hypot(prev[id][0]-x,prev[id][1]-zz)>0.7) jump.push(id); prev[id]=[x,zz]; } await P.waitForTimeout(130); }
  }
  console.log('   farthest from his place:',JSON.stringify(max));
  const moved=Object.values(max).filter(v=>v>0.4).length;
  ok(moved>=Object.keys(max).length*0.7&&Object.keys(max).length>=15,moved+' of '+Object.keys(max).length+' people took a walk');
  ok(!road.length&&!far.length&&!jump.length,'nobody in the road, too far or jumping ('+[...new Set(road)]+' / '+[...new Set(far)].slice(0,4)+' / '+[...new Set(jump)]+')');
  // he stops for you
  await go('street'); const at=D().roam.juno||D().roam.tomas; dbg={goto:[at[0]-1.2,at[1]]}; await P.waitForTimeout(1500); const id=D().roam.juno?'juno':'tomas'; const p0=D().roam[id]; let mv=0; for(let k=0;k<70;k++){ const q=D().roam[id]; mv=Math.max(mv,Math.hypot(q[0]-p0[0],q[1]-p0[1])); await P.waitForTimeout(130); }
  ok(mv<0.25&&D().near===id||mv<0.25,'next to you he stays ('+mv.toFixed(2)+' m, near '+JSON.stringify(D().near)+')');
  ok(!/SCRIPT ERROR/.test(out),'no script errors'+(out.match(/SCRIPT ERROR[^\n]*\n[^\n]*/)||[''])[0]);
  await browser.close(); g.kill(); process.exit(0);
})();
