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

// Otchłań+ 1.1.10 — moduł Gogatków na podstawie Gargonem.
GogatkiRuntime.register({id:'otchlan-plus',name:'Otchłań+',description:'Kolejka, akceptacja walk i zestawy w otchłani.',start() {
function startAutoAbyss(options) {
    'use strict';
    options=options || {};
    const w=unsafeWindow,doc=w.document;
    const title=options.title || 'Auto Otchłań',version='1.1.10';
    if(w.top!==w.self) return;
    if(w.__gogatkiAutoAbyss) {
        if(options.panel && typeof w.__gogatkiAutoAbyss.destroy==='function') w.__gogatkiAutoAbyss.destroy();
        else return;
    }
    const world=/^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(w.location.hostname.toLowerCase());
    if(!world || ['www','forum','commons','new','dev-commons'].includes(world[1])) return;
    // Extracted from Gargonem's autoAbyss and matchmaking helpers.
// Original source: KoniecDniaDziecka/test/margonem-sources/gargonem.original.js
// Gargonem SHA-256: 1fa3e175c079698bc29ed0a5df223fd5b07297a58b95974e2b83bddf10ac5859
// Independent adapter; no React, Gargonem runtime, purchases or remote code loading.
const PHASE = Object.freeze({NONE:0, SEARCHING:1, FOUND:2, PREPARATION:3, ACCEPTED:4, BATTLING:5});
const PROFESSIONS = Object.freeze({w:'Wojownik',p:'Paladyn',b:'Tancerz ostrzy',m:'Mag',t:'Tropiciel',h:'Łowca'});
function chooseBuild(prof, mappings, builds) {
    const selected=mappings[prof];
    if(selected==null || selected==='' || String(selected)==='-1')return {build:null};
    const build=builds[String(selected)];
    return build ? {build} : {error:'Wybrany zestaw jest niedostępny. Otwórz zestawy postaci w grze.'};
}
function validAbyssStage(stage) {
    return !!stage && ['id','points_cur','points_max'].every(key=>stage[key]!=null && stage[key]!=='' && Number.isFinite(Number(stage[key]))) &&
        Number.isInteger(Number(stage.id)) && Number(stage.id)>=0 && Number(stage.id)<=3 && Number(stage.points_cur)>=0 && Number(stage.points_max)>0;
}
function abyssProfileStages(value) {
    if(!value || typeof value!=='object')return null;
    const stages=Object.values(value).filter(validAbyssStage).sort((a,b)=>Number(a.id)-Number(b.id));
    return stages.length===4 && stages.every((stage,index)=>Number(stage.id)===index)?stages.map(stage=>({...stage})):null;
}
function abyssProfileRewardsCollected(stages) {
    return Array.isArray(stages) && stages.length===4 && stages.every((stage,index)=>validAbyssStage(stage) && Number(stage.id)===index && Number(stage.points_cur)>=Number(stage.points_max) &&
        ['rewards_last','rewards_cur','rewards_max'].every(key=>stage[key]!=null && stage[key]!=='' && Number.isInteger(Number(stage[key]))) &&
        Number(stage.rewards_max)>0 && Number(stage.rewards_cur)>=Number(stage.rewards_max) && Number(stage.rewards_last)>=Number(stage.rewards_max));
}
function abyssPendingRewards(state) {
    const stages=state.dailyStages;
    if(!Array.isArray(stages)||stages.length!==4||!stages.every(stage=>
        ['rewards_last','rewards_cur'].every(key=>stage[key]!=null && stage[key]!=='' && Number.isInteger(Number(stage[key])) && Number(stage[key])>=0) &&
        Number(stage.rewards_cur)>=Number(stage.rewards_last)))return null;
    return stages.some(stage=>Number(stage.rewards_cur)>Number(stage.rewards_last));
}
function createState() {
    return {profile:null,phase:null,revision:0,confirmation:null,preparation:null,builds:{},current:null,battle:{active:false,ended:false,auto:false},summary:null,dailyStages:null,progressAt:null,abyssBattle:false,rewardCheckPending:false,dailyLimit:false,battleSerial:0,rewardSerial:0,rewardSignature:null};
}
function consume(state, packet, profile, heroId) {
    if (!packet || typeof packet !== 'object' || !profile) return;
    if (state.profile !== profile) { const revision=state.revision+1; Object.assign(state,createState(),{profile,revision}); }
    const previousPhase=state.phase;
    if(Array.isArray(packet.msg)&&packet.msg.some(text=>String(text).includes('Możesz zapisać się od ')))state.dailyLimit=true;
    const before = JSON.stringify([state.phase,state.preparation?.opponent_prof,state.preparation?.opponent_id,state.confirmation?.opponent_id,state.confirmation?.accept]);
    if (packet.builds) {
        const data = packet.builds;
        if (data.action === 'INIT') state.builds = {};
        for (const build of Array.isArray(data.list)?data.list:[]) if (build && build.id!=null && Number.isInteger(Number(build.id)) && Number(build.id)>=0) {
            state.builds[String(build.id)] = {...state.builds[String(build.id)],...build,id:Number(build.id)};
        }
        if (data.currentId != null && Number.isInteger(Number(data.currentId))) state.current = Number(data.currentId);
    }
    if (Number.isInteger(Number(packet.matchmaking_state)) && packet.matchmaking_state != null && Number(packet.matchmaking_state)>=0 && Number(packet.matchmaking_state)<=5) {
        state.phase = Number(packet.matchmaking_state);
        if (state.phase !== PHASE.FOUND) state.confirmation=null;
        if (![PHASE.PREPARATION,PHASE.ACCEPTED].includes(state.phase)) state.preparation=null;
    }
    if (packet.matchmaking_confirmation && state.phase === PHASE.FOUND) state.confirmation={...packet.matchmaking_confirmation};
    if (packet.matchmaking_preparation && [PHASE.PREPARATION,PHASE.ACCEPTED].includes(state.phase)) state.preparation={...packet.matchmaking_preparation};
    if (packet.f) {
        const f=packet.f;
        if (f.init && f.init!=='0') {
            if (!state.battle.active || state.battle.ended) state.battleSerial++;
            state.battle={active:true,ended:false,auto:false};state.rewardCheckPending=false;
            state.abyssBattle=state.phase===PHASE.BATTLING || [PHASE.PREPARATION,PHASE.ACCEPTED,PHASE.BATTLING].includes(previousPhase);
        }
        const self=f.w?.[String(heroId)] ?? Object.values(f.w || {}).find(w=>String(w.id)===String(heroId));
        if (self?.fast != null) state.battle.auto=Number(self.fast)===1;
        if (Number(f.auto)===1) state.battle.auto=true;
        if (f.endBattle && f.endBattle!=='0') state.battle.ended=true;
        if (f.close && f.close!=='0'){if(state.abyssBattle){state.rewardCheckPending=true;state.dailyStages=null;}state.battle={active:false,ended:false,auto:false};state.abyssBattle=false;}
    }
    const stages=abyssProfileStages(packet.match_profile?.daily_stages);
    let daily=packet.match_summary?.daily_stage || packet.match_main?.daily_stage || packet.match_profile?.daily_stage;
    if(stages){state.dailyStages=stages;daily=stages.find(stage=>Number(stage.points_cur)<Number(stage.points_max)) || stages[3];}
    else if(validAbyssStage(daily))state.dailyStages=null;
    if (validAbyssStage(daily)) {
        state.summary={...daily};state.progressAt=Date.now();
        const signature=JSON.stringify([state.battleSerial,state.summary.id,state.summary.points_cur,state.summary.points_max,state.summary.rewards_last,state.summary.rewards_cur]);
        if(signature!==state.rewardSignature){state.rewardSignature=signature;state.rewardSerial++;}
    }
    const after=JSON.stringify([state.phase,state.preparation?.opponent_prof,state.preparation?.opponent_id,state.confirmation?.opponent_id,state.confirmation?.accept]);
    if (before!==after) state.revision++;
}
function confirmAbyssMainState(state,response) {
    // Gargonem starts at State.None; an idle main response can omit matchmaking_state.
    // Only an explicit, successful main request may resolve our initially unknown state.
    if(state.phase!==null || !response?.match_main || typeof response.match_main!=='object' || Array.isArray(response.match_main) || response.e==='error' || response.error)return;
    state.phase=PHASE.NONE;state.revision++;
}
function createController(state, api) {
    let busy=false,stopped=false,withdraw=false,syncedProfile=null,collected=null;
    const cooldown=new Map();
    const settings=()=>api.settings();
    const stamp=()=>({revision:state.revision,profile:state.profile});
    const valid=(token,enabled=true)=>!stopped && api.ready() && state.profile===token.profile && state.revision===token.revision && settings().enabled===enabled;
    async function action(command,text,token,enabled=true,guard=()=>true) {
        if ((cooldown.get(command) ?? -Infinity)+2000>api.now()) return false;
        await api.delay(450+Math.random()*300);
        if (!valid(token,enabled) || !guard()) return false;
        if(!['match&a=collect','match&a=main','match&a=signout'].includes(command) && api.allowQueueActions?.()===false)return false;
        cooldown.set(command,api.now()); api.status(text);
        await api.request(command);
        return true;
    }
    const rewardKey=()=>state.profile+':'+state.rewardSerial;
    const canCollect=()=>[PHASE.NONE,PHASE.SEARCHING].includes(state.phase) && !state.battle.active && (api.canCollect?.() ?? true);
    async function autoCollect(token) {
        const key=rewardKey(),battle=state.battleSerial,enabled=settings().enabled,previousSummary=state.summary?{...state.summary}:null,pendingRewards=abyssPendingRewards(state);
        let attempted=false;
        try {
            if(await action('match&a=collect','Odbieranie nagród z otchłani…',token,enabled,()=>{
                if(!settings().autoCollect||!canCollect()||abyssPendingRewards(state)===false)return false;
                attempted=true;return true;
            })) {
                collected=state.battleSerial===battle?rewardKey():key;
                api.onRewardsCollected?.({profile:token.profile,summary:state.summary,previousSummary});
                api.status(pendingRewards===true?'Nagrody z otchłani odebrane.':'Sprawdzono odbiór nagród z otchłani.');
            }
        } catch(error) {
            if(attempted && state.profile===token.profile)collected=key;
            if(valid(token,enabled))api.status('Nie udało się odebrać nagród: '+error.message+' Możesz ponowić ręcznie.');
        }
    }
    async function tick() {
        if (busy || stopped || !api.ready() || !state.profile) return;
        const token=stamp();
        busy=true;
        try {
            if (!settings().enabled && withdraw && state.phase===PHASE.SEARCHING) {
                await action('match&a=signout','Wypisywanie z kolejki…',token,false); return;
            }
            if(settings().autoCollect && canCollect() && abyssPendingRewards(state)!==false && collected!==rewardKey()) {
                await autoCollect(token); return;
            }
            if (state.phase===null && (settings().enabled || settings().autoCollect)) {
                if (syncedProfile===state.profile) { api.status('Otwórz otchłań w grze, aby odczytać jej stan.'); return; }
                if (await action('match&a=main','Odczyt stanu otchłani…',token,settings().enabled)) syncedProfile=token.profile;
                return;
            }
            if (!settings().enabled) return;
            withdraw=false;
            if(api.allowQueueActions?.()===false)return;
            if (state.phase===PHASE.NONE) {
                if (!state.battle.active) await action('match&a=signin','Zapisywanie do kolejki…',token);
                else if (state.battle.ended) await action('fight&a=nextmatch','Przechodzenie do kolejnej walki…',token);
            } else if (state.phase===PHASE.FOUND && state.confirmation?.accept!=null && Number(state.confirmation.accept)===0) {
                await action('match&a=accept_opp&ans=1','Akceptowanie przeciwnika…',token,true,()=>state.confirmation?.accept!=null&&Number(state.confirmation.accept)===0);
            } else if (state.phase===PHASE.PREPARATION) {
                const prof=state.preparation?.opponent_prof;
                if (!Object.hasOwn(PROFESSIONS,prof)) { api.status('Oczekiwanie na profesję przeciwnika…'); return; }
                const selection=chooseBuild(prof,api.mappings(),state.builds);
                if (selection.error) { api.pause(selection.error); return; }
                const build=selection.build;
                if (build && String(build.id)!==String(state.current)) {
                    const skillshop=api.skillsOpen()?'&skillshop=1':'';
                    if (!await action('builds&action=updateCurrent&id='+build.id+skillshop,'Zmiana zestawu na '+(build.name||build.id)+'…',token)) return;
                    for(let i=0;i<50 && valid(token) && String(state.current)!==String(build.id);i++) await api.delay(100);
                    if (!valid(token)) return;
                    if (String(state.current)!==String(build.id)) { api.pause('Gra nie potwierdziła zmiany zestawu. Sprawdź zestaw i włącz ponownie.'); return; }
                }
                if(valid(token)) await action('match&a=prepared','Potwierdzanie przygotowania…',token);
            } else if (state.phase===PHASE.BATTLING && settings().autoF && state.battle.active && !state.battle.auto && !state.battle.ended) {
                await action('fight&a=f&enabled=1','Włączanie Auto F…',token,true,()=>settings().autoF&&state.battle.active&&!state.battle.auto&&!state.battle.ended);
            }
        } catch(error) { if (valid(token)) api.pause('Automat zatrzymany: '+error.message); }
        finally { busy=false; }
    }
    return {tick,disable(){withdraw=true;state.revision++;void tick();},changed(){syncedProfile=null;state.revision++;},collectChanged(){collected=null;syncedProfile=null;state.revision++;},rewardsCollected(previousSummary){collected=rewardKey();api.onRewardsCollected?.({profile:state.profile,summary:state.summary,previousSummary});},destroy(){stopped=true;state.revision++;},isBusy:()=>busy};
}


    // Same login bridge and per-character metadata strategy as Zestaw pod przeciwnika.
// Live packets keep the extra equipment/skill fields required for automatic inference.
function createAbyssBuildSource({w,state,read,write,getProfile}) {
    let profile=null,engine=null,owner=null,nativeList=false,importedLive=false,nativeCurrent=false,bridgeVersion=-1,signature='',staged=null;
    const entries=list=>Array.isArray(list)?list.filter(b=>b&&b.id!=null&&/^\d+$/.test(String(b.id))&&Number.isSafeInteger(Number(b.id))):[];
    const ownKey=()=>profile&&'gogatki:auto-otchlan:build-list:v1:'+profile;
    const metadata=()=>Object.values(state.builds).map(b=>({id:Number(b.id),name:String(b.name??'')})).sort((a,b)=>a.id-b.id);
    function store(){if(!profile)return;const list=metadata(),next=JSON.stringify(list);if(next===signature)return;signature=next;try{write(ownKey(),{list})}catch{}}
    function apply(data){consume(state,{builds:data},profile,w.Engine?.hero?.d?.id||w.hero?.id)}
    function restore(){
        if(!profile||nativeList||importedLive)return;
        let saved=read(ownKey(),null);const own=Array.isArray(saved?.list);
        if(!own)saved=read('gogatki:proximity:build-list:v1:'+profile,null);
        if(!Array.isArray(saved?.list))return;
        apply({action:'INIT',list:entries(saved.list).map(b=>({id:Number(b.id),name:String(b.name??'')}))});
        signature=own?JSON.stringify(metadata()):'';
        // Never restore a cached active-build ID or cached inference metadata.
    }
    function sync(){
        const next=getProfile(),communication=w.Engine?.communication||w;
        if(profile===next&&engine===w.Engine&&owner===communication)return;
        const previous=profile;
        if(previous===next&&previous!==null)Object.assign(state,createState(),{profile:next,revision:state.revision+1});
        profile=next;engine=w.Engine;owner=communication;
        state.builds={};state.current=null;nativeList=false;importedLive=false;nativeCurrent=false;bridgeVersion=-1;signature='';
        if(previous!==null||staged?.engine!==engine||staged?.owner!==owner)staged=null;
        restore();
    }
    function observe(data){
        sync();if(!data||typeof data!=='object')return;
        if(!profile){staged={data:JSON.parse(JSON.stringify(data)),engine,owner};return}
        if(Array.isArray(data.list))nativeList=true;
        if(data.currentId!=null)nativeCurrent=true;
        if(Array.isArray(data.list))store();
    }
    function refresh(force=false){
        sync();if(!profile)return;
        if(force)restore();
        if(staged&&staged.engine===engine&&staged.owner===owner){const data=staged.data;staged=null;apply(data);observe(data)}
        let early;try{early=w.__gogatkiEarlyBuilds?.peek?.()}catch{}
        if(early&&early.profile===profile&&early.engine===engine&&early.communication===(w.Engine?.communication||w)&&early.version!==bridgeVersion){
            bridgeVersion=early.version;
            if(early.received&&!nativeList){
                const data={action:early.complete?'INIT':'UPDATE_DATA',list:entries(Object.values(early.builds)).map(b=>({...b,id:Number(b.id)}))};
                if(!nativeCurrent&&early.current!=null)data.currentId=early.current;
                const confirmed=state.current;apply(data);if(nativeCurrent)state.current=confirmed;
                importedLive=true;store();
            } else if(!nativeList&&!nativeCurrent&&state.current==null&&early.received&&early.current!=null)state.current=early.current;
        }
        if(state.current==null&&w.Engine&&w.Engine.allInit!==false&&!w.Engine.lock?.check?.('logoff')){
            const index=w.document.querySelector('.builds-interface .build-index')?.textContent?.trim();
            if(index&&/^\d+$/.test(index)&&state.builds[index])state.current=Number(index);
        }
    }
    return {sync,observe,refresh};
}

    // Character normalization and account-scoped native cache adapted from Gift.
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

    function abyssDay(time=Date.now()) {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(time));
    return ['year','month','day'].map(type=>parts.find(p=>p.type===type).value).join('-');
}
function allAbyssStagesDone(stage) {
    return stage && Number(stage.id)===3 && Number.isFinite(Number(stage.points_cur)) && Number.isFinite(Number(stage.points_max)) && Number(stage.points_max)>0 && Number(stage.points_cur)>=Number(stage.points_max);
}
const abyssCharKey=char=>char.world+':'+char.id;
class AbyssCharacterQueue {
    constructor({store,adapter,tabId,pageId,now=Date.now}) {Object.assign(this,{store,adapter,tabId,pageId,now});this.busy=false;this.destroyed=false;}
    run(){return this.store.get('run',null)}
    active(){const run=this.run();return !!run?.running && run.tabId===this.tabId}
    save(run){run.updatedAt=this.now();this.store.set('run',run);this.adapter.notify?.(run.message)}
    lease(){const old=this.store.get('lease',null),run=this.run(),current=this.adapter.context(),target=run?.queue?.[run.index];
        if(old&&old.pageId!==this.pageId&&old.until>this.now()&&!(run?.phase==='switch'&&target&&abyssCharKey(current)===abyssCharKey(target)&&this.adapter.ready()))return false;
        if(old?.pageId===this.pageId&&old.until>this.now()+15000)return true;
        this.store.set('lease',{pageId:this.pageId,until:this.now()+30000});return true;}
    release(){if(this.store.get('lease',null)?.pageId===this.pageId)this.store.set('lease',null)}
    guard(run){const latest=this.run(),ctx=this.adapter.context();
        if(this.destroyed||!latest?.running||latest.id!==run.id||latest.tabId!==this.tabId)throw Error('Przerwano kolejkę.');
        if(this.store.get('lease',null)?.pageId!==this.pageId)throw Error('Kolejka jest już w innej karcie.');
        if(run.account!==ctx.account)throw Error('Zmieniono konto. Kolejka zatrzymana.');
        if(run.date!==abyssDay(this.now()))throw Error('Zmienił się dzień. Uruchom kolejkę ponownie.');
        if(this.adapter.conflicting?.())throw Error('Najpierw zatrzymaj kolejkę Gift.');
        return ctx;
    }
    start(characters){
        const ctx=this.adapter.context();if(!ctx.account||!this.adapter.ready())throw Error('Postać nie jest gotowa.');
        const previousRun=this.run();if(previousRun?.running)throw Error('Kolejka już działa.');if(this.adapter.conflicting?.())throw Error('Najpierw zatrzymaj kolejkę Gift.');
        const queue=characters.map(c=>({...c}));if(!queue.length||queue.some(c=>!Number.isSafeInteger(c.id)||c.id<=0||!/^[a-z0-9-]+$/.test(c.world)))throw Error('Wybierz postacie do kolejki.');
        const already=previousRun?.account===ctx.account&&previousRun?.date===abyssDay(this.now())?previousRun.completed||[]:[];
        this.adapter.bind?.();const run={id:this.pageId+':'+this.now(),account:ctx.account,date:abyssDay(this.now()),tabId:this.tabId,running:true,phase:'switch',queue,index:0,completed:[...new Set(already.filter(key=>queue.some(c=>abyssCharKey(c)===key)))],from:{id:ctx.id,world:ctx.world},attempts:0,nextAt:0,previous:this.adapter.preferences(),message:'Uruchamianie kolejki…'};
        this.save(run);this.adapter.hold();void this.tick();
    }
    stop(message='Kolejka zatrzymana.') {const run=this.run();if(run?.running&&run.tabId===this.tabId){this.save({...run,running:false,message});this.adapter.finish(run.previous);this.adapter.unbind?.()}this.release()}
    allowsCombat(){const run=this.run();if(!run?.running)return true;if(run.tabId!==this.tabId)return false;
        const target=run.queue[run.index],ctx=this.adapter.context();return run.phase==='work'&&!!target&&abyssCharKey(ctx)===abyssCharKey(target)&&!this.adapter.completed(ctx)&&!allAbyssStagesDone(this.adapter.summary())&&this.adapter.statusKnown?.()!==false&&this.adapter.combatAllowed?.()!==false&&this.adapter.needsRewardRefresh?.()!==true&&!this.adapter.endedBattle();}
    allowsCollection(){const run=this.run();if(!run?.running)return true;if(run.tabId!==this.tabId)return false;const target=run.queue[run.index];return run.phase==='work'&&!!target&&abyssCharKey(this.adapter.context())===abyssCharKey(target)&&!this.adapter.completed(this.adapter.context())&&this.adapter.statusKnown?.()!==false&&this.adapter.needsRewardRefresh?.()!==true;}
    async tick(){if(this.busy||this.destroyed)return;let run=this.run();if(!run?.running||run.tabId!==this.tabId)return;if(!this.lease())return;
        this.busy=true;
        try{
            // The hero ID can arrive before the character and interface finish loading.
            if(!this.adapter.ready())return;const ctx=this.guard(run);let target=run.queue[run.index];
            if(run.phase==='switch'){
                let skipped=false;
                while(target&&(this.adapter.completed(target)||run.completed.includes(abyssCharKey(target)))){
                    // A completed target already reached is now the origin of the next relog.
                    if(abyssCharKey(ctx)===abyssCharKey(target))run.from={id:ctx.id,world:ctx.world};
                    if(!run.completed.includes(abyssCharKey(target)))run.completed.push(abyssCharKey(target));
                    run.index++;target=run.queue[run.index];skipped=true;
                }
                if(skipped){run.attempts=0;run.nextAt=0;run.message='Pomijam postacie z odebranym kompletem nagród.';this.save(run);this.adapter.hold();}
            }
            if(!target){this.stop('Kolejka zakończona: '+run.completed.length+'/'+run.queue.length+' postaci.');return}
            if(run.phase==='switch'){
                if(abyssCharKey(ctx)===abyssCharKey(target)&&this.adapter.ready()){
                    run.phase=this.adapter.inspectStatus?'check':'work';run.checked=false;run.attempts=0;run.message='Postać '+(run.index+1)+'/'+run.queue.length+': '+target.nick+' ('+target.world+').';this.save(run);
                    if(run.phase==='work')this.adapter.activate();return;
                }
                if(ctx.id&&run.from&&abyssCharKey(ctx)!==abyssCharKey(run.from))throw Error('Zmieniono postać poza kolejką.');
                if(this.adapter.busy())return;
                if(this.adapter.navigationKnown?.()===false){
                    if(!run.navigationChecked){run.navigationChecked=true;this.save(run);await (this.adapter.inspectNavigation||this.adapter.inspectStatus)?.call(this.adapter);this.guard(run);}
                    if(this.adapter.navigationKnown?.()===false){run.message='Otwórz otchłań w grze, aby potwierdzić stan przed przelogowaniem.';this.save(run);}return;
                }
                if(this.adapter.searching()){this.adapter.withdraw();return;}
                if(this.now()<run.nextAt||!this.adapter.canSwitch())return;
                if(run.attempts>=3)throw Error('Nie udało się przelogować. Uruchom kolejkę ponownie.');
                run.attempts++;run.nextAt=this.now()+15000;run.message='Przelogowanie na '+target.nick+' ('+target.world+'), próba '+run.attempts+'/3…';this.save(run);this.guard(run);
                try{await this.adapter.switchCharacter(target,{retry:run.attempts>1,assert:()=>this.guard(run)})}catch(error){this.guard(run);run.message='Przelogowanie przerwane: '+error.message+' Ponowienie za 15 s.';this.save(run)}return;
            }
            if(!ctx.id)return;
            if(abyssCharKey(ctx)!==abyssCharKey(target))throw Error('Zmieniono postać poza kolejką.');
            if(!this.adapter.ready()||this.adapter.busy())return;
            if(this.adapter.needsRewardRefresh?.()){await this.adapter.inspectStatus();return;}
            if(this.adapter.endedBattle()&&this.adapter.abyssBattle?.()!==false){await this.adapter.closeEndedBattle();return;}
            if(run.phase==='check'||this.adapter.statusKnown?.()===false){
                if(run.phase!=='check'){run.phase='check';run.checked=false;this.adapter.hold();this.save(run);}
                if(!run.checked){run.message='Sprawdzam stan nagród: '+target.nick+'…';this.save(run);await this.adapter.inspectStatus?.();this.guard(run);run.checked=true;this.save(run);}
                if(this.adapter.statusKnown?.()===false&&!this.adapter.completed(ctx)){
                    run.message='Brak potwierdzonego postępu nagród. Nie rozpoczynam kolejnej walki.';this.save(run);return;
                }
                run.phase='work';run.message='Postać '+(run.index+1)+'/'+run.queue.length+': '+target.nick+' ('+target.world+').';this.save(run);
                this.adapter.activate({collectOnly:!!this.adapter.completed(ctx)});return;
            }
            this.adapter.activate({collectOnly:!!this.adapter.completed(ctx)});
            if(!this.adapter.completed(ctx))return;
            if(this.adapter.searching()){this.adapter.withdraw();return}
            if(!this.adapter.safeToLeave())return;
            this.guard(run);if(!run.completed.includes(abyssCharKey(target)))run.completed.push(abyssCharKey(target));run.index++;
            if(run.index>=run.queue.length){this.save(run);this.stop('Kolejka zakończona: '+run.completed.length+'/'+run.queue.length+' postaci.');return}
            run.phase='switch';run.navigationChecked=false;run.from={id:ctx.id,world:ctx.world};run.attempts=0;run.nextAt=0;run.message='Nagrody odebrane. Przechodzę do następnej postaci.';this.save(run);this.adapter.hold();
        }catch(error){const current=this.run();if(!this.destroyed&&current?.running&&current.id===run.id&&this.store.get('lease',null)?.pageId===this.pageId){try{this.adapter.reportError?.(error,run)}catch{}this.stop(error.message)}}finally{this.busy=false}
    }
    destroy(){this.destroyed=true;this.release()}
}


    function installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status,request,reportError,inspecting}) {
    const doc=w.document,cookie=name=>{try{const value=doc.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));return value?decodeURIComponent(value.slice(name.length+1)):''}catch{return ''}};
    const suffix=w.location.hostname.endsWith('.margonem.pl')?'pl':'com',account=cookie('user_id');
    const area=root.querySelector('[data-character-queue]');
    if(!/^[1-9]\d*$/.test(account)){area.textContent='Wybór postaci będzie dostępny po wczytaniu konta.';return null}
    const prefix='gogatki:abyss:queue:v1:'+suffix+':'+account+':',store={get:(key,fallback)=>read(prefix+key,fallback),set:(key,value)=>GM_setValue(prefix+key,value)};
    const uuid=()=>w.crypto.randomUUID?.()||Array.from(w.crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('-');
    const marker='\n__gogatki_abyss_queue__=',existing=/\n__gogatki_abyss_queue__=([a-zA-Z0-9-]+)(?=\n|$)/.exec(String(w.name)),tabId=existing?.[1]||uuid(),pageId=uuid();
    const bind=()=>{if(!String(w.name).includes(marker+tabId))w.name=String(w.name)+marker+tabId},unbind=()=>{w.name=String(w.name).replace(marker+tabId,'')};
    const context=()=>({id:Number(w.Engine?.hero?.d?.id||w.hero?.id),world:w.location.hostname.split('.')[0],account:cookie('user_id')});
    let closeKey='',closeAt=0,closeAttempts=0;
    let chars=store.get('chars',[]),settings=store.get('settings',{order:[],selected:[]}),loading=false,aborted=false,abort=null,renderKey='';
    if(!Array.isArray(chars))chars=[];if(!settings||!Array.isArray(settings.order)||!Array.isArray(settings.selected))settings={order:[],selected:[]};
    try{const native=gameCharacters(w.localStorage,account);if(!chars.length&&native.length)chars=native}catch{}
    const statusKnown=()=>validAbyssStage(state.summary)&&state.progressAt!=null&&abyssDay(state.progressAt)===abyssDay();
    const completed=ctx=>{
        const current=context();
        if(ctx.account!==undefined&&ctx.account!==account)return false;
        if(current.account===account&&abyssCharKey(ctx)===abyssCharKey(current)&&state.profile===w.location.hostname.toLowerCase()+':'+current.id&&statusKnown()&&abyssProfileRewardsCollected(state.dailyStages)){
            const done=store.get('complete',{}),key=abyssCharKey(ctx);
            if(done[key]?.date!==abyssDay()){done[key]={date:abyssDay(),summary:{...state.dailyStages[3]}};store.set('complete',done)}
            return true;
        }
        const proof=store.get('complete',{})[abyssCharKey(ctx)];return proof?.date===abyssDay()&&allAbyssStagesDone(proof.summary);
    };
    async function inspectStatus(){
        inspecting(true);
        try{
            await request('match&a=main');if(aborted)return;await request('match&a=profile');
            if(state.rewardCheckPending&&!state.dailyStages)throw Error('Gra nie potwierdziła postępu nagród po zamknięciu walki.');
            state.rewardCheckPending=false;
        }
        finally{inspecting(false)}
    }
    const lock=()=>w.Engine?.lock||w.g?.lock;
    const queue=new AbyssCharacterQueue({store,tabId,pageId,adapter:{context,ready,reportError:(error,run)=>reportError?.(error,'kolejka: '+run.phase),
        busy:()=>controller.isBusy(),statusKnown,navigationKnown:()=>state.phase!==null,
        async inspectNavigation(){inspecting(true);try{await request('match&a=main')}finally{inspecting(false)}},
        inspectStatus,needsRewardRefresh:()=>state.rewardCheckPending,canSwitch:()=>typeof w._g==='function'&&!!context().id&&!state.battle.active&&!lock()?.check?.('battle')&&w.navigator.onLine!==false,
        safeToLeave:()=>state.phase===PHASE.NONE&&!state.battle.active&&!lock()?.check?.('battle'),searching:()=>state.phase===PHASE.SEARCHING,
        summary:()=>state.summary,completed,abyssBattle:()=>state.abyssBattle,combatAllowed:()=>!state.dailyLimit,endedBattle:()=>state.battle.active&&state.battle.ended,
        async closeEndedBattle(){
            const key=state.profile+':'+state.battleSerial;
            if(closeKey!==key){closeKey=key;closeAt=0;closeAttempts=0;}
            if(Date.now()<closeAt+2000)return;
            if(closeAttempts>=3){status('Gra nie potwierdziła zamknięcia walki. Zamknij ją ręcznie, aby kontynuować kolejkę.');return;}
            closeAt=Date.now();closeAttempts++;inspecting(true);
            try{
                await request('fight&a=exit');
                // The native close packet must clear both the UI and the battle lock first.
                if(aborted||state.battle.active)return;
                await inspectStatus();
            }finally{inspecting(false)}
        },
        conflicting:()=>read('gogatki:gift:queue:v1:'+suffix+':'+account+':run',null)?.running===true,
        preferences:()=>({autoCollect:config.autoCollect}),
        activate({collectOnly=false}={}){
            const enabled=!collectOnly&&!state.dailyLimit,collectChanged=!config.autoCollect;
            if(config.enabled===enabled&&!collectChanged)return;
            config.enabled=enabled;config.autoCollect=true;controller.changed();
            if(collectChanged)controller.collectChanged();if(!enabled)controller.disable();save();
        },
        hold(){config.enabled=false;controller.disable();save()},
        withdraw(){config.enabled=false;controller.disable();save()},
        finish(previous){config.enabled=false;config.autoCollect=previous?.autoCollect===true;controller.disable();save()},bind,unbind,notify:text=>{renderKey='';status(text)},
        async switchCharacter(char,{retry,assert}){
            assert();const current=context();if(retry&&current.id===char.id&&current.world===char.world&&!ready()){w.location.reload();return}
            if(lock()?.check?.('battle')||(!retry&&lock()?.check?.('logoff')))throw Error('Poczekaj na koniec walki lub wylogowania.');
            if(typeof w.Engine?.changePlayer?.changePlayerRequest==='function')w.Engine.changePlayer.changePlayerRequest(char.id);
            else if(!w.Engine){w._g('logoff&a=start');doc.cookie='mchar_id='+char.id+';path=/;domain=.margonem.'+suffix+';SameSite=Lax'+(w.location.protocol==='https:'?';Secure':'');await new Promise(r=>w.setTimeout(r,500));assert();w.location.replace('https://'+char.world+'.margonem.'+suffix+'/')}
            else throw Error('Nie znaleziono mechanizmu zmiany postaci.');
        }
    }});
    area.innerHTML='<div class="actions"><button type="button" data-load-characters>Wczytaj postacie</button></div><div class="character-list" data-character-list></div><div class="actions"><button type="button" data-start-queue>Uruchom kolejkę</button><button type="button" data-stop-queue>Zatrzymaj</button></div><p class="hint" data-queue-progress>Wybierz postacie i ustaw kolejność strzałkami.</p>';
    function ordered(){const keys=[...new Set([...settings.order,...chars.map(abyssCharKey)])];return keys.map(key=>chars.find(c=>abyssCharKey(c)===key)).filter(Boolean)}
    function saveSettings(){store.set('settings',settings);renderKey='';render()}
    function render(){if(aborted)return;const run=queue.run(),running=!!run?.running,key=JSON.stringify([chars,settings,loading,running,run?.index,run?.phase,run?.message]);if(key===renderKey)return;renderKey=key;
        area.querySelector('[data-load-characters]').disabled=loading||running;area.querySelector('[data-start-queue]').disabled=loading||running||!settings.selected.length;area.querySelector('[data-stop-queue]').disabled=!queue.active();
        area.querySelector('[data-queue-progress]').textContent=run?.message||'Wybierz postacie i ustaw kolejność strzałkami.';
        const list=area.querySelector('[data-character-list]');list.replaceChildren();const entries=ordered();
        for(const [index,char]of entries.entries()){
            const key=abyssCharKey(char),row=doc.createElement('div');row.className='character-row';row.dataset.character=key;const label=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=settings.selected.includes(key);input.disabled=running;input.setAttribute('aria-label','Wybierz '+char.nick+' ('+char.world+')');
            input.onchange=()=>{settings.selected=input.checked?[...new Set([...settings.selected,key])]:settings.selected.filter(k=>k!==key);saveSettings()};const text=doc.createElement('span');text.textContent=(index+1)+'. '+char.nick+' ('+char.world+') · '+(Number.isFinite(Number(char.lvl))&&Number(char.lvl)>0?Number(char.lvl)+' lvl':'poziom ?');label.append(input,text);row.append(label);
            for(const [delta,glyph,title]of [[-1,'M6 14l6-6 6 6','Przesuń w górę'],[1,'M6 10l6 6 6-6','Przesuń w dół']]){const button=doc.createElement('button');button.type='button';button.title=title;button.setAttribute('aria-label',title+' — '+char.nick);button.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="'+glyph+'"/></svg>';button.disabled=running||index+delta<0||index+delta>=entries.length;button.onclick=()=>{const order=entries.map(abyssCharKey);[order[index],order[index+delta]]=[order[index+delta],order[index]];settings.order=order;saveSettings()};row.append(button)}list.append(row);
        }
    }
    area.querySelector('[data-load-characters]').onclick=async()=>{
        if(loading||queue.run()?.running)return;if(cookie('user_id')!==account){status('Zmieniono konto. Odśwież grę.');return}loading=true;abort=new AbortController();render();const originalAccount=account;
        try{
            const native=gameCharacters(w.localStorage,account);if(native.length){chars=native;store.set('chars',chars);renderKey='';render()}
            const token=cookie('hs3');if(!token&&!chars.length)throw Error('Otwórz wybór postaci w grze i ponów wczytywanie.');
            if(token){const timer=w.setTimeout(()=>abort.abort(),15000);try{
                const response=await w.fetch('https://public-api.margonem.'+suffix+'/account/charlist?hs3='+encodeURIComponent(token),{credentials:'include',signal:abort.signal});
                if(cookie('user_id')!==originalAccount)throw Error('Zmieniono konto.');if(!response.ok)throw Error('Nie udało się pobrać postaci (HTTP '+response.status+').');
                chars=normalizeChars(await response.json());store.set('chars',chars);
            }finally{w.clearTimeout(timer)}}
            settings.order=[...new Set([...settings.order,...chars.map(abyssCharKey)])].filter(key=>chars.some(c=>abyssCharKey(c)===key));settings.selected=settings.selected.filter(key=>chars.some(c=>abyssCharKey(c)===key));store.set('settings',settings);status('Lista postaci wczytana. Zaznacz postacie i ustaw kolejność.');
        }catch(error){if(!aborted)status((chars.length?'Zachowano poprzednią listę. ':'')+error.message)}finally{loading=false;abort=null;renderKey='';render()}
    };
    area.querySelector('[data-start-queue]').onclick=()=>{try{if(cookie('user_id')!==account)throw Error('Zmieniono konto. Odśwież grę.');queue.start(ordered().filter(c=>settings.selected.includes(abyssCharKey(c))));render()}catch(error){status(error.message)}};
    area.querySelector('[data-stop-queue]').onclick=()=>{queue.stop();render()};render();
    return {active:()=>queue.active(),allowsCombat:()=>queue.allowsCombat(),allowsCollection:()=>queue.allowsCollection(),stop:message=>queue.stop(message),
        tick(){void queue.tick();render()},
        recordCollection({profile,summary,previousSummary}){if(allAbyssStagesDone(previousSummary))summary=previousSummary;const ctx=context();if(ctx.account!==account)return;if(profile!==w.location.hostname.toLowerCase()+':'+ctx.id||!allAbyssStagesDone(summary))return;const done=store.get('complete',{});done[abyssCharKey(ctx)]={date:abyssDay(),summary:{...summary}};store.set('complete',done)},
        destroy(){aborted=true;abort?.abort();queue.destroy()}
    };
}


    const SETTINGS='gogatki:auto-otchlan:settings:v1';
    const defaults={enabled:false,autoF:false,autoCollect:false,collapsed:false,x:null,y:100};
    function read(key,fallback){try{return GM_getValue(key,fallback)}catch{return fallback}}
    const saved=read(SETTINGS,{});
    const config={...defaults,...saved};
    config.enabled=config.enabled===true;config.autoF=config.autoF===true;config.autoCollect=config.autoCollect===true;config.collapsed=config.collapsed===true;
    const state=createState(),restorers=[],pendingRequests=new Set(),mainReads=new Set();
    let stopped=false,host=null,root=null,controller=null,hookOwner=null,hookWrapper=null,hookKey='',parserDepth=0,parserFailed=false,packets=[];
    let characterQueue=null,sizeObserver=null,exitScope=null;
    const closeOwners=new WeakSet(),reportedErrors=new WeakSet();
    let profile=null,mappings={},buildSignature='',collecting=false,checkingRewards=false,loadTimer=null,loop=null;
    const hero=()=>w.Engine?.hero?.d || w.hero;
    const profileOf=()=>/^[1-9]\d*$/.test(String(hero()?.id??''))?w.location.hostname.toLowerCase()+':'+hero().id:null;
    const buildSource=createAbyssBuildSource({w,state,read,write:(key,value)=>GM_setValue(key,value),getProfile:profileOf});
    const ready=()=>!stopped && typeof w._g==='function' && !!profileOf() && !!hookWrapper &&
        (w.Engine?w.Engine.allInit!==false:w.g?.init==null||w.g.init>4) && !(w.Engine?.lock || w.g?.lock)?.check?.('logoff');
    function save(){try{GM_setValue(SETTINGS,{...config})}catch{say('Nie udało się zapisać ustawień.')}}
    function mappingKey(){return 'gogatki:auto-otchlan:builds:v1:'+profile}
    function updateProfile(){
        const next=profileOf();
        if(next===profile){buildSource.sync();return;}
        profile=next;const revision=state.revision+1;Object.assign(state,createState(),{profile,revision});
        const stored=profile?read(mappingKey(),{}):{};
        mappings=stored&&typeof stored==='object'&&!Array.isArray(stored)?{...stored}:{};
        buildSource.sync();buildSignature='';render();
    }
    function say(text){if(root)root.querySelector('[role=status]').textContent=text;else w.console?.debug('[Auto Otchłań]',text)}
    function reportError(error,stage){
        if(error&&typeof error==='object'){if(reportedErrors.has(error))return;reportedErrors.add(error);}
        w.console?.error?.('['+title+' '+version+'] '+stage,error);
    }
    function ownsClose(scope,owner){
        return scope && !stopped && scope.profile===profileOf() && scope.engine===w.Engine && scope.battle===owner && scope.serial===state.battleSerial && (scope.pending||scope.confirmed);
    }
    function releaseCloseScope(scope){
        queueMicrotask(()=>{if(exitScope===scope&&!scope.pending&&scope.handled)exitScope=null;});
    }
    function installNativeCloseAdapter(){
        const owner=w.Engine?.battle,original=owner?.close;
        if(!owner||typeof original!=='function'||closeOwners.has(owner))return;
        function compatibleClose(...args){
            const scope=exitScope,owned=ownsClose(scope,owner);
            // A server-confirmed exit is an automatic UI close, including through other addons' wrappers.
            if(owned&&scope.confirmed&&args[0]==null)args[0]={auto:true};
            const result=original.apply(this,args);
            if(owned&&scope.confirmed){scope.handled=true;releaseCloseScope(scope);}
            return result;
        }
        try{owner.close=compatibleClose;if(owner.close!==compatibleClose)return}catch{return}
        closeOwners.add(owner);restorers.push(()=>{if(owner.close===compatibleClose)owner.close=original});
    }
    function pause(text){if(characterQueue?.active())characterQueue.stop(text);config.enabled=false;controller?.disable();save();say(text);render()}
    function snapshot(packet){
        if(!packet||typeof packet!=='object')return null;
        try{return JSON.parse(JSON.stringify({builds:packet.builds,f:packet.f,matchmaking_state:packet.matchmaking_state,
            matchmaking_confirmation:packet.matchmaking_confirmation,matchmaking_preparation:packet.matchmaking_preparation,
            match_summary:packet.match_summary,match_main:packet.match_main,match_profile:packet.match_profile,msg:packet.msg,e:packet.e,error:packet.error}))}catch{return null}
    }
    function receive(packet){
        if(stopped||!packet)return;
        updateProfile();consume(state,packet,profile,hero()?.id);buildSource.observe(packet.builds);
        if(packet.f?.close&&packet.f.close!=='0'&&ownsClose(exitScope,w.Engine?.battle))exitScope.confirmed=true;
        if([...mainReads].some(scope=>scope.profile===profile&&scope.engine===w.Engine&&scope.owner===(w.Engine?.communication||w)))confirmAbyssMainState(state,packet);
        if(Array.isArray(packet.msg)&&packet.msg.some(text=>String(text).includes('Możesz zapisać się od '))){
            if(characterQueue?.active()){
                config.enabled=false;controller?.disable();save();say('Limit walk tej postaci. Kończę odbiór nagród przed przelogowaniem.');
            }else pause('Dzienny limit otchłani został osiągnięty.');
        }
        render();
    }
    function installHook(force=false){
        const owner=w.Engine?.communication || w,key=w.Engine?'parseJSON':'parseInput';
        if(typeof owner?.[key]!=='function'||owner===hookOwner&&key===hookKey&&(!force||owner[key]===hookWrapper))return;
        const original=owner[key],observedEngine=w.Engine;
        function wrapped(...args){
            if(!parserDepth)parserFailed=false;
            const packet=snapshot(args[0]);
            if(packet?.f?.close&&packet.f.close!=='0'&&w.Engine===observedEngine&&(w.Engine?.communication||w)===owner&&ownsClose(exitScope,w.Engine?.battle))exitScope.confirmed=true;
            packets.push(packet);parserDepth++;
            try{return original.apply(this,args)}catch(error){parserFailed=true;throw error}
            finally{parserDepth--;if(!parserDepth){const queued=packets;packets=[];if(!parserFailed&&!stopped&&w.Engine===observedEngine&&(w.Engine?.communication||w)===owner)for(const packet of queued)receive(packet)}}
        }
        try{owner[key]=wrapped;if(owner[key]!==wrapped)return}catch{return}
        hookOwner=owner;hookKey=key;hookWrapper=wrapped;
        restorers.push(()=>{if(owner[key]===wrapped)owner[key]=original});
    }
    function request(command){
        return new Promise((resolve,reject)=>{
            if(stopped||!profile){reject(Error('Postać nie jest gotowa.'));return}
            const requestedProfile=profile,requestedEngine=w.Engine,requestedOwner=w.Engine?.communication||w;let finished=false;
            const closeScope=command==='fight&a=exit'?{profile:requestedProfile,engine:requestedEngine,battle:requestedEngine?.battle,serial:state.battleSerial,pending:true,confirmed:false,handled:false}:null;
            if(closeScope){exitScope=closeScope;installNativeCloseAdapter();}
            const mainScope=command==='match&a=main'?{profile:requestedProfile,engine:requestedEngine,owner:requestedOwner}:null;if(mainScope)mainReads.add(mainScope);
            const finish=(error,response)=>{if(finished)return;finished=true;w.clearTimeout(timer);pendingRequests.delete(cancel);mainReads.delete(mainScope);if(closeScope){closeScope.pending=false;if(error&&!closeScope.confirmed&&exitScope===closeScope)exitScope=null;else releaseCloseScope(closeScope);}if(error&&!stopped)reportError(error,'żądanie '+command);
                if(error?.name==='TypeError'){
                    const step=command==='fight&a=exit'?'Zamykanie walki':command==='match&a=collect'?'Odbiór nagród':'Sprawdzanie stanu gry';
                    error=new Error(step+': '+error.message,{cause:error});
                }
                error?reject(error):resolve(response)};
            const cancel=()=>finish(Error('Zatrzymano dodatek.'));
            const timer=w.setTimeout(()=>finish(Error('Brak odpowiedzi serwera.')),10000);pendingRequests.add(cancel);
            try{w._g(command,response=>{
                if(!stopped)updateProfile();
                if(stopped||profileOf()!==requestedProfile||w.Engine!==requestedEngine||(w.Engine?.communication||w)!==requestedOwner){finish(Error('Zmieniono postać lub sesję gry.'));return}
                const collectProblem=command==='match&a=collect' && (!response || typeof response!=='object' ? 'Gra nie potwierdziła odbioru nagród.' : response.alert || response.warning);
                if(response?.e==='error'||response?.error||collectProblem){finish(Error(String(response?.error||collectProblem||response?.w||'Serwer odrzucił polecenie.')));return}
                receive(snapshot(response));finish(null,response);
            })}catch(error){finish(error)}
        });
    }
    controller=createController(state,{settings:()=>config,mappings:()=>mappings,ready:()=>ready()&&!checkingRewards,now:()=>Date.now(),
        allowQueueActions:()=>characterQueue?.allowsCombat()!==false,
        onRewardsCollected:proof=>characterQueue?.recordCollection(proof),
        canCollect:()=>characterQueue?.allowsCollection()!==false && !collecting && !(w.Engine?.lock || w.g?.lock)?.check?.('battle'),
        skillsOpen:()=>w.Engine?!!w.Engine.skills:doc.getElementById('skills')?.style.display==='block',
        delay:ms=>new Promise(resolve=>w.setTimeout(resolve,ms)),request,status:say,pause});
    const icon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="10"/><ellipse cx="12" cy="12" rx="4.5" ry="6.5"/><path d="M10 10c3-4 6 3 2 5M3 19l3-3m12-8 3-3"/></svg>';
    function place(){
        if(!host||host.hidden||w.__gogatkiTileDock?.isDocked(host))return;
        const r=host.getBoundingClientRect();
        if(!Number.isFinite(config.x))config.x=w.innerWidth-r.width-20;
        if(!Number.isFinite(config.y))config.y=100;
        host.style.left=Math.max(0,Math.min(config.x,w.innerWidth-r.width))+'px';
        host.style.top=Math.max(0,Math.min(config.y,w.innerHeight-r.height))+'px';
    }
    function collapse(){const r=host.getBoundingClientRect();config.collapsed=!config.collapsed;layout();config.x=r.right-host.getBoundingClientRect().width;place();save()}
    function layout(){if(!root)return;root.querySelector('section').classList.toggle('collapsed',config.collapsed);root.querySelector('main').hidden=config.collapsed;root.querySelector('.control').title=(config.collapsed?'Rozwiń ':'Zwiń ')+title;place()}
    function render(){
        if(!root)return;
        root.querySelector('[data-enabled]').checked=config.enabled;root.querySelector('[data-auto-f]').checked=config.autoF;root.querySelector('[data-auto-collect]').checked=config.autoCollect;
        root.querySelector('.control').style.opacity=config.enabled?'1':'.5';
        const phases=['Poza kolejką','Wyszukiwanie przeciwnika','Znaleziono przeciwnika','Przygotowanie','Gotowość potwierdzona','Walka'];
        root.querySelector('[data-phase]').textContent=phases[state.phase] || 'Oczekiwanie na dane otchłani';
        root.querySelector('[data-character]').textContent=hero()?.nick || (hero()?.id?'Postać #'+hero().id:'Oczekiwanie na postać');
        const daily=state.summary;root.querySelector('[data-progress]').textContent=daily?'Etap '+(Number(daily.id)+1)+'/4 · '+daily.points_cur+'/'+daily.points_max+' pkt':'';
        root.querySelector('[data-collect]').disabled=!ready()||collecting||controller?.isBusy()||state.battle.active||state.phase===PHASE.BATTLING;
        const signature=JSON.stringify([profile,mappings,state.builds]);if(signature===buildSignature)return;buildSignature=signature;
        for(const [prof,label]of Object.entries(PROFESSIONS)){
            const select=root.querySelector('[data-prof="'+prof+'"]');select.replaceChildren();
            select.add(new Option('Aktualny zestaw','-1'));
            for(const build of Object.values(state.builds).sort((a,b)=>a.id-b.id))select.add(new Option(build.name&&!/^\[SET\.\d+\]$/.test(build.name)?build.name:'Zestaw '+build.id,String(build.id)));
            const selected=String(mappings[prof]??'')||'-1';if(selected!=='-1'&&!state.builds[selected])select.add(new Option('Niedostępny zestaw '+selected,selected));select.value=selected;
        }
    }
    function mount(){
        host=doc.createElement('div');host.id='gogatki-auto-otchlan';host.dataset.gogatkiVersion=version;host.style.cssText='all:initial;position:fixed;z-index:2147483000;';root=unsafeWindow.GogatkiWindows.createSurface(host);
        root.innerHTML=`<style>
            :host{font:12px Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box;font:inherit;text-shadow:none;-webkit-text-stroke:0}[hidden]{display:none!important}
            section{width:min(242px,100vw);background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif}
            header{height:28px;display:flex;align-items:center;padding:0 6px;gap:6px;background:#252b31;cursor:grab;touch-action:none;user-select:none}strong{color:#12c9bd;font-weight:600;flex:1}
            button,select{color:#c7d0d9;background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;font:12px Arial,sans-serif;cursor:pointer}button:disabled{opacity:.5;cursor:default}
            button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}.control{display:flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;color:#12c9bd;background:none;border:0}
            main{padding:8px;max-height:calc(100vh - 30px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.switch{display:flex;align-items:center;gap:6px;margin:6px 0}
            input[type=checkbox]{appearance:none;display:inline-grid;place-content:center;width:14px;height:14px;margin:0;border:1px solid #668298;border-radius:3px;background:#171b20}input:checked:after{content:'';width:8px;height:5px;border-left:2px solid #12c9bd;border-bottom:2px solid #12c9bd;transform:rotate(-45deg) translateY(-1px)}
            .row{display:flex;align-items:center;gap:6px;margin:5px 0}.row span{flex:1}.row select{width:132px;max-width:65%;min-width:0}h3{margin:9px 0 5px;color:#12c9bd;font-weight:600}.hint,[data-character]{font-size:11px;color:#b1c0cb}.hint{margin:7px 0}.phase{margin-top:8px;color:#12c9bd}[role=status]{font-size:11px;margin-top:6px;overflow-wrap:anywhere}.actions{display:flex;gap:5px;margin-top:8px}.actions button{flex:1;min-width:0;background:#38566c;border-color:#6d879a}.character-list{max-height:210px;overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.character-row{display:flex;align-items:center;gap:3px;margin:5px 0}.character-row label{display:flex;align-items:center;gap:5px;flex:1;min-width:0}.character-row span{overflow-wrap:anywhere;font-size:11px}.character-row button{display:flex;padding:3px}.character-row input{flex-shrink:0}
            .collapsed{width:28px;height:28px}.collapsed header{height:26px;justify-content:center;padding:0}.collapsed header strong{display:none}.collapsed .control{width:26px;height:26px}
        </style><section class="panel"><header><strong data-title></strong><button class="control" type="button" aria-label="Zwiń lub rozwiń Auto Otchłań">${icon}</button></header><main><div data-character></div><label class="switch"><input type="checkbox" data-enabled>Włącz auto otchłań</label><label class="switch"><input type="checkbox" data-auto-f>Auto F</label><label class="switch"><input type="checkbox" data-auto-collect>Automatycznie odbieraj nagrody</label><h3>Zestawy pod profesje</h3><div data-builds></div><p class="hint">Domyślnie pozostaje aktualny zestaw.</p><div class="phase" data-phase></div><div data-progress></div><div class="actions"><button type="button" data-refresh>Odśwież zestawy</button><button type="button" data-collect>Odbierz skrzynki</button></div><details><summary>Postacie i kolejność</summary><div data-character-queue></div></details><div role="status">Gotowy. Włącz automat, aby zacząć.</div></main></section>`;
        root.querySelector('[data-title]').textContent=title;
        root.querySelector('.control').setAttribute('aria-label','Zwiń lub rozwiń '+title);
        for(const [prof,label]of Object.entries(PROFESSIONS)){const row=doc.createElement('label');row.className='row';const text=doc.createElement('span');text.textContent=label;const select=doc.createElement('select');select.dataset.prof=prof;select.setAttribute('aria-label','Zestaw — '+label);select.onchange=()=>{mappings[prof]=select.value;try{GM_setValue(mappingKey(),{...mappings})}catch{say('Nie udało się zapisać zestawu.')}controller.changed()};row.append(text,select);root.querySelector('[data-builds]').append(row)}
        root.querySelector('[data-enabled]').onchange=event=>{config.enabled=event.target.checked;if(!config.enabled&&characterQueue?.active())characterQueue.stop('Kolejka zatrzymana.');if(config.enabled)controller.changed();else controller.disable();save();say(config.enabled?'Automat włączony.':'Automat wyłączony.');render()};
        root.querySelector('[data-auto-f]').onchange=event=>{config.autoF=event.target.checked;controller.changed();save()};
        root.querySelector('[data-auto-collect]').onchange=event=>{config.autoCollect=event.target.checked;if(!config.autoCollect&&characterQueue?.active())characterQueue.stop('Wyłączono odbiór nagród. Kolejka zatrzymana.');config.autoCollect=event.target.checked;controller.collectChanged();save()};
        root.querySelector('[data-refresh]').onclick=()=>{installHook(true);buildSource.refresh(true);buildSignature='';render();say(Object.keys(state.builds).length?'Lista odświeżona.':'Otwórz zestawy postaci w grze, aby wczytać ich listę.')};
        root.querySelector('[data-collect]').onclick=async()=>{if(!ready()||collecting||controller.isBusy()||state.battle.active||state.phase===PHASE.BATTLING)return;const battle=state.battleSerial,summary=state.summary?{...state.summary}:null;collecting=true;render();try{await request('match&a=collect');if(state.battleSerial===battle)controller.rewardsCollected(summary);say('Skrzynki odebrane.')}catch(error){say(error.message)}finally{collecting=false;render()}};
        const control=root.querySelector('.control');control.onclick=collapse;control.oncontextmenu=event=>{event.preventDefault();collapse()};
        const header=root.querySelector('header');let drag=null;
        header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;const r=host.getBoundingClientRect();drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:r.left,top:r.top};header.setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation()});
        header.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;config.x=drag.left+event.clientX-drag.x;config.y=drag.top+event.clientY-drag.y;place()});
        const end=event=>{if(!drag||drag.id!==event.pointerId)return;drag=null;const r=host.getBoundingClientRect();config.x=r.left;config.y=r.top;save();if(header.hasPointerCapture(event.pointerId))header.releasePointerCapture(event.pointerId)};
        for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,end);
        doc.body.append(host);updateProfile();layout();render();
        characterQueue=installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status:say,request,reportError,inspecting:value=>{checkingRewards=value}});
        sizeObserver=new ResizeObserver(place);sizeObserver.observe(root.querySelector('section'));
    }
    function refresh(){
        if(stopped)return;
        installHook();installNativeCloseAdapter();updateProfile();buildSource.refresh();
        if(!host&&doc.body&&hero()?.id)mount();
        if(host){if(!characterQueue)characterQueue=installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status:say,request,reportError,inspecting:value=>{checkingRewards=value}});characterQueue?.tick();render();void controller.tick()}
    }
    function destroy(){if(stopped)return;stopped=true;sizeObserver?.disconnect();characterQueue?.destroy();controller.destroy();w.clearInterval(loadTimer);w.clearInterval(loop);for(const cancel of [...pendingRequests])cancel();for(const restore of restorers.reverse())restore();host?.remove();w.removeEventListener('resize',place);delete w.__gogatkiAutoAbyss}
    w.__gogatkiAutoAbyss=Object.freeze({destroy,version});
    w.addEventListener('resize',place);w.addEventListener('pagehide',destroy,{once:true});
    installHook();refresh();
    loadTimer=w.setInterval(()=>{installHook();if(hookWrapper){w.clearInterval(loadTimer);loadTimer=null}},10);
    loop=w.setInterval(refresh,250);
}


startAutoAbyss({title:'Otchłań+',panel:true});
}});
