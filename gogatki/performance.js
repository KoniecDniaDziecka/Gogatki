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

// Local, opt-in measurement of the whole game page. No game requests or addon toggles.
GogatkiPerformanceRuntime.register({
  apiVersion: 1,
  create({ getContext = () => ({}), readValue = (_key, fallback) => fallback, writeValue = () => {} } = {}) {
    const w = unsafeWindow, doc = w.document, version = '1.0.0';
    if (w.__gogatkiPerformance) return w.__gogatkiPerformance;
    const root = unsafeWindow.GogatkiWindows.root(doc.getElementById('gogatek-panel')), footer = root?.querySelector('footer');
    if (!footer) throw Error('Brak panelu Gogatków.');
    const previousKey = 'gogatki:performance:last:v1';
    let disposed = false, measuring = null, toolsBusy = false, resultTimer = null;
    const host = doc.createElement('div');
    host.style.cssText = 'display:inline-block;position:relative;margin-left:4px';
    const trigger = doc.createElement('button');
    trigger.type = 'button'; trigger.className = 'refresh-list'; trigger.dataset.gogatkiTools = 'true';
    trigger.textContent = 'Narzędzia'; trigger.title = 'Pomiar płynności gry i diagnostyka';
    trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', 'gogatki-tools-menu');
    const menu = doc.createElement('div');
    menu.id = 'gogatki-tools-menu'; menu.hidden = true; menu.setAttribute('role', 'group'); menu.setAttribute('aria-label', 'Narzędzia Gogatków');
    menu.style.cssText = 'position:absolute;left:0;bottom:calc(100% + 4px);width:210px;padding:4px;background:#171b20;border:1px solid #668298;border-radius:4px;box-shadow:0 3px 12px #0008;z-index:2;box-sizing:border-box';
    const button = doc.createElement('button');
    button.type = 'button'; button.className = 'refresh-list'; button.dataset.gogatkiPerformance = 'true';
    button.textContent = 'Sprawdź płynność gry';
    button.title = 'Przez 20 sekund poruszaj się lub walcz. Zapisuje lokalny raport całej gry i porównuje z poprzednim pomiarem. Esc: anuluj.';
    button.style.cssText = 'display:block;width:100%;margin:0;padding:6px 7px;text-align:left;white-space:normal';
    menu.append(button); host.append(trigger, menu); footer.insertBefore(host, footer.querySelector('.apply'));
    const notice = doc.createElement('div');
    notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
    notice.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:#171b20;color:#c7d0d9;border:1px solid #668298;padding:8px 12px;border-radius:4px;font:12px Arial;text-shadow:none;max-width:90vw';
    function show(text) { notice.textContent = text; if (!notice.isConnected) doc.body.append(notice); }
    function close(focus = false) { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); if (focus) trigger.focus(); }
    function open() {
      menu.style.position = 'absolute'; menu.style.marginTop = '0'; menu.hidden = false;
      if (menu.getBoundingClientRect().top < Math.max(0, footer.closest('section')?.getBoundingClientRect().top || 0)) { menu.style.position = 'static'; menu.style.marginTop = '4px'; }
      trigger.setAttribute('aria-expanded', 'true'); button.focus();
    }
    function setBusy(value) { toolsBusy = !!value; trigger.disabled = toolsBusy; for (const action of menu.querySelectorAll('button')) action.disabled = toolsBusy; }
    const onOutside = event => { if (!event.composedPath().includes(host)) close(); };
    trigger.addEventListener('click', () => menu.hidden ? open() : close());
    trigger.addEventListener('keydown', event => { if (event.key === 'ArrowDown') { event.preventDefault(); open(); } });
    host.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { event.preventDefault(); event.stopPropagation(); close(true); } });
    host.addEventListener('focusout', event => { if (!host.contains(event.relatedTarget)) close(); });
    doc.addEventListener('pointerdown', onOutside, true);
    const tools = Object.freeze({ host, trigger, menu, close, setBusy, get busy() { return toolsBusy; } });
    const round = value => Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
    function url(value) {
      if (!value) return null;
      try { const result = new w.URL(value, w.location.href); return /^https?:$/.test(result.protocol) ? (result.origin + result.pathname).slice(0, 350) : result.protocol; }
      catch { return String(value).split(/[?#]/)[0].slice(0, 200); }
    }
    function text(value) { return String(value || '').replace(/https?:\/\/[^\s)]+/g, match => url(match)).slice(0, 1600); }
    function snapshot() {
      let context = {};
      try { context = getContext() || {}; } catch {}
      const activeModules = Array.isArray(context.modules) ? context.modules.slice(0, 100).map(mod => {
        let version = null;
        try { const value = new w.URL(mod.url).searchParams.get('v'); if (/^[\w.-]{1,60}$/.test(value || '')) version = value; } catch {}
        return { id: mod.id, name: mod.name, enabled: mod.enabled === true, running: mod.running === true, version, source: url(mod.url) };
      }) : [];
      const lock = w.Engine?.lock || w.g?.lock;
      let battle = null;
      try { battle = typeof lock?.check === 'function' ? !!lock.check('battle') : !!w.g?.battle; } catch {}
      return {
        gogatkiVersion: context.version || null, interface: w.Engine ? 'NI' : w.g ? 'SI' : 'unknown',
        viewport: { width: w.innerWidth, height: w.innerHeight, pixelRatio: w.devicePixelRatio || 1 },
        battle, modules: activeModules, themeEnabled: doc.documentElement.getAttribute('data-cyberpunk-ni') === 'on',
        integrations: { gargonem: !!w.Gargonem, maddonz: !!w.MaddonzAPI },
        scripts: [...new Set([...doc.querySelectorAll('script[src]')].map(script => url(script.src)).filter(Boolean))].slice(0, 80),
        dom: { elements: doc.getElementsByTagName('*').length, canvases: doc.getElementsByTagName('canvas').length }
      };
    }
    function frames(gaps) {
      const sorted = [...gaps].sort((a, b) => a - b), total = gaps.reduce((sum, gap) => sum + gap, 0);
      const percentile = fraction => sorted.length ? round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]) : null;
      return { samples: gaps.length, fps: total > 0 ? round(gaps.length * 1000 / total) : null,
        medianGapMs: percentile(.5), p95GapMs: percentile(.95), p99GapMs: percentile(.99), maxGapMs: round(sorted.at(-1)),
        gapsOver50ms: gaps.filter(gap => gap > 50).length, gapsOver100ms: gaps.filter(gap => gap > 100).length };
    }
    function download(report) {
      const objectUrl = w.URL.createObjectURL(new w.Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
      const link = doc.createElement('a'); link.href = objectUrl; link.download = 'gogatki-plynnosc.json';
      doc.body.append(link); link.click(); link.remove();
      w.setTimeout(() => w.URL.revokeObjectURL(objectUrl), 10000);
    }
    function measure(durationMs) {
      let finish;
      const promise = new Promise((resolve, reject) => {
        // Take potentially expensive DOM/context snapshots outside the measured interval.
        const start = snapshot(), gaps = [], buckets = [], tasks = [], animations = [], errors = [], observers = [];
        const report = { schema: 1, kind: 'gogatki-game-performance', version, createdAt: new Date().toISOString(),
          browser: { userAgent: w.navigator.userAgent, hardwareConcurrency: w.navigator.hardwareConcurrency || null, deviceMemoryGb: w.navigator.deviceMemory || null },
          requestedDurationMs: durationMs, start, capabilities: { longTasks: false, longAnimationFrames: false, resourceTiming: typeof w.performance.getEntriesByType === 'function' } };
        const started = w.performance.now();
        let ended = false, previous = null, visible = !doc.hidden, visibleSince = started, visibleMs = 0, hiddenCount = doc.hidden ? 1 : 0;
        let taskCount = 0, taskDuration = 0, blockingDuration = 0, animationCount = 0, errorCount = 0;
        let frame = null, timer = null, bucketStart = 0, bucketGaps = [];
        const elapsed = () => visibleMs + (visible ? w.performance.now() - visibleSince : 0);
        function bucket() {
          const end = elapsed();
          if (end > bucketStart) buckets.push({ startMs: round(bucketStart), durationMs: round(end - bucketStart), ...frames(bucketGaps) });
          bucketStart = end; bucketGaps = [];
        }
        function onVisibility() {
          if (visible && doc.hidden) { visibleMs += w.performance.now() - visibleSince; visible = false; hiddenCount++; }
          else if (!visible && !doc.hidden) { visibleSince = w.performance.now(); visible = true; }
          previous = null;
        }
        function onError(event) {
          errorCount++;
          if (errors.length >= 30) return;
          const error = event.error || event.reason;
          errors.push({ atMs: round(elapsed()), message: text(event.message || error?.message || error), source: url(event.filename), stack: text(error?.stack) });
        }
        function observe(type, consume) {
          let observer;
          try {
            if (!w.PerformanceObserver || (w.PerformanceObserver.supportedEntryTypes && !w.PerformanceObserver.supportedEntryTypes.includes(type))) return;
            observer = new w.PerformanceObserver(list => { if (!ended) consume(list.getEntries()); });
            observer.observe({ type, buffered: false }); observers.push({ observer, consume });
            if (type === 'longtask') report.capabilities.longTasks = true;
            if (type === 'long-animation-frame') report.capabilities.longAnimationFrames = true;
          } catch { observer?.disconnect(); }
        }
        observe('longtask', entries => {
          for (const entry of entries) {
            if (entry.startTime < started) continue;
            taskCount++; taskDuration += entry.duration; blockingDuration += Math.max(0, entry.duration - 50);
            if (tasks.length < 100) tasks.push({ startMs: round(entry.startTime - started), durationMs: round(entry.duration) });
          }
        });
        observe('long-animation-frame', entries => {
          for (const entry of entries) {
            if (entry.startTime < started) continue;
            animationCount++;
            if (animations.length < 60) animations.push({ startMs: round(entry.startTime - started), durationMs: round(entry.duration), blockingDurationMs: round(entry.blockingDuration),
              scripts: [...(entry.scripts || [])].slice(0, 20).map(script => ({ source: url(script.sourceURL), function: text(script.sourceFunctionName),
                durationMs: round(script.duration), forcedLayoutMs: round(script.forcedStyleAndLayoutDuration), invoker: text(script.invokerType) })) });
          }
        });
        const onEscape = event => { if (event.key === 'Escape') finish(true); };
        doc.addEventListener('visibilitychange', onVisibility);
        doc.addEventListener('keydown', onEscape, true);
        w.addEventListener('error', onError); w.addEventListener('unhandledrejection', onError);
        function tick(timestamp) {
          if (ended) return;
          if (visible && !doc.hidden) {
            if (previous !== null && timestamp > previous) { const gap = timestamp - previous; gaps.push(gap); bucketGaps.push(gap); }
            previous = timestamp;
          } else previous = null;
          frame = w.requestAnimationFrame(tick);
        }
        finish = cancelled => {
          if (ended) return;
          // Drain queued observer entries before disconnecting.
          for (const { observer, consume } of observers) { try { consume(observer.takeRecords()); } catch {} observer.disconnect(); }
          ended = true;
          w.cancelAnimationFrame(frame); w.clearInterval(timer);
          doc.removeEventListener('visibilitychange', onVisibility); doc.removeEventListener('keydown', onEscape, true);
          w.removeEventListener('error', onError); w.removeEventListener('unhandledrejection', onError);
          if (cancelled) { resolve(null); return; }
          try {
            bucket();
            report.visibleDurationMs = round(elapsed()); report.wallDurationMs = round(w.performance.now() - started);
            report.hiddenCount = hiddenCount; report.complete = report.visibleDurationMs >= durationMs - 20 && gaps.length > 1;
            report.frames = frames(gaps); report.timeline = buckets;
            report.longTasks = { count: taskCount, totalDurationMs: round(taskDuration), blockingDurationMs: round(blockingDuration), entries: tasks, truncated: taskCount > tasks.length };
            report.longAnimationFrames = { count: animationCount, entries: animations, truncated: animationCount > animations.length };
            report.errors = { count: errorCount, entries: errors, truncated: errorCount > errors.length };
            const sources = new Map();
            for (const animation of animations) for (const script of animation.scripts) {
              const key = script.source || '(brak źródła w API przeglądarki)';
              if (!sources.has(key)) sources.set(key, { source: key, samples: 0, durationMs: 0, forcedLayoutMs: 0 });
              const item = sources.get(key); item.samples++; item.durationMs += script.durationMs || 0; item.forcedLayoutMs += script.forcedLayoutMs || 0;
            }
            report.scriptSamples = [...sources.values()].map(item => ({ ...item, durationMs: round(item.durationMs), forcedLayoutMs: round(item.forcedLayoutMs) })).sort((a, b) => b.durationMs - a.durationMs);
            let resources = [];
            try { resources = w.performance.getEntriesByType('resource').filter(entry => entry.startTime >= started); } catch {}
            report.resources = { count: resources.length, entries: resources.slice(0, 100).map(entry => ({ source: url(entry.name), initiator: entry.initiatorType,
              durationMs: round(entry.duration), transferBytes: entry.transferSize, status: entry.responseStatus || null })), truncated: resources.length > 100 };
            report.end = snapshot();
            report.notes = ['Pomiar obejmuje całą stronę gry z aktualnie działającymi dodatkami.', 'Czasy skryptów pochodzą z próbek długich klatek; nie są pełnym pomiarem CPU każdego dodatku.', 'Zasoby sieciowe obejmują Resource Timing; wiadomości WebSocket nie są mierzone.'];
            if (hiddenCount) report.notes.push('FPS pomija czas ukrycia karty; długie zadania obejmują cały czas pomiaru.');
            resolve(report);
          } catch (error) { reject(error); }
        };
        frame = w.requestAnimationFrame(tick);
        timer = w.setInterval(() => {
          if (elapsed() - bucketStart >= 1000) bucket();
          show(doc.hidden ? 'Pomiar płynności wstrzymany — wróć do karty gry. Esc: anuluj.' : `Pomiar płynności: ${Math.max(0, Math.ceil((durationMs - elapsed()) / 1000))} s · poruszaj się lub walcz · Esc: anuluj`);
          if (elapsed() >= durationMs || w.performance.now() - started > durationMs + 60000) finish(false);
        }, 250);
      });
      return { promise, cancel: () => finish?.(true) };
    }
    function summary(report) { return { schema: 1, createdAt: report.createdAt, visibleDurationMs: report.visibleDurationMs, hiddenCount: report.hiddenCount, frames: report.frames,
      longTasks: { count: report.longTasks.count, blockingDurationMs: report.longTasks.blockingDurationMs }, errors: { count: report.errors.count }, context: report.start }; }
    function compare(report, previous) {
      if (!report.complete || !Number.isFinite(report.frames.fps) || previous?.schema !== 1 || !Number.isFinite(previous.frames?.fps) || !Array.isArray(previous.context?.modules)) return null;
      const before = new Set(previous.context.modules.filter(mod => mod.running).map(mod => mod.id));
      const after = new Set(report.start.modules.filter(mod => mod.running).map(mod => mod.id));
      return { previous, delta: { fps: round(report.frames.fps - previous.frames.fps), p95GapMs: round(report.frames.p95GapMs - previous.frames.p95GapMs),
        longTasks: report.longTasks.count - previous.longTasks.count, errors: report.errors.count - previous.errors.count },
        modulesStarted: [...after].filter(id => !before.has(id)), modulesStopped: [...before].filter(id => !after.has(id)),
        comparable: !report.hiddenCount && !previous.hiddenCount && report.start.interface === previous.context.interface && report.start.viewport.width === previous.context.viewport?.width && report.start.viewport.height === previous.context.viewport?.height && report.start.viewport.pixelRatio === previous.context.viewport?.pixelRatio && Math.abs(report.visibleDurationMs - previous.visibleDurationMs) <= 1000,
        note: 'Różne sceny, walki i obciążenie komputera wpływają na wynik. Porównanie nie przypisuje przyczyny pojedynczemu dodatkowi.' };
    }
    async function start({ durationMs = 20000, saveFile = true } = {}) {
      if (disposed || measuring || toolsBusy) return null;
      durationMs = Math.max(250, Math.min(60000, Number(durationMs) || 20000));
      close(); setBusy(true); w.clearTimeout(resultTimer);
      root.querySelector('section header button[aria-label="Zamknij"]')?.click();
      show(`Pomiar płynności: ${Math.ceil(durationMs / 1000)} s · poruszaj się lub walcz · Esc: anuluj`);
      try {
        measuring = measure(durationMs);
        const report = await measuring.promise;
        if (!report || disposed) { notice.remove(); return null; }
        let previous = null;
        try { previous = readValue(previousKey, null); } catch {}
        report.comparison = compare(report, previous);
        if (report.complete) { try { writeValue(previousKey, summary(report)); } catch {} }
        if (saveFile) download(report);
        show(`${report.complete ? 'Pomiar zakończony' : 'Pomiar niepełny'} · FPS: ${report.frames.fps ?? '—'} · klatki >50 ms: ${report.frames.gapsOver50ms}${saveFile ? ' · raport zapisany' : ''}`);
        resultTimer = w.setTimeout(() => notice.remove(), 8000);
        return report;
      } catch (error) {
        if (!disposed) show('Nie udało się wykonać pomiaru płynności.');
        console.warn('[Gogatki: płynność]', error); return null;
      } finally { measuring = null; if (!disposed) setBusy(false); }
    }
    function destroy() {
      if (disposed) return; disposed = true; measuring?.cancel(); w.clearTimeout(resultTimer);
      doc.removeEventListener('pointerdown', onOutside, true); w.removeEventListener('pagehide', destroy);
      notice.remove(); host.remove(); if (w.__gogatkiPerformance === api) delete w.__gogatkiPerformance;
    }
    const api = Object.freeze({ version, tools, start, cancel: () => measuring?.cancel(), destroy });
    button.addEventListener('click', () => { void start(); });
    w.addEventListener('pagehide', destroy, { once: true }); w.__gogatkiPerformance = api;
    w.dispatchEvent(new w.Event('gogatki-performance-ready'));
    return api;
  }
});
