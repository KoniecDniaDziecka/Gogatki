// GOGATKI-NATIVE-WINDOWS-BEGIN
// Gogatki native windows. Uses Margonem/MargoLab DOM classes; game and theme CSS own the skin.
(() => {
 'use strict';
 const w=unsafeWindow,doc=w.document;
 if(w.GogatkiWindows?.version>=1)return;
 const surfaces=new WeakMap(),styled=new WeakMap(),decorated=new WeakSet();let serial=0;
 const legacy={
  'standalone-fullmetal':{control:'[data-min]',event:'contextmenu'},
  'standalone-loot-filter':{control:'[data-settings]',event:'click'},
  'wolacz-global-panel':{control:'[aria-label="Uchwyt do przesuwania przycisku"]',event:'contextmenu'}
 };
 const selector=Object.keys(legacy).map(id=>'#'+id).join(',');
 const cosmetic=/^(?:all|color|background(?:-.+)?|border(?:-.+)?|box-shadow|text-shadow|font(?:-.+)?|letter-spacing|accent-color|appearance|-webkit-appearance|-webkit-text-.+|scrollbar-color|color-scheme|content|fill|stroke)$/;
 const palette=/#(?:171b20|252b31|668298|12c9bd|c7d0d9|b1c0cb|38566c|6d879a|171719\w*|dce6ee|c0ced8|edf3f7|eee)(?![\da-f])/i;
 function root(host){return host?.__gogatkiSurface||host?.shadowRoot||null}
 function addClasses(node,...names){const missing=names.filter(name=>!node.classList.contains(name));if(missing.length)node.classList.add(...missing)}
 function styleText(text,host,scoped){
  const sheet=new w.CSSStyleSheet();try{sheet.replaceSync(text)}catch{return ''}
  const hostSelector='#'+w.CSS.escape(host.id),surfaceSelector=hostSelector+' > [data-gogatki-surface]';
  function rules(list){let layout='',skin='';
   for(const rule of list){
    if(rule.type===w.CSSRule.STYLE_RULE){
     if(/(?:input|\.info-icon)[^,{]*::?(?:before|after)/.test(rule.selectorText))continue;
     let selected=rule.selectorText;
     if(scoped)selected=selected.split(/,(?![^()]*\))/).map(part=>{
      part=part.trim();if(part.includes(hostSelector))return part;if(part.includes(':host'))return part.replace(/:host\(([^)]+)\)/g,hostSelector+'$1').replaceAll(':host',hostSelector);
      return surfaceSelector+' '+part;
     }).join(',');
     let geometry='',appearance='';
     for(const property of rule.style){
      const value=rule.style.getPropertyValue(property),priority=rule.style.getPropertyPriority(property);
      if(cosmetic.test(property)){
       if(/input(?:\[type[=\s"']*checkbox|:checked)/.test(rule.selectorText))continue;
       if(property!=='all')appearance+=property+':'+value+';';
      }else geometry+=property+':'+value+(priority?'!important':'')+';';
     }
     if(geometry)layout+=selected+'{'+geometry+'}';
     if(appearance){if(/\.launcher|\.gear|#gear|\.q-control|\.strategy-control|\.auto-active|\.collapsed/.test(rule.selectorText))layout+=selected+'{'+appearance+'}';else skin+=selected+'{'+appearance+'}'}
    }else if(rule.type===w.CSSRule.MEDIA_RULE||rule.type===w.CSSRule.SUPPORTS_RULE){
     const nested=rules(rule.cssRules),at=rule.cssText.slice(0,rule.cssText.indexOf('{'));
     if(nested.layout)layout+=at+'{'+nested.layout+'}';if(nested.skin)skin+=at+'{'+nested.skin+'}';
    }else layout+=rule.cssText;
   }return{layout,skin};
  }
  const result=rules(sheet.cssRules);
  return '@layer gogatki-native-layout-skin {'+result.skin+'}\n'+result.layout;
 }
 function scopeStyles(surface,host){
  for(const style of surface.querySelectorAll('style')){
   if(styled.get(style)===style.textContent)continue;
   const next=styleText(style.textContent,host,true);style.textContent=next;styled.set(style,next);
  }
 }
 function isCompact(host,panel){return panel.classList.contains('collapsed')||host.dataset.compact==='true'}
 function close(host,panel,header){
  const overrides={
   'smart-autofight-standalone':{control:'.q-control',event:'click'},
   'gogatki-proximity-build':{control:'.gear',event:'click'},
   'gogatki-mapa-plus-settings':{control:'.toggle',event:'click'},
   'spell-trigger-battle-queue':{host:doc.getElementById('spell-trigger-standalone'),control:'.strategy-control',event:'contextmenu'}
  };
  const config=overrides[host.id]||legacy[host.id]||{},owner=config.host||host;
  const controlSelector=config.control||'.gear,#gear,.q-control,.strategy-control,.control,[data-settings]';
  const control=(root(owner)||owner).querySelector(controlSelector);
  if(control){
   const type=config.event||'contextmenu';
   control.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true}));
  }else if(panel.matches('[role="dialog"]')||host.id.includes('claim'))host.hidden=true;
  else host.hidden=true;
 }
 function frame(host,panel){
  let header=panel.querySelector(':scope > header,:scope > .header-label-positioner');
  if(!header&&host.id==='wolacz-global-panel'){
   header=doc.createElement('header');header.className='gogatki-legacy-header';header.innerHTML='<strong>Wołacz Kolosy</strong>';panel.append(header);
   header.addEventListener('pointerdown',event=>{if(event.button===0&&!event.target.closest('button'))panel.querySelector(legacy[host.id].control)?.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:event.pointerId,button:event.button,clientX:event.clientX,clientY:event.clientY}))});
  }
  if(!header||header.tagName==='STYLE')return;
  const compact=isCompact(host,panel);
  for(const name of ['c-window','border-window','transparent','ml-window'])panel.classList.toggle(name,!compact);
  addClasses(panel,'gogatki-native-window');panel.dataset.opacityLvl='3';
  header.classList.toggle('header-label-positioner',!compact);addClasses(header,'gogatki-native-header');
  if(!decorated.has(panel)){
   decorated.add(panel);
   const title=header.querySelector('strong,b,h2,.title,.name,[id*="title"],[data-name]');
   if(title){
    const label=doc.createElement('div');label.className='header-label gogatki-native-title';
    const left=doc.createElement('div'),right=doc.createElement('div');left.className='left-decor';right.className='right-decor';
    title.before(label);label.append(left,right,title);addClasses(title,'text');title.setAttribute('name',title.textContent.trim());
   }
   const content=panel.querySelector(':scope > main,:scope > .content');
   if(content)addClasses(content,'content','inner-content');
   let button=header.querySelector('.close,[data-close],[aria-label="Zamknij"]');
   if(!button){
    button=doc.createElement('button');button.type='button';button.setAttribute('aria-label','Zamknij okno dodatku');
    button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();close(host,panel,header)});
   }
   addClasses(button,'close-button');button.innerHTML='<div class="ie-icon ie-icon-close"></div>';
   for(const type of ['pointerdown','mousedown'])button.addEventListener(type,event=>event.stopPropagation());
   const corner=doc.createElement('div');corner.className='close-button-corner-decor gogatki-native-close';header.append(corner);corner.append(button);
   for(const name of ['border-image','c-window__bottom-bar']){const decoration=doc.createElement('div');decoration.className=name;decoration.setAttribute('aria-hidden','true');if(name==='c-window__bottom-bar')decoration.innerHTML='<div class="interface-element-bottom-bar-background-stretch"></div>';panel.append(decoration)}
  }
  for(const node of panel.querySelectorAll('button,[role="button"],input,textarea,select')){
   if(node.matches('input[type="checkbox"]')){
    const parent=node.closest('label,.checkbox-custom');if(parent)addClasses(parent,'checkbox-custom','c-checkbox');
   }else if(node.matches('input:not([type="button"]),textarea,select'))addClasses(node,'default');
   else if(!header.contains(node)&&!node.classList.contains('item-slot'))addClasses(node,'bck','button','small',...(node.matches('.red,.danger')?[]:['green']));
  }
  if(!compact)for(const node of [panel,header,...panel.querySelectorAll('button,input,textarea,select')]){
   for(const property of [...node.style])if(cosmetic.test(property)&&(palette.test(node.style.getPropertyValue(property))||[panel,header].includes(node)&&/^(?:background.*|border.*|box-shadow|color|font.*)$/.test(property)))node.style.removeProperty(property);
  }
 }
 function normalize(surface,host){
  scopeStyles(surface,host);
  const panel=surface.querySelector(':scope > .panel,:scope > section,:scope > [role="dialog"],:scope > .box');
  if(panel)frame(host,panel);
 }
 function createSurface(host){
  if(surfaces.has(host))return surfaces.get(host);
  if(!host.id)host.id='gogatki-native-host-'+(++serial);
  const surface=doc.createElement('div');surface.dataset.gogatkiSurface='';surface.host=host;
  surface.getElementById=id=>surface.querySelector('#'+w.CSS.escape(id));host.__gogatkiSurface=surface;
  const html=Object.getOwnPropertyDescriptor(w.Element.prototype,'innerHTML');
  Object.defineProperty(surface,'innerHTML',{get(){return html.get.call(this)},set(value){
   const template=doc.createElement('template');template.innerHTML=value;
   for(const style of template.content.querySelectorAll('style')){style.textContent=styleText(style.textContent,host,true);styled.set(style,style.textContent)}
   html.set.call(this,template.innerHTML);
   for(const style of this.querySelectorAll('style'))styled.set(style,style.textContent);
   normalize(this,host);
  }});
  host.append(surface);surfaces.set(host,surface);
  let pending=false;
  const observer=new w.MutationObserver(()=>{if(!pending){pending=true;w.queueMicrotask(()=>{pending=false;normalize(surface,host)})}});
  observer.observe(surface,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  return surface;
 }
 function legacyStyles(){
  for(const style of doc.querySelectorAll('style')){
   const text=style.textContent;if(styled.get(style)===text||text.includes('html[data-cyberpunk')||text.length>90000)continue;
   if(Object.keys(legacy).some(id=>text.includes('#'+id))){const next=styleText(text,{id:'gogatki-native-legacy'},false);style.textContent=next;styled.set(style,next)}
  }
 }
 function scanLegacy(){legacyStyles();for(const panel of doc.querySelectorAll(selector))frame(panel,panel)}
 const fallback=doc.createElement('style');fallback.dataset.gogatkiNativeBase='';fallback.textContent=`
 @layer gogatki-native-fallback {
  .gogatki-native-window{font:12px/1.35 Arial,sans-serif;color:#d4d4d4;background:#171717;border:1px solid #888;border-radius:4px}
  .gogatki-native-window .header-label .text{font-size:11px;color:#e5dfc2}
  .gogatki-native-window input[type=checkbox]{appearance:auto;accent-color:#6e9b2b}
  .gogatki-native-window .bck.button{color:#e5dfc2;background:#263514;border:1px solid #82925b;border-radius:4px}
 }
 [data-gogatki-surface]{display:contents}
 .gogatki-native-window{box-sizing:border-box;isolation:isolate}
 #wolacz-global-panel:not([data-compact="true"]){padding-top:26px}
 #wolacz-global-panel > .gogatki-legacy-header{position:absolute;inset:0 0 auto;height:26px}
 #wolacz-global-panel[data-compact="true"] > .gogatki-legacy-header{display:none!important}
 [data-gogatki-surface] > .gogatki-native-window{position:relative}
 .gogatki-native-header{position:relative;z-index:2;box-sizing:border-box;min-height:26px;flex-shrink:0}
 .gogatki-native-window > .content{position:relative;z-index:1}
 .gogatki-native-header > .header-label{pointer-events:none;position:absolute;inset:0 28px;display:flex;align-items:center;justify-content:center;overflow:hidden}
 .gogatki-native-header > .header-label .text{position:static;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;margin:0;padding:0;pointer-events:none}
 .gogatki-native-header > .header-label :is([role="button"],[tabindex],a){pointer-events:auto}
 .gogatki-native-header > button{position:relative;z-index:2;flex-shrink:0}
 .gogatki-native-header .gogatki-native-close{position:absolute;right:3px;top:3px;z-index:3;display:flex;align-items:center;justify-content:center;width:22px;height:22px}
 .gogatki-native-close > .close-button{display:grid;place-items:center;flex:none;width:22px;height:22px;padding:0;min-height:0;cursor:pointer}
 .gogatki-native-window > .border-image,.gogatki-native-window > .c-window__bottom-bar{pointer-events:none;z-index:-1}
 .gogatki-native-window.collapsed .gogatki-native-title,[data-compact="true"] .gogatki-native-title{display:contents!important}
 .gogatki-native-window.collapsed .gogatki-native-title > :is(.left-decor,.right-decor),[data-compact="true"] .gogatki-native-title > :is(.left-decor,.right-decor),
 .gogatki-native-window.collapsed .gogatki-native-close,.gogatki-native-window.collapsed > .border-image,.gogatki-native-window.collapsed > .c-window__bottom-bar,
 [data-compact="true"] .gogatki-native-close,[data-compact="true"] > .border-image,[data-compact="true"] > .c-window__bottom-bar{display:none!important}
 .gogatki-native-window [hidden]{display:none!important}
 `;
 function install(){(doc.head||doc.documentElement).append(fallback);scanLegacy();let pending=false;const observer=new w.MutationObserver(records=>{
  if(pending||!records.some(r=>r.type==='attributes'||r.target.nodeName==='STYLE'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.tagName==='STYLE'||n.matches?.(selector)||n.querySelector?.(selector)))))return;
  pending=true;w.queueMicrotask(()=>{pending=false;scanLegacy()});
 });observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-compact']});w.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 w.GogatkiWindows=Object.freeze({version:1,createSurface,root,hasFocus:host=>!!host&&(doc.activeElement===host||host.contains(doc.activeElement))});
 if(doc.documentElement)install();else doc.addEventListener('DOMContentLoaded',install,{once:true});
})();

// GOGATKI-NATIVE-WINDOWS-END

GogatkiRuntime.register({
  id: 'qf', name: 'QF',
  description: 'Szybka walka według typu potworów, wielkości grupy i poziomów.',
  start() {
    const previous = unsafeWindow.__smartAutofightStandalone;
    if (previous?.settings && !previous.stopped) {
      const node = document.getElementById('smart-autofight-standalone');
      const rect = node?.getBoundingClientRect();
      const prior = GM_getValue('qf:global:v1', {}) || {};
      GM_setValue('qf:global:v1', { ...prior, ...previous.settings, ui: {
        collapsed: unsafeWindow.GogatkiWindows.root(node)?.querySelector('.panel')?.classList.contains('collapsed') || false,
        x: rect?.x ?? 100, y: rect?.y ?? 100
      }});
      previous.destroy();
    }
(() => {
  'use strict';
  const defaults = () => ({ active: false, common: false, elite: false, elite2: false,
    elite3: false, hero: false, titan: false, colossus: false, pvp: false, groupPvp: false,
    maxGrp: '', lvlDiff: '', players: [] });

  const battleEnded = f => f && (Number(f.endBattle) === 1 || Number(f.close) === 1);

  // Base rules follow SmartAutofight.vue; group PvP has its own opt-in setting.
  function createCore(settings, game) {
    let initiated = false, requestedFast = false;
    const npcSnapshot = new Map();
    let snapshotMap = game.mapId?.();
    function refreshNpcs() {
      const currentMap = game.mapId?.();
      if (currentMap !== snapshotMap) { npcSnapshot.clear(); snapshotMap = currentMap; }
      const now = Date.now();
      for (const [id, entry] of npcSnapshot) if (now - entry.seen > 20000) npcSnapshot.delete(id);
      for (const npc of game.npcs()) if (npc?.id != null) npcSnapshot.set(String(npc.id), { npc: { ...npc }, seen: now });
    }
    function findNpc(id) { return game.npc(id) || npcSnapshot.get(String(id))?.npc; }
    const group = npc => {
      const live = game.npcs();
      const source = live.some(n => String(n.id) === String(npc.id)) ? live : [...npcSnapshot.values()].map(entry => entry.npc);
      const members = npc.grp ? source.filter(n => n.grp === npc.grp) : [npc];
      return members.length ? members : [npc];
    };
    function groupKind(members) {
      const wt = Math.max(...members.map(n => Number(n.wt) || 0));
      return wt > 99 ? 'titan' : wt > 89 ? 'colossus' : wt > 79 ? 'hero' :
        wt > 29 ? 'elite3' : wt > 19 ? 'elite2' : wt > 9 ? 'elite' : 'common';
    }
    function kind(npc) { refreshNpcs(); return groupKind(group(npc)); }
    function allowedGroup(members) {
      if (settings.maxGrp !== '' && members.length > Number(settings.maxGrp)) return false;
      if (settings.lvlDiff !== '') {
        const heroLevel = Number(game.hero().lvl);
        const levels = members.map(n => Number(n.lvl));
        if (!Number.isFinite(heroLevel) || levels.some(n => !Number.isFinite(n))) return false;
        if (heroLevel - Math.max(...levels) < Number(settings.lvlDiff)) return false;
      }
      return true;
    }
    function allowed(npc) { refreshNpcs(); return allowedGroup(group(npc)); }
    function attack(query) {
      if (!settings.active || typeof query !== 'string' || !query.startsWith('fight&a=attack')) return query;
      initiated = requestedFast = false;
      refreshNpcs();
      const params = new URLSearchParams(query);
      const npc = game.npc(Math.abs(Number(params.get('id'))));
      if (!npc || !allowed(npc)) return query;
      initiated = true;
      requestedFast = Boolean(settings[kind(npc)]);
      if (requestedFast) params.set('ff', '1');
      return params.toString().replace(/^fight=/, 'fight');
    }
    function battle(f) {
      if (!settings.active || !f?.init || battleEnded(f)) return false;
      const warriors = Object.entries(f.w || {});
      refreshNpcs();
      let fast = false;
      if (!initiated || (requestedFast && String(f.auto) === '0')) {
        const entry = warriors.find(([, n]) => n.npc);
        const npc = entry && findNpc(Math.abs(Number(entry[0])));
        fast = Boolean(npc && allowed(npc) && settings[kind(npc)]);
        if (entry && !npc) {
          // A party member may enter after the monsters have left the map's NPC list.
          // Use battle metadata only when every monster's type and level are known.
          const monsters = warriors.filter(([, n]) => n.npc).map(([id,n]) => {
            const wt = n.wt ?? n.warrior_type, lvl = n.lvl ?? n.level;
            return wt != null && lvl != null && Number.isFinite(Number(wt)) && Number.isFinite(Number(lvl)) ?
              { id: Math.abs(Number(id)), wt: Number(wt), lvl: Number(lvl) } : null;
          });
          fast = monsters.every(Boolean) && allowedGroup(monsters) && Boolean(settings[groupKind(monsters)]);
        }
      }
      if (String(f.auto) === '0' && warriors.length <= 2) {
        const opponent = warriors.map(([, n]) => n).find(n => n.team !== f.myteam);
        fast ||= Boolean(opponent && !opponent.npc &&
          (settings.pvp || settings.players.includes(opponent.name)));
      }
      if (settings.groupPvp && String(f.auto) === '0' && warriors.length > 2) {
        const ownTeam = f.myteam ?? warriors.find(([id]) => String(id) === String(game.hero()?.id))?.[1]?.team;
        fast ||= ownTeam != null && warriors.some(([, n]) =>
          n.team != null && String(n.team) !== String(ownTeam) && (!n.npc || n.npc === '0'));
      }
      return fast;
    }
    return { attack, battle, kind, allowed, refreshNpcs,
      reset() { initiated = requestedFast = false; npcSnapshot.clear(); } };
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = { defaults, createCore };
    return;
  }
  const window = typeof unsafeWindow !== 'undefined' ? unsafeWindow : globalThis.window;
  if (window.top !== window.self || window.__smartAutofightStandalone) return;
  const lifecycle = { stopped: false };
  window.__smartAutofightStandalone = lifecycle;
  const removers = [];
  let host, settings, save, refresh, core;
  let lastStatus = 'Gotowy';
  function status(message) {
    lastStatus = message;
    const line = unsafeWindow.GogatkiWindows.root(host)?.querySelector('.status');
    if (line) line.textContent = message;
  }
  function report(error) { console.error('[QF]', error); }
  function hook(object, key, before, after) {
    const original = object[key];
    if (typeof original !== 'function') throw new Error(`Brak funkcji gry: ${key}`);
    const wrapped = function (...args) {
      if (!lifecycle.stopped && before) { try { before(args); } catch (error) { report(error); } }
      const result = Reflect.apply(original, this, args);
      if (!lifecycle.stopped && after) { try { after(args, result); } catch (error) { report(error); } }
      return result;
    };
    object[key] = wrapped;
    removers.push(() => { if (object[key] === wrapped) object[key] = original; });
  }
  lifecycle.destroy = () => {
    lifecycle.stopped = true;
    removers.reverse().forEach(fn => fn());
    host?.remove();
    delete window.__smartAutofightStandalone;
  };
  const normalize = n => ({ ...n, wt: n.wt ?? n.warrior_type ?? 0,
    lvl: n.lvl ?? n.level, grp: n.grp ?? n.group ?? 0 });
  function boot() {
    if (lifecycle.stopped) return;
    const ni = Boolean(window.Engine?.communication && window.Engine?.hero?.d);
    const engine = ni ? window.Engine : window.g;
    const parserOwner = ni ? engine.communication : window;
    const parserKey = ni ? 'parseJSON' : 'parseInput';
    if (!document.body || !engine || typeof window._g !== 'function' ||
        typeof parserOwner?.[parserKey] !== 'function' || !(ni ? engine.allInit : window.hero?.id)) {
      timer = setTimeout(boot, 500);
      return;
    }
    const hero = () => ni ? engine.hero.d : window.hero;
    const npcs = () => Object.entries(ni ? engine.npcs.check() : engine.npc || {})
      .map(([id,n]) => { const data = ni ? n.d : n; return normalize({ ...data, id: data.id ?? id }); });
    const npc = id => {
      const data = ni ? engine.npcs.getById(id)?.d : engine.npc?.[id];
      return data ? normalize(data) : null;
    };
    // Userscript storage is shared across matching world domains and characters.
    const storageKey = 'qf:global:v1';
    const legacyKey = `smart-autofight:1:${location.hostname}:${hero().id}`;
    const globalStorage = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    let stored = {};
    try {
      const global = globalStorage ? GM_getValue(storageKey, null) : localStorage.getItem(storageKey);
      stored = (typeof global === 'string' ? JSON.parse(global) : global) ??
        JSON.parse(localStorage.getItem(legacyKey)) ?? {};
    } catch (error) { report(error); }
    settings = defaults();
    for (const key of Object.keys(settings)) {
      if (typeof settings[key] === 'boolean' && typeof stored[key] === 'boolean') settings[key] = stored[key];
    }
    for (const key of ['maxGrp', 'lvlDiff']) {
      if (stored[key] !== '' && Number.isFinite(Number(stored[key])) && stored[key] != null)
        settings[key] = key === 'maxGrp' ? Math.max(1, Math.trunc(Number(stored[key]))) : Number(stored[key]);
    }
    settings.players = Array.isArray(stored.players) ? stored.players.filter(n => typeof n === 'string') : [];
    const ui = { collapsed: Boolean(stored.ui?.collapsed),
      x: Number.isFinite(stored.ui?.x) ? stored.ui.x : Math.max(0, innerWidth - 270),
      y: Number.isFinite(stored.ui?.y) ? stored.ui.y : 100 };
    save = () => {
      try {
        const value = { ...settings, ui };
        if (globalStorage) GM_setValue(storageKey, value);
        else localStorage.setItem(storageKey, JSON.stringify(value));
      } catch (error) { report(error); }
    };
    core = createCore(settings, { hero, npcs, npc, mapId: () => ni ? engine.map?.d?.id : window.map?.id });
    core.refreshNpcs();
    hook(window, '_g', args => {
      const previous = args[0];
      args[0] = core.attack(previous);
      if (typeof previous === 'string' && previous.startsWith('fight&a=attack'))
        status(previous !== args[0] ? 'Zastosowano regułę ataku' : 'Odebrano atak');
    });
    // Read the packet before the game and other addons can consume/mutate it.
    // Keep the decision per invocation so nested parser calls cannot overwrite it.
    const decisions = new WeakMap();
    let generation = 0;
    const resetBattle = () => { generation++; core.reset(); };
    hook(parserOwner, parserKey, args => {
      const packet = args[0];
      if (battleEnded(packet?.f) || packet?.town) resetBattle();
      if (!packet?.town) core.refreshNpcs();
      const frame = packet?.f?.init ? { ...packet.f, w: Object.fromEntries(Object.entries(packet.f.w || {}).map(([id,n]) => [id,{ ...n }])) } : null;
      decisions.set(args, { fast: core.battle(frame), frame, generation });
      if (packet?.f?.init) status(settings.active ? 'Odebrano początek walki' : 'QF jest wyłączony');
    }, args => {
      const decision = decisions.get(args);
      core.refreshNpcs();
      if (!decision || generation !== decision.generation || !(decision.fast || core.battle(decision.frame))) return;
      // Let all parser wrappers finish before sending a game request.
      setTimeout(() => {
        if (lifecycle.stopped || !settings.active || generation !== decision.generation) return;
        const members = ni ? Array.from(engine.party?.getMembers?.()?.entries?.() || []).map(([id,m]) => ({ ...m, id: m?.id ?? id })) :
          Object.entries(engine.party || {}).map(([id, m]) => ({ ...m, id: Number(id), leader: m.r }));
        const leader = members.some(m => [true, 1, '1'].includes(m.leader) && Number(m.id) === Number(hero().id));
        window._g(leader ? 'fight&a=auto' : 'fight&a=f&enabled=1', () => {});
        status('Wysłano szybką walkę');
      }, 0);
    });
    if (ni && typeof engine.battle?.close === 'function') hook(engine.battle, 'close', resetBattle);
    if (!ni && typeof window.closeBattle === 'function') hook(window, 'closeBattle', resetBattle);
    buildPanel(ui);
    lifecycle.settings = settings;
  }
  let timer;
  removers.push(() => clearTimeout(timer));

  function buildPanel(ui) {
    host = document.createElement('div');
    host.id = 'smart-autofight-standalone';
    // Isolate the entire panel from game styles, including inherited text effects.
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483000;display:block';
    const root = unsafeWindow.GogatkiWindows.createSurface(host);
    root.innerHTML = `<style>
      :host{all:initial;font:12px Arial,sans-serif;color:#c7d0d9;text-shadow:none}
      *{box-sizing:border-box}button,input,textarea{font:inherit;color:inherit;text-shadow:none}
      .panel{font:12px Arial,sans-serif;color:#c7d0d9;text-shadow:none;background:#171b20;border:1px solid #668298;border-radius:4px;width:242px;max-width:100vw;overflow:hidden}
      header{height:26px;background:#252b31;display:flex;align-items:center;gap:6px;padding:0 5px;cursor:move;touch-action:none}
      .title{color:#12c9bd;font-weight:bold;flex:1;white-space:nowrap}button{cursor:pointer;border:1px solid #6d879a;border-radius:3px;background:#38566c;min-height:21px;padding:1px 6px}
      .q-control{width:22px;padding:0;display:grid;place-items:center;color:#74838d;flex-shrink:0;background:#252b31}.q-control.active{color:#12c9bd}.q-control svg{width:18px;height:18px;display:block;flex:none;pointer-events:none}
      button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
      main{padding:9px;max-height:calc(100vh - 50px);overflow:auto}p{margin:0 0 8px;color:#b1c0cb;font-size:11px;line-height:1.4}
      .types{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:11px}
      label{display:flex;align-items:center;gap:6px;line-height:1.3;margin:7px 0}.types label{margin:0}
      input[type=checkbox]{appearance:none;flex:0 0 14px;width:14px;height:14px;margin:0;border:1px solid #668298;background:#171b20;border-radius:2px;display:grid;place-content:center}
      input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border-left:2px solid #12c9bd;border-bottom:2px solid #12c9bd;transform:translateY(-1px) rotate(-45deg)}
      input[type=number],textarea{background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;width:100%;min-width:0}
      .field{display:grid;grid-template-columns:1fr 65px;gap:8px}textarea{resize:vertical;min-height:62px}.section{border-top:1px solid #668298;margin-top:10px;padding-top:8px}
      [hidden]{display:none!important}.panel.collapsed{width:var(--tile);height:var(--tile)}.collapsed header{padding:0;width:100%;height:100%;justify-content:center}
      .collapsed .q-control{border:0;background:none;width:100%;height:100%}.collapsed .title{display:none}
    </style><div class="panel"><header><span class="title">QF</span><button class="q-control" type="button" aria-label="QF" title="LPM: rozwiń lub zwiń · PPM: włącz lub wyłącz"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="11" cy="11" rx="7" ry="7.5"/><path d="m12 13 7.5 7"/></svg></button></header><main><p class="status" role="status">Gotowy</p><p>Szybka walka z:</p><div class="types"></div><div class="options"></div><label class="field">Max grupa potworów<input type="number" min="1" step="1" data-key="maxGrp"></label><label class="field">Przewaga poziomów<input type="number" step="1" data-key="lvlDiff"></label><p>Puste pole oznacza brak limitu. Przewaga: Twój poziom minus najwyższy poziom w grupie.</p><div class="section"><label for="players">Szybka walka z graczami:</label><textarea id="players" placeholder="Jeden nick w wierszu" spellcheck="false"></textarea><p>Dokładne nicki. Opcja PvP obejmuje wszystkie pojedynki 1 na 1.</p></div></main></div>`;
    document.body.appendChild(host);
    status(lastStatus);
    const panel = root.querySelector('.panel'), header = root.querySelector('header');
    const control = root.querySelector('.q-control');
    const addCheck = (key, name, container) => {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox'; input.checked = settings[key];
      label.append(input, document.createTextNode(name)); container.append(label);
      input.addEventListener('change', () => { settings[key] = input.checked; core.reset(); save(); });
    };
    for (const [key, name] of Object.entries({ common: 'Zwykłe', elite: 'Elity', elite2: 'Elity II',
      elite3: 'Elity III', hero: 'Herosi', titan: 'Tytani', colossus: 'Kolosy' }))
      addCheck(key, name, root.querySelector('.types'));
    for (const [key, name] of Object.entries({ pvp: 'PvP', groupPvp: 'USTAWKI' })) addCheck(key, name, root.querySelector('.options'));
    root.querySelectorAll('input[type=number]').forEach(input => {
      input.value = settings[input.dataset.key];
      input.addEventListener('change', () => {
        if (!input.checkValidity()) { input.reportValidity(); return; }
        settings[input.dataset.key] = input.value === '' ? '' : Number(input.value);
        core.reset(); save();
      });
    });
    const players = root.querySelector('textarea'); players.value = settings.players.join('\n');
    players.addEventListener('change', () => {
      settings.players = [...new Set(players.value.split(/\r?\n/).map(n => n.trim()).filter(Boolean))]; save();
    });
    function place() {
      const box = host.getBoundingClientRect();
      ui.x = Math.min(Math.max(0, ui.x), Math.max(0, innerWidth - box.width));
      ui.y = Math.min(Math.max(0, ui.y), Math.max(0, innerHeight - box.height));
      host.style.left = `${ui.x}px`; host.style.top = `${ui.y}px`;
    }
    let firstRender = true;
    refresh = () => {
      const right = host.getBoundingClientRect().right;
      const launcher = document.querySelector('#gogatki .launcher, .gogatki .launcher, [data-gogatki] .launcher');
      const tile = launcher?.getBoundingClientRect().height || 28;
      panel.style.setProperty('--tile', `${tile}px`);
      panel.classList.toggle('collapsed', ui.collapsed);
      root.querySelector('main').hidden = ui.collapsed;
      control.setAttribute('aria-expanded', String(!ui.collapsed));
      control.classList.toggle('active', settings.active);
      control.setAttribute('aria-label', `QF ${settings.active ? 'włączony' : 'wyłączony'}. LPM: ${ui.collapsed ? 'rozwiń' : 'zwiń'}. PPM: ${settings.active ? 'wyłącz' : 'włącz'}.`);
      control.title = `QF: ${settings.active ? 'włączony' : 'wyłączony'} · LPM: rozwiń lub zwiń · PPM: włącz lub wyłącz`;
      if (!firstRender && right > 0) ui.x = right - host.getBoundingClientRect().width;
      firstRender = false;
      place(); save();
    };
    control.addEventListener('click', () => {
      ui.collapsed = !ui.collapsed;
      refresh();
    });
    control.addEventListener('contextmenu', event => {
      event.preventDefault();
      settings.active = !settings.active;
      core.reset(); refresh();
    });
    let drag;
    header.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: ui.x, top: ui.y };
      header.setPointerCapture(event.pointerId); event.preventDefault();
    });
    header.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      ui.x = drag.left + event.clientX - drag.x; ui.y = drag.top + event.clientY - drag.y; place();
    });
    const stopDrag = () => { if (drag) { drag = null; save(); } };
    header.addEventListener('pointerup', stopDrag); header.addEventListener('pointercancel', stopDrag);
    const resize = () => { place(); save(); };
    window.addEventListener('resize', resize); removers.push(() => window.removeEventListener('resize', resize));
    // Position before the first render so restoring a saved position preserves its coordinates.
    host.style.left = `${ui.x}px`; host.style.top = `${ui.y}px`;
    panel.classList.toggle('collapsed', ui.collapsed);
    refresh();
  }
  boot();
})();

  }
});




