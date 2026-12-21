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

GogatkiRuntime.register({
  id: 'qf', name: 'QF',
  description: 'Szybka walka według typu potworów, wielkości grupy i poziomów.',
  start() {
    const previous = unsafeWindow.__smartAutofightStandalone;
    if (previous?.settings && !previous.stopped) {
      const node = document.getElementById('smart-autofight-standalone');
      const rect = node?.getBoundingClientRect();
      const prior = GM_getValue('qf:global:v1', {}) || {};
      GM_setValue('qf:global:v1', { ...prior, ...previous.settings, ui: {
        collapsed: unsafeWindow.GogatkiWindows.root(node)?.querySelector('.panel')?.classList.contains('collapsed') || false,
        x: rect?.x ?? 100, y: rect?.y ?? 100
      }});
      previous.destroy();
    }
(() => {
  'use strict';
  const defaults = () => ({ active: false, common: false, elite: false, elite2: false,
    elite3: false, hero: false, titan: false, colossus: false, pvp: false, groupPvp: false,
    maxGrp: '', lvlDiff: '', players: [] });

  const battleEnded = f => f && (Number(f.endBattle) === 1 || Number(f.close) === 1);

  // Base rules follow SmartAutofight.vue; group PvP has its own opt-in setting.
  function createCore(settings, game) {
    let initiated = false, requestedFast = false;
    const npcSnapshot = new Map();
    let snapshotMap = game.mapId?.();
    function refreshNpcs() {
      const currentMap = game.mapId?.();
      if (currentMap !== snapshotMap) { npcSnapshot.clear(); snapshotMap = currentMap; }
      const now = Date.now();
      for (const [id, entry] of npcSnapshot) if (now - entry.seen > 20000) npcSnapshot.delete(id);
      for (const npc of game.npcs()) if (npc?.id != null) npcSnapshot.set(String(npc.id), { npc: { ...npc }, seen: now });
    }
    function findNpc(id) { return game.npc(id) || npcSnapshot.get(String(id))?.npc; }
    const group = npc => {
      const live = game.npcs();
      const source = live.some(n => String(n.id) === String(npc.id)) ? live : [...npcSnapshot.values()].map(entry => entry.npc);
      const members = npc.grp ? source.filter(n => n.grp === npc.grp) : [npc];
      return members.length ? members : [npc];
    };
    function groupKind(members) {
      const wt = Math.max(...members.map(n => Number(n.wt) || 0));
      return wt > 99 ? 'titan' : wt > 89 ? 'colossus' : wt > 79 ? 'hero' :
        wt > 29 ? 'elite3' : wt > 19 ? 'elite2' : wt > 9 ? 'elite' : 'common';
    }
    function kind(npc) { refreshNpcs(); return groupKind(group(npc)); }
    function allowedGroup(members) {
      if (settings.maxGrp !== '' && members.length > Number(settings.maxGrp)) return false;
      if (settings.lvlDiff !== '') {
        const heroLevel = Number(game.hero().lvl);
        const levels = members.map(n => Number(n.lvl));
        if (!Number.isFinite(heroLevel) || levels.some(n => !Number.isFinite(n))) return false;
        if (heroLevel - Math.max(...levels) < Number(settings.lvlDiff)) return false;
      }
      return true;
    }
    function allowed(npc) { refreshNpcs(); return allowedGroup(group(npc)); }
    function attack(query) {
      if (!settings.active || typeof query !== 'string' || !query.startsWith('fight&a=attack')) return query;
      initiated = requestedFast = false;
      refreshNpcs();
      const params = new URLSearchParams(query);
      const npc = game.npc(Math.abs(Number(params.get('id'))));
      if (!npc || !allowed(npc)) return query;
      initiated = true;
      requestedFast = Boolean(settings[kind(npc)]);
      if (requestedFast) params.set('ff', '1');
      return params.toString().replace(/^fight=/, 'fight');
    }
    function battle(f) {
      if (!settings.active || !f?.init || battleEnded(f)) return false;
      const warriors = Object.entries(f.w || {});
      refreshNpcs();
      let fast = false;
      if (!initiated || (requestedFast && String(f.auto) === '0')) {
        const entry = warriors.find(([, n]) => n.npc);
        const npc = entry && findNpc(Math.abs(Number(entry[0])));
        fast = Boolean(npc && allowed(npc) && settings[kind(npc)]);
        if (entry && !npc) {
          // A party member may enter after the monsters have left the map's NPC list.
          // Use battle metadata only when every monster's type and level are known.
          const monsters = warriors.filter(([, n]) => n.npc).map(([id,n]) => {
            const wt = n.wt ?? n.warrior_type, lvl = n.lvl ?? n.level;
            return wt != null && lvl != null && Number.isFinite(Number(wt)) && Number.isFinite(Number(lvl)) ?
              { id: Math.abs(Number(id)), wt: Number(wt), lvl: Number(lvl) } : null;
          });
          fast = monsters.every(Boolean) && allowedGroup(monsters) && Boolean(settings[groupKind(monsters)]);
        }
      }
      if (String(f.auto) === '0' && warriors.length <= 2) {
        const opponent = warriors.map(([, n]) => n).find(n => n.team !== f.myteam);
        fast ||= Boolean(opponent && !opponent.npc &&
          (settings.pvp || settings.players.includes(opponent.name)));
      }
      if (settings.groupPvp && String(f.auto) === '0' && warriors.length > 2) {
        const ownTeam = f.myteam ?? warriors.find(([id]) => String(id) === String(game.hero()?.id))?.[1]?.team;
        fast ||= ownTeam != null && warriors.some(([, n]) =>
          n.team != null && String(n.team) !== String(ownTeam) && (!n.npc || n.npc === '0'));
      }
      return fast;
    }
    return { attack, battle, kind, allowed, refreshNpcs,
      reset() { initiated = requestedFast = false; npcSnapshot.clear(); } };
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = { defaults, createCore };
    return;
  }
  const window = typeof unsafeWindow !== 'undefined' ? unsafeWindow : globalThis.window;
  if (window.top !== window.self || window.__smartAutofightStandalone) return;
  const lifecycle = { stopped: false };
  window.__smartAutofightStandalone = lifecycle;
  const removers = [];
  let host, settings, save, refresh, core;
  let lastStatus = 'Gotowy';
  function status(message) {
    lastStatus = message;
    const line = unsafeWindow.GogatkiWindows.root(host)?.querySelector('.status');
    if (line) line.textContent = message;
  }
  function report(error) { console.error('[QF]', error); }
  function hook(object, key, before, after) {
    const original = object[key];
    if (typeof original !== 'function') throw new Error(`Brak funkcji gry: ${key}`);
    const wrapped = function (...args) {
      if (!lifecycle.stopped && before) { try { before(args); } catch (error) { report(error); } }
      const result = Reflect.apply(original, this, args);
      if (!lifecycle.stopped && after) { try { after(args, result); } catch (error) { report(error); } }
      return result;
    };
    object[key] = wrapped;
    removers.push(() => { if (object[key] === wrapped) object[key] = original; });
  }
  lifecycle.destroy = () => {
    lifecycle.stopped = true;
    removers.reverse().forEach(fn => fn());
    host?.remove();
    delete window.__smartAutofightStandalone;
  };
  const normalize = n => ({ ...n, wt: n.wt ?? n.warrior_type ?? 0,
    lvl: n.lvl ?? n.level, grp: n.grp ?? n.group ?? 0 });
  function boot() {
    if (lifecycle.stopped) return;
    const ni = Boolean(window.Engine?.communication && window.Engine?.hero?.d);
    const engine = ni ? window.Engine : window.g;
    const parserOwner = ni ? engine.communication : window;
    const parserKey = ni ? 'parseJSON' : 'parseInput';
    if (!document.body || !engine || typeof window._g !== 'function' ||
        typeof parserOwner?.[parserKey] !== 'function' || !(ni ? engine.allInit : window.hero?.id)) {
      timer = setTimeout(boot, 500);
      return;
    }
    const hero = () => ni ? engine.hero.d : window.hero;
    const npcs = () => Object.entries(ni ? engine.npcs.check() : engine.npc || {})
      .map(([id,n]) => { const data = ni ? n.d : n; return normalize({ ...data, id: data.id ?? id }); });
    const npc = id => {
      const data = ni ? engine.npcs.getById(id)?.d : engine.npc?.[id];
      return data ? normalize(data) : null;
    };
    // Userscript storage is shared across matching world domains and characters.
    const storageKey = 'qf:global:v1';
    const legacyKey = `smart-autofight:1:${location.hostname}:${hero().id}`;
    const globalStorage = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    let stored = {};
    try {
      const global = globalStorage ? GM_getValue(storageKey, null) : localStorage.getItem(storageKey);
      stored = (typeof global === 'string' ? JSON.parse(global) : global) ??
        JSON.parse(localStorage.getItem(legacyKey)) ?? {};
    } catch (error) { report(error); }
    settings = defaults();
    for (const key of Object.keys(settings)) {
      if (typeof settings[key] === 'boolean' && typeof stored[key] === 'boolean') settings[key] = stored[key];
    }
    for (const key of ['maxGrp', 'lvlDiff']) {
      if (stored[key] !== '' && Number.isFinite(Number(stored[key])) && stored[key] != null)
        settings[key] = key === 'maxGrp' ? Math.max(1, Math.trunc(Number(stored[key]))) : Number(stored[key]);
    }
    settings.players = Array.isArray(stored.players) ? stored.players.filter(n => typeof n === 'string') : [];
    const ui = { collapsed: Boolean(stored.ui?.collapsed),
      x: Number.isFinite(stored.ui?.x) ? stored.ui.x : Math.max(0, innerWidth - 270),
      y: Number.isFinite(stored.ui?.y) ? stored.ui.y : 100 };
    save = () => {
      try {
        const value = { ...settings, ui };
        if (globalStorage) GM_setValue(storageKey, value);
        else localStorage.setItem(storageKey, JSON.stringify(value));
      } catch (error) { report(error); }
    };
    core = createCore(settings, { hero, npcs, npc, mapId: () => ni ? engine.map?.d?.id : window.map?.id });
    core.refreshNpcs();
    hook(window, '_g', args => {
      const previous = args[0];
      args[0] = core.attack(previous);
      if (typeof previous === 'string' && previous.startsWith('fight&a=attack'))
        status(previous !== args[0] ? 'Zastosowano regułę ataku' : 'Odebrano atak');
    });
    // Read the packet before the game and other addons can consume/mutate it.
    // Keep the decision per invocation so nested parser calls cannot overwrite it.
    const decisions = new WeakMap();
    let generation = 0;
    const resetBattle = () => { generation++; core.reset(); };
    hook(parserOwner, parserKey, args => {
      const packet = args[0];
      if (battleEnded(packet?.f) || packet?.town) resetBattle();
      if (!packet?.town) core.refreshNpcs();
      const frame = packet?.f?.init ? { ...packet.f, w: Object.fromEntries(Object.entries(packet.f.w || {}).map(([id,n]) => [id,{ ...n }])) } : null;
      decisions.set(args, { fast: core.battle(frame), frame, generation });
      if (packet?.f?.init) status(settings.active ? 'Odebrano początek walki' : 'QF jest wyłączony');
    }, args => {
      const decision = decisions.get(args);
      core.refreshNpcs();
      if (!decision || generation !== decision.generation || !(decision.fast || core.battle(decision.frame))) return;
      // Let all parser wrappers finish before sending a game request.
      setTimeout(() => {
        if (lifecycle.stopped || !settings.active || generation !== decision.generation) return;
        const members = ni ? Array.from(engine.party?.getMembers?.()?.entries?.() || []).map(([id,m]) => ({ ...m, id: m?.id ?? id })) :
          Object.entries(engine.party || {}).map(([id, m]) => ({ ...m, id: Number(id), leader: m.r }));
        const leader = members.some(m => [true, 1, '1'].includes(m.leader) && Number(m.id) === Number(hero().id));
        window._g(leader ? 'fight&a=auto' : 'fight&a=f&enabled=1', () => {});
        status('Wysłano szybką walkę');
      }, 0);
    });
    if (ni && typeof engine.battle?.close === 'function') hook(engine.battle, 'close', resetBattle);
    if (!ni && typeof window.closeBattle === 'function') hook(window, 'closeBattle', resetBattle);
    buildPanel(ui);
    lifecycle.settings = settings;
  }
  let timer;
  removers.push(() => clearTimeout(timer));

  function buildPanel(ui) {
    host = document.createElement('div');
    host.id = 'smart-autofight-standalone';
    // Isolate the entire panel from game styles, including inherited text effects.
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483000;display:block';
    const root = unsafeWindow.GogatkiWindows.createSurface(host);
    root.innerHTML = `<style>
      :host{all:initial;font:12px Arial,sans-serif;color:#c7d0d9;text-shadow:none}
      *{box-sizing:border-box}button,input,textarea{font:inherit;color:inherit;text-shadow:none}
      .panel{font:12px Arial,sans-serif;color:#c7d0d9;text-shadow:none;background:#171b20;border:1px solid #668298;border-radius:4px;width:242px;max-width:100vw;overflow:hidden}
      header{height:26px;background:#252b31;display:flex;align-items:center;gap:6px;padding:0 5px;cursor:move;touch-action:none}
      .title{color:#12c9bd;font-weight:bold;flex:1;white-space:nowrap}button{cursor:pointer;border:1px solid #6d879a;border-radius:3px;background:#38566c;min-height:21px;padding:1px 6px}
      .q-control{width:22px;padding:0;display:grid;place-items:center;color:#74838d;flex-shrink:0;background:#252b31}.q-control.active{color:#12c9bd}.q-control svg{width:18px;height:18px;display:block;flex:none;pointer-events:none}
      button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
      main{padding:9px;max-height:calc(100vh - 50px);overflow:auto}p{margin:0 0 8px;color:#b1c0cb;font-size:11px;line-height:1.4}
      .types{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:11px}
      label{display:flex;align-items:center;gap:6px;line-height:1.3;margin:7px 0}.types label{margin:0}
      input[type=checkbox]{appearance:none;flex:0 0 14px;width:14px;height:14px;margin:0;border:1px solid #668298;background:#171b20;border-radius:2px;display:grid;place-content:center}
      input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border-left:2px solid #12c9bd;border-bottom:2px solid #12c9bd;transform:translateY(-1px) rotate(-45deg)}
      input[type=number],textarea{background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;width:100%;min-width:0}
      .field{display:grid;grid-template-columns:1fr 65px;gap:8px}textarea{resize:vertical;min-height:62px}.section{border-top:1px solid #668298;margin-top:10px;padding-top:8px}
      [hidden]{display:none!important}.panel.collapsed{width:var(--tile);height:var(--tile)}.collapsed header{padding:0;width:100%;height:100%;justify-content:center}
      .collapsed .q-control{border:0;background:none;width:100%;height:100%}.collapsed .title{display:none}
    </style><div class="panel"><header><span class="title">QF</span><button class="q-control" type="button" aria-label="QF" title="LPM: rozwiń lub zwiń · PPM: włącz lub wyłącz"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="11" cy="11" rx="7" ry="7.5"/><path d="m12 13 7.5 7"/></svg></button></header><main><p class="status" role="status">Gotowy</p><p>Szybka walka z:</p><div class="types"></div><div class="options"></div><label class="field">Max grupa potworów<input type="number" min="1" step="1" data-key="maxGrp"></label><label class="field">Przewaga poziomów<input type="number" step="1" data-key="lvlDiff"></label><p>Puste pole oznacza brak limitu. Przewaga: Twój poziom minus najwyższy poziom w grupie.</p><div class="section"><label for="players">Szybka walka z graczami:</label><textarea id="players" placeholder="Jeden nick w wierszu" spellcheck="false"></textarea><p>Dokładne nicki. Opcja PvP obejmuje wszystkie pojedynki 1 na 1.</p></div></main></div>`;
    document.body.appendChild(host);
    status(lastStatus);
    const panel = root.querySelector('.panel'), header = root.querySelector('header');
    const control = root.querySelector('.q-control');
    const addCheck = (key, name, container) => {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox'; input.checked = settings[key];
      label.append(input, document.createTextNode(name)); container.append(label);
      input.addEventListener('change', () => { settings[key] = input.checked; core.reset(); save(); });
    };
    for (const [key, name] of Object.entries({ common: 'Zwykłe', elite: 'Elity', elite2: 'Elity II',
      elite3: 'Elity III', hero: 'Herosi', titan: 'Tytani', colossus: 'Kolosy' }))
      addCheck(key, name, root.querySelector('.types'));
    for (const [key, name] of Object.entries({ pvp: 'PvP', groupPvp: 'USTAWKI' })) addCheck(key, name, root.querySelector('.options'));
    root.querySelectorAll('input[type=number]').forEach(input => {
      input.value = settings[input.dataset.key];
      input.addEventListener('change', () => {
        if (!input.checkValidity()) { input.reportValidity(); return; }
        settings[input.dataset.key] = input.value === '' ? '' : Number(input.value);
        core.reset(); save();
      });
    });
    const players = root.querySelector('textarea'); players.value = settings.players.join('\n');
    players.addEventListener('change', () => {
      settings.players = [...new Set(players.value.split(/\r?\n/).map(n => n.trim()).filter(Boolean))]; save();
    });
    function place() {
      const box = host.getBoundingClientRect();
      ui.x = Math.min(Math.max(0, ui.x), Math.max(0, innerWidth - box.width));
      ui.y = Math.min(Math.max(0, ui.y), Math.max(0, innerHeight - box.height));
      host.style.left = `${ui.x}px`; host.style.top = `${ui.y}px`;
    }
    let firstRender = true;
    refresh = () => {
      const right = host.getBoundingClientRect().right;
      const launcher = document.querySelector('#gogatki .launcher, .gogatki .launcher, [data-gogatki] .launcher');
      const tile = launcher?.getBoundingClientRect().height || 28;
      panel.style.setProperty('--tile', `${tile}px`);
      panel.classList.toggle('collapsed', ui.collapsed);
      root.querySelector('main').hidden = ui.collapsed;
      control.setAttribute('aria-expanded', String(!ui.collapsed));
      control.classList.toggle('active', settings.active);
      control.setAttribute('aria-label', `QF ${settings.active ? 'włączony' : 'wyłączony'}. LPM: ${ui.collapsed ? 'rozwiń' : 'zwiń'}. PPM: ${settings.active ? 'wyłącz' : 'włącz'}.`);
      control.title = `QF: ${settings.active ? 'włączony' : 'wyłączony'} · LPM: rozwiń lub zwiń · PPM: włącz lub wyłącz`;
      if (!firstRender && right > 0) ui.x = right - host.getBoundingClientRect().width;
      firstRender = false;
      place(); save();
    };
    control.addEventListener('click', () => {
      ui.collapsed = !ui.collapsed;
      refresh();
    });
    control.addEventListener('contextmenu', event => {
      event.preventDefault();
      settings.active = !settings.active;
      core.reset(); refresh();
    });
    let drag;
    header.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: ui.x, top: ui.y };
      header.setPointerCapture(event.pointerId); event.preventDefault();
    });
    header.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      ui.x = drag.left + event.clientX - drag.x; ui.y = drag.top + event.clientY - drag.y; place();
    });
    const stopDrag = () => { if (drag) { drag = null; save(); } };
    header.addEventListener('pointerup', stopDrag); header.addEventListener('pointercancel', stopDrag);
    const resize = () => { place(); save(); };
    window.addEventListener('resize', resize); removers.push(() => window.removeEventListener('resize', resize));
    // Position before the first render so restoring a saved position preserves its coordinates.
    host.style.left = `${ui.x}px`; host.style.top = `${ui.y}px`;
    panel.classList.toggle('collapsed', ui.collapsed);
    refresh();
  }
  boot();
})();

  }
});




