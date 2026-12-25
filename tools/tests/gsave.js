// 💾 The menu: new game, save, load; days, money and people belong to the story that is open. The page is played by this script (no browser).
const http=require('http'), fs=require('fs'), os=require('os'), path=require('path'), {spawn}=require('child_process');
const {ok,ROOT,GODOT}=require('./oneboot.js');
(async()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'gsave-')); let g=null, out='';
  const user=()=>{ const r=[]; const go=(d)=>{ for(const f of fs.readdirSync(d,{withFileTypes:true})){ if(f.isDirectory()){ if(f.name==='app_userdata') r.push(...fs.readdirSync(path.join(d,f.name)).map(x=>path.join(d,f.name,x))); else go(path.join(d,f.name)); } } }; go(home); return r[0]; };
  const start=async(...a)=>{ g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test','--keep',...a],{stdio:['ignore','pipe','pipe'],env:{...process.env,XDG_DATA_HOME:home}}); g.gone=new Promise(r=>g.on('exit',r)); g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d); await W(2500); };
  const W=(ms)=>new Promise(r=>setTimeout(r,ms));
  let busy=false, text='The rain had stopped an hour ago and the street was empty.\n', on=false, story='s-one', hero='Selka', dbg=null, last={}, asks=[], turns=[], answers=[], seq=0, slow=0;
  const root=()=>story;
  const say=(e)=>({hello:{ok:true,v:'1.14.0',root:root(),ai:true},mark:{ok:true,root:root()},judge:{ok:true,trust:0,heart:0,why:''},secret:{ok:true,steps:4,likes:3},step:{ok:true,text:'x'},bond:{ok:true},known:{ok:true}})[e.what]||{err:'?'};
  const post=()=>new Promise(res=>{ const o={v:1,seq:++seq,native:true,ready:true,heroName:hero,storyId:story,story:{len:text.length,settled:true,tail:text.slice(-6000)},busy}; if(dbg){ o.dbg=dbg; dbg=null; } if(answers.length) o.answers=answers.slice(); const data=JSON.stringify(o), t0=Date.now();
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},x=>{ let t=''; x.on('data',c=>t+=c); x.on('error',()=>res()); x.on('end',()=>{ try{ last=JSON.parse(t); slow=Math.max(slow,Date.now()-t0); for(const id of last.got||[]) answers=answers.filter(a=>a.id!==id); for(const e of last.events||[]){ if(e.t==='turn'){ turns.push(e); busy=true; setTimeout(()=>{ busy=false; text+='And so it went, passage '+turns.length+' of that night, with the lanterns swaying over the wet street and somebody closing a shutter far away.\n'; },700); } if(e.t==='ask'){ asks.push(e); answers.push({id:e.id,data:say(e)}); } } }catch(e){} res(); }); }); r.on('error',()=>res()); r.setTimeout(3000,()=>r.destroy()); r.end(data); });
  let end=false; (async()=>{ while(!end){ if(on) await post(); await W(110); } })();
  const D=()=>last.dbg||{}, M=()=>D().menu||{buttons:[],saves:[]}, Y=()=>D().day||{}, K=()=>D().work||{}, B=()=>D().bonds||{e:{}}, P=()=>D().known||{};
  const until=async(f,ms=9000)=>{ const t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await W(80); } return false; };
  const act=async(d,ms=450)=>{ dbg=d; await until(()=>dbg===null,4000); await W(ms); };
  const press=(b)=>act({menu:'press,'+b}), now=()=>[Y().day,Y().phase,K().money,K().job,P().n].join('/');
  const mine=(k)=>M().saves.filter(s=>s.mine&&(!k||s.kind===k)), cfg=(f)=>path.join(user(),f);

  console.log('— a player of before 0.40.1');
  await start(); g.kill(); await g.gone; // (makes the folder)
  fs.writeFileSync(cfg('lantern_days.cfg'),'[days]\n\nSelka={"day": 9, "phase": "afternoon", "t": 10.0, "sky": "rain", "calls_left": 0, "calls_made": 0}\n');
  fs.writeFileSync(cfg('lantern_work.cfg'),'[work]\n\nSelka={"job": "mart", "money": 45600, "debt": 0, "misses": 0, "worked_day": 8, "shifts": 5}\n');
  const bondsFile=fs.readdirSync(user()).find(f=>/bond/.test(f)&&!/new/.test(f))||'lantern_bonds.cfg';
  fs.writeFileSync(cfg(bondsFile),'[s-old]\n\nbonds={}\npeople={}\n'); story='s-old'; await start('--byname'); on=true; await until(()=>B().sid==='s-old'&&M().settled==='s-old',15000); await W(900);
  ok(now()==='9/afternoon/45600/mart/0','a story whose people were kept already takes up what was kept under her name ('+now()+')'); on=false; g.kill(); await g.gone; fs.writeFileSync(cfg(bondsFile),''); story='s-one'; last={};
  await start('--byname'); on=true; await until(()=>B().sid==='s-one'&&M().settled==='s-one',15000); await W(600);
  ok(now()==='9/afternoon/45600/mart/0','what was kept under her name goes to the first story that has her ('+now()+')');
  await act({goto:[72.0,31.5]}); await act({bond:{set:{mariko:{trust:2,why:'he told her about the coat'}}}},900);
  ok(B().e.mariko.t===2&&P().n===1,'she knows Marcus Vance there');

  console.log('— the menu');
  await act({menu:'esc'},700); ok(M().on&&!M().title&&M().buttons.join()==='Back to the street,Save game,Load game,New game,Sound,Quit','Esc: '+M().buttons.join(', '));
  { const t0=Y().t; slow=0; const h0=asks.filter(a=>a.what==='hello').length; await W(6000); ok(Y().t===t0&&slow<1000&&asks.filter(a=>a.what==='hello').length===h0,'the game stands still, NovelAI stays connected ('+slow+' ms at most)'); }
  await act({menu:'esc'}); ok(!M().on,'Esc again: back'); const t1=Y().t; await W(1500); ok(Y().t>t1,'and the clock goes on');

  console.log('— save');
  await act({menu:'open'},700); await press('Save game'); ok(M().page==='save'&&M().buttons.some(b=>/New saved game/.test(b)),'the page to save');
  await press('＋  New saved game'); ok(!M().on&&D().flash==='Game saved.'&&mine('hand').length===1&&/Day 9 · Tuesday · Afternoon/.test(mine('hand')[0].line),'saved: '+JSON.stringify(mine('hand')));
  await act({work:{money:50000}}); await act({menu:'open'},700); await press('Save game'); await act({menu:'card,0'}); ok(M().page==='ask'&&M().buttons.includes('Save over it'),'over one that is there: it asks first'); await press('No, go back'); ok(M().page==='save','no: back to the page'); await act({menu:'card,0'}); await press('Save over it');
  ok(mine('hand').length===1,'yes: still one'); await act({work:{money:100}});

  console.log('— load');
  asks=[]; await act({bond:{set:{mariko:{trust:4},tomas:{trust:1}}}},900); ok(await until(()=>asks.some(a=>a.what==='bond'&&/Marcus/.test(a.name)&&/confidants/.test(a.text)),15000),'(the Lorebook hears that they are confidants)'); await W(900); await act({day:{phase:'night',day:12}}); await act({goto:[75,60]});
  await act({menu:'open'},700); await press('Load game'); await act({menu:'card,0'}); ok(M().page==='ask','it asks first'); asks=[]; turns=[]; await press('Load it'); await W(1500);
  ok(now()==='9/afternoon/50000/mart/1'&&B().e.mariko.t===2&&!(B().e.tomas||{t:0}).t,'all is as it was then ('+now()+', '+JSON.stringify(B().e.mariko)+')');
  ok(Math.abs(D().x-72)<0.3&&Math.abs(D().z-31.5)<0.6,'she stands where she stood ('+D().x+', '+D().z+')');
  ok(turns.length===0,'nothing of it is told to the story'); await until(()=>asks.some(a=>a.what==='bond'&&/Marcus/.test(a.name)),12000);
  ok(asks.some(a=>a.what==='bond'&&/Marcus/.test(a.name)&&/are friends/.test(a.text)),'…but the Lorebook is put right: '+asks.filter(a=>a.what==='bond').map(a=>a.name+': '+String(a.text).slice(0,70)).join(' | '));
  ok(mine('before').length===1&&/Day 12/.test(mine('before')[0].line),'what there was before was kept ('+mine('before').map(s=>s.line)+')');

  console.log('— by itself');
  for(let i=0;i<5;i++){ await act({day:{phase:'night',calls:0}}); await act({zone:'home',goto:[1.6,1.6]},900); await act({act:1},2000); if(process.env.V) console.log('  ',JSON.stringify([Y().day,Y().phase,D().near,D().prompt,D().flash,D().wait,turns.length,M().on,D().sat,(D().resc||{}).st])); await act({zone:'street'},700); }
  ok(Y().day===14&&mine('auto').length===3&&/Day 14/.test(mine('auto')[0].line),'every morning, the last three are kept ('+mine('auto').map(s=>s.line).join(', ')+')');

  console.log('— when it cannot');
  await act({goto:[75,60]}); await act({rescue:{kind:'stuck',lot:'ramen'}}); await act({menu:'open'},700); await press('Save game'); ok(M().buttons.some(b=>/^＋/.test(b)),'while someone calls it can'); await press('Back'); await act({menu:'shut'});
  await act({rescue:'gone'}); await act({menu:'open'},700); await press('Load game'); await act({menu:'card,0'}); await press('Load it'); await W(900); if(process.env.V) console.log('  ',JSON.stringify([D().y,D().resc,M(),D().flash])); ok(!(D().resc||{}).st,'a call that is on is over when a game is loaded');
  await act({zone:'street'}); await act({day:{phase:'night',calls:3}}); await act({rescue:{kind:'threatened',lot:'sushi'},fight:{still:true}},900); { const q=D().fight.foes[0]; await act({goto:[q.x+(q.x<75?-1:1),q.z,q.y+0.1],fight:{still:false}},300); }
  await until(()=>D().fight.on,4000); if(process.env.V) console.log('  ',JSON.stringify([D().fight.on,D().fight.foes,D().x,D().y,D().z,D().resc,D().flash])); ok((D().fight||{}).on===true,'(a fight is on)'); await act({menu:'open'},700); await press('Save game'); ok(M().buttons.some(b=>/^-＋/.test(b)),'in a fight it cannot be saved'); await press('Load game'); await act({menu:'card,0'}); await press('Load it'); await W(1200); ok(!D().fight.on&&!D().fight.foes.length&&!(D().resc||{}).st&&D().ground,'…but another be loaded: the fight is over ('+JSON.stringify([D().fight.on,D().fight.foes.length,D().y])+')');

  console.log('— two stories, one heroine');
  const one=now(); story='s-two'; await until(()=>B().sid==='s-two'&&M().settled==='s-two'); await W(700);
  ok(now()==='1/morning/12000//0','a new story in NovelAI begins on day 1 by itself ('+now()+')'); await act({work:{money:777}}); await act({day:{phase:'night',day:3}});
  await act({menu:'open'},700); await press('Load game'); ok(M().saves.length>0&&mine().length===0&&M().buttons.filter(b=>b==='-card').length===M().saves.length,'the saved games of the other story are shown, not to be loaded here'); await act({menu:'card,0'}); await act({menu:'esc'}); await act({menu:'esc'}); ok(!M().on,'Esc goes back page by page');
  story='s-one'; await until(()=>B().sid==='s-one'); await W(700); ok(now()===one,'the first story again: its own days ('+now()+')');
  story='s-two'; await until(()=>B().sid==='s-two'); await W(700); ok(now()==='3/night/777//0','…and the second its own ('+now()+')');

  console.log('— new game');
  story='s-one'; await until(()=>B().sid==='s-one'); await W(700); const nb=mine('before').length; asks=[];
  await act({menu:'open'},700); await press('New game'); ok(M().page==='ask','it asks first'); await press('Begin anew'); await W(900);
  ok(now()==='1/morning/12000//0'&&!(B().e.mariko||{t:0}).t&&mine('before').length===Math.min(3,nb+1),'day 1, nobody knows her; what there was is kept ('+now()+')'); await until(()=>asks.some(a=>a.what==='bond'&&/Marcus/.test(a.name)),12000);
  ok(asks.some(a=>a.what==='bond'&&/Marcus/.test(a.name)&&!/friend|coat/.test(a.text||'')),'the Lorebook no longer says they are close: '+JSON.stringify(asks.filter(a=>a.what==='bond').map(a=>[a.name,a.text])).slice(0,200));
  await act({menu:'open'},700); await press('Load game'); await act({menu:'card,0'}); await press('Load it'); await W(900); ok(now()===one,'and one can go back to it ('+now()+')');

  console.log('— quit, and the window is opened again');
  await act({menu:'open'},700); dbg={menu:'press,Quit'}; ok(await Promise.race([g.gone.then(()=>true),W(6000).then(()=>false)]),'Quit closes the window'); on=false; last={}; await start('--byname');
  on=true; await until(()=>B().sid==='s-one'); await W(900); ok(now()===one&&mine().length>=4,'the days and the saved games are there ('+now()+', '+mine().length+')');
  await act({menu:'title'}); { const t=Y().t; await W(1500); ok(M().title&&M().buttons[0]==='Continue'&&Y().t===t,'the title: '+M().buttons.join(', ')+'; no time passes'); }
  await act({menu:'esc'}); ok(M().on,'Esc does not shut it'); await press('Load game'); const n=M().saves.length; const del=M().buttons.indexOf('✕'); await act({menu:'press,✕'}); await press('Delete it'); ok(del>0&&M().saves.length===n-1&&M().page==='load','one is deleted, after a question');
  await press('Back'); await press('Continue'); ok(!M().on&&!M().title,'Continue: she can go');
  fs.writeFileSync(path.join(user(),'saves','1-1-hand.sav'),'nonsense, this is no saved game at all'); await act({menu:'open'},700); await press('Load game'); ok(M().on&&M().page==='load','a broken file does no harm'); await act({menu:'shut'});

  const bad=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0|resources still in use at exit/i.test(l)); ok(bad.length===0,'no errors in the log '+bad.slice(0,5).join(' | ').slice(0,700));
  end=true; g.kill(); fs.rmSync(home,{recursive:true,force:true}); process.exit(0);
})();
