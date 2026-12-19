// Stos+ 1.2.1 — torby i depozyt; bag merging adapted from Dark-Sad itemMerge.
GogatkiRuntime.register({
    id:'stos-plus',name:'Stos+',
    description:'Łączenie stosów w torbach i depozycie, duplikaty oraz porządkowanie depozytu.',
    start(){
// Shared depot controller; embedded in Stos+ and retained by the legacy loader.
'use strict';
function startDepoPlus({mount=null,onStatus=()=>{},onOpen=()=>{},onBusy=()=>{}}={}) {
    const w = unsafeWindow, doc = w.document, KEY = 'depo-plus:global:v1';
    if (w.top !== w.self) return;
    if (w.__gogatkiDepoPlus) {
      if (mount && !w.__gogatkiDepoPlus.integrated) w.__gogatkiDepoPlus.destroy();
      else return w.__gogatkiDepoPlus;
    }
    let saved;
    try { saved = GM_getValue(KEY, {}); } catch { saved = {}; }
    const state = { right: 20, top: 180, collapsed: true, exact: false, onlyMergeable: false, sortBy: 'type', autoMerge: false, moveDelay: 150 };
    for (const key of ['right', 'top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
    for (const key of ['collapsed', 'exact', 'onlyMergeable']) if (typeof saved?.[key] === 'boolean') state[key] = saved[key];
    if (['type', 'name', 'level', 'rarity'].includes(saved?.sortBy)) state.sortBy = saved.sortBy;
    if (typeof saved?.autoMerge === 'boolean') state.autoMerge = saved.autoMerge;
    if (Number.isSafeInteger(saved?.moveDelay) && saved.moveDelay >= 0 && saved.moveDelay <= 2000) state.moveDelay = saved.moveDelay;
    const cache = new Map(), hooks = [], knownRanges = new Map(), autoQueue = new Set();
    let autoTimer = null, menuHook = null, selectedMove = null, lastContext = null;
    let rangeOwner = null, organizerSignature = '';
    let disposed = false, profile = null, engine = null, scanned = false, timer = null, refreshTimer = null, signature = '';
    let batch = null, transfer = null;
    const identity = () => w.location.hostname + ':' + (w.Engine?.hero?.d?.id || w.hero?.id || '');
    const nameKey = value => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');
    const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M3 11h8M3 11v9h9M8 4v7M14 4v5"/><circle cx="16" cy="15" r="4"/><path d="m19 18 3 3"/></svg>';
    const host = doc.createElement('div'); host.id = 'gogatki-depo-plus';
    host.style.cssText = 'position:fixed;z-index:2147483000';
    if (mount) host.dataset.integrated = 'true';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host{all:initial;font:12px/1.4 Arial,sans-serif;color:#c7d0d9;color-scheme:dark}*{box-sizing:border-box;font:inherit;text-shadow:none}[hidden]{display:none!important}
      .panel{width:242px;max-width:calc(100vw - 8px);background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
      header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 8px;color:#12c9bd;font-weight:bold}
      button{color:#c7d0d9;background:#38566c;border:1px solid #6d879a;border-radius:3px;padding:5px;cursor:pointer}button:disabled{opacity:.5;cursor:default}
      .gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd}svg{display:block;width:18px;height:18px;pointer-events:none}
      main{padding:8px;max-height:calc(100vh - 60px);overflow:auto}label{display:flex;align-items:center;gap:6px;margin:7px 0}.search{display:block}.search input{display:block;width:100%;margin-top:4px;padding:5px;background:#252b31;border:1px solid #668298;border-radius:3px;color:#c7d0d9}
      input[type=checkbox]{appearance:none;display:grid;place-content:center;width:14px;height:14px;flex:none;margin:0;padding:0;background:#252b31;border:1px solid #668298;border-radius:3px}
      input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
      .organizer summary{color:#12c9bd}.organizer label{display:grid;gap:4px}.organizer select,.organizer input{min-width:0;width:100%;padding:4px;border:1px solid #668298;border-radius:3px;background:#252b31;color:#c7d0d9}.organizer .auto-merge-label{display:flex}.organizer input[type=checkbox]{width:14px;padding:0}.destination{display:grid;grid-template-columns:1fr 1fr;gap:6px}.organizer button{width:100%;margin:3px 0}.organizer-info{color:#12c9bd}.organizer-info[data-warning=true]{color:#ffdc75}
      .actions{display:flex;gap:5px}.scan{flex:1}.take{margin:5px 0}.operation{color:#12c9bd}p{margin:6px 0;color:#b1c0cb;font-size:11px;overflow-wrap:anywhere}.results{max-height:330px;overflow:auto}.results:empty{display:none}
      details{border-top:1px solid #66829855;padding:5px 0}summary{cursor:pointer;display:flex;align-items:center;gap:7px;list-style:none}summary::marker{content:''}.item-icon{width:32px;height:32px;flex:none;display:grid;place-items:center;color:#12c9bd}.item-icon img{width:32px;height:32px;object-fit:contain}.item-info{flex:1;min-width:0;overflow-wrap:anywhere}.item-name,.merge-note{display:block}.merge-note{font-size:11px;color:#b1c0cb}.merge-note[data-mergeable=true]{color:#12c9bd}.count{color:#12c9bd;white-space:nowrap}ul{padding:0 0 0 20px;margin:5px 0;color:#b1c0cb;font-size:11px}li{margin:4px 0}
      main,.results{scrollbar-width:thin;scrollbar-color:#668298 #171b20}::-webkit-scrollbar{width:7px}::-webkit-scrollbar-track{background:#171b20}::-webkit-scrollbar-thumb{background:#668298;border:2px solid #171b20;border-radius:4px}
      :host([data-integrated]){position:static!important;display:block;width:100%;min-width:0}:host([data-integrated]) .depot-panel{width:100%;max-width:100%;border:0;background:#171b20;color:#c7d0d9}:host([data-integrated]) .depot-panel>header{display:none}:host([data-integrated]) main{padding:0;max-height:none;overflow:visible}
      .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
    </style><section class="panel"><header><strong>Depo+</strong><button class="gear" type="button" title="LPM: rozwiń · PPM: zwiń" aria-label="Depo+ — rozwiń lub zwiń">${icon}</button></header>
      <main><div class="actions"><button class="scan" type="button">Szukaj duplikatów</button><button class="stop" type="button" hidden>Stop</button></div><p class="operation" role="status" hidden></p><details class="organizer"><summary>Porządkowanie depozytu</summary><p class="organizer-info" role="status"></p><label>Sortuj według<select class="sort-by"><option value="type">Rodzaj i nazwa</option><option value="name">Nazwa</option><option value="level">Poziom — malejąco</option><option value="rarity">Jakość — od najlepszej</option></select></label><button class="sort-tab" type="button">Sortuj otwartą zakładkę</button><button class="merge-depot" type="button">Połącz stosy w zakładce</button><label class="auto-merge-label"><input class="auto-merge" type="checkbox">Łącz po włożeniu do depozytu</label><p>Łączenie wymaga dwóch wolnych miejsc w torbie. Wykluczenia ustawisz w zakładce Torba.</p><label>Przerwa między ruchami (ms)<input class="move-delay" type="number" min="0" max="2000" step="1" value="150"></label><label>Przedmiot do przeniesienia<select class="move-item" aria-label="Przedmiot do przeniesienia"></select></label><p>Cel: aktualnie otwarta zakładka.</p><div class="destination"><label>Kolumna<input class="move-column" type="number" min="1" step="1" value="1"></label><label>Wiersz<input class="move-row" type="number" min="1" step="1" value="1"></label></div><button class="move-item-button" type="button">Przenieś / zamień</button><p>Zajęte pole: zamiana miejsc. Zamiana i sortowanie cykli wymagają jednego wolnego pola w depozycie. Otwórz inną zakładkę, aby udostępnić jej wolne pola.</p></details><label class="search">Szukaj nazwy<input type="search" maxlength="120" placeholder="Nazwa przedmiotu"></label><label><input class="exact" type="checkbox"> Tylko identyczne właściwości</label><label><input class="mergeable" type="checkbox"> Tylko do połączenia</label><p class="status" role="status">Otwórz depozyt i wyszukaj duplikaty.</p><p class="scope">PPM na grupie wyjmuje jej przedmioty do torby. Wyniki obejmują dane wczytane przez grę; brakującą zakładkę otwórz i ponów wyszukiwanie.</p><div class="results"></div></main></section>`;
    if (mount) { const panel = root.querySelector('.panel'); panel.classList.replace('panel', 'depot-panel'); }
    const status = root.querySelector('.status'), results = root.querySelector('.results'), scanButton = root.querySelector('.scan');
    const exact = root.querySelector('.exact'), search = root.querySelector('input[type=search]'); exact.checked = state.exact;
    const mergeable = root.querySelector('.mergeable'); mergeable.checked = state.onlyMergeable;
    const operation = root.querySelector('.operation'), stopButton = root.querySelector('.stop');
    const organizer = root.querySelector('.organizer'), organizerInfo = root.querySelector('.organizer-info');
    const sortBy = root.querySelector('.sort-by'), sortButton = root.querySelector('.sort-tab'), moveButton = root.querySelector('.move-item-button');
    const moveItem = root.querySelector('.move-item'), moveColumn = root.querySelector('.move-column'), moveRow = root.querySelector('.move-row');
    sortBy.value = state.sortBy;
    const autoMerge = root.querySelector('.auto-merge'), moveDelay = root.querySelector('.move-delay'), mergeDepotButton = root.querySelector('.merge-depot');
    autoMerge.checked = state.autoMerge; moveDelay.value = String(state.moveDelay);
    function save() { try { GM_setValue(KEY, { ...state }); } catch { status.textContent = 'Nie udało się zapisać ustawień.'; } }
    function statsOf(item) {
      if (typeof item.stat !== 'string') return { ...(item._cachedStats || {}) };
      const stats = {};
      for (const part of item.stat.split(';')) { if (!part) continue; const i = part.indexOf('='); stats[i < 0 ? part : part.slice(0, i)] = i < 0 ? true : part.slice(i + 1); }
      return stats;
    }
    function data(raw, id) {
      if (!raw || typeof raw !== 'object') return null;
      const d = raw.d || raw;
      const value = { ...raw, ...d, id: Number(d.id ?? raw.id ?? id), name: d.name ?? raw.name, icon: d.icon ?? raw.icon };
      return Number.isSafeInteger(value.id) && value.id > 0 ? value : null;
    }
    function readItem(raw, id) {
      const partial = data(raw, id); if (!partial) return null;
      let native = null;
      try { native = data(w.Engine?.items?.getItemById?.(partial.id) || w.g?.item?.[partial.id], partial.id); } catch {}
      return { ...partial, ...native, id: partial.id };
    }
    function collection(raw, location = 'd') {
      if (!raw || typeof raw !== 'object') return null;
      const entries = raw instanceof w.Map ? [...raw.entries()] : Object.entries(raw);
      return entries.map(([id, value]) => readItem(value, id)).filter(item => item && !item.del && item.loc === location);
    }
    function depotItems() {
      try { const list = collection(w.Engine?.items?.fetchLocationItems?.('d')); if (list) return list; } catch {}
      try { const list = collection(w.Engine?.items?.test?.()?.items); if (list) return list; } catch {}
      const si = collection(w.g?.item); if (si) return si;
      return [...cache.values()].map(item => readItem(item, item.id)).filter(item => item?.loc === 'd' && !item.del);
    }
    function depotOpen() {
      if ([...doc.querySelectorAll('.depo-clan,.clan_depo')].some(node => node.getClientRects().length && w.getComputedStyle(node).visibility !== 'hidden')) return false;
      if (!w.Engine && w.g?.depo?.vis) return true;
      return [...doc.querySelectorAll('.depo:not(.depo-clan),.depo-window,.depo-wnd,.window-depo,#depo')].some(node => {
        if (node.closest('.depo-clan,.clan_depo')) return false;
        const style = w.getComputedStyle(node); return node.getClientRects().length > 0 && style.visibility !== 'hidden' && style.display !== 'none';
      });
    }
    function syncIdentity() {
      const next = identity();
      if (profile !== next || engine !== w.Engine) { stopBatch('Zmieniono postać lub silnik gry. Operacja zatrzymana.'); cache.clear(); knownRanges.clear(); autoQueue.clear(); selectedMove = null; rangeOwner = null; organizerSignature = ''; moveItem.replaceChildren(); results.replaceChildren(); scanned = false; signature = ''; profile = next; engine = w.Engine; status.textContent = 'Otwórz depozyt i wyszukaj duplikaty.'; }
    }
    function schedule() {
      if (disposed || !scanned || refreshTimer !== null) return;
      refreshTimer = w.setTimeout(() => { refreshTimer = null; refresh(); }, 150);
    }
    function attachParser() {
      const owner = w.Engine?.communication || (!w.Engine ? w : null), key = w.Engine ? 'parseJSON' : 'parseInput';
      if (!owner || typeof owner[key] !== 'function' || hooks.some(hook => hook.owner === owner)) return;
      const original = owner[key];
      function wrapper(...args) {
        if (disposed || owner !== (w.Engine?.communication || w)) return Reflect.apply(original, this, args);
        let packet = args[0];
        if (typeof packet === 'string') { try { packet = JSON.parse(packet); } catch { packet = null; } }
        let updates = null;
        const reply = packet && typeof packet === 'object' ? { t: packet.t, e: packet.e, w: packet.w, error: packet.error, alert: packet.alert, warning: packet.warning, ask: packet.ask } : null;
        try { if (packet?.item && typeof packet.item === 'object') updates = Object.entries(packet.item).map(([id, item]) => [id, item && { ...item }]); } catch {}
        // A depot-opening packet can contain thousands of previously unknown IDs.
        // Snapshot the bag once, only for automatic g -> d transition detection.
        // Looking up the entire bag separately for every unknown ID is quadratic.
        const priorProfile = identity(), priorEngine = w.Engine;
        const previous = updates?.length && state.autoMerge && priorEngine && !batch && priorProfile === profile && priorEngine === engine
          ? new Map((bagItems(true) || []).map(item => [item.id, item])) : null;
        let result;
        try { result = Reflect.apply(original, this, args); }
        catch (error) { transfer?.reject(Error('Błąd odczytu odpowiedzi gry. Sprawdź ostatnią operację.')); throw error; }
        if (!disposed) try {
          syncIdentity();
          for (const [id, patch] of updates || []) {
            if (!patch || typeof patch !== 'object') continue;
            const numeric = Number(patch.id ?? id); if (!Number.isSafeInteger(numeric) || numeric <= 0) continue;
            if (patch.del || (patch.loc && !['d', 'g'].includes(patch.loc))) cache.delete(numeric);
            else {
              const next = { ...cache.get(numeric), ...readItem(patch, numeric), ...patch, id: numeric };
              if (next.loc === 'd' || next.loc === 'g') cache.set(numeric, next);
            }
          }
          if (updates || packet?.depo !== undefined) schedule();
          observeTransfer(reply, updates);
          if (priorProfile === profile && priorEngine === engine) queueDepositMerges(previous, updates);
        } catch (error) { console.warn('[Depo+] Dane:', error); }
        return result;
      }
      owner[key] = wrapper; hooks.push({ owner, key, original, wrapper });
    }
    function exclusions() {
      let saved;
      try { saved = GM_getValue('stos-plus:global:v1', null); } catch {}
      let text = typeof saved?.excludedNames === 'string' ? saved.excludedNames : 'Zwój Czerwonego Smoka\nZwój zbiega';
      // Mirror Stos+ 1.1.1's one-time addition even when that addon is disabled.
      if (typeof saved?.excludedNames === 'string' && saved.exclusionDefaultsVersion !== 1) text += '\nZwój zbiega';
      return [...new Set(text.split(/\r?\n/).map(nameKey).filter(Boolean))].sort();
    }
    function groups(items, excluded, inventory = bagItems() || []) {
      const map = new Map();
      for (const item of [...items, ...inventory]) {
        const name = nameKey(item.name); if (!name) continue;
        const stats = statsOf(item), base = name + '|' + (item.cl ?? '');
        const properties = Object.keys(stats).filter(key => key !== 'amount' && key !== 'ammo').sort().map(key => key + '=' + String(stats[key])).join(';');
        const key = base + (state.exact ? '|' + (item.tpl ?? '') + '|' + properties : '');
        const rawAmount = Number(stats.amount ?? stats.ammo ?? 1), amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 1;
        const field = stats.amount !== undefined ? 'amount' : stats.ammo !== undefined ? 'ammo' : '';
        const capacity = Number(stats.capacity), knownCapacity = Number.isFinite(capacity) && capacity > 0;
        const stack = !!field && Number.isFinite(rawAmount) && rawAmount > 0 && (!knownCapacity || capacity > 1);
        const full = stack && knownCapacity && amount >= capacity, blocked = excluded.has(name);
        const rest = typeof item.stat === 'string' ? item.stat.split(';').filter(part => part && !/^(amount|ammo)=/.test(part)).sort().join(';') : properties;
        const compatibleKey = `${item.tpl ?? item.name}|${field}|${rest}`;
        const valid = value => value !== null && value !== undefined && value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0;
        const x = valid(item.x) ? Number(item.x) : null, y = valid(item.y) ? Number(item.y) : null;
        // The game's global depot x uses 14 columns per tab (also used by Maddonz's Depo adapter).
        const position = { id: item.id, amount, tab: x === null ? null : Math.floor(x / 14) + 1, x: x === null ? null : x % 14 + 1, y: y === null ? null : y + 1,
          upgrade: Number(stats.enhancement_upgrade_lvl) || 0, bound: !!(stats.soulbound || stats.permbound || stats.binds || stats.bind),
          stack, capacity: knownCapacity ? capacity : null, full, blocked, compatibleKey, canMerge: false };
        if (!map.has(key)) map.set(key, { key, name: String(item.name), icon: item.icon, positions: [], bagPositions: [], total: 0, bagTotal: 0 });
        const group = map.get(key);
        if (item.loc === 'd') { group.positions.push(position); group.total += amount; }
        else if (position.stack) { group.bagPositions.push(position); group.bagTotal += amount; }
      }
      const duplicates = [...map.values()].filter(group => group.positions.length > 0);
      for (const group of duplicates) {
        const compatible = new Map();
        for (const position of [...group.positions, ...group.bagPositions]) {
          if (!position.stack || position.capacity === null || position.full || position.blocked) continue;
          if (!compatible.has(position.compatibleKey)) compatible.set(position.compatibleKey, []);
          compatible.get(position.compatibleKey).push(position);
        }
        // A bag-only pair must never create a depot withdrawal candidate.
        const depotIds = new Set(group.positions.map(position => position.id));
        for (const positions of compatible.values()) if (positions.length > 1 && positions.some(position => depotIds.has(position.id))) for (const position of positions) position.canMerge = true;
        group.mergeableCount = group.positions.filter(position => position.canMerge).length;
        group.bagMergeableCount = group.bagPositions.filter(position => position.canMerge).length;
        group.bagFullCount = group.bagPositions.filter(position => position.full).length;
        group.fullCount = group.positions.filter(position => position.full).length;
        group.blocked = group.positions.every(position => position.blocked);
        group.noStacks = group.positions.every(position => !position.stack);
        group.unknownCapacity = group.positions.some(position => position.stack && position.capacity === null);
      }
      return duplicates.filter(group => group.positions.length > 1 || group.mergeableCount > 0).sort((a, b) => b.positions.length - a.positions.length || a.name.localeCompare(b.name, 'pl'));
    }
    function groupKey(item, exactMode) {
      const stats = statsOf(item);
      const properties = Object.keys(stats).filter(key => key !== 'amount' && key !== 'ammo').sort().map(key => key + '=' + String(stats[key])).join(';');
      return nameKey(item.name) + '|' + (item.cl ?? '') + (exactMode ? '|' + (item.tpl ?? '') + '|' + properties : '');
    }
    function itemAmount(item) { const stats = statsOf(item), amount = Number(stats.amount ?? stats.ammo ?? 1); return Number.isFinite(amount) && amount > 0 ? amount : 1; }
    function stackKey(item) {
      const stats = statsOf(item), field = stats.amount !== undefined ? 'amount' : stats.ammo !== undefined ? 'ammo' : '';
      const rest = typeof item.stat === 'string' ? item.stat.split(';').filter(part => part && !/^(amount|ammo)=/.test(part)).sort().join(';') : Object.keys(stats).filter(key => key !== 'amount' && key !== 'ammo').sort().map(key => key + '=' + String(stats[key])).join(';');
      return `${item.tpl ?? item.name}|${field}|${rest}`;
    }
    function bagItems(requireComplete = false) {
      let items = null;
      try { items = collection(w.Engine?.items?.fetchLocationItems?.('g'), 'g'); } catch {}
      if (!items) try { items = collection(w.Engine?.items?.test?.()?.items, 'g'); } catch {}
      if (!items) items = collection(w.g?.item, 'g');
      if (!items && requireComplete) return null;
      if (!items) items = [...cache.values()].map(item => readItem(item, item.id)).filter(item => item?.loc === 'g' && !item.del);
      const coordinate = value => value !== null && value !== undefined && value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0;
      return items.filter(item => !Number(item.st || 0) && coordinate(item.x) && coordinate(item.y));
    }
    function bagTotal(item) {
      const items = bagItems(true);
      return items ? items.filter(candidate => stackKey(candidate) === stackKey(item)).reduce((sum, candidate) => sum + itemAmount(candidate), 0) : null;
    }
    function sayOperation(message) { onStatus(message); operation.textContent = message; operation.hidden = !message; }
    function transferControls() {
      onBusy();
      scanButton.disabled = !!batch || !depotOpen(); search.disabled = exact.disabled = mergeable.disabled = !!batch;
      stopButton.hidden = !batch;
      updateOrganizer();
      for (const button of root.querySelectorAll('.take')) button.disabled = !!batch;
    }
    function stopBatch(message) {
      autoQueue.clear(); w.clearTimeout(autoTimer); autoTimer = null;
      if (!batch || batch.cancelled) return;
      batch.cancelled = true;
      if (transfer) transfer.reject(Error(message));
      if (batch.delayEnd) batch.delayEnd();
      sayOperation(message);
    }
    function assertBatch(run) {
      if (disposed || batch !== run || run.cancelled) throw Error('Operacja zatrzymana.');
      if (identity() !== run.profile || w.Engine !== run.engine) throw Error('Zmieniono postać lub silnik gry.');
      if (!depotOpen()) throw Error('Depozyt został zamknięty.');
      if ((w.Engine?.lock || w.g?.lock)?.check?.('battle')) throw Error('Rozpoczęła się walka.');
      if (typeof w._g !== 'function') throw Error('Gra nie udostępnia wyjmowania przedmiotów.');
    }
    function errorText(value) {
      if (typeof value === 'string') return value.replace(/<[^>]*>/g, '').slice(0, 300);
      return value && typeof value === 'object' ? errorText(value.message || value.text || value.msg) : '';
    }
    function observeTransfer(reply, updates) {
      const entry = transfer; if (!entry || !reply) return;
      const detail = errorText(reply.error || reply.alert || reply.warning || reply.w);
      if (reply.t === 'reload' || reply.e === 'error' || reply.error || reply.alert || reply.warning || reply.ask || reply.w === 'error' || /(?:brak|nie ma|nie masz|za mało).*(?:miejsc|woln)|torb.*pełn/i.test(detail)) {
        entry.reject(Error(detail || 'Gra zatrzymała operację lub wymaga odpowiedzi.')); return;
      }
      if (entry.kind === 'merge') { entry.check(updates); return; }
      const patch = updates?.find(([id, value]) => Number(value?.id ?? id) === entry.item.id)?.[1];
      if (!patch) return;
      const current = readItem(patch, entry.item.id);
      if (entry.kind === 'move') {
        if (!patch.del && (patch.x !== undefined || patch.y !== undefined) && current?.loc === 'd' && Number(current.x) === entry.to.x && Number(current.y) === entry.to.y) entry.resolve();
        return;
      }
      if (patch.loc === 'g' || !patch.del && current?.loc === 'g') { entry.resolve(); return; }
      // Some responses merge the withdrawn stack directly into an existing bag stack.
      // Require both deletion of the requested depot ID and the matching quantity gain.
      if (patch.del && entry.beforeBag !== null && bagTotal(entry.item) >= entry.beforeBag + itemAmount(entry.item)) entry.resolve();
    }
    function withdraw(item, run) {
      assertBatch(run);
      return new Promise((resolve, reject) => {
        const entry = { item, beforeBag: bagTotal(item), timer: null,
          resolve() { if (transfer !== entry) return; w.clearTimeout(entry.timer); transfer = null; resolve(); },
          reject(error) { if (transfer !== entry) return; w.clearTimeout(entry.timer); transfer = null; reject(error); } };
        transfer = entry;
        entry.timer = w.setTimeout(() => entry.reject(Error('Brak potwierdzenia wyjęcia. Sprawdź przedmiot w torbie; żądanie nie będzie ponawiane.')), 10000);
        try { w._g('depo&get=' + item.id); } catch (error) { entry.reject(error); }
      });
    }
    function pauseBatch(run) {
      return new Promise(resolve => {
        const timer = w.setTimeout(finish, state.moveDelay);
        function finish() { w.clearTimeout(timer); run.delayEnd = null; resolve(); }
        run.delayEnd = finish;
      });
    }
    // Native NI geometry and `depo&move=id&x=x&y=y` are also used by
    // gswist0/margoaddons/Lepsze depo.user.js (606766f). No guessed grid or bag swaps.
    const cellKey = ({ x, y }) => x + ':' + y;
    function coordinate(value) { return value !== null && value !== undefined && value !== '' && Number.isSafeInteger(Number(value)) && Number(value) >= 0; }
    function nativeRange(depot, visible) {
      const raw = depot.getDepoOpenTabs().getSlotsDataToFindFirstFreeSlot(visible);
      if (!raw || !['xStart', 'xEnd', 'yStart', 'yEnd'].every(key => coordinate(raw[key]))) throw Error('Nie udało się odczytać wymiarów zakładki.');
      const range = Object.fromEntries(['xStart', 'xEnd', 'yStart', 'yEnd'].map(key => [key, Number(raw[key])]));
      const width = range.xEnd - range.xStart, height = range.yEnd - range.yStart;
      if (width <= 0 || height <= 0 || width * height > 2000) throw Error('Nieprawidłowe wymiary zakładki.');
      return { ...range, key: JSON.stringify(range), visible };
    }
    function currentRange() {
      if (!w.Engine) throw Error('Porządkowanie depozytu działa na NI.');
      if (!depotOpen()) throw Error('Otwórz prywatny depozyt.');
      const depot = w.Engine.depo;
      if (typeof depot?.getDepoItemTable !== 'function' || typeof depot?.getVisible !== 'function' || typeof depot?.getDepoOpenTabs !== 'function') throw Error('Gra nie udostępniła jeszcze danych zakładki.');
      if (rangeOwner !== depot) { knownRanges.clear(); rangeOwner = depot; }
      const range = nativeRange(depot, depot.getVisible());
      const label = doc.querySelector('.depo .card.active .number')?.textContent?.trim();
      const width = range.xEnd - range.xStart;
      range.label = label || (range.yStart === 0 && range.xStart % width === 0 ? String(range.xStart / width + 1) : 'x:' + range.xStart + ',y:' + range.yStart);
      knownRanges.set(range.key, range);
      return range;
    }
    function cells(range) {
      const out = [];
      for (let y = range.yStart; y < range.yEnd; y++) for (let x = range.xStart; x < range.xEnd; x++) out.push({ x, y });
      return out;
    }
    function inRange(item, range) { return Number(item.x) >= range.xStart && Number(item.x) < range.xEnd && Number(item.y) >= range.yStart && Number(item.y) < range.yEnd; }
    function usableRanges(active) {
      const ranges = [active];
      for (const range of knownRanges.values()) {
        if (range.key === active.key) continue;
        try { const fresh = nativeRange(w.Engine.depo, range.visible); if (fresh.key === range.key) ranges.push(fresh); } catch {}
      }
      return ranges;
    }
    function depotLayout(ranges) {
      const items = depotItems(), occupied = new Map();
      for (const item of items) {
        if (!coordinate(item.x) || !coordinate(item.y)) throw Error('Nieprawidłowe pozycje przedmiotów. Otwórz ponownie depozyt.');
        const key = cellKey(item);
        if (occupied.has(key)) throw Error('Kilka przedmiotów zajmuje jedno pole. Uporządkuj je ręcznie.');
        occupied.set(key, item.id);
      }
      const table = w.Engine.depo.getDepoItemTable();
      if (!table || typeof table !== 'object') throw Error('Niepełne dane depozytu. Otwórz zakładkę ponownie.');
      const checkCell = point => {
        const raw = table[point.x]?.[point.y];
        const ids = raw instanceof w.Map ? [...raw.keys()] : Object.keys(raw || {});
        const expected = occupied.get(cellKey(point));
        if (ids.length !== (expected ? 1 : 0) || expected && Number(ids[0]) !== expected) throw Error('Niepełne lub zmienione dane depozytu. Otwórz zakładkę ponownie.');
      };
      // Check every loaded item, including a source selected from another tab.
      for (const item of items) checkCell(item);
      for (const range of ranges) for (const point of cells(range)) checkCell(point);
      return items.map(item => ({ ...item, ...(item._cachedStats ? { _cachedStats: { ...item._cachedStats } } : {}), x: Number(item.x), y: Number(item.y) }));
    }
    function layoutStamp(items) {
      return JSON.stringify(items.map(item => [item.id, item.loc, Number(item.x), Number(item.y), item.name, item.tpl, item.cl, item.own, item.owner,
        Object.entries(statsOf(item)).sort(([a], [b]) => a.localeCompare(b))]).sort((a, b) => a[0] - b[0]));
    }
    function planLayout(items, destinations, ranges) {
      const positions = new Map(items.map(item => [item.id, { x: item.x, y: item.y }]));
      const occupied = new Map(items.map(item => [cellKey(item), item.id]));
      const targets = new Set([...destinations.values()].map(cellKey)), steps = [];
      if (targets.size !== destinations.size) throw Error('Powtórzone pola docelowe.');
      function add(id, to) {
        const from = positions.get(id);
        if (!from || occupied.has(cellKey(to))) throw Error('Pole docelowe nie jest wolne.');
        steps.push({ id, from: { ...from }, to: { ...to } });
        occupied.delete(cellKey(from)); occupied.set(cellKey(to), id); positions.set(id, { ...to });
      }
      for (let count = 0; count <= destinations.size * 3 + 1; count++) {
        const pending = [...destinations].filter(([id, to]) => cellKey(positions.get(id) || {}) !== cellKey(to));
        if (!pending.length) return steps;
        const ready = pending.find(([, to]) => !occupied.has(cellKey(to)));
        if (ready) { add(...ready); continue; }
        const buffer = ranges.flatMap(cells).find(point => !occupied.has(cellKey(point)) && !targets.has(cellKey(point)));
        if (!buffer) throw Error('Potrzebne jest jedno wolne pole w depozycie. Otwórz zakładkę z wolnym miejscem i spróbuj ponownie.');
        add(pending[0][0], buffer);
      }
      throw Error('Nie udało się zaplanować porządkowania.');
    }
    function sortedItems(items) {
      const compare = new Intl.Collator('pl', { numeric: true, sensitivity: 'base' }).compare;
      const rarity = { legendary: 5, upgraded: 4, heroic: 3, unique: 2, common: 1 };
      const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
      return [...items].sort((a, b) => {
        const sa = statsOf(a), sb = statsOf(b);
        const primary = state.sortBy === 'type' ? num(a.cl) - num(b.cl) : state.sortBy === 'level' ? num(sb.lvl) - num(sa.lvl) : state.sortBy === 'rarity' ? (rarity[sb.rarity] || 0) - (rarity[sa.rarity] || 0) : 0;
        return primary || compare(a.name || '', b.name || '') || num(sb.lvl) - num(sa.lvl) || a.y - b.y || a.x - b.x || a.id - b.id;
      });
    }
    function updateOrganizer() {
      let range = null, items = [], problem = '';
      try { range = currentRange(); }
      catch (error) { problem = error.message; }
      for (const input of organizer.querySelectorAll('input,select')) input.disabled = !!batch || !!problem;
      // Remember visited tab geometry, but build the item selector only on demand.
      // A collapsed addon, the bag tab and closed details need no depot snapshot.
      if (!organizer.open || !organizer.getClientRects().length) {
        mergeDepotButton.disabled = sortButton.disabled = moveButton.disabled = true;
        return;
      }
      if (!problem) items = depotItems().filter(item => coordinate(item.x) && coordinate(item.y));
      organizerInfo.textContent = problem || `Zakładka ${range.label}: ${range.xEnd - range.xStart} × ${range.yEnd - range.yStart}. Przedmiotów: ${items.filter(item => inRange(item, range)).length}.`;
      organizerInfo.dataset.warning = String(!!problem);
      const selected = moveItem.value, next = JSON.stringify([profile, range?.key, [...knownRanges.keys()], items.map(item => [item.id, item.name, item.x, item.y])]);
      if (next !== organizerSignature) {
        organizerSignature = next; moveItem.replaceChildren();
        const list = [...items].sort((a, b) => a.x - b.x || a.y - b.y || a.id - b.id);
        for (const item of list) {
          const option = doc.createElement('option'); option.value = String(item.id);
          const known = [...knownRanges.values()].find(r => inRange(item, r));
          option.textContent = `${item.name || '#' + item.id} · ${known ? `zakł. ${known.label} · pole ${item.x - known.xStart + 1},${item.y - known.yStart + 1}` : `x:${item.x},y:${item.y}`}${range && inRange(item, range) ? ' · tutaj' : ' · inna zakładka'}`;
          moveItem.append(option);
        }
        if (list.some(item => String(item.id) === selected)) moveItem.value = selected;
        else if (range) { const first = list.find(item => inRange(item, range)); if (first) moveItem.value = String(first.id); }
      }
      if (range) { moveColumn.max = String(range.xEnd - range.xStart); moveRow.max = String(range.yEnd - range.yStart); }
      mergeDepotButton.disabled = !!batch || !!problem || !items.some(item => inRange(item, range) && mergeInfo(item));
      sortButton.disabled = !!batch || !!problem || !items.some(item => inRange(item, range));
      moveButton.disabled = !!batch || !!problem || !items.length;
    }
    function assertLayout(run) {
      assertBatch(run);
      if (w.Engine?.depo !== run.depot || currentRange().key !== run.active.key) throw Error('Zmieniono zakładkę depozytu. Operacja zatrzymana.');
      if (layoutStamp(depotLayout(run.ranges)) !== layoutStamp(run.expected)) throw Error('Zmieniono przedmioty lub ich pozycje. Operacja zatrzymana.');
    }
    function moveDepot(step, run) {
      assertLayout(run);
      const item = run.expected.find(item => item.id === step.id);
      if (!item || cellKey(item) !== cellKey(step.from) || run.expected.some(other => cellKey(other) === cellKey(step.to))) throw Error('Zmieniło się pole źródłowe lub docelowe.');
      return new Promise((resolve, reject) => {
        const entry = { kind: 'move', item, to: step.to, timer: null,
          resolve() { if (transfer !== entry) return; w.clearTimeout(entry.timer); transfer = null; resolve(); },
          reject(error) { if (transfer !== entry) return; w.clearTimeout(entry.timer); transfer = null; reject(error); } };
        transfer = entry;
        entry.timer = w.setTimeout(() => entry.reject(Error('Brak potwierdzenia przeniesienia. Sprawdź pozycję przedmiotu; żądanie nie będzie ponawiane.')), 10000);
        try { w._g(`depo&move=${step.id}&x=${step.to.x}&y=${step.to.y}`); } catch (error) { entry.reject(error); }
      });
    }
    async function organize(kind, options = {}) {
      if (batch || disposed) return;
      const shownProfile = profile, shownEngine = engine, sourceId = options.sourceId ?? Number(moveItem.value);
      syncIdentity();
      if (profile !== shownProfile || engine !== shownEngine) { sayOperation('Zmieniono postać. Wybierz przedmiot ponownie.'); updateOrganizer(); return; }
      let run = null;
      try {
        if (options.guard) checkMenuGuard(options.guard);
        const active = currentRange(), ranges = usableRanges(active), items = depotLayout(ranges), destinations = new Map();
        if (kind === 'sort') {
          const order = sortedItems(items.filter(item => inRange(item, active))), slots = cells(active);
          if (!order.length) throw Error('Otwarta zakładka jest pusta.');
          order.forEach((item, index) => destinations.set(item.id, slots[index]));
        } else {
          const source = items.find(item => item.id === sourceId);
          if (!source) throw Error('Wybrany przedmiot nie jest już w depozycie.');
          if (!options.point && (!moveColumn.reportValidity() || !moveRow.reportValidity())) return;
          const col = options.point ? options.point.x - active.xStart + 1 : Number(moveColumn.value), row = options.point ? options.point.y - active.yStart + 1 : Number(moveRow.value);
          if (!Number.isSafeInteger(col) || col < 1 || col > active.xEnd - active.xStart || !Number.isSafeInteger(row) || row < 1 || row > active.yEnd - active.yStart) throw Error('Wskaż pole wewnątrz otwartej zakładki.');
          const to = { x: active.xStart + col - 1, y: active.yStart + row - 1 };
          destinations.set(source.id, to);
          const target = items.find(item => item.id !== source.id && cellKey(item) === cellKey(to));
          if (target) destinations.set(target.id, { x: source.x, y: source.y });
        }
        const steps = planLayout(items, destinations, ranges);
        if (!steps.length) { sayOperation('Przedmioty są już na właściwych polach.'); return; }
        run = { kind: 'layout', profile: identity(), engine: w.Engine, depot: w.Engine.depo, active, ranges, expected: items, cancelled: false, delayEnd: null, completed: 0 };
        batch = run; transferControls();
        for (const step of steps) {
          assertLayout(run); sayOperation(`${kind === 'sort' ? 'Sortowanie' : 'Przenoszenie'}: ${run.completed}/${steps.length} ruchów.`);
          await moveDepot(step, run);
          run.expected = run.expected.map(item => item.id === step.id ? { ...item, ...step.to } : item); run.completed++;
          assertLayout(run); refresh(true);
          if (run.completed < steps.length) await pauseBatch(run);
        }
        selectedMove = null;
        sayOperation(kind === 'sort' ? `Zakładka posortowana. Ruchów: ${run.completed}.` : 'Przedmioty przeniesione.');
      } catch (error) {
        if (!run?.cancelled) sayOperation(`${run ? `Wykonano ${run.completed} ruchów. ` : ''}${error.message}${run?.completed ? ' Część pozycji została już zmieniona; sprawdź układ depozytu.' : ''}`);
      } finally {
        if (run && batch === run) batch = null;
        if (!disposed) { transferControls(); refresh(true); }
      }
    }

    function mergeInfo(item) {
      if (!item || exclusions().includes(nameKey(item.name))) return null;
      const stats = statsOf(item), field = stats.amount !== undefined ? 'amount' : stats.ammo !== undefined ? 'ammo' : '';
      const amount = Number(stats[field]), capacity = Number(stats.capacity);
      if (!field || !Number.isSafeInteger(amount) || !Number.isSafeInteger(capacity) || amount <= 0 || amount >= capacity) return null;
      const rest = Object.entries(stats).filter(([key]) => key !== field).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => key + '=' + String(value)).join(';');
      return { item, field, amount, capacity, key: `${item.tpl ?? ''}|${nameKey(item.name)}|${item.cl ?? ''}|${item.own ?? ''}|${item.owner ?? ''}|${field}|${rest}` };
    }
    function mergeSnapshot() {
      if (typeof w.Engine?.items?.fetchLocationItems !== 'function') throw Error('Gra nie udostępnia pełnych danych przedmiotów.');
      const inventory = bagItems(true);
      if (!inventory) throw Error('Nie udało się odczytać torby.');
      return [...depotItems(), ...inventory].map(item => ({ ...item, ...(item._cachedStats ? { _cachedStats: { ...item._cachedStats } } : {}) }));
    }
    function assertMerge(run) {
      assertBatch(run);
      if (w.Engine.depo !== run.depot || currentRange().key !== run.active.key) throw Error('Zmieniono zakładkę depozytu.');
      if (w.__gogatkiStosPlus?.busy) throw Error('Trwa łączenie w Stos+.');
      if (layoutStamp(mergeSnapshot()) !== layoutStamp(run.expected)) throw Error('Zmieniono przedmioty podczas łączenia.');
      depotLayout(run.ranges);
    }
    function replaceAmount(item, field, amount) {
      if (typeof item.stat === 'string') {
        const parts = item.stat.split(';').filter(part => part && !part.startsWith(field + '='));
        return { ...item, stat: [...parts, field + '=' + amount].join(';') };
      }
      return { ...item, _cachedStats: { ...item._cachedStats, [field]: String(amount) } };
    }
    function mergeStep(query, run, ids, expectedAfter) {
      assertMerge(run);
      return new Promise((resolve, reject) => {
        const entry = { kind: 'merge', timer: null, seen: new Set(),
          check(updates) {
            for (const [id, patch] of updates || []) if (ids.includes(Number(patch?.id ?? id))) entry.seen.add(Number(patch?.id ?? id));
            if (!ids.every(id => entry.seen.has(id))) return;
            const actual = mergeSnapshot(), expected = expectedAfter(actual);
            if (!expected) return;
            if (layoutStamp(actual) !== layoutStamp(expected)) { entry.reject(Error('Gra zmieniła przedmioty inaczej niż oczekiwano.')); return; }
            entry.resolve(expected);
          },
          resolve(value) { if (transfer !== entry) return; w.clearTimeout(entry.timer); transfer = null; resolve(value); },
          reject(error) { if (transfer !== entry) return; w.clearTimeout(entry.timer); transfer = null; reject(error); }
        };
        transfer = entry;
        entry.timer = w.setTimeout(() => entry.reject(Error('Brak potwierdzenia łączenia. Żądanie nie będzie ponawiane.')), 10000);
        try { w._g(query); } catch (error) { entry.reject(error); }
      }).then(expected => { run.expected = expected; assertMerge(run); });
    }
    async function getForMerge(id, run) {
      const before = run.expected.find(item => item.id === id);
      await mergeStep('depo&get=' + id, run, [id], actual => {
        const moved = actual.find(item => item.id === id && item.loc === 'g');
        if (!moved) return null;
        return run.expected.map(item => item.id === id ? { ...before, loc: 'g', x: moved.x, y: moved.y } : item);
      });
      await pauseBatch(run);
    }
    async function putAfterMerge(id, to, run) {
      const item = run.expected.find(item => item.id === id);
      if (!item || item.loc !== 'g' || run.expected.some(other => other.loc === 'd' && cellKey(other) === cellKey(to))) throw Error('Pole powrotu do depozytu nie jest wolne.');
      await mergeStep(`depo&put=${id}&x=${to.x}&y=${to.y}`, run, [id], actual => {
        const moved = actual.find(item => item.id === id && item.loc === 'd' && Number(item.x) === to.x && Number(item.y) === to.y);
        return moved ? run.expected.map(item => item.id === id ? { ...item, loc: 'd', ...to } : item) : null;
      });
      await pauseBatch(run);
    }
    async function mergePair(source, target, run) {
      const sourcePoint = { x: Number(source.item.x), y: Number(source.item.y) }, targetPoint = { x: Number(target.item.x), y: Number(target.item.y) };
      await getForMerge(source.item.id, run); await getForMerge(target.item.id, run);
      const a = run.expected.find(item => item.id === source.item.id), b = run.expected.find(item => item.id === target.item.id);
      const freshA = mergeInfo(a), freshB = mergeInfo(b);
      if (!freshA || !freshB || freshA.key !== freshB.key || freshA.key !== source.key) throw Error('Zmieniono wykluczenia lub właściwości stosu.');
      const moved = Math.min(source.amount, target.capacity - target.amount), left = source.amount - moved;
      await mergeStep(`moveitem&id=${a.id}&st=0&x=${b.x}&y=${b.y}`, run, [a.id, b.id], actual => {
        const currentA = actual.find(item => item.id === a.id), currentB = actual.find(item => item.id === b.id);
        if (!currentB || itemAmount(currentB) !== target.amount + moved || (left ? !currentA || itemAmount(currentA) !== left : !!currentA)) return null;
        return run.expected.flatMap(item => item.id === a.id ? left ? [replaceAmount(item, source.field, left)] : [] : [item.id === b.id ? replaceAmount(item, target.field, target.amount + moved) : item]);
      });
      await pauseBatch(run); await putAfterMerge(b.id, targetPoint, run);
      if (left) await putAfterMerge(a.id, sourcePoint, run);
      run.completed++; sayOperation(`Połączono par stosów: ${run.completed}.`);
    }
    async function mergeDepot({ sourceId = null, automatic = false, guard = null } = {}) {
      if (batch || disposed) return;
      let run = null;
      try {
        if (guard) checkMenuGuard(guard);
        if (w.__gogatkiStosPlus?.busy) throw Error('Poczekaj na zakończenie łączenia w Stos+.');
        const active = currentRange(), ranges = usableRanges(active);
        depotLayout(ranges);
        const free = Number(w.Engine?.heroEquipment?.getFreeSlots?.());
        if (!Number.isSafeInteger(free) || free < 2) throw Error('Do łączenia w depozycie potrzebne są dwa wolne miejsca w torbie.');
        run = { kind: 'merge', automatic, profile: identity(), engine: w.Engine, depot: w.Engine.depo, active, ranges, expected: mergeSnapshot(), cancelled: false, delayEnd: null, completed: 0 };
        batch = run; transferControls();
        for (let guard = 0; guard < 256; guard++) {
          assertMerge(run);
          const eligible = run.expected.filter(item => item.loc === 'd' && inRange(item, active)).map(mergeInfo).filter(Boolean);
          const source = sourceId ? eligible.find(info => info.item.id === sourceId) : [...eligible].sort((a, b) => a.amount - b.amount).find(a => eligible.some(b => a.item.id !== b.item.id && a.key === b.key));
          const target = source && eligible.filter(info => info.item.id !== source.item.id && info.key === source.key).sort((a, b) => b.amount - a.amount)[0];
          if (!source || !target) break;
          sayOperation(`Łączenie: ${source.item.name}…`);
          await mergePair(source, target, run);
        }
        sayOperation(run.completed ? `Połączono par stosów: ${run.completed}. Przedmioty odłożone do depozytu.` : 'Brak pasujących niepełnych stosów do połączenia.');
      } catch (error) {
        autoQueue.clear();
        if (!run?.cancelled) sayOperation(error.message + (run ? ' Sprawdź torbę: część przedmiotów może pozostać poza depozytem.' : ''));
      } finally {
        if (run && batch === run) batch = null;
        if (!disposed) { transferControls(); refresh(true); }
      }
    }
    function queueDepositMerges(previous, updates) {
      if (!previous?.size || !state.autoMerge || !w.Engine || batch || !depotOpen()) return;
      const candidates = (updates || []).filter(([id, patch]) => !patch?.del && previous.has(Number(patch?.id ?? id)));
      // Initial depot contents are not deposits: do not scan the depot for them.
      if (!candidates.length) return;
      const currentItems = new Map(depotItems().map(item => [item.id, item]));
      for (const [id, patch] of candidates) {
        const numeric = Number(patch?.id ?? id), current = currentItems.get(numeric);
        if (current?.loc === 'd' && mergeInfo(current)) autoQueue.add(numeric);
      }
      scheduleAutoMerge();
    }
    function scheduleAutoMerge() {
      if (disposed || autoTimer !== null || !state.autoMerge || !autoQueue.size) return;
      autoTimer = w.setTimeout(async () => {
        autoTimer = null;
        if (disposed || !state.autoMerge || !autoQueue.size) return;
        if (batch || w.__gogatkiStosPlus?.busy) { scheduleAutoMerge(); return; }
        const id = autoQueue.values().next().value; autoQueue.delete(id);
        // Match only the just-deposited partial stack; initial depot packets never enqueue.
        try { if (depotOpen() && depotItems().some(item => item.id === id && mergeInfo(item))) await mergeDepot({ sourceId: id, automatic: true }); }
        finally { scheduleAutoMerge(); }
      }, 350);
    }

    function menuGuard() { return { profile: identity(), engine: w.Engine, depot: w.Engine?.depo, range: currentRange().key }; }
    function checkMenuGuard(guard) {
      if (disposed || guard.profile !== identity() || guard.engine !== w.Engine || guard.depot !== w.Engine?.depo || guard.range !== currentRange().key) throw Error('Zmieniono postać lub zakładkę. Otwórz menu ponownie.');
    }
    function itemFromElement(element) {
      for (let node = element; node && node !== doc.body; node = node.parentElement) {
        const value = node.getAttribute?.('data-item-id') || /^item(\d+)$/.exec(node.id || '')?.[1] || /(?:^|\s)item-id-(\d+)(?:\s|$)/.exec(String(node.className || ''))?.[1];
        if (value) return depotItems().find(item => item.id === Number(value));
      }
      return null;
    }
    function selectedSource() {
      if (!selectedMove || selectedMove.profile !== identity() || selectedMove.engine !== w.Engine) return null;
      const item = depotItems().find(item => item.id === selectedMove.item.id);
      return item && layoutStamp([item]) === layoutStamp([selectedMove.item]) ? item : null;
    }
    function checkMenuItem(item) {
      const current = depotItems().find(candidate => candidate.id === item.id);
      if (!current || layoutStamp([current]) !== layoutStamp([item])) throw Error('Przedmiot został zmieniony. Otwórz menu ponownie.');
    }
    function chooseMove(item) {
      checkMenuItem(item);
      selectedMove = { item: { ...item }, profile: identity(), engine: w.Engine };
      sayOperation(`Wybrano: ${item.name}. Otwórz PPM przedmiot docelowy lub inną zakładkę i wybierz wolne pole. Esc anuluje wybór.`);
    }
    function menuAction(guard, action) {
      return () => { try { checkMenuGuard(guard); onOpen(); action(); } catch (error) { sayOperation(error.message); } };
    }
    function rememberContext(event) {
      const target = event.target;
      if (!(target instanceof w.Element) || !target.closest('.depo,.depo-window,.depo-wnd,.window-depo,#depo')) return;
      lastContext = { target, at: Date.now(), menuUsed: false };
    }
    function emptyDepotMenu(event) {
      if (disposed || !depotOpen() || !lastContext || lastContext.target !== event.target || lastContext.menuUsed || Date.now() - lastContext.at > 800 || event.target.closest('input,textarea,select')) return;
      const owner=w.Engine?.interface;
      if (typeof owner?.showPopupMenu !== 'function') return;
      event.preventDefault();
      owner.showPopupMenu([], {target:event.target,originalEvent:event,clientX:event.clientX,clientY:event.clientY,pageX:event.pageX,pageY:event.pageY});
    }
    function installMenu() {
      const owner = w.Engine?.interface;
      if (menuHook?.owner === owner || !owner || typeof owner.showPopupMenu !== 'function') return;
      if (menuHook && menuHook.owner.showPopupMenu === menuHook.wrapper) menuHook.owner.showPopupMenu = menuHook.original;
      const original = owner.showPopupMenu;
      function wrapper(...args) {
        if (!disposed && Array.isArray(args[0]) && depotOpen()) try {
          const event = args[1]?.originalEvent || args[1], node = event?.target instanceof w.Element ? event.target : lastContext && Date.now() - lastContext.at < 800 ? lastContext.target : null;
          if (node?.isConnected && node.closest('.depo,.depo-window,.depo-wnd,.window-depo,#depo')) {
            if (lastContext?.target === node) lastContext.menuUsed = true;
            const guard = menuGuard(), item = itemFromElement(node), source = selectedSource(), entries = [];
            if (!batch) {
              if (item) entries.push(['Stos+: wybierz do przeniesienia', menuAction(guard, () => chooseMove(item))]);
              if (source && item && source.id !== item.id) entries.push(['Stos+: zamień z wybranym przedmiotem', menuAction(guard, () => { if (!selectedSource()) throw Error('Zmienił się wybrany przedmiot. Wybierz go ponownie.'); checkMenuItem(item); void organize('move', { sourceId: source.id, point: { x: Number(item.x), y: Number(item.y) }, guard }); })]);
              if (source) entries.push(['Stos+: przenieś wybrany na wolne pole', menuAction(guard, () => {
                if (!selectedSource()) throw Error('Zmienił się wybrany przedmiot. Wybierz go ponownie.');
                const range = currentRange(), items = depotLayout([range]), occupied = new Set(items.map(cellKey)), point = cells(range).find(point => !occupied.has(cellKey(point)));
                if (!point) throw Error('W tej zakładce nie ma wolnego pola.');
                void organize('move', { sourceId: source.id, point, guard });
              })]);
              if (item && mergeInfo(item)) entries.push(['Stos+: połącz pasujące stosy', menuAction(guard, () => { void mergeDepot({ sourceId: item.id, guard }); })]);
              entries.push(['Stos+: sortuj zakładkę', menuAction(guard, () => { void organize('sort', { guard }); })]);
              entries.push(['Stos+: połącz stosy w zakładce', menuAction(guard, () => { void mergeDepot({ guard }); })]);
            } else entries.push(['Stos+: zatrzymaj operację', menuAction(guard, () => stopBatch('Zatrzymano. Wysłana operacja może jeszcze zostać wykonana.'))]);
            if (selectedMove) entries.push(['Stos+: anuluj wybór', () => { selectedMove = null; sayOperation('Wybór anulowany.'); }]);
            args[0] = [...args[0], ...entries];
          }
        } catch { /* Leave the native menu intact while its data loads. */ }
        return Reflect.apply(original, this, args);
      }
      owner.showPopupMenu = wrapper; menuHook = { owner, original, wrapper };
    }
    function cancelSelection(event) { if (event.key === 'Escape') { selectedMove = null; } }

    async function takeGroup(group) {
      if (batch || disposed) return;
      const displayedProfile = profile, displayedEngine = engine;
      syncIdentity();
      if (!scanned || profile !== displayedProfile || engine !== displayedEngine) { sayOperation('Zmieniono dane postaci. Wyszukaj przedmioty ponownie.'); return; }
      const key = group.key, exactMode = state.exact, onlyMergeable = state.onlyMergeable;
      const current = depotItems(), freshGroup = groups(current, new Set(exclusions())).find(candidate => candidate.key === key);
      const allowed = onlyMergeable ? new Set(freshGroup?.positions.filter(position => position.canMerge).map(position => position.id) || []) : null;
      const selected = current.filter(item => groupKey(item, exactMode) === key && (!allowed || allowed.has(item.id)));
      if (!selected.length) { sayOperation('Brak pasujących przedmiotów do wyjęcia. Odświeżono wynik.'); refresh(true); return; }
      const run = { profile: identity(), engine: w.Engine, cancelled: false, delayEnd: null, completed: 0, skipped: 0 };
      batch = run; transferControls();
      try {
        assertBatch(run);
        for (const selectedItem of selected) {
          assertBatch(run);
          const item = depotItems().find(candidate => candidate.id === selectedItem.id);
          if (!item || groupKey(item, exactMode) !== key) { run.skipped++; continue; }
          if (onlyMergeable) {
            const stats = statsOf(item), capacity = Number(stats.capacity);
            if (exclusions().includes(nameKey(item.name)) || stackKey(item) !== stackKey(selectedItem) || !(itemAmount(item) < capacity)) { run.skipped++; continue; }
          }
          sayOperation(`Wyjmowanie: ${group.name} · ${run.completed}/${selected.length}`);
          await withdraw(item, run); run.completed++; assertBatch(run);
          refresh(true);
          if (run.completed + run.skipped < selected.length) await pauseBatch(run);
        }
        sayOperation(`Wyjęto: ${run.completed}/${selected.length}${run.skipped ? ' · pominięto: ' + run.skipped : ''}.`);
      } catch (error) {
        if (!run.cancelled) sayOperation(`Wyjęto: ${run.completed}/${selected.length}. ${error.message}`);
      } finally {
        if (batch === run) batch = null;
        if (!disposed) { transferControls(); refresh(true); }
      }
    }
    function imageURL(raw) {
      if (typeof raw !== 'string' || !raw) return null;
      try { const url = new w.URL(raw, w.CFG?.a_ipath || w.CFG?.ipath || w.location.origin + '/'); return ['http:', 'https:'].includes(url.protocol) || /^data:image\//i.test(raw) ? url.href : null; } catch { return null; }
    }
    function render(items, all, inventory) {
      const query = nameKey(search.value), matches = all.filter(group => nameKey(group.name).includes(query) && (!state.onlyMergeable || group.mergeableCount > 0));
      const tabs = [...new Set(items.filter(item => item.x != null && Number.isFinite(Number(item.x))).map(item => Math.floor(Number(item.x) / 14) + 1))].sort((a, b) => a - b);
      status.textContent = `Przedmioty na liście: ${all.length} · do połączenia: ${all.filter(group => group.mergeableCount > 0).length}${query || state.onlyMergeable ? ' · pasujące: ' + matches.length : ''}. Depo: ${items.length} poz. · torba: ${inventory.length} poz. Zakładki: ${tabs.join(', ') || '—'}.`;
      if (!all.length) status.textContent = `Brak duplikatów w depo ani pasujących stosów w torbie. Depo: ${items.length} poz. · torba: ${inventory.length} poz. Zakładki: ${tabs.join(', ') || '—'}.`;
      const expanded = new Set([...results.querySelectorAll('details[open]')].map(node => node.dataset.group));
      const scroll = results.scrollTop;
      results.replaceChildren();
      for (const group of matches) {
        const details = doc.createElement('details'), summary = doc.createElement('summary');
        details.dataset.group = group.key; details.open = expanded.has(group.key);
        const countToTake = state.onlyMergeable ? group.mergeableCount : group.positions.length;
        summary.title = state.onlyMergeable ? `PPM: wyjmij stosy do połączenia (${countToTake})` : `PPM: wyjmij wszystkie pozycje tej grupy (${countToTake})`;
        const startTake = () => { void takeGroup(group).catch(error => sayOperation('Nie udało się rozpocząć wyjmowania: ' + error.message)); };
        details.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); startTake(); });
        const visual = doc.createElement('span'); visual.className = 'item-icon';
        const source = imageURL(group.icon);
        if (source) { const image = doc.createElement('img'); image.src = source; image.alt = ''; image.loading = 'lazy'; visual.append(image); } else visual.innerHTML = icon;
        const name = doc.createElement('span'); name.className = 'item-name'; name.textContent = group.name;
        const info = doc.createElement('span'); info.className = 'item-info';
        const note = doc.createElement('span'); note.className = 'merge-note'; note.dataset.mergeable = String(group.mergeableCount > 0);
        note.textContent = group.mergeableCount ? `Stosy do połączenia: ${group.mergeableCount}` : group.blocked ? 'Wykluczone w Stos+' : group.noStacks ? 'Nie tworzą stosu' : group.unknownCapacity ? 'Brak danych o limicie stosu' : 'Brak dwóch pasujących niepełnych stosów';
        if (group.bagMergeableCount) note.textContent += ` · pasujące w torbie: ${group.bagMergeableCount}`;
        if (group.fullCount) note.textContent += ` · pełne stosy: ${group.fullCount}`;
        if (group.bagFullCount) note.textContent += ` · pełne w torbie: ${group.bagFullCount}`;
        info.append(name, note);
        const count = doc.createElement('span'); count.className = 'count'; count.textContent = group.positions.length + ' poz.';
        summary.append(visual, info, count); details.append(summary);
        const list = doc.createElement('ul');
        const total = doc.createElement('li'); total.textContent = `Łącznie w depo: ${group.total} szt. w ${group.positions.length} ${group.positions.length === 1 ? 'pozycji' : 'pozycjach'}.`; list.append(total);
        for (const position of group.positions.sort((a, b) => (a.tab ?? Infinity) - (b.tab ?? Infinity) || (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0))) {
          const line = doc.createElement('li');
          line.textContent = (position.tab && position.y ? `Zakładka ${position.tab} · pole ${position.x}, ${position.y}` : 'Pozycja niedostępna') + ` · ${position.amount}${position.stack && position.capacity !== null ? '/' + position.capacity : ''} szt.` + (position.upgrade ? ` · +${position.upgrade}` : '') + (position.bound ? ' · związany' : '') +
            (position.blocked ? ' · wykluczony w Stos+' : position.full ? ' · pełny stos' : position.canMerge ? ' · można połączyć' : position.stack && position.capacity === null ? ' · nieznany limit stosu' : '');
          list.append(line);
        }
        if (group.bagPositions.length) {
          const total = doc.createElement('li'); total.className = 'bag-summary'; total.textContent = `W torbie: ${group.bagTotal} szt. · stosy: ${group.bagPositions.length}.`; list.append(total);
          for (const position of group.bagPositions) {
            const line = doc.createElement('li'); line.className = 'bag-line';
            line.textContent = `Torba · ${position.amount}${position.capacity !== null ? '/' + position.capacity : ''} szt.` +
              (position.bound ? ' · związany' : '') + (position.blocked ? ' · wykluczony w Stos+' : position.full ? ' · pełny stos' : position.canMerge ? ' · pasuje do połączenia z depo' : position.capacity === null ? ' · nieznany limit stosu' : ' · brak pasującego stosu w depo');
            list.append(line);
          }
        }
        const take = doc.createElement('button'); take.type = 'button'; take.className = 'take'; take.disabled = !!batch;
        take.textContent = state.onlyMergeable ? 'Wyjmij stosy do połączenia' : 'Wyjmij wszystkie';
        take.addEventListener('click', startTake);
        details.append(list, take); results.append(details);
      }
      results.scrollTop = scroll; place();
    }
    function refresh(force = false) {
      if (disposed) return;
      syncIdentity(); attachParser(); installMenu(); scheduleAutoMerge();
      const open = depotOpen(); scanButton.disabled = !!batch || !open;
      updateOrganizer();
      if (batch && (!open || (w.Engine?.lock || w.g?.lock)?.check?.('battle'))) stopBatch('Depozyt zamknięty lub rozpoczęła się walka. Operacja zatrzymana.');
      if (!open) { if (scanned) { status.textContent = 'Depozyt zamknięty. Otwórz go i wyszukaj ponownie.'; results.replaceChildren(); scanned = false; signature = ''; } return; }
      if (!scanned) return;
      try {
        const items = depotItems(), inventory = bagItems() || [];
        const excluded = exclusions();
        const fingerprint = item => [item.id, item.name, item.tpl, item.stat, item._cachedStats, item.x, item.y, item.st, item.icon];
        const next = JSON.stringify([state.exact, state.onlyMergeable, excluded, search.value, items.map(fingerprint), inventory.map(fingerprint)]);
        if (force || next !== signature) { signature = next; render(items, groups(items, new Set(excluded), inventory), inventory); }
      } catch (error) { results.replaceChildren(); status.textContent = 'Nie udało się odczytać przedmiotów depozytu.'; console.warn('[Depo+]', error); }
    }
    function place() {
      if (mount) return;
      if (w.__gogatkiTileDock?.isDocked(host)) return;
      state.right = Math.max(0, Math.min(state.right, Math.max(0, w.innerWidth - host.offsetWidth)));
      state.top = Math.max(0, Math.min(state.top, Math.max(0, w.innerHeight - host.offsetHeight)));
      host.style.right = state.right + 'px'; host.style.top = state.top + 'px';
    }
    function layout() {
      if (mount) return;
      const tile = doc.querySelector('#gogatek-panel')?.shadowRoot?.querySelector('.launcher')?.getBoundingClientRect().height || 28;
      root.querySelector('.panel').style.setProperty('--tile', tile + 'px');
      root.querySelector('.panel').classList.toggle('collapsed', state.collapsed);
      root.querySelector('.gear').setAttribute('aria-expanded', String(!state.collapsed)); place();
    }
    scanButton.addEventListener('click', () => { scanned = true; refresh(true); });
    search.addEventListener('input', () => refresh(true));
    exact.addEventListener('change', () => { state.exact = exact.checked; save(); refresh(true); });
    mergeable.addEventListener('change', () => { state.onlyMergeable = mergeable.checked; save(); refresh(true); });
    stopButton.addEventListener('click', () => stopBatch('Zatrzymano. Wysłana operacja może jeszcze zostać wykonana przez grę.'));
    autoMerge.addEventListener('change', () => { state.autoMerge = autoMerge.checked; if (!state.autoMerge) autoQueue.clear(); save(); });
    moveDelay.addEventListener('change', () => { if (!moveDelay.reportValidity()) return; const value = Number(moveDelay.value); if (!Number.isSafeInteger(value)) return; state.moveDelay = value; save(); });
    mergeDepotButton.addEventListener('click', () => { void mergeDepot(); });
    sortBy.addEventListener('change', () => { state.sortBy = sortBy.value; save(); });
    sortButton.addEventListener('click', () => organize('sort'));
    moveButton.addEventListener('click', () => organize('move'));
    organizer.addEventListener('toggle', () => { if (organizer.open) updateOrganizer(); place(); });
    const gear = root.querySelector('.gear');
    gear.addEventListener('click', () => { state.collapsed = !state.collapsed; layout(); save(); });
    gear.addEventListener('contextmenu', event => { event.preventDefault(); state.collapsed = true; layout(); save(); });
    const header = root.querySelector('header'); let drag = null;
    header.addEventListener('pointerdown', event => { if (event.button !== 0 || event.target.closest('button')) return; drag = { x: event.clientX, y: event.clientY, right: state.right, top: state.top }; header.setPointerCapture(event.pointerId); });
    header.addEventListener('pointermove', event => { if (!drag) return; state.right = drag.right + drag.x - event.clientX; state.top = drag.top + event.clientY - drag.y; place(); });
    const endDrag = () => { if (drag) { drag = null; save(); } };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(type, endDrag);
    function destroy(event) {
      if (disposed || event?.persisted) return; stopBatch('Operacja zatrzymana.'); disposed = true; w.clearInterval(timer); w.clearTimeout(refreshTimer); w.clearTimeout(autoTimer); autoQueue.clear();
      if (menuHook && menuHook.owner.showPopupMenu === menuHook.wrapper) menuHook.owner.showPopupMenu = menuHook.original;
      doc.removeEventListener('contextmenu', rememberContext, true); doc.removeEventListener('contextmenu', emptyDepotMenu); doc.removeEventListener('keydown', cancelSelection);
      for (const hook of hooks.reverse()) if (hook.owner[hook.key] === hook.wrapper) hook.owner[hook.key] = hook.original;
      cache.clear(); host.remove(); w.removeEventListener('resize', layout); w.removeEventListener('pagehide', destroy);
      if (w.__gogatkiDepoPlus?.destroy === destroy) delete w.__gogatkiDepoPlus;
    }
    w.__gogatkiDepoPlus = { destroy, host, integrated: !!mount, get busy() { return !!batch; }, stop: () => stopBatch('Zatrzymano. Wysłana operacja może jeszcze zostać wykonana.'), isBagOperationBusy: () => batch?.kind === 'merge' };
    doc.addEventListener('contextmenu', rememberContext, true); doc.addEventListener('contextmenu', emptyDepotMenu); doc.addEventListener('keydown', cancelSelection);
    (mount || doc.body).append(host); syncIdentity(); attachParser(); layout(); refresh();
    timer = w.setInterval(refresh, 1000);
    w.addEventListener('resize', layout); w.addEventListener('pagehide', destroy);
    return w.__gogatkiDepoPlus;
}

// Adapted from itemMerge in Dark-Sad Panel dodatków 6.2.4:
// https://github.com/Sebastian00P/PanelDodatkow/blob/76693958cc96cc48d9f390b1c4b32e95cef8ab92/script.js
// Gogatki panel, storage and parser adapter. The merging logic is shared with the extracted standalone version.
(() => {
    'use strict';
    const page = unsafeWindow, doc = page.document;
    const INSTANCE = '__gogatkiStosPlus', LEGACY_INSTANCE = '__gogatkiItemMergeStandalone', KEY = 'stos-plus:global:v1';
    if (page.top !== page.self || page[INSTANCE]) return;
    // Replace the earlier standalone instance; retain its marker to prevent
    // a later standalone start from running the same automation twice.
    if (typeof page[LEGACY_INSTANCE]?.destroy === 'function') page[LEGACY_INSTANCE].destroy();
    let saved;
    try { saved = GM_getValue(KEY, {}); } catch { saved = {}; }
    const state = { automatic: true, toast: true, collapsed: true, right: 20, top: 140,
        excludedNames: 'Zwój Czerwonego Smoka\nZwój zbiega', exclusionDefaultsVersion: 1 };
    for (const key of ['automatic', 'toast', 'collapsed']) if (typeof saved?.[key] === 'boolean') state[key] = saved[key];
    for (const key of ['right', 'top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
    if (typeof saved?.excludedNames === 'string') state.excludedNames = saved.excludedNames;
    const normalizeName = value => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');
    // Apply this newly requested exclusion once, retaining the user's other entries.
    // A later deliberate removal stays removed after restarting the addon.
    if (typeof saved?.excludedNames === 'string' && saved?.exclusionDefaultsVersion !== 1 &&
        !state.excludedNames.split(/\r?\n/).some(name => normalizeName(name) === normalizeName('Zwój zbiega'))) {
        state.excludedNames += (state.excludedNames && !state.excludedNames.endsWith('\n') ? '\n' : '') + 'Zwój zbiega';
    }
    let excludedNames = new Set(state.excludedNames.split(/\r?\n/).map(normalizeName).filter(Boolean));
    const isExcluded = item => excludedNames.has(normalizeName(item?.name));
    const items = new Map(), deleted = new Set(), queue = new Set(), pending = new Set();
    let disposed = false, busy = false, epoch = 0, hook = null, host = null, root = null;
    let lastDepoAt = -Infinity, debounce = null, poll = null, toastTimer = null, toastHost = null;
    let depotAddon = null;
    let depotTab = false;
    try { depotTab = GM_getValue('stos-plus:view:v1', 'bag') === 'depot'; } catch {}
    let status = 'Gotowy — oczekiwanie na przedmioty z depozytu.', identity = null;
    const heroId = () => String(page.Engine?.hero?.d?.id || page.hero?.id || '');
    function save() { try { GM_setValue(KEY, { ...state }); } catch { report('Nie udało się zapisać ustawień.'); } }
    function report(message) {
        status = message;
        if (root) { root.querySelector('[role=status]').textContent = message; root.querySelector('.gear').title = message; }
    }
    function notify(message) {
        report(message);
        if (!state.toast || !doc.body || disposed) return;
        if (!toastHost) {
            toastHost = doc.createElement('div'); toastHost.dataset.itemMergeToast = '';
            toastHost.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;pointer-events:none;max-width:320px';
            const shadow = toastHost.attachShadow({ mode: 'open' });
            shadow.innerHTML = '<style>:host{all:initial;display:block}:host([hidden]){display:none!important}div{font:12px/1.4 Arial,sans-serif;color:#c7d0d9;background:#171b20;border:1px solid #668298;border-radius:4px;padding:8px;overflow-wrap:anywhere}</style><div role="status"></div>';
            doc.body.append(toastHost);
        }
        toastHost.shadowRoot.querySelector('div').textContent = message;
        toastHost.hidden = false;
        page.clearTimeout(toastTimer);
        toastTimer = page.setTimeout(() => { toastHost.hidden = true; }, 3500);
    }
    function statsOf(stat) {
        const stats = {};
        for (const part of String(stat || '').split(';')) {
            if (!part) continue;
            const i = part.indexOf('=');
            stats[i < 0 ? part : part.slice(0, i)] = i < 0 ? true : part.slice(i + 1);
        }
        return stats;
    }
    function readEngineItem(id) {
        try {
            const object = page.Engine?.items?.getItemById?.(id) || page.g?.item?.[id];
            if (!object) return null;
            const d = object.d || object;
            return { id: Number(id), loc: d.loc ?? object.loc, x: d.x ?? object.x, y: d.y ?? object.y,
                st: d.st ?? object.st, tpl: d.tpl ?? object.tpl, stat: d.stat ?? object.stat, name: d.name ?? object.name };
        } catch { return null; }
    }
    function getItem(id) { return deleted.has(id) ? null : items.get(id) || readEngineItem(id); }
    function inBag(item) {
        return item?.loc === 'g' && !Number(item.st || 0) && Number.isInteger(Number(item.x)) && Number(item.x) >= 0 &&
            Number.isInteger(Number(item.y)) && Number(item.y) >= 0;
    }
    function info(item) {
        if (!item || isExcluded(item)) return null;
        const stats = statsOf(item.stat), field = stats.amount !== undefined ? 'amount' : stats.ammo !== undefined ? 'ammo' : '';
        const amount = Number(stats[field]), capacity = Number(stats.capacity), base = item.tpl ?? item.name;
        if (!field || !base || !Number.isSafeInteger(Number(item.id)) || Number(item.id) <= 0 || !Number.isFinite(amount) || amount <= 0) return null;
        const rest = String(item.stat || '').split(';').filter(part => part && !/^(amount|ammo)=/.test(part)).sort().join(';');
        return { id: Number(item.id), key: `${base}|${field}|${rest}`, amount,
            capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : Infinity,
            x: Number(item.x), y: Number(item.y), name: String(item.name || 'przedmiot') };
    }
    function bagItems() {
        const map = new Map();
        try {
            const raw = page.Engine?.items?.fetchLocationItems?.('g');
            const list = raw instanceof page.Map ? [...raw.values()] : Array.isArray(raw) ? raw : Object.values(raw || {});
            for (const object of list) {
                const id = Number(object?.id ?? object?.d?.id), item = readEngineItem(id);
                if (item) map.set(id, item);
            }
        } catch { /* SI fallback below. */ }
        for (const key of Object.keys(page.g?.item || {})) {
            const id = Number(key), item = readEngineItem(id);
            if (item) map.set(id, item);
        }
        for (const [id, item] of items) map.set(id, { ...map.get(id), ...item });
        for (const id of deleted) map.delete(id);
        return [...map.values()].filter(inBag);
    }
    function depoOpen() {
        if (Date.now() - lastDepoAt < 10000) return true;
        return [...doc.querySelectorAll('.depo, .depo-window, .depo-wnd, .window-depo, #depo')]
            .some(node => node.getClientRects().length && page.getComputedStyle(node).visibility !== 'hidden');
    }
    function delay(ms) {
        return new Promise(resolve => {
            let timer;
            const finish = () => { page.clearTimeout(timer); pending.delete(finish); resolve(); };
            pending.add(finish); timer = page.setTimeout(finish, ms);
        });
    }
    function cancel(message = 'Zatrzymano łączenie.') {
        epoch++; queue.clear(); page.clearTimeout(debounce); debounce = null;
        for (const finish of [...pending]) finish();
        report(message);
    }
    function schedule() {
        if (disposed || !state.automatic || debounce !== null) return;
        debounce = page.setTimeout(() => { debounce = null; void run(false); }, 250);
    }
    function onPacket(data) {
        if (disposed) return;
        const nextId = heroId();
        if (identity && nextId && identity !== nextId) { cancel('Zmieniono postać.'); items.clear(); deleted.clear(); lastDepoAt = -Infinity; }
        if (nextId) identity = nextId;
        if (data.depo !== undefined) lastDepoAt = Date.now();
        for (const [key, raw] of Object.entries(data.item || {})) {
            const id = Number(raw?.id ?? key);
            if (!Number.isSafeInteger(id) || id <= 0 || !raw || typeof raw !== 'object') continue;
            if (raw.del) { items.delete(id); deleted.add(id); continue; }
            const prev = items.get(id), current = { ...readEngineItem(id), ...prev, ...raw, id };
            deleted.delete(id); items.set(id, current);
            if (current.loc === 'd') lastDepoAt = Date.now();
            if (!page.__gogatkiDepoPlus?.isBagOperationBusy?.() && state.automatic && current.loc === 'g' && (prev ? prev.loc === 'd' : depoOpen()) && info(current)) {
                queue.add(id); schedule();
            }
        }
    }
    async function moveOnto(source, target, token) {
        if (disposed || token !== epoch || typeof page._g !== 'function') return false;
        // Waiter is installed before sending: even an immediate native response
        // is observed. A move without a quantity change is not a successful merge.
        let settle;
        const updated = new Promise(resolve => {
            let timer;
            settle = () => { page.clearTimeout(timer); pending.delete(settle); resolve(); };
            pending.add(settle); timer = page.setTimeout(settle, 2500);
        });
        try {
            page._g(`moveitem&id=${source.id}&st=0&x=${target.x}&y=${target.y}`);
            for (let i = 0; i < 50 && !disposed && token === epoch; i++) {
                const s = info(getItem(source.id)), t = info(getItem(target.id));
                if (deleted.has(source.id) || (s && s.amount < source.amount) || (t && t.amount > target.amount)) { settle(); return true; }
                await Promise.race([updated, delay(50)]);
            }
            return false;
        } finally { settle(); }
    }
    function targetFor(source) {
        return bagItems().map(info).filter(item => item && item.id !== source.id && item.key === source.key && item.amount < item.capacity)
            .sort((a, b) => b.amount - a.amount)[0];
    }
    async function mergeOne(id, token) {
        for (let guard = 0; guard < 8 && !disposed && token === epoch && state.automatic; guard++) {
            const raw = getItem(id), source = info(raw);
            if (!inBag(raw) || !source || source.amount >= source.capacity) return;
            const target = targetFor(source);
            if (!target) return;
            if (!await moveOnto(source, target, token)) { if (token === epoch) notify(`Nie udało się połączyć: ${source.name}`); return; }
            notify(`Połączono: ${source.name}`); await delay(300);
        }
    }
    async function mergeAll(token) {
        let count = 0;
        for (let guard = 0; guard < 60 && !disposed && token === epoch; guard++) {
            const groups = new Map();
            for (const raw of bagItems()) {
                const item = info(raw);
                if (item && item.amount < item.capacity) {
                    if (!groups.has(item.key)) groups.set(item.key, []);
                    groups.get(item.key).push(item);
                }
            }
            const group = [...groups.values()].find(group => group.length > 1);
            if (!group) break;
            group.sort((a, b) => b.amount - a.amount);
            const source = group[group.length - 1], target = group[0];
            if (!await moveOnto(source, target, token)) { if (token === epoch) notify(`Nie udało się połączyć: ${source.name}`); return; }
            count++; await delay(300);
        }
        if (!disposed && token === epoch) notify(count ? `Połączono stosy: ${count}.` : 'Nie ma czego łączyć.');
    }
    function renderBusy() { if (root) { root.querySelector('.merge').disabled = busy || !!depotAddon?.busy; root.querySelector('.stop').disabled = !busy && !depotAddon?.busy; } }
    async function run(manual) {
        if (page.__gogatkiDepoPlus?.isBagOperationBusy?.()) { if (manual) report('Trwa łączenie w depozycie.'); else schedule(); return; }
        if (busy || disposed || !heroId() || (!manual && !state.automatic)) return;
        if (typeof page._g !== 'function') { report('Gra nie udostępnia teraz przenoszenia przedmiotów.'); return; }
        const token = epoch; busy = true; renderBusy();
        try {
            if (manual) { report('Łączenie stosów…'); await mergeAll(token); }
            else while (queue.size && !disposed && token === epoch && state.automatic) {
                const id = queue.values().next().value; queue.delete(id); await mergeOne(id, token);
            }
        } catch (error) { report(`Błąd łączenia: ${error.message}`); console.warn('[Stos+]', error); }
        finally { busy = false; renderBusy(); if (!disposed && queue.size && state.automatic) schedule(); }
    }
    function attachParser() {
        const owner = page.Engine?.communication || page, key = page.Engine ? 'parseJSON' : 'parseInput';
        if (typeof owner[key] !== 'function' || (hook?.owner === owner && owner[key] === hook.wrapper)) return;
        if (hook?.owner === owner) return; // Do not wrap another addon's wrapper around us.
        detachParser();
        // Existing bag contents are a baseline, not newly withdrawn items.
        for (const item of bagItems()) if (!items.has(Number(item.id))) items.set(Number(item.id), item);
        if (heroId()) identity = heroId();
        const original = owner[key];
        function wrapper(...args) {
            let data = args[0];
            if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
            const snapshot = data && typeof data === 'object' ? {
                ...(data.depo !== undefined && { depo: true }),
                item: Object.fromEntries(Object.entries(data.item || {}).filter(([, value]) => value && typeof value === 'object').map(([id, value]) => [id, { ...value }]))
            } : null;
            const result = original.apply(this, args);
            if (!disposed && snapshot) try { onPacket(snapshot); } catch (error) { console.warn('[Stos+] Dane:', error); }
            return result;
        }
        owner[key] = wrapper; hook = { owner, key, original, wrapper };
    }
    function detachParser() { if (hook && hook.owner[hook.key] === hook.wrapper) hook.owner[hook.key] = hook.original; hook = null; }
    function place() {
        if (!host || page.__gogatkiTileDock?.isDocked(host)) return;
        state.right = Math.max(0, Math.min(state.right, page.innerWidth - host.offsetWidth));
        state.top = Math.max(0, Math.min(state.top, page.innerHeight - host.offsetHeight));
        host.style.right = state.right + 'px'; host.style.top = state.top + 'px';
    }
    function renderPanel() {
        if (!root) return;
        const tile = doc.querySelector('#gogatek-panel')?.shadowRoot?.querySelector('.launcher')?.getBoundingClientRect().height || 28;
        host.style.setProperty('--tile', tile + 'px');
        root.querySelector('.panel').classList.toggle('collapsed', state.collapsed);
        root.querySelector('.gear').setAttribute('aria-expanded', String(!state.collapsed));
        report(status); renderBusy(); place();
    }
    function mount() {
        if (host || !doc.body) return;
        host = doc.createElement('div'); host.id = 'gogatki-stos-plus';
        host.style.cssText = 'position:fixed;z-index:2147483000;';
        root = host.attachShadow({ mode: 'open' });
        root.innerHTML = `<style>
            :host{all:initial;font:12px/1.4 Arial,sans-serif;color:#c7d0d9;color-scheme:dark}*{box-sizing:border-box;font:inherit;text-shadow:none}
            .panel{width:242px;max-width:calc(100vw - 8px);background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
            header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 7px;color:#12c9bd;font-weight:bold}
            button{background:#38566c;color:#c7d0d9;border:1px solid #6d879a;border-radius:3px;padding:4px;cursor:pointer}button:disabled{opacity:.5;cursor:default}
            .gear{display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd}svg{display:block;width:18px;height:18px;pointer-events:none}
            main{padding:8px;max-height:calc(100vh - 40px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}[hidden]{display:none!important}.tabs{display:flex;gap:5px;margin-bottom:8px}.tabs button{flex:1}.tabs button[aria-selected=true]{border-color:#12c9bd;color:#12c9bd;background:#173838}label{display:flex;align-items:center;gap:6px;margin-bottom:7px}input{appearance:none;display:grid;place-content:center;width:14px;height:14px;flex:none;margin:0;padding:0;background:#252b31;border:1px solid #668298;border-radius:3px}
            input:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}.actions{display:flex;gap:5px}.merge{flex:1}p{margin:7px 0 0;font-size:11px;color:#b1c0cb;overflow-wrap:anywhere}
            .exclusions{display:block}textarea{display:block;width:100%;margin-top:4px;padding:5px;min-height:64px;resize:vertical;background:#252b31;color:#c7d0d9;border:1px solid #668298;border-radius:3px}small{display:block;margin:4px 0 8px;color:#b1c0cb;font-size:11px}
            .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
        </style><section class="panel"><header><strong>Stos+</strong><button class="gear" type="button" aria-label="Stos+ — rozwiń lub zwiń"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/></svg></button></header>
        <main><label><input type="checkbox" data-option="automatic"> Automatycznie po wyjęciu z depozytu</label><label><input type="checkbox" data-option="toast"> Komunikaty po połączeniu</label><label class="exclusions">Nie łącz — pełna nazwa w osobnym wierszu<textarea data-exclusions rows="3" spellcheck="false"></textarea></label><small>Wykluczenia obowiązują w torbie i depozycie.</small><div class="actions"><button class="merge" type="button">Połącz wszystko</button><button class="stop" type="button">Stop</button></div><p role="status"></p></main></section>`;
        const main = root.querySelector('main'), bagView = doc.createElement('div'), depotView = doc.createElement('div');
        bagView.className = 'bag-view'; bagView.setAttribute('role','tabpanel'); bagView.id='stos-bag-view';
        while(main.firstChild) bagView.append(main.firstChild);
        depotView.className='depot-view'; depotView.id='stos-depot-view'; depotView.setAttribute('role','tabpanel');
        const tabs = doc.createElement('div'); tabs.className='tabs'; tabs.setAttribute('role','tablist'); tabs.setAttribute('aria-label','Stos+ — torba i depozyt');
        tabs.innerHTML='<button type="button" role="tab" data-view="bag" aria-controls="stos-bag-view">Torba</button><button type="button" role="tab" data-view="depot" aria-controls="stos-depot-view">Depozyt</button>';
        function selectView(value) {
            depotTab=value==='depot'; bagView.hidden=depotTab; depotView.hidden=!depotTab;
            for(const button of tabs.querySelectorAll('button'))button.setAttribute('aria-selected',String((button.dataset.view==='depot')===depotTab));
            try{GM_setValue('stos-plus:view:v1',depotTab?'depot':'bag')}catch{}
            place();
        }
        for(const button of tabs.querySelectorAll('button'))button.addEventListener('click',()=>selectView(button.dataset.view));
        main.append(tabs,bagView,depotView);
        const openDepot=()=>{state.collapsed=false;selectView('depot');renderPanel();save()};
        selectView(depotTab?'depot':'bag');
        const exclusions = root.querySelector('[data-exclusions]');
        exclusions.value = state.excludedNames;
        exclusions.addEventListener('input', () => {
            state.excludedNames = exclusions.value;
            excludedNames = new Set(state.excludedNames.split(/\r?\n/).map(normalizeName).filter(Boolean));
            cancel('Lista wykluczeń zapisana.');
            save();
        });
        for (const input of root.querySelectorAll('input')) {
            input.checked = state[input.dataset.option];
            input.addEventListener('change', () => {
                state[input.dataset.option] = input.checked;
                if (input.dataset.option === 'automatic' && !input.checked) cancel('Automatyczne łączenie wyłączone.');
                save();
            });
        }
        root.querySelector('.merge').addEventListener('click', () => { void run(true); });
        root.querySelector('.stop').addEventListener('click', () => { cancel(); depotAddon?.stop(); });
        const gear = root.querySelector('.gear');
        gear.addEventListener('click', () => { state.collapsed = !state.collapsed; renderPanel(); save(); });
        gear.addEventListener('contextmenu', event => { event.preventDefault(); state.collapsed = true; renderPanel(); save(); });
        let drag = null;
        const header = root.querySelector('header');
        header.addEventListener('pointerdown', event => {
            if (event.button !== 0 || event.target.closest('button')) return;
            drag = { x: event.clientX, y: event.clientY, right: state.right, top: state.top }; header.setPointerCapture(event.pointerId);
        });
        header.addEventListener('pointermove', event => {
            if (!drag) return;
            state.right = drag.right + drag.x - event.clientX; state.top = drag.top + event.clientY - drag.y; place();
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(type, () => { if (drag) { drag = null; save(); } });
        doc.body.append(host); renderPanel();
        depotAddon = startDepoPlus({mount:depotView,onStatus:report,onOpen:openDepot,onBusy:renderBusy});
    }
    function tick() { if (!disposed) { attachParser(); mount(); } }
    function destroy(event) {
        if (disposed || event?.persisted) return;
        disposed = true; depotAddon?.destroy(); cancel(); page.clearInterval(poll); page.clearTimeout(toastTimer); detachParser();
        host?.remove(); toastHost?.remove(); items.clear(); deleted.clear();
        page.removeEventListener('resize', renderPanel); page.removeEventListener('pagehide', destroy);
        if (page[INSTANCE]?.destroy === destroy) delete page[INSTANCE];
        if (page[LEGACY_INSTANCE]?.destroy === destroy) delete page[LEGACY_INSTANCE];
    }
    page[INSTANCE] = { destroy, get busy() { return busy; } };
    page[LEGACY_INSTANCE] = page[INSTANCE];
    page.addEventListener('resize', renderPanel); page.addEventListener('pagehide', destroy);
    tick();
    if (saved?.exclusionDefaultsVersion !== 1) save();
    poll = page.setInterval(tick, 200);
})();

    }
});
