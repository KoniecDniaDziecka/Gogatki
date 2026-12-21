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

GogatkiRuntime.register({id:"anty-x",name:"Anty X",description:"Filtr ataków PvP według relacji, poziomów i listy chronionych graczy.",start() {
    // Keep checkbox styling consistent in already installed Gogatki panels.
    const gogatkiRoot = unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'));
    if (gogatkiRoot && !gogatkiRoot.getElementById('gogatki-anty-x-checkboxes')) {
        const checkboxStyle = document.createElement('style');
        checkboxStyle.id = 'gogatki-anty-x-checkboxes';
        checkboxStyle.textContent = "input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\ninput[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\ninput[type=\"checkbox\"]::before{content:none!important;display:none!important}\ninput[type=\"checkbox\"]::after{content:none!important;display:none!important}\ninput[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\ninput[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\ninput[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n";
        gogatkiRoot.appendChild(checkboxStyle);
    }

    const window = unsafeWindow;
(() => {
    'use strict';
    if (window.top !== window.self || window.__antyX) return;
    window.__antyX = true;
    const KEY = 'anty-x:global:v1';
    const LEGACY_KEY = 'anty-x:v1';
    const defaults = { enabled: true, showMessages: true, minLevel: '', maxLevel: '',
        attack: { clan: false, friend: false, clanFriend: false, other: true, enemy: true, clanEnemy: true },
        players: [], maps: [], hotkey: '', collapsed: false, settings: false, x: 20, y: 100 };
    // Userscript storage is shared across characters and world domains.
    let saved = GM_getValue(KEY, null);
    if (saved === null) {
        // Migrate once from the first world opened after this update.
        try { saved = JSON.parse(window.localStorage.getItem(LEGACY_KEY)) || {}; } catch { saved = {}; }
    }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
    const config = { ...defaults, ...saved, attack: { ...defaults.attack, ...saved.attack } };
    const save = () => GM_setValue(KEY, JSON.parse(JSON.stringify(config)));
    save();
    const engine = () => window.Engine;
    const hero = () => engine()?.hero?.d || window.hero || {};
    const mapName = () => engine()?.map?.d?.name ?? window.map?.name ?? window.g?.town?.name;
    function players() {
        const list = engine()?.others?.check?.() ?? engine()?.others?.getAll?.() ?? window.g?.other ?? {};
        return Object.values(list).map(player => player?.d ?? player).filter(Boolean);
    }
    function allowed(player) {
        if (config.players.includes(player.nick)) return false;
        if (config.minLevel !== '' && !(player.lvl >= Number(config.minLevel))) return false;
        if (config.maxLevel !== '' && !(player.lvl <= Number(config.maxLevel))) return false;
        // Te same kody relacji i nakładające się warunki co w oryginale Maddonz.
        const relation = player.relation;
        const clan = hero().clan;
        const checks = { clan: relation === 4 || !!(clan && player.clan && clan.id === player.clan.id),
            friend: relation === 2, clanFriend: relation === 5, other: relation === 1 || relation === 7,
            enemy: relation === 3 || relation === 8, clanEnemy: relation === 6 };
        return Object.keys(checks).some(key => checks[key] && config.attack[key]);
    }
    function blockedTarget(request) {
        if (!config.enabled || typeof request !== 'string' || config.maps.includes(mapName())) return null;
        const params = new URLSearchParams(request.replace(/^\?/, ''));
        if (params.get('t') !== 'fight' || params.get('a') !== 'attack') {
            // _g otrzymuje zwykle „fight&a=attack”, bez parametru t.
            if (request.split('&')[0] !== 'fight' || params.get('a') !== 'attack') return null;
        }
        const id = Number(params.get('id'));
        if (!Number.isFinite(id) || id <= 0) return null;
        const entry = engine()?.others?.getById?.(id);
        const player = (entry?.d ?? entry) || window.g?.other?.[id] || players().find(other => Number(other.id) === id);
        return player && !allowed(player) ? player : null;
    }
    let lastNotice = 0;
    function notify(text) {
        status.textContent = text;
        if (config.showMessages && Date.now() - lastNotice > 1000) {
            lastNotice = Date.now();
            // Nick pozostaje tekstem także w komunikacie gry interpretującym HTML.
            const escaped = text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
            if (typeof window.message === 'function') window.message(escaped);
        }
    }
    function installHook() {
        const original = window._g;
        if (typeof original !== 'function' || original.__antyXHook) return;
        function filteredRequest(...args) {
            const target = blockedTarget(args[0]);
            if (target) { args[0] = 'fight'; notify(`Zablokowano atak na ${target.nick}`); }
            return Reflect.apply(original, this, args);
        }
        Object.defineProperty(filteredRequest, '__antyXHook', { value: true });
        window._g = filteredRequest;
    }
    function attack() {
        if (typeof window._g !== 'function') return;
        if (engine()?.battle?.isBattle?.() || window.g?.battle) return;
        const target = players().find(allowed);
        if (target) window._g(`fight&a=attack&id=${encodeURIComponent(target.id)}`);
        else status.textContent = 'Brak dozwolonego gracza.';
    }

    const host = document.createElement('div');
    host.id = 'anty-x';
    host.style.cssText = 'position:fixed;z-index:2147483646;';
    document.body.append(host);
    const root = unsafeWindow.GogatkiWindows.createSurface(host);
    const gear = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></svg>';
    root.innerHTML = `<style>
        :host{all:initial;color:#c7d0d9;font:12px Arial,sans-serif;--tile:28px}
        *{box-sizing:border-box} .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
        header{height:var(--tile);display:flex;align-items:center;gap:8px;padding:0 5px;background:#252b31;cursor:move;touch-action:none;user-select:none}
        strong{color:#12c9bd;flex:1}button{font:12px Arial;color:#c7d0d9;background:#38566c;border:1px solid #6d879a;border-radius:3px;cursor:pointer;min-height:23px}
        button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
        .gear{display:flex;align-items:center;justify-content:center;width:24px;padding:0;color:#12c9bd}
        .body,.settings{padding:8px;display:grid;gap:8px}.body{grid-template-columns:1fr auto;align-items:center}
        .settings{border-top:1px solid #668298;max-height:65vh;overflow:auto}label{display:flex;align-items:center;gap:6px}
        input,textarea{font:12px Arial;color:#c7d0d9;background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;min-width:0}
        input[type=checkbox]{appearance:none;width:14px;height:14px;padding:0;flex:none;display:grid;place-content:center}
        input[type=checkbox]:checked::after{content:'✓';color:#12c9bd;font-size:12px;line-height:12px}input[type=checkbox]::before{content:none}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.field{display:grid;gap:4px}textarea{resize:vertical;width:100%;min-height:55px}
        p{margin:0;color:#b1c0cb;font-size:11px;grid-column:1/-1} .collapsed{width:var(--tile);height:var(--tile)}
        .collapsed header{padding:0;justify-content:center}.collapsed .gear{width:100%;height:100%;border:0;background:transparent}
        [hidden]{display:none!important}
    </style><section class="panel"><header><strong>Anty X</strong><button class="gear" aria-label="Pokaż lub ukryj ustawienia" title="LPM: ustawienia · PPM: zwiń">${gear}</button></header>
    <div class="body"><label><input type="checkbox" data-key="enabled">Ochrona aktywna</label><button id="attack">Atakuj</button><p id="status" role="status">Filtr ataków PvP</p></div>
    <div class="settings" hidden><label><input type="checkbox" data-key="showMessages">Wyświetlaj wiadomości</label><div>Zezwalaj na atakowanie:</div><div class="grid" id="relations"></div>
    <div class="grid"><label class="field">Minimalny poziom<input type="number" min="1" data-key="minLevel"></label><label class="field">Maksymalny poziom<input type="number" min="1" data-key="maxLevel"></label></div>
    <label class="field">Nie atakuj graczy — nick w osobnym wierszu<textarea data-key="players"></textarea></label>
    <label class="field">Wyłącz filtr na mapach — nazwa w osobnym wierszu<textarea data-key="maps"></textarea></label>
    <label class="field">Skrót ataku — kod klawisza, np. KeyX<input data-key="hotkey" placeholder="Brak"></label><p>Skrót działa poza polami tekstowymi, bez Ctrl, Alt i Meta. PPM na znaku zakazu zwija panel.</p></div></section>`;
    const panel = root.querySelector('.panel'), header = root.querySelector('header');
    const settings = root.querySelector('.settings'), gearButton = root.querySelector('.gear');
    const status = root.querySelector('#status');
    const labels = { clan: 'Członków klanu', friend: 'Przyjaciół', clanFriend: 'Sojuszników klanu', other: 'Pozostałych', enemy: 'Wrogów', clanEnemy: 'Wrogów klanu' };
    for (const [key, text] of Object.entries(labels)) {
        const label = document.createElement('label'), input = document.createElement('input');
        input.type = 'checkbox'; input.checked = !!config.attack[key];
        input.addEventListener('change', () => { config.attack[key] = input.checked; save(); });
        label.append(input, document.createTextNode(text)); root.querySelector('#relations').append(label);
    }
    for (const input of root.querySelectorAll('[data-key]')) {
        const key = input.dataset.key;
        if (input.type === 'checkbox') input.checked = !!config[key];
        else input.value = Array.isArray(config[key]) ? config[key].join('\n') : config[key];
        input.addEventListener('change', () => {
            config[key] = input.type === 'checkbox' ? input.checked : input.tagName === 'TEXTAREA'
                ? input.value.split('\n').map(s => s.trim()).filter(Boolean) : input.value;
            save();
        });
    }
    function place() {
        if (window.__gogatkiTileDock?.isDocked(host)) return;
        const box = host.getBoundingClientRect();
        config.x = Math.max(0, Math.min(Number(config.x) || 0, innerWidth - box.width));
        config.y = Math.max(0, Math.min(Number(config.y) || 0, innerHeight - box.height));
        host.style.left = `${config.x}px`; host.style.top = `${config.y}px`;
    }
    function render(preserveRight = true) {
        // Preserve the right edge only for a user-initiated size change.
        // At startup, x/y already describe the saved collapsed/expanded state.
        const right = preserveRight ? host.getBoundingClientRect().right : null;
        const height = 28; // Independent of the main Gogatki launcher size.
        host.style.setProperty('--tile', `${height}px`);
        panel.classList.toggle('collapsed', config.collapsed);
        root.querySelector('strong').hidden = config.collapsed;
        root.querySelector('.body').hidden = config.collapsed;
        settings.hidden = config.collapsed || !config.settings;
        gearButton.setAttribute('aria-expanded', String(!settings.hidden));
        if (right !== null) config.x = right - host.getBoundingClientRect().width;
        place(); save();
    }
    gearButton.addEventListener('click', () => {
        if (config.collapsed) config.collapsed = false;
        else config.settings = !config.settings;
        render();
    });
    gearButton.addEventListener('contextmenu', event => { event.preventDefault(); config.collapsed = true; render(); });
    root.querySelector('#attack').addEventListener('click', attack);
    let drag;
    header.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('button')) return;
        drag = { x: event.clientX - config.x, y: event.clientY - config.y };
        header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', event => {
        if (!drag) return;
        config.x = event.clientX - drag.x; config.y = event.clientY - drag.y; place();
    });
    const endDrag = () => { drag = null; save(); };
    header.addEventListener('pointerup', endDrag); header.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', () => { place(); save(); });
    document.addEventListener('keydown', event => {
        if (!config.hotkey || event.code !== config.hotkey || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.composedPath().some(el => el instanceof HTMLElement && (el.matches('input,textarea,select') || el.isContentEditable))) return;
        event.preventDefault(); attack();
    });
    render(false); installHook();
    // Ponowne podpięcie, jeżeli gra lub inny dodatek zastąpi _g po uruchomieniu.
    setInterval(installHook, 1000);
})();
}});



