const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../gogatki/modules/booster-plus.js'),'utf8');
const dock=fs.readFileSync(path.join(__dirname,'../gogatki/dock.js'),'utf8');
const {uiProbe,verifyUiIsolation}=require('./margolab-ui-probe.cjs');
async function fixture(browser,options={}){
 const page=await browser.newPage({viewport:{width:1000,height:800}}),errors=[],requests=[];page.setDefaultTimeout(6000);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<main id="interface-layer"></main>'}):r.abort());
 await page.goto('https://fixture.margonem.pl/');requests.length=0;
 if(process.env.MARGONEM_CSS)await page.addStyleTag({content:fs.readFileSync(process.env.MARGONEM_CSS,'utf8')});
 const testSource=options.probe?source.replace('const __mlApiGet=undefined;','const __mlApiGet=undefined;\n'+uiProbe):source;
 await page.evaluate(({source,dock,options})=>{
  const noop=()=>{};window.unsafeWindow=window;window.saved=options.saved || {};window.GM_getValue=(k,d)=>saved[k]??d;window.GM_setValue=(k,v)=>saved[k]=structuredClone(v);
  localStorage.setItem('margolab','foreign-settings');window.__mlAddonList={sentinel:true,entries:{foreign:{title:'Inny dodatek'}}};window.foreignRegistry=__mlAddonList;
  window.stats={queries:[],alerts:[],menus:[],defaultSet:{native:{title:'Gra'}},widgets:[],events:new Map(),frames:[]};
  window.foreignFrame=document.createElement('div');foreignFrame.id='ml-margo-booster-panel';foreignFrame.textContent='Okno innego skryptu';document.body.append(foreignFrame);
  if(options.probe){window.foreignManager=document.createElement('div');foreignManager.id='ml-addons-list';foreignManager.className='ml-window';foreignManager.textContent='MargoLab innego skryptu';foreignManager.style.display='none';document.body.append(foreignManager);}
  const observer=new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n instanceof Element&&/^ml-booster-plus-(panel|settings)$/.test(n.id)&&n!==foreignFrame)stats.frames.push(n)});observer.observe(document.body,{childList:true});
  window.API={addCallbackToEvent:(name,fn)=>{if(!stats.events.has(name))stats.events.set(name,new Set());stats.events.get(name).add(fn)},removeCallbackToEvent:(name,fn)=>stats.events.get(name)?.delete(fn)};
  window.mAlert=function(...args){stats.alerts.push(args);return 71};window.message=noop;
  window._g=function(query,callback){stats.queries.push(query);callback?.({e:'ok'})};
  window.hero={id:100,nick:'Tester',lvl:150,prof:'w',x:10,y:10};window.g={item:{},npc:{},other:{},lock:{check:()=>false,add:noop,remove:noop}};
  function jq(s){const nodes=typeof s==='string'?[...document.querySelectorAll(s)]:s instanceof Element?[s]:[];const out={length:nodes.length,find:t=>jq(t),on:noop,off:noop,css:noop,attr:()=>null,is:()=>true,each:fn=>nodes.forEach((e,i)=>fn(i,e)),get:i=>nodes[i],first:()=>jq(nodes[0]),append:x=>{for(const n of nodes)n.append(x instanceof Element?x:document.createTextNode(String(x)))}};nodes.forEach((n,i)=>out[i]=n);return out}
  window.$=window.jQuery=s=>{let proxy;proxy=new Proxy(jq(s),{get(o,k){if(k in o)return o[k];return (...args)=>{stats.jqCalls??=[];stats.jqCalls.push(String(k));if(['hide','slideUp','show','slideDown'].includes(k)){for(let i=0;i<o.length;i++)o[i].style.display=['hide','slideUp'].includes(k)?'none':'';for(const arg of args)if(typeof arg==='function')arg.call(o[0])}return proxy}}});return proxy};
  window.items={};window.originalRaf=requestAnimationFrame;window.originalCancel=cancelAnimationFrame;window.originalDraw=function(...args){stats.draws=(stats.draws||0)+1;stats.drawThis=this;stats.drawArgs=args;if(stats.sceneLoop)stats.nextFrame=requestAnimationFrame(Engine.renderer.draw);return 74};window.originalMini=function(){stats.miniDraws=(stats.miniDraws||0)+1;return 75};window.makeEngine=()=>({renderer:Object.create({draw:originalDraw}),miniMapController:{handHeldMiniMapController:{updateAndDraw:originalMini}},setCTXScaleMode:()=>{},settingsStorage:{sendRequest:(...args)=>{stats.settingsRequests??=[];stats.settingsRequests.push(args)}},allInit:true,hero:{d:hero,getIdleTime:()=>0},map:{d:{id:1,name:'Mapa'}},apiData:{},interface:{get$interfaceLayer:()=>$('#interface-layer'),showPopupMenu:function(...args){stats.menuThis=this;stats.menus.push(args);return 72}},items:{fetchLocationItems:loc=>Object.values(items).filter(i=>i.loc===loc),getItemById:id=>items[id]},communication:{parseJSON:p=>p},lock:g.lock,bags:[],heroEquipment:{getHItems:()=>items,getActiveBag:()=>0,getFreeSlots:()=>42,alertWindow:()=>73},widgetManager:{getWidgetsSlots:()=>({}),getDefaultWidgetSet:()=>stats.defaultSet,createOneWidget:(...a)=>stats.widgets.push(a)}});
  if(!options.si)window.Engine=makeEngine();if(options.external)__mlAddonList.entries['margo-booster']={toggle:{get:()=>true}};
  window.originalMenu=window.Engine?.interface.showPopupMenu;
  window.install=()=>new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:d=>d.start()},window,GM_getValue,GM_setValue);
  window.installDock=()=>new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dock)({register:d=>window.__gogatkiTileDock=d.create()},window,GM_getValue,GM_setValue);
  install();
 },{source:testSource,dock,options});
 const host=page.locator('#gogatki-booster-plus'),gear=host.locator('.gear');
 const open=async()=>{if(await host.locator('.panel').evaluate(e=>e.classList.contains('collapsed')))await gear.click()};
 const ready=async()=>{await host.locator('.native-settings input').first().waitFor({state:'attached'});await open()};
 return{page,host,gear,open,ready,errors,requests,async done(){await page.evaluate(()=>window.__gogatkiBoosterPlus?.destroy());assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(url=>!new URL(url).pathname.startsWith('/img/gui/')),[]);await page.close()}};
}
module.exports={fixture};
if(require.main===module)(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const f=await fixture(browser);await f.ready();
  const {page,host}=f;
  assert.equal(await host.locator('.panel').evaluate(n=>n.getBoundingClientRect().width),242);
  assert.equal(await host.locator('.native-settings input[type=checkbox]').count(),10);
  assert.equal(await host.locator('.native-settings .ni-input input').count(),8);
  assert.deepEqual(await page.evaluate(()=>stats.queries),[]);
  assert.deepEqual(await page.evaluate(()=>Object.keys(stats.defaultSet)),['native']);assert.deepEqual(await page.evaluate(()=>stats.widgets),[]);
  assert.equal(await page.evaluate(()=>foreignFrame.isConnected&&foreignFrame.textContent==='Okno innego skryptu'),true);
  assert.equal(await host.getByLabel('Włączony',{exact:true}).isChecked(),true);
  await host.getByRole('button',{name:'Zrównoważony',exact:true}).click();
  const profiles=await page.locator('[data-gogatki-booster-menu] .option').allTextContents();
  assert.ok(profiles.length>=2);
  await page.locator('[data-gogatki-booster-menu] .option').last().click();
  const inputs=host.locator('.ni-input input');await inputs.first().fill('60');await inputs.first().dispatchEvent('change');
  await host.getByLabel('Wyłącz wszystkie efekty',{exact:true}).check();
  await host.getByLabel('Wyłącz cienie i animacje',{exact:true}).check();
  await host.getByLabel('Wyostrz minimapę',{exact:true}).check();
  const persisted=await page.evaluate(()=>saved['booster-plus:engine:v1']);assert.ok(JSON.stringify(persisted).includes('60'));
  await page.evaluate(()=>install());assert.equal(await host.count(),1);
  await f.gear.dispatchEvent('contextmenu');await page.evaluate(()=>installDock());
  await page.waitForFunction(()=>__gogatkiTileDock.isDocked(document.getElementById('gogatki-booster-plus')));
  const tile=page.locator('#gogatki-tile-dock').getByRole('button',{name:/Booster\+/});assert.equal(await tile.count(),1);await tile.click();
  assert.equal(await host.getByLabel('Włączony',{exact:true}).isChecked(),true);
  await page.waitForFunction(()=>document.querySelector('[data-gogatki-dock-item="gogatki-booster-plus"]').dataset.active==='true');
  await tile.dispatchEvent('contextmenu');
  assert.equal(await host.getByLabel('Włączony',{exact:true}).isChecked(),false);
  assert.equal(await host.locator('.panel').evaluate(n=>n.classList.contains('collapsed')),false,'PPM preserves the open settings panel');
  assert.equal(await tile.evaluate(n=>getComputedStyle(n).color),'rgb(116, 131, 141)','Disabled icon stays dim while settings are open');
  await page.waitForFunction(()=>document.querySelector('[data-gogatki-dock-item="gogatki-booster-plus"]').dataset.active==='false');
  await host.getByLabel('Włączony',{exact:true}).check();
  await page.waitForFunction(()=>document.querySelector('[data-gogatki-dock-item="gogatki-booster-plus"]').dataset.active==='true');
  await host.locator('[data-gogatki-chrome] .close-button').click();
  await tile.dispatchEvent('contextmenu');
  assert.equal(await host.getByLabel('Włączony',{exact:true}).isChecked(),false);
  assert.equal(await host.locator('.panel').evaluate(n=>n.classList.contains('collapsed')),true,'PPM preserves the collapsed panel');
  await tile.dispatchEvent('contextmenu');await tile.click();
  assert.equal(await host.getByLabel('Włączony',{exact:true}).isChecked(),true);
  assert.equal(await host.getByLabel('Wyłącz wszystkie efekty',{exact:true}).isChecked(),true);
  await page.evaluate(()=>{__gogatkiTileDock.destroy();delete window.__gogatkiTileDock;__gogatkiBoosterPlus.destroy()});
  assert.equal(await page.evaluate(()=>Engine.renderer.draw===originalDraw),true);
  assert.equal(await page.evaluate(()=>requestAnimationFrame===originalRaf && cancelAnimationFrame===originalCancel),true);
  assert.equal(await page.evaluate(()=>Engine.miniMapController.handHeldMiniMapController.updateAndDraw===originalMini),true);
  assert.deepEqual(await page.evaluate(()=>saved['booster-plus:engine:v1']),persisted);
  await page.evaluate(()=>install());await f.ready();
  assert.equal(await inputs.first().inputValue(),'60');assert.equal(await host.getByLabel('Wyłącz wszystkie efekty',{exact:true}).isChecked(),true);
  await host.getByLabel('Włączony',{exact:true}).uncheck();
  await page.evaluate(()=>__gogatkiBoosterPlus.destroy());await page.evaluate(()=>install());await f.ready();
  assert.equal(await host.getByLabel('Włączony',{exact:true}).isChecked(),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('margolab')),'foreign-settings');
  await page.setViewportSize({width:230,height:500});await page.waitForTimeout(100);const rect=await host.boundingBox();assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=231&&rect.y+rect.height<=501);
  await f.done();
  // The actual engine hooks must affect renderer/minimap, not just display options.
  const performance=await fixture(browser);await performance.ready();
  await performance.page.waitForTimeout(1400);
  const fps=performance.host.locator('.ni-input input');
  for(const index of [0,1]){await fps.nth(index).fill('5');await fps.nth(index).dispatchEvent('change');}
  const result=await performance.page.evaluate(async()=>{
   stats.draws=0;stats.miniDraws=0;stats.sceneLoop=true;stats.nextFrame=requestAnimationFrame(Engine.renderer.draw);
   for(let i=0;i<30;i++)Engine.miniMapController.handHeldMiniMapController.updateAndDraw();
   await new Promise(resolve=>setTimeout(resolve,850));stats.sceneLoop=false;cancelAnimationFrame(stats.nextFrame);
   const limited=[stats.draws,stats.miniDraws];
   await new Promise(resolve=>setTimeout(resolve,1100));Engine.miniMapController.handHeldMiniMapController.updateAndDraw();
   return {limited,after:stats.miniDraws,wrapped:[requestAnimationFrame!==originalRaf,Engine.miniMapController.handHeldMiniMapController.updateAndDraw!==originalMini]};
  });
  assert.deepEqual(result.wrapped,[true,true]);assert.ok(result.limited[0]>0 && result.limited[0]<=7);assert.ok(result.limited[1]<30);assert.ok(result.after>result.limited[1]);
  await performance.host.getByLabel('Włączony',{exact:true}).uncheck();
  const unlimited=await performance.page.evaluate(async()=>{stats.draws=0;stats.sceneLoop=true;stats.nextFrame=requestAnimationFrame(Engine.renderer.draw);await new Promise(resolve=>setTimeout(resolve,850));stats.sceneLoop=false;cancelAnimationFrame(stats.nextFrame);return stats.draws});
  assert.ok(unlimited>result.limited[0]);
  await performance.done();
  const isolated=await fixture(browser,{probe:true});await isolated.ready();await verifyUiIsolation(isolated.page);await isolated.done();
  const external=await fixture(browser,{external:true});await external.open();assert.match(await external.host.locator('.notice').textContent(),/innym skrypcie/);assert.equal(await external.host.locator('.native-settings input').count(),0);assert.equal(await external.page.evaluate(()=>Engine.renderer.draw===originalDraw),true);await external.done();
  const si=await fixture(browser,{si:true});await si.open();assert.match(await si.host.locator('.notice').textContent(),/NI/);await si.page.evaluate(()=>{window.Engine=makeEngine();window.originalMenu=Engine.interface.showPopupMenu});await si.ready();assert.equal(await si.host.locator('input[type=checkbox]').count(),10);await si.done();
  console.log('PASS Booster+: native controls/profiles, global persistence, disabled state, real renderer/minimap throttling, dock/opacity frame, ownership/isolation, restart, duplicate detection, late NI/SI and cleanup.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
