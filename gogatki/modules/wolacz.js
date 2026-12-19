// GOGATKI-NATIVE-WINDOWS-BEGIN
// Gogatki native windows. Uses Margonem/MargoLab DOM classes; game and theme CSS own the skin.
(() => {
 'use strict';
 const w=unsafeWindow,doc=w.document;
 if(w.GogatkiWindows?.version>=1)return;
 const surfaces=new WeakMap(),styled=new WeakMap(),decorated=new WeakSet();let serial=0;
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
     let geometry='',appearance='';
     for(const property of rule.style){
      const value=rule.style.getPropertyValue(property),priority=rule.style.getPropertyPriority(property);
      if(cosmetic.test(property)){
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
 function frame(host,panel){
  let header=panel.querySelector(':scope > header,:scope > .header-label-positioner');
  if(!header&&host.id==='wolacz-global-panel'){
   header=doc.createElement('header');header.className='gogatki-legacy-header';header.innerHTML='<strong>Wołacz Kolosy</strong>';panel.append(header);
   header.addEventListener('pointerdown',event=>{if(event.button===0&&!event.target.closest('button'))panel.querySelector(legacy[host.id].control)?.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:event.pointerId,button:event.button,clientX:event.clientX,clientY:event.clientY}))});
  }
  if(!header||header.tagName==='STYLE')return;
  const compact=isCompact(host,panel);
  for(const name of ['c-window','border-window','transparent','ml-window'])panel.classList.toggle(name,!compact);
  addClasses(panel,'gogatki-native-window');panel.dataset.opacityLvl='3';
  header.classList.toggle('header-label-positioner',!compact);addClasses(header,'gogatki-native-header');
  if(!decorated.has(panel)){
   decorated.add(panel);
   const title=header.querySelector('strong,b,h2,.title,.name,[id*="title"],[data-name]');
   if(title){
    const label=doc.createElement('div');label.className='header-label gogatki-native-title';
    const left=doc.createElement('div'),right=doc.createElement('div');left.className='left-decor';right.className='right-decor';
    title.before(label);label.append(left,right,title);addClasses(title,'text');title.setAttribute('name',title.textContent.trim());
   }
   const content=panel.querySelector(':scope > main,:scope > .content');
   if(content)addClasses(content,'content','inner-content');
   let button=header.querySelector('.close,[data-close],[aria-label="Zamknij"]');
   if(!button){
    button=doc.createElement('button');button.type='button';button.setAttribute('aria-label','Zamknij okno dodatku');
    button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();close(host,panel,header)});
   }
   addClasses(button,'close-button');button.innerHTML='<div class="ie-icon ie-icon-close"></div>';
   for(const type of ['pointerdown','mousedown'])button.addEventListener(type,event=>event.stopPropagation());
   const corner=doc.createElement('div');corner.className='close-button-corner-decor gogatki-native-close';header.append(corner);corner.append(button);
   for(const name of ['border-image','c-window__bottom-bar']){const decoration=doc.createElement('div');decoration.className=name;decoration.setAttribute('aria-hidden','true');if(name==='c-window__bottom-bar')decoration.innerHTML='<div class="interface-element-bottom-bar-background-stretch"></div>';panel.append(decoration)}
  }
  for(const node of panel.querySelectorAll('button,[role="button"],input,textarea,select')){
   if(node.matches('input[type="checkbox"]')){
    const parent=node.closest('label,.checkbox-custom');if(parent)addClasses(parent,'checkbox-custom','c-checkbox');
   }else if(node.matches('input:not([type="button"]),textarea,select'))addClasses(node,'default');
   else if(!header.contains(node)&&!node.classList.contains('item-slot'))addClasses(node,'bck','button','small',...(node.matches('.red,.danger')?[]:['green']));
  }
  if(!compact)for(const node of [panel,header,...panel.querySelectorAll('button,input,textarea,select')]){
   for(const property of [...node.style])if(cosmetic.test(property)&&(palette.test(node.style.getPropertyValue(property))||[panel,header].includes(node)&&/^(?:background.*|border.*|box-shadow|color|font.*)$/.test(property)))node.style.removeProperty(property);
  }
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
   const text=style.textContent;if(styled.get(style)===text||text.includes('html[data-cyberpunk')||text.length>90000)continue;
   if(Object.keys(legacy).some(id=>text.includes('#'+id))){const next=styleText(text,{id:'gogatki-native-legacy'},false);style.textContent=next;styled.set(style,next)}
  }
 }
 function scanLegacy(){legacyStyles();for(const panel of doc.querySelectorAll(selector))frame(panel,panel)}
 const fallback=doc.createElement('style');fallback.dataset.gogatkiNativeBase='';fallback.textContent=`
 @layer gogatki-native-fallback {
  .gogatki-native-window{font:12px/1.35 Arial,sans-serif;color:#d4d4d4;background:#171717;border:1px solid #888;border-radius:4px}
  .gogatki-native-window .header-label .text{font-size:11px;color:#e5dfc2}
  .gogatki-native-window input[type=checkbox]{appearance:auto;accent-color:#6e9b2b}
  .gogatki-native-window .bck.button{color:#e5dfc2;background:#263514;border:1px solid #82925b;border-radius:4px}
 }
 [data-gogatki-surface]{display:contents}
 .gogatki-native-window{box-sizing:border-box;isolation:isolate}
 #wolacz-global-panel:not([data-compact="true"]){padding-top:26px}
 #wolacz-global-panel > .gogatki-legacy-header{position:absolute;inset:0 0 auto;height:26px}
 #wolacz-global-panel[data-compact="true"] > .gogatki-legacy-header{display:none!important}
 [data-gogatki-surface] > .gogatki-native-window{position:relative}
 .gogatki-native-header{position:relative;z-index:2;box-sizing:border-box;min-height:26px;flex-shrink:0}
 .gogatki-native-window > .content{position:relative;z-index:1}
 .gogatki-native-header > .header-label{pointer-events:none;position:absolute;inset:0 28px;display:flex;align-items:center;justify-content:center;overflow:hidden}
 .gogatki-native-header > .header-label .text{position:static;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;margin:0;padding:0;pointer-events:none}
 .gogatki-native-header > .header-label :is([role="button"],[tabindex],a){pointer-events:auto}
 .gogatki-native-header > button{position:relative;z-index:2;flex-shrink:0}
 .gogatki-native-header .gogatki-native-close{position:absolute;right:3px;top:3px;z-index:3;display:flex;align-items:center;justify-content:center;width:22px;height:22px}
 .gogatki-native-close > .close-button{display:grid;place-items:center;flex:none;width:22px;height:22px;padding:0;min-height:0;cursor:pointer}
 .gogatki-native-window > .border-image,.gogatki-native-window > .c-window__bottom-bar{pointer-events:none;z-index:-1}
 .gogatki-native-window.collapsed .gogatki-native-title,[data-compact="true"] .gogatki-native-title{display:contents!important}
 .gogatki-native-window.collapsed .gogatki-native-title > :is(.left-decor,.right-decor),[data-compact="true"] .gogatki-native-title > :is(.left-decor,.right-decor),
 .gogatki-native-window.collapsed .gogatki-native-close,.gogatki-native-window.collapsed > .border-image,.gogatki-native-window.collapsed > .c-window__bottom-bar,
 [data-compact="true"] .gogatki-native-close,[data-compact="true"] > .border-image,[data-compact="true"] > .c-window__bottom-bar{display:none!important}
 .gogatki-native-window [hidden]{display:none!important}
 `;
 function install(){(doc.head||doc.documentElement).append(fallback);scanLegacy();let pending=false;const observer=new w.MutationObserver(records=>{
  if(pending||!records.some(r=>r.type==='attributes'||r.target.nodeName==='STYLE'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.tagName==='STYLE'||n.matches?.(selector)||n.querySelector?.(selector)))))return;
  pending=true;w.queueMicrotask(()=>{pending=false;scanLegacy()});
 });observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-compact']});w.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 w.GogatkiWindows=Object.freeze({version:1,createSurface,root,hasFocus:host=>!!host&&(doc.activeElement===host||host.contains(doc.activeElement))});
 if(doc.documentElement)install();else doc.addEventListener('DOMContentLoaded',install,{once:true});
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





