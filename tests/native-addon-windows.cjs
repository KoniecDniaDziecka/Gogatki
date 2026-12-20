const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixture}=require('./backpack.cjs');
const cases=[['auto-tp','emergency-item-standalone'],['anty-x','anty-x'],['qf','smart-autofight-standalone'],['proximity-build','gogatki-proximity-build'],['koszty-ulepszen','gogatki-item-tips'],['pvp-info','pvp-clan-notificator'],['lootfilter','standalone-loot-filter'],['ulepa','standalone-fullmetal'],['wolacz','wolacz-global-panel'],['blogo-plus','gogatki-blogo-plus'],['kupiec-plus','gogatki-kupiec-plus'],['otchlan-plus','gogatki-auto-otchlan'],['depo-plus','gogatki-depo-plus'],['gift','gogatki-gift-options'],['mapa-podreczna','gogatki-mapa-plus-settings']];
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{for(const [name,id]of cases){
  const f=await fixture(browser);f.page.setDefaultTimeout(5000);
  try{
   const source=fs.readFileSync(path.join(__dirname,'../gogatki/modules',name+'.js'),'utf8');
   await f.page.evaluate(source=>{
    document.cookie='user_id=1; path=/';Engine.battle={isBattleShow:()=>false,close(){}};Engine.npcs={check:()=>({})};Engine.others={check:()=>({}),getById:()=>null};Engine.items.test=()=>({items:{}});g.init=5;Engine.interfaceStart=true;
    new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:module=>module.start()},window,GM_getValue,GM_setValue);
   },source);
   if(name==='gift'){
    const hud=f.page.locator('#standalone-free-gift');await hud.waitFor({state:'attached'});await hud.locator('[data-check]').dispatchEvent('contextmenu');
   }
   if(name==='mapa-podreczna'){
    const hud=f.page.locator('#gogatki-mapa-plus');await hud.waitFor({state:'attached'});await hud.locator('.open-map').click();
   }
   const host=f.page.locator('#'+id);await host.waitFor({state:'attached'});
   await f.page.waitForTimeout(100);
   assert.equal(await host.evaluate(e=>e.shadowRoot===null),true,name+' uses real DOM');
   const panel=await host.evaluate(e=>e.classList.contains('gogatki-native-window'))?host:host.locator('.gogatki-native-window');await panel.waitFor({state:'attached'});
   const close=host.locator('button.close-button');assert.equal(await close.count(),1,name+' native close');
   if(name==='qf'){
    const before=await host.boundingBox(),grip=await host.locator('.draggable-window-element').boundingBox();
    await f.page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await f.page.mouse.down();await f.page.mouse.move(grip.x+grip.width/2-40,grip.y+grip.height/2+15,{steps:4});await f.page.mouse.up();
    const moved=await host.boundingBox();assert.ok(moved.x<before.x,'Native handle uses existing drag and saved position logic');
   }
   if(['qf','proximity-build'].includes(name)){
    const control=host.locator(name==='qf'?'.q-control':'.gear');
    if(!await close.isVisible())await control.click();
    const active=await host.getAttribute('data-active');
    await close.click();assert.equal(await host.getAttribute('data-active'),active,name+' close preserves activation');
    assert.equal(await panel.evaluate(e=>e.classList.contains('collapsed')),true);
   }
   if(name==='lootfilter'){
    const icon=host.locator('[data-name]');assert.equal(await icon.isVisible(),true,'Collapsed Lootfilter keeps its bag icon without a dock');
    if(await host.getAttribute('data-compact')==='true')await icon.click();
    const active=await host.getAttribute('data-active');await close.click();assert.equal(await host.getAttribute('data-active'),active,'Lootfilter close preserves activation');
   }
   assert.deepEqual(f.errors,[],name+' initializes without browser errors');
   console.log('PASS native addon window:',name);
  }finally{await f.page.close()}
 }}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
