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

GogatkiRuntime.register({id:"wolacz-ide",name:"Wo\u0142acz + id\u0119",description:"Wo\u0142anie na E2 i wiadomo\u015b\u0107 \u201eIde\u201d przez Lootlog klanowy Death Sentence.",start() {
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
    tileStyle.textContent = ":root #e2-caller-panel[data-compact=\"true\"]{box-sizing:border-box;height:calc(__TILE_HEIGHT__ + 10px);min-height:0}:root #e2-caller-panel{background:rgba(23,27,32,.82)!important;color:#dce6ee!important;opacity:1!important;filter:none!important;mix-blend-mode:normal!important;isolation:isolate;font-family:Arial,sans-serif!important;font-weight:400!important;font-style:normal!important}\n:root #e2-caller-panel,:root #e2-caller-panel *{font-family:Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}\n:root #e2-caller-panel header{background:#252b31!important}\n:root #e2-caller-panel{color:#dce6ee!important}\n:root #e2-caller-panel label,:root #e2-caller-panel .slot-label{color:#c0ced8!important}\n:root #e2-caller-panel legend,:root #e2-caller-panel strong,:root #e2-caller-panel header b{color:#edf3f7!important}\n:root #e2-caller-panel small{color:#b1c0cb!important}\n:root #e2-caller-panel input:not([type=\"checkbox\"]),:root #e2-caller-panel select,:root #e2-caller-panel textarea{color:#dce6ee!important}\n:root #e2-caller-panel input::placeholder,:root #e2-caller-panel textarea::placeholder{color:#8fa2b0!important;opacity:1}\n:root #e2-caller-panel button{color:#12c9bd!important}\n:root #e2-caller-panel header button:has(svg),:root #e2-caller-panel button:has(svg){display:inline-flex;align-items:center;justify-content:center;color:#12c9bd!important}\n:root #e2-caller-panel [aria-label^=\"Uchwyt\"]{color:#12c9bd!important}\n:root #e2-caller-panel button svg{display:block;max-width:100%;max-height:100%;flex-shrink:0}\n:root #standalone-fullmetal [data-status]{color:#b1c0cb!important}\n:root #standalone-fullmetal [data-usage]{color:#c0ced8!important}\n:root #e2-caller-panel .e2-ide{color:#12c9bd!important}\n\n:root #e2-caller-panel label{font-size:12px!important;font-weight:400!important}\n:root #e2-caller-panel legend,:root #e2-caller-panel strong,:root #e2-caller-panel header b{font-weight:600!important}\n:root #e2-caller-panel input:not([type=\"checkbox\"]),:root #e2-caller-panel select,:root #e2-caller-panel textarea{font-size:12px!important;background:#1b242c}\n:root #e2-caller-panel{background:rgba(23,27,32,.82)!important}\n:root #e2-caller-panel .e2-auto{font-size:11px!important}\n\n:root #e2-caller-panel label:has(>input[type=\"checkbox\"]){display:flex!important;align-items:center;gap:6px;line-height:1.4}\n:root #e2-caller-panel[data-compact=\"true\"] > .e2-auto{display:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\n:root #e2-caller-panel input[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]::before{content:none!important;display:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]::after{content:none!important;display:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\n:root #e2-caller-panel input[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\n:root #e2-caller-panel input[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n".replaceAll('__TILE_HEIGHT__', tileHeight + 'px');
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
(function() {
    'use strict';
    if (window.__gogatkiWolaczIde || document.getElementById('e2-caller-panel')) return;
    window.__gogatkiWolaczIde = true;

    // ================================
    //   FUNKCJE POMOCNICZE: MODAL Lootlog
    // ================================
    function getClanLauncher() {
        return document.querySelector('.cll-launcher[data-tip*="Death Sentence"]');
    }
    function getClanSendMsgButton() {
        return document.querySelector('.cll-modal .cll-modal-content #cll-send-msg');
    }
    function getClanCancelButton() {
        return document.querySelector('.cll-modal .cll-modal-buttons #cll-message-cancel');
    }

    function hideModalsTemporarily() {
        const style = document.createElement('style');
        style.id = 'temp-hide-modals';
        style.textContent = `
    .cll-modal { opacity:0 !important; pointer-events:none !important; }
    .cll-modal * { visibility:hidden !important; }
  `;
        document.head.appendChild(style);
        return style;
    }
    function restoreModals(styleElement) {
        if (styleElement && styleElement.parentNode) styleElement.remove();
    }

    function silentlyInitMessageModal() {
        const hideStyle = hideModalsTemporarily();
        let step = 0;
        let tries = 0;
        const maxTries = 120;

        const iv = setInterval(() => {
            tries++;
            if (tries > maxTries) { restoreModals(hideStyle); clearInterval(iv); return; }

            if (step === 0) {
                const launcher = getClanLauncher();
                if (launcher) { launcher.click(); step = 1; }
                return;
            }
            if (step === 1) {
                const sendBtn = getClanSendMsgButton();
                if (sendBtn) { sendBtn.click(); step = 2; }
                return;
            }
            if (step === 2) {
                const cancelBtn = getClanCancelButton();
                if (cancelBtn) {
                    cancelBtn.click();
                    restoreModals(hideStyle);
                    clearInterval(iv);
                }
            }
        }, 100);
    }

    function ensureMessageModal(callback) {
        let attempts = 0;
        let clickedLauncher = false;
        let clickedSend = false;
        const interval = setInterval(() => {
            if (++attempts > 120) { clearInterval(interval); return; }
            const textarea = document.querySelector('#cll-message-textarea');
            if (textarea) {
                clearInterval(interval);
                callback();
                return;
            }
            const sendMsgBtn = getClanSendMsgButton();
            if (sendMsgBtn && !clickedSend) {
                clickedSend = true;
                sendMsgBtn.click();
                return;
            }
            const launcher = getClanLauncher();
            if (launcher && !clickedLauncher) {
                clickedLauncher = true;
                launcher.click();
                return;
            }
        }, 100);
    }

    function insertIntoTextarea(text) {
        const textarea = document.querySelector('#cll-message-textarea');
        if (textarea) {
            textarea.value = text;
            textarea.focus();
        }
    }

    function clickSendButton() {
        const sendBtn = document.querySelector('#cll-message-send');
        if (sendBtn) sendBtn.click();
    }

    // ================================================
    //   KOPIOWANIE NAZWY Moba (PRAWY KLIK NA TIMERZE)
    // ================================================
    document.addEventListener('contextmenu', event => {
        const timerEl = event.target.closest('.cll-timer');
        if (!timerEl) return;
        event.preventDefault();
        const nameDiv = timerEl.querySelector('.cll-timer-monster');
        const mobName = nameDiv ? nameDiv.textContent.trim() : '';
        if (!mobName) return;
        ensureMessageModal(() => {
            insertIntoTextarea(mobName);
        });
    });

    // ================================================
    //   CZYSZCZENIE TEXTAREA PO "WYŚLIJ"/"ODPOWIEDZ"
    // ================================================
    document.addEventListener('click', event => {
        const target = event.target;
        if (!target) return;
        if (target.id === 'cll-message-send' || target.id === 'cll-reply') {
            const textarea = document.querySelector('#cll-message-textarea');
            if (textarea) textarea.value = '';
        }
    });

    // =====================================================
    //   DETEKCJA "Elita II" NA PODSTAWIE pola `tip` NPC-ów
    // =====================================================
  function isElite2(npc) {
      const icon = npc?.d?.icon;
      return typeof icon === 'string' && icon.toLowerCase().startsWith('e2/');
  }

    function findVisibleEliteIINames() {
        const out = [];
        try {
            const list = window.Engine?.npcs?.getDrawableList?.() || [];
            for (const n of list) {
                if (!Array.isArray(n?.tip) || n.tip[1] !== 't_npc') continue;
                if (!isElite2(n)) continue;
                const name = n?.d?.nick?.trim();
                if (name) out.push(name);
            }
        } catch (e) { console.warn('Błąd NPC:', e); }
        return out;
    }

    // =======================================================
    //   PRZYCISK Wołania + przycisk "Ide"
    // =======================================================
    let container = null;
    let quickBtn = null;
    let btnIde = null;
    let autoCheckbox = null;
    let lastHasElite = false;
    let isDragging = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let dropTimestamp = 0;

    function getFilteredNames() {
        return findVisibleEliteIINames().filter(
            name => {
                const n = name.toLowerCase();
                return n !== 'shakkru' && n !== 'rycerz z za małym mieczem';
            }
        );
    }

    function updateQuickButtonState() {
        if (!quickBtn) return;
        const filteredNames = getFilteredNames();
        const textSpan = quickBtn.querySelector('span');
        if (filteredNames.length > 0) {
            quickBtn.dataset.enabled = 'true';
            textSpan.textContent = 'Zawołaj na E2';
            quickBtn.title = 'Znaleziono ' + filteredNames.length + ' Elita II';
        } else {
            quickBtn.dataset.enabled = 'false';
            textSpan.textContent = 'Brak Elity II';
            quickBtn.title = 'Brak widocznej Elity II';
        }
    }

    function autoSendIfNeeded() {
        if (Date.now() - dropTimestamp < 1000) return;

        if (!autoCheckbox || autoCheckbox.checked === false) {
            lastHasElite = false;
            return;
        }
        const filteredNames = getFilteredNames();
        const hasElite = filteredNames.length > 0;
        if (hasElite && !lastHasElite) {
            const combined = Array.from(new Set(filteredNames)).join(', ');
            ensureMessageModal(() => {
                insertIntoTextarea(combined);
                setTimeout(() => clickSendButton(), 100);
            });
            lastHasElite = true;
        }
        if (!hasElite) {
            lastHasElite = false;
        }
    }

    function createQuickEliteIISendButton() {
        if (document.getElementById('e2-caller-panel')) return;
        const style = document.createElement('style');
        style.textContent = `
            :root div#e2-caller-panel { position:fixed; z-index:10000; display:flex; align-items:center;
                gap:4px; padding:4px; min-height:38px; background:rgba(23,27,32,.82)!important; color:#c7d0d9;
                border:1px solid #668298; border-radius:4px; box-shadow:0 4px 16px #0006;
                font:12px/1.3 Arial; box-sizing:border-box; width:242px; max-width:100vw; flex-wrap:wrap;
                max-height:100vh; overflow:auto; }
            #e2-caller-panel[data-compact="true"] > :not(.e2-handle):not(.e2-ide) { display:none; }
            :root div#e2-caller-panel[data-compact="true"] { gap:4px; width:max-content; }
            #e2-caller-panel * { box-sizing:border-box; }
            :root div#e2-caller-panel button { appearance:none; margin:0; padding:0 8px;
                border:1px solid transparent; border-radius:3px; background:transparent;
                color:#12c9bd!important; font:12px/1 Arial; height:28px; min-height:28px; flex:none;
                display:flex; align-items:center; justify-content:center; cursor:pointer;
                text-shadow:none; box-shadow:none; transition:background .15s; }
            :root div#e2-caller-panel button:hover { background:#ffffff0d; border-color:transparent; }
            #e2-caller-panel button:focus-visible, #e2-caller-panel input:focus-visible {
                outline:2px solid #12c9bd; outline-offset:2px; }
            :root div#e2-caller-panel button[data-enabled="false"] { opacity:1; color:#74838d!important; cursor:default; }
            :root div#e2-caller-panel button[data-enabled="false"]:hover { background:transparent; border-color:transparent; }
            :root div#e2-caller-panel .e2-handle { padding:0; color:#12c9bd; flex:none;
                width:18px; height:28px; border-radius:3px; background:transparent;
                cursor:grab; user-select:none; font:12px/1 Arial;
                display:flex; align-items:center; justify-content:center; }
            :root div#e2-caller-panel .e2-call { flex:1; min-width:90px; height:auto; min-height:28px; padding:5px; overflow-wrap:anywhere; }
            :root div#e2-caller-panel .e2-ide { min-width:36px; }
            :root div#e2-caller-panel .e2-auto { display:flex; align-items:center; gap:6px;
                height:28px; padding:0 4px; color:#b1c0cb!important; cursor:pointer; font:11px/1 Arial; }
            :root div#e2-caller-panel .e2-auto:has(input:checked) { color:#12c9bd!important; }
            #e2-caller-panel input { appearance:auto; accent-color:#12c9bd;
                width:13px; height:13px; margin:0; cursor:pointer; }
        `;
        document.head.appendChild(style);
        container = document.createElement('div');
        container.id = 'e2-caller-panel';

        function setPosition(left, top) {
        if (window.__gogatkiTileDock?.isDocked(container)) return;
            const maxLeft = Math.max(0, window.innerWidth - container.offsetWidth);
            const maxTop = Math.max(0, window.innerHeight - container.offsetHeight);
            container.style.left = Math.min(maxLeft, Math.max(0, Number.isFinite(left) ? left : 20)) + 'px';
            container.style.top = Math.min(maxTop, Math.max(0, Number.isFinite(top) ? top : 20)) + 'px';
        }
        function keepOnScreen() {
            setPosition(parseFloat(container.style.left), parseFloat(container.style.top));
        }
        function savePosition() {
        if (window.__gogatkiTileDock?.isDocked(container)) return;
            try {
                localStorage.setItem('e2ButtonPos', JSON.stringify({
                    left: parseFloat(container.style.left), top: parseFloat(container.style.top)
                }));
            } catch (error) { console.warn('[Wołacz E2] Zapis pozycji:', error); }
        }
        let savedPosition = null;
        let compact = false;
        try {
            savedPosition = JSON.parse(localStorage.getItem('e2ButtonPos'));
            compact = localStorage.getItem('e2ButtonCompact') === 'true';
        } catch (error) { console.warn('[Wołacz E2] Odczyt ustawień:', error); }

        const handle = document.createElement('div');
        handle.className = 'e2-handle';
        handle.innerHTML = "<svg viewBox=\"0 0 12 18\" width=\"10\" height=\"16\" aria-hidden=\"true\" focusable=\"false\" style=\"display:block;pointer-events:none;flex-shrink:0;fill:currentColor\"><circle cx=\"4\" cy=\"4\" r=\"1\"/><circle cx=\"8\" cy=\"4\" r=\"1\"/><circle cx=\"4\" cy=\"9\" r=\"1\"/><circle cx=\"8\" cy=\"9\" r=\"1\"/><circle cx=\"4\" cy=\"14\" r=\"1\"/><circle cx=\"8\" cy=\"14\" r=\"1\"/></svg>";
        handle.title = 'Przeciągnij, aby zmienić pozycję';
        handle.setAttribute('aria-label', 'Uchwyt do przesuwania panelu');
        container.appendChild(handle);

        quickBtn = document.createElement('button');
        quickBtn.type = 'button';
        quickBtn.dataset.enabled = 'false';
        const textSpan = document.createElement('span');
        textSpan.textContent = 'Brak Elity II';
        quickBtn.appendChild(textSpan);

        const autoLabel = document.createElement('label');
        autoLabel.className = 'e2-auto';
        autoLabel.title = 'Automatycznie wołaj po pojawieniu się Elity II';
        autoCheckbox = document.createElement('input');
        autoCheckbox.type = 'checkbox';
        autoCheckbox.id = 'e2-auto-send';
        autoCheckbox.setAttribute('aria-label', 'Automatyczne wołanie na E2');
        autoLabel.append(autoCheckbox, document.createTextNode('AUTO'));

        autoCheckbox.addEventListener('click', e => e.stopPropagation());

        const savedState = localStorage.getItem('e2AutoSend');
        const isChecked = savedState === 'true';
        autoCheckbox.checked = isChecked;

        autoCheckbox.addEventListener('change', () => {
            const checked = autoCheckbox.checked;
            localStorage.setItem('e2AutoSend', checked ? 'true' : 'false');
            lastHasElite = false;
        });

        btnIde = document.createElement('button');
        btnIde.type = 'button';
        btnIde.className = 'e2-ide';
        btnIde.textContent = 'Idę';
        btnIde.title = 'Wyślij wiadomość „Ide”';

        btnIde.addEventListener('click', () => {
            ensureMessageModal(() => {
                insertIntoTextarea('Ide');
                setTimeout(() => clickSendButton(), 100);
            });
        });

        quickBtn.className = 'e2-call';
        container.appendChild(quickBtn);
        container.appendChild(autoLabel);
        container.appendChild(btnIde);
        document.body.appendChild(container);

        function applyCompact() {
            container.dataset.compact = String(compact);
            handle.title = 'Przeciągnij, aby zmienić pozycję. PPM: ' +
                (compact ? 'rozwiń Wołacza.' : 'zwiń Wołacza.');
            handle.setAttribute('aria-expanded', String(!compact));
            keepOnScreen();
        }
        handle.addEventListener('contextmenu', event => {
            event.preventDefault();
            event.stopPropagation();
            compact = !compact;
            applyCompact();
            savePosition();
            try { localStorage.setItem('e2ButtonCompact', String(compact)); }
            catch (error) { console.warn('[Wołacz E2] Zapis zwinięcia:', error); }
        });
        applyCompact();
        setPosition(savedPosition?.left, savedPosition?.top);
        savePosition();
        window.addEventListener('resize', () => {
            keepOnScreen();
            savePosition();
        });
        new ResizeObserver(keepOnScreen).observe(container);

        // Drag’n’drop obsługiwane przez handle
        handle.addEventListener('mousedown', e => {
            if (e.button !== 0) return;
            e.preventDefault();
            isDragging = true;
            const rect = container.getBoundingClientRect();
            dragOffsetX = e.clientX - rect.left;
            dragOffsetY = e.clientY - rect.top;
            document.body.style.userSelect = 'none';
        });

        document.addEventListener('mousemove', e => {
            if (!isDragging) return;
            setPosition(e.clientX - dragOffsetX, e.clientY - dragOffsetY);
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                document.body.style.userSelect = '';
                dropTimestamp = Date.now();
                keepOnScreen();
                savePosition();
            }
        });


        quickBtn.addEventListener('click', () => {
            if (quickBtn.dataset.enabled !== 'true') return;
            const filteredNames = getFilteredNames();
            const combined = Array.from(new Set(filteredNames)).join(', ');
            ensureMessageModal(() => {
                insertIntoTextarea(combined);
                setTimeout(() => clickSendButton(), 100);
            });
        });

        setInterval(() => {
            updateQuickButtonState();
            autoSendIfNeeded();
        }, 500);
        updateQuickButtonState();
    }

    const _prewarmLS = localStorage.getItem('e2Prewarm');
    const PREWARM_ENABLED = _prewarmLS == null
    ? (navigator.hardwareConcurrency || 2) >= 4
    : _prewarmLS === 'true';

    const launcherObserver = new MutationObserver((mutations, observer) => {
        if (getClanLauncher()) {
            observer.disconnect();
            if (PREWARM_ENABLED) silentlyInitMessageModal();
            createQuickEliteIISendButton();
        }
    });
    if (getClanLauncher()) {
        if (PREWARM_ENABLED) silentlyInitMessageModal();
        createQuickEliteIISendButton();
    } else {
        launcherObserver.observe(document.body, { childList: true, subtree: true });
    }
})();
}});




