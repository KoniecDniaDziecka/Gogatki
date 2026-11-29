const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../gogatki/modules/lootfilter.js'), 'utf8');

async function fixture(browser, mode, options = {}) {
    const page = await browser.newPage({viewport:{width:1000,height:700}});
    page.setDefaultTimeout(6000);
    const errors = [], requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    await page.setContent(`<style>.loot-window,#loots{position:absolute;left:100px;top:200px;min-width:300px;min-height:100px}.loot-item-wrapper,.loot-wrapper{display:inline-block;margin:20px}.slot,.item{width:40px;height:40px}.item{background:#444}.text-info{font:12px Arial}</style><div class="loot-window"></div><div id="loots"></div>`);
    await page.evaluate(({source, mode, options}) => {
        window.unsafeWindow = window;
        window.saved = {'loot-filter-settings-v1':{enabled:false,settingsOpen:true,right:24,top:20,minPrice:'5000',whiteList:['keep'],...options.config}};
        document.querySelector(mode === 'NI' ? '#loots' : '.loot-window').hidden = true;
        window.GM_getValue = (key, fallback) => saved[key] ?? fallback;
        window.GM_setValue = (key, value) => {saved[key] = structuredClone(value);};
        window.test = {requests:[],choices:new Map(),members:[{id:1,nick:'Ja',prof:'w'},{id:2,nick:'<img src=x onerror=alert(1)>',prof:'w'},{id:3,nick:'Mag',prof:'m'}],sequence:0};
        test.hero = {id:1,nick:'Ja',prof:'w',clan:0};
        const native = function(data, extra) {
            test.nativeThis = this; test.extra = extra; test.inputType = typeof data;
            if (extra === 'throw') throw Error('Native failure');
            if (typeof data === 'string') data = JSON.parse(data);
            if (data.loot?.init) {
                const root = document.querySelector(mode === 'NI' ? '.loot-window' : '#loots'); root.replaceChildren();
                for (const [id, raw] of Object.entries(data.item || {})) {
                    const wrapper = document.createElement('div'); wrapper.className = mode === 'NI' ? 'loot-item-wrapper' : 'loot-wrapper';
                    wrapper.setAttribute('loot-id',id);
                    if (mode === 'NI') wrapper.dataset.state = 'want';
                    const slot = document.createElement('div'), item = document.createElement('div'), text = document.createElement('div');
                    slot.className = 'slot'; item.className = 'item item-id-' + id;
                    if (mode === 'SI') {item.id = 'item' + id;wrapper.removeAttribute('loot-id');}
                    text.className = 'text-info'; slot.append(item);wrapper.append(slot,text);root.append(wrapper);
                    wrapper.addEventListener('click', () => {test.nativeClicks = (test.nativeClicks || 0) + 1;});
                }
            }
            if (options.mutate) {for (const item of Object.values(data.item || {})) {delete item.loc;item.stat='';item.name='consumed';}delete data.item;}
            return 42;
        };
        test.native = native;
        if (mode === 'NI') window.Engine = {hero:{d:test.hero},communication:{parseJSON:native},party:{getMembers:()=>new Map(test.members.map(member=>[member.id,{d:member}]))}};
        else {window.hero=test.hero;window.g={party:Object.fromEntries(test.members.map(member=>[member.id,member])),loots:{want:[1],must:[],not:[]}};window.parseInput=native;}
        window._g = (...args) => test.requests.push(args);
        test.parse = (data, extra) => mode === 'NI' ? Engine.communication.parseJSON(data,extra) : parseInput(data,extra);
        test.loot = (stat='reqp=w', loc='l', own) => ({loot:{init:1,source:loc==='k'?'colossus':'fight',endTs:++test.sequence},item:{1:{id:1,name:'Miecz <script>test</script>',cl:1,loc,own,stat}}});
        test.choice = value => {
            if (mode === 'NI') document.querySelector('[loot-id="1"]').dataset.state=value;
            else {for(const choice of ['want','must','not'])g.loots[choice]=choice===value?[1]:[];}
        };
        let definition;
        new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:value=>{definition=value;}},window,GM_getValue,GM_setValue);
        definition.start();
    },{source,mode,options});
    const panel = page.locator('#standalone-loot-filter');await panel.waitFor();
    const badge = page.locator('[data-gogatki-loot-chance] button');
    const waitText = text => page.waitForFunction(text=>document.querySelector('[data-gogatki-loot-chance]')?.shadowRoot.querySelector('button').textContent===text,text);
    return {page,panel,badge,waitText,async close(){await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));assert.deepEqual(errors,[],mode+' browser errors');assert.deepEqual(requests,[],mode+' network requests');await page.close();}};
}

(async () => {
    const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
    try {
        for (const mode of ['NI','SI']) {
            const f = await fixture(browser, mode, {mutate:true}), p = f.page;
            const result = await p.evaluate(()=>{const owner=window.Engine?.communication||window;return [test.parse(test.loot(),'kept'),test.nativeThis===owner,test.extra];});
            assert.deepEqual(result,[42,true,'kept']);
            await f.waitText('≈0%');
            await p.evaluate(()=>test.choice('must'));await f.waitText('≈50%');
            await f.badge.hover();
            const tip = p.locator('[data-gogatki-loot-chance-tip]');await tip.waitFor({state:'visible'});
            assert.equal(await tip.locator('.row').count(),3);
            assert((await tip.locator('small').textContent()).includes('decyzje innych są nieznane'));
            assert((await tip.locator('.rows').textContent()).includes('<img src=x onerror=alert(1)>'));
            assert.equal(await tip.locator('img,script').count(),0,'Names are rendered as text');
            await f.badge.click();assert.equal(await p.evaluate(()=>test.nativeClicks||0),0,'Inspecting a percentage does not select an item');
            await p.evaluate(()=>test.choice('not'));await f.waitText('≈0%');
            await p.evaluate(()=>{test.parse(test.loot(''));test.choice('must');});await f.waitText('≈33,3%');
            await p.evaluate(()=>{test.members=[];if(window.g)g.party={};test.parse(test.loot(''));});await f.waitText('≈100%');
            // A solo fight excludes old party members from the draw.
            await p.evaluate(()=>{
                test.members=[{id:1,nick:'Ja',prof:'w'},{id:2,nick:'Inny',prof:'w'}];
                if(window.g)g.party=Object.fromEntries(test.members.map(member=>[member.id,member]));
                test.parse({f:{init:1,w:{1:{id:1,team:1,prof:'w'},'-2':{id:-2,team:2}}}});
                test.parse(test.loot(''));
            });await f.waitText('≈100%');
            await p.evaluate(()=>test.parse(test.loot('', 'k', 1)));await f.waitText('100%');
            await f.badge.hover();assert((await tip.locator('.rows').textContent()).includes('Bez losowania'));
            await p.evaluate(()=>test.parse(test.loot('', 'k', 2)));await f.waitText('0%');
            await p.evaluate(()=>test.parse(test.loot('', 'k')));await f.waitText('—');
            await p.evaluate(()=>test.parse({item:{1:{own:1}}}));await f.waitText('100%');
            const toggle = f.panel.locator('[data-loot-chance]');
            await toggle.uncheck();await f.badge.waitFor({state:'detached'});
            assert.equal(await p.evaluate(()=>saved['loot-filter-settings-v1'].lootChance.enabled),false);
            assert.equal(await p.evaluate(()=>saved['loot-filter-settings-v1'].minPrice),'5000');
            assert.equal(await p.evaluate(()=>saved['loot-filter-settings-v1'].enabled),false);
            await p.evaluate(()=>test.parse(test.loot('')));assert.equal(await f.badge.count(),0);
            await toggle.check();await f.waitText('≈100%');
            assert.deepEqual(await p.evaluate(()=>test.requests),[],'Chance estimates make no game requests');
            await p.evaluate(()=>document.querySelector('.loot-window').style.display=document.querySelector('#loots').style.display='none');
            await f.badge.waitFor({state:'detached'});
            await f.close();

            const failure = await fixture(browser,mode), q=failure.page;
            assert.equal(await q.evaluate(()=>{try{test.parse(test.loot(),'throw');return false;}catch(error){return error.message==='Native failure';}}),true);
            assert.equal(await failure.badge.count(),0,'Failed native parse does not produce a chance display');
            await q.evaluate(()=>test.parse(JSON.stringify(test.loot('')),'string'));
            await failure.waitText('≈33,3%');
            assert.equal(await q.evaluate(()=>test.inputType),'string');
            await q.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
            assert.equal(await q.locator('[data-gogatki-loot-chance],[data-gogatki-loot-chance-tip]').count(),0);
            assert.equal(await q.evaluate(()=>(window.Engine?.communication.parseJSON||window.parseInput)===test.native),true);
            assert.equal(await q.locator('.slot').evaluate(node=>node.style.position),'');
            await failure.close();

            if (mode === 'NI') {
                const fallback = await fixture(browser,mode), r=fallback.page;
                await r.evaluate(()=>{
                    Engine.party={};
                    test.parse({party:{members:{1:{id:1,prof:'w',nick:'Ja'},2:{id:2,prof:'m',nick:'Mag'}}}});
                    test.parse(test.loot(''));
                });await fallback.waitText('≈50%');
                await r.evaluate(()=>test.parse({party:{leader:1}}));await fallback.waitText('≈50%');
                await r.evaluate(()=>{test.parse({party:{members:{1:{id:1,prof:'w'},2:{id:2,prof:'m'},3:{id:3,prof:'h'}}}});});await fallback.waitText('≈33,3%');
                await r.evaluate(()=>test.parse({party:null}));await fallback.waitText('≈33,3%');
                await r.evaluate(()=>test.parse(test.loot('')));await fallback.waitText('≈100%');
                await fallback.close();
            }
        }
        console.log('PASS: Lootfilter chance estimates on NI/SI; professions/choices, neutral items, Map party members, solo fight, colossus ownership, mutation-safe packets, tooltip safety, toggle, no requests, native parser semantics and cleanup');
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
