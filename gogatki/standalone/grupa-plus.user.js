// ==UserScript==
// @name         Grupa+ — samodzielny (SI/NI)
// @namespace    gogatki.local.grupa-plus.standalone
// @version      1.0.2
// @description  Automatyczne zaproszenia dla przyjaciół, klanowiczów i sojuszników. Szybkie serie, ponawianie co 3 sekundy, tylko bez grupy lub jako dowódca.
// @author       Gogatki; zapraszanie na podstawie Szybkiej grupy Gargonem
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
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
// @exclude      *://dev-commons.margonem.pl/*
// @exclude      *://dev-commons.margonem.com/*
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @noframes
// @downloadURL  https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/grupa-plus.user.js
// @updateURL    https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/grupa-plus.user.js
// ==/UserScript==

(() => {
    'use strict';
    const page = unsafeWindow;
    if (page.top !== page.self || page[Symbol.for('gogatki.grupa-plus.instance')]) return;
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(page.location.hostname.toLowerCase());
    if (!world || ['www','forum','commons','new','dev-commons'].includes(world[1])) return;
    let definition;
    const GogatkiRuntime = Object.freeze({register(value) {
        if (definition || value?.id !== 'grupa-plus' || typeof value.start !== 'function') throw Error('Nieprawidłowy moduł Grupa+.');
        definition = value;
    }});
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

// Grupa+ 1.0.2 — QuickGroup-style invitation batches, retried every three seconds.
GogatkiRuntime.register({
  id: 'grupa-plus', name: 'Grupa+',
  description: 'Automatyczne zapraszanie przyjaciół, klanowiczów i sojuszników do grupy.',
  start() {
    'use strict';
    const window = unsafeWindow;
    const document = window.document;
// Group invitations use the public party request and the current visible-player list.
function groupFlag(value) { return value === true || value === 1 || value === '1'; }
function groupEntries(value) {
  if (!value || typeof value !== 'object') return null;
  if (typeof value.entries === 'function' && typeof value.size === 'number') return [...value.entries()];
  return Object.entries(value);
}
function groupMembers(value) {
  const entries = groupEntries(value);
  if (!entries) return null;
  const members = [];
  for (const [id, member] of entries) {
    if (!member || typeof member !== 'object') return null;
    const memberId = String(member.id ?? id);
    if (!/^\d+$/.test(memberId)) return null;
    members.push({ id: memberId, leader: [member.leader, member.commander, member.r].some(groupFlag) });
  }
  return members;
}
function groupPacketMembers(value) {
  if (value == null || value === false || value === 0) return [];
  if (typeof value !== 'object') return null;
  if (Object.hasOwn(value, 'members')) return groupMembers(value.members ?? {});
  return groupMembers(value);
}
function createGroupController({ snapshot, send, report, now = Date.now }) {
  const retryMs = 3000;
  let context = '', sending = false;
  const attempts = new Map();
  function blocked(game) {
    if (!game.ready) return 'Oczekiwanie na dane gry…';
    if (!game.active) return 'Automatyczne zapraszanie wyłączone.';
    if (game.members === null) return 'Oczekiwanie na dane grupy…';
    if (game.members.length && !game.members.some(member => member.id === game.hero && member.leader)) return 'Zapraszanie działa tylko bez grupy lub jako dowódca.';
    if (game.members.length >= 10) return 'Grupa jest pełna.';
    if (game.inBattle) return 'Oczekiwanie na zakończenie walki.';
    return '';
  }
  function eligible(player, game) {
    const id = String(player.id), party = player.party;
    const options = { 2: game.friends, 4: game.clan, 5: game.allies };
    return /^\d+$/.test(id) && Number(id) > 0 && id !== game.hero && options[Number(player.relation)] === true &&
      !groupFlag(player.del) && !groupFlag(player.stasis) && !groupFlag(player.fighting) &&
      (party == null || party === false || party === 0 || party === '0' || party === '') &&
      !game.members.some(member => member.id === id) && (!attempts.has(id) || now() - attempts.get(id) >= retryMs);
  }
  function tick() {
    if (sending) return;
    const game = snapshot();
    if (!game.ready) { report('Oczekiwanie na dane gry…'); return; }
    if (context !== game.character) {
      context = game.character; attempts.clear();
    }
    const visible = new Set(game.players.map(player => String(player.id)));
    for (const [id, at] of attempts) if (now() - at >= retryMs && !visible.has(id)) attempts.delete(id);
    const reason = blocked(game);
    if (reason) { report(reason); return; }
    const candidates = game.players.filter(player => eligible(player, game));
    // New players first, then the oldest invitation: nobody is starved by retries.
    candidates.sort((a, b) => (attempts.get(String(a.id)) ?? -Infinity) - (attempts.get(String(b.id)) ?? -Infinity));
    if (!candidates.length) { report('Oczekiwanie na przyjaciół, klanowiczów lub sojuszników.'); return; }
    // Like Gargonem QuickGroup: send the entire eligible batch without per-player delays.
    const character = game.character;
    sending = true;
    try {
      for (const candidate of candidates) {
        const fresh = snapshot();
        if (fresh.character !== character) break;
        const reason = blocked(fresh);
        if (reason) { report(reason); break; }
        const player = fresh.players.find(player => String(player.id) === String(candidate.id));
        if (!player || !eligible(player, fresh)) continue;
        const id = String(player.id);
        // Claim before sending so callbacks cannot duplicate an invitation.
        attempts.set(id, now());
        try { send(id, player); }
        catch (error) { report('Nie udało się wysłać zaproszenia: ' + (error.message || error)); break; }
      }
    } finally { sending = false; }
  }
  return { tick };
}

const marker = Symbol.for('gogatki.grupa-plus.instance');
if (window[marker]) return;
const key = 'grupa-plus:global:v1';
const defaults = { active: true, friends: true, clan: true, allies: true, collapsed: false, right: 18, top: 200 };
const state = { ...defaults };
let saved;
try { saved = GM_getValue(key, {}); } catch {}
for (const name of Object.keys(defaults)) {
  if (typeof saved?.[name] === typeof defaults[name] && (typeof saved[name] !== 'number' || Number.isFinite(saved[name]))) state[name] = saved[name];
}
let host, root, stopped = false, interval;
let partyCache, partyCharacter, parserOwner, parserName, parserWrapper;
const removers = [];
const engine = () => window.Engine?.hero?.d ? window.Engine : null;
const hero = () => engine()?.hero.d || window.hero;
const characterKey = () => location.hostname + ':' + hero()?.id;
function syncPartyCharacter() {
  const character = characterKey();
  if (partyCharacter !== character) { partyCharacter = character; partyCache = undefined; }
  return character;
}
const save = () => { try { GM_setValue(key, { ...state }); } catch {} };
function listen(owner, event, callback, options) {
  owner.addEventListener(event, callback, options);
  removers.push(() => owner.removeEventListener(event, callback, options));
}
function report(text) {
  const node = root?.querySelector('.status');
  if (node && node.textContent !== text) node.textContent = text;
}
function captureParty(packet) {
  if (packet && typeof packet === 'object' && Object.hasOwn(packet, 'party')) {
    partyCache = { character: syncPartyCharacter(), members: groupPacketMembers(packet.party) };
  }
}
function hookPartyUpdates() {
  const current = engine(), owner = current?.communication || window, name = current ? 'parseJSON' : 'parseInput';
  if (owner === parserOwner && name === parserName && owner[name] === parserWrapper) return;
  if (typeof owner[name] !== 'function') return;
  const original = owner[name];
  function wrapped(...args) {
    // Copy before the parser can consume or mutate the packet, publish after it succeeds.
    const hasParty = !stopped && args[0] && Object.hasOwn(args[0], 'party');
    const members = hasParty ? groupPacketMembers(args[0].party) : null;
    const result = Reflect.apply(original, this, args);
    if (hasParty && !stopped) partyCache = { character: syncPartyCharacter(), members };
    return result;
  }
  owner[name] = wrapped;
  parserOwner = owner; parserName = name; parserWrapper = wrapped;
  removers.push(() => { if (owner[name] === wrapped) owner[name] = original; });
}
function snapshot() {
  syncPartyCharacter();
  const current = engine(), own = hero();
  const others = current ? current.others?.check?.() : window.g?.other;
  const ready = !!own?.id && others != null && typeof window._g === 'function';
  let members = null;
  if (ready) {
    if (current) {
      if (!current.party) members = [];
      else if (typeof current.party.getMembers === 'function') {
        // NI keeps the party manager alive after leaving; no members means solo.
        const data = current.party.getMembers();
        members = data == null ? [] : groupMembers(data);
      }
    }
    else members = window.g.party == null ? [] : groupMembers(window.g.party.members || window.g.party);
    if (partyCache?.character === characterKey()) members = partyCache.members;
  }
  const entries = groupEntries(others) || [];
  return {
    ready, members, hero: String(own?.id), character: location.hostname + ':' + own?.id,
    map: String((current?.map?.d || window.map)?.id ?? ''),
    players: entries.map(([id, other]) => { const player = current ? other?.d : other; return player && { ...player, id: player.id ?? id }; }).filter(Boolean),
    inBattle: !!(current?.lock || window.g?.lock)?.check?.('battle'),
    active: state.active && !stopped, friends: state.friends, clan: state.clan, allies: state.allies
  };
}
const controller = createGroupController({ snapshot, report, send(id, player) {
  const character = String(hero()?.id);
  window._g('party&a=inv&id=' + encodeURIComponent(id), packet => {
    if (stopped || character !== String(hero()?.id) || !state.active) return;
    captureParty(packet);
    if (packet?.e === 'error' || packet?.error || packet?.warning || packet?.alert) {
      const detail = packet.error || packet.warning || packet.alert || 'Gra odrzuciła zaproszenie.';
      report(typeof detail === 'string' ? detail : 'Gra odrzuciła zaproszenie.');
    }
  });
  report('Wysłano zaproszenie: ' + (player.nick || id));
} });
function position() {
  if (!host || state.collapsed || window.__gogatkiTileDock?.isDocked(host)) return;
  const box = host.getBoundingClientRect();
  state.right = Math.max(0, Math.min(state.right, Math.max(0, window.innerWidth - box.width)));
  state.top = Math.max(0, Math.min(state.top, Math.max(0, window.innerHeight - Math.min(box.height, window.innerHeight))));
  host.style.right = state.right + 'px'; host.style.top = state.top + 'px';
}
function render() {
  host.dataset.compact = String(state.collapsed); host.dataset.active = String(state.active);
  root.querySelector('.panel').classList.toggle('collapsed', state.collapsed);
  const control = root.querySelector('.gear');
  control.classList.toggle('active', state.active);
  control.setAttribute('aria-expanded', String(!state.collapsed));
  for (const input of root.querySelectorAll('input[data-key]')) input.checked = state[input.dataset.key];
  position();
}
function toggleActive() { state.active = !state.active; render(); save(); poll(); }
function createPanel() {
  host = document.createElement('div'); host.id = 'gogatki-grupa-plus';
  host.style.cssText = 'all:initial;display:block;position:fixed;z-index:2147483000';
  root = unsafeWindow.GogatkiWindows.createSurface(host);
  const svg = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6M18 14v6m-3-3h6"/></svg>';
  root.innerHTML = `<style>
    :host{all:initial;color-scheme:dark}*{box-sizing:border-box;text-shadow:none}[hidden]{display:none!important}
    .panel{width:242px;max-width:100vw;background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif}
    header{display:flex;align-items:center;justify-content:space-between;height:28px;background:#252b31;cursor:move;touch-action:none;user-select:none}
    strong{padding-left:8px;color:#12c9bd;flex:1}.gear,.close{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;padding:3px;background:#252b31;color:#74838d;cursor:pointer}.close{font:20px Arial,sans-serif}.gear.active{color:#12c9bd}.gear svg{pointer-events:none}
    main{display:grid;gap:8px;padding:8px;max-height:calc(100vh - 32px);overflow:auto}label{display:flex;align-items:center;gap:7px}.options{display:grid;gap:7px;border-top:1px solid #668298;padding-top:8px}
    p{margin:0}.description,.status{font-size:11px;color:#b1c0cb;overflow-wrap:anywhere}input[type=checkbox]{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;border:1px solid #668298;border-radius:3px;margin:0;padding:0;background:#171b20}
    input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
    :host([data-compact="true"]){display:none!important}
  </style><section class="panel" aria-label="Grupa+"><header><strong>Grupa+</strong><button class="gear" type="button" title="LPM: zwiń do docka · PPM: włącz/wyłącz" aria-label="Zwiń Grupa+ do docka">${svg}</button><button type="button" class="close" aria-label="Zamknij" title="Zwiń do docka">×</button></header><main>
    <label><input type="checkbox" data-key="active">Włączony</label>
    <p class="description">Zaprasza widoczne osoby, gdy jesteś dowódcą lub nie masz grupy.</p>
    <div class="options"><label><input type="checkbox" data-key="friends">Przyjaciele</label><label><input type="checkbox" data-key="clan">Klanowicze</label><label><input type="checkbox" data-key="allies">Sojusznicy klanu</label></div>
    <p class="status" role="status"></p></main></section>`;
  document.body.append(host);
  for (const input of root.querySelectorAll('input[data-key]')) listen(input, 'change', () => {
    state[input.dataset.key] = input.checked; render(); save(); poll();
  });
  const control = root.querySelector('.gear'), header = root.querySelector('header');
  listen(control, 'click', () => { state.collapsed = !state.collapsed; render(); save(); });
  listen(root.querySelector('.close'), 'click', () => { state.collapsed = true; render(); save(); });
  listen(control, 'contextmenu', event => { event.preventDefault(); event.stopPropagation(); toggleActive(); });
  listen(host, 'gogatki:toggle-active', toggleActive);
  let drag;
  listen(header, 'pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button,input,[role=button]')) return;
    drag = { x: event.clientX, y: event.clientY, right: state.right, top: state.top };
    header.setPointerCapture(event.pointerId); event.preventDefault();
  });
  listen(header, 'pointermove', event => {
    if (!drag) return;
    state.right = drag.right + drag.x - event.clientX; state.top = drag.top + event.clientY - drag.y; position();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(header, event, () => { if (drag) { drag = null; save(); } });
  listen(window, 'resize', () => { position(); save(); }); render();
}
function poll() {
  if (stopped) return;
  try {
    hookPartyUpdates();
    if (!host && document.body && hero()?.id) createPanel();
    if (host) controller.tick();
  } catch (error) { report('Oczekiwanie na dane gry…'); console.error('[Grupa+]', error); }
}
function cleanup() {
  if (stopped) return;
  stopped = true; clearInterval(interval);
  for (const remove of removers.reverse()) remove();
  host?.remove(); delete window[marker];
}
window[marker] = { cleanup };
listen(window, 'pagehide', cleanup, { once: true });
interval = setInterval(poll, 750); poll();

  }
});

// Standalone UI only. Invitation logic and settings come from the bundled module above.
const doc = page.document;
const positionKey = 'grupa-plus:standalone:position:v1';
let startup = null, observer, launcher, stopped = false;
const removers = [];
function listen(owner, event, callback, options) {
    owner.addEventListener(event, callback, options);
    removers.push(() => owner.removeEventListener(event, callback, options));
}
function attachLauncher() {
    if (stopped || launcher) return;
    const host = doc.getElementById('gogatki-grupa-plus');
    if (!host) return;
    const root = page.GogatkiWindows.root(host), control = root?.querySelector('.gear');
    if (!control) return;
    control.title = 'LPM: zwiń do ikony · PPM: włącz/wyłącz';
    control.setAttribute('aria-label', 'Zwiń Grupa+ do ikony');
    const close = root.querySelector('.close');
    if (close) close.title = 'Zwiń do ikony';
    page.clearInterval(startup); startup = null;
    let saved = {}, settings = {};
    try { saved = GM_getValue(positionKey, {}); settings = GM_getValue('grupa-plus:global:v1', {}); } catch {}
    let right = Number.isFinite(saved?.right) ? saved.right : Number.isFinite(settings?.right) ? settings.right : 18;
    let top = Number.isFinite(saved?.top) ? saved.top : Number.isFinite(settings?.top) ? settings.top : 200;
    let drag, suppressClick = false;
    launcher = doc.createElement('div'); launcher.id = 'grupa-plus-launcher';
    launcher.style.cssText = 'all:initial;position:fixed;display:block;width:28px;height:28px;z-index:2147483001;touch-action:none';
    const surface = launcher.attachShadow({mode:'open'});
    surface.innerHTML = `<style>
      :host{all:initial}button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:28px;height:28px;margin:0;padding:4px;background:#252b31;color:#12c9bd;border:1px solid #668298;border-radius:4px;cursor:pointer;touch-action:none}
      button[data-active="false"]{color:#74838d}button:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}svg{display:block;width:18px;height:18px;pointer-events:none}
    </style><button type="button" aria-label="Otwórz Grupa+"></button>`;
    const button = surface.querySelector('button');
    button.append(control.querySelector('svg').cloneNode(true)); doc.body.append(launcher);
    function position() {
        right = Math.max(0, Math.min(right, Math.max(0, page.innerWidth - 28)));
        top = Math.max(0, Math.min(top, Math.max(0, page.innerHeight - 28)));
        launcher.style.right = right + 'px'; launcher.style.top = top + 'px';
    }
    function save() { try { GM_setValue(positionKey, {right, top}); } catch {} }
    function sync() {
        const collapsed = host.dataset.compact === 'true';
        launcher.style.display = collapsed && !page.__gogatkiTileDock?.isDocked(host) ? 'block' : 'none';
        button.dataset.active = host.dataset.active;
        button.title = 'Grupa+ — ' + (host.dataset.active === 'true' ? 'włączony' : 'wyłączony') + ' · LPM: ustawienia · PPM: włącz/wyłącz · przeciągnij, aby przesunąć';
        button.setAttribute('aria-label', button.title); position();
    }
    observer = new page.MutationObserver(sync);
    observer.observe(host, {attributes:true, attributeFilter:['data-compact','data-active','data-gogatki-docked']});
    listen(button, 'click', event => {
        if (suppressClick && event.detail !== 0) { suppressClick = false; event.preventDefault(); return; }
        if (host.dataset.compact === 'true') control.click();
    });
    listen(button, 'contextmenu', event => {
        event.preventDefault(); event.stopPropagation();
        host.dispatchEvent(new page.CustomEvent('gogatki:toggle-active'));
    });
    listen(button, 'pointerdown', event => {
        if (event.button !== 0) return;
        suppressClick = false;
        drag = {id:event.pointerId, x:event.clientX, y:event.clientY, right, top, moved:false};
        button.setPointerCapture(event.pointerId);
    });
    listen(button, 'pointermove', event => {
        if (!drag || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true; event.preventDefault(); right = drag.right - dx; top = drag.top + dy; position();
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) listen(button, name, event => {
        if (!drag || drag.id !== event.pointerId) return;
        if (drag.moved) { suppressClick = true; save(); }
        drag = null;
        if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    });
    listen(page, 'resize', () => {position(); save();}); sync();
}
function cleanup() {
    if (stopped) return;
    stopped = true; page.clearInterval(startup); observer?.disconnect();
    for (const remove of removers.reverse()) remove();
    launcher?.remove();
}
listen(page, 'pagehide', cleanup, {once:true});
definition.start();
attachLauncher();
if (!launcher) startup = page.setInterval(attachLauncher, 250);

})();
