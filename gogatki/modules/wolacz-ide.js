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
    tileStyle.textContent = ":root #e2-caller-panel[data-compact=\"true\"]{box-sizing:border-box;height:calc(__TILE_HEIGHT__ + 10px);min-height:0}:root #e2-caller-panel{background:#171b20!important;color:#dce6ee!important;opacity:1!important;filter:none!important;mix-blend-mode:normal!important;isolation:isolate;font-family:Arial,sans-serif!important;font-weight:400!important;font-style:normal!important}\n:root #e2-caller-panel,:root #e2-caller-panel *{font-family:Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}\n:root #e2-caller-panel header{background:#252b31!important}\n:root #e2-caller-panel{color:#dce6ee!important}\n:root #e2-caller-panel label,:root #e2-caller-panel .slot-label{color:#c0ced8!important}\n:root #e2-caller-panel legend,:root #e2-caller-panel strong,:root #e2-caller-panel header b{color:#edf3f7!important}\n:root #e2-caller-panel small{color:#b1c0cb!important}\n:root #e2-caller-panel input:not([type=\"checkbox\"]),:root #e2-caller-panel select,:root #e2-caller-panel textarea{color:#dce6ee!important}\n:root #e2-caller-panel input::placeholder,:root #e2-caller-panel textarea::placeholder{color:#8fa2b0!important;opacity:1}\n:root #e2-caller-panel button{color:#dce6ee!important}\n:root #e2-caller-panel header button:has(svg),:root #e2-caller-panel button:has(svg){display:inline-flex;align-items:center;justify-content:center;color:#12c9bd!important}\n:root #e2-caller-panel [aria-label^=\"Uchwyt\"]{color:#b1c0cb!important}\n:root #e2-caller-panel button svg{display:block;max-width:100%;max-height:100%;flex-shrink:0}\n:root #standalone-fullmetal [data-status]{color:#b1c0cb!important}\n:root #standalone-fullmetal [data-usage]{color:#c0ced8!important}\n:root #e2-caller-panel .e2-ide{color:#12c9bd!important}\n\n:root #e2-caller-panel label{font-size:12px!important;font-weight:400!important}\n:root #e2-caller-panel legend,:root #e2-caller-panel strong,:root #e2-caller-panel header b{font-weight:600!important}\n:root #e2-caller-panel input:not([type=\"checkbox\"]),:root #e2-caller-panel select,:root #e2-caller-panel textarea{font-size:12px!important;background:#1b242c}\n:root #e2-caller-panel{background:#171b20!important}\n:root #e2-caller-panel .e2-auto{font-size:11px!important}\n\n:root #e2-caller-panel label:has(>input[type=\"checkbox\"]){display:flex!important;align-items:center;gap:6px;line-height:1.4}\n:root #e2-caller-panel[data-compact=\"true\"] > .e2-auto{display:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\n:root #e2-caller-panel input[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]::before{content:none!important;display:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]::after{content:none!important;display:none!important}\n:root #e2-caller-panel input[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\n:root #e2-caller-panel input[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\n:root #e2-caller-panel input[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n".replaceAll('__TILE_HEIGHT__', tileHeight + 'px');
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
                gap:4px; padding:4px; min-height:38px; background:#171b20!important; color:#c7d0d9;
                border:1px solid #668298; border-radius:4px; box-shadow:0 4px 16px #0006;
                font:12px/1.3 Arial; box-sizing:border-box; width:242px; max-width:100vw; flex-wrap:wrap;
                max-height:100vh; overflow:auto; }
            #e2-caller-panel[data-compact="true"] > :not(.e2-handle):not(.e2-ide) { display:none; }
            :root div#e2-caller-panel[data-compact="true"] { gap:4px; width:max-content; }
            #e2-caller-panel * { box-sizing:border-box; }
            :root div#e2-caller-panel button { appearance:none; margin:0; padding:0 8px;
                border:1px solid #668298; border-radius:4px; background:#252b31;
                color:#12c9bd!important; font:12px/1 Arial; height:28px; min-height:28px; flex:none;
                display:flex; align-items:center; justify-content:center; cursor:pointer;
                text-shadow:none; box-shadow:none; transition:background .15s; }
            :root div#e2-caller-panel button:hover { background:#173838; border-color:#12c9bd; }
            #e2-caller-panel button:focus-visible, #e2-caller-panel input:focus-visible {
                outline:2px solid #12c9bd; outline-offset:2px; }
            :root div#e2-caller-panel button[data-enabled="false"] { opacity:1; color:#74838d!important; cursor:default; }
            :root div#e2-caller-panel button[data-enabled="false"]:hover { background:#252b31; border-color:#668298; }
            :root div#e2-caller-panel .e2-handle { padding:0; color:#b1c0cb; flex:none;
                width:18px; height:28px; border-radius:3px; background:#252b31;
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




