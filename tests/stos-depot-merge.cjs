const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const {fixture,item}=require('./depo-organize.cjs');
const stack=(id,quantity,x,name='Mikstura',extra={})=>item(id,name,x,0,{tpl:10,cl:16,stat:`amount=${quantity};capacity=100;rarity=unique`,...extra});
let checks=0;
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const make=(options={})=>fixture(browser,{merge:true,...options});
 const merge=async f=>{await f.host.locator('.merge-depot').click();await f.finished()};
 const menu=async(f,id=null)=>f.page.evaluate(id=>{
  const d=document.getElementById('depo');let n=d;
  if(id){n=d.querySelector('.item-id-'+id);if(!n){n=document.createElement('span');n.className='item item-id-'+id;d.append(n)}}
  test.originalMenu=[['Gra',()=>{}]];
  n.addEventListener('contextmenu',ev=>{test.menuReturn=Engine.interface.showPopupMenu.call(Engine.interface,test.originalMenu,{target:n,originalEvent:ev},'kept')},{once:true});
  n.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}));
  return test.menuArgs[0].map(x=>x[0]);
 },id);
 const clickMenu=(f,label)=>f.page.evaluate(label=>test.menuArgs[0].find(x=>x[0]===label)[1](),label);
 try{
  for(const [a,b,left] of [[20,30,0],[70,80,50]]){
   const f=await make({items:{1:stack(1,a,0),2:stack(2,b,1)},mutate:true,wrapped:true,stos:true,delay:120});
   await merge(f);
   const out=await f.page.evaluate(()=>Object.values(test.items));
   assert(out.every(i=>i.loc==='d'));assert.equal(out.reduce((n,i)=>n+Number(/amount=(\d+)/.exec(i.stat)[1]),0),a+b);
   assert.equal(out.length,left?2:1);assert.equal(await f.page.evaluate(()=>test.requests.filter(q=>q.startsWith('moveitem')).length),1);
   assert.match(await f.host.locator('.operation').textContent(),/odłożone/);checks+=5;await f.done();
  }
  {
   const f=await make({items:{1:stack(1,20,0),2:stack(2,30,1),3:stack(3,40,2)}});await merge(f);
   assert.deepEqual(await f.page.evaluate(()=>Object.values(test.items).map(i=>[i.loc,/amount=(\d+)/.exec(i.stat)[1]])),[['d','90']]);checks++;await f.done();
  }
  for(const edit of [
   a=>a.stat='amount=100;capacity=100;rarity=unique',a=>a.stat='amount=10;rarity=unique',
   a=>a.stat+=';permbound',a=>a.tpl=11,a=>a.cl=9,a=>a.own=200,a=>a.stat+=';ammo=3',a=>a.name='Zwój Czerwonego Smoka',a=>a.name='Zwój zbiega'
  ]){
   const a=stack(1,10,0);edit(a);const f=await make({items:{1:a,2:stack(2,20,1)}});await merge(f);
   assert.deepEqual(await f.page.evaluate(()=>test.requests),[]);checks++;await f.done();
  }
  {
   const f=await make({items:{1:stack(1,10,0),2:stack(2,20,1)},freeSlots:1});await merge(f);
   assert.deepEqual(await f.page.evaluate(()=>test.requests),[]);assert.match(await f.host.locator('.operation').textContent(),/dwa wolne/);checks+=2;await f.done();
  }
  {
   const f=await make({items:{1:stack(1,10,0),2:stack(2,20,1)},saved:{'depo-plus:global:v1':{autoMerge:true,moveDelay:0}}});
   await f.page.evaluate(()=>test.parse({depo:{},item:structuredClone(test.items)}));await f.page.waitForTimeout(450);
   assert.equal(await f.page.evaluate(()=>test.requests.length),0,'Opening the depot never starts merging');
   await f.page.evaluate(()=>{test.items[3]=Object.assign({},test.items[1],{id:3,loc:'g',x:8,stat:'amount=15;capacity=100;rarity=unique'});_g('depo&put=3&x=2&y=0')});
   await f.page.waitForFunction(()=>test.requests.some(q=>q.startsWith('moveitem')));await f.finished();
   assert.equal(await f.page.evaluate(()=>Object.values(test.items).filter(i=>i.loc==='g').length),0);
   assert.equal(await f.page.evaluate(()=>Object.values(test.items).reduce((s,i)=>s+Number(/amount=(\d+)/.exec(i.stat)[1]),0)),45);
   assert.equal(await f.page.evaluate(()=>test.requests.filter(q=>q==='depo&get=3').length),1);checks+=4;await f.done();
  }
  for(const opts of [{reject:true},{noResponse:true,fastTimeout:true}]){
   const f=await make({...opts,items:{1:stack(1,10,0),2:stack(2,20,1)}});await merge(f);await f.page.waitForTimeout(120);
   assert.equal(await f.page.evaluate(()=>test.requests.length),1);checks++;await f.done();
  }
  for(const mode of ['stop','character','tab','battle','close','change','pagehide']){
   const f=await make({items:{1:stack(1,10,0),2:stack(2,20,1)},delay:100});
   await f.host.locator('.merge-depot').click();
   if(mode==='stop')await f.host.locator('.stop').click();else await f.page.evaluate(mode=>{
    if(mode==='character')Engine.hero.d.id=101;if(mode==='tab')test.active=1;if(mode==='battle')test.battle=true;
    if(mode==='close')document.getElementById('depo').hidden=true;if(mode==='change')test.items[9]={id:9,loc:'g',name:'Nowy',x:9,y:0};if(mode==='pagehide')dispatchEvent(new Event('pagehide'));
   },mode);
   await f.page.waitForTimeout(250);assert.equal(await f.page.evaluate(()=>test.requests.length),1);checks++;await f.done();
  }
  {
   const f=await make({items:{1:stack(1,10,0),2:stack(2,20,1)},menus:true});
   const labels=await menu(f,1);assert(labels.includes('Stos+: wybierz do przeniesienia'));assert.equal(await f.page.evaluate(()=>test.menuReturn),42);
   assert.deepEqual(await f.page.evaluate(()=>[test.originalMenu.length,test.menuThis===Engine.interface,test.menuArgs[2]]),[1,true,'kept']);
   await clickMenu(f,'Stos+: wybierz do przeniesienia');await menu(f,2);await clickMenu(f,'Stos+: zamień z wybranym przedmiotem');await f.finished();
   assert.deepEqual(await f.page.evaluate(()=>[test.items[1].x,test.items[2].x]),[1,0]);
   await menu(f,1);await f.page.evaluate(()=>Engine.hero.d.id=101);await clickMenu(f,'Stos+: sortuj zakładkę');
   assert.match(await f.host.locator('.operation').textContent(),/Zmieniono/);checks+=5;await f.done();
  }
  {
   const f=await make({items:{1:stack(1,10,0),2:stack(2,20,1)},legacy:true,dock:true,menus:true});
   assert.equal(await f.page.locator('#gogatki-tile-dock .gogatki-dock-toggle').count(),1);
   assert.equal(await f.page.evaluate(()=>__gogatkiDepoPlus.integrated),true);
   await f.page.evaluate(()=>{test.instance=__gogatkiDepoPlus;test.installLegacy()});assert.equal(await f.page.evaluate(()=>test.instance===__gogatkiDepoPlus),true);
   await f.host.locator('.move-delay').fill('0');await f.host.locator('.move-delay').dispatchEvent('change');
   await f.host.locator('.auto-merge').check();
   assert.deepEqual(await f.page.evaluate(()=>[saved['depo-plus:global:v1'].moveDelay,saved['depo-plus:global:v1'].autoMerge]),[0,true]);
   assert.equal(await f.page.locator('#gogatki-stos-plus .panel').evaluate(e=>e.getBoundingClientRect().width),242);
   assert.equal(await f.host.locator('main').evaluate(e=>e.scrollWidth>e.clientWidth),false);checks+=6;await f.done();
  }
  {
   const f=await make({items:{1:stack(1,10,0),2:stack(2,20,1)},noResponse:true,stos:true});
   await f.host.locator('.merge-depot').click();
   const main=f.page.locator('#gogatki-stos-plus');await main.getByRole('tab',{name:'Torba',exact:true}).click();
   const stop=main.getByRole('button',{name:'Stop',exact:true});assert.equal(await stop.isEnabled(),true);await stop.click();
   // Release the first response only after Stop, independent of browser timing.
   await f.page.evaluate(()=>{test.live=0;test.parse({item:{1:{loc:'g',x:0,y:0}}})});
   await f.page.waitForTimeout(300);assert.equal(await f.page.evaluate(()=>test.requests.length),1);assert.equal(await stop.isDisabled(),true);
   assert.equal(await f.page.evaluate(()=>saved['stos-plus:global:v1']?.automatic??true),true);checks+=4;await f.done();
  }
  {
   const f=await make({items:{1:stack(1,10,0)},menus:true});
   const labels=await f.page.evaluate(()=>{document.getElementById('depo').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));return test.menuArgs[0].map(x=>x[0])});
   assert(labels.includes('Stos+: sortuj zakładkę'));assert(labels.includes('Stos+: połącz stosy w zakładce'));checks+=2;await f.done();
  }
  console.log('Combined Stos+ depot merge: '+checks+' checks passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
