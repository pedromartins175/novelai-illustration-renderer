// 🧡 One evening with everything real but NovelAI itself: the game window, the bridge and the other userscripts in a page,
// Story Illustrator and Living World (transpiled, see lwbond.js); the Lorebook, the story's text and the AI are made up here.
const http=require('http'), fs=require('fs'), os=require('os'), path=require('path'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js'), {openStory,ENTRIES,CATS,SECRET}=require('./lwbond.js');
(async()=>{
  // a player of 0.36: his book of people, kept by the heroine's name
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'lantern-')), dir=home+'/godot/app_userdata/Living Map 3D'; fs.mkdirSync(dir,{recursive:true});
  const OLD='[people]\n\nSelka={\n"mariko": {\n"at": 1,\n"back": false,\n"kind": "resident",\n"look": {\n"hair": "#5a3a22"\n},\n"n": "Marcus Vance",\n"notes": [{\n"d": 1,\n"t": "she served him at Mimasu Mart, where she works"\n}],\n"talks": 3,\n"text": "the owner of Blue Hour Bar"\n}\n}\nZoé="nothing of use"\n';
  fs.writeFileSync(dir+'/lantern_people.cfg',OLD);
  let g, out=''; const start=async()=>{ g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test','--keep'],{stdio:['ignore','pipe','pipe'],env:{...process.env,XDG_DATA_HOME:home}}); g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d); await new Promise(r=>setTimeout(r,3000)); };
  await start();
  const browser=await chromium.launch({executablePath:CHROME,args:['--no-sandbox']}), P=await boot(browser,{gm:{mapOne:true},noPicture:true});

  // ---- the NovelAI side: two stories, each with its scripts
  let passages=[], scene='', judge=[], turnsSent=[], asks=[], dbg=null, last={};
  const NAMES={'Marcus Vance':SECRET};
  const glm=(t)=>{
    if(/^You write the next lines/.test(t)){ const e=/The protagonist now does this: ([^\n]*)/.exec(t)[1]; passages.push(t); return 'Selka did it then, passage '+passages.length+': '+e.replace(/[.,"]/g,'').slice(0,90)+'.'; }
    if(/how two adults stand/.test(t)) return judge.length?judge.shift():'Trust: 0\nHeart: 0\nWhy: small talk\nLike: none\nDislike: none\nGrave: no\nTurned: no\nShown: no';
    if(/one of its men keeps/.test(t)) return SECRET;
    return 'none'; };
  const story=(o)=>{ const W=openStory({stores:{il:{'il-protagonist':'Selka'}},answer:glm,...o});
    W.write=async()=>{ W.hooks.onGenerationRequested&&W.hooks.onGenerationRequested({}); (async()=>{ for(const p of scene.split('\n')){ await new Promise(r=>setTimeout(r,900)); W.doc.push(p); W.onDoc(); } W.hooks.onGenerationEnd&&W.hooks.onGenerationEnd({}); })(); };
    W.onDoc=()=>{ if(A===W) P.evaluate((d)=>{ const e=document.querySelector('.ProseMirror'); while(e.childElementCount<d.length) e.appendChild(document.createElement('p')); d.forEach((t,i)=>{ if(e.children[i].textContent!==t) e.children[i].textContent=t; }); while(e.childElementCount>d.length) e.lastChild.remove(); },W.doc); };
    W.onParts=()=>{ if(A===W) P.evaluate((ps)=>{ let d=document.getElementById('mapans'); if(!d){ d=document.createElement('div'); d.id='mapans'; document.getElementById('panel').appendChild(d); } ps.forEach((t,i)=>{ let s=d.children[i]; if(!s){ s=document.createElement('div'); d.appendChild(s); } if(s.textContent!==t) s.textContent=t; }); },Object.keys(W.parts).filter(k=>/^il-map-\d/.test(k)).sort().map(k=>String(W.parts[k]))); };
    return W; };
  let A=null; const S1=story({doc:['The rain had stopped an hour ago. OLDTEXT was all that was left of the day.'],entries:ENTRIES(),cats:CATS()});
  const S2=story({doc:['A chuva tinha parado havia uma hora. Selka olhou para a rua vazia e respirou fundo.'],entries:[],cats:[]});
  const open=async(W,id)=>{ A=W; await P.evaluate((id)=>history.pushState({},'','?id='+id),id); W.onDoc(); W.onParts(); const c=await W.f.il.castLine(); await P.evaluate((c)=>{document.getElementById('cast').textContent=c;},c); };
  await P.exposeFunction('__cast',async(v)=>{ A.acct.il['il-castIn']=v; await A.f.il.applyCastEdit(); });
  await P.evaluate(()=>document.getElementById('castApply').addEventListener('click',()=>window.__cast(document.getElementById('castIn').value)));
  await P.exposeFunction('__go',async()=>{ await A.f.il.continueStory(); }); await P.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='▶ Continue story').addEventListener('click',()=>window.__go()));
  await new Promise(r=>setTimeout(r,500)); await open(S1,'story1');
  // ---- the way to the game window (only watched, and the test's own keys put in)
  await P.exposeFunction('__nodePost',(data)=>new Promise((res,rej)=>{ if(dbg){ const o=JSON.parse(data); o.dbg=dbg; dbg=null; data=JSON.stringify(o); }
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('aborted',()=>{console.log('   (an answer was cut off)');rej(new Error('cut off'));});x.on('end',()=>{ const q=JSON.parse(t); last=q; for(const e of q.events||[]){ if(e.t==='turn') turnsSent.push(e); if(e.t==='ask') asks.push(e); } res(t); });}); r.on('error',rej); r.setTimeout(3000,()=>r.destroy(new Error('timeout'))); r.end(data); }));
  await P.evaluate(()=>{ window.__godotXhr=(o)=>window.__nodePost(o.data).then(t=>o.onload({status:200,responseText:t}),()=>o.onerror()); });
  const W=(ms)=>P.waitForTimeout(ms), D=()=>last.dbg||{}, B=()=>D().bonds||{e:{}}, E=(k)=>B().e[k]||{};
  const until=async(f,ms=20000)=>{ const t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await W(120); } return false; };
  const act=async(d,ms=500)=>{ dbg=d; await until(()=>dbg===null,5000); await W(ms); };
  const bar=[72.0,31.5], away=[75,103], find=(X,n)=>X.entries.filter(e=>e.displayName===n&&e.id!=='f1');
  const J=(t,h,why,x='')=>'Trust: '+t+'\nHeart: '+h+'\nWhy: '+why+'\nGrave: no\n'+x;
  // E, the story writes, she goes; what the AI says of it
  const talk=async(at,text,verdict,step)=>{ scene=text; judge=[verdict]; const n=passages.length; if(step) await until(()=>asks.some(a=>a.what==='step'),9000); await act({goto:at},step?2500:900); await act({act:1},300);
    const told=await until(()=>passages.length===n+1&&A.doc[A.doc.length-1]===text.split('\n').pop(),25000)&&await until(()=>D().wait===false,25000); await act({goto:away},300); const done=await until(()=>judge.length===0&&B().out.length===0&&B().due===0&&B().q===0,70000); return told&&done; };

  console.log('— a player of before opens his story');
  ok(await until(()=>B().hello==='ok',40000)&&B().sid==='story1','the game finds the script through all of it, and the story ('+B().sid+')');
  ok(E('mariko').t===1&&E('mariko').pt===1.5,'who she knew before is there: '+JSON.stringify(E('mariko')));

  console.log('— a talk');
  ok(await talk(bar,'Marcus put a glass of water before her and waited.\n"Rough night?" he asked. She told him all of it, SCENEONE, and he listened to the end.',J('+2',0,'she told him all of it and he listened to the end','Like: quiet hours')),'told, judged, all done');
  let jp=S1.lwAsked().filter(x=>/how two adults stand/.test(x.t)).pop().t;
  ok(/SCENEONE/.test(jp)&&!/OLDTEXT/.test(jp)&&/Marcus Vance/.test(jp)&&/acquaintances/.test(jp),'what was judged is this scene and no more');
  ok(E('mariko').pt===3.5&&E('mariko').r==='trust'&&E('mariko').likes[0]==='quiet hours','…and counts ('+JSON.stringify(E('mariko'))+')');
  ok(await until(()=>E('mariko').sec&&find(S1,'Marcus Vance – bond').length===1,70000),'his secret is made, and the entry the story reads');
  let sec=find(S1,'Marcus Vance – secret'), bd=find(S1,'Marcus Vance – bond'); ok(sec.length===1&&sec[0].enabled===false&&/Step 4: Paul comes/.test(sec[0].text)&&bd[0].enabled===true&&!/brass key|Osaka/.test(bd[0].text),'the one is off, the other says nothing of it: '+bd[0].text);
  const early=passages.join('\n')+S1.doc.join('\n'); ok(!/brass key/.test(early),'the story has not been told a word of it so far');

  console.log('— a turning point that fails');
  asks=[]; await act({goto:[72,38]},1500); ok(B().signs.includes('mariko')&&await until(()=>asks.some(a=>a.what==='step')&&B().out.length===0,20000),'the sign is over him; his first step is read');
  ok(await talk(bar,'He began to say something, and the telephone rang.\nWhen he came back the moment had gone.',J(0,0,'the telephone rang','Turned: no\nShown: no'),true),'told and judged');
  let t=turnsSent[turnsSent.length-1]; ok(/turning point/.test(t.about)&&/brass key/.test(t.about)&&t.about.length<=900&&t.event.length<=260&&/brass key/.test(passages[passages.length-1])&&/something is on his mind/.test(passages[passages.length-1]),'the turn hands over that it is one, and the first step ('+t.about.length+')');
  ok(!/Osaka|quarrel|Hoshikawa/.test(passages.join('\n')),'…and none of the later ones');
  ok(E('mariko').t===1&&E('mariko').r===''&&E('mariko').shown===0&&/not this time/.test(E('mariko').why),'it came to nothing: '+E('mariko').why);

  console.log('— the next day it goes well');
  await act({day:{day:2}}); ok(await talk(bar,'She brought him the paper and stayed for a coffee, and they laughed about the telephone.\nIt was good to sit there.',J('+2',0,'she came back and they laughed about it')),'a talk between');
  await act({goto:[72,38]},2500); await until(()=>B().out.length===0,20000);
  ok(E('mariko').r==='trust'&&await talk(bar,'He laid the brass key on the wood. "It is taped under the till," he said, "I touch it every night."\nShe closed his hand over it and asked nothing.',J('+1','+1','he showed her the key and she asked nothing','Turned: yes\nShown: yes'),true),'the turning point');
  ok(E('mariko').t===2&&E('mariko').shown===1&&E('mariko').h===0,'friends now; the first step is out ('+JSON.stringify(E('mariko'))+')');
  ok(await until(()=>/are friends/.test(find(S1,'Marcus Vance – bond')[0].text),40000)&&/\(1\) Marcus keeps a brass key/.test(find(S1,'Marcus Vance – bond')[0].text)&&!/Osaka/.test(find(S1,'Marcus Vance – bond')[0].text),'the entry says so: '+find(S1,'Marcus Vance – bond')[0].text);

  console.log('— a man of the street on a roof');
  await act({goto:away},500); await act({day:{phase:'night',calls:9}},900); await act({rescue:{kind:'stuck',lot:'ramen',res:'kazu'}},900); const r=D().resc;
  ok(await talk([r.x+1.1,r.z+0.4,r.y+0.1],'He held on to her sleeve all the way down.\n"I only wanted to see the lights," he said, and thanked her twice.',J('+1',0,'she got him down')),'told and judged'); jp=S1.lwAsked().filter(x=>/how two adults stand/.test(x.t)).pop().t;
  ok(new RegExp(r.n+', [^\\n]*Nami Sushi').test(jp)&&/came to him over the roofs/.test(jp)&&!/undefined|null|, ,/.test(jp),'the AI knows who he is without a Lorebook entry: '+(/[^\n]*Kazu Ibe[^\n]*/.exec(jp)||[])[0]);
  const rk='kazu'; ok(E(rk).pt===3,'he counts ('+JSON.stringify(E(rk))+')'); await act({rescue:'gone'},600);
  ok(passages.length===turnsSent.length&&(await P.evaluate(()=>window.__sent.length))===0,'every turn was written once: '+turnsSent.length+' sent, '+passages.length+' told, none a second time in plain words');

  console.log('— the game goes down and is started again');
  await W(1500); const was=JSON.stringify([E('mariko'),E(rk)]), nb=S1.entries.length; g.kill('SIGKILL'); await W(3000); last={}; await start(); await until(()=>B().hello==='ok',40000); await W(1500);
  ok(JSON.stringify([E('mariko'),E(rk)])===was,'all is as it was',was); ok(fs.readFileSync(dir+'/lantern_people.cfg','utf8')===OLD,'the old book of people is untouched');
  await W(6000); ok(S1.entries.length===nb,'nothing is made twice in the Lorebook ('+nb+' entries)');

  console.log('— another story, in Portuguese');
  await open(S2,'story2'); await until(()=>B().sid==='story2'); await until(()=>B().hello==='ok'&&B().out.length===0,30000); await W(1500);
  ok(B().n===0&&(D().known||{}).n===0,'nobody is known there');
  ok(await talk([72.1,51.5],'Tomas deu de ombros e lhe ofereceu café. "Não é nada", disse ele.\nEla ficou até o fim, ouvindo, e ele não teve pressa de ir embora.','**Trust:** +2\n**Heart:** 0\n**Why:** Ela ficou até o fim e ouviu com atenção\n**Like:** café sem açúcar\n**Dislike:** nenhum\n**Grave:** não'),'a talk');
  ok(E('tomas').pt===2&&E('tomas').why==='Ela ficou até o fim e ouviu com atenção'&&E('tomas').likes.join()==='café sem açúcar','its words and accents arrive ('+JSON.stringify(E('tomas'))+')');
  await open(S1,'story1'); await until(()=>B().sid==='story1'); await until(()=>B().hello==='ok'&&B().out.length===0,30000); await W(6000);
  ok(JSON.stringify([E('mariko'),E(rk)])===was&&!E('tomas').pt,'back in the first: as it was, and nothing of the other');
  ok(!S1.entries.some(e=>/Tomas/.test(e.displayName))&&!S2.entries.some(e=>/Marcus/.test(e.displayName)),'neither Lorebook has the other\'s people');
  ok(JSON.stringify(S1.entries.filter(x=>ENTRIES().some(y=>y.id===x.id)))===JSON.stringify(ENTRIES()),'the entries that were not ours are as they were');
  const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors in the log '+err.slice(0,3).join(' | ').slice(0,500));
  g.kill(); await browser.close(); fs.rmSync(home,{recursive:true,force:true}); process.exit(0);
})();
