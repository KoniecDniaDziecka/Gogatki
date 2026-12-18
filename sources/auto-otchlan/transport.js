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
