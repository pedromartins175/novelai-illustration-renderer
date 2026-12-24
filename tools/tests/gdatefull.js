// 🌙 A date with everything real but NovelAI itself (see gbondfull.js): what stands in the Lorebook at the moment the story is written.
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
  let passages=[], scene='', atWrite=[], decide=[], judge=[], turnsSent=[], asks=[], dbg=null, last={};
  const NAMES={'Marcus Vance':SECRET};
  const glm=(t)=>{
    if(/^You write the next lines/.test(t)){ const e=/The protagonist now does this: ([^\n]*)/.exec(t)[1]; passages.push(t); return 'Selka did it then, passage '+passages.length+': '+e.replace(/[.,"]/g,'').slice(0,90)+'.'; }
    if(/how two adults stand/.test(t)) return judge.length?judge.shift():'Trust: 0\nHeart: 0\nWhy: small talk\nLike: none\nDislike: none\nGrave: no\nTurned: no\nShown: no';
    if(/mind of one man/.test(t)){ decide.asked=t; return decide.length?decide.shift():'Answer: yes\nWhy: he would like that'; }
    if(/handwritten note/.test(t)) return 'Marcus here. The bar can close itself tonight. I will wait by your house, with the blue umbrella.';
    if(/one of its men keeps/.test(t)) return SECRET;
    return 'none'; };
  const story=(o)=>{ const W=openStory({stores:{il:{'il-protagonist':'Selka'}},answer:glm,...o});
    W.write=async()=>{ atWrite.push((W.entries.find(e=>e.displayName==='Marcus Vance – bond')||{}).text||''); W.hooks.onGenerationRequested&&W.hooks.onGenerationRequested({}); (async()=>{ for(const p of scene.split('\n')){ await new Promise(r=>setTimeout(r,900)); W.doc.push(p); W.onDoc(); } W.hooks.onGenerationEnd&&W.hooks.onGenerationEnd({}); })(); };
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

  const T=()=>D().dates||{}, f=(n)=>act({date:{key:n}},400), now=()=>atWrite[atWrite.length-1]||'', turn=()=>turnsSent[turnsSent.length-1]||{};
  const pick=async(re)=>{ await until(()=>(T().menu||[]).some(x=>re.test(x)),4000); const i=(T().menu||[]).findIndex(x=>re.test(x)); if(i>=0) await f(i+1); return i>=0; };
  // one thing she does; the story writes it. True when it was told once, and the entry was there before
  const told=async(text,what)=>{ scene=text; const n=passages.length, w=atWrite.length; await what(); const a=await until(()=>passages.length===n+1&&atWrite.length===w+1&&A.doc[A.doc.length-1]===text,40000); return a&&await until(()=>D().wait===false,25000); };
  const calm=()=>until(()=>B().out.length===0&&B().due===0&&B().q===0&&judge.length===0,70000);
  await until(()=>B().hello==='ok',40000); await act({bond:{set:{mariko:{trust:2,pt:0,heart:1,secret:true,likes:['racing games']}}},day:{phase:'afternoon',day:3},work:{money:20000}},900); await act({date:{luck:0.9}});

  console.log('— asked, and he says no');
  decide=['Answer: no\nWhy: his brother comes to dinner']; await act({goto:bar},900); await f('f'); await pick(/Invite/);
  ok(await told('Marcus wiped the same glass twice and shook his head.',()=>pick(/Tonight/)),'told once'); console.log('   entry:',now());
  ok(/Right now: she has just asked him to spend tonight out with her\. He says no: his brother comes to dinner/i.test(now()),'before the scene is written, the entry says what he answers, and why'); await act({goto:away},500); await calm(); ok(await until(()=>!/Right now/.test(find(S1,'Marcus Vance – bond')[0].text),20000),'afterwards it is gone from it: '+find(S1,'Marcus Vance – bond')[0].text);

  console.log('— the next day, now');
  await act({day:{phase:'afternoon',day:4}},700); await act({goto:bar},900); await f('f'); await pick(/Invite/); ok(await told('He took his jacket from the hook.',()=>pick(/^Now/)),'told once'); ok(T().st==='on'&&/He says yes: he would like that/.test(now()),'yes: '+now().slice(-160));
  await act({zone:'arcade'},2500); await act({goto:[6.6,3.7]},2500); ok(await told('The cabinet swallowed the coin and Marcus leaned in.',()=>act({act:1})),'a scene for two'); console.log('   entry:',now());
  ok(/Right now: the two are out together this afternoon, and it is a date/.test(now())&&/doing this together now: a game at Pixel Den/.test(now()),'the entry says that they are out together, and at what'); ok(/racing games/.test(passages[passages.length-1])&&/As far as she knows him, he likes racing games/.test(turn().about),'what he likes is with the turn');
  await act({date:{bag:{flowers:1}}}); decide=['Answer: yes\nTaste: 1\nWhy: nobody has given him flowers since the wedding']; await f('f'); await pick(/Give him/); ok(await told('He held them as if they might break.',()=>pick(/Bunch of flowers/)),'a gift in the middle of it'); ok(/just given him a small bunch of flowers\. He is glad of it: nobody has given him flowers since the wedding/i.test(now()),'…and how he takes it stands there: '+now().slice(-190));
  judge=['Trust: +1\nHeart: +1\nWhy: they lost every game and did not mind\nLike: none\nDislike: none\nGrave: no']; await f('f'); ok(await told('They stood under the sign a while longer than they had to.',()=>pick(/Say goodbye/)),'goodbye'); ok(/saying goodbye now/.test(now())&&!/doing this together now/.test(now()),'the entry: '+now().slice(-170));
  await calm(); const jp=S1.lwAsked().filter(x=>/how two adults stand/.test(x.t)); ok(jp.length===2&&/wiped the same glass|leaned in/.test(jp[1].t)&&/He took his jacket/.test(jp[1].t)&&/longer than they had to/.test(jp[1].t),'the whole of it is judged once, from the question to the goodbye'); ok(E('mariko').pt===3&&E('mariko').ph===1,'…and counts ('+JSON.stringify(E('mariko'))+')');
  await act({zone:'street'},900); await until(()=>T().st==='',40000); ok(await until(()=>!/Right now/.test(find(S1,'Marcus Vance – bond')[0].text),40000),'over: nothing of it is left in the entry');

  console.log('— a note, and she does not come');
  await act({day:{phase:'morning',day:6}},600); await act({date:{offer:['mariko','note','night']}}); ok(await until(()=>/blue umbrella/.test(T().offer.text||''),60000),'his note: '+T().offer.text); await act({goto:[78.9,65.5]},800); await act({act:1}); ok(await told('She folded the note and put it in her pocket.',()=>act({date:{note:true}})),'she will come'); ok(/asking her to spend tonight with him; she says yes/.test(now()),now().slice(-150));
  await act({goto:away},500); await act({day:{phase:'night',calls:0}},900); await until(()=>T().st==='wait'); ok(await told('By her house a man folded his umbrella and went.',()=>act({day:{t:425}})),'she does not'); ok(/did not come; that is not mended/.test(now()),'the entry: '+now().slice(-120)); await calm();

  console.log('— how she feels');
  await act({goto:away},900); await until(()=>T().st==='',40000); await act({day:{phase:'afternoon',day:8}},600); await act({bond:{set:{mariko:{trust:3,pt:0,heart:3,ph:0,extra:{}}}}},900); decide=['Answer: yes\nWhy: he has waited for it since the winter']; judge=['Trust: +1\nHeart: +1\nWhy: they said it at last\nLike: none\nDislike: none\nGrave: no\nTurned: yes'];
  await act({goto:bar},900); await f('f'); ok(await told('He put the lantern down before he answered her.',async()=>{ await pick(/Tell him/); await pick(/Yes, tell/); }),'she tells him'); console.log('   entry:',now()); ok(/just told him that she loves him\. He wants to be with her too: he has waited for it since the winter/i.test(now()),'his answer stands there before the scene is written');
  await act({goto:away},500); await calm(); ok(E('mariko').tg&&await until(()=>/They are a couple/.test(find(S1,'Marcus Vance – bond')[0].text)&&!/Right now/.test(find(S1,'Marcus Vance – bond')[0].text),40000),'judged: together, and the entry says so: '+find(S1,'Marcus Vance – bond')[0].text);
  await act({day:{phase:'afternoon',day:9}},600); await act({goto:bar},900); await f('f'); await pick(/Break it off/); ok(await told('The lantern swung between them.',()=>pick(/Yes, break/)),'she ends it'); ok(/just told him that it is over between them/i.test(now()),'…and that too: '+now().slice(-110)); await act({goto:away},500); await calm();
  ok(passages.length===turnsSent.length&&turnsSent.every(t=>(t.about||'').length<=900&&(t.event||'').length<=260)&&S1.entries.every(e=>e.displayName!=='Marcus Vance – bond'||e.text.length<1200),'every turn told once, none too long ('+turnsSent.length+')');
  ok(JSON.stringify(S1.entries.filter(x=>ENTRIES().some(y=>y.id===x.id)))===JSON.stringify(ENTRIES()),'the entries that were not ours are as they were');
  const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors in the log '+err.slice(0,3).join(' | ').slice(0,500));
  g.kill(); await browser.close(); fs.rmSync(home,{recursive:true,force:true}); process.exit(0);
})();
