function startAutoAbyss(options) {
    'use strict';
    options = options || {};
    const w = unsafeWindow, doc = w.document;
    const title = options.title || 'Auto Otchłań', version = '__AUTO_ABYSS_VERSION__';
    if (w.top !== w.self) return;
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(w.location.hostname.toLowerCase());
    if (!world || ['www', 'forum', 'commons', 'new', 'dev-commons'].includes(world[1])) return;
    if (w.__gogatkiAutoAbyss) {
        if (options.panel && typeof w.__gogatkiAutoAbyss.destroy === 'function') w.__gogatkiAutoAbyss.destroy();
        else return;
    }
    // __CORE__
    // __BUILDS__
    // __CHARACTERS__
    // __QUEUE__
    // __QUEUE_UI__
    // __TRANSPORT__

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

    // __PANEL__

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
