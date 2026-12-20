const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../gogatki/modules/backpack.js'),'utf8');
const dock=fs.readFileSync(path.join(__dirname,'../gogatki/dock.js'),'utf8');
// Exercise the adapter's public window/document bindings from inside its native
// wrapper, without inspecting or changing the embedded engine implementation.
const uiProbe=`
window.stats.bridge={
 aliases:[window.window===window,window.self===window,window.top===window,window.parent===window,window.globalThis===window,globalThis===window,document.defaultView===window],
 foreignLookup:document.getElementById('ml-addons-list'),foreignQuery:document.querySelector('#ml-addons-list'),
 frames:[],
 create(nested=false,delayed=false){
  const holder=document.createElement('div');
  if(nested)holder.innerHTML='<div class="c-window ml-window" id="ml-addons-list"><div class="header-label"><div class="text">MargoLab</div></div></div>';
  else{holder.className='c-window ml-window';holder.id=delayed?'fixture-late-title':'ml-addons-list';holder.innerHTML='<div class="header-label"><div class="text">'+(delayed?'':'MargoLab')+'</div></div>';}
  const frame=nested?holder.firstElementChild:holder;frame.style.display='block';document.body.append(holder);window.stats.bridge.frames.push(frame);
  if(!delayed)frame.privateLookup=document.getElementById('ml-addons-list')===frame&&document.querySelector('#ml-addons-list')===frame;
 },
 restore(index){const frame=window.stats.bridge.frames[index];frame.style.display='block';document.body.append(frame);},
 title(index){window.stats.bridge.frames[index].querySelector('.text').textContent='MargoLab';},
 widget(){globalThis.Engine.widgetManager.getDefaultWidgetSet()['ml-addons-list']={txt:'MargoLab'};globalThis.Engine.widgetManager.createOneWidget('ml-addons-list');}
};
window.addEventListener('backpack-probe-window',function(){window.stats.bridge.windowThisPrivate=this===window;this.Engine.widgetManager.createOneWidget('ml-addons-list');});
document.addEventListener('backpack-probe-document',function(){window.stats.bridge.documentThisPrivate=this===document;window.stats.bridge.eventLookup=this.getElementById('ml-addons-list');});
setTimeout(function(){window.stats.bridge.timerThisPrivate=this===window;},0);
`;
async function fixture(browser,options={}){
 const page=await browser.newPage({viewport:{width:1000,height:800}}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<main id="interface-layer"></main>'}):r.abort());
 await page.goto('https://fixture.margonem.pl/');requests.length=0;
 if(process.env.MARGONEM_CSS)await page.addStyleTag({content:fs.readFileSync(process.env.MARGONEM_CSS,'utf8')});
 const testSource=options.probe?source.replace('const __mlApiGet=undefined;','const __mlApiGet=undefined;\n'+uiProbe):source;
 await page.evaluate(({source,dock,options})=>{
  const noop=()=>{};window.unsafeWindow=window;window.saved={};window.GM_getValue=(k,d)=>saved[k]??d;window.GM_setValue=(k,v)=>saved[k]=structuredClone(v);
  localStorage.setItem('margolab','foreign-settings');window.__mlAddonList={sentinel:true,entries:{foreign:{title:'Inny dodatek'}}};window.foreignRegistry=__mlAddonList;
  window.stats={queries:[],alerts:[],menus:[],defaultSet:{native:{title:'Gra'}},widgets:[],events:new Map(),frames:[]};
  window.foreignFrame=document.createElement('div');foreignFrame.id='ml-backpack-panel';foreignFrame.textContent='Okno innego skryptu';document.body.append(foreignFrame);
  if(options.probe){window.foreignManager=document.createElement('div');foreignManager.id='ml-addons-list';foreignManager.className='ml-window';foreignManager.textContent='MargoLab innego skryptu';foreignManager.style.display='none';document.body.append(foreignManager);}
  const observer=new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n instanceof Element&&/^ml-backpack-(panel|settings)$/.test(n.id)&&n!==foreignFrame)stats.frames.push(n)});observer.observe(document.body,{childList:true});
  window.API={addCallbackToEvent:(name,fn)=>{if(!stats.events.has(name))stats.events.set(name,new Set());stats.events.get(name).add(fn)},removeCallbackToEvent:(name,fn)=>stats.events.get(name)?.delete(fn)};
  window.mAlert=function(...args){stats.alerts.push(args);return 71};window.message=noop;
  window._g=function(query,callback){stats.queries.push(query);callback?.({e:'ok'})};
  window.hero={id:100,nick:'Tester',lvl:150,prof:'w',x:10,y:10};window.g={item:{},npc:{},other:{},lock:{check:()=>false,add:noop,remove:noop}};
  function jq(s){const nodes=typeof s==='string'?[...document.querySelectorAll(s)]:s instanceof Element?[s]:[];const out={length:nodes.length,find:t=>jq(t),on:noop,off:noop,css:noop,attr:()=>null,is:()=>true,each:fn=>nodes.forEach((e,i)=>fn(i,e)),get:i=>nodes[i],first:()=>jq(nodes[0]),append:x=>{for(const n of nodes)n.append(x instanceof Element?x:document.createTextNode(String(x)))}};nodes.forEach((n,i)=>out[i]=n);return out}
  window.$=window.jQuery=s=>{let proxy;proxy=new Proxy(jq(s),{get(o,k){if(k in o)return o[k];return (...args)=>{stats.jqCalls??=[];stats.jqCalls.push(String(k));if(['hide','slideUp','show','slideDown'].includes(k)){for(let i=0;i<o.length;i++)o[i].style.display=['hide','slideUp'].includes(k)?'none':'';for(const arg of args)if(typeof arg==='function')arg.call(o[0])}return proxy}}});return proxy};
  window.items={};window.makeEngine=()=>({allInit:true,hero:{d:hero},map:{d:{id:1,name:'Mapa'}},apiData:{},interface:{get$interfaceLayer:()=>$('#interface-layer'),showPopupMenu:function(...args){stats.menuThis=this;stats.menus.push(args);return 72}},items:{fetchLocationItems:loc=>Object.values(items).filter(i=>i.loc===loc),getItemById:id=>items[id]},communication:{parseJSON:p=>p},lock:g.lock,bags:[],heroEquipment:{getHItems:()=>items,getActiveBag:()=>0,getFreeSlots:()=>42,alertWindow:()=>73},widgetManager:{getDefaultWidgetSet:()=>stats.defaultSet,createOneWidget:(...a)=>stats.widgets.push(a)}});
  if(!options.si)window.Engine=makeEngine();
  window.originalMenu=window.Engine?.interface.showPopupMenu;
  window.install=()=>new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:d=>d.start()},window,GM_getValue,GM_setValue);
  window.installDock=()=>new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dock)({register:d=>window.__gogatkiTileDock=d.create()},window,GM_getValue,GM_setValue);
  install();
 },{source:testSource,dock,options});
 const host=page.locator('#gogatki-backpack'),gear=host.locator('.gear');
 const open=async()=>{if(await host.locator('.panel').evaluate(e=>e.classList.contains('collapsed')))await gear.click()};
 const ready=async()=>{await host.locator('.native-settings .button').first().waitFor({state:'attached'});await open()};
 return{page,host,gear,open,ready,errors,requests,async done(){await page.evaluate(()=>window.__gogatkiBackpack?.destroy());assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(url=>!new URL(url).pathname.startsWith('/img/gui/')),[]);await page.close()}};
}
module.exports={fixture};
if(require.main===module)(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const f=await fixture(browser);const {page,host,gear}=f;await f.ready();
  assert.equal(await host.locator('.panel').evaluate(e=>e.getBoundingClientRect().width),242);
  assert.equal(await host.locator('.native-settings input[type=checkbox]').count(),1);
  assert.equal(await host.locator('.native-configuration input[type=checkbox]').count(),8);
  assert.doesNotMatch(await host.locator('.native-configuration').textContent(),/Włączony/);
  assert.deepEqual(await page.evaluate(()=>stats.queries),[],'No item operation on startup');
  assert.equal(await page.evaluate(()=>__mlAddonList===foreignRegistry&&__mlAddonList.sentinel&&!__mlAddonList.entries.backpack),true);
  assert.equal(await page.evaluate(()=>foreignFrame.isConnected&&foreignFrame.textContent==='Okno innego skryptu'),true);
  assert.deepEqual(await page.evaluate(()=>Object.keys(stats.defaultSet)),['native']);assert.deepEqual(await page.evaluate(()=>stats.widgets),[]);
  assert.equal(await page.evaluate(()=>Engine.interface.showPopupMenu!==originalMenu),true);
  await host.getByRole('button',{name:'Typ',exact:true}).click();
  await page.getByText('Nazwa',{exact:true}).click();
  assert.equal(await host.locator('.menu-option').first().textContent(),'Nazwa');
  await host.getByLabel(/Wszystkie torby/).check();
  await host.locator('.configuration summary').click();
  const delay=host.locator('.native-configuration .ni-input input');await delay.fill('250');await delay.dispatchEvent('change');
  const config=await page.evaluate(()=>JSON.parse(saved['backpack:engine:v1']['local:margolab']).addons.backpack.config);
  assert.equal(config.k1,'name');assert.equal(config.allBags,true);assert.equal(config.moveDelay,250);
  assert.equal(config.autoOpen,false);assert.equal(config.autoDestroy,false);
  await host.getByLabel(/Automatyczne otwieranie skrzynek po zdobyciu/).check();
  assert.equal(await host.locator('.native-configuration .lf-fields-container').evaluate(e=>e.classList.contains('disabled')),false);
  await host.getByLabel(/Skrzynki z Otchłani/).check();
  await host.getByLabel(/Automatyczne otwieranie skrzynek po zdobyciu/).uncheck();
  assert.equal(await host.locator('.native-configuration .lf-fields-container').evaluate(e=>e.classList.contains('disabled')),true);
  await host.locator('.configuration summary').click();
  for(const name of ['Sortuj','Połącz stosy','Wypij mikstury z expem','Otwórz skrzynki','Zniszcz nieaktywne']){
   await host.getByRole('button',{name,exact:true}).click();await page.waitForTimeout(100);
  }
  assert.ok(await page.evaluate(()=>stats.alerts.length>=5),'Empty-inventory actions reach the native engine');
  assert.deepEqual(await page.evaluate(()=>stats.queries),[],'Empty inventory cannot cause item requests');
  await page.evaluate(()=>{
   items[1002]={id:1002,name:'Mikstura doświadczenia',cl:16,loc:'g',x:0,y:0,st:0,issetExpaddStat:()=>true,getAmount:()=>1};
   window._g=function(query,callback){stats.requestThis=this===window;stats.queries.push(query);delete items[1002];callback?.({e:'ok'})};
  });
  await host.getByRole('button',{name:'Wypij mikstury z expem',exact:true}).click();
  assert.match(await page.evaluate(()=>stats.alerts.at(-1)[0]),/Mikstury do wypicia: 1/);
  assert.deepEqual(await page.evaluate(()=>stats.queries),[],'Using a potion requires the original confirmation');
  await page.evaluate(()=>stats.alerts.at(-1)[1][0].callback());
  await page.waitForFunction(()=>stats.queries.length===1);
  assert.deepEqual(await page.evaluate(()=>stats.queries),['moveitem&st=1&id=1002']);
  assert.equal(await page.evaluate(()=>stats.requestThis),true);
  const result=await page.evaluate(()=>Engine.interface.showPopupMenu([['Zamknij',()=>{}]],{target:document.getElementById('interface-layer')}));
  assert.equal(result,72);assert.equal(await page.evaluate(()=>stats.menuThis===Engine.interface),true);
  await page.evaluate(()=>install());assert.equal(await host.count(),1);
  await gear.dispatchEvent('contextmenu');await page.evaluate(()=>installDock());
  await page.waitForFunction(()=>__gogatkiTileDock?.isDocked(document.getElementById('gogatki-backpack')));
  const tile=page.locator('#gogatki-tile-dock').getByRole('button',{name:/Backpack/});assert.equal(await tile.count(),1);
  await tile.click();assert.equal(await host.getByRole('button',{name:'Sortuj',exact:true}).isVisible(),true);await tile.click();
  await page.evaluate(()=>{const frame=stats.frames.find(f=>f.id==='ml-backpack-panel');frame.style.display='block';document.body.append(frame)});
  await page.waitForFunction(()=>!GogatkiWindows.root(document.getElementById('gogatki-backpack')).querySelector('.panel').classList.contains('collapsed'));
  assert.equal(await host.locator('.native-settings .menu-option').count(),4,'Cached native openings keep the complete moved controls');
  assert.equal(await page.evaluate(()=>stats.frames.filter(n=>n.isConnected).length),0);
  await page.evaluate(()=>{const frame=stats.frames.find(f=>f.id==='ml-backpack-settings');frame.style.display='block';document.body.append(frame)});
  await page.waitForFunction(()=>GogatkiWindows.root(document.getElementById('gogatki-backpack')).querySelector('.configuration').open);
  assert.equal(await host.locator('.native-configuration input[type=checkbox]').count(),8);
  await page.evaluate(()=>{window.__gogatkiTileDock?.destroy();delete window.__gogatkiTileDock;window.__gogatkiBackpack.destroy()});
  assert.equal(await page.evaluate(()=>Engine.interface.showPopupMenu===originalMenu),true);
  assert.equal(await page.evaluate(()=>localStorage.getItem('margolab')),'foreign-settings');
  assert.equal(await page.evaluate(()=>foreignFrame.isConnected),true);
  await page.evaluate(()=>install());await f.ready();
  assert.equal(await host.locator('.menu-option').first().textContent(),'Nazwa');assert.equal(await host.getByLabel(/Wszystkie torby/).isChecked(),true);
  assert.equal(await delay.inputValue(),'250');
  await page.setViewportSize({width:230,height:500});await page.waitForTimeout(100);
  const rect=await host.boundingBox();assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=231&&rect.y+rect.height<=501);
  await f.done();
  const isolated=await fixture(browser,{probe:true});await isolated.ready();
  assert.deepEqual(await isolated.page.evaluate(()=>stats.bridge.aliases),[true,true,true,true,true,true,true],'All native window aliases use the private UI bindings');
  assert.equal(await isolated.page.evaluate(()=>stats.bridge.foreignLookup===null&&stats.bridge.foreignQuery===null),true,'Shared native IDs cannot select another script’s MargoLab panel');
  await isolated.page.evaluate(()=>{window.dispatchEvent(new Event('backpack-probe-window'));document.dispatchEvent(new Event('backpack-probe-document'));});
  await isolated.page.waitForFunction(()=>stats.bridge.timerThisPrivate!==undefined);
  assert.deepEqual(await isolated.page.evaluate(()=>[stats.bridge.windowThisPrivate,stats.bridge.documentThisPrivate,stats.bridge.timerThisPrivate]),[true,true,true],'Events and timers retain the private UI context');
  assert.equal(await isolated.page.evaluate(()=>stats.bridge.eventLookup),null,'Document event callbacks cannot open foreign manager windows');
  await isolated.page.evaluate(()=>{stats.bridge.widget();stats.bridge.create();});
  await isolated.page.waitForFunction(()=>!stats.bridge.frames[0].isConnected);
  await isolated.page.evaluate(()=>stats.bridge.create(true));
  await isolated.page.waitForFunction(()=>stats.bridge.frames.every(node=>!node.isConnected));
  assert.equal(await isolated.page.evaluate(()=>stats.bridge.frames.every(node=>node.privateLookup)),true,'Module UI queries select its own duplicate IDs');
  await isolated.page.evaluate(()=>stats.bridge.restore(1));
  await isolated.page.waitForFunction(()=>!stats.bridge.frames[1].isConnected);
  await isolated.page.evaluate(()=>stats.bridge.create(false,true));
  await isolated.page.evaluate(()=>stats.bridge.title(2));
  await isolated.page.waitForFunction(()=>!stats.bridge.frames[2].isConnected);
  assert.deepEqual(await isolated.page.evaluate(()=>stats.widgets),[],'Global aliases cannot register a MargoLab widget');
  assert.deepEqual(await isolated.page.evaluate(()=>Object.keys(stats.defaultSet)),['native']);
  assert.equal(await isolated.page.evaluate(()=>foreignManager.isConnected&&foreignManager.style.display==='none'&&foreignManager.textContent==='MargoLab innego skryptu'),true,'Foreign MargoLab windows are preserved');
  assert.equal(await isolated.host.getByRole('button',{name:'Sortuj',exact:true}).isVisible(),true);
  assert.deepEqual(await isolated.page.evaluate(()=>stats.queries),[],'UI isolation does not trigger item operations');
  await isolated.done();
  const si=await fixture(browser,{si:true});await si.open();assert.match(await si.host.locator('.notice').textContent(),/NI/);
  await si.page.evaluate(()=>{window.Engine=makeEngine();window.originalMenu=Engine.interface.showPopupMenu});await si.ready();assert.equal(await si.host.locator('.menu-option').count(),4);await si.done();
  console.log('PASS Backpack: native panels, global settings, sorting menus, empty operations, confirmed item request, defaults, isolated widgets, foreign ownership, dock, cached windows, restart, late NI/SI and cleanup.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
