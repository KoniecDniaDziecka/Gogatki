const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../gogatki/modules/stos-plus.js'),'utf8');
const dockSource = fs.readFileSync(path.join(__dirname,'../gogatki/dock.js'),'utf8');
async function fixture(browser, mode, initial, options={}) {
    const page=await browser.newPage({viewport:{width:1000,height:700},acceptDownloads:true});
    page.setDefaultTimeout(6000);
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>network.push(r.url()));
    await page.setContent('<style>body{background:#292c31;margin:0}</style>');
    await page.evaluate(({source,dockSource,mode,initial,options})=>{
        window.unsafeWindow=window;window.saved={automatic:true,toast:false,collapsed:true,...options.saved};
        window.extraSaved={};window.GM_getValue=(key,fallback)=>key==='stos-plus:global:v1'?saved:extraSaved[key]??fallback;
        window.GM_setValue=(key,value)=>{if(key==='stos-plus:global:v1')saved=structuredClone(value);else extraSaved[key]=structuredClone(value);};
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
module.exports={fixture,item};
if(require.main===module)(async()=>{
    const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    try{
        for(const mode of ['NI','SI']){
            {
                const f=await fixture(browser,mode,{
                    1:item(1,2,'g',{name:'Zwój Czerwonego Smoka',cl:32}),
                    2:item(2,3,'fixture-special-bag',{name:'Teleport testowy',cl:32,st:40,x:-1,y:-1}),
                    3:item(3,10,'d',{tpl:40,name:'Torba testowa',cl:24,stat:'bag=24'})
                }),p=f.page;
                await f.open();
                assert.equal(await f.host.getByRole('tab').count(),2,'Bag controls and read-only depot search have separate tabs');
                assert.equal(await p.evaluate(()=>window.__gogatkiDepoPlus),undefined,'Stos+ does not start a depot controller');
                await p.evaluate(()=>{if(window.Engine)Engine.items.test=()=>({items:test.items});});
                const before=await p.evaluate(()=>structuredClone(test.items));
                const pending=p.waitForEvent('download');
                await f.host.getByRole('button',{name:'Sprawdź torby',exact:true}).click();
                const download=await pending;
                assert.equal(download.suggestedFilename(),'stos-plus-torby.json');
                const snapshot=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
                const all=snapshot.sources[mode==='NI'?'engineAll':'legacy'];
                assert.equal(snapshot.version,'1.4.2');
                assert.equal(all.items.find(i=>Number(i.id)===1).excludedByName,true);
                const special=all.items.find(i=>Number(i.id)===2);
                assert.equal(special.loc,'fixture-special-bag');
                assert.equal(special.acceptedByStos,false,'Report exposes an unsupported bag without accepting it for moves');
                assert.equal(special.stackRecognized,true);
                assert.equal(all.items.find(i=>Number(i.id)===3).stat,'bag=24');
                assert.deepEqual(await p.evaluate(()=>test.items),before,'Report does not mutate inventory');
                assert.deepEqual(await p.evaluate(()=>test.requests),[],'Report sends no game commands');
                await f.done();
            }
            {
                const scroll='Zwój Czerwonego Smoka';
                const f=await fixture(browser,mode,{
                    1:item(1,60,'g',{name:scroll}),2:item(2,20,'d',{name:'  zwój   czerwonego smoka  '.normalize('NFD')}),
                    3:item(3,50,'g',{tpl:20}),4:item(4,20,'d',{tpl:20}),
                    5:item(5,20,'g',{tpl:99,name:'Inna nazwa tego samego szablonu'}),6:item(6,50,'g',{tpl:99,name:scroll}),
                    7:item(7,2,'d',{tpl:77,name:'Zwój zbiega',stat:'amount=2;capacity=5;bind=1'}),
                    8:item(8,1,'g',{tpl:77,name:'Zwój zbiega',stat:'amount=1;capacity=5;bind=1'})
                }),p=f.page;
                await f.open();
                assert.equal(await f.host.locator('[data-exclusions]').inputValue(),scroll+'\nZwój zbiega','Existing settings gain both default scroll exclusions');
                await p.evaluate(()=>test.parse({depo:{},item:{2:{loc:'g',x:2,y:0},4:{loc:'g',x:4,y:0},7:{loc:'g',x:7,y:0}}}));
                await p.waitForFunction(()=>test.requests.length===1&&test.qty(test.items[3])===70);
                await f.host.getByRole('button',{name:'Połącz wszystko',exact:true}).click();
                await p.waitForFunction(()=>!GogatkiWindows.root(document.getElementById('gogatki-stos-plus')).querySelector('.merge').disabled);
                assert.equal(await p.evaluate(()=>test.requests.length),1,'Default exclusion covers automatic and manual merging');
                assert.deepEqual(await p.evaluate(()=>[1,2,5,6].map(id=>test.qty(test.items[id]))),[60,20,20,50],'Excluded source and target stacks remain untouched, including matching templates with another name');
                assert.deepEqual(await p.evaluate(()=>[7,8].map(id=>test.qty(test.items[id]))),[2,1],'Flee scrolls stay separate in automatic and manual merging');
                await f.done();
            }
            {
                const custom='Moja mikstura\nZwój Czerwonego Smoka';
                const f=await fixture(browser,mode,{1:item(1,2,'g',{name:'Zwój zbiega',stat:'amount=2;capacity=5;bind=1'}),2:item(2,1,'g',{name:'Zwój zbiega',stat:'amount=1;capacity=5;bind=1'})},{saved:{automatic:false,excludedNames:custom}}),p=f.page;
                await f.open();
                assert.equal(await f.host.locator('[data-exclusions]').inputValue(),custom+'\nZwój zbiega','Upgrade adds the new exclusion while retaining custom entries');
                assert.equal(await p.evaluate(()=>saved.exclusionDefaultsVersion),1,'Migration is persisted once');
                await f.host.getByRole('button',{name:'Połącz wszystko',exact:true}).click();
                assert.equal(await p.evaluate(()=>test.requests.length),0);
                await p.evaluate(()=>{window.__gogatkiStosPlus.destroy();test.install();});
                assert.equal(await f.host.locator('[data-exclusions]').inputValue(),custom+'\nZwój zbiega','Restart does not duplicate migrated entries');
                await f.host.locator('[data-exclusions]').fill(custom);
                await p.evaluate(()=>{window.__gogatkiStosPlus.destroy();test.install();});
                assert.equal(await f.host.locator('[data-exclusions]').inputValue(),custom,'A deliberate later removal is respected');
                await f.host.getByRole('button',{name:'Połącz wszystko',exact:true}).click();
                await p.waitForFunction(()=>test.requests.length===1);
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{
                    1:item(1,40),2:item(2,30),
                    3:item(3,20,'g',{stat:'ammo=20;capacity=100;bind=1',tpl:20,name:'Strzały'}),
                    4:item(4,30,'g',{stat:'ammo=30;capacity=100;bind=1',tpl:20,name:'Strzały'}),
                    5:item(5,30,'g',{tpl:30,name:'Inny przedmiot'}),6:item(6,20,'g',{tpl:30,name:'Inny przedmiot'})
                }),p=f.page;
                await f.open();
                const names='  MIKSTURA  \n\nstrzały\n';
                await f.host.locator('[data-exclusions]').fill(names);
                assert.equal(await p.evaluate(()=>saved.excludedNames),names,'Edited list is saved in userscript settings');
                await p.evaluate(()=>{window.__gogatkiStosPlus.destroy();test.install();});
                assert.equal(await f.host.locator('[data-exclusions]').inputValue(),names,'List survives a new instance');
                await f.host.getByRole('button',{name:'Połącz wszystko',exact:true}).click();
                await p.waitForFunction(()=>!GogatkiWindows.root(document.getElementById('gogatki-stos-plus')).querySelector('.merge').disabled);
                assert.equal(await p.evaluate(()=>test.requests.length),1,'Multiple excluded names also cover ammunition');
                assert.deepEqual(await p.evaluate(()=>[1,2,3,4].map(id=>test.qty(test.items[id]))),[40,30,20,30]);
                assert.equal(await p.evaluate(()=>Object.values(test.items).filter(i=>i.tpl===30).reduce((sum,i)=>sum+test.qty(i),0)),50);
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,40,'g',{name:'Zwój Czerwonego Smoka'}),2:item(2,30,'g',{name:'Zwój Czerwonego Smoka'})}),p=f.page;
                await f.open();await f.host.locator('[data-exclusions]').fill('');
                await p.evaluate(()=>{window.__gogatkiStosPlus.destroy();test.install();});
                assert.equal(await f.host.locator('[data-exclusions]').inputValue(),'','An intentionally empty list stays empty after restart');
                await f.host.getByRole('button',{name:'Połącz wszystko',exact:true}).click();
                await p.waitForFunction(()=>test.requests.length===1);
                assert.equal(await p.evaluate(()=>Object.values(test.items).reduce((sum,i)=>sum+test.qty(i),0)),70);
                await f.done();
            }
            {
                const f=await fixture(browser,mode,{1:item(1,95),2:item(2,50,'d'),3:item(3,80)},{responseDelay:150}),p=f.page;
                await f.open();await p.evaluate(()=>test.parse({depo:{},item:{2:{loc:'g',x:2,y:0}}}));
                await p.waitForFunction(()=>test.requests.length===1);
                await f.host.locator('[data-exclusions]').fill('Mikstura');
                await p.waitForTimeout(700);
                assert.equal(await p.evaluate(()=>test.requests.length),1,'Changing exclusions during a batch prevents subsequent moves');
                await f.done();
            }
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
                await p.waitForFunction(()=>GogatkiWindows.root(document.getElementById('gogatki-stos-plus')).querySelector('.merge').disabled===false);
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
                assert.equal(await f.host.locator('strong').first().textContent(),'Stos+');
                assert.equal(await f.host.locator('main').first().isVisible(),true,'Dock opens settings');
                await tile.click();
                await p.waitForFunction(()=>window.__gogatkiTileDock.isDocked(document.getElementById('gogatki-stos-plus')));
                await p.evaluate(()=>{dispatchEvent(new Event('resize'));test.parse({item:structuredClone(test.items)});test.parse({item:{2:{loc:'g',x:2,y:0}}});});
                await p.waitForFunction(()=>test.requests.length===1);
                await p.evaluate(()=>test.install());
                assert.equal(await tile.count(),1);assert.equal(await p.evaluate(()=>test.legacyDestroyed),1);
                await tile.click();await f.host.getByText('Automatycznie po wyjęciu z depozytu',{exact:true}).locator('input').uncheck();
                await p.evaluate(()=>{window.__gogatkiStosPlus.destroy();test.install();});
                await p.waitForFunction(()=>GogatkiWindows.root(document.getElementById('gogatki-stos-plus')).querySelector('[data-option="automatic"]').checked===false);
                await f.done();
            }
        }
        console.log('PASS: Stos+ module on NI/SI — auto withdrawal, matching bindings/templates, partial stacks, manual/ammo, immediate and delayed responses, cancellation, duplicate start, parser semantics, no HTTP and cleanup');
    }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
