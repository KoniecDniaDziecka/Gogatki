// ==UserScript==
// @name         Gift — samodzielny (SI/NI)
// @namespace    gogatki.local.gift.standalone
// @version      1.2.7
// @description  Kalendarz i darmowe pakiety, wybór postaci 25+, automat, powrót i ponawianie przelogowania. PPM na prezencie otwiera opcje.
// @author       Gogatki
// @match        https://*.margonem.pl/*
// @match        https://*.margonem.com/*
// @match        http://*.margonem.pl/*
// @match        http://*.margonem.com/*
// @exclude      *://margonem.pl/*
// @exclude      *://margonem.com/*
// @exclude      *://www.margonem.pl/*
// @exclude      *://www.margonem.com/*
// @exclude      *://forum.margonem.pl/*
// @exclude      *://forum.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://dev-commons.margonem.pl/*
// @exclude      *://dev-commons.margonem.com/*
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @noframes
// @downloadURL  https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/gift.user.js
// @updateURL    https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/gift.user.js
// ==/UserScript==

(() => {
    'use strict';
    const page = unsafeWindow;
    if (page.top !== page.self || page.__standaloneFreeGift) return;
    const host = page.location.hostname.toLowerCase();
    const match = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(host);
    if (!match || ['www','forum','commons','new','dev-commons'].includes(match[1])) return;
    let definition;
    // Private registration only: the complete module is bundled below, with no loader.
    const GogatkiRuntime = Object.freeze({register(value) {
        if (definition || value?.id !== 'gift' || typeof value.start !== 'function') throw Error('Nieprawidłowy moduł Gift.');
        definition = value;
    }});
// GOGATKI-NATIVE-WINDOWS-BEGIN
// Native NI window chrome. Addon controls, saved state and SI panels retain their original behavior.
(() => {
 'use strict';
 const w=typeof unsafeWindow==='undefined'?(typeof window==='undefined'?null:window):unsafeWindow;if(!w?.document)return;const doc=w.document;
 if(w.GogatkiWindows?.version>=5)return;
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
 function createSurface(host){
  if(!w.Engine)return host.shadowRoot||host.attachShadow({mode:'open'});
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
.gogatki-native-window input[type=checkbox]{appearance:auto;accent-color:var(--cp-cyan,#719b35)}
.gogatki-native-window [hidden]{display:none!important}
#wolacz-global-panel[data-gogatki-native-expanded=true]{display:flex;flex-direction:column}
#wolacz-global-panel[data-gogatki-native-expanded=true] .header-label-positioner{order:-1}
#wolacz-global-panel[data-gogatki-native-expanded=true] [aria-label="Uchwyt do przesuwania przycisku"]{display:none!important}
`;
 function install(){(doc.head||doc.documentElement).append(style);scanLegacy();let pending=false;const observer=new w.MutationObserver(records=>{if(pending||!records.some(r=>r.type==='attributes'||r.target.nodeName==='STYLE'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.tagName==='STYLE'||n.matches?.(selector)||n.querySelector?.(selector)))))return;pending=true;w.queueMicrotask(()=>{pending=false;scanLegacy()})});observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-compact']});w.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 w.GogatkiWindows=Object.freeze({version:5,createSurface,root,hasFocus:host=>!!host&&(doc.activeElement===host||host.contains(doc.activeElement))});if(doc.documentElement)install();else doc.addEventListener('DOMContentLoaded',install,{once:true});
})();

// GOGATKI-NATIVE-WINDOWS-END

// Gift 1.2.7 — pulsujący prezent w kolorach docka.
GogatkiRuntime.register({id:"gift",name:"Gift",description:"Odbieranie darmowych nagr\u00f3d z aktualno\u015bci i kalendarza.",start() {
    // Keep checkbox styling consistent in already installed Gogatki panels.
    const gogatkiRoot = unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'));
    if (gogatkiRoot && !gogatkiRoot.getElementById('gogatki-anty-x-checkboxes')) {
        const checkboxStyle = document.createElement('style');
        checkboxStyle.id = 'gogatki-anty-x-checkboxes';
        checkboxStyle.textContent = "input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\ninput[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\ninput[type=\"checkbox\"]::before{content:none!important;display:none!important}\ninput[type=\"checkbox\"]::after{content:none!important;display:none!important}\ninput[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\ninput[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\ninput[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n";
        gogatkiRoot.appendChild(checkboxStyle);
    }

    const window = unsafeWindow;
    // Compact addons keep their own size, independently of the main launcher.
    const tileHeight = 28;
    const tileStyle = document.createElement('style');
    tileStyle.textContent = ":root #standalone-free-gift{box-sizing:border-box;height:__TILE_HEIGHT__;width:__TILE_HEIGHT__}:root #standalone-free-gift header{box-sizing:border-box;display:flex;align-items:center;justify-content:center;height:calc(__TILE_HEIGHT__ - 2px);padding:0}:root #standalone-free-gift button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:0;padding:0;border:0;background:transparent;color:#12c9bd;line-height:1}:root #standalone-free-gift button svg{width:18px;height:18px;flex-shrink:0}:root #standalone-free-gift{background:#171b20!important;color:#dce6ee!important;opacity:1!important;filter:none!important;mix-blend-mode:normal!important;isolation:isolate;font-family:Arial,sans-serif!important;font-weight:400!important;font-style:normal!important}\n:root #standalone-free-gift,:root #standalone-free-gift *{font-family:Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}\n:root #standalone-free-gift header{background:#252b31!important}\n:root #standalone-free-gift{color:#dce6ee!important}\n:root #standalone-free-gift label,:root #standalone-free-gift .slot-label{color:#c0ced8!important}\n:root #standalone-free-gift legend,:root #standalone-free-gift strong,:root #standalone-free-gift header b{color:#edf3f7!important}\n:root #standalone-free-gift small{color:#b1c0cb!important}\n:root #standalone-free-gift input:not([type=\"checkbox\"]),:root #standalone-free-gift select,:root #standalone-free-gift textarea{color:#dce6ee!important}\n:root #standalone-free-gift input::placeholder,:root #standalone-free-gift textarea::placeholder{color:#8fa2b0!important;opacity:1}\n:root #standalone-free-gift button{color:#dce6ee!important}\n:root #standalone-free-gift header button:has(svg),:root #standalone-free-gift button:has(svg){display:inline-flex;align-items:center;justify-content:center;color:#12c9bd!important}\n:root #standalone-free-gift [aria-label^=\"Uchwyt\"]{color:#b1c0cb!important}\n:root #standalone-free-gift button svg{display:block;max-width:100%;max-height:100%;flex-shrink:0}\n:root #standalone-fullmetal [data-status]{color:#b1c0cb!important}\n:root #standalone-fullmetal [data-usage]{color:#c0ced8!important}\n:root #e2-caller-panel .e2-ide{color:#12c9bd!important}\n\n:root #standalone-free-gift label{font-size:12px!important;font-weight:400!important}\n:root #standalone-free-gift legend,:root #standalone-free-gift strong,:root #standalone-free-gift header b{font-weight:600!important}\n:root #standalone-free-gift input:not([type=\"checkbox\"]),:root #standalone-free-gift select,:root #standalone-free-gift textarea{font-size:12px!important;background:#1b242c}\n:root #e2-caller-panel,:root #wolacz-global-panel > div:first-child{background:#252b31!important}\n:root #e2-caller-panel .e2-auto{font-size:11px!important}\n\n:root #standalone-free-gift input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\n:root #standalone-free-gift input[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\n:root #standalone-free-gift input[type=\"checkbox\"]::before{content:none!important;display:none!important}\n:root #standalone-free-gift input[type=\"checkbox\"]::after{content:none!important;display:none!important}\n:root #standalone-free-gift input[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\n:root #standalone-free-gift input[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\n:root #standalone-free-gift input[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n".replaceAll('__TILE_HEIGHT__', tileHeight + 'px');
    document.head.appendChild(tileStyle);
    // Centre the existing panel grip without replacing its button or event handlers.
    const panelGrip = unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'))?.querySelector('.move');
    if (panelGrip && !panelGrip.dataset.gogatkiCentered) {
        const width = panelGrip.getBoundingClientRect().width;
        panelGrip.innerHTML = "<svg viewBox=\"0 0 12 18\" width=\"10\" height=\"16\" aria-hidden=\"true\" focusable=\"false\" style=\"display:block;pointer-events:none;flex-shrink:0;fill:currentColor\"><circle cx=\"4\" cy=\"4\" r=\"1\"/><circle cx=\"8\" cy=\"4\" r=\"1\"/><circle cx=\"4\" cy=\"9\" r=\"1\"/><circle cx=\"8\" cy=\"9\" r=\"1\"/><circle cx=\"4\" cy=\"14\" r=\"1\"/><circle cx=\"8\" cy=\"14\" r=\"1\"/></svg>";
        Object.assign(panelGrip.style, {display:'flex', alignItems:'center', justifyContent:'center',
            width:width + 'px', height:tileHeight + 'px', padding:'0', boxSizing:'border-box'});
        panelGrip.dataset.gogatkiCentered = 'true';
    }
(() => {
    'use strict';
    // Compare Warsaw calendar dates rather than elapsed hours (daylight saving time).
    function calendarDay(start, now) {
        function day(seconds) {
            if (!Number.isFinite(+seconds) || +seconds <= 0) throw Error('Brak daty kalendarza lub czasu serwera.');
            const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Warsaw',
                year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(+seconds * 1000));
            const p = Object.fromEntries(parts.map(part => [part.type, part.value]));
            return Date.UTC(+p.year, +p.month - 1, +p.day) / 86400000;
        }
        const result = day(now) - day(start) + 1;
        if (result < 1) throw Error('Kalendarz jeszcze się nie rozpoczął.');
        return result;
    }
    const freePromotions = data => {
        if (!Array.isArray(data?.promotions?.active)) throw Error('Nieprawidłowa odpowiedź Aktualności.');
        // The native promotions payload can omit price for a free reward (as in Maddonz).
        // Explicit non-zero or invalid prices must never be collected.
        return data.promotions.active.filter(p => p && (p.price == null || Number(p.price) === 0) &&
            (p.is_used == null || p.is_used === false || p.is_used === 0 || p.is_used === '0') && p.id != null);
    };
    function calendarWindowOpen(calendar, now) {
        return calendar?.start_ts != null && calendar?.end_ts != null && Number.isFinite(+now) && +now > 0 &&
            Number.isFinite(+calendar.start_ts) && +calendar.start_ts > 0 &&
            Number.isFinite(+calendar.end_ts) && +calendar.end_ts > +calendar.start_ts &&
            +now >= +calendar.start_ts && +now < +calendar.end_ts;
    }
    function availableCalendarDay(calendar, now) {
        if (!calendar || !calendar.days || typeof calendar.days !== 'object') return null;
        if (!calendarWindowOpen(calendar, now)) return null;
        const day = calendarDay(calendar.start_ts, now);
        const entry = calendar.days[String(day - 1)]; // days is indexed from zero; open uses day numbers from one.
        if (!entry || typeof entry !== 'object' || (entry.isOpened != null && Number(entry.isOpened) !== 0)) return null;
        return day;
    }
    function controller(game, view) {
        let busy = false, calendarState = null, calendarChecked = false;
        let newsDirty = false, newsRetryAt = 0, newsFailures = 0, newsNoticeActive = false;
        const available = new Set();
        async function run(job) {
            if (busy) return;
            busy = true; view.busy(true);
            try { await job(); }
            catch (error) { view.status(error.message || String(error)); }
            finally { busy = false; view.busy(false); }
        }
        function offer(kind, enabled) {
            if (enabled) { available.add(kind); view.offer(kind); }
            else { available.delete(kind); view.remove(kind); }
        }
        function updateCalendarAvailability() {
            if (game.calendarActive?.() !== true) {
                calendarState = null; calendarChecked = false; offer('calendar', false); return;
            }
            offer('calendar', availableCalendarDay(calendarState, game.worldTime()) !== null);
        }
        function observeCalendar(calendar) {
            // Ignore partial acknowledgments; full responses also cover manual collection in the game's UI.
            if (calendar?.days && calendar.start_ts != null && calendar.end_ts != null) {
                calendarState = structuredClone(calendar);
                calendarChecked = true;
                updateCalendarAvailability();
            }
        }
        async function refreshCalendar() {
            // An inactive event must never trigger a show/open request (the game displays an alert).
            if (game.calendarActive?.() !== true) { updateCalendarAvailability(); return null; }
            calendarChecked = true;
            if (calendarState && !calendarWindowOpen(calendarState, game.worldTime())) {
                updateCalendarAvailability(); return null;
            }
            const data = await game.request('rewards_calendar&action=show', 'rewards_calendar');
            if (game.calendarActive?.() !== true) { updateCalendarAvailability(); return null; }
            calendarState = data.rewards_calendar || null;
            updateCalendarAvailability();
            return availableCalendarDay(calendarState, game.worldTime());
        }
        function observePromotions(promotions) {
            if (!Array.isArray(promotions?.active)) return;
            offer('news', freePromotions({ promotions }).length > 0);
            newsDirty = false; newsFailures = 0; newsRetryAt = 0;
        }
        function observeNotices(notices) {
            if (!Array.isArray(notices)) return;
            const active = notices.some(id => Number(id) === 1);
            if (active && !newsNoticeActive) invalidateNews();
            newsNoticeActive = active;
        }
        function invalidateNews() {
            newsDirty = true; newsFailures = 0; newsRetryAt = 0;
        }
        async function refreshNews() {
            newsDirty = false;
            try {
                const data = await game.request('promotions&a=show', 'promotions');
                offer('news', freePromotions(data).length > 0);
                newsFailures = 0; newsRetryAt = 0;
            } catch (error) {
                // Recover from a startup/network failure, with at most two delayed retries.
                newsDirty = ++newsFailures < 3;
                newsRetryAt = Date.now() + 15000;
                throw error;
            }
        }
        async function check() {
            return run(async () => {
                // Check the two independent sources even if one fails.
                try {
                    await refreshNews();
                } catch (error) { view.status(error.message || String(error)); }
                await refreshCalendar();
            });
        }
        async function claim(kind) {
            if (kind === 'news') {
                const data = await game.request('promotions&a=show', 'promotions');
                for (const p of freePromotions(data)) {
                    await game.request('promotions&a=use&id=' + encodeURIComponent(p.id), 'promotion_changed');
                }
                game.clearNotice('news-icon');
                offer('news', false);
            } else {
                // Recheck today's isOpened immediately before claiming, never request earlier or future days.
                const day = await refreshCalendar();
                if (day === null) return;
                if (game.calendarActive?.() !== true || availableCalendarDay(calendarState, game.worldTime()) !== day) {
                    updateCalendarAvailability(); return;
                }
                const eventStart = calendarState.start_ts;
                const data = await game.request('rewards_calendar&action=open&day_no=' + day, 'rewards_calendar');
                if (data.rewards_calendar?.days) observeCalendar(data.rewards_calendar);
                else if (calendarState?.start_ts === eventStart) {
                    calendarState.days[String(day - 1)] = { ...calendarState.days[String(day - 1)], isOpened: 1 };
                }
                updateCalendarAvailability();
                game.clearNotice('rewards-calendar-icon');
            }
        }
        const accept = kind => run(() => claim(kind));
        const acceptAll = () => run(async () => {
            for (const kind of ['news', 'calendar']) if (available.has(kind)) await claim(kind);
        });
        function pollRewards() {
            updateCalendarAvailability();
            if (newsDirty && !busy && Date.now() >= newsRetryAt) { void run(refreshNews); return; }
            // Discover a newly started event once; never poll the server while it is inactive.
            if (!calendarChecked && !busy && game.calendarActive?.() === true) void run(refreshCalendar);
        }
        async function collectBatch(options) {
            if (busy) throw Error('Gift kończy poprzednią operację. Spróbuj za chwilę.');
            busy = true; view.busy(true);
            try { return await collectRewards(game, { ...options, observeCalendar, observePromotions }); }
            finally { busy = false; view.busy(false); }
        }
        function calendarReward() {
            if (game.calendarActive?.() !== true) return null;
            const day = availableCalendarDay(calendarState, game.worldTime());
            return day === null ? null : {key:`${calendarState.start_ts}:${day}`, day};
        }
        return { check, accept, acceptAll, observeCalendar, observePromotions, observeNotices,
            invalidateNews, updateCalendarAvailability, pollRewards, collectBatch, calendarReward, isBusy: () => busy };
    }
    function normalizeChars(data) {
        if (!Array.isArray(data) || !data.length) throw Error('API zwróciło pustą listę postaci. Spróbuj ponownie.');
        const chars = data.map(char => ({ id: Number(char.id), nick: String(char.nick ?? ''),
            world: String(char.world ?? '').toLowerCase(), lvl: Number(char.lvl) || 0, prof: String(char.prof ?? '') }));
        if (chars.some(char => !Number.isSafeInteger(char.id) || char.id <= 0 || !/^[a-z0-9-]+$/.test(char.world) || !char.nick)) {
            throw Error('Nieznany format listy postaci.');
        }
        return [...new Map(chars.map(char => [`${char.world}:${char.id}`, char])).values()]
            .sort((a, b) => a.world.localeCompare(b.world) || b.lvl - a.lvl || a.nick.localeCompare(b.nick));
    }
    function gameCharacters(storage, account) {
        // Margonem keeps account-scoped lists here; never use another account's entry.
        // The native list supports objects and [id,nick,world,lvl,prof,...] tuples.
        if (!/^[1-9]\d*$/.test(String(account))) return [];
        try {
            const rows = JSON.parse(storage.getItem('Margonem') || 'null')?.charlist?.[String(account)];
            if (!Array.isArray(rows)) return [];
            const chars = [];
            for (const row of rows) {
                let entry;
                if (Array.isArray(row)) {
                    const [id,nick,world,lvl,prof] = row; entry = {id,nick,world,lvl,prof};
                } else if (row && typeof row === 'object') {
                    const nested = [row.character,row.char,row.hero,row.data,row.d,row.value].find(value => value && typeof value === 'object' && !Array.isArray(value));
                    const value = Object.fromEntries(Object.entries(nested || row).map(([key,value]) => [key.toLowerCase(),value]));
                    entry = {id:value.id ?? value.charid ?? value.characterid,
                        nick:value.nick ?? value.nickname ?? value.name,
                        world:value.world ?? value.server ?? value.worldname ?? value.servername,
                        lvl:value.lvl ?? value.level, prof:value.prof ?? value.profession ?? value.class};
                }
                // One incomplete row must not hide the rest of the account's characters.
                try { chars.push(...normalizeChars([entry])); } catch {}
            }
            return chars.length ? normalizeChars(chars) : [];
        } catch { return []; }
    }
    function waitForCharacters(ms, signal) {
        return new Promise((resolve, reject) => {
            if (signal?.aborted) return reject(Error('Anulowano pobieranie postaci.'));
            const abort = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); reject(Error('Anulowano pobieranie postaci.')); };
            const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, ms);
            signal?.addEventListener('abort', abort, {once:true});
        });
    }
    async function fetchCharacters({request, cached = [], signal, onAttempt = () => {}, onRetry = () => {}, wait = waitForCharacters}) {
        for (let attempt = 1; attempt <= 3; attempt++) {
            if (signal?.aborted) throw Error('Anulowano pobieranie postaci.');
            onAttempt(attempt);
            try {
                const chars = normalizeChars(await request(signal));
                if (signal?.aborted) throw Error('Anulowano pobieranie postaci.');
                // A shortened response may be transient; confirm it before replacing the cache.
                if (chars.length < cached.length && attempt < 3) throw Error('API zwróciło krótszą listę postaci.');
                return chars;
            } catch (error) {
                if (signal?.aborted || error.retryable === false || attempt === 3) throw error;
                const delay = attempt === 1 ? 2000 : 5000;
                onRetry(error, delay);
                await wait(delay, signal);
            }
        }
    }
    async function collectRewards(game, { signal, assert, progress = () => {}, observeCalendar = () => {}, observePromotions = () => {} }) {
        const request = async (query, key) => {
            assert();
            if (signal.aborted) throw Error('Przerwano kolejkę.');
            const response = await game.request(query, key, signal);
            assert();
            if (signal.aborted) throw Error('Przerwano kolejkę.');
            return response;
        };
        let result = 'brak dzisiejszej nagrody';
        // Gift knows when the calendar is inactive; do not trigger the game's inactive-event alert.
        if (game.calendarActive() === true) {
            progress('sprawdzam kalendarz…');
            const data = await request('rewards_calendar&action=show', 'rewards_calendar');
            const calendar = data.rewards_calendar;
            if (!calendar?.days || calendar.start_ts == null || calendar.end_ts == null) throw Error('Nieprawidłowa odpowiedź kalendarza.');
            observeCalendar(calendar);
            const now = game.worldTime();
            const day = availableCalendarDay(calendar, now);
            if (day !== null && game.calendarActive() === true) {
                progress('odbieram dzisiejsze okienko…');
                await request('rewards_calendar&action=open&day_no=' + day, 'rewards_calendar');
                const confirmation = (await request('rewards_calendar&action=show', 'rewards_calendar')).rewards_calendar;
                const opened = confirmation?.days?.[String(day - 1)]?.isOpened;
                if (Number(confirmation?.start_ts) !== Number(calendar.start_ts) || ![true, 1, '1'].includes(opened)) {
                    throw Error('Brak potwierdzenia odbioru kalendarza. Pozostaję na tej postaci.');
                }
                observeCalendar(confirmation); game.clearNotice('rewards-calendar-icon'); result = 'odebrano';
            } else if (calendarWindowOpen(calendar, now)) result = 'już odebrane';
        }
        progress('sprawdzam darmowe pakiety z aktualności…');
        let promotions = await request('promotions&a=show', 'promotions');
        const gifts = [...new Map(freePromotions(promotions).map(item => [String(item.id), item])).values()];
        let promotionsClaimed = 0;
        for (const gift of gifts) {
            // Recheck price and availability in the last authoritative response before each use.
            if (!freePromotions(promotions).some(item => String(item.id) === String(gift.id))) continue;
            progress(`odbieram darmowy pakiet ${promotionsClaimed + 1}/${gifts.length}…`);
            await request('promotions&a=use&id=' + encodeURIComponent(gift.id), 'promotion_changed');
            promotions = await request('promotions&a=show', 'promotions');
            const remaining = promotions.promotions?.active?.find(item => String(item.id) === String(gift.id));
            // Also validates that the full show response is present, even when the item disappears.
            freePromotions(promotions);
            if (remaining && ![true, 1, '1'].includes(remaining.is_used)) {
                throw Error('Brak potwierdzenia odbioru pakietu z aktualności. Pozostaję na tej postaci.');
            }
            promotionsClaimed += 1;
        }
        observePromotions(promotions.promotions);
        game.clearNotice('news-icon');
        return { result, promotionsClaimed };
    }
    const MIN_LEVEL = 25;
    const GIFT_VERSION = '1.2.7';
    const SWITCH_RETRY_DELAY = 15000;
    const eligible = char => Number.isFinite(Number(char?.lvl)) && Number(char.lvl) >= MIN_LEVEL;
    const uuid = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(36)).join('-');
    function tabIdentity(win) {
        // A temporary tab-local marker survives navigation between Margonem worlds.
        // It contains only a random ID; preserve the existing name and restore it afterwards.
        const prefix = '\n__gogatki_gift_queue__=';
        const existing = /\n__gogatki_gift_queue__=([a-zA-Z0-9-]+)$/.exec(String(win.name));
        const id = existing?.[1] ?? uuid();
        const suffix = prefix + id;
        return { id,
            bind() {
                const name = String(win.name);
                if (!name.endsWith(suffix)) win.name = name + suffix;
            },
            release() {
                const name = String(win.name);
                if (name.endsWith(suffix)) win.name = name.slice(0, -suffix.length);
            }
        };
    }
    function warsawDate(time = Date.now()) {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit'
        }).formatToParts(new Date(time));
        const value = type => parts.find(part => part.type === type).value;
        return `${value('year')}-${value('month')}-${value('day')}`;
    }

    class BatchRunner {
        constructor({ store, adapter, tabId, now = Date.now, notify = () => {} }) {
            Object.assign(this, { store, adapter, tabId, now, notify });
            this.pageId = uuid();
            this.busy = false;
            this.controller = null;
        }

        state() { return this.store.get('run', null); }

        save(state) {
            state.updatedAt = this.now();
            this.store.set('run', state);
            this.notify(state.message);
        }

        guard(run) {
            const latest = this.state();
            const lease = this.store.get('lease', null);
            if (!latest?.running || latest.id !== run.id || latest.tabId !== this.tabId || this.controller?.signal.aborted) {
                throw new Error('Przerwano kolejkę.');
            }
            if (lease?.pageId !== this.pageId || lease.until <= this.now()) throw new Error('Kolejka działa już w innej karcie.');
            if (run.date !== warsawDate(this.now())) throw new Error('Zmienił się dzień. Uruchom nową kolejkę.');
            const current = this.adapter.context();
            if (current.account !== run.account) throw new Error('Zmieniono konto. Kolejka zatrzymana.');
            return current;
        }

        assertTarget(run) {
            const current = this.guard(run);
            const target = run.queue[run.index];
            if (current.id !== target.id || current.world !== target.world) {
                throw new Error('Zmieniono postać poza kolejką. Kolejka zatrzymana.');
            }
        }

        release() {
            if (this.store.get('lease', null)?.pageId === this.pageId) this.store.set('lease', null);
        }

        async navigate(run, target, phase, retry = false) {
            const current = this.guard(run);
            const key = `${phase}:${target.world}:${target.id}`;
            const previous = run.navigation?.key === key ? run.navigation : null;
            const attempts = Math.max(previous?.attempts ?? 0, retry ? 1 : 0) + 1;
            run.phase = phase;
            run.navigation = {key, attempts, from:previous?.from ?? {id:current.id, world:current.world}, nextAttemptAt:this.now() + SWITCH_RETRY_DELAY};
            run.message = `${retry ? 'Ponawiam przelogowanie' : phase === 'return' ? 'Wracam na główną postać' : 'Przelogowanie'}: ${target.nick} (${target.world})${attempts > 1 ? ` — próba ${attempts}` : ''}…`;
            this.save(run);
            this.guard(run);
            try { await this.adapter.switchCharacter(target, this.controller.signal, {retry, attempts}); }
            catch (error) {
                this.guard(run);
                if (error.retryable === false) throw error;
                run.navigation.lastError = error.message || String(error);
                run.message = `Przelogowanie na ${target.nick} (${target.world}) przerwane. Ponowię za 15 s. ${run.navigation.lastError}`;
                this.save(run);
            }
        }

        async retryNavigation() {
            if (this.busy || this.adapter.isBusy?.() || this.adapter.canSwitch?.() === false) return;
            const run = this.state();
            if (!run?.running || run.tabId !== this.tabId || !['switch','return'].includes(run.phase)) return;
            const target = run.phase === 'return' ? run.home : run.queue[run.index];
            if (!target) return;
            const current = this.adapter.context();
            const atTarget = current.id === target.id && current.world === target.world;
            if (atTarget && this.adapter.isReady?.() !== false) return;
            if (this.now() < (run.navigation?.nextAttemptAt ?? run.updatedAt + SWITCH_RETRY_DELAY)) return;
            const from = run.navigation?.from;
            if (!atTarget && from && Number.isFinite(current.id) && current.id > 0 && (current.id !== from.id || current.world !== from.world)) {
                this.stop('Zmieniono postać poza kolejką. Kolejka zatrzymana.'); return;
            }
            const lease = this.store.get('lease', null);
            if (lease && lease.pageId !== this.pageId && lease.until > this.now()) return;
            this.busy = true;
            this.controller = new AbortController();
            this.store.set('lease', {pageId:this.pageId, until:this.now() + 30000});
            try {
                this.guard(run);
                await this.navigate(run, target, run.phase, true);
            } catch (error) {
                const latest = this.state();
                if (latest?.id === run.id && latest.running && this.store.get('lease', null)?.pageId === this.pageId) {
                    this.save({...latest, running:false, phase:'error', message:error.message});
                }
            } finally { this.release(); this.busy = false; }
        }

        stop(message = 'Zatrzymano. Możesz uruchomić nową kolejkę.') {
            const run = this.state();
            if (run?.running) this.save({ ...run, running: false, message });
            this.controller?.abort();
            this.release();
        }

        async start(queue, {home = null, source = 'manual', calendarEvent = null} = {}) {
            if (this.busy || this.state()?.running) throw new Error('Kolejka już działa. Użyj Stop, aby ją przerwać.');
            if (!queue.length) throw new Error('Zaznacz przynajmniej jedną postać.');
            queue = queue.filter(eligible);
            if (!queue.length) throw new Error('Brak wybranych postaci z co najmniej 25 poziomem.');
            const current = this.adapter.context();
            // Obecna postać jako pierwsza, jeżeli została wybrana.
            const ordered = [...queue].sort((a, b) => Number(b.id === current.id && b.world === current.world) - Number(a.id === current.id && a.world === current.world));
            this.save({
                id: uuid(), tabId: this.tabId, account: current.account, date: warsawDate(this.now()),
                queue: ordered, home, source, calendarEvent, index: 0, results: [], running: true, phase: 'ready', message: 'Uruchamiam kolejkę…'
            });
            await this.drive(true);
        }

        async drive(allowNavigation = false) {
            if (this.busy || this.adapter.isBusy?.()) return;
            let run = this.state();
            if (!run?.running || run.tabId !== this.tabId) return;
            const current = this.adapter.context();
            const target = run.phase === 'return' ? run.home : run.queue[run.index];
            if (run.index < run.queue.length && !target) return;
            if (!allowNavigation && target && (run.phase === 'return' || eligible(target)) && (target.id !== current.id || target.world !== current.world)) return;
            const lease = this.store.get('lease', null);
            if (lease && lease.pageId !== this.pageId && lease.until > this.now()) return;
            this.busy = true;
            this.controller = new AbortController();
            this.store.set('lease', { pageId: this.pageId, until: this.now() + 30000 });
            const heartbeat = setInterval(() => {
                try {
                    this.guard(run);
                    this.store.set('lease', { pageId: this.pageId, until: this.now() + 30000 });
                } catch { this.controller?.abort(); }
            }, 5000);
            try {
                while (run.index < run.queue.length) {
                    const context = this.guard(run);
                    const char = run.queue[run.index];
                    const isCurrent = char.world === context.world && char.id === context.id;
                    const level = isCurrent && Number.isFinite(context.lvl) ? context.lvl : char.lvl;
                    if (!eligible({ lvl: level })) {
                        run.results.push({ ...char, result: 'pominięto — poziom poniżej 25' });
                        run.index += 1;
                        run.phase = 'ready';
                        run.message = `${char.nick} (${char.world}): pominięto — wymagany 25 poziom.`;
                        this.save(run);
                        allowNavigation = true;
                        continue;
                    }
                    if (char.world !== context.world || char.id !== context.id) {
                        if (!allowNavigation) throw new Error('Przelogowanie nie powiodło się. Spróbuj ponownie.');
                        await this.navigate(run, char, 'switch');
                        return;
                    }
                    this.assertTarget(run);
                    run.navigation = null;
                    run.phase = 'collecting';
                    const summary = await this.adapter.collect({
                        signal: this.controller.signal,
                        assert: () => this.assertTarget(run),
                        progress: text => {
                            this.assertTarget(run);
                            run.message = `${run.index + 1}/${run.queue.length}: ${char.nick} (${char.world}) — ${text}`;
                            this.save(run);
                        }
                    });
                    this.assertTarget(run);
                    run.results.push({ ...char, ...summary });
                    run.index += 1;
                    run.phase = 'ready';
                    run.message = `${char.nick} (${char.world}): kalendarz — ${summary.result}; darmowe pakiety — ${summary.promotionsClaimed}. Postęp ${run.index}/${run.queue.length}.`;
                    this.save(run);
                    allowNavigation = true;
                }
                const context = this.guard(run);
                if (run.home && (run.home.id !== context.id || run.home.world !== context.world)) {
                    await this.navigate(run, run.home, 'return');
                    return;
                }
                run.running = false;
                run.navigation = null;
                run.phase = 'done';
                run.message = `Gotowe: ${run.results.filter(item => item.result === 'odebrano').length} okienek kalendarza, ${run.results.reduce((sum, item) => sum + (item.promotionsClaimed ?? 0), 0)} darmowych pakietów, ${run.results.length} sprawdzonych postaci.`;
                if (run.home) run.message += ` Powrót: ${run.home.nick} (${run.home.world}).`;
                this.save(run);
            } catch (error) {
                const latest = this.state();
                if (latest?.id === run.id && latest.running && this.store.get('lease', null)?.pageId === this.pageId) {
                    this.save({ ...latest, running: false, phase: 'error', message: error.message });
                }
            } finally {
                clearInterval(heartbeat);
                this.release();
                this.busy = false;
            }
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { calendarDay, freePromotions, calendarWindowOpen, availableCalendarDay, controller, BatchRunner, collectRewards, normalizeChars, tabIdentity, fetchCharacters, gameCharacters }; return;
    }
    if (window.top !== window.self || window.__standaloneFreeGift) return;
    window.__standaloneFreeGift = true;
    let pending = null, panel, checked = false, readySince = null, api, queue, view;
    let refreshClaimView = () => {};
    let resetCharacterView = () => {};

    const heroId = () => String(window.Engine?.hero?.d?.id || window.hero?.id || '');
    let character;
    const game = {
        worldTime: () => window.Engine?.getWorldTime?.() ?? window.getWorldTime?.(),
        calendarActive: () => {
            if (window.Engine) {
                const active = window.Engine.rewardsCalendarActive;
                return active === true || active === 1 || active === '1';
            }
            const icon = document.getElementById('new_event_calendar');
            return !!icon && !icon.hidden && window.getComputedStyle(icon).display !== 'none';
        },
        clearNotice: key => window.Engine?.widgetManager?.updateOneWidgetServerNoticeProcedure?.(key, false),
        request(query, key, signal) {
            return new Promise((resolve, reject) => {
                if (signal?.aborted) return reject(Error('Przerwano kolejkę.'));
                if (heroId() !== character) return reject(Error('Zmieniono postać. Odśwież grę.'));
                if (pending) return reject(Error('Poprzednie żądanie jeszcze trwa.'));
                const lock = window.Engine?.lock || window.g?.lock;
                if (lock?.check?.('battle') || lock?.check?.('logoff')) return reject(Error('Poczekaj na koniec walki lub wylogowania.'));
                const abort = () => {
                    if (pending === entry) pending = null;
                    entry.cleanup(); reject(Error('Przerwano kolejkę.'));
                };
                const entry = { key, resolve, reject, timer: setTimeout(() => {
                    if (pending === entry) pending = null;
                    entry.cleanup();
                    reject(Error('Brak odpowiedzi gry. Sprawdź nagrody przed ponowną próbą.'));
                }, 15000) };
                entry.cleanup = () => { clearTimeout(entry.timer); signal?.removeEventListener('abort', abort); };
                signal?.addEventListener('abort', abort, {once:true});
                pending = entry;
                try { window._g(query, data => {
                    // Some engine builds bypass the public parser. Their _g callback still returns the response.
                    if (pending !== entry || !data || typeof data !== 'object') return;
                    const detail = data.error || data.alert || data.warning || (data.e === 'error' ? 'Gra odrzuciła operację.' : null);
                    if (!detail && !Object.hasOwn(data, key)) return;
                    pending = null; entry.cleanup();
                    if (detail) return reject(Error(typeof detail === 'string' ? detail : JSON.stringify(detail)));
                    const response = { ...data };
                    delete data[key];
                    resolve(response);
                }); }
                catch (error) { pending = null; entry.cleanup(); reject(error); }
            });
        }
    };
    function installHook(owner, name) {
        if (typeof owner?.[name] !== 'function' || owner[name].freeGiftHook) return;
        const original = owner[name];
        function wrapped(...args) {
            const data = args[0]; let entry, response, error;
            const calendar = data?.rewards_calendar?.days ? structuredClone(data.rewards_calendar) : null;
            const promotions = Array.isArray(data?.promotions?.active) ? structuredClone(data.promotions) : null;
            const notices = Array.isArray(data?.notices) ? [...data.notices] : null;
            const promotionChanged = data && Object.hasOwn(data, 'promotion_changed');
            if (data && typeof data === 'object') {
                if (pending && (Object.hasOwn(data, pending.key) || data.e === 'error' || data.error)) {
                    entry = pending; pending = null; entry.cleanup();
                    const detail = data.error || data.alert || data.warning || (data.e === 'error' ? 'Gra odrzuciła operację.' : null);
                    if (detail) error = Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
                    response = { ...data };
                    // Only suppress the dialog belonging to this add-on's request.
                    if (!error) delete data[entry.key];
                }
            }
            let result;
            try { result = original.apply(this, args); }
            catch (err) { entry?.reject(err); throw err; }
            if (heroId() === character) {
                if (calendar) api?.observeCalendar(calendar);
                if (notices) api?.observeNotices(notices);
                // Native UI responses update Gift without hiding or altering their dialogs.
                if (promotions && !entry) api?.observePromotions(promotions);
                if (promotionChanged && !entry) api?.invalidateNews();
            }
            if (entry) error ? entry.reject(error) : entry.resolve(response);
            return result;
        }
        wrapped.freeGiftHook = true; owner[name] = wrapped;
    }
    function mountQueue(anchor) {
        const cookie = name => {
            const value = document.cookie.split(';').map(part => part.trim()).find(part => part.startsWith(name + '='));
            return value ? decodeURIComponent(value.slice(name.length + 1)) : '';
        };
        const context = () => {
            const hero = window.Engine?.hero?.d ?? window.hero;
            return { id:Number(hero?.id), lvl:Number(hero?.lvl), account:cookie('user_id'), world:window.location.hostname.split('.')[0] };
        };
        const characterReady = () => {
            const lock = window.Engine?.lock || window.g?.lock;
            return !!heroId() && (window.Engine ? window.Engine.allInit !== false : window.g?.init == null || window.g.init > 4)
                && !lock?.check?.('battle') && !lock?.check?.('logoff');
        };
        const suffix = window.location.hostname.endsWith('.margonem.pl') ? 'pl' : 'com';
        const account = context().account;
        // The game can expose hero data before its account cookie has arrived.
        if (!account) return {active:() => false, tick(options) {
            if (cookie('user_id')) { queue = mountQueue(anchor); queue.tick(options); }
        }};
        const nativeCharacters = () => {
            try { return gameCharacters(window.localStorage, account); } catch { return []; }
        };
        const prefix = `gogatki:gift:queue:v1:${suffix}:${account}:`;
        const store = { get:(name, fallback) => GM_getValue(prefix + name, fallback), set:(name, value) => GM_setValue(prefix + name, value) };
        const settings = () => store.get('settings', {autoStart:false, homeKey:''});
        const saveSettings = patch => store.set('settings', {...settings(), ...patch});
        const identity = tabIdentity(window);
        let batch = null, initError = '', loading = false, tabId = '', lastStatus = '', characterRequest = null;
        let chars = [], selected = new Set(store.get('selection', []));
        try { const cached = store.get('chars', []); if (Array.isArray(cached) && cached.length) chars = normalizeChars(cached); } catch { /* Retry from the API without touching saved choices. */ }
        try {
            const native = nativeCharacters();
            if (!chars.length && native.length) { chars = native; store.set('chars', native); }
        } catch { /* Keep Gift's cache when browser storage is unavailable. */ }
        const key = char => `${char.world}:${char.id}`;
        const host = document.createElement('div'); host.id = 'gogatki-gift-options'; host.hidden = true;
        host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;width:242px;max-width:calc(100vw - 12px);display:block';
        const root = unsafeWindow.GogatkiWindows.createSurface(host);
        root.innerHTML = `<style>
            :host([hidden]){display:none!important}*{box-sizing:border-box;text-shadow:none;-webkit-text-stroke:0}
            section{background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif;max-height:var(--gift-options-height,calc(100dvh - 12px))}
            header{height:28px;display:flex;align-items:center;justify-content:space-between;padding:0 8px;background:#252b31;color:#12c9bd;font-weight:bold}
            main{padding:9px;overflow:auto;max-height:calc(var(--gift-options-height,calc(100dvh - 12px)) - 30px)}button,input,select{font:inherit}
            button{padding:4px 7px;border:1px solid #6d879a;border-radius:3px;background:#38566c;color:#c7d0d9;cursor:pointer}
            button:disabled,input:disabled,select:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
            .close{border:0;background:transparent;color:#12c9bd;padding:2px;display:grid;place-items:center}.close svg{width:16px;height:16px}
            .hint,.count{font-size:11px;color:#b1c0cb;margin:5px 0}.actions,.tools{display:flex;gap:5px;flex-wrap:wrap;margin:7px 0}
            .search,select{width:100%;padding:5px;background:#252b31;color:#c7d0d9;border:1px solid #668298;border-radius:3px;margin:5px 0}
            .preferences{border-top:1px solid #668298;padding-top:6px;margin-top:8px}.home-label{display:block}
            .list{max-height:200px;overflow:auto;overscroll-behavior:contain}.world{color:#12c9bd;font-weight:bold;margin:7px 0 3px}
            label{display:flex;gap:6px;align-items:center;padding:4px 0;cursor:pointer}label.disabled{color:#b1c0cb;cursor:default}
            input[type=checkbox]{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;margin:0;background:#171b20;border:1px solid #668298;border-radius:2px}
            input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border-left:2px solid #12c9bd;border-bottom:2px solid #12c9bd;transform:rotate(-45deg) translateY(-1px)}
            .status,.log{overflow-wrap:anywhere;white-space:pre-line}.status{margin-top:7px}.log{font-size:11px;max-height:130px;overflow:auto}summary{cursor:pointer;color:#b1c0cb}details{margin-top:7px}
        </style><section aria-label="Gift — kolejka postaci"><header>Gift ${GIFT_VERSION} — kolejka postaci<button type="button" class="close" aria-label="Zamknij opcje Gift"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button></header><main>
            <div class="hint">Kalendarz i darmowe pakiety z aktualności. Wybierz postacie ze wszystkich światów; wymagany 25 poziom.</div>
            <div class="tools"><button type="button" class="reload">Wczytaj postacie</button><button type="button" class="all">Wszystkie</button><button type="button" class="none">Żadna</button></div>
            <input class="search" type="search" aria-label="Szukaj postaci lub świata" placeholder="Szukaj postaci lub świata"><div class="count"></div><div class="list"></div>
            <div class="preferences"><label><input class="auto" type="checkbox">Uruchamiaj automatycznie po nowej nagrodzie kalendarza</label>
                <div class="hint">Używa zapisanego wyboru postaci, raz na dzień kalendarza. Gra musi być otwarta.</div>
                <label class="home-label">Główna postać — powrót po odbiorze<select class="home" aria-label="Główna postać — powrót po odbiorze"><option value="">Bez powrotu</option></select></label>
            </div>
            <div class="actions"><button type="button" class="start">Start</button><button type="button" class="stop" disabled>Stop</button></div>
            <div class="status" role="status" aria-live="polite">Wczytaj postacie, zaznacz wybrane i naciśnij Start.</div>
            <details><summary>Wyniki kolejki</summary><div class="log"></div></details>
        </main></section>`;
        document.body.append(host);
        const find = selector => root.querySelector(selector);
        const status = text => { find('.status').textContent = text; };
        const active = () => !!store.get('run', null)?.running;
        const position = () => {
            if (host.hidden) return;
            const tile = anchor.getBoundingClientRect();
            const belowSpace = Math.max(0, window.innerHeight - tile.bottom - 11), aboveSpace = Math.max(0, tile.top - 11);
            const below = belowSpace >= aboveSpace;
            // Constrain the dropdown to the free side of the tile so PPM remains reachable.
            host.style.setProperty('--gift-options-height', Math.max(30, below ? belowSpace : aboveSpace) + 'px');
            const rect = host.getBoundingClientRect();
            host.style.left = Math.max(6, Math.min(tile.right - rect.width, window.innerWidth - rect.width - 6)) + 'px';
            host.style.top = Math.max(6, Math.min(below ? tile.bottom + 5 : tile.top - rect.height - 5, window.innerHeight - rect.height - 6)) + 'px';
        };
        const count = () => { find('.count').textContent = `Wybrano ${chars.filter(char => eligible(char) && selected.has(key(char))).length} z ${chars.filter(eligible).length} postaci.`; };
        const renderList = () => {
            const search = find('.search').value.trim().toLocaleLowerCase('pl');
            find('.list').replaceChildren(); let world = '';
            for (const char of chars.filter(item => `${item.world} ${item.nick}`.toLocaleLowerCase('pl').includes(search))) {
                if (char.world !== world) {
                    world = char.world; const heading = document.createElement('div'); heading.className = 'world'; heading.textContent = world; find('.list').append(heading);
                }
                const label = document.createElement('label'), box = document.createElement('input');
                box.type = 'checkbox'; box.checked = eligible(char) && selected.has(key(char)); box.dataset.ineligible = String(!eligible(char));
                box.disabled = active() || !eligible(char); label.classList.toggle('disabled', !eligible(char));
                box.addEventListener('change', () => {
                    box.checked ? selected.add(key(char)) : selected.delete(key(char)); store.set('selection', [...selected]); count();
                });
                label.append(box, document.createTextNode(`${char.nick} (${char.lvl}${char.prof})${eligible(char) ? '' : ' — wymagany 25 poziom'}`));
                find('.list').append(label);
            }
            const home = find('.home'); home.replaceChildren();
            const none = document.createElement('option'); none.value = ''; none.textContent = 'Bez powrotu'; home.append(none);
            for (const char of chars) {
                const option = document.createElement('option'); option.value = key(char); option.textContent = `${char.nick} — ${char.world} (${char.lvl}${char.prof})`; home.append(option);
            }
            home.value = settings().homeKey || '';
            find('.auto').checked = settings().autoStart === true;
            count(); position();
        };
        function render() {
            const run = store.get('run', null), running = !!run?.running;
            if (!running || run.tabId !== identity.id) identity.release();
            for (const name of ['reload','all','none']) find('.' + name).disabled = running || loading;
            find('.start').disabled = running || loading || !batch || api.isBusy(); find('.stop').disabled = !running;
            for (const box of root.querySelectorAll('.list input[type=checkbox]')) box.disabled = running || box.dataset.ineligible === 'true';
            find('.home').disabled = running || loading;
            find('.home').value = settings().homeKey || '';
            find('.auto').checked = settings().autoStart === true;
            const signature = run ? `${run.id}:${run.updatedAt}:${run.message}` : '';
            if (signature !== lastStatus) {
                status(run?.running && run.tabId !== tabId ? 'Kolejka działa w innej karcie.' : run?.message ?? 'Wybierz postacie i naciśnij Start.'); lastStatus = signature;
            }
            if (initError) status(initError);
            find('.log').textContent = (run?.results ?? []).map(item => `${item.nick} (${item.world}): ${item.result}${item.promotionsClaimed === undefined ? '' : `; darmowe pakiety: ${item.promotionsClaimed}`}`).join('\n');
            position(); refreshClaimView();
        }
        anchor.addEventListener('contextmenu', event => {
            event.preventDefault(); event.stopPropagation(); host.hidden = !host.hidden; render();
            if (!host.hidden && !chars.length && !active()) void loadCharacters();
        });
        find('.close').onclick = () => { host.hidden = true; };
        root.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); host.hidden = true; } });
        document.addEventListener('pointerdown', event => { if (!event.composedPath().includes(host) && !event.composedPath().includes(anchor)) host.hidden = true; });
        find('.search').addEventListener('input', renderList);
        find('.auto').addEventListener('change', () => { saveSettings({autoStart:find('.auto').checked}); });
        find('.home').addEventListener('change', () => { saveSettings({homeKey:find('.home').value}); });
        for (const [selector, value] of [['.all',true],['.none',false]]) find(selector).onclick = () => {
            selected = new Set(value ? chars.filter(eligible).map(key) : []); store.set('selection', [...selected]); renderList();
        };
        function loadCharacters() {
            if (characterRequest || active()) return characterRequest?.promise;
            const controller = new AbortController();
            characterRequest = {controller, promise:null};
            loading = true; render();
            const promise = (async () => {
                try {
                    const checkAccount = () => {
                        if (context().account !== account) { const error = Error('Zmieniono konto. Odśwież grę.'); error.retryable = false; throw error; }
                    };
                    const next = await fetchCharacters({cached:chars, signal:controller.signal,
                        onAttempt:attempt => status(`Pobieram postacie ze wszystkich światów — próba ${attempt}/3…`),
                        onRetry:(error, delay) => status(`${error.message} Ponawiam za ${delay / 1000} s.${chars.length ? ' Poprzednia lista pozostaje dostępna.' : ''}`),
                        request:async signal => {
                            checkAccount();
                            const token = cookie('hs3');
                            if (!token) {
                                const fallback = nativeCharacters();
                                if (fallback.length) return fallback;
                                throw Error('Sesja gry nie jest jeszcze gotowa.');
                            }
                            const abort = new AbortController(), cancel = () => abort.abort();
                            signal.addEventListener('abort', cancel, {once:true});
                            const timer = setTimeout(() => abort.abort(), 15000);
                            try {
                                // Keep the request options from 1.2.1. Forcing no-store adds
                                // Cache-Control/Pragma headers absent from the original request.
                                const response = await window.fetch(`https://public-api.margonem.${suffix}/account/charlist?hs3=${encodeURIComponent(token)}`, {credentials:'include',signal:abort.signal});
                                if (!response.ok) {
                                    // The game's own list may have arrived while the API request was pending.
                                    const fallback = nativeCharacters();
                                    if (fallback.length) return fallback;
                                    const error = Error(response.status === 404
                                        ? `Gift ${GIFT_VERSION}: API listy postaci zwraca HTTP 404. Otwórz standardowy wybór postaci w grze i ponów wczytywanie.`
                                        : `Gift ${GIFT_VERSION}: nie udało się pobrać postaci (HTTP ${response.status}).`);
                                    if (response.status === 404) error.retryable = false;
                                    throw error;
                                }
                                const data = await response.json(); checkAccount(); return data;
                            } catch (error) {
                                checkAccount();
                                if (!signal.aborted && error.retryable !== false) {
                                    const fallback = nativeCharacters();
                                    if (fallback.length) return fallback;
                                }
                                if (abort.signal.aborted && !signal.aborted) throw Error('Przekroczono czas pobierania postaci.');
                                throw error;
                            } finally { clearTimeout(timer); signal.removeEventListener('abort', cancel); }
                        }
                    });
                    checkAccount();
                    chars = next; store.set('chars', chars);
                    // A temporarily missing character must not erase a saved checkbox or main character.
                    selected = new Set(store.get('selection', [...selected]));
                    renderList(); status('Lista postaci wczytana. Zaznacz postacie i naciśnij Start.');
                } catch (error) {
                    if (!controller.signal.aborted) status(`${error.message}${chars.length ? ' Wyświetlam ostatnią poprawną listę; zaznaczenia zostały zachowane.' : ' Spróbuj ponownie przyciskiem „Wczytaj postacie”.'}`);
                } finally { loading = false; characterRequest = null; render(); }
            })();
            characterRequest.promise = promise;
            return promise;
        }
        find('.reload').onclick = () => { void loadCharacters(); };
        async function begin(automatic = false) {
            if (!batch || api.isBusy() || batch.busy || active() || loading) return;
            const selectedChars = chars.filter(char => eligible(char) && selected.has(key(char)));
            if (!selectedChars.length) {
                if (!automatic) status('Zaznacz przynajmniej jedną postać od 25 poziomu.');
                return;
            }
            const config = settings(), reward = api.calendarReward();
            if (automatic && (!config.autoStart || !reward || store.get('autoEvent', '') === reward.key)) return;
            const home = config.homeKey ? chars.find(char => key(char) === config.homeKey) : null;
            if (config.homeKey && !home) { status('Wczytaj postacie i wybierz ponownie główną postać.'); return; }
            // Mark before starting; reloads, a manual Stop and returning to an unselected main
            // character must not start another run for the same calendar reward.
            if (reward) store.set('autoEvent', reward.key);
            identity.bind();
            await batch.start(selectedChars, {home, source:automatic ? 'auto' : 'manual', calendarEvent:reward?.key ?? null});
            render();
        }
        find('.start').onclick = () => { void begin().catch(error => status(error.message)); render(); };
        find('.stop').onclick = () => {
            if (batch) batch.stop();
            else { const run = store.get('run', null); if (run) store.set('run', {...run, running:false, message:'Zatrzymano kolejkę.'}); }
            render();
        };
        async function initialize() {
            if (!account) throw Error('Brak identyfikatora konta. Zaloguj się ponownie do gry.');
            tabId = identity.id;
            batch = new BatchRunner({ store, tabId, notify:text => {
                if (!active()) identity.release();
                status(text);
            }, adapter:{
                context, isReady:characterReady, isBusy:() => api.isBusy(), collect:options => api.collectBatch(options),
                canSwitch:() => !(window.Engine?.lock || window.g?.lock)?.check?.('battle') && window.navigator.onLine !== false,
                async switchCharacter(char, signal, {retry = false} = {}) {
                    if (signal.aborted) throw Error('Przerwano kolejkę.');
                    const lock = window.Engine?.lock || window.g?.lock;
                    if (lock?.check?.('battle') || (!retry && lock?.check?.('logoff'))) throw Error('Poczekaj na koniec walki lub wylogowania.');
                    const current = context();
                    if (retry && current.id === char.id && current.world === char.world && !characterReady()) {
                        window.location.reload(); return;
                    }
                    if (typeof window.Engine?.changePlayer?.changePlayerRequest === 'function') window.Engine.changePlayer.changePlayerRequest(char.id);
                    else if (!window.Engine) {
                        window._g('logoff&a=start');
                        document.cookie = `mchar_id=${char.id};path=/;domain=.margonem.${suffix};SameSite=Lax${window.location.protocol === 'https:' ? ';Secure' : ''}`;
                        await new Promise(resolve => setTimeout(resolve, 500));
                        if (!signal.aborted) window.location.replace(`https://${char.world}.margonem.${suffix}/`);
                    } else {
                        const error = Error('Nie znaleziono mechanizmu zmiany postaci.'); error.retryable = false; throw error;
                    }
                }
            }});
            render();
        }
        void initialize().catch(error => { initError = error.message; render(); });
        window.addEventListener('resize', position);
        window.addEventListener('pagehide', () => { characterRequest?.controller.abort(); batch?.release(); batch?.controller?.abort(); host.remove(); }, {once:true});
        renderList(); render();
        return {active, tick({ready = true} = {}) {
            render();
            const run = store.get('run', null);
            if (!batch || batch.busy || api.isBusy()) return;
            if (!run?.running) {
                if (ready && settings().autoStart === true) void begin(true).catch(error => status(error.message));
                return;
            }
            if (run.tabId !== tabId) return;
            const current = context(), target = run.phase === 'return' ? run.home : run.queue[run.index];
            if (current.account !== account) { batch.stop('Zmieniono konto. Odśwież grę.'); return; }
            if (run.date !== warsawDate()) { batch.stop('Zmienił się dzień. Uruchom nową kolejkę.'); return; }
            if (ready && ((!target && run.index >= run.queue.length) || (target && ((run.phase !== 'return' && !eligible(target)) || (target.id === current.id && target.world === current.world))))) void batch.drive();
            else if (run.phase === 'switch' || run.phase === 'return') void batch.retryNavigation();
            else if (ready) batch.stop('Zmieniono postać poza kolejką. Uruchom kolejkę ponownie.');
        }};
    }
    function mount() {
        const style = document.createElement('style');
        style.textContent = '#standalone-free-gift{position:fixed;right:24px;top:240px;z-index:99999;background:#171719ed;border:1px solid #668298;border-radius:4px;overflow:hidden;box-shadow:0 6px 22px #0009}#standalone-free-gift header{padding:3px;background:#25272a;user-select:none}#standalone-free-gift button{display:block;background:#38566c;color:#eee;border:1px solid #6d879a;border-radius:3px;cursor:pointer;padding:3px 7px;margin:0;font:18px/1.4 Arial}#standalone-free-gift button:disabled{opacity:.55;filter:none;pointer-events:none}';
        panel = document.createElement('section'); panel.id = 'standalone-free-gift';
        panel.innerHTML = '<header><button type="button" data-check disabled title="Gift" aria-label="Gift"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" style="display:block;pointer-events:none;flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13M12 8H7.5A2.5 2.5 0 1 1 10 5.5L12 8Zm0 0h4.5A2.5 2.5 0 1 0 14 5.5L12 8Z"/></svg></button></header>';
        style.textContent += `
            :root #standalone-free-gift[data-reward="true"]{width:${Math.round(tileHeight * 1.5)}px;height:${Math.round(tileHeight * 1.5)}px;background:rgba(23,27,32,.82)!important;box-shadow:0 4px 16px #0006}
            :root #standalone-free-gift[data-reward="true"] header{height:100%;background:transparent!important}
            :root #standalone-free-gift[data-reward="true"] button{background:transparent!important;color:#12c9bd!important;border:0;box-shadow:none}
            :root #standalone-free-gift[data-reward="true"] button:hover:not(:disabled){background:#ffffff0d!important}
            :root #standalone-free-gift[data-reward="true"] button svg{width:24px;height:24px;transform-origin:center;animation:gogatki-gift-pulse 1.4s ease-in-out infinite}
            @keyframes gogatki-gift-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.14)}}
            @media(prefers-reduced-motion:reduce){:root #standalone-free-gift[data-reward="true"] button svg{animation:none}}
        `;
        document.head.append(style); document.body.append(panel);
        const button = panel.querySelector('[data-check]');
        const rewards = new Set();
        let busy = false, claiming = false, displayState = '';
        const claimHost = document.createElement('div');
        claimHost.id = 'gogatki-gift-claim'; claimHost.hidden = true;
        claimHost.style.cssText = 'all:initial;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:242px;max-width:calc(100vw - 24px);z-index:2147483600;display:block';
        const claimRoot = unsafeWindow.GogatkiWindows.createSurface(claimHost);
        claimRoot.innerHTML = `<style>
            :host([hidden]){display:none!important}*{box-sizing:border-box;text-shadow:none;-webkit-text-stroke:0}
            section{width:100%;background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif;box-shadow:0 4px 16px #0006}
            header{display:flex;align-items:center;justify-content:center;gap:7px;height:30px;background:#252b31;color:#12c9bd;cursor:grab;touch-action:none;user-select:none}header:active{cursor:grabbing}header:focus-visible{outline:2px solid #12c9bd;outline-offset:-2px}
            h2{margin:0;font:600 12px Arial,sans-serif}.icon svg{display:block;width:18px;height:18px}
            main{padding:10px;display:grid;gap:9px}p{margin:0;text-align:center}button{width:100%;min-height:28px;padding:5px 10px;border:1px solid #6d879a;border-radius:3px;background:#38566c;color:#c7d0d9;font:12px Arial,sans-serif;cursor:pointer}
            button:hover:not(:disabled){border-color:#12c9bd}button:focus-visible{outline:2px solid #12c9bd;outline-offset:2px}button:disabled{opacity:.55;cursor:default}
            .error{color:#e8b7a9;font-size:11px;overflow-wrap:anywhere}[hidden]{display:none!important}
        </style><section role="dialog" aria-modal="false" aria-labelledby="gift-claim-title"><header><span class="icon">${button.querySelector('svg').outerHTML}</span><h2 id="gift-claim-title">Gift</h2></header><main><p data-hint aria-live="polite">Darmowa nagroda czeka na odbiór.</p><button type="button" data-claim>Odbierz</button><p class="error" data-error role="alert" hidden></p></main></section>`;
        const claimButton = claimRoot.querySelector('[data-claim]'), claimHint = claimRoot.querySelector('[data-hint]'), claimError = claimRoot.querySelector('[data-error]');
        document.body.append(claimHost);
        const claimPositionKey = 'gogatki:gift:claim-position:v1';
        const claimHeader = claimRoot.querySelector('header');
        claimHeader.tabIndex = 0;
        claimHeader.title = 'Przeciągnij, aby przesunąć. Strzałki przesuwają o 10 px.';
        claimHeader.setAttribute('aria-label', 'Przesuń okno odbioru Gift');
        let claimPosition = null, claimDrag = null;
        try {
            const saved = GM_getValue(claimPositionKey, null);
            if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) claimPosition = {x:saved.x, y:saved.y};
        } catch {}
        function placeClaim() {
            if (claimHost.hidden || !claimHost.isConnected) return;
            const rect = claimHost.getBoundingClientRect();
            const preferred = claimPosition || {x:(window.innerWidth - rect.width) / 2, y:(window.innerHeight - rect.height) / 2};
            const x = Math.max(0, Math.min(preferred.x, window.innerWidth - rect.width));
            const y = Math.max(0, Math.min(preferred.y, window.innerHeight - rect.height));
            Object.assign(claimHost.style, {left:x+'px', top:y+'px', transform:'none'});
        }
        function saveClaimPosition() {
            const rect = claimHost.getBoundingClientRect();
            claimPosition = {x:rect.left, y:rect.top};
            try { GM_setValue(claimPositionKey, claimPosition); } catch {}
        }
        claimHeader.addEventListener('pointerdown', event => {
            if (event.button !== 0 || claimDrag) return;
            const rect = claimHost.getBoundingClientRect();
            claimDrag = {id:event.pointerId, startX:event.clientX, startY:event.clientY, x:rect.left, y:rect.top, previous:claimPosition, moved:false};
            claimHeader.setPointerCapture(event.pointerId);
            event.preventDefault(); event.stopPropagation();
        });
        claimHeader.addEventListener('pointermove', event => {
            if (!claimDrag || claimDrag.id !== event.pointerId) return;
            const dx = event.clientX - claimDrag.startX, dy = event.clientY - claimDrag.startY;
            if (!claimDrag.moved && Math.hypot(dx,dy) < 4) return;
            claimDrag.moved = true;
            claimPosition = {x:claimDrag.x + dx, y:claimDrag.y + dy};
            placeClaim(); event.preventDefault();
        });
        function finishClaimDrag(event) {
            if (!claimDrag || claimDrag.id !== event.pointerId) return;
            const drag = claimDrag; claimDrag = null;
            if (event.type === 'pointercancel') { claimPosition = drag.previous; placeClaim(); }
            else if (drag.moved && !claimHost.hidden) saveClaimPosition();
            if (claimHeader.hasPointerCapture(event.pointerId)) claimHeader.releasePointerCapture(event.pointerId);
        }
        for (const type of ['pointerup','pointercancel','lostpointercapture']) claimHeader.addEventListener(type, finishClaimDrag);
        claimHeader.addEventListener('keydown', event => {
            const delta = {ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[event.key];
            if (!delta) return;
            event.preventDefault(); event.stopPropagation();
            const rect = claimHost.getBoundingClientRect();
            claimPosition = {x:rect.left + delta[0], y:rect.top + delta[1]};
            placeClaim(); saveClaimPosition();
        });
        const claimSizeObserver = new ResizeObserver(placeClaim);
        claimSizeObserver.observe(claimHost);
        window.addEventListener('resize', placeClaim);
        function claimBlocked() {
            if (heroId() !== character) return 'character';
            const lock = window.Engine?.lock || window.g?.lock;
            if (lock?.check?.('logoff')) return 'logoff';
            if (lock?.check?.('battle')) return 'battle';
            return '';
        }
        async function claimRewards() {
            if (busy || claiming || queue?.active() || !rewards.size || claimBlocked()) { updateButton(); return; }
            claiming = true; claimError.hidden = true; claimError.textContent = ''; updateButton();
            try { await api.acceptAll(); }
            finally { claiming = false; updateButton(); }
        }
        claimButton.onclick = () => { void claimRewards(); };
        window.addEventListener('pagehide', () => { refreshClaimView = () => {}; claimDrag = null; claimSizeObserver.disconnect(); window.removeEventListener('resize', placeClaim); claimHost.remove(); }, {once:true});
        const pendingNotices = new Set();
        let noticeTimer = null;
        function notifyAvailable() {
            if (busy || !pendingNotices.size) return;
            const kinds = [...pendingNotices].filter(kind => rewards.has(kind));
            pendingNotices.clear();
            if (!kinds.length) return;
            const source = kinds.length > 1 ? 'Aktualności i kalendarza' : kinds[0] === 'news' ? 'Aktualności' : 'kalendarza';
            const text = 'Gift: Odbierz darmowe nagrody z ' + source + '. Kliknij prezent.';
            // Margonem's message() displays the game's yellow notification.
            if (typeof window.message === 'function') {
                try { window.message(text); return; }
                catch (error) { console.warn('[Gift] Powiadomienie gry:', error); }
            }
            // Older clients without message() still get a local yellow notification.
            let notice = document.getElementById('gogatki-gift-notice');
            if (!notice) {
                notice = document.createElement('div'); notice.id = 'gogatki-gift-notice';
                notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
                notice.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:2147483646;max-width:calc(100vw - 24px);box-sizing:border-box;padding:9px 13px;border:1px solid #b69a43;border-radius:4px;background:#29251a;color:#ffdc75;font:12px/1.4 Arial;text-align:center;text-shadow:none;-webkit-text-stroke:0;-webkit-text-fill-color:#ffdc75;pointer-events:none;box-shadow:0 4px 18px #0007';
                for (const [property, value] of Object.entries({color:'#ffdc75',background:'#29251a',opacity:'1',filter:'none','text-shadow':'none','font-family':'Arial,sans-serif','-webkit-text-stroke':'0','-webkit-text-fill-color':'#ffdc75'})) {
                    notice.style.setProperty(property, value, 'important');
                }
                document.body.append(notice);
            }
            notice.textContent = text;
            clearTimeout(noticeTimer);
            noticeTimer = setTimeout(() => { notice.remove(); noticeTimer = null; }, 6000);
        }
        window.addEventListener('pagehide', () => { clearTimeout(noticeTimer); document.getElementById('gogatki-gift-notice')?.remove(); }, {once:true});
        function updateButton() {
            const queueActive = !!queue?.active();
            const blocked = claimBlocked(), next = [rewards.size,busy,claiming,blocked,queueActive].join(':');
            if (next === displayState) return;
            displayState = next;
            const available = rewards.size > 0 && blocked !== 'character' && blocked !== 'logoff';
            if (panel.dataset.reward !== String(available)) panel.dataset.reward = String(available);
            button.title = (available ? 'Gift — odbierz nagrody' : 'Gift') + ' · PPM: wybór postaci i kolejka';
            button.setAttribute('aria-label', button.title);
            button.disabled = busy || claiming || queueActive || !available || !!blocked;
            button.setAttribute('aria-busy', String(busy || claiming));
            claimHost.hidden = !available || queueActive;
            claimButton.disabled = button.disabled;
            claimButton.textContent = claiming ? 'Odbieranie…' : 'Odbierz';
            claimButton.setAttribute('aria-busy', String(busy || claiming));
            claimHint.textContent = blocked === 'battle' ? 'Odbiór będzie możliwy po walce.' : 'Darmowa nagroda czeka na odbiór.';
            placeClaim();
        }
        refreshClaimView = updateButton;
        view = {
            status(text) { console.warn('[Gift]', text); claimError.textContent = text; claimError.hidden = false; },
            busy(value) { busy = value; updateButton(); notifyAvailable(); },
            remove(kind) { rewards.delete(kind); pendingNotices.delete(kind); updateButton(); },
            offer(kind) {
                if (!rewards.has(kind)) pendingNotices.add(kind);
                rewards.add(kind); updateButton(); notifyAvailable();
            }
        };
        api = controller(game, view);
        resetCharacterView = () => {
            rewards.clear(); pendingNotices.clear(); claimError.hidden = true;
            api = controller(game, view); updateButton();
        };
        queue = mountQueue(panel);
        button.onclick = () => { void claimRewards(); };
        updateButton();
    }
    // Install before the initial notices response, then wait for the game and DOM.
    const timer = setInterval(() => {
        installHook(window.Engine?.communication, 'parseJSON');
        installHook(window, 'parseInput');
        refreshClaimView();
        if (!document.body || typeof window._g !== 'function') return;
        if (!panel) { if (!heroId()) return; character = heroId(); mount(); }
        // allInit and g.init distinguish a loaded character from the game still starting.
        const ready = !!heroId() && (window.Engine ? window.Engine.allInit !== false :
            (window.g?.init == null || window.g.init > 4));
        const lock = window.Engine?.lock || window.g?.lock;
        if (!ready || lock?.check?.('battle') || lock?.check?.('logoff')) {
            readySince = null; queue?.tick({ready:false}); return;
        }
        if (heroId() !== character && !pending && !api.isBusy()) {
            character = heroId(); checked = false; readySince = null; resetCharacterView();
        }
        if (!checked) {
            readySince ??= Date.now();
            if (Date.now() - readySince < 300) return;
            checked = true;
            void api.check();
        } else if (heroId() === character) {
            queue?.tick();
            if (!queue?.active()) api.pollRewards();
        }
    }, 100);
    window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
})();

}});








    const positionKey = 'gogatki:gift:standalone:position:v1';
    let startupTimer = null, tileObserver = null, tileCleanup = () => {};
    const deadline = Date.now() + 180000;
    function floatingTile(tile) {
        let saved = null;
        try { saved = GM_getValue(positionKey, null); } catch {}
        let x = Number.isFinite(saved?.x) ? saved.x : null;
        let y = Number.isFinite(saved?.y) ? saved.y : 240;
        let drag = null, suppressClickUntil = 0;
        const docked = () => tile.hasAttribute('data-gogatki-docked');
        function position() {
            if (docked()) return;
            const rect = tile.getBoundingClientRect();
            x = Math.max(0, Math.min(x ?? page.innerWidth - rect.width - 24, Math.max(0, page.innerWidth - rect.width)));
            y = Math.max(0, Math.min(y, Math.max(0, page.innerHeight - rect.height)));
            Object.assign(tile.style, {left:x+'px', top:y+'px', right:'auto'});
        }
        function save() { try { GM_setValue(positionKey, {x,y}); } catch {} }
        function down(event) {
            if (event.button !== 0 || docked()) return;
            position();
            drag = {id:event.pointerId, startX:event.clientX, startY:event.clientY, x,y, moved:false};
            tile.setPointerCapture(event.pointerId);
        }
        function move(event) {
            if (!drag || drag.id !== event.pointerId) return;
            const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
            if (!drag.moved && Math.hypot(dx,dy) < 4) return;
            drag.moved = true; event.preventDefault();
            x = drag.x + dx; y = drag.y + dy; position();
        }
        function up(event) {
            if (!drag || drag.id !== event.pointerId) return;
            if (drag.moved) { suppressClickUntil = Date.now() + 400; save(); }
            drag = null;
            if (tile.hasPointerCapture(event.pointerId)) tile.releasePointerCapture(event.pointerId);
        }
        function click(event) {
            if (Date.now() < suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
        }
        function resized() { position(); if (!docked()) save(); }
        tile.style.touchAction = 'none';
        tile.querySelector('header').style.cursor = 'grab';
        tile.title = 'Przeciągnij, aby przesunąć. PPM: opcje Gift.';
        tile.addEventListener('pointerdown', down);
        tile.addEventListener('pointermove', move);
        tile.addEventListener('pointerup', up);
        tile.addEventListener('pointercancel', up);
        tile.addEventListener('lostpointercapture', up);
        tile.addEventListener('click', click, true);
        page.addEventListener('resize', resized);
        const sizeObserver = new MutationObserver(position);
        sizeObserver.observe(tile, {attributes:true, attributeFilter:['data-reward','data-gogatki-docked']});
        position();
        tileCleanup = () => {
            sizeObserver.disconnect(); page.removeEventListener('resize', resized);
            tile.removeEventListener('pointerdown', down); tile.removeEventListener('pointermove', move);
            tile.removeEventListener('pointerup', up); tile.removeEventListener('pointercancel', up);
            tile.removeEventListener('lostpointercapture', up); tile.removeEventListener('click', click, true);
        };
    }
    function finishStartup() {
        if (startupTimer !== null) page.clearInterval(startupTimer);
        startupTimer = null;
    }
    function launch() {
        if (page.__standaloneFreeGift) { finishStartup(); return true; }
        if (!page.document.body || !page.document.head || typeof page._g !== 'function' || !(page.Engine?.hero?.d?.id || page.hero?.id && page.g)) return false;
        finishStartup();
        try {
            definition.start();
            const attach = () => {
                const tile = page.document.getElementById('standalone-free-gift');
                if (!tile) return;
                tileObserver?.disconnect(); tileObserver = null; floatingTile(tile);
            };
            tileObserver = new MutationObserver(attach);
            tileObserver.observe(page.document.body, {childList:true, subtree:true});
            attach();
        } catch (error) { console.error('[Gift] Nie udało się uruchomić dodatku:', error); }
        return true;
    }
    if (!launch()) startupTimer = page.setInterval(() => {
        if (launch()) return;
        if (Date.now() >= deadline) { finishStartup(); console.warn('[Gift] Nie wykryto gotowej gry. Odśwież stronę po zalogowaniu.'); }
    }, 250);
    page.addEventListener('pagehide', () => { finishStartup(); tileObserver?.disconnect(); tileCleanup(); }, {once:true});
})();
