const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../gogatki/modules/stos-plus.js'),'utf8');
const dockSource = fs.readFileSync(path.join(__dirname,'../gogatki/dock.js'),'utf8');
async function fixture(browser, mode, initial, options={}) {
    const page=await browser.newPage({viewport:{width:1000,height:700}});
    page.setDefaultTimeout(6000);
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>network.push(r.url()));
    await page.setContent('<style>body{background:#292c31;margin:0}</style>');
    await page.evaluate(({source,dockSource,mode,initial,options})=>{
        window.unsafeWindow=window;window.saved={automatic:true,toast:false,collapsed:true};
        window.GM_getValue=(key,fallback)=>saved;
        window.GM_setValue=(key,value)=>{saved=structuredClone(value);};
        window.test={items:structuredClone(initial),requests:[],calls:0,options};
        const native=function(packet,extra){
            test.calls++;test.nativeThis=this;test.extra=extra;test.inputType=typeof packet;
            if(extra==='throw')throw Error('Native failure');
            if(typeof packet==='string')packet=JSON.parse(packet);
            for(const [id,patch]of Object.entries(packet.item||{})){
                if(patch.del)delete test.items[id];else test.items[id]={...test.items[id],...patch};
            }
            if(options.mutate)delete packet.item;
            return 42;
        };
        test.native=native;
        if(mode==='NI')window.Engine={hero:{d:{id:100}},communication:{parseJSON:native},items:{getItemById:id=>test.items[id]&&{d:test.items[id]},fetchLocationItems:loc=>Object.values(test.items).filter(i=>i.loc===loc).map(d=>({d}))}};
        else{window.hero={id:100};window.g={item:test.items};window.parseInput=native;}
        test.parse=(packet,extra)=>mode==='NI'?Engine.communication.parseJSON(packet,extra):parseInput(packet,extra);
        test.qty=item=>Number(/(?:^|;)(?:amount|ammo)=(\d+)/.exec(item.stat)?.[1]||0);
        test.update=(item,amount)=>({...item,stat:item.stat.replace(/((?:^|;)(?:amount|ammo)=)\d+/,(_,prefix)=>prefix+amount)});
        window._g=query=>{
            test.requests.push(query);
            if(options.noResponse)return;
            const params=new URLSearchParams(query),id=params.get('id'),x=Number(params.get('x')),y=Number(params.get('y'));
            const s=test.items[id],target=Object.values(test.items).find(i=>String(i.id)!==id&&i.loc==='g'&&!i.st&&i.x===x&&i.y===y);
            if(!s||!target)throw Error('Bad merge request');
            const amount=Math.min(test.qty(s),Number(/(?:^|;)capacity=(\d+)/.exec(target.stat)?.[1]||100)-test.qty(target));
            const item={};item[target.id]=test.update(target,test.qty(target)+amount);
            item[id]=test.qty(s)===amount?{del:1}:test.update(s,test.qty(s)-amount);
            const respond=()=>test.parse({item});
            if(options.responseDelay)setTimeout(respond,options.responseDelay);else respond();
        };
        if(options.legacy)window.__gogatkiItemMergeStandalone={destroy(){test.legacyDestroyed=(test.legacyDestroyed||0)+1;}};
        if(options.dock)new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dockSource)({register:value=>{window.__gogatkiTileDock=value.create();}},window,GM_getValue,GM_setValue);
        test.install=()=>{let definition;new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:value=>{definition=value;}},window,GM_getValue,GM_setValue);definition.start();};
        test.install();
    },{source,dockSource,mode,initial,options});
    const host=page.locator('#gogatki-stos-plus');await host.waitFor({state:'attached'});
    return{page,host,async open(){await host.getByRole('button',{name:'Stos+ — rozwiń lub zwiń'}).click();},async done(){
        await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
        assert.deepEqual(errors,[],mode+' no browser errors');assert.deepEqual(network,[],mode+' no HTTP requests');await page.close();
    }};
}
const item=(id,amount,loc='g',extra={})=>({id,loc,x:id,y:0,st:0,tpl:10,name:'Mikstura',stat:`amount=${amount};capacity=100;bind=1`,...extra});
(async()=>{
    const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    try{
        for(const mode of ['NI','SI']){
            {
                const f=await fixture(browser,mode,{1:item(1,60),2:item(2,30,'d'),3:item(3,70),4:item(4,10,'d',{stat:'amount=10;capacity=100;bind=2'}),5:item(5,20,'d',{tpl:99})},{mutate:true}),p=f.page;
                const call=await p.evaluate(()=>{const owner=window.Engine?.communication||window;return[test.parse({item:structuredClone(test.items)},'kept'),test.nativeThis===owner,test.extra];});
                assert.deepEqual(call,[42,true,'kept']);
                await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>test.requests.length),0,'Startup does not merge inventory');
                await p.evaluate(()=>test.parse({item:{2:{loc:'g',x:2,y:0}}}));
                await p.waitForFunction(()=>test.requests.length===1&&test.items[3].stat.includes('amount=100'));
                assert.equal(await p.evaluate(()=>test.items[2]),undefined);
                assert.equal(await p.evaluate(()=>test.qty(test.items[1])),60,'Fullest matching stack is the target');
                await p.evaluate(()=>{test.parse({item:{4:{loc:'g',x:4,y:0},5:{loc:'g',x:5,y:0}}});});
                await p.waitForTimeout(650);assert.equal(await p.evaluate(()=>test.requests.length),1,'Different bindings and templates never merge');
                await p.evaluate(()=>test.install());assert.equal(await f.host.count(),1,'Duplicate install is ignored');
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,95),2:item(2,50,'d'),3:item(3,80)}),p=f.page;
                await p.evaluate(()=>{test.parse({item:structuredClone(test.items)});test.parse({item:{2:{loc:'g',x:2,y:0}}});});
                await p.waitForFunction(()=>test.requests.length===2&&test.qty(test.items[2])===25);
                assert.equal(await p.evaluate(()=>test.qty(test.items[1])+test.qty(test.items[2])+test.qty(test.items[3])),225,'Partial merges preserve all quantities');
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,90),2:item(2,80),3:item(3,40),4:item(4,20,'g',{stat:'ammo=20;capacity=100;bind=1',tpl:20,name:'Strzały'}),5:item(5,30,'g',{stat:'ammo=30;capacity=100;bind=1',tpl:20,name:'Strzały'})}),p=f.page;
                await f.open();await f.host.getByText('Automatycznie po wyjęciu z depozytu',{exact:true}).locator('input').uncheck();
                await f.host.getByRole('button',{name:'Połącz wszystko',exact:true}).click();
                await p.waitForFunction(()=>document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.merge').disabled===false);
                assert.equal(await p.evaluate(()=>test.requests.length),3,'Manual merge works with automatic mode off, including ammo');
                assert.equal(await p.evaluate(()=>Object.values(test.items).filter(i=>i.tpl===10).reduce((n,i)=>n+test.qty(i),0)),210);
                assert.equal(await p.evaluate(()=>Object.values(test.items).filter(i=>i.tpl===20).reduce((n,i)=>n+test.qty(i),0)),50);
                assert.equal(await p.evaluate(()=>saved.automatic),false,'Settings are saved');
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,95),2:item(2,50,'d'),3:item(3,80)},{responseDelay:100}),p=f.page;
                await f.open();await p.evaluate(()=>{test.parse({item:structuredClone(test.items)});test.parse({item:{2:{loc:'g',x:2,y:0}}});});
                await p.waitForFunction(()=>test.requests.length===1);
                await f.host.getByRole('button',{name:'Stop',exact:true}).click();
                await p.waitForTimeout(650);assert.equal(await p.evaluate(()=>test.requests.length),1,'Stop prevents the next move in a partial merge');
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,40),2:item(2,30)},{noResponse:true}),p=f.page;
                await f.open();await f.host.getByRole('button',{name:'Połącz wszystko',exact:true}).click();await p.waitForFunction(()=>test.requests.length===1);
                await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
                assert.equal(await f.host.count(),0);
                assert.equal(await p.evaluate(()=>(window.Engine?.communication.parseJSON||window.parseInput)===test.native),true,'Cleanup restores the native parser');
                await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>test.requests.length),1,'Cleanup cancels pending operations');
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,50),2:item(2,20,'d')}),p=f.page;
                assert.equal(await p.evaluate(()=>{try{test.parse({depo:{},item:{2:{loc:'g'}}},'throw');return false;}catch(e){return e.message==='Native failure';}}),true);
                await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>test.requests.length),0,'Native parser failure starts no automatic actions');
                await p.evaluate(()=>test.parse(JSON.stringify({item:structuredClone(test.items)}),'string'));assert.equal(await p.evaluate(()=>test.inputType),'string');
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,50),2:item(2,20,'d')},{dock:true,legacy:true}),p=f.page;
                const tile=p.locator('[data-gogatki-dock-item="gogatki-stos-plus"]');
                await tile.waitFor();
                assert((await tile.getAttribute('aria-label')).startsWith('Stos+'));
                assert.equal(await tile.locator('svg').count(),1,'Dock has the stack icon');
                assert.deepEqual(await tile.evaluate(node=>[node.offsetWidth,node.offsetHeight]),[28,28]);
                assert.equal(await p.evaluate(()=>test.legacyDestroyed),1,'Existing standalone is replaced once');
                assert.equal(await p.evaluate(()=>window.__gogatkiItemMergeStandalone===window.__gogatkiStosPlus),true,'Standalone marker prevents duplicate automation');
                await tile.click();
                await p.waitForFunction(()=>!window.__gogatkiTileDock.isDocked(document.getElementById('gogatki-stos-plus')));
                assert.equal(await f.host.locator('strong').textContent(),'Stos+');
                assert.equal(await f.host.locator('main').isVisible(),true,'Dock opens settings');
                await tile.click();
                await p.waitForFunction(()=>window.__gogatkiTileDock.isDocked(document.getElementById('gogatki-stos-plus')));
                await p.evaluate(()=>{dispatchEvent(new Event('resize'));test.parse({item:structuredClone(test.items)});test.parse({item:{2:{loc:'g',x:2,y:0}}});});
                await p.waitForFunction(()=>test.requests.length===1);
                await p.evaluate(()=>test.install());
                assert.equal(await tile.count(),1);assert.equal(await p.evaluate(()=>test.legacyDestroyed),1);
                await tile.click();await f.host.getByText('Automatycznie po wyjęciu z depozytu',{exact:true}).locator('input').uncheck();
                await p.evaluate(()=>{window.__gogatkiStosPlus.destroy();test.install();});
                await p.waitForFunction(()=>document.getElementById('gogatki-stos-plus')?.shadowRoot.querySelector('[data-option="automatic"]').checked===false);
                await f.done();
            }
        }
        console.log('PASS: Stos+ module on NI/SI — auto withdrawal, matching bindings/templates, partial stacks, manual/ammo, immediate and delayed responses, cancellation, duplicate start, parser semantics, no HTTP and cleanup');
    }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
