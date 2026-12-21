const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixture}=require('./backpack.cjs');
const {uiProbe,verifyUiIsolation}=require('./margolab-ui-probe.cjs');
const root=path.join(__dirname,'..');
const catalogue=JSON.parse(fs.readFileSync(path.join(root,'gogatki/catalogue.json'),'utf8'));
const integrations=[];
for(const module of catalogue.modules){
 const filename=module.url.split('/').pop().split('?')[0];const code=fs.readFileSync(path.join(root,'gogatki/modules',filename),'utf8');
 if(code.includes('mlwm:')||code.includes('launchReference(')){
  integrations.push(module.id);
  assert(code.includes('function createMargoLabUiContext('),module.id+' must use the shared UI context');
 }
}
assert.deepEqual(integrations.sort(),['backpack','booster-plus','depo-plus','dymek-plus'],'Audit every active embedded MargoLab engine');
const booster=fs.readFileSync(path.join(root,'gogatki/modules/booster-plus.js'),'utf8').replace('const __mlApiGet=undefined;','const __mlApiGet=undefined;\n'+uiProbe);
const dymek=fs.readFileSync(path.join(root,'gogatki/modules/dymek-plus.js'),'utf8').replace('const __mlApiGet=undefined;','const __mlApiGet=undefined;\n'+uiProbe);
const depo=fs.readFileSync(path.join(root,'gogatki/modules/depo-plus.js'),'utf8').replace('new Function(...names,bundle.code)','new Function(...names,'+JSON.stringify(uiProbe)+'+"\\n"+bundle.code)');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const f=await fixture(browser,{probe:true});await f.ready();
  await f.page.evaluate(({dymek,depo,booster})=>{
   stats.bridges={backpack:stats.bridge};Engine.renderer={draw(){}};Engine.miniMapController={handHeldMiniMapController:{updateAndDraw(){}}};Engine.setCTXScaleMode=()=>{};Engine.settingsStorage={sendRequest(){}};Engine.hero.getIdleTime=()=>0;
   Engine.apiData.AFTER_CHARACTER_TIP_UPDATE='tip-update';Engine.canvasTip={show(){return 42;},hide(){return 43;}};Engine.others={getById(){return null;}};
   const start=source=>new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:module=>module.start()},window,GM_getValue,GM_setValue);
   start(dymek);stats.bridges.dymek=stats.bridge;
   start(depo);stats.bridges.depo=stats.bridge;start(booster);stats.bridges.booster=stats.bridge;
  },{dymek,depo,booster});
  assert.equal(await f.page.evaluate(()=>__gogatkiDepoPlus.state),'loaded');
  for(const key of ['backpack','dymek','depo','booster']){
   await f.page.evaluate(key=>{stats.bridge=stats.bridges[key];},key);
   await verifyUiIsolation(f.page);
  }
  assert.equal(await f.page.locator('#gogatki-backpack,#gogatki-dymek-plus,#gogatki-depo-plus,#gogatki-booster-plus').count(),4);
  assert.equal(await f.page.evaluate(()=>__mlAddonList===foreignRegistry&&Object.keys(__mlAddonList.entries).join(',')==='foreign'),true,'Combined modules never claim the foreign registry');
  await f.page.evaluate(()=>Engine.interface.showPopupMenu([],{target:document.getElementById('interface-layer')}));
  await f.host.getByRole('button',{name:'Sortuj',exact:true}).click();
  assert.deepEqual(await f.page.evaluate(()=>stats.queries),[],'Empty inventory remains read-only with all integrations active');
  await f.page.evaluate(()=>{__gogatkiDepoPlus.destroy();__gogatkiDymekPlus.destroy();__gogatkiBoosterPlus.destroy();});
  assert.equal(await f.page.evaluate(()=>foreignManager.isConnected&&foreignFrame.isConnected&&localStorage.getItem('margolab')==='foreign-settings'),true);
  await f.done();
  console.log('PASS MargoLab audit: all four active engines use private UI contexts; simultaneous windows, timers, events, widgets, native operations and foreign ownership verified.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
