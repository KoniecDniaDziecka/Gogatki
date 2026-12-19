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

// Lootfilter 1.2.1 — LPM: okno, PPM: działanie filtrów.
GogatkiRuntime.register({id:"lootfilter",name:"Lootfilter",description:"Filtry łupu, szansa na łup i Lega info na czat klanowy",start() {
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
    tileStyle.textContent = ":root #standalone-loot-filter[data-compact=\"true\"]{box-sizing:border-box;height:__TILE_HEIGHT__;min-height:0}:root #standalone-loot-filter[data-compact=\"true\"] header{box-sizing:border-box;height:calc(__TILE_HEIGHT__ - 2px);min-height:0;align-items:center}:root #standalone-loot-filter[data-compact=\"true\"] header button{min-height:0}:root #standalone-loot-filter{background:#171b20!important;color:#dce6ee!important;opacity:1!important;filter:none!important;mix-blend-mode:normal!important;isolation:isolate;font-family:Arial,sans-serif!important;font-weight:400!important;font-style:normal!important}\n:root #standalone-loot-filter,:root #standalone-loot-filter *{font-family:Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}\n:root #standalone-loot-filter header{background:#252b31!important}\n:root #standalone-loot-filter{color:#dce6ee!important}\n:root #standalone-loot-filter label,:root #standalone-loot-filter .slot-label{color:#c0ced8!important}\n:root #standalone-loot-filter legend,:root #standalone-loot-filter strong,:root #standalone-loot-filter header b{color:#edf3f7!important}\n:root #standalone-loot-filter small{color:#b1c0cb!important}\n:root #standalone-loot-filter input:not([type=\"checkbox\"]),:root #standalone-loot-filter select,:root #standalone-loot-filter textarea{color:#dce6ee!important}\n:root #standalone-loot-filter input::placeholder,:root #standalone-loot-filter textarea::placeholder{color:#8fa2b0!important;opacity:1}\n:root #standalone-loot-filter button{color:#dce6ee!important}\n:root #standalone-loot-filter header button:has(svg),:root #standalone-loot-filter button:has(svg){display:inline-flex;align-items:center;justify-content:center;color:#12c9bd!important}\n:root #standalone-loot-filter [aria-label^=\"Uchwyt\"]{color:#b1c0cb!important}\n:root #standalone-loot-filter button svg{display:block;max-width:100%;max-height:100%;flex-shrink:0}\n:root #standalone-fullmetal [data-status]{color:#b1c0cb!important}\n:root #standalone-fullmetal [data-usage]{color:#c0ced8!important}\n:root #e2-caller-panel .e2-ide{color:#12c9bd!important}\n\n:root #standalone-loot-filter label{font-size:12px!important;font-weight:400!important}\n:root #standalone-loot-filter legend,:root #standalone-loot-filter strong,:root #standalone-loot-filter header b{font-weight:600!important}\n:root #standalone-loot-filter input:not([type=\"checkbox\"]),:root #standalone-loot-filter select,:root #standalone-loot-filter textarea{font-size:12px!important;background:#1b242c}\n:root #e2-caller-panel,:root #wolacz-global-panel > div:first-child{background:#252b31!important}\n:root #e2-caller-panel .e2-auto{font-size:11px!important}\n\n:root #standalone-loot-filter label:has(>input[type=\"checkbox\"]){display:flex!important;align-items:center;gap:6px;line-height:1.4}\n:root #standalone-loot-filter[data-compact=\"true\"] header label:has(>input[type=\"checkbox\"]){display:contents!important}\n:root #standalone-loot-filter input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\n:root #standalone-loot-filter input[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\n:root #standalone-loot-filter input[type=\"checkbox\"]::before{content:none!important;display:none!important}\n:root #standalone-loot-filter input[type=\"checkbox\"]::after{content:none!important;display:none!important}\n:root #standalone-loot-filter input[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\n:root #standalone-loot-filter input[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\n:root #standalone-loot-filter input[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n\n:root #standalone-loot-filter[data-compact=\"true\"] [data-enabled]{display:none!important}\n\n:root #standalone-loot-filter[data-compact=\"true\"]{width:__TILE_HEIGHT__;height:__TILE_HEIGHT__;overflow:hidden}\n:root #standalone-loot-filter[data-compact=\"true\"] header{display:flex;justify-content:center;padding:0;gap:0}\n:root #standalone-loot-filter[data-compact=\"true\"] [data-settings]{display:none!important}\n:root #standalone-loot-filter[data-compact=\"true\"] [data-name]{width:100%;height:100%;cursor:pointer}\n:root #standalone-loot-filter[data-compact=\"true\"] [data-name]:focus-visible{outline:2px solid #12c9bd;outline-offset:-3px}\n".replaceAll('__TILE_HEIGHT__', tileHeight + 'px');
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
(function () {
    'use strict';
    const defaults = () => ({ enabled: true, autoAccept: 'off', common: true, unique: true,
        heroic: 'all', legendary: 'all', ammo: 'all', neutral: true, rune: true, gold: true,
        teleport: true, talisman: true, key: true, bag: true, minPrice: '', minHealing: '',
        groupLegendary: false, negation: false, whiteList: [], blackList: [], customLogic: '',
        lootChance: { enabled: true }, left: 24, right: null, top: 200, settingsOpen: false });
    // Lega info — wiadomości klanowe na podstawie I Am Legend (Maddonz, Barlag).
    function legaInfoDefaults() { return {enabled:true,clanMessageTemplate:'${id}'}; }
    function normalizeLegaInfoConfig(saved) {
        const result=legaInfoDefaults();
        if(!saved || typeof saved!=='object')return result;
        if(typeof saved.active==='boolean')result.enabled=saved.active;
        if(typeof saved.enabled==='boolean')result.enabled=saved.enabled;
        if(typeof saved.clanMessageTemplate==='string')result.clanMessageTemplate=saved.clanMessageTemplate;
        return result;
    }
    function createLegaInfo(page, settings, report) {
        const seen=new Set(),chatQueue=[];
        let chatTimer=null,lastChat=-Infinity,disposed=false;
        const identity=()=>{
            const h=page.Engine?.hero?.d || page.hero;
            return h?.clan?`${page.location.host}:${h.id}:${h.clan?.id??h.clan}`:null;
        };
        function drainChat() {
            chatTimer=null;
            while(chatQueue.length) {
                const entry=chatQueue[0];
                if(disposed || !settings().enabled || !settings().clanMessageTemplate || entry.identity!==identity()) {chatQueue.shift();continue;}
                const wait=1500-(Date.now()-lastChat);
                if(wait>0){chatTimer=page.setTimeout(drainChat,wait);return;}
                chatQueue.shift();lastChat=Date.now();
                try {if(typeof page._g==='function')page._g('chat&channel=clan',false,{c:entry.text});}
                catch(error){report(error.message);}
            }
        }
        function change() {
            if(!settings().enabled || !settings().clanMessageTemplate) {
                page.clearTimeout(chatTimer);chatTimer=null;chatQueue.length=0;
            }
        }
        function process(event) {
            if(disposed || !settings().enabled || !event?.loot?.init)return;
            const legends=event.items.filter(item=>item._cachedStats.rarity==='legendary');
            const signature=String(event.loot.endTs ?? event.loot.id ?? '')+':'+legends.map(item=>item.id).sort().join(',');
            if(!legends.length || seen.has(signature))return;
            seen.add(signature);if(seen.size>64)seen.delete(seen.values().next().value);
            const template=settings().clanMessageTemplate,who=identity();
            if(template && who) {
                const text=legends.map(item=>template.replace(/\$\{(id|name)\}/g,(_,key)=>key==='id'?(item.hid?'ITEM#'+item.hid:item.name):item.name)).join(' ');
                chatQueue.push({text,identity:who});if(chatTimer===null)drainChat();
            }
        }
        function destroy() {
            if(disposed)return;disposed=true;page.clearTimeout(chatTimer);chatQueue.length=0;seen.clear();
        }
        return {process,change,destroy};
    }
    function mountLegaInfoSettings(host, getConfig, save, notify) {
        const root=unsafeWindow.GogatkiWindows.createSurface(host);
        root.innerHTML=`<style>
            :host{all:initial;display:block;color-scheme:dark}*{box-sizing:border-box;text-shadow:none}
            details{font:12px/1.4 Arial,sans-serif;color:#c7d0d9;border:1px solid #668298;border-radius:4px;padding:6px;margin:7px 0;background:#171b20}
            summary{color:#12c9bd;cursor:pointer;font-weight:bold}.fields{display:grid;gap:7px;padding-top:7px}label{display:flex;align-items:center;gap:6px}.field{display:grid;gap:3px}
            input{width:100%;min-width:0;background:#252b31;color:#c7d0d9;border:1px solid #668298;border-radius:3px;padding:4px;font:12px Arial,sans-serif}
            input[type=checkbox]{appearance:none;display:grid;place-content:center;width:14px;height:14px;flex:none;padding:0;margin:0;background:#171b20}
            input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}
            :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
        </style><details><summary>Lega info</summary><div class="fields"></div></details>`;
        const fields=[['enabled','Wysyłaj informacje o legendzie na czat klanowy','checkbox'],
            ['clanMessageTemplate','Szablon wiadomości (${id}, ${name}); puste wyłącza','text']];
        for(const [key,text,type] of fields) {
            const label=document.createElement('label'),input=document.createElement('input');input.type=type;input.dataset.legend=key;
            if(type==='checkbox'){input.checked=getConfig()[key];label.append(input,document.createTextNode(text));}
            else {label.className='field';input.value=getConfig()[key];label.append(document.createTextNode(text),input);}
            input.addEventListener('change',()=>{
                if(!input.reportValidity())return;
                getConfig()[key]=type==='checkbox'?input.checked:input.value.trim();
                save();notify.change();
            });
            root.querySelector('.fields').append(label);
        }

    }

    function normalize(item, id) {
        const stats = Object.fromEntries(String(item.stat || '').split(';').filter(Boolean).map(part => {
            const index = part.indexOf('=');
            return index < 0 ? [part, true] : [part.slice(0, index), part.slice(index + 1)];
        }));
        return { ...item, id: String(item.id ?? id), cl: +item.cl,
            _cachedStats: { rarity: 'common', ...stats, ...item._cachedStats } };
    }
    const listed = (list, name) => list.some(value => value.trim() && String(name || '').toLowerCase().includes(value.trim().toLowerCase()));
    function decision(item, config, context, items) {
        const stats = item._cachedStats;
        const take = value => value ? (context.party ? 'must' : 'want') : 'not';
        const invert = value => config.negation ? !value : value;
        const prof = !('reqp' in stats) || String(stats.reqp).includes(context.prof);
        const mode = key => config[key] === 'all' || (config[key] === 'prof' && invert(prof));
        if (listed(config.whiteList, item.name)) return take(true);
        if (listed(config.blackList, item.name)) return take(false);
        if (config.customLogic.trim()) {
            // Code entered explicitly by the user in the advanced settings.
            const result = Function('item', 'stats', 'items', config.customLogic)(item, stats, items);
            if (result === 'want' || result === 'not') return take(result === 'want');
        }
        if (context.party && config.groupLegendary && items.some(value => value._cachedStats.rarity === 'legendary')) {
            return take(stats.rarity === 'legendary');
        }
        if (config.minPrice !== '' && 'pr' in item && invert(+item.pr >= +config.minPrice)) return take(!config.negation);
        const healing = item.leczy ?? item.fullheal;
        if (config.minHealing !== '' && healing != null && invert(+healing >= +config.minHealing)) return take(!config.negation);
        const selected = (config.neutral && item.cl === 15) || (config.rune && 'runes' in stats) ||
            (config.gold && 'gold' in stats) || (config.teleport && item.cl === 32) ||
            (config.talisman && item.cl === 22) || (config.key && item.cl === 18) ||
            (config.bag && item.cl === 24) || (config.common && stats.rarity === 'common') ||
            (config.unique && stats.rarity === 'unique') || (stats.rarity === 'heroic' && mode('heroic')) ||
            (stats.rarity === 'legendary' && mode('legendary')) || (item.cl === 29 && mode('ammo'));
        return take(selected ? !config.negation : config.negation);
    }
    function plan(items, config, context) {
        const decisions = Object.fromEntries(items.map(item => [item.id, decision(item, config, context, items)]));
        const count = Object.values(decisions).filter(value => value !== 'not').length;
        const auto = config.autoAccept === 'always' || config.autoAccept === (context.party ? 'grp' : 'solo');
        return { decisions, finalize: auto && Number.isFinite(context.free) && count <= context.free &&
            !items.some(item => item._cachedStats.rarity === 'legendary') };
    }
    function freeSlots(bags) {
        if (!Array.isArray(bags) || bags.length < 3) return null;
        const first = bags.slice(0, 3);
        if (first.some(bag => !Array.isArray(bag) || bag[0] == null || bag[1] == null || !Number.isFinite(+bag[0]) || !Number.isFinite(+bag[1]))) return null;
        return first.reduce((sum, bag) => sum + Math.max(0, +bag[0] - +bag[1]), 0);
    }
    function applyPlan(win, result) {
        if (win.Engine) {
            const loots = win.Engine.loots;
            if (result.finalize) {
                if (typeof loots?.finalize !== 'function') throw Error('Gra nie udostępnia zatwierdzania łupu.');
                loots.finalize(result.decisions);
            } else {
                if (typeof loots?.lootUrl !== 'function' || typeof win._g !== 'function') throw Error('Gra nie udostępnia wyboru łupu.');
                win._g('loot' + loots.lootUrl(result.decisions) + '&final=0');
            }
        } else {
            const groups = { want: [], not: [], must: [] };
            for (const [id, value] of Object.entries(result.decisions)) groups[value].push(+id);
            if (result.finalize) {
                if (typeof win.sendLoots !== 'function') throw Error('Gra nie udostępnia zatwierdzania łupu.');
                win.g.loots = { ...win.g.loots, ...groups };
                win.sendLoots(1, false);
            } else {
                if (typeof win._g !== 'function') throw Error('Gra nie udostępnia wyboru łupu.');
                win._g('loot' + Object.entries(groups).map(([key, ids]) => '&' + key + '=' + ids.join(',')).join('') + '&final=0');
            }
        }
    }
    // Estimate adapted from Dark-Sad's lootChance: other matching professions
    // are assumed to select "must". Their actual choices are not sent to us.
    function lootChanceRows(players, me, reqp, decision) {
        const fits = prof => !reqp || (!!prof && reqp.includes(prof));
        const rows = players.map(player => {
            let choice = player.id === me ? decision : (reqp && fits(player.prof) ? 'must' : 'want');
            if (choice === 'must' && (!reqp || (player.prof && !fits(player.prof)))) choice = 'want';
            return { ...player, choice, pct: 0 };
        });
        const must = rows.filter(row => row.choice === 'must');
        const pool = must.length ? must : rows.filter(row => row.choice === 'want');
        for (const row of pool) row.pct = 100 / pool.length;
        return rows;
    }
    function createLootChance(page, settings) {
        const doc = page.document, items = new Map(), badges = new Map();
        let warriors = {}, packetParty = null, frozen = null, signature = '', timer = null, frame = null, disposed = false, tip = null, tipFor = null;
        const hero = () => page.Engine?.hero?.d || page.hero || {};
        const fmt = value => new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 }).format(value) + '%';
        const color = pct => pct >= 50 ? '#5be38a' : pct >= 20 ? '#ffd84d' : pct > 0 ? '#ff6b6b' : '#b1c0cb';
        const entries = value => value instanceof page.Map ? [...value.entries()] : Object.entries(value || {});
        function members(source) {
            return entries(source).map(([key, member]) => {
                const d = member?.d || member || {}, id = Number(d.id ?? key);
                return { id, nick: String(d.nick || d.name || warriors[id]?.nick || ''), prof: String(d.prof || warriors[id]?.prof || ''), lvl: d.lvl };
            }).filter(member => member.id > 0);
        }
        function participants() {
            const h = hero(), me = Number(h.id), team = warriors[me]?.team;
            let list = team === undefined ? [] : Object.values(warriors).filter(w => w.id > 0 && w.team === team);
            if (!list.length) {
                const party = page.Engine?.party;
                const live = typeof party?.getMembers === 'function' ? party.getMembers() : party?.members || party?.d?.members;
                list = members(live ?? packetParty ?? page.g?.party);
            }
            const unique = new Map(list.map(player => [player.id, { ...player }]));
            if (me > 0) unique.set(me, { ...unique.get(me), id: me, nick: String(h.nick || unique.get(me)?.nick || 'Ty'), prof: String(h.prof || unique.get(me)?.prof || ''), lvl: h.lvl });
            return [...unique.values()];
        }
        function itemData(id) {
            if (items.has(id)) return items.get(id);
            const raw = page.Engine?.items?.getItemById?.(id) || page.g?.item?.[id];
            return raw ? normalize(raw.d || raw, id) : null;
        }
        function itemId(wrapper) {
            const item = wrapper.querySelector('.item, .itemHighlighter, [data-item-id]');
            const value = wrapper.getAttribute('loot-id') || wrapper.getAttribute('data-item-id') || item?.getAttribute('data-item-id') ||
                [...(item?.classList || [])].find(value => /^item-id-\d+$/.test(value))?.slice(8) ||
                /^(?:item|lootitem)(\d+)$/.exec(item?.id || wrapper.id)?.[1];
            return value ? String(value) : '';
        }
        function readDecision(wrapper, id) {
            const state = String(wrapper.getAttribute('data-state') || '').toLowerCase();
            const text = (wrapper.querySelector('.text-info')?.textContent || '').toLowerCase();
            if (/not|^no$/.test(state) || /nie chc/.test(text)) return 'not';
            if (/must|very|need/.test(state) || /bardzo/.test(text)) return 'must';
            if (/want/.test(state) || /chc/.test(text)) return 'want';
            for (const choice of ['not', 'must', 'want']) if ((page.g?.loots?.[choice] || []).some(value => String(value) === id)) return choice;
            return 'want';
        }
        function hideTip() { if (tip) tip.host.hidden = true; tipFor = null; }
        function showTip(entry) {
            if (!entry.info) return;
            if (!tip) {
                const host = doc.createElement('div'); host.dataset.gogatkiLootChanceTip = ''; host.hidden = true;
                host.style.cssText = 'position:fixed;z-index:2147483647;width:242px;max-width:calc(100vw - 12px)';
                const root = unsafeWindow.GogatkiWindows.createSurface(host);
                root.innerHTML = `<style>:host{all:initial;display:block;font:12px/1.4 Arial,sans-serif;color:#c7d0d9}:host([hidden]){display:none!important}*{box-sizing:border-box;font:inherit;text-shadow:none}.box{padding:8px;background:#171b20;border:1px solid #668298;border-radius:4px;max-height:calc(100vh - 12px);overflow:auto}.name{color:#12c9bd;font-weight:bold;margin-bottom:6px}.row{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #252b31}.row span{overflow-wrap:anywhere}small{display:block;font-size:11px;color:#b1c0cb;margin-top:6px}</style><div class="box" role="tooltip"><div class="name"></div><div class="rows"></div><small></small></div>`;
                doc.body.append(host); tip = { host, root };
                host.addEventListener('mouseleave', event => { if (!tipFor?.host.contains(event.relatedTarget)) hideTip(); });
            }
            tipFor = entry; tip.host.hidden = false;
            const { rows, owner, name } = entry.info;
            tip.root.querySelector('.name').textContent = name || 'Szansa na łup';
            const list = tip.root.querySelector('.rows'); list.replaceChildren();
            if (owner) list.textContent = owner.id ? `Łup przypisany: ${owner.mine ? 'Ty' : owner.nick || '#' + owner.id}. Bez losowania.` : 'Łup z kolosa — bez losowania. Brak danych właściciela.';
            else for (const row of [...rows].sort((a, b) => b.pct - a.pct)) {
                const line = doc.createElement('div'), nick = doc.createElement('span'), pct = doc.createElement('b');
                line.className = 'row'; nick.textContent = `${row.nick || '#' + row.id}${row.id === Number(hero().id) ? ' (Ty)' : ''}${row.prof ? ' · ' + row.prof : ''}`;
                const choice = row.choice === 'must' ? 'Chcę bardzo' : row.choice === 'not' ? 'Nie chcę' : 'Chcę';
                nick.textContent += ` · ${choice}${row.id === Number(hero().id) ? '' : '*'}`;
                pct.textContent = fmt(row.pct); pct.style.color = color(row.pct); line.append(nick, pct); list.append(line);
            }
            tip.root.querySelector('small').textContent = owner ? '' : '* Szacunek: decyzje innych są nieznane. Pasująca profesja: „Chcę bardzo”, pozostałe: „Chcę”.';
            const r = entry.host.getBoundingClientRect();
            tip.host.style.left = Math.max(6, Math.min(page.innerWidth - tip.host.offsetWidth - 6, r.left + r.width / 2 - tip.host.offsetWidth / 2)) + 'px';
            tip.host.style.top = Math.max(6, Math.min(page.innerHeight - tip.host.offsetHeight - 6, r.top > tip.host.offsetHeight + 8 ? r.top - tip.host.offsetHeight - 8 : r.bottom + 8)) + 'px';
        }
        function removeBadge(wrapper, entry) {
            if (tipFor === entry) hideTip();
            entry.host.remove();
            if (entry.changedPosition && entry.slot.style.position === 'relative') {
                if (entry.position.value) entry.slot.style.setProperty('position', entry.position.value, entry.position.priority);
                else entry.slot.style.removeProperty('position');
            }
            badges.delete(wrapper);
        }
        function clear() { for (const [wrapper, entry] of badges) removeBadge(wrapper, entry); hideTip(); }
        function render() {
            if (disposed || !settings().enabled) { clear(); return; }
            const visible = node => node.isConnected && node.getClientRects().length && page.getComputedStyle(node).visibility !== 'hidden';
            const wrappers = [...new Set([...doc.querySelectorAll('.loot-wnd .loot-item-wrapper, .loot-window .loot-item-wrapper, #loots .loot-wrapper, #loots .loot-item-wrapper, #loots [id^="item"]')]
                .map(node => node.closest('.loot-item-wrapper, .loot-wrapper') || node))].filter(visible);
            if (!wrappers.length) { frozen = null; clear(); return; }
            const current = participants();
            if (!frozen || current.length > frozen.length) frozen = current;
            const seen = new Set();
            for (const wrapper of wrappers) {
                const id = itemId(wrapper), item = id && itemData(id);
                if (!item || !frozen.length) continue;
                const decision = readDecision(wrapper, id), rows = lootChanceRows(frozen, Number(hero().id), String(item._cachedStats.reqp || ''), decision);
                const owner = item.loc === 'k' ? { id: Number(item.own) || 0, mine: Number(item.own) === Number(hero().id), nick: frozen.find(p => p.id === Number(item.own))?.nick } : null;
                const pct = owner ? (owner.mine ? 100 : 0) : rows.find(row => row.id === Number(hero().id))?.pct || 0;
                seen.add(wrapper);
                let entry = badges.get(wrapper);
                if (!entry) {
                    const slot = wrapper.querySelector('.item, .itemHighlighter')?.parentElement || wrapper;
                    const position = { value: slot.style.getPropertyValue('position'), priority: slot.style.getPropertyPriority('position') };
                    const host = doc.createElement('span'); host.dataset.gogatkiLootChance = id;
                    host.style.cssText = 'position:absolute;left:50%;top:-14px;transform:translateX(-50%);z-index:50;';
                    const root = unsafeWindow.GogatkiWindows.createSurface(host);
                    root.innerHTML = `<style>:host{all:initial;display:block}button{all:initial;box-sizing:border-box;display:block;white-space:nowrap;cursor:help;color:var(--chance-color,#b1c0cb);background:#171b20;border:1px solid #668298;border-radius:3px;padding:0 4px;font:11px/15px Arial,sans-serif;text-shadow:none}button:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}</style><button type="button"></button>`;
                    entry = { host, button: root.querySelector('button'), slot, position, changedPosition: page.getComputedStyle(slot).position === 'static' };
                    if (entry.changedPosition) slot.style.position = 'relative';
                    slot.append(host); badges.set(wrapper, entry);
                    host.addEventListener('mouseenter', () => showTip(entry)); host.addEventListener('focusin', () => showTip(entry));
                    host.addEventListener('mouseleave', event => { if (!tip?.host.contains(event.relatedTarget)) hideTip(); });
                    host.addEventListener('focusout', () => hideTip());
                    for (const type of ['pointerdown', 'mousedown', 'click', 'contextmenu']) host.addEventListener(type, event => { event.stopPropagation(); if (type === 'click' || type === 'contextmenu') event.preventDefault(); });
                }
                entry.host.dataset.gogatkiLootChance = id;
                entry.info = { rows, owner, name: String(item.name || '') };
                entry.button.textContent = owner ? (owner.id ? fmt(pct) : '—') : '≈' + fmt(pct);
                entry.button.setAttribute('aria-label', owner ? (owner.id ? `Łup przypisany: ${fmt(pct)}` : 'Łup przypisany — brak danych właściciela') : `Szacowana szansa na łup: ${fmt(pct)}`);
                entry.host.style.setProperty('--chance-color', color(pct));
                if (tipFor === entry) showTip(entry);
            }
            for (const [wrapper, entry] of badges) if (!seen.has(wrapper)) removeBadge(wrapper, entry);
        }
        function schedule() { if (!disposed && settings().enabled && frame === null) frame = page.requestAnimationFrame(() => { frame = null; render(); }); }
        function feed(data) {
            if (data.f) {
                if (data.f.init) warriors = {};
                for (const [key, raw] of Object.entries(data.f.w || {})) {
                    const id = Number(raw.id ?? key), prev = warriors[id] || {};
                    warriors[id] = { ...prev, id, team: raw.team ?? prev.team, prof: raw.prof ?? prev.prof, nick: raw.nick ?? raw.name ?? prev.nick, lvl: raw.lvl ?? prev.lvl };
                }
            }
            if ('party' in data) {
                if (!data.party || !Object.keys(data.party).length) packetParty = {};
                else if (data.party.members) packetParty = data.party.members;
            }
            if (data.loot?.init) {
                const key = String(data.loot.id ?? data.loot.endTs ?? '') + ':' + Object.values(data.item || {}).filter(i => ['l', 'k'].includes(i.loc)).map(i => i.id).sort().join(',');
                if (key !== signature) { signature = key; frozen = null; items.clear(); }
            }
            for (const [id, item] of Object.entries(data.item || {})) {
                if (item.del || (item.loc && !['l', 'k'].includes(item.loc))) items.delete(id);
                else if (['l', 'k'].includes(item.loc) || items.has(id)) {
                    const prev = items.get(id);
                    items.set(id, { ...prev, ...item, _cachedStats: { ...prev?._cachedStats, ...item._cachedStats } });
                }
            }
            schedule();
        }
        function change() {
            page.clearInterval(timer); timer = null;
            if (frame !== null) { page.cancelAnimationFrame(frame); frame = null; }
            if (!disposed && settings().enabled) { render(); timer = page.setInterval(render, 200); }
            else clear();
        }
        function destroy() { if (disposed) return; disposed = true; change(); tip?.host.remove(); items.clear(); }
        change();
        return { feed, change, destroy };
    }
    function hookParser(owner, name, onLoot, onLegend, onPacket) {
        const original = owner[name];
        if (typeof original !== 'function') return false;
        owner[name] = function (...args) {
            let data = args[0];
            if (typeof data === 'string') { try { data = JSON.parse(data); } catch {} }
            // Copy both views before the native parser mutates the packet.
            const loot = data?.loot;
            const allItems = loot?.init && data.item ? Object.entries(data.item)
                .filter(([, item]) => item && !item.del && ['l', 'k'].includes(item.loc))
                .map(([id, item]) => normalize(item, id)) : [];
            const event = loot?.init ? { loot: { ...loot }, items: allItems, ev: data.ev } : null;
            const snapshot = loot?.source === 'fight' ? allItems.filter(item => item.loc === 'l') : [];
            const chancePacket = onPacket && data && typeof data === 'object' ? {
                ...(data.f && {f:{init:data.f.init,w:Object.fromEntries(Object.entries(data.f.w || {}).map(([id,w])=>[id,{...w}]))}}),
                ...('party' in data && {party:data.party && {...data.party,...(data.party.members && {members:Object.fromEntries(Object.entries(data.party.members).map(([id,m])=>[id,{...m,...(m?.d && {d:{...m.d}})}]))})}}),
                ...(loot && {loot:{...loot}}),
                ...(data.item && {item:Object.fromEntries(Object.entries(data.item).filter(([,item])=>item && typeof item==='object').map(([id,item])=>[id,normalize(item,id)]))})
            } : null;
            const result = original.apply(this, args);
            if (chancePacket) try { onPacket(chancePacket); } catch (error) { console.error('[Lootfilter · Szansa na łup]', error); }
            if (event && onLegend) try { onLegend(event); } catch (error) { console.error('[Lootfilter · Lega info]', error); }
            if (snapshot.length) onLoot(snapshot, event);
            return result;
        };
        return true;
    }
    const core = { defaults, normalize, decision, plan, freeSlots, applyPlan, hookParser, lootChanceRows };
    if (typeof module === 'object' && module.exports) { module.exports = core; return; }
    const game = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
    if (window.top !== window.self || game.__lootFilterStandalone) return;
    game.__lootFilterStandalone = true;
    const hero = () => game.Engine?.hero?.d || game.hero;
    const storageKey = 'loot-filter-settings-v1';
    let config, panel, status, notifier, chance, stopped = false, latest = [], generation = 0;
    let lastIds = new Set();
    const context = () => ({ prof: hero()?.prof || '',
        party: game.Engine ? !!game.Engine.party?.getMembers?.()?.size : !!Object.keys(game.g?.party || {}).length,
        free: freeSlots(game.Engine?.bags || game.g?.bags) });
    const say = text => { status.textContent = text; };
    function save() { GM_setValue(storageKey, config); }
    function renderEnabled() {
        if (!panel) return;
        panel.dataset.active = String(!!config.enabled);
        const button = panel.querySelector('[data-settings]');
        button.classList.toggle('active', !!config.enabled);
        const title = `Lootfilter — ${config.enabled ? 'włączony' : 'wyłączony'} · LPM: ${config.settingsOpen ? 'zwiń' : 'rozwiń'} · PPM: włącz/wyłącz`;
        button.title = title; panel.querySelector('[data-name]').title = title;
    }
    function toggleEnabled(event) {
        event.preventDefault(); event.stopPropagation();
        generation++; config.enabled = !config.enabled;
        renderEnabled(); save(); say(config.enabled ? 'LootFilter włączony.' : 'LootFilter wyłączony.');
    }
    function processLoot(items, event) {
        if (stopped || !config.enabled) return;
        const ids = new Set(items.map(item => item.id));
        if ([...ids].some(id => lastIds.has(id))) return;
        lastIds = ids;
        latest = items;
        const hasLegend = event?.items.some(item => item._cachedStats.rarity === 'legendary');
        const version = generation;
        queueMicrotask(() => {
            if (stopped || version !== generation || !config.enabled) return;
            try {
                const result = plan(items, config, context());
                if (hasLegend) result.finalize = false;
                applyPlan(game, result);
                const count = Object.values(result.decisions).filter(value => value !== 'not').length;
                say(`${result.finalize ? 'Zatwierdzono' : 'Wybrano'}: ${count} / ${items.length} przedmiotów.`);
            } catch (error) {
                config.enabled = false; generation++;
                renderEnabled();
                save(); say(error.message); console.error('[LootFilter]', error);
            }
        });
    }
    function boot() {
        const owner = game.Engine?.communication || game;
        const parser = game.Engine ? 'parseJSON' : 'parseInput';
        if (!document.body || !hero()?.id || typeof owner[parser] !== 'function') return false;
        let saved = GM_getValue(storageKey, null);
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
            // Migrate the current character once; all characters then share GM storage.
            try { saved = JSON.parse(localStorage.getItem(`loot-filter-v1:${location.hostname}:${hero()?.id}`) || '{}'); }
            catch { saved = {}; }
        }
        config = { ...defaults(), ...saved };
        for (const list of ['whiteList', 'blackList']) if (!Array.isArray(config[list])) config[list] = [];
        let legacyLegend = config.legendNotification;
        if (!legacyLegend) { try { legacyLegend = JSON.parse(game.localStorage.getItem('maddonz-extracted:i-am-legend:v1')); } catch {} }
        config.legendNotification = normalizeLegaInfoConfig(legacyLegend);
        config.lootChance = { enabled: typeof saved?.lootChance?.enabled === 'boolean' ? saved.lootChance.enabled : true };
        save();
        panel = document.createElement('section'); panel.id = 'standalone-loot-filter';
        panel.innerHTML = `<header><span data-name title="Lootfilter">LootFilter</span><button type="button" data-settings title="Ustawienia" aria-label="Ustawienia Lootfiltera"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" style="display:block;pointer-events:none;flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 2 4h4l2-4H8ZM8 8h8M9 8c-2 3-5 5-5 9a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4c0-4-3-6-5-9"/><circle cx="12" cy="15.5" r="2.5"/></svg></button></header>
            <main hidden><div data-filters></div><div data-modes></div>
            <label>Minimalna cena <input type="number" min="0" data-minPrice placeholder="Bez progu"></label>
            <label>Minimalne leczenie <input type="number" min="0" data-minHealing placeholder="Bez progu"></label>
            <label>Autozatwierdzanie <select data-autoAccept><option value="off">Wyłączone</option><option value="solo">Tylko solo</option><option value="grp">Tylko grupa</option><option value="always">Zawsze</option></select></label>
            <small>Przy legendzie lub braku miejsca łup czeka na ręczne zatwierdzenie.</small>
            <label><input type="checkbox" data-loot-chance> Szansa na łup</label><small>Szacowany procent nad przedmiotem. Najedź na niego po szczegóły.</small><div data-legend-settings></div>
            <label>Zawsze zbieraj (fragment nazwy, jeden na wiersz)<textarea data-whiteList rows="3"></textarea></label>
            <label>Nigdy nie zbieraj (fragment nazwy, jeden na wiersz)<textarea data-blackList rows="3"></textarea></label>
            <details><summary>Zaawansowane</summary><label>Kod reguły JavaScript<textarea data-customLogic rows="4" placeholder="return stats.rarity === 'unique' ? 'want' : null;"></textarea></label><small>Dostępne: item, stats, items. Zwróć 'want', 'not' albo null.</small></details>
            <button type="button" data-test>Podgląd ostatniego łupu</button><pre data-preview></pre></main><footer data-status>Gotowy — oczekiwanie na łup po walce.</footer>`;
        const style = document.createElement('style');
        style.textContent = `#standalone-loot-filter{position:fixed;box-sizing:border-box;width:242px;max-width:95vw;z-index:99999;background:#171719ed;color:#eee;border:1px solid #668298;border-radius:4px;font:12px/1.3 Arial;box-shadow:0 6px 22px #0009}#standalone-loot-filter *{box-sizing:border-box}#standalone-loot-filter header{display:flex;justify-content:space-between;align-items:center;padding:4px 8px;background:#25272a;cursor:move;touch-action:none}#standalone-loot-filter label{display:block;margin:5px 0}#standalone-loot-filter main{padding:8px;max-height:70vh;overflow:auto}#standalone-loot-filter [hidden]{display:none!important}#standalone-loot-filter input[type=number],#standalone-loot-filter select,#standalone-loot-filter textarea{width:100%;background:#0e1821;color:#eee;border:1px solid #60788b;padding:4px}#standalone-loot-filter button{background:#38566c;color:white;border:1px solid #6d879a;border-radius:3px;cursor:pointer}#standalone-loot-filter [data-filters]{display:grid;grid-template-columns:1fr 1fr}#standalone-loot-filter small{display:block;color:#aaa}#standalone-loot-filter footer{padding:5px 8px;color:#12c9bd}#standalone-loot-filter pre{white-space:pre-wrap;overflow-wrap:anywhere}`;
        style.textContent += `#standalone-loot-filter[data-compact="true"]{width:70px;box-sizing:border-box}#standalone-loot-filter[data-compact="true"] header{display:grid;grid-template-columns:1fr 17px;height:22px;padding:1px 3px;gap:2px;border-radius:4px}#standalone-loot-filter[data-compact="true"] header label{display:contents}#standalone-loot-filter[data-compact="true"] header input{margin:0;width:12px;height:12px;justify-self:center}#standalone-loot-filter[data-compact="true"] header button{width:17px;height:18px;padding:0;font-size:12px}#standalone-loot-filter[data-compact="true"] footer{display:none}`;
        style.textContent += `#standalone-loot-filter input[type=checkbox]{accent-color:#21bd69}#standalone-loot-filter header button{background:none;border:0;color:#eee}`;
        style.textContent += `#standalone-loot-filter[data-compact="true"] [data-name]{display:flex;align-items:center;justify-content:center;text-align:center;line-height:18px;font-size:16px;color:#12c9bd;white-space:nowrap}`;
        style.textContent += `:root #standalone-loot-filter [data-name],:root #standalone-loot-filter [data-settings]{color:#12c9bd!important}:root #standalone-loot-filter[data-active="false"] [data-name],:root #standalone-loot-filter[data-active="false"] [data-settings]{color:#74838d!important}`;
        document.head.append(style); document.body.append(panel);
        status = panel.querySelector('[data-status]');
        notifier = createLegaInfo(game, () => config.legendNotification, say);
        chance = createLootChance(game, () => config.lootChance);
        const chanceInput = panel.querySelector('[data-loot-chance]'); chanceInput.checked = config.lootChance.enabled;
        chanceInput.addEventListener('change', () => { config.lootChance.enabled = chanceInput.checked; save(); chance.change(); });
        mountLegaInfoSettings(panel.querySelector('[data-legend-settings]'), () => config.legendNotification, save, notifier);
        const filters = [['common','Zwykłe'],['unique','Unikatowe'],['neutral','Neutralne'],['rune','Runy'],['gold','Złoto'],['teleport','Teleporty'],['talisman','Talizmany'],['key','Klucze'],['bag','Torby'],['groupLegendary','Tylko legenda w grupie'],['negation','Odwróć filtry']];
        for (const [field, title] of filters) {
            const label = document.createElement('label');
            const input = document.createElement('input'); input.type = 'checkbox'; input.dataset.field = field;
            label.append(input, ' ' + title); panel.querySelector('[data-filters]').append(label);
        }
        for (const [field, title] of [['heroic','Heroiczne'],['legendary','Legendarne'],['ammo','Strzały']]) {
            const label = document.createElement('label'); label.append(title + ' ');
            const select = document.createElement('select'); select.dataset.field = field;
            for (const [value, text] of [['all','Wszystkie'],['prof','Na profesję'],['off','Nie zbieraj']]) {
                const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option);
            }
            label.append(select); panel.querySelector('[data-modes]').append(label);
        }
        for (const field of ['minPrice','minHealing','autoAccept','whiteList','blackList','customLogic']) {
            panel.querySelector(`[data-${field}]`).dataset.field = field;
        }
        for (const input of panel.querySelectorAll('[data-field]')) {
            const field = input.dataset.field;
            if (input.type === 'checkbox') input.checked = !!config[field];
            else input.value = Array.isArray(config[field]) ? config[field].join('\n') : config[field];
            input.onchange = () => {
                generation++;
                config[field] = input.type === 'checkbox' ? input.checked :
                    ['whiteList','blackList'].includes(field) ? input.value.split('\n').map(value => value.trim()).filter(Boolean) : input.value;
                if (input.type === 'number' && input.value !== '') config[field] = Math.max(0, +input.value || 0);
                save(); say(config.enabled ? 'Filtry zapisane — dotyczą kolejnego łupu.' : 'LootFilter wyłączony.');
            };
        }
        const main = panel.querySelector('main');
        const settingsButton = panel.querySelector('[data-settings]');
        function settingsVisibility() {
            settingsButton.hidden = !config.settingsOpen;
            main.hidden = !config.settingsOpen;
            const name = panel.querySelector('[data-name]');
            if (config.settingsOpen) {
                name.textContent = 'LootFilter';
                name.removeAttribute('role'); name.removeAttribute('aria-label');
                name.removeAttribute('tabindex'); name.removeAttribute('aria-expanded'); name.title = 'Lootfilter';
            } else {
                name.innerHTML = "<svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\" focusable=\"false\" style=\"display:block;pointer-events:none;flex-shrink:0\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m8 3 2 4h4l2-4H8ZM8 8h8M9 8c-2 3-5 5-5 9a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4c0-4-3-6-5-9\"/><circle cx=\"12\" cy=\"15.5\" r=\"2.5\"/></svg>";
                name.setAttribute('role', 'button'); name.setAttribute('aria-label', 'Rozwiń Lootfilter');
                name.tabIndex = 0; name.setAttribute('aria-expanded', 'false'); name.title = 'Rozwiń Lootfilter';
            }
            panel.dataset.compact = String(!config.settingsOpen);
            settingsButton.title = config.settingsOpen ? 'Schowaj ustawienia' : 'Pokaż ustawienia';
            settingsButton.setAttribute('aria-expanded', String(config.settingsOpen));
            renderEnabled();
        }
        settingsVisibility();
        settingsButton.onclick = () => {
            config.settingsOpen = !config.settingsOpen;
            settingsVisibility(); save(); position();
        };
        panel.querySelector('[data-test]').onclick = () => {
            const out = panel.querySelector('[data-preview]');
            try {
                const result = plan(latest, config, context());
                out.textContent = latest.length ? latest.map(item => `${result.decisions[item.id]}: ${item.name}`).join('\n') : 'Brak łupu w tej sesji.';
            } catch (error) { out.textContent = error.message; }
        };
        function position() {
        if (window.__gogatkiTileDock?.isDocked(panel)) return;
            if (!Number.isFinite(config.right)) {
                // Keep the previous left-based placement on the first run after updating.
                config.right = Math.max(0, innerWidth - (+config.left || 0) - panel.offsetWidth);
                save();
            }
            panel.style.left = 'auto';
            panel.style.right = `${Math.max(0, Math.min(config.right, innerWidth - panel.offsetWidth))}px`;
            panel.style.top = `${Math.max(0, Math.min(+config.top || 0, innerHeight - 35))}px`;
        }
        const header = panel.querySelector('header'); let drag, dragged = false;
        header.addEventListener('contextmenu', toggleEnabled);
        header.addEventListener('click', event => {
            if (event.target.closest('[data-settings]')) return;
            event.preventDefault();
            if (!dragged) settingsButton.click();
        });
        panel.querySelector('[data-name]').addEventListener('keydown', event => {
            if (config.settingsOpen || !['Enter', ' '].includes(event.key)) return;
            event.preventDefault(); settingsButton.click();
        });
        header.onpointerdown = event => {
            if (event.button !== 0 || event.target.closest('button,input') || (config.settingsOpen && event.target.closest('label'))) return;
            dragged = false;
            drag = { x: event.clientX, y: event.clientY,
                right: innerWidth - panel.offsetLeft - panel.offsetWidth, top: panel.offsetTop };
            header.setPointerCapture(event.pointerId); event.preventDefault();
        };
        header.onpointermove = event => {
            if (drag) {
                if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) dragged = true;
                if (!dragged) return;
                config.right = drag.right - (event.clientX - drag.x);
                config.top = drag.top + event.clientY - drag.y;
                position();
            }
        };
        header.onpointerup = header.onpointercancel = () => { if (drag) { drag = null; save(); } };
        window.addEventListener('resize', position); position();
        const originalParser = owner[parser];
        hookParser(owner, parser, processLoot, event => { if (!stopped) notifier.process(event); }, packet => { if (!stopped) chance.feed(packet); });
        const installedParser = owner[parser];
        function cleanup(event) {
            if (event?.persisted || stopped) return;
            stopped = true; generation++;
            notifier.destroy();
            chance.destroy();
            if (owner[parser] === installedParser) owner[parser] = originalParser;
            window.removeEventListener('resize', position);
            window.removeEventListener('pagehide', cleanup);
            panel.remove(); style.remove(); tileStyle.remove();
            delete game.__lootFilterStandalone;
        }
        window.addEventListener('pagehide', cleanup);
        return true;
    }
    let attempts = 0;
    const startup = setInterval(() => {
        try { if (boot() || ++attempts >= 240) clearInterval(startup); }
        catch (error) { clearInterval(startup); console.error('[LootFilter]', error); }
    }, 500);
})();

}});





