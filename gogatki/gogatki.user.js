// ==UserScript==
// @name         Gogatki — panel dodatków
// @namespace    gogatek.local
// @version      0.9.24
// @description  Wspólny panel i przełączniki dodatków do Margonem.
// @match        https://*.margonem.pl/*
// @match        https://*.margonem.com/*
// @match        http://*.margonem.pl/*
// @match        http://*.margonem.com/*
// @exclude      *://www.margonem.pl/*
// @exclude      *://margonem.pl/*
// @exclude      *://www.margonem.com/*
// @exclude      *://margonem.com/*
// @exclude      *://forum.margonem.pl/*
// @exclude      *://forum.margonem.com/*
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
// @grant        GM_info
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @run-at       document-start
// @noframes
// @downloadURL  https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/gogatki.user.js
// @updateURL    https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/gogatki.user.js
// ==/UserScript==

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

// Capture the login build list before asynchronously downloaded addons start.
(() => {
    'use strict';
    const w = unsafeWindow;
    let enabled = false;
    try { const selected = GM_getValue('gogatek:modules:v1', {}); enabled = selected?.['proximity-build'] === true || selected?.['otchlan-plus'] === true; } catch {}
    if (!enabled || w.top !== w.self || w.__gogatkiEarlyBuilds) return;
    const bridge = {profile:null, engine:null, communication:null, builds:{}, current:null, received:false, complete:false, version:0};
    const restorers = [];
    let stopped = false, owner = null, tries = 0, timer, staged = null;
    function profile(id = w.Engine ? w.Engine.hero?.d?.id : w.hero?.id) {
        return /^[1-9]\d*$/.test(String(id ?? '')) ? String(w.location.hostname).toLowerCase() + ':' + id : null;
    }
    function sync(next = profile()) {
        if (bridge.profile !== next || bridge.engine !== w.Engine) {
            if (bridge.profile !== null || bridge.engine !== w.Engine) staged = null;
            bridge.profile = next; bridge.engine = w.Engine; bridge.builds = {};
            bridge.current = null; bridge.received = false; bridge.complete = false; bridge.version++;
        }
    }
    bridge.peek = () => {
        sync();
        if (bridge.profile && staged && staged.engine === w.Engine) { const data = staged.data; staged = null; observe(data, w.Engine ? w.Engine.hero?.d?.id : w.hero?.id); }
        return bridge;
    };
    function observe(data, identity) {
        sync(profile(identity));
        if (!bridge.profile) { if (data) staged = {data, engine:w.Engine}; return; }
        if (!data || typeof data !== 'object') return;
        if (data.action === 'INIT') { bridge.builds = {}; bridge.complete = true; }
        if (Array.isArray(data.list)) {
            for (const entry of data.list) if (entry && entry.id != null && Number.isInteger(Number(entry.id)) && Number(entry.id) >= 0)
                bridge.builds[entry.id] = {...bridge.builds[entry.id], ...entry, id:Number(entry.id), name:String(entry.name ?? bridge.builds[entry.id]?.name ?? '')};
            bridge.received = true;
        }
        if (data.currentId != null) bridge.current = data.currentId;
        bridge.version++;
    }
    function hook() {
        if (stopped) return;
        bridge.peek();
        const next = w.Engine?.communication || (!w.Engine ? w : null), key = w.Engine ? 'parseJSON' : 'parseInput';
        if (!next || typeof next[key] !== 'function' || next === owner) return;
        if (owner) { staged = null; bridge.current = null; bridge.received = false; bridge.complete = false; bridge.version++; }
        owner = next; bridge.communication = next;
        const observedEngine = w.Engine, original = next[key];
        function wrapped(...args) {
            let builds = null, identity = args[0]?.h?.id;
            try { if (args[0]?.builds) builds = JSON.parse(JSON.stringify(args[0].builds)); } catch {}
            const result = original.apply(this, args);
            if (!stopped && w.Engine === observedEngine && (w.Engine?.communication || w) === next) {
                try { observe(builds, identity ?? (w.Engine ? w.Engine.hero?.d?.id : w.hero?.id)); } catch (error) { console.warn('[Gogatki] Zestawy przy logowaniu:', error); }
            }
            return result;
        }
        next[key] = wrapped;
        restorers.push(() => { if (next[key] === wrapped) next[key] = original; });
    }
    w.__gogatkiEarlyBuilds = bridge;
    hook();
    // Fast startup observation; once installed, only watch for a replaced engine.
    timer = w.setInterval(() => {
        hook();
        if (owner || ++tries >= 6000) {
            w.clearInterval(timer);
            if (owner) timer = w.setInterval(hook, 250);
        }
    }, 10);
    w.addEventListener('pagehide', () => {
        stopped = true; w.clearInterval(timer);
        queueMicrotask(() => { for (const restore of restorers.reverse()) restore(); });
        if (w.__gogatkiEarlyBuilds === bridge) delete w.__gogatkiEarlyBuilds;
    }, {once:true});
})();

// Mount the existing panel after DOM readiness, as before; only build capture starts early.
(() => {
    const mount = () => {
(() => {
    'use strict';
    const window = unsafeWindow;
    const domain = window.location.hostname.toLowerCase();
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(domain)?.[1];
    if (window.top !== window.self || !world || ['www', 'forum', 'commons', 'new'].includes(world)) return;
    const installedVersion = typeof GM_info !== 'undefined' ? GM_info?.script?.version : null;
    // Main launcher artwork and layout are available before any remote addon loads.
    const launcherTileStyle = 'appearance:none!important;-webkit-appearance:none!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;padding:0!important;border:0!important;border-radius:5px!important;background:#171b20 url("data:image/png;base64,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") center/44px 44px no-repeat!important;box-shadow:none!important;color:#12c9bd!important;font-size:0!important;text-shadow:none!important';
    function isGameReady() {
        return typeof window._g === 'function' && !!(
            window.Engine?.hero && window.Engine?.map || window.hero?.id && window.g
        );
    }
    function mountWhenReady() {
        if (!isGameReady()) return false;
        if (window.__gogatekLoaded) return true;
        window.__gogatekLoaded = true;
        mount();
        return true;
    }
    function mount() {
    const key = 'gogatek:modules:v1';
    let preferences;
    try { preferences = GM_getValue(key, {}); } catch { preferences = {}; }
    if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) preferences = {};
    const modules = [];
    const active = new Map();
    const errors = new Map();
    const loading = new Set();
    const loaded = new Map();
    let catalogueLoading = false;
    let catalogueMessage = '';
    const catalogueCacheKey = 'gogatki:catalogue:v1';
    const dockUrl = 'https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/dock.js';
    const dockCacheKey = 'gogatki:tile-dock:source:v2';
    let dockMessage = 'Ładowanie paska dodatków…';

    const host = document.createElement('div');
    host.id = 'gogatek-panel';
    host.dataset.launcherState = 'pending';
    const root = unsafeWindow.GogatkiWindows.createSurface(host);
    root.innerHTML = `<style>
        :host{all:initial;display:flex;align-items:flex-start;width:max-content;position:fixed;right:18px;top:40px;z-index:2147483647;font:12px/1.3 Arial;color:#dce6ee;opacity:1!important;filter:none!important;mix-blend-mode:normal!important;isolation:isolate;font-family:Arial,sans-serif!important;font-size:12px!important;font-weight:400!important;font-style:normal!important;line-height:1.3!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;text-shadow:none!important;-webkit-text-stroke:0!important;-webkit-text-fill-color:currentColor!important}
        *{box-sizing:border-box;font-family:Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}button,input{font:inherit}button{cursor:pointer;color:inherit}
        header{cursor:move;touch-action:none;user-select:none}.launcher{${launcherTileStyle};cursor:grab;touch-action:none;user-select:none}.launcher[data-dragging="true"]{cursor:grabbing}
        .launcher::before,.launcher::after{content:none!important;display:none!important}
        :host([data-launcher-state="pending"]){visibility:hidden!important;pointer-events:none!important}
        :host([data-native-widget="true"]){left:var(--native-left)!important;right:auto!important;top:var(--native-top)!important;width:var(--native-width)!important;height:var(--native-height)!important;pointer-events:none!important}
        :host([data-native-widget="true"]) .launcher{visibility:hidden!important;pointer-events:none!important}
        :host([data-native-widget="true"]) section{pointer-events:auto!important}
        :host([data-native-widget="true"]) header{cursor:default}
        .native-status{display:block;margin:4px 0;color:#b1c0cb;font:11px/1.4 Arial,sans-serif}
        section{position:absolute;top:calc(100% + 5px);right:0;width:810px;max-width:calc(100vw - 16px);overflow-y:auto;background:#171b20!important;border:1px solid #668298;border-radius:4px;box-shadow:0 6px 22px #0009;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#668298 #171b20}
        section::-webkit-scrollbar{width:8px;height:8px}section::-webkit-scrollbar-track,section::-webkit-scrollbar-corner{background:#171b20}
        section::-webkit-scrollbar-thumb{background:#668298;border:2px solid #171b20;border-radius:4px}section::-webkit-scrollbar-thumb:hover{background:#12c9bd}
        [hidden]{display:none!important}header{padding:5px 8px;background:#252b31;display:flex;align-items:center;justify-content:space-between}
        h2{margin:0;font-size:14px;font-weight:600;color:#edf3f7}small{font-size:11px;color:#b1c0cb;line-height:1.4}header button{display:flex;align-items:center;justify-content:center;border:0;background:none;color:#12c9bd;padding:3px}
        .list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:8px}.entry{display:flex;flex-direction:column;gap:6px;min-width:0}.row{display:flex;flex:1;gap:10px;padding:9px;align-items:center;border:1px solid #66829866;border-radius:4px;background:#252b31;cursor:pointer}.info{flex:1;min-width:0;overflow-wrap:anywhere}strong{display:block;margin-bottom:4px;font-size:13px;font-weight:600;color:#12c9bd}p{font-size:12px;line-height:1.45;font-weight:400;color:#c7d0d9;margin:0}
        .retry{background:#38566c;border:1px solid #6d879a;border-radius:3px;padding:4px 7px;font:12px Arial,sans-serif}
        @media(max-width:720px){.list{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:420px){.list{grid-template-columns:minmax(0,1fr)}}
        input{width:14px;height:14px;accent-color:#21bd69;cursor:pointer}.error{color:#ffbd89}
        footer{font-weight:400;padding:7px 8px;border-top:1px solid #66829855;font-size:11px;color:#12c9bd}.refresh-list{background:#252b31;color:#dce6ee;border:1px solid #668298;border-radius:3px;padding:4px 7px;font-size:12px}.apply{display:block;width:100%;margin-top:7px;padding:5px;background:#38566c;border:1px solid #6d879a;border-radius:3px}
        :focus-visible{outline:2px solid #12c9bd;outline-offset:2px}
        input[type="checkbox"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}
input[type="checkbox"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}
input[type="checkbox"]::before{content:none!important;display:none!important}
input[type="checkbox"]::after{content:none!important;display:none!important}
input[type="checkbox"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}
input[type="checkbox"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
input[type="checkbox"]:disabled{opacity:.45;cursor:not-allowed}


    </style><button class="launcher" aria-label="Gogatki" aria-expanded="false" aria-controls="panel" title="Kliknij, aby rozwinąć. Przeciągnij, aby przesunąć. Strzałki przesuwają o 10 px.">Gogatki</button>
    <section id="panel" hidden aria-label="Panel dodatków"><header><div><h2>Gogatki</h2><small class="version"></small></div><button aria-label="Zamknij"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" style="display:block;pointer-events:none;flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div class="list"></div><footer><span role="status"></span><p class="catalogue-message"></p><p class="dock-message"></p><small class="native-status" role="status" hidden></small><button class="refresh-list">Odśwież listę</button><button class="apply" hidden>Zastosuj i odśwież grę</button></footer></section>`;
    root.querySelector('.version').textContent = 'Wersja ' + (installedVersion || 'nieznana');
    document.body.appendChild(host);
    const panel = root.querySelector('section');
    const launcher = root.querySelector('.launcher');
    function open(value) {
        panel.hidden = !value;
        launcher.setAttribute('aria-expanded', String(value));
        placeList();
    }
    function placeList() {
        if (panel.hidden) return;
        const anchor = host.getBoundingClientRect();
        const margin = 8, gap = 5;
        const left = Math.max(margin, Math.min(anchor.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - margin));
        panel.style.left = (left - anchor.left) + 'px';
        panel.style.right = 'auto';
        const below = Math.max(0, window.innerHeight - anchor.bottom - gap - margin);
        const above = Math.max(0, anchor.top - gap - margin);
        const upwards = above > below && panel.scrollHeight > below;
        panel.style.maxHeight = (upwards ? above : below) + 'px';
        panel.style.top = upwards ? 'auto' : (anchor.height + gap) + 'px';
        panel.style.bottom = upwards ? (anchor.height + gap) + 'px' : 'auto';
    }
    const positionKey = 'gogatki:position:v1';
    let positionState = {right:18, top:40};
    try {
        const saved = GM_getValue(positionKey, null);
        if (Number.isFinite(saved?.right) && Number.isFinite(saved?.top)) positionState = saved;
    } catch {}
    function position(value) {
        positionState = {
            right: Math.max(0, Math.min(value.right, Math.max(0, window.innerWidth - host.offsetWidth))),
            top: Math.max(0, Math.min(value.top, Math.max(0, window.innerHeight - host.offsetHeight)))
        };
        host.style.right = positionState.right + 'px';
        host.style.top = positionState.top + 'px';
        placeList();
    }
    function savePosition() {
        try { GM_setValue(positionKey, positionState); }
        catch { root.querySelector('[role=status]').textContent = 'Nie udało się zapisać pozycji.'; }
    }
    position(positionState);
    let drag = null, suppressLauncherClick = false;
    for (const handle of [launcher, root.querySelector('header')]) {
        handle.addEventListener('pointerdown', event => {
            if (event.button !== 0 || drag || (handle.tagName !== 'BUTTON' && event.target.closest('button'))) return;
            event.preventDefault();
            if (handle === launcher) { suppressLauncherClick = false; launcher.focus({preventScroll:true}); }
            drag = {id:event.pointerId, x:event.clientX, y:event.clientY, moved:false, ...positionState};
            handle.setPointerCapture(event.pointerId);
        });
        handle.addEventListener('pointermove', event => {
            if (!drag || drag.id !== event.pointerId) return;
            if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= 4) return;
            drag.moved = true;
            if (handle === launcher) { suppressLauncherClick = true; launcher.dataset.dragging = 'true'; }
            position({right:drag.right - (event.clientX - drag.x), top:drag.top + event.clientY - drag.y});
        });
        function finish(event) {
            if (!drag || drag.id !== event.pointerId) return;
            if (event.type === 'pointercancel') position(drag);
            launcher.removeAttribute('data-dragging');
            drag = null;
            if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
            savePosition();
        }
        handle.addEventListener('pointerup', finish);
        handle.addEventListener('pointercancel', finish);
        handle.addEventListener('lostpointercapture', finish);
    }
    launcher.addEventListener('keydown', event => {
        const offsets = {ArrowLeft:[10,0], ArrowRight:[-10,0], ArrowUp:[0,-10], ArrowDown:[0,10]};
        const offset = offsets[event.key];
        if (!offset) return;
        event.preventDefault();
        position({right:positionState.right + offset[0], top:positionState.top + offset[1]});
        savePosition();
    });
    window.addEventListener('resize', () => { position(positionState); savePosition(); });
    launcher.addEventListener('click', event => {
        // Pointer drags emit a click on release; keyboard activation must still work.
        if (suppressLauncherClick && event.detail !== 0) {
            suppressLauncherClick = false; event.preventDefault(); return;
        }
        suppressLauncherClick = false;
        open(panel.hidden);
    });
    root.querySelector('header button,.close-button').addEventListener('click', () => { open(false); launcher.focus(); });
    root.addEventListener('keydown', event => { if (event.key === 'Escape') { open(false); launcher.focus(); } });
    root.querySelector('.refresh-list').addEventListener('click', () => updateCatalogue());
    root.querySelector('.apply').addEventListener('click', () => window.location.reload());
    function render() {
        const list = root.querySelector('.list');
        list.replaceChildren();
        for (const mod of modules) {
            const entry = document.createElement('div'); entry.className = 'entry';
            const row = document.createElement('label'); row.className = 'row';
            const info = document.createElement('div'); info.className = 'info';
            const title = document.createElement('strong'); title.textContent = mod.name;
            const description = document.createElement('p'); description.textContent = errors.get(mod.id) || (loading.has(mod.id) ? 'Pobieranie dodatku…' : active.has(mod.id) && !preferences[mod.id] ? 'Wyłączenie czeka na odświeżenie gry.' : mod.description);
            if (errors.has(mod.id)) description.className = 'error';
            info.append(title, description);
            const toggle = document.createElement('input'); toggle.type = 'checkbox';
            toggle.checked = preferences[mod.id] === true; toggle.setAttribute('aria-label', mod.name);
            toggle.addEventListener('change', () => {
                const old = preferences[mod.id];
                preferences[mod.id] = toggle.checked;
                try { GM_setValue(key, preferences); errors.delete(mod.id); }
                catch { preferences[mod.id] = old; errors.set(mod.id, 'Nie udało się zapisać ustawień.'); }
                if (preferences[mod.id] === true) start(mod);
                render();
            });
            row.append(info, toggle); entry.appendChild(row); list.appendChild(entry);
            if (errors.has(mod.id) && preferences[mod.id]) {
                const retry = document.createElement('button');
                retry.className = 'retry';
                retry.textContent = 'Ponów pobieranie';
                retry.addEventListener('click', () => start(mod));
                entry.appendChild(retry);
            }
        }
        const pending = modules.some(mod => active.has(mod.id) && preferences[mod.id] !== true);
        root.querySelector('[role=status]').textContent = pending ? 'Wyłączenie dodatków wymaga odświeżenia gry.' : loading.size ? 'Pobieranie włączonych dodatków…' : `Włączone: ${active.size}/${modules.length}`;
        root.querySelector('.apply').hidden = !pending;
        root.querySelector('.catalogue-message').textContent = catalogueLoading ? 'Pobieranie listy dodatków…' : catalogueMessage;
        root.querySelector('.refresh-list').disabled = catalogueLoading;
        root.querySelector('.dock-message').textContent = dockMessage;
        placeList();
    }
    function fetchSource(url) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET', url, timeout: 20000,
                onload(response) {
                    if (response.status !== 200 || !response.responseText?.trim()) {
                        reject(new Error('Nie udało się pobrać dodatku (HTTP ' + response.status + ').'));
                    } else resolve(response.responseText);
                },
                onerror: () => reject(new Error('Brak połączenia ze źródłem dodatku.')),
                ontimeout: () => reject(new Error('Przekroczono czas pobierania dodatku.')),
                onabort: () => reject(new Error('Pobieranie anulowano.'))
            });
        });
    }
    function installDock(source) {
        let definition;
        const cleanup = [];
        const registry = Object.freeze({register(value) {
            if (definition || value?.apiVersion !== 2 || typeof value.create !== 'function') {
                throw new Error('Nieprawidłowy plik paska dodatków.');
            }
            definition = value;
        }});
        try {
            new Function('GogatkiDockRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', source)(registry, window, GM_getValue, GM_setValue);
            if (!definition) throw new Error('Brak definicji paska dodatków.');
            const api = definition.create({onCleanup(fn) {
                if (typeof fn !== 'function') throw new Error('Nieprawidłowe sprzątanie paska.');
                cleanup.push(fn);
            }});
            if (typeof api?.isDocked !== 'function') throw new Error('Nieprawidłowy interfejs paska dodatków.');
            window.__gogatkiTileDock = api;
        } catch (error) {
            for (const fn of cleanup.reverse()) { try { fn(); } catch {} }
            throw error;
        }
    }
    async function loadPerformanceTools() {
        const cacheKey = 'gogatki:performance:source:v1';
        let stopped = false;
        window.addEventListener('pagehide', () => { stopped = true; }, { once: true });
        const install = source => {
            let definition;
            const registry = Object.freeze({ register(value) {
                if (definition || value?.apiVersion !== 1 || typeof value.create !== 'function') throw Error('Nieprawidłowy plik narzędzi.');
                definition = value;
            } });
            new Function('GogatkiPerformanceRuntime', 'unsafeWindow', source)(registry, window);
            if (!definition) throw Error('Brak definicji narzędzi.');
            definition.create({ readValue: GM_getValue, writeValue: GM_setValue, getContext: () => ({ version: installedVersion,
                modules: modules.map(mod => ({ id: mod.id, name: mod.name, url: mod.url, enabled: preferences[mod.id] === true, running: active.has(mod.id) })) }) });
            if (!window.__gogatkiPerformance) throw Error('Nie udało się uruchomić narzędzi.');
        };
        try {
            const source = await fetchSource('https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/performance.js?t=' + Date.now());
            if (stopped) return;
            install(source);
            try { GM_setValue(cacheKey, source); } catch {}
        } catch (error) {
            if (stopped) return;
            try { const cached = GM_getValue(cacheKey, null); if (typeof cached !== 'string') throw error; install(cached); }
            catch { console.warn('[Gogatki] Narzędzia pomiaru płynności są niedostępne:', error); }
        }
    }
    async function loadDock() {
        if (typeof window.__gogatkiTileDock?.isDocked === 'function') { dockMessage = ''; render(); return; }
        try {
            const url = new URL(dockUrl);
            url.searchParams.set('t', String(Date.now()));
            const source = await fetchSource(url.href);
            installDock(source);
            // Cache only a version that registered and started successfully.
            try { GM_setValue(dockCacheKey, {apiVersion:2, source}); } catch {}
            dockMessage = '';
        } catch (error) {
            console.warn('[Gogatki] Nie udało się odświeżyć paska:', error);
            try {
                const cached = GM_getValue(dockCacheKey, null);
                if (cached?.apiVersion !== 2 || typeof cached.source !== 'string' || !cached.source.trim()) throw new Error('Brak zapisanej wersji.');
                installDock(cached.source);
                dockMessage = 'Pasek działa z zapisanej wersji. Odśwież grę, aby pobrać najnowszą.';
            } catch (cachedError) {
                dockMessage = 'Nie udało się wczytać paska. Dodatki działają w swoich oknach. Odśwież grę, aby spróbować ponownie.';
                console.warn('[Gogatki] Pasek niedostępny:', cachedError);
            }
        }
        render();
    }
    async function start(mod) {
        if (active.has(mod.id) || loading.has(mod.id)) return;
        loading.add(mod.id); errors.delete(mod.id); render();
        try {
            if (!loaded.has(mod.id)) {
                const source = await fetchSource(mod.url);
                // A switch may be turned off while a request is in flight.
                if (preferences[mod.id] !== true) return;
                let definition;
                const registry = Object.freeze({register(value) {
                    if (definition || value?.id !== mod.id || typeof value.start !== 'function') {
                        throw new Error('Źródło zwróciło nieprawidłowy dodatek.');
                    }
                    definition = value;
                }});
                // Evaluate in the userscript context, passing its GM bindings explicitly.
                const evaluate = new Function('GogatkiRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', source + '\n//# sourceURL=gogatki-module-' + mod.id + '.js');
                evaluate(registry, window, GM_getValue, GM_setValue);
                if (!definition) throw new Error('Źródło nie zawiera dodatku.');
                loaded.set(mod.id, definition);
            }
            if (preferences[mod.id] !== true) return;
            loaded.get(mod.id).start();
            active.set(mod.id, true);
        } catch (error) {
            if (preferences[mod.id]) errors.set(mod.id, error.message || 'Nie udało się uruchomić dodatku.');
            console.error('[Gogatki]', mod.id, error);
        } finally {
            loading.delete(mod.id); render();
        }
    }
    function validateCatalogue(data) {
        if (data?.schemaVersion !== 1 || !Array.isArray(data.modules)) throw new Error('Nieprawidłowy format listy.');
        const ids = new Set();
        const base = new URL('./modules/', catalogueUrl);
        return data.modules.map(item => {
            if (!item || typeof item.id !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(item.id) || ids.has(item.id) ||
                typeof item.name !== 'string' || !item.name.trim() || typeof item.url !== 'string' ||
                (item.description !== undefined && typeof item.description !== 'string')) throw new Error('Nieprawidłowy wpis listy.');
            const url = new URL(item.url, catalogueUrl);
            if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || url.username || url.password) {
                throw new Error('Nieprawidłowy adres modułu.');
            }
            ids.add(item.id);
            return {id:item.id, name:item.name, description:item.description || '', url:url.href};
        });
    }
    async function updateCatalogue() {
        if (catalogueLoading) return;
        catalogueLoading = true; catalogueMessage = ''; render();
        let catalogue;
        try {
            const url = new URL(catalogueUrl);
            url.searchParams.set('t', String(Date.now()));
            catalogue = validateCatalogue(JSON.parse(await fetchSource(url.href)));
            try { GM_setValue(catalogueCacheKey, {schemaVersion:1, modules:catalogue}); } catch {}
        } catch (error) {
            catalogueMessage = 'Nie udało się odświeżyć listy. Używam ostatniej dostępnej listy.';
            try { catalogue = validateCatalogue(GM_getValue(catalogueCacheKey, null)); }
            catch { catalogue = validateCatalogue(fallbackCatalogue); }
        }
        // Keep already running modules visible until the user disables them/reloads.
        const removed = modules.filter(mod => active.has(mod.id) && !catalogue.some(item => item.id === mod.id));
        modules.splice(0, modules.length, ...catalogue, ...removed);
        catalogueLoading = false;
        host.dataset.catalogueReady = 'true';
        render();
        for (const mod of catalogue) if (preferences[mod.id] === true) start(mod);
    }

    const catalogueUrl = "https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/catalogue.json";
const fallbackCatalogue = {"schemaVersion":1,"modules":[{"id":"ulepa","name":"Ulepa","description":"Ulepszanie i rozbijanie przedmiotów","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/ulepa.js?v=1.2.13"},{"id":"lootfilter","name":"Lootfilter","description":"Filtry łupu po walce","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/lootfilter.js?v=1.0.19"},{"id":"wolacz","name":"Wołacz Kolosy","description":"Wołanie na globalny według mapy i grupy","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/wolacz.js?v=1.4.13"},{"id":"gift","name":"Gift","description":"Odbieranie darmowych nagród z aktualności i kalendarza.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/gift.js?v=1.0.15"},{"id":"wolacz-ide","name":"Wołacz + idę","description":"Wołanie na E2 i wiadomość „Ide” przez Lootlog klanowy Death Sentence.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/wolacz-ide.js?v=2026.11.06.1"},{"id":"pvp-info","name":"PVP Info","description":"Powiadomienia o walkach PvP i ich wynikach na czacie klanowym.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/pvp-info.js?v=1.0.9"},{"id":"anty-x","name":"Anty X","description":"Filtr ataków PvP według relacji, poziomów i listy chronionych graczy.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/anty-x.js?v=1.0.7"},{"id":"auto-tp","name":"Auto TP","description":"Użycie przedmiotu po walce, przy wrogu lub z ucieczką.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/auto-tp.js?v=1.0.4"},{"id":"qf","name":"QF","description":"Szybka walka według typu potworów, wielkości grupy i poziomów.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/qf.js?v=1.0.4"},{"id":"better-x","name":"Better X","description":"Atakowanie i dobijanie graczy; domyślny skrót X, próby co 200–350 ms.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/better-x.js?v=1.0.0"},{"id":"strategy","name":"Strategy","description":"Kolejka umiejętności i warunkowe zestawy ruchów w walce.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/strategy.js?v=1.2.0"},{"id":"kamyki","name":"Kamyki","description":"Obrazki potworów na kamieniach teleportujących. Piramida w docku włącza i wyłącza nakładki.","url":"https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/kamyki.js?v=0.25.0"}]};
    installMainLauncher(cleanup => window.addEventListener('pagehide', cleanup, {once:true}));
    void loadDock();
    void loadPerformanceTools();
    updateCatalogue();
    installUpdateNotice(fetchSource);
    }
    function installUpdateNotice(fetchSource) {
        const installed = installedVersion;
        const scriptUrl = 'https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/gogatki.user.js';
        function parts(version) {
            if (typeof version !== 'string' || version.length > 80 || !/^\d+(?:\.\d+)*$/.test(version)) return null;
            const values = version.split('.').map(Number);
            return values.every(value => Number.isSafeInteger(value) && value >= 0) ? values : null;
        }
        function newer(candidate, current) {
            const a = parts(candidate), b = parts(current);
            if (!a || !b) return false;
            for (let i = 0; i < Math.max(a.length,b.length); i++) {
                const difference = (a[i] || 0) - (b[i] || 0);
                if (difference) return difference > 0;
            }
            return false;
        }
        if (!parts(installed)) return;
        let stopped = false, checking = false, offered = null, notice = null;
        function dismiss() { notice?.remove(); notice = null; }
        function show(version) {
            dismiss();
            notice = document.createElement('div'); notice.id = 'gogatki-update-notice';
            notice.style.cssText = 'all:initial;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:300px;max-width:calc(100vw - 24px);z-index:2147483647;';
            const root = unsafeWindow.GogatkiWindows.createSurface(notice);
            root.innerHTML = `<style>
                :host{color:#c7d0d9;font:12px/1.45 Arial,sans-serif}*{box-sizing:border-box;font:inherit;text-shadow:none;-webkit-text-stroke:0}
                section{color:#c7d0d9;font:12px/1.45 Arial,sans-serif;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden;box-shadow:0 6px 22px #0008}
                header{display:flex;align-items:center;gap:8px;padding:6px 8px;background:#252b31}strong{flex:1;color:#12c9bd;font-weight:600}
                .close{display:flex;align-items:center;justify-content:center;width:20px;height:20px;padding:2px;background:none;color:#b1c0cb;border:0}
                main{padding:10px}p{margin:0 0 10px}.actions{display:flex;gap:6px}button,a{cursor:pointer;border:1px solid #6d879a;border-radius:3px;padding:5px 10px;color:#c7d0d9;background:#38566c;text-decoration:none;text-align:center}
                .update{flex:1;color:#edf3f7}.later{background:#252b31}button:hover,a:hover{border-color:#12c9bd}button:focus-visible,a:focus-visible{outline:2px solid #12c9bd;outline-offset:2px}
            </style><section role="dialog" aria-modal="false" aria-label="Aktualizacja Gogatków"><header><strong>Aktualizacja Gogatków</strong><button type="button" class="close" aria-label="Zamknij powiadomienie"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><main><p></p><div class="actions"><a class="update" target="_blank" rel="noopener noreferrer">Aktualizuj</a><button type="button" class="later">Później</button></div></main></section>`;
            root.querySelector('p').textContent = 'Dostępna jest wersja ' + version + '. Masz zainstalowaną wersję ' + installed + '.';
            const url = new URL(scriptUrl); url.searchParams.set('v',version);
            root.querySelector('.update').href = url.href;
            for (const selector of ['.close','.later']) root.querySelector(selector).addEventListener('click',dismiss);
            for (const type of ['pointerdown','mousedown','click','dblclick']) notice.addEventListener(type,event => event.stopPropagation());
            notice.addEventListener('keydown',event => {
                if (event.key === 'Escape') { event.preventDefault(); dismiss(); }
                event.stopPropagation();
            });
            document.body.append(notice);
        }
        async function check() {
            if (stopped || checking) return;
            checking = true;
            try {
                const url = new URL(scriptUrl); url.searchParams.set('t',String(Date.now()));
                const source = await fetchSource(url.href);
                const metadata = source.match(/^\s*\/\/ ==UserScript==\s*\r?\n([\s\S]*?)\/\/ ==\/UserScript==/);
                const version = metadata?.[1].match(/^\/\/\s*@version\s+(\S+)\s*$/m)?.[1];
                const namespace = metadata?.[1].match(/^\/\/\s*@namespace\s+(\S+)\s*$/m)?.[1];
                if (stopped || namespace !== 'gogatek.local' || !newer(version,installed) || (offered && !newer(version,offered))) return;
                offered = version; show(version);
            } catch { /* Offline checks do not affect the panel or running addons. */ }
            finally { checking = false; }
        }
        const timer = window.setInterval(check,30 * 60 * 1000);
        window.addEventListener('pagehide',() => { stopped = true; window.clearInterval(timer); dismiss(); },{once:true});
        void check();
    }
    function installMainLauncher(onCleanup) {
        const widgetKey = 'gogatki_addonsManager';
        const selector = '.widget-' + widgetKey;
        let stopped = false, timer = null, frame = 0, registration = null, boundTile = null;
        let main = null, mainRoot = null, launcher = null, popup = null, nativeStatus = null;
        let gameStyle = null, popupObserver = null, widgetObserver = null, lastRect = null, active = false;
        let lastWarning = '', restoringFloat = false, rejectedSavedPosition = null;
        let nativeReadySince = null, missingTileSince = null;
        let nativeSession = false, layoutScope = null, pointerTile = null;
        function nativeLoading() {
            const engine = window.Engine;
            return (nativeSession && !engine) || !!engine && !!(nativeSession || engine.hero || engine.map) &&
                (!engine.hero?.d || engine.allInit === false || engine.interfaceStart === false);
        }
        function holdNative() {
            if (!main) return;
            if (main.dataset.launcherState !== 'pending') nativeReadySince = null;
            // Keep the native coordinates and floating-position preference while NI rebuilds.
            main.dataset.launcherState = 'pending';
        }
        function api() {
            const engine = window.Engine, manager = engine?.widgetManager;
            return engine?.hero?.d && engine.allInit !== false && engine.interfaceStart !== false && ['getDefaultWidgetSet','getFirstEmptyWidgetSlot','createOneWidget'].every(method => typeof manager?.[method] === 'function') ? manager : null;
        }
        function awaitingNativeStartup() {
            const engine = window.Engine;
            if (!(engine?.hero && engine?.map) || main?.dataset.launcherState !== 'pending') return false;
            // Do not show a temporary floating tile while the game itself is still loading.
            if (!engine.hero.d || engine.allInit === false || engine.interfaceStart === false) { nativeReadySince = null; return true; }
            if (nativeReadySince === null) nativeReadySince = Date.now();
            return Date.now() - nativeReadySince < 5000;
        }
        function tiles() {
            const result = new Set(document.querySelectorAll(selector));
            for (const icon of document.querySelectorAll('.icon.' + widgetKey)) {
                const tile = icon.closest('.widget-button');
                if (tile) result.add(tile);
            }
            return [...result];
        }
        function status(text = '') {
            if (!nativeStatus) return;
            nativeStatus.hidden = !text;
            if (nativeStatus.textContent !== text) nativeStatus.textContent = text;
        }
        function validPosition(position) {
            return Array.isArray(position) && Number.isInteger(position[0]) && position[0] >= 0 && typeof position[1] === 'string' && !!position[1].trim();
        }
        function savedLayout(manager) {
            const storage = window.Engine?.serverStorage;
            if (typeof storage?.get !== 'function' || typeof manager.getPathToHotWidgetVersion !== 'function') return {};
            const layout = storage.get(manager.getPathToHotWidgetVersion());
            return layout && typeof layout === 'object' && !Array.isArray(layout) ? layout : {};
        }
        const nativePositionStorageKey = 'gogatki:native-launcher:position:global:v1';
        function nativePositionScope(manager) {
            const character = window.Engine?.hero?.d?.id;
            const path = typeof manager.getPathToHotWidgetVersion === 'function' ? manager.getPathToHotWidgetVersion() : null;
            return location.hostname + ':' + character + ':' + JSON.stringify(path ?? 'default');
        }
        function preferredPosition(manager, layout) {
            let global, legacy;
            try { global = GM_getValue(nativePositionStorageKey, null); } catch {}
            if (validPosition(global)) return global;
            // Migrate once from the current character; later characters use the shared value.
            const legacyKey = 'gogatki:native-launcher:position:v1:' + nativePositionScope(manager);
            try { legacy = GM_getValue(legacyKey, null); } catch {}
            const selected = validPosition(legacy) ? legacy : layout[widgetKey];
            if (validPosition(selected)) {
                try { GM_setValue(nativePositionStorageKey, [selected[0],selected[1]]); } catch {}
            }
            return selected;
        }
        function tilePosition(tile) {
            if (tile === pointerTile || tile.closest('.ui-draggable-dragging,.ui-sortable-helper,.pointer-draggable-dragging,.pointer-dragging')) return null;
            const positions = new Set(['bottom-left','bottom-right','top-left','top-right','bottom-left-additional','bottom-right-additional']);
            for (const definition of Object.values(registration?.set || {})) if (typeof definition?.pos === 'string') positions.add(definition.pos);
            const bar = tile.closest('.main-buttons-container');
            const pos = bar?.dataset.position || bar?.dataset.container || [...(bar?.classList || [])].find(value => positions.has(value));
            // Current NI pointer dragging changes CSS coordinates while widget attributes may stay stale.
            if (bar && tile.parentElement === bar && typeof pos === 'string') {
                const css = window.getComputedStyle(tile), step = tile.offsetWidth;
                const area = bar.getBoundingClientRect(), rect = tile.getBoundingClientRect();
                const scaleX = area.width / bar.offsetWidth, scaleY = area.height / bar.offsetHeight;
                const left = (rect.left - area.left) / scaleX - bar.clientLeft;
                const top = (rect.top - area.top) / scaleY - bar.clientTop;
                const index = Math.round(left / step);
                if (css.position === 'absolute' && step > 0 && Number.isFinite(left) && Number.isFinite(top) &&
                    Math.abs(rect.width / scaleX - step) <= 2 && Math.abs(top) <= 2 && index >= 0 && Math.abs(left - index * step) <= 2 &&
                    left + step <= bar.clientWidth + 2) return [index,pos];
                // A pointer move between grid slots is transient, not a valid saved position.
                if (css.position === 'absolute' && Number.isFinite(left)) return null;
            }
            const nativeIndex = tile.getAttribute('widget-index') ?? tile.dataset.widgetIndex;
            const nativePos = tile.getAttribute('widget-pos') ?? tile.dataset.widgetPos;
            if (nativeIndex != null && /^\d+$/.test(nativeIndex) && validPosition([Number(nativeIndex),nativePos])) return [Number(nativeIndex),nativePos];
            const slot = tile.parentElement;
            if (!bar || slot.parentElement !== bar) return null;
            const value = slot.dataset.index ?? slot.dataset.slot;
            if (value == null || !/^\d+$/.test(value)) return null;
            const position = [Number(value),pos];
            return validPosition(position) ? position : null;
        }
        function rememberPosition(tile) {
            if (!registration || nativeLoading() || nativePositionScope(registration.manager) !== registration.scope) return;
            const position = tilePosition(tile);
            // An unrecognized/transient node must never overwrite the user's saved slot.
            if (!validPosition(position)) return;
            // Automatic fallback on one character must not move every other character's tile.
            if (registration.fallbackPosition && position[0] === registration.fallbackPosition[0] && position[1] === registration.fallbackPosition[1]) return;
            registration.fallbackPosition = null;
            const saved = [position[0],position[1]];
            const signature = JSON.stringify(saved);
            if (signature === registration.rememberedSignature) return;
            try {
                GM_setValue(nativePositionStorageKey, saved);
                registration.rememberedSignature = signature;
            } catch (error) {
                status('Nie udało się zapisać pozycji kafelka Gogatki.');
                console.warn('[Gogatki] Zapis miejsca kafelka:', error);
            }
        }
        function occupied(position, layout, set) {
            const matches = value => validPosition(value) && value[0] === position[0] && value[1] === position[1];
            const located = new Set();
            for (const tile of document.querySelectorAll('.main-buttons-container .widget-button')) {
                if (tile.matches(selector) || tile.querySelector('.icon.' + widgetKey)) continue;
                const actual = tilePosition(tile);
                if (!actual) continue;
                if (matches(actual)) return true;
                const id = tile.getAttribute('widget-name') || tile.dataset.name ||
                    [...new Set([...Object.keys(set),...Object.keys(layout)])].find(key => tile.classList.contains('widget-' + key) || tile.querySelector('.icon')?.classList.contains(key));
                if (id) located.add(id);
            }
            // Existing native buttons override stale defaults after interface configuration.
            for (const id of new Set([...Object.keys(set), ...Object.keys(layout)])) {
                if (id === widgetKey || located.has(id) || layout[id] === false) continue;
                const definition = set[id];
                // Saved positions of uninstalled addons (e.g. Maddonz) are not active widgets.
                // Real buttons were checked above; native definitions cover widgets still loading.
                if (!definition) continue;
                const other = validPosition(layout[id]) ? layout[id] : definition.default ? [definition.index,definition.pos] : null;
                if (matches(other)) return true;
            }
            return false;
        }
        function createWidget(manager, set, position, savedSignature = null) {
            const definition = {keyName:widgetKey,txt:'Gogatki',default:true,index:position[0],pos:position[1],alwaysExist:true,type:'blue',clb:toggle};
            let preferred;
            try { preferred = GM_getValue(nativePositionStorageKey, null); } catch {}
            const fallbackPosition = validPosition(preferred) && (position[0] !== preferred[0] || position[1] !== preferred[1]) ? [...position] : null;
            set[widgetKey] = definition; registration = {manager,set,definition,missingSince:Date.now(),savedSignature,scope:nativePositionScope(manager),rememberedSignature:null,fallbackPosition};
            const withoutSlot = [];
            manager.createOneWidget(widgetKey, {[widgetKey]:[...position]}, true, withoutSlot);
            if (withoutSlot.includes(widgetKey)) { unregister(); return false; }
            manager.setEnableDraggingButtonsWidget?.(false);
            return true;
        }
        function placePopup() {
            if (!popup || popup.hidden) return;
            const anchor = main.getBoundingClientRect(), margin = 8, gap = 5;
            const left = Math.max(margin, Math.min(anchor.right - popup.offsetWidth, window.innerWidth - popup.offsetWidth - margin));
            popup.style.left = (left - anchor.left) + 'px'; popup.style.right = 'auto';
            const below = Math.max(0, window.innerHeight - anchor.bottom - gap - margin);
            const above = Math.max(0, anchor.top - gap - margin);
            const upwards = above > below && popup.scrollHeight > below;
            popup.style.maxHeight = (upwards ? above : below) + 'px';
            popup.style.top = upwards ? 'auto' : (anchor.height + gap) + 'px';
            popup.style.bottom = upwards ? (anchor.height + gap) + 'px' : 'auto';
        }
        function float() {
            if (!main) return;
            main.dataset.launcherState = 'floating';
            if (!active) return;
            active = false; main.removeAttribute('data-native-widget'); lastRect = null;
            // Let the existing launcher restore its saved floating coordinates once.
            restoringFloat = true;
            try { window.dispatchEvent(new Event('resize')); } finally { restoringFloat = false; }
            placePopup();
        }
        function bindTile(tile) {
            if (tile === boundTile) return;
            if (boundTile) { boundTile.removeEventListener('keydown', tileKey, true); boundTile.removeEventListener('pointerdown', nativePointerStart, true); boundTile.removeAttribute('data-gogatki-native-launcher'); }
            boundTile = tile;
            if (tile) {
                tile.setAttribute('aria-label', 'Gogatki'); tile.setAttribute('role', 'button');
                tile.setAttribute('data-gogatki-native-launcher', 'true');
                tile.tabIndex = 0; tile.addEventListener('keydown', tileKey, true); tile.addEventListener('pointerdown', nativePointerStart, true);
            }
        }
        function nativePointerStart(event) {
            if (event.button === 0) pointerTile = event.currentTarget;
        }
        function nativePointerEnd() {
            if (!pointerTile) return;
            pointerTile = null;
            queueMicrotask(() => { if (!stopped) { anchor(); follow(); } });
        }
        function tileKey(event) {
            if (!['Enter',' '].includes(event.key)) return;
            event.preventDefault(); event.stopImmediatePropagation(); toggle();
        }
        function usableTile() {
            for (const tile of tiles()) {
                const rect = tile.getBoundingClientRect();
                const left = Math.max(0, rect.left), right = Math.min(window.innerWidth, rect.right);
                const top = Math.max(0, rect.top), bottom = Math.min(window.innerHeight, rect.bottom);
                if (right - left < 8 || bottom - top < 8) continue;
                let visible = true;
                for (let node = tile; node; node = node.parentElement) {
                    const css = window.getComputedStyle(node);
                    if (css.display === 'none' || css.visibility !== 'visible' || css.contentVisibility === 'hidden' || Number(css.opacity) <= .01) { visible = false; break; }
                }
                if (!visible) continue;
                // Menus and dialogs can cover a valid tile; occlusion never changes its layout.
                return {tile, rect};
            }
            return null;
        }
        function anchor() {
            if (stopped || restoringFloat || !main || !registration) return false;
            if (nativeLoading()) { holdNative(); return false; }
            const usable = usableTile();
            bindTile(usable?.tile || null);
            if (!usable) {
                // A hidden native bar belongs to the game's current UI state, not a new slot.
                if (active && tiles().length) { holdNative(); return false; }
                if (active) holdNative();
                const waiting = awaitingNativeStartup();
                if (!tiles().length) {
                    if (missingTileSince === null) missingTileSince = Date.now();
                    if (registration.missingSince === null) registration.missingSince = Date.now();
                    if (Date.now() - missingTileSince < 1500 && (main.dataset.launcherState !== 'pending' || waiting)) return false;
                }
                if (!waiting) float();
                return false;
            }
            missingTileSince = null;
            registration.missingSince = null;
            rememberPosition(usable.tile);
            const {rect} = usable;
            if (!lastRect || ['left','top','width','height'].some(k => Math.abs(lastRect[k] - rect[k]) > .1)) {
                for (const k of ['left','top','width','height']) main.style.setProperty('--native-' + k, rect[k] + 'px');
                lastRect = {left:rect.left,top:rect.top,width:rect.width,height:rect.height};
            }
            active = true; main.setAttribute('data-native-widget', 'true');
            main.dataset.launcherState = 'native';
            placePopup(); return true;
        }
        function follow() {
            if (frame) window.cancelAnimationFrame(frame);
            frame = 0;
            if (stopped || !active || popup?.hidden || main?.dataset.launcherState === 'pending') return;
            frame = window.requestAnimationFrame(() => { frame = 0; anchor(); follow(); });
        }
        function toggle() {
            if (stopped || !launcher || nativeLoading()) return;
            anchor(); launcher.click(); placePopup(); follow();
        }
        function unregister() {
            if (!registration) return;
            const old = registration; registration = null;
            if (old.set[widgetKey] === old.definition) delete old.set[widgetKey];
            bindTile(null);
            for (const tile of tiles()) tile.remove();
        }
        function blockHeaderDrag(event) {
            if (active && event.target.closest?.('header') && !event.target.closest('button,input')) {
                event.preventDefault(); event.stopImmediatePropagation();
            }
        }
        function closeFocus(event) {
            if (active && event.target.closest?.('header button')) boundTile?.focus({preventScroll:true});
        }
        function escapeFocus(event) {
            if (active && event.key === 'Escape') boundTile?.focus({preventScroll:true});
        }
        function destroy() {
            if (stopped) return;
            stopped = true; if (timer) clearInterval(timer); if (frame) window.cancelAnimationFrame(frame);
            popupObserver?.disconnect(); widgetObserver?.disconnect(); window.removeEventListener('resize', anchor);
            document.removeEventListener('pointerup', nativePointerEnd, true); document.removeEventListener('pointercancel', nativePointerEnd, true); pointerTile = null;
            mainRoot?.removeEventListener('pointerdown', blockHeaderDrag, true);
            mainRoot?.removeEventListener('click', closeFocus);
            mainRoot?.removeEventListener('keydown', escapeFocus);
            unregister(); float(); gameStyle?.remove();
        }
        onCleanup(destroy);
        function bindMain() {
            main = document.getElementById('gogatek-panel'); mainRoot = unsafeWindow.GogatkiWindows.root(main);
            launcher = mainRoot?.querySelector('.launcher'); popup = mainRoot?.querySelector('section');
            if (!launcher || !popup) return false;
            nativeStatus = mainRoot.querySelector('.native-status');
            main.dataset.launcherOwner = 'main';
            mainRoot.addEventListener('pointerdown', blockHeaderDrag, true);
            mainRoot.addEventListener('click', closeFocus);
            mainRoot.addEventListener('keydown', escapeFocus);
            popupObserver = new MutationObserver(follow); popupObserver.observe(popup, {attributes:true,attributeFilter:['hidden']});
            gameStyle = document.createElement('style');
            const tileTargets = [':root .main-buttons-container .widget-button[data-gogatki-native-launcher]', ':root [data-gogatki-native-launcher]'];
            gameStyle.textContent = tileTargets.join(',') + '{' + launcherTileStyle + ';cursor:pointer}' + tileTargets.flatMap(target => [target + '::before', target + '::after']).join(',') + '{content:none!important;display:none!important}' + tileTargets.map(target => target + ' .icon').join(',') + '{display:none!important}' + tileTargets.map(target => target + ':focus-visible').join(',') + '{outline:2px solid #12c9bd!important;outline-offset:2px!important}';
            document.head.append(gameStyle); window.addEventListener('resize', anchor);
            document.addEventListener('pointerup', nativePointerEnd, true); document.addEventListener('pointercancel', nativePointerEnd, true);
            // Apply our artwork before the next paint when the game creates/rebuilds its tile.
            const own = selector + ',.icon.' + widgetKey;
            widgetObserver = new MutationObserver(records => {
                if (records.some(record => record.type === 'attributes' ?
                    record.target.matches(own) || !!record.target.querySelector(own) :
                    [...record.addedNodes,...record.removedNodes].some(node => node.nodeType === 1 && (node.matches(own) || node.querySelector(own))))) { anchor(); follow(); }
            });
            widgetObserver.observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['widget-index','widget-pos','data-widget-index','data-widget-pos','data-index','data-slot','class','style']});
            return true;
        }
        function poll() {
            if (stopped) return;
            try {
                if ((!launcher || !popup) && !bindMain()) return;
                if (nativeLoading()) {
                    holdNative(); nativeReadySince = null;
                    status('Oczekiwanie na załadowanie interfejsu postaci…'); return;
                }
                const manager = api();
                if (!manager) {
                    if (active) {
                        holdNative();
                        if (awaitingNativeStartup()) return;
                    }
                    unregister();
                    if (!awaitingNativeStartup()) float();
                    status(); return;
                }
                nativeSession = true;
                const scope = nativePositionScope(manager);
                if (layoutScope !== scope) { layoutScope = scope; rejectedSavedPosition = null; }
                const set = manager.getDefaultWidgetSet();
                if (!set || typeof set !== 'object' || Array.isArray(set)) {
                    if (active) { holdNative(); if (awaitingNativeStartup()) return; }
                    unregister(); if (!awaitingNativeStartup()) float(); return;
                }
                if (!registration || registration.manager !== manager || registration.set !== set || registration.scope !== scope || set[widgetKey] !== registration.definition) {
                    unregister();
                }
                if (registration) {
                    if (tiles().length) registration.missingSince = null;
                    else if (registration.missingSince === null) registration.missingSince = Date.now();
                }
                if (!registration || (registration.missingSince !== null && Date.now() - registration.missingSince >= 1500)) {
                    // A stale saved slot can also fail without the native rejection list.
                    if (registration?.savedSignature && !tiles().length) rejectedSavedPosition = registration.savedSignature;
                    unregister();
                    const layout = savedLayout(manager), saved = preferredPosition(manager, layout);
                    const signature = validPosition(saved) ? JSON.stringify([saved[0],saved[1]]) : null;
                    if (signature && signature !== rejectedSavedPosition && !occupied(saved, layout, set)) {
                        if (!createWidget(manager, set, [saved[0],saved[1]], signature)) rejectedSavedPosition = signature;
                    }
                    // The game checks its current bars, including widgets moved by the player
                    // and other addons, when there is no usable saved position.
                    if (!registration) {
                        const empty = manager.getFirstEmptyWidgetSlot(), position = [empty?.slot,empty?.container];
                        if (!validPosition(position)) {
                            float(); status('Brak wolnego miejsca na paskach gry. Gogatki pozostają jako pływający kafelek.'); return;
                        }
                        if (!createWidget(manager, set, position)) {
                            if (!awaitingNativeStartup()) float(); status('Wybrane miejsce jest już zajęte. Szukam wolnego miejsca na paskach gry…'); return;
                        }
                    }
                }
                const pinned = anchor(); follow();
                status(pinned ? '' : 'Oczekiwanie na kafelek na pasku gry…');
            } catch (error) {
                if (active) {
                    holdNative();
                    if (awaitingNativeStartup()) {
                        status('Oczekiwanie na odbudowanie kafelka na pasku gry…'); return;
                    }
                }
                unregister(); if (!awaitingNativeStartup()) float();
                status('Nie udało się przypiąć kafelka. Dostępny jest pływający przycisk Gogatki.');
                const message = String(error?.message || error);
                if (message !== lastWarning) { console.warn('[Gogatki] Kafelek gry:', error); lastWarning = message; }
            }
        }
        poll(); timer = setInterval(poll, 500);
    }

    if (!mountWhenReady()) {
        let attempts = 0;
        const wait = setInterval(() => {
            if (mountWhenReady() || ++attempts >= 600) clearInterval(wait);
        }, 100);
        window.addEventListener('pagehide', () => clearInterval(wait), {once:true});
    }
})();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
    else mount();
})();
