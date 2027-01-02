from playwright.sync_api import sync_playwright
import os
D=os.path.dirname(os.path.abspath(__file__))+'/../../' # 🏘 hundreds of villages and changes by hand; prints lost / unsound / overlap / rest, all to be 0
js='\n'.join(open(D+f).read() for f in ['interior/art.js','interior/plan.js','interior/model.js','village/village.js','village/styles.js','village/town.js'])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=b.new_page(viewport={'width':2700,'height':2100}); pg.on('console',lambda m:print(m.text) if 'los' in m.text or 'uns' in m.text or 'over' in m.text else 0); pg.on('pageerror',lambda e:print('ERR',e))
    pg.set_content('<body style="margin:0"><script>'+js+'</script>')
    print(pg.evaluate('''()=>{const K=[['a','Hokage Office','hall','l',40,8],['b','Ninja Academy','house','m',15,32],['c','Ichiraku Ramen','tavern','m',62,32],['d','Training Grounds','yard','m',6,52],['e','Konoha Hospital','house','m',79,55]].map(([id,n,k,s,x,y])=>({id,n,k,s,x,y,d:''}));
     const t=performance.now(),N=makeTown(K,'konoha'),t1=performance.now(),B=buildVillage(assembleTown(N,K)),t2=performance.now(),g=B.cv.getContext('2d');for(const t of B.things)if(t.K.flat)g.drawImage(t.cv,t.x,t.y);B.things.filter(t=>!t.K.flat).sort((a,b)=>a.base-b.base).forEach(t=>g.drawImage(t.cv,t.x,t.y));document.body.append(B.cv);
     // many towns, and changes
     const KN=['house','hall','smith','tavern','shop','market','yard','plaza','forest','water','farm','cave','camp','tower'],r=seeded(5),res={n:0,bad:0,lost:0,unsound:0,slow:0,overlap:0,rest:0,W:{}},mk=i=>({id:'t'+i,n:'Place '+i,k:KN[Math.floor(r()*14)],s:'smmll'[Math.floor(r()*5)],x:r()*85,y:r()*80,d:''});let id=0;
     const chk=(N,ts,w)=>{res.n++;if(ts.some(t=>!N.at[t.id])){res.lost++;console.log('lost',w)}if(!townSound(N)){res.unsound++;console.log('unsound',w)}const l=lots(N);for(const a of l)for(const b of l)if(a!==b&&a.x<b.x+b.w&&b.x<a.x+a.w&&a.y-a.d<b.y&&b.y-b.d<a.y){res.overlap++;console.log('overlap',w);return}};
     const TH=Object.keys(STY);for(let q=0;q<420;q++){const th=TH[q%TH.length];let ts=Array.from({length:1+Math.floor(r()*(q%5?14:24))},()=>mk(id++));const t0=performance.now();let M=makeTown(ts,'s'+q,th);res.slow=Math.max(res.slow,performance.now()-t0);res.W[M.w]=(res.W[M.w]||0)+1;chk(M,ts,th+' made '+q+' '+ts.length);for(let k=0;k<6;k++){const op=Math.floor(r()*5);const before=JSON.stringify(Object.fromEntries(Object.entries(M.at).map(([i,l])=>[i,[l.x-(M.shift||0),l.y]])));if(op<2)ts=[...ts,mk(id++)];else if(op===2&&ts.length>1)ts=ts.slice(1);else if(op===3){const i=Math.floor(r()*ts.length);ts=ts.map((t,j)=>j===i?{...t,s:'l'}:t)}else{const l=lots(M)[Math.floor(r()*lots(M).length)];moveLot(M,l,Math.floor(r()*M.w),10+Math.floor(r()*40))}
       M=syncTown(M,ts,'s'+q);chk(M,ts,th+' op'+op+' '+q+'.'+k);const a=JSON.stringify(M);if(JSON.stringify(syncTown(M,ts,'s'+q))!==a)res.rest++}}
     for(const th of TH)for(const p of plantList(th))if(p[0]!=='house'&&!DRAW[p[0]])console.log('lost picture',th,p[0]);for(const th of TH){const ts=KN.concat(KN).map((k,i)=>({...mk(id++),k,s:'smlx'[i%4]==='x'?'xl':'smlx'[i%4]}));const M=makeTown(ts,'all',th);try{bakeTown(buildVillage(assembleTown(M,ts)))}catch(e){console.log('lost drawing',th,e.message)}}
     return [Math.round(t1-t),Math.round(t2-t1),JSON.stringify(N).length,res]}'''))
    b.close()
