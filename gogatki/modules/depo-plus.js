// Depo+ 1.3.1 — duplicate finder with bag matching and sequential withdrawal.
GogatkiRuntime.register({
  id: 'depo-plus', name: 'Depo+', description: 'Duplikaty w depozycie i wyjmowanie grup do torby.',
  start() {
    'use strict';
    const w = unsafeWindow, doc = w.document, KEY = 'depo-plus:global:v1';
    if (w.top !== w.self || w.__gogatkiDepoPlus) return;
    let saved;
    try { saved = GM_getValue(KEY, {}); } catch { saved = {}; }
    const state = { right: 20, top: 180, collapsed: true, exact: false, onlyMergeable: false };
    for (const key of ['right', 'top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
    for (const key of ['collapsed', 'exact', 'onlyMergeable']) if (typeof saved?.[key] === 'boolean') state[key] = saved[key];
    const cache = new Map(), hooks = [];
    let disposed = false, profile = null, engine = null, scanned = false, timer = null, refreshTimer = null, signature = '';
    let batch = null, transfer = null;
    const identity = () => w.location.hostname + ':' + (w.Engine?.hero?.d?.id || w.hero?.id || '');
    const nameKey = value => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');
    const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M3 11h8M3 11v9h9M8 4v7M14 4v5"/><circle cx="16" cy="15" r="4"/><path d="m19 18 3 3"/></svg>';
    const host = doc.createElement('div'); host.id = 'gogatki-depo-plus';
    host.style.cssText = 'position:fixed;z-index:2147483000';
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
      .actions{display:flex;gap:5px}.scan{flex:1}.take{margin:5px 0}.operation{color:#12c9bd}p{margin:6px 0;color:#b1c0cb;font-size:11px;overflow-wrap:anywhere}.results{max-height:330px;overflow:auto}.results:empty{display:none}
      details{border-top:1px solid #66829855;padding:5px 0}summary{cursor:pointer;display:flex;align-items:center;gap:7px;list-style:none}summary::marker{content:''}.item-icon{width:32px;height:32px;flex:none;display:grid;place-items:center;color:#12c9bd}.item-icon img{width:32px;height:32px;object-fit:contain}.item-info{flex:1;min-width:0;overflow-wrap:anywhere}.item-name,.merge-note{display:block}.merge-note{font-size:11px;color:#b1c0cb}.merge-note[data-mergeable=true]{color:#12c9bd}.count{color:#12c9bd;white-space:nowrap}ul{padding:0 0 0 20px;margin:5px 0;color:#b1c0cb;font-size:11px}li{margin:4px 0}
      main,.results{scrollbar-width:thin;scrollbar-color:#668298 #171b20}::-webkit-scrollbar{width:7px}::-webkit-scrollbar-track{background:#171b20}::-webkit-scrollbar-thumb{background:#668298;border:2px solid #171b20;border-radius:4px}
      .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
    </style><section class="panel"><header><strong>Depo+</strong><button class="gear" type="button" title="LPM: rozwiń · PPM: zwiń" aria-label="Depo+ — rozwiń lub zwiń">${icon}</button></header>
      <main><div class="actions"><button class="scan" type="button">Szukaj duplikatów</button><button class="stop" type="button" hidden>Stop</button></div><p class="operation" role="status" hidden></p><label class="search">Szukaj nazwy<input type="search" maxlength="120" placeholder="Nazwa przedmiotu"></label><label><input class="exact" type="checkbox"> Tylko identyczne właściwości</label><label><input class="mergeable" type="checkbox"> Tylko do połączenia</label><p class="status" role="status">Otwórz depozyt i wyszukaj duplikaty.</p><p class="scope">PPM na grupie wyjmuje jej przedmioty do torby. Wyniki obejmują dane wczytane przez grę; brakującą zakładkę otwórz i ponów wyszukiwanie.</p><div class="results"></div></main></section>`;
    const status = root.querySelector('.status'), results = root.querySelector('.results'), scanButton = root.querySelector('.scan');
    const exact = root.querySelector('.exact'), search = root.querySelector('input[type=search]'); exact.checked = state.exact;
    const mergeable = root.querySelector('.mergeable'); mergeable.checked = state.onlyMergeable;
    const operation = root.querySelector('.operation'), stopButton = root.querySelector('.stop');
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
      if (profile !== next || engine !== w.Engine) { stopBatch('Zmieniono postać lub silnik gry. Wyjmowanie zatrzymane.'); cache.clear(); results.replaceChildren(); scanned = false; signature = ''; profile = next; engine = w.Engine; status.textContent = 'Otwórz depozyt i wyszukaj duplikaty.'; }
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
        let result;
        try { result = Reflect.apply(original, this, args); }
        catch (error) { transfer?.reject(Error('Błąd odczytu odpowiedzi gry. Sprawdź ostatnie wyjęcie.')); throw error; }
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
    function sayOperation(message) { operation.textContent = message; operation.hidden = !message; }
    function transferControls() {
      scanButton.disabled = !!batch || !depotOpen(); search.disabled = exact.disabled = mergeable.disabled = !!batch;
      stopButton.hidden = !batch;
      for (const button of root.querySelectorAll('.take')) button.disabled = !!batch;
    }
    function stopBatch(message) {
      if (!batch) return;
      batch.cancelled = true;
      if (transfer) transfer.reject(Error(message));
      if (batch.delayEnd) batch.delayEnd();
      sayOperation(message);
    }
    function assertBatch(run) {
      if (disposed || batch !== run || run.cancelled) throw Error('Wyjmowanie zatrzymane.');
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
      const patch = updates?.find(([id, value]) => Number(value?.id ?? id) === entry.item.id)?.[1];
      if (!patch) return;
      const current = readItem(patch, entry.item.id);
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
        const timer = w.setTimeout(finish, 150);
        function finish() { w.clearTimeout(timer); run.delayEnd = null; resolve(); }
        run.delayEnd = finish;
      });
    }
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
      syncIdentity(); attachParser();
      const open = depotOpen(); scanButton.disabled = !!batch || !open;
      if (batch && (!open || (w.Engine?.lock || w.g?.lock)?.check?.('battle'))) stopBatch('Depozyt zamknięty lub rozpoczęła się walka. Wyjmowanie zatrzymane.');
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
      if (w.__gogatkiTileDock?.isDocked(host)) return;
      state.right = Math.max(0, Math.min(state.right, Math.max(0, w.innerWidth - host.offsetWidth)));
      state.top = Math.max(0, Math.min(state.top, Math.max(0, w.innerHeight - host.offsetHeight)));
      host.style.right = state.right + 'px'; host.style.top = state.top + 'px';
    }
    function layout() {
      const tile = doc.querySelector('#gogatek-panel')?.shadowRoot?.querySelector('.launcher')?.getBoundingClientRect().height || 28;
      root.querySelector('.panel').style.setProperty('--tile', tile + 'px');
      root.querySelector('.panel').classList.toggle('collapsed', state.collapsed);
      root.querySelector('.gear').setAttribute('aria-expanded', String(!state.collapsed)); place();
    }
    scanButton.addEventListener('click', () => { scanned = true; refresh(true); });
    search.addEventListener('input', () => refresh(true));
    exact.addEventListener('change', () => { state.exact = exact.checked; save(); refresh(true); });
    mergeable.addEventListener('change', () => { state.onlyMergeable = mergeable.checked; save(); refresh(true); });
    stopButton.addEventListener('click', () => stopBatch('Zatrzymano. Wysłane wyjęcie może jeszcze zostać wykonane przez grę.'));
    const gear = root.querySelector('.gear');
    gear.addEventListener('click', () => { state.collapsed = !state.collapsed; layout(); save(); });
    gear.addEventListener('contextmenu', event => { event.preventDefault(); state.collapsed = true; layout(); save(); });
    const header = root.querySelector('header'); let drag = null;
    header.addEventListener('pointerdown', event => { if (event.button !== 0 || event.target.closest('button')) return; drag = { x: event.clientX, y: event.clientY, right: state.right, top: state.top }; header.setPointerCapture(event.pointerId); });
    header.addEventListener('pointermove', event => { if (!drag) return; state.right = drag.right + drag.x - event.clientX; state.top = drag.top + event.clientY - drag.y; place(); });
    const endDrag = () => { if (drag) { drag = null; save(); } };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(type, endDrag);
    function destroy(event) {
      if (disposed || event?.persisted) return; stopBatch('Wyjmowanie zatrzymane.'); disposed = true; w.clearInterval(timer); w.clearTimeout(refreshTimer);
      for (const hook of hooks.reverse()) if (hook.owner[hook.key] === hook.wrapper) hook.owner[hook.key] = hook.original;
      cache.clear(); host.remove(); w.removeEventListener('resize', layout); w.removeEventListener('pagehide', destroy);
      if (w.__gogatkiDepoPlus?.destroy === destroy) delete w.__gogatkiDepoPlus;
    }
    w.__gogatkiDepoPlus = { destroy };
    doc.body.append(host); syncIdentity(); attachParser(); layout(); refresh();
    timer = w.setInterval(refresh, 1000);
    w.addEventListener('resize', layout); w.addEventListener('pagehide', destroy);
  }
});
