// 🌙 Dates, played roughly: all sixteen places, keys in a hurry, no answers, and one evening on foot in real time (ONLY=places|rough|walk)
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js');
(async()=>{
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}}); await require('./oneboot.js').plainMoves(P);
  // the script that is not there: "asks" collects what the game asks (and turns, in order), "say" has the next answers by kind
  let real=false, root={}, gotReal=[]; const rootOf=()=>root[story]||story;
  let dbg=null, replies=[], dateBad=0, story='s-one', key=true, script=true, answers=[], asks=[], order=[], say={}, delay={}, mute=new Set(), acked=[];
  const dflt=(e)=>({decide:{ok:true,yes:true,taste:0,why:''},note:{ok:true,text:'Tonight by your house? I will bring the umbrella. – Hugo'},hello:{ok:true,v:'1.11.0',root:rootOf(),ai:true},mark:{ok:true,root:rootOf()},judge:{ok:true,trust:0,heart:0,why:''},secret:{ok:true,steps:4,likes:3},step:{ok:true,text:'He once '+['','gave a stranger his coat and never saw it again','let his brother take the blame','burned the letters','means to leave the city in spring'][e.n]},bond:{ok:true}})[e.what]||{err:'?'};
  await P.exposeFunction('__nodePost',(data)=>new Promise((res,rej)=>{ const o=JSON.parse(data); if(dbg){ o.dbg=dbg; dbg=null; } if(real&&o.answers) gotReal.push(...o.answers); if(!real){ delete o.answers; delete o.storyId; } if(key&&!real) o.storyId=story; const now=Date.now(), due=real?[]:answers.filter(a=>a.at<=now); if(due.length) o.answers=due.map(a=>({id:a.id,data:a.data})); data=JSON.stringify(o);
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('end',()=>{ const q=JSON.parse(t); replies.push(q); if(replies.length>50) replies.shift();
      for(const id of q.got||[]){ acked.push(id); answers=answers.filter(a=>a.id!==id); }
      for(const e of q.events||[]){ if(e.t==='turn') order.push(e); if(e.t==='ask'){ asks.push(e); order.push(e); if(script&&!real&&!mute.has(e.what)){ const l=say[e.what]; const d=l&&l.length?l.shift():dflt(e); answers.push({id:e.id,data:d,at:Date.now()+(delay[e.what]||60)}); } } }
      if(!real){ q.events=(q.events||[]).filter(e=>e.t!=='ask'); t=JSON.stringify(q); } res(t); });}); r.on('error',rej); r.setTimeout(3000,()=>r.destroy(new Error('timeout'))); r.end(data); }));
  await P.evaluate(()=>{ window.__godotXhr=(o)=>window.__nodePost(o.data).then(t=>o.onload({status:200,responseText:t}),()=>o.onerror()); });
  const W=(ms)=>P.waitForTimeout(ms), D=()=>replies[replies.length-1].dbg||{}, B=()=>D().bonds||{e:{}}, K=()=>D().known||{}, E=(k)=>B().e[k]||{};
  const until=async(f,ms=8000)=>{ const t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await W(100); } return false; };
  const act=async(d,ms=600)=>{ dbg=d; await until(()=>dbg===null,3000); await W(ms); };
  const write=async(t)=>{ await W(600); await P.evaluate((t)=>{ const p=document.createElement('p'); p.textContent=t||'The street went on below as if nothing had happened, the lanterns swaying a little in the wind, and somewhere a shutter rattled down for the night while the two of them looked at each other.'; document.querySelector('.ProseMirror').appendChild(p); }); await until(()=>D().wait===false,12000); await W(200); };
  const at={mariko:[72.0,31.5],tomas:[72.1,51.5],juno:[77.8,73.0]}, away=[75,103];
  // stand by him, E, the story answers, walk away; "a" is what the script says of it
  const talk=async(who,a)=>{ if(a) say.judge=[a]; const n=asks.filter(x=>x.what==='judge').length; await act({goto:at[who]},900); await act({act:1},300); await write(); await act({goto:away},300); await until(()=>asks.filter(x=>x.what==='judge').length>n,3000); await W(700); };
  const lastTurn=()=>order.filter(x=>x.t==='turn').pop(), judges=()=>asks.filter(x=>x.what==='judge');
  await W(6000);
  await P.evaluate(()=>{document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'street',hero:'Selka',sv:'3.70.0',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''}]});}); await W(2500);


  const T=()=>D().dates||{}, last=(w)=>asks.filter(x=>x.what===w).pop()||{}, f=(n)=>act({date:{key:n}},500), menu=()=>T().menu||[];
  const pick=async(re)=>{ await until(()=>menu().some(x=>re.test(x)),3000); const i=menu().findIndex(x=>re.test(x)); if(i<0) return false; await f(i+1); return true; };
  const turnIs=()=>{ const t=lastTurn()||{}; if((t.event||'').length>260||(t.about||'').length>900) dateBad++; return t; };
  const e=async()=>{ await act({act:1},500); }, by=(x,z)=>act({goto:[x,z]},900);
  await until(()=>B().hello==='ok',9000);
  const hint=async(re,ms=60000)=>until(()=>re.test(D().prompt),ms);
  const quietly=()=>until(()=>B().out.length===0&&B().due===0&&B().held===0,20000);
  await act({day:{phase:'night',day:3,calls:0}},700); await act({date:{luck:0.9}}); await act({work:{money:60000}});
  const at0=[72.0,51.5], invite=async()=>{ await by(...at0); await until(()=>D().known.hidden.length===0&&T().st==='',30000); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on',9000); await write(); return T().st==='on'; };
  const bye=async()=>{ await f('f'); await pick(/Say goodbye/); await write(); await by(75,30); await until(()=>T().st==='',40000); await quietly(); };
  if(!process.env.ONLY||/places/.test(process.env.ONLY)){
  console.log('— the sixteen places, told for two');
  const PL=[['ramen',3.4,3.75],['bar',3.1,3.3],['bar',2.4,9.0],['karaoke',10.4,2.0],['arcade',6.6,3.7],['arcade',9.2,1.75],['sento',11.6,10.75],['street',85.3,111.25],['street',95.2,102.5],['street',51.0,102.1,2],['street',54.0,100.9,2],['street',104.3,99.8],['street',94.3,49.9],['roof',81.4,101.9],['home',1.25,4.6],['street',98.1,98.9]];
  let day=4, got=0, k=0; const missing=[];
  while(k<PL.length){ await act({day:{phase:'night',day:day++,calls:0},bond:{set:{tomas:{trust:4,heart:3,pt:0,ph:0,likes:['cats and quiet evenings under the lanterns','old music'],dislikes:['loud places where nobody can hear a word','rain']}}}},900); if(!await invite()){ console.log('   no date',JSON.stringify(T())); break; }
    for(let j=0;j<3&&k<PL.length;j++,k++){ const [z,x,y,h]=PL[k]; await act({zone:z},900); await act({goto:h===undefined?[x,y]:[x,y,h]},1500); await until(()=>T().off<3.2,30000); await W(500); const pr=D().prompt; const n=order.length, dn=T().done.length; await e(); await until(()=>order.slice(n).some(x=>x.t==='turn'),7000); const t=turnIs();
      if(T().done.length===dn+1&&/Tomas/.test(pr)) got++; else missing.push(PL[k].join()+' '+pr+' '+JSON.stringify([T().off,T().zone,T().done]));
      console.log('   '+pr+' | '+t.event+' | '+t.about+' ('+t.event.length+'/'+t.about.length+')'); await write(); }
    await act({zone:'street'},700); await bye(); }
  ok(got===16&&dateBad===0,'all sixteen: '+got+', each within 260 / 900 '+missing.join(' ; ')); }
  if(!process.env.ONLY||/rough/.test(process.env.ONLY)){
  console.log('— keys in a hurry, no answers, everything built anew');
  await act({day:{phase:'night',day:20,calls:0},bond:{set:{tomas:{trust:3,heart:1,pt:0,ph:0,likes:[],dislikes:[]}}}},900); await invite(); await act({zone:'ramen',goto:[3.4,3.75]},2600); await quietly();
  mute.add('bond'); let n=order.filter(x=>x.t==='turn').length; const m=D().work.money; dbg={act:1}; await W(400); const held=B().held; await act({typed:'And I sing.'},300); const fl=D().flash; await act({act:1},300); await act({act:1},300); const during=order.filter(x=>x.t==='turn').length-n; await until(()=>B().held===0,9000); await W(500);
  const sent=order.filter(x=>x.t==='turn').slice(n); ok(held===1&&during===0&&/A moment/.test(fl)&&sent.length===1&&/bowl of ramen each/.test(sent[0].event)&&D().work.money===m-1800,'while the turn waits for the Lorebook: E again and a typed line send nothing else, nothing is lost or paid twice ('+sent.map(x=>x.event||x.text).join(' | ')+'; '+fl+')'); await write();
  // the script wrote it, and its answer never came
  await act({bond:{late:1}},600); mute.clear(); asks=[]; await act({zone:'street'},700); await bye(); await until(()=>asks.filter(x=>x.what==='bond'&&x.name==='Tomas Abe').length>0,20000); await W(3500); const bl=asks.filter(x=>x.what==='bond'&&x.name==='Tomas Abe'); ok(bl.length>0&&bl.length<8&&!/Right now/.test(bl[bl.length-1].text),'"Right now" is taken out again also when no answer came ('+bl.length+' asks; '+bl[bl.length-1]?.text+')');
  await W(4000); ok(asks.filter(x=>x.what==='bond').length===bl.length,'…and then it is quiet');
  await act({day:{phase:'night',day:21,calls:0}},900); await invite(); await P.evaluate(()=>{document.getElementById('cast').textContent=document.getElementById('cast').textContent.replace('"hero":"Selka"','"hero":"Mira"');}); await W(3500); ok(T().st==='on'&&K().hidden.includes('tomas'),'the town built anew in the middle of it: he is still with her'); await act({day:{phase:'night',day:21,calls:0}},700); await bye(); ok(K().hidden.length===0,'…and afterwards back at his place ('+K().hidden+')');
  // a note, E pressed twice
  await act({day:{phase:'morning',day:22}},900); await act({date:{offer:['tomas','note','night']}},900); await by(78.9,65.5); dbg={act:1}; await until(()=>menu()[0]==='note'); await act({date:{key:'e'}},50); const once=menu()[0]; console.log('   ',once,JSON.stringify(T().plan)); ok(once==='note'&&!T().plan.key,'E twice opens the note, and does not say yes'); await f('esc'); await act({day:{phase:'morning',day:21}},300);
  // busy: the bed, G
  await act({day:{phase:'night',day:22,calls:0}},900); await invite(); await act({zone:'home',goto:[1.6,1.6]},1500); await act({act:1},700); ok(D().day.day===22&&/is with you/.test(D().flash),'no sleep while he is there: '+D().flash);
  await act({zone:'street'},700);
  // he tells her; no is no
  await act({bond:{set:{tomas:{heart:3,together:false}}},date:{luck:0}},400); await act({goto:[98.1,98.9]},2000); await until(()=>T().off<3.2,30000); await e(); await write(); console.log('   ',D().prompt,JSON.stringify(T().done)); await f('f'); await pick(/Say goodbye/); await write(); ok(T().st==='answer','he tells her how he feels'); await f('f'); ok(menu().length===3,'three answers: '+menu().join(' | ')); await W(900); await f('e'); ok(menu().length===3&&T().st==='answer','E alone answers nothing: she has to choose one'); await pick(/^No$/); await write(); await by(75,30); await until(()=>T().st==='',40000); ok(!E('tomas').tg,'no: nothing between them');
  await act({day:{phase:'night',day:40,calls:0}},900); await act({date:{luck:0.1}}); await invite(); await act({goto:[98.1,98.9]},2000); await until(()=>T().off<3.2,30000); await e(); await write(); await f('f'); await pick(/Say goodbye/); await write(); ok(T().st!=='answer','weeks later he does not press her again ('+T().st+')'); await by(75,30); await until(()=>T().st==='',40000); await act({date:{luck:0.9}}); }
  if(!process.env.ONLY||/walk/.test(process.env.ONLY)){
  console.log('— an evening in real time, on foot');
  await act({day:{phase:'night',day:50,calls:0},bond:{set:{tomas:{trust:3,heart:1,pt:0,ph:0}}}},900); const spotOf={}; for(const [z,x,y] of [['ramen',3.4,3.75],['arcade',6.6,3.7]]){ await act({zone:z,goto:[x,y]},700); spotOf[z]=[D().x,D().z]; } await act({zone:'street'},500); await by(...at0); await until(()=>T().st===''&&K().hidden.length===0,30000); const t00=Date.now(); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on',9000); const c0=D().day.t;
  let in2, far=0, stuck=0, log=[]; const read=async(what)=>{ await W(6000); await write(); await W(9000); log.push(what+' '+Math.round((Date.now()-t00)/1000)+' s, clock '+Math.round((D().day.t||0)-c0)); };
  let trail=[]; const back=async()=>{ const old=trail; trail=[]; for(const [x,z] of old.slice().reverse()) if(await step(x,z,/Go back out/,4000)&&/Go back out/.test(D().prompt)) return true; return go(...in2,/Go back out/,9000); };
  const step=async(x,z,re,ms=40000)=>{ dbg={to:[x,z]}; await W(300); const t=Date.now(); let last=[D().x,D().z], sl=0; while(Date.now()-t<ms){ await W(150); if(!trail.length||Math.hypot(D().x-trail[trail.length-1][0],D().z-trail[trail.length-1][1])>0.7) trail.push([D().x,D().z]); far=Math.max(far,T().zone===(T().zone&&T().zone)?T().off:0); if(re&&re.test(D().prompt)) return true; if(Math.hypot(D().x-x,D().z-z)<0.5) return !re||hint(re,1500); if(Math.hypot(D().x-last[0],D().z-last[1])<0.05) sl++; else sl=0; last=[D().x,D().z]; if(sl>12) return re?re.test(D().prompt):false; } return false; };
  // (a click walks straight: at something solid she goes round it, as a player would)
  const go=async(x,z,re,ms)=>{ for(const [a,b] of [[0,0],[1.6,0.3],[-1.6,0.3],[2.6,1.2],[-2.6,1.2]]){ if(a){ await step(D().x+a,D().z+b,re,2500); if(re&&re.test(D().prompt)) return true; await step(D().x,D().z+Math.sign(z-D().z)*3,re,2500); } if(await step(x,z,re,ms)) return true; if(!re&&Math.hypot(D().x-x,D().z-z)<1.2) return true; } return false; };
  const zoneIs=(z)=>until(()=>T().zone===z,9000);
  await read('set out');
  ok(await go(72.0,22.0,/Go into Kumo Ramen/),'on foot to Kumo Ramen: '+D().prompt); await e(); await W(2500); ok(await zoneIs('ramen'),'both inside'); const o=[300+0,420]; const in1=[D().x,D().z]; await read('went in');
  console.log('   in at',in1); await go(...spotOf.ramen,/ramen with/i,15000); ok(/ramen with/.test(D().prompt),'at the counter: '+D().prompt); await e(); await W(2500); ok(T().sits&&D().sat==='stool','side by side'); await read('ramen');
  ok(await go(in1[0],in1[1]+1.2,/Go back out/,20000),'out: '+D().prompt); await e(); await W(2500); ok(await zoneIs('street'),'both outside');
  await go(72.0,54.0); await go(78.6,55.0); ok(await go(79.0,55.0,/Go into Pixel Den/,9000)||await go(78.6,58.5,/Go into Pixel Den/)||await go(78.6,51.0,/Go into Pixel Den/),'to Pixel Den: '+D().prompt); await e(); await W(2500); ok(await zoneIs('arcade'),'both inside'); in2=[D().x,D().z]; await read('went in');
  // a call for help
  await act({rescue:{kind:'stuck',lot:'ramen'}},900); let r=D().resc; ok(r.st==='calling','someone calls for help'); await go(in2[0],in2[1]+1.2,/Go back out/,20000); await e(); await W(1500); await go(78.6,40); await go(72,30); console.log('   under the roof',Math.round((Date.now()-t00)/1000),'s'); await act({goto:[r.x+1.1,r.z+0.4,r.y+0.1]},1200); await e(); const tt=turnIs(); ok(/left him standing/.test(tt.about),'up there, and he is left below'); await read('rescue'); const left=T().left;
  await by(T().x-1.5,T().z); await W(2500); ok(T().st==='on'&&T().off<4,'back with him ('+left+' s away; '+T().facts.join(' ')+')');
  await go(78.6,52); await go(79.0,55.0,/Go into Pixel Den/,15000)||await go(78.6,58.5,/Go into Pixel Den/); await e(); await W(2500); await zoneIs('arcade'); await read('in again'); trail=[]; const g1=await go(...spotOf.arcade,/ with Tomas| against Tomas/i,15000); console.log('   at',D().x,D().z,spotOf.arcade); ok(g1,'a game: '+D().prompt); await e(); await read('game');
  await back(); await e(); await W(2000); await go(75.2,58); await go(75.2,109); await go(80.5,111.2); ok(await go(85.3,111.25,/oden with/i,15000)||(console.log('   at',D().x,D().z),false),'the stall: '+D().prompt); await e(); await read('oden');
  ok(T().done.length===3&&T().st==='on','three places, '+JSON.stringify(T().done)); await f('f'); await pick(/Say goodbye/); await read('goodbye'); await until(()=>T().st==='',40000);
  const real=(Date.now()-t00)/1000, clk=D().day.t-c0; console.log('   '+log.join('\n   ')); ok(clk<480&&D().day.phase==='night','the whole of it: '+Math.round(real)+' s for the player, '+Math.round(clk)+' s of the night\'s 840; he was at most '+Math.round(far*10)/10+' m away on foot'); }
  await W(500); const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors in the log '+err.slice(0,3).join(' | ').slice(0,500));
  g.kill(); await browser.close();
})();
