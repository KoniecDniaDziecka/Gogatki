// ==UserScript==
// @name         Gogatki — panel dodatków
// @namespace    gogatek.local
// @version      0.9.19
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
// Gogatki native windows. Uses Margonem/MargoLab DOM classes; game and theme CSS own the skin.
(() => {
 'use strict';
 const w=unsafeWindow,doc=w.document;
 if(w.GogatkiWindows?.version>=4)return;
 const surfaces=new WeakMap(),styled=new WeakMap(),frames=new WeakMap();let serial=0;
 const legacy={
  'standalone-fullmetal':{control:'[data-min]',event:'contextmenu'},
  'standalone-loot-filter':{control:'[data-settings]',event:'click'},
  'wolacz-global-panel':{control:'[aria-label="Uchwyt do przesuwania przycisku"]',event:'contextmenu'}
 };
 const selector=Object.keys(legacy).map(id=>'#'+id).join(',');
 const cosmetic=/^(?:all|color|background(?:-.+)?|border(?:-.+)?|box-shadow|text-shadow|font(?:-.+)?|letter-spacing|accent-color|appearance|-webkit-appearance|-webkit-text-.+|scrollbar-color|color-scheme|content|fill|stroke)$/;
 const palette=/#(?:171b20|252b31|668298|12c9bd|c7d0d9|b1c0cb|38566c|6d879a|171719\w*|dce6ee|c0ced8|edf3f7|eee)(?![\da-f])/i;
 function root(host){return host?.__gogatkiSurface||host?.shadowRoot||null}
 function addClasses(node,...names){const missing=names.filter(name=>!node.classList.contains(name));if(missing.length)node.classList.add(...missing)}
 function styleText(text,host,scoped){
  const sheet=new w.CSSStyleSheet();try{sheet.replaceSync(text)}catch{return ''}
  const hostSelector='#'+w.CSS.escape(host.id),surfaceSelector=hostSelector+' > [data-gogatki-surface]';
  function rules(list){let layout='',skin='';
   for(const rule of list){
    if(rule.type===w.CSSRule.STYLE_RULE){
     if(/(?:input|\.info-icon)[^,{]*::?(?:before|after)/.test(rule.selectorText))continue;
     let selected=rule.selectorText;
     if(scoped)selected=selected.split(/,(?![^()]*\))/).map(part=>{
      part=part.trim();if(part.includes(hostSelector))return part;if(part.includes(':host'))return part.replace(/:host\(([^)]+)\)/g,hostSelector+'$1').replaceAll(':host',hostSelector);
      return surfaceSelector+' '+part;
     }).join(',');
     // Addon rules never style the native header or its controls.
     const exclusion=':not([data-gogatki-native-chrome], [data-gogatki-native-chrome] *)';
     selected=selected.split(/,(?![^()]*\))/).map(part=>part.includes('data-gogatki-native-chrome')?part:part.replace(/(::[\w-]+(?:\([^)]*\))?)?$/,exclusion+'$1')).join(',');
     let geometry='',appearance='';
     for(const property of rule.style){
      const value=rule.style.getPropertyValue(property),priority=rule.style.getPropertyPriority(property);
      if(cosmetic.test(property)||!/(?:collapsed|data-compact)/.test(rule.selectorText)&&/(?:^|[ >])header(?:$|[ .:#>])|\.settings-header/.test(rule.selectorText)&&/^(?:height|min-height|max-height|padding.*|display|align-items|justify-content|gap)$/.test(property)){
       if(/input(?:\[type[=\s"']*checkbox|:checked)/.test(rule.selectorText))continue;
       if(property!=='all')appearance+=property+':'+value+';';
      }else geometry+=property+':'+value+(priority?'!important':'')+';';
     }
     if(geometry)layout+=selected+'{'+geometry+'}';
     if(appearance){if(/\.launcher|\.gear|#gear|\.q-control|\.strategy-control|\.auto-active|\.collapsed/.test(rule.selectorText))layout+=selected+'{'+appearance+'}';else skin+=selected+'{'+appearance+'}'}
    }else if(rule.type===w.CSSRule.MEDIA_RULE||rule.type===w.CSSRule.SUPPORTS_RULE){
     const nested=rules(rule.cssRules),at=rule.cssText.slice(0,rule.cssText.indexOf('{'));
     if(nested.layout)layout+=at+'{'+nested.layout+'}';if(nested.skin)skin+=at+'{'+nested.skin+'}';
    }else layout+=rule.cssText;
   }return{layout,skin};
  }
  const result=rules(sheet.cssRules);
  return '@layer gogatki-native-layout-skin {'+result.skin+'}\n'+result.layout;
 }
 function scopeStyles(surface,host){
  for(const style of surface.querySelectorAll('style')){
   if(styled.get(style)===style.textContent)continue;
   const next=styleText(style.textContent,host,true);style.textContent=next;styled.set(style,next);
  }
 }
 function isCompact(host,panel){return panel.classList.contains('collapsed')||host.dataset.compact==='true'}
 function close(host,panel,header){
  const overrides={
   'smart-autofight-standalone':{control:'.q-control',event:'click'},
   'gogatki-proximity-build':{control:'.gear',event:'click'},
   'gogatki-mapa-plus-settings':{control:'.toggle',event:'click'},
   'spell-trigger-battle-queue':{host:doc.getElementById('spell-trigger-standalone'),control:'.strategy-control',event:'contextmenu'}
  };
  const config=overrides[host.id]||legacy[host.id]||{},owner=config.host||host;
  const controlSelector=config.control||'.gear,#gear,.q-control,.strategy-control,.control,[data-settings]';
  const control=(root(owner)||owner).querySelector(controlSelector);
  if(control){
   const type=config.event||'contextmenu';
   control.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true}));
  }else if(panel.matches('[role="dialog"]')||host.id.includes('claim'))host.hidden=true;
  else host.hidden=true;
 }
 const OPACITY_KEY='gogatki:windows:opacity:v1';
 let opacityValues={};
 try{const value=typeof GM_getValue==='function'?GM_getValue(OPACITY_KEY,{}):w.GM_getValue?.(OPACITY_KEY,{});if(value&&typeof value==='object'&&!Array.isArray(value))opacityValues={...value}}catch{}
 function setOpacity(host,panel,state,level,persist=false){
  state.level=level;panel.dataset.opacityLvl=String(level);
  const art=panel.querySelector(':scope > .border-image');if(art)art.style.opacity=String(level/5);
  state.opacity.setAttribute('aria-label','Przezroczystość okna: '+Math.round((1-level/5)*100)+'%');
  state.opacity.title='Przezroczystość: '+Math.round((1-level/5)*100)+'% · kliknij, aby zmienić';
  if(persist){opacityValues[host.id]=level;try{if(typeof GM_setValue==='function')GM_setValue(OPACITY_KEY,{...opacityValues});else w.GM_setValue?.(OPACITY_KEY,{...opacityValues})}catch{}}
 }
 function contentFor(panel,state){
  if(state.body?.isConnected||state.body&&panel.contains(state.body))return state.body;
  const body=panel.querySelector(':scope > main,:scope > .drawer,:scope > .list');
  if(!body)return null;
  body.classList.remove('content','inner-content');addClasses(body,'lf-content');
  const content=doc.createElement('div'),inner=doc.createElement('div');content.className='content content--padding-md gogatki-native-content';inner.className='inner-content';
  body.before(content);content.append(inner);inner.append(body);state.body=body;state.content=content;return body;
 }
 function frame(host,panel){
  let header=panel.querySelector(':scope > header,:scope > .header-label-positioner');
  if(!header&&host.id==='wolacz-global-panel'){
   header=doc.createElement('header');header.className='gogatki-legacy-header';header.innerHTML='<strong>Wołacz Kolosy</strong>';panel.append(header);
   header.addEventListener('pointerdown',event=>{if(event.button===0&&!event.target.closest('button,[role="button"]'))panel.querySelector(legacy[host.id].control)?.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:event.pointerId,button:event.button,clientX:event.clientX,clientY:event.clientY}))});
  }
  if(!header||header.tagName==='STYLE')return;
  const compact=isCompact(host,panel);
  for(const name of ['c-window','border-window','transparent','ml-window','ui-draggable'])panel.classList.toggle(name,!compact);
  addClasses(panel,'gogatki-native-window');
  for(const name of ['header-label-positioner','gogatki-native-header'])if(header.classList.contains(name))header.classList.remove(name);addClasses(header,'gogatki-source-header');
  let state=frames.get(panel);
  if(!state){
   // Reuse live controls when upgrading an already loaded userscript.
   const oldTitle=header.querySelector('.gogatki-native-title');if(oldTitle){const text=oldTitle.querySelector('.text');if(text)oldTitle.before(text);oldTitle.remove()}
   for(const node of panel.querySelectorAll(':scope > .border-image,:scope > .c-window__bottom-bar'))node.remove();
   let button=header.querySelector('.close-button,.close,[data-close],[aria-label="Zamknij"]');
   const oldCorner=header.querySelector('.gogatki-native-close');if(oldCorner){if(button)oldCorner.before(button);oldCorner.remove()}
   const sources=[...header.querySelectorAll('button,label:has(input),input,select')].filter(node=>node!==button&&(!node.closest('label')||node.tagName==='LABEL'));
   const chrome=doc.createElement('div');chrome.className='header-label-positioner gogatki-native-header';chrome.dataset.gogatkiNativeChrome='';header.prepend(chrome);
   const title=header.querySelector('strong,b,h2,.title,.name,[id*="title"],[data-name]');
   let caption=null;if(title){addClasses(title,'gogatki-native-source-title');const label=doc.createElement('div');label.className='header-label gogatki-native-title';const left=doc.createElement('div'),right=doc.createElement('div');left.className='left-decor';right.className='right-decor';caption=doc.createElement('div');caption.className='text';caption.textContent=title.textContent;caption.setAttribute('name',title.textContent.trim());label.append(left,right,caption);chrome.append(label)}
   if(!button){button=doc.createElement('button');button.type='button';button.setAttribute('aria-label','Zamknij okno dodatku');button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();close(host,panel,header)})}
   addClasses(button,'close-button');button.innerHTML='<div class="ie-icon ie-icon-close"></div>';
   for(const type of ['pointerdown','mousedown'])button.addEventListener(type,event=>event.stopPropagation());
   const corner=doc.createElement('div');corner.className='close-button-corner-decor gogatki-native-close';chrome.append(corner);corner.append(button);
   const tools=doc.createElement('div');tools.className='transparent-window-buttons-menu gogatki-native-tools';tools.dataset.gogatkiNativeChrome='';
   const opacity=doc.createElement('div');opacity.className='increase-opacity';opacity.setAttribute('role','button');opacity.tabIndex=0;
   const drag=doc.createElement('div');drag.className='draggable-window-element ui-draggable-handle';drag.title='Przeciągnij, aby przesunąć okno';drag.setAttribute('aria-label','Przesuń okno');
   tools.append(opacity);panel.append(tools);chrome.prepend(drag);
   const controls=doc.createElement('div');controls.className='window-controlls gogatki-window-controls';
   for(const source of sources)addClasses(source,'gogatki-native-source-control');
   const level=Number.isInteger(opacityValues[host.id])&&opacityValues[host.id]>=0&&opacityValues[host.id]<=5?opacityValues[host.id]:5;
   state={level,opacity,controls,sources,header,chrome,title,caption,body:null,content:null};frames.set(panel,state);
   const change=event=>{event.preventDefault();event.stopPropagation();setOpacity(host,panel,state,(state.level+1)%6,true)};
   opacity.addEventListener('click',change);opacity.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' ')change(event)});
   for(const type of ['pointerdown','mousedown','contextmenu','dblclick'])opacity.addEventListener(type,event=>{event.stopPropagation();if(type==='contextmenu'||type==='dblclick')event.preventDefault()});
   if(host.id==='gogatek-panel'){const version=header.querySelector('.version');if(version)panel.querySelector(':scope > footer')?.prepend(version)}
   const art=doc.createElement('div');art.className='border-image';art.dataset.gogatkiNativeChrome='';art.setAttribute('aria-hidden','true');panel.append(art);
   const bottom=doc.createElement('div');bottom.className='c-window__bottom-bar';bottom.dataset.gogatkiNativeChrome='';bottom.setAttribute('aria-hidden','true');bottom.innerHTML='<div class="interface-element-bottom-bar-background-stretch"></div>';panel.append(bottom);
  }
  if(state.caption&&state.caption.textContent!==state.title.textContent){state.caption.textContent=state.title.textContent;state.caption.setAttribute('name',state.title.textContent.trim())}
  const body=contentFor(panel,state);
  if(compact){for(const source of state.sources)if(source.parentNode!==header)header.append(source);state.controls.remove()}
  else if(state.sources.length&&body){const target=body.hidden?state.content.querySelector('.inner-content'):body;if(state.controls.parentNode!==target)target.prepend(state.controls);for(const source of state.sources)if(source.parentNode!==state.controls)state.controls.append(source)}
  setOpacity(host,panel,state,state.level);
  for(const node of panel.querySelectorAll('button,[role="button"],input,textarea,select')){
   if(node.closest('[data-gogatki-native-chrome]')){for(const name of ['bck','button','small','green'])if(node.classList.contains(name))node.classList.remove(name);continue}
   if(node.matches('input[type="checkbox"]')){const parent=node.closest('label,.checkbox-custom');if(parent)addClasses(parent,'checkbox-custom','c-checkbox')}
   else if(node.matches('input:not([type="button"]),textarea,select'))addClasses(node,'default');
   else if(!header.contains(node)&&!node.classList.contains('item-slot'))addClasses(node,'bck','button','small',...(node.matches('.red,.danger')?[]:['green']));
  }
  if(!compact)for(const node of [panel,header,...panel.querySelectorAll('button,input,textarea,select')])for(const property of [...node.style])if(cosmetic.test(property)&&(palette.test(node.style.getPropertyValue(property))||[panel,header].includes(node)&&/^(?:background.*|border.*|box-shadow|color|font.*)$/.test(property)))node.style.removeProperty(property);
 }
 function normalize(surface,host){
  scopeStyles(surface,host);
  const panel=surface.querySelector(':scope > .panel,:scope > section,:scope > [role="dialog"],:scope > .box');
  if(panel)frame(host,panel);
 }
 function createSurface(host){
  if(surfaces.has(host))return surfaces.get(host);
  if(!host.id)host.id='gogatki-native-host-'+(++serial);
  const surface=doc.createElement('div');surface.dataset.gogatkiSurface='';surface.host=host;
  surface.getElementById=id=>surface.querySelector('#'+w.CSS.escape(id));host.__gogatkiSurface=surface;
  const html=Object.getOwnPropertyDescriptor(w.Element.prototype,'innerHTML');
  Object.defineProperty(surface,'innerHTML',{get(){return html.get.call(this)},set(value){
   const template=doc.createElement('template');template.innerHTML=value;
   for(const style of template.content.querySelectorAll('style')){style.textContent=styleText(style.textContent,host,true);styled.set(style,style.textContent)}
   html.set.call(this,template.innerHTML);
   for(const style of this.querySelectorAll('style'))styled.set(style,style.textContent);
   normalize(this,host);
  }});
  host.append(surface);surfaces.set(host,surface);
  let pending=false;
  const observer=new w.MutationObserver(()=>{if(!pending){pending=true;w.queueMicrotask(()=>{pending=false;normalize(surface,host)})}});
  observer.observe(surface,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  return surface;
 }
 function legacyStyles(){
  for(const style of doc.querySelectorAll('style')){
   const text=style.textContent;if(style.hasAttribute('data-gogatki-native-base')||styled.get(style)===text||text.includes('html[data-cyberpunk')||text.length>90000)continue;
   if(Object.keys(legacy).some(id=>text.includes('#'+id))){const next=styleText(text,{id:'gogatki-native-legacy'},false);style.textContent=next;styled.set(style,next)}
  }
 }
 function scanLegacy(){legacyStyles();for(const panel of doc.querySelectorAll(selector))frame(panel,panel)}
 const fallback=doc.querySelector('style[data-gogatki-native-base]')||doc.createElement('style');fallback.dataset.gogatkiNativeBase='';fallback.textContent=`
 @layer gogatki-native-fallback {
  .gogatki-native-window{font:12px/1.35 Arial,sans-serif;color:#d4d4d4;background:#171717;border:1px solid #888;border-radius:4px}
  .gogatki-native-window .header-label .text{font-size:11px;color:#e5dfc2}.gogatki-native-header{height:24px}
  .gogatki-native-window input[type=checkbox]{appearance:auto;accent-color:#6e9b2b}
  .gogatki-native-window .bck.button{color:#e5dfc2;background:#263514;border:1px solid #82925b;border-radius:4px}
 }
 [data-gogatki-surface]{display:contents}
 .gogatki-native-window{box-sizing:border-box;isolation:isolate}
 [id="wolacz-global-panel"]:not([data-compact="true"]){padding-top:24px}
 [id="wolacz-global-panel"] > .gogatki-legacy-header{position:absolute;inset:0 0 auto;height:24px}
 [id="wolacz-global-panel"][data-compact="true"] > .gogatki-legacy-header{display:none!important}
 [data-gogatki-surface] > .gogatki-native-window{position:relative}
 .gogatki-native-header{position:relative;z-index:2;box-sizing:border-box;flex-shrink:0}
 .gogatki-native-window.c-window > .gogatki-source-header{display:block!important;position:relative!important;height:auto!important;min-height:0!important;max-height:none!important;padding:0!important;margin:0!important;border:0!important;background:none!important}
 .gogatki-native-window.c-window > .gogatki-source-header > :not(.gogatki-native-header){display:none!important}
 .gogatki-native-content{position:relative;z-index:1;padding:0!important}
 .gogatki-native-content > .inner-content{position:relative}
 @layer gogatki-native-fallback {
 .gogatki-native-header > .header-label{pointer-events:none;position:absolute;inset:0 44px;display:flex;align-items:center;justify-content:center;overflow:hidden}
 .gogatki-native-header > .header-label .text{position:static;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;margin:0;padding:0;pointer-events:none}
 .gogatki-native-header > .header-label :is([role="button"],[tabindex],a){pointer-events:auto}
 }
 .gogatki-native-header > .icon{display:none}
 .gogatki-native-tools{position:absolute!important;left:2px!important;top:2px!important;right:auto!important;bottom:auto!important;z-index:3;display:flex!important;align-items:center;padding:0!important;margin:0!important}
 .gogatki-native-tools > .increase-opacity{display:block!important;visibility:visible!important;pointer-events:auto!important;opacity:1!important;position:relative!important;inset:auto!important;box-sizing:border-box!important;width:18px!important;height:18px!important;flex:none;cursor:pointer}
 .gogatki-native-header > .draggable-window-element{position:absolute!important;left:24px!important;right:auto!important;top:50%!important;transform:translateY(-50%);width:18px!important;height:18px!important;cursor:move;z-index:3}
 .gogatki-native-tools > .increase-opacity:focus-visible{outline:2px solid currentColor;outline-offset:1px}
 .gogatki-native-header .gogatki-native-close{position:absolute;right:2px;top:50%;transform:translateY(-50%);z-index:3;display:flex;align-items:center;justify-content:center;width:20px;height:20px}
 .gogatki-native-close > .close-button{display:grid;place-items:center;flex:none;box-sizing:border-box!important;width:20px!important;height:20px!important;min-width:0!important;min-height:0!important;max-width:20px!important;max-height:20px!important;padding:0!important;margin:0!important;border:0;background-color:transparent;cursor:pointer}
 .gogatki-window-controls{display:flex;align-items:center;justify-content:flex-end;gap:4px;padding:0 0 5px}
 .gogatki-window-controls button.gogatki-native-source-control{flex:none;max-width:28px;max-height:28px}
 .gogatki-native-window > .border-image{position:absolute;inset:0;display:block;width:auto;height:auto;pointer-events:none;z-index:0}
 .gogatki-native-window > .c-window__bottom-bar{pointer-events:none;z-index:0}
 [id="gogatki-gift-claim"] .lf-content{font-size:12px;line-height:1.4}
 [id="gogatki-gift-claim"] .lf-content :is(p,button){font-size:inherit;line-height:inherit}
 .gogatki-native-window.collapsed .gogatki-native-title,[data-compact="true"] .gogatki-native-title{display:contents!important}
 .gogatki-native-window.collapsed .gogatki-native-title > :is(.left-decor,.right-decor),[data-compact="true"] .gogatki-native-title > :is(.left-decor,.right-decor),
 .gogatki-native-window.collapsed :is(.gogatki-native-header,.gogatki-native-close,.gogatki-native-tools,.gogatki-native-content,.draggable-window-element),.gogatki-native-window.collapsed > .border-image,.gogatki-native-window.collapsed > .c-window__bottom-bar,
 [data-compact="true"] :is(.gogatki-native-header,.gogatki-native-close,.gogatki-native-tools,.gogatki-native-content,.draggable-window-element),[data-compact="true"] > .border-image,[data-compact="true"] > .c-window__bottom-bar{display:none!important}
 .gogatki-native-window [hidden]{display:none!important}
 `;
 function install(){(doc.head||doc.documentElement).append(fallback);scanLegacy();let pending=false;const observer=new w.MutationObserver(records=>{
  if(pending||!records.some(r=>r.type==='attributes'||r.target.nodeName==='STYLE'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.tagName==='STYLE'||n.matches?.(selector)||n.querySelector?.(selector)))))return;
  pending=true;w.queueMicrotask(()=>{pending=false;scanLegacy()});
 });observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-compact']});w.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 w.GogatkiWindows=Object.freeze({version:4,createSurface,root,hasFocus:host=>!!host&&(doc.activeElement===host||host.contains(doc.activeElement))});
 if(doc.documentElement)install();else doc.addEventListener('DOMContentLoaded',install,{once:true});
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
        section{position:absolute;top:calc(100% + 5px);right:0;width:540px;max-width:calc(100vw - 16px);overflow-y:auto;background:#171b20!important;border:1px solid #668298;border-radius:4px;box-shadow:0 6px 22px #0009;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#668298 #171b20}
        section::-webkit-scrollbar{width:8px;height:8px}section::-webkit-scrollbar-track,section::-webkit-scrollbar-corner{background:#171b20}
        section::-webkit-scrollbar-thumb{background:#668298;border:2px solid #171b20;border-radius:4px}section::-webkit-scrollbar-thumb:hover{background:#12c9bd}
        [hidden]{display:none!important}header{padding:5px 8px;background:#252b31;display:flex;align-items:center;justify-content:space-between}
        h2{margin:0;font-size:14px;font-weight:600;color:#edf3f7}small{font-size:11px;color:#b1c0cb;line-height:1.4}header button{display:flex;align-items:center;justify-content:center;border:0;background:none;color:#12c9bd;padding:3px}
        .list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:8px}.entry{display:flex;flex-direction:column;gap:6px;min-width:0}.row{display:flex;flex:1;gap:10px;padding:9px;align-items:center;border:1px solid #66829866;border-radius:4px;background:#252b31;cursor:pointer}.info{flex:1;min-width:0;overflow-wrap:anywhere}strong{display:block;margin-bottom:4px;font-size:13px;font-weight:600;color:#12c9bd}p{font-size:12px;line-height:1.45;font-weight:400;color:#c7d0d9;margin:0}
        .retry{background:#38566c;border:1px solid #6d879a;border-radius:3px;padding:4px 7px;font:12px Arial,sans-serif}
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
    root.querySelector('header button').addEventListener('click', () => { open(false); launcher.focus(); });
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

