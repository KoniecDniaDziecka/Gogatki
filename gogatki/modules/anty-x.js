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

GogatkiRuntime.register({id:"anty-x",name:"Anty X",description:"Filtr ataków PvP według relacji, poziomów i listy chronionych graczy.",start() {
    // Keep checkbox styling consistent in already installed Gogatki panels.
    const gogatkiRoot = unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'));
    if (gogatkiRoot && !gogatkiRoot.getElementById('gogatki-anty-x-checkboxes')) {
        const checkboxStyle = document.createElement('style');
        checkboxStyle.id = 'gogatki-anty-x-checkboxes';
        checkboxStyle.textContent = "input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\ninput[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\ninput[type=\"checkbox\"]::before{content:none!important;display:none!important}\ninput[type=\"checkbox\"]::after{content:none!important;display:none!important}\ninput[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\ninput[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\ninput[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n";
        gogatkiRoot.appendChild(checkboxStyle);
    }

    const window = unsafeWindow;
(() => {
    'use strict';
    if (window.top !== window.self || window.__antyX) return;
    window.__antyX = true;
    const KEY = 'anty-x:global:v1';
    const LEGACY_KEY = 'anty-x:v1';
    const defaults = { enabled: true, showMessages: true, minLevel: '', maxLevel: '',
        attack: { clan: false, friend: false, clanFriend: false, other: true, enemy: true, clanEnemy: true },
        players: [], maps: [], hotkey: '', collapsed: false, settings: false, x: 20, y: 100 };
    // Userscript storage is shared across characters and world domains.
    let saved = GM_getValue(KEY, null);
    if (saved === null) {
        // Migrate once from the first world opened after this update.
        try { saved = JSON.parse(window.localStorage.getItem(LEGACY_KEY)) || {}; } catch { saved = {}; }
    }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
    const config = { ...defaults, ...saved, attack: { ...defaults.attack, ...saved.attack } };
    const save = () => GM_setValue(KEY, JSON.parse(JSON.stringify(config)));
    save();
    const engine = () => window.Engine;
    const hero = () => engine()?.hero?.d || window.hero || {};
    const mapName = () => engine()?.map?.d?.name ?? window.map?.name ?? window.g?.town?.name;
    function players() {
        const list = engine()?.others?.check?.() ?? engine()?.others?.getAll?.() ?? window.g?.other ?? {};
        return Object.values(list).map(player => player?.d ?? player).filter(Boolean);
    }
    function allowed(player) {
        if (config.players.includes(player.nick)) return false;
        if (config.minLevel !== '' && !(player.lvl >= Number(config.minLevel))) return false;
        if (config.maxLevel !== '' && !(player.lvl <= Number(config.maxLevel))) return false;
        // Te same kody relacji i nakładające się warunki co w oryginale Maddonz.
        const relation = player.relation;
        const clan = hero().clan;
        const checks = { clan: relation === 4 || !!(clan && player.clan && clan.id === player.clan.id),
            friend: relation === 2, clanFriend: relation === 5, other: relation === 1 || relation === 7,
            enemy: relation === 3 || relation === 8, clanEnemy: relation === 6 };
        return Object.keys(checks).some(key => checks[key] && config.attack[key]);
    }
    function blockedTarget(request) {
        if (!config.enabled || typeof request !== 'string' || config.maps.includes(mapName())) return null;
        const params = new URLSearchParams(request.replace(/^\?/, ''));
        if (params.get('t') !== 'fight' || params.get('a') !== 'attack') {
            // _g otrzymuje zwykle „fight&a=attack”, bez parametru t.
            if (request.split('&')[0] !== 'fight' || params.get('a') !== 'attack') return null;
        }
        const id = Number(params.get('id'));
        if (!Number.isFinite(id) || id <= 0) return null;
        const entry = engine()?.others?.getById?.(id);
        const player = (entry?.d ?? entry) || window.g?.other?.[id] || players().find(other => Number(other.id) === id);
        return player && !allowed(player) ? player : null;
    }
    let lastNotice = 0;
    function notify(text) {
        status.textContent = text;
        if (config.showMessages && Date.now() - lastNotice > 1000) {
            lastNotice = Date.now();
            // Nick pozostaje tekstem także w komunikacie gry interpretującym HTML.
            const escaped = text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
            if (typeof window.message === 'function') window.message(escaped);
        }
    }
    function installHook() {
        const original = window._g;
        if (typeof original !== 'function' || original.__antyXHook) return;
        function filteredRequest(...args) {
            const target = blockedTarget(args[0]);
            if (target) { args[0] = 'fight'; notify(`Zablokowano atak na ${target.nick}`); }
            return Reflect.apply(original, this, args);
        }
        Object.defineProperty(filteredRequest, '__antyXHook', { value: true });
        window._g = filteredRequest;
    }
    function attack() {
        if (typeof window._g !== 'function') return;
        if (engine()?.battle?.isBattle?.() || window.g?.battle) return;
        const target = players().find(allowed);
        if (target) window._g(`fight&a=attack&id=${encodeURIComponent(target.id)}`);
        else status.textContent = 'Brak dozwolonego gracza.';
    }

    const host = document.createElement('div');
    host.id = 'anty-x';
    host.style.cssText = 'position:fixed;z-index:2147483646;';
    document.body.append(host);
    const root = unsafeWindow.GogatkiWindows.createSurface(host);
    const gear = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></svg>';
    root.innerHTML = `<style>
        :host{all:initial;color:#c7d0d9;font:12px Arial,sans-serif;--tile:28px}
        *{box-sizing:border-box} .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
        header{height:var(--tile);display:flex;align-items:center;gap:8px;padding:0 5px;background:#252b31;cursor:move;touch-action:none;user-select:none}
        strong{color:#12c9bd;flex:1}button{font:12px Arial;color:#c7d0d9;background:#38566c;border:1px solid #6d879a;border-radius:3px;cursor:pointer;min-height:23px}
        button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
        .gear{display:flex;align-items:center;justify-content:center;width:24px;padding:0;color:#12c9bd}
        .body,.settings{padding:8px;display:grid;gap:8px}.body{grid-template-columns:1fr auto;align-items:center}
        .settings{border-top:1px solid #668298;max-height:65vh;overflow:auto}label{display:flex;align-items:center;gap:6px}
        input,textarea{font:12px Arial;color:#c7d0d9;background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;min-width:0}
        input[type=checkbox]{appearance:none;width:14px;height:14px;padding:0;flex:none;display:grid;place-content:center}
        input[type=checkbox]:checked::after{content:'✓';color:#12c9bd;font-size:12px;line-height:12px}input[type=checkbox]::before{content:none}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.field{display:grid;gap:4px}textarea{resize:vertical;width:100%;min-height:55px}
        p{margin:0;color:#b1c0cb;font-size:11px;grid-column:1/-1} .collapsed{width:var(--tile);height:var(--tile)}
        .collapsed header{padding:0;justify-content:center}.collapsed .gear{width:100%;height:100%;border:0;background:transparent}
        [hidden]{display:none!important}
    </style><section class="panel"><header><strong>Anty X</strong><button class="gear" aria-label="Pokaż lub ukryj ustawienia" title="LPM: ustawienia · PPM: zwiń">${gear}</button></header>
    <div class="body"><label><input type="checkbox" data-key="enabled">Ochrona aktywna</label><button id="attack">Atakuj</button><p id="status" role="status">Filtr ataków PvP</p></div>
    <div class="settings" hidden><label><input type="checkbox" data-key="showMessages">Wyświetlaj wiadomości</label><div>Zezwalaj na atakowanie:</div><div class="grid" id="relations"></div>
    <div class="grid"><label class="field">Minimalny poziom<input type="number" min="1" data-key="minLevel"></label><label class="field">Maksymalny poziom<input type="number" min="1" data-key="maxLevel"></label></div>
    <label class="field">Nie atakuj graczy — nick w osobnym wierszu<textarea data-key="players"></textarea></label>
    <label class="field">Wyłącz filtr na mapach — nazwa w osobnym wierszu<textarea data-key="maps"></textarea></label>
    <label class="field">Skrót ataku — kod klawisza, np. KeyX<input data-key="hotkey" placeholder="Brak"></label><p>Skrót działa poza polami tekstowymi, bez Ctrl, Alt i Meta. PPM na znaku zakazu zwija panel.</p></div></section>`;
    const panel = root.querySelector('.panel'), header = root.querySelector('header');
    const settings = root.querySelector('.settings'), gearButton = root.querySelector('.gear');
    const status = root.querySelector('#status');
    const labels = { clan: 'Członków klanu', friend: 'Przyjaciół', clanFriend: 'Sojuszników klanu', other: 'Pozostałych', enemy: 'Wrogów', clanEnemy: 'Wrogów klanu' };
    for (const [key, text] of Object.entries(labels)) {
        const label = document.createElement('label'), input = document.createElement('input');
        input.type = 'checkbox'; input.checked = !!config.attack[key];
        input.addEventListener('change', () => { config.attack[key] = input.checked; save(); });
        label.append(input, document.createTextNode(text)); root.querySelector('#relations').append(label);
    }
    for (const input of root.querySelectorAll('[data-key]')) {
        const key = input.dataset.key;
        if (input.type === 'checkbox') input.checked = !!config[key];
        else input.value = Array.isArray(config[key]) ? config[key].join('\n') : config[key];
        input.addEventListener('change', () => {
            config[key] = input.type === 'checkbox' ? input.checked : input.tagName === 'TEXTAREA'
                ? input.value.split('\n').map(s => s.trim()).filter(Boolean) : input.value;
            save();
        });
    }
    function place() {
        if (window.__gogatkiTileDock?.isDocked(host)) return;
        const box = host.getBoundingClientRect();
        config.x = Math.max(0, Math.min(Number(config.x) || 0, innerWidth - box.width));
        config.y = Math.max(0, Math.min(Number(config.y) || 0, innerHeight - box.height));
        host.style.left = `${config.x}px`; host.style.top = `${config.y}px`;
    }
    function render(preserveRight = true) {
        // Preserve the right edge only for a user-initiated size change.
        // At startup, x/y already describe the saved collapsed/expanded state.
        const right = preserveRight ? host.getBoundingClientRect().right : null;
        const height = 28; // Independent of the main Gogatki launcher size.
        host.style.setProperty('--tile', `${height}px`);
        panel.classList.toggle('collapsed', config.collapsed);
        root.querySelector('strong').hidden = config.collapsed;
        root.querySelector('.body').hidden = config.collapsed;
        settings.hidden = config.collapsed || !config.settings;
        gearButton.setAttribute('aria-expanded', String(!settings.hidden));
        if (right !== null) config.x = right - host.getBoundingClientRect().width;
        place(); save();
    }
    gearButton.addEventListener('click', () => {
        if (config.collapsed) config.collapsed = false;
        else config.settings = !config.settings;
        render();
    });
    gearButton.addEventListener('contextmenu', event => { event.preventDefault(); config.collapsed = true; render(); });
    root.querySelector('#attack').addEventListener('click', attack);
    let drag;
    header.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('button')) return;
        drag = { x: event.clientX - config.x, y: event.clientY - config.y };
        header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', event => {
        if (!drag) return;
        config.x = event.clientX - drag.x; config.y = event.clientY - drag.y; place();
    });
    const endDrag = () => { drag = null; save(); };
    header.addEventListener('pointerup', endDrag); header.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', () => { place(); save(); });
    document.addEventListener('keydown', event => {
        if (!config.hotkey || event.code !== config.hotkey || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.composedPath().some(el => el instanceof HTMLElement && (el.matches('input,textarea,select') || el.isContentEditable))) return;
        event.preventDefault(); attack();
    });
    render(false); installHook();
    // Ponowne podpięcie, jeżeli gra lub inny dodatek zastąpi _g po uruchomieniu.
    setInterval(installHook, 1000);
})();
}});



