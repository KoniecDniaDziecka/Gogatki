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

// Zestaw pod przeciwnika 1.0.10 — integracja z Gogatkami.
(() => {
'use strict';
const PROFESSIONS = {w:'Wojownik',p:'Paladyn',b:'Tancerz ostrzy',m:'Mag',t:'Tropiciel',h:'Łowca'};
const BOSS_LOCATIONS = [{"kind": "tytan", "name": "Dziewicza Orlica", "level": 51, "map": "Migotliwa Pieczara", "vestibule": "Mroczna Pieczara p.0", "source": "https://margohelp.pl/mob/29", "mapId": 1800, "mapSource": "https://www.margoworld.pl/world/view/1800/migotliwa-pieczara", "vestibuleId": 189, "vestibuleSource": "https://www.margoworld.pl/world/view/189/mroczna-pieczara-p0"}, {"kind": "tytan", "name": "Zabójczy Królik", "level": 70, "map": "Grota Caerbannoga - leże bestii", "vestibule": "Grota Caerbannoga", "source": "https://margohelp.pl/mob/38", "mapId": 1745, "mapSource": "https://www.margoworld.pl/world/view/1745/grota-caerbannoga-leze-bestii", "vestibuleId": 1746, "vestibuleSource": "https://www.margoworld.pl/world/view/1746/grota-caerbannoga"}, {"kind": "tytan", "name": "Renegat Baulus", "level": 101, "map": "Bandyckie Chowisko - skarbiec", "vestibule": "Bandyckie Chowisko", "source": "https://margohelp.pl/mob/39", "mapId": 6950, "mapSource": "https://www.margoworld.pl/world/view/6950/bandyckie-chowisko-skarbiec", "vestibuleId": 6949, "vestibuleSource": "https://www.margoworld.pl/world/view/6949/bandyckie-chowisko"}, {"kind": "tytan", "name": "Piekielny Arcymag", "level": 131, "map": "Wulkan Politraki - Piekielne Czeluście", "vestibule": "Wulkan Politraki - przedsionek", "source": "https://margohelp.pl/mob/40", "mapId": 7061, "mapSource": "https://www.margoworld.pl/world/view/7061/wulkan-politraki-piekielne-czeluscie", "vestibuleId": 7060, "vestibuleSource": "https://www.margoworld.pl/world/view/7060/wulkan-politraki-przedsionek"}, {"kind": "tytan", "name": "Versus Zoons", "level": 154, "map": "Lokum Złych Goblinów - pracownia", "vestibule": "Lokum Złych Goblinów p.4", "source": "https://margohelp.pl/mob/41", "mapId": 7478, "mapSource": "https://www.margoworld.pl/world/view/7478/lokum-zlych-goblinow-pracownia", "vestibuleId": 7477, "vestibuleSource": "https://www.margoworld.pl/world/view/7477/lokum-zlych-goblinow-p4"}, {"kind": "tytan", "name": "Łowczyni Wspomnień", "level": 177, "map": "Źródło Wspomnień", "vestibule": "Jaskinia Ulotnych Wspomnień", "source": "https://margohelp.pl/mob/42", "mapId": 6058, "mapSource": "https://www.margoworld.pl/world/view/6058/zrodlo-wspomnien", "vestibuleId": 6477, "vestibuleSource": "https://www.margoworld.pl/world/view/6477/jaskinia-ulotnych-wspomnien"}, {"kind": "tytan", "name": "Przyzywacz Demonów", "level": 204, "map": "Komnata Krwawych Obrzędów", "vestibule": "Korytarz Ostatnich Nadziei", "source": "https://margohelp.pl/mob/43", "mapId": 5947, "mapSource": "https://www.margoworld.pl/world/view/5947/komnata-krwawych-obrzedow", "vestibuleId": 5946, "vestibuleSource": "https://www.margoworld.pl/world/view/5946/korytarz-ostatnich-nadziei"}, {"kind": "tytan", "name": "Maddok Magua", "level": 231, "map": "Nora Jaszczurzych Koszmarów - źródło", "vestibule": "Nora Jaszczurzych Koszmarów p.1 - sala 2", "source": "https://margohelp.pl/mob/44", "mapId": 7849, "mapSource": "https://www.margoworld.pl/world/view/7849/nora-jaszczurzych-koszmarow-zrodlo", "vestibuleId": 7848, "vestibuleSource": "https://www.margoworld.pl/world/view/7848/nora-jaszczurzych-koszmarow-p1-sala-2"}, {"kind": "tytan", "name": "Tezcatlipoca", "level": 258, "map": "Teotihuacan", "vestibule": "Teotihuacan - przedsionek", "source": "https://margohelp.pl/mob/45", "mapId": 5710, "mapSource": "https://www.margoworld.pl/world/view/5710/teotihuacan", "vestibuleId": 5709, "vestibuleSource": "https://www.margoworld.pl/world/view/5709/teotihuacan-przedsionek"}, {"kind": "tytan", "name": "Barbatos Smoczy Strażnik", "level": 285, "map": "Sala Zrujnowanej Świątyni", "vestibule": "Sekretne Przejście Kapłanów", "source": "https://margohelp.pl/mob/276", "mapId": 3313, "mapSource": "https://www.margoworld.pl/world/view/3313/sala-zrujnowanej-swiatyni", "vestibuleId": 3312, "vestibuleSource": "https://www.margoworld.pl/world/view/3312/sekretne-przejscie-kaplanow"}, {"kind": "tytan", "name": "Tanroth", "level": 300, "map": "Sala Tronowa", "vestibule": "Przejście Władców Mrozu", "source": "https://margohelp.pl/mob/46", "mapId": 2758, "mapSource": "https://www.margoworld.pl/world/view/2758/sala-tronowa", "vestibuleId": 2355, "vestibuleSource": "https://www.margoworld.pl/world/view/2355/przejscie-wladcow-mrozu"}, {"kind": "kolos", "name": "Mamlambo", "level": 36, "map": "Świątynia Mzintlavy", "vestibule": "Pradawne Wzgórze Przodków", "source": "https://margoworld.pl/npc/view/322898/swiatynia-mzintlavy-0lvl", "mapId": 3370, "mapSource": "https://www.margoworld.pl/world/view/3370/swiatynia-mzintlavy", "vestibuleId": 3361, "vestibuleSource": "https://www.margoworld.pl/world/view/3361/pradawne-wzgorze-przodkow"}, {"kind": "kolos", "name": "Regulus Mętnooki", "level": 63, "map": "Pieczara Szaleńców - sala Regulusa Mętnookiego", "vestibule": "Pieczara Szaleńców - przedsionek", "source": "https://margohelp.pl/mob/32", "mapId": 3884, "mapSource": "https://www.margoworld.pl/world/view/3884/pieczara-szalencow-sala-regulusa-metnookiego", "vestibuleId": 3883, "vestibuleSource": "https://www.margoworld.pl/world/view/3883/pieczara-szalencow-przedsionek"}, {"kind": "kolos", "name": "Amaimon Soploręki", "level": 83, "map": "Zmarzlina Amaimona Soplorękiego - sala", "vestibule": "Zmarzlina Amaimona Soplorękiego - przedsionek", "source": "https://margohelp.pl/mob/34", "mapId": 4047, "mapSource": "https://www.margoworld.pl/world/view/4047/zmarzlina-amaimona-soplorekiego-sala", "vestibuleId": 4046, "vestibuleSource": "https://www.margoworld.pl/world/view/4046/zmarzlina-amaimona-soplorekiego-przedsionek"}, {"kind": "kolos", "name": "Umibozu", "level": 114, "map": "Głębia Przeklętych Fal - sala", "vestibule": "Głębia Przeklętych Fal - przedsionek", "source": "https://margohelp.pl/mob/33", "mapId": 7354, "mapSource": "https://www.margoworld.pl/world/view/7354/glebia-przekletych-fal-sala", "vestibuleId": 7353, "vestibuleSource": "https://www.margoworld.pl/world/view/7353/glebia-przekletych-fal-przedsionek"}, {"kind": "kolos", "name": "Vashkar", "level": 144, "map": "Przepaść Zadumy - sala", "vestibule": "Przepaść Zadumy - przedsionek", "source": "https://margohelp.pl/mob/36", "mapId": 4162, "mapSource": "https://www.margoworld.pl/world/view/4162/przepasc-zadumy-sala", "vestibuleId": 4161, "vestibuleSource": "https://www.margoworld.pl/world/view/4161/przepasc-zadumy-przedsionek"}, {"kind": "kolos", "name": "Hydrokora Chimeryczna", "level": 167, "map": "Czeluść Chimerycznej Natury - sala", "vestibule": "Czeluść Chimerycznej Natury - przedsionek", "source": "https://margohelp.pl/mob/35", "mapId": 4067, "mapSource": "https://www.margoworld.pl/world/view/4067/czelusc-chimerycznej-natury-sala", "vestibuleId": 4066, "vestibuleSource": "https://www.margoworld.pl/world/view/4066/czelusc-chimerycznej-natury-przedsionek"}, {"kind": "kolos", "name": "Lulukav", "level": 190, "map": "Grobowiec Przeklętego Krakania - sala", "vestibule": "Grobowiec Przeklętego Krakania - przedsionek", "source": "https://margohelp.pl/mob/37", "mapId": 4197, "mapSource": "https://www.margoworld.pl/world/view/4197/grobowiec-przekletego-krakania-sala", "vestibuleId": 4196, "vestibuleSource": "https://www.margoworld.pl/world/view/4196/grobowiec-przekletego-krakania-przedsionek"}, {"kind": "kolos", "name": "Arachin Podstępny", "level": 213, "map": "Grota Przebiegłego Tkacza - sala", "vestibule": "Grota Przebiegłego Tkacza - przedsionek", "source": "https://margohelp.pl/mob/125", "mapId": 4207, "mapSource": "https://www.margoworld.pl/world/view/4207/grota-przebieglego-tkacza-sala", "vestibuleId": 4206, "vestibuleSource": "https://www.margoworld.pl/world/view/4206/grota-przebieglego-tkacza-przedsionek"}, {"kind": "kolos", "name": "Reuzen", "level": 244, "map": "Grota Martwodrzewów - sala", "vestibule": "Grota Martwodrzewów - przedsionek", "source": "https://margohelp.pl/mob/132", "mapId": 4267, "mapSource": "https://www.margoworld.pl/world/view/4267/grota-martwodrzewow-sala", "vestibuleId": 4266, "vestibuleSource": "https://www.margoworld.pl/world/view/4266/grota-martwodrzewow-przedsionek"}, {"kind": "kolos", "name": "Wernoradzki Drakolisz", "level": 279, "map": "Katakumby Antycznego Gniewu - sala", "vestibule": "Katakumby Antycznego Gniewu - przedsionek", "source": "https://margohelp.pl/mob/134", "mapId": 4269, "mapSource": "https://www.margoworld.pl/world/view/4269/katakumby-antycznego-gniewu-sala", "vestibuleId": 4268, "vestibuleSource": "https://www.margoworld.pl/world/view/4268/katakumby-antycznego-gniewu-przedsionek"}];
const bossMapIds=new Set(BOSS_LOCATIONS.flatMap(b=>[b.mapId,b.vestibuleId]));
function blockedBossMap(mapId){
  return mapId!=null && /^\d+$/.test(String(mapId)) && bossMapIds.has(Number(mapId));
}

function environment(w,capture){
  const current=w.Engine?.map?.d || {};
  const town=capture.town;
  const mismatched=town?.id!=null && current.id!=null && String(town.id)!==String(current.id);
  const map=mismatched ? {} : {...current,...town};
  const party=capture.partyKnown ? capture.party : w.Engine?.party;
  return {id:map.id??null,pvp:map.pvp==null?null:Number(map.pvp),name:map.name || '',inGroup:!!party};
}
function pauseReason(config,env){
  if(env.pvp!==2)return 'Zmiana wstrzymana — mapa nie jest aktualnie czerwona.';
  if(config.skipInGroup && env.inGroup)return 'Zmiana wstrzymana — jesteś w grupie.';
  if(config.skipBossMaps && env.id==null)return 'Zmiana wstrzymana — oczekiwanie na ID mapy.';
  if(config.skipBossMaps && blockedBossMap(env.id))return 'Zmiana wstrzymana — mapa bossa lub jego przedsionek.';
  return '';
}
function protectedPlayer(p, hero) {
  const clanId = c => typeof c === 'object' ? c?.id : c;
  const own = clanId(hero.clan), other = clanId(p.clan);
  return [2,4,5,7].includes(Number(p.relation)) || !!(own && other && String(own) === String(other));
}
function nearby(players, hero, radius, strangersAreEnemies = true) {
  if (![hero.x,hero.y].every(v => v != null && Number.isFinite(Number(v)))) return [];
  return players.filter(p => p && String(p.id) !== String(hero.id) && !protectedPlayer(p,hero) &&
    ([3,6,8].includes(Number(p.relation)) || (strangersAreEnemies && Number(p.relation) === 1)) && PROFESSIONS[p.prof] &&
    [p.x,p.y].every(v => v != null && Number.isFinite(Number(v))))
    .map(p => ({...p,distance:Math.max(Math.abs(Number(p.x)-Number(hero.x)),Math.abs(Number(p.y)-Number(hero.y)))}))
    .filter(p => p.distance <= (typeof radius === 'function' ? radius(p,hero) : radius)).sort((a,b) => a.distance-b.distance || String(a.id).localeCompare(String(b.id)));
}
// Fixed symmetric grid range: 5 on an axis, 4 when both axes differ.
function directionalRange(player, hero) {
  return Number(player.x)!==Number(hero.x) && Number(player.y)!==Number(hero.y) ? 4 : 5;
}
function createApproachScanner() {
  return (players, hero, strangersAreEnemies) => nearby(players,hero,directionalRange,strangersAreEnemies);
}
function nearest(players, hero, radius, strangersAreEnemies = true) {
  return nearby(players,hero,radius,strangersAreEnemies)[0] || null;
}
function selectBuild(targets, builds) {
  if (!targets.length) return '';
  return String((targets.length >= 2 && builds.multiple !== undefined && builds.multiple !== '' ? builds.multiple : builds[targets[0].prof]) ?? '');
}

GogatkiRuntime.register({id:'proximity-build',name:'Zestaw pod przeciwnika',description:'NI: dobór zestawu do profesji przeciwnika lub grupy w pobliżu.',
  // Pure functions retained for integration tests; ignored by the Gogatki launcher.
  testing:{directionalRange,createApproachScanner,nearest,nearby,selectBuild,protectedPlayer,environment,pauseReason,blockedBossMap,BOSS_LOCATIONS},
  start: function start() {
    const w = unsafeWindow;
    if(w.top !== w.self)return;
    if(!w.Engine){
      if(typeof w.message==='function')w.message('Zestaw pod przeciwnika działa tylko na NI.');
      return;
    }
// Observe packets without changing game processing.
function installGogatkiBuildCapture(w) {
  if(w.__gogatkiBuildCapture?.apiVersion===2){w.__gogatkiBuildCapture.refresh();return w.__gogatkiBuildCapture;}
  w.__gogatkiBuildCapture?.cleanup?.();
  const state={apiVersion:2,profile:null,builds:{},current:null,version:0,inBattle:false,town:null,party:null,partyKnown:false};
  const restores=[];
  let stopped=false,owner=null,wrapped=null,engine=null,signature='',liveList=false,bridgeVersion=-1,staged=null;
  function profile(id=w.Engine?.hero?.d?.id){
    return /^[1-9]\d*$/.test(String(id??''))?String(w.location.hostname).toLowerCase()+':'+id:null;
  }
  const cacheKey=()=>state.profile&&'gogatki:proximity:build-list:v1:'+state.profile;
  function entries(list){
    return Array.isArray(list)?list.filter(b=>b&&b.id!=null&&Number.isInteger(Number(b.id))&&Number(b.id)>=0):[];
  }
  function metadata(){return Object.values(state.builds).map(b=>({id:Number(b.id),name:String(b.name??'')})).sort((a,b)=>a.id-b.id);}
  function storeList(){
    const key=cacheKey(),value=metadata(),next=JSON.stringify(value);
    if(!key||next===signature)return;
    signature=next;
    try{GM_setValue(key,{list:value});}catch(error){console.warn('[Gogatki: zestawy] Zapis listy:',error);}
  }
  function restoreList(){
    const key=cacheKey();if(!key||liveList)return;
    let saved;try{saved=GM_getValue(key,null);}catch{return;}
    if(!Array.isArray(saved?.list))return;
    const next={};for(const b of entries(saved.list))next[b.id]={id:Number(b.id),name:String(b.name??'')};
    if(JSON.stringify(next)!==JSON.stringify(state.builds)){state.builds=next;state.version++;}
    signature=JSON.stringify(metadata());
    // A cached name list is useful in the UI; an old active build is never trusted.
  }
  function sync(next=profile()){
    if(state.profile===next&&engine===w.Engine)return;
    const previous=state.profile;
    state.profile=next;engine=w.Engine;state.builds={};state.current=null;state.inBattle=false;
    state.town=null;state.party=null;state.partyKnown=false;state.version++;
    signature='';liveList=false;bridgeVersion=-1;
    if(previous!==null||staged?.engine!==engine)staged=null;
    restoreList();
  }
  function applyBuilds(data){
    if(!data||typeof data!=='object')return;
    const before=JSON.stringify(state.builds),current=state.current;
    if(data.action==='INIT')state.builds={};
    if(Array.isArray(data.list)){
      for(const b of entries(data.list))state.builds[b.id]={id:Number(b.id),name:String(b.name??state.builds[b.id]?.name??'')};
      liveList=true;
    }
    if(data.currentId!=null)state.current=data.currentId;
    if(before!==JSON.stringify(state.builds)||String(current)!==String(state.current))state.version++;
    if(Array.isArray(data.list))storeList();
  }
  state.consume=function(packet,expectedProfile){
    if(stopped||!packet||typeof packet!=='object')return;
    if(expectedProfile&&(profile()!==expectedProfile||state.profile!==expectedProfile))return;
    sync(profile(packet.h?.id??w.Engine?.hero?.d?.id));
    if(!state.profile){if(packet.builds)staged={data:JSON.parse(JSON.stringify(packet.builds)),engine:w.Engine};return;}
    if(packet.town&&typeof packet.town==='object'){
      const changed=packet.town.file||(packet.town.id!=null&&state.town?.id!=null&&String(packet.town.id)!==String(state.town.id));
      state.town=changed?{...packet.town}:{...state.town,...packet.town};
    }
    if(Object.prototype.hasOwnProperty.call(packet,'party')){
      state.partyKnown=true;
      state.party=packet.party&&typeof packet.party==='object'&&Object.keys(packet.party).length?packet.party:null;
    }
    applyBuilds(packet.builds);
    if(packet.f?.init!=null)state.inBattle=true;
    if(packet.f?.endBattle||packet.town?.file)state.inBattle=false;
  };
  function hook(force=false){
    const next=w.Engine?.communication;if(typeof next?.parseJSON!=='function')return;
    // Other addons may wrap our parser; leave that chain intact during polling.
    if(next===owner&&(!force||next.parseJSON===wrapped))return;
    if(owner&&owner!==next){staged=null;state.current=null;state.version++;}
    owner=next;const observedEngine=w.Engine,original=next.parseJSON;
    wrapped=function(...args){
      let snapshot;
      try{const p=args[0];snapshot=p&&typeof p==='object'?JSON.parse(JSON.stringify({builds:p.builds,h:p.h?.id!=null?{id:p.h.id}:undefined,town:p.town,party:p.party,f:p.f?{init:p.f.init,endBattle:p.f.endBattle}:undefined})):null;
        if(p&&!Object.hasOwn(p,'party')&&snapshot)delete snapshot.party;
      }catch(error){console.warn('[Gogatki: zestawy] Kopia danych:',error);}
      const result=original.apply(this,args);
      try{if(w.Engine===observedEngine&&w.Engine?.communication===next)state.consume(snapshot);}catch(error){console.warn('[Gogatki: zestawy] Dane zestawów:',error);}
      return result;
    };
    const installed=wrapped;next.parseJSON=installed;
    restores.push(()=>{if(next.parseJSON===installed)next.parseJSON=original;});
  }
  state.refresh=function(reloadCache=false){
    if(stopped)return;
    sync();hook(reloadCache);
    if(!state.profile)return;
    if(staged&&staged.engine===engine){const data=staged.data;staged=null;applyBuilds(data);}
    const early=w.__gogatkiEarlyBuilds?.peek?.();
    if(early&&early.profile===state.profile&&early.engine===engine&&early.communication===w.Engine?.communication&&early.version!==bridgeVersion){
      bridgeVersion=early.version;
      if(early.received)applyBuilds({action:early.complete?'INIT':'UPDATE_DATA',list:Object.values(early.builds),currentId:early.current});
    }
    if(reloadCache)restoreList();
    // This is the same native current-build indicator used by Maddonz.
    if(state.current==null&&w.Engine?.allInit!==false&&!w.Engine?.lock?.check?.('logoff')){
      const text=w.document.querySelector('.builds-interface .build-index')?.textContent?.trim();
      if(text&&/^\d+$/.test(text)&&state.builds[text]&&String(state.current)!==text){state.current=Number(text);state.version++;}
    }
  };
  const timer=w.setInterval(()=>{try{state.refresh();}catch(error){console.warn('[Gogatki: zestawy] Odświeżanie:',error);}},100);
  state.cleanup=()=>{if(stopped)return;stopped=true;w.clearInterval(timer);for(const restore of restores.reverse())restore();if(w.__gogatkiBuildCapture===state)delete w.__gogatkiBuildCapture;};
  w.addEventListener('pagehide',state.cleanup,{once:true});
  w.__gogatkiBuildCapture=state;state.refresh();
  return state;
}

installGogatkiBuildCapture(w);
    if (w.__gogatkiProximity) return;
    const hero = () => w.Engine?.hero?.d || {};
    // Engine.hero can exist before the character's ID arrives during startup.
    // Never read/write an "unknown" profile or change the destination after load.
    const characterId=String(hero().id ?? '');
    if(!/^[1-9]\d*$/.test(characterId)){
      if(!w.__gogatkiProximityWait){
        w.__gogatkiProximityWait=w.setTimeout(()=>{delete w.__gogatkiProximityWait;start();},100);
      }
      return;
    }
    const world=String(w.location?.hostname || 'margonem').toLowerCase();
    const profile=world+':'+characterId;
    const storageKey='gogatki:proximity:v2:'+profile;
    const legacyKey='gogatki:proximity:v1:'+characterId;
    let saved=GM_getValue(storageKey,null);
    if(saved===null){
      const legacy=GM_getValue(legacyKey,null);
      if(legacy && typeof legacy==='object' && !Array.isArray(legacy)){
        saved=JSON.parse(JSON.stringify(legacy));
        GM_setValue(storageKey,saved);
      }
    }
    if(!saved || typeof saved!=='object' || Array.isArray(saved))saved={};
    const config={enabled:false,strangersAreEnemies:false,skipInGroup:false,skipBossMaps:false,builds:{},...saved};
    config.builds={...(saved.builds || {})};
    delete config.radius; // Retired manual range; ignore legacy profiles.
    const save=()=>GM_setValue(storageKey,JSON.parse(JSON.stringify(config)));
    const capture=installGogatkiBuildCapture(w);
    const host=document.createElement('div'); host.id='gogatki-proximity-build';
    const root=unsafeWindow.GogatkiWindows.createSurface(host);
    root.innerHTML=`<style>
    :host{all:initial;position:fixed;right:18px;top:135px;z-index:2147483646;font:12px/1.45 Arial;color:#c7d0d9}*{box-sizing:border-box;font-family:Arial}button,input,select{font:inherit;color:inherit}button,select{cursor:pointer}button,select,input{background:#252b31;border:1px solid #668298;border-radius:3px;padding:5px}button:hover{border-color:#12c9bd}.gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;color:#74838d;background:#252b31}.gear.active{color:#12c9bd}svg{display:block;pointer-events:none}button{background:#38566c;border-color:#6d879a}.collapsed{width:var(--tile,28px);height:var(--tile,28px);overflow:hidden}.collapsed header{padding:0;height:100%}.collapsed strong,.collapsed .body,.collapsed .status{display:none}.collapsed .gear{width:100%;height:100%}header{min-height:28px;height:auto}strong{flex:1;min-width:0}section{margin-top:0;max-height:calc(100vh - 30px);overflow:auto;width:242px;max-width:calc(100vw - 30px);background:#171b20;border:1px solid #668298;border-radius:4px;box-shadow:0 6px 22px #0009}header{padding:7px 9px;background:#252b31;display:flex;justify-content:space-between;align-items:center;cursor:move;touch-action:none}strong,th{color:#12c9bd}header button{flex-shrink:0;border:0;padding:0 5px}.body{padding:10px}label{display:flex;align-items:center;justify-content:space-between;gap:7px;margin-bottom:9px}input[type=checkbox]{appearance:none;display:grid;place-content:center;width:14px;min-width:14px;height:14px;flex:none;margin:0;padding:0;border:1px solid #668298;border-radius:3px;background:#252b31;cursor:pointer}input[type=checkbox]::before,input[type=checkbox]::after{content:none}input[type=checkbox]:checked::after{content:'✓';font:12px/12px Arial;color:#12c9bd}table{width:100%;border-collapse:collapse;table-layout:fixed;font:inherit;color:inherit}th:first-child,td:first-child{width:44%}th,td{text-align:left;padding:5px 2px}select{max-width:205px;width:100%;min-width:0}label select{width:100px;flex-shrink:0}tr:last-child td{border-top:1px solid #66829855}p{margin:9px 0;color:#b1c0cb}.status{border-top:1px solid #66829855;padding:9px;overflow-wrap:anywhere}[hidden]{display:none!important}:focus-visible{outline:2px solid #12c9bd}
    </style><section class="panel"><header><strong>Zestaw pod przeciwnika</strong><button class="gear" type="button" aria-label="Ustawienia zestawu pod przeciwnika" title="LPM: rozwiń lub zwiń do docku · PPM: włącz/wyłącz"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3 21 7v6c0 4-9 8-9 8s-9-4-9-8V7z"/><path d="m8 12 3 3 5-6"/></svg></button></header><div class="body"><label>Nieznajomi są wrogami <input type="checkbox" id="strangers"></label><label>Zmieniaj w grupie <input type="checkbox" id="skip-group"></label><label>Zmieniaj na mapach tytanowych <input type="checkbox" id="skip-boss"></label><table><thead><tr><th>Przeciwnik / sytuacja</th><th>Twój zestaw</th></tr></thead><tbody></tbody></table><button id="refresh">Odśwież listę zestawów</button><p>Automatycznie zmienia zestaw pod pobliskiego przeciwnika lub grupę na czerwonych mapach.</p></div><div class="status" role="status"></div></section>`;
    document.body.appendChild(host);
    const status=root.querySelector('.status'), panel=root.querySelector('section'), tile=root.querySelector('.gear');
    const say=text=>{status.textContent=text;};
    const windowStateKey='gogatki:proximity:window-open:v1:'+profile;
    function setOpen(value,persist=true){
      panel.classList.toggle('collapsed',!value);
      root.querySelector('.body').hidden=!value;
      tile.setAttribute('aria-expanded',String(value));
      tile.setAttribute('aria-label',value?'Zwiń zestaw pod przeciwnika do docku':'Rozwiń zestaw pod przeciwnika');
      host.dataset.compact=String(!value);
      const launcher=unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'))?.querySelector('.launcher');
      panel.style.setProperty('--tile',(launcher?.getBoundingClientRect().height || 28)+'px');
      if(persist)GM_setValue(windowStateKey,value);
      if(value){capture.refresh();renderBuilds();}
      clampPosition();
    }
    tile.onclick=()=>setOpen(panel.classList.contains('collapsed'));
    tile.addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();toggleEnabled();});
    root.addEventListener('keydown',e=>{if(e.key==='Escape')setOpen(false);});
    function refreshEnabled(){
      const active=config.enabled===true;
      tile.classList.toggle('active',active);host.dataset.active=String(active);
    }
    function toggleEnabled(){
      config.enabled=!config.enabled;refreshEnabled();save();
      say(config.enabled?'Automatyczna zmiana włączona.':'Automatyczna zmiana wyłączona.');
    }
    host.addEventListener('gogatki:toggle-active',toggleEnabled);
    refreshEnabled();
    const strangers=root.querySelector('#strangers');strangers.checked=config.strangersAreEnemies===true;
    strangers.onchange=()=>{config.strangersAreEnemies=strangers.checked;save();};
    for(const [selector,field] of [['#skip-group','skipInGroup'],['#skip-boss','skipBossMaps']]){
      // Keep legacy skip flags: a checked permission means the block is disabled.
      const input=root.querySelector(selector);input.checked=config[field]!==true;
      input.onchange=()=>{config[field]=!input.checked;save();};
    }
    const selects={};
    for(const [prof,name] of Object.entries({...PROFESSIONS,multiple:'2 lub więcej przeciwników'})){
      const row=document.createElement('tr'),label=document.createElement('td'),cell=document.createElement('td'),select=document.createElement('select');
      label.textContent=name;select.setAttribute('aria-label','Zestaw przeciw: '+name);selects[prof]=select;
      select.onchange=()=>{config.builds[prof]=select.value;save();};cell.append(select);row.append(label,cell);root.querySelector('tbody').append(row);
    }
    function renderBuilds(){
      for(const [prof,select] of Object.entries(selects)){
        select.replaceChildren(new Option(prof==='multiple'?'Według najbliższej profesji':'Bez zmiany',''));
        for(const build of Object.values(capture.builds)) select.add(new Option(build.name || 'Zestaw '+build.id,String(build.id)));
        const selected=String(config.builds[prof]??'');
        if(selected&&!capture.builds[selected]) select.add(new Option('Niedostępny zestaw '+selected,selected));
        select.value=selected;
      }
    }
    root.querySelector('#refresh').onclick=()=>{capture.refresh(true);renderBuilds();say(Object.keys(capture.builds).length?'Lista zestawów odświeżona.':'Gra nie przesłała jeszcze listy — otwórz zestawy postaci w grze.');};
    renderBuilds();
    let version=-1,pending=null,lastAttempt=0,blockedUntil=0,inBattle=false;
    let lastMap=null;
    const scanApproach=createApproachScanner();
    function tick(){
      try{
        if(String(hero().id ?? '')!==characterId){
          // An in-page character change must not keep the previous profile alive.
          w.clearInterval(timer);host.remove();delete w.__gogatkiProximity;
          start();return;
        }
        capture.refresh();
        if(w.Engine?.allInit===false||w.Engine?.lock?.check?.('logoff')){say('Oczekiwanie na zalogowanie postaci.');return;}
        if(version!==capture.version){version=capture.version;renderBuilds();}
        inBattle=!!capture.inBattle || !!w.Engine?.lock?.check?.('battle');
        if(typeof w._g!=='function'){say('Oczekiwanie na komunikację gry.');return;}
        if(!config.enabled){say('Wyłączony — PPM na kafelku włącza automat.');return;}
        if(inBattle){say('Walka — zmiana zestawu wstrzymana.');return;}
        // Pending requests were already sent: never cancel confirmation bookkeeping.
        // Resume normal scanning only after every live environment guard has passed.
        const paused=pauseReason(config,environment(w,capture));
        if(paused && !pending){say(paused);return;}
        const map=w.Engine?.map?.d?.id;
        if(map!==lastMap){lastMap=map;pending=null;blockedUntil=Date.now()+600;}
        if(pending){
          if(String(capture.current)===pending.build){say('Zmieniono zestaw na '+(capture.builds[pending.build]?.name || pending.build)+'.');pending=null;}
          else if(Date.now()-pending.time>5000){config.enabled=false;refreshEnabled();save();say('Brak potwierdzenia zmiany. Automat zatrzymany; sprawdź komunikat gry i zestawy.');pending=null;}
          return;
        }
        if(paused){say(paused);return;}
        const list=w.Engine?.others?.check?.() ?? w.Engine?.others?.getAll?.() ?? {};
        const players=Object.entries(list).map(([id,p])=>({...p?.d??p,id:p?.d?.id??p?.id??id}));
        const targets=scanApproach(players,hero(),config.strangersAreEnemies===true,map);
        const target=targets[0];
        if(!target){say('Brak obcych graczy w zasięgu.');return;}
        const build=selectBuild(targets,config.builds);
        const situation=targets.length>=2 && config.builds.multiple!==undefined && config.builds.multiple!=='' ? targets.length+' przeciwników w zasięgu' : (target.nick||target.id)+' · '+PROFESSIONS[target.prof]+' · '+target.distance+' kr.';
        if(!build){say((target.nick||target.id)+' · '+PROFESSIONS[target.prof]+' · '+target.distance+' kr. — nie przypisano zestawu.');return;}
        if(!capture.builds[build]){say('Wybrany zestaw jest niedostępny. Odśwież listę zestawów.');return;}
        if(capture.current==null){say('Brak informacji o aktywnym zestawie. Odśwież grę.');return;}
        if(String(capture.current)===build){say(situation+' — właściwy zestaw aktywny.');return;}
        if(Date.now()<blockedUntil||Date.now()-lastAttempt<2500)return;
        lastAttempt=Date.now();pending={build,time:lastAttempt};
        const request='builds&action=updateCurrent&id='+encodeURIComponent(build)+(w.Engine?.skills?'&skillshop=1':'');
        say('Zmiana zestawu: '+situation);
        w._g(request,packet=>{capture.consume?.(packet,profile);});
      }catch(error){config.enabled=false;refreshEnabled();save();say('Automat zatrzymany: '+error.message);console.error('[Gogatki: zestawy]',error);}
    }
    const timer=w.setInterval(tick,250);
    const positionKey='gogatki:proximity:window-position:v2:'+profile;
    function place(left,top){
      if(w.__gogatkiTileDock?.isDocked(host))return;
      host.style.right=Math.max(0,Math.min(w.innerWidth-host.offsetWidth,w.innerWidth-left-host.offsetWidth))+'px';
      host.style.top=Math.max(0,Math.min(w.innerHeight-host.offsetHeight,top))+'px';host.style.left='auto';
    }
    function clampPosition(){
      if(w.__gogatkiTileDock?.isDocked(host))return;
      const box=host.getBoundingClientRect();place(box.left,box.top);
    }
    w.addEventListener('resize',clampPosition);
    try{const pos=GM_getValue(positionKey,null);if(Number.isFinite(pos?.left)&&Number.isFinite(pos?.top))place(pos.left,pos.top);}catch{}
    let drag=null;
    const header=root.querySelector('header');
    header.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target.closest('button'))return;
      const box=host.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:box.left,top:box.top};
      e.preventDefault();header.setPointerCapture(e.pointerId);
    });
    header.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)place(drag.left+e.clientX-drag.x,drag.top+e.clientY-drag.y);});
    function finishDrag(e){
      if(!drag||drag.id!==e.pointerId)return;
      if(e.type==='pointercancel')place(drag.left,drag.top);
      drag=null;
      if(header.hasPointerCapture(e.pointerId))header.releasePointerCapture(e.pointerId);
      const box=host.getBoundingClientRect();GM_setValue(positionKey,{left:box.left,top:box.top});
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,finishDrag);
    w.addEventListener('pagehide',()=>{w.clearInterval(timer);w.removeEventListener('resize',clampPosition);capture.cleanup?.();},{once:true});
    w.__gogatkiProximity={host,profile,open:()=>setOpen(true)};
    setOpen(GM_getValue(windowStateKey,true)===true,false);tick();
  }
});
})();





