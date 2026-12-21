const marker = Symbol.for('gogatki.grupa-plus.instance');
if (window[marker]) return;
const key = 'grupa-plus:global:v1';
const defaults = { active: true, friends: true, clan: true, allies: true, collapsed: false, right: 18, top: 200 };
const state = { ...defaults };
let saved;
try { saved = GM_getValue(key, {}); } catch {}
for (const name of Object.keys(defaults)) {
  if (typeof saved?.[name] === typeof defaults[name] && (typeof saved[name] !== 'number' || Number.isFinite(saved[name]))) state[name] = saved[name];
}
let host, root, stopped = false, interval;
let partyCache, partyCharacter, parserOwner, parserName, parserWrapper;
const removers = [];
const engine = () => window.Engine?.hero?.d ? window.Engine : null;
const hero = () => engine()?.hero.d || window.hero;
const characterKey = () => location.hostname + ':' + hero()?.id;
function syncPartyCharacter() {
  const character = characterKey();
  if (partyCharacter !== character) { partyCharacter = character; partyCache = undefined; }
  return character;
}
const save = () => { try { GM_setValue(key, { ...state }); } catch {} };
function listen(owner, event, callback, options) {
  owner.addEventListener(event, callback, options);
  removers.push(() => owner.removeEventListener(event, callback, options));
}
function report(text) {
  const node = root?.querySelector('.status');
  if (node && node.textContent !== text) node.textContent = text;
}
function captureParty(packet) {
  if (packet && typeof packet === 'object' && Object.hasOwn(packet, 'party')) {
    partyCache = { character: syncPartyCharacter(), members: groupPacketMembers(packet.party) };
  }
}
function hookPartyUpdates() {
  const current = engine(), owner = current?.communication || window, name = current ? 'parseJSON' : 'parseInput';
  if (owner === parserOwner && name === parserName && owner[name] === parserWrapper) return;
  if (typeof owner[name] !== 'function') return;
  const original = owner[name];
  function wrapped(...args) {
    // Copy before the parser can consume or mutate the packet, publish after it succeeds.
    const hasParty = !stopped && args[0] && Object.hasOwn(args[0], 'party');
    const members = hasParty ? groupPacketMembers(args[0].party) : null;
    const result = Reflect.apply(original, this, args);
    if (hasParty && !stopped) partyCache = { character: syncPartyCharacter(), members };
    return result;
  }
  owner[name] = wrapped;
  parserOwner = owner; parserName = name; parserWrapper = wrapped;
  removers.push(() => { if (owner[name] === wrapped) owner[name] = original; });
}
function snapshot() {
  syncPartyCharacter();
  const current = engine(), own = hero();
  const others = current ? current.others?.check?.() : window.g?.other;
  const ready = !!own?.id && others != null && typeof window._g === 'function';
  let members = null;
  if (ready) {
    if (current) {
      if (!current.party) members = [];
      else if (typeof current.party.getMembers === 'function') {
        // NI keeps the party manager alive after leaving; no members means solo.
        const data = current.party.getMembers();
        members = data == null ? [] : groupMembers(data);
      }
    }
    else members = window.g.party == null ? [] : groupMembers(window.g.party.members || window.g.party);
    if (partyCache?.character === characterKey()) members = partyCache.members;
  }
  const entries = groupEntries(others) || [];
  return {
    ready, members, hero: String(own?.id), character: location.hostname + ':' + own?.id,
    map: String((current?.map?.d || window.map)?.id ?? ''),
    players: entries.map(([id, other]) => { const player = current ? other?.d : other; return player && { ...player, id: player.id ?? id }; }).filter(Boolean),
    inBattle: !!(current?.lock || window.g?.lock)?.check?.('battle'),
    active: state.active && !stopped, friends: state.friends, clan: state.clan, allies: state.allies
  };
}
const controller = createGroupController({ snapshot, report, send(id, player) {
  const character = String(hero()?.id);
  window._g('party&a=inv&id=' + encodeURIComponent(id), packet => {
    if (stopped || character !== String(hero()?.id) || !state.active) return;
    captureParty(packet);
    if (packet?.e === 'error' || packet?.error || packet?.warning || packet?.alert) {
      const detail = packet.error || packet.warning || packet.alert || 'Gra odrzuciła zaproszenie.';
      report(typeof detail === 'string' ? detail : 'Gra odrzuciła zaproszenie.');
    }
  });
  report('Wysłano zaproszenie: ' + (player.nick || id));
} });
function position() {
  if (!host || state.collapsed || window.__gogatkiTileDock?.isDocked(host)) return;
  const box = host.getBoundingClientRect();
  state.right = Math.max(0, Math.min(state.right, Math.max(0, window.innerWidth - box.width)));
  state.top = Math.max(0, Math.min(state.top, Math.max(0, window.innerHeight - Math.min(box.height, window.innerHeight))));
  host.style.right = state.right + 'px'; host.style.top = state.top + 'px';
}
function render() {
  host.dataset.compact = String(state.collapsed); host.dataset.active = String(state.active);
  root.querySelector('.panel').classList.toggle('collapsed', state.collapsed);
  const control = root.querySelector('.gear');
  control.classList.toggle('active', state.active);
  control.setAttribute('aria-expanded', String(!state.collapsed));
  for (const input of root.querySelectorAll('input[data-key]')) input.checked = state[input.dataset.key];
  position();
}
function toggleActive() { state.active = !state.active; render(); save(); poll(); }
function createPanel() {
  host = document.createElement('div'); host.id = 'gogatki-grupa-plus';
  host.style.cssText = 'all:initial;display:block;position:fixed;z-index:2147483000';
  root = host.attachShadow({ mode: 'open' });
  const svg = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6M18 14v6m-3-3h6"/></svg>';
  root.innerHTML = `<style>
    :host{all:initial;color-scheme:dark}*{box-sizing:border-box;text-shadow:none}[hidden]{display:none!important}
    .panel{width:242px;max-width:100vw;background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif}
    header{display:flex;align-items:center;justify-content:space-between;height:28px;background:#252b31;cursor:move;touch-action:none;user-select:none}
    strong{padding-left:8px;color:#12c9bd;flex:1}.gear,.close{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;padding:3px;background:#252b31;color:#74838d;cursor:pointer}.close{font:20px Arial,sans-serif}.gear.active{color:#12c9bd}.gear svg{pointer-events:none}
    main{display:grid;gap:8px;padding:8px;max-height:calc(100vh - 32px);overflow:auto}label{display:flex;align-items:center;gap:7px}.options{display:grid;gap:7px;border-top:1px solid #668298;padding-top:8px}
    p{margin:0}.description,.status{font-size:11px;color:#b1c0cb;overflow-wrap:anywhere}input[type=checkbox]{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;border:1px solid #668298;border-radius:3px;margin:0;padding:0;background:#171b20}
    input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
    :host([data-compact="true"]){display:none!important}
  </style><section class="panel" aria-label="Grupa+"><header><strong>Grupa+</strong><button class="gear" type="button" title="LPM: zwiń do docka · PPM: włącz/wyłącz" aria-label="Zwiń Grupa+ do docka">${svg}</button><button type="button" class="close" aria-label="Zamknij" title="Zwiń do docka">×</button></header><main>
    <label><input type="checkbox" data-key="active">Włączony</label>
    <p class="description">Zaprasza widoczne osoby, gdy jesteś dowódcą lub nie masz grupy.</p>
    <div class="options"><label><input type="checkbox" data-key="friends">Przyjaciele</label><label><input type="checkbox" data-key="clan">Klanowicze</label><label><input type="checkbox" data-key="allies">Sojusznicy klanu</label></div>
    <p class="status" role="status"></p></main></section>`;
  document.body.append(host);
  for (const input of root.querySelectorAll('input[data-key]')) listen(input, 'change', () => {
    state[input.dataset.key] = input.checked; render(); save(); poll();
  });
  const control = root.querySelector('.gear'), header = root.querySelector('header');
  listen(control, 'click', () => { state.collapsed = !state.collapsed; render(); save(); });
  listen(root.querySelector('.close'), 'click', () => { state.collapsed = true; render(); save(); });
  listen(control, 'contextmenu', event => { event.preventDefault(); event.stopPropagation(); toggleActive(); });
  listen(host, 'gogatki:toggle-active', toggleActive);
  let drag;
  listen(header, 'pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button,input,[role=button]')) return;
    drag = { x: event.clientX, y: event.clientY, right: state.right, top: state.top };
    header.setPointerCapture(event.pointerId); event.preventDefault();
  });
  listen(header, 'pointermove', event => {
    if (!drag) return;
    state.right = drag.right + drag.x - event.clientX; state.top = drag.top + event.clientY - drag.y; position();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(header, event, () => { if (drag) { drag = null; save(); } });
  listen(window, 'resize', () => { position(); save(); }); render();
}
function poll() {
  if (stopped) return;
  try {
    hookPartyUpdates();
    if (!host && document.body && hero()?.id) createPanel();
    if (host) controller.tick();
  } catch (error) { report('Oczekiwanie na dane gry…'); console.error('[Grupa+]', error); }
}
function cleanup() {
  if (stopped) return;
  stopped = true; clearInterval(interval);
  for (const remove of removers.reverse()) remove();
  host?.remove(); delete window[marker];
}
window[marker] = { cleanup };
listen(window, 'pagehide', cleanup, { once: true });
interval = setInterval(poll, 750); poll();
