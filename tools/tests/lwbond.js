// Bonds: every {bizbond} request of the game window through the Story Illustrator to Living World and back, with a made-up
// AI. Needs no game window and no port. node tools/tests/lwbond.js   (PROMPTS=1 prints what the AI is asked)
const ts=require((process.env.NODE_GLOBAL||'/home/claude/.npm-global/lib/node_modules')+'/typescript'); const fs=require('fs');
const src=(f)=>fs.readFileSync(__dirname+'/../../'+f+'.novelai-script.ts','utf8');
const tr=(f)=>ts.transpileModule(src(f),{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
const JS={il:tr('story-illustrator'),lw:tr('living-world'),st:tr('story-tools')};
const EXP={il:'applyCastEdit,continueStory,sendTurn,castLine,listLoreCharacters,loreWorld,loreBody',lw:'bizClock,lwHandle,listLoreCharacters,readLorebook,bondParse,bondLine,bondNum,bondYes,isBondEntry',st:'sumPoints'};
let bad=0; const ok=(c,m,x)=>{ if(!c) bad++; console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':'  → '+JSON.stringify(x))); };
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const mk=(o)=>({get:async k=>o[k],getOrDefault:async(k,d)=>k in o&&o[k]!==undefined&&o[k]!==null?o[k]:d,set:async(k,v)=>{o[k]=v===undefined?v:JSON.parse(JSON.stringify(v))},setIfAbsent:async(k,v)=>{if(!(k in o)){o[k]=v;return true}return false},remove:async k=>{delete o[k]},list:async()=>Object.keys(o)});
function openStory(o){
  const W={doc:(o.doc||[]).slice(),entries:o.entries||[],cats:o.cats||[],parts:{},asked:[],bus:[],hooks:{},stores:{},acct:{},answer:o.answer||(()=>'ok'),left:2048,allow:true,perms:0,uid:0,writes:[],f:{},gens:{},limit:0};
  const deliver=(d)=>{ const m={data:JSON.parse(JSON.stringify(d))}; for(const [,f] of W.bus) setTimeout(()=>{ try{ f(m); }catch(e){} }, 5); };
  for(const k of ['il','lw','st']){
    W.stores[k]={...((o.stores||{})[k]||{})}; W.acct[k]={}; const local=k;
    const api={v1:{log:()=>{},error:()=>{},uuid:()=>'u'+(++W.uid),storage:mk(W.acct[k]),storyStorage:mk(W.stores[k]),script:{getAllowedOutput:async()=>k==='lw'?W.left:2048},story:{id:async()=>'s',title:{get:async()=>'T',set:async()=>{}}},
      memory:{get:async()=>'',set:async()=>{}},an:{get:async()=>'',set:async()=>{}},
      ui:{register:async()=>{},update:async()=>{},updateParts:async(p)=>{for(const x of p||[]) W.parts[x.id]=x.text; if(W.onParts) W.onParts();}},
      hooks:{register:(n,f)=>{ if(local==='lw') W.hooks[n]=f; }},
      lorebook:{entries:async()=>JSON.parse(JSON.stringify(W.entries)),categories:async()=>W.cats,
        createEntry:async(e)=>{ if(!W.allow) throw new Error('no permission'); W.writes.push(['new',e.displayName]); W.entries.push({...e}); return e.id; },
        updateEntry:async(id,p)=>{ if(!W.allow) throw new Error('no permission'); const e=W.entries.find(x=>x.id===id); W.writes.push(['upd',e.displayName]); Object.assign(e,p); },
        createCategory:async(c)=>{ W.cats.push({...c}); return c.id; }},
      document:{scan:async()=>W.doc.map((t,i)=>({sectionId:'p'+i,section:{text:t}})),appendParagraph:async(p)=>{W.doc.push(p.text); if(W.onDoc) W.onDoc();}},
      permissions:{request:async()=>{ W.perms++; if(W.permWait) await W.permWait; return W.allow; }},editor:{generate:async()=>{ W.gens[k]=(W.gens[k]||0)+1; if(W.limit&&W.gens[k]>W.limit) throw new Error('Generation limit reached without user interaction'); if(W.write) await W.write(k); }},
      messaging:{onMessage:(f)=>{W.bus.push([k,f])},broadcast:async(d)=>{deliver(d)}},
      generate:async(msgs,params,cb,mode)=>{ const t=msgs.map(m=>m.content).join('\n'); W.asked.push({who:k,t,params,mode}); if(W.delay) await wait(W.delay); return {choices:[{text:String(W.answer(t,k,W.asked.length))}]}; }}};
    W.f[k]=new Function('api',JS[k]+'\nreturn {'+EXP[k]+'};')(api);
  }
  const answerOf=(id)=>{ const t=Object.values(W.parts).filter(x=>typeof x==='string'&&x.startsWith('[[illustration-map:'+id+':')); return t.length?JSON.parse(t.map(x=>x.replace(/^\[\[[^\]]+\]\]\s?/,'')).join('')):null; };
  let n=0;
  W.ask=async(what,f,max=40000)=>{ const id='gb'+(++n)+'-x'; W.acct.il['il-castIn']=JSON.stringify({bizbond:{id,what,...f}}); await W.f.il.applyCastEdit(); const t=Date.now(); for(;;){ const a=answerOf(id); if(a){ W.took=Date.now()-t; return a; } if(Date.now()-t>max) return null; await wait(40); } };
  W.lwAsked=()=>W.asked.filter(x=>x.who==='lw');
  W.packed=()=>new Promise(r=>{ W.bus.push(['t',(m)=>{ if(m.data.type==='suite:ch-packed'&&m.data.from==='lw') r(m.data.store); }]); deliver({type:'suite:ch-pack',nonce:'n1'}); });
  W.msg=deliver; return W;
}
const SEIJI={name:'Dr. Seiji Mizuno',role:'the only doctor of Hinode Clinic'}, MARCUS={name:'Marcus Vance',role:'owner of Blue Hour Bar'};
const ENTRIES=()=>[
  {id:'w1',displayName:'Lantern Street',category:'cw',enabled:true,keys:['Lantern Street'],text:'World: Lantern Street\nLantern Street is one narrow shopping street in a Japanese city.\nProtagonist: Selka – the new night clerk of Mimasu Mart\nPremise and mood of this story: Selka has fled a wedding and hides under her second name; a slow, warm story.'},
  {id:'m1',displayName:'Marcus Vance',category:'cc',enabled:true,keys:['Marcus Vance','Marcus'],text:'Character: Marcus Vance\nRole: owner of Blue Hour Bar\nUsually found: behind its counter\nPersonality: Dry and watchful, talks little and remembers what everybody drinks.\nPhysical appearance: late thirties, brown beard, navy shirt'},
  {id:'s1',displayName:'Dr. Seiji Mizuno',category:'cc',enabled:true,keys:['Seiji Mizuno','Seiji'],text:'Character: Dr. Seiji Mizuno\nRole: the only doctor of Hinode Clinic\nPersonality: Tired, exact, kinder than he sounds.'},
  {id:'h1',displayName:'Hugo Tanabe',category:'cc',enabled:true,keys:['Hugo Tanabe','Hugo'],text:'Character: Hugo Tanabe\nRole: taxi driver\nPersonality: Talks to the mirror.'},
  {id:'z1',displayName:'Selka',category:'cc',enabled:true,keys:['Selka'],text:'Character: Selka\nRole: the protagonist of the story; the new night clerk\nPersonality: Quick, guarded, funny when she forgets to be careful.'},
  {id:'f1',displayName:'Marcus Vance – secret',category:'cc',enabled:true,keys:['x'],text:'My own notes: Marcus is a spy. Step 1: never tell.'}, // (the player's own, of the same name)
];
const CATS=()=>[{id:'cw',name:'World'},{id:'cc',name:'Characters'}];
const SCENE=['Selka sat down at the counter.','"Rough night?" Marcus asked, and pushed a glass of water over before she had said a word.','She told him about the man who had shouted at her at the till, and he listened without wiping a single glass.','"My brother shouted like that," he said at last. "I still have his key." He laid it on the wood between them.'];
const SECRET='Likes: the roof of Kaze Mansion at dusk, sweet egg sandwiches from the mart, old racing games at the arcade\nDislikes: karaoke, the crowded bath\nStep 1: Marcus keeps a brass key taped under the till and touches it each time he locks up the bar for the night.\nStep 2: The key is for a flat in Osaka that belonged to his brother Paul; the rent has been paid from the bar for two years.\nStep 3: He told Paul to stay away after a quarrel over money and never answered the three letters that followed.\nStep 4: Paul comes through Hoshikawa Station on the last Sunday of the month, and Marcus has not decided whether to stand on the platform.';
const print=(t)=>{ if(process.env.PROMPTS) console.log('\n----- PROMPT -----\n'+t+'\n------------------\n'); };
module.exports={openStory,ENTRIES,CATS,SECRET}; // (gbondfull.js)
if(require.main===module) (async()=>{
  for(const k of ['il','lw']){ const d=ts.transpileModule(src(k==='il'?'story-illustrator':'living-world'),{compilerOptions:{target:ts.ScriptTarget.ES2020},reportDiagnostics:true}).diagnostics; ok(d.length===0,k+': transpiles with 0 diagnostics'); }
  const W=openStory({stores:{il:{'il-protagonist':'Selka'}},doc:['It had been raining since noon. An old scene: he laughed at her umbrella.'],entries:ENTRIES(),cats:CATS()});
  await wait(400); const before=JSON.stringify(ENTRIES());

  console.log('— hello, mark, no scene');
  let a=await W.ask('hello',{}); ok(a&&a.ok&&a.v==='1.15.0','hello: '+JSON.stringify(a)+' in '+W.took+' ms');
  a=await W.ask('mark',{}); ok(a&&a.ok,'mark');
  a=await W.ask('judge',{...MARCUS,bond:'strangers',kind:'talk',facts:''}); ok(a&&a.ok&&a.trust===0&&a.heart===0&&a.why===''&&a.little===true,'judged before any new text: nothing, after '+W.took+' ms',a);
  ok(W.lwAsked().length===0,'…and without the AI');

  console.log('— judge');
  await W.ask('mark',{}); W.hooks.onGenerationRequested({}); W.doc.push(SCENE[0]);
  setTimeout(()=>{ W.doc.push(SCENE[1],SCENE[2]); },1500); setTimeout(()=>{ W.doc.push(SCENE[3]); W.hooks.onGenerationEnd({}); },3500);
  W.answer=()=>'Trust: +1\nHeart: 0\nWhy: She told him about the shouting and he showed her his brother\'s key\nLike: none\nDislike: people who shout\nGrave: no\nTurned: yes\nShown: yes';
  a=await W.ask('judge',{...MARCUS,bond:'acquaintances',kind:'turn-trust',facts:'It is late on a Wednesday.',step:'Marcus keeps a key.'});
  ok(a&&a.trust===1&&a.heart===0&&a.turned===true&&a.shown===true&&a.like===''&&a.dislike==='people who shout'&&a.grave===false,'well-formed answer: '+JSON.stringify(a));
  ok(a.why.split(' ').length<=13&&/…$/.test(a.why),'why cut at 12 words');
  let p=W.lwAsked().pop().t; print(p);
  ok(p.includes('brother\'s')===false&&p.includes('I still have his key')&&!p.includes('old scene')&&p.includes('Rough night'),'reads from the mark on, and waited until the scene was written to its end');
  ok(/Dry and watchful/.test(p)&&/\/nothink$/.test(p)&&W.lwAsked().pop().mode==='background'&&W.lwAsked().pop().params.max_tokens<=120,'knows him; background, few tokens');
  a=await W.ask('judge',{...MARCUS,kind:'talk'}); ok(a.little===true,'the same scene is not judged twice');
  let scenes=0; const judge=async(text,kind,more)=>{ const v=(++scenes)+' of them'; W.doc.push(SCENE.map(x=>x.replace(/ (?=\w+\W*$)/,', '+v+', ')).join(' ')); W.answer=typeof text==='function'?text:()=>text; return W.ask('judge',{...MARCUS,bond:'friends',kind,...more}); };
  a=await judge('Here is my reading:\n* **Trust:** −1 (he drew back)\n* **Heart** : 0\n* **Why:** "She pried."\n* **Like**: None.\n* **Dislike:** N/A\n* **Grave:** No','talk'); ok(a.trust===-1&&a.why==='She pried.'&&!a.like&&!a.dislike&&!('turned' in a)&&!('shown' in a),'sloppy (bold, bullets, long minus): '+JSON.stringify(a));
  a=await judge('{"trust": 1, "heart": "+1", "why": "his hand stayed on hers", "like": "the roof", "grave": false}','date'); ok(a.trust===1&&a.heart===1&&a.like==='the roof'&&a.why==='his hand stayed on hers','JSON instead of lines: '+JSON.stringify(a));
  a=await judge('Trust: 0 | Heart: 0 | Why: small talk | Like: none | Dislike: none | Grave: yes','work'); ok(a.trust===0&&a.why==='small talk'&&a.grave===false,'all on one line; a "grave" that hurt nothing is not believed',a);
  a=await judge('Trust: -2\nHeart: -1\nWhy: She sold his letters\nGrave: yes','talk'); ok(a.trust===-2&&a.grave===true,'a grave one',a);
  let n=W.lwAsked().length; a=await judge('What a lovely scene! I think they grow closer.','talk'); ok(a.err==='the AI gave no usable answer'&&W.lwAsked().length===n+2,'useless twice: an error after one retry',a);
  W.answer=(t)=>/could not be read/.test(t)?'Trust: 1\nHeart: 0\nWhy: ok':'Trust: 7 out of 10'; a=await W.ask('judge',{...MARCUS,kind:'talk'}); ok(a.trust===1,'…the scene was kept: asked again it is judged; a 7 of 10 is asked again',a);
  a=await judge('Trust: 1\nHeart: 1\nWhy: they kissed\nTurned: No, she asked for time','confess'); ok(a.turned===false,'confess that did not turn',a);

  console.log('— the turn is already in the story when the mark arrives; another talk has begun when the judging does');
  const tail=W.doc.join(' ').replace(/\s+/g,' ').slice(-300);
  W.doc.push('Selka pushed the clinic door open and found the doctor asleep over his papers, one shoe off, the lamp still burning.'); await W.ask('mark',{tail});
  W.doc.push('He woke, and made tea for two without asking why she had come. They drank it in silence.'); const tail2=W.doc.join(' ').replace(/\s+/g,' ').slice(-300);
  W.doc.push('Outside, Hugo wound his window down and waved: ANOTHERTALK.'); W.answer=()=>'Trust: 0\nHeart: 0\nWhy: tea';
  a=await W.ask('judge',{...SEIJI,kind:'talk',end:tail2}); p=W.lwAsked().pop().t; ok(p.includes('one shoe off')&&p.includes('in silence')&&!p.includes('ANOTHERTALK')&&!p.includes('I still have his key'),'the scene is cut exactly at both ends');

  console.log('— secret');
  W.answer=()=>SECRET; a=await W.ask('secret',{...MARCUS,about:'He hangs out the lanterns at dusk.',bond:'strangers',have:0}); ok(a.ok&&a.steps===4&&a.likes===3,'made: '+JSON.stringify(a));
  p=W.lwAsked().pop().t; print(p);
  ok(/fled a wedding/.test(p)&&/Quick, guarded/.test(p)&&/Hugo Tanabe \(taxi driver\)/.test(p),'told the premise, the protagonist, the people');
  const find=(nm)=>W.entries.filter(e=>e.displayName===nm&&!['f1'].includes(e.id));
  let e=find('Marcus Vance – secret')[0]; ok(e&&e.enabled===false&&e.keys.length===0&&W.cats.find(c=>c.id===e.category).name==='Bonds','its entry is OFF, in the category Bonds'); console.log(e.text.replace(/^/gm,'      | '));
  n=W.lwAsked().length; a=await W.ask('secret',{...MARCUS,have:0}); ok(a.had&&a.steps===4&&W.lwAsked().length===n&&find('Marcus Vance – secret').length===1,'asked again: it is there already, no AI');
  W.answer=()=>'**Likes:** cold milk, crosswords\n**Dislikes:** the arcade\n\n1. He writes the date on his left hand every morning and washes it off before the first patient.\nStep two - He once gave a child the wrong dose on a day he had mixed up, and only the nurse knew.\n### Step 3: The nurse, Mrs. Ueda, took the blame and lost her post in April.';
  let calls=0; W.answer=((first)=>(t)=>(calls++===0?first():'Step 4: Mrs. Ueda works the till of a bakery two stations on, and he has a letter for her that he has not posted.'))(W.answer);
  a=await W.ask('secret',{...SEIJI,bond:'acquaintances',have:0}); p=W.lwAsked().pop().t;
  ok(a.steps===4&&calls===2&&/Step 1: He writes the date/.test(p)&&!/^Step 1: something small/m.test(p),'broken off after three sloppy steps: the second call writes only what is missing',a);
  ok(/Marcus Vance: Marcus keeps a brass key/.test(p)&&!/spy/.test(p),'told what Marcus hides, so that it differs; the player\'s own entry is not taken for one of ours');
  a=await W.ask('step',{...SEIJI,n:2}); ok(a.ok&&/^He once gave a child/.test(a.text),'step 2: '+a.text);
  W.answer=()=>'I cannot help with that.'; a=await W.ask('secret',{name:'Hugo Tanabe',role:'taxi driver'}); ok(a.err&&!find('Hugo Tanabe – secret').length,'useless answers: an error and no entry',a);

  console.log('— the player edits it');
  e=find('Marcus Vance – secret')[0]; e.text='my version of him\n\nLIKES - chess\n- oden at the stall\ndislikes : rain\n\nstep 1) A photograph under the till.\nIt shows a dog, Biscuit.\n\nStep 2 The dog was Paul\'s.\n**Step 3:** He gave the dog away.\nStep 4: Biscuit is alive, in Nagoya.\nNotes: do not lose this';
  a=await W.ask('step',{...MARCUS,n:1}); ok(a.text==='A photograph under the till. It shows a dog, Biscuit.','his words are read, on two lines and without the first line: '+JSON.stringify(a));
  a=await W.ask('step',{...MARCUS,n:2}); ok(/^The dog was Paul/.test(a.text),'"Step 2 …" without a colon',a);
  a=await W.ask('step',{...MARCUS,n:7}); ok(!!a.err,'step 7: '+a.err); a=await W.ask('step',{name:'Hugo Tanabe',n:1}); ok(!!a.err,'nobody\'s step: '+a.err);
  W.answer=()=>'Step 3: The dog bit Paul\'s daughter, and Marcus told nobody whose fault the open gate was.\nStep 4: The girl, Emi, now studies two streets away and has started to drink her coffee at the bar.';
  a=await W.ask('secret',{...MARCUS,have:2,remake:true}); e=find('Marcus Vance – secret')[0]; p=W.lwAsked().pop().t;
  ok(a.steps===4&&/Step 1: A photograph/.test(e.text)&&/Emi/.test(e.text)&&!/Nagoya/.test(e.text)&&/Likes: chess, oden at the stall/.test(e.text)&&/Notes: do not lose this/.test(e.text)&&/^my version/.test(e.text)&&e.enabled===false,'made anew from step 3 on; his first words, likes and notes stay'); ok(/Nagoya/.test(p)&&/stays true/.test(p)&&!/Likes: </.test(p),'…told what was planned and what is out');

  console.log('— bond');
  n=W.lwAsked().length;
  a=await W.ask('bond',{...MARCUS,keys:['Marcus Vance','Marcus'],text:'They are friends. He served her the first night. She calls him Marc',shown:1}); e=find('Marcus Vance – bond')[0];
  ok(a.ok&&e&&e.enabled===true&&e.keys.join()==='Marcus Vance,Marcus'&&/Biscuit/.test(e.text)&&!/Paul/.test(e.text)&&W.lwAsked().length===n,'made, ON, his names as keys, step 1 and no other, no AI'); console.log('      | '+e.text);
  e.text+='\nHe hates being called Marky.'; a=await W.ask('bond',{...MARCUS,text:'They are together since Sunday.',shown:2}); ok(/together since/.test(e.text)&&!/They are friends/.test(e.text)&&/\(2\) The dog was Paul/.test(e.text)&&/\nHe hates being called Marky\.$/.test(e.text),'written anew when it changes; the line the player added stays');
  e.text=e.text.replace('together since Sunday','secretly together'); a=await W.ask('bond',{...MARCUS,text:'They are together since Sunday.',shown:2}); ok(a.same&&/secretly together/.test(e.text),'the same again: his change of our line stays');
  a=await W.ask('bond',{...SEIJI,text:'They know each other by sight.',shown:0}); e=find('Dr. Seiji Mizuno – bond')[0]; ok(e.keys.includes('Seiji')&&e.keys.includes('Seiji Mizuno')&&!/dose|date on his/.test(e.text)&&/keeps from her/.test(e.text),'the doctor: '+e.keys.join(', ')+'; nothing of his secret is told'); console.log('      | '+e.text);
  const cut=W.entries.filter(x=>!(x.displayName==='Marcus Vance – secret'&&x.id!=='f1')); const all=W.entries; W.entries=cut; a=await W.ask('bond',{...MARCUS,text:'They are together again.',shown:2}); ok(/Biscuit.*\(2\) The dog was Paul/.test(find('Marcus Vance – bond')[0].text),'secret entry deleted by the player: what came out stays known'); W.entries=all;
  a=await W.ask('bond',{...MARCUS,text:'',shown:0}); ok(!!a.err,'empty text: '+a.err);
  a=await W.ask('known',{name:'Selka',text:'People on Lantern Street know Selka as a friendly face'}); e=find('Selka – known for')[0]; ok(a.ok&&e&&e.enabled===true&&e.text==='World: what Selka is known for. People on Lantern Street know Selka as a friendly face.'&&e.keys.join()==='Selka'&&e.category===find('Marcus Vance – bond')[0].category,'what she is known for: '+(e&&e.text));
  e.text+='\nShe hates that.'; a=await W.ask('known',{name:'Selka',text:'People on Lantern Street know Selka as good company.'}); ok(a.ok&&/good company\.\nShe hates that\.$/.test(e.text)&&find('Selka – known for').length===1,'written anew, the player\'s line stays'); a=await W.ask('known',{name:'Selka',text:'People on Lantern Street know Selka as good company.'}); ok(a.same===true,'the same again: not touched'); ok(!(await W.f.lw.listLoreCharacters()).some(x=>/known for/.test(x.name))&&!(await W.f.il.listLoreCharacters()).some(x=>/known for/.test(x.name)),'…and it is nobody to draw');

  console.log('— the other uses of the Lorebook');
  const il=(await W.f.il.listLoreCharacters()).map(x=>x.name), lw=(await W.f.lw.listLoreCharacters()).map(x=>x.name);
  ok(!il.some(x=>/ – bond$/.test(x)),'the picture script does not take a bond for a character ('+il.join(', ')+')'); ok(!lw.some(x=>/ – bond$/.test(x))&&!(await W.f.lw.readLorebook()).some(x=>/ – bond$/.test(x.name)),'nor does the map');
  const wl=(await W.f.il.loreWorld()).filter(x=>/Seiji/.test(x.name)).map(x=>W.f.il.loreBody(x)); ok(wl.length===1&&wl[0]==='','…and nothing of its text goes into a picture',wl);
  ok(JSON.stringify(W.entries.filter(x=>ENTRIES().some(y=>y.id===x.id)))===before,'the entries that were there are as they were, also the one of the same name');

  { const kn=()=>W.entries.filter(x=>/ – known for$/.test(x.displayName)); W.entries.push({id:'f9',displayName:'Selka – known for',category:'cc',enabled:true,keys:['k'],text:'My own remark: she sings.'}); await W.ask('known',{name:'Selka',text:'People know Selka as a friendly face.'}); ok(kn().length===2&&/^My own remark: she sings\.$/.test(kn().find(x=>x.id==='f9').text),'known for: the player\'s own entry of that name is left alone');
    const ours=()=>kn().find(x=>x.id!=='f9'); ours().text+='\nShe hates it.'; a=await W.ask('known',{name:'Mira Okabe',text:'People know Mira as good company.'}); ok(a.ok&&kn().length===2&&ours().displayName==='Mira Okabe – known for'&&ours().keys.join()==='Mira Okabe,Mira'&&/^World: what Mira Okabe is known for\. People know Mira/.test(ours().text)&&/\nShe hates it\.$/.test(ours().text)&&!/Selka/.test(ours().text),'another name for the protagonist: the same entry, not a second one',kn()); W.entries=W.entries.filter(x=>!/ – known for$/.test(x.displayName)); }
  console.log('— what the review found');
  W.answer=()=>'Likes: a, b, c\nDislikes: d, e\nStep 1: Nobody on the street knows that he sleeps in his taxi three nights a week.\nStep 2: None of the letters in the glove box has a stamp on it; they are all to his daughter.\nStep 3: Nothing was wrong with the flat: he left it to her mother and told no one.\nStep 4: Ninguém sabe that the daughter answered in June, and he has not opened it.';
  a=await W.ask('secret',{name:'Leo Marsh',role:'a taxi driver',have:0}); ok(a&&a.steps===4,'steps that begin with Nobody, None, Nothing are steps',a);
  { let go; W.permWait=new Promise(r=>go=r); const p0=W.perms; const p1=W.ask('bond',{name:'Tomas Abe',text:'They are friends.',shown:0},9000); await wait(1200); const p2=W.ask('bond',{name:'Tomas Abe',text:'They are close friends.',shown:0},9000); await wait(1200); ok(W.perms===p0+1,'the permission is asked for once, however many wait for it'); go(); await p1; await p2; await wait(300); W.permWait=null;
    const t=W.entries.filter(x=>x.displayName==='Tomas Abe – bond'); ok(t.length===1&&/close friends/.test(t[0].text),'…and those who waited make one entry between them',t.map(x=>x.text)); }
  a=await judge('Trust: 1\nHeart: 0\nWhy: they talked\nTurned: perhaps','turn-trust'); ok(a.trust===1&&!('turned' in a),'turned, unreadable twice: left out, so that the game leaves it open',a);
  W.acct.il['il-castIn']=JSON.stringify({fightline:{id:'t77',event:'walk up to Marcus',about:'This talk is a turning point between them: he is close. There is something he is ready to let out, in his own way: a brass key.'}}); W.answer=()=>'She crossed the bar to him, and he laid his hand over something on the wood before she could see it.'; await W.f.il.applyCastEdit(); await wait(400);
  p=W.lwAsked().pop().t; ok(/something is on his mind/.test(p)&&/brass key/.test(p)&&/laid his hand/.test(W.doc[W.doc.length-1]),'the turn of a turning point leaves a trace of it in the story\'s own text');

  console.log('— the line that opens a scene');
  { const say=async(id,text,about='It is raining.')=>{ W.answer=()=>text; const n=W.doc.length; W.acct.il['il-castIn']=JSON.stringify({fightline:{id,event:'walk up to Tomas Abe and start talking with them',about}}); await W.f.il.applyCastEdit(); await wait(400); return W.doc.slice(n); };
    let l=await say('t81','You walked up to Tomas Abe. He looked up from his can. "Rinko-san. Sit."'); ok(l.length===1&&l[0]==='You walked up to Tomas Abe. He looked up from his can. "Rinko-san. Sit."','what he says keeps its quotation marks',l);
    p=W.lwAsked().pop().t; ok(/no light, weather, smells/.test(p)&&/at most 30 words/.test(p)&&/Never put words in the mouth of the protagonist/.test(p)&&!/small detail of the way|first impression|the same tone/.test(p),'asked for something plain');
    l=await say('t82','"You walked up to Tomas Abe. He made room on the bench."'); ok(l[0]==='You walked up to Tomas Abe. He made room on the bench.','a passage all in quotation marks loses them',l);
    l=await say('t83','You walked up to Tomas Abe. He looked up. "Rinko-san. I thought you had'); ok(l[0]==='You walked up to Tomas Abe. He looked up.','a line cut off in the middle goes',l);
    l=await say('t84','You walked up to Dr. Mizuno. He put his pen away.'); ok(l[0]==='You walked up to Dr. Mizuno. He put his pen away.','Dr. is no end of a sentence',l);
    l=await say('t85','You walked up to Tomas Abe. He put a key away.','This talk is a turning point between them: he is close.'); p=W.lwAsked().pop().t; ok(!/first short line he says/.test(p)&&/something is on his mind/.test(p)&&/at most 50 words/.test(p),'at a turning point he does not speak yet'); }

  console.log('— decide');
  const decide=(text,f)=>{ W.answer=typeof text==='function'?text:()=>text; return W.ask('decide',f); };
  a=await decide('Why: he closes early on Wednesdays and the roof is his place\nAnswer: yes',{...MARCUS,bond:'friends',kind:'invite',facts:'She asks him to come up to the roof of Kaze Mansion this afternoon.'}); ok(a.yes===true&&a.why&&!('taste' in a),'invite: '+JSON.stringify(a)); p=W.lwAsked().pop().t; print(p); ok(/He likes: chess, oden at the stall/.test(p)&&/He dislikes: rain/.test(p)&&!/Paul|Emi/.test(p.split('The end of the story')[0]),'knows his tastes; his secret is not in it');
  a=await decide('Why: they were only paid to frighten him\nAnswer: yes',{name:'two men – a man in a black suit and a man in a dark red shirt',role:'threatening another man on a roof',bond:'strangers',kind:'stand',facts:'At night, up on the roof of Taka Grill, two men have Hugo Tanabe cornered. She tells them to let him go.'}); ok(a.yes===true&&/frighten/.test(a.why),'men on a roof: '+JSON.stringify(a)); p=W.lwAsked().pop().t; print(p); ok(/has? a man cornered|have a man cornered/.test(p)&&/lets the man go/.test(p),'asked whether they let him go');
  a=await decide('**Answer:** No, he has the late shift.\n**Why:** the late shift',{...SEIJI,kind:'invite',facts:'x'}); ok(a.yes===false&&a.why==='the late shift','he may say no',a);
  a=await decide('Why: he plays every night\nAnswer: yes\nTaste: likes it',{...MARCUS,kind:'gift',facts:'A pocket chess set.'}); ok(a.taste===1&&a.yes,'gift: '+JSON.stringify(a)); print(W.lwAsked().pop().t);
  a=await decide('Taste: -1\nWhy: he cannot stand sweets',{...MARCUS,kind:'gift',facts:'Candy.'}); ok(a.taste===-1&&a.yes===true,'gift, Answer left out',a);
  a=await decide('Yes.',{...MARCUS,kind:'confess',facts:'x'}); ok(a.yes===true&&a.why==='','only the word',a); print(W.lwAsked().pop().t);
  a=await decide('Hard to say…',{...MARCUS,kind:'makeup',facts:'x'}); ok(!!a.err,'useless: '+a.err); print(W.lwAsked().pop().t);

  console.log('— note');
  W.answer=()=>'Here is the note:\n"Selka – bar is shut Sunday, the ice man is ill. I am up on the roof from four, there is coffee for two.\n[Marcus]"';
  a=await W.ask('note',{...MARCUS,bond:'friends',kind:'invite',facts:'Sunday afternoon, the roof.'}); ok(a.ok&&/^Selka – bar/.test(a.text)&&!/["\[\]\n]/.test(a.text)&&/Marcus$/.test(a.text),'cleaned: '+a.text); print(W.lwAsked().pop().t);
  W.answer=()=>'word '.repeat(300); a=await W.ask('note',{...MARCUS,kind:'sorry',facts:'x'}); ok(!!a.err,'a whole letter is no note: '+a.err);

  console.log('— when it cannot be done');
  a=await W.ask('dance',{...MARCUS}); ok(!!a.err,'unknown: '+a.err); a=await W.ask('judge',{}); ok(!!a.err,'no name: '+a.err);
  W.allow=false; n=W.lwAsked().length; a=await W.ask('secret',{name:'Hugo Tanabe'}); ok(/permission/.test(a.err)&&W.lwAsked().length===n,'permission refused: '+a.err+', and no AI spent'); a=await W.ask('bond',{name:'Hugo Tanabe',text:'They met.'}); ok(/permission/.test(a.err),'…also for the bond'); W.allow=true;
  W.msg({type:'suite:pic',state:'start'}); await wait(50); setTimeout(()=>W.msg({type:'suite:pic',state:'done'}),3000); W.answer=()=>'Why: ok\nAnswer: yes'; a=await W.ask('decide',{...MARCUS,kind:'invite',facts:'x'}); ok(a.yes&&W.took>2900,'waits for the picture ('+W.took+' ms)');
  W.left=20; setTimeout(()=>{W.left=900},2500); a=await W.ask('decide',{...MARCUS,kind:'invite',facts:'x'}); ok(a.yes&&W.took>2400,'waits for allowance to come back ('+W.took+' ms)');
  W.left=20; n=W.lwAsked().length; a=await W.ask('decide',{...MARCUS,kind:'invite',facts:'x'},70000); ok(a&&a.err==='no AI tokens left just now'&&W.took<62000&&W.lwAsked().length===n,'none for long: "'+(a&&a.err)+'" after '+Math.round(W.took/1000)+' s'); W.left=2048;
  W.acct.lw['il-engine']='none'; for(const w of ['judge','decide','note']){ a=await W.ask(w,{...MARCUS,kind:'talk'}); ok(/switched off/.test(a.err),w+', AI off: '+a.err); } a=await W.ask('secret',{name:'Hugo Tanabe'}); ok(/switched off/.test(a.err),'secret, AI off');
  a=await W.ask('hello',{}); ok(a.ok&&a.ai===false,'hello says so'); a=await W.ask('bond',{...MARCUS,text:'They are friends once more.',shown:0}); ok(a.ok,'bond needs no AI'); a=await W.ask('step',{...MARCUS,n:3}); ok(a.ok,'step neither'); W.acct.lw['il-engine']='glm';

  console.log('— the map and the business beside it');
  W.answer=(t)=>/calendar and the books/.test(t)?'Time: 3 hours':'Why: ok\nAnswer: yes'; W.stores.lw['il-biz']={name:'Dojo',kind:'Dojo',whos:'students',members:[]}; W.stores.lw['il-bizMark']=W.doc.join(' ').slice(-300);
  W.doc.push('They trained until evening. '.repeat(20)); await W.f.lw.bizClock(); ok((W.stores.lw['il-bizQ']||[]).length===1,'the business clock runs as before');
  await wait(1400); await W.f.il.applyCastEdit(); W.acct.il['il-castIn']=JSON.stringify({lorecheck:{id:'m9',name:'Selka'}}); await W.f.il.applyCastEdit(); await wait(60); const seen=()=>Object.values(W.parts).some(x=>String(x).startsWith('[[illustration-map:m9:')); ok(seen(),'an answer for the map…');
  const h=W.ask('hello',{}); await wait(700); ok(seen(),'…is not pushed away by one of ours for the first second'); ok((await h).ok,'…which comes after it');
  console.log('— chapters');
  const root=async(X,story)=>(await X.ask('hello',{story})).root;
  ok(await root(W,'')==='' ,'no story known: no root'); ok(await root(W,'story1')==='story1'&&await root(W,'story1')==='story1'&&await root(W,'')==='story1','the bonds begin in story1');
  const store=await W.packed(); ok(store['lw-bondRoot']?.root==='story1'&&!!store['lw-bondSigs']&&!store['lw-bondMark'],'it is packed for the next chapter, the mark is not');
  const B=openStory({stores:{lw:JSON.parse(JSON.stringify(W.stores.lw))}}); await wait(400); ok(await root(B,'story2')==='story2','a copy made by hand begins its own');
  B.msg({type:'suite:ch-unpack',nonce:'n1',store:{lw:store}}); await wait(100); a=await B.ask('mark',{story:'story2'}); ok(a.root==='story1','…until it is made the next chapter: the mark tells it',a); ok(await root(B,'story2')==='story1','…and it stays');
  const C=openStory({}); await wait(400); C.msg({type:'suite:ch-unpack',nonce:'n2',store:{lw:await B.packed()}}); await wait(100); ok(await root(C,'story3')==='story1','the third chapter, in a new story: still story1'); await root(C,'story7'); ok(await root(C,'story3')==='story1','…also after it was asked with the id of the next story while that was being opened'); ok(await root(openStory({}),'story9')==='story9','another story: its own');
  console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0);
})();
