const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'gogatki/modules/wolacz.js'),'utf8');
const dock=fs.readFileSync(path.join(root,'gogatki/dock.js'),'utf8'),theme=fs.readFileSync(path.join(root,'cyberpunk-ni/cyberpunk-ni.css'),'utf8');
// Minimal NI geometry; the real Cyberpunk NI stylesheet supplies the skin.
const geometry=`body{margin:0;background:#313d48;font:12px Arial}.border-window{box-sizing:border-box;padding:0 5px 23px}.header-label-positioner{height:28px;position:relative}.draggable-window-element{position:absolute;inset:0;cursor:move}.header-label{text-align:center;height:28px;line-height:28px}.header-label .text{font-size:11px}.close-button-corner-decor{position:absolute;right:3px;top:3px;z-index:3}.close-button{display:grid;place-items:center;width:22px;height:22px;padding:0;border:0;cursor:pointer}.ie-icon-close:after{content:'×'}.border-image{position:absolute;inset:0;z-index:-1;background:#171b20}.transparent-window-buttons-menu{position:absolute;right:5px;bottom:2px;display:flex;gap:4px}.increase-opacity{width:18px;height:18px;background-size:contain;background-repeat:no-repeat;cursor:pointer}`;
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{for(const options of [{theme:true},{theme:true,compact:true,dock:true},{theme:false},{si:true}]){
 const page=await browser.newPage({viewport:{width:950,height:700}}),errors=[];page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body><button id="foreign">Inny dodatek</button></body>'}));await page.goto('https://fixture.margonem.pl/');await page.clock.install();
 await page.addStyleTag({content:geometry});if(options.theme){await page.addStyleTag({content:theme});await page.evaluate(()=>document.documentElement.dataset.cyberpunkNi='on');}
 await page.evaluate(({source,dock,options})=>{
  window.unsafeWindow=window;window.saved={};window.GM_getValue=(k,d)=>saved[k]??d;window.GM_setValue=(k,v)=>saved[k]=structuredClone(v);
  localStorage.setItem('wolaczGlobalCompact',String(!!options.compact));localStorage.setItem('wolaczGlobalPosition',JSON.stringify({left:300,top:120}));
  window.queries=[];window.partyMembers=new Map([[1,{}],[2,{}]]);window._g=(...args)=>queries.push(args);
  if(options.si){window.hero={id:123};window.g={};window.map={id:3361};}else window.Engine={hero:{d:{id:123}},map:{d:{id:3361}},party:{getMembers:()=>partyMembers}};
  if(options.dock)new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dock)({register:d=>window.__gogatkiTileDock=d.create()},window,GM_getValue,GM_setValue);
  const start=()=>new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:d=>d.start()},window,GM_getValue,GM_setValue);window.reinstall=start;start();
 },{source,dock,options});
 const panel=page.locator('#wolacz-global-panel'),handle=panel.locator('[aria-label="Uchwyt do przesuwania przycisku"]');await panel.waitFor({state:'attached'});
 if(options.compact){
  if(!options.dock)assert.deepEqual(await panel.evaluate(n=>[n.offsetWidth,n.offsetHeight]),[28,28]);
  if(options.dock){const tile=page.locator('[data-gogatki-dock-item="wolacz-global-panel"]');await tile.waitFor();assert.deepEqual(await tile.evaluate(n=>[n.offsetWidth,n.offsetHeight]),[28,28]);await tile.click();}
  else await handle.click();
 }
 await page.waitForFunction(()=>document.getElementById('wolacz-global-panel').dataset.compact==='false');
 if(!options.si){
  await panel.locator('.close-button').waitFor({state:'visible'});assert.equal(await panel.locator('.header-label .text').textContent(),'Wołacz Kolosy');assert.equal(await panel.locator('.content [role=status]').count(),1);
  assert.equal(await panel.evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)','The old opaque inline skin cannot cover the native window frame');
  if(options.theme)assert.equal(await panel.locator('.header-label .text').evaluate(n=>getComputedStyle(n).color),'rgb(18, 201, 189)');
  await panel.locator('.increase-opacity').click();assert.equal(await panel.getAttribute('data-opacity-lvl'),'4');
  const grip=await panel.locator('.draggable-window-element').boundingBox(),before=await panel.boundingBox();await page.mouse.move(grip.x+40,grip.y+14);await page.mouse.down();await page.mouse.move(grip.x+75,grip.y+34,{steps:4});await page.mouse.up();
  const after=await panel.boundingBox();assert(Math.abs(after.x-before.x-35)<1);assert(Math.abs(after.y-before.y-20)<1);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wolaczGlobalPosition')).left),after.x);
 }
 const button=panel.getByRole('button',{name:options.si?'Wołaj: 36 Zapraszam!':'Wołaj: 36 4/10',exact:true});await button.click();assert.deepEqual(await page.evaluate(()=>queries),[['chat&channel=global',null,{c:options.si?'36 Zapraszam!':'36 4/10'}]]);assert.equal(await button.isDisabled(),true);
 await page.clock.runFor(3500);assert.equal(await button.isEnabled(),true);await page.evaluate(()=>reinstall());assert.equal(await panel.count(),1);
 if(!options.si)await panel.getByRole('button',{name:'Zamknij okno dodatku'}).click();else await handle.dispatchEvent('contextmenu');
 await page.waitForFunction(()=>document.getElementById('wolacz-global-panel').dataset.compact==='true');if(!options.dock)assert.deepEqual(await panel.evaluate(n=>[n.offsetWidth,n.offsetHeight]),[28,28]);assert.equal(await page.evaluate(()=>localStorage.getItem('wolaczGlobalCompact')),'true');
 if(options.dock){await page.locator('[data-gogatki-dock-item="wolacz-global-panel"]').click();}else await handle.click();
 await page.waitForFunction(()=>document.getElementById('wolacz-global-panel').dataset.compact==='false');if(!options.si)assert.equal(await panel.getAttribute('data-opacity-lvl'),'4');
 if(options.theme&&!options.dock)await panel.screenshot({path:'/workspace/scratch/wolacz-native-window.png'});
 await page.setViewportSize({width:220,height:320});await page.evaluate(()=>dispatchEvent(new Event('resize')));const box=await panel.boundingBox();assert(box.x>=0&&box.y>=0&&box.x+box.width<=221);
 assert.deepEqual(errors,[]);await page.close();console.log('PASS Wołacz window',options);
}console.log('PASS native/SI frames, theme, dock, opacity, header drag and saved position, compact state, one game request per click, cooldown, restart and small viewport.');}
finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
