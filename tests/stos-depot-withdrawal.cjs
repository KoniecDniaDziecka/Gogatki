const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {fixture,item}=require('./stos-plus.cjs');
const pixel='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
async function setup(browser,mode,initial,options={}){
    const f=await fixture(browser,mode,initial,{saved:{automatic:options.automatic===true}}),p=f.page;
    await p.evaluate(options=>{
        const native=_g;test.withdrawals=[];test.active=0;test.maxActive=0;
        const node=document.createElement('div');node.className='depo';node.textContent='fixture';document.body.append(node);
        window._g=query=>{
            if(!query.startsWith('depo&get='))return native(query);
            test.requests.push(query);test.withdrawals.push(query);test.active++;test.maxActive=Math.max(test.maxActive,test.active);
            const id=Number(new URLSearchParams(query).get('get')),source=test.items[id];
            if(options.noResponse)return;
            const respond=()=>{
                if(options.error){test.parse({error:'Brak wolnego miejsca w torbie.'});test.active--;return;}
                if(options.deleteOnly){test.parse({item:{[id]:{del:1}}});test.active--;return;}
                if(options.absorb){
                    const target=Object.values(test.items).find(i=>i.loc==='g'&&i.tpl===source.tpl);
                    const gain={[target.id]:test.update(target,test.qty(target)+test.qty(source))};
                    if(options.splitAck){test.parse({item:{[id]:{del:1}}});setTimeout(()=>{test.parse({item:gain});test.active--;},25);}
                    else{test.parse({item:{[id]:{del:1},...gain}});test.active--;}
                }else{test.parse({item:{[id]:{loc:'g',st:0,x:200+id,y:0}}});test.active--;}
            };
            if(options.responseDelay)setTimeout(respond,options.responseDelay);else respond();
        };
        if(options.shortTimeout){const original=setTimeout;window.setTimeout=(fn,delay,...args)=>original(fn,delay===10000?80:delay,...args);}
    },options);
    await f.open();await f.host.getByRole('tab',{name:'Depozyt',exact:true}).click();
    await f.host.getByRole('button',{name:'Sprawdź depozyt',exact:true}).click();
    return f;
}
const operation=f=>f.host.locator('.depot-operation');
async function completed(f,count){await f.page.waitForFunction(count=>document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.depot-operation').textContent===`Wyjęto: ${count}/${count}.`,count);}
(async()=>{
    const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
    try{
        for(const mode of ['NI','SI']){
            {
                const f=await setup(browser,mode,{1:item(1,20,'g'),2:item(2,30,'d',{icon:pixel}),3:item(3,10,'d',{icon:pixel})},{responseDelay:35});
                const group=f.host.locator('.depot-group');
                assert.equal(await group.locator('img').getAttribute('src'),pixel,'Native item image is displayed');
                assert.equal(await group.locator('img').getAttribute('loading'),'lazy');
                await group.locator('summary').click({button:'right'});await completed(f,2);
                assert.deepEqual(await f.page.evaluate(()=>test.withdrawals),['depo&get=2','depo&get=3']);
                assert.equal(await f.page.evaluate(()=>test.maxActive),1,'Wait for acknowledgement before each withdrawal');
                assert.equal(await f.page.evaluate(()=>Object.values(test.items).filter(i=>i.loc==='d').length),0);
                await f.done();
            }
            {
                const f=await setup(browser,mode,{1:item(1,30,'g'),2:item(2,20,'d'),3:item(3,100,'d'),4:item(4,20,'d',{stat:'amount=20;capacity=100;bind=2'})});
                await f.host.getByLabel('Tylko do połączenia',{exact:true}).check();
                await f.host.locator('.depot-group summary').click({button:'right'});await completed(f,1);
                assert.deepEqual(await f.page.evaluate(()=>test.withdrawals),['depo&get=2'],'Filtered PPM withdraws only matching partial stacks');
                assert.deepEqual(await f.page.evaluate(()=>[test.items[3].loc,test.items[4].loc]),['d','d']);
                await f.done();
            }
            for(const splitAck of [false,true]){
                const f=await setup(browser,mode,{1:item(1,20,'g'),2:item(2,10,'d'),3:item(3,15,'d')},{absorb:true,splitAck});
                await f.host.locator('.depot-group summary').click({button:'right'});await completed(f,2);
                assert.equal(await f.page.evaluate(()=>test.qty(test.items[1])),45,'A merged native withdrawal is acknowledged by quantity gain');
                assert.equal(await f.page.evaluate(()=>test.maxActive),1);await f.done();
            }
            {
                const f=await setup(browser,mode,{2:item(2,20,'d'),3:item(3,30,'d'),4:item(4,100,'d')});
                await f.host.getByLabel('Tylko do połączenia',{exact:true}).check();
                await f.host.locator('.depot-group summary').click({button:'right'});await completed(f,2);
                assert.deepEqual(await f.page.evaluate(()=>test.withdrawals),['depo&get=2','depo&get=3'],'General filtered PPM also withdraws depot-only pairs');
                assert.equal(await f.page.evaluate(()=>test.items[4].loc),'d','Full stacks stay in depot');
                await f.done();
            }
            {
                const f=await setup(browser,mode,{2:item(2,20,'d'),3:item(3,30,'d')});
                await f.host.getByLabel('Tylko do połączenia',{exact:true}).check();
                await f.page.evaluate(()=>{test.items[3].stat='amount=100;capacity=100;bind=1';});
                await f.host.locator('.depot-group summary').click({button:'right'});
                assert.equal(await f.page.evaluate(()=>test.withdrawals.length),0,'A stale depot-only match cannot withdraw a lone partial stack');
                await f.done();
            }
            {
                const f=await setup(browser,mode,{1:item(1,20,'g'),2:item(2,30,'d'),3:item(3,10,'d')},{error:true});
                await f.host.locator('.depot-group summary').click({button:'right'});
                await f.page.waitForFunction(()=>document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.depot-operation').textContent.includes('Brak wolnego miejsca'));
                assert.equal(await f.page.evaluate(()=>test.withdrawals.length),1,'Server error prevents the next withdrawal');await f.done();
            }
            {
                const f=await setup(browser,mode,{1:item(1,20,'g'),2:item(2,30,'d'),3:item(3,10,'d')},{noResponse:true,shortTimeout:true});
                await f.host.locator('.depot-group summary').click({button:'right'});
                await f.page.waitForFunction(()=>document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.depot-operation').textContent.includes('Brak potwierdzenia'));
                assert.equal(await f.page.evaluate(()=>test.withdrawals.length),1,'Unacknowledged request is never retried');await f.done();
            }
            {
                const f=await setup(browser,mode,{1:item(1,20,'g'),2:item(2,30,'d'),3:item(3,10,'d')},{deleteOnly:true,shortTimeout:true});
                await f.host.locator('.depot-group summary').click({button:'right'});
                await f.page.waitForFunction(()=>document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.depot-operation').textContent.includes('Brak potwierdzenia'));
                assert.equal(await f.page.evaluate(()=>test.withdrawals.length),1,'Deletion without a matching bag gain is not an acknowledgement');await f.done();
            }
            for(const action of ['stop','close','hero','dispose']){
                const f=await setup(browser,mode,{1:item(1,20,'g'),2:item(2,30,'d'),3:item(3,10,'d')},{responseDelay:500});
                await f.host.locator('.depot-group summary').click({button:'right'});
                await f.page.waitForFunction(()=>test.withdrawals.length===1);
                if(action==='stop')await f.host.getByRole('button',{name:'Stop wyjmowania',exact:true}).click();
                if(action==='close')await f.page.evaluate(()=>document.querySelector('.depo').remove());
                if(action==='hero')await f.page.evaluate(()=>{(window.Engine?.hero?.d||window.hero).id=999;test.parse({});});
                if(action==='dispose')await f.page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
                await f.page.waitForTimeout(650);
                assert.equal(await f.page.evaluate(()=>test.withdrawals.length),1,action+' prevents further commands');await f.done();
            }
        }
        {
            const f=await setup(browser,'NI',{1:item(1,30,'g'),2:item(2,20,'d')});
            await f.host.getByLabel('Tylko do połączenia',{exact:true}).check();
            await f.page.evaluate(()=>{test.items[2].stat='amount=100;capacity=100;bind=1';});
            await f.host.locator('.depot-group summary').click({button:'right'});
            assert.equal(await f.page.evaluate(()=>test.withdrawals.length),0,'Revalidate stale results before sending');await f.done();
        }
        {
            const f=await setup(browser,'NI',{1:item(1,30,'g'),2:item(2,20,'d'),3:item(3,10,'d')},{automatic:true});
            await f.host.locator('.depot-group summary').click({button:'right'});await completed(f,2);
            await f.page.waitForFunction(()=>Object.values(test.items).filter(i=>i.loc==='g').length===1);
            assert.equal(await f.page.evaluate(()=>test.qty(Object.values(test.items).find(i=>i.loc==='g'))),60,'Automatic bag stacking resumes after withdrawal');await f.done();
        }
        console.log('PASS Stos+ group PPM withdrawal and icons: NI/SI, filtered groups, sequential/direct/split acknowledgements, errors, no retry, stop/close/hero/cleanup, stale results and automatic stacking.');
    }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
