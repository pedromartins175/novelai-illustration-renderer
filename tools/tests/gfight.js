// 🥊 Fights on the roofs: the rules, the roofs, what is told, and whole fights in real time (fight_play.gd, played inside the game by real key and
// mouse events); then the way to the story through the bridge, with a page that is not there
const http=require('http'), {spawn,spawnSync}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js');
(async()=>{
  for(const [part,quick] of [['rules',1],['break',1],['moves',1],['gang',1],['roofs',1],['story',1],['real',0]]){
    const r=spawnSync(GODOT,['--headless',...(quick?['--fixed-fps','60']:[]),'--path',ROOT+'/godot','-s',__dirname+'/fight_play.gd','--','--native','--test','--quiet','--part='+part],{encoding:'utf8',timeout:300000,maxBuffer:1<<26});
    const t=(r.stdout||'')+(r.stderr||''); console.log('-- '+part); console.log(t.split('\n').filter(l=>/^(PASS|FAIL|   )/.test(l)&&!/^ +(at:|\[|GDScript)/.test(l)).join('\n'));
    const bad=t.split('\n').filter(l=>/SCRIPT ERROR|^ERROR:/.test(l)&&!/leaked|still in use|ALSA|audio/.test(l)); ok(r.status===0&&!bad.length,part+': played to the end, no errors'+(bad.length?' ('+bad.slice(0,3).join(' | ').slice(0,300)+')':'')); }
  // through the bridge
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}});
  let dbg=null, last={}, turns=[];
  await P.exposeFunction('__nodePost',(data)=>new Promise((res,rej)=>{ if(dbg){ const o=JSON.parse(data); o.dbg=dbg; dbg=null; data=JSON.stringify(o); }
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('end',()=>{ last=JSON.parse(t); for(const e of last.events||[]) if(e.t==='turn') turns.push(e); res(t); });}); r.on('error',rej); r.setTimeout(3000,()=>r.destroy(new Error('timeout'))); r.end(data); }));
  await P.evaluate(()=>{ window.__godotXhr=(o)=>window.__nodePost(o.data).then(t=>o.onload({status:200,responseText:t}),()=>o.onerror()); });
  const W=(ms)=>P.waitForTimeout(ms), D=()=>last.dbg||{}, F=()=>D().fight||{}, R=()=>D().resc||{};
  const until=async(f,ms=8000)=>{ const t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await W(100); } return false; };
  const act=async(d,ms=600)=>{ dbg=d; await until(()=>dbg===null,3000); await W(ms); };
  const quiet=async()=>{ await W(900); await P.evaluate(()=>{ const p=document.createElement('p'); p.textContent='The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); await until(()=>D().wait===false,14000); };
  const sent=()=>P.evaluate(()=>window.__sent.slice().map(String));
  await W(6000); await act({day:{phase:'night',calls:9},fight:{gang:['common']}},900);
  await act({rescue:{kind:'threatened',lot:'sushi'},fight:{still:true}},900);
  let r=R(); ok(r.kind==='threatened'&&r.st==='calling'&&F().foes.length===1&&F().foes[0].st==='threat'&&!F().on,'someone is threatened on the roof of Nami Sushi; the other man stands by him ('+JSON.stringify(F().foes)+')');
  const people=D().people;
  await act({fight:{win:'down'}},900); ok(F().ended==='down'&&!F().on&&turns.length===0,'he is knocked out: nothing is told yet');
  let n0=(await sent()).length; await act({goto:[r.x+0.9,r.z+0.5,r.y+0.1]},900); ok(/Talk to/.test(D().prompt),'beside the one who called: "'+D().prompt+'"');
  await act({act:1},300); await quiet(); let s=(await sent()).slice(n0);
  ok(s.length===1&&turns.length===1&&/now that the other man is down/.test(s[0])&&R().st==='met','E: exactly one turn reaches the page ('+String(s[0]).slice(0,130)+')');
  ok((D().known||{}).n>=1&&R().c.met===1&&R().book===1,'he is in her book and in the record of the calls');
  await act({goto:[75,103]},900); await act({work:{money:10000}},400);
  await act({rescue:{kind:'threatened',lot:'grill'},fight:{still:true}},900); r=R(); n0=(await sent()).length; turns=[];
  await act({goto:[r.x+(r.x<65?1.5:-1.5),r.z+(r.z<93?1.5:-1.5),r.y+0.1]},900); await act({fight:{lose:1}},4500); await quiet(); s=(await sent()).slice(n0);
  ok(D().work.money===8000&&R().st===''&&F().foes.length===0&&s.length===1&&/Come round/.test(s[0])&&/¥2,000/.test(turns[0].about),'lost: ¥2,000 of ¥10,000 are gone, so are the two men, one turn ('+String(s[0]).slice(0,120)+')');
  ok(D().day.lost===1&&F().data.lost===1&&F().data.level<0,'the night and the story remember it ('+JSON.stringify(F().data)+')');
  // the link is gone at the very moment she loses: it is told when it is back
  await W(4000); await act({goto:[75,103]},900); await act({rescue:{kind:'threatened',lot:'bakery'},fight:{still:true}},900); r=R(); turns=[]; await act({goto:[r.x+(r.x<65?1.5:-1.5),r.z+(r.z<93?1.5:-1.5),r.y+0.1]},900);
  dbg={fight:{lose:1}}; await until(()=>dbg===null); await P.evaluate(()=>{ window.__pause=window.__godotXhr; window.__godotXhr=(o)=>setTimeout(()=>o.onerror(),50); }); await W(9000); const early=turns.length; await P.evaluate(()=>{ window.__godotXhr=window.__pause; });
  ok(early===0&&await until(()=>turns.length===1&&/Come round/.test(turns[0].text),20000),'she loses while the page is away: told once it is back ('+turns.map(t=>t.text).join(' | ')+')'); await quiet();
  await act({goto:[75,103]},900); await act({rescue:{kind:'threatened',lot:'tea'}},900); await act({rescue:'key'},900); ok(F().foes.length===0&&R().st===''&&D().people===people-2,'R switches the calls off: both are gone ('+D().people+' people)');
  const bad=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(!bad.length,'no errors in the game'+(bad.length?': '+bad.slice(0,3).join(' | '):''));
  g.kill(); await browser.close();
})();
