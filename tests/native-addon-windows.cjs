// MARGONEM_CSS=/path/to/original/game.css node tests/native-addon-windows.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixture}=require('./backpack.cjs');
if(!process.env.MARGONEM_CSS)throw Error('Set MARGONEM_CSS to the original NI stylesheet');
const themeSource=fs.readFileSync(path.join(__dirname,'../gogatki/modules/cyberpunk-ni-0.2.96.js'),'utf8');
const theme=JSON.parse(themeSource.match(/const theme = (\{[^\n]+\});/)[1]);
const cases=[['backpack','gogatki-backpack'],['dymek-plus','gogatki-dymek-plus'],['stos-plus','gogatki-stos-plus'],['alerts','gogatki-alerts'],['better-x','wild-hunt-standalone'],['auto-tp','emergency-item-standalone'],['anty-x','anty-x'],['qf','smart-autofight-standalone'],['proximity-build','gogatki-proximity-build'],['koszty-ulepszen','gogatki-item-tips'],['pvp-info','pvp-clan-notificator'],['lootfilter','standalone-loot-filter'],['wolacz','wolacz-global-panel'],['blogo-plus','gogatki-blogo-plus'],['kupiec-plus','gogatki-kupiec-plus'],['otchlan-plus','gogatki-auto-otchlan'],['depo-plus','gogatki-depo-plus'],['gift','gogatki-gift-options'],['mapa-podreczna','gogatki-mapa-plus-settings']];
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
   await f.page.addStyleTag({content:theme.css});await f.page.evaluate(()=>document.documentElement.dataset.cyberpunkNi='on');
   const host=f.page.locator('#'+id);await host.waitFor({state:'attached'});
   await f.page.waitForTimeout(100);
   assert.equal(await host.evaluate(e=>e.shadowRoot===null),true,name+' uses real DOM');
   const panel=await host.evaluate(e=>e.classList.contains('gogatki-native-window'))?host:host.locator('.gogatki-native-window');await panel.waitFor({state:'attached'});
   if(await panel.getAttribute('data-gogatki-native-expanded')==='false'){
    await host.evaluate(e=>{const r=GogatkiWindows.root(e)||e;const control=r.querySelector('.gear,#gear,.q-control,.control,[data-settings],[aria-label="Uchwyt do przesuwania przycisku"]');control?.click()});
    await f.page.waitForFunction(id=>{const e=document.getElementById(id);return (e.matches('.gogatki-native-window')?e:e.querySelector('.gogatki-native-window')).dataset.gogatkiNativeExpanded==='true'},id);
   }
   if(await panel.getAttribute('data-gogatki-native-expanded')==='true'){
    assert.equal(await host.locator('[data-gogatki-chrome].header-label-positioner').evaluate(e=>e.getBoundingClientRect().height),28,name+' native header');
    assert.equal(await host.locator('[data-gogatki-chrome].header-label-positioner .text').evaluate(e=>getComputedStyle(e).fontSize),'11px',name+' native caption');
    assert.equal(await host.locator('[data-gogatki-chrome].header-label-positioner .text').evaluate(e=>getComputedStyle(e).color),'rgb(18, 201, 189)',name+' theme inherits the native caption');
   }
   const close=panel.locator(':scope > .close-button-corner-decor > button.close-button');assert.equal(await close.count(),1,name+' native close');
   if(['qf','wolacz'].includes(name)){
    const before=await host.boundingBox(),grip=await host.locator('.draggable-window-element').boundingBox();
    await f.page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await f.page.mouse.down();await f.page.mouse.move(grip.x+grip.width/2+(name==='wolacz'?40:-40),grip.y+grip.height/2+15,{steps:4});await f.page.mouse.up();
    const moved=await host.boundingBox();assert.ok(name==='wolacz'?moved.x>before.x:moved.x<before.x,'Native handle uses existing drag and saved position logic');
   }
   if(name==='backpack'){
    const opacity=host.locator('.increase-opacity');for(const level of [4,5,0,1,2,3]){await opacity.click();assert.equal(await panel.getAttribute('data-opacity-lvl'),String(level));}assert.equal(await f.page.evaluate(()=>saved['gogatki:windows:opacity:v2']['gogatki-backpack']),3,'Global window opacity is saved');
   }
   if(['qf','proximity-build'].includes(name)){
    const control=host.locator(name==='qf'?'.q-control':'.gear');
    if(!await close.isVisible())await control.click();
    const active=await host.getAttribute('data-active');
    await close.click();assert.equal(await host.getAttribute('data-active'),active,name+' close preserves activation');
    assert.equal(await panel.evaluate(e=>e.classList.contains('collapsed')),true);
   }
   if(name==='lootfilter'){
    const active=await host.getAttribute('data-active');await close.click();assert.equal(await host.getAttribute('data-active'),active,'Lootfilter close preserves activation');
    const icon=host.locator('[data-name]');await icon.waitFor({state:'visible'});assert.equal(await host.getAttribute('data-compact'),'true','Lootfilter retains its compact bag');
   }
   assert.deepEqual(f.errors,[],name+' initializes without browser errors');
   console.log('PASS native addon window:',name);
  }finally{await f.page.close()}
 }}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
