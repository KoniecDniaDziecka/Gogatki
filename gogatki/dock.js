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

// Gogatki dock, API v2. This file is fetched on every game reload.
// The main userscript owns its launcher; this file manages only the addon dock.
(() => {
    'use strict';
    const window = unsafeWindow;
    function createTileDock({onCleanup = () => {}} = {}) {
        const specs = [
            {id:'gogatki-stos-plus', name:'Stos+', control:'.gear', shadow:true, clickToOpen:true, icon:'stack'},
            {id:'gogatki-backpack', name:'Plecak', control:'.gear', shadow:true, clickToOpen:true},
            {id:'gogatki-depo-plus', name:'Depo+', control:'.gear', shadow:true, clickToOpen:true, icon:'bag'},
            {id:'standalone-free-gift', name:'Gift', gift:true},
            {id:'standalone-fullmetal', name:'Ulepa', control:'[data-min]'},
            {id:'gogatki-blogo-plus', name:'Błogo+', control:'.gear', shadow:true, clickToOpen:true, icon:'blessing'},
            {id:'gogatki-kupiec-plus', name:'Kupiec+', control:'.gear', shadow:true, clickToOpen:true, icon:'coins'},
            {id:'gogatki-item-tips', name:'Koszty ulepszeń', control:'.gear', shadow:true, clickToOpen:true},
            {id:'gogatki-dymek-plus', name:'Dymek+', control:'.gear', shadow:true, clickToOpen:true},
            {id:'gogatki-alerts', name:'Alerty+', control:'.gear', shadow:true, clickToOpen:true, icon:'bell'},
            {id:'gogatki-proximity-build', name:'Zestaw pod przeciwnika', control:'.gear', shadow:true, click:true, activeControl:true, activeEvent:'gogatki:toggle-active'},
            {id:'gogatki-mapa-plus', name:'Mapa+', control:'.open-map', click:true, icon:'map'},
            {id:'kamyki-overlay', name:'Kamyki', control:'button', activeControl:true, toggleOnly:true, toggleOnClick:true, icon:'pyramid'},
            {id:'standalone-loot-filter', name:'Lootfilter', control:'[data-settings]', click:true, activeControl:true, icon:'bag'},
            {id:'wolacz-global-panel', name:'Wołacz Kolosy', control:'[aria-label="Uchwyt do przesuwania przycisku"]', icon:'megaphone'},
            {id:'pvp-clan-notificator', name:'PVP Info', control:'[data-settings]'},
            {id:'spell-trigger-standalone', name:'Strategy', control:'.strategy-control', shadow:true, activeControl:true, toggleOnly:true, activeLabel:'okno kolejki', icon:'bolt'},
            {id:'wild-hunt-standalone', name:'Hunter+', control:'#gear', shadow:true, clickToOpen:true, doubleClickEvent:'gogatki:toggle-auto-attack', pinWhenAuto:true},
            {id:'anty-x', name:'Anty X', control:'.gear', shadow:true, clickToOpen:true},
            {id:'emergency-item-standalone', name:'Auto TP', control:'.gear', shadow:true},
            {id:'gogatki-auto-otchlan', name:'Otchłań+', control:'.control', shadow:true, clickToOpen:true},
            {id:'smart-autofight-standalone', name:'QF', control:'.q-control', shadow:true, click:true, activeControl:true, icon:'q'}
        ];
        const selector = specs.map(s => '#' + s.id).join(',');
        const entries = new Map();
        const key = 'gogatki:tile-dock:position:v1';
        const anchorKey = 'gogatki:tile-dock:anchor:v1';
        const layoutKey = 'gogatki:tile-dock:layout:v1';
        const collapsedKey = 'gogatki:tile-dock:collapsed:v1';
        let collapsed = false;
        try { collapsed = GM_getValue(collapsedKey, false) === true; } catch {}
        let vertical = false;
        try { vertical = GM_getValue(layoutKey, 'horizontal') === 'vertical'; } catch {}
        let preferred = {right:18, top:80};
        try {
            const saved = GM_getValue(key, null);
            if (Number.isFinite(saved?.right) && Number.isFinite(saved?.top)) preferred = saved;
        } catch {}
        let anchor = null, migrationTimer = null, legacySize = '';
        try {
            const saved = GM_getValue(anchorKey, null);
            if (Number.isFinite(saved?.right) && Number.isFinite(saved?.top)) anchor = {right:saved.right, top:saved.top};
        } catch {}
        const host = document.createElement('div');
        host.id = 'gogatki-tile-dock'; host.hidden = true;
        host.setAttribute('role', 'group');
        host.setAttribute('aria-label', 'Pasek dodatków');
        const root = host.attachShadow({mode:'open'});
        root.innerHTML = `<style>
            :host{all:initial;display:block;position:fixed;z-index:2147483647;width:max-content;max-width:calc(100vw - 16px);font:12px Arial,sans-serif;color:#c7d0d9}
            :host([hidden]){display:none!important}
            *{box-sizing:border-box}
            .bar{display:flex;align-items:flex-start;gap:4px;padding:4px;background:#171b20;border:1px solid #668298;border-radius:4px;box-shadow:0 4px 16px #0006}
            .grip{display:flex;align-items:center;justify-content:center;flex:none;width:18px;height:28px;padding:0;border:0;border-radius:3px;background:#252b31;color:#b1c0cb;cursor:move;touch-action:none}
            .grip:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
            .items{display:flex;align-items:flex-start;gap:4px;min-width:0;min-height:0}
            .persistent-tiles{display:flex;align-items:center;gap:4px}
            .gift-slot{display:flex;align-items:center;justify-content:center;flex:none;width:var(--gift-size,28px);height:28px;transform:translateY(var(--gift-offset,0px));overflow:visible}
            .tiles{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;min-height:0;max-width:calc(var(--tiles-max-width,calc(100vw - 54px)) - var(--gift-space,0px));max-height:var(--tiles-max-height,calc(100vh - 20px));overflow:auto}
            .gift-slot[hidden],.tiles[hidden],.persistent-tiles[hidden]{display:none!important}
            :host([data-direction="left"]) .bar{flex-direction:row-reverse}
            :host([data-orientation="vertical"]) .bar{flex-direction:column;align-items:center}
            :host([data-orientation="vertical"]) .grip{width:28px;height:18px}
            :host([data-orientation="vertical"]) .grip svg{transform:rotate(90deg)}
            :host([data-orientation="vertical"]) .items{flex-direction:column;align-items:center}
            :host([data-orientation="vertical"]) .persistent-tiles{flex-direction:column}
            :host([data-orientation="vertical"]) .gift-slot{width:28px;height:var(--gift-size,28px);transform:translateX(var(--gift-offset,0px))}
            :host([data-orientation="vertical"][data-direction="up"]) .bar{flex-direction:column-reverse}
            :host([data-orientation="vertical"]) .tiles{flex-direction:column;flex-wrap:nowrap;max-width:var(--tiles-max-width,calc(100vw - 26px));max-height:calc(var(--tiles-max-height,calc(100vh - 56px)) - var(--gift-space,0px))}
            :host([data-collapsed="true"]) .items{display:none!important}
            :host([data-collapsed="true"]) .grip{width:var(--tile,28px);height:var(--tile,28px);color:#12c9bd;cursor:pointer}
            :host([data-collapsed="true"]) .grip svg{transform:none}
            slot{display:contents}
        </style><div class="bar"><button class="grip" type="button" aria-label="Przesuń pasek zwiniętych dodatków" title="Przeciągnij pasek. Strzałki przesuwają go o 10 px."><svg viewBox="0 0 12 18" width="10" height="16" fill="currentColor" aria-hidden="true"><circle cx="4" cy="4" r="1"/><circle cx="8" cy="4" r="1"/><circle cx="4" cy="9" r="1"/><circle cx="8" cy="9" r="1"/><circle cx="4" cy="14" r="1"/><circle cx="8" cy="14" r="1"/></svg></button><div class="items" id="gogatki-dock-tiles"><div class="gift-slot" hidden><slot name="gift"></slot></div><div class="tiles"><slot></slot></div></div><div class="persistent-tiles" hidden><slot name="persistent"></slot></div></div>`;
        // Slotted light-DOM panels retain their existing scoped game styles.
        const style = document.createElement('style');
        style.textContent = `
            :root #gogatki-tile-dock > [data-gogatki-docked]{position:static!important;inset:auto!important;transform:none!important;float:none!important;margin:0!important;flex:0 0 auto!important;align-self:center;max-width:100%}
            :root #gogatki-tile-dock > [data-gogatki-docked]:not(#standalone-free-gift){display:none!important}
            :root #gogatki-tile-dock > #standalone-free-gift[data-gogatki-docked]{max-width:none!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle{all:initial;box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;flex:0 0 auto!important;align-self:center!important;width:var(--tile,28px)!important;height:var(--tile,28px)!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:4px!important;background:#252b31!important;color:#12c9bd!important;opacity:1!important;filter:none!important;box-shadow:none!important;font:12px/1 Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important;cursor:pointer;touch-action:manipulation}
            :root #gogatki-tile-dock > .gogatki-dock-toggle[data-active="false"]{color:#74838d!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle[data-active]{font-weight:bold!important;font-size:16px!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle[aria-expanded="true"]{border-color:#12c9bd!important;background:#173838!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle:focus-visible{outline:2px solid #12c9bd!important;outline-offset:2px}
            :root #gogatki-tile-dock > .gogatki-dock-toggle::before,:root #gogatki-tile-dock > .gogatki-dock-toggle::after{content:none!important;display:none!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle svg{display:block!important;width:18px!important;height:18px!important;color:#12c9bd!important;pointer-events:none!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle[data-active="false"] svg{color:#74838d!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle[data-auto-attack="true"]{border-color:#ff5964!important;background:#402429!important;color:#ff3b45!important}
            :root #gogatki-tile-dock > .gogatki-dock-toggle[data-auto-attack="true"] svg{color:#ff3b45!important}
        `;
        const giftSlot = root.querySelector('.gift-slot');
        const otherTiles = root.querySelector('.tiles');
        const persistentTiles = root.querySelector('.persistent-tiles');
        function updatePersistentTiles() {
            let visible = false;
            for (const entry of entries.values()) {
                if (!entry.button) continue;
                const pinned = collapsed && entry.spec.pinWhenAuto && entry.node.dataset.autoAttack === 'true';
                if (pinned) { entry.button.slot = 'persistent'; visible = true; }
                else entry.button.removeAttribute('slot');
            }
            persistentTiles.hidden = !visible;
        }
        let frame = 0, disposed = false, observer = null, resize = null;
        function destroy() {
            if (disposed) return;
            disposed = true;
            if (migrationTimer) clearTimeout(migrationTimer);
            if (frame) window.cancelAnimationFrame(frame);
            observer?.disconnect(); resize?.disconnect();
            entries.forEach(entry => { clearTimeout(entry.clickTimer); entry.observer.disconnect(); release(entry); });
            entries.clear();
            for (const type of ['pointerdown','mousedown']) document.removeEventListener(type, preventTileDrag, true);
            window.removeEventListener('resize', place);
            window.removeEventListener('pagehide', destroy);
            host.remove(); style.remove();
            if (window.__gogatkiTileDock?.destroy === destroy) delete window.__gogatkiTileDock;
        }
        // The loader can roll back a failed update before starting the cached version.
        onCleanup(destroy);
        document.head.append(style); document.body.append(host);
        function place() {
            if (host.hidden) return;
            if (!anchor) {
                // Convert the old outer-box position once initial modules have settled.
                const box = host.getBoundingClientRect();
                host.style.right = Math.max(0, Math.min(preferred.right, window.innerWidth - box.width)) + 'px';
                host.style.top = Math.max(0, Math.min(preferred.top, window.innerHeight - box.height)) + 'px';
                const size = box.width + ':' + box.height;
                if (size !== legacySize) {
                    legacySize = size;
                    if (migrationTimer) clearTimeout(migrationTimer);
                    migrationTimer = setTimeout(() => {
                        migrationTimer = null;
                        if (disposed || host.hidden || anchor) return;
                        anchor = gripPosition(); place(); save();
                    }, 300);
                }
                return;
            }
            const initial = grip.getBoundingClientRect();
            const x = Math.max(initial.width / 2 + 5, Math.min(window.innerWidth - initial.width / 2 - 5, window.innerWidth - anchor.right));
            const y = Math.max(initial.height / 2 + 5, Math.min(window.innerHeight - initial.height / 2 - 5, anchor.top));
            const tile = parseFloat(host.style.getPropertyValue('--tile')) || 28;
            // Keep the enlarged Gift visible at screen edges without moving the grip.
            const cross = vertical ? x : y;
            const crossLimit = vertical ? window.innerWidth : window.innerHeight;
            const giftHalf = (parseFloat(host.style.getPropertyValue('--gift-size')) || tile) / 2;
            const giftOffset = Math.max(giftHalf, Math.min(crossLimit - giftHalf, cross)) - cross;
            host.style.setProperty('--gift-offset', giftOffset + 'px');
            // Wrap/scroll away from the grip instead of moving it as the contents grow.
            const backwards = vertical ? window.innerHeight - y < tile + 32 && y > window.innerHeight / 2 : window.innerWidth - x < tile + 32 && x > window.innerWidth / 2;
            const direction = vertical ? (backwards ? 'up' : 'down') : (backwards ? 'left' : 'right');
            host.dataset.direction = direction;
            const maxWidth = vertical ? 2 * Math.min(x, window.innerWidth - x) : (backwards ? x : window.innerWidth - x) + initial.width / 2 + 5;
            const maxHeight = vertical ? (backwards ? y : window.innerHeight - y) + initial.height / 2 + 5 : window.innerHeight - y + initial.height / 2 + 5;
            host.style.maxWidth = maxWidth + 'px';
            host.style.setProperty('--tiles-max-width', Math.max(0, maxWidth - (vertical ? 10 : initial.width + 14)) + 'px');
            host.style.setProperty('--tiles-max-height', Math.max(0, maxHeight - (vertical ? initial.height + 14 : 10)) + 'px');
            const box = host.getBoundingClientRect();
            const handle = grip.getBoundingClientRect();
            host.style.right = (window.innerWidth - x - box.width + handle.left - box.left + handle.width / 2) + 'px';
            host.style.top = (y - handle.top + box.top - handle.height / 2) + 'px';
            if (collapsed) grip.querySelector('path')?.setAttribute('d', arrowPath());
        }
        function gripPosition() {
            const rect = grip.getBoundingClientRect();
            return {right:window.innerWidth - rect.left - rect.width / 2, top:rect.top + rect.height / 2};
        }
        function save() {
            try {
                if (anchor) GM_setValue(anchorKey, {...anchor});
                const rect = host.getBoundingClientRect();
                GM_setValue(key, {right:window.innerWidth - rect.right, top:rect.top});
            } catch {}
        }
        function compact(entry) {
            if (entry.spec.gift) return true;
            return entry.spec.shadow ? (entry.node.__gogatkiSurface || entry.node.shadowRoot)?.querySelector('.panel')?.classList.contains('collapsed') : entry.node.dataset.compact === 'true';
        }
        function dock(entry) {
            if (entry.docked) return;
            entry.parent = entry.node.parentNode; entry.next = entry.node.nextSibling;
            entry.docked = true; entry.node.setAttribute('data-gogatki-docked', '');
            if (entry.spec.gift) {
                entry.originalSlot = entry.node.getAttribute('slot');
                entry.node.setAttribute('slot', 'gift');
            }
            host.append(entry.node);
        }
        function clearDockMarker(entry) {
            entry.docked = false; entry.node.removeAttribute('data-gogatki-docked');
            if (entry.spec.gift) {
                entry.node.removeAttribute('data-gogatki-dock-item');
                if (entry.originalSlot === null) entry.node.removeAttribute('slot');
                else entry.node.setAttribute('slot', entry.originalSlot);
            }
        }
        function release(entry) {
            if (!entry.docked) return;
            clearDockMarker(entry);
            const parent = entry.parent?.isConnected ? entry.parent : document.body;
            parent.insertBefore(entry.node, entry.next?.parentNode === parent ? entry.next : null);
        }
        function control(entry) { return (entry.node.__gogatkiSurface || entry.node.shadowRoot || entry.node).querySelector(entry.spec.control); }
        function makeToggle(entry) {
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'gogatki-dock-toggle';
            button.dataset.gogatkiDockItem = entry.spec.id;
            button.setAttribute('aria-controls', entry.spec.id);
            const icons = {
                stack:'<path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
                blessing:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="m12 11 2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4Z"/>',
                coins:'<circle cx="8" cy="8" r="6"/><path d="M18.1 10.4A6 6 0 1 1 10.4 18.1M7 6h1v4m-1 0h2m7 4h1v4m-1 0h2"/>',
                bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9Zm4 12h4"/>',
                q:'<g stroke-width="2.1"><ellipse cx="11" cy="11" rx="7" ry="7.5"/><path d="m12 13 7.5 7"/></g>',
                map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
                pyramid:'<path d="M12 3 2 20h20L12 3Zm0 0 4 17M2 20l10-5 10 5"/>',
                bolt:'<path d="m13 2-8 11h6l-1 9 9-13h-6z"/>',
                bag:'<path d="m8 3 2 4h4l2-4H8ZM8 8h8M9 8c-2 3-5 5-5 9a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4c0-4-3-6-5-9"/><circle cx="12" cy="15.5" r="2.5"/>',
                megaphone:'<path d="M3 10v4h4l12 5V5L7 10H3Z"/><path d="m7 14 2 7h4l-2-5M7 10v4M22 9v6"/>'
            };
            if (entry.spec.text) button.textContent = entry.spec.text;
            else if (entry.spec.icon) button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[entry.spec.icon] + '</svg>';
            else {
                const svg = control(entry)?.querySelector('svg');
                if (svg) button.append(svg.cloneNode(true));
            }
            function toggle(event) {
                event.preventDefault(); event.stopPropagation();
                clearTimeout(entry.clickTimer); entry.clickTimer = null;
                if (!entry.node.isConnected) return;
                if (entry.spec.activeEvent && event.type === 'contextmenu') {
                    entry.node.dispatchEvent(new CustomEvent(entry.spec.activeEvent));
                    sync(); return;
                }
                if (entry.spec.toggleOnly) {
                    if (entry.spec.toggleOnClick && event.type === 'click') control(entry)?.click();
                    else if (event.type === 'contextmenu') control(entry)?.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}));
                    sync(); return;
                }
                // Measure and save the module's floating coordinates, never its dock coordinates.
                release(entry);
                const target = control(entry);
                if (target) {
                    if (entry.spec.activeControl && event.type === 'contextmenu') target.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}));
                    else if (entry.spec.click || (entry.spec.clickToOpen && compact(entry))) target.click();
                    else target.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}));
                }
                sync();
            }
            button.addEventListener('click', event => {
                if (!entry.spec.doubleClickEvent || event.detail === 0) return toggle(event);
                event.preventDefault(); event.stopPropagation();
                clearTimeout(entry.clickTimer);
                if (event.detail === 1) entry.clickTimer = setTimeout(() => toggle(event), 300);
            });
            if (entry.spec.doubleClickEvent) button.addEventListener('dblclick', event => {
                event.preventDefault(); event.stopPropagation(); clearTimeout(entry.clickTimer); entry.clickTimer = null;
                if (entry.node.isConnected) entry.node.dispatchEvent(new CustomEvent(entry.spec.doubleClickEvent));
                sync();
            });
            button.addEventListener('contextmenu', toggle);
            return button;
        }
        function sync() {
            frame = 0; if (disposed) return;
            // The dock icon size is independent of the larger main launcher.
            host.style.setProperty('--tile', '28px');
            for (const spec of specs) {
                let entry = entries.get(spec.id);
                if (entry && !entry.node.isConnected) {
                    clearTimeout(entry.clickTimer);
                    entry.observer.disconnect(); entry.button?.remove();
                    if (entry.docked) clearDockMarker(entry);
                    entries.delete(spec.id); entry = null;
                }
                if (!entry) {
                    const node = document.getElementById(spec.id);
                    if (!node) continue;
                    entry = {node, spec, docked:false, observer:new MutationObserver(schedule)};
                    entries.set(spec.id, entry);
                    if (!spec.gift) entry.button = makeToggle(entry);
                    entry.observer.observe(node, {attributes:true, attributeFilter:spec.gift ? ['data-reward'] : ['data-compact','data-active','data-auto-attack']});
                    if (unsafeWindow.GogatkiWindows.root(node)) entry.observer.observe(unsafeWindow.GogatkiWindows.root(node), {subtree:true, attributes:true, attributeFilter:['class']});
                }
                if (compact(entry)) dock(entry); else release(entry);
                if (entry.button) {
                    const expanded = !compact(entry);
                    const enabled = spec.activeControl && control(entry)?.classList.contains('active');
                    if (spec.activeControl) entry.button.dataset.active = String(Boolean(enabled));
                    const automatic = spec.pinWhenAuto && entry.node.dataset.autoAttack === 'true';
                    if (spec.pinWhenAuto) entry.button.dataset.autoAttack = String(Boolean(automatic));
                    const title = spec.name + (spec.toggleOnly ? '' : expanded ? ' — zwiń' : ' — rozwiń') +
                        (spec.activeControl ? spec.activeLabel ? ` · ${spec.activeLabel}: ${enabled ? 'włączone' : 'wyłączone'} · PPM: pokaż/ukryj w walce` : ` · ${enabled ? 'włączony' : 'wyłączony'} · PPM: włącz/wyłącz` : '') +
                        (spec.doubleClickEvent ? ` · Autoatak: ${automatic ? 'włączony' : 'wyłączony'} · Dwuklik: włącz/wyłącz` : '');
                    entry.button.title = title; entry.button.setAttribute('aria-label', title);
                    if (spec.toggleOnly) entry.button.setAttribute('aria-pressed', String(Boolean(enabled)));
                    else entry.button.setAttribute('aria-expanded', String(expanded));
                } else entry.node.dataset.gogatkiDockItem = spec.id;
            }
            // Keep a permanent button for each module; its compact UI is parked out of sight.
            const ordered = [];
            for (const spec of specs) {
                const entry = entries.get(spec.id); if (!entry) continue;
                if (entry.button) ordered.push(entry.button);
                if (entry.docked) ordered.push(entry.node);
            }
            let cursor = host.firstElementChild;
            for (const node of ordered) {
                if (cursor === node) cursor = cursor.nextElementSibling;
                else host.insertBefore(node, cursor);
            }
            const hasGift = !!entries.get('standalone-free-gift')?.docked;
            const giftSize = hasGift && entries.get('standalone-free-gift').node.dataset.reward === 'true' ? 42 : 28;
            giftSlot.hidden = !hasGift;
            otherTiles.hidden = !specs.some(spec => !spec.gift && entries.has(spec.id));
            updatePersistentTiles();
            host.style.setProperty('--gift-size', giftSize + 'px');
            host.style.setProperty('--gift-space', hasGift && !otherTiles.hidden ? (giftSize + 4) + 'px' : '0px');
            host.hidden = entries.size === 0;
            place();
        }
        function schedule() { if (!frame && !disposed) frame = window.requestAnimationFrame(sync); }
        observer = new MutationObserver(records => {
            if (records.some(r => [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 && (n.matches(selector) || n.querySelector(selector))))) schedule();
        });
        observer.observe(document.body, {childList:true, subtree:true});
        resize = new ResizeObserver(place); resize.observe(host);
        function findEntry(event) {
            return event.composedPath().map(n => n?.id && entries.get(n.id)).find(e => e?.docked);
        }
        function preventTileDrag(event) {
            if (findEntry(event)) event.stopPropagation();
        }
        for (const type of ['pointerdown','mousedown']) document.addEventListener(type, preventTileDrag, true);
        const grip = root.querySelector('.grip'); let drag, dragged = false, expandedByFirstClick = false, arrowActivation = null;
        const gripIcon = grip.innerHTML;
        function arrowPath() {
            return {right:'M5 12h14m-6-6 6 6-6 6',left:'M19 12H5m6-6-6 6 6 6',down:'M12 5v14m-6-6 6 6 6-6',up:'M12 19V5m-6 6 6-6 6 6'}[host.dataset.direction] || (vertical ? 'M12 5v14m-6-6 6 6 6-6' : 'M5 12h14m-6-6 6 6-6 6');
        }
        function updateView() {
            host.dataset.orientation = vertical ? 'vertical' : 'horizontal';
            host.dataset.collapsed = String(collapsed);
            updatePersistentTiles();
            grip.setAttribute('aria-expanded', String(!collapsed));
            grip.setAttribute('aria-controls', 'gogatki-dock-tiles');
            grip.setAttribute('aria-label', collapsed ? 'Rozwiń pasek dodatków' : 'Przesuń pasek dodatków');
            const arrow = arrowPath();
            grip.innerHTML = collapsed ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + arrow + '"/></svg>' : gripIcon;
            grip.title = (collapsed ? 'Kliknij, aby rozwinąć pasek. ' : 'Dwuklik: zwiń pasek. ') +
                'Przeciągnij, aby przesunąć. PPM: układ ' + (vertical ? 'poziomy' : 'pionowy') + '. Strzałki przesuwają o 10 px.';
            place();
        }
        function anchoredView(change) {
            anchor = gripPosition();
            change(); updateView();
            place(); save();
        }
        function setCollapsed(value) {
            anchoredView(() => { collapsed = value; });
            try { GM_setValue(collapsedKey, collapsed); } catch {}
        }
        updateView();
        grip.addEventListener('click', event => {
            if (event.detail <= 1) expandedByFirstClick = false;
            if (dragged && event.detail !== 0) { event.preventDefault(); return; }
            if (event.detail === 0) { arrowActivation = null; setCollapsed(!collapsed); return; }
            if (collapsed) {
                expandedByFirstClick = true;
                arrowActivation = event.detail === 0 ? null : {x:event.clientX, y:event.clientY, time:event.timeStamp};
                setCollapsed(false);
            }
        });
        host.addEventListener('click', event => {
            // The second click of an arrow double click must never activate an addon icon,
            // including when keeping the dock on-screen limits the anchor adjustment.
            if (event.detail > 0 && arrowActivation && !event.composedPath().includes(grip) &&
                event.timeStamp - arrowActivation.time < 600 && Math.hypot(event.clientX - arrowActivation.x, event.clientY - arrowActivation.y) <= 4) {
                event.preventDefault(); event.stopImmediatePropagation(); arrowActivation = null;
            }
        }, true);
        grip.addEventListener('dblclick', event => {
            event.preventDefault(); event.stopPropagation();
            // A double click on the arrow should expand once, not immediately collapse again.
            if (expandedByFirstClick) { expandedByFirstClick = false; arrowActivation = null; return; }
            if (!dragged) setCollapsed(!collapsed);
        });
        grip.addEventListener('contextmenu', event => {
            event.preventDefault(); event.stopPropagation();
            anchoredView(() => { vertical = !vertical; });
            try { GM_setValue(layoutKey, vertical ? 'vertical' : 'horizontal'); } catch {}
        });
        grip.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            dragged = false;
            anchor = gripPosition();
            drag = {id:event.pointerId, x:event.clientX, y:event.clientY, right:anchor.right, top:anchor.top, preferred:{...anchor}, moved:false};
            grip.setPointerCapture(event.pointerId); event.preventDefault();
        });
        grip.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.id) return;
            if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= 4) return;
            drag.moved = true; dragged = true;
            anchor = {right:drag.right + drag.x - event.clientX, top:drag.top + event.clientY - drag.y}; place();
        });
        function finish(event) {
            if (!drag || event.pointerId !== drag.id) return;
            if (event.type === 'pointercancel') { anchor = drag.preferred; place(); }
            else if (drag.moved) {
                anchor = gripPosition(); save();
            }
            drag = null;
            if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
        }
        for (const type of ['pointerup','pointercancel','lostpointercapture']) grip.addEventListener(type, finish);
        grip.addEventListener('keydown', event => {
            const offsets = {ArrowLeft:[10,0],ArrowRight:[-10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};
            const offset = offsets[event.key]; if (!offset) return;
            event.preventDefault(); anchor = gripPosition(); anchor = {right:anchor.right + offset[0], top:anchor.top + offset[1]}; place();
            anchor = gripPosition(); save();
        });
        window.addEventListener('resize', place);
        window.addEventListener('pagehide', destroy, {once:true});
        schedule();
        return Object.freeze({destroy, isDocked(node) { return !!node && entries.get(node.id)?.node === node && entries.get(node.id).docked; }});
    }
    GogatkiDockRuntime.register({apiVersion:2, create:createTileDock});
})();












