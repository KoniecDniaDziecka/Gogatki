const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = name => fs.readFileSync(path.join(__dirname, '../sources/auto-otchlan', name), 'utf8');
const {createState, consume, createController, createAbyssTransport, AbyssCharacterQueue} = new Function(
    source('core.js') + source('transport.js') + source('queue.js') +
    ';return {createState,consume,createController,createAbyssTransport,AbyssCharacterQueue}')();
const settle = () => new Promise(resolve => setImmediate(resolve));
function transportFixture(observer) {
    let profile = 'alpha:1', timerId = 0;
    const timers = new Map(), calls = [], packets = [], errors = [];
    const native = function(packet, extra) { delete packet.match_main; return {self: this, extra}; };
    const w = {parseInput: native,
        setTimeout(fn) { const id = ++timerId; timers.set(id, fn); return id; },
        clearTimeout(id) { timers.delete(id); },
        _g(command, callback) { calls.push({command, callback}); }};
    const t = createAbyssTransport({w, profileOf: () => profile,
        onPacket: p => { packets.push(p); observer?.(p); }, reportError: e => errors.push(e)});
    t.refresh();
    return {t, w, calls, packets, errors, timers, native, profile: p => profile = p,
        expire() { const [id, fn] = timers.entries().next().value; timers.delete(id); fn(); }};
}
function controllerFixture() {
    const state = createState(), settings = {enabled: true, autoCollect: false}, calls = [], messages = [];
    let time = 0;
    consume(state, {}, 'alpha:1', 1);
    const controller = createController(state, {settings: () => settings, ready: () => true,
        now: () => time, delay: async ms => { time += ms; }, request: async q => calls.push(q),
        status: s => messages.push(s), pause: s => { settings.enabled = false; messages.push(s); },
        mappings: () => ({m: 2}), skillsOpen: () => false});
    return {state, settings, calls, messages, controller,
        advance(ms = 6000) { time += ms; }, packet: p => consume(state, p, 'alpha:1', 1)};
}
(async () => {
    let f = transportFixture();
    const context = {}, result = f.w.parseInput.call(context, {match_main: {status: 1}}, 42);
    assert.equal(result.self, context); assert.equal(result.extra, 42);
    assert.equal(f.packets[0].match_main.status, 1, 'capture precedes native mutation');
    const first = f.t.request('match&a=main');
    const second = f.t.request('match&a=profile');
    await settle(); assert.equal(f.calls.length, 1, 'one native request in flight');
    const main = {match_main: {status: 1}};
    f.w.parseInput(main); f.calls[0].callback(main); await first; await settle();
    assert(f.packets.some(p => p.__abyssMainResponse), 'mutated callback retains explicit main confirmation');
    assert.equal(f.calls.length, 2);
    f.calls[1].callback({match_profile: {daily_stages: {}}}); await second;
    assert.equal(f.t.busy(), false); assert.equal(f.timers.size, 0);

    const timeout = f.t.request('match&a=main');
    const rejection = assert.rejects(timeout, /Brak odpowiedzi/);
    await settle(); const late = f.calls.at(-1).callback; f.expire(); await rejection;
    const before = f.packets.length; late({matchmaking_state: 5});
    assert.equal(f.packets.length, before, 'late callback cannot revive a timed-out operation');
    const retry = f.t.request('match&a=profile'); await settle(); f.calls.at(-1).callback({}); await retry;

    const stale = f.t.request('match&a=main'), staleError = assert.rejects(stale, /Zmieniono postać/);
    await settle(); f.profile('alpha:2'); f.calls.at(-1).callback({matchmaking_state: 5}); await staleError;
    f.t.destroy(); assert.equal(f.w.parseInput, f.native); assert.equal(f.timers.size, 0);

    f = transportFixture(() => { throw Error('broken observer'); });
    assert.doesNotThrow(() => f.w.parseInput({matchmaking_state: 0}), 'observer cannot throw into native parser');
    assert.equal(f.errors.length, 1); f.t.destroy();
    f = transportFixture();
    const old = f.w.parseInput; f.w.parseInput = (...args) => old(...args);
    f.t.refresh(true); f.w.parseInput({matchmaking_state: 1});
    assert.equal(f.packets.length, 1, 'rewrapping through another addon does not duplicate observers');
    const pending = f.t.request('match&a=main'), queued = f.t.request('match&a=profile');
    const cancelled = [assert.rejects(pending, /Zatrzymano/), assert.rejects(queued, /Zmieniono postać/)];
    await settle(); f.t.destroy(); await Promise.all(cancelled); await settle();
    assert.equal(f.calls.length, 1, 'destroy cancels commands still in the queue');
    assert.equal(f.timers.size, 0);

    let c = controllerFixture();
    for (let i = 0; i < 10; i++) { await c.controller.tick(); c.advance(); }
    assert.equal(c.calls.length, 3, 'unknown state gets three bounded reads');
    assert.equal(c.messages.filter(s => s.includes('Nie udało się odczytać')).length, 1, 'one actionable failure');
    c.settings.enabled = true; c.controller.changed(); c.packet({matchmaking_state: 0});
    await c.controller.tick(); assert.equal(c.calls.at(-1), 'match&a=signin', 'explicit restart recovers');

    c = controllerFixture(); c.packet({matchmaking_state: 0});
    for (let i = 0; i < 10; i++) { await c.controller.tick(); c.advance(); }
    assert.equal(c.calls.length, 3, 'unacknowledged sign-in cannot spam forever');
    assert.equal(c.settings.enabled, false);
    c = controllerFixture(); c.packet({matchmaking_state: 3, matchmaking_preparation: {opponent_prof: 'm'},
        builds: {action: 'INIT', currentId: 1, list: [{id: 1}, {id: 2}]}});
    await c.controller.tick(); assert.equal(c.controller.isBusy(), false);
    c.packet({builds: {currentId: 2}}); await c.controller.tick();
    assert.equal(c.calls.at(-1), 'match&a=prepared', 'later equipment packet resumes preparation');
    c = controllerFixture(); c.packet({matchmaking_state: 3, matchmaking_preparation: {opponent_prof: 'm'},
        builds: {action: 'INIT', currentId: 1, list: [{id: 1}, {id: 2}]}});
    await c.controller.tick(); c.settings.enabled = false; c.controller.disable();
    c.packet({builds: {currentId: 2}}); c.advance(); await c.controller.tick();
    assert.equal(c.calls.length, 1, 'Stop cancels preparation while waiting for equipment');

    // Missing reward data on arrival used to leave a running character queue in
    // check forever. It now retries three reads, then stops with a clear reason.
    const memory = {}, char = {id: 1, world: 'alpha', nick: 'Tester', account: '123'};
    let time = Date.now(), reads = 0;
    const queue = new AbyssCharacterQueue({tabId: 'tab', pageId: 'page', now: () => time,
        store: {get: (k, d) => structuredClone(memory[k] ?? d), set: (k, v) => memory[k] = structuredClone(v)},
        adapter: {context: () => char, ready: () => true, preferences: () => ({}),
            hold() {}, finish() {}, completed: () => false, busy: () => false,
            statusKnown: () => false, inspectStatus: async () => { reads++; },
            endedBattle: () => false, activate() { throw Error('Must not join without reward data'); }}});
    queue.start([char]); await settle();
    for (let i = 0; i < 10; i++) { await queue.tick(); time += 6000; }
    assert.equal(reads, 3); assert.equal(queue.run().running, false);
    assert.match(queue.run().message, /Gra nie potwierdziła postępu nagród/);
    assert.equal(memory.lease, null);

    const malformed = createState();
    for (const phase of ['', ' ', null, false, true, [], {}, 6, -1]) consume(malformed, {matchmaking_state: phase}, 'alpha:1', 1);
    assert.equal(malformed.phase, null, 'malformed phases cannot authorize a sign-in');
    consume(malformed, {f: {init: '', endBattle: false, close: '0'}}, 'alpha:1', 1);
    assert.deepEqual(malformed.battle, {active: false, ended: false, auto: false}, 'empty and zero fight flags are inert');
    console.log('PASS: serialized requests; native contracts; parser mutation; timeouts and late callbacks; session changes; observer isolation; wrapper chains; cancellation and timer cleanup; bounded retries; restart; nonblocking build confirmation and Stop.');
})().catch(error => { console.error(error); process.exitCode = 1; });
