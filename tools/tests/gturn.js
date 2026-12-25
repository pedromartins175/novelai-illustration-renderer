// ✍️ What she does gets into the story, NovelAI writes on, and the window shows it: the real scripts, bridge and game window, with a
// NovelAI that lets a script go on three times only until a button of that same script is used, and a page that keeps the end of the story alone.
const http=require('http'), {spawn,spawnSync}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js'), {openStory,ENTRIES,CATS}=require('./lwbond.js');
(async()=>{
  const u=spawnSync(GODOT,['--headless','--path',ROOT+'/godot','-s',__dirname+'/story_text_test.gd'],{encoding:'utf8'}); console.log(u.stdout.split('\n').filter(l=>/^(PASS|FAIL|   )/.test(l)).join('\n')); if(/SCRIPT ERROR/.test(u.stdout+u.stderr)) ok(false,'script error');
  let out=''; const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test'],{stdio:['ignore','pipe','pipe']}); g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d); await new Promise(r=>setTimeout(r,3000));
  const browser=await chromium.launch({executablePath:CHROME,args:['--no-sandbox']}), P=await boot(browser,{gm:{mapOne:true},noPicture:true});
  let asked=[], dbg=null, last={}, KEEP=2600, mute=false, slow=0, n=0;
  const A=openStory({stores:{il:{'il-protagonist':'Selka'}},entries:ENTRIES(),cats:CATS(),doc:Array.from({length:40},(_,i)=>'She walked on past house '+i+' in the rain of that evening, and Selka counted '+i*3+' lamps before the corner.'),
    answer:(t)=>{ if(/^You write the next lines/.test(t)){ asked.push(t); return 'Selka did it, move '+asked.length+' MOVE.'; } return 'none'; }}); A.limit=3;
  A.write=async()=>{ if(mute) return; const k=++n; (async()=>{ await new Promise(r=>setTimeout(r,1500+slow)); A.doc.push('Then the night answered '+k+' BEGIN'+k); A.onDoc(); await new Promise(r=>setTimeout(r,900)); A.doc[A.doc.length-1]+=', and somebody laughed behind a window of the long street. END'+k; A.onDoc(); })(); };
  A.onDoc=()=>P.evaluate((d)=>{ const e=document.querySelector('.ProseMirror'); while(e.childElementCount<d.length) e.appendChild(document.createElement('p')); d.forEach((t,i)=>{ if(e.children[i].textContent!==t) e.children[i].textContent=t; }); while(e.childElementCount>d.length) e.lastChild.remove(); },(()=>{ let r=[],s=0; for(const t of A.doc.slice().reverse()){ if(s>KEEP) break; r.unshift(t); s+=t.length; } return r; })());
  A.onParts=()=>P.evaluate((ps)=>{ let d=document.getElementById('mapans'); if(!d){ d=document.createElement('div'); d.id='mapans'; document.getElementById('panel').appendChild(d); } ps.forEach((t,i)=>{ let s=d.children[i]; if(!s){ s=document.createElement('div'); d.appendChild(s); } if(s.textContent!==t) s.textContent=t; }); },Object.values(A.parts).filter(x=>typeof x==='string'&&x.startsWith('[[illustration-map')));
  // the Story Illustrator's own buttons (each use of one gives that script its three times back)
  await P.exposeFunction('__il',async(what,v)=>{ A.gens.il=0; if(what==='cast'){ A.acct.il['il-castIn']=v; await A.f.il.applyCastEdit(); } else if(what==='go') await A.f.il.continueStory(); else { A.acct.il['il-userInput']=v; await A.f.il.sendTurn(what); } });
  await P.evaluate(()=>{ document.getElementById('castApply').addEventListener('click',()=>window.__il('cast',document.getElementById('castIn').value)); [...document.querySelectorAll('button')].find(b=>b.textContent==='▶ Continue story').addEventListener('click',()=>{ window.__conts=(window.__conts||0)+1; window.__il('go',''); });
    document.querySelectorAll('.sb').forEach(b=>{ const c=b.cloneNode(true); c.addEventListener('click',()=>window.__il({'▶ Do':'do','▶ Say':'say'}[c.textContent],document.getElementById('scriptInput').value)); b.replaceWith(c); }); });
  await new Promise(r=>setTimeout(r,500)); await A.onDoc(); { const c=await A.f.il.castLine(); await P.evaluate((c)=>{document.getElementById('cast').textContent=c;},c); }
  await P.exposeFunction('__nodePost',(data)=>new Promise((res,rej)=>{ if(dbg){ const o=JSON.parse(data); o.dbg=dbg; dbg=null; data=JSON.stringify(o); }
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('aborted',()=>rej(new Error('cut off')));x.on('end',()=>{ last=JSON.parse(t); res(t); });}); r.on('error',rej); r.setTimeout(3000,()=>r.destroy(new Error('timeout'))); r.end(data); }));
  await P.evaluate(()=>{ window.__godotXhr=(o)=>window.__nodePost(o.data).then(t=>o.onload({status:200,responseText:t}),()=>o.onerror()); });
  const W=ms=>P.waitForTimeout(ms), D=()=>last.dbg||{}, until=async(f,ms=30000)=>{ const t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await W(100); } return false; };
  const act=async(d)=>{ dbg=d; await until(()=>dbg===null,5000); }, move=(k)=>act({turn:['Go on '+k+'.','go on '+k,'about it']}), log=()=>D().log||'';
  ok(await until(()=>/END|lamps/.test(log())&&D().bonds&&D().bonds.hello==='ok',40000),'connected; the last line of the story is there');

  console.log('— seven moves, one after another');
  for(let k=1;k<=7;k++){ await move(k); const t0=Date.now(); const a=await until(()=>log().includes('END'+k)&&D().wait===false); if(!a||k===1||k===7) ok(a&&log().includes('move '+k+' MOVE'),'move '+k+': told, written on, shown, and the window is free again ('+((Date.now()-t0)/1000).toFixed(1)+' s)'); if(!a) console.log('   ',log().slice(-300),JSON.stringify(A.gens)); }
  ok(!A.gens.lw,'Living World never goes on by itself (NovelAI would let it do so three times)'); ok(await P.evaluate(()=>window.__conts)===7,'▶ Continue story was pressed once a move');
  ok((await P.evaluate(()=>document.querySelector('.ProseMirror').innerText.length))<KEEP+400,'…and the page has kept only the end of the story all the while');
  ok(/never "you"/.test(asked[6])&&/Selka or "she"/.test(asked[6]),'the AI is told who tells the story');

  console.log('— quickly after each other');
  await move('A'); await W(300); await move('B'); ok(await until(()=>log().includes('END9')&&D().wait===false,40000)&&asked.length===9,'two moves: both told, both written on'); const d=A.doc.slice(-4).join('|'); ok(/move 8 MOVE.*END8.*move 9 MOVE.*END9/.test(d),'…the second after the first was written to its end',d);
  await act({say:'LINE ONE'}); await W(200); await act({say:'LINE TWO'}); ok(await until(()=>log().includes('END11')&&D().wait===false,40000)&&A.doc.filter(t=>/LINE ONE/.test(t)).length===1&&A.doc.filter(t=>/LINE TWO/.test(t)).length===1,'two things said: each once');

  console.log('— slow, and nothing');
  slow=7000; await move('slow'); ok(await until(()=>log().includes('END12')&&D().wait===false,40000),'NovelAI takes its time: still waited for'); slow=0;
  mute=true; await move('mute'); ok(await until(()=>D().more===true,60000)&&D().wait===false&&/did not write on/.test(log()),'nothing comes: the window says so and offers to go on'); const c0=await P.evaluate(()=>window.__conts); await W(4000); ok(await P.evaluate(()=>window.__conts)===c0,'…and presses nothing by itself');
  mute=false; await act({go_on:1}); ok(await until(()=>log().includes('END13')&&D().wait===false,40000)&&D().more===false,'▶ Let the story go on: it does');

  console.log('— the AI allowance is used up');
  A.left=20; await move('poor'); ok(await until(()=>log().includes('END14')&&D().wait===false,40000)&&/used up its AI allowance/.test(log())&&A.doc.some(t=>/Go on poor|go on poor/i.test(t)),'the move goes there in plain words, and the window says why'); A.left=2048;

  console.log('— the text changes in other ways');
  await W(1500); A.doc[A.doc.length-1]='Only silence answered her. SHORT'; await A.onDoc(); ok(await until(()=>log().includes('SHORT'),9000),'a retry in NovelAI with a shorter answer is shown');
  KEEP=1200; A.doc.push('Written in NovelAI itself. OUTSIDE'); await A.onDoc(); ok(await until(()=>log().includes('OUTSIDE'),9000),'the page keeps far less at once: what is new is shown all the same');
  const L=log(); await P.evaluate(()=>{ document.querySelector('.ProseMirror').innerHTML=''; }); await W(3500); await A.onDoc(); await W(4000); ok(log()===L,'the page is empty for a moment: nothing is shown twice');

  console.log('— the game lies over the browser: the tab is hidden, its clocks stand still');
  KEEP=2600; await A.onDoc(); await W(3500); let posts=0; await P.exposeFunction('__count',()=>{ posts++; }); await P.evaluate(()=>{ const f=window.__godotXhr; window.__godotXhr=(o)=>{ window.__count(); f(o); }; window.__sleepy=true; document.dispatchEvent(new Event('visibilitychange')); });
  const hints=[]; for(let i=0;i<50;i++){ await W(100); hints.push(D().hint||''); } ok(posts>=20&&posts<=60&&hints.every(h=>!/onnect|answer/.test(h)),'it goes on talking to the game, at its usual pace ('+posts+' times in 5 s), and the game says nothing of the connection',[...new Set(hints)].join('|'));
  const m0=n; await move('asleep'); ok(await until(()=>log().includes('END'+(m0+1))&&D().wait===false,40000),'a move made meanwhile is told, written on and shown');
  await P.evaluate(()=>{ window.__sleepy=false; }); posts=0; await W(4000); ok(posts>=10&&posts<=45,'the tab in front again: the usual pace ('+posts+')');
  await P.evaluate(()=>{ window.__keep=window.__godotXhr; window.__godotXhr=(o)=>setTimeout(()=>o.onerror(),50); }); await W(3500); const shot=()=>new Promise((res)=>{ const b=JSON.stringify({v:1,peek:1}); const r=http.request({host:'127.0.0.1',port:47811,path:'/peek',method:'POST',headers:{'X-NAI-Bridge':'1','Content-Length':b.length}},(x)=>{let t='';x.on('data',c=>t+=c);x.on('end',()=>res(JSON.parse(t)));}); r.on('error',()=>res({})); r.end(b); });
  let p=await shot(); ok(p.linked===true&&!/answer/.test(p.hint),'the page falls silent for a few seconds (NovelAI is busy): nothing is said of it'); await W(11000); p=await shot(); ok(p.linked===false&&/does not answer/.test(p.hint)&&p.box[1]<48&&p.box[0]<=900,'a page that is really gone: one short line ('+p.hint+' '+p.box+')');
  await P.evaluate(()=>{ window.__godotXhr=window.__keep; }); await until(()=>false,5000); p=await shot(); ok(p.linked===true&&!/answer/.test(p.hint),'…and it connects again by itself');
  ok(!/SCRIPT ERROR/.test(out),'no script error'+((/SCRIPT ERROR[^\n]*\n[^\n]*/.exec(out)||[''])[0]));
  await browser.close(); g.kill(); process.exit();
})();
