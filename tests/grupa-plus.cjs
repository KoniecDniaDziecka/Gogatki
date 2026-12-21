const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chromium } = require('playwright');
const base = path.join(__dirname, '..');
const core = fs.readFileSync(path.join(base, 'sources/grupa-plus/core.js'), 'utf8');
const source = fs.readFileSync(path.join(base, 'gogatki/modules/grupa-plus.js'), 'utf8');
const dock = fs.readFileSync(path.join(base, 'gogatki/dock.js'), 'utf8');
const api = vm.runInNewContext(core + '\n({groupMembers,groupPacketMembers,createGroupController})');
let checks = 0;
function eq(actual, expected, message) { assert.deepEqual(actual, expected, message); checks++; }
function unitFixture() {
  let time = 0, message = '';
  const game = { ready: true, active: true, friends: true, clan: true, allies: true, character: 'a:1', map: '1', hero: '1', members: [], players: [], inBattle: false };
  const requests = [];
  const controller = api.createGroupController({ snapshot: () => game, now: () => time, report: text => message = text, send: id => requests.push(id) });
  return { game, requests, tick: controller.tick, advance(ms) { time += ms; controller.tick(); }, get message() { return message; } };
}
function normalized(value) { const result = api.groupMembers(value); return result === null ? null : JSON.parse(JSON.stringify(result)); }
for (const flag of [true, 1, '1']) {
  for (const field of ['leader', 'commander', 'r']) eq(normalized({ 1: { [field]: flag } }), [{ id: '1', leader: true }], 'All verified leader fields and flag types');
}
for (const flag of [false, 0, '0', undefined]) eq(normalized(new Map([[1, { leader: flag }]])), [{ id: '1', leader: false }], 'False flags never grant leadership');
eq(normalized(undefined), null, 'Unknown party data is not treated as solo');
eq(normalized({ 1: null }), null, 'Malformed party data blocks invites');
for (const value of [null, false, 0, {}, { members: {} }]) eq(JSON.stringify(api.groupPacketMembers(value)), '[]', 'Explicit empty party packets mean solo');
eq(JSON.stringify(api.groupPacketMembers({ members: { 1: { commander: '1' } } })), '[{"id":"1","leader":true}]', 'Raw party packets use commander');
for (const members of [[], [{ id: '1', leader: true }, { id: '9', leader: false }]]) {
  const f = unitFixture(); f.game.members = members;
  f.game.players = [{ id: 2, relation: 2 }, { id: 3, relation: 4 }, { id: 4, relation: 5 }];
  f.tick();
  eq(f.requests, ['2', '3', '4'], 'Solo and commander invite everyone in one QuickGroup-style batch');
  f.advance(2999); eq(f.requests.length, 3, 'Do not retry earlier than three seconds');
  f.advance(1);
  eq(f.requests, ['2', '3', '4', '2', '3', '4'], 'Repeat invitations for players still visible and not in the group');
}
for (const patch of [
  { ready: false }, { active: false }, { members: null }, { inBattle: true },
  { members: [{ id: '1', leader: false }, { id: '9', leader: true }] },
  { members: [{ id: '9', leader: true }] },
  { members: Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), leader: i === 0 })) }
]) {
  const f = unitFixture(); Object.assign(f.game, patch); f.game.players = [{ id: 50, relation: 2 }];
  f.tick(); eq(f.requests, [], 'Inactive, fighting, full, unknown and non-commander states block invitations');
}
for (const [relation, option] of [[2, 'friends'], [4, 'clan'], [5, 'allies']]) {
  const f = unitFixture(); f.game[option] = false; f.game.players = [{ id: 2, relation }]; f.tick();
  eq(f.requests, [], 'Each relation filter works independently');
  f.game[option] = true; f.tick(); eq(f.requests, ['2']);
}
for (const patch of [{ id: 1 }, { id: 'x&party' }, { party: 9 }, { party: '1' }, { del: 1 }, { stasis: '1' }, { fighting: true }, { relation: 3 }, { relation: 1 }, { relation: 7 }, { relation: 6 }, { relation: 8 }]) {
  const f = unitFixture(); f.game.players = [{ id: 2, relation: 2, ...patch }]; f.tick();
  eq(f.requests, [], 'Only eligible visible players can be invited');
}
{
  const f = unitFixture(); f.game.players = [{ id: 2, relation: 2 }];
  f.tick(); f.tick(); f.advance(1499); eq(f.requests, ['2'], 'The same player is not duplicated between retry rounds');
  f.game.members = [{ id: '1', leader: false }, { id: '9', leader: true }];
  f.advance(1); eq(f.requests, ['2'], 'Leadership is checked again for every invitation');
  f.game.members = [{ id: '1', leader: true }, { id: '3', leader: false }];
  f.game.players.push({ id: 3, relation: 2 });
  f.tick(); eq(f.requests, ['2'], 'Current party members are skipped');
  f.game.players = []; f.tick(); f.game.players = [{ id: 2, relation: 2 }]; f.tick();
  eq(f.requests, ['2'], 'Disappearance and immediate reappearance do not spam invitations');
  f.advance(3000); eq(f.requests, ['2', '2'], 'A later new encounter can be invited again');
  f.game.map = '2'; f.tick(); eq(f.requests.length, 2, 'Changing maps does not bypass the cooldown');
  f.game.character = 'a:7'; f.game.hero = '7'; f.game.members = []; f.tick();
  eq(f.requests.length, 3, 'A different character has independent invitation history');
}
{
  let tick, sent = 0;
  const f = unitFixture(); f.game.players = [{ id: 2, relation: 2 }];
  tick = api.createGroupController({ snapshot: () => f.game, now: () => 1, report() {}, send() { sent++; tick(); throw Error('Rejected'); } }).tick;
  tick(); tick(); eq(sent, 1, 'Reentrant callbacks and errors never resend the same invitation');
}
{
  const f = unitFixture(); f.game.players = Array.from({ length: 10 }, (_, i) => ({ id: i + 2, relation: 2 }));
  f.tick();
  eq(f.requests.length, 10, 'Ten eligible players are invited in the same round');
  eq(new Set(f.requests).size, 10, 'Every eligible player is invited exactly once');
  f.game.members = [{ id: '1', leader: true }, ...f.requests.map(id => ({ id, leader: false }))];
  f.advance(10000); eq(f.requests.length, 10, 'Accepted invitations are not retried');
}
for (const mutation of ['active', 'ready', 'unknown', 'leader', 'full', 'battle', 'character', 'gone', 'relation', 'party']) {
  const f = unitFixture(); f.game.players = [{ id: 2, relation: 2 }, { id: 3, relation: 4 }];
  const sent = [];
  const controller = api.createGroupController({ snapshot: () => f.game, now: () => 0, report() {}, send(id) {
    sent.push(id); controller.tick();
    if (mutation === 'active') f.game.active = false;
    if (mutation === 'ready') f.game.ready = false;
    if (mutation === 'unknown') f.game.members = null;
    if (mutation === 'leader') f.game.members = [{ id: '1', leader: false }, { id: '9', leader: true }];
    if (mutation === 'full') f.game.members = Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), leader: i === 0 }));
    if (mutation === 'battle') f.game.inBattle = true;
    if (mutation === 'character') f.game.character = 'a:99';
    if (mutation === 'gone') f.game.players.pop();
    if (mutation === 'relation') f.game.clan = false;
    if (mutation === 'party') f.game.players[1].party = 1;
  } });
  controller.tick(); eq(sent, ['2'], 'Recheck ' + mutation + ' between invitations, including reentrant callbacks');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  async function fixture(ni, saved = {}) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    page.setDefaultTimeout(5000); page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body></body></html>' }));
    await page.goto('https://grupa.test/');
    if (ni && process.env.MARGONEM_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.MARGONEM_CSS, 'utf8') });
    await page.evaluate(({ ni, saved, source, dock }) => {
      window.unsafeWindow = window; window.store = { 'grupa-plus:global:v1': saved };
      window.GM_getValue = (key, fallback) => store[key] ?? fallback;
      window.GM_setValue = (key, value) => store[key] = structuredClone(value);
      window.now = 1000000; Date.now = () => now;
      window.requests = []; window.players = {}; window.fighting = false;
      const hero = { id: 1, nick: 'Self', x: 1, y: 1 }, map = { id: 1 };
      if (ni) window.Engine = { hero: { d: hero }, map: { d: map }, party: null, others: { check: () => Object.fromEntries(Object.entries(players).map(([id, d]) => [id, { d }])) }, lock: { check: () => fighting } };
      else { window.hero = hero; window.map = map; window.g = { other: players, party: {}, lock: { check: () => fighting } }; }
      window.nativeParser = function(packet) {
        window.parserReceiver = this;
        if (window.consumeParty) delete packet.party;
        return 'original parser result';
      };
      if (ni) Engine.communication = { parseJSON: nativeParser }; else window.parseInput = nativeParser;
      window.parseGame = packet => ni ? Engine.communication.parseJSON(packet) : window.parseInput(packet);
      window.setParty = members => {
        if (ni) Engine.party = members === null ? null : { getMembers: () => new Map(Object.entries(members)) };
        else g.party = members || {};
      };
      window._g = (query, callback) => { requests.push(query); callback?.({ ok: 1 }); };
      window.acceptInvited = () => {
        for (const query of requests) {
          const player = players[new URLSearchParams(query).get('id')];
          if (player) player.party = 1;
        }
      };
      const intervals = new Map(); let serial = 0;
      window.setInterval = callback => { intervals.set(++serial, callback); return serial; };
      window.clearInterval = id => intervals.delete(id);
      window.advance = ms => { now += ms; for (const callback of [...intervals.values()]) callback(); };
      new Function('GogatkiRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', source)({ register: definition => { window.definition = definition; definition.start(); } }, window, GM_getValue, GM_setValue);
      new Function('GogatkiDockRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', dock)({ register: definition => window.__gogatkiTileDock = definition.create() }, window, GM_getValue, GM_setValue);
      window.root = () => GogatkiWindows.root(document.getElementById('gogatki-grupa-plus'));
    }, { ni, saved, source, dock });
    return page;
  }
  async function done(page) { eq(page.errors, [], 'No browser errors'); await page.close(); }
  try {
    for (const ni of [true, false]) {
      const page = await fixture(ni);
      const button = page.locator('[data-gogatki-dock-item="gogatki-grupa-plus"]');
      await button.waitFor();
      eq(await page.locator('[data-key="friends"]').isChecked(), true);
      eq(await page.locator('[data-key="clan"]').isChecked(), true);
      eq(await page.locator('[data-key="allies"]').isChecked(), true);
      await page.evaluate(() => {
        players[2] = { id: 2, nick: 'Friend', relation: '2', party: 0 };
        players[3] = { id: 3, nick: 'Clan', relation: 4 };
        players[4] = { id: 4, nick: 'Ally', relation: 5 };
        advance(0);
      });
      eq(await page.evaluate(() => requests), ['party&a=inv&id=2', 'party&a=inv&id=3', 'party&a=inv&id=4'], 'NI/SI send the verified public invite request');
      await page.evaluate(() => acceptInvited());
      await page.evaluate(() => {
        players[5] = { id: 5, relation: 2 };
        setParty({ 1: { leader: '0', r: '0' }, 9: { leader: '1', r: '1' } }); advance(5000);
      });
      eq(await page.evaluate(() => requests.length), 3, 'Regular group members never invite');
      await page.evaluate(() => { setParty({ 1: { leader: '1', r: '1' } }); advance(0); });
      eq(await page.evaluate(() => requests.at(-1)), 'party&a=inv&id=5', 'Commander role resumes inviting');
      await page.evaluate(() => acceptInvited());
      await button.click({ button: 'right' });
      await page.waitForFunction(() => document.querySelector('[data-gogatki-dock-item="gogatki-grupa-plus"]').dataset.active === 'false');
      eq(await button.evaluate(node => getComputedStyle(node).color), 'rgb(116, 131, 141)', 'Disabled dock icon is dim even when its window is open');
      await page.evaluate(() => { players[6] = { id: 6, relation: 4 }; advance(5000); });
      eq(await page.evaluate(() => requests.length), 4, 'PPM disables invitations');
      await button.click({ button: 'right' });
      eq(await page.evaluate(() => requests.at(-1)), 'party&a=inv&id=6');
      await page.evaluate(() => acceptInvited());
      // The native X must minimize, rather than activating the PPM switch.
      await page.locator('#gogatki-grupa-plus .close').click();
      await page.waitForFunction(() => document.getElementById('gogatki-grupa-plus').dataset.compact === 'true');
      eq(await page.evaluate(() => store['grupa-plus:global:v1'].active), true, 'Closing a window does not turn off automation');
      await page.evaluate(() => { players[7] = { id: 7, relation: 5 }; advance(1500); });
      eq(await page.evaluate(() => requests.at(-1)), 'party&a=inv&id=7', 'Invites continue while docked');
      await page.evaluate(() => acceptInvited());
      await button.click();
      await page.waitForFunction(() => document.getElementById('gogatki-grupa-plus').dataset.compact === 'false');
      await page.locator('[data-key="allies"]').uncheck();
      eq(await page.evaluate(() => store['grupa-plus:global:v1'].allies), false, 'Filters persist globally');
      await page.evaluate(() => {
        players[8] = { id: 8, relation: 5 }; players[10] = { id: 10, relation: 2 };
        fighting = true; advance(5000);
      });
      eq(await page.evaluate(() => requests.length), 6, 'Battle blocks all invitations');
      await page.evaluate(() => { fighting = false; advance(0); });
      eq(await page.evaluate(() => requests.at(-1)), 'party&a=inv&id=10', 'Battle end resumes using current filters');
      if (ni) {
        eq(await page.locator('#gogatki-grupa-plus .header-label-positioner').count(), 1, 'NI uses native window chrome');
        eq(await page.locator('#gogatki-grupa-plus .increase-opacity').count(), 1, 'Native transparency control');
        await page.locator('#gogatki-grupa-plus .increase-opacity').click();
      }
      await page.evaluate(() => {
        definition.start(); // Loading twice must not create another polling loop.
        window.dispatchEvent(new Event('pagehide'));
        players[11] = { id: 11, relation: 2 }; advance(10000);
      });
      eq(await page.evaluate(() => requests.length), 7, 'Cleanup cancels invitations and duplicate starts');
      eq(await page.locator('#gogatki-grupa-plus').count(), 0);
      await done(page);

      const restore = await fixture(ni, { active: false, friends: false, clan: true, allies: false, collapsed: true });
      await restore.evaluate(() => { players[2] = { id: 2, relation: 4 }; advance(10000); });
      eq(await restore.evaluate(() => requests.length), 0, 'Saved disabled state survives a fresh instance');
      const restoredButton = restore.locator('[data-gogatki-dock-item="gogatki-grupa-plus"]');
      await restoredButton.waitFor(); await restoredButton.click();
      eq(await restore.locator('[data-key="friends"]').isChecked(), false, 'Saved filters survive a fresh instance');
      await restoredButton.click({ button: 'right' });
      eq(await restore.evaluate(() => requests), ['party&a=inv&id=2'], 'Restored instance invites when enabled');
      await done(restore);

      const retries = await fixture(ni);
      await retries.evaluate(() => {
        // NI keeps a permanent party manager with undefined/null members when solo.
        if (window.Engine) Engine.party = { getMembers: () => undefined };
        players[2] = { id: 2, relation: 2 };
        advance(0); advance(2999);
      });
      eq(await retries.evaluate(() => requests.length), 1, 'A permanent empty NI manager is not unknown party data');
      await retries.evaluate(() => { advance(1); });
      eq(await retries.evaluate(() => requests.length), 2, 'Visible players are invited again after three seconds');
      await retries.evaluate(() => {
        consumeParty = true;
        window.parseResult = parseGame({ party: { members: { 1: { commander: '0' }, 9: { commander: '1' } } } });
        advance(10000);
      });
      eq(await retries.evaluate(() => requests.length), 2, 'A raw non-commander update immediately blocks retries');
      eq(await retries.evaluate(() => parseResult), 'original parser result', 'Parser return value is preserved');
      eq(await retries.evaluate(() => parserReceiver === (window.Engine?.communication || window)), true, 'Parser receiver is preserved');
      await retries.evaluate(() => { parseGame({ party: {} }); advance(0); });
      eq(await retries.evaluate(() => requests.length), 3, 'Leaving a group resumes invites even if native data is stale or absent');
      assert.doesNotMatch(await retries.locator('.status').textContent(), /Oczekiwanie na dane grupy/); checks++;
      await retries.evaluate(() => {
        parseGame({ party: { members: { 1: { commander: '1' }, 2: { commander: '0' } } } });
        advance(30000);
      });
      eq(await retries.evaluate(() => requests.length), 3, 'Joining the party stops invitations for that player');
      await retries.evaluate(() => {
        parseGame({ party: { members: { 1: { commander: '0' }, 9: { commander: '1' } } } }); advance(10000);
      });
      eq(await retries.evaluate(() => requests.length), 3, 'Losing commander status stops all retries');
      await retries.evaluate(() => {
        // The game can replace its parser; the observer reconnects on the next poll.
        if (window.Engine) Engine.communication.parseJSON = nativeParser; else window.parseInput = nativeParser;
        advance(0); parseGame({ party: {} }); advance(0);
      });
      eq(await retries.evaluate(() => requests.length), 4, 'Leaving still works after the game replaces its parser');
      await retries.evaluate(() => {
        (window.Engine?.hero.d || window.hero).id = 99;
        setParty({ 99: { leader: 0, r: 0 }, 9: { leader: 1, r: 1 } }); advance(10000);
      });
      eq(await retries.evaluate(() => requests.length), 4, 'A cached solo packet cannot authorize a different character');
      await retries.evaluate(() => {
        (window.Engine?.hero.d || window.hero).id = 1;
        setParty({ 1: { leader: 0, r: 0 }, 9: { leader: 1, r: 1 } }); advance(10000);
      });
      eq(await retries.evaluate(() => requests.length), 4, 'Switching back cannot revive cached party permissions');
      await retries.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      eq(await retries.evaluate(() => (window.Engine?.communication.parseJSON || window.parseInput) === nativeParser), true, 'Cleanup restores the current native parser');
      await done(retries);

      const batch = await fixture(ni);
      await batch.evaluate(() => {
        players[2] = { id: 2, relation: 2 }; players[3] = { id: 3, relation: 4 }; players[4] = { id: 4, relation: 5 };
        advance(0);
      });
      eq(await batch.evaluate(() => requests.length), 3, 'Browser sends the entire batch in one poll');
      await batch.evaluate(() => { advance(2999); });
      eq(await batch.evaluate(() => requests.length), 3, 'No early retry within three seconds');
      await batch.evaluate(() => { advance(1); });
      eq(await batch.evaluate(() => requests.length), 6, 'The entire pending batch retries at three seconds');
      await batch.evaluate(() => {
        parseGame({ party: { members: { 1: { commander: 1 }, 2: { commander: 0 } } } });
        advance(3000);
      });
      eq(await batch.evaluate(() => requests.slice(6)), ['party&a=inv&id=3', 'party&a=inv&id=4'], 'Accepted players are excluded from later batches');
      await batch.evaluate(() => {
        window._g = query => {
          requests.push(query);
          parseGame({ party: { members: { 1: { commander: 0 }, 9: { commander: 1 } } } });
        };
        advance(3000);
      });
      eq(await batch.evaluate(() => requests.length), 9, 'Losing command in a response stops the remainder of the batch');
      await done(batch);
    }
    console.log('Grupa+: ' + checks + ' checks passed (leadership, NI/SI, filters, pacing, cooldown, dock, native windows, global persistence and cleanup).');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
