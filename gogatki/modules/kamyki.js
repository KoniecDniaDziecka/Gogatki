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

GogatkiRuntime.register({id:'kamyki', name:'Kamyki', description:'Dodanie grafik potworów do tp', start() {
(function () {
    'use strict';
    const config = {
      //Tytani
//orla
"189":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/dziewicza_orlica.gif",
//kic
"1746":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/zabojczy_krolik.gif",
//rene
"6949":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/renegat_baulus.gif",
//arcy
"7060":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/archdemon.gif",
//zoons
"7477":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/versus-zoons.gif",
//Ĺowka
"6477":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/lowcz-wspo-driady.gif",
//przyzy
"6476":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/przyz_demon_sekta.gif",
//magua
"7848":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/maddok_magua-1b.gif",
//teza
"5709":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/tezcatlipoca.gif",
//barba
"3312":"https://micc.garmory-cdn.cloud/obrazki/npc/tyt/hebrehoth_smokoludzie.gif",
//th
"2355": "https://micc.garmory-cdn.cloud/obrazki/npc/tyt/ice_king.gif",


//kolosy
//lambo
"3361":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/mamlambo_final2.gif",
//regulus
"3883":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/bazyliszek.gif",
//regulus2
"202":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/bazyliszek.gif",
//umibozu
"7353":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-wodnik.gif",
//umibozu2
"1739":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-wodnik.gif",
//amion
"4046":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/soploreki.gif",
//amion2
"1387":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/soploreki.gif",
//hydra
"4066":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/hydrokora.gif",
//hydra2
"264":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/hydrokora.gif",
//waszka
"4161":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-wazka.gif",
//waszka2
"349":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-wazka.gif",
//lulukav
"4196":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolkrucz.gif",
//lulukav2
"6052":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolkrucz.gif",
//arachin
"4206":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-pajak.gif",
//arachin2
"1131":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-pajak.gif",
//rauzen
"4266":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-dendro.gif",
//rauzen2
"3596":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-dendro.gif",
//drako
"4268":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-drakolisz.gif",
//drako2
"3037":"https://micc.garmory-cdn.cloud/obrazki/npc/kol/kolos-drakolisz.gif",

//E2 300-200
// Artek
"2353":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/wl-mrozu03.gif",
// Zorin
"2354":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/wl-mrozu01.gif",
// Furion
"2356":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/wl-mrozu02.gif",
// Monia
"6064":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/nymphemonia.gif",
// Terro urwisko
"3327":"https://micc.vigellal.ovh/obrazki/doritos/TERO.gif",
// Terro jaskinia
"3335":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/terrorzaur_pus.gif",
// ĹwiÄtynia przedsionek
"3339":"https://i.imgur.com/hudMHxo.gif",
// chaegd
"3341":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/bar_smokoszef.gif",
// Vera
"3340":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/bar_smoczyca.gif",
// Set
"3039":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/neferkar_set-1a.gif",
// Chopesz
"3035":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/chopesh2.gif",
//quezal
"5684":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/quetzalcoatl-1a.gif",
//yaotl
"5694":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/mahoplowca.gif",
//Fovos
"8554":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/fovos-1.gif",
//Kamieniorz
"8541":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/wyslannik_tellarow-1a.gif",
// Mazur
"8532":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/mazurnik_przybrzezny-1a.gif",  
// Sybilia
"4056":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/tri2_witch_e2.gif",
// Niecka (Ciut)
"1901":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/maho-cuaitl.gif",
//Tolypeutes
"5660":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/bolita.gif",
//Wabicielka
"8187":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/trist2_wabicielka-1a.gif",
//Dendroculus
"3597":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/dendroculus.gif",
//Fangaj
"8181":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/grzyb-humanoid-1b.gif",
//Silva
"3628":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/silvanasus.gif",
//Elgary
"8556":"https://micc.vigellal.ovh/obrazki/doritos/elgary_luna-1b_1.gif",
//pajak
"1159":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/regina-e2.gif",
//Mocny
"7843":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/mocny_maddoks-1b.gif",
"7842":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/mocny_maddoks-1b.gif",
//Marloth
"7864":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/drider-marlloth.gif",
//HIPCIO
"7827":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/arytodam_olbrzymi-1b.gif",  
//e2 dysleksja
"7859":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/drow-aldiphrin.gif",
//ZUF
"5943": "https://micc.garmory-cdn.cloud/obrazki/npc/e2/sekta-zufulus.gif",
//Sataniel
"7694":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/sekta-sataniel.gif",
//Tajemnicza Siedziba
"5941":"https://micc.vigellal.ovh/obrazki/doritos/sekta.gif",
//Bergamona
"5945": "https://micc.garmory-cdn.cloud/obrazki/npc/e2/sekta-bergermona.gif",


//E2 199-100 
//Sadolia
"5940":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/sekta-sadolia.gif",
//Kwiatek
"4185":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/zmutowana-roslinka.gif",      
//MyĹwiĂłr
"7701":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/mysiur_myswiorowy_krol-1a.gif",
//Breh
"2063":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/draki-breheret-1b.gif",
//Torka
"6053":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/thuz-patr1.gif",
//furb
"1912": "https://micc.garmory-cdn.cloud/obrazki/npc/e2/forbol03.gif",
//Cera
"7689": "https://micc.garmory-cdn.cloud/obrazki/npc/e2/cerasus-1a.gif",
//Ogr
"7693": "https://micc.garmory-cdn.cloud/obrazki/npc/e2/ogr_stalowy_pazur-1a.gif",
//Drzewo dusz
"6055": "https://micc.vigellal.ovh/obrazki/doritos/driady-sk.gif",
//KrĂłlowa
"7345": "https://micc.garmory-cdn.cloud/obrazki/npc/e2/krolowa-sniegu.gif",
//KrĂłlowa SK
"5862":"https://micc.vigellal.ovh/obrazki/doritos/sk-grafiki.gif",
//SK
"5861":"https://micc.vigellal.ovh/obrazki/doritos/sk-grafiki.gif",
//dwk
"5872":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/duch_wladcy_kl.gif",
//adariel
"1322":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/tri_adariel.gif",
//goons
"7474":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/goons_asterus-1a.gif",
//worundiel
"7466":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/worundriel02.gif",
//stworek
"7375":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/stworzyciel.gif",
//eol
"7352":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/piaskowy_potwor-6a.gif",
//morski potwĂłr
"7357":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/osmiornica-1b.gif",
//byk
"7368":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/ingotia_minotaur-7a.gif",
//Fodug
"7441":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/fodug_zolash.gif",        
//Sheba
"5851":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/r_orc_sheba.gif",        
//amuno
"7454":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/amuno.gif",
//gruber
"6955":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/grubber-ochlaj.gif",
//burek
"5856":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/orkczd.gif",
//piracie2
"1525":"https://micc.vigellal.ovh/obrazki/doritos/piraci-sk.gif",
//henry
"1526":"https://micc.vigellal.ovh/obrazki/doritos/piraci-sk.gif",
//helga
"1527":"https://micc.vigellal.ovh/obrazki/doritos/piraci-sk.gif",
//jack
"3409":"https://micc.vigellal.ovh/obrazki/doritos/piraci-sk.gif",
//Ifryt
"7057":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/magradit_ifryt.gif",
//Tesciowa
"351":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/goral-e2-tesciowa-rumcajsa.gif",

//Krab
"1741":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/krab_big3.gif",
//Krab2
"7369":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/krab_big3.gif",
//WĂłjt
"7339":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/goral-e2-wojt-fistula.gif",
//ozirus
"7069":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/mumia-ozirus.gif",
//czacha
"7066":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/alghul-czaszka-1a.gif",
//miĹek mag
"6946":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/blotniaki_milosnik_magii.gif",
//MiĹek ĹowcĂłw
 "6945": "https://micc.garmory-cdn.cloud/obrazki/npc/e2/blotniaki_milosnik_lowcow.gif",
//MiĹek rycerzy
"6944":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/blotniaki_milosnik_rycerzy.gif",
//jertek
"6938":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/moloch-jertek.gif",
//Kambion
"229":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/kambion.gif",

//E2 99-23
//Morthen
"6774":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/krasnolud_boss.gif",     
//Centaur
"3765":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/cent-zyfryd.gif",
//Figlid
"6781":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/gnom_figlid.gif",
//Gopa
"1150":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/goplana.gif",
//Leszy
"1324":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/lesne_widmo.gif",
//ochyda
"3466":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/ugrape2.gif",
//nadzorczyni
"6772":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/nadzorczyni_krasnoludow.gif",
//czoĹker
"6636":"https://micc.vigellal.ovh/obrazki/doritos/CHOUKER.gif",
//czoĹker2
"6634":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/dlawiciel5.gif",
//Stopa
"1204":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/wlochacze_wielka_stopa.gif",
//zbrojek
"6615":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/magaz_zbrojmistrz.gif",
//grabarz
"6623":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/nieu_mnich_grabarz.gif",
//Lisz
"6625":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/lisz_demilisze.gif",
//tolloki
"6632":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/tollok_jask_atamatu.gif",
//Jotun2
"6537":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/kam_olbrzym-b.gif",
//Jotun
"6535":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/kam_olbrzym-b.gif",
//Kozug
"3436":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/gnoll12.gif",
//Kozug2
"3437":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/gnoll12.gif",
//gnoll vari
"333":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/gnoll11.gif",
//owadzia
"5395":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/zadlak-e2-owadzia-matka.gif",
//kobold
"2729":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/kobold07.gif",
//agar
"177":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/glut_agar.gif",
//razuglag
"125":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/razuglag.gif",
//tollok
"5293":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/tollok_shimger.gif",
//szczÄt
"2308":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/zbir-szczet.gif",
//dzik
"4156":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/dzik.gif",
//wĹadek
"727":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/gobmag2.gif",
//gobos
"3149":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/gobsamurai.gif",      
//zorg
"2532":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/zbir-e2-zorg.gif",
//shea
"5738":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/demonszef.gif",
//shea2
"5740":"https://micc.vigellal.ovh/obrazki/doritos/SHAE.gif",
//kotoĹak
"632":"https://micc.garmory-cdn.cloud/obrazki/npc/e1/kotolak_lowca.gif",
//muszita
"1060":"https://micc.garmory-cdn.cloud/obrazki/npc/e2/st-puma.gif",

      

//Dodatkowa konfiguracja uĹźytkownia

    }

    const window = unsafeWindow;
    const marker = '__kamykiOverlayV024';
    if (window[marker]) throw new Error('Wyłącz samodzielny skrypt Kamyki i odśwież grę.');
    window[marker] = true;
    let enabled = GM_getValue('kamyki:enabled:v1', true) !== false;
    const host = document.createElement('div');
    host.id = 'kamyki-overlay';
    host.dataset.compact = 'true';
    host.style.cssText = 'position:fixed;right:18px;top:120px;z-index:2147483000';
    const root = unsafeWindow.GogatkiWindows.createSurface(host);
    root.innerHTML = `<style>:host{all:initial;position:fixed}button{box-sizing:border-box;width:28px;height:28px;display:grid;place-items:center;padding:4px;background:#252b31;border:1px solid #668298;border-radius:4px;color:#74838d;cursor:pointer}button.active{color:#12c9bd}button:focus-visible{outline:2px solid #12c9bd}svg{width:18px;height:18px;pointer-events:none}</style><button type="button" aria-label="Kamyki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3Zm0 0 4 17M2 20l10-5 10 5"/></svg></button>`;
    const control = root.querySelector('button');
    function refreshControl() {
        control.classList.toggle('active', enabled);
        control.setAttribute('aria-pressed', String(enabled));
        control.title = `Kamyki — ${enabled ? 'włączone' : 'wyłączone'}. Kliknij, aby przełączyć.`;
    }
    function toggle(event) {
        event.preventDefault();
        enabled = !enabled;
        GM_setValue('kamyki:enabled:v1', enabled);
        refreshControl(); scheduleScan();
    }
    control.addEventListener('click', toggle);
    control.addEventListener('contextmenu', toggle);
    refreshControl();
    document.body.appendChild(host);
    const overlays = new Map();
    const imageCache = new Map();
    let NI, scanTimer, observer;

    function loadItemImage(url) {
        if (imageCache.has(url)) return imageCache.get(url);
        const promise = new Promise((resolve, reject) => {
            const img = new Image();
            const timer = setTimeout(() => finish(new Error('Przekroczono czas pobierania obrazka')), 15000);
            function finish(error) {
                clearTimeout(timer);
                img.onload = img.onerror = null;
                if (error) reject(error);
                else resolve({ width: img.naturalWidth, height: img.naturalHeight });
            }
            img.onload = () => img.naturalWidth && img.naturalHeight
                ? finish() : finish(new Error('Pusty obrazek'));
            img.onerror = () => finish(new Error('Nie udało się pobrać obrazka'));
            img.src = url;
        });
        imageCache.set(url, promise);
        promise.catch(() => {
            if (imageCache.get(url) === promise) imageCache.delete(url);
        });
        return promise;
    }

    function getItemStats(it) {
        if (it._cachedStats && typeof it._cachedStats === 'object') return it._cachedStats;
        const stats = {};
        for (const entry of String(it.stat || '').split(';')) {
            const pos = entry.indexOf('=');
            if (entry) stats[pos < 0 ? entry : entry.slice(0, pos)] = pos < 0 ? 'true' : entry.slice(pos + 1);
        }
        return stats;
    }
    function getItemTp(it) {
        const stats = getItemStats(it);
        const tp = stats.teleport || (stats.custom_teleport !== 'true' && stats.custom_teleport);
        return tp ? String(tp) : '';
    }
    function getLocationItems(loc) {
        if (NI) return Array.from(window.Engine.items.fetchLocationItems(loc) || []);
        return Object.values(window.g.item || {}).filter(it => it && it.loc === loc);
    }
    function removeOverlay(element) {
        overlays.delete(element);
        element.querySelectorAll('.priw8-item-overlay').forEach(img => img.remove());
        element.classList.remove('priw8-item-small-icon');
    }
    async function appendItemOverlay(element, url) {
        const current = overlays.get(element);
        if (current?.url === url) return;
        removeOverlay(element);
        const state = { url };
        overlays.set(element, state);
        try {
            const size = await loadItemImage(url);
            if (!element.isConnected || overlays.get(element) !== state) return;
            const base = element.querySelector(NI ? 'canvas' : 'img:not(.priw8-item-overlay)');
            if (!base?.parentElement) {
                overlays.delete(element);
                return;
            }
            const img = document.createElement('img');
            const scale = Math.min(1, 32 / size.width, 32 / size.height);
            img.className = 'priw8-item-overlay';
            img.alt = '';
            img.setAttribute('aria-hidden', 'true');
            img.width = Math.max(1, Math.round(size.width * scale));
            img.height = Math.max(1, Math.round(size.height * scale));
            img.style.cssText = `position:absolute;top:0;left:${(32 - img.width) / 2}px;z-index:1;pointer-events:none;display:block`;
            img.onload = () => {
                img.onload = img.onerror = null;
                if (element.isConnected && overlays.get(element) === state)
                    element.classList.add('priw8-item-small-icon');
            };
            img.onerror = () => {
                img.onload = img.onerror = null;
                if (overlays.get(element) === state) removeOverlay(element);
            };
            base.parentElement.appendChild(img);
            img.src = url;
        } catch (error) {
            if (overlays.get(element) === state) removeOverlay(element);
            console.warn('[Kamyki]', url, error.message);
        }
    }
    function scan() {
        try {
            const items = enabled ? getLocationItems('g') : [];
            const wanted = new Map();
            for (const item of items) {
                const it = item?.d || item;
                if (!it || it.id == null) continue;
                const tp = getItemTp(it);
                const url = config[tp] ?? config[tp.split(',')[0]];
                if (!url) continue;
                const id = String(it.id);
                // An item may be visible in several game windows at once.
                for (const element of document.querySelectorAll(NI ? `.item-id-${CSS.escape(id)}` : `#${CSS.escape('item' + id)}`))
                    wanted.set(element, url);
            }
            for (const element of overlays.keys()) {
                if (!element.isConnected || !wanted.has(element)) removeOverlay(element);
            }
            for (const [element, url] of wanted) appendItemOverlay(element, url);
        } catch (error) {
            console.warn('[Kamyki] Nie udało się odświeżyć nakładek:', error);
        }
    }
    function scheduleScan() {
        clearTimeout(scanTimer);
        scanTimer = setTimeout(scan, 60);
    }
    function boot() {
        NI = typeof window.Engine !== 'undefined';
        const owner = NI ? window.Engine?.communication : window;
        const key = NI ? 'parseJSON' : 'parseInput';
        const ready = NI ? window.Engine?.allInit && typeof window.Engine?.items?.fetchLocationItems === 'function'
            : window.hero?.id && window.g?.item;
        if (!document.head || !document.body || !ready || typeof owner?.[key] !== 'function') {
            setTimeout(boot, 500);
            return;
        }
        const original = owner[key];
        owner[key] = function (...args) {
            const result = Reflect.apply(original, this, args);
            scheduleScan();
            return result;
        };
        const style = document.createElement('style');
        style.textContent = `
            .priw8-item-small-icon img:not(.priw8-item-overlay),
            .priw8-item-small-icon canvas.canvas-icon {
                width:20px;height:20px;top:12px;z-index:1;
            }
            .priw8-item-small-icon .amount,.priw8-item-small-icon .cooldown {z-index:2}
        `;
        document.head.appendChild(style);
        observer = new MutationObserver(records => {
            if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
                node.nodeType === 1 && !node.classList.contains('priw8-item-overlay')))) scheduleScan();
        });
        observer.observe(document.body, { childList: true, subtree: true });
        window.listStones = () => {
            for (const item of getLocationItems('g')) {
                const it = item?.d || item;
                const tp = getItemTp(it);
                if (tp) console.log(`${it.name} (${getItemStats(it).opis || ''}): ${tp.split(',')[0]} (${tp})`);
            }
        };
        scan();
    }
    boot();
})();

}});
