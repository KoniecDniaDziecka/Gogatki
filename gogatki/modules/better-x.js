// GOGATKI-NATIVE-WINDOWS-BEGIN
// Native NI window chrome. Addon controls, saved state and SI panels retain their original behavior.
(() => {
 'use strict';
 const w=typeof unsafeWindow==='undefined'?(typeof window==='undefined'?null:window):unsafeWindow;if(!w?.document)return;const doc=w.document;
 const previous=w.GogatkiWindows;
 if(previous?.version>=7)return;
 const reuse=previous&&typeof previous.createSurface==='function'&&typeof previous.root==='function'&&typeof previous.hasFocus==='function';
 const surfaces=new WeakMap(),styled=new WeakMap(),frames=new WeakMap();let serial=0;
 const legacy={'standalone-loot-filter':{control:'[data-settings]',event:'click',title:'Lootfilter'},'wolacz-global-panel':{control:'[aria-label="Uchwyt do przesuwania przycisku"]',event:'contextmenu',title:'Wołacz Kolosy'}};
 const titles={'gogatek-panel':'Gogatki','spell-trigger-battle-queue':'Kolejka ruchów','spell-trigger-standalone':'Strategy','smart-autofight-standalone':'QF','wild-hunt-standalone':'Hunter+','gogatki-mapa-plus-settings':'Mapa+','gogatki-gift-options':'Gift — kolejka postaci','gogatki-gift-claim':'Gift','gogatki-alerts-reminder':'Wyczerpanie'};
 const settingsControls={'anty-x':'#gear','gogatki-alerts':'.gear'};
 const cosmetic=/^(?:all|color|background(?:-.+)?|border(?:-.+)?|box-shadow|text-shadow|font(?:-.+)?|letter-spacing|accent-color|appearance|-webkit-appearance|-webkit-text-.+|scrollbar-color|color-scheme|content|fill|stroke)$/;
 const selector=Object.keys(legacy).map(id=>'#'+id).join(',');
 const root=host=>host?.__gogatkiSurface||host?.shadowRoot||null;
 function add(node,...classes){const missing=classes.filter(c=>!node.classList.contains(c));if(missing.length)node.classList.add(...missing)}
 function splitSelectors(text){const out=[];let start=0,depth=0,quote='';for(let i=0;i<text.length;i++){const c=text[i];if(quote){if(c===quote&&text[i-1]!=='\\')quote='';continue}if(c==='"'||c==="'"){quote=c;continue}if(c==='('||c==='[')depth++;else if(c===')'||c===']')depth--;else if(c===','&&!depth){out.push(text.slice(start,i));start=i+1}}out.push(text.slice(start));return out}
 function styleText(text,host,scoped){
  const sheet=new w.CSSStyleSheet();try{sheet.replaceSync(text)}catch{return text}
  const hostSelector='#'+w.CSS.escape(host.id),surfaceSelector=hostSelector+' > [data-gogatki-surface]';
  const exclusion=':not([data-gogatki-chrome], [data-gogatki-chrome] *)';
  function walk(rules){let layout='',skin='';for(const rule of rules){
   if(rule.type===w.CSSRule.STYLE_RULE){
    if(/input[^,{]*::?(before|after)/.test(rule.selectorText))continue;
    const selected=splitSelectors(rule.selectorText).map(part=>{
     part=part.trim();if(scoped){if(part.includes(':host'))part=part.replace(/:host\(([^)]+)\)/g,hostSelector+'$1').replaceAll(':host',hostSelector);else if(!part.includes(hostSelector))part=surfaceSelector+' '+part}
     return part.includes('data-gogatki-chrome')?part:part.replace(/(::[\w-]+(?:\([^)]*\))?)?$/,exclusion+'$1');
    }).join(',');let geometry='',appearance='';
    for(const property of rule.style){const value=rule.style.getPropertyValue(property),priority=rule.style.getPropertyPriority(property);
     if(cosmetic.test(property)){if(property!=='all')appearance+=property+':'+value+';'}else geometry+=property+':'+value+(priority?'!important':'')+';';
    }
    if(geometry)layout+=selected+'{'+geometry+'}';
    // Keep active/collapsed dock icon colors, while the game owns normal window skin.
    if(appearance){if(/\.launcher|\.gear|#gear|\.q-control|\.strategy-control|\.auto-active|\.collapsed|data-active|data-auto-attack/.test(rule.selectorText))layout+=selected+'{'+appearance+'}';else skin+=selected+'{'+appearance+'}'}
   }else if(rule.type===w.CSSRule.MEDIA_RULE||rule.type===w.CSSRule.SUPPORTS_RULE){const inner=walk(rule.cssRules),at=rule.cssText.slice(0,rule.cssText.indexOf('{'));if(inner.layout)layout+=at+'{'+inner.layout+'}';if(inner.skin)skin+=at+'{'+inner.skin+'}'}else layout+=rule.cssText;
  }return{layout,skin}}
  const result=walk(sheet.cssRules);return '@layer gogatki-addon-skin {'+result.skin+'}\n'+result.layout;
 }
 function scopeStyles(surface,host){for(const style of surface.querySelectorAll('style'))if(styled.get(style)!==style.textContent){const next=styleText(style.textContent,host,true);style.textContent=next;styled.set(style,next)}}
 const compact=(host,panel)=>panel.classList.contains('collapsed')||host.dataset.compact==='true';
 function controlFor(host){return (root(host)||host).querySelector(legacy[host.id]?.control||'.gear,#gear,.q-control,.strategy-control,.control,[data-settings]')}
 function minimize(host,panel){
  if(host.id==='spell-trigger-battle-queue'){doc.getElementById('spell-trigger-standalone')&&controlFor(doc.getElementById('spell-trigger-standalone'))?.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));return}
  const control=controlFor(host);if(!control){host.hidden=true;return}
  const type=['smart-autofight-standalone','gogatki-proximity-build'].includes(host.id)?'click':legacy[host.id]?.event||'contextmenu';
  control.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true}));
 }
 function activate(node,fn){node.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();fn()});if(node.tagName!=='BUTTON')node.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();fn()}})}
 const opacityKey='gogatki:windows:opacity:v2';let opacityValues={};
 try{const saved=typeof GM_getValue==='function'?GM_getValue(opacityKey,{}):JSON.parse(w.localStorage.getItem(opacityKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))opacityValues={...saved}}catch{}
 function opacity(host,panel,state,level,persist=false){
  state.level=level;if(panel.dataset.opacityLvl!==String(level))panel.dataset.opacityLvl=String(level);
  state.opacity.title='Poziom tła: '+level+'/5 · kliknij, aby zmienić';state.opacity.setAttribute('aria-label','Zmień przezroczystość, poziom tła '+level+' z 5');
  if(persist){opacityValues[host.id]=level;try{if(typeof GM_setValue==='function')GM_setValue(opacityKey,{...opacityValues});else w.localStorage.setItem(opacityKey,JSON.stringify(opacityValues))}catch{}}
 }
 function frame(host,panel){
  if(!w.Engine||panel.id==='standalone-fullmetal')return;
  let header=panel.querySelector(':scope > header,:scope > .settings-header');
  if(!header&&host.id==='wolacz-global-panel'){
   header=doc.createElement('header');panel.append(header);
   header.addEventListener('pointerdown',event=>{if(event.button===0&&!event.target.closest('button,[role=button]'))controlFor(host)?.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:event.pointerId,button:event.button,clientX:event.clientX,clientY:event.clientY}))});
  }
  if(!header)return;
  let state=frames.get(panel);
  if(!state){
   const sourceTitle=header.querySelector('strong,b,h2,.title,.name,[id*="title"],[data-name]');
   const plain=[...header.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());
   const initialTitle=sourceTitle?.textContent.trim()||plain.map(n=>n.textContent.trim()).join(' ')||titles[host.id]||legacy[host.id]?.title||panel.getAttribute('aria-label')||host.id;
   for(const text of plain){const span=doc.createElement('span');text.before(span);span.append(text)}
   const chrome=doc.createElement('div');chrome.className='header-label-positioner';chrome.dataset.gogatkiChrome='';chrome.innerHTML='<div class="draggable-window-element"></div><div class="header-label"><div class="left-decor"></div><div class="right-decor"></div><div class="text"></div></div>';
   const caption=chrome.querySelector('.text');caption.textContent=initialTitle;caption.setAttribute('name',initialTitle);header.prepend(chrome);header.dataset.gogatkiSourceHeader='';
   let close=header.querySelector('.close,[data-close],[aria-label="Zamknij"]');if(host.id==='gogatki-mapa-plus-settings')close=header.querySelector('.toggle');
   const existingClose=!!close;if(!close){close=doc.createElement('button');close.type='button';close.setAttribute('aria-label','Zamknij okno dodatku');activate(close,()=>minimize(host,panel))}
   add(close,'close-button');close.innerHTML='<div class="ie-icon ie-icon-close"></div>';
   for(const name of ['pointerdown','mousedown'])close.addEventListener(name,e=>e.stopPropagation());
   const corner=doc.createElement('div');corner.className='close-button-corner-decor';corner.dataset.gogatkiChrome='';corner.append(close);header.after(corner);
   const tools=doc.createElement('div');tools.className='transparent-window-buttons-menu';tools.dataset.gogatkiChrome='';tools.innerHTML='<div class="increase-opacity" role="button" tabindex="0"></div>';
   const opacityButton=tools.firstElementChild;let settings=null;
   if(settingsControls[host.id]){settings=doc.createElement('div');settings.className='manage-configuration-button settings-button';settings.setAttribute('role','button');settings.tabIndex=0;settings.setAttribute('aria-label','Ustawienia dodatku');settings.title='Pokaż lub schowaj ustawienia';tools.append(settings);activate(settings,()=>{(root(host)||host).querySelector(settingsControls[host.id])?.click();frame(host,panel)})}
   const art=doc.createElement('div');art.className='border-image';art.dataset.gogatkiChrome='';art.setAttribute('aria-hidden','true');panel.append(art,tools);
   let body=panel.querySelector(':scope > main,:scope > .body,:scope > .drawer,:scope > .list');
   if(!body&&host.id!=='wolacz-global-panel'){
    const others=[...panel.children].filter(n=>n!==header&&!n.hasAttribute('data-gogatki-chrome')&&n.tagName!=='STYLE');
    if(others.length){body=doc.createElement('div');corner.after(body);body.append(...others)}
   }
   if(body){add(body,'content');body.dataset.gogatkiNativeContent=''}
   state={header,chrome,caption,sourceTitle,initialTitle,close,existingClose,settings,opacity:opacityButton,body,level:3};frames.set(panel,state);
   const saved=opacityValues[host.id];opacity(host,panel,state,Number.isInteger(saved)&&saved>=0&&saved<=5?saved:3);
   activate(opacityButton,()=>opacity(host,panel,state,(state.level+1)%6,true));
  }
  const small=compact(host,panel);
  for(const name of ['border-window','transparent','c-window'])panel.classList.toggle(name,!small);
  add(panel,'gogatki-native-window');if(panel.dataset.gogatkiNativeExpanded!==String(!small))panel.dataset.gogatkiNativeExpanded=String(!small);
  if(panel!==host&&host.id!=='gogatek-panel'&&panel.style.getPropertyValue('position')!=='relative')panel.style.setProperty('position','relative');
  let title=state.sourceTitle?.textContent.trim()||state.initialTitle;if(host.id==='gogatek-panel'){const version=header.querySelector('.version')?.textContent.trim();if(version)title+=' · '+version.replace(/^Wersja\s+/,'')}if(state.caption.textContent!==title){state.caption.textContent=title;state.caption.setAttribute('name',title)}
  if(state.settings){const control=(root(host)||host).querySelector(settingsControls[host.id]);state.settings.setAttribute('aria-expanded',control?.getAttribute('aria-expanded')||'false')}
  for(const node of panel.querySelectorAll('button,input,textarea,select')){
   if(node.closest('[data-gogatki-chrome]'))continue;
   if(node.matches('input:not([type=checkbox]),textarea,select'))add(node,'default');
   else if(node.tagName==='BUTTON'&&!header.contains(node)&&!node.classList.contains('item-slot'))add(node,'bck','button','small',...(node.matches('.red,.danger')?[]:['green']));
  }
  if(!small){
   for(const node of [panel,header,...panel.querySelectorAll('button,input,textarea,select')])if(!node.closest('[data-gogatki-chrome]'))for(const property of [...node.style])if(cosmetic.test(property)&&(/#(?:171b20|252b31|668298|12c9bd|c7d0d9|38566c|dce6ee)/i.test(node.style.getPropertyValue(property))||node===panel&&/^(background|border|box-shadow|color|font)/.test(property)))node.style.removeProperty(property);
  }
 }
 function normalize(surface,host){scopeStyles(surface,host);const panel=surface.querySelector(':scope > .panel,:scope > section,:scope > [role=dialog],:scope > .box');if(panel)frame(host,panel)}
 function checkboxCSS(scope=''){
  const input=(scope+' input[type=checkbox]:not([role=switch]):not([hidden]):not(.mk-switch input):not(.switch input):not(.toggle-switch input)').trim();
  return `
${input}{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;display:inline-grid!important;place-content:center!important;flex:0 0 14px!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;max-width:14px!important;max-height:14px!important;position:relative!important;inset:auto!important;margin:0!important;padding:0!important;vertical-align:middle!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;box-shadow:none!important;filter:none!important;opacity:1!important;transform:none!important;cursor:pointer!important}
${input}::before,${input}::after{content:none!important;display:none!important;background:none!important;box-shadow:none!important}
${input}:checked{border-color:#12c9bd!important}
${input}:checked::after{content:''!important;display:block!important;position:static!important;inset:auto!important;box-sizing:content-box!important;width:7px!important;height:4px!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:solid #12c9bd!important;border-width:0 0 2px 2px!important;border-radius:0!important;background:none!important;box-shadow:none!important;transform:rotate(-45deg)!important}
${input}:indeterminate::after{content:''!important;display:block!important;position:static!important;inset:auto!important;width:8px!important;height:0!important;margin:0!important;padding:0!important;border:solid #12c9bd!important;border-width:0 0 2px!important;background:none!important;transform:none!important}
${input}:disabled{opacity:.45!important;cursor:not-allowed!important}
${input}:focus-visible{outline:2px solid #12c9bd!important;outline-offset:1px!important}
${scope} :is(.c-checkbox__label,.checkbox-custom label)::before,${scope} :is(.c-checkbox__label,.checkbox-custom label)::after{content:none!important;display:none!important;background:none!important;box-shadow:none!important}
${scope} .checkbox-custom:has(> input[type=checkbox]){display:flex!important;align-items:flex-start!important;gap:7px!important}
${scope} .checkbox-custom>.c-checkbox__label{flex:1;padding-left:0!important}
`;
 }
 let checkboxSheet=null;
 function skinSurface(surface){
  if(surface?.nodeType===11&&'adoptedStyleSheets'in surface)try{if(!checkboxSheet){checkboxSheet=new w.CSSStyleSheet();checkboxSheet.replaceSync(checkboxCSS())}if(!surface.adoptedStyleSheets.includes(checkboxSheet))surface.adoptedStyleSheets=[...surface.adoptedStyleSheets,checkboxSheet]}catch{}
  return surface;
 }
 function createSurface(host){
  // Installed userscripts and downloaded modules can carry different helper versions.
  // Preserve the live engine: a second set of legacy observers rewrites its styles indefinitely.
  if(reuse)return skinSurface(previous.createSurface(host));
  if(!w.Engine)return skinSurface(host.shadowRoot||host.attachShadow({mode:'open'}));
  if(surfaces.has(host))return surfaces.get(host);if(!host.id)host.id='gogatki-native-host-'+(++serial);
  const surface=doc.createElement('div');surface.dataset.gogatkiSurface='';surface.host=host;surface.getElementById=id=>surface.querySelector('#'+w.CSS.escape(id));host.__gogatkiSurface=surface;
  const html=Object.getOwnPropertyDescriptor(w.Element.prototype,'innerHTML');Object.defineProperty(surface,'innerHTML',{get(){return html.get.call(this)},set(value){const template=doc.createElement('template');template.innerHTML=value;for(const style of template.content.querySelectorAll('style'))style.textContent=styleText(style.textContent,host,true);html.set.call(this,template.innerHTML);for(const style of this.querySelectorAll('style'))styled.set(style,style.textContent);normalize(this,host)}});
  host.append(surface);surfaces.set(host,surface);let pending=false;const observer=new w.MutationObserver(()=>{if(!pending){pending=true;w.queueMicrotask(()=>{pending=false;normalize(surface,host)})}});observer.observe(surface,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});return surface;
 }
 function scanLegacy(){
  if(!w.Engine)return;
  for(const style of doc.querySelectorAll('style')){const text=style.textContent;if(style.hasAttribute('data-gogatki-native-base')||styled.get(style)===text||text.includes('html[data-cyberpunk')||text.length>90000)continue;if(Object.keys(legacy).some(id=>text.includes('#'+id))){const next=styleText(text,{id:'gogatki-legacy'},false);style.textContent=next;styled.set(style,next)}}
  for(const panel of doc.querySelectorAll(selector))frame(panel,panel);
 }
 const style=doc.createElement('style');style.dataset.gogatkiNativeBase='';style.textContent=`
[data-gogatki-surface]{display:contents}
.gogatki-native-window[data-gogatki-native-expanded=true]{background:none!important;border:0!important;box-shadow:none!important;isolation:isolate;color:var(--cp-text,#ddd)!important}
.gogatki-native-window[data-gogatki-native-expanded=true]>[data-gogatki-source-header]{display:contents!important;font:inherit!important;color:inherit!important}
.gogatki-native-window[data-gogatki-native-expanded=true]>[data-gogatki-source-header]>:not([data-gogatki-chrome]){display:none!important}
.gogatki-native-window[data-gogatki-native-expanded=false] [data-gogatki-chrome]{display:none!important}
.gogatki-native-window[data-gogatki-native-expanded=true]>[data-gogatki-native-content]{padding:0 5px 5px!important;max-height:75vh!important;overflow:auto!important;color:var(--cp-text,#ddd);font-size:12px;line-height:1.4}
.gogatki-native-window [data-gogatki-native-content],.gogatki-native-window [data-gogatki-native-content] *{scrollbar-width:thin;scrollbar-color:var(--cp-line,#d1d2d385) transparent}
.gogatki-native-window [data-gogatki-native-content]{color-scheme:dark}
.gogatki-native-window [hidden]{display:none!important}
#wolacz-global-panel[data-gogatki-native-expanded=true]{display:flex;flex-direction:column}
#wolacz-global-panel[data-gogatki-native-expanded=true] .header-label-positioner{order:-1}
#wolacz-global-panel[data-gogatki-native-expanded=true] [aria-label="Uchwyt do przesuwania przycisku"]{display:none!important}
`;
 style.textContent=(reuse?'':style.textContent)+checkboxCSS(':is([data-gogatki-surface],.gogatki-native-window,#gogatek-panel,#standalone-fullmetal,#gogatki-clan-depo,#e2-caller-panel,#standalone-loot-filter,#wolacz-global-panel)');
 function install(){(doc.head||doc.documentElement).append(style);if(reuse)return;scanLegacy();let pending=false;const observer=new w.MutationObserver(records=>{if(pending||!records.some(r=>r.type==='attributes'||r.target.nodeName==='STYLE'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.tagName==='STYLE'||n.matches?.(selector)||n.querySelector?.(selector)))))return;pending=true;w.queueMicrotask(()=>{pending=false;scanLegacy()})});observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-compact']});w.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 w.GogatkiWindows=Object.freeze({version:7,createSurface,root:reuse?previous.root:root,hasFocus:reuse?previous.hasFocus:host=>!!host&&(doc.activeElement===host||host.contains(doc.activeElement))});if(doc.documentElement)install();else doc.addEventListener('DOMContentLoaded',install,{once:true});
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




