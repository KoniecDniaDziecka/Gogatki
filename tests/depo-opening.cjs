const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {fixture,item}=require('./depo-organize.cjs');

(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox'],headless:true});
  let checks=0;
  try{
    for(const count of [200,6000])for(const autoMerge of [false,true]){
      const bag=Object.fromEntries(Array.from({length:120},(_,i)=>[i+1,item(i+1,'Torba '+i,i,0,{loc:'g'})]));
      const f=await fixture(browser,{items:bag,mutate:true,wrapped:true,saved:{'depo-plus:global:v1':{autoMerge}}});
      await f.host.locator('.organizer > summary').click();
      await f.page.evaluate(()=>{
        test.reads={get:0,g:0,d:0};
        const get=Engine.items.getItemById,fetch=Engine.items.fetchLocationItems;
        Engine.items.getItemById=function(...a){test.reads.get++;return get.apply(this,a)};
        Engine.items.fetchLocationItems=function(loc,...a){test.reads[loc]++;return fetch.call(this,loc,...a)};
      });
      const reads=await f.page.evaluate(count=>{
        const patch={};
        for(let i=0;i<count;i++)patch[10000+i]={id:10000+i,loc:'d',cl:16,tpl:50,name:'Stos',x:i%20,y:Math.floor(i/20),stat:'amount=2;capacity=100;rarity=unique'};
        const packet={depo:{},item:patch};
        const result=test.parse(packet);
        return {...test.reads,result,mutated:!packet.item,items:Object.keys(test.items).length};
      },count);
      assert.equal(reads.result,42);assert.equal(reads.mutated,true);assert.equal(reads.items,count+120);
      assert.ok(reads.get<=count*4+500,`Initial ${count}-item packet must be linear: ${JSON.stringify(reads)}`);
      assert.ok(reads.g<=1&&reads.d<=1,`At most one inventory snapshot per packet: ${JSON.stringify(reads)}`);
      console.log(`Opening ${count} items, autoMerge=${autoMerge}:`,reads);
      const combined=await f.page.evaluate(()=>{
        test.reads={get:0,g:0,d:0};
        test.parse(JSON.stringify({depo:{},item:test.items}));
        return {...test.reads};
      });
      assert.ok(combined.get<=(count+120)*4+500,'Combined bag/depot packet must remain linear');
      assert.ok(combined.g<=1&&combined.d<=1,'Combined packet must not read the depot once per bag item');
      await f.page.waitForTimeout(1200);
      assert.equal(await f.host.locator('.move-item option').count(),0,'Closed organizer must not build the item dropdown');
      assert.deepEqual(await f.page.evaluate(()=>test.requests),[],'Opening never moves or merges items');
      await f.host.locator('.organizer > summary').click();
      await f.page.waitForFunction(count=>__gogatkiDepoPlus.host.shadowRoot.querySelector('.move-item').options.length===count,count);
      assert.equal(await f.host.locator('.move-item option').count(),count,'Dropdown is populated when opened');
      await f.page.locator('#gogatki-stos-plus').getByRole('tab',{name:'Torba',exact:true}).click();
      await f.page.evaluate(()=>test.reads={get:0,g:0,d:0});
      await f.page.waitForTimeout(1100);
      assert.equal(await f.page.evaluate(()=>test.reads.d),0,'Bag tab must not poll the depot inventory for its hidden organizer');
      await f.page.locator('#gogatki-stos-plus').getByRole('tab',{name:'Depozyt',exact:true}).click();
      await f.page.locator('#gogatki-stos-plus').getByRole('button',{name:'Stos+ — rozwiń lub zwiń'}).click();
      await f.page.evaluate(()=>test.reads={get:0,g:0,d:0});
      await f.page.waitForTimeout(1100);
      assert.equal(await f.page.evaluate(()=>test.reads.d),0,'Minimized addon must not poll the depot inventory for its hidden organizer');
      checks+=12;await f.done();
    }
    {
      const f=await fixture(browser,{items:{1:item(1,'A',0),2:item(2,'B',1)},saved:{'depo-plus:global:v1':{collapsed:false}}});
      await f.page.evaluate(()=>{__gogatkiStosPlus.destroy();test.installLegacy()});
      await f.host.locator('.organizer > summary').click();
      await f.page.waitForFunction(()=>__gogatkiDepoPlus.host.shadowRoot.querySelector('.move-item').options.length===2);
      assert.equal(await f.host.locator('.move-item option').count(),2);
      await f.host.getByRole('button',{name:'Depo+ — rozwiń lub zwiń'}).click();
      await f.page.evaluate(()=>{
        test.depotReads=0;const fetch=Engine.items.fetchLocationItems;
        Engine.items.fetchLocationItems=function(loc,...args){if(loc==='d')test.depotReads++;return fetch.call(this,loc,...args)};
      });
      await f.page.waitForTimeout(1100);
      assert.equal(await f.page.evaluate(()=>test.depotReads),0,'Legacy minimized addon must also skip the hidden organizer');
      checks+=2;await f.done();
    }
    console.log(`PASS depo opening: ${checks} checks`);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
