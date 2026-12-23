// 🌙 Dates, gifts, being together: she asks or he does, he walks along, scenes for two, judged once at the end
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js');
(async()=>{
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}});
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
  await act({day:{phase:'afternoon',day:3}},700); await act({date:{luck:0.9}}); await act({work:{money:20000}});
  // ---- what F offers, and to whom
  await by(72.0,51.5); ok(!/F ·/.test(D().prompt)&&T().hint==='','someone she hardly knows: only E ('+D().prompt+')');
  await act({bond:{set:{tomas:{trust:2,pt:0,likes:['cats']}}}}); await W(600); ok(/^E · Talk to Tomas Abe +F · More$/.test(D().prompt),'a friend: both keys in the prompt ('+D().prompt+')');
  await f('f'); ok(menu()[0]==='Talk'&&menu()[1]==='Invite him out'&&/Give him something \(no\) – nothing in your bag/.test(menu()[2])&&menu().length===3,'the menu: '+menu().join(' | '));
  await f('esc'); ok(menu().length===0,'closed again');
  // ---- a no
  say.decide=[{ok:true,yes:false,why:'his back hurts today'}]; await f('f'); await pick(/Invite/); ok(menu().join()==='Now – the rest of the afternoon,Tonight – instead of the roofs','when: '+menu().join(' | '));
  order=[]; await pick(/Tonight/); await until(()=>order.some(x=>x.t==='turn')); let t=turnIs(), d=last('decide');
  ok(d.kind==='invite'&&d.name==='Tomas Abe'&&d.facts.length<=400&&/tonight/.test(d.facts),'he is asked by the story ('+d.facts+')');
  ok(/^ask Tomas Abe whether he wants to spend tonight out with her/.test(t.event)&&/He says no: his back hurts today\./.test(t.about)&&order[0].what==='mark','no: the story is told so, with his reason ('+t.about.slice(0,150)+')'); await write();
  await f('f'); ok(/Invite him out \(no\) – not again today/.test(menu()[1])&&E('tomas').pt===0,'it costs nothing, and he is not asked twice a day'); await f('esc');
  // ---- now
  await act({day:{phase:'afternoon',day:4}},700); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on',9000); t=turnIs(); await write();
  ok(T().st==='on'&&T().key==='tomas'&&T().slots===3&&/They set out right away/.test(t.about)&&K().hidden.includes('tomas'),'yes, now: they are out together, and he is not at his place meanwhile');
  ok(B().cur.kind==='date'&&B().cur.key==='tomas','all is one thing now, until the end of it');
  // ---- he walks along
  dbg={to:[72.0,62.0]}; let far=0, mv=0; for(let i=0;i<24;i++){ await W(200); far=Math.max(far,T().off); mv=T().z; } ok(far<6&&T().off<2.6&&T().z>57,'he walks with her along the pavement (at most '+far+' m behind, now '+T().off+')');
  await act({to:[78.8,62.0]},4500); ok(T().off<2.6&&T().x>76,'over the road, too ('+T().off+' m)');
  await act({goto:[78.6,96.0]},5500); ok(T().off<3&&Math.abs(T().y)<0.3,'a long way: he runs after her ('+T().off+')');
  // up on a roof he does not follow
  const p0=[T().x,T().z]; await act({goto:[65,22,9.5]},500); await act({goto:[78.6,96.0,9]},200); await W(1500); await by(78.6,96.0); await W(2500); ok(T().off<4&&T().y<0.5,'he stays on the ground');
  // a room: through the door with her, round what stands there
  await act({zone:'arcade'},2500); ok(T().zone==='arcade'&&T().off<4,'he comes in with her ('+T().off+')');
  await act({goto:[6.6,3.7]},2500); ok(/^E · Play a cabinet against Tomas  \(¥200\) +F · Tomas …$/.test(D().prompt),'a place for two: '+D().prompt);
  const m0=D().work.money; await e(); t=turnIs(); ok(/play a fighting-game cabinet at Pixel Den against Tomas Abe/.test(t.event)&&/out together this afternoon, as friends/.test(t.about)&&/She pays for both, ¥200/.test(t.about)&&D().work.money===m0-200&&T().done.length===1,'a scene, with facts ('+t.about.slice(0,330)+')'); await write();
  ok(!/against/.test(D().prompt),'each place once a date ('+D().prompt+')');
  await act({date:{luck:0.1}}); await act({goto:[9.2,1.75]},1800); await e(); t=turnIs(); ok(/She won a plush|She won a tin/.test(t.about)&&Object.keys(T().bag).length===1,'the crane game: '+JSON.stringify(T().bag)); await write(); await act({date:{luck:0.9}});
  // a word with him, and with another, belongs to it
  await act({zone:'street'},1500); await by(94.3,50.2); await W(6000); ok(T().off<4,'out again, he comes along into the alley ('+T().off+')'); await act({goto:[94.3,49.9]},1500);
  ok(/Say hello to the cat with Tomas/.test(D().prompt),'the cat: '+D().prompt); await e(); t=turnIs(); ok(/he likes cats/.test(t.about),'what is known of his taste goes along'); await write(); ok(T().done.length===3,'three things: a full afternoon');
  // ---- goodbye, judged once
  asks=[]; await f('f'); say.judge=[{ok:true,trust:2,heart:1,why:'they laughed about the cat',like:'fighting games'}]; ok(menu().some(x=>/^Say goodbye – it was a full afternoon/.test(x)),'F: '+menu().join(' | ')); await pick(/Say goodbye/); t=turnIs();
  ok(/say goodbye to Tomas Abe at the end of their afternoon/.test(t.event)&&/a game at Pixel Den, the crane game at Pixel Den and the stray cat/.test(t.about),'goodbye: '+t.about.slice(0,200)); ok(judges().length===0,'not judged before it is told'); await write(); await until(()=>judges().length===1); d=last('judge');
  ok(d.kind==='date'&&d.facts.length<=300&&/out together this afternoon.*stray cat/.test(d.facts)&&asks.filter(x=>x.what==='judge').length===1,'then once, over the whole of it ('+d.facts+')');
  await until(()=>E('tomas').pt===3); ok(E('tomas').pt===3&&E('tomas').ph===1&&E('tomas').likes.includes('fighting games'),'+1 for the date, and what the judge says ('+E('tomas').pt+', '+E('tomas').ph+')');
  await by(75,30); await until(()=>T().st==='',12000); ok(T().st===''&&!K().hidden.includes('tomas'),'he goes, and is back at his place');
  await by(72.0,51.5); await f('f'); ok(/one date a day/.test(menu()[1]),'one date a day'); await f('esc');
  // ---- gifts
  await act({zone:'mart',goto:[3.4,4.3]},900); ok(/F · Buy a gift/.test(D().prompt),'at the shelves: '+D().prompt); await f('f'); const m1=D().work.money; ok(menu().length===8&&/Can of good coffee – ¥180/.test(menu()[0]),'eight things: '+menu().slice(0,3).join(' | ')); await pick(/Bunch of flowers/); await pick(/Can of good coffee/); await f('esc');
  ok(T().bag.flowers===1&&T().bag.coffee===1&&D().work.money===m1-1380,'bought: '+JSON.stringify(T().bag)); await act({zone:'street'},700);
  const pt0=E('tomas').pt; say.decide=[{ok:true,yes:true,taste:1,why:'nobody brings him flowers'}]; asks=[]; await by(72.0,51.5); await f('f'); await pick(/Give him/); await pick(/Bunch of flowers/); await until(()=>last('decide').kind==='gift'); await W(700); t=turnIs();
  ok(/give Tomas Abe a small bunch of flowers/.test(t.event)&&/He is glad of it: nobody brings him flowers/.test(t.about)&&!T().bag.flowers&&E('tomas').likes.includes('flowers')&&E('tomas').pt===pt0+1,'a gift he likes: '+t.about.slice(0,140)); await write(); await by(75,30); await until(()=>judges().length===1); ok(last('judge').kind==='gift','…judged as such');
  await by(72.0,51.5); await f('f'); ok(menu().some(x=>/Give him something \(no\) – one gift a day/.test(x)),'one a day'); await f('esc');
  await act({day:{day:5}}); say.decide=[{ok:true,yes:false,taste:-1,why:'he takes nothing from friends'}]; await f('f'); await pick(/Give him/); await pick(/Can of good coffee/); await until(()=>/does not take it/.test((lastTurn()||{}).about||'')); ok(T().bag.coffee===1,'refused: it stays in the bag'); await write(); await by(75,30); await W(1200);
  // ---- tonight, and not coming
  await act({day:{phase:'afternoon',day:6}},600); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/Tonight/); await until(()=>T().plan.key==='tomas'); await write(); ok(T().plan.when==='night'&&T().st==='','a date for tonight: '+JSON.stringify(T().plan));
  await by(75,30); await act({day:{phase:'night',calls:0}},900); await until(()=>T().st==='wait'); ok(T().st==='wait'&&Math.abs(T().x-79.3)<2&&T().off>10&&K().hidden.includes('tomas'),'at night he waits next to her house ('+T().x+', '+T().z+')');
  const pt1=E('tomas').pt; order=[]; await act({day:{t:425}},2500); t=turnIs(); ok(!T().plan.key&&/not turn up where Tomas Abe was waiting/.test(t.event)&&/did not come/.test(E('tomas').why)&&E('tomas').pt<pt1,'she does not come: a broken word ('+pt1+' → '+E('tomas').pt+')'); await write();
  await until(()=>T().st==='',30000); await act({day:{phase:'afternoon',day:7}},600); await by(72.0,51.5); await f('f'); ok(menu()[1]==='Make it up to him – you did not come','it can be mended: '+menu()[1]); await pick(/Make it up/); await until(()=>last('decide').kind==='makeup'); await W(700); t=turnIs(); ok(/He forgives her/.test(t.about),'…'+t.event); await write();
  // ---- tonight, meeting him; a call for help in the middle
  await act({date:{offer:['tomas','street','now']}}); await by(75,30); await until(()=>T().st==='ask'&&T().off<2.6,25000); ok(T().st==='ask'&&T().off<2.6&&/^E · Hear what Tomas Abe wants/.test(D().prompt)&&B().signs.includes('tomas'),'another time he comes up to her in the street ('+D().prompt+')');
  await e(); ok(menu().join()==='Yes,Not today','…and asks: '+menu().join(' | ')); await pick(/Not today/); t=turnIs(); ok(/be stopped in the street by Tomas Abe, who asks/.test(t.event)&&/She says no, not today/.test(t.about),'no: '+t.about.slice(0,90)); await write(); await until(()=>T().st==='',20000);
  await act({day:{phase:'morning',day:8}},600); await act({date:{offer:['tomas','note','night']}}); await until(()=>/umbrella/.test(T().offer.text||''),20000); ok(last('note').kind==='invite'&&T().paper===2,'or he leaves a note at her door ('+last('note').facts+')');
  await act({zone:'home'},700); await act({goto:[5.2,8.2]},300); const sp=D(); await act({zone:'street'},300); await by(78.9,65.5); ok(/E · Read the note/.test(D().prompt),'at the door: '+D().prompt); await e(); ok(menu()[0]==='note'&&/umbrella/.test(menu()[1]),'his words, by the story'); await act({date:{note:true}},700); t=turnIs();
  ok(T().plan.key==='tomas'&&/He|The note says: Tonight by your house/.test(t.about)&&T().paper===0,'she will come: '+t.about.slice(0,160)); await write();
  await act({day:{phase:'night',calls:1}},900); await until(()=>T().st==='wait'); await by(T().x-1.2,T().z); ok(/^E · Meet Tomas Abe/.test(D().prompt),D().prompt); await e(); t=turnIs(); ok(T().st==='on'&&/meet Tomas Abe, who is waiting/.test(t.event)&&/He had asked her/.test(t.about),'they meet'); await write();
  await act({rescue:{kind:'stuck',lot:'ramen'}},900); let r=D().resc; await act({goto:[r.x+1.1,r.z+0.4,r.y+0.1]},900); await e(); t=turnIs(); ok(D().resc.st==='met'&&/left him standing down in the street/.test(t.about),'a call: she goes, and he is left standing ('+t.about.slice(-330,-60)+')'); await write();
  ok(T().st==='on'&&T().left>0,'he waits ('+T().left+' s)'); await act({date:{left:60}}); await by(T().x-1.2,T().z); await W(900); ok(T().facts.some(x=>/left him standing.*calling for help/.test(x)),'back in time: a fact ('+T().facts.join(' ')+')');
  // he pays, they sit side by side
  await act({zone:'ramen',goto:[3.4,3.75]},2600); const m2=D().work.money; await e(); t=turnIs(); await W(2500); ok(/He pays for both/.test(t.about)&&D().work.money===m2&&D().sat==='stool'&&T().sits,'he asked, he pays; they sit side by side'); await write(); await act({goto:[7,7]},2500); ok(!T().sits&&T().off<3,'up again, he comes along');
  // gone too long
  await act({zone:'street'},900); await by(75,30); await W(5000); await act({goto:[r.x+1.1,r.z+0.4,r.y+0.1]},900); await act({date:{left:239}}); asks=[]; await until(()=>T().st!=='on',9000); ok(T().st===''&&/left him standing/.test(E('tomas').why),'she does not come back: he goes home'); await W(1500); await write(); await until(()=>judges().length>0); ok(/did not come back in time/.test(last('judge').facts),'…and that is judged with it');
  // ---- feelings
  await act({day:{phase:'afternoon',day:12}},600); await by(75,30); await until(()=>T().st===''); await act({bond:{set:{tomas:{trust:3,heart:3,pt:0,ph:0},mariko:{trust:2,heart:3}}}});
  say.decide=[{ok:true,yes:true,why:'he has waited for it'}]; say.judge=[{ok:true,trust:1,heart:1,why:'they said it at last',turned:true}]; await by(72.0,51.5); await f('f'); ok(menu().includes('Tell him how you feel'),'in love: '+menu().join(' | ')); await pick(/Tell him/); await until(()=>last('decide').kind==='confess'); await W(700); t=turnIs();
  ok(/tell Tomas Abe how she feels/.test(t.event)&&/He wants to be with her too: he has waited for it/.test(t.about),t.about.slice(0,120)); await write(); ok(!E('tomas').tg,'nothing is settled before the scene is judged'); await by(75,30); await until(()=>E('tomas').tg); ok(last('judge').kind==='confess'&&E('tomas').tg&&/Tomas Abe: together/.test(D().flash),'judged: together ('+D().flash+')');
  await until(()=>/are a couple|They are a couple/.test(last('bond').text||''),9000); ok(/They are a couple/.test(last('bond').text),'the Lorebook says so'); await act({known:'k'},700); await act({known:'tomas'},600); ok(/You are together/.test(K().text)&&/Close to you \| Tomas Abe/.test(K().text),'K too'); await act({known:'k'});
  // …and another: the fact is told, nothing more
  say.judge=[{ok:true,trust:0,heart:-1,why:'he looked away',turned:false}]; await by(72.0,31.5); await f('f'); await pick(/Tell him/); await until(()=>/how she feels about him/.test((lastTurn()||{}).event||'')&&/Marcus/.test(lastTurn().event)); t=turnIs(); ok(/also together with Tomas Abe; whether he knows is for the story/.test(t.about),'someone else: that is told as a fact'); await write(); await by(75,40); await W(2500); ok(!E('mariko').tg,'the scene went another way: not together');
  // he tells her, at the end of a date
  await act({date:{luck:0.1}}); await act({day:{phase:'afternoon',day:20}},600); await by(72.0,31.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); await write(); await act({zone:'bar',goto:[3.1,3.3]},2600); await e(); await write(); await act({zone:'street'},1500);
  await f('f'); await pick(/Say goodbye/); t=turnIs(); ok(/Before they part he tells her how he feels/.test(t.about)&&T().st==='answer','he may be the first to say it'); await write(); await f('f'); ok(menu().length===3&&/I feel the same/.test(menu()[0]),'she answers: '+menu().join(' | ')); await pick(/I feel the same/); t=turnIs(); ok(E('mariko').tg&&/from now on they are together/.test(t.about),'yes: together'); await write();
  // breaking it off
  await until(()=>T().st==='',30000); await by(72.0,31.5); await W(500); const hm=E('mariko'); await f('f'); await pick(/Break it off/); ok(/No, stay together/.test(menu()[0]),'asked once more: '+menu().join(' | ')); await pick(/Yes, break/); t=turnIs(); ok(!E('mariko').tg&&E('mariko').t===hm.t&&E('mariko').h===1&&/it is over/.test(t.event),'it is over; he still trusts her as before'); await write(); await by(75,40); await W(2500);
  await act({bond:{set:{tomas:{extra:{leaves:20}}}}}); await act({day:{phase:'morning',day:21}},500); asks=[]; await act({date:{roll:1}},900); ok(!E('tomas').tg&&T().offer.kind==='end','after something grave he may end it: a note ('+T().offer.kind+')'); await W(1500); ok(last('note').kind==='end','…of that kind'); await by(78.9,65.5); await e(); await act({date:{note:true}},700); t=turnIs(); ok(/He has ended it/.test(t.about),'read: '+t.about.slice(0,120)); await write();
  // ---- trouble
  await act({day:{phase:'afternoon',day:25}},600); mute.add('decide'); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); ok(T().pend,'he thinks it over'); await until(()=>!T().pend,40000); t=turnIs(); ok(!T().pend&&T().st==='on'&&/He says yes\./.test(t.about),'no answer for too long: likely yes, and no reason is made up'); await write(); mute.clear();
  await act({date:{reload:1}},900); ok(T().st===''&&!T().on.key&&!K().hidden.includes('tomas')&&T().day===25,'closed and opened again in the middle of a date: it is over');
  await act({day:{phase:'afternoon',day:27}},600); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); await write(); await act({day:{phase:'afternoon',t:476}},300); await W(9000); ok(T().st==='on'&&D().day.phase==='afternoon','the afternoon does not end in the middle of it'); await act({day:{t:700}},1500); ok(T().st!=='on','…but not for ever');
  await until(()=>T().st==='',30000); await act({day:{phase:'afternoon',day:29}},600); await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); const n0=D().people; story='s-other'; await until(()=>B().sid==='s-other'); await W(800); ok(T().st===''&&!Object.keys(T().bag).length&&D().people<n0,'another story in the middle of it: he is gone, the bag is another'); story='s-one'; await until(()=>B().sid==='s-one'); await W(800); ok(T().bag.coffee===1&&T().st==='','…and back: hers again'); await write();
  // at the worst
  const lng='something with a rather long name in it'; await act({day:{phase:'afternoon',day:33,sky:'storm'}},600); await act({bond:{set:{tomas:{trust:4,heart:3,likes:[lng,'cats and more cats',lng+' x'],dislikes:['cat hair on everything','stray dogs']},mariko:{together:true}}}}); await by(72.0,51.5); say.decide=[{ok:true,yes:true,why:'a reason that goes on for quite a few words more than anybody needs'}]; await f('f'); await pick(/Invite/); await pick(/^Now/); await until(()=>T().st==='on'); turnIs(); await write(); await act({goto:[94.3,49.9]},9000); await e(); t=turnIs(); await write();
  ok(dateBad===0&&asks.every(x=>(x.facts||'').length<=400),'nothing told is ever longer than it may be ('+t.about.length+')'); await f('f'); await pick(/Say goodbye/); await write();
  // without any script
  script=false; await until(()=>T().st==='',30000);
  await W(500); const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors in the log '+err.slice(0,3).join(' | ').slice(0,500));
  g.kill(); await browser.close();
})();
