// Draws the signs of the town's shops (front sign and the tall one on the corner), one look each: node signs.js <out dir>
const fs=require('fs'),path=require('path'); let chromium; try{({chromium}=require('playwright'))}catch(e){({chromium}=require(process.env.PW||'playwright-core'))}
const OUT=process.argv[2]||'out', M=160; fs.mkdirSync(OUT,{recursive:true});
const O='#2b2142';                                                  // the line round everything
const P=(d,f,x='')=>`<path d="${d}" fill="${f}" stroke="${O}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
const C=(x,y,r,f,s=5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${O}" stroke-width="${s}"/>`;
const E=(x,y,a,b,f,s=5)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${O}" stroke-width="${s}"/>`;
const R=(x,y,w,h,r,f,s=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${O}" stroke-width="${s}"/>`;
const L=(d,c=O,w=5)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const I={ // simple drawings, 100 × 100
 ramen:()=>L('M36 24q-6-7 0-14M50 22q-6-7 0-14M64 24q-6-7 0-14','#fff',5)+L('M58 40L92 16M64 44L97 24','#e8b36a',5)+E(50,46,38,11,'#ffdf9a')+L('M26 45q8-6 14 0t14 0 14 0','#d99a3e',4)+C(66,43,7,'#fff',4)+P('M10 47h80q-2 34-26 41v5H36v-5Q12 81 10 47z','#e2483d')+L('M18 60h64','#fff',5),
 bar:()=>P('M22 34h42v50q0 6-6 6H28q-6 0-6-6z','#ffc540')+L('M34 50v28M46 50v28','#fff3c9',5)+P('M64 44h12q8 0 8 8v14q0 8-8 8H64V66h9V52h-9z','#fff')+P('M18 38q-6-12 6-15 4-11 16-7 12-7 18 4 14 0 10 14-4 8-12 3-5 8-13 1-8 7-13 0-8 6-12 0z','#fff'),
 books:()=>P('M50 28Q34 14 8 20v56q26-6 42 8 16-14 42-8V20Q66 14 50 28z','#fff')+L('M50 28v56')+L('M18 34q12-2 22 4M18 48q12-2 22 4M82 34q-12-2-22 4M82 48q-12-2-22 4','#7fa8c9',5)+P('M64 18v24l7-6 7 6V16z','#e2585c'),
 laundry:()=>R(16,10,68,80,9,'#fff')+R(16,10,68,17,9,'#4f9fe0')+C(28,19,4,'#ffd84a',3)+L('M56 19h18','#fff',5)+C(50,58,24,'#bfe6ff')+`<path d="M29 62q10-9 21 0t21 0q-3 17-21 18-18-1-21-18z" fill="#4f9fe0"/>`+C(50,58,24,'none')+C(42,50,5,'#fff',3)+C(58,46,3.5,'#fff',3),
 tailor:()=>L('M34 62L74 10M66 62L26 10','#c9d3e4',11)+L('M34 62L74 10M66 62L26 10')+C(28,74,13,'none',9)+C(72,74,13,'none',9)+`<circle cx="28" cy="74" r="13" fill="none" stroke="#e2585c" stroke-width="4"/><circle cx="72" cy="74" r="13" fill="none" stroke="#e2585c" stroke-width="4"/>`+C(50,42,4,'#fff',4),
 cafe:()=>L('M36 24q-7-8 0-16M52 24q-7-8 0-16','#fff',6)+E(46,88,38,6,'#f3d9a8')+P('M70 42h8q14 0 14 13t-16 14h-8z','#fff')+P('M12 34h62v24q0 26-24 26H36Q12 84 12 58z','#fff')+P('M43 72Q24 58 32 49q7-5 11 3 4-8 11-3 8 9-11 23z','#c0764a'),
 karaoke:()=>`<g transform="rotate(38 50 50)">`+P('M41 42h18l-4 48H45z','#5a4a8c')+C(50,26,20,'#ffe07a')+L('M32 26h36M50 7v38M37 13q13 10 26 0M37 39q13-10 26 0',O,3)+R(37,41,26,9,4,'#ff7ab8')+'</g>'+L('M14 74V54l14-4v20','#fff',6)+C(9,75,5,'#fff',3)+C(23,71,5,'#fff',3),
 pharmacy:()=>`<g transform="rotate(-38 50 50)">`+P('M50 30h22a20 20 0 0 1 0 40H50z','#fff')+P('M50 30H28a20 20 0 0 0 0 40h22z','#3dbf7a')+L('M26 40h16','#c9f5dc',5)+'</g>'+P('M74 8h10v9h9v10h-9v9H74v-9h-9V17h9z','#ff6b6b'),
 grill:()=>P('M50 6q6 18 20 30 14 14 8 34-6 22-28 22T22 70q-5-17 9-32 2 9 9 10Q36 26 50 6z','#ff6a2e')+P('M51 44q3 11 11 18 8 9 2 19-5 8-14 8t-14-8q-6-11 6-20 1 5 5 6-2-12 4-23z','#ffd84a'),
 flats:()=>P('M14 40h30v50H14z','#8fd0c0')+P('M38 12h46v78H38z','#fff3dc')+[0,1,2].map(r=>[0,1].map(c=>R(46+c*18,22+r*18,11,10,1,(r+c)%2?'#ffcf4a':'#7fb4e0',3)).join('')).join('')+R(55,74,12,16,1,'#c0764a',4)+R(20,48,9,9,1,'#ffcf4a',3)+R(20,64,9,9,1,'#fff',3),
 records:()=>C(50,50,42,'#33304f')+L('M50 18a32 32 0 0 1 32 32M50 82a32 32 0 0 1-32-32','#8a86b8',4)+L('M50 27a23 23 0 0 1 23 23M50 73a23 23 0 0 1-23-23','#8a86b8',3)+C(50,50,15,'#3ddc9a')+C(50,50,4,'#fff',4),
 mart:()=>P('M50 10q9 0 16 11l20 38q8 27-16 27H30Q6 86 14 59l20-38q7-11 16-11z','#fff')+P('M36 60h28v26H36z','#35503f')+C(38,42,3.5,O,0)+C(62,42,3.5,O,0)+L('M44 48q6 6 12 0')+C(30,49,4,'#ffb3b3',0)+C(70,49,4,'#ffb3b3',0),
 sushi:()=>P('M12 62q0-14 14-14h48q14 0 14 14v10q0 12-12 12H24q-12 0-12-12z','#fff')+P('M6 50Q10 24 46 22q42-2 48 26-6 10-22 7-20-5-40 4Q10 66 6 50z','#ff8f5e')+L('M28 34l-5 17M46 28l-4 22M64 28l-1 20M80 34l1 16','#fff1e2',5)+L('M24 70h2M38 74h2M54 72h2M70 75h2','#c9cfe0',4),
 arcade:()=>P('M28 30h44q20 0 23 34 1 21-12 21-8 0-15-17H32q-7 17-15 17Q4 85 5 64q3-34 23-34z','#7a6bff')+P('M27 38h8v7h7v8h-7v7h-8v-7h-7v-8h7z','#fff','stroke-width="4"')+C(66,56,5.5,'#ffd84a',4)+C(77,46,5.5,'#ff6b8f',4)+L('M50 30V16q0-6 8-6')+L('M46 42h8','#fff',5),
 home:()=>P('M20 48h60v40H20z','#fff3dc')+P('M50 10L94 50H6z','#4f7fc0')+P('M43 62h14v26H43z','#c0764a')+R(26,56,11,11,1,'#ffcf4a',4)+R(63,56,11,11,1,'#ffcf4a',4),
 bakery:()=>P('M14 44q-8-24 18-27h36q26 3 18 27l-4 5v36q0 4-4 4H22q-4 0-4-4V49z','#e8a65c')+P('M24 44q-5-15 11-17h30q16 2 11 17l-3 4v30H27V48z','#ffe7b8','stroke-width="4"')+C(41,54,3.5,O,0)+C(59,54,3.5,O,0)+L('M45 62q5 5 10 0')+C(35,62,4,'#ff9f9f',0)+C(65,62,4,'#ff9f9f',0),
 tea:()=>L('M38 22q-7-8 0-15M54 22q-7-8 0-15','#fff',6)+P('M16 32h60l-6 46q-1 10-11 10H33q-10 0-11-10z','#5f9e6a')+E(46,33,30,7,'#cfe88a')+L('M23 52h46','#e9f5c9',6)+P('M62 66q4-24 32-22-2 26-32 22z','#a6d65a')+L('M64 66q12-6 22-16',O,3),
 camera:()=>P('M32 26l6-12h24l6 12z','#5a6480')+R(8,26,84,56,10,'#ffb32b')+R(8,42,84,24,0,'#fff',0)+R(8,26,84,56,10,'none')+C(50,54,21,'#5a6480')+C(50,54,12,'#8fd8ff')+C(46,49,4,'#fff',0)+C(80,35,4,'#fff',3),
 sento:()=>L('M32 46q-9-10 0-19t0-19M50 46q-9-10 0-19t0-19M68 46q-9-10 0-19t0-19','#fff',12)+L('M32 46q-9-10 0-19t0-19M50 46q-9-10 0-19t0-19M68 46q-9-10 0-19t0-19','#ff6a5e',6)+P('M8 54q42 22 84 0-2 34-42 34T8 54z','#5fb8e8')+L('M22 70q14 7 28 0t28-1','#d9f3ff',4),
 clinic:()=>P('M50 90Q2 58 12 30q9-20 28-12 7 3 10 10 3-7 10-10 19-8 28 12 10 28-38 60z','#ff7a8a')+P('M43 32h14v12h12v14H57v12H43V58H31V44h12z','#fff','stroke-width="4"'),
 koban:()=>P('M50 6l11 13 17-3 2 17 15 9-9 15 5 16-17 4-6 16-18-6-18 6-6-16-17-4 5-16-9-15 15-9 2-17 17 3z','#ffcf3a','transform="translate(0 2)"')+C(50,50,21,'#3f6fc4')+P('M50 35l4.5 10 11 1-8 7.5 2.5 11-10-6-10 6 2.5-11-8-7.5 11-1z','#fff','stroke-width="3"'),
 station:()=>P('M20 24Q22 8 50 8t30 16v44q0 10-10 10H30q-10 0-10-10z','#4fb0e8')+R(29,24,42,22,4,'#eafaff')+L('M50 24v22',O,4)+C(33,62,5,'#ffe07a',4)+C(67,62,5,'#ffe07a',4)+L('M43 63h14','#fff',5)+L('M34 80L24 94M66 80l10 14M28 90h44',O,5)};
// id: words (one or two lines) · font · the widest it may be (m) · board, border, letters, line round them · shape · colour behind the drawing · the word on the corner
const F={po:'mochiy-pop-one',re:'reggae-one',de:'dela-gothic-one',br:'potta-one',ha:'yusei-magic',co:'bangers',li:'lilita-one',px:'press-start-2p'};
const S={
 ramen:[['KUMO','RAMEN'],'br',4.0,'#d8402f','#ffd36a','#fff6df','#6e1420','plank','#ffcf5a','KUMO'],
 bar:[['Blue Hour Bar'],'re',6.6,'#22306e','#8fb4ff','#ffe6a0','#101638','pill','#5f7fe0',''],
 books:[['Tanuki Books'],'ha',5.8,'#2f7a55','#f3e2b4','#fff7dc','#163d2b','plank','#f0b65a','TANUKI'],
 laundry:[['AWA COIN','LAUNDRY'],'li',6.6,'#eef8ff','#4f9fe0','#2f7fd0','#ffffff','cloud','#8fdcf5','AWA'],
 tailor:[['Hoshi','Tailor'],'ha',3.0,'#8a5a3a','#f3d49a','#fff1d2','#3d2214','ticket','#f3d49a','HOSHI'],
 cafe:[['Sora Cafe'],'po',6.0,'#f6c84a','#ffffff','#6b3f24','#fff6dc','cloud','#7ec8f0','SORA'],
 karaoke:[['NIJI KARAOKE'],'co',8.0,'#5a2fa8','#ff7ad0','#ffef6a','#2a1060','burst','#ff7ad0','NIJI'],
 pharmacy:[['Fuji','Pharmacy'],'li',5.6,'#f3fff7','#36b374','#23935c','#ffffff','pill','#c9f2da','FUJI'],
 grill:[['TAKA','GRILL'],'de',3.45,'#33202a','#ff8a3a','#ffb23e','#1a0d14','ticket','#ffe08a','TAKA'],
 flats_w:[['Aoba Heights'],'po',5.2,'#3f8f86','#c9f0e4','#f4fffb','#1d4a48','plate','#a6e4d4','AOBA'],
 records:[['MIDORI RECORDS'],'co',7.0,'#1f3f4a','#45f0a6','#eafff5','#0d8a5c','burst','#ffd84a','MIDORI'],
 mart:[['Mimasu Mart'],'li',8.4,'#2fae68','#ffffff','#ffffff','#12613a','pill','#ff9a4a','MIMASU'],
 sushi:[['NAMI','SUSHI'],'br',3.0,'#2a78b8','#d9f2ff','#ffffff','#123c66','plank','#aee4f7','NAMI'],
 arcade:[['PIXEL DEN'],'px',7.6,'#2a1a52','#ff4f9e','#6ff0ff','#d0247c','pixel','#ffd84a','PIXEL'],
 bakery:[['Momo Bakery'],'po',6.0,'#f7a8c4','#fff3f7','#ffffff','#a8416e','cloud','#fff0c4','MOMO'],
 tea:[['Yuki Tea House'],'ha',6.2,'#e6efc4','#5f9e5a','#3f6f3f','#fbffe8','plank','#8cc46a','YUKI'],
 camera:[['SUMI CAMERA'],'de',6.2,'#2f3648','#ffb32b','#ffffff','#141824','plate','#8fd8ff','SUMI'],
 flats_e:[['Kaze Mansion'],'po',5.4,'#6a5a96','#d9ccff','#fbf7ff','#332a56','plate','#c4b2f2','KAZE'],
 sento:[['Tsuru-no-Yu'],'br',6.6,'#27508a','#ffffff','#ffffff','#122a50','plank','#ffe9a8',''],
 clinic:[['Hinode Clinic'],'po',6.4,'#f7fffb','#48b88a','#2f8f6a','#ffffff','pill','#ffe0e4','HINODE'],
 koban:[['KOBAN'],'de',3.6,'#2f4f94','#ffffff','#ffffff','#14264f','plate','#cfe0ff',''],
 station:[['HOSHIKAWA STATION'],'de',9.6,'#1f4f7a','#8fe4ff','#ffffff','#0e2a46','plate','#ffe07a','']};
const board=(k,x,y,w,h)=>{ const r=(a)=>`M${x+a} ${y}H${x+w-a}Q${x+w} ${y} ${x+w} ${y+a}V${y+h-a}Q${x+w} ${y+h} ${x+w-a} ${y+h}H${x+a}Q${x} ${y+h} ${x} ${y+h-a}V${y+a}Q${x} ${y} ${x+a} ${y}z`;
 if(k==='pill') return r(Math.min(w,h)/2); if(k==='plate') return r(22);
 if(k==='plank'){ const q=[`M${x+4} ${y+10}`]; const n=6; for(let i=1;i<=n;i++) q.push(`L${x+w*i/n-(i===n?4:0)} ${y+(i%2?0:10)}`); q.push(`L${x+w+(0)} ${y+h*.5}L${x+w-6} ${y+h-6}`); for(let i=n-1;i>=0;i--) q.push(`L${x+w*i/n+(i?0:6)} ${y+h-(i%2?0:9)}`); return q.join('')+`L${x} ${y+h*.45}z`; }
 if(k==='ticket'){ const a=24; return `M${x+a} ${y}H${x+w-a}Q${x+w-a} ${y+a} ${x+w} ${y+a}V${y+h-a}Q${x+w-a} ${y+h-a} ${x+w-a} ${y+h}H${x+a}Q${x+a} ${y+h-a} ${x} ${y+h-a}V${y+a}Q${x+a} ${y+a} ${x+a} ${y}z`; }
 if(k==='pixel'){ const s=14; return `M${x+2*s} ${y}H${x+w-2*s}v${s}h${s}v${s}h${s}V${y+h-2*s}h${-s}v${s}h${-s}v${s}H${x+2*s}v${-s}h${-s}v${-s}h${-s}V${y+2*s}h${s}v${-s}h${s}z`; }
 const wave=(bulge,step)=>{ const nx=Math.max(1,Math.round((w-40)/step)), ny=Math.max(1,Math.round((h-40)/step)), b=bulge; let d=`M${x+20} ${y+20}`; const sx=(w-40)/nx, sy=(h-40)/ny;
  for(let i=0;i<nx;i++) d+=k==='cloud'?`a${sx/2} ${Math.min(b,sx/2)} 0 0 1 ${sx} 0`:`l${sx/2} ${-b}l${sx/2} ${b}`; for(let i=0;i<ny;i++) d+=k==='cloud'?`a${Math.min(b,sy/2)} ${sy/2} 0 0 1 0 ${sy}`:`l${b} ${sy/2}l${-b} ${sy/2}`;
  for(let i=0;i<nx;i++) d+=k==='cloud'?`a${sx/2} ${Math.min(b,sx/2)} 0 0 1 ${-sx} 0`:`l${-sx/2} ${b}l${-sx/2} ${-b}`; for(let i=0;i<ny;i++) d+=k==='cloud'?`a${Math.min(b,sy/2)} ${sy/2} 0 0 1 0 ${-sy}`:`l${-b} ${-sy/2}l${b} ${-sy/2}`; return d+'z'; };
 return k==='cloud'?wave(19,74):wave(17,46); };
(async()=>{
 const css=Object.values(F).map(f=>`@font-face{font-family:"${f}";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname,`node_modules/@fontsource/${f}/files/${f}-latin-400-normal.woff2`)).toString('base64')})}`).join('');
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}); const pg=await b.newPage();
 await pg.setContent(`<style>${css}*{margin:0}svg{display:block;position:absolute;left:0;top:0}body{background:transparent}</style>`+Object.values(F).map(f=>`<i style="font-family:'${f}';position:absolute;opacity:0">Aa</i>`).join('')+'<div id=r></div>'); await pg.evaluate(()=>document.fonts.ready);
 const shot=async(name,W,H,html)=>{ await pg.setViewportSize({width:Math.ceil(W),height:Math.ceil(H)}); await pg.evaluate(h=>{document.getElementById('r').innerHTML=h},html); await pg.screenshot({path:path.join(OUT,name+'.png'),omitBackground:true}); };
 const size=(t,f)=>pg.evaluate(([t,f])=>{ const c=document.createElement('canvas').getContext('2d'); c.font=`100px "${f}"`; const m=c.measureText(t); return [m.width,m.actualBoundingBoxAscent,m.actualBoundingBoxDescent]; },[t,f]);
 for(const [id,[lines,fk,maxw,bg,bd,fg,ol,shape,ib,corner]] of Object.entries(S)){
  const f=F[fk], ic=I[id.startsWith('flats')?'flats':id](), H=1.62*M, by=.2*M, bh=1.22*M, bad=1.5*M, two=lines.length>1, ls=fk==='co'?3:0;
  const m=[]; for(const l of lines) m.push(await size(l,f)); const cap=Math.max(...m.map(x=>x[1])); const wid=Math.max(...m.map((x,i)=>x[0]+ls*lines[i].length));
  let fs_=two?bh*.36/cap*100:bh*.52/cap*100; const room=maxw*M-bad-.42*M; fs_=Math.min(fs_,room/wid*100); const tw=wid*fs_/100, W=Math.min(maxw*M, bad*.5+bad*.5+tw+.42*M+12);
  const bx=bad*.42, bw=W-bx-12, tx=bad+ (W-bad-.22*M)/2, d=board(shape,bx,by,bw,bh), ch=cap*fs_/100, cy=by+bh/2, gap=ch*.32, sw=Math.max(9,fs_*.17);
  const base=two?[cy-gap/2,cy+gap/2+ch]:[cy+ch/2];
  const txt=(s)=>lines.map((l,i)=>`<text x="${tx}" y="${base[i]}" text-anchor="middle" font-family="${f}" font-size="${fs_}" letter-spacing="${ls}" ${s}>${l}</text>`).join('');
  await shot(id,W,H,`<svg width="${W}" height="${H}">
   <path d="${d}" fill="${O}" stroke="${O}" stroke-width="22" stroke-linejoin="round"/><path d="${d}" fill="${bg}" stroke="${bd}" stroke-width="11" stroke-linejoin="round"/>
   <clipPath id="c"><path d="${d}"/></clipPath><g clip-path="url(#c)" opacity=".16"><path d="M${bx-20} ${by+bh*.62}Q${bx+bw/2} ${by+bh*.5} ${W+20} ${by+bh*.66}V${H}H0z" fill="#1a1036"/><path d="M${W-.5*M} ${by-10}h${.16*M}l${-.5*M} ${bh+20}h${-.16*M}zM${W-.24*M} ${by-10}h${.06*M}l${-.5*M} ${bh+20}h${-.06*M}z" fill="#fff"/></g>
   ${txt(`fill="${O}" stroke="${O}" stroke-width="${sw}" stroke-linejoin="round" transform="translate(0 ${Math.max(4,fs_*.06)})"`)}${txt(`fill="${ol}" stroke="${ol}" stroke-width="${sw}" stroke-linejoin="round"`)}${txt(`fill="${fg}"`)}
   <circle cx="${bad*.5+4}" cy="${H/2}" r="${bad*.5-8}" fill="${ib}" stroke="${O}" stroke-width="8"/><circle cx="${bad*.5+4}" cy="${H/2}" r="${bad*.5-17}" fill="none" stroke="#fff" stroke-width="7"/>
   <svg x="${bad*.5+4-bad*.31}" y="${H/2-bad*.31}" width="${bad*.62}" height="${bad*.62}" viewBox="0 0 100 100" overflow="visible">${ic}</svg></svg>`);
  if(!corner) continue;
  const w=1.2*M, cell=.70*M, h=1.32*M+corner.length*cell+.22*M; let g=''; const ms=[]; for(const c of corner) ms.push(await size(c,f)); const mw=Math.max(...ms.map(x=>x[0])), mh=Math.max(...ms.map(x=>x[1])), z=Math.min(cell*.72/mh,w*.56/mw)*100;
  for(const s of [`fill="${ol}" stroke="${ol}" stroke-width="${z*.17}" stroke-linejoin="round"`,`fill="${fg}"`]) [...corner].forEach((c,i)=>{ g+=`<text x="${w/2}" y="${1.32*M+(i+.5)*cell+mh*z/200}" text-anchor="middle" font-family="${f}" font-size="${z}" ${s}>${c}</text>`; });
  const d2=board(shape==='pill'||shape==='cloud'?'pill':(shape==='pixel'?'pixel':'plate'),w*.13,.62*M,w*.74,h-.62*M-12);
  await shot(id+'_v',w,h,`<svg width="${w}" height="${h}"><path d="${d2}" fill="${O}" stroke="${O}" stroke-width="20" stroke-linejoin="round"/><path d="${d2}" fill="${bg}" stroke="${bd}" stroke-width="9" stroke-linejoin="round"/>${g}
   <circle cx="${w/2}" cy="${w/2}" r="${w/2-6}" fill="${ib}" stroke="${O}" stroke-width="8"/><circle cx="${w/2}" cy="${w/2}" r="${w/2-15}" fill="none" stroke="#fff" stroke-width="6"/><svg x="${w*.2}" y="${w*.2}" width="${w*.6}" height="${w*.6}" viewBox="0 0 100 100" overflow="visible">${ic}</svg></svg>`);
 }
 const n=200; for(const k of Object.keys(I)) await shot('icon_'+k,n,n,`<svg width="${n}" height="${n}"><circle cx="100" cy="100" r="92" fill="#fff0c4" stroke="${O}" stroke-width="8"/><circle cx="100" cy="100" r="83" fill="none" stroke="#fff" stroke-width="7"/><svg x="38" y="38" width="124" height="124" viewBox="0 0 100 100" overflow="visible">${I[k]()}</svg></svg>`);
 await b.close();
})();
