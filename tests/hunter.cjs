const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../gogatki/modules/better-x.js'),'utf8');
const dock=fs.readFileSync(path.join(__dirname,'../gogatki/dock.js'),'utf8');
async function fixture(browser,si=false){
 const page=await browser.newPage({viewport:{width:1000,height:800}}),errors=[];
 page.setDefaultTimeout(5000);page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));await page.goto('https://fixture.margonem.pl/');
 await page.evaluate(({source,dock,si})=>{
  window.unsafeWindow=window;window.store={'better-x:global:v1':{nearestKey:'z',stopKey:'j',minLevel:90,maxLevel:200,enemy:true,clanEnemy:true,otherEnemy:false,otherEnemyDefaultApplied:true,collapsed:true}};
  window.GM_getValue=(key,fallback)=>store[key]??fallback;window.GM_setValue=(key,value)=>store[key]=structuredClone(value);
  window.requests=[];window.paths=[];window.battle=false;window._g=q=>requests.push(q);
  window.hero={id:1,nick:'Tester',lvl:150,x:10,y:10};window.map={id:1};window.g={other:{},lock:{check:()=>battle}};
  window.players={};window.addPlayer=(id,relation,x,y,lvl=100)=>{const d={id,nick:'Gracz '+id,relation,x,y,lvl};players[id]={d,addShowEqAndMessageToMenu:menu=>menu.push(['Original',()=>{}])};g.other[id]=d};
  addPlayer(2,3,13,10);addPlayer(3,1,11,10);addPlayer(4,4,10,10);addPlayer(5,6,9,10,80);
  if(!si)window.Engine={hero:{d:hero,autoPath:{road:[]},searchPath(o){paths.push(o);this.autoPath.road=[1,2]},clearAutoPathOfHero(){this.autoPath.road=[]}},others:{check:()=>players,getById:id=>players[id],getDrawableList:()=>[]},lock:g.lock,stepsToSend:{reset(){}},map:{d:map}};
  else{hero.searchPath=o=>paths.push(o);window.road=[]}
  new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:module=>module.start()},window,GM_getValue,GM_setValue);
  new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dock)({register:module=>window.__gogatkiTileDock=module.create()},window,GM_getValue,GM_setValue);
 },{source,dock,si});
 const host=page.locator('#wild-hunt-standalone'),dockHost=page.locator('#gogatki-tile-dock'),tile=dockHost.locator('> button[data-gogatki-dock-item="wild-hunt-standalone"]'),grip=dockHost.locator('.grip');
 await tile.waitFor({state:'visible'});
 return{page,host,dockHost,tile,grip,errors,async close(){await page.close();assert.deepEqual(errors,[])}};
}
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const f=await fixture(browser);const {page,host,dockHost,tile,grip}=f;
  assert.equal(await host.locator('strong').textContent(),'Hunter+');
  assert.equal(await page.evaluate(()=>store['better-x:global:v1'].nearestKey),'z','Existing Better X settings survive');
  assert.equal(await page.evaluate(()=>store['better-x:global:v1'].otherEnemy),false);
  await page.waitForTimeout(400);assert.deepEqual(await page.evaluate(()=>requests),[],'Automatic attacks are opt-in');
  await tile.click();await host.getByLabel('Automatyczny atak w zasięgu 2 pól').waitFor({state:'visible'});
  await host.getByLabel('Automatyczny atak w zasięgu 2 pól').check();
  await page.waitForTimeout(600);assert.deepEqual(await page.evaluate(()=>requests),[],'Three fields, friendly players, unchecked strangers and level filters do not qualify');
  assert.equal(await tile.getAttribute('data-auto-attack'),'true');
  assert.equal(await tile.locator('svg').evaluate(e=>getComputedStyle(e).color),'rgb(255, 59, 69)');
  await page.evaluate(()=>players[2].d.x=12);await page.waitForFunction(()=>requests.length>=2);
  assert.ok(await page.evaluate(()=>requests.every(q=>q==='fight&a=attack&id=2')));
  assert.deepEqual(await page.evaluate(()=>paths),[],'Autoattack never calculates a route or moves');
  await page.evaluate(()=>{battle=true;requests.length=0});await page.waitForTimeout(700);assert.deepEqual(await page.evaluate(()=>requests),[],'No attacks during a battle');
  await page.evaluate(()=>{battle=false;players[2].d.x=13;addPlayer(6,8,8,8)});await page.waitForFunction(()=>requests.includes('fight&a=attack&id=6'));
  await host.getByLabel('Atakuj wrogów',{exact:true}).uncheck();await host.getByLabel('Atakuj wrogów klanu').uncheck();await host.getByLabel('Atakuj nieznajomych').check();
  await page.evaluate(()=>requests.length=0);await page.waitForFunction(()=>requests.includes('fight&a=attack&id=3'));
  await page.evaluate(()=>{requests.length=0;map.id=2;players[3].d.x=15;addPlayer(7,7,10,12)});await page.waitForFunction(()=>requests.includes('fight&a=attack&id=7'));
  await host.locator('#gear').click();await page.waitForFunction(()=>__gogatkiTileDock.isDocked(document.getElementById('wild-hunt-standalone')));
  await tile.dblclick();await page.waitForFunction(()=>document.getElementById('wild-hunt-standalone').dataset.autoAttack==='false');
  assert.equal(await tile.getAttribute('aria-expanded'),'false','Double-click does not open the panel');
  let count=await page.evaluate(()=>requests.length);await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>requests.length),count);
  await tile.dblclick();await page.waitForFunction(()=>document.getElementById('wild-hunt-standalone').dataset.autoAttack==='true');
  await page.waitForTimeout(500);assert.ok(await page.evaluate(()=>requests.length>0));assert.equal(await tile.getAttribute('aria-expanded'),'false');
  await grip.dblclick();await page.waitForFunction(()=>document.getElementById('gogatki-tile-dock').dataset.collapsed==='true');
  assert.equal(await tile.isVisible(),true);assert.equal(await tile.getAttribute('slot'),'persistent');
  await grip.click({button:'right'});assert.equal(await tile.isVisible(),true,'Pinned autoattack remains visible in vertical layout');
  const box=await tile.boundingBox();assert.ok(box.width===28&&box.height===28);
  await tile.click();await host.getByLabel('Automatyczny atak w zasięgu 2 pól').waitFor({state:'visible'});assert.equal(await dockHost.getAttribute('data-collapsed'),'true');
  await page.keyboard.press('j');await page.waitForFunction(()=>document.getElementById('wild-hunt-standalone').dataset.autoAttack==='false');
  assert.equal(await host.getByLabel('Automatyczny atak w zasięgu 2 pól').isChecked(),false,'Stop shortcut also disables automatic attacks');
  assert.equal(await tile.isVisible(),false,'Inactive tile follows normal dock collapsing');
  await grip.click();await tile.waitFor({state:'visible'});await tile.dblclick();
  assert.equal(await host.getByLabel('Automatyczny atak w zasięgu 2 pól').isChecked(),true,'Dock and checkbox stay synchronized');
  assert.equal(await tile.getAttribute('aria-expanded'),'true','Double-click preserves an open window');
  await host.locator('#stop').click();assert.equal(await host.getByLabel('Automatyczny atak w zasięgu 2 pól').isChecked(),false);
  assert.equal(await page.evaluate(()=>store['better-x:global:v1'].autoAttack),false);
  assert.deepEqual(await page.evaluate(()=>paths),[]);
  await f.close();
  const si=await fixture(browser,true);await si.tile.dblclick();await si.page.evaluate(()=>g.other[2].x=12);await si.page.waitForFunction(()=>requests.includes('fight&a=attack&id=2'));
  assert.deepEqual(await si.page.evaluate(()=>paths),[]);await si.tile.dblclick();const before=await si.page.evaluate(()=>requests.length);await si.page.waitForTimeout(500);assert.equal(await si.page.evaluate(()=>requests.length),before);await si.close();
  const catalogue=JSON.parse(fs.readFileSync(path.join(__dirname,'../gogatki/catalogue.json'),'utf8'));
  assert.equal(catalogue.modules.some(m=>m.id==='hunter'),false);assert.equal(catalogue.modules.find(m=>m.id==='better-x').name,'Hunter+');
  console.log('PASS Hunter+: automatic range and filters, repeated attacks, battle/map changes, no movement, retained settings, checkbox/Stop, double-click, red tile, pinned collapsed dock, horizontal/vertical, NI/SI, old module removal.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
