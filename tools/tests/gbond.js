// 🧡 Relations: when a talk is over the script is asked what it changed; levels come by a turning point; all belongs to the story
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js');
(async()=>{
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}}); await require('./oneboot.js').plainMoves(P);
  // the script that is not there: "asks" collects what the game asks (and turns, in order), "say" has the next answers by kind
  let real=false, root={}, gotReal=[]; const rootOf=()=>root[story]||story;
  let dbg=null, replies=[], story='s-one', key=true, script=false, answers=[], asks=[], order=[], say={}, delay={}, mute=new Set(), acked=[];
  const dflt=(e)=>({hello:{ok:true,v:'1.11.0',root:rootOf(),ai:true},mark:{ok:true,root:rootOf()},judge:{ok:true,trust:0,heart:0,why:''},secret:{ok:true,steps:4,likes:3},step:{ok:true,text:'He once '+['','gave a stranger his coat and never saw it again','let his brother take the blame','burned the letters','means to leave the city in spring'][e.n]},bond:{ok:true}})[e.what]||{err:'?'};
  await P.exposeFunction('__nodePost',(data)=>new Promise((res,rej)=>{ const o=JSON.parse(data); if(dbg){ o.dbg=dbg; dbg=null; } if(real&&o.answers) gotReal.push(...o.answers); if(!real){ delete o.answers; delete o.storyId; } if(key&&!real) o.storyId=story; const now=Date.now(), due=real?[]:answers.filter(a=>a.at<=now); if(due.length) o.answers=due.map(a=>({id:a.id,data:a.data})); data=JSON.stringify(o);
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('aborted',()=>{console.log('   (an answer was cut off)');rej(new Error('cut off'));});x.on('end',()=>{ const q=JSON.parse(t); replies.push(q); if(replies.length>50) replies.shift();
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

  // ---- an old script: no answer to hello
  ok(asks.length>=1&&asks[0].what==='hello'&&asks.filter(x=>x.what==='hello').length===1,'on connecting the script is asked once whether it knows the way');
  ok(B().sid==='s-one'&&B().n===0,'what there is belongs to the story ('+B().sid+')');
  key=false; await until(()=>B().hello==='old',25000); key=true; await W(900); await until(()=>B().hinted,6000);
  ok(B().hello==='old'&&/import LIVING WORLD 1\.13 anew/.test(D().flash),'no answer: one hint that Living World must be imported anew ('+D().flash.slice(0,80)+'…)');
  await act({goto:at.mariko},900); await act({act:1},300); await write(); await act({goto:away},900);
  ok(judges().length===0&&E('mariko').pt===0.5&&asks.every(x=>x.what==='hello'),'without it a talk counts a little ('+E('mariko').pt+'), and nothing is asked');
  await act({goto:at.mariko},900); await act({act:1},300); await write(); await act({goto:away},900);
  ok(E('mariko').pt===0.5,'…once a day only');
  await act({bond:{set:{mariko:{pt:2}}}}); ok(E('mariko').r==='trust'&&E('mariko').t===0,'enough has gathered: he is ready, the level is not taken by itself');
  await act({goto:at.mariko},900); await act({act:1},300); await write(); await act({goto:away},900);
  ok(E('mariko').t===1&&E('mariko').r==='','…and the talk that follows takes it, when nobody can judge it');
  await W(1500); ok(D().flash==='Marcus Vance: acquaintance','the hint does not come again');

  // ---- another story: its own people; a book of before moves to the first story that has her
  await act({bond:{old:{Mira:{'n:Old Friend':{n:'Old Friend',look:{},text:'an old man',kind:'rescued',talks:1,notes:[{d:1,t:'one night she climbed up to him when he was stuck on the roof of Kumo Ramen'}],back:true,at:1,helped:5},tomas:{n:'Tomas Abe',look:{},text:'x',kind:'resident',talks:1,notes:[],back:false,at:1}}}}});
  story='s-two'; await W(900); ok(B().sid==='s-two'&&B().n===0&&K().n===0,'another story is opened: nobody is known there');
  story=''; await W(900); ok(B().sid==='s-two','a page that is not sure for a moment changes nothing');
  await P.evaluate(()=>{document.getElementById('cast').textContent=document.getElementById('cast').textContent.replace('Selka','Mira');}); await until(()=>K().n===2,8000);
  story='s-two'; await W(500);
  ok(K().n===2&&E('n:Old Friend').t===1&&E('tomas').t===0&&E('tomas').pt===0.5,'her name comes: the book kept under that name moves into this story ('+K().n+' people; the man of that night is an acquaintance)');
  story='s-one'; await W(900); ok(B().sid==='s-one'&&E('mariko').t===1&&K().n===1,'back in the first story: all is as it was');
  story='s-three'; await W(900); ok(K().n===0,'a third story with the same heroine does not get the old book again');
  key=false; await W(900); ok(B().sid==='s-two','an older bridge that says no id: by her name, the story her book went to');
  key=true; await P.evaluate(()=>{document.getElementById('cast').textContent=document.getElementById('cast').textContent.replace('Mira','Selka');}); story='s-new'; await until(()=>B().sid==='s-new'); await W(2500);

  // ---- the new script
  script=true; await W(500); await P.evaluate(()=>{ window.__pause=window.__godotXhr; window.__godotXhr=(o)=>setTimeout(()=>o.onerror(),50); }); await W(24000); await P.evaluate(()=>{ window.__godotXhr=window.__pause; }); await until(()=>B().hello==='ok',15000);
  ok(B().hello==='ok','a new connection: hello again, and the script answers ('+asks.filter(x=>x.what==='hello').length+' times asked in all)');
  await until(()=>answers.length===0,3000); ok(acked.length>0&&answers.length===0,'each answer is acknowledged');
  await act({day:{phase:'morning',day:1}}); order=[]; asks=[];
  say.judge=[{ok:true,trust:2,heart:0,why:'she listened to him about the bar',like:'jazz after closing',turned:false,shown:false,grave:false}];
  await act({goto:at.mariko},900); await act({act:1},700);
  ok(order.length>=2&&order[0].what==='mark'&&order[1].t==='turn','E: the script notes where the story stands, then the turn goes ('+order.map(x=>x.what||x.t).join(', ')+')');
  ok(B().cur.key==='mariko'&&judges().length===0,'the talk is on; nothing is judged yet'); await write();
  await act({act:1},300); let t=lastTurn(); await write();
  ok(/^go on talking with Marcus Vance/.test(t.event)&&asks.filter(x=>x.what==='mark').length===1,'E again goes on with the same talk ('+t.event.slice(0,60)+')');
  await act({say:'Do you ever close?'},300); await write();
  ok(B().cur.turns===3,'what else is sent meanwhile belongs to it ('+B().cur.turns+' turns)');
  await act({goto:away},1200); let j=judges()[0]||{};
  ok(judges().length===1&&j.kind==='talk'&&j.name==='Marcus Vance'&&/owner of Blue Hour Bar/.test(j.role)&&j.facts.length<=300,'she walks away: judged once ('+JSON.stringify(j).slice(0,230)+')');
  ok(E('mariko').pt===2&&E('mariko').t===0&&E('mariko').r==='trust'&&E('mariko').likes[0]==='jazz after closing','trust gathers, no level by itself; what was learned is kept');
  await until(()=>asks.some(x=>x.what==='secret')); let s=asks.find(x=>x.what==='secret')||{};
  ok(s.name==='Marcus Vance'&&s.have===0&&!s.remake,'after his first real talk his own story is made up in the Lorebook'); await until(()=>E('mariko').sec);
  // the turning point
  asks=[]; await act({goto:[72.0,37]},1500); ok(B().signs.includes('mariko')&&asks.some(x=>x.what==='step'&&x.n===1),'near him: the sign over him, and what he is ready to tell is read from the Lorebook ('+B().signs+')');
  say.judge=[{ok:true,trust:1,heart:1,why:'he told her about the coat',turned:true,shown:true,like:'',dislike:'questions about money',grave:false}];
  await act({goto:at.mariko},900); ok(D().prompt==='E · Talk to Marcus Vance','the prompt is as ever ('+D().prompt+')'); await act({act:1},500); t=lastTurn();
  ok(/turning point.*from stranger to acquaintance/.test(t.about)&&/gave a stranger his coat/.test(t.about)&&t.about.length<=900,'the story is told it is a turning point, and what he may let out ('+t.about.length+' characters)'); console.log('   about:',t.about);
  await write(); await act({goto:away},1300); j=judges().pop();
  ok(j.kind==='turn-trust'&&/gave a stranger his coat/.test(j.step),'judged as a turning point, with that step');
  ok(E('mariko').t===1&&E('mariko').shown===1&&D().flash==='Marcus Vance: acquaintance'&&E('mariko').pt===1&&E('mariko').ph===1,'it came to pass: a level up ('+D().flash+')');
  { const b4=asks.filter(x=>x.what==='bond')[0]||{}; ok(b4.shown===0&&/Something is on his mind/.test(b4.text)&&/gave a stranger his coat/.test(b4.text),'before the turning point the entry says so, with the one step that is next, for the one who writes the scene'); }
  await until(()=>asks.some(x=>x.what==='bond'&&x.shown===1)); let l=asks.find(x=>x.what==='bond'&&x.shown===1)||{};
  ok(!/on his mind|may let her see/.test(l.text||'on his mind'),'…and no longer once it is behind them');
  ok(l.name==='Marcus Vance'&&l.shown===1&&/Marcus Vance and Selka are acquaintances/.test(l.text)&&l.keys.includes('Marcus')&&/dislikes: questions about money/.test(l.text),'the Lorebook entry is written ('+l.text+' '+JSON.stringify(l.keys)+')');
  asks=[]; await talk('mariko',{ok:true,trust:0,heart:0,why:'they spoke of the weather'}); await W(2000);
  ok(judges().length===1&&!asks.some(x=>x.what==='bond'),'a talk that changed nothing writes nothing there');
  ok(/They are acquaintances\..*he told her about the coat/.test(lastTurn().about)&&!/turning point/.test(lastTurn().about),'the next time the story is told what they are and what has passed');
  await act({known:'k'},900); await act({known:'mariko'},700); let kt=K().text;
  ok(/Acquaintances \| Marcus Vance/.test(kt)&&/What he has told you\nHe once gave a stranger his coat/.test(kt)&&/jazz after closing/.test(kt)&&/questions about money/.test(kt),'K: level in words, what was learned, what he has told her'); await act({known:'k'});
  // it goes wrong
  await act({bond:{set:{mariko:{pt:2}}}}); say.judge=[{ok:true,trust:1,heart:0,why:'the telephone rang',turned:false,shown:false,grave:false}]; await talk('mariko');
  ok(E('mariko').t===1&&E('mariko').pt===1&&E('mariko').r===''&&/not this time: the telephone rang/.test(E('mariko').why),'a turning point can fail: it falls back a little ('+E('mariko').pt+'; '+E('mariko').why+')');
  await act({bond:{set:{mariko:{pt:3}}}}); ok(E('mariko').r==='','…and not again the same day'); await act({day:{day:2}}); ok(E('mariko').r==='trust','…but the next');
  // no usable answer
  say.judge=[{err:'timeout'}]; await talk('mariko'); ok(E('mariko').t===1&&E('mariko').r==='trust','no answer about a turning point: it stays open');
  say.judge=[{ok:true,trust:0,heart:0,why:''}]; await talk('mariko'); ok(E('mariko').t===1&&E('mariko').r==='trust','too little was said to judge: it stays open too');
  // heart
  await act({bond:{set:{mariko:{pt:0,ph:3}}}}); await act({goto:at.mariko},1200); ok(E('mariko').r==='heart','what he feels has gathered');
  say.judge=[{ok:true,trust:0,heart:1,why:'he held her hand too long',turned:true}]; await act({act:1},400); t=lastTurn(); await write(); await act({goto:away},1300);
  ok(/has begun to feel more for her/.test(t.about)&&/does not make them a couple/.test(t.about)&&E('mariko').h===1&&D().flash==='Marcus Vance: interested in you','a turning point of the heart ('+D().flash+')');
  // other ways a talk ends
  await act({day:{day:3}}); let n=judges().length; await act({goto:at.mariko},900); await act({act:1},300); await write(); await act({bond:{idle:1}},1500);
  ok(judges().length===n+1&&!B().cur.key,'a while without a word ends a talk as well');
  n=judges().length; await act({act:1},300); await write(); await act({zone:'mart'},1300); ok(judges().length===n+1,'going in somewhere ends it'); await act({zone:'street'});
  await act({goto:at.mariko},900); await act({act:1},300); await write(); order=[]; delay.judge=1500; dbg={goto:[71.4,51.5]}; await W(300); dbg={act:1}; await W(2700); 
  ok(/^judge,mark,turn/.test(order.map(x=>x.what||x.t).join()),'she turns to another at once: the first talk is judged, then the second begins, then the turn goes ('+order.map(x=>x.what||x.t).join()+')'); delay={};
  // typed, near someone: his talk; and one that is still being written comes first
  await act({goto:at.juno},300); await act({act:1},400); ok(/still being written/.test(D().flash)&&B().cur.key!=='juno','while the last talk is still being written nobody else is spoken to'); await write(); await W(900);
  await act({act:1},400); ok(B().cur.key==='juno','then he is'); await write(); await act({goto:away},900);
  await act({goto:at.juno},700); await act({typed:'Wave at him.'},700); ok(B().cur.key==='juno'&&B().cur.turns===1,'what she writes standing with someone is a talk with him'); await write(); await act({goto:away},900);
  // a hung judge
  mute.add('judge'); await act({day:{day:4}}); let p0=E('juno').pt; await act({goto:at.juno},700); await act({act:1},300); await write(); await act({goto:away},900); await act({bond:{late:1}},600);
  ok(!B().out.includes('judge')&&E('juno').pt===p0+0.5,'no answer for too long: the talk counts a little, the way is free again'); mute.clear();
  // something grave
  await act({bond:{set:{mariko:{trust:2,pt:1,heart:1,shown:2}}}}); asks=[]; await talk('mariko',{ok:true,trust:-2,heart:-1,why:'she lied to him and he knew',grave:true});
  ok(E('mariko').t===1&&E('mariko').h===1&&/only an acquaintance now/.test(D().flash),'something grave: one level down, no more ('+D().flash+')');
  await until(()=>asks.some(x=>x.what==='secret'&&x.remake),4000); ok(asks.some(x=>x.what==='secret'&&x.remake&&x.have===2),'…and what he has not told yet is made anew');
  await talk('mariko',{ok:true,trust:-2,heart:0,why:'again',grave:true}); ok(E('mariko').t===1,'…once a day at most');
  await talk('mariko',{ok:true,trust:-2,heart:-2,why:'a bad day'}); await talk('mariko',{ok:true,trust:-2,heart:0,why:'another'}); ok(E('mariko').t===1&&E('mariko').pt===0,'what is not grave never costs a level');
  // the pace
  await act({bond:{set:{tomas:{trust:0,pt:0,heart:0,ph:0,again:0}}}}); let talks=0; for(let d=5;d<12&&(E('tomas').t||0)<2;d++){ await act({day:{day:d}}); await talk('tomas',{ok:true,trust:2,heart:0,why:'good talk '+d,turned:true}); talks++; if(E('tomas').t<2){ await talk('tomas',{ok:true,trust:1,heart:0,why:'more '+d,turned:true}); talks++; } }
  ok(E('tomas').t===2&&talks>=3&&talks<=5,'good talks make a friend in '+talks);
  // a man helped at night starts with a push; the whole talk on the roof is judged
  await act({goto:away},700); await act({day:{phase:'night',calls:9}},900); await act({rescue:{kind:'stuck',lot:'ramen',res:'kazu'}},900); let r=D().resc; n=judges().length;
  await act({goto:[r.x+1.1,r.z+0.4,r.y+0.1]},900); await act({act:1},400); say.judge=[{ok:true,trust:1,heart:0,why:'she got him down'}]; await write(); await act({goto:away},1300); j=judges().pop();
  const rk='kazu'; ok(judges().length===n+1&&/came to him over the roofs/.test(j.facts)&&E(rk).pt===3&&E(rk).r==='trust','a man she came to at night: a push from the start ('+E(rk).pt+')');
  await act({rescue:'gone'},800);
  // limits, at the worst
  const long='x'.repeat(90)+' and so on for a very long while'; await act({day:{phase:'afternoon',sky:'storm',day:20}}); say.step=[{ok:true,text:('He once '+'did something that takes a great many words to tell '.repeat(9))}];
  for(const m of [0,1]){ await act({bond:{set:{tomas:{trust:3,pt:10,heart:2,secret:false},mariko:{trust:3,pt:10,heart:2,again:0,shown:3,secret:true,likes:[long.slice(0,48),'b','c']}}}}); }
  for(let i=0;i<3;i++){ await act({goto:[72,38]},1300); await act({goto:at.mariko},700); await act({act:1},400); t=lastTurn(); await write(); if(/turning point/.test(t.about)) break; await act({goto:away},900); }
  ok(t.about.length<=900&&t.event.length<=260&&/turning point/.test(t.about)&&/They are close friends/.test(t.about)&&/It is the .*day 20/.test(t.about)&&/great many words/.test(t.about),'even the longest fits: '+t.event.length+' / '+t.about.length+' characters, turning point, relation and the day in it'); console.log('   about:',t.about);
  await act({goto:away},1200); ok(asks.filter(x=>x.what==='judge').every(x=>x.facts.length<=300&&x.step.length<=320)&&asks.filter(x=>x.what==='bond').every(x=>x.text.length<=600),'…and what is asked, too');
  // friends come in where she works
  await act({bond:{set:{hugo:{trust:3},goro:{trust:3},leo:{trust:3}}}}); await act({bond:{pick:200}},600); const pk=B().picked||[]; const pal=pk.filter(x=>['hugo','goro','leo'].includes(x)).length;
  ok(pal>=15&&pal<=90,'friends look in on her at work: '+pal+' of '+pk.length+' customers were these three');
  // many people
  await act({bond:{crowd:80}},1500); await act({known:'k'},1500); kt=K().text; ok(K().n>=80&&/Friends \|/.test(kt)&&/Faces you have met \|/.test(kt)&&kt.indexOf('Close to you |')<kt.indexOf('Friends |')&&kt.indexOf('Friends |')<kt.indexOf('Faces you'),'K with '+K().n+' people, the closest first'); await act({known:'k'},600);
  ok(await until(()=>D().bonds&&D().known.n>=80,3000),'the window goes on with so many');
  // little said, no AI to spend, the AI switched off
  await act({bond:{set:{juno:{trust:1,pt:2,again:0}}},day:{day:30}}); let pj=E('juno'); await talk('juno',{ok:true,trust:0,heart:0,why:'',little:true}); ok(E('juno').t===1&&E('juno').r==='trust','nothing much was said: the turning point stays open');
  await act({bond:{set:{juno:{pt:0}}}}); n=judges().length; say.judge=[{err:'no AI tokens left just now'},{ok:true,trust:2,heart:0,why:'second time lucky'}]; await talk('juno'); ok(B().due===1&&E('juno').pt===0,'no allowance left: it is kept for a minute'); await act({bond:{retry:1}},1500);
  ok(judges().length===n+2&&E('juno').pt===2&&B().due===0,'…and asked once more');
  // a turn that belongs to something else ends what is judged
  delay.judge=3000; await act({goto:at.juno},700); await act({act:1},300); await write(); order=[]; await act({goto:away},700); await act({say:'What a night.'},900); ok(/^judge,mark,turn/.test(order.map(x=>x.what||x.t).join()),'a turn while a talk is being judged: its end is noted first ('+order.map(x=>x.what||x.t).join()+')'); await write(); delay={}; await W(3000);
  // a new chapter: another story id, the same bonds
  const n1=K().n, had=E('mariko').t; root['s-ch2']='s-new'; let h0=asks.filter(x=>x.what==='hello').length; story='s-ch2'; await until(()=>B().story==='s-ch2'); await W(1200);
  ok(asks.filter(x=>x.what==='hello').length===h0+1&&B().sid==='s-new'&&K().n===n1&&E('mariko').t===had,'a new chapter: hello again, and the bonds of the story it began in ('+B().sid+', '+K().n+' people)');
  story='s-ch3'; await until(()=>B().sid==='s-ch3'); await W(1200); ok(K().n===0,'a chapter that is not set up yet looks like a new story');
  await act({day:{phase:'afternoon'}}); await act({goto:at.juno},700); await act({act:1},300); await write(); const nn=K().n; await act({goto:away},1200); root['s-ch3']='s-new'; await act({bond:{set:{ines:{trust:1}}}});
  await act({goto:at.tomas},700); await act({act:1},900); ok(B().sid==='s-new'&&B().cur.key==='tomas'&&nn===1&&E('mariko').t===had&&K().n>=n1&&E('ines').t===1,'…until the script says so at the next talk: the old bonds are back, what came since is with them, and the talk goes on'); await write(); await act({goto:away},900);
  root['s-ch4']='s-root4'; story='s-ch4'; await until(()=>B().sid==='s-root4',4000); await act({bond:{set:{leo:{trust:2}}}}); story='s-new'; await until(()=>B().sid==='s-new',4000); story='s-ch4'; await until(()=>B().sid==='s-root4',4000); ok(E('leo').t===2&&K().n===1,'a chapter whose first story the game has never seen keeps its own under that name');
  story='s-new'; await until(()=>B().sid==='s-new',4000); await W(900);
  // the story is changed in the middle of a talk
  await act({goto:at.tomas},700); await act({act:1},300); story='s-one'; await W(1200); ok(B().sid==='s-one'&&!B().cur.key&&B().due===0&&E('mariko').t===1&&E('mariko').shown===0,'another story in the middle of a talk: that talk is dropped, the other story\'s people are there'); await write();
  // the same through the real bridge script
  await W(900); real=true; await P.evaluate((d)=>{ window.__bond=[]; document.getElementById('castApply').addEventListener('click',()=>{ let r; try{ r=JSON.parse(document.getElementById('castIn').value).bizbond; }catch(e){ return; } if(!r) return; window.__bond.push(r);
      const rep={hello:{ok:true,v:'1.11.0',root:'story1',ai:true},mark:{ok:true,root:'story1'},judge:{ok:true,trust:2,heart:0,why:'she waited with him for the dryer',like:'canned coffee',dislike:'',grave:false},secret:{ok:true,steps:4,likes:3},bond:{ok:true},step:{ok:true,text:'He never learned to swim'}}[r.what]||{err:'?'};
      setTimeout(()=>{ let e=document.getElementById('mapans'); if(e) e.remove(); e=document.createElement('div'); e.id='mapans'; e.textContent='[[illustration-map:'+r.id+':1/1]] '+JSON.stringify(rep); document.getElementById('panel').appendChild(e); },200); }); });
  await until(()=>B().sid==='story1',20000); ok(B().sid==='story1'&&B().story==='story1','the real bridge: it says which story is open');
  await until(()=>B().hello==='ok'&&B().out.length===0,30000); await act({goto:at.tomas},900); await act({act:1},300); await write(); await W(2500); await act({goto:away},900); await until(()=>E('tomas').pt===2,30000);
  const bb=await P.evaluate(()=>window.__bond), w2=bb.map(x=>x.what).join();
  ok(E('tomas').pt===2&&E('tomas').likes[0]==='canned coffee'&&/mark,judge/.test(w2)&&bb.find(x=>x.what==='judge').name==='Tomas Abe','…and a talk goes there and back through it ('+w2+')');
  await W(500); const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors in the log '+err.slice(0,3).join(' | ').slice(0,500));
  g.kill(); await browser.close();
})();
