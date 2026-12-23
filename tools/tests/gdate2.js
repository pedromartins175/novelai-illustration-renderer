// 🌙 Being together: telling him, being told, breaking off; what can go wrong with a date (see gdate.js)
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js');
(async()=>{
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}}); await require('./oneboot.js').plainMoves(P);
  // the script that is not there: "asks" collects what the game asks (and turns, in order), "say" has the next answers by kind
  let aiOn=true, real=false, root={}, gotReal=[]; const rootOf=()=>root[story]||story;
  let dbg=null, replies=[], dateBad=0, story='s-one', key=true, script=true, answers=[], asks=[], order=[], say={}, delay={}, mute=new Set(), acked=[];
  const dflt=(e)=>({decide:{ok:true,yes:true,taste:0,why:''},note:{ok:true,text:'Tonight by your house? I will bring the umbrella. – Hugo'},hello:{ok:true,v:'1.11.0',root:rootOf(),ai:aiOn},mark:{ok:true,root:rootOf()},judge:{ok:true,trust:0,heart:0,why:''},secret:{ok:true,steps:4,likes:3},step:{ok:true,text:'He once '+['','gave a stranger his coat and never saw it again','let his brother take the blame','burned the letters','means to leave the city in spring'][e.n]},bond:{ok:true}})[e.what]||{err:'?'};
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
  await act({day:{phase:'afternoon',day:3}},700); await act({date:{luck:0.9}}); await act({work:{money:20000}});
  let t, d, r;
  // ---- feelings
  await act({day:{phase:'afternoon',day:12}},600); await by(75,30); await until(()=>T().st===''); await act({bond:{set:{tomas:{trust:3,heart:3,pt:0,ph:0},mariko:{trust:2,heart:3}}}});
  say.decide=[{ok:true,yes:true,why:'he has waited for it'}]; say.judge=[{ok:true,trust:1,heart:1,why:'they said it at last',turned:true}]; await by(72.0,51.5); await f('f'); ok(menu().includes('Tell him how you feel'),'in love: '+menu().join(' | ')); await pick(/Tell him/); ok(menu()[0]==='Not now','asked once more: '+menu().join(' | ')); await pick(/Yes, tell/); await until(()=>last('decide').kind==='confess'); await W(700); t=turnIs();
  ok(/tell Tomas Abe how she feels/.test(t.event)&&/He wants to be with her too: he has waited for it/.test(t.about),t.about.slice(0,120)); await write(); ok(!E('tomas').tg,'nothing is settled before the scene is judged'); await by(75,30); await until(()=>E('tomas').tg); ok(last('judge').kind==='confess'&&E('tomas').tg&&/Tomas Abe: together/.test(D().flash),'judged: together ('+D().flash+')');
  await until(()=>/are a couple|They are a couple/.test(last('bond').text||''),9000); ok(/They are a couple/.test(last('bond').text),'the Lorebook says so'); await act({known:'k'},700); await act({known:'tomas'},600); ok(/You are together/.test(K().text)&&/Close to you \| Tomas Abe/.test(K().text),'K too'); await act({known:'k'});
  // …and another: the fact is told, nothing more
  say.judge=[{ok:true,trust:0,heart:-1,why:'he looked away',turned:false}]; await by(72.0,31.5); await f('f'); await pick(/Tell him/); await pick(/Yes, tell/); await until(()=>/how she feels about him/.test((lastTurn()||{}).event||'')&&/Marcus/.test(lastTurn().event)); t=turnIs(); ok(/also together with Tomas Abe; whether he knows is for the story/.test(t.about),'someone else: that is told as a fact'); await write(); await by(75,40); await W(2500); ok(!E('mariko').tg,'the scene went another way: not together');
  // he tells her, at the end of a date
  await act({date:{luck:0.1}}); await act({day:{phase:'afternoon',day:20}},600); await by(72.0,31.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); await write(); await act({zone:'bar',goto:[3.1,3.3]},2600); await e(); await write(); await act({zone:'street'},1500);
  await f('f'); await pick(/Say goodbye/); t=turnIs(); ok(/Before they part he tells her how he feels/.test(t.about)&&T().st==='answer','he may be the first to say it'); await write(); await f('f'); ok(menu().length===3&&/I feel the same/.test(menu()[0]),'she answers: '+menu().join(' | ')); await pick(/I feel the same/); t=turnIs(); ok(E('mariko').tg&&/from now on they are together/.test(t.about),'yes: together'); await write();
  // breaking it off
  await until(()=>T().st==='',30000); await by(72.0,31.5); await W(500); const hm=E('mariko'); await f('f'); await pick(/Break it off/); ok(/No, stay together/.test(menu()[0]),'asked once more: '+menu().join(' | ')); await pick(/Yes, break/); t=turnIs(); ok(!E('mariko').tg&&E('mariko').t===hm.t&&E('mariko').h===1&&/it is over/.test(t.event),'it is over; he still trusts her as before'); await write(); await by(75,40); await W(2500);
  await act({bond:{set:{tomas:{extra:{leaves:20}}}}}); await act({day:{phase:'morning',day:21}},500); asks=[]; await act({date:{roll:1}},900); ok(!E('tomas').tg&&T().offer.kind==='end','after something grave he may end it: a note ('+T().offer.kind+')'); await W(1500); ok(last('note').kind==='end','…of that kind'); await by(78.9,65.5); await e(); await act({date:{note:true}},700); t=turnIs(); ok(/He has ended it/.test(t.about),'read: '+t.about.slice(0,120)); await write();
  // ---- trouble
  await act({day:{phase:'afternoon',day:25}},600); mute.add('decide'); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); ok(T().pend,'he thinks it over'); await until(()=>!T().pend,40000); await until(()=>B().held===0&&/^ask Tomas/.test(lastTurn().event||''),9000); t=turnIs(); ok(!T().pend&&T().st==='on'&&/He says yes\./.test(t.about),'no answer for too long: likely yes, and no reason is made up'); await write(); mute.clear();
  await act({date:{reload:1}},900); ok(T().st===''&&!T().on.key&&!K().hidden.includes('tomas')&&T().day===25,'closed and opened again in the middle of a date: it is over');
  await act({day:{phase:'afternoon',day:27}},600); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); await write(); await act({day:{phase:'afternoon',t:476}},300); await W(9000); ok(T().st==='on'&&D().day.phase==='afternoon','the afternoon does not end in the middle of it'); await act({day:{t:700}},1500); ok(T().st!=='on','…but not for ever');
  await until(()=>T().st==='',30000); await act({day:{phase:'afternoon',day:29}},600); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); await act({date:{bag:{coffee:1}}}); const n0=D().people; story='s-other'; await until(()=>B().sid==='s-other'); await W(800); ok(T().st===''&&!Object.keys(T().bag).length&&D().people<n0,'another story in the middle of it: he is gone, the bag is another'); story='s-one'; await until(()=>B().sid==='s-one'); await W(800); ok(T().bag.coffee===1&&T().st==='','…and back: hers again'); await write();
  // at the worst
  const lng='something with a rather long name in it'; await act({day:{phase:'afternoon',day:33,sky:'storm'}},600); await act({bond:{set:{tomas:{trust:4,heart:3,likes:[lng,'cats and more cats',lng+' x'],dislikes:['cat hair on everything','stray dogs']},mariko:{together:true}}}}); await by(72.0,51.5); say.decide=[{ok:true,yes:true,why:'a reason that goes on for quite a few words more than anybody needs'}]; await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); turnIs(); await write(); await act({goto:[94.3,49.9]},9000); await e(); t=turnIs(); await write();
  ok(dateBad===0&&asks.every(x=>(x.facts||'').length<=400),'nothing told is ever longer than it may be ('+t.about.length+')'); await f('f'); await pick(/Say goodbye/); await write();
  await until(()=>T().st==='',30000);
  // the AI switched off: nothing is asked, nothing is made up
  aiOn=false; story='s-noai'; asks=[]; await until(()=>B().sid==='s-noai'); await W(1500); await act({day:{phase:'morning',day:40}},600); await act({date:{luck:0.1}}); await act({bond:{set:{tomas:{trust:2}}}}); say.note=[{err:'the AI is switched off in the Illustrator settings'}]; await act({date:{offer:['tomas','note','night']}},2500); await by(78.9,65.5); await e(); ok(menu()[0]==='note'&&menu()[1]==='','the AI switched off: a note with the facts only'); await act({date:{note:false}},700); t=turnIs(); ok(/She will not go/.test(t.about)&&!/The note says/.test(t.about),'…declined: '+t.about.slice(0,110)); await write();
  await act({day:{phase:'afternoon',day:41}},600); asks=[]; await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await W(500); t=turnIs(); ok(T().st==='on'&&/He says yes\./.test(t.about)&&!asks.some(x=>x.what==='decide'),'…and he answers at once, the closer the likelier'); await write();
  await W(500); const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors in the log '+err.slice(0,3).join(' | ').slice(0,500));
  g.kill(); await browser.close();
})();
