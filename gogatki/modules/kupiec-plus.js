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

// Kupiec+ 1.0.2 — Greater Merchant + Divide Et Impera (Maddonz, Barlag).
GogatkiRuntime.register({
  id: 'kupiec-plus',
  name: 'Kupiec+',
  description: 'Sprzedaż i uzupełnianie (NI) oraz dzielenie stosów (NI/SI).',
  start() {
    'use strict';
    const window = unsafeWindow;
    const document = window.document;
// Adaptery Kupca+ dla Gogatków, na podstawie samodzielnych adaptacji Maddonza (Barlag).
function createAddon(config, feature) {
  'use strict';
  const marker = Symbol.for('gogatki.' + config.id + '.instance');
  if (window[marker]) return;
  window[marker] = true;
  const key = 'kupiec-plus:global:v1';
  let saved = {};
  try { saved = GM_getValue(key, null); } catch {}
  if (saved == null) {
    try { saved = JSON.parse(window.localStorage.getItem('maddonz-extracted:merchant-divide:v1')) || {}; } catch { saved = {}; }
  }
  const defaults = {active:true, collapsed:false, right:18, top:160, ...config.defaults};
  const state = {...defaults};
  for (const name of Object.keys(defaults)) {
    if (typeof saved?.[name] === typeof defaults[name] &&
        (typeof saved?.[name] !== 'number' || Number.isFinite(saved[name]))) state[name] = saved[name];
  }
  let stopped = false, host, root, implementation = {}, started = false, cancelQuestion;
  const removers = [], timers = new Set(), hooked = new WeakMap(), packetWaiters = new Set();
  const before = [], after = [], menuHandlers = [];
  const save = () => {try {GM_setValue(key, { ...state });} catch {}};
  const safe = fn => {try {return fn();} catch (error) {report(error.message);console.error('['+config.name+']',error);}};
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function listen(owner, event, fn, options) {
    owner?.addEventListener(event, fn, options);
    removers.push(() => owner?.removeEventListener(event, fn, options));
  }
  function delay(fn, ms) {
    const timer = setTimeout(() => {timers.delete(timer);if (!stopped) safe(fn);}, ms);
    timers.add(timer); return timer;
  }
  function hook(owner, name, callbacks) {
    if (!owner || typeof owner[name] !== 'function') return false;
    let keys = hooked.get(owner);
    if (!keys) {keys = new Set();hooked.set(owner, keys);}
    if (keys.has(name)) return true;
    const original = owner[name];
    function wrapped(...args) {
      if (stopped) return Reflect.apply(original, this, args);
      const call = {args, result:undefined, prevent:false, owner:this, original};
      safe(() => callbacks.before?.(call));
      if (!call.prevent) call.result = Reflect.apply(original, this, call.args);
      safe(() => callbacks.after?.(call));
      return call.result;
    }
    try {owner[name] = wrapped;} catch {return false;}
    if (owner[name] !== wrapped) return false;
    keys.add(name);
    removers.push(() => {if (owner[name] === wrapped) owner[name] = original;});
    return true;
  }
  const engine = () => window.Engine?.hero?.d ? window.Engine : null;
  const hero = () => engine()?.hero.d || window.hero;
  const map = () => engine()?.map?.d || window.map || {};
  const stats = item => item?._cachedStats || Object.fromEntries(String(item?.stat || '').split(';').filter(Boolean).map(pair => {
    const at = pair.indexOf('=');return at < 0 ? [pair,''] : [pair.slice(0,at),pair.slice(at+1)];
  }));
  const items = () => engine()?.items?.test?.()?.items || window.g?.item || {};
  const playerItems = () => Object.entries(items()).map(([id,item]) => ({...item,id:item.id ?? id})).filter(item => item.loc === 'g');
  const inBattle = () => !!(engine()?.lock || window.g?.lock)?.check?.('battle');
  function report(text) {if (root) root.querySelector('.status').textContent = text || '';}
  function request(query, options = {}) {
    return new Promise((resolve, reject) => {
      if (stopped || !state.active || typeof window._g !== 'function') return reject(Error('Dodatek jest wyłączony lub gra nie jest gotowa.'));
      let done = false;
      const finish = (error, packet) => {
        if (done) return;done = true;clearTimeout(timer);timers.delete(timer);
        packetWaiters.delete(waiter);error ? reject(error) : resolve(packet);
      };
      const waiter = {consume:options.consume, finish};
      const timer = delay(() => finish(Error('Brak odpowiedzi gry.')), 15000);
      packetWaiters.add(waiter);
      try {window._g(query, packet => {
        if (!options.consume || Object.hasOwn(packet || {},options.consume)) finish(null,packet || {});
      },options.data);} catch (error) {finish(error);}
    });
  }
  function packets(stage, packet) {
    if (!packet || typeof packet !== 'object') return;
    if (stage === 'before') for (const waiter of packetWaiters) {
      if (waiter.consume && Object.hasOwn(packet,waiter.consume)) {
        const copy = {...packet};delete packet[waiter.consume];waiter.finish(null,copy);
      }
    }
    for (const fn of stage === 'before' ? before : after) safe(() => fn(packet));
  }
  function message(text) {report(text);window.message?.(text);}
  function ask(text, choices) {
    if (!root || stopped || !state.active) return Promise.resolve(null);
    cancelQuestion?.();
    return new Promise(resolve => {
      const area = root.querySelector('.question');area.replaceChildren();area.hidden = false;
      let settled=false;
      const finish=value=>{if(settled)return;settled=true;area.hidden=true;cancelQuestion=null;resolve(value);};
      cancelQuestion=()=>finish(null);
      const label = document.createElement('p');label.textContent = text;area.append(label);
      for (const [caption,value] of choices) {
        const button = document.createElement('button');button.textContent = caption;
        button.addEventListener('click', () => finish(state.active ? value : null), {once:true});area.append(button);
      }
    });
  }
  function shortcut(event, value) {
    return state.active && value && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey &&
      !event.composedPath().some(node => node?.matches?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) &&
      event.key.toLowerCase() === value.toLowerCase();
  }
  function itemAt(event) {
    let node = (event.target === document ? event.currentTarget : event.target)?.closest?.('.item,[iid],[data-item-id]');
    node ||= event.currentTarget?.querySelector?.('.item');
    const direct = window.$?.(node)?.data?.('item');
    if (direct?.id != null) return direct;
    const id = node?.dataset?.itemId || node?.getAttribute?.('iid') || node?.id?.replace(/^item/,'') ||
      [...(node?.classList || [])].find(c => /^item-id-/.test(c))?.slice(8);
    return items()[id] || engine()?.items?.getItemById?.(id);
  }
  function place() {
    if (!host || state.collapsed || window.__gogatkiTileDock?.isDocked(host)) return;
    const box = host.getBoundingClientRect();
    state.right = Math.max(0,Math.min(state.right,innerWidth-box.width));
    state.top = Math.max(0,Math.min(state.top,innerHeight-box.height));
    host.style.right = state.right+'px';host.style.top = state.top+'px';
  }
  const svg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>';
  function render() {
    host.dataset.compact = String(state.collapsed);
    root.querySelector('.panel').classList.toggle('collapsed',state.collapsed);
    root.querySelector('.gear').setAttribute('aria-expanded',String(!state.collapsed));
    place();
  }
  function createPanel() {
    host = document.createElement('div');host.id = 'gogatki-'+config.id;
    host.style.cssText = 'all:initial;display:block;position:fixed;z-index:2147483000;';
    root = unsafeWindow.GogatkiWindows.createSurface(host);
    const fields = (config.fields || []).map(([name,label,type='checkbox',extra='']) =>
      `<label class="${type==='checkbox'?'check':'field'}">${type==='checkbox'?'':escape(label)}<input data-key="${name}" type="${type}" ${extra}>${type==='checkbox'?escape(label):''}</label>`).join('');
    root.innerHTML = `<style>
      :host{all:initial;color-scheme:dark}*{box-sizing:border-box;text-shadow:none} [hidden]{display:none!important}
      .panel{width:242px;max-width:100vw;font:12px/1.4 Arial,sans-serif;color:#c7d0d9;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
      header{display:flex;align-items:center;justify-content:space-between;height:28px;background:#252b31;cursor:move;touch-action:none;user-select:none}
      strong{padding-left:8px;color:#12c9bd}button{font:12px Arial,sans-serif;color:#c7d0d9;background:#38566c;border:1px solid #6d879a;border-radius:3px;padding:5px;cursor:pointer}
      .gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;border:0;color:#12c9bd;background:#252b31}.gear svg{pointer-events:none;display:block}
      main{display:grid;gap:8px;padding:8px;max-height:calc(100vh - 32px);overflow:auto}p{margin:0}.description,.status{font-size:11px;color:#b1c0cb;overflow-wrap:anywhere}
      .options{display:grid;gap:8px;border-top:1px solid #668298;padding-top:8px}label{display:flex;gap:7px;align-items:center}.field{display:grid;gap:3px}
      input{font:12px Arial,sans-serif;color:#c7d0d9;background:#252b31;border:1px solid #668298;border-radius:3px;padding:5px;min-width:0;width:100%}
      input[type=checkbox]{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;margin:0;padding:0;background:#171b20}
      input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}
      :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}.actions{display:flex;gap:5px;flex-wrap:wrap}.question{display:grid;gap:6px;border-top:1px solid #668298;padding-top:8px}
      :host([data-compact="true"]){display:none!important}
    </style><section class="panel" aria-label="${escape(config.name)}"><header><strong>${escape(config.name)}</strong><button class="gear" aria-label="Zwiń ${escape(config.name)} do docka" title="LPM / PPM: zwiń do docka">${svg}</button></header><main>
      <label><input type="checkbox" data-key="active">Włączony</label><p class="description">${escape(config.description)}</p><div class="actions"></div><div class="question" hidden></div><div class="options">${fields}</div><p class="status" role="status"></p></main></section>`;
    document.body.append(host);
    for (const input of root.querySelectorAll('input[data-key]')) {
      const name = input.dataset.key;input.type === 'checkbox' ? input.checked=state[name] : input.value=state[name];
      listen(input,'change',() => {
        if (!input.reportValidity()) return;
        state[name] = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value.trim();
        if(name==='active' && !state.active)cancelQuestion?.();
        save();safe(() => implementation.change?.(name));
      });
    }
    const gear = root.querySelector('.gear'), header = root.querySelector('header');
    let drag, moved = false;
    listen(gear,'click',event => {if (moved && event.detail !== 0) return;state.collapsed=!state.collapsed;render();save();});
    listen(gear,'contextmenu',event => {event.preventDefault();state.collapsed=!state.collapsed;render();save();});
    listen(header,'pointerdown',event => {if(event.button!==0)return;moved=false;drag={x:event.clientX,y:event.clientY,right:state.right,top:state.top};if(!gear.contains(event.target))header.setPointerCapture(event.pointerId);});
    listen(header,'pointermove',event => {if(!drag)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!moved&&Math.hypot(dx,dy)<4)return;moved=true;header.setPointerCapture(event.pointerId);state.right=drag.right-dx;state.top=drag.top+dy;place();});
    for (const name of ['pointerup','pointercancel','lostpointercapture']) listen(header,name,() => {if(drag){drag=null;save();}});
    listen(window,'resize',() => {render();save();});render();
  }
  const R = {state,config,engine,hero,map,stats,items,playerItems,inBattle,request,report,message,ask,hook,listen,delay,shortcut,itemAt,escape,
    get root(){return root;},get stopped(){return stopped;},get active(){return state.active && !stopped;},
    packets(phase,fn){(phase==='before'?before:after).push(fn);},
    menu(fn){menuHandlers.push(fn);},
    action(name,fn){const button=document.createElement('button');button.textContent=name;listen(button,'click',() => {if(R.active)Promise.resolve(safe(fn)).catch(error=>report(error.message));});root.querySelector('.actions').append(button);},
    cleanup(fn){removers.push(fn);}, save,
  };
  function connect() {
    if (stopped || !document.body || !hero()?.id) return;
    if (!started) {
      createPanel();started=true;
      if(config.niOnly && !engine()){report('Ten dodatek obsługuje tylko nowy interfejs.');return;}
      implementation = feature(R) || {};
    }
    if(config.niOnly && !engine())return;
    const owner = engine()?.communication || window, name = engine()?'parseJSON':'parseInput';
    hook(owner,name,{before:call=>packets('before',call.args[0]),after:call=>packets('after',call.args[0])});
    const callbacks = {before:call=>{if(!R.active)return;const menu=engine()?call.args[0]:call.args[1],event=engine()?call.args[1]:call.args[0];for(const fn of menuHandlers)fn(menu,event,call);}};
    if(menuHandlers.length)hook(engine()?.interface || window,engine()?'showPopupMenu':'showMenu',callbacks);
    safe(() => implementation.tick?.());
  }
  function cleanup() {
    stopped=true;cancelQuestion?.();clearInterval(interval);for(const timer of timers)clearTimeout(timer);timers.clear();
    for(const waiter of packetWaiters)waiter.finish(Error('Strona została zamknięta.'));
    for(const remove of removers.reverse())safe(remove);host?.remove();delete window[marker];
  }
  const interval = setInterval(connect,750);
  listen(window,'pagehide',cleanup,{once:true});connect();save();
}

const merchantModule = (() => {
const config = {
  id:'greater-merchant',name:'Greater Merchant',niOnly:true,
  description:'Uzupełnia trzy kategorie w sklepie i ulepszaniu. Działa na NI.',
  defaults:{fillKey:'',sellKey:''},
  fields:[['fillKey','Skrót uzupełniania','text','maxlength="1"'],['sellKey','Skrót finalizacji sprzedaży','text','maxlength="1"']],
};
function run(R) {
  function fill() {
    if(!R.active)return;
    if(R.engine()?.shop)for(const button of [...document.querySelectorAll('.great-merchamp .button')].slice(0,3))button.click();
    if(R.engine()?.crafting?.enhancement)for(const button of [...document.querySelectorAll('.autofiller .button:not(.autofiller-config-btn)')].slice(0,3))button.click();
  }
  function sell(){if(R.active && R.engine()?.shop)document.querySelector('.finalize-button .button')?.click();}
  R.action('Uzupełnij',fill);R.action('Sprzedaj',sell);
  R.listen(document,'keydown',event=>{
    if(R.shortcut(event,R.state.fillKey)){event.preventDefault();fill();}
    else if(R.shortcut(event,R.state.sellKey)){event.preventDefault();sell();}
  });
  const craftingWindows=new WeakSet();
  return {tick(){
    R.hook(R.engine()?.shop,'greatMerchant',{before:call=>{
      if(!R.active)return;
      call.prevent=true;
      for(const category of [1,2,3])call.result=Reflect.apply(call.original,call.owner,[category]);
    }});
    const wnd=R.engine()?.crafting?.wndEl;
    if(wnd && !craftingWindows.has(wnd)) {
      craftingWindows.add(wnd);R.listen(wnd,'click',event=>{
        if(!R.active || !event.target.closest?.('.autofiller .button:not(.autofiller-config-btn)'))return;
        const filler=R.engine()?.crafting?.enhancement?.enchant?.autofiller;
        if(typeof filler?.autofillFrom==='function')for(const category of [1,2,3])filler.autofillFrom(category);
      });
    }
  }};
}

return { config, run };
})();

const divideModule = (() => {
const config = {
  id:'divide-et-impera',name:'Divide Et Impera',description:'Dzieli stosy: /2 na pół, /N na N części, 10*3+5 na podane porcje. Shift: pół, Ctrl: pojedynczo.',
  defaults:{itemId:'',expression:'/2'},fields:[['itemId','ID przedmiotu','text'],['expression','Podział stosu','text']],
};
function run(R) {
  let busy=false, splitContext=null;
  function plan(value,total) {
    const text=String(value).replace(/\s+/g,'').toLowerCase().replace(/(\d+)([kmg])/g,(_,n,s)=>String(Number(n)*({k:1e3,m:1e6,g:1e9}[s])));
    if(!Number.isSafeInteger(total)||total<2)throw Error('Stos musi zawierać co najmniej 2 przedmioty.');
    let parts;
    if(/^\/\d+$/.test(text)) {
      const times=Number(text.slice(1));parts=[{amount:Math.floor(total/times),times}];
    } else if(/^\d+(?:[+*]\d+)*$/.test(text)) {
      parts=text.split('+').map(term=>{const [amount,...factors]=term.split('*').map(Number);return {amount,times:factors.reduce((a,b)=>a*b,1)};});
    } else throw Error('Nieprawidłowy podział. Przykłady: /2, /10, 10*3+5.');
    if(parts.some(p=>!Number.isSafeInteger(p.amount)||!Number.isSafeInteger(p.times)||p.amount<1||p.times<1))throw Error('Wszystkie porcje muszą być dodatnimi liczbami całkowitymi.');
    if(parts.reduce((sum,p)=>sum+p.amount*p.times,0)>total)throw Error('Nie posiadasz takiej ilości przedmiotów.');
    return parts;
  }
  async function split(item,value,total) {
    if(busy || !R.active)return;
    busy=true;
    try {
      total=Number(total ?? R.stats(item).amount ?? R.stats(item).ammo);
      const parts=plan(value,total);
      let remaining=total;
      for(const part of parts)for(let n=0;n<part.times;n++) {
        if(!R.active)return;
        if(part.amount>=remaining)continue; // Ostatnia pozostała porcja już istnieje w stosie.
        const packet=await R.request('moveitem&st=0&id='+encodeURIComponent(item.id)+'&x='+Number(item.x)+'&y='+Number(item.y)+'&findslot=1&split='+part.amount);
        if(!packet.item)throw Error('Gra nie potwierdziła podziału. Sprawdź wolne miejsce w torbie.');
        remaining-=part.amount;
      }
      R.report('Podział stosu zakończony.');
    } catch(error){R.report(error.message);} finally {busy=false;}
  }
  const byId=id=>R.items()[id] || R.engine()?.items?.getItemById?.(id);
  function fromQuery(query){try{return new URLSearchParams(String(query)).get('id');}catch{return null;}}
  function quick(event) {
    if(!R.active || (!event.shiftKey&&!event.ctrlKey))return false;
    const item=R.itemAt(event);if(!item)return false;
    const total=Number(R.stats(item).amount || R.stats(item).ammo);if(!(total>1))return false;
    event.preventDefault?.();event.stopImmediatePropagation?.();void split(item,event.ctrlKey?'/'+total:'/2',total);return true;
  }
  R.listen(document,'contextmenu',quick,true);
  R.menu((menu,event,call)=>{if(event && quick(event)){menu.splice(0);call.prevent=true;}});
  R.action('Podziel stos',()=>{
    const item=byId(R.state.itemId);if(!item)return R.report('Nie znaleziono przedmiotu o tym ID.');
    return split(item,R.state.expression);
  });
  return {tick(){
    const equipment=R.engine()?.heroEquipment;
    R.hook(equipment,'alertWindow',{before:call=>{splitContext={total:Number(call.args[0]),query:call.args[1]};}});
    R.hook(equipment,'checkValue',{before:call=>{
      if(!R.active)return;const item=byId(fromQuery(call.args[2]));if(!item)return;
      call.prevent=true;void split(item,call.args[0],call.args[1]);
    }});
    R.hook(window,'setOnlyPositiveNumberInInputWithLetter',{before:call=>{
      if(R.active && (call.args[0]?.is?.('#divide-items') || call.args[0]?.id==='divide-items'))call.prevent=true;
    }});
    R.hook(window,'mAlert',{before:call=>{
      if(!R.active)return;
      if(!R.engine() && window.g?.split) {
        const splitData=window.g.split;
        const text=window._t?.('item_split %max%',{'%max%':splitData[3]-1},'item');
        if(text && String(call.args[0]).startsWith(text)) {
          const item=byId(splitData[0]);if(!item)return;delete window.g.split;
          call.args=[call.args[0],3,[()=>void split(item,document.querySelector('input[name="mAlertInput"]')?.value,splitData[3]),()=>{}]];
        }
      } else if(splitContext && Array.isArray(call.args[1])) {
        const text=window._t?.('item_split %max%',{'%max%':splitContext.total-1},'item');
        if(text && String(call.args[0]).startsWith(text)) {
          const {total,query}=splitContext,item=byId(fromQuery(query));if(!item)return;
          call.args[1]=call.args[1].map((option,index)=>index?option:{...option,callback:()=>{
            const value=document.querySelector('#divide-items')?.value;
            if(value){void split(item,value,total);return true;}
          }});
        }
      }
    }});
  }};
}

return { config, run };
})();

// Wspólny panel Gogatków dla adaptacji Greater Merchant i Divide Et Impera.
const config = {
  id: 'kupiec-plus',
  name: 'Kupiec+',
  description: 'Sprzedaż i uzupełnianie (NI), dzielenie stosów (NI/SI). Shift + PPM: pół stosu, Ctrl + PPM: pojedynczo.',
  defaults: {
    ...merchantModule.config.defaults,
    ...divideModule.config.defaults,
    merchantEnabled: true, divideEnabled: true,
  },
  fields: [
    ['merchantEnabled', 'Handel (NI)'],
    ['divideEnabled', 'Dzielenie stosów'],
    ...merchantModule.config.fields,
    ...divideModule.config.fields,
  ],
};

// Zachowaj indywidualne preferencje przy pierwszym uruchomieniu wspólnej wersji.
function readPrevious(id) {
  try {
    const value = JSON.parse(localStorage.getItem('maddonz-extracted:' + id + ':v1'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch { return null; }
}
let savedCombined;
try { savedCombined = GM_getValue('kupiec-plus:global:v1', null); } catch {}
if (!savedCombined && !readPrevious('merchant-divide')) {
  for (const [module, enabled] of [[merchantModule, 'merchantEnabled'], [divideModule, 'divideEnabled']]) {
    const saved = readPrevious(module.config.id);
    if (!saved) continue;
    if (typeof saved.active === 'boolean') config.defaults[enabled] = saved.active;
    for (const key of Object.keys(module.config.defaults)) {
      if (typeof saved[key] === typeof module.config.defaults[key]) config.defaults[key] = saved[key];
    }
  }
}

function run(R) {
  function component(key, title, niOnly = false) {
    const part = Object.create(R);
    Object.defineProperty(part, 'active', {
      get: () => R.active && R.state[key] && (!niOnly || Boolean(R.engine())),
    });
    part.shortcut = (event, value) => part.active && R.shortcut(event, value);
    part.request = (query, options) => part.active
      ? R.request(query, options)
      : Promise.reject(Error(title + ' jest wyłączony.'));
    part.action = (name, action) => {
      R.action(name, () => { if (part.active) return action(); });
      R.root.querySelector('.actions').lastElementChild.dataset.component = key;
    };
    return part;
  }
  const merchant = component('merchantEnabled', 'Greater Merchant', true);
  const divide = component('divideEnabled', 'Divide Et Impera');
  const merchantRuntime = merchantModule.run(merchant) || {};
  const divideRuntime = divideModule.run(divide) || {};

  function refreshControls() {
    const ni = Boolean(R.engine());
    const input = R.root.querySelector('[data-key="merchantEnabled"]');
    input.disabled = !ni;
    input.checked = ni && R.state.merchantEnabled;
    for (const button of R.root.querySelectorAll('[data-component]')) {
      button.disabled = button.dataset.component === 'merchantEnabled' ? !merchant.active : !divide.active;
    }
  }
  refreshControls();
  if (!R.engine()) R.report('SI: działa dzielenie stosów. Greater Merchant wymaga NI.');
  return {
    tick() {
      merchantRuntime.tick?.();
      divideRuntime.tick?.();
    },
    change(key) {
      merchantRuntime.change?.(key);
      divideRuntime.change?.(key);
      refreshControls();
    },
  };
}

createAddon(config, run);

  }
});
