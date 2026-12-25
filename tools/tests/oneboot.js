// A NovelAI page that is not there: what the userscripts need of it, with answers made up here. Never touches the real site.
const fs = require('fs'), path = require('path');
const need = (n) => { for (const d of ['', '/opt/node-tools/node_modules/', (process.env.NODE_GLOBAL || '/home/claude/.npm-global/lib/node_modules') + '/']) { try { return require(d + n); } catch (e) {} } throw new Error('npm install ' + n); };
const { chromium } = need('playwright');
const ROOT = path.resolve(__dirname, '../..'), GODOT = process.env.GODOT || 'godot', CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const VERSION = /config\/version="([^"]+)"/.exec(fs.readFileSync(ROOT + '/godot/project.godot', 'utf8'))[1];
const b64 = fs.readFileSync(__dirname + '/picture.png').toString('base64');
const script = ['lib/nai-three.js', 'nai-business.user.js', 'nai-battle.user.js', 'nai-living-map.user.js', 'novelai-illustration-renderer.user.js', 'nai-living-3d.user.js', 'nai-godot-bridge.user.js'].map((f) => fs.readFileSync(ROOT + '/' + f, 'utf8')).join('');
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
async function boot(browser, opts) {
  const page = await browser.newPage({ viewport: { width: opts.w || 1280, height: opts.h || 800 } });
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.goto(opts.url || 'http://127.0.0.1:8765/blank.html?id=story1');
  await page.evaluate(()=>{ try { localStorage.setItem('session', JSON.stringify({ auth_token: 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6InRlc3QifQ.c2lnbmF0dXJlMTIzNDU2' })); } catch (e) {} });
  const req = '[[illustration-request:turn1]] ' + JSON.stringify({p:'store',c:[],n:'',m:'nai-diffusion-4-5-full',w:832,h:1216});
  await page.setContent(`<html><body style="margin:0;background:#1a1a2e;color:#eee;font-family:sans-serif">
    <div class="ProseMirror" contenteditable="true" style="height:300px;padding:10px"><p>Selka stopped in front of the old door.</p></div>
    <div id="panel" style="height:590px;overflow:hidden;border-top:2px solid #f5f3c2;padding:8px;box-sizing:border-box">
      <div>Status</div><div><span id="line"></span></div><div><span id="cast"></span></div>
      <button>▶ Continue story</button><button>🎨 Generate image</button>
      <div>🧩 Cast edit</div><textarea id="castIn"></textarea><button id="castApply">🧩 Apply cast edit</button>
      <div>✍️ Your turn</div><textarea id="scriptInput"></textarea>
      <div><button class="sb">▶ Do</button><button class="sb">▶ Say</button><button class="sb">▶ Story</button><button class="sb">▶ Write</button></div>
    </div></body></html>`);
  await page.evaluate((r) => {
    document.getElementById('line').textContent = r; document.getElementById('cast').textContent = '[[illustration-cast]] ' + JSON.stringify({loc:'tavern',hero:'Selka',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''},{i:1,n:'Bram',l:'old man',o:'apron',a:''}],w:[{n:'Armor',o:'plate armor',who:'Selka',def:true},{n:'Dress',o:'red dress',who:'Selka',def:false},{n:'Pajamas',o:'pajamas',who:'Selka',def:false},{n:'Coat',o:'coat',who:'Bram',def:false}]});
    window.__sent = [];
    // stand-in for the NovelAI script: each button reads the box, adds the text to the story and "continues"
    document.querySelectorAll('.sb').forEach((b) => b.addEventListener('click', () => {
      const v = document.getElementById('scriptInput').value;
      window.__sent.push(b.textContent + ' :: ' + v);
      const ed = document.querySelector('.ProseMirror');
      const p1 = document.createElement('p'); p1.textContent = b.textContent === '▶ Do' ? '> You ' + v + '.' : v; ed.appendChild(p1);
      setTimeout(() => { const p2 = document.createElement('p'); p2.textContent = 'The door creaked open, revealing a dusty room.'; ed.appendChild(p2); }, 400);
    }));
  }, opts.noPicture ? '' : req);
  await page.evaluate((g) => { window.__gm = g; }, Object.assign({ mapMenuPinned: true, fightTimed: true }, opts.gm || {}));
  await page.exposeFunction('__fakeApi', () => b64);
  await page.evaluate(({ script }) => {
    const store = {}; window.GM_getValue = (k, d) => (k in store ? store[k] : d); window.GM_setValue = (k, v) => { store[k] = v; };
    window.GM_registerMenuCommand = () => {}; window.GM_deleteValue = (k) => {}; GM_setValue('token', 'x'); GM_setValue('vnText', true); GM_setValue('vnParagraphs', 2); for (const k of Object.keys(window.__gm || {})) store[k] = window.__gm[k];
    window.GM_xmlhttpRequest = async (o) => { const b = await window.__fakeApi(); const bin = Uint8Array.from(atob(b), c => c.charCodeAt(0)); setTimeout(() => o.onload({ status: 200, response: bin.buffer }), window.__apiDelay || 100); };
    { const real = window.setInterval.bind(window); window.setInterval = (f, ms, ...r) => real(() => { if (!window.__sleepy) f(...r); }, ms); Object.defineProperty(document, 'hidden', { configurable: true, get: () => !!window.__sleepy }); } // (__sleepy: the tab lies behind another window – its clocks stand still)
    new Function(script)();
  }, { script });
  await page.waitForTimeout(1500);
  await page.waitForTimeout(2200);
  await page.evaluate(()=>{window.__castReqs=[];document.getElementById('castApply').addEventListener('click',()=>{const v=document.getElementById('castIn').value;window.__castReqs.push(v);let r;try{r=JSON.parse(v)}catch(e){return}
    if(r.lorecheck&&!window.__oldScript){const has=(window.__loreHas||(()=>true))(r.lorecheck.name);setTimeout(()=>{const dv=document.createElement('div');const sp=document.createElement('span');sp.textContent='[[illustration-map:'+r.lorecheck.id+':1/1]] '+JSON.stringify({has});dv.appendChild(sp);document.getElementById('panel').appendChild(dv);},150);}
    if(r.mapgen&&!window.__noAnswer){const places=[["Town Hall","hall",3,1,"L","white stone hall with a grey roof"],["Old Well Plaza","plaza",3,2,"L","cobbled square with a well"],["Selka's house","house",1,1,"M","small cottage with an orange roof"],["Blue Roof Inn","tavern",5,1,"M","stone inn with a blue roof"],["Market","market",1,2,"M","tent and stalls"],["Blacksmith","smith",5,2,"M","wooden forge"],["Training yard","yard",1,4,"M","fenced sand yard with dummies"],["Brick house","house",5,4,"M","red brick house"],["Mirror Lake","water",2,4,"S","small pond"],["Old mine","cave",4,3,"S","dark mine entrance"]];
      const json=JSON.stringify({places});const half=Math.ceil(json.length/2);setTimeout(()=>{[json.slice(0,half),json.slice(half)].forEach((c,k)=>{const dv=document.createElement('div');const sp=document.createElement('span');sp.textContent='[[illustration-map:'+r.mapgen.id+':'+(k+1)+'/2]] '+c;dv.appendChild(sp);document.getElementById('panel').appendChild(dv);});},700);}});});
  await page.evaluate(()=>{document.getElementById('cast').textContent='[[illustration-cast]] '+JSON.stringify({loc:'tavern',hero:'Selka',sv:'3.26.0',c:[{i:0,n:'Selka',l:'cat girl',o:'cloak',a:''}]});window.__loreHas=()=>true;});
  return page;
}
const sentOf=(page)=>page.evaluate(()=>window.__sent.slice());
const tiles=(pg)=>pg.evaluate(()=>[...document.querySelectorAll('.nai-il-map-tile')].map(t=>{const r=t.getBoundingClientRect();return {n:t.querySelector('.nm').textContent,x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width)}}));
const build=async(pg)=>{ await pg.fill('.nai-il-map input[placeholder^="Describe the whole"]','a small town with a town hall, a plaza, a market, an inn and a blacksmith'); await pg.click('.nai-il-map button:has-text("Build town")'); await pg.waitForFunction(()=>document.querySelectorAll('.nai-il-map-tile').length>=10,null,{timeout:9000}); };
const clickPlace=async(pg,name)=>{ const t=await tiles(pg); const x=t.find(q=>q.n===name); await pg.mouse.click(x.x+x.w/2,x.y+20); };
// Living World is there but its AI has nothing to give: a move then goes in as it is, through ✍️ Your turn, and is written on
const plainMoves=(page)=>page.evaluate(()=>document.getElementById('castApply').addEventListener('click',()=>{ let r; try{ r=JSON.parse(document.getElementById('castIn').value).fightline; }catch(e){ return; } if(!r) return; setTimeout(()=>{ const d=document.createElement('div'); d.textContent='[[illustration-map:'+r.id+':1/1]] '+JSON.stringify({err:'the AI gave no usable text'}); document.getElementById('panel').appendChild(d); },150); }));
module.exports={plainMoves,boot,ok,sentOf,tiles,build,clickPlace,chromium,need,ROOT,GODOT,CHROME,VERSION};
