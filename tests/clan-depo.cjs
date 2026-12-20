const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'), source=fs.readFileSync(path.join(root,'gogatki/modules/clan-depo.js'),'utf8'), dock=fs.readFileSync(path.join(root,'gogatki/dock.js'),'utf8');
const nativeCss=process.env.MARGONEM_CSS ? fs.readFileSync(process.env.MARGONEM_CSS,'utf8') : '';
const item=(id,name,x,y=0,extra={})=>({id:String(id),loc:'c',x,y,name,cl:9,tpl:id,stat:'lvl=100;rarity=unique;amount=7;capacity=10;permbound',...extra});
let cases=0;
async function fixture(browser, options={}){
 const page=await browser.newPage({viewport:{width:1000,height:850}}), errors=[],network=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>network.push(r.url()));
 await page.setContent('<style>.depo{width:528px;min-height:80px}.c-window{position:fixed;left:40px;top:40px}</style><div class="c-window"><div class="depo depo-clan"><div class="filter-section native-filter"></div><div class="item-section"><div class="grid" card-visible="0"></div></div><div class="bottom-section"><div class="cards-menu"></div></div></div></div>');
 await page.addStyleTag({content:nativeCss});
 await page.evaluate(({source,dock,options})=>{
  window.unsafeWindow=window;window.saved=options.saved || {};window.GM_getValue=(k,d)=>saved[k]??d;window.GM_setValue=(k,v)=>saved[k]=structuredClone(v);
  const nativeTimeout=window.setTimeout.bind(window);
  window.setTimeout=(f,delay,...args)=>nativeTimeout(f,delay===300?5:delay===10000&&options.timeout?40:delay,...args);
  if(options.timeout){const now=Date.now.bind(Date);let calls=0;Date.now=()=>now()+1000*calls++;}
  window.test={items:structuredClone(options.items || {}),ranges:options.ranges || [{xStart:14,xEnd:18,yStart:0,yEnd:3},{xStart:18,xEnd:22,yStart:0,yEnd:3}],active:0,requests:[],requestTimes:[],live:0,maxLive:0,options};
  const table=()=>{
   const out={};for(const d of Object.values(test.items).filter(d=>d.loc==='c')){(out[d.x] ||= {})[d.y] ||= {};out[d.x][d.y][d.id]={itemData:d};}
   if(options.hiddenItem)(out[14] ||= {})[0]={999:{itemData:{id:999,loc:'c',x:14,y:0,name:'Ukryty'}}};
   return out;
  };
  window.Engine={hero:{d:{id:100,clan:'Test'}},depo:{getVisible:()=>test.active,getDepoOpenTabs:()=>({getSlotsDataToFindFirstFreeSlot:i=>test.ranges[i]}),getDepoItemTable:table},items:{fetchLocationItems:loc=>Object.values(test.items).filter(d=>d.loc===loc).map(d=>options.wrapped?{d}:d),getItemById:id=>test.items[id]&&{d:test.items[id]}},lock:{check:()=>test.battle}};
  if(options.noGeometry)delete Engine.depo.getDepoOpenTabs;
  if(options.noItemGetters)Engine.items={fetchLocationItems(){throw Error('Unavailable')},getItemById(){throw Error('Unavailable')}};
  if(options.private)document.querySelector('.depo').classList.remove('depo-clan');
  if(options.si)window.Engine=undefined;
  window._g=(query,callback)=>{
   if(!/^clan&a=depo&op=item_move&id=\d+&x=\d+&y=\d+$/.test(query))throw Error('Unexpected game operation: '+query);
   const params=new URLSearchParams(query),id=params.get('id'),to={x:Number(params.get('x')),y:Number(params.get('y'))},r=test.ranges[test.active],d=test.items[id];
   if(!d || d.loc!=='c' || d.x<r.xStart || d.x>=r.xEnd || d.y<r.yStart || d.y>=r.yEnd)throw Error('Invalid source');
   if(to.x<r.xStart || to.x>=r.xEnd || to.y<r.yStart || to.y>=r.yEnd)throw Error('Cross-tab movement');
   if(Object.values(test.items).some(d=>d.loc==='c' && d.x===to.x && d.y===to.y))throw Error('Occupied destination');
   test.requests.push(query);test.requestTimes.push(performance.now());test.live++;test.maxLive=Math.max(test.maxLive,test.live);
   if(options.timeout)return;
   nativeTimeout(()=>{
    test.live--;
    if(options.reject){callback({e:'error'});return;}
    Object.assign(test.items[id],to);
    if(options.concurrent && test.requests.length===1)test.items[999]={id:'999',loc:'c',x:17,y:2,name:'Nowy',cl:9,tpl:999,stat:''};
    if(options.character && test.requests.length===1)Engine.hero.d.id=101;
    if(options.tabChange && test.requests.length===1)test.active=1;
    if(options.close && test.requests.length===1)document.querySelector('.depo').remove();
    if(options.battle && test.requests.length===1)test.battle=true;
    callback({e:'ok'});
   },options.delay || 5);
  };
  new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:definition=>definition.start()},window,GM_getValue,GM_setValue);
  if(options.dock)new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dock)({register:definition=>window.__gogatkiTileDock=definition.create()},window,GM_getValue,GM_setValue);
 },{source,dock,options});
 const host=page.locator('#gogatki-clan-depo');

 const finished=()=>page.waitForFunction(()=>!document.getElementById('gogatki-clan-depo') || document.querySelector('#gogatki-clan-depo .stop').hidden);
 const sort=async(mode='name')=>{await host.locator('.sort-by').selectOption(mode);await host.locator('.sort-secondary').selectOption('none');await host.locator('.primary-direction').evaluate((node,desc)=>{if(node.title.includes('malejąco')!==desc)node.click()},['level','rarity'].includes(mode));await host.locator('.sort-tab').click();await finished()};
 return {page,host,sort,finished,async done(){assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.ok(await page.evaluate(()=>test.maxLive<=1));await page.close();cases++}};
}
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  {
   const f=await fixture(browser,{dock:true,items:{1:item(1,'Zbroja',17,2),2:item(2,'Amulet',15),3:item(3,'Inna zakładka',18),4:item(4,'Torba',14,0,{loc:'g'}),5:item(5,'Prywatny depo',14,0,{loc:'d'})}});
   assert.equal(await f.page.evaluate(()=>test.requests.length),0);
   assert.equal(await f.host.evaluate(n=>n.parentElement.matches('.depo-clan')),true);
   assert.equal(await f.host.locator('.panel,.c-window').count(),0);
   assert.equal(await f.page.locator('[data-gogatki-dock-item="gogatki-clan-depo"]').count(),0);
   assert.equal(await f.page.locator('.item-section .grid').count(),1);
   await f.sort();
   assert.deepEqual(await f.page.evaluate(()=>[test.items[2].x,test.items[2].y,test.items[1].x,test.items[1].y,test.items[3].x,test.items[4].loc,test.items[5].loc]),[14,0,15,0,18,'g','d']);
   const count=await f.page.evaluate(()=>test.requests.length);await f.sort();assert.equal(await f.page.evaluate(()=>test.requests.length),count);
   assert.match(await f.host.locator('.clan-status').textContent(),/już posortowane/);
   assert.equal(await f.host.evaluate(n=>n.scrollWidth>n.clientWidth),false);
   if(process.env.CLAN_SCREENSHOT)await f.page.screenshot({path:process.env.CLAN_SCREENSHOT});
   await f.done();
  }
  for(const mode of ['type','level','rarity']){
   const f=await fixture(browser,{wrapped:true,items:{1:item(1,'A',14,0,{cl:16,stat:'rarity=heroic;lvl=30'}),2:item(2,'B',15,0,{cl:9,stat:'rarity=legendary;lvl=50'})}});
   await f.sort(mode);assert.deepEqual(await f.page.evaluate(()=>[test.items[2].x,test.items[1].x,test.requests.length]),[14,15,3]);
   assert.equal(await f.page.evaluate(()=>saved['clan-depo:global:v1'].primary),mode);await f.done();
  }
  {
   const f=await fixture(browser,{noItemGetters:true,items:{1:item(1,'B',14),2:item(2,'A',15)}});
   await f.sort();assert.deepEqual(await f.page.evaluate(()=>[test.items[2].x,test.items[1].x]),[14,15]);await f.done();
  }
  // Full current tab, free cells in another tab: never borrow the other tab's cell.
  {
   const f=await fixture(browser,{ranges:[{xStart:14,xEnd:16,yStart:0,yEnd:1},{xStart:16,xEnd:20,yStart:0,yEnd:2}],items:{1:item(1,'B',14),2:item(2,'A',15)}});
   await f.sort();assert.deepEqual(await f.page.evaluate(()=>test.requests),[]);assert.match(await f.host.locator('.clan-status').textContent(),/wolne pole w tej zakładce/);await f.done();
  }
  // Real readout's offset and 14x8 geometry.
  {
   const f=await fixture(browser,{ranges:[{xStart:14,xEnd:28,yStart:0,yEnd:8}],items:{1:item(1,'B',27,7),2:item(2,'A',26,1)}});
   await f.sort();assert.deepEqual(await f.page.evaluate(()=>[test.items[2].x,test.items[2].y,test.items[1].x,test.items[1].y]),[14,0,15,0]);await f.done();
  }
  for(let seed=1;seed<=12;seed++){
   let rand=seed;const random=()=>((rand=rand*16807%2147483647)/2147483647),positions=Array.from({length:12},(_,i)=>i);
   for(let j=positions.length-1;j>0;j--){const k=Math.floor(random()*(j+1));[positions[j],positions[k]]=[positions[k],positions[j]];}
   const items=Object.fromEntries(Array.from({length:2+seed%10},(_,i)=>[i+1,item(i+1,'Przedmiot '+(i*7%23),14+positions[i]%4,Math.floor(positions[i]/4))]));
   const f=await fixture(browser,{items});await f.sort();const actual=await f.page.evaluate(()=>Object.values(test.items).sort((a,b)=>a.y-b.y || a.x-b.x));
   assert.deepEqual(actual.map(d=>d.name),Object.values(items).map(d=>d.name).sort(new Intl.Collator('pl',{numeric:true,sensitivity:'base'}).compare));
   for(const [i,d]of actual.entries()){assert.equal(d.x,14+i%4);assert.equal(d.y,Math.floor(i/4));assert.equal(d.stat,items[d.id].stat);assert.equal(d.tpl,items[d.id].tpl)}
   await f.done();
  }
  for(const options of [{reject:true},{timeout:true},{concurrent:true},{character:true},{tabChange:true},{close:true},{battle:true}]){
   const f=await fixture(browser,{...options,items:{1:item(1,'B',14),2:item(2,'A',15)}});await f.sort();await f.page.waitForTimeout(100);assert.equal(await f.page.evaluate(()=>test.requests.length),1);if(!options.close)assert.doesNotMatch(await f.host.locator('.clan-status').textContent(),/^Zakładka posortowana/);await f.done();
  }
  for(const options of [{si:true},{private:true},{hiddenItem:true},{noGeometry:true},{ranges:[{xStart:null,xEnd:18,yStart:0,yEnd:3}]}]){
   const f=await fixture(browser,{...options,items:{1:item(1,'B',14),2:item(2,'A',15)}});if(options.private || options.si)assert.equal(await f.host.count(),0);else assert.equal(await f.host.locator('.sort-tab').isDisabled(),true);assert.equal(await f.page.evaluate(()=>test.requests.length),0);await f.done();
  }
  {
   const f=await fixture(browser,{delay:200,items:{1:item(1,'B',14),2:item(2,'A',15)}});
   await f.host.locator('.sort-tab').click();await f.host.locator('.stop').click();await f.finished();await f.page.waitForTimeout(250);assert.equal(await f.page.evaluate(()=>test.requests.length),1);await f.done();
  }
  {
   const f=await fixture(browser,{delay:120,items:{1:item(1,'B',14),2:item(2,'A',15)}});
   await f.host.locator('.sort-tab').click();await f.page.locator('.c-window').evaluate(n=>n.style.left='100px');await f.finished();assert.equal(await f.page.evaluate(()=>test.requests.length),3);await f.done();
  }
  // Both sorting keys have independent directions; amount/value use real item data.
  for(const [primary,secondary,descending,expected] of [
   ['type','level',true,['3','2','1']],
   ['amount','none',false,['2','3','1']],
   ['value','none',true,['1','3','2']],
   ['name','none',true,['3','2','1']]
  ]){
   const f=await fixture(browser,{items:{1:item(1,'A',14,0,{cl:16,value:300,stat:'lvl=20;amount=8'}),2:item(2,'B',15,0,{cl:9,value:100,stat:'lvl=10;amount=1'}),3:item(3,'C',16,0,{cl:9,value:200,stat:'lvl=50;amount=5'})}});
   await f.host.locator('.sort-by').selectOption(primary);await f.host.locator('.sort-secondary').selectOption(secondary);
   if(descending)await f.host.locator(secondary==='none'?'.primary-direction':'.secondary-direction').click();
   await f.host.locator('.sort-tab').click();await f.finished();
   assert.deepEqual(await f.page.evaluate(()=>Object.values(test.items).sort((a,b)=>a.y-b.y || a.x-b.x).map(d=>d.id)),expected);await f.done();
  }
  // Controls inherit the native window's position and survive destroy/reopen exactly once.
  {
   const f=await fixture(browser,{items:{1:item(1,'B',14),2:item(2,'A',15)}});
   const before=await f.host.boundingBox();await f.page.locator('.c-window').evaluate(n=>n.style.left='100px');const after=await f.host.boundingBox();assert.equal(after.x-before.x,60);
   await f.host.locator('.clan-settings').click();await f.host.locator('.move-delay').fill('40');await f.host.locator('.move-delay').dispatchEvent('change');
   assert.equal(await f.page.evaluate(()=>saved['clan-depo:global:v1'].delay),40);
   await f.host.locator('.move-delay').fill('6000');await f.host.locator('.move-delay').dispatchEvent('change');assert.equal(await f.host.locator('.move-delay').inputValue(),'40');
   await f.page.evaluate(()=>{const node=document.querySelector('.depo');node.classList.remove('depo-clan')});await f.page.waitForTimeout(800);assert.equal(await f.host.count(),0);
   await f.page.evaluate(()=>{document.querySelector('.depo').classList.add('depo-clan')});await f.host.waitFor();assert.equal(await f.host.count(),1);
   assert.equal(await f.host.locator('.move-delay').inputValue(),'40');await f.done();
  }
  // Default speed is 100 ms between sends, including response time, never concurrent.
  {
   const f=await fixture(browser,{delay:25,items:{1:item(1,'B',14),2:item(2,'A',15)}});
   await f.sort();const times=await f.page.evaluate(()=>test.requestTimes);assert.equal(times.length,3);for(let i=1;i<times.length;i++){assert.ok(times[i]-times[i-1]>=90);assert.ok(times[i]-times[i-1]<250)}await f.done();
  }
  // The private Depo+ toolbar may also be injected in the clan window. Hide it only
  // while our clan controls are mounted; never touch its listeners or private window.
  {
   const f=await fixture(browser,{items:{1:item(1,'A',14)}});
   await f.page.evaluate(()=>{const other=document.createElement('div');other.className='ml-sort-section';other.textContent='Depo+';document.querySelector('.depo-clan').append(other);const privateDepot=document.createElement('div');privateDepot.className='depo private-depot';privateDepot.innerHTML='<div class="ml-sort-section">Private</div>';document.body.append(privateDepot)});
   assert.equal(await f.page.locator('.depo-clan .ml-sort-section').isVisible(),false);assert.equal(await f.page.locator('.private-depot .ml-sort-section').isVisible(),true);
   await f.page.evaluate(()=>__gogatkiClanDepo.destroy());assert.equal(await f.host.count(),0);assert.equal(await f.page.locator('.depo-clan .ml-sort-section').isVisible(),true);await f.done();
  }
  // Old global sort preferences migrate; new characters use the same GM preferences.
  {
   const f=await fixture(browser,{saved:{'clan-depo:global:v1':{sortBy:'level',collapsed:false,right:50,top:200}},items:{1:item(1,'A',14)}});
   assert.equal(await f.host.locator('.sort-by').inputValue(),'level');assert.match(await f.host.locator('.primary-direction').getAttribute('title'),/malejąco/);assert.equal(await f.host.locator('.move-delay').inputValue(),'100');await f.done();
  }
  console.log(`PASS ${cases} clan-depot cases: tab boundaries, one in-flight request, cycles/full tabs, embedded native UI, two sort keys/directions, timing, private Depo+ coexistence, concurrent changes and cancellation.`);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
