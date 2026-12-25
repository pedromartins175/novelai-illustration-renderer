// ⏱ One thing at a time: nothing is sent while the story writes, nor for 5 s after. The page is played by this script (no browser).
const http=require('http'), fs=require('fs'), os=require('os'), path=require('path'), {spawn}=require('child_process');
const {ok,ROOT,GODOT}=require('./oneboot.js');
(async()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'gpace-')); let g=null, out='';
  const user=()=>{ const r=[]; const go=(d)=>{ for(const f of fs.readdirSync(d,{withFileTypes:true})){ if(f.isDirectory()){ if(f.name==='app_userdata') r.push(...fs.readdirSync(path.join(d,f.name)).map(x=>path.join(d,f.name,x))); else go(path.join(d,f.name)); } } }; go(home); return r[0]; };
  const start=async(...a)=>{ g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test',...a],{stdio:['ignore','pipe','pipe'],env:{...process.env,XDG_DATA_HOME:home}}); g.gone=new Promise(r=>g.on('exit',r)); g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d); await W(2500); };
  const W=(ms)=>new Promise(r=>setTimeout(r,ms));
  let busy=false, text='The rain had stopped an hour ago and the street was empty.\n', on=false, story='s-one', hero='Selka', dbg=null, last={}, asks=[], turns=[], answers=[], seq=0, slow=0;
  const root=()=>story;
  const say=(e)=>({hello:{ok:true,v:'1.14.0',root:root(),ai:true},mark:{ok:true,root:root()},judge:{ok:true,trust:0,heart:0,why:''},secret:{ok:true,steps:4,likes:3},step:{ok:true,text:'x'},bond:{ok:true},known:{ok:true},decide:{ok:true,yes:yes,why:'they were only paid to frighten him'}})[e.what]||{err:'?'};
  const post=()=>new Promise(res=>{ const o={v:1,seq:++seq,native:true,ready:true,heroName:hero,storyId:story,story:{len:text.length,settled:true,tail:text.slice(-6000)},busy}; if(dbg){ o.dbg=dbg; dbg=null; } if(answers.length) o.answers=answers.slice(); const data=JSON.stringify(o), t0=Date.now();
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},x=>{ let t=''; x.on('data',c=>t+=c); x.on('error',()=>res()); x.on('end',()=>{ try{ last=JSON.parse(t); slow=Math.max(slow,Date.now()-t0); for(const id of last.got||[]) answers=answers.filter(a=>a.id!==id); for(const e of last.events||[]){ if(e.t==='turn'){ turns.push(e); busy=true; setTimeout(()=>{ busy=false; text+='And so it went, passage '+turns.length+' of that night, with the lanterns swaying over the wet street and somebody closing a shutter far away.\n'; },1500); } if(e.t==='ask'){ asks.push(e); answers.push({id:e.id,data:say(e)}); } } }catch(e){} res(); }); }); r.on('error',()=>res()); r.setTimeout(3000,()=>r.destroy()); r.end(data); });
  let end=false; (async()=>{ while(!end){ if(on) await post(); await W(110); } })();
  const D=()=>last.dbg||{}, M=()=>D().menu||{buttons:[],saves:[]}, Y=()=>D().day||{}, K=()=>D().work||{}, B=()=>D().bonds||{e:{}}, P=()=>D().known||{};
  const until=async(f,ms=9000)=>{ const t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await W(80); } return false; };
  const act=async(d,ms=450)=>{ dbg=d; await until(()=>dbg===null,4000); await W(ms); };
  const press=(b)=>act({menu:'press,'+b}), now=()=>[Y().day,Y().phase,K().money,K().job,P().n].join('/');
  const mine=(k)=>M().saves.filter(s=>s.mine&&(!k||s.kind===k)), cfg=(f)=>path.join(user(),f);

  var yes=true;
  let writes=true; // (the story answers after a while)
  await start(); on=true; await until(()=>B().sid==='s-one',15000); await act({gap:5}); await until(()=>!D().busy,9000); turns=[];
  const mark=()=>turns.length, bar=[72.0,31.5];
  console.log('— E, again and again');
  await act({goto:bar},900); for(let i=0;i<5;i++) await act({act:1},120); ok(turns.length===1&&/Talk to Marcus/.test(turns[0].text)&&/still being written|A moment/.test(D().flash),'five times E: one turn ('+D().flash+')');
  await until(()=>!D().wait); const t0=Date.now(); for(let i=0;i<6;i++) await act({act:1},120); ok(turns.length===1&&/A moment – \d s, then E again/.test(D().flash),'the answer is there, E six times more: still nothing ('+D().flash+')');
  await until(()=>!D().busy,9000); const dt=Date.now()-t0; ok(dt>3500&&dt<6500,'free again after some 5 s ('+dt+' ms)'); await act({act:1},400); ok(turns.length===2&&/go on talking/.test(turns[1].event),'then E goes on with the talk');
  console.log('— a typed line');
  await act({typed:'ask him about the lanterns'},500); ok(turns.length===2&&D().line==='ask him about the lanterns'&&/then Enter again/.test(D().flash),'typed too soon: not sent, the line stays'); await until(()=>!D().busy,12000); await act({typed:'ask him about the lanterns'},500); ok(turns.length===3&&D().line==='','later it goes');
  console.log('— a thing to do, and what costs nothing');
  await act({zone:'mart',goto:[9.0,3.0]},700); ok(turns.length===3&&D().busy,'going in while the story writes: that is always possible'); await act({zone:'street'},300);
  console.log('— going in');
  { await until(()=>!D().busy,12000); let n=turns.length; await act({zone:'street',goto:[78.8,33.1]},700); await act({act:1},1800); ok(String(last.where)==='mart'&&turns.length===n&&!D().busy,'through the door: nothing for the story ('+last.where+')');
    await act({goto:[3.4,4.3]},500); await act({act:1},700); let t=turns[turns.length-1]||{}; ok(turns.length===n+1&&/just come into Mimasu Mart/.test(t.about)&&/inside Mimasu Mart/.test(t.event),'the first thing in there says where she is: '+t.event+' | '+t.about);
    await until(()=>!D().busy,12000); await act({act:1},700); t=turns[turns.length-1]; ok(turns.length===n+2&&!/just come into/.test(t.about),'…once');
    await until(()=>!D().busy,12000); await act({zone:'street',goto:bar},700); await act({act:1},700); t=turns[turns.length-1]; ok(turns.length===n+3&&/She has left Mimasu Mart/.test(t.about),'out again and someone spoken to: it hears that she has left');
    await until(()=>!D().busy,12000); await act({zone:'bar'},700); await act({typed:'ask for a job'},700); t=turns[turns.length-1]; ok(turns.length===n+4&&t.text==='ask for a job (in Blue Hour Bar)','a line of her own takes the place along: '+t.text);
    await until(()=>!D().busy,12000); await act({typed:'show him my hands'},700); t=turns[turns.length-1]; ok(t.text==='show him my hands','…the next one goes as it is'); await until(()=>!D().busy,12000); await act({zone:'street'},300); }
  console.log('— the roofs');
  await until(()=>!D().busy,12000); let n=mark(); await act({goto:[65.1,22,10.9]},2500); ok(D().roof==='ramen'&&turns.length===n,'on a roof for the first time: nothing for the story'); await act({goto:[75,60,9.5]},4500); ok(D().landed==='bad'&&turns.length===n,'a bad fall: nothing for the story');
  console.log('— at work');
  await act({work:{job:'mart'},day:{phase:'morning',day:2}},700); await act({zone:'mart',goto:[9.0,7.6]},900); await act({act:1},900); await until(()=>!D().busy&&K().on,14000); n=mark(); await act({work:{rush:6}});
  let did=0, spam=0; { const t1=Date.now(); while(K().on&&Date.now()-t1<80000){ const c=((K().shift||{}).acts||[]).filter(x=>!x.no); if(!c.length){ await W(120); continue; } dbg={goto:[c[0].x,c[0].z]}; await W(330); for(let i=0;i<4;i++){ dbg={act:1}; await W(130); spam++; } did++; } }
  const talks=turns.slice(n).filter(t=>/Talk to/.test(t.text)); await until(()=>turns.slice(n).some(t=>!/Talk to/.test(t.text)),15000); ok(did>=8&&talks.length===0&&turns.slice(n).length===1,'a whole shift with E pressed four times each time ('+spam+'): the one turn at its end, no talk by accident ('+turns.slice(n).map(t=>t.text).join(' | ')+')');
  console.log('— what the game tells by itself waits');
  await act({zone:'street',goto:bar},500); await until(()=>!D().busy,12000); n=mark(); await act({act:1},300); await act({day:{phase:'night',calls:0}}); await act({day:{t:838}},500); await W(3500); const early=turns.length-n; await until(()=>turns.length===n+2,16000); ok(early===1&&turns.length===n+2&&/Stay up/.test(turns[n+1].text),'the night ends while a talk is being written: it is told after it ('+turns.slice(n).map(t=>t.text).join(' | ')+')');

  console.log('— speaking to men on a roof: the story says whether they listen');
  for(const y of [true,false]){ yes=y; await until(()=>!D().busy,16000); await act({goto:[75,40]},600); await act({day:{phase:'night',calls:9}},700); await act({fight:{gang:['common','heavy']}},300); await act({rescue:{kind:'threatened',lot:'tea'}},700); const F=()=>D().fight||{}, f=F().foes[0], a=F().area, cx=(a[0]+a[2])/2, cz=(a[1]+a[3])/2, l=Math.hypot(cx-f.x,cz-f.z);
    asks=[]; n=mark(); await act({goto:[f.x+(cx-f.x)/l*4.2,f.z+(cz-f.z)/l*4.2,f.y+0.1]},500); const saw=F().gang; await act({fight:{e:1}},300); const q=asks.find(e=>e.what==='decide')||{}; await until(()=>F().ended==='talked'||F().on,9000); await W(200);
    ok(/Speak to them/.test(saw.prompt)&&q&&q.kind==='stand'&&q.facts.length<=400&&/two men/.test(q.facts)&&q.name==='the two men on the roof'&&(y?F().ended==='talked'&&!F().on:F().on)&&/only paid to frighten him/.test(D().flash)&&turns.length===n,(y?'they go':'they do not')+' ('+JSON.stringify(q)+' → '+D().flash+')'); await act({rescue:'key'},300); await act({rescue:'key'},300); }

  const bad=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/i.test(l)); ok(bad.length===0,'no errors in the log '+bad.slice(0,5).join(' | ').slice(0,700));
  end=true; g.kill(); fs.rmSync(home,{recursive:true,force:true}); process.exit(0);
})();
