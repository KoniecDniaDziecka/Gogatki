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

GogatkiRuntime.register({id:"wolacz",name:"Wo\u0142acz Kolosy",description:"Wo\u0142anie na globalny wed\u0142ug mapy i grupy",start() {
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
    tileStyle.textContent = ":root #wolacz-global-panel[data-compact=\"true\"]{box-sizing:border-box;height:__TILE_HEIGHT__;min-height:0}:root #wolacz-global-panel[data-compact=\"true\"] > div:first-child{box-sizing:border-box;height:100%;min-height:0;padding:0 5px!important}:root #wolacz-global-panel[data-compact=\"true\"] > div:first-child > div{box-sizing:border-box;height:100%;line-height:calc(__TILE_HEIGHT__ - 2px)!important;font-size:16px!important}:root #wolacz-global-panel{background:#171b20!important;color:#dce6ee!important;opacity:1!important;filter:none!important;mix-blend-mode:normal!important;isolation:isolate;font-family:Arial,sans-serif!important;font-weight:400!important;font-style:normal!important}\n:root #wolacz-global-panel,:root #wolacz-global-panel *{font-family:Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}\n:root #wolacz-global-panel header{background:#252b31!important}\n:root #wolacz-global-panel{color:#dce6ee!important}\n:root #wolacz-global-panel label,:root #wolacz-global-panel .slot-label{color:#c0ced8!important}\n:root #wolacz-global-panel legend,:root #wolacz-global-panel strong,:root #wolacz-global-panel header b{color:#edf3f7!important}\n:root #wolacz-global-panel small{color:#b1c0cb!important}\n:root #wolacz-global-panel input:not([type=\"checkbox\"]),:root #wolacz-global-panel select,:root #wolacz-global-panel textarea{color:#dce6ee!important}\n:root #wolacz-global-panel input::placeholder,:root #wolacz-global-panel textarea::placeholder{color:#8fa2b0!important;opacity:1}\n:root #wolacz-global-panel button{color:#dce6ee!important}\n:root #wolacz-global-panel header button:has(svg),:root #wolacz-global-panel button:has(svg){display:inline-flex;align-items:center;justify-content:center;color:#12c9bd!important}\n:root #wolacz-global-panel [aria-label^=\"Uchwyt\"]{color:#b1c0cb!important}\n:root #wolacz-global-panel button svg{display:block;max-width:100%;max-height:100%;flex-shrink:0}\n:root #standalone-fullmetal [data-status]{color:#b1c0cb!important}\n:root #standalone-fullmetal [data-usage]{color:#c0ced8!important}\n:root #e2-caller-panel .e2-ide{color:#12c9bd!important}\n\n:root #wolacz-global-panel label{font-size:12px!important;font-weight:400!important}\n:root #wolacz-global-panel legend,:root #wolacz-global-panel strong,:root #wolacz-global-panel header b{font-weight:600!important}\n:root #wolacz-global-panel input:not([type=\"checkbox\"]),:root #wolacz-global-panel select,:root #wolacz-global-panel textarea{font-size:12px!important;background:#1b242c}\n:root #e2-caller-panel,:root #wolacz-global-panel > div:first-child{background:#252b31!important}\n:root #e2-caller-panel .e2-auto{font-size:11px!important}\n\n:root #wolacz-global-panel input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\n:root #wolacz-global-panel input[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\n:root #wolacz-global-panel input[type=\"checkbox\"]::before{content:none!important;display:none!important}\n:root #wolacz-global-panel input[type=\"checkbox\"]::after{content:none!important;display:none!important}\n:root #wolacz-global-panel input[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\n:root #wolacz-global-panel input[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\n:root #wolacz-global-panel input[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n\n:root #wolacz-global-panel[data-compact=\"true\"]{width:__TILE_HEIGHT__;overflow:hidden}\n:root #wolacz-global-panel[data-compact=\"true\"] > div:first-child{padding:0!important}\n:root #wolacz-global-panel[data-compact=\"true\"] [aria-label=\"Uchwyt do przesuwania przycisku\"]{width:100%;height:100%;padding:0;cursor:pointer;color:#12c9bd!important}\n:root #wolacz-global-panel[data-compact=\"true\"] [aria-label=\"Uchwyt do przesuwania przycisku\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:-3px}\n".replaceAll('__TILE_HEIGHT__', tileHeight + 'px');
    tileStyle.textContent += `
        :root div#wolacz-global-panel > div:first-child{background:#171b20!important}
        :root div#wolacz-global-panel button{color:#12c9bd!important}
        :root div#wolacz-global-panel button:hover:not(:disabled){background:#173838!important;border-color:#12c9bd!important}
        :root div#wolacz-global-panel button:disabled{color:#74838d!important;opacity:1!important}
        :root div#wolacz-global-panel button:focus-visible{outline:2px solid #12c9bd;outline-offset:2px}
    `;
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
    const domain = window.location.hostname.toLowerCase();
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(domain)?.[1];
    if (window.top !== window.self || !world || ['www', 'forum', 'commons', 'new'].includes(world)) return;
    function isGameReady() {
        return typeof window._g === 'function' && !!(
            window.Engine?.hero && window.Engine?.map || window.hero?.id && window.g
        );
    }
    function mountWhenReady() {
        if (!isGameReady()) return false;
        if (window.__gogatkiWolaczKolosyLoaded) return true;
        window.__gogatkiWolaczKolosyLoaded = true;
        mount();
        return true;
    }
    function mount() {


    const MAPY = {
        3361: '36',
        3883: '63',
        4046: '83',
        7353: '114',
        4161: '144',
        4066: '167',
        4196: '190',
        4206: '213',
        4266: '244',
        4268: '279',
    };
    const LIMIT_GRUPY = 10;
    const PRZERWA_MS = 3000;
    const KANAL = 'global';
    const POSITION_KEY = 'wolaczGlobalPosition';

    if (document.getElementById('wolacz-global-panel')) return;

    const panel = document.createElement('div');
    panel.id = 'wolacz-global-panel';
    Object.assign(panel.style, {
        position: 'fixed', top: '20px', left: '20px', zIndex: '10000',
        display: 'flex', flexDirection: 'column', alignItems: 'stretch',
        gap: '0', width: '242px', maxWidth: '100vw', boxSizing: 'border-box', font: '12px/1.3 Arial',
        background: '#171b20', color: '#c7d0d9', border: '1px solid #668298',
        borderRadius: '4px', boxShadow: '0 4px 16px #0006', overflow: 'hidden',
    });

    const button = document.createElement('button');
    button.type = 'button';
    Object.assign(button.style, {
        boxSizing: 'border-box', padding: '0 8px', border: '1px solid #668298', borderRadius: '4px',
        background: '#252b31', color: '#12c9bd', font: '12px/1 Arial',
        height: '28px', minHeight: '28px', flex: '1', whiteSpace: 'normal', cursor: 'pointer',
    });
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    Object.assign(status.style, {
        color: '#12c9bd', padding: '5px 8px', fontSize: '11px',
        borderTop: '1px solid #66829855', overflowWrap: 'anywhere', display: 'none',
    });
    const controls = document.createElement('div');
    Object.assign(controls.style, {
        display: 'flex', alignItems: 'center', gap: '4px',
        padding: '4px', background: '#171b20',
    });
    const handle = document.createElement('div');
    handle.innerHTML = "<svg viewBox=\"0 0 12 18\" width=\"10\" height=\"16\" aria-hidden=\"true\" focusable=\"false\" style=\"display:block;pointer-events:none;flex-shrink:0;fill:currentColor\"><circle cx=\"4\" cy=\"4\" r=\"1\"/><circle cx=\"8\" cy=\"4\" r=\"1\"/><circle cx=\"4\" cy=\"9\" r=\"1\"/><circle cx=\"8\" cy=\"9\" r=\"1\"/><circle cx=\"4\" cy=\"14\" r=\"1\"/><circle cx=\"8\" cy=\"14\" r=\"1\"/></svg>";
    handle.title = 'Przeciągnij, aby zmienić pozycję. Pozycja zapisuje się automatycznie.';
    handle.setAttribute('aria-label', 'Uchwyt do przesuwania przycisku');
    Object.assign(handle.style, {
        padding: '0', color: '#b1c0cb', flexShrink: '0',
        width: '18px', height: '28px', background: '#252b31', borderRadius: '3px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'grab', userSelect: 'none', touchAction: 'none',
        font: '12px/1 Arial',
    });
    controls.append(handle, button);
    panel.append(controls, status);
    document.body.appendChild(panel);

    let lastAttempt = -Infinity;
    let notificationTimer = null;
    let drag = null, dragged = false;
    const COMPACT_KEY = 'wolaczGlobalCompact';
    const gripIcon = handle.innerHTML;
    const megaphoneIcon = "<svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" style=\"display:block;pointer-events:none\"><path d=\"M3 10v4h4l12 5V5L7 10H3Z\"/><path d=\"m7 14 2 7h4l-2-5M7 10v4M22 9v6\"/></svg>";
    let compact = false;
    try { compact = localStorage.getItem(COMPACT_KEY) === 'true'; } catch {}

    function applyCompact() {
        dragged = false;
        panel.dataset.compact = String(compact);
        panel.style.width = compact ? tileHeight + 'px' : '242px';
        handle.innerHTML = compact ? megaphoneIcon : gripIcon;
        handle.style.width = compact ? '100%' : '18px';
        handle.style.height = compact ? '100%' : '28px';
        if (compact) { handle.setAttribute('role', 'button'); handle.tabIndex = 0; }
        else { handle.removeAttribute('role'); handle.removeAttribute('tabindex'); }
        button.style.display = compact ? 'none' : '';
        status.style.display = !compact && status.textContent ? 'block' : 'none';
        controls.style.gap = compact ? '0' : '4px';
        handle.title = compact ? 'Wołacz Kolosy — kliknij, aby rozwinąć. PPM również rozwija.' : 'Przeciągnij, aby zmienić pozycję. PPM: zwiń Wołacza.';
        handle.setAttribute('aria-expanded', String(!compact));
        setPosition(parseFloat(panel.style.left), parseFloat(panel.style.top));
    }
    handle.addEventListener('contextmenu', event => {
        event.preventDefault();
        event.stopPropagation();
        compact = !compact;
        applyCompact();
        try { localStorage.setItem(COMPACT_KEY, String(compact)); }
        catch { notify('Przeglądarka nie pozwala zapisać zwinięcia.'); }
    });

    function setPosition(left, top) {
        if (window.__gogatkiTileDock?.isDocked(panel)) return;
        const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
        const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
        panel.style.left = `${Math.min(maxLeft, Math.max(0, left))}px`;
        panel.style.top = `${Math.min(maxTop, Math.max(0, top))}px`;
    }

    function savePosition() {
        if (window.__gogatkiTileDock?.isDocked(panel)) return;
        try {
            localStorage.setItem(POSITION_KEY, JSON.stringify({
                left: parseFloat(panel.style.left), top: parseFloat(panel.style.top),
            }));
        } catch (error) {
            notify('Przeglądarka nie pozwala zapisać pozycji.');
            console.warn('[Wołacz GLOBAL] Zapis pozycji:', error);
        }
    }

    function restorePosition() {
        let left = 20;
        let top = 20;
        try {
            const saved = JSON.parse(localStorage.getItem(POSITION_KEY));
            if (Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) {
                ({ left, top } = saved);
            }
        } catch (error) {
            console.warn('[Wołacz GLOBAL] Odczyt pozycji:', error);
        }
        setPosition(left, top);
    }

    handle.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag) return;
        dragged = false;
        event.preventDefault();
        event.stopPropagation();
        const rect = panel.getBoundingClientRect();
        drag = {
            id: event.pointerId, offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top, left: rect.left, top: rect.top,
        };
        handle.setPointerCapture(event.pointerId);
        handle.style.cursor = 'grabbing';
    });
    handle.addEventListener('pointermove', event => {
        if (!drag || drag.id !== event.pointerId) return;
        event.preventDefault();
        event.stopPropagation();
        if (Math.hypot(event.clientX - drag.left - drag.offsetX, event.clientY - drag.top - drag.offsetY) > 4) dragged = true;
        setPosition(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
    });
    function finishDrag(event) {
        if (!drag || drag.id !== event.pointerId) return;
        event.stopPropagation();
        if (event.type === 'pointercancel') setPosition(drag.left, drag.top);
        else savePosition();
        drag = null;
        handle.style.cursor = 'grab';
        if (handle.hasPointerCapture(event.pointerId)) {
            handle.releasePointerCapture(event.pointerId);
        }
    }
    handle.addEventListener('pointerup', finishDrag);
    handle.addEventListener('pointercancel', finishDrag);
    handle.addEventListener('lostpointercapture', () => {
        drag = null;
        handle.style.cursor = 'grab';
    });
    function expandFromIcon() {
        handle.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}));
    }
    handle.addEventListener('click', event => {
        event.stopPropagation();
        if (compact && !dragged) expandFromIcon();
    });
    handle.addEventListener('keydown', event => {
        if (!compact || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault(); expandFromIcon();
    });
    window.addEventListener('resize', () => {
        setPosition(parseFloat(panel.style.left), parseFloat(panel.style.top));
        savePosition();
    });

    function prepare() {
        const engine = window.Engine || null;
        const mapId = engine?.map?.d?.id ?? engine?.map?.id ?? window.map?.id;
        if (mapId == null) throw new Error('Oczekiwanie na dane mapy.');
        if (!Object.hasOwn(MAPY, String(mapId))) {
            throw new Error(`Brak wołania dla mapy ${mapId}.`);
        }

        const members = engine?.party?.getMembers?.();
        const count = members == null ? 0 : members.size;
        if (!Number.isInteger(count) || count < 0 || count > LIMIT_GRUPY) {
            throw new Error('Brak poprawnych danych grupy.');
        }
        if (typeof window._g !== 'function') {
            throw new Error('Oczekiwanie na czat gry.');
        }
        const displayedCount = count >= 2 && count <= 7 ? count + 2 : count === 8 ? 9 : count;
        const groupText = count <= 1 ? 'Zapraszam!' : `${displayedCount}/${LIMIT_GRUPY}`;
        return { message: `${MAPY[mapId]} ${groupText}` };
    }

    function update() {
        try {
            const { message } = prepare();
            button.textContent = `Wołaj: ${message}`;
            button.title = `Wyślij tę wiadomość na kanał ${KANAL.toUpperCase()}`;
            button.disabled = Date.now() - lastAttempt < PRZERWA_MS;
        } catch (error) {
            button.textContent = 'Wołacz niedostępny';
            button.title = error.message;
            button.disabled = true;
        }
        button.style.opacity = '1';
        button.style.cursor = button.disabled ? 'default' : 'pointer';
    }

    function notify(text, duration = 0) {
        clearTimeout(notificationTimer);
        notificationTimer = null;
        status.textContent = text;
        status.style.display = text && !compact ? 'block' : 'none';
        if (text && duration > 0) {
            notificationTimer = setTimeout(() => {
                status.textContent = '';
                status.style.display = 'none';
                notificationTimer = null;
            }, duration);
        }
    }

    button.addEventListener('click', () => {
        if (Date.now() - lastAttempt < PRZERWA_MS) return;
        try {
            const { message } = prepare();
            lastAttempt = Date.now();
            window._g(`chat&channel=${KANAL}`, null, { c: message });
            notify('Wysłano.', 5000);
        } catch (error) {
            notify(error.message);
            console.warn('[Wołacz GLOBAL]', error);
        }
        update();
    });

    update();
    applyCompact();
    restorePosition();
    setInterval(update, 500);
    }
    if (!mountWhenReady()) {
        let attempts = 0;
        const wait = setInterval(() => {
            if (mountWhenReady() || ++attempts >= 600) clearInterval(wait);
        }, 100);
        window.addEventListener('pagehide', () => clearInterval(wait), {once:true});
    }
})();

}});





