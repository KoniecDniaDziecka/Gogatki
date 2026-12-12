// Extracted from Gargonem's autoAbyss and matchmaking helpers.
// Original source: KoniecDniaDziecka/test/margonem-sources/gargonem.original.js
// Gargonem SHA-256: 1fa3e175c079698bc29ed0a5df223fd5b07297a58b95974e2b83bddf10ac5859
// Independent adapter; no React, Gargonem runtime, purchases or remote code loading.
const PHASE = Object.freeze({NONE:0, SEARCHING:1, FOUND:2, PREPARATION:3, ACCEPTED:4, BATTLING:5});
const PROFESSIONS = Object.freeze({w:'Wojownik',p:'Paladyn',b:'Tancerz ostrzy',m:'Mag',t:'Tropiciel',h:'Łowca'});
function suitableProfessions(build, heroProf, item) {
    const name = String(build.name || '').toLowerCase();
    if (!Array.isArray(build.items) || !Number.isFinite(build.skillsLearnt) || !Number.isFinite(build.skillsTotal) ||
        build.skillsLearnt < .7 * build.skillsTotal || build.items.some((id,index) => !(item(id)?.loc === 'g' || index === 6 && heroProf === 'w')) ||
        ['kolos','tytan','ustawk','10'].some(word => name.includes(word))) return [];
    if (name.includes('exp')) return Object.keys(PROFESSIONS);
    const abbreviated = name.replace(/pvp|1h|2h|ogień|ogien|blysk|błysk|zimno|fizyk|gr|truta|\s/g,'').trim();
    if (/^[wpbmth]+$/.test(abbreviated)) return [...new Set(abbreviated)];
    const aliases = {w:['woj','wojownik'],p:['pal','paladyn'],b:['tanc','tancerz','tańc'],m:['mag'],h:['lowca','łowca'],t:['trop','tropiciel']};
    const named = Object.keys(aliases).filter(prof => aliases[prof].some(word => name.includes(word)));
    if (named.length) return named;
    const has = (...words) => words.some(word => name.includes(word));
    if (heroProf === 'w') { if (has('1h','gr')) return ['b','h','t']; if (has('2h')) return ['m','p','w']; }
    if (heroProf === 'p' || heroProf === 't') { if (has('ogien','ogień')) return ['b','h','t']; if (has('blysk','błysk')) return ['p','w']; if (has('zimno')) return ['m']; }
    if (heroProf === 'b' && has('gr','truta')) return Object.keys(PROFESSIONS);
    if (heroProf === 'm') { if (has('ogien','ogień')) return ['b','h','t']; if (has('zimno','blysk','błysk')) return ['m','p','w']; }
    if (heroProf === 'h') { if (has('truta')) return ['m','p','w']; if (has('gr')) return ['p','w','b','h','t']; }
    return [];
}
function chooseBuild(prof, mappings, builds, heroProf, item) {
    if (Object.hasOwn(mappings,prof) && mappings[prof] !== '') {
        if (String(mappings[prof]) === '-1') return {build:null};
        const build = builds[String(mappings[prof])];
        return build ? {build} : {error:'Wybrany zestaw jest niedostępny. Otwórz zestawy postaci w grze.'};
    }
    let best = null, specificity = Infinity;
    for (const build of Object.values(builds)) {
        const professions = suitableProfessions(build,heroProf,item);
        if (professions.includes(prof) && professions.length < specificity) { best = build; specificity = professions.length; }
    }
    return {build:best};
}
function validAbyssStage(stage) {
    return !!stage && ['id','points_cur','points_max'].every(key=>stage[key]!=null && stage[key]!=='' && Number.isFinite(Number(stage[key]))) &&
        Number.isInteger(Number(stage.id)) && Number(stage.id)>=0 && Number(stage.id)<=3 && Number(stage.points_cur)>=0 && Number(stage.points_max)>0;
}
function abyssProfileStages(value) {
    if(!value || typeof value!=='object')return null;
    const stages=Object.values(value).filter(validAbyssStage).sort((a,b)=>Number(a.id)-Number(b.id));
    return stages.length===4 && stages.every((stage,index)=>Number(stage.id)===index)?stages.map(stage=>({...stage})):null;
}
function abyssProfileRewardsCollected(stages) {
    return Array.isArray(stages) && stages.length===4 && stages.every((stage,index)=>validAbyssStage(stage) && Number(stage.id)===index && Number(stage.points_cur)>=Number(stage.points_max) &&
        ['rewards_last','rewards_cur','rewards_max'].every(key=>stage[key]!=null && stage[key]!=='' && Number.isInteger(Number(stage[key]))) &&
        Number(stage.rewards_max)>0 && Number(stage.rewards_cur)>=Number(stage.rewards_max) && Number(stage.rewards_last)>=Number(stage.rewards_max));
}
function abyssPendingRewards(state) {
    const stages=state.dailyStages;
    if(!Array.isArray(stages)||stages.length!==4||!stages.every(stage=>
        ['rewards_last','rewards_cur'].every(key=>stage[key]!=null && stage[key]!=='' && Number.isInteger(Number(stage[key])) && Number(stage[key])>=0) &&
        Number(stage.rewards_cur)>=Number(stage.rewards_last)))return null;
    return stages.some(stage=>Number(stage.rewards_cur)>Number(stage.rewards_last));
}
function createState() {
    return {profile:null,phase:null,revision:0,confirmation:null,preparation:null,builds:{},current:null,battle:{active:false,ended:false,auto:false},summary:null,dailyStages:null,progressAt:null,battleSerial:0,rewardSerial:0,rewardSignature:null};
}
function consume(state, packet, profile, heroId) {
    if (!packet || typeof packet !== 'object' || !profile) return;
    if (state.profile !== profile) { const revision=state.revision+1; Object.assign(state,createState(),{profile,revision}); }
    const before = JSON.stringify([state.phase,state.preparation?.opponent_prof,state.preparation?.opponent_id,state.confirmation?.opponent_id,state.confirmation?.accept]);
    if (packet.builds) {
        const data = packet.builds;
        if (data.action === 'INIT') state.builds = {};
        for (const build of Array.isArray(data.list)?data.list:[]) if (build && build.id!=null && Number.isInteger(Number(build.id)) && Number(build.id)>=0) {
            state.builds[String(build.id)] = {...state.builds[String(build.id)],...build,id:Number(build.id)};
        }
        if (data.currentId != null && Number.isInteger(Number(data.currentId))) state.current = Number(data.currentId);
    }
    if (Number.isInteger(Number(packet.matchmaking_state)) && packet.matchmaking_state != null && Number(packet.matchmaking_state)>=0 && Number(packet.matchmaking_state)<=5) {
        state.phase = Number(packet.matchmaking_state);
        if (state.phase !== PHASE.FOUND) state.confirmation=null;
        if (![PHASE.PREPARATION,PHASE.ACCEPTED].includes(state.phase)) state.preparation=null;
    }
    if (packet.matchmaking_confirmation && state.phase === PHASE.FOUND) state.confirmation={...packet.matchmaking_confirmation};
    if (packet.matchmaking_preparation && [PHASE.PREPARATION,PHASE.ACCEPTED].includes(state.phase)) state.preparation={...packet.matchmaking_preparation};
    if (packet.f) {
        const f=packet.f;
        if (f.init != null) {
            if (!state.battle.active || state.battle.ended) state.battleSerial++;
            state.battle={active:true,ended:false,auto:false};
        }
        const self=f.w?.[String(heroId)] ?? Object.values(f.w || {}).find(w=>String(w.id)===String(heroId));
        if (self?.fast != null) state.battle.auto=Number(self.fast)===1;
        if (Number(f.auto)===1) state.battle.auto=true;
        if (Number(f.endBattle)===1) state.battle.ended=true;
        if (Number(f.close)===1) state.battle={active:false,ended:false,auto:false};
    }
    const stages=abyssProfileStages(packet.match_profile?.daily_stages);
    let daily=packet.match_summary?.daily_stage || packet.match_main?.daily_stage || packet.match_profile?.daily_stage;
    if(stages){state.dailyStages=stages;daily=stages.find(stage=>Number(stage.points_cur)<Number(stage.points_max)) || stages[3];}
    else if(validAbyssStage(daily))state.dailyStages=null;
    if (validAbyssStage(daily)) {
        state.summary={...daily};state.progressAt=Date.now();
        const signature=JSON.stringify([state.battleSerial,state.summary.id,state.summary.points_cur,state.summary.points_max,state.summary.rewards_last,state.summary.rewards_cur]);
        if(signature!==state.rewardSignature){state.rewardSignature=signature;state.rewardSerial++;}
    }
    const after=JSON.stringify([state.phase,state.preparation?.opponent_prof,state.preparation?.opponent_id,state.confirmation?.opponent_id,state.confirmation?.accept]);
    if (before!==after) state.revision++;
}
function confirmAbyssMainState(state,response) {
    // Gargonem starts at State.None; an idle main response can omit matchmaking_state.
    // Only an explicit, successful main request may resolve our initially unknown state.
    if(state.phase!==null || !response?.match_main || typeof response.match_main!=='object' || Array.isArray(response.match_main) || response.e==='error' || response.error)return;
    state.phase=PHASE.NONE;state.revision++;
}
function createController(state, api) {
    let busy=false,stopped=false,withdraw=false,syncedProfile=null,collected=null;
    const cooldown=new Map();
    const settings=()=>api.settings();
    const stamp=()=>({revision:state.revision,profile:state.profile});
    const valid=(token,enabled=true)=>!stopped && api.ready() && state.profile===token.profile && state.revision===token.revision && settings().enabled===enabled;
    async function action(command,text,token,enabled=true,guard=()=>true) {
        if ((cooldown.get(command) ?? -Infinity)+2000>api.now()) return false;
        await api.delay(450+Math.random()*300);
        if (!valid(token,enabled) || !guard()) return false;
        if(!['match&a=collect','match&a=main','match&a=signout'].includes(command) && api.allowQueueActions?.()===false)return false;
        cooldown.set(command,api.now()); api.status(text);
        await api.request(command);
        return true;
    }
    const rewardKey=()=>state.profile+':'+state.rewardSerial;
    const canCollect=()=>[PHASE.NONE,PHASE.SEARCHING].includes(state.phase) && !state.battle.active && (api.canCollect?.() ?? true);
    async function autoCollect(token) {
        const key=rewardKey(),battle=state.battleSerial,enabled=settings().enabled,previousSummary=state.summary?{...state.summary}:null,pendingRewards=abyssPendingRewards(state);
        let attempted=false;
        try {
            if(await action('match&a=collect','Odbieranie nagród z otchłani…',token,enabled,()=>{
                if(!settings().autoCollect||!canCollect()||abyssPendingRewards(state)===false)return false;
                attempted=true;return true;
            })) {
                collected=state.battleSerial===battle?rewardKey():key;
                api.onRewardsCollected?.({profile:token.profile,summary:state.summary,previousSummary});
                api.status(pendingRewards===true?'Nagrody z otchłani odebrane.':'Sprawdzono odbiór nagród z otchłani.');
            }
        } catch(error) {
            if(attempted && state.profile===token.profile)collected=key;
            if(valid(token,enabled))api.status('Nie udało się odebrać nagród: '+error.message+' Możesz ponowić ręcznie.');
        }
    }
    async function tick() {
        if (busy || stopped || !api.ready() || !state.profile) return;
        const token=stamp();
        busy=true;
        try {
            if (!settings().enabled && withdraw && state.phase===PHASE.SEARCHING) {
                await action('match&a=signout','Wypisywanie z kolejki…',token,false); return;
            }
            if(settings().autoCollect && canCollect() && abyssPendingRewards(state)!==false && collected!==rewardKey()) {
                await autoCollect(token); return;
            }
            if (state.phase===null && (settings().enabled || settings().autoCollect)) {
                if (syncedProfile===state.profile) { api.status('Otwórz otchłań w grze, aby odczytać jej stan.'); return; }
                if (await action('match&a=main','Odczyt stanu otchłani…',token,settings().enabled)) syncedProfile=token.profile;
                return;
            }
            if (!settings().enabled) return;
            withdraw=false;
            if(api.allowQueueActions?.()===false)return;
            if (state.phase===PHASE.NONE) {
                if (!state.battle.active) await action('match&a=signin','Zapisywanie do kolejki…',token);
                else if (state.battle.ended) await action('fight&a=nextmatch','Przechodzenie do kolejnej walki…',token);
            } else if (state.phase===PHASE.FOUND && state.confirmation?.accept!=null && Number(state.confirmation.accept)===0) {
                await action('match&a=accept_opp&ans=1','Akceptowanie przeciwnika…',token,true,()=>state.confirmation?.accept!=null&&Number(state.confirmation.accept)===0);
            } else if (state.phase===PHASE.PREPARATION) {
                const prof=state.preparation?.opponent_prof;
                if (!Object.hasOwn(PROFESSIONS,prof)) { api.status('Oczekiwanie na profesję przeciwnika…'); return; }
                const selection=chooseBuild(prof,api.mappings(),state.builds,api.heroProf(),api.item);
                if (selection.error) { api.pause(selection.error); return; }
                const build=selection.build;
                if (build && String(build.id)!==String(state.current)) {
                    const skillshop=api.skillsOpen()?'&skillshop=1':'';
                    if (!await action('builds&action=updateCurrent&id='+build.id+skillshop,'Zmiana zestawu na '+(build.name||build.id)+'…',token)) return;
                    for(let i=0;i<50 && valid(token) && String(state.current)!==String(build.id);i++) await api.delay(100);
                    if (!valid(token)) return;
                    if (String(state.current)!==String(build.id)) { api.pause('Gra nie potwierdziła zmiany zestawu. Sprawdź zestaw i włącz ponownie.'); return; }
                }
                if(valid(token)) await action('match&a=prepared','Potwierdzanie przygotowania…',token);
            } else if (state.phase===PHASE.BATTLING && settings().autoF && state.battle.active && !state.battle.auto && !state.battle.ended) {
                await action('fight&a=f&enabled=1','Włączanie Auto F…',token,true,()=>settings().autoF&&state.battle.active&&!state.battle.auto&&!state.battle.ended);
            }
        } catch(error) { if (valid(token)) api.pause('Automat zatrzymany: '+error.message); }
        finally { busy=false; }
    }
    return {tick,disable(){withdraw=true;state.revision++;void tick();},changed(){syncedProfile=null;state.revision++;},collectChanged(){collected=null;syncedProfile=null;state.revision++;},rewardsCollected(previousSummary){collected=rewardKey();api.onRewardsCollected?.({profile:state.profile,summary:state.summary,previousSummary});},destroy(){stopped=true;state.revision++;},isBusy:()=>busy};
}
