// ==UserScript==
// @name         Auto Otchłań — samodzielny (SI/NI)
// @namespace    gogatki.local.auto-otchlan.standalone
// @version      2.0.1
// @description  Auto Otchłań wyodrębnione z Gargonem: kolejka, akceptacja, zestawy pod profesje, Auto F i odbiór skrzynek.
// @author       Gogatki; oryginalny moduł: Gargonem
// @match        https://*.margonem.pl/*
// @match        https://*.margonem.com/*
// @match        http://*.margonem.pl/*
// @match        http://*.margonem.com/*
// @exclude      *://www.margonem.pl/*
// @exclude      *://www.margonem.com/*
// @exclude      *://forum.margonem.pl/*
// @exclude      *://forum.margonem.com/*
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
// @exclude      *://dev-commons.margonem.pl/*
// @exclude      *://dev-commons.margonem.com/*
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @noframes
// @downloadURL  https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/auto-otchlan.user.js
// @updateURL    https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/auto-otchlan.user.js
// ==/UserScript==
(() => {
function startAutoAbyss(options) {
    'use strict';
    options = options || {};
    const w = unsafeWindow, doc = w.document;
    const title = options.title || 'Auto Otchłań', version = '2.0.1';
    if (w.top !== w.self) return;
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(w.location.hostname.toLowerCase());
    if (!world || ['www', 'forum', 'commons', 'new', 'dev-commons'].includes(world[1])) return;
    if (w.__gogatkiAutoAbyss) {
        if (options.panel && typeof w.__gogatkiAutoAbyss.destroy === 'function') w.__gogatkiAutoAbyss.destroy();
        else return;
    }
    // Otchłań+ state model; command names verified against Gargonem autoAbyss.
// Original: KoniecDniaDziecka/test/margonem-sources/gargonem.original.js
// SHA-256: 1fa3e175c079698bc29ed0a5df223fd5b07297a58b95974e2b83bddf10ac5859
const PHASE = Object.freeze({NONE: 0, SEARCHING: 1, FOUND: 2, PREPARATION: 3, ACCEPTED: 4, BATTLING: 5});
const PROFESSIONS = Object.freeze({w: 'Wojownik', p: 'Paladyn', b: 'Tancerz ostrzy', m: 'Mag', t: 'Tropiciel', h: 'Łowca'});
const abyssNumber = value => (typeof value === 'number' || typeof value === 'string') &&
    String(value).trim() !== '' && Number.isFinite(Number(value));
const abyssInteger = value => abyssNumber(value) && Number.isSafeInteger(Number(value));
const abyssFlag = value => !!value && value !== '0';
function chooseBuild(prof, mappings, builds) {
    const selected = mappings[prof];
    if (selected == null || selected === '' || String(selected) === '-1') return {build: null};
    const build = Object.hasOwn(builds, String(selected)) ? builds[String(selected)] : null;
    return build ? {build} : {error: 'Wybrany zestaw jest niedostępny. Otwórz zestawy postaci w grze.'};
}
function validAbyssStage(stage) {
    return !!stage && abyssInteger(stage.id) && Number(stage.id) >= 0 && Number(stage.id) <= 3 &&
        abyssNumber(stage.points_cur) && Number(stage.points_cur) >= 0 &&
        abyssNumber(stage.points_max) && Number(stage.points_max) > 0;
}
function abyssProfileStages(value) {
    if (!value || typeof value !== 'object') return null;
    const stages = Object.values(value).filter(validAbyssStage).sort((a, b) => Number(a.id) - Number(b.id));
    return stages.length === 4 && stages.every((stage, index) => Number(stage.id) === index) ?
        stages.map(stage => ({...stage})) : null;
}
function abyssProfileRewardsCollected(stages) {
    return Array.isArray(stages) && stages.length === 4 && stages.every((stage, index) =>
        validAbyssStage(stage) && Number(stage.id) === index && Number(stage.points_cur) >= Number(stage.points_max) &&
        ['rewards_last', 'rewards_cur', 'rewards_max'].every(key => abyssInteger(stage[key])) &&
        Number(stage.rewards_max) > 0 && Number(stage.rewards_cur) >= Number(stage.rewards_max) &&
        Number(stage.rewards_last) >= Number(stage.rewards_max));
}
function abyssPendingRewards(state) {
    const stages = state.dailyStages;
    if (!Array.isArray(stages) || stages.length !== 4 || !stages.every(stage =>
        ['rewards_last', 'rewards_cur'].every(key => abyssInteger(stage[key]) && Number(stage[key]) >= 0) &&
        Number(stage.rewards_cur) >= Number(stage.rewards_last))) return null;
    return stages.some(stage => Number(stage.rewards_cur) > Number(stage.rewards_last));
}
function createState() {
    return {profile: null, phase: null, revision: 0, confirmation: null, preparation: null,
        builds: {}, current: null, battle: {active: false, ended: false, auto: false},
        summary: null, dailyStages: null, progressAt: null, abyssBattle: false,
        rewardCheckPending: false, dailyLimit: false, battleSerial: 0, rewardSerial: 0, rewardSignature: null};
}
function consume(state, packet, profile, heroId) {
    if (!packet || typeof packet !== 'object' || !profile) return;
    if (state.profile !== profile) Object.assign(state, createState(), {profile, revision: state.revision + 1});
    const previousPhase = state.phase;
    const matchIdentity = () => JSON.stringify([state.phase, state.preparation?.opponent_prof,
        state.preparation?.opponent_id, state.confirmation?.opponent_id, state.confirmation?.accept]);
    const before = matchIdentity();
    if (Array.isArray(packet.msg) && packet.msg.some(text => String(text).includes('Możesz zapisać się od '))) state.dailyLimit = true;
    const builds = packet.builds;
    if (builds && typeof builds === 'object') {
        if (builds.action === 'INIT') state.builds = {};
        for (const build of Array.isArray(builds.list) ? builds.list : []) {
            if (!build || !abyssInteger(build.id) || Number(build.id) < 0) continue;
            const id = Number(build.id);
            state.builds[id] = {...state.builds[id], ...build, id};
        }
        if (abyssInteger(builds.currentId) && Number(builds.currentId) >= 0) state.current = Number(builds.currentId);
    }
    if (abyssInteger(packet.matchmaking_state) && Number(packet.matchmaking_state) >= 0 && Number(packet.matchmaking_state) <= 5) {
        state.phase = Number(packet.matchmaking_state);
        if (state.phase !== PHASE.FOUND) state.confirmation = null;
        if (![PHASE.PREPARATION, PHASE.ACCEPTED].includes(state.phase)) state.preparation = null;
    }
    if (packet.matchmaking_confirmation && state.phase === PHASE.FOUND) state.confirmation = {...packet.matchmaking_confirmation};
    if (packet.matchmaking_preparation && [PHASE.PREPARATION, PHASE.ACCEPTED].includes(state.phase)) state.preparation = {...packet.matchmaking_preparation};
    const fight = packet.f;
    if (fight && typeof fight === 'object') {
        if (abyssFlag(fight.init)) {
            if (!state.battle.active || state.battle.ended) {
                state.battleSerial++;
                state.battle = {active: true, ended: false, auto: false};
            }
            state.rewardCheckPending = false;
            state.abyssBattle = state.phase === PHASE.BATTLING || [PHASE.PREPARATION, PHASE.ACCEPTED, PHASE.BATTLING].includes(previousPhase);
        }
        const self = fight.w?.[String(heroId)] ?? Object.values(fight.w || {}).find(row => String(row?.id) === String(heroId));
        if (self?.fast != null) state.battle.auto = Number(self.fast) === 1;
        if (Number(fight.auto) === 1) state.battle.auto = true;
        if (abyssFlag(fight.endBattle)) state.battle.ended = true;
        if (abyssFlag(fight.close)) {
            if (state.abyssBattle) { state.rewardCheckPending = true; state.dailyStages = null; }
            state.battle = {active: false, ended: false, auto: false};
            state.abyssBattle = false;
        }
    }
    const stages = abyssProfileStages(packet.match_profile?.daily_stages);
    let daily = packet.match_summary?.daily_stage || packet.match_main?.daily_stage || packet.match_profile?.daily_stage;
    if (stages) {
        state.dailyStages = stages;
        daily = stages.find(stage => Number(stage.points_cur) < Number(stage.points_max)) || stages[3];
    } else if (validAbyssStage(daily)) state.dailyStages = null;
    if (validAbyssStage(daily)) {
        state.summary = {...daily}; state.progressAt = Date.now();
        const signature = JSON.stringify([state.battleSerial, daily.id, daily.points_cur, daily.points_max, daily.rewards_last, daily.rewards_cur]);
        if (signature !== state.rewardSignature) { state.rewardSignature = signature; state.rewardSerial++; }
    }
    if (before !== matchIdentity()) state.revision++;
}
function confirmAbyssMainState(state, response) {
    // Season status is not a matchmaking phase. Only a successful explicit main
    // response may resolve an initially unknown idle state when phase is omitted.
    if (state.phase !== null || !response?.match_main || typeof response.match_main !== 'object' ||
        Array.isArray(response.match_main) || response.e === 'error' || response.error) return;
    state.phase = PHASE.NONE; state.revision++;
}

// One transition at a time. Waiting for equipment confirmation never holds the
// controller busy: later packets, Stop and a new session can interrupt it.
function createController(state, api) {
    let busy = false, stopped = false, suspended = false, withdraw = false, generation = 0;
    let session = null, collected = null, checkedRewards = null, pendingBuild = null;
    let detailsWait = null;
    let syncAttempts = 0, syncAt = -Infinity;
    const attempts = new Map();
    const claimedUnlocks = new Set();
    const settings = () => api.settings();
    const token = () => ({profile: state.profile, revision: state.revision,
        battle: state.battleSerial, generation, enabled: settings().enabled,
        session: api.session?.(), connection: api.connection?.()});
    const valid = t => !stopped && api.ready() && t.profile === state.profile &&
        t.revision === state.revision && t.battle === state.battleSerial &&
        t.generation === generation && t.enabled === settings().enabled &&
        t.session === api.session?.() && t.connection === api.connection?.();
    const rewardKey = () => [state.profile, state.battleSerial, state.rewardSerial].join(':');
    const rewardCheckKey = () => state.profile + ':' + state.battleSerial;
    const unlockKey = () => JSON.stringify([state.profile,
        new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Warsaw'}).format(new Date(api.now())),
        state.dailyStages?.map(stage => [Number(stage.id), Number(stage.rewards_cur)])]);
    const canCollect = () => [PHASE.NONE, PHASE.SEARCHING].includes(state.phase) &&
        !state.battle.active && (api.canCollect?.() ?? true);
    function fail(text) { suspended = true; api.pause(text); }

    async function send(command, text, t, guard = () => true) {
        const key = [t.profile, t.revision, t.battle, command].join('|');
        const previous = attempts.get(key);
        if (previous && api.now() < previous.at + 2000) return false;
        if (previous?.count >= 3) {
            fail('Gra nie potwierdziła kroku: ' + text + ' Sprawdź otchłań i włącz automat ponownie.');
            if (command === 'match&a=signout') withdraw = false;
            return false;
        }
        await api.delay(600);
        if (!valid(t) || !guard()) return false;
        const combat = !['match&a=collect', 'match&a=main', 'match&a=profile', 'match&a=signout'].includes(command);
        if (combat && api.allowQueueActions?.() === false) return false;
        // Keep the map bounded even through a whole day of fights.
        if (attempts.size > 40) attempts.clear();
        attempts.set(key, {at: api.now(), count: (previous?.count || 0) + 1});
        api.status(text);
        await api.request(command);
        return true;
    }

    async function collect(t) {
        const key = rewardKey(), battle = state.battleSerial;
        let unlock = null;
        const previousSummary = state.summary ? {...state.summary} : null;
        let attempted = false;
        try {
            const sent = await send('match&a=collect', 'Odbieranie nagród z otchłani…', t, () => {
                if (!settings().autoCollect || !canCollect() || abyssPendingRewards(state) !== true) return false;
                unlock = unlockKey();
                if (claimedUnlocks.has(unlock)) return false;
                attempted = true;
                return true;
            });
            if (!sent || stopped || state.profile !== t.profile) return;
            claimedUnlocks.add(unlock);
            collected = state.battleSerial === battle ? rewardKey() : key;
            api.onRewardsCollected?.({profile: t.profile, summary: state.summary, previousSummary});
            api.status('Nagrody z otchłani odebrane.');
        } catch (error) {
            if (attempted && state.profile === t.profile) collected = key;
            if (valid(t)) api.status('Nie udało się odebrać nagród: ' + error.message + ' Możesz ponowić ręcznie.');
        }
    }

    async function checkRewards(t) {
        const battle = state.battleSerial;
        try {
            if (!await send('match&a=profile', 'Sprawdzanie dostępności nagrody…', t,
                () => settings().autoCollect && canCollect())) return;
            if (stopped || state.profile !== t.profile || state.battleSerial !== battle) return;
            checkedRewards = rewardCheckKey();
            if (abyssPendingRewards(state) === null)
                api.status('Brak potwierdzonego stanu nagród. Pomijam automatyczny odbiór.');
            else if (abyssPendingRewards(state) === false)
                api.status('Brak nowej nagrody po walce.');
        } catch (error) {
            if (state.profile === t.profile && state.battleSerial === battle) checkedRewards = rewardCheckKey();
            if (valid(t)) api.status('Nie udało się sprawdzić nagród: ' + error.message + ' Pomijam automatyczny odbiór.');
        }
    }

    async function prepare(t) {
        const prof = state.preparation?.opponent_prof;
        if (!Object.hasOwn(PROFESSIONS, prof)) {
            await waitForDetails(t, 'Oczekiwanie na profesję przeciwnika…');
            return;
        }
        const selection = chooseBuild(prof, api.mappings(), state.builds);
        if (selection.error) { fail(selection.error); return; }
        const build = selection.build;
        if (pendingBuild && (!valid(pendingBuild.token) || pendingBuild.id !== build?.id)) pendingBuild = null;
        if (build && String(build.id) !== String(state.current)) {
            if (pendingBuild) {
                if (api.now() >= pendingBuild.until) {
                    pendingBuild = null;
                    fail('Gra nie potwierdziła zmiany zestawu. Sprawdź zestaw i włącz ponownie.');
                }
                return;
            }
            pendingBuild = {id: build.id, token: t, until: api.now() + 5000};
            const command = 'builds&action=updateCurrent&id=' + build.id + (api.skillsOpen() ? '&skillshop=1' : '');
            if (!await send(command, 'Zmiana zestawu na ' + (build.name || build.id) + '…', t)) {
                pendingBuild = null;
                return;
            }
            if (!valid(t) || String(build.id) !== String(state.current)) return;
        }
        pendingBuild = null;
        if (valid(t)) await send('match&a=prepared', 'Potwierdzanie przygotowania…', t);
    }

    async function waitForDetails(t, text) {
        const key = [t.profile, t.revision, t.generation].join('|');
        if (detailsWait?.key !== key) detailsWait = {key, since: api.now()};
        if (api.now() < detailsWait.since + 5000) { api.status(text); return; }
        await send('match&a=main', 'Ponowny odczyt danych przeciwnika…', t);
    }

    async function tick() {
        if (busy || stopped || !api.ready() || !state.profile) return;
        if (suspended && !(withdraw && state.phase === PHASE.SEARCHING)) return;
        if (session !== state.profile) {
            session = state.profile;
            attempts.clear(); pendingBuild = null;
            syncAttempts = 0; syncAt = -Infinity;
        }
        busy = true;
        const t = token();
        try {
            if (!settings().enabled && withdraw && state.phase === PHASE.SEARCHING) {
                await send('match&a=signout', 'Wypisywanie z kolejki…', t);
                return;
            }
            if (settings().autoCollect && canCollect() && collected !== rewardKey()) {
                const pending = abyssPendingRewards(state);
                if (pending === true && !claimedUnlocks.has(unlockKey())) { await collect(t); return; }
                if (pending === null && checkedRewards !== rewardCheckKey()) { await checkRewards(t); return; }
            }
            if (state.phase === null && (settings().enabled || settings().autoCollect)) {
                if (api.now() < syncAt + 5000) return;
                if (syncAttempts >= 3) {
                    fail('Nie udało się odczytać stanu otchłani. Otwórz ją w grze i włącz automat ponownie.');
                    return;
                }
                if (await send('match&a=main', 'Odczyt stanu otchłani…', t)) {
                    syncAttempts++;
                    syncAt = api.now();
                }
                return;
            }
            if (!settings().enabled) return;
            withdraw = false;
            if (api.allowQueueActions?.() === false || state.dailyLimit) return;
            switch (state.phase) {
                case PHASE.NONE:
                    if (!state.battle.active) await send('match&a=signin', 'Zapisywanie do kolejki…', t);
                    else if (state.battle.ended) await send('fight&a=nextmatch', 'Przechodzenie do kolejnej walki…', t,
                        () => state.battle.active && state.battle.ended);
                    break;
                case PHASE.FOUND:
                    if (state.confirmation?.accept != null && Number(state.confirmation.accept) === 0)
                        await send('match&a=accept_opp&ans=1', 'Akceptowanie przeciwnika…', t,
                            () => state.confirmation?.accept != null && Number(state.confirmation.accept) === 0);
                    else if (state.confirmation?.accept == null)
                        await waitForDetails(t, 'Oczekiwanie na dane przeciwnika…');
                    break;
                case PHASE.PREPARATION:
                    await prepare(t);
                    break;
                case PHASE.BATTLING:
                    if (settings().autoF && state.battle.active && !state.battle.auto && !state.battle.ended)
                        await send('fight&a=f&enabled=1', 'Włączanie Auto F…', t,
                            () => settings().autoF && state.battle.active && !state.battle.auto && !state.battle.ended);
                    break;
            }
        } catch (error) {
            if (valid(t)) fail('Automat zatrzymany: ' + error.message);
        } finally { busy = false; }
    }

    function invalidate() {
        generation++;
        state.revision++;
        pendingBuild = null;
        detailsWait = null;
        syncAttempts = 0; syncAt = -Infinity;
        attempts.clear();
    }
    return {
        tick,
        disable() {
            // Repeated queue hold calls must not reset sign-out's retry budget.
            if (!withdraw) { withdraw = true; invalidate(); }
            void tick();
        },
        changed() { suspended = false; withdraw = false; invalidate(); },
        sessionChanged() { suspended = false; collected = null; checkedRewards = null; claimedUnlocks.clear(); withdraw = false; invalidate(); },
        collectChanged() { suspended = false; collected = null; checkedRewards = null; invalidate(); },
        rewardsCollected(previousSummary) {
            collected = rewardKey();
            api.onRewardsCollected?.({profile: state.profile, summary: state.summary, previousSummary});
        },
        destroy() { stopped = true; invalidate(); },
        isBusy: () => busy
    };
}

    // Same login bridge and per-character metadata strategy as Zestaw pod przeciwnika.
// Live packets keep the extra equipment/skill fields required for automatic inference.
function createAbyssBuildSource({w,state,read,write,getProfile}) {
    let profile=null,engine=null,owner=null,nativeList=false,importedLive=false,nativeCurrent=false,bridgeVersion=-1,signature='',staged=null;
    const entries=list=>Array.isArray(list)?list.filter(b=>b&&b.id!=null&&/^\d+$/.test(String(b.id))&&Number.isSafeInteger(Number(b.id))):[];
    const ownKey=()=>profile&&'gogatki:auto-otchlan:build-list:v1:'+profile;
    const metadata=()=>Object.values(state.builds).map(b=>({id:Number(b.id),name:String(b.name??'')})).sort((a,b)=>a.id-b.id);
    function store(){if(!profile)return;const list=metadata(),next=JSON.stringify(list);if(next===signature)return;signature=next;try{write(ownKey(),{list})}catch{}}
    function apply(data){consume(state,{builds:data},profile,w.Engine?.hero?.d?.id||w.hero?.id)}
    function restore(){
        if(!profile||nativeList||importedLive)return;
        let saved=read(ownKey(),null);const own=Array.isArray(saved?.list);
        if(!own)saved=read('gogatki:proximity:build-list:v1:'+profile,null);
        if(!Array.isArray(saved?.list))return;
        apply({action:'INIT',list:entries(saved.list).map(b=>({id:Number(b.id),name:String(b.name??'')}))});
        signature=own?JSON.stringify(metadata()):'';
        // Never restore a cached active-build ID or cached inference metadata.
    }
    function sync(){
        const next=getProfile(),communication=w.Engine?.communication||w;
        if(profile===next&&engine===w.Engine&&owner===communication)return;
        const previous=profile;
        if(previous===next&&previous!==null)Object.assign(state,createState(),{profile:next,revision:state.revision+1});
        profile=next;engine=w.Engine;owner=communication;
        state.builds={};state.current=null;nativeList=false;importedLive=false;nativeCurrent=false;bridgeVersion=-1;signature='';
        if(previous!==null||staged?.engine!==engine||staged?.owner!==owner)staged=null;
        restore();
    }
    function observe(data){
        sync();if(!data||typeof data!=='object')return;
        if(!profile){staged={data:JSON.parse(JSON.stringify(data)),engine,owner};return}
        if(Array.isArray(data.list))nativeList=true;
        if(data.currentId!=null)nativeCurrent=true;
        if(Array.isArray(data.list))store();
    }
    function refresh(force=false){
        sync();if(!profile)return;
        if(force)restore();
        if(staged&&staged.engine===engine&&staged.owner===owner){const data=staged.data;staged=null;apply(data);observe(data)}
        let early;try{early=w.__gogatkiEarlyBuilds?.peek?.()}catch{}
        if(early&&early.profile===profile&&early.engine===engine&&early.communication===(w.Engine?.communication||w)&&early.version!==bridgeVersion){
            bridgeVersion=early.version;
            if(early.received&&!nativeList){
                const data={action:early.complete?'INIT':'UPDATE_DATA',list:entries(Object.values(early.builds)).map(b=>({...b,id:Number(b.id)}))};
                if(!nativeCurrent&&early.current!=null)data.currentId=early.current;
                const confirmed=state.current;apply(data);if(nativeCurrent)state.current=confirmed;
                importedLive=true;store();
            } else if(!nativeList&&!nativeCurrent&&state.current==null&&early.received&&early.current!=null)state.current=early.current;
        }
        if(state.current==null&&w.Engine&&w.Engine.allInit!==false&&!w.Engine.lock?.check?.('logoff')){
            const index=w.document.querySelector('.builds-interface .build-index')?.textContent?.trim();
            if(index&&/^\d+$/.test(index)&&state.builds[index])state.current=Number(index);
        }
    }
    return {sync,observe,refresh};
}

    // Character normalization and account-scoped native cache adapted from Gift.
    function normalizeChars(data) {
        if (!Array.isArray(data) || !data.length) throw Error('API zwróciło pustą listę postaci. Spróbuj ponownie.');
        const chars = data.map(char => ({ id: Number(char.id), nick: String(char.nick ?? ''),
            world: String(char.world ?? '').toLowerCase(), lvl: Number(char.lvl) || 0, prof: String(char.prof ?? '') }));
        if (chars.some(char => !Number.isSafeInteger(char.id) || char.id <= 0 || !/^[a-z0-9-]+$/.test(char.world) || !char.nick)) {
            throw Error('Nieznany format listy postaci.');
        }
        return [...new Map(chars.map(char => [`${char.world}:${char.id}`, char])).values()]
            .sort((a, b) => a.world.localeCompare(b.world) || b.lvl - a.lvl || a.nick.localeCompare(b.nick));
    }
    function gameCharacters(storage, account) {
        // Margonem keeps account-scoped lists here; never use another account's entry.
        // The native list supports objects and [id,nick,world,lvl,prof,...] tuples.
        if (!/^[1-9]\d*$/.test(String(account))) return [];
        try {
            const rows = JSON.parse(storage.getItem('Margonem') || 'null')?.charlist?.[String(account)];
            if (!Array.isArray(rows)) return [];
            const chars = [];
            for (const row of rows) {
                let entry;
                if (Array.isArray(row)) {
                    const [id,nick,world,lvl,prof] = row; entry = {id,nick,world,lvl,prof};
                } else if (row && typeof row === 'object') {
                    const nested = [row.character,row.char,row.hero,row.data,row.d,row.value].find(value => value && typeof value === 'object' && !Array.isArray(value));
                    const value = Object.fromEntries(Object.entries(nested || row).map(([key,value]) => [key.toLowerCase(),value]));
                    entry = {id:value.id ?? value.charid ?? value.characterid,
                        nick:value.nick ?? value.nickname ?? value.name,
                        world:value.world ?? value.server ?? value.worldname ?? value.servername,
                        lvl:value.lvl ?? value.level, prof:value.prof ?? value.profession ?? value.class};
                }
                // One incomplete row must not hide the rest of the account's characters.
                try { chars.push(...normalizeChars([entry])); } catch {}
            }
            return chars.length ? normalizeChars(chars) : [];
        } catch { return []; }
    }

    function abyssDay(time=Date.now()) {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(time));
    return ['year','month','day'].map(type=>parts.find(p=>p.type===type).value).join('-');
}
function allAbyssStagesDone(stage) {
    return stage && Number(stage.id)===3 && Number.isFinite(Number(stage.points_cur)) && Number.isFinite(Number(stage.points_max)) && Number(stage.points_max)>0 && Number(stage.points_cur)>=Number(stage.points_max);
}
const abyssCharKey=char=>char.world+':'+char.id;
class AbyssCharacterQueue {
    constructor({store,adapter,tabId,pageId,now=Date.now}) {Object.assign(this,{store,adapter,tabId,pageId,now});this.busy=false;this.destroyed=false;}
    run(){return this.store.get('run',null)}
    active(){const run=this.run();return !!run?.running && run.tabId===this.tabId}
    save(run){run.updatedAt=this.now();this.store.set('run',run);this.adapter.notify?.(run.message)}
    lease(){const old=this.store.get('lease',null),run=this.run(),current=this.adapter.context(),target=run?.queue?.[run.index];
        if(old&&old.pageId!==this.pageId&&old.until>this.now()&&!(run?.phase==='switch'&&target&&abyssCharKey(current)===abyssCharKey(target)&&this.adapter.ready()))return false;
        if(old?.pageId===this.pageId&&old.until>this.now()+15000)return true;
        this.store.set('lease',{pageId:this.pageId,until:this.now()+30000});return true;}
    release(){if(this.store.get('lease',null)?.pageId===this.pageId)this.store.set('lease',null)}
    async inspect(run, kind, callback) {
        const key=kind+'Inspection', attempt=run[key] || {count:0,at:-Infinity};
        if(this.now()<attempt.at+5000)return false;
        if(attempt.count>=3)throw Error('Gra nie potwierdziła '+(kind==='navigation'?'stanu otchłani przed przelogowaniem':'postępu nagród')+'. Otwórz otchłań i uruchom kolejkę ponownie.');
        run[key]={count:attempt.count+1,at:this.now()};this.save(run);
        await callback?.call(this.adapter);this.guard(run);return true;
    }
    guard(run){const latest=this.run(),ctx=this.adapter.context();
        if(this.destroyed||!latest?.running||latest.id!==run.id||latest.tabId!==this.tabId)throw Error('Przerwano kolejkę.');
        if(this.store.get('lease',null)?.pageId!==this.pageId)throw Error('Kolejka jest już w innej karcie.');
        if(run.account!==ctx.account)throw Error('Zmieniono konto. Kolejka zatrzymana.');
        if(run.date!==abyssDay(this.now()))throw Error('Zmienił się dzień. Uruchom kolejkę ponownie.');
        if(this.adapter.conflicting?.())throw Error('Najpierw zatrzymaj kolejkę Gift.');
        return ctx;
    }
    start(characters){
        const ctx=this.adapter.context();if(!ctx.account||!this.adapter.ready())throw Error('Postać nie jest gotowa.');
        const previousRun=this.run();if(previousRun?.running)throw Error('Kolejka już działa.');if(this.adapter.conflicting?.())throw Error('Najpierw zatrzymaj kolejkę Gift.');
        const queue=characters.map(c=>({...c}));if(!queue.length||queue.some(c=>!Number.isSafeInteger(c.id)||c.id<=0||!/^[a-z0-9-]+$/.test(c.world)))throw Error('Wybierz postacie do kolejki.');
        const already=previousRun?.account===ctx.account&&previousRun?.date===abyssDay(this.now())?previousRun.completed||[]:[];
        this.adapter.bind?.();const run={id:this.pageId+':'+this.now(),account:ctx.account,date:abyssDay(this.now()),tabId:this.tabId,running:true,phase:'switch',queue,index:0,completed:[...new Set(already.filter(key=>queue.some(c=>abyssCharKey(c)===key)))],from:{id:ctx.id,world:ctx.world},attempts:0,nextAt:0,previous:this.adapter.preferences(),message:'Uruchamianie kolejki…'};
        this.save(run);this.adapter.hold();void this.tick();
    }
    stop(message='Kolejka zatrzymana.') {const run=this.run();if(run?.running&&run.tabId===this.tabId){this.save({...run,running:false,message});this.adapter.finish(run.previous);this.adapter.unbind?.()}this.release()}
    allowsCombat(){const run=this.run();if(!run?.running)return true;if(run.tabId!==this.tabId)return false;
        const target=run.queue[run.index],ctx=this.adapter.context();return run.phase==='work'&&!!target&&abyssCharKey(ctx)===abyssCharKey(target)&&!this.adapter.completed(ctx)&&!allAbyssStagesDone(this.adapter.summary())&&this.adapter.statusKnown?.()!==false&&this.adapter.combatAllowed?.()!==false&&this.adapter.needsRewardRefresh?.()!==true&&!this.adapter.endedBattle();}
    allowsCollection(){const run=this.run();if(!run?.running)return true;if(run.tabId!==this.tabId)return false;const target=run.queue[run.index];return run.phase==='work'&&!!target&&abyssCharKey(this.adapter.context())===abyssCharKey(target)&&!this.adapter.completed(this.adapter.context())&&this.adapter.statusKnown?.()!==false&&this.adapter.needsRewardRefresh?.()!==true;}
    async tick(){if(this.busy||this.destroyed)return;let run=this.run();if(!run?.running||run.tabId!==this.tabId)return;if(!this.lease())return;
        this.busy=true;
        try{
            // The hero ID can arrive before the character and interface finish loading.
            if(!this.adapter.ready())return;const ctx=this.guard(run);let target=run.queue[run.index];
            if(run.phase==='switch'){
                let skipped=false;
                while(target&&(this.adapter.completed(target)||run.completed.includes(abyssCharKey(target)))){
                    // A completed target already reached is now the origin of the next relog.
                    if(abyssCharKey(ctx)===abyssCharKey(target))run.from={id:ctx.id,world:ctx.world};
                    if(!run.completed.includes(abyssCharKey(target)))run.completed.push(abyssCharKey(target));
                    run.index++;target=run.queue[run.index];skipped=true;
                }
                if(skipped){run.attempts=0;run.nextAt=0;run.message='Pomijam postacie z odebranym kompletem nagród.';this.save(run);this.adapter.hold();}
            }
            if(!target){this.stop('Kolejka zakończona: '+run.completed.length+'/'+run.queue.length+' postaci.');return}
            if(run.phase==='switch'){
                if(abyssCharKey(ctx)===abyssCharKey(target)&&this.adapter.ready()){
                    run.phase=this.adapter.inspectStatus?'check':'work';run.checked=false;run.statusInspection=null;run.attempts=0;run.message='Postać '+(run.index+1)+'/'+run.queue.length+': '+target.nick+' ('+target.world+').';this.save(run);
                    if(run.phase==='work')this.adapter.activate();return;
                }
                if(ctx.id&&run.from&&abyssCharKey(ctx)!==abyssCharKey(run.from))throw Error('Zmieniono postać poza kolejką.');
                if(this.adapter.busy())return;
                if(this.adapter.navigationKnown?.()===false){
                    await this.inspect(run,'navigation',this.adapter.inspectNavigation||this.adapter.inspectStatus);
                    if(this.adapter.navigationKnown?.()===false){run.message='Otwórz otchłań w grze, aby potwierdzić stan przed przelogowaniem.';this.save(run);}return;
                }
                if(this.adapter.searching()){this.adapter.withdraw();return;}
                if(this.now()<run.nextAt||!this.adapter.canSwitch())return;
                if(run.attempts>=3)throw Error('Nie udało się przelogować. Uruchom kolejkę ponownie.');
                run.attempts++;run.nextAt=this.now()+15000;run.message='Przelogowanie na '+target.nick+' ('+target.world+'), próba '+run.attempts+'/3…';this.save(run);this.guard(run);
                try{await this.adapter.switchCharacter(target,{retry:run.attempts>1,assert:()=>this.guard(run)})}catch(error){this.guard(run);run.message='Przelogowanie przerwane: '+error.message+' Ponowienie za 15 s.';this.save(run)}return;
            }
            if(!ctx.id)return;
            if(abyssCharKey(ctx)!==abyssCharKey(target))throw Error('Zmieniono postać poza kolejką.');
            if(!this.adapter.ready()||this.adapter.busy())return;
            if(this.adapter.needsRewardRefresh?.()){await this.adapter.inspectStatus();return;}
            if(this.adapter.endedBattle()&&this.adapter.abyssBattle?.()!==false){await this.adapter.closeEndedBattle();return;}
            if(run.phase==='check'||this.adapter.statusKnown?.()===false){
                if(run.phase!=='check'){run.phase='check';run.checked=false;this.adapter.hold();this.save(run);}
                if(!run.checked||this.adapter.statusKnown?.()===false){
                    if(!await this.inspect(run,'status',async()=>{
                        run.message='Sprawdzam stan nagród: '+target.nick+'…';this.save(run);
                        await this.adapter.inspectStatus?.();
                    }))return;
                    run.checked=true;this.save(run);
                }
                if(this.adapter.statusKnown?.()===false&&!this.adapter.completed(ctx)){
                    run.message='Brak potwierdzonego postępu nagród. Nie rozpoczynam kolejnej walki.';this.save(run);return;
                }
                run.phase='work';run.message='Postać '+(run.index+1)+'/'+run.queue.length+': '+target.nick+' ('+target.world+').';this.save(run);
                this.adapter.activate({collectOnly:!!this.adapter.completed(ctx)});return;
            }
            this.adapter.activate({collectOnly:!!this.adapter.completed(ctx)});
            if(!this.adapter.completed(ctx))return;
            if(this.adapter.searching()){this.adapter.withdraw();return}
            if(!this.adapter.safeToLeave())return;
            this.guard(run);if(!run.completed.includes(abyssCharKey(target)))run.completed.push(abyssCharKey(target));run.index++;
            if(run.index>=run.queue.length){this.save(run);this.stop('Kolejka zakończona: '+run.completed.length+'/'+run.queue.length+' postaci.');return}
            run.phase='switch';run.navigationChecked=false;run.navigationInspection=null;run.from={id:ctx.id,world:ctx.world};run.attempts=0;run.nextAt=0;run.message='Nagrody odebrane. Przechodzę do następnej postaci.';this.save(run);this.adapter.hold();
        }catch(error){const current=this.run();if(!this.destroyed&&current?.running&&current.id===run.id&&this.store.get('lease',null)?.pageId===this.pageId){try{this.adapter.reportError?.(error,run)}catch{}this.stop(error.message)}}finally{this.busy=false}
    }
    destroy(){this.destroyed=true;this.release()}
}


    function installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status,request,reportError,inspecting}) {
    const doc=w.document,cookie=name=>{try{const value=doc.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));return value?decodeURIComponent(value.slice(name.length+1)):''}catch{return ''}};
    const suffix=w.location.hostname.endsWith('.margonem.pl')?'pl':'com',account=cookie('user_id');
    const area=root.querySelector('[data-character-queue]');
    if(!/^[1-9]\d*$/.test(account)){area.textContent='Wybór postaci będzie dostępny po wczytaniu konta.';return null}
    const prefix='gogatki:abyss:queue:v1:'+suffix+':'+account+':',store={get:(key,fallback)=>read(prefix+key,fallback),set:(key,value)=>GM_setValue(prefix+key,value)};
    const uuid=()=>w.crypto.randomUUID?.()||Array.from(w.crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('-');
    const marker='\n__gogatki_abyss_queue__=',existing=/\n__gogatki_abyss_queue__=([a-zA-Z0-9-]+)(?=\n|$)/.exec(String(w.name)),tabId=existing?.[1]||uuid(),pageId=uuid();
    const bind=()=>{if(!String(w.name).includes(marker+tabId))w.name=String(w.name)+marker+tabId},unbind=()=>{w.name=String(w.name).replace(marker+tabId,'')};
    const context=()=>({id:Number(w.Engine?.hero?.d?.id||w.hero?.id),world:w.location.hostname.split('.')[0],account:cookie('user_id')});
    let closeKey='',closeAt=0,closeAttempts=0;
    let chars=store.get('chars',[]),settings=store.get('settings',{order:[],selected:[]}),loading=false,aborted=false,abort=null,renderKey='',selectedWorld='';
    if(!Array.isArray(chars))chars=[];if(!settings||!Array.isArray(settings.order)||!Array.isArray(settings.selected))settings={order:[],selected:[]};
    try{const native=gameCharacters(w.localStorage,account);if(!chars.length&&native.length)chars=native}catch{}
    const statusKnown=()=>validAbyssStage(state.summary)&&state.progressAt!=null&&abyssDay(state.progressAt)===abyssDay();
    const completed=ctx=>{
        const current=context();
        if(ctx.account!==undefined&&ctx.account!==account)return false;
        if(current.account===account&&abyssCharKey(ctx)===abyssCharKey(current)&&state.profile===w.location.hostname.toLowerCase()+':'+current.id&&statusKnown()&&abyssProfileRewardsCollected(state.dailyStages)){
            const done=store.get('complete',{}),key=abyssCharKey(ctx);
            if(done[key]?.date!==abyssDay()){done[key]={date:abyssDay(),summary:{...state.dailyStages[3]}};store.set('complete',done)}
            return true;
        }
        const proof=store.get('complete',{})[abyssCharKey(ctx)];return proof?.date===abyssDay()&&allAbyssStagesDone(proof.summary);
    };
    async function inspectStatus(){
        inspecting(true);
        try{
            await request('match&a=main');if(aborted)return;await request('match&a=profile');
            if(state.rewardCheckPending&&!state.dailyStages)throw Error('Gra nie potwierdziła postępu nagród po zamknięciu walki.');
            state.rewardCheckPending=false;
        }
        finally{inspecting(false)}
    }
    const lock=()=>w.Engine?.lock||w.g?.lock;
    const queue=new AbyssCharacterQueue({store,tabId,pageId,adapter:{context,ready,reportError:(error,run)=>reportError?.(error,'kolejka: '+run.phase),
        busy:()=>controller.isBusy(),statusKnown,navigationKnown:()=>state.phase!==null,
        async inspectNavigation(){inspecting(true);try{await request('match&a=main')}finally{inspecting(false)}},
        inspectStatus,needsRewardRefresh:()=>state.rewardCheckPending,canSwitch:()=>typeof w._g==='function'&&!!context().id&&!state.battle.active&&!lock()?.check?.('battle')&&w.navigator.onLine!==false,
        safeToLeave:()=>state.phase===PHASE.NONE&&!state.battle.active&&!lock()?.check?.('battle'),searching:()=>state.phase===PHASE.SEARCHING,
        summary:()=>state.summary,completed,abyssBattle:()=>state.abyssBattle,combatAllowed:()=>!state.dailyLimit,endedBattle:()=>state.battle.active&&state.battle.ended,
        async closeEndedBattle(){
            const key=state.profile+':'+state.battleSerial;
            if(closeKey!==key){closeKey=key;closeAt=0;closeAttempts=0;}
            if(Date.now()<closeAt+2000)return;
            if(closeAttempts>=3){status('Gra nie potwierdziła zamknięcia walki. Zamknij ją ręcznie, aby kontynuować kolejkę.');return;}
            closeAt=Date.now();closeAttempts++;inspecting(true);
            try{
                await request('fight&a=exit');
                // The native close packet must clear both the UI and the battle lock first.
                if(aborted||state.battle.active)return;
                await inspectStatus();
            }finally{inspecting(false)}
        },
        conflicting:()=>read('gogatki:gift:queue:v1:'+suffix+':'+account+':run',null)?.running===true,
        preferences:()=>({autoCollect:config.autoCollect}),
        activate({collectOnly=false}={}){
            const enabled=!collectOnly&&!state.dailyLimit,collectChanged=!config.autoCollect;
            if(config.enabled===enabled&&!collectChanged)return;
            config.enabled=enabled;config.autoCollect=true;controller.changed();
            if(collectChanged)controller.collectChanged();if(!enabled)controller.disable();save();
        },
        hold(){config.enabled=false;controller.disable();save()},
        withdraw(){config.enabled=false;controller.disable();save()},
        finish(previous){config.enabled=false;config.autoCollect=previous?.autoCollect===true;controller.disable();save()},bind,unbind,notify:text=>{renderKey='';status(text)},
        async switchCharacter(char,{retry,assert}){
            assert();const current=context();if(retry&&current.id===char.id&&current.world===char.world&&!ready()){w.location.reload();return}
            if(lock()?.check?.('battle')||(!retry&&lock()?.check?.('logoff')))throw Error('Poczekaj na koniec walki lub wylogowania.');
            if(typeof w.Engine?.changePlayer?.changePlayerRequest==='function')w.Engine.changePlayer.changePlayerRequest(char.id);
            else if(!w.Engine){w._g('logoff&a=start');doc.cookie='mchar_id='+char.id+';path=/;domain=.margonem.'+suffix+';SameSite=Lax'+(w.location.protocol==='https:'?';Secure':'');await new Promise(r=>w.setTimeout(r,500));assert();w.location.replace('https://'+char.world+'.margonem.'+suffix+'/')}
            else throw Error('Nie znaleziono mechanizmu zmiany postaci.');
        }
    }});
    area.innerHTML='<div class="actions"><button type="button" data-load-characters>Wczytaj postacie</button></div><label class="row"><span>Serwer</span><select data-character-world aria-label="Serwer postaci"></select></label><p class="hint" data-character-hint></p><div class="character-list" data-character-list></div><div class="actions"><button type="button" data-start-queue>Uruchom kolejkę</button><button type="button" data-stop-queue>Zatrzymaj</button></div><p class="hint" data-queue-progress>Wybierz postacie i ustaw kolejność strzałkami.</p>';
    function ordered(){const keys=[...new Set([...settings.order,...chars.map(abyssCharKey)])];return keys.map(key=>chars.find(c=>abyssCharKey(c)===key)).filter(Boolean)}
    function saveSettings(){store.set('settings',settings);renderKey='';render()}
    function render(){if(aborted)return;
        const worlds=[...new Set(chars.map(char=>char.world))].sort((a,b)=>a.localeCompare(b));
        if(!worlds.includes(selectedWorld))selectedWorld='';
        const run=queue.run(),running=!!run?.running,key=JSON.stringify([chars,settings,selectedWorld,loading,running,run?.index,run?.phase,run?.message]);if(key===renderKey)return;renderKey=key;
        area.querySelector('[data-load-characters]').disabled=loading||running;area.querySelector('[data-start-queue]').disabled=loading||running||!settings.selected.length;area.querySelector('[data-stop-queue]').disabled=!queue.active();
        area.querySelector('[data-queue-progress]').textContent=run?.message||'Wybierz postacie i ustaw kolejność strzałkami.';
        const worldSelect=area.querySelector('[data-character-world]');
        worldSelect.replaceChildren(new Option('Wybierz serwer…',''));
        for(const world of worlds)worldSelect.add(new Option(world.charAt(0).toUpperCase()+world.slice(1),world));
        worldSelect.value=selectedWorld;worldSelect.disabled=loading||!worlds.length;
        area.querySelector('[data-character-hint]').textContent=!worlds.length?'Wczytaj postacie, a następnie wybierz serwer.':
            (!selectedWorld?'Wybierz serwer, aby zobaczyć postacie. ':'Numery oznaczają kolejność między serwerami. ')+'Wybrano łącznie: '+settings.selected.length+'.';
        const list=area.querySelector('[data-character-list]');list.replaceChildren();const entries=ordered();
        for(const [index,char]of entries.entries()){
            if(char.world!==selectedWorld)continue;
            const key=abyssCharKey(char),row=doc.createElement('div');row.className='character-row';row.dataset.character=key;const label=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=settings.selected.includes(key);input.disabled=running;input.setAttribute('aria-label','Wybierz '+char.nick+' ('+char.world+')');
            input.onchange=()=>{settings.selected=input.checked?[...new Set([...settings.selected,key])]:settings.selected.filter(k=>k!==key);saveSettings()};const text=doc.createElement('span');text.textContent=(index+1)+'. '+char.nick+' ('+char.world+') · '+(Number.isFinite(Number(char.lvl))&&Number(char.lvl)>0?Number(char.lvl)+' lvl':'poziom ?');label.append(input,text);row.append(label);
            for(const [delta,glyph,title]of [[-1,'M6 14l6-6 6 6','Przesuń w górę'],[1,'M6 10l6 6 6-6','Przesuń w dół']]){const button=doc.createElement('button');button.type='button';button.title=title;button.setAttribute('aria-label',title+' — '+char.nick);button.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="'+glyph+'"/></svg>';button.disabled=running||index+delta<0||index+delta>=entries.length;button.onclick=()=>{const order=entries.map(abyssCharKey);[order[index],order[index+delta]]=[order[index+delta],order[index]];settings.order=order;saveSettings()};row.append(button)}list.append(row);
        }
    }
    area.querySelector('[data-character-world]').onchange=event=>{selectedWorld=event.target.value;renderKey='';render()};
    area.querySelector('[data-load-characters]').onclick=async()=>{
        if(loading||queue.run()?.running)return;if(cookie('user_id')!==account){status('Zmieniono konto. Odśwież grę.');return}loading=true;abort=new AbortController();render();const originalAccount=account;
        try{
            const native=gameCharacters(w.localStorage,account);if(native.length){chars=native;store.set('chars',chars);renderKey='';render()}
            const token=cookie('hs3');if(!token&&!chars.length)throw Error('Otwórz wybór postaci w grze i ponów wczytywanie.');
            if(token){const timer=w.setTimeout(()=>abort.abort(),15000);try{
                const response=await w.fetch('https://public-api.margonem.'+suffix+'/account/charlist?hs3='+encodeURIComponent(token),{credentials:'include',signal:abort.signal});
                if(aborted)return;
                if(cookie('user_id')!==originalAccount)throw Error('Zmieniono konto.');if(!response.ok)throw Error('Nie udało się pobrać postaci (HTTP '+response.status+').');
                const data=await response.json();if(aborted)return;chars=normalizeChars(data);store.set('chars',chars);
            }finally{w.clearTimeout(timer)}}
            settings.order=[...new Set([...settings.order,...chars.map(abyssCharKey)])].filter(key=>chars.some(c=>abyssCharKey(c)===key));settings.selected=settings.selected.filter(key=>chars.some(c=>abyssCharKey(c)===key));store.set('settings',settings);status('Lista postaci wczytana. Wybierz serwer, aby zobaczyć postacie.');
        }catch(error){if(!aborted)status((chars.length?'Zachowano poprzednią listę. ':'')+error.message)}finally{loading=false;abort=null;renderKey='';render()}
    };
    area.querySelector('[data-start-queue]').onclick=()=>{try{if(cookie('user_id')!==account)throw Error('Zmieniono konto. Odśwież grę.');queue.start(ordered().filter(c=>settings.selected.includes(abyssCharKey(c))));render()}catch(error){status(error.message)}};
    area.querySelector('[data-stop-queue]').onclick=()=>{queue.stop();render()};render();
    return {active:()=>queue.active(),allowsCombat:()=>queue.allowsCombat(),allowsCollection:()=>queue.allowsCollection(),stop:message=>queue.stop(message),
        async tick(){await queue.tick();render()},
        recordCollection({profile,summary,previousSummary}){if(allAbyssStagesDone(previousSummary))summary=previousSummary;const ctx=context();if(ctx.account!==account)return;if(profile!==w.location.hostname.toLowerCase()+':'+ctx.id||!allAbyssStagesDone(summary))return;const done=store.get('complete',{});done[abyssCharKey(ctx)]={date:abyssDay(),summary:{...summary}};store.set('complete',done)},
        destroy(){aborted=true;abort?.abort();queue.destroy()}
    };
}


    // Native parsing stays synchronous and keeps its return value and exceptions.
// Addon observers run after the outer parser finishes and cannot break the game.
function createAbyssTransport({w, profileOf, onPacket, reportError, onIdle, battleSerial = () => 0}) {
    let stopped = false, parser = null, depth = 0, failed = false, packets = [];
    let active = null, tail = Promise.resolve(), queued = 0, exit = null;
    const restorers = [], tasks = new Set(), seen = new WeakSet(), closeOwners = new WeakSet();
    const session = () => ({profile: profileOf(), engine: w.Engine, owner: w.Engine?.communication || w});
    const same = s => !stopped && s.profile === profileOf() && s.engine === w.Engine && s.owner === (w.Engine?.communication || w);
    const flag = value => !!value && value !== '0';
    function snapshot(packet) {
        if (!packet || typeof packet !== 'object') return null;
        const keys = ['builds', 'matchmaking_state', 'matchmaking_confirmation', 'matchmaking_preparation',
            'match_summary', 'match_main', 'match_profile', 'msg', 'e', 'error', 'alert', 'warning'];
        if (!packet.f && !keys.some(key => Object.hasOwn(packet, key))) return null;
        try {
            const copy = {};
            for (const key of keys) if (Object.hasOwn(packet, key)) copy[key] = packet[key];
            if (packet.f) {
                const f = packet.f, id = profileOf()?.split(':').at(-1);
                const self = f.w?.[id] || Object.values(f.w || {}).find(row => String(row?.id) === id);
                copy.f = {init: f.init, close: f.close, endBattle: f.endBattle, auto: f.auto};
                if (self) copy.f.w = {[id]: {id, fast: self.fast}};
            }
            if (packet.match_profile) copy.match_profile = {daily_stages: packet.match_profile.daily_stages, daily_stage: packet.match_profile.daily_stage};
            return JSON.parse(JSON.stringify(copy));
        } catch (error) { reportError(error, 'odczyt pakietu'); return null; }
    }
    function observe(packet) {
        if (stopped || !packet) return;
        try {
            onPacket(packet);
            if (active?.command === 'match&a=main' && packet.match_main)
                onPacket({...packet, __abyssMainResponse: true});
        }
        catch (error) { reportError(error, 'obsługa pakietu'); active?.finish(error); }
    }
    function ownsExit(owner) {
        return exit && same(exit.session) && exit.serial === battleSerial() && exit.owner === owner && (exit.pending || exit.confirmed);
    }
    function prepareClose(packet) {
        if (flag(packet?.f?.close) && ownsExit(w.Engine?.battle)) exit.confirmed = true;
    }
    function installClose() {
        const owner = w.Engine?.battle, original = owner?.close;
        if (!owner || typeof original !== 'function' || closeOwners.has(owner)) return;
        function close(...args) {
            if (ownsExit(owner) && exit.confirmed && args[0] == null) args[0] = {auto: true};
            return original.apply(this, args);
        }
        try { owner.close = close; if (owner.close !== close) return; } catch { return; }
        closeOwners.add(owner);
        restorers.push(() => { if (owner.close === close) owner.close = original; });
    }
    function refresh(force = false) {
        installClose();
        const current = session(), key = w.Engine ? 'parseJSON' : 'parseInput';
        if (typeof current.owner?.[key] !== 'function') return;
        if (parser?.owner === current.owner && parser.key === key && (!force || current.owner[key] === parser.wrapper)) return;
        if (parser) parser.enabled = false;
        const original = current.owner[key], hook = {...current, key, enabled: true};
        function wrapper(...args) {
            if (!hook.enabled || !same({...hook, profile: profileOf()})) return original.apply(this, args);
            if (!depth) failed = false;
            const packet = snapshot(args[0]);
            if (packet && typeof args[0] === 'object') seen.add(args[0]);
            prepareClose(packet);
            packets.push({packet, session: session()});
            depth++;
            try { return original.apply(this, args); }
            catch (error) { failed = true; throw error; }
            finally {
                depth--;
                if (!depth) {
                    const batch = packets; packets = [];
                    if (!failed) for (const item of batch) if (same(item.session)) observe(item.packet);
                }
            }
        }
        hook.wrapper = wrapper;
        try { current.owner[key] = wrapper; if (current.owner[key] !== wrapper) return; } catch { return; }
        parser = hook;
        restorers.push(() => {
            hook.enabled = false;
            if (current.owner[key] === wrapper) current.owner[key] = original;
        });
    }
    function request(command) {
        const requested = session();
        queued++;
        const operation = tail.then(() => new Promise((resolve, reject) => {
            queued--;
            if (!same(requested) || !requested.profile) { reject(Error('Zmieniono postać lub sesję gry.')); return; }
            let finished = false;
            const close = command === 'fight&a=exit' ? {session: requested, serial: battleSerial(), owner: w.Engine?.battle, pending: true, confirmed: false} : null;
            if (close) { exit = close; installClose(); }
            const timer = w.setTimeout(() => finish(Error('Brak odpowiedzi serwera. Włącz automat ponownie, aby ponowić.')), 10000);
            const task = {finish, command};
            function finish(error, response) {
                if (finished) return;
                finished = true;
                w.clearTimeout(timer);
                tasks.delete(task);
                if (active === task) active = null;
                if (close) {
                    close.pending = false;
                    // Retain a confirmed scope through synchronous native close callbacks only.
                    queueMicrotask(() => { if (exit === close) exit = null; });
                }
                if (error && !stopped) reportError(error, 'żądanie ' + command);
                error ? reject(error) : resolve(response);
                onIdle?.();
            }
            active = task; tasks.add(task);
            try {
                w._g(command, response => {
                    if (finished) return;
                    try {
                        if (!same(requested)) { finish(Error('Zmieniono postać lub sesję gry.')); return; }
                        const problem = response?.e === 'error' || response?.error ||
                            (command === 'match&a=collect' && (!response || typeof response !== 'object' || response.alert || response.warning));
                        if (problem) { finish(Error(String(response?.error || response?.alert || response?.warning || response?.w || 'Serwer odrzucił polecenie.'))); return; }
                        const packet = snapshot(response);
                        prepareClose(packet);
                        if (!response || typeof response !== 'object' || !seen.has(response)) observe(packet);
                        finish(null, response);
                    } catch (error) { finish(error); }
                });
            } catch (error) { finish(error); }
        }));
        // A failed command must never poison the next queued operation.
        tail = operation.catch(() => {});
        return operation;
    }
    return {
        request, refresh, snapshot,
        ready: () => !stopped && !!parser?.enabled,
        busy: () => !!active || queued > 0,
        destroy() {
            stopped = true;
            for (const task of [...tasks]) task.finish(Error('Zatrzymano dodatek.'));
            for (const restore of restorers.reverse()) restore();
            exit = null; packets = [];
        }
    };
}


    const SETTINGS = 'gogatki:auto-otchlan:settings:v1';
    const defaults = {enabled: false, autoF: false, autoCollect: false, collapsed: false, x: null, y: 100};
    function read(key, fallback) {
        try { return GM_getValue(key, fallback); } catch { return fallback; }
    }
    const saved = read(SETTINGS, {});
    const config = {...defaults, ...(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {})};
    for (const key of ['enabled', 'autoF', 'autoCollect', 'collapsed']) config[key] = config[key] === true;
    const state = createState(), reportedErrors = new WeakSet(), delays = new Map();
    let stopped = false, profile = null, engine = null, owner = null;
    let host = null, root = null, sizeObserver = null, characterQueue = null;
    let mappings = {}, buildSignature = '', collecting = false, checkingRewards = false;
    let pumping = false, again = false, wakeTimer = null, loop = null;
    const hero = () => w.Engine ? w.Engine.hero?.d : w.hero;
    const profileOf = () => /^[1-9]\d*$/.test(String(hero()?.id ?? '')) ?
        w.location.hostname.toLowerCase() + ':' + hero().id : null;
    const transport = createAbyssTransport({w, profileOf, onPacket: receive, reportError, onIdle: wake,
        battleSerial: () => state.battleSerial});
    const request = command => transport.request(command);
    const buildSource = createAbyssBuildSource({w, state, read,
        write: (key, value) => GM_setValue(key, value), getProfile: profileOf});
    const ready = () => !stopped && typeof w._g === 'function' && !!profileOf() && transport.ready() &&
        (w.Engine ? w.Engine.allInit !== false : w.g?.init == null || w.g.init > 4) &&
        !(w.Engine?.lock || w.g?.lock)?.check?.('logoff');
    const controller = createController(state, {
        settings: () => config, mappings: () => mappings,
        session: () => w.Engine || w, connection: () => w.Engine?.communication || w,
        ready: () => ready() && !checkingRewards && !collecting && !transport.busy(),
        now: () => Date.now(), request, status: say, pause,
        allowQueueActions: () => characterQueue?.allowsCombat() !== false,
        canCollect: () => characterQueue?.allowsCollection() !== false &&
            !(w.Engine?.lock || w.g?.lock)?.check?.('battle'),
        onRewardsCollected: proof => characterQueue?.recordCollection(proof),
        skillsOpen: () => w.Engine ? !!w.Engine.skills : doc.getElementById('skills')?.style.display === 'block',
        delay: ms => new Promise(resolve => {
            const timer = w.setTimeout(() => { delays.delete(timer); resolve(); }, ms);
            delays.set(timer, resolve);
        })
    });
    function save() {
        try { GM_setValue(SETTINGS, {...config}); }
        catch (error) { reportError(error, 'zapis ustawień'); say('Nie udało się zapisać ustawień.'); }
        if (root) render();
    }
    function mappingKey() { return 'gogatki:auto-otchlan:builds:v1:' + profile; }
    function updateProfile() {
        const next = profileOf(), nextOwner = w.Engine?.communication || w;
        if (next === profile && engine === w.Engine && owner === nextOwner) { buildSource.sync(); return; }
        profile = next; engine = w.Engine; owner = nextOwner;
        const revision = state.revision + 1;
        Object.assign(state, createState(), {profile, revision});
        const stored = profile ? read(mappingKey(), {}) : {};
        mappings = stored && typeof stored === 'object' && !Array.isArray(stored) ? {...stored} : {};
        buildSource.sync(); buildSignature = '';
        controller.sessionChanged();
    }
    function say(text) {
        if (root) root.querySelector('[role=status]').textContent = text;
        else w.console?.debug?.('[' + title + ']', text);
    }
    function reportError(error, stage) {
        if (error && typeof error === 'object') {
            if (reportedErrors.has(error)) return;
            reportedErrors.add(error);
        }
        w.console?.error?.('[' + title + ' ' + version + '] ' + stage, error);
    }
    function pause(text) {
        if (characterQueue?.active()) characterQueue.stop(text);
        config.enabled = false; controller.disable(); save(); say(text); wake();
    }
    function receive(packet) {
        if (stopped) return;
        updateProfile();
        if (packet.__abyssMainResponse) confirmAbyssMainState(state, packet);
        else {
            consume(state, packet, profile, hero()?.id);
            buildSource.observe(packet.builds);
        }
        if (Array.isArray(packet.msg) && packet.msg.some(text => String(text).includes('Możesz zapisać się od '))) {
            if (characterQueue?.active()) {
                config.enabled = false; controller.disable(); save();
                say('Limit walk tej postaci. Kończę odbiór nagród przed przelogowaniem.');
            } else pause('Dzienny limit otchłani został osiągnięty.');
        }
        wake();
    }

    // Presentation and saved panel preferences; automation is owned by runtime.js.
    const icon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="10"/><ellipse cx="12" cy="12" rx="4.5" ry="6.5"/><path d="M10 10c3-4 6 3 2 5M3 19l3-3m12-8 3-3"/></svg>';
    function place(){
        if(!host||host.hidden||w.__gogatkiTileDock?.isDocked(host))return;
        const r=host.getBoundingClientRect();
        if(!Number.isFinite(config.x))config.x=w.innerWidth-r.width-20;
        if(!Number.isFinite(config.y))config.y=100;
        host.style.left=Math.max(0,Math.min(config.x,w.innerWidth-r.width))+'px';
        host.style.top=Math.max(0,Math.min(config.y,w.innerHeight-r.height))+'px';
    }
    function collapse(){const r=host.getBoundingClientRect();config.collapsed=!config.collapsed;layout();config.x=r.right-host.getBoundingClientRect().width;place();save()}
    function layout(){if(!root)return;const launcher=doc.querySelector('#gogatek-panel')?.shadowRoot?.querySelector('.launcher');root.querySelector('section').style.setProperty('--tile',(launcher?.getBoundingClientRect().height||28)+'px');root.querySelector('section').classList.toggle('collapsed',config.collapsed);root.querySelector('main').hidden=config.collapsed;root.querySelector('.control').title=(config.collapsed?'Rozwiń ':'Zwiń ')+title;place()}
    function render(){
        if(!root)return;
        root.querySelector('[data-enabled]').checked=config.enabled;root.querySelector('[data-auto-f]').checked=config.autoF;root.querySelector('[data-auto-collect]').checked=config.autoCollect;
        root.querySelector('.control').setAttribute('aria-expanded',String(!config.collapsed));
        const phases=['Poza kolejką','Wyszukiwanie przeciwnika','Znaleziono przeciwnika','Przygotowanie','Gotowość potwierdzona','Walka'];
        root.querySelector('[data-phase]').textContent=phases[state.phase] || 'Oczekiwanie na dane otchłani';
        root.querySelector('[data-character]').textContent=hero()?.nick || (hero()?.id?'Postać #'+hero().id:'Oczekiwanie na postać');
        const daily=state.summary;root.querySelector('[data-progress]').textContent=daily?'Etap '+(Number(daily.id)+1)+'/4 · '+daily.points_cur+'/'+daily.points_max+' pkt':'';
        root.querySelector('[data-collect]').disabled=!ready()||collecting||controller?.isBusy()||state.battle.active||state.phase===PHASE.BATTLING;
        const signature=JSON.stringify([profile,mappings,state.builds]);if(signature===buildSignature)return;buildSignature=signature;
        for(const [prof,label]of Object.entries(PROFESSIONS)){
            const select=root.querySelector('[data-prof="'+prof+'"]');select.replaceChildren();
            select.add(new Option('Aktualny zestaw','-1'));
            for(const build of Object.values(state.builds).sort((a,b)=>a.id-b.id))select.add(new Option(build.name&&!/^\[SET\.\d+\]$/.test(build.name)?build.name:'Zestaw '+build.id,String(build.id)));
            const selected=String(mappings[prof]??'')||'-1';if(selected!=='-1'&&!state.builds[selected])select.add(new Option('Niedostępny zestaw '+selected,selected));select.value=selected;
        }
    }
    function mount(){
        host=doc.createElement('div');host.id='gogatki-auto-otchlan';host.dataset.gogatkiVersion=version;host.style.cssText='all:initial;position:fixed;z-index:2147483000;';root=host.attachShadow({mode:'open'});
        root.innerHTML=`<style>
            :host{font:12px Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box;font:inherit;text-shadow:none;-webkit-text-stroke:0}[hidden]{display:none!important}
            section{width:min(280px,100vw);background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif}
            header{height:28px;display:flex;align-items:center;padding:0 6px;gap:6px;background:#252b31;cursor:grab;touch-action:none;user-select:none}strong{color:#12c9bd;font-weight:600;flex:1}
            button,select{color:#c7d0d9;background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;font:12px Arial,sans-serif;cursor:pointer}button:disabled{opacity:.5;cursor:default}
            button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}.control{display:flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;color:#12c9bd;background:none;border:0}
            main{padding:8px;max-height:calc(100vh - 30px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.switch{display:flex;align-items:center;gap:6px;margin:6px 0}
            input[type=checkbox]{appearance:none;display:inline-grid;place-content:center;width:14px;height:14px;margin:0;border:1px solid #668298;border-radius:3px;background:#171b20}input:checked:after{content:'';width:8px;height:5px;border-left:2px solid #12c9bd;border-bottom:2px solid #12c9bd;transform:rotate(-45deg) translateY(-1px)}
            .row{display:flex;align-items:center;gap:6px;margin:5px 0}.row span{flex:1}.row select{width:152px;min-width:0}h3{margin:9px 0 5px;color:#12c9bd;font-weight:600}.hint,[data-character]{font-size:11px;color:#b1c0cb}.hint{margin:7px 0}.phase{margin-top:8px;color:#12c9bd}[role=status]{font-size:11px;margin-top:6px;overflow-wrap:anywhere}.actions{display:flex;gap:5px;margin-top:8px}.actions button{flex:1;background:#38566c;border-color:#6d879a}.character-list{max-height:210px;overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.character-row{display:flex;align-items:center;gap:3px;margin:5px 0}.character-row label{display:flex;align-items:center;gap:5px;flex:1;min-width:0}.character-row span{overflow-wrap:anywhere;font-size:11px}.character-row button{display:flex;padding:3px}.character-row input{flex-shrink:0}
            .collapsed{width:var(--tile,28px);height:var(--tile,28px)}.collapsed header{height:100%;justify-content:center;padding:0}.collapsed header strong{display:none}.collapsed .control{width:100%;height:100%}
        </style><section class="panel"><header><strong data-title></strong><button class="control" type="button" aria-label="Zwiń lub rozwiń Auto Otchłań">${icon}</button></header><main><div data-character></div><label class="switch"><input type="checkbox" data-enabled>Włącz auto otchłań</label><label class="switch"><input type="checkbox" data-auto-f>Auto F</label><label class="switch"><input type="checkbox" data-auto-collect>Automatycznie odbieraj nagrody</label><h3>Zestawy pod profesje</h3><div data-builds></div><p class="hint">Domyślnie pozostaje aktualny zestaw.</p><div class="phase" data-phase></div><div data-progress></div><div class="actions"><button type="button" data-refresh>Odśwież zestawy</button><button type="button" data-collect>Odbierz skrzynki</button></div><details><summary>Postacie i kolejność</summary><div data-character-queue></div></details><div role="status">Gotowy. Włącz automat, aby zacząć.</div></main></section>`;
        root.querySelector('[data-title]').textContent=title;
        root.querySelector('.control').setAttribute('aria-label','Zwiń lub rozwiń '+title);
        for(const [prof,label]of Object.entries(PROFESSIONS)){const row=doc.createElement('label');row.className='row';const text=doc.createElement('span');text.textContent=label;const select=doc.createElement('select');select.dataset.prof=prof;select.setAttribute('aria-label','Zestaw — '+label);select.onchange=()=>{mappings[prof]=select.value;try{GM_setValue(mappingKey(),{...mappings})}catch{say('Nie udało się zapisać zestawu.')}controller.changed();wake()};row.append(text,select);root.querySelector('[data-builds]').append(row)}
        root.querySelector('[data-enabled]').onchange=event=>{config.enabled=event.target.checked;if(!config.enabled&&characterQueue?.active())characterQueue.stop('Kolejka zatrzymana.');if(config.enabled)controller.changed();else controller.disable();save();wake();say(config.enabled?'Automat włączony.':'Automat wyłączony.');render()};
        root.querySelector('[data-auto-f]').onchange=event=>{config.autoF=event.target.checked;controller.changed();save();wake()};
        root.querySelector('[data-auto-collect]').onchange=event=>{config.autoCollect=event.target.checked;if(!config.autoCollect&&characterQueue?.active())characterQueue.stop('Wyłączono odbiór nagród. Kolejka zatrzymana.');config.autoCollect=event.target.checked;controller.collectChanged();save();wake()};
        root.querySelector('[data-refresh]').onclick=()=>{transport.refresh(true);buildSource.refresh(true);buildSignature='';render();say(Object.keys(state.builds).length?'Lista odświeżona.':'Otwórz zestawy postaci w grze, aby wczytać ich listę.')};
        root.querySelector('[data-collect]').onclick=async()=>{if(!ready()||collecting||controller.isBusy()||state.battle.active||state.phase===PHASE.BATTLING)return;const battle=state.battleSerial,summary=state.summary?{...state.summary}:null;collecting=true;render();try{await request('match&a=collect');if(state.battleSerial===battle)controller.rewardsCollected(summary);say('Skrzynki odebrane.')}catch(error){say(error.message)}finally{collecting=false;render()}};
        const control=root.querySelector('.control');control.onclick=collapse;control.oncontextmenu=event=>{event.preventDefault();collapse()};
        const header=root.querySelector('header');let drag=null;
        header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;const r=host.getBoundingClientRect();drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:r.left,top:r.top};header.setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation()});
        header.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;config.x=drag.left+event.clientX-drag.x;config.y=drag.top+event.clientY-drag.y;place()});
        const end=event=>{if(!drag||drag.id!==event.pointerId)return;drag=null;const r=host.getBoundingClientRect();config.x=r.left;config.y=r.top;save();if(header.hasPointerCapture(event.pointerId))header.releasePointerCapture(event.pointerId)};
        for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,end);
        doc.body.append(host);updateProfile();layout();render();
        characterQueue=installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status:say,request,reportError,inspecting:value=>{checkingRewards=value}});
        sizeObserver=new w.ResizeObserver(place);sizeObserver.observe(root.querySelector('section'));
    }


    // Packets and user actions wake one runner. The watchdog discovers late game
    // objects and resumes waits; it never creates another concurrent runner.
    function wake() {
        if (stopped || !host) return;
        if (pumping) { again = true; return; }
        if (wakeTimer == null) wakeTimer = w.setTimeout(pump, 0);
    }
    async function pump() {
        wakeTimer = null;
        if (stopped || pumping) return;
        pumping = true; again = false;
        try {
            transport.refresh(); updateProfile(); buildSource.refresh();
            if (ready()) await characterQueue?.tick();
            if (!stopped) await controller.tick();
        } catch (error) {
            reportError(error, 'sterowanie');
            if (!stopped) pause('Automat zatrzymany: ' + error.message);
        } finally {
            pumping = false;
            if (!stopped) { render(); if (again) wake(); }
        }
    }
    function refresh() {
        if (stopped) return;
        try {
            transport.refresh(); updateProfile(); buildSource.refresh();
            if (!host && doc.body && hero()?.id) mount();
            if (host && !characterQueue) characterQueue = installAbyssCharacterQueue({w, root, state, config,
                controller, ready, read, save, status: say, request, reportError,
                inspecting: value => { checkingRewards = value; }});
            if (host) { render(); wake(); }
        } catch (error) { reportError(error, 'inicjalizacja'); say('Nie udało się odczytać gry: ' + error.message); }
    }
    function destroy() {
        if (stopped) return;
        stopped = true;
        w.clearInterval(loop); w.clearTimeout(wakeTimer);
        controller.destroy(); transport.destroy(); characterQueue?.destroy(); sizeObserver?.disconnect();
        for (const [timer, resolve] of delays) { w.clearTimeout(timer); resolve(); }
        delays.clear(); host?.remove();
        w.removeEventListener('resize', place); w.removeEventListener('pagehide', destroy);
        if (w.__gogatkiAutoAbyss?.destroy === destroy) delete w.__gogatkiAutoAbyss;
    }
    w.__gogatkiAutoAbyss = Object.freeze({destroy, version});
    w.addEventListener('resize', place); w.addEventListener('pagehide', destroy, {once: true});
    refresh();
    loop = w.setInterval(refresh, 500);
}

startAutoAbyss();
})();
