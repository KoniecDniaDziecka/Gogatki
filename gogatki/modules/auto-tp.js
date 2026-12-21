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





