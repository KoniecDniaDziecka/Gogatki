// Alerty+ 1.2.2 — Level Up Alert, Status Alert, No More Alerts i Forget Me Not (Maddonz, Barlag).
GogatkiRuntime.register({
  id: 'alerts',
  name: 'Alerty+',
  description: 'Poziom, statusy w walce, zwykłe alerty i przypomnienie o wyczerpaniu.',
  start() {
    const window = unsafeWindow;
    const document = window.document;
// Źródło logiki: margonem-sources/maddonz.original.js, moduły
// LevelUpAlert, StatusAlert, NoMoreAlerts i ForgetMeNot. Autorstwo oryginału: Barlag.
// Samodzielna adaptacja: bez Vue, menedżera i pozostałych modułów Maddonza.
(() => {
  'use strict';

  const INSTANCE = Symbol.for('gogatki.alerts.instance');
  if (window[INSTANCE]) return;
  window[INSTANCE] = true;

  const STORAGE = 'alerts:global:v1';
  const LEGACY_STORAGE = 'gogatki.alerts.v1';
  const defaults = {
    level: true, status: true, noMore: true, forgetMeNot: true, mute: false, audio: '',
    statuses: { lastHeal: true, curse: true, blind: true, distract: true },
    collapsed: false, settings: false, right: 16, top: 160,
  };
  const names = {
    lastHeal: 'Ostatni ratunek', curse: 'Klątwa',
    blind: 'Oślepienie', distract: 'Wytrącenie z równowagi',
  };
  let settings = readSettings();
  let lastLevelWarning = null;
  let lastHero = null;
  let lastLevel = null;
  let panel;
  let root;
  let audio;
  const hooks = new WeakMap();
  const hookRemovers = [];
  let disposed = false;
  let reminderBusy = false, reminderAttempt = 0, reminderEpoch = 0, reminderCharacter = null;
  let reminderPending = null, reminderDialog = null, reminderDialogResolve = null;
  let reminderStatus = '';
  const alertSelector = '#alert,#mAlert,.mAlert,.m-alert,.mAlert-layer,.mAlert-mobile-layer,.mAlert-layer .c-window,.mAlert-mobile-layer .c-window,.mAlert-layer .window,.mAlert-mobile-layer .window';
  const alertControls = 'button,input[type=button],input[type=submit],[role=button],.button,.btn';
  const alertClose = '.close-button,.closeButton,.close,[data-action=close],[aria-label="Zamknij"],[aria-label="Close"]';
  const protectedAlerts = new WeakSet(), convertedAlerts = new Map();

  function alertRoots() { return [...document.querySelectorAll(alertSelector)]; }

  function visibleAlert(node) {
    return node.isConnected && node.getClientRects().length > 0 && window.getComputedStyle(node).visibility !== 'hidden';
  }

  function openAlertText(node) {
    // Read text without cloning live images or executing HTML from the alert.
    if (node.nodeType === 3) return node.nodeValue;
    if (node.nodeType !== 1 || node.matches('script,style,template,' + alertControls + ',.header-label,.close-button-corner-decor,.window-controlls')) return '';
    if (node.tagName === 'BR') return '\n';
    const text = [...node.childNodes].map(openAlertText).join('');
    if (node.matches('strong,b')) return '[b]' + text + '[/b]';
    return text + (node.matches('p,div,li,section') ? '\n' : '');
  }

  function convertOpenAlerts() {
    if (disposed || !settings.noMore || typeof window.message !== 'function') return;
    for (const node of convertedAlerts.keys()) if (!visibleAlert(node)) convertedAlerts.delete(node);
    const roots = alertRoots();
    for (const node of roots) {
      // The layer and its window can both match: process the innermost window once.
      if (node.querySelector(alertSelector) || !visibleAlert(node) || protectedAlerts.has(node)) continue;
      if (node.matches('.question,.confirm,.confirmation,[data-confirm],[data-callback]') ||
          [...node.attributes].some(attr => /^(data-type|data-mode|data-alert-type)$/.test(attr.name) && /question|confirm|prompt|input/i.test(attr.value)) ||
          node.querySelector('input:not([type=hidden]):not([type=button]):not([type=submit]),select,textarea,[contenteditable=true]')) continue;
      const controls = [...node.querySelectorAll(alertControls)].filter(control => visibleAlert(control) && !control.parentElement?.closest(alertControls));
      const label = control => (control.value || control.textContent || '').trim().replace(/\s+/g,' ');
      const acknowledge = control => /^(ok|okej|zamknij|close)$/i.test(label(control));
      const close = controls.find(control => control.matches(alertClose) && !acknowledge(control));
      const actions = controls.filter(control => control !== close);
      if (actions.length !== 1 || !acknowledge(actions[0]) || actions[0].disabled || actions[0].getAttribute('aria-disabled') === 'true') continue;
      const content = node.querySelector('.mAlert-text,.mAlert-message,.mAlert-content,.alert-text,.alert-message,.alert-content,.message,.content') || node;
      const text = openAlertText(content).trim().replace(/\n{3,}/g,'\n\n');
      if (!text || /\?|\bczy\s+na\s+pewno\b/i.test(text) || convertedAlerts.get(node) === text) continue;
      const dismiss = close || actions[0];
      if (dismiss.disabled || dismiss.getAttribute('aria-disabled') === 'true') continue;
      try {
        if (!message(text)) continue;
        convertedAlerts.set(node,text);
        // Use the native close handler to release the game's modal lock/backdrop.
        dismiss.click();
        if (!visibleAlert(node)) convertedAlerts.delete(node);
      } catch (error) { console.error('[Alerty] Otwarte okno:', error); }
    }
  }

  function readSettings() {
    let saved;
    try { saved = GM_getValue(STORAGE, null); } catch { /* Spróbuj zapisu samodzielnego skryptu. */ }
    if (saved == null) {
      try { saved = JSON.parse(window.localStorage.getItem(LEGACY_STORAGE)); } catch { /* Pusty/uszkodzony zapis. */ }
    }
    const result = { ...defaults, statuses: { ...defaults.statuses } };
    if (!saved || typeof saved !== 'object') return result;
    for (const key of ['level', 'status', 'noMore', 'forgetMeNot', 'mute', 'collapsed', 'settings']) {
      if (typeof saved[key] === 'boolean') result[key] = saved[key];
    }
    for (const key of Object.keys(names)) {
      if (typeof saved.statuses?.[key] === 'boolean') result.statuses[key] = saved.statuses[key];
    }
    if (typeof saved.audio === 'string' && validAudio(saved.audio)) result.audio = saved.audio;
    for (const key of ['right', 'top']) {
      if (Number.isFinite(saved[key])) result[key] = saved[key];
    }
    return result;
  }

  function save() {
    try { GM_setValue(STORAGE, JSON.parse(JSON.stringify(settings))); } catch { /* Brak dostępu do pamięci. */ }
  }

  function validAudio(value) {
    if (!value) return true;
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }

  function hero() {
    return window.Engine?.hero?.d || window.hero;
  }

  function message(text) {
    if (typeof window.message !== 'function') return false;
    window.message(text);
    return true;
  }

  // Oryginał: próg 5%, wzór lvl^4 + 10, tylko dla ttl >= 1.
  function checkLevel() {
    const h = hero();
    if (!h) return;
    const level = Number(h.lvl);
    const exp = Number(h.exp);
    if (h.id !== lastHero || level !== lastLevel) {
      lastLevelWarning = null;
      lastHero = h.id;
      lastLevel = level;
    }
    if (!settings.level || !Number.isFinite(exp) || exp <= 0 ||
        !Number.isFinite(level) || level < 1 || !(Number(h.ttl) >= 1)) return;
    const next = Math.round(level ** 4 + 10);
    const previous = Math.round((level - 1) ** 4 + 10);
    const remaining = Number((100 - (exp - previous) / (next - previous) * 100).toFixed(2));
    if (remaining >= 0 && remaining <= 5 && remaining !== lastLevelWarning &&
        message(`[color=red]Pozostało ${remaining}% do następnego levela[/color]`)) {
      lastLevelWarning = remaining;
    }
  }

  function playSound() {
    if (settings.mute) return;
    const url = settings.audio || 'https://cronus.margonem.com/sounds/your_turn.mp3';
    if (!audio || audio.getAttribute('src') !== url) {
      audio?.pause();
      audio = document.createElement('audio');
      audio.src = url;
    }
    const gameVolume = window.Engine?.soundManager?.getDataSettingMainVolume?.() ??
      window.sound?.manager?.data?.volume ?? 50;
    audio.volume = Math.max(0, Math.min(100, Number(gameVolume) || 0)) / 100;
    audio.currentTime = 0;
    // Przeglądarka może wymagać wcześniejszego kliknięcia na stronie.
    try { audio.play()?.catch(() => {}); } catch { /* Nie blokuj obsługi walki. */ }
  }

  function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function checkBattle(battle) {
    if (!settings.status || !battle || battle.init || battle.endBattle || !Array.isArray(battle.m)) return;
    const h = hero();
    if (h?.id == null || !h.nick) return;
    const id = escapeRegex(h.id);
    const patterns = {
      lastHeal: new RegExp('legbon_lastheal=\\d*,' + escapeRegex(h.nick) + '(?=$|[;,:])'),
      curse: new RegExp('^\\d*=\\d*;' + id + '=.*?\\+legbon_curse'),
      blind: new RegExp('^' + id + '=.*?-legbon_glare'),
      distract: new RegExp('^\\d*=\\d*;' + id + '=.*?\\+distract'),
    };
    for (const line of battle.m) {
      if (typeof line !== 'string') continue;
      for (const key of Object.keys(names)) {
        if (settings.statuses[key] && patterns[key].test(line) &&
            !(key === 'distract' && line.includes('-evade'))) {
          message(`[color=red]Status: ${names[key]}[/color]`);
          playSound();
        }
      }
    }
  }

  function processPacket(packet) {
    if (!packet || typeof packet !== 'object') return;
    if (packet.h) checkLevel();
    if (packet.f) checkBattle(packet.f);
  }

  // Forget Me Not: oryginalne timeTickets, opt=1/2 i odstęp 8 godzin.
  function reminderIdentity() {
    const h = hero();
    return h?.id && h.clan ? `${window.location.host}:${h.id}:${h.clan?.id ?? h.clan}` : null;
  }

  function reminderKey() { return `alerts:forget-me-not:last:${window.location.host}:${hero()?.id}`; }

  function reminderModeKey() {
    return hero()?.id ? `alerts:exhaustion:mode:${window.location.host}:${hero().id}` : null;
  }

  function reminderMode() {
    const key = reminderModeKey();
    if (!key) return 0;
    let value;
    try { value = GM_getValue(key, 0); } catch {}
    return value === 1 || value === 2 ? value : 0;
  }

  function syncReminderMode() {
    if (!root) return;
    const option = reminderMode();
    for (const input of root.querySelectorAll('[data-reminder-option]')) {
      input.checked = Number(input.dataset.reminderOption) === option;
      input.disabled = !settings.forgetMeNot || !reminderModeKey();
    }
  }

  function lastReminder() {
    let value;
    try { value = GM_getValue(reminderKey(), null); } catch {}
    if (value == null) {
      try { value = Number(window.localStorage.getItem(`maddonz-extracted:forget-me-not:last:${window.location.host}:${hero()?.id}`)); } catch {}
    }
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function inBattle() { return Boolean((window.Engine?.lock || window.g?.lock)?.check?.('battle')); }

  function updateReminderStatus(text = reminderStatus) {
    reminderStatus = text;
    if (!root) return;
    root.querySelector('.reminder-status').textContent = text;
    root.querySelector('.check-reminder').disabled = !settings.forgetMeNot || reminderBusy;
    syncReminderMode();
  }

  function cancelReminder() {
    reminderEpoch++;
    reminderDialogResolve?.(null);
    reminderDialogResolve = null;
    reminderDialog?.remove(); reminderDialog = null;
    const error = Object.assign(new Error('Przypomnienie anulowane.'), { cancelled: true });
    reminderPending?.finish(error);
  }

  function requestClan(query, identity) {
    return new Promise((resolve, reject) => {
      if (disposed || !settings.forgetMeNot || identity !== reminderIdentity() || inBattle() || typeof window._g !== 'function') {
        reject(new Error('Zmiana wyczerpania jest dostępna poza walką, po załadowaniu gry.')); return;
      }
      let finished = false;
      const pending = { identity, finish(error, packet) {
        if (finished) return;
        finished = true; window.clearTimeout(pending.timer);
        if (reminderPending === pending) reminderPending = null;
        error ? reject(error) : resolve(packet);
      } };
      pending.timer = window.setTimeout(() => pending.finish(new Error('Brak odpowiedzi gry. Spróbuj ponownie.')), 15000);
      reminderPending = pending;
      try {
        window._g(query, packet => {
          if (!disposed && pending.identity === reminderIdentity() && packet && Object.hasOwn(packet, 'clan_skills')) pending.finish(null, packet);
        });
      } catch (error) { pending.finish(error); }
    });
  }

  function consumeClanPacket(packet) {
    if (!reminderPending || disposed || reminderPending.identity !== reminderIdentity()) return packet;
    if (!packet || typeof packet !== 'object' || !Object.hasOwn(packet, 'clan_skills')) return packet;
    // Nie otwieraj klanowego okna umiejętności w odpowiedzi na ciche sprawdzenie.
    const filtered = { ...packet }; delete filtered.clan_skills;
    reminderPending.finish(null, packet);
    return filtered;
  }

  function askReminder(identity) {
    return new Promise(resolve => {
      const previousFocus = document.activeElement;
      reminderDialog = document.createElement('div');
      reminderDialog.id = 'gogatki-alerts-reminder';
      reminderDialog.style.cssText = 'all:initial;position:fixed;z-index:2147483647;left:50%;top:25%;transform:translateX(-50%);';
      const dialogRoot = reminderDialog.attachShadow({ mode: 'open' });
      dialogRoot.innerHTML = `<style>
        :host{all:initial;color-scheme:dark}*{box-sizing:border-box}
        section{width:242px;max-width:calc(100vw - 16px);background:rgba(23,27,32,.82);border:1px solid #668298;border-radius:4px;color:#c7d0d9;font:12px/1.4 Arial,sans-serif;overflow:hidden}
        header{display:flex;align-items:center;justify-content:space-between;background:rgba(37,43,49,.9);color:#12c9bd;font-weight:bold;padding:2px 5px 2px 7px}p{margin:6px 7px}.actions{display:flex;gap:5px;padding:0 7px 7px}.actions button{flex:1;min-width:0}
        button{font:12px Arial,sans-serif;color:#c7d0d9;background:rgba(56,86,108,.9);border:1px solid #6d879a;border-radius:3px;padding:4px;cursor:pointer}button:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
        .close{display:flex;align-items:center;justify-content:center;width:20px;height:20px;padding:3px;border:0;background:transparent;color:#c7d0d9}.close:hover{background:#38566c}.close svg{display:block;width:14px;height:14px;pointer-events:none}
      </style><section role="dialog" aria-labelledby="reminder-title" aria-describedby="reminder-question"><header><span id="reminder-title">Wyczerpanie</span><button type="button" class="close" data-option="0" aria-label="Zamknij przypomnienie" title="Zamknij"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><p id="reminder-question">Zmienić wyczerpanie?</p><div class="actions"><button type="button" data-option="2">Zmniejsz</button><button type="button" data-option="1">Zwiększ</button></div></section>`;
      let settled = false;
      reminderDialogResolve = value => {
        if (settled) return; settled = true;
        const hadFocus = document.activeElement === reminderDialog;
        reminderDialog?.remove(); reminderDialog = null; reminderDialogResolve = null;
        if (hadFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
        resolve(value);
      };
      for (const button of dialogRoot.querySelectorAll('button')) button.addEventListener('click', () => {
        if (identity !== reminderIdentity() || !settings.forgetMeNot || disposed) return reminderDialogResolve?.(null);
        if (inBattle() && button.dataset.option !== '0') {
          dialogRoot.querySelector('p').textContent = 'Zakończ walkę, a następnie wybierz zmianę wyczerpania.'; return;
        }
        reminderDialogResolve?.(Number(button.dataset.option));
      });
      document.body.append(reminderDialog);
      dialogRoot.querySelector('button').focus({ preventScroll: true });
    });
  }

  async function checkReminder(force = false) {
    const identity = reminderIdentity();
    if (disposed || !settings.forgetMeNot || reminderBusy) return;
    if (!identity || inBattle() || typeof window._g !== 'function') {
      if (force) updateReminderStatus(!identity ? 'Zmiana wyczerpania wymaga klanu.' : 'Sprawdź ponownie po walce i załadowaniu gry.');
      return;
    }
    if (!force && (Date.now() - lastReminder() < 28800000 || Date.now() - reminderAttempt < 60000)) return;
    reminderBusy = true; reminderAttempt = Date.now();
    const epoch = reminderEpoch;
    const current = () => !disposed && settings.forgetMeNot && epoch === reminderEpoch && identity === reminderIdentity();
    updateReminderStatus('Sprawdzam wyczerpanie…');
    try {
      const packet = await requestClan('clan&a=skills_show', identity);
      if (!current()) return;
      const skills = packet.clan_skills;
      if (!skills?.quest_bonuses?.timeTickets?.lvl || !skills.quest_bonuses_use || skills.quest_bonuses_use.timeTickets) {
        updateReminderStatus('Zmiana wyczerpania jest niedostępna lub została już wykorzystana.'); return;
      }
      let option = reminderMode();
      if (!option) {
        updateReminderStatus('Wybierz zmianę wyczerpania w przypomnieniu.');
        option = await askReminder(identity);
      } else updateReminderStatus(option === 2 ? 'Automatycznie zmniejszam wyczerpanie…' : 'Automatycznie zwiększam wyczerpanie…');
      if (option == null || !current()) return;
      if (option) {
        const result = await requestClan('clan&a=skills_use&name=timeTickets&opt=' + option, identity);
        if (!current()) return;
        if (!result.clan_skills?.quest_bonuses_use?.timeTickets) throw new Error('Gra nie potwierdziła zmiany wyczerpania. Spróbuj ponownie.');
      }
      try { GM_setValue(reminderKey(), Date.now()); } catch {}
      updateReminderStatus(option ? 'Wysłano zmianę wyczerpania.' : 'Kolejne przypomnienie za 8 godzin.');
    } catch (error) {
      if (current() && !error.cancelled) updateReminderStatus(error.message);
    } finally { reminderBusy = false; updateReminderStatus(); }
  }

  // Zachowaj kontekst, wynik i wyjątki funkcji gry. Błędy dodatku nie przerywają gry.
  function hook(owner, key, factory) {
    const current = owner?.[key];
    if (typeof current !== 'function') return;
    let installed = hooks.get(owner);
    if (!installed) { installed = new Map(); hooks.set(owner, installed); }
    // Nie owijaj ponownie, również gdy inny dodatek opakował już naszą funkcję.
    if (installed.has(key)) return;
    const wrapped = factory(current);
    try {
      owner[key] = wrapped;
      if (owner[key] === wrapped) {
        installed.set(key, wrapped);
        hookRemovers.push(() => { if (owner[key] === wrapped) owner[key] = current; });
      }
    } catch { /* Funkcja chwilowo niedostępna do podmiany. */ }
  }

  function packetHook(original) {
    return function (...args) {
      if (!disposed && reminderPending) try {
        const packet = typeof args[0] === 'string' ? JSON.parse(args[0]) : args[0];
        const filtered = consumeClanPacket(packet);
        if (filtered !== packet) args[0] = typeof args[0] === 'string' ? JSON.stringify(filtered) : filtered;
      } catch (error) { console.error('[Alerty]', error); }
      const result = Reflect.apply(original, this, args);
      try { if (!disposed) processPacket(args[0]); } catch (error) { console.error('[Alerty]', error); }
      return result;
    };
  }

  function alertHook(original) {
    return function (...args) {
      if (disposed) return Reflect.apply(original, this, args);
      const supplied = args.filter(value => value !== undefined);
      const informational = supplied.length === 1 || (supplied.length === 2 && supplied[1] === false);
      if (!disposed && settings.noMore && informational && typeof args[0] === 'string') {
        const text = args[0].replace(/<br\s*\/?\s*>/gi, '\n')
          .replace(/<strong>/gi, '[b]').replace(/<\/strong>/gi, '[/b]');
        try { if (message(text)) return; } catch (error) { console.error('[Alerty]', error); }
      }
      // Preserve callbacks/prompts even if their native layout has just one OK button.
      let before;
      try { before = new Map(alertRoots().map(node => [node,node.innerHTML + node.getAttribute('style')])); }
      catch (error) { console.error('[Alerty] Stan okien:', error); }
      const result = Reflect.apply(original, this, args);
      try { if (before) for (const node of alertRoots()) if (!before.has(node) || before.get(node) !== node.innerHTML + node.getAttribute('style')) {
        if (informational) protectedAlerts.delete(node);
        else protectedAlerts.add(node);
        convertedAlerts.delete(node);
      } } catch (error) { console.error('[Alerty] Stan okien:', error); }
      return result;
    };
  }

  function connect() {
    if (disposed || !document.body) return;
    hook(window, 'mAlert', alertHook);
    convertOpenAlerts();
    if (!hero()?.id) return;
    hook(window.Engine?.communication, 'parseJSON', packetHook);
    if (!window.Engine?.communication) hook(window, 'parseInput', packetHook);
    if (!panel) {
      createPanel();
      try { checkLevel(); } catch (error) { console.error('[Alerty]', error); }
    }
    const identity = reminderIdentity() ?? reminderModeKey();
    if (identity !== reminderCharacter) {
      cancelReminder(); reminderCharacter = identity; reminderAttempt = 0; updateReminderStatus('');
    }
    void checkReminder();
  }

  function icon(kind) {
    const paths = kind === 'gear'
      ? '<path d="m9 3 .6-1h4.8l.6 1 .5 2 1.7 1 2-.6 1.2 2.1-1.4 1.5v2l1.4 1.5-1.2 2.1-2-.6-1.7 1-.5 2-.6 1H9l-.6-1-.5-2-1.7-1-2 .6L3 12.5 4.4 11V9L3 7.5l1.2-2.1 2 .6 1.7-1Z"/><circle cx="12" cy="10" r="3"/>'
      : '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9Zm4 12h4"/>';
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  }

  function createPanel() {
    panel = document.createElement('div');
    panel.id = 'gogatki-alerts';
    panel.style.cssText = 'all:initial;position:fixed;z-index:2147483000;display:block;';
    root = panel.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host{all:initial;color-scheme:dark;font:12px Arial,sans-serif;color:#c7d0d9}
        *{box-sizing:border-box} [hidden]{display:none!important}
        .panel{font:12px Arial,sans-serif;color:#c7d0d9;width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
        header{display:flex;align-items:center;justify-content:space-between;height:28px;background:#252b31;cursor:move;touch-action:none;user-select:none}
        .name{padding-left:9px;font-weight:bold;color:#12c9bd}
        button{display:inline-flex;align-items:center;justify-content:center;background:#38566c;border:1px solid #6d879a;border-radius:3px;color:#c7d0d9;font:12px Arial,sans-serif;cursor:pointer;min-height:26px}
        .gear{width:26px;height:26px;min-height:0;padding:4px;border:0;background:transparent;color:#12c9bd}
        svg{display:block;width:18px;height:18px;flex-shrink:0}
        button:focus-visible,input:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
        main{padding:8px;display:grid;gap:7px;max-height:calc(100vh - 34px);overflow:auto}
        .tile{background:#252b31;padding:7px;border-radius:3px}
        label{display:flex;align-items:center;gap:7px;cursor:pointer}
        .module{font-weight:bold;color:#12c9bd}
        small{display:block;font-size:11px;line-height:1.4;color:#b1c0cb;margin:4px 0 0 21px}
        input[type=checkbox]{appearance:none;display:grid;place-content:center;flex:0 0 14px;width:14px;height:14px;margin:0;border:1px solid #668298;border-radius:2px;background:#171b20}
        input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}
        .reminder-modes{display:grid;gap:6px;margin:7px 0 0 21px;font-size:11px}
        .options{display:grid;gap:8px;padding:8px 0 0;border-top:1px solid #668298}
        .audio-label{display:grid;gap:5px}
        input[type=url]{width:100%;min-width:0;background:#252b31;border:1px solid #668298;border-radius:3px;padding:6px;color:#c7d0d9;font:12px Arial,sans-serif}
        .hint{margin:0;color:#b1c0cb;font-size:11px;line-height:1.4}
        .collapsed{width:var(--launcher-size);height:var(--launcher-size)}
        .collapsed header{height:100%;justify-content:center;cursor:move}
        .collapsed .gear{width:100%;height:100%}
        .collapsed .name,.collapsed main{display:none}
      </style>
      <section class="panel" aria-label="Alerty+">
        <header><span class="name">Alerty+</span><button class="gear" type="button" aria-label="Pokaż opcje alertów" title="LPM: opcje · PPM: zwiń">${icon('gear')}</button></header>
        <main>
          <div class="tile"><label class="module"><input type="checkbox" data-key="level">Level Up</label><small>Ostrzega, gdy zostaje 5% lub mniej do poziomu.</small></div>
          <div class="tile"><label class="module"><input type="checkbox" data-key="status">Status</label><small>Wiadomość i dźwięk o efektach w walce.</small></div>
          <div class="tile"><label class="module"><input type="checkbox" data-key="noMore">No More</label><small>Zwykłe alerty jako wiadomości. Pytania pozostają.</small></div>
          <div class="tile"><label class="module"><input type="checkbox" data-key="forgetMeNot">Wyczerpanie</label><small>Klanowa zmiana wyczerpania co 8 godzin.</small><div class="reminder-modes"><label><input type="checkbox" data-reminder-option="2">Automatycznie zmniejsz</label><label><input type="checkbox" data-reminder-option="1">Automatycznie zwiększ</label></div><small>Wybór dla tej postaci. Bez zaznaczenia pojawi się pytanie. Automatyka działa, gdy umiejętność klanowa jest dostępna.</small><button class="check-reminder" type="button">Sprawdź wyczerpanie</button><small class="reminder-status" role="status"></small></div>
          <div class="options" hidden>
            ${Object.entries(names).map(([key, name]) => `<label><input type="checkbox" data-status="${key}">${name}</label>`).join('')}
            <label><input type="checkbox" data-key="mute">Wycisz dźwięk statusów</label>
            <label class="audio-label">Własny dźwięk (link HTTPS)<input type="url" placeholder="Puste = domyślny dźwięk" aria-label="Adres własnego dźwięku" value=""></label>
            <button class="test-audio" type="button">Odtwórz dźwięk</button>
            <p class="hint">Przeciągnij nagłówek, aby przenieść panel. PPM na zębatce zwija go do ikony.</p>
          </div>
        </main>
      </section>`;
    document.body.appendChild(panel);
    for (const input of root.querySelectorAll('input[data-key],input[data-status]')) {
      const key = input.dataset.key;
      const status = input.dataset.status;
      input.checked = status ? settings.statuses[status] : settings[key];
      input.addEventListener('change', () => {
        if (status) settings.statuses[status] = input.checked;
        else settings[key] = input.checked;
        if (key === 'forgetMeNot') {
          if (!settings.forgetMeNot) { cancelReminder(); updateReminderStatus(''); }
          else { reminderAttempt = 0; void checkReminder(); }
          updateReminderStatus();
        }
        if (key === 'noMore' && settings.noMore) convertOpenAlerts();
        save();
      });
    }
    for (const input of root.querySelectorAll('[data-reminder-option]')) input.addEventListener('change', () => {
      const key = reminderModeKey();
      if (!key) { syncReminderMode(); return; }
      const option = input.checked ? Number(input.dataset.reminderOption) : 0;
      try { GM_setValue(key, option); } catch {}
      cancelReminder(); reminderAttempt = 0;
      updateReminderStatus(option ? 'Zapisano automatyczną zmianę wyczerpania dla tej postaci.' : 'Włączono pytanie o zmianę wyczerpania dla tej postaci.');
      void checkReminder();
    });
    root.querySelector('.check-reminder').addEventListener('click', () => { void checkReminder(true); });
    updateReminderStatus();
    const urlInput = root.querySelector('input[type=url]');
    urlInput.value = settings.audio;
    urlInput.addEventListener('input', () => {
      const value = urlInput.value.trim();
      urlInput.setCustomValidity(validAudio(value) ? '' : 'Podaj pełny adres HTTPS.');
      if (validAudio(value)) { settings.audio = value; save(); }
    });
    root.querySelector('.test-audio').addEventListener('click', () => {
      if (urlInput.reportValidity()) playSound();
    });
    const gear = root.querySelector('.gear');
    let dragged = false;
    gear.addEventListener('click', () => {
      if (dragged) return;
      if (settings.collapsed) settings.collapsed = false;
      else settings.settings = !settings.settings;
      render();
      save();
    });
    gear.addEventListener('contextmenu', event => {
      event.preventDefault();
      settings.collapsed = !settings.collapsed;
      render();
      save();
    });
    const header = root.querySelector('header');
    let drag;
    header.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      dragged = false;
      drag = { x: event.clientX, y: event.clientY, right: settings.right, top: settings.top };
      if (!gear.contains(event.target)) header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!dragged && Math.hypot(dx, dy) < 4) return;
      dragged = true;
      if (!header.hasPointerCapture(event.pointerId)) header.setPointerCapture(event.pointerId);
      settings.right = drag.right - dx;
      settings.top = drag.top + dy;
      clampPosition();
    });
    const endDrag = () => { if (drag) { drag = null; save(); } };
    header.addEventListener('pointerup', endDrag);
    header.addEventListener('pointercancel', endDrag);
    header.addEventListener('lostpointercapture', endDrag);
    window.addEventListener('resize', onResize);
    render();
  }

  function launcherSize() {
    // Gogatki mogą przechowywać kafelek we własnym Shadow DOM.
    const search = tree => {
      for (const launcher of tree.querySelectorAll('.launcher')) {
        const height = launcher.getBoundingClientRect().height;
        if (height > 0 && height <= 100) return height;
      }
      for (const element of tree.querySelectorAll('*')) {
        if (element !== panel && element.shadowRoot) {
          const height = search(element.shadowRoot);
          if (height) return height;
        }
      }
      return 0;
    };
    return search(document) || 28;
  }

  function render() {
    const section = root.querySelector('.panel');
    panel.style.setProperty('--launcher-size', `${launcherSize()}px`);
    section.classList.toggle('collapsed', settings.collapsed);
    root.querySelector('.options').hidden = !settings.settings;
    const gear = root.querySelector('.gear');
    gear.innerHTML = icon(settings.collapsed ? 'bell' : 'gear');
    gear.setAttribute('aria-label', settings.collapsed ? 'Rozwiń Alerty+' : 'Pokaż lub schowaj opcje alertów');
    gear.setAttribute('aria-expanded', String(!settings.collapsed && settings.settings));
    clampPosition();
  }

  function clampPosition() {
    if (window.__gogatkiTileDock?.isDocked(panel)) return;
    const rect = panel.getBoundingClientRect();
    settings.right = Math.max(0, Math.min(settings.right, window.innerWidth - rect.width));
    settings.top = Math.max(0, Math.min(settings.top, window.innerHeight - rect.height));
    panel.style.right = `${settings.right}px`;
    panel.style.top = `${settings.top}px`;
  }

  function onResize() { render(); save(); }

  function cleanup() {
    if (disposed) return;
    disposed = true;
    cancelReminder();
    window.clearInterval(timer);
    window.removeEventListener('resize', onResize);
    for (const remove of hookRemovers.reverse()) {
      try { remove(); } catch { /* Inny dodatek może blokować podmianę. */ }
    }
    audio?.pause();
    convertedAlerts.clear();
    panel?.remove();
    delete window[INSTANCE];
  }

  connect();
  save(); // Przenieś ewentualny zapis samodzielnego skryptu do pamięci Gogatków.
  // Funkcje gry bywają dostępne dopiero po uruchomieniu dodatków.
  const timer = window.setInterval(connect, 1000);
  window.addEventListener('pagehide', cleanup, { once: true });
})();

  }
});
