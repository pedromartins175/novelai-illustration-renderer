// The suite with SEPARATE storages per script (as in NovelAI) and asynchronous messages.
const ts=require((process.env.NODE_GLOBAL||'/home/claude/.npm-global/lib/node_modules')+'/typescript'); const fs=require('fs');
const tr=(f)=>ts.transpileModule(fs.readFileSync(__dirname+'/../../'+f+'.novelai-script.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
const JS={il:tr('story-illustrator'),lw:tr('living-world'),st:tr('story-tools')};
const EXP={il:'applyCastEdit,castLine,status',lw:'bizClock,lwHandle',st:'chapterButton,updateSummary,showChapter,sumPoints'};
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const mk=(o)=>({get:async k=>o[k],getOrDefault:async(k,d)=>k in o&&o[k]!==undefined&&o[k]!==null?o[k]:d,set:async(k,v)=>{o[k]=v===undefined?v:JSON.parse(JSON.stringify(v))},setIfAbsent:async(k,v)=>{if(!(k in o)){o[k]=v;return true}return false},remove:async k=>{delete o[k]},list:async()=>Object.keys(o)});
const accounts={il:{},lw:{},st:{}}; // account storage per script (shared by all stories)
function openStory(o){ // a story with the scripts given in o.scripts
  const W={id:o.id,title:o.title||'T',doc:(o.doc||[]).slice(),mem:o.mem||'',an:'',entries:o.entries||[],cats:[],parts:{},asked:[],bus:[],hooks:{},stores:{},answer:o.answer||(()=>'ok'),gen:0};
  const deliver=(d)=>{ const m={data:JSON.parse(JSON.stringify(d))}; for(const [who,f] of W.bus) setTimeout(()=>{ try{ f(m); }catch(e){} }, 5); };
  W.f={};
  for(const k of o.scripts){
    const story=W.stores[k]=Object.assign({},(o.stores||{})[k]||{});
    const api={v1:{log:()=>{},storage:mk(accounts[k]),storyStorage:mk(story),script:{getAllowedOutput:async()=>2048},story:{id:async()=>W.id,title:{get:async()=>W.title,set:async(t)=>{W.title=t}}},
      memory:{get:async()=>W.mem,set:async(t)=>{W.mem=t}},an:{get:async()=>W.an,set:async(t)=>{W.an=t}},
      ui:{register:async()=>{},update:async()=>{},updateParts:async(p)=>{for(const x of p||[]){ W.parts[x.id]=x.text; }}},
      hooks:{register:(n,f)=>{(W.hooks[n]=W.hooks[n]||[]).push(f)}},
      lorebook:{entries:async()=>W.entries,categories:async()=>W.cats,createEntry:async(e)=>{W.entries.push(e)},createCategory:async(c)=>{W.cats.push(c);return 'c'+W.cats.length}},
      document:{scan:async()=>W.doc.map((t,i)=>({sectionId:'p'+i,section:{text:t}})),removeParagraphs:async()=>{W.doc.length=0},appendParagraph:async(p)=>{W.doc.push(p.text)}},
      permissions:{request:async()=>true},editor:{generate:async()=>{W.gen++}},
      messaging:{onMessage:(f)=>{W.bus.push([k,f])},broadcast:async(d)=>{deliver(d)}},
      generate:async function(msgs){ const t=msgs.map(m=>m.content).join('\n'); W.asked.push({who:k,t,at:Date.now()}); return {choices:[{text:W.answer(t,k)}]}; }}};
    W.f[k]=new Function('api',JS[k]+'\nreturn {'+EXP[k]+'};')(api);
  }
  W.req=async(r)=>{ accounts.il['il-castIn']=JSON.stringify(r); await W.f.il.applyCastEdit(); };
  W.answerOf=(id)=>{ const t=Object.values(W.parts).filter(x=>typeof x==='string'&&x.startsWith('[[illustration-map:'+id+':')); return t.length?JSON.parse(t.map(x=>x.replace(/^\[\[[^\]]+\]\]\s?/,'')).join('')):null; };
  W.genEnd=()=>{ for(const f of W.hooks.onGenerationEnd||[]) f(); };
  return W;
}







const WORDS=['amber','birch','cinder','dapple','ember','fallow','garnet','hazel','indigo','juniper','kestrel','lichen'];
(async()=>{
  for(const k of ['il','lw']){ const d=ts.transpileModule(fs.readFileSync(__dirname+'/../../'+(k==='il'?'story-illustrator':'living-world')+'.novelai-script.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2020},reportDiagnostics:true}).diagnostics; ok(d.length===0,k+': transpiles with 0 diagnostics ('+d.length+')'); }
  accounts.il['il-glmModel']='glm-4-6';
  const A=openStory({id:'A',title:'Selka',scripts:['il','lw','st'],stores:{il:{'il-protagonist':'Selka'}},doc:['Selka walked down Lantern Street in the rain.','The lanterns swung over the wet road.'],
    entries:[], answer:(t,k)=>'She crossed the roof and knelt beside him.'});
  await wait(300);
  const event='reach Jun Park, a man who sits hurt on the roof of Hoshi Tailor, about 11 metres above Lantern Street, and has been calling for help, and kneel down by him, speaking quietly, with one hand on his shoulder ENDEVENT';
  const about=('Jun Park is the neighbour from two doors down, a student; he is always just coming home or just going out. He is hurt and cannot walk by himself. '+'x'.repeat(520)+' What has passed between her and Jun Park so far: they have talked twice before. It is the night of day 3, a Wednesday; it is raining. ENDABOUT');
  console.log('   lengths: event',event.length,'about',about.length);
  await A.req({fightline:{id:'t1',event,about,hint:''}}); await wait(1500);
  const asked=A.asked.filter(x=>x.who==='lw'&&/The protagonist now does this/.test(x.t)).pop();
  ok(!!asked,'the Living World script asks the AI to write the move');
  ok(asked&&asked.t.includes('ENDEVENT'),'…with the whole event ('+event.length+' characters; it was cut at 160 before)');
  ok(asked&&asked.t.includes('ENDABOUT')&&asked.t.includes('night of day 3'),'…and the whole "about it" ('+about.length+' characters; it was cut at 200 before)');
  const long=about+' '+'y'.repeat(400)+' TOOFAR';
  await A.req({fightline:{id:'t2',event:'go home',about:long,hint:''}}); await wait(1500);
  const a2=A.asked.filter(x=>x.who==='lw'&&/The protagonist now does this: go home/.test(x.t)).pop();
  ok(a2&&!a2.t.includes('TOOFAR'),'more than 900 characters are still cut');
  const a3q=A.asked.length; await A.req({fightline:{id:'t3',foes:'two thugs',won:true,how:'quickly'}}); await wait(1500);
  ok(A.asked.slice(a3q).some(x=>x.who==='lw'&&/fought two thugs/.test(x.t)),'a fight is still written as before');
  process.exit(0);
})();
