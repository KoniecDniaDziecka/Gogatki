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



