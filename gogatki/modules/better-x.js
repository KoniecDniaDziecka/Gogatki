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

// Hunter+ 2.0.0 — samodzielna adaptacja Wild Hunt (Maddonz, Barlag) dla Gogatków.
GogatkiRuntime.register({
  id: 'better-x', name: 'Hunter+',
  description: 'Atakowanie i dobijanie graczy; domyślny skrót X, próby co 200–350 ms.',
  start() {
    const window = unsafeWindow;
(() => {
  'use strict';
  window.__gogatkiHunter?.destroy?.();
  if (window.WildHuntStandalone) return;
  const defaults = { minLevel: '', maxLevel: '', enemy: true, clanEnemy: true, otherEnemy: true, autoAttack: false, collapsed: false, right: 20, top: 160, nearestKey: 'x', stopKey: 'j' };
  const key = 'better-x:global:v1';
  let saved = GM_getValue(key, null);
  if (saved === null) {
    try { saved = JSON.parse(window.localStorage.getItem('wild-hunt:standalone:v1') || '{}'); } catch { saved = {}; }
  }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  let settings = { ...defaults, ...saved };
  settings.autoAttack = settings.autoAttack === true;
  // Apply the enabled default once; later manual opt-outs remain saved.
  if (saved.otherEnemyDefaultApplied !== true) settings.otherEnemy = true;
  settings.otherEnemyDefaultApplied = true;
  for (const name of ['nearestKey', 'stopKey']) {
    settings[name] = String(settings[name] ?? '').replace(/^Key([A-Z])$/, '$1').toLocaleLowerCase();
  }
  const save = () => GM_setValue(key, JSON.parse(JSON.stringify(settings)));
  save();
  let target = null, mapId, ready = false, timer;
  let markedElement = null, targetMarker = null;
  const engine = () => window.Engine?.hero?.d ? window.Engine : null;
  const hero = () => engine()?.hero.d || window.hero;
  const others = () => engine() ? Object.values(engine().others.check()).map(o => o.d) : Object.entries(window.g?.other || {}).map(([id, o]) => ({ ...o, id: o.id ?? id }));
  const find = id => others().find(o => String(o.id) === String(id));
  const lock = () => engine()?.lock || window.g?.lock || window.g?.lockController;
  const inBattle = () => !!lock()?.check?.('battle');
  function eligible(o) {
    const relation = Number(o.relation);
    return String(o.id) !== String(hero()?.id) &&
      (settings.minLevel === '' || o.lvl >= Number(settings.minLevel)) &&
      (settings.maxLevel === '' || o.lvl <= Number(settings.maxLevel)) &&
      ((settings.enemy && [3, 8].includes(relation)) || (settings.clanEnemy && relation === 6) || (settings.otherEnemy && [1, 7].includes(relation)));
  }
  function searchPath(o) {
    if (engine()) engine().hero.searchPath({ x: o.x, y: o.y });
    else window.hero.searchPath(o.x, o.y);
  }
  function roadLength(o) {
    const movementLock = lock();
    if (!movementLock?.add || !movementLock?.remove) throw new Error('Brak blokady wyznaczania ścieżki.');
    movementLock.add('searchPath');
    try {
      searchPath(o);
      const length = (engine()?.hero.autoPath.road || window.road).length;
      return length || (o.x === hero().x && o.y === hero().y ? 0 : Infinity);
    } finally {
      if (engine()) { engine().stepsToSend.reset(); engine().hero.clearAutoPathOfHero(); }
      else if (window.road) window.road.length = 0;
      movementLock.remove('searchPath');
    }
  }
  function clearMarker() { targetMarker?.remove(); targetMarker = null; markedElement = null; }
  function clearTarget() { target = null; clearMarker(); renderStatus(); }
  function stop() { setAutoAttack(false); }
  function hunt(o) { if (!o || !eligible(o)) return clearTarget(); target = String(o.id); renderStatus(); clearTimeout(timer); poll(); }
  const distance = o => Math.max(Math.abs(hero().x - o.x), Math.abs(hero().y - o.y));
  function nearestInRange() {
    let best = null, bestDistance = Infinity;
    for (const other of others()) {
      if (!eligible(other)) continue;
      const range = distance(other);
      if (range <= 2 && range < bestDistance) { best = other; bestDistance = range; }
    }
    return best;
  }
  function renderAutoAttack() {
    host.dataset.autoAttack = String(settings.autoAttack);
    root.querySelector('#gear').classList.toggle('auto-active', settings.autoAttack);
    const checkbox = options.querySelector('[data-setting="autoAttack"]');
    if (checkbox) checkbox.checked = settings.autoAttack;
  }
  function setAutoAttack(enabled) {
    const changed = settings.autoAttack !== enabled;
    settings.autoAttack = enabled;
    clearTarget(); renderAutoAttack();
    if (changed) save();
    if (enabled && changed) { clearTimeout(timer); poll(); }
  }
  function nearest() {
    try {
      const candidates = others().filter(eligible).map(o => ({ o, road: roadLength(o) })).filter(o => Number.isFinite(o.road)).sort((a, b) => a.road - b.road);
      if (candidates.length) hunt(candidates[0].o);
      else { clearTarget(); status.textContent = 'Brak pasującego celu'; }
    } catch (error) { stop(); status.textContent = error.message; console.error('[Hunter+]', error); }
  }
  function tick() {
    if (!ready) return;
    const currentMap = engine()?.map?.d?.id ?? window.map?.id;
    if (mapId !== undefined && currentMap !== mapId) clearTarget();
    mapId = currentMap;
    if (engine()?.dead || window.g?.dead) return clearTarget();
    installMenus();
    if (inBattle()) { installMarker(); return; }
    let o = target && find(target);
    if (settings.autoAttack && (!o || !eligible(o) || distance(o) > 2)) {
      o = nearestInRange();
      const next = o ? String(o.id) : null;
      if (next !== target) { clearMarker(); target = next; }
    }
    installMarker();
    if (!o) return clearTarget();
    renderStatus();
    if (!eligible(o)) return;
    if (distance(o) <= 2) {
      if (typeof window._g === 'function') window._g('fight&a=attack&id=' + encodeURIComponent(target));
    }
  }
  // Wrap each player's existing menu while preserving its arguments and return value.
  const hooked = new WeakSet();
  function installMenus() {
    if (!engine()) return;
    for (const other of Object.values(engine().others.check())) {
      if (hooked.has(other) || typeof other.addShowEqAndMessageToMenu !== 'function') continue;
      hooked.add(other);
      const original = other.addShowEqAndMessageToMenu;
      other.addShowEqAndMessageToMenu = function (menu, ...args) {
        const result = original.call(this, menu, ...args);
        if (eligible(this.d)) menu.unshift(['Dobij', () => hunt(this.d)]);
        return result;
      };
    }
  }
  const drawableHooks = new WeakSet();
  const rendererHooks = new WeakMap(), rendering = new WeakSet(), rendererRemovers = [];
  const rendererReady = renderer => typeof renderer?.draw === 'function' && typeof renderer?.add === 'function';
  function markerVisible(o) {
    return ready && !!target && !!o && String(o.id) === target && eligible(o) && !inBattle() &&
      !(engine()?.dead || window.g?.dead) && (engine()?.map?.d?.id ?? window.map?.id) === mapId;
  }
  function drawMarker(ctx, master, map) {
    const rx = Number(master.rx ?? master.d.x), ry = Number(master.ry ?? master.d.y);
    const fh = Number(master.fh) || 48;
    const x = rx * 32 + 16 - (Number(map.offset?.[0]) || 0);
    let y = ry * 32 - fh / 2 + 32 - (Number(map.offset?.[1]) || 0);
    if (map.water?.[Math.round(rx) + Math.round(ry) * 256] != null) y += Number(master.waterTopModify) || 0;
    if (![x,y,fh].every(Number.isFinite)) return;
    ctx.save();
    try {
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.setLineDash([]); ctx.shadowBlur = 0;
      ctx.translate(x,y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // Dark and light outlines keep the red reticle visible over outfits and map textures.
      for (const [color,width] of [['#11151a',6],['#f4f7fa',4],['#ff3b45',2.5]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.arc(0,0,13,0,Math.PI * 2);
        ctx.moveTo(0,-20); ctx.lineTo(0,-10); ctx.moveTo(0,10); ctx.lineTo(0,20);
        ctx.moveTo(-20,0); ctx.lineTo(-10,0); ctx.moveTo(10,0); ctx.lineTo(20,0); ctx.stroke();
      }
      ctx.fillStyle = '#ff3b45'; ctx.beginPath(); ctx.arc(0,0,2,0,Math.PI * 2); ctx.fill();
    } finally { ctx.restore(); }
  }
  function nativeMarker() {
    const current = engine(), manager = current?.others;
    if (!target || !manager) return null;
    const master = manager.getById?.(target) || manager.getById?.(Number(target)) ||
      Object.values(manager.check?.() || {}).find(other => String(other.d?.id) === target);
    if (!master || !markerVisible(master.d)) return null;
    return {
      d: master.d, rx: master.rx ?? master.d.x, ry: master.ry ?? master.d.y,
      collider: null, tip: null,
      // NI's supported highest overlay order, also used by Gargonem's renderer adapters.
      getOrder: () => 20005,
      draw(ctx) {
        if (engine()?.others !== manager || !markerVisible(master.d)) return;
        drawMarker(ctx,master,current.map);
      }
    };
  }
  function installRenderer(renderer) {
    if (rendererHooks.get(renderer) === renderer.draw) return;
    const original = renderer.draw;
    function wrapped(...args) {
      // Another addon can wrap our wrapper; enqueue exactly one marker in that frame.
      if (rendering.has(renderer)) return original.apply(this,args);
      rendering.add(renderer);
      try {
        try {
          if (engine()?.renderer === renderer) {
            const marker = nativeMarker();
            if (marker) renderer.add(marker);
          }
        } catch (error) { console.warn('[Hunter+] Oznaczenie celu:', error); }
        return original.apply(this,args);
      } finally { rendering.delete(renderer); }
    }
    renderer.draw = wrapped; rendererHooks.set(renderer,wrapped);
    rendererRemovers.push(() => { if (renderer.draw === wrapped) renderer.draw = original; });
  }
  function installMarker() {
    if (!engine()) {
      const el = markerVisible(target && find(target)) && document.getElementById('other' + target);
      if (markedElement !== el || !targetMarker?.isConnected) {
        clearMarker();
        if (el) {
          markedElement = el; targetMarker = document.createElement('span');
          targetMarker.id = 'gogatki-better-x-target'; targetMarker.setAttribute('aria-hidden','true');
          targetMarker.style.cssText = 'position:absolute!important;inset:0!important;pointer-events:none!important;z-index:1!important';
          const shape = '<circle cx="22" cy="22" r="13"/><path d="M22 2v10m0 20v10M2 22h10m20 0h10"/>';
          targetMarker.attachShadow({mode:'open'}).innerHTML = `<style>:host{display:block!important;pointer-events:none!important}svg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px;overflow:visible;pointer-events:none}</style><svg viewBox="0 0 44 44" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#11151a" stroke-width="6">${shape}</g><g stroke="#f4f7fa" stroke-width="4">${shape}</g><g stroke="#ff3b45" stroke-width="2.5">${shape}</g><circle cx="22" cy="22" r="2" fill="#ff3b45"/></svg>`;
          el.append(targetMarker);
        }
      }
      return;
    }
    clearMarker();
    const renderer = engine().renderer;
    // Use the actual render queue even when NI cached its player-list getter earlier.
    if (rendererReady(renderer)) { installRenderer(renderer); return; }
    const manager = engine().others;
    if (drawableHooks.has(manager) || typeof manager.getDrawableList !== 'function') return;
    drawableHooks.add(manager);
    const original = manager.getDrawableList;
    manager.getDrawableList = function (...args) {
      const list = original.apply(this, args);
      if (engine()?.others !== manager || rendererReady(engine()?.renderer)) return list;
      const marker = nativeMarker();
      if (marker && Array.isArray(list)) return list.concat(marker);
      return list;
    };
  }
  const host = document.createElement('div');
  host.id = 'wild-hunt-standalone';
  host.style.cssText = 'position:fixed;z-index:2147483000;';
  const root = unsafeWindow.GogatkiWindows.createSurface(host);
  const gear = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/></svg>';
  root.innerHTML = `<style>
    :host{font:12px Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box}section{width:242px;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}header{height:28px;display:flex;align-items:center;background:#252b31;cursor:move;touch-action:none}strong{color:#12c9bd;flex:1;padding:0 8px}button{font:inherit;color:#c7d0d9;background:#38566c;border:1px solid #6d879a;border-radius:3px;padding:5px;cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid #12c9bd}#gear{width:26px;height:26px;padding:3px;display:flex;align-items:center;justify-content:center;color:#12c9bd;background:#252b31;border:0}main{padding:7px}.actions{display:flex;gap:4px}.actions button{flex:1}#status{margin-top:7px;overflow-wrap:anywhere;color:#b1c0cb}#settings{border-top:1px solid #668298;margin-top:7px;padding-top:5px}label{display:flex;align-items:center;gap:6px;margin:5px 0}input{font:inherit;background:#252b31;border:1px solid #668298;color:#c7d0d9;border-radius:3px;min-width:0}input[type=number]{width:70px;margin-left:auto}input[type=checkbox]{appearance:none;width:14px;height:14px;margin:0;display:grid;place-content:center}input:checked:after{content:'✓';color:#12c9bd;font-weight:bold}select{margin-left:auto;max-width:100px;background:#252b31;color:#c7d0d9}small{font-size:11px;color:#b1c0cb}[hidden]{display:none!important}section.collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed #gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
    #gear.auto-active{color:#ff3b45;background:#402429}
  </style><section class="panel"><header><strong>Hunter+</strong><button id="gear" title="Zwiń Hunter+ do docku" aria-label="Zwiń Hunter+ do docku">${gear}</button></header><main><div class="actions"><button id="nearest">Dobij</button><button id="stop">Stop</button></div><div id="status" role="status">Oczekiwanie na grę…</div><div id="settings"></div></main></section>`;
  document.body.append(host);
  const panel = root.querySelector('section'), status = root.querySelector('#status'), options = root.querySelector('#settings');
  for (const [name, text, type] of [['minLevel','Minimalny poziom','number'], ['maxLevel','Maksymalny poziom','number'], ['enemy','Atakuj wrogów','checkbox'], ['clanEnemy','Atakuj wrogów klanu','checkbox'], ['otherEnemy','Atakuj nieznajomych','checkbox'], ['autoAttack','Automatyczny atak w zasięgu 2 pól','checkbox']]) {
    const label = document.createElement('label'), input = document.createElement('input');
    input.type = type; input.dataset.setting = name; if (type === 'number') { input.min = '1'; input.value = settings[name]; } else input.checked = settings[name];
    label.append(document.createTextNode(text), input); options.append(label);
    input.onchange = () => { if (name === 'autoAttack') return setAutoAttack(input.checked); settings[name] = type === 'checkbox' ? input.checked : input.value; save(); };
  }
  for (const [name, text] of [['nearestKey','Dobij'], ['stopKey','Stop']]) {
    const label = document.createElement('label'), input = document.createElement('input');
    label.append(document.createTextNode(text + ' — klawisz'));
    input.type = 'text'; input.maxLength = 1; input.value = settings[name];
    input.autocomplete = 'off'; input.spellcheck = false;
    input.style.cssText = 'width:40px;margin-left:auto;text-align:center';
    input.title = 'Wpisz jeden znak; puste pole wyłącza skrót';
    input.addEventListener('input', () => {
      settings[name] = Array.from(input.value.trim().toLocaleLowerCase())[0] || '';
      input.value = settings[name]; save();
    });
    label.append(input); options.append(label);
  }
  function renderStatus() { status.textContent = target ? 'Polowanie: ' + (find(target)?.nick || target) : settings.autoAttack ? 'Autoatak: oczekiwanie na cel w zasięgu 2 pól' : 'Zatrzymano'; }
  function place() {
    panel.style.setProperty('--tile', '28px');
    panel.classList.toggle('collapsed', !!settings.collapsed);
    const label = settings.collapsed ? 'Rozwiń Hunter+' : 'Zwiń Hunter+ do docku';
    root.querySelector('#gear').title = label;
    root.querySelector('#gear').setAttribute('aria-label', label);
    if (window.__gogatkiTileDock?.isDocked(host)) return;
    settings.right = Math.max(0, Math.min(Number(settings.right) || 0, Math.max(0, innerWidth - host.offsetWidth)));
    settings.top = Math.max(0, Math.min(Number(settings.top) || 0, Math.max(0, innerHeight - host.offsetHeight)));
    host.style.right = settings.right + 'px'; host.style.top = settings.top + 'px';
  }
  root.querySelector('#gear').onclick = () => { settings.collapsed = !settings.collapsed; place(); save(); };
  root.querySelector('#gear').oncontextmenu = event => { event.preventDefault(); settings.collapsed = !settings.collapsed; place(); save(); };
  host.addEventListener('gogatki:toggle-auto-attack', () => setAutoAttack(!settings.autoAttack));
  root.querySelector('#nearest').onclick = nearest; root.querySelector('#stop').onclick = stop;
  const header = root.querySelector('header');
  header.onpointerdown = event => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const x = event.clientX, y = event.clientY, right = settings.right, top = settings.top;
    header.setPointerCapture(event.pointerId);
    header.onpointermove = e => { settings.right = right + x - e.clientX; settings.top = top + e.clientY - y; place(); };
    header.onpointerup = header.onpointercancel = () => { header.onpointermove = null; save(); };
  };
  window.addEventListener('resize', place);
  document.addEventListener('keydown', event => {
    if (!ready || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.repeat || event.composedPath().some(el => (el?.isContentEditable || el?.matches?.('input,textarea,select,[role=textbox]')))) return;
    const action = [[settings.nearestKey, nearest], [settings.stopKey, stop]].find(([code]) => code && code === event.key.toLocaleLowerCase());
    if (action) { event.preventDefault(); action[1](); }
  });
  // SI popup menu uses showMenu(event, entries); NI player menus are installed above.
  if (typeof window.showMenu === 'function' && !engine()) {
    const original = window.showMenu;
    window.showMenu = function (event, menu, ...args) {
      const el = event?.currentTarget?.closest?.('.other');
      const o = el && find(el.id.replace(/^other/, ''));
      if (o && eligible(o)) menu.unshift(['Dobij', () => { hunt(o); window.hideMenu?.(); }]);
      return original.call(this, event, menu, ...args);
    };
  }
  window.WildHuntStandalone = { nearest, stop, hunt, get target() { return target; } };
  place(); renderAutoAttack();
  function poll() {
    const wasReady = ready;
    ready = !!(hero() && (engine()?.others || window.g?.other));
    if (!ready) { if (target) clearTarget(); timer = setTimeout(poll, 200 + Math.floor(Math.random() * 151)); return; }
    if (!wasReady) renderStatus();
    try { tick(); } catch (error) { stop(); status.textContent = 'Błąd interfejsu gry'; console.error('[Hunter+]', error); }
    timer = setTimeout(poll, 200 + Math.floor(Math.random() * 151));
  }
  poll();
  window.addEventListener('pagehide', () => {
    clearTimeout(timer); ready = false; clearTarget();
    for (const remove of rendererRemovers.reverse()) remove();
  }, {once:true});
})();

  }
});




