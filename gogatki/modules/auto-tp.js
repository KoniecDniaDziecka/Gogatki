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

// Auto TP 1.0.9 — pełne okno lub ikona w docku.
GogatkiRuntime.register({
  id: 'auto-tp',
  name: 'Auto TP',
  description: 'Użycie przedmiotu po walce, przy wrogu lub z ucieczką.',
  start() {
    const window = unsafeWindow;
(function () {
  'use strict';
  const defaults = { active: true, skipEnemyCheck: false, otherEnemy: false,
    removeItemAfterUse: true, closeEnemyLevelDiff: 13, fleeLevelDiff: 13,
    range: 5, build: 0, enemyClans: [], items: { afterBattle: 0, closeEnemy: 0, afterFlee: 0 },
    collapsed: false, x: null, y: 100 };
  const labels = { afterBattle: 'Użyj po walce', closeEnemy: 'Użyj przy wrogu', afterFlee: 'Użyj z ucieczką' };
  const battleEnded = f => f && (Number(f.endBattle) === 1 || Number(f.close) === 1);

  function createController(api, state, persist, report) {
    let used = false, busy = false, generation = 0;
    const enemy = p => [3, 6, 8].includes(+p.relation) ||
      state.enemyClans.includes(p.clan?.name) || (state.otherEnemy && [1, 7].includes(+p.relation));
    const available = kind => state.active && !used && !busy && api.item(state.items[kind]);
    function reset() { used = false; generation++; }
    async function use(kind, chained = false) {
      const id = state.items[kind];
      if (!state.active || (!chained && (used || busy)) || !api.item(id)) return false;
      busy = true;
      const epoch = generation;
      try {
        await api.use(id);
        if (epoch === generation) used = true;
        if (state.removeItemAfterUse && state.items[kind] === id) { state.items[kind] = 0; persist(); }
        report(labels[kind]);
        return true;
      } catch (e) { if (epoch === generation) used = true; report('Nie udało się użyć przedmiotu: ' + e.message + ' — uzbrój ponownie'); return false; }
      finally { busy = false; }
    }
    async function nearby() {
      if (!state.active || used || busy || api.inBattle() || !api.pvp()) return;
      const hero = api.hero();
      const danger = api.others().some(p => enemy(p) && +p.lvl >= +hero.lvl + state.closeEnemyLevelDiff &&
        Math.max(Math.abs(p.x - hero.x), Math.abs(p.y - hero.y)) <= state.range);
      if (!danger) return;
      if (available('closeEnemy')) await use('closeEnemy');
      else if (!state.items.closeEnemy && state.build && api.build() !== state.build) {
        busy = true;
        const epoch = generation;
        try { await api.changeBuild(state.build); if (epoch === generation) used = true; report('Zmieniono zestaw na ' + state.build); }
        catch (e) { if (epoch === generation) used = true; report(e.message + ' — uzbrój ponownie'); } finally { busy = false; }
      }
    }
    async function battleStart(f, rearm = true) {
      if (rearm) reset();
      if (!available('afterFlee') || battleEnded(f) || !api.pvp()) return;
      const warriors = Object.entries(f.w || {}).map(([id, w]) => ({ ...w, id: w.id ?? id }));
      if (warriors.some(w => !!+w.npc)) return;
      const opponents = warriors.filter(w => +w.team !== +f.myteam);
      // Preserve Maddonz: enemy relation and level advantage may belong to different opponents.
      if (!(state.skipEnemyCheck || opponents.some(w => api.others().some(p => +p.id === +w.id && enemy(p)))) ||
          !opponents.some(w => +w.lvl >= +api.hero().lvl + state.fleeLevelDiff)) return;
      const flee = api.items().find(i => {
        const stats = i._cachedStats || Object.fromEntries(String(i.stat || '').split(';').map(s => s.split('=')));
        const now = api.now();
        return String(i.stat || '').includes('action=flee') &&
          !(Number(String(stats.timelimit || '').split(',').pop()) > now) &&
          !(stats.expires && +stats.expires < now);
      });
      if (!flee) { report('Brak ucieczki!'); return; }
      busy = true;
      const epoch = generation;
      try {
        await api.use(flee.id);
        if (epoch === generation && state.active) await use('afterFlee', true);
      } catch (e) { report('Ucieczka: ' + e.message); }
      finally { busy = false; }
    }
    return { nearby, battleStart, reset, isBusy: () => busy, afterBattle: () => use('afterBattle'), enemy,
      assign(kind, id) { if (!Object.hasOwn(labels, kind)) return; state.items[kind] = id; reset(); persist(); } };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { createController, defaults }; return; }
  if (window.__emergencyItemStandalone) return;
  window.__emergencyItemStandalone = true;
  const storageKey = 'gogatki:auto-tp:global:v1';
  let controller, state, root, host, status, inBattle = false, lastMap, currentCharacter;
  const restorers = [];
  let battleSerial = 0, closedBattle = 0, pendingAfterBattle = 0, stopped = false;
  let parserDepth = 0, parserFailed = false, battleEvents = [];
  let panelObserver;
  const ni = () => !!window.Engine?.hero?.d;
  const hero = () => ni() ? window.Engine.hero.d : window.hero;
  const items = () => Object.values(ni() ? (window.Engine.items.test()?.items || {}) : (window.g?.item || {})).filter(i => i.loc === 'g');
  const others = () => ni() ? Object.entries(window.Engine.others.check()).map(([id, p]) => ({ ...p.d, id: p.d.id ?? id })) : Object.entries(window.g?.other || {}).map(([id, p]) => ({ ...p, id: p.id ?? id }));
  const map = () => ni() ? window.Engine.map.d : window.map;
  const battleLocked = () => !!(ni() ? window.Engine.lock?.check('battle') : window.g?.lock?.check('battle'));
  const api = { hero, items, others, item: id => items().find(i => String(i.id) === String(id)),
    inBattle: () => inBattle || battleLocked(), pvp: () => +map()?.pvp === 2,
    build: () => Number(document.querySelector('.builds-interface .build-index')?.textContent ?? -1),
    now: () => typeof window.unix_time === 'function' ? window.unix_time() : Date.now() / 1000,
    use: id => request('moveitem&st=1&id=' + encodeURIComponent(id)),
    changeBuild: id => request('builds&action=updateCurrent&id=' + id) };
  function request(command) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Brak odpowiedzi serwera')), 10000);
      try { window._g(command, response => {
        clearTimeout(timer);
        if (response?.e === 'error' || response?.error) reject(new Error(response.error || response.w || 'Błąd serwera'));
        else resolve(response);
      }); } catch (e) { clearTimeout(timer); reject(e); }
    });
  }
  function persist() { try { GM_setValue(storageKey, JSON.parse(JSON.stringify(state))); } catch { report('Nie można zapisać ustawień'); } }
  function report(text) { if (status) status.textContent = text; }
  function wrap(object, key, before, after) {
    if (typeof object?.[key] !== 'function') return false;
    const original = object[key];
    function wrapped(...args) {
      try { before?.(...args); } catch (e) { console.error('Auto TP', e); }
      const result = original.apply(this, args);
      try { after?.(...args); } catch (e) { console.error('Auto TP', e); }
      return result;
    }
    object[key] = wrapped;
    restorers.push(() => { if (object[key] === wrapped) object[key] = original; });
    return true;
  }
  function watchPackets(owner, key) {
    if (typeof owner?.[key] !== 'function') return false;
    const original = owner[key];
    function wrapped(...args) {
      // Keep arrival order when native parsing closes a fight or parses another packet.
      const data = args[0];
      let packet;
      try { packet = data && typeof data === 'object' ? {
        f: data.f ? JSON.parse(JSON.stringify(data.f)) : null,
        town: !!data.town, other: !!data.other, h: !!data.h
      } : null; } catch (e) { console.error('Auto TP', e); }
      if (!parserDepth) parserFailed = false;
      battleEvents.push({packet}); parserDepth++;
      try { return original.apply(this, args); }
      catch (e) { parserFailed = true; throw e; }
      finally {
        parserDepth--;
        if (!parserDepth) {
          const events = battleEvents; battleEvents = [];
          if (!parserFailed && !stopped) for (const event of events) {
            try { if (event.closed) closeBattle(); else processPacket(event.packet); }
            catch (e) { console.error('Auto TP', e); }
          }
        }
      }
    }
    owner[key] = wrapped;
    restorers.push(() => { if (owner[key] === wrapped) owner[key] = original; });
    return true;
  }
  function cancelBattle() {
    inBattle = false; pendingAfterBattle = 0; closedBattle = battleSerial;
  }
  function processPacket(packet) {
    if (!packet || typeof packet !== 'object' || stopped) return;
    if (packet.town) { cancelBattle(); controller.reset(); }
    if (packet.f?.init != null) {
      pendingAfterBattle = 0; battleSerial++; inBattle = true;
      controller.reset();
      const serial = battleSerial;
      queueMicrotask(() => {
        if (!stopped && inBattle && battleSerial === serial) void controller.battleStart(packet.f, false);
      });
    }
    // QF can finish via f.close without opening/closing the native battle window.
    if (battleEnded(packet.f)) closeBattle();
    if ((packet.other || packet.h) && !pendingAfterBattle) void controller.nearby();
  }
  function flushAfterBattle() {
    if (stopped || parserDepth || !pendingAfterBattle || inBattle || battleLocked() || controller.isBusy()) return;
    pendingAfterBattle = 0;
    void controller.afterBattle();
  }
  function closeBattle() {
    if (parserDepth) { battleEvents.push({closed:true}); return; }
    if (stopped || !battleSerial || closedBattle === battleSerial) return;
    inBattle = false; closedBattle = battleSerial; pendingAfterBattle = battleSerial;
    // Run after the native close/parser finishes and wait for the game battle lock.
    queueMicrotask(flushAfterBattle);
  }
  function popup(entries, event) {
    if (!Array.isArray(entries)) return;
    const target = event?.target || event?.originalEvent?.target;
    const element = target?.closest?.('[data-item], [iid], [id^="item"], [class*="item-id-"]');
    if (!element) return;
    const data = window.jQuery?.(element).data('item');
    const id = data?.id || element.getAttribute('iid') || element.id?.match(/^item(\d+)$/)?.[1] || element.className?.match?.(/item-id-(\d+)/)?.[1];
    const item = api.item(id);
    if (!item) return;
    for (const [kind, label] of Object.entries(labels)) {
      const selected = String(state.items[kind]) === String(item.id);
      entries.push([label + (selected ? ' — usuń' : ''), () => {
        controller.assign(kind, selected ? 0 : item.id); refreshItems(); report(selected ? 'Usunięto przypisanie' : label + ': ' + item.name);
      }]);
    }
  }
  const scrollIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="rotate(-35 12 12)"><path d="M5 7h13a4 5 0 0 1 0 10H5a4 5 0 0 1 0-10Z"/><ellipse cx="5" cy="12" rx="4" ry="5"/><path d="M5 9.5c-2.5 0-2.5 5 0 5 1.8 0 1.8-3 0-3M12 7v10M14 7v10M14 14l3 4-3-1-2 2v-5"/></g></svg>';
  function node(tag, props = {}, parent = root) { const el = document.createElement(tag); Object.assign(el, props); parent.append(el); return el; }
  function anchored(change) {
    // Anchor to the preferred position, even when the current viewport clips it.
    const right = state.x + host.getBoundingClientRect().width;
    change();
    state.x = right - host.getBoundingClientRect().width;
    clamp(); persist();
  }
  function tileSize() {
    return 28; // Independent of the main Gogatki launcher size.
  }
  function clamp() {
        if (window.__gogatkiTileDock?.isDocked(host)) return;
    const rect = host.getBoundingClientRect();
    if (!Number.isFinite(state.x)) state.x = innerWidth - rect.width - 20;
    if (!Number.isFinite(state.y)) state.y = 100;
    // Temporary viewport/content changes must not overwrite the saved position.
    const left = Math.max(0, Math.min(state.x, innerWidth - rect.width));
    const top = Math.max(0, Math.min(state.y, innerHeight - rect.height));
    host.style.left = left + 'px'; host.style.top = top + 'px';
  }
  function layout() {
    host.style.setProperty('--tile', tileSize() + 'px');
    root.querySelector('.panel').classList.toggle('collapsed', state.collapsed);
    root.querySelector('.content').hidden = state.collapsed;
    const control = root.querySelector('.gear');
    control.title = state.collapsed ? 'Rozwiń Auto TP' : 'Zwiń do docku';
    control.setAttribute('aria-label', control.title);
    clamp();
  }
  function refreshItems() {
    for (const kind of Object.keys(labels)) {
      const select = root.querySelector('[data-kind="' + kind + '"]');
      const selected = String(state.items[kind]);
      select.replaceChildren(); node('option', { value: '0', textContent: 'Nie wybrano' }, select);
      for (const item of items()) node('option', { value: String(item.id), textContent: item.name }, select);
      if (selected !== '0' && !api.item(selected)) node('option', { value: selected, textContent: 'Brak przedmiotu #' + selected }, select);
      select.value = selected;
    }
  }
  function buildPanel() {
    host = document.createElement('div'); host.id = 'emergency-item-standalone';
    host.style.cssText = 'position:fixed;z-index:9999;'; document.body.append(host);
    root = unsafeWindow.GogatkiWindows.createSurface(host);
    node('style', { textContent: `
      :host{all:initial;font:12px Arial,sans-serif;color:#c7d0d9;--tile:28px}
      *{box-sizing:border-box} [hidden]{display:none!important}
      .panel{width:min(242px,100vw);background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
      header{height:calc(var(--tile) - 2px);display:flex;align-items:center;background:#252b31;cursor:move;touch-action:none;gap:6px;padding:0 5px}
      strong{color:#12c9bd;flex:1;font-size:12px;white-space:nowrap}
      button,select,input,textarea{font:12px Arial,sans-serif;color:#c7d0d9;border:1px solid #6d879a;border-radius:3px;background:#252b31;min-width:0}
      button{display:inline-flex;align-items:center;justify-content:center;background:#38566c;cursor:pointer;padding:3px 6px}
      .gear{border:0;background:none;color:#12c9bd;width:22px;height:22px;padding:0;flex-shrink:0}
      :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
      input[type=checkbox]{appearance:none;width:14px;height:14px;margin:0 6px 0 0;vertical-align:middle;flex-shrink:0}
      input[type=checkbox]:checked{background:#12c9bd;box-shadow:inset 0 0 0 3px #171b20}
      label{display:flex;align-items:center;margin:6px 0;gap:3px}
      .content{padding:6px 9px;max-height:calc(100vh - var(--tile) - 6px);overflow:auto}
      .field{display:block} select,textarea{width:100%;padding:4px;margin-top:3px}textarea{resize:vertical;min-height:44px}
      input[type=number]{width:49px;padding:3px;margin-left:auto}
      .hint{font-size:11px;color:#b1c0cb;line-height:1.4;margin:6px 0}
      .collapsed{width:var(--tile);height:var(--tile)}.collapsed header{padding:0;justify-content:center}
      .collapsed header>:not(.gear){display:none}.collapsed .gear{width:100%;height:100%}
      .status{font-size:11px;color:#b1c0cb;margin-top:7px;overflow-wrap:anywhere}
    ` });
    const panel = node('section', { className: 'panel' });
    const header = node('header', {}, panel);
    node('strong', { textContent: 'Auto TP' }, header);
    const control = node('button', { className: 'gear', innerHTML: scrollIcon, type: 'button' }, header);
    const togglePanel = () => anchored(() => { state.collapsed = !state.collapsed; layout(); });
    control.onclick = togglePanel;
    control.oncontextmenu = e => { e.preventDefault(); togglePanel(); };
    const content = node('div', { className: 'content' }, panel);
    for (const [kind, text] of Object.entries(labels)) {
      const label = node('label', { className: 'field', textContent: text }, content);
      const select = node('select', {}, label); select.dataset.kind = kind;
      select.onchange = () => { controller.assign(kind, Number(select.value)); report('Zapisano przypisanie'); };
    }
    node('p', { className: 'hint', textContent: 'Przedmiot wybierzesz również przez PPM w ekwipunku. „Usuń po użyciu” usuwa przypisanie.' }, content);
    for (const [key, text] of [['skipEnemyCheck','Wszyscy są wrogami (ucieczka)'], ['otherEnemy','Nieznajomi są wrogami'], ['removeItemAfterUse','Usuń przypisanie po użyciu']]) {
      const label = node('label', {}, content);
      const input = node('input', { type: 'checkbox', checked: state[key] }, label);
      node('span', { textContent: text }, label);
      input.onchange = () => { state[key] = input.checked; persist(); };
    }
    for (const [key, text, min, max] of [['closeEnemyLevelDiff','Przewaga poziomów — wróg',-500,500], ['fleeLevelDiff','Przewaga poziomów — ucieczka',-500,500], ['range','Zasięg w kratkach',0,100], ['build','Zestaw przy wrogu (0 = wył.)',0,9]]) {
      const label = node('label', {}, content); node('span', { textContent: text }, label);
      const input = node('input', { type: 'number', value: state[key], min, max, step: 1 }, label);
      input.onchange = () => { const value = Number(input.value); state[key] = Number.isFinite(value) ? Math.max(min, Math.min(max, Math.trunc(value))) : defaults[key]; input.value = state[key]; persist(); };
    }
    const clansLabel = node('label', { className: 'field', textContent: 'Wrogie klany (jeden na linię)' }, content);
    const clans = node('textarea', { value: state.enemyClans.join('\n') }, clansLabel);
    clans.onchange = () => { state.enemyClans = clans.value.split('\n').map(s => s.trim()).filter(Boolean); persist(); };
    const rearm = node('button', { textContent: 'Uzbrój ponownie', type: 'button' }, content);
    rearm.onclick = () => { controller.reset(); report('Ponownie uzbrojono'); };
    status = node('div', { className: 'status', textContent: 'Gotowy' }, content);
    status.setAttribute('role', 'status');
    header.onpointerdown = e => {
      if (e.button || e.target.closest('button,input')) return;
      const x = e.clientX, y = e.clientY, rect = host.getBoundingClientRect();
      header.setPointerCapture(e.pointerId);
      header.onpointermove = move => { state.x = rect.left + move.clientX - x; state.y = rect.top + move.clientY - y; clamp(); };
      const end = () => {
        header.onpointermove = null;
        // A completed drag is an explicit position change; save the visible coordinates.
        const rect = host.getBoundingClientRect();
        state.x = rect.left; state.y = rect.top; persist();
      };
      header.onpointerup = end; header.onpointercancel = end; header.onlostpointercapture = end;
    };
    refreshItems(); layout(); persist();
    panelObserver = new ResizeObserver(clamp);
    panelObserver.observe(panel);
  }
  function init() {
    if (!hero()?.id || typeof window._g !== 'function' || (ni() && !window.Engine.allInit)) return false;
    currentCharacter = String(hero().id);
    const legacyKey = 'gogatki:emergency-item:v1:' + location.hostname + ':' + currentCharacter;
    // Global userscript storage is shared by characters and world domains.
    let saved = GM_getValue(storageKey, null);
    if (saved === null) {
      // Migrate once from the first character opened after this update.
      try { saved = JSON.parse(window.localStorage.getItem(legacyKey) || '{}'); } catch { saved = {}; }
    }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
    // Starting the module means it is enabled in Gogatki; ignore the old extra switch.
    state = { ...structuredClone(defaults), ...saved, active: true, items: { ...defaults.items, ...saved?.items } };
    delete state.settings; // The former header-only view is no longer supported.
    if (!Array.isArray(state.enemyClans)) state.enemyClans = [];
    controller = createController(api, state, () => { persist(); if (root) refreshItems(); }, report);
    lastMap = map()?.id;
    inBattle = battleLocked(); if (inBattle) battleSerial++;
    buildPanel();
    if (ni()) {
      watchPackets(window.Engine.communication, 'parseJSON');
      wrap(window.Engine.battle, 'close', null, closeBattle);
      wrap(window.Engine.interface, 'showPopupMenu', popup);
    } else {
      watchPackets(window, 'parseInput');
      wrap(window, 'battle_close', null, closeBattle);
      wrap(window, 'closeBattle', null, closeBattle);
      wrap(window, 'showMenu', (event, entries) => popup(entries, event));
    }
    window.addEventListener('resize', onResize);
    // All explicit changes are saved immediately; unloading a stale tab must not write them again.
    return true;
  }
  function onResize() { layout(); }
  let refreshTick = 0;
  const timer = setInterval(() => {
    try {
      if (!controller) { init(); return; }
      if (String(hero()?.id) !== currentCharacter) { cleanup(); window.__emergencyItemStandalone = false; return; }
      if (map()?.id !== lastMap) { lastMap = map()?.id; cancelBattle(); controller.reset(); }
      flushAfterBattle();
      if (!pendingAfterBattle) void controller.nearby();
      if (++refreshTick % 8 === 0 && !['SELECT', 'TEXTAREA', 'INPUT'].includes(root.activeElement?.tagName)) refreshItems();
    } catch (e) { report('Oczekiwanie na grę'); console.debug('Auto TP', e); }
  }, 250);
  function cleanup() { stopped = true; battleEvents = []; cancelBattle(); panelObserver?.disconnect(); clearInterval(timer); restorers.reverse().forEach(fn => fn()); host?.remove(); window.removeEventListener('resize', onResize); }
  window.EmergencyItemStandalone = { destroy() { cleanup(); delete window.__emergencyItemStandalone; delete window.EmergencyItemStandalone; } };
})();

  }
});





