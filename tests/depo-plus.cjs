const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const {uiProbe,verifyUiIsolation}=require('./margolab-ui-probe.cjs');
const source=fs.readFileSync(path.join(root,'gogatki/modules/depo-plus.js'),'utf8');
const adapter=fs.readFileSync(path.join(root,'sources/shared/margolab-ui-context.js'),'utf8')+'\n'+['panel.js','runtime.js'].map(name=>fs.readFileSync(path.join(root,'sources/depo-plus',name),'utf8')).join('\n');
const bundle=JSON.parse(fs.readFileSync(path.join(root,'sources/depo-plus/margolab-bundle.json'),'utf8'));
const original=fs.readFileSync(path.join(root,'margolab-lokalne.user.js'),'utf8');
const begin=original.indexOf('const INLINE_BUNDLES = ')+'const INLINE_BUNDLES = '.length;
assert.deepEqual(bundle,JSON.parse(original.slice(begin,original.indexOf('\n',begin)).trim().replace(/;$/,''))['deposit-plus'],'Native engine remains unchanged');
const marker='\nstartMargoLabDepo(';
assert.deepEqual(JSON.parse(source.slice(source.lastIndexOf(marker)+marker.length,source.lastIndexOf(');\n    }'))),bundle);
const catalogue=JSON.parse(fs.readFileSync(path.join(root,'gogatki/catalogue.json'),'utf8'));
assert(catalogue.modules.find(m=>m.id==='depo-plus').url.split('&')[0].endsWith('?v=2.2.1'));
const dockSource=fs.readFileSync(path.join(root,'gogatki/dock.js'),'utf8');
const fakeBundle={context:'page',version:'fixture',code:`
 if(__mlApiGet!==undefined)throw Error('Unexpected account bridge');
 fixture.runs=(fixture.runs||0)+1;let enabled=false;
 fixture.migratedSettings=JSON.parse(localStorage.getItem('margolab'));
 let frame=null,visible=false;
 const entry={id:'deposit-plus',toggle:{get:()=>enabled,set:v=>{enabled=v;}},onClick(){
  if(!frame){frame=document.createElement('div');frame.id='ml-deposit-plus-panel';frame.className='ml-window';window.fixture.frame=frame;
  frame.innerHTML='<div class="lf-content"><div class="checkbox-custom"><input type="checkbox" id="fixture-enable"><label class="c-checkbox__label" for="fixture-enable">Włączony</label></div></div>';
  const check=frame.querySelector('input');check.checked=enabled;check.addEventListener('change',()=>{enabled=check.checked;});}
  visible=!visible;frame.style.display=visible?'block':'none';if(visible)document.body.append(frame);
 }};
 window.__mlAddonList.entries['deposit-plus']=entry;window.fixture.entry=entry;
 const set=Engine.widgetManager.getDefaultWidgetSet();set['ml-addons-list']={txt:'MargoLab'};set['ml-deposit-plus']={txt:'Depozyt+'};
 Engine.widgetManager.createOneWidget('ml-addons-list');Engine.widgetManager.createOneWidget('ml-deposit-plus');
 const manager=document.createElement('div');manager.className='ml-window';manager.id='ml-addons-list';manager.innerHTML='<div class="header-label"><div class="text">MargoLab</div></div>';document.body.append(manager);window.fixture.manager=manager;
`};
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 let scenarios=0;
 try{
  async function fixture(options={}){
   const page=await browser.newPage({viewport:{width:1000,height:700}}),errors=[];
   page.setDefaultTimeout(6000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<body><div class="main-buttons-container"></div></body>'}));
   await page.goto('https://fixture.margonem.pl/');
   let testSource=options.capture?source.replace('panel.connect(entry)','(page.fixture.entry=entry,page.fixture.originalOpen=entry.onClick,panel.connect(entry))'):source;
   if(options.probe)testSource=testSource.replace('new Function(...names,bundle.code)','new Function(...names,'+JSON.stringify(uiProbe)+'+"\\n"+bundle.code)');
   await page.evaluate(({adapter,fakeBundle,source,dockSource,options})=>{
    window.unsafeWindow=window;window.store=options.saved||{};window.GM_getValue=(key,fallback)=>store[key]??fallback;window.GM_setValue=(key,value)=>{store[key]=structuredClone(value);};
    for(const [key,value]of Object.entries(options.storage||{}))localStorage.setItem(key,value);
    window.fixture={widgets:[],defaultSet:{normal:{txt:'Gra'}},menuCalls:0};window.stats={widgets:fixture.widgets,defaultSet:fixture.defaultSet,queries:[]};
    if(options.probe){window.foreignManager=document.createElement('div');foreignManager.id='ml-addons-list';foreignManager.className='ml-window';foreignManager.textContent='MargoLab innego skryptu';foreignManager.style.display='none';document.body.append(foreignManager);}
    const manager={getDefaultWidgetSet(){return fixture.defaultSet;},createOneWidget(...args){fixture.widgets.push({args,correctThis:this===manager});return 42;},getWidgetsSlots(){return {widgets:{main:[]}};}};
    fixture.nativeGet=manager.getDefaultWidgetSet;fixture.nativeCreate=manager.createOneWidget;
    window.readyEngine=()=>{window.Engine={interface:{showPopupMenu(){fixture.menuCalls++;return 42;}},apiData:{},hero:{d:{id:123}},items:{},widgetManager:manager};};
    if(options.ready!==false)readyEngine();
    if(options.external)window.__mlAddonList={entries:{'deposit-plus':{external:true}},owner:true};
    if(options.dock)new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dockSource)({register:v=>{window.__gogatkiTileDock=v.create();}},window,GM_getValue,GM_setValue);
    window.launch=()=>options.native?new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:m=>m.start()},window,GM_getValue,GM_setValue):new Function('unsafeWindow','GM_getValue','GM_setValue','bundle',adapter+'\nreturn startMargoLabDepo(bundle);')(window,GM_getValue,GM_setValue,fakeBundle);
    launch();
   },{adapter,fakeBundle,source:testSource,dockSource,options});
   const host=page.locator('#gogatki-depo-plus');
   return {page,host,async open(){await host.getByRole('button',{name:'Depo+ — rozwiń lub zwiń',exact:true}).click();},async done(){
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
    assert.deepEqual(errors,[],'No browser errors');assert.equal(await host.count(),0,'Host cleanup');
    assert.equal(await page.evaluate(()=>!window.Engine || Engine.widgetManager.createOneWidget===fixture.nativeCreate),true,'Widget API restored');
    scenarios++;await page.close();
   }};
  }
  {
   const f=await fixture(),p=f.page;
   assert.equal(await p.evaluate(()=>__gogatkiDepoPlus.state),'loaded');
   assert.equal(await p.evaluate(()=>fixture.runs),1);
   assert.deepEqual(await p.evaluate(()=>Object.keys(fixture.defaultSet)),['normal'],'Native launcher definitions stay isolated');
   assert.deepEqual(await p.evaluate(()=>fixture.widgets),[],'No MargoLab launcher or depot widget created');
   assert.equal(await p.evaluate(()=>!fixture.manager.isConnected),true,'Owned shared manager is suppressed at startup');
   assert.equal(await p.evaluate(()=>Engine.widgetManager.createOneWidget===fixture.nativeCreate),true,'The game widget API is never patched');
   assert.equal(await p.locator('#ml-deposit-plus-panel').count(),0,'Native frame is removed');
   assert.deepEqual(await f.host.evaluate(n=>[n.offsetWidth,n.offsetHeight]),[28,28]);
   await f.open();assert.equal(await f.host.getByLabel('Włączony',{exact:true}).isChecked(),true);
   await f.host.getByLabel('Włączony',{exact:true}).uncheck();
   assert.equal(await p.evaluate(()=>fixture.entry.toggle.get()),false,'Native setting listener survives reparenting');
   assert.equal(await p.evaluate(()=>store['depo-plus:standalone:v1'].enabled),false,'Gogatki activation preference persists');
   const saved=await p.evaluate(()=>structuredClone(store));
   await p.evaluate(()=>launch());assert.equal(await p.evaluate(()=>fixture.runs),1,'No duplicate module');
   assert.equal(await p.evaluate(()=>Engine.widgetManager.createOneWidget('normal')),42,'Other widgets pass through');
   assert.equal(await p.evaluate(()=>fixture.widgets[0].correctThis),true);
   assert.equal(await p.evaluate(()=>Engine.widgetManager.getDefaultWidgetSet().normal.txt),'Gra');
   await p.evaluate(()=>{const node=document.createElement('div');node.className='ml-window';node.innerHTML='<div class="header-label"><div class="text">MargoLab</div></div>';node.id='fixture-restored-manager';document.body.append(node);});
   assert.equal(await p.locator('#fixture-restored-manager').count(),1,'Foreign MargoLab windows are not removed');
   await f.host.getByRole('button',{name:'Depo+ — rozwiń lub zwiń',exact:true}).click({button:'right'});
   await p.evaluate(()=>{fixture.frame.style.display='block';});
   await p.waitForFunction(()=>!document.getElementById('gogatki-depo-plus').shadowRoot.querySelector('.panel').classList.contains('collapsed'));
   await f.host.getByRole('button',{name:'Depo+ — rozwiń lub zwiń',exact:true}).click({button:'right'});
   await p.evaluate(()=>{fixture.frame.style.display='none';});
   assert.equal(await f.host.locator('.panel').evaluate(n=>n.classList.contains('collapsed')),true,'A native close callback never opens the settings');
   await f.done();
   const restored=await fixture({saved});await restored.open();assert.equal(await restored.host.getByLabel('Włączony',{exact:true}).isChecked(),false);await restored.done();
  }
  {
   const f=await fixture({ready:false});assert.equal(await f.page.evaluate(()=>fixture.runs||0),0);
   await f.page.evaluate(()=>readyEngine());await f.page.waitForFunction(()=>fixture.runs===1);await f.done();
  }
  {
   const f=await fixture({ready:false});await f.page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));await f.page.evaluate(()=>readyEngine());
   assert.equal(await f.page.evaluate(()=>fixture.runs||0),0);await f.done();
  }
  {
   const f=await fixture({external:true});assert.equal(await f.page.evaluate(()=>fixture.runs||0),0);
   assert.equal(await f.page.evaluate(()=>__gogatkiDepoPlus.state),'external');assert.equal(await f.page.evaluate(()=>__mlAddonList.entries['deposit-plus'].external),true);await f.done();
  }
  {
   const f=await fixture({dock:true}),tile=f.page.locator('[data-gogatki-dock-item="gogatki-depo-plus"]');
   await tile.waitFor();await tile.click();assert.equal(await f.host.getByLabel('Włączony',{exact:true}).isVisible(),true);await f.done();
  }
  {
   const legacy=JSON.stringify({account:{token:'fixture-only'},addons:{'deposit-plus':{delay:175},other:{enabled:true}}});
   const f=await fixture({storage:{margolab:legacy}});
   assert.deepEqual(await f.page.evaluate(()=>fixture.migratedSettings),{addons:{'deposit-plus':{delay:175}}},'Only depot preferences migrate into the private storage');
   assert.equal(await f.page.evaluate(()=>localStorage.getItem('margolab')),legacy,'Migration preserves the original storage');
   await f.done();
  }
  {
   const f=await fixture({native:true,capture:true,probe:true}),p=f.page;
   assert.equal(await p.evaluate(()=>__gogatkiDepoPlus.state),'loaded','Real native module connects to standalone panel');
   assert.equal(await p.locator('#ml-deposit-plus-panel').count(),0);
   await f.open();await verifyUiIsolation(p);
   const enabled=f.host.getByLabel('Włączony',{exact:true}),automatic=f.host.getByLabel(/Łącz automatycznie po wrzuceniu/);
   assert.equal(await enabled.isChecked(),true);
   assert.equal(await p.evaluate(()=>fixture.entry.toggle.get()),true,'Closing the old native frame keeps depot features enabled');
   await automatic.check();assert.equal(await automatic.isChecked(),true);
   await f.host.locator('.ni-input input').fill('175');
   await f.host.locator('.ni-input input').dispatchEvent('change');
   await enabled.uncheck();assert.equal(await p.evaluate(()=>fixture.entry.toggle.get()),false);
   assert.equal(await p.evaluate(()=>store['depo-plus:standalone:v1'].enabled),false);
   const persisted=await p.evaluate(()=>({saved:structuredClone(store),storage:Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)]))}));
   for(const method of ['public','cached','cached','cached','cached']){
    await f.host.locator('.close-button-corner-decor > button.close-button').click();
    await p.evaluate(method=>{const entry=fixture.entry;if(method==='public')entry.onClick();else fixture.originalOpen.call(entry);},method);
    await p.waitForFunction(()=>!GogatkiWindows.root(document.getElementById('gogatki-depo-plus')).querySelector('.panel').classList.contains('collapsed')&&!document.getElementById('ml-deposit-plus-panel'));
    assert.equal(await enabled.isVisible(),true,method+' opening routes to complete Gogatki settings');
    assert.equal(await f.host.locator('input').count(),3,'Settings remain intact after repeated native open/close callbacks');
   }
   assert.equal(await p.evaluate(()=>Engine.interface.showPopupMenu([],{})),42,'Game menu remains callable');
   await p.waitForTimeout(1100);assert.deepEqual(await p.evaluate(()=>fixture.widgets),[],'Native framework does not add a MargoLab widget');
   await f.host.screenshot({path:'/workspace/scratch/depo211-reopen.png'});
   await f.done();
   const restored=await fixture({native:true,...persisted});
   assert.equal(await restored.host.getByLabel('Włączony',{exact:true}).isChecked(),false);
   assert.equal(await restored.host.getByLabel(/Łącz automatycznie po wrzuceniu/).isChecked(),true,'Moved native controls retain native persistence across reloads');
   assert.equal(await restored.host.locator('.ni-input input').inputValue(),'175','Native move delay persists');
   await restored.done();
  }
  console.log('PASS Depo+ standalone: unchanged native engine, own settings/dock, no MargoLab launchers, control persistence, duplicate/external handling and cleanup; '+scenarios+' scenarios.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
