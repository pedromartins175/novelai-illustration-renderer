// 🌟 What she is known for, and what the eight do for her once they are close friends; stories of 0.37 and 0.38 opened by it
const http=require('http'), {spawn}=require('child_process');
const {boot,ok,chromium,ROOT,GODOT,CHROME}=require('./oneboot.js');
(async()=>{
  const fs=require('fs'), home=fs.mkdtempSync('/tmp/lantern-'), dir=home+'/godot/app_userdata/Living Map 3D'; fs.mkdirSync(dir,{recursive:true});
  const who=(n,x)=>'"'+n+'": {\n"at": 3,\n"back": false,\n"kind": "resident",\n"look": {\n},\n"n": "'+x+'",\n"notes": [],\n"talks": 5,\n"text": "x"\n}', bond=(n,x)=>'"'+n+'": {\n"trust": 3,\n"heart": 1,\n"pt": 1.0,\n"ph": 0.0,\n"likes": ["old songs"],\n"extra": {'+x+'}\n}';
  fs.writeFileSync(dir+'/lantern_bonds.cfg','[s-037]\n\nbonds={\n'+bond('hugo','')+'\n}\npeople={\n'+who('hugo','Hugo Tanabe')+'\n}\n\n[s-038]\n\nbonds={\n'+bond('goro','\n"dates": 2\n')+'\n}\npeople={\n'+who('goro','Goro Kumo')+'\n}\ndates={\n"bag": {\n"coffee": 1\n},\n"day": 2\n}\n');
  const g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test','--keep'],{stdio:['ignore','pipe','pipe'],env:{...process.env,XDG_DATA_HOME:home}}); let out=''; g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d);
  await new Promise(r=>setTimeout(r,2500));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const P=await boot(browser,{w:1280,h:900,gm:{mapOne:true}});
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
  const X=()=>D().traits||{s:[],w:[]}, F=()=>D().favs||{data:{},can:[],known:[]};
  await until(()=>B().hello==='ok',9000); await act({date:{luck:0.1},fav:{slip:0}});
  // ---- stories of before
  story='s-037'; await until(()=>B().sid==='s-037'); await W(500); ok(E('hugo').t===3&&E('hugo').likes[0]==='old songs'&&X().s.length===3&&X().p.empathy>0&&X().p.empathy<=10,'a story of 0.37 opens: Hugo is there, and what is known counts a little ('+JSON.stringify(X().p)+')');
  story='s-038'; await until(()=>B().sid==='s-038'); await W(500); ok(E('goro').t===3&&T().bag.coffee===1&&X().p.charm===3.5,'a story of 0.38: her bag too, and two dates ('+JSON.stringify(X().p)+')');
  story='s-one'; await until(()=>B().sid==='s-one'); await W(800); ok(X().s.join()==='0,0,0'&&X().w.join('')==='','a new story: nobody says anything yet');
  // ---- how they grow
  await act({day:{phase:'afternoon',day:1},work:{money:20000}},600); await act({trait:{did:['karaoke','']}}); ok(X().p.charm===1&&X().s[0]===0,'one evening is not a name yet'); await act({trait:{did:['bar','']}});
  ok(X().s[0]===1&&X().w[0]==='a friendly face'&&/begin to know you as a friendly face/.test(D().flash),'the first step on the first days ('+D().flash+')'); for(let i=0;i<4;i++) await act({trait:{did:['karaoke','']}},150); ok(X().p.charm===3,'no more than so much a day ('+X().p.charm+')');
  await until(()=>asks.some(x=>x.what==='known'),8000); let k=last('known'); ok(k.name==='Selka'&&k.text==='People on Lantern Street know Selka as a friendly face.','the Lorebook is told: '+k.text); await until(()=>X().lore===k.text); const nk=asks.filter(x=>x.what==='known').length; await W(2500); ok(asks.filter(x=>x.what==='known').length===nk,'…once');
  // four weeks of varied play, all at once
  const plan=[]; for(let d=1;d<=30;d++){ const a=[]; if(d%7) a.push(...Array(5).fill('order'),'shift'); if(d%3===0) a.push('karaoke'); if(d%3===1) a.push('bar'); if(d%4===0) a.push('outing','outing','outing','date'); a.push('trust'); if(d%2) a.push('trust','heart'); if(d%6===0) a.push('turn'); if(d%5===0) a.push('gift','course'); a.push('rescue'); if(d%2) a.push('rescue'); if(d<12) a.push('roof'); if(d%2===0) a.push('wall'); plan.push(a); }
  const keep=X().p; await act({trait:{sim:plan}},600); const sm=X().sim; console.log('   days 1 2 7 14 21 28 30:',[1,2,7,14,21,28,30].map(d=>sm[d-1].join('')).join(' '));
  ok(Math.max(...sm[1])>=1&&sm[6].every(x=>x>=1&&x<=3)&&sm[13].every(x=>x<5)&&sm[29].filter(x=>x>=4).length>=2&&Math.max(...sm[19])<5,'the pace: a name in a day or two, the last ones only after three or four weeks');
  await act({trait:{p:{charm:21,courage:21,empathy:21}}},600);
  // ---- where they are told
  await act({bond:{set:{tomas:{trust:2,pt:0}}}}); await by(72.0,51.5); await e(); let t=turnIs(); ok(/On the street she is known as someone you can trust\./.test(t.about)&&!/lights up|bold one/.test(t.about),'a talk: only what fits is told ('+t.about.slice(0,170)+')'); await write(); await by(75,40); await W(900);
  await by(72.0,51.5); await f('f'); await pick(/Invite/); await pick(/Tonight/); await until(()=>last('decide').kind==='invite'); t=null; await W(900); t=turnIs(); ok(/lights up a room/.test(last('decide').facts)&&/lights up a room/.test(t.about),'asking him out: her charm, to him as a fact too'); await write(); await by(75,40); await W(800);
  await act({day:{phase:'night',calls:9}},700); await act({rescue:{kind:'stuck',lot:'ramen'}},900); let r=D().resc; await act({goto:[r.x+1.1,r.z+0.4,r.y+0.1]},900); await e(); t=turnIs(); ok(/On the street she is known as a bold one\./.test(t.about)&&X().last.courage.t==='you climbed up to '+r.n,'up on a roof: her courage'); await write(); await by(75,75); await act({rescue:'gone'},900);
  await act({known:'k'},700); await act({known:'@me'},600); ok(/Someone who lights up a room/.test(K().text)&&/A bold one/.test(K().text)&&/Someone you can trust/.test(K().text)&&/Lately: you climbed up to/.test(K().text)&&!/\d/.test(K().text.split('== ')[1].replace(/\d+ days ago/g,'')),'K: her own page, in words, no numbers'); await act({known:'k'},500);
  // ---- favours: not before they are close
  await act({day:{phase:'afternoon',day:10}},600); await until(()=>T().st===''&&!T().plan.key,9000); await act({bond:{set:{mariko:{trust:2}}}}); await act({zone:'bar',goto:[3.1,3.3]},900); ok(/Sit at the counter  \(¥700\)/.test(D().prompt),'a friend: the drink costs what it costs ('+D().prompt+')');
  await act({bond:{set:{mariko:{trust:3},goro:{trust:3},leo:{trust:3},hugo:{trust:3},noel:{trust:3},saeko:{trust:3},daigo:{trust:3},aya:{trust:3}}}},700);
  ok(/on the house/.test(D().prompt),'a close friend: '+D().prompt); let m=D().work.money; await e(); t=turnIs(); ok(/on the house: Marcus Vance/.test(t.about)&&D().work.money===m&&F().known.includes('mariko'),'Marcus: '+t.about.slice(-190,-60)); await write(); await act({goto:[8,7]},600); await act({goto:[3.1,3.3]},700); ok(/¥700/.test(D().prompt),'once a day');
  await act({zone:'ramen',goto:[3.4,3.75]},900); ok(/¥900/.test(D().prompt),'Goro: not on a day like any other'); await act({fav:{bad:'she did not get to her work this morning'}},600); ok(/on the house/.test(D().prompt),'on a bad one'); await e(); t=turnIs(); ok(/will not take money from her today: he knows that she did not get to her work this morning/.test(t.about),t.about.slice(100,330)); await write();
  await act({zone:'karaoke',goto:[10.4,2.0]},900); ok(/on the house/.test(D().prompt),'Leo keeps a room'); await e(); await write();
  // Akira, before the night
  await act({zone:'street'},500); await act({goto:[53.5,101.1,2]},1200); console.log('   ',D().x,D().y,D().z,D().near,D().sat,D().wait); ok(/Draw a fortune with Akira/.test(D().prompt),'Akira: '+D().prompt); await e(); t=turnIs(); ok(/draw a paper fortune for the coming night together with Akira/.test(t.event)&&/Her slip says: an open door\./.test(t.about)&&menu()[0]==='slip','her slip: an open door'); await f('esc'); await write(); await by(75,75); await until(()=>/fortune she drew at the shrine for tonight says: an open door/.test(last('known').text||''),20000); ok(/an open door/.test(last('known').text),'…and the story has it for the night: '+last('known').text);
  // Dr. Mizuno, after a fall
  await act({fav:{fell:1}},500); ok(/Dr. Mizuno would want to see that/.test(D().flash),D().flash); await act({zone:'clinic',goto:[4.2,1.9]},900); ok(/Let Dr. Mizuno see to the fall/.test(D().prompt)||/Talk to Dr/.test(D().prompt),D().prompt); await act({goto:[3.4,1.9]},700); await e(); t=turnIs(); ok(/see to what the fall has done/.test(t.event)&&/She fell hard today/.test(t.about),'he sees to her'); await write(); ok(!/see to the fall/.test(D().prompt),'once');
  // Noel
  await act({zone:'street'},500); await by(75,60); await act({day:{phase:'night',calls:2}},900); await act({goto:[92.0,101.5]},1500); ok(F().tune>0&&F().notes===4&&D().snd.guitar===1,'Noel plays when she comes by ('+JSON.stringify([F().tune,F().notes])+')'); await by(75,60); ok(F().tune===0&&F().notes===0,'…and stops when she is gone');
  // Officer Hara
  await act({zone:'koban',goto:[3.0,2.6]},900); await f('f'); ok(menu().some(x=>/Ask what he has seen/.test(x)),'Officer Hara: '+menu().join(' | ')); await pick(/Ask what he has seen/); t=turnIs(); ok(/He has: a man, up on the roof of/.test(t.about),t.about.slice(0,260)); const roof=/roof of ([^,]*),/.exec(t.about)[1]; await write(); await act({zone:'street'},500); await by(75,75); ok(await until(()=>D().resc.st==='calling',30000),'he calls'); r=D().resc; ok(r.left>400&&(await P.evaluate(()=>1))&&F().data!==undefined,'and there is more time ('+r.left+' s)'); console.log('   ',roof,r.lot);
  // Hugo
  await by(71.6,40.6); ok(D().prompt==='E · Let Hugo drive you there','Hugo: '+D().prompt+' ('+D().flash+')'); await e(); await W(900); ok(F().ride===r.n&&Math.abs(D().z-r.z)<14&&Math.abs(F().taxi[1]-D().z)<3,'she is there ('+D().x+', '+D().z+'), the taxi too'); await act({goto:[r.x+1.1,r.z+0.4,r.y+0.1]},900); await e(); t=turnIs(); ok(/Hugo Tanabe drove her here in his taxi/.test(t.about),'the story knows how she came'); await write(); await by(75,F().taxi[1]>60?14:110); await act({rescue:'gone'},900); await until(()=>F().taxi[1]===40.6,9000); ok(F().taxi[1]===40.6,'he drives back');
  await act({known:'k'},700); await act({known:'hugo'},600); ok(/What he does for you\nDrives you when someone calls at night/.test(K().text),'K says what he does'); await act({known:'k'},400);
  // it rests
  await act({day:{phase:'afternoon',day:12}},600); ok(F().can.length===8,'two days on all of them would again'); await act({bond:{set:{hugo:{extra:{fav:9,fell_d:11}}}}},500); ok(!F().can.includes('hugo'),'after something grave: not for some days'); await act({day:{day:15}},500); ok(F().can.includes('hugo'),'then again'); await act({bond:{set:{hugo:{trust:2}}}},500); ok(!F().can.includes('hugo'),'no longer close: no longer'); await act({date:{offer:['noel','street','now']}},500); await until(()=>T().st==='ask',9000); ok(!F().can.includes('noel'),'whoever is with her does nothing of the kind meanwhile');
  // at the worst; an older script
  ver='1.11.0'; asks=[]; story='s-old'; await until(()=>B().sid==='s-old'); await W(1500); await act({trait:{p:{charm:60,courage:60,empathy:60}}},3000); ok(X().s.join()==='5,5,5'&&!asks.some(x=>x.what==='known'),'with Living World 1.11 nothing is asked that it does not know');
  const lng='something with a rather long name in it'; await act({day:{phase:'night',calls:9,sky:'storm'}},600); await act({fav:{slip:8},bond:{set:{juno:{trust:4,heart:3,pt:0,likes:[lng,lng+' b'],together:true},mariko:{together:true,trust:3}}}}); await by(77.8,73.0); await e(); t=turnIs(); await write(); ok(dateBad===0,'nothing told is too long ('+(t||{about:''}).about.length+')');
  await W(500); const err=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/.test(l)); ok(err.length===0,'no errors in the log '+err.slice(0,3).join(' | ').slice(0,500));
  g.kill(); await browser.close(); fs.rmSync(home,{recursive:true,force:true});
})();
