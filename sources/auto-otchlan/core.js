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
