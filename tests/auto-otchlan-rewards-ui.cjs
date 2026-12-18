const {chromium} = require('playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, process.env.AUTO_ABYSS_MODULE === '1' ? '../gogatki/modules/otchlan-plus.js' : '../gogatki/standalone/auto-otchlan.user.js'), 'utf8');
(async () => {
    const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox']});
    const errors = [];
    async function open(ni, memory = {}) {
        const p = await browser.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => errors.push(e.message));
        await p.route('https://test.margonem.pl/**', r => r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
        await p.goto('https://test.margonem.pl/');
        await p.evaluate(({ni,memory}) => {
            window.unsafeWindow = window; window.memory = memory; window.requests = []; window.parsing = false;
            window.earned = 0; window.claimed = 0; window.missing = false; window.locked = false;
            window.GM_getValue = (k,d) => structuredClone(memory[k] ?? d);
            window.GM_setValue = (k,v) => memory[k] = structuredClone(v);
            window.GogatkiRuntime = {register: d => d.start()};
            const h = {id:1,nick:'Tester',prof:'w'};
            const parser = packet => { parsing = true; try { delete packet.f; delete packet.match_profile; delete packet.matchmaking_state; return 'native'; } finally { parsing = false; } };
            if (ni) { window.Engine = {allInit:true,hero:{d:h},communication:{parseJSON:parser},lock:{check:k=>k==='battle' && locked}}; window.emit = p => Engine.communication.parseJSON(p); }
            else { window.hero = h; window.g = {init:5,lock:{check:k=>k==='battle' && locked}}; window.parseInput = parser; window.emit = p => parseInput(p); }
            window.rewardProfile = () => ({match_profile:{daily_stages:missing ? undefined : Object.fromEntries([6,9,12,15].map((max,id)=>[id,
                {id,points_cur:id===0?earned*3:0,points_max:max,rewards_cur:id===0?earned:0,rewards_last:id===0?claimed:0,rewards_max:max/3}]))}});
            window._g = (q,cb) => {
                requests.push({q,parsing}); let packet;
                if(q==='match&a=profile')packet=rewardProfile();
                else if(q==='match&a=collect') { if(missing || earned<=claimed)throw Error('Speculative claim'); claimed=earned;packet=rewardProfile(); }
                else if(q==='match&a=main')packet={matchmaking_state:0};
                else throw Error('Unexpected game command '+q);
                setTimeout(()=>{emit(packet);cb(packet);},20);
            };
            window.endFight = points => { earned=points;locked=true;emit({matchmaking_state:5,f:{init:1}});emit({matchmaking_state:0,f:{endBattle:1}}); };
            window.closeFight = () => { locked=false;emit({f:{close:1}}); };
        }, {ni,memory});
        await p.addScriptTag({content:source}); await p.locator('#gogatki-auto-otchlan').waitFor();
        await p.evaluate(()=>emit({matchmaking_state:0})); return p;
    }
    const host = p => p.locator('#gogatki-auto-otchlan');
    const count = (p,command) => p.evaluate(command=>requests.filter(r=>r.q===command).length,command);
    async function waitCount(p,command,n) { await p.waitForFunction(({command,n})=>requests.filter(r=>r.q===command).length===n,{command,n}); await p.waitForTimeout(100); }
    try {
        for(const ni of [true,false]) {
            const p=await open(ni),toggle=host(p).locator('[data-auto-collect]');
            assert.equal(await toggle.isChecked(),false);assert.equal(await count(p,'match&a=profile'),0);
            await toggle.check();await waitCount(p,'match&a=profile',1);await p.waitForTimeout(1000);
            assert.equal(await count(p,'match&a=collect'),0,'initial empty state is read, never claimed');
            await host(p).locator('.control').click();
            await p.evaluate(()=>endFight(0));await p.waitForTimeout(800);
            assert.equal(await count(p,'match&a=profile'),1,'no check while ended battle is still locked');
            await p.evaluate(()=>closeFight());await waitCount(p,'match&a=profile',2);
            assert.equal(await count(p,'match&a=collect'),0,'no reward after fight means zero attempts');
            await p.evaluate(()=>{endFight(1);closeFight();});await waitCount(p,'match&a=collect',1);
            assert.equal(await count(p,'match&a=profile'),3);assert.equal(await host(p).locator('main').isVisible(),false);
            await p.evaluate(()=>{endFight(1);closeFight();});await waitCount(p,'match&a=profile',4);await p.waitForTimeout(800);
            assert.equal(await count(p,'match&a=collect'),1,'next battle does not re-claim the same reward');
            await p.evaluate(()=>{missing=true;endFight(2);closeFight();});await waitCount(p,'match&a=profile',5);await p.waitForTimeout(800);
            assert.equal(await count(p,'match&a=collect'),1,'missing counters do not authorize a claim');
            await p.evaluate(()=>{missing=false;emit(rewardProfile());});await waitCount(p,'match&a=collect',2);
            await host(p).locator('.control').click();await toggle.uncheck();
            await p.evaluate(()=>{endFight(2);closeFight();});await p.waitForTimeout(800);assert.equal(await count(p,'match&a=profile'),5);
            await toggle.check();await waitCount(p,'match&a=profile',6);await p.waitForTimeout(800);assert.equal(await count(p,'match&a=collect'),2);
            assert(await p.evaluate(()=>requests.every(r=>!r.parsing)),'all requests occur after native parsing');
            assert.equal(await host(p).locator('[data-enabled]').isChecked(),false,'reward checks do not enable combat');
            const memory=await p.evaluate(()=>window.memory);await p.evaluate(()=>__gogatkiAutoAbyss.destroy());await p.close();
            const reload=await open(ni,memory);assert(await host(reload).locator('[data-auto-collect]').isChecked());
            await waitCount(reload,'match&a=profile',1);assert.equal(await count(reload,'match&a=collect'),0);
            await reload.evaluate(()=>__gogatkiAutoAbyss.destroy());await reload.close();
            console.log((ni?'NI':'SI')+' PASS availability before claim, empty/claimed/missing rewards, one check per closed fight, minimized operation, opt-in and persistence');
        }
        assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
