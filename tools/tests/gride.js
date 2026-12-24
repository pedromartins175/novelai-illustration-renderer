// 🚕 Hugo's ride with the picture really going dark (--fade): to every house, keys in the dark, the caller gone meanwhile
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js');
(async()=>{
  const fs=require('fs'), home=fs.mkdtempSync('/tmp/lantern-'), dir=home+'/godot/app_userdata/Living Map 3D'; fs.mkdirSync(dir,{recursive:true});
  const who=(n,x)=>'"'+n+'": {\n"at": 3,\n"back": false,\n"kind": "resident",\n"look": {\n},\n"n": "'+x+'",\n"notes": [],\n"talks": 5,\n"text": "x"\n}', bond=(n,x)=>'"'+n+'": {\n"trust": 3,\n"heart": 1,\n"pt": 1.0,\n"ph": 0.0,\n"likes": ["old songs"],\n"extra": {'+x+'}\n}';
  let g, out=''; const start=async(root,extra=[])=>{ g=spawn(GODOT,['--headless','--path',root+'/godot','--','--test','--keep',...extra],{stdio:['ignore','pipe','pipe'],env:{...process.env,XDG_DATA_HOME:home}}); g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d); await new Promise(r=>setTimeout(r,4000)); };
  await start(ROOT,['--fade']);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}}); await require('./oneboot.js').plainMoves(P);
  // the script that is not there: "asks" collects what the game asks (and turns, in order), "say" has the next answers by kind
  let ver='1.12.0', aiOn=true, real=false, root={}, gotReal=[]; const rootOf=()=>root[story]||story;
  let dbg=null, replies=[], dateBad=0, story='s-one', key=true, script=true, answers=[], asks=[], order=[], say={}, delay={}, mute=new Set(), acked=[];
  const dflt=(e)=>({decide:{ok:true,yes:true,taste:0,why:''},note:{ok:true,text:'Tonight by your house? I will bring the umbrella. – Hugo'},hello:{ok:true,v:ver,root:rootOf(),ai:aiOn},mark:{ok:true,root:rootOf()},judge:{ok:true,trust:0,heart:0,why:''},secret:{ok:true,steps:4,likes:3},step:{ok:true,text:'He once '+['','gave a stranger his coat and never saw it again','let his brother take the blame','burned the letters','means to leave the city in spring'][e.n]},bond:{ok:true},known:{ok:true}})[e.what]||{err:'?'};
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
  const F=()=>D().favs||{}; await until(()=>B().hello==='ok',20000); await act({date:{luck:0.9},work:{money:20000}}); let day=3;
  const fresh=async(kind,lot)=>{ await act({rescue:'gone'},300); await act({day:{phase:'night',day:day++,calls:9},bond:{set:{hugo:{trust:3,extra:{}}}}},400); await act({rescue:{kind,lot,res:'kazu'}},600); return D().resc; };
  const free=async()=>{ let best=0; const s=[D().x,D().z]; for(const [a,b] of [[0,4],[0,-4],[2.5,0],[-2.5,0]]){ dbg={to:[s[0]+a,s[1]+b]}; await W(1300); best=Math.max(best,Math.hypot(D().x-s[0],D().z-s[1])); } return best; };
  let z0=0; const bad=[]; for(const lot of ['ramen','tailor','grill','sushi','bakery','books','laundry','cafe','pharmacy','records','mart','arcade','tea']) for(const kind of ['stuck','lost']){ await by(75,['home','arcade','tea','mart','bakery'].includes(lot)?20:104); const r=await fresh(kind,lot); await by(F().taxi[0]-1.5,F().taxi[1]); if(!/Hugo drive/.test(D().prompt)){ bad.push([lot,kind,'no taxi',D().prompt,r.st]); continue; }
    dbg={act:1}; await W(250); dbg={act:1}; await W(200); dbg={jump:'tap'}; await W(2300); const at1=[D().x,D().y,D().z,F().taxi,F().dark]; const mv=await free(); const good=F().ride===r.n&&F().dark===0&&mv>1.5&&Math.abs(at1[1])<0.6&&Math.hypot(at1[0]-r.x,at1[2]-r.z)<16&&(Math.abs(at1[0]-F().taxi[0])>1.1||Math.abs(at1[2]-F().taxi[1])>2.4); if(!good) bad.push([lot,kind,at1,mv,[r.x,r.z]]); }
  ok(bad.length===0,'twenty-six rides, E twice and a jump in the dark: always in front of the house, free to walk '+JSON.stringify(bad));
  // he gives up in the dark; a moment later all is as before
  await by(75,20); let r=await fresh('stuck','tea'); await by(F().taxi[0]-1.5,F().taxi[1]); z0=D().z; dbg={act:1}; await W(200); await act({rescue:'late'},2200); console.log('    gone:',JSON.stringify([F().dark,F().ride,D().x,D().z,z0,F().known,D().prompt])); ok(F().dark===0&&F().ride===''&&Math.abs(D().z-z0)<1&&!F().known.includes('hugo')&&await free()>1.5,'he is gone before they set out: she stands where she stood, no ride is used up');
  r=await fresh('stuck','tea'); await by(F().taxi[0]-1.5,F().taxi[1]); z0=D().z; dbg={act:1}; await W(150); await act({day:{phase:'morning',day:day+1}},2200); ok(F().dark===0&&await free()>1.5,'the morning comes in between: light, and free');
  // from the bar, with him
  await write(); r=await fresh('stuck','laundry'); await act({zone:'bar'},900); let got=false; for(const [x,z] of [[3.1,3.4],[4.5,3.6],[6,3.6],[2.4,8],[7,6],[5,5],[8,3.6]]){ await act({goto:[x,z]},500); await f('f'); if(menu().some(q=>/drive you/.test(q))){ got=true; break; } await f('esc'); } console.log('   ',got,D().x,D().z,JSON.stringify(menu())); { await pick(/drive you/); await W(2300); ok(got&&F().ride===r.n&&F().dark===0&&await free()>1.5,'asked in the bar: out in the street before the house ('+D().x+', '+D().z+')'); }
  // the taxi does not come back onto her
  await act({rescue:'gone'},300); await act({goto:[73.05,40.6]},2500); ok(await free()>1.5,'standing where the taxi stands by day: nothing comes down on her ('+JSON.stringify(F().taxi)+')'); await by(75,108); await W(600); await by(75,75); await W(500); console.log('    taxi',JSON.stringify(F().taxi));
  const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors '+err.slice(0,3).join(' | ').slice(0,400)); g.kill(); await browser.close(); process.exit(0);
})();
