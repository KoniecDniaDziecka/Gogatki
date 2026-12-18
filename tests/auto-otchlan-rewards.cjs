const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const core = fs.readFileSync(path.join(__dirname, '../sources/auto-otchlan/core.js'), 'utf8');
const {createState, consume, createController} = new Function(core + ';return {createState,consume,createController}')();
const stages = (earned = 0, claimed = 0) => Object.fromEntries([6,9,12,15].map((max,id) => [id,
    {id,points_cur:id===0?earned*3:0,points_max:max,rewards_last:id===0?claimed:0,rewards_cur:id===0?earned:0,rewards_max:max/3}]));
function fixture() {
    const state = createState(), settings = {enabled:false,autoF:false,autoCollect:false}, calls = [], status = [];
    let time = 10000, allowed = true, delayHook = null, requestHook = null;
    consume(state, {}, 'test:1', 1);
    const api = {settings:()=>settings,ready:()=>true,now:()=>time,canCollect:()=>allowed,
        delay:async ms=>{time+=ms;const hook=delayHook;delayHook=null;hook?.();},
        request:async q=>{calls.push(q);if(requestHook)await requestHook(q);},
        status:t=>status.push(t),pause:t=>{settings.enabled=false;status.push(t);}};
    const controller = createController(state, api);
    return {state,settings,calls,status,controller,packet:p=>consume(state,p,'test:1',1),
        advance:()=>time+=3000,allowed:v=>allowed=v,onDelay:f=>delayHook=f,onRequest:f=>requestHook=f};
}
(async () => {
    let f = fixture(); f.packet({matchmaking_state:0}); await f.controller.tick(); assert.deepEqual(f.calls, []);
    f.settings.autoCollect = true; await f.controller.tick();
    assert.deepEqual(f.calls, ['match&a=profile'], 'unknown availability causes a read, never a speculative collection');
    for (let i=0;i<10;i++) { f.advance(); await f.controller.tick(); }
    assert.equal(f.calls.length, 1, 'missing profile does not cause polling or blind claims');
    assert.match(f.status.at(-1), /Brak potwierdzonego/);

    f = fixture(); f.settings.autoCollect = true;
    f.onRequest(q=>{if(q==='match&a=main')f.packet({matchmaking_state:0});if(q==='match&a=profile')f.packet({match_profile:{daily_stages:stages(1)}});});
    await f.controller.tick(); await f.controller.tick(); await f.controller.tick();
    assert.deepEqual(f.calls, ['match&a=main','match&a=profile','match&a=collect'], 'initial read confirms an actually unlocked reward before collection');
    f.advance(); await f.controller.tick(); assert.equal(f.calls.length, 3);

    f = fixture(); f.settings.autoCollect = true;
    let earned = 0, claimed = 0;
    f.onRequest(q=>{
        if(q==='match&a=profile')f.packet({match_profile:{daily_stages:stages(earned,claimed)}});
        if(q==='match&a=collect'){claimed=earned;f.packet({match_profile:{daily_stages:stages(earned,claimed)}});}
    });
    const battle = async () => {
        f.packet({matchmaking_state:5,f:{init:1}}); await f.controller.tick();
        f.packet({matchmaking_state:0,f:{endBattle:1}}); await f.controller.tick();
        const before=f.calls.length; f.packet({f:{close:1}}); f.allowed(false); await f.controller.tick();
        assert.equal(f.calls.length,before,'read and claim wait for native close and lock release');
        f.allowed(true); f.advance(); await f.controller.tick(); await f.controller.tick();
    };
    await battle(); assert.deepEqual(f.calls,['match&a=profile'],'a battle without an unlocked reward produces zero collection attempts');
    earned=1; await battle(); assert.deepEqual(f.calls,['match&a=profile','match&a=profile','match&a=collect']);
    f.packet({match_summary:{daily_stage:{id:0,points_cur:3,points_max:6}}});
    f.packet({match_profile:{daily_stages:stages(1,0)}});f.advance();await f.controller.tick();
    assert.equal(f.calls.filter(q=>q==='match&a=collect').length,1,'a repeated stale counter packet cannot claim the same unlocked reward again');
    await battle(); assert.equal(f.calls.filter(q=>q==='match&a=collect').length,1,'already claimed reward is not claimed after the next battle');
    earned=2; await battle(); assert.equal(f.calls.filter(q=>q==='match&a=collect').length,2,'a new threshold unlocks exactly one new claim');
    assert.equal(f.calls.filter(q=>q==='match&a=profile').length,4,'one availability check per closed fight');
    for(let i=0;i<10;i++){f.advance();await f.controller.tick();}
    assert.equal(f.calls.length,6,'idle state does not poll or collect');

    // Both positive availability and the live game state are rechecked after the delay.
    for(const cancel of [f=>{f.settings.autoCollect=false;f.controller.collectChanged();},
        f=>f.packet({matchmaking_state:2,matchmaking_confirmation:{accept:0}}),
        f=>consume(f.state,{matchmaking_state:0},'other:2',2),f=>f.controller.destroy(),
        f=>f.packet({match_profile:{daily_stages:stages(1,1)}})]) {
        f=fixture();f.settings.autoCollect=true;f.packet({matchmaking_state:0,match_profile:{daily_stages:stages(1)}});
        f.onDelay(()=>cancel(f));await f.controller.tick();assert.deepEqual(f.calls,[],'stale or no-longer-available rewards are not claimed');
    }
    f=fixture();f.settings.autoCollect=true;f.settings.enabled=true;
    f.packet({matchmaking_state:0,match_profile:{daily_stages:stages(1)}});
    f.onRequest(q=>{if(q==='match&a=collect')throw Error('Brak miejsca w torbie');});
    await f.controller.tick();f.advance();await f.controller.tick();
    assert.deepEqual(f.calls,['match&a=collect','match&a=signin'],'failed confirmed collection is not retried on every tick');
    f=fixture();f.settings.autoCollect=true;f.packet({matchmaking_state:0});f.controller.rewardsCollected();await f.controller.tick();
    assert.deepEqual(f.calls,[],'manual success suppresses automatic duplicate');
    f=fixture();f.settings.autoCollect=true;f.packet({matchmaking_state:1});f.controller.disable();
    await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(f.calls,['match&a=signout'],'explicit withdrawal has priority');
    f=fixture();f.settings.autoCollect=true;f.settings.enabled=true;f.packet({matchmaking_state:0,match_profile:{daily_stages:stages()}});
    await f.controller.tick();assert.deepEqual(f.calls,['match&a=signin'],'known zero rewards never delay joining with an empty claim');
    f=fixture();f.settings.autoCollect=true;f.packet({matchmaking_state:0});f.onRequest(()=>{throw Error('Brak odpowiedzi');});
    await f.controller.tick();for(let i=0;i<10;i++){f.advance();await f.controller.tick();}assert.deepEqual(f.calls,['match&a=profile'],'failed availability check never turns into a collection');
    console.log('PASS: post-fight availability read; zero speculative claims; actual unlock thresholds; one read per fight; no idle polling; unknown/error/claimed data; delayed guards; cancellation; manual deduplication; withdrawal priority.');
})().catch(error=>{console.error(error);process.exitCode=1;});
