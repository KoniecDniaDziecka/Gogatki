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

GogatkiRuntime.register({id:"pvp-info",name:"PVP Info",description:"Powiadomienia o walkach PvP i ich wynikach na czacie klanowym.",start() {
    // Keep checkbox styling consistent in already installed Gogatki panels.
    const gogatkiRoot = unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'));
    if (gogatkiRoot && !gogatkiRoot.getElementById('gogatki-anty-x-checkboxes')) {
        const checkboxStyle = document.createElement('style');
        checkboxStyle.id = 'gogatki-anty-x-checkboxes';
        checkboxStyle.textContent = "input[type=\"checkbox\"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}\ninput[type=\"checkbox\"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}\ninput[type=\"checkbox\"]::before{content:none!important;display:none!important}\ninput[type=\"checkbox\"]::after{content:none!important;display:none!important}\ninput[type=\"checkbox\"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}\ninput[type=\"checkbox\"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}\ninput[type=\"checkbox\"]:disabled{opacity:.45;cursor:not-allowed}\n";
        gogatkiRoot.appendChild(checkboxStyle);
    }

(function () {
    'use strict';
    const defaults = { attacker: true, attacked: true, group: true,
        extendedTeamInfo: true, extendedEnemyInfo: true, fightResult: true,
        compact: false, right: 24, top: 150 };

    // Independent state machine, also exercised by the local tests.
    function createNotifier(context, settings, send) {
        let battle = null;
        function handleFight(f) {
            if (!f || typeof f !== 'object') return;
            const c = context(), cfg = settings();
            if (f.init && !f.endBattle && !battle) {
                const warriors = Object.entries(f.w || {}).map(([id, w]) => ({ ...w, id: w.id ?? id }));
                const team = Number(f.myteam);
                const eligible = c.hero?.clan && Number(c.map?.pvp) === 2 &&
                    warriors.length >= 2 && !warriors.some(w => Number(w.npc)) &&
                    (warriors.length <= 2 || cfg.group) &&
                    (team === 1 && cfg.attacker || team === 2 && cfg.attacked);
                battle = { character: c.character, reported: false, result: null, nick: c.hero?.nick };
                if (eligible) {
                    let message = 'Walka ';
                    const describe = w => `${w.name ?? w.nick ?? '?'} (${w.lvl ?? '?'}${w.prof ?? ''})`;
                    if (warriors.length > 2) {
                        const own = warriors.filter(w => Number(w.team) === team).length;
                        message += `grupowa (${own} vs ${warriors.length - own})`;
                    } else {
                        const enemy = warriors.find(w => String(w.id) !== String(c.hero.id));
                        if (!enemy) return;
                        const hero = describe({ ...c.hero, name: c.hero.nick });
                        message += team === 1 ? `pomiędzy ${hero} a ${describe(enemy)}` : `pomiędzy ${describe(enemy)} a ${hero}`;
                    }
                    send(`${message} na mapie ${c.map.name ?? '?'} (${c.hero.x},${c.hero.y})`);
                    if (warriors.length > 2) {
                        for (const [option, own, label] of [['extendedTeamInfo', true, 'Moja drużyna: '], ['extendedEnemyInfo', false, 'Przeciwnicy: ']]) {
                            if (cfg[option]) send((label + warriors.filter(w => (Number(w.team) === team) === own).map(describe).join(', ')).slice(0, 300));
                        }
                    }
                    battle.reported = !!cfg.fightResult;
                }
            }
            if (battle?.reported && c.character === battle.character && Array.isArray(f.m)) {
                const winner = f.m.find(line => typeof line === 'string' && /winner=/.test(line));
                // Ordinary combat rounds must not overwrite an already known winner.
                if (winner) {
                    const value = winner.slice(winner.indexOf('winner=') + 7).split(/[;\n]/)[0];
                    battle.result = value.startsWith('?') ? 'Walka przerwana!' :
                        value.split(',').some(name => name.trim() === battle.nick) ? 'Walka wygrana!' : 'Walka przegrana!';
                }
                if (f.endBattle && !battle.result) battle.result = 'Walka przerwana!';
            }
        }
        function close() {
            const previous = battle;
            battle = null;
            const c = context();
            if (previous?.reported && previous.result && settings().fightResult &&
                c.character === previous.character && c.hero?.clan) send(previous.result);
        }
        return { handleFight, close, reset() { battle = null; } };
    }
    if (typeof module === 'object' && module.exports) { module.exports = { createNotifier, defaults }; return; }
    const win = unsafeWindow;
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(win.location.hostname)?.[1];
    if (win.top !== win.self || !world || ['www', 'forum', 'commons', 'new'].includes(world)) return;
    if (win.__pvpClanNotificator) return;
    win.__pvpClanNotificator = true;
    const context = () => {
        const hero = win.Engine?.hero?.d ?? win.hero;
        return { hero, map: win.Engine?.map?.d ?? win.map,
            character: `${win.location.hostname}:${hero?.id ?? ''}` };
    };
    let character, config, panel, status, queue = [], lastSent = 0;
    const key = () => 'pvp-clan-notificator:global:v1';
    const save = () => GM_setValue(key(), { ...config });
    function say(text) { if (status) status.textContent = text; }
    function syncCharacter() {
        const c = context();
        if (!c.hero?.id) return false;
        if (character !== c.character) {
            character = c.character;
            let stored;
            try {
                stored = GM_getValue(key(), null);
                // Migrate once from the first character opened after updating.
                if (stored === null) stored = GM_getValue(`pvp-clan-notificator:v1:${character}`, {});
            } catch { stored = {}; }
            config = { ...defaults };
            if (stored && typeof stored === 'object') {
                for (const field of Object.keys(defaults)) {
                    if (typeof defaults[field] === 'boolean' && typeof stored[field] === 'boolean') config[field] = stored[field];
                    if (typeof defaults[field] === 'number' && Number.isFinite(stored[field])) config[field] = stored[field];
                }
            }
            save();
            queue = []; notifier.reset();
            if (panel) render();
        }
        return true;
    }
    const notifier = createNotifier(context, () => config, text => queue.push({ text, character, time: Date.now() }));
    function receive(data) {
        try {
            if (!syncCharacter() || !data || typeof data !== 'object') return;
            if (data.f) notifier.handleFight(data.f);
        } catch (error) { console.error('[PVP Info]', error); say('Błąd odczytu walki.'); }
    }
    const wrapped = new WeakSet();
    function hook(object, method, after) {
        const original = object?.[method];
        if (typeof original !== 'function' || wrapped.has(original)) return false;
        function wrapper(...args) {
            const result = Reflect.apply(original, this, args);
            try { after(args); } catch (error) { console.error('[PVP Info]', error); }
            return result;
        }
        wrapped.add(wrapper);
        object[method] = wrapper;
        return true;
    }
    function installHooks() {
        if (win.Engine?.communication) {
            hook(win.Engine.communication, 'parseJSON', args => receive(args[0]));
            hook(win.Engine.battle, 'close', () => { syncCharacter(); notifier.close(); });
        } else {
            hook(win, 'parseInput', args => receive(args[0]));
            hook(win, 'closeBattle', () => { syncCharacter(); notifier.close(); });
        }
    }
    function flush() {
        if (!queue.length || Date.now() - lastSent < 1500) return;
        const entry = queue[0], c = context();
        if (entry.character !== c.character || !c.hero?.clan || Date.now() - entry.time > 30000) { queue.shift(); return; }
        if (typeof win._g !== 'function' || win.g?.logoff?.start || win.Engine?.lock?.check?.('logoff')) return;
        queue.shift(); lastSent = Date.now();
        try { win._g('chat&channel=clan', false, { c: entry.text }); say('Przekazano wiadomość na czat klanowy.'); }
        catch (error) { console.error('[PVP Info]', error); say('Nie udało się wysłać wiadomości.'); }
    }
    function tileHeight() {
        return 28; // Independent of the main Gogatki launcher size.
    }
    function position() {
        if (window.__gogatkiTileDock?.isDocked(panel)) return;
        // Reserve expanded width so toggling never shifts the right-hand anchor.
        const width = Math.min(242, win.innerWidth - 8);
        config.right = Math.max(0, Math.min(config.right, Math.max(0, win.innerWidth - width)));
        config.top = Math.max(0, Math.min(config.top, Math.max(0, win.innerHeight - (panel.getBoundingClientRect().height || tileHeight()))));
        panel.style.right = `${config.right}px`; panel.style.top = `${config.top}px`;
    }
    function render() {
        const root = unsafeWindow.GogatkiWindows.root(panel);
        root.querySelector('main').hidden = config.compact;
        panel.dataset.compact = String(config.compact);
        panel.style.setProperty('--tile-height', `${tileHeight()}px`);
        root.querySelector('b').hidden = config.compact;
        panel.style.width = config.compact ? `${tileHeight()}px` : '242px';
        for (const input of root.querySelectorAll('input')) input.checked = config[input.dataset.key];
        root.querySelector('[data-settings]').setAttribute('aria-expanded', String(!config.compact));
        root.querySelector('[data-settings]').title = config.compact ? 'Rozwiń PVP Info' : 'Zminimalizuj PVP Info';
        say('Aktywny — oczekiwanie na PvP.');
        position();
    }
    function mount() {
        panel = document.createElement('div'); panel.id = 'pvp-clan-notificator';
        panel.style.cssText = 'position:fixed;z-index:2147483646;width:242px;max-width:calc(100vw - 8px)';
        const root = unsafeWindow.GogatkiWindows.createSurface(panel);
        root.innerHTML = `<style>
            :host{all:initial;color:#dce6ee;font:12px/1.4 Arial,sans-serif}*{box-sizing:border-box;font:inherit}
            section{background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden;box-shadow:0 6px 22px #0009}
            header{display:flex;align-items:center;gap:6px;min-height:30px;padding:3px 5px;background:#252b31;cursor:move;touch-action:none}
            b{flex:1;font-weight:600;color:#12c9bd}button{color:#12c9bd;background:none;border:0;cursor:pointer;padding:2px;display:flex;align-items:center;justify-content:center;width:24px;height:24px;flex-shrink:0}button svg{display:block;width:18px;height:18px;pointer-events:none}
            :host([data-compact="true"]) section{height:var(--tile-height)}
            :host([data-compact="true"]) header{height:100%;min-height:0;padding:0;gap:0;justify-content:center}
            :host([data-compact="true"]) button{width:100%;height:100%;padding:0}
            main{padding:8px;max-height:70vh;overflow:auto}label{display:flex;align-items:center;gap:6px;margin:6px 0}
            input{accent-color:#12c9bd;width:14px;height:14px;margin:0;cursor:pointer}p{margin:8px 0 4px;color:#b1c0cb}
            [hidden]{display:none!important}small{display:block;color:#b1c0cb;font-size:11px;margin-top:8px}
            :focus-visible{outline:2px solid #12c9bd;outline-offset:2px}
        input[type="checkbox"]{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;position:relative!important;transform:none!important;filter:none!important;display:grid!important;place-content:center!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;flex:none!important;padding:0!important;margin:0!important;border:1px solid #668298!important;border-radius:3px!important;background:#252b31!important;background-image:none!important;box-shadow:none!important;cursor:pointer;font:12px Arial,sans-serif!important;text-shadow:none!important;-webkit-text-stroke:0!important}
input[type="checkbox"]:checked{border-color:#668298!important;background:#252b31!important;background-image:none!important}
input[type="checkbox"]::before{content:none!important;display:none!important}
input[type="checkbox"]::after{content:none!important;display:none!important}
input[type="checkbox"]:checked::after{content:'✓'!important;display:block!important;position:static!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;background:none!important;box-shadow:none!important;color:#12c9bd!important;-webkit-text-fill-color:#12c9bd!important;-webkit-text-stroke:0!important;text-shadow:none!important;font:12px/12px Arial,sans-serif!important}
input[type="checkbox"]:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
input[type="checkbox"]:disabled{opacity:.45;cursor:not-allowed}
</style><section><header><b>PVP Info</b><button data-settings title="Zminimalizuj PVP Info" aria-label="Zwiń lub rozwiń PVP Info"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 3 4 1 11 12-3 3L4 7Z M14 17l6-6 M17 17l4 4 M19 22l3-3"/><path d="m20 3-4 1L5 16l3 3L20 7Z M10 17l-6-6 M7 17l-4 4 M5 22l-3-3"/></svg></button></header>
        <main><p>Wysyłaj powiadomienia gdy:</p>
        ${[['attacker','Atakujesz przeciwnika'],['attacked','Jesteś atakowany'],['group','Walki grupowe']].map(([id,label]) => `<label><input type="checkbox" data-key="${id}">${label}</label>`).join('')}
        <p>Dodatkowe informacje:</p>
        ${[['extendedTeamInfo','Skład swojej drużyny'],['extendedEnemyInfo','Skład przeciwników'],['fightResult','Wynik po zamknięciu walki']].map(([id,label]) => `<label><input type="checkbox" data-key="${id}">${label}</label>`).join('')}
        <small>Składy drużyn dotyczą walk grupowych. Powiadomienia trafiają na czat klanowy na czerwonych mapach PvP.</small><small role="status"></small></main></section>`;
        status = root.querySelector('[role=status]');
        root.addEventListener('change', event => {
            const field = event.target.dataset.key;
            if (!Object.hasOwn(defaults, field)) return;
            config[field] = event.target.checked;
            save(); render();
        });
        const button = root.querySelector('[data-settings]');
        button.onclick = () => { config.compact = !config.compact; save(); render(); };
        button.oncontextmenu = event => { event.preventDefault(); config.compact = !config.compact; save(); render(); };
        const header = root.querySelector('header'); let drag;
        header.onpointerdown = event => {
            if (event.button !== 0 || event.target.closest('button,input,label')) return;
            drag = { x: event.clientX, y: event.clientY, right: config.right, top: config.top };
            header.setPointerCapture(event.pointerId); event.preventDefault();
        };
        header.onpointermove = event => { if (drag) { config.right = drag.right + drag.x - event.clientX; config.top = drag.top + event.clientY - drag.y; position(); } };
        header.onpointerup = header.onpointercancel = () => { if (drag) { drag = null; save(); } };
        win.addEventListener('resize', position);
        document.body.appendChild(panel); render();
    }
    function tick() {
        if (!syncCharacter()) return;
        installHooks();
        if (!panel && document.body) mount();
        flush();
    }
    setInterval(tick, 250); tick();
})();
}});



