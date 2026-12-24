// 🔊 What is heard: floors, rooms, doors, a fight, the page of the menu. OWNSND=<folder>: with those of the user's. REC=<folder>: what really comes out is written down there, to be measured.
const http=require('http'), fs=require('fs'), os=require('os'), path=require('path'), {spawn}=require('child_process');
const {ok,ROOT,GODOT}=require('./oneboot.js');
(async()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'gsound-')); let g=null, out='';
  const user=()=>{ const r=[]; const go=(d)=>{ for(const f of fs.readdirSync(d,{withFileTypes:true})){ if(f.isDirectory()){ if(f.name==='app_userdata') r.push(...fs.readdirSync(path.join(d,f.name)).map(x=>path.join(d,f.name,x))); else go(path.join(d,f.name)); } } }; go(home); return r[0]; };
  const start=async(...a)=>{ g=spawn(GODOT,['--headless','--path',ROOT+'/godot','--','--test',...(process.env.OWNSND?['--sounds='+process.env.OWNSND]:[]),...a],{stdio:['ignore','pipe','pipe'],env:{...process.env,XDG_DATA_HOME:home}}); g.gone=new Promise(r=>g.on('exit',r)); g.stdout.on('data',d=>out+=d); g.stderr.on('data',d=>out+=d); await W(2500); };
  const W=(ms)=>new Promise(r=>setTimeout(r,ms));
  let busy=false, text='The rain had stopped an hour ago and the street was empty.\n', on=false, story='s-one', hero='Selka', dbg=null, last={}, asks=[], turns=[], answers=[], seq=0, slow=0;
  const root=()=>story;
  const say=(e)=>({hello:{ok:true,v:'1.13.0',root:root(),ai:true},mark:{ok:true,root:root()},judge:{ok:true,trust:0,heart:0,why:''},secret:{ok:true,steps:4,likes:3},step:{ok:true,text:'x'},bond:{ok:true},known:{ok:true}})[e.what]||{err:'?'};
  const post=()=>new Promise(res=>{ const o={v:1,seq:++seq,native:true,ready:true,heroName:hero,storyId:story,story:{len:text.length,settled:true,tail:text.slice(-6000)},busy}; if(dbg){ o.dbg=dbg; dbg=null; } if(answers.length) o.answers=answers.slice(); const data=JSON.stringify(o), t0=Date.now();
    const r=http.request({host:'127.0.0.1',port:47811,path:'/sync',method:'POST',headers:{'Content-Type':'application/json','X-NAI-Bridge':'1','Content-Length':Buffer.byteLength(data)}},x=>{ let t=''; x.on('data',c=>t+=c); x.on('error',()=>res()); x.on('end',()=>{ try{ last=JSON.parse(t); slow=Math.max(slow,Date.now()-t0); for(const id of last.got||[]) answers=answers.filter(a=>a.id!==id); for(const e of last.events||[]){ if(e.t==='turn'){ turns.push(e); busy=true; setTimeout(()=>{ busy=false; text+='And so it went, passage '+turns.length+' of that night, with the lanterns swaying over the wet street and somebody closing a shutter far away.\n'; },1500); } if(e.t==='ask'){ asks.push(e); answers.push({id:e.id,data:say(e)}); } } }catch(e){} res(); }); }); r.on('error',()=>res()); r.setTimeout(3000,()=>r.destroy()); r.end(data); });
  let end=false; (async()=>{ while(!end){ if(on) await post(); await W(110); } })();
  const D=()=>last.dbg||{}, M=()=>D().menu||{buttons:[],saves:[]}, Y=()=>D().day||{}, K=()=>D().work||{}, B=()=>D().bonds||{e:{}}, P=()=>D().known||{};
  const until=async(f,ms=9000)=>{ const t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await W(80); } return false; };
  const act=async(d,ms=450)=>{ dbg=d; await until(()=>dbg===null,4000); await W(ms); };
  const press=(b)=>act({menu:'press,'+b}), now=()=>[Y().day,Y().phase,K().money,K().job,P().n].join('/');
  const mine=(k)=>M().saves.filter(s=>s.mine&&(!k||s.kind===k)), cfg=(f)=>path.join(user(),f);

  await start(); on=true; await until(()=>B().sid==='s-one',15000); await W(600); const S=()=>D().sound||{}, C=(k)=>(D().snd||{})[k]||0, F=()=>D().fight||{};
  console.log('— what there is');
  ok(S().sets&&S().sets.every(n=>/^voice_|^music_/.test(n)),'every sound of the list is there, but for the ones that can only be his own ('+(S().sets||[]).join(', ')+')');
  console.log('— the floors');
  { const at=[['asphalt',75,60],['pave',70.8,60],['roof',65,22,10.9],['wood',83.2,64.7,10.8],['earth',99,104.5],['pave',51,99.5,2.1]], bad=[]; for(const [w,...p] of at){ await act({zone:'street',goto:p},700); dbg={to:[p[0]+.9,p[1]]}; await W(900); if(S().floor!==w) bad.push([w,S().floor,D().x,D().y,D().z]); } ok(!bad.length,'road, pavement, a flat roof, the wooden platform, the sand of the park, the steps of the shrine '+JSON.stringify(bad)); }
  { const at=[['home','wood',4,4],['mart','tile',9,3.4],['bar','wood',7,4],['laundry','tile',5,5],['ramen','roof',5,4.6],['arcade','soft',7.6,4],['karaoke','soft',6,6],['sento','tile',6.5,5.4],['clinic','tile',4.5,5],['koban','tile',3,4]], bad=[], srcs={}; for(const [z,w,x,zz] of at){ await act({zone:z,goto:[x,zz]},500); dbg={to:[x+300+60*['home','mart','bar','laundry','ramen','arcade','karaoke','sento','clinic','koban'].indexOf(z)+.8,zz+420]}; await W(2200); srcs[z]=S().src; if(S().floor!==w||!S().bed||!S().src.length||!(S().wet>0)) bad.push([z,S()]); await act({zone:'street'},200); }
    ok(!bad.length,'each of the ten rooms has its floor, its bed, its echo and things that sound: '+Object.entries(srcs).map(([k,v])=>k+' '+[...new Set(v)].map(q=>q.replace('src_','')).join('+')).join(', ')+' '+JSON.stringify(bad)); }
  await act({zone:'sento',goto:[6.5,8.6]},400); dbg={to:[720+6.5+.9,428.6]}; await W(900); ok(S().floor==='wood','the changing rooms of the bathhouse are of wood'); await act({zone:'street',goto:[75,60]},2500); ok(S().wet===0&&!S().bed,'out again: no echo, no bed of a room');
  console.log('— doors, places, others');
  { const c=C('door_auto'),h=C('chime'); await act({zone:'mart',goto:[5.0,1.45]},700); ok(C('door_auto')===c+1&&C('chime')===h+1,'the door of the mart and its chime'); const f=C('fridge_open'); await act({act:1},500); ok(C('fridge_open')===f+1,'E at the fridges: a fridge'); await act({zone:'street'},300); }
  console.log('— a fight');
  await act({day:{phase:'night',calls:3}}); await act({rescue:{kind:'threatened',lot:'sushi'},fight:{still:false,luck:1}},900); { const q=F().foes[0]; await act({goto:[q.x+(q.x<75?-1:1),q.z,q.y+0.1]},300); } await until(()=>F().on,5000); const c0={...D().snd}; await W(9000); const up=(k)=>C(k)-(c0[k]||0);
  ok(up('warn_white')+up('warn_red')>0&&up('hit_punch')+up('hit_kick')>0&&S().duck<0.6,'he comes: a warning, a blow, and the street gives way ('+['warn_white','warn_red','hit_punch','hit_kick','hit_swing','man_effort'].map(k=>k+' '+up(k)).join(', ')+', '+S().duck+')'); ok(up('her1_hurt')===0&&!Object.keys(D().snd).some(k=>/^her/.test(k)),'she has no voice until one is chosen');
  await act({sound:{voice:2}}); if(F().on){ await act({fight:{win:'down'}},1200); ok(up('hit_fall')>0&&up('man_out')>0,'beaten: he falls, and is heard'); }
  await act({rescue:'gone'},300); await act({goto:[75,60,9.5]},2600); ok(C('her2_hurt')>0&&C('land_hard')>0,'a bad fall with voice 2: it is heard');
  console.log('— the page');
  await act({menu:'open'},700); await press('Sound'); await until(()=>M().page==='sound'); ok(M().page==='sound','the page of the menu'); await act({menu:'level,Footsteps=0.3'}); ok(S().levels.Steps===0.3,'a slider sets its kind'); await act({menu:'play,hit_punch'}); ok(C('test:hit_punch')===1,'▶ plays one'); await act({menu:'no,hit_punch'}); ok(S().bad.length===1&&/^hit_punch\|hit_punch1$/.test(S().bad[0]),'"Not good": it is out ('+S().bad+')'); await act({menu:'no,hit_punch'}); ok(S().bad.length===0,'pressed again: back in'); await act({menu:'press,Voice 3'}); ok(S().voice===3,'a voice is chosen'); await act({menu:'esc'}); await act({menu:'esc'}); ok(!M().on,'Esc, Esc: back in the street');
  console.log('— what really comes out');
  if(process.env.REC){ const R=async(n,s,f)=>{ dbg={rec:[process.env.REC+'/'+n+'.wav',s]}; await f(); await W(s*1000+600); };
    await act({menu:'shut'}); await act({day:{phase:'afternoon'},goto:[75,95],sound:{voice:1}},2500); await R('rua_dia',5,async()=>{ await W(2500); dbg={to:[75,75]}; });
    await act({day:{phase:'night',calls:0},goto:[75,95]},3500); await R('rua_noite',5,async()=>{});
    for(const [z,x,y] of [['mart',9,3.4],['bar',7,4],['laundry',3,6],['ramen',4,3.6],['arcade',7.6,4],['karaoke',3,4],['sento',6.5,5],['clinic',3,3],['home',4,4],['koban',3,4]]){ await act({zone:z,goto:[x,y]},3500); await R(z,4,async()=>{}); await act({zone:'street'},200); }
    await act({day:{phase:'night',calls:3}}); await act({goto:[75,60]},400); await act({rescue:{kind:'threatened',lot:'grill'},fight:{still:false,luck:1}},900); { const q=F().foes[0]; await act({goto:[q.x+(q.x<75?1:-1),q.z,q.y+0.1]},200); } await R('luta',9,async()=>{}); if(F().on) await R('nocaute',3,async()=>{ await W(300); dbg={fight:{win:'down'}}; }); }

  const bad=out.split('\n').filter(l=>/SCRIPT ERROR|ERROR:/.test(l)&&!/ALSA|audio|status < 0/i.test(l)); ok(bad.length===0,'no errors in the log '+bad.slice(0,5).join(' | ').slice(0,700));
  end=true; g.kill(); fs.rmSync(home,{recursive:true,force:true}); process.exit(0);
})();
