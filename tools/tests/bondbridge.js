// The bridge's {t:'ask'} events: a made-up game window answers through window.__godotXhr (no Godot, no port 47811).
// node tools/tests/bondbridge.js   (serves its own empty page)
const http=require('http');
const {boot,ok:ok0,chromium,CHROME}=require('./oneboot.js');
let bad=0; const ok=(c,m,x)=>{ if(!c) bad++; ok0(c,m+(c||x===undefined?'':'  → '+JSON.stringify(x))); };
(async()=>{
  const srv=http.createServer((q,r)=>{ r.setHeader('Content-Type','text/html'); r.end('<html></html>'); }); await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({executablePath:CHROME,args:['--no-sandbox']});
  const page=await boot(browser,{url:'http://127.0.0.1:'+srv.address().port+'/blank.html?id=story1'});
  // the NovelAI side: answers {bizbond} requests the way the Story Illustrator shows them
  await page.evaluate(()=>{ window.__got=[]; window.__reply={}; window.__silent=false;
    document.getElementById('castApply').addEventListener('click',()=>{ let r; try{ r=JSON.parse(document.getElementById('castIn').value).bizbond; }catch(e){ return; } if(!r) return; window.__got.push({...r,t:Date.now()});
      if(window.__silent) return; const rep=window.__reply[r.what]||{ok:true};
      setTimeout(()=>{ const js=JSON.stringify(rep), h=Math.ceil(js.length/2); let d=document.getElementById('mapans'); if(d) d.remove(); d=document.createElement('div'); d.id='mapans'; [js.slice(0,h),js.slice(h)].forEach((c,k)=>{ const s=document.createElement('div'); s.textContent='[[illustration-map:'+r.id+':'+(k+1)+'/2]] '+c; d.appendChild(s); }); document.getElementById('panel').appendChild(d); }, window.__slow||200); });
    // the game window
    const G=window.__game={bodies:[],events:[],got:[],off:false,ack:true,ans:{},times:{}};
    window.__godotXhr=(o)=>{ const b=JSON.parse(o.data); setTimeout(()=>{ if(G.off){ o.onerror(); return; }
      G.bodies.push(b); if(G.bodies.length>400) G.bodies.shift(); for(const a of b.answers||[]){ G.times[a.id]=(G.times[a.id]||0)+1; G.ans[a.id]=a.data; if(G.ack) G.got.push(a.id); }
      const r={ver:'0.37.0',mode:'native',events:G.events.splice(0),shown:-1,where:'home',pic:''}; if(G.got.length) r.got=G.got.splice(0); o.onload({status:200,responseText:JSON.stringify(r)}); },8); };
    window.__game.events.push({t:'ask',id:'g1',what:'hello'}); });
  const ev=(...e)=>page.evaluate((e)=>{ window.__game.events.push(...e); },e);
  const ans=async(id,ms=9000)=>{ try{ await page.waitForFunction((id)=>window.__game.ans[id],id,{timeout:ms}); }catch(e){ return null; } return page.evaluate((id)=>window.__game.ans[id],id); };
  const got=()=>page.evaluate(()=>window.__got.slice());
  ok((await ans('g1'))?.ok===true,'hello, asked in the very first reply, is answered');
  await page.waitForTimeout(500); ok(await page.evaluate(()=>window.__game.times.g1)<=3&&!(await page.evaluate(()=>window.__game.bodies.at(-1).answers)),'once acknowledged it is not sent again');
  ok(await page.evaluate(()=>window.__game.bodies.at(-1).storyId)==='story1','storyId is the id of the address');
  const g=(await got())[0]; ok(/^gb\d+-\w+$/.test(g.id)&&g.id.length<=24&&g.what==='hello'&&g.story==='story1','goes out as {bizbond:{id,what}}, hello with the story',g);

  await page.evaluate(()=>{ window.__reply.judge={ok:true,trust:1,heart:0,why:'x'.repeat(300)}; window.__slow=600; });
  await ev({t:'ask',id:'g2',what:'mark'},{t:'ask',id:'g3',what:'judge',name:'Marcus Vance',kind:'talk',facts:'f'},{t:'ask',id:'g4',what:'mark'},{t:'ask',id:'g3',what:'judge',name:'again'});
  const a3=await ans('g3',15000); ok(a3&&a3.trust===1&&a3.why.length===300,'mark, judge, mark: the long answer comes whole'); await ans('g4');
  let q=(await got()).slice(1); ok(q.map(x=>x.what).join()==='mark,judge,mark','one after another, an id asked twice goes out once',q.map(x=>x.what));
  ok(q[1].t-q[0].t>600&&q[2].t-q[1].t>600,'the next one waits for the answer'); ok(/old door\.$/.test(q[0].tail||'')&&q[1].name==='Marcus Vance'&&q[1].facts==='f'&&q[1].end===q[2].tail&&!('at' in q[1])&&!('t' in {...q[1],t:undefined}&&false),'the mark carries the end of the story; the judge knows where the next talk began');

  console.log('— a turn goes first');
  await page.evaluate(()=>{ window.__slow=200; window.__got.length=0; window.__fl=[]; document.getElementById('castApply').addEventListener('click',()=>{ let r; try{ r=JSON.parse(document.getElementById('castIn').value).fightline; }catch(e){ return; } if(!r) return; window.__fl.push(Date.now()); setTimeout(()=>{ const p=document.createElement('p'); p.textContent='She crossed the street to him.'; document.querySelector('.ProseMirror').appendChild(p); window.__told=Date.now();
      let d=document.getElementById('mapans'); if(d) d.remove(); d=document.createElement('div'); d.id='mapans'; d.textContent='[[illustration-map:'+r.id+':1/1]] '+JSON.stringify({ok:true,line:'x'}); document.getElementById('panel').appendChild(d); },2500); });
    document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'t',hero:'Selka',sv:'3.70.0',c:[]}); });
  await page.waitForTimeout(1500); const sent0=await page.evaluate(()=>window.__sent.length);
  await ev({t:'ask',id:'g5',what:'mark'},{t:'turn',kind:'do',text:'talk to Marcus',event:'talk to Marcus',about:'a'},{t:'ask',id:'g6',what:'decide',name:'Marcus Vance'});
  ok((await ans('g6',20000))?.ok,'both asks are answered'); const t=await page.evaluate(()=>({fl:window.__fl.length,told:window.__told,got:window.__got.map(x=>({what:x.what,t:x.t,tail:x.tail}))}));
  ok(t.fl===1&&t.got.every(x=>x.t-t.told>1000),'they wait until the turn is in the story, and longer than the map needs to read its answer',t); ok(/old door\.$/.test(t.got[0].tail),'…and the mark still says where the talk began');
  await page.waitForTimeout(1500); ok(await page.evaluate(()=>window.__sent.length)===sent0,'the turn is not sent a second time');

  console.log('— trouble');
  await page.evaluate(()=>{ window.__game.ack=false; }); await ev({t:'ask',id:'g7',what:'step',n:1}); await ans('g7'); await page.waitForTimeout(800); ok(await page.evaluate(()=>window.__game.times.g7)>3,'not acknowledged: offered again and again'); await page.evaluate(()=>{ window.__game.ack=true; });
  await page.evaluate(()=>{ window.__silent=true; }); const t0=Date.now(); await ev({t:'ask',id:'g8',what:'hello'}); const a8=await ans('g8',30000); ok(a8&&a8.err==='timeout'&&Date.now()-t0<26000,'an old script says nothing: hello gives up after '+Math.round((Date.now()-t0)/1000)+' s',a8);
  await ev({t:'ask',id:'g9',what:'judge',name:'M'}); const t1=Date.now(); const a9=await ans('g9',90000); ok(a9&&a9.err==='timeout'&&Date.now()-t1>70000,'any other after '+Math.round((Date.now()-t1)/1000)+' s',a9);
  await ev({t:'ask',id:'g10',what:'judge',name:'M'},{t:'ask',id:'g11',what:'mark'}); await page.waitForTimeout(1500); await page.evaluate(()=>history.replaceState(0,'','?id=story2')); const a10=await ans('g10'),a11=await ans('g11'); ok(/another story/.test(a10?.err)&&/another story/.test(a11?.err)&&await page.evaluate(()=>window.__game.bodies.at(-1).storyId)==='story2','another story is opened: the open requests end',[a10,a11]);
  await page.evaluate(()=>{ window.__silent=false; window.__ca=document.getElementById('castApply'); window.__ca.parentNode.removeChild(window.__ca); }); await ev({t:'ask',id:'g12',what:'mark'}); const a12=await ans('g12',12000); ok(a12?.err==='no panel','the panel is closed: '+JSON.stringify(a12)); await page.evaluate(()=>document.getElementById('castIn').after(window.__ca));
  await page.evaluate(()=>{ window.__game.off=true; }); await page.waitForTimeout(2500); await page.evaluate(()=>{ const G=window.__game; G.ans={}; G.off=false; G.events=[{t:'ask',id:'g1',what:'hello'}]; }); ok((await ans('g1',9000))?.ok,'the game was started again and counts from g1 anew: answered');

  console.log('— a game window from before (no asks)');
  const n=(await got()).length, s=await page.evaluate(()=>window.__sent.length); await ev({t:'turn',kind:'say',text:'Good evening.'}); await page.waitForTimeout(3500);
  ok(await page.evaluate(()=>window.__sent.length)===s+1&&(await got()).length===n&&!(await page.evaluate(()=>window.__game.bodies.at(-1).answers)),'a turn is sent as ever, nothing is asked');
  ok(await page.evaluate(()=>window.__NAIIL.parts.godot)==='1.4.0','bridge 1.4.0');
  console.log(bad?bad+' FAILED':'all passed'); await browser.close(); srv.close(); process.exit(bad?1:0);
})();
