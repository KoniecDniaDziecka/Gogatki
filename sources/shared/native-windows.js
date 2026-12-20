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
