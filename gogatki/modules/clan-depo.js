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

// Depo klanowe+ 1.2.0 — embedded sorting and stack merging, cross-tab moves via bags.
GogatkiRuntime.register({id:'clan-depo',name:'Depo klanowe+',description:'Sortowanie otwartej zakładki depozytu klanowego (NI).',start(){
'use strict';
// Clan-depot adapter based on Gogatki Depo+'s empty-cell sorting planner.
// Protocol and loc=c verified by the user's NI readout. Never crosses tabs.
function createClanDepotSorter({page, onStatus, onBusy}) {
    const doc = page.document;
    let active = null, disposed = false;
    const key = p => `${p.x}:${p.y}`;
    const coordinate = n => n !== null && n !== undefined && n !== '' && Number.isSafeInteger(Number(n)) && Number(n) >= 0;
    const get = (object, name) => typeof object?.get === 'function' ? object.get(name) ?? object.get(String(name)) : object?.[name];
    const entries = object => typeof object?.entries === 'function' ? [...object.entries()] : Object.entries(object || {});
    const inside = (p, r) => p.x >= r.xStart && p.x < r.xEnd && p.y >= r.yStart && p.y < r.yEnd;
    const cells = r => Array.from({length:(r.xEnd-r.xStart)*(r.yEnd-r.yStart)}, (_,i) => ({x:r.xStart+i%(r.xEnd-r.xStart), y:r.yStart+Math.floor(i/(r.xEnd-r.xStart))}));
    function stats(raw) {
        if (raw && typeof raw === 'object') return {...raw};
        return Object.fromEntries(String(raw || '').split(';').filter(Boolean).map(part => {const at=part.indexOf('=');return at<0?[part,true]:[part.slice(0,at),part.slice(at+1)];}));
    }
    function item(raw, fallbackId) {
        if (!raw || typeof raw !== 'object') return null;
        const d=raw.itemData || raw.d || raw, id=Number(d.id ?? fallbackId);
        if (!Number.isSafeInteger(id) || id<=0 || d.del) return null;
        return {id,loc:d.loc,st:Number(d.st || 0),x:coordinate(d.x)?Number(d.x):NaN,y:coordinate(d.y)?Number(d.y):NaN,name:d.name,cl:d.cl,tpl:d.tpl,value:d.value,stat:stats(d.stat)};
    }
    const stamp = items => JSON.stringify(items.map(d=>[d.id,d.loc,d.st,d.x,d.y,d.name,d.cl,d.tpl,d.value,Object.entries(d.stat).map(([k,v])=>[k,String(v)]).sort(([a],[b])=>a.localeCompare(b))]).sort((a,b)=>a[0]-b[0]));
    function inspect(selectedRange) {
        if (disposed) throw Error('Dodatek został zatrzymany.');
        const engine=page.Engine, depot=engine?.depo;
        if (!engine) throw Error('Depo klanowe+ działa tylko na NI.');
        const windowNode=[...doc.querySelectorAll('.depo-clan,.clan_depo')].find(n=>n.getClientRects().length && page.getComputedStyle(n).visibility!=='hidden');
        if (!windowNode) throw Error('Otwórz depozyt klanowy.');
        const hero=engine.hero?.d?.id;
        if (!hero) throw Error('Poczekaj na wczytanie postaci.');
        if (typeof depot?.getDepoItemTable!=='function' || typeof depot?.getVisible!=='function' || typeof depot?.getDepoOpenTabs!=='function') throw Error('Poczekaj na dane depozytu.');
        const visible=depot.getVisible(), raw=selectedRange || depot.getDepoOpenTabs()?.getSlotsDataToFindFirstFreeSlot?.(visible);
        if (!raw || !['xStart','xEnd','yStart','yEnd'].every(k=>coordinate(raw[k]))) throw Error('Nie udało się odczytać wymiarów zakładki.');
        const range=Object.fromEntries(['xStart','xEnd','yStart','yEnd'].map(k=>[k,Number(raw[k])]));
        if (range.xEnd<=range.xStart || range.yEnd<=range.yStart || (range.xEnd-range.xStart)*(range.yEnd-range.yStart)>2000) throw Error('Nieprawidłowe wymiary zakładki.');
        const table=depot.getDepoItemTable();
        if (!table || typeof table!=='object') throw Error('Niepełne dane depozytu. Otwórz zakładkę ponownie.');
        const known=new Map();
        let fetched;try{fetched=engine.items?.fetchLocationItems?.('c')}catch{}
        for (const [id,value] of entries(fetched)) {const raw=value?.d || value;if(raw?.loc!=='c' || !inside(raw,range))continue;const d=item(value,id);if(d)known.set(d.id,d);}
        // The native window can retain nodes belonging to other loaded tabs.
        for (const node of windowNode.querySelectorAll('.item')) {
            let d;try {const raw=page.jQuery?.(node)?.data?.('item');if(raw?.loc==='c' && inside(raw,range))d=item(raw);} catch {}
            if (d?.loc==='c' && !known.has(d.id)) known.set(d.id,d);
        }
        const items=[], ids=new Set();
        for (const point of cells(range)) {
            const rawCell=get(get(table,point.x),point.y), contents=entries(rawCell);
            if (contents.length>1) throw Error('Kilka przedmiotów zajmuje jedno pole. Odśwież zakładkę.');
            for (const [id,value] of contents) {
                const tableItem=item(value,id);
                let native;try{native=item(engine.items?.getItemById?.(id),id)}catch{}
                const d=native || known.get(Number(id)) || tableItem;
                if (!d || d.loc!=='c' || d.id!==Number(id) || d.x!==point.x || d.y!==point.y || ids.has(d.id) || typeof d.name!=='string') throw Error('Niepełne lub zmienione dane przedmiotów. Otwórz zakładkę ponownie.');
                if (tableItem && (tableItem.id!==d.id || tableItem.loc && tableItem.loc!=='c' || Number.isFinite(tableItem.x) && tableItem.x!==d.x || Number.isFinite(tableItem.y) && tableItem.y!==d.y)) throw Error('Dane pozycji nie są jeszcze spójne. Poczekaj chwilę.');
                items.push(d);ids.add(d.id);
            }
        }
        for (const d of known.values()) if (inside(d,range) && !ids.has(d.id)) throw Error('Niepełna lista przedmiotów w zakładce. Otwórz ją ponownie.');
        const clan=engine.hero?.d?.clan;
        return {engine,depot,windowNode,hero:String(hero),clan:JSON.stringify(clan && typeof clan==='object' ? [clan.id,clan.name] : clan ?? ''),visible,range,items};
    }
    function ordered(items, options) {
        const compare=new Intl.Collator('pl',{numeric:true,sensitivity:'base'}).compare;
        const rarities={common:1,unique:2,heroic:3,upgraded:4,legendary:5}, num=n=>Number.isFinite(Number(n))?Number(n):0;
        function criterion(a,b,mode,direction) {
            const value=mode==='type'?num(a.cl)-num(b.cl):mode==='level'?num(a.stat.lvl)-num(b.stat.lvl):mode==='rarity'?(rarities[a.stat.rarity]||0)-(rarities[b.stat.rarity]||0):mode==='amount'?num(a.stat.amount ?? a.stat.ammo ?? 1)-num(b.stat.amount ?? b.stat.ammo ?? 1):mode==='value'?num(a.value)-num(b.value):mode==='name'?compare(a.name,b.name):0;
            return direction==='desc'?-value:value;
        }
        return [...items].sort((a,b)=>criterion(a,b,options.primary,options.primaryDirection) || criterion(a,b,options.secondary,options.secondaryDirection) || compare(a.name,b.name) || a.y-b.y || a.x-b.x || a.id-b.id);
    }
    function plan(snapshot, options) {
        const slots=cells(snapshot.range), sorted=ordered(snapshot.items,options);
        const targets=new Map(sorted.map((d,i)=>[d.id,slots[i]]));
        const positions=new Map(snapshot.items.map(d=>[d.id,{x:d.x,y:d.y}]));
        const occupied=new Map(snapshot.items.map(d=>[key(d),d.id]));
        const reserved=new Set([...targets.values()].map(key)), steps=[];
        function move(id,to) {
            const from=positions.get(id);
            if (!inside(from,snapshot.range) || !inside(to,snapshot.range) || occupied.has(key(to))) throw Error('Pole docelowe nie jest wolne w otwartej zakładce.');
            steps.push({id,from:{...from},to:{...to}});occupied.delete(key(from));occupied.set(key(to),id);positions.set(id,{...to});
        }
        for(let i=0;i<=targets.size*3+1;i++) {
            const pending=[...targets].filter(([id,to])=>key(positions.get(id))!==key(to));
            if(!pending.length)return steps;
            const ready=pending.find(([,to])=>!occupied.has(key(to)));
            if(ready){move(...ready);continue;}
            const buffer=slots.find(p=>!occupied.has(key(p)) && !reserved.has(key(p)));
            if(!buffer)throw Error('Do zamiany miejsc potrzebne jest jedno wolne pole w tej zakładce.');
            move(pending[0][0],buffer);
        }
        throw Error('Nie udało się zaplanować sortowania.');
    }
    function check(run) {
        if (disposed || run.cancelled) throw Error('Sortowanie zatrzymane.');
        if (page.Engine?.lock?.check?.('battle')) throw Error('Rozpoczęła się walka. Sortowanie zatrzymane.');
        const current=inspect(), old=run.initial;
        if(current.engine!==old.engine || current.depot!==old.depot || current.windowNode!==old.windowNode || current.hero!==old.hero || current.clan!==old.clan || current.visible!==old.visible || JSON.stringify(current.range)!==JSON.stringify(old.range)) throw Error('Zmieniono postać, depozyt lub zakładkę. Sortowanie zatrzymane.');
        return current;
    }
    const sleep = ms => new Promise(resolve=>page.setTimeout(resolve,ms));
    async function move(step, run) {
        if(stamp(check(run).items)!==stamp(run.expected))throw Error('Zawartość zakładki zmieniła się. Sortowanie zatrzymane.');
        const expected=run.expected.map(d=>d.id===step.id?{...d,...step.to}:d);
        const beforeStamp=stamp(run.expected), afterStamp=stamp(expected);
        let error=null;
        run.inFlight=true;
        run.lastSentAt=page.performance.now();
        page._g(`clan&a=depo&op=item_move&id=${step.id}&x=${step.to.x}&y=${step.to.y}`, response=>{
            if(response && (response.error || /^(?:error|err|fail)$/i.test(String(response.e)))) error=Error('Gra odrzuciła przeniesienie. Sprawdź uprawnienia do depozytu.');
        });
        const deadline=Date.now()+10000;
        while(true) {
            if(error)throw error;
            const actual=stamp(check(run).items);
            if(actual===afterStamp){run.expected=expected;run.inFlight=false;return;}
            if(actual!==beforeStamp)throw Error('Zawartość zakładki zmieniła się podczas przenoszenia. Sortowanie zatrzymane.');
            if(Date.now()>=deadline)throw Error('Brak potwierdzenia przeniesienia. Żądanie nie będzie ponawiane.');
            await sleep(20);
        }
    }
    async function sort(options) {
        if(active || transfers.busy || disposed)return;
        if(options?.allTabs)return transfers.sort(options);
        let run;
        try {
            const modes=['name','type','level','rarity','amount','value'];
            if(!options || !modes.includes(options.primary) || options.secondary!=='none' && !modes.includes(options.secondary) || !['asc','desc'].includes(options.primaryDirection) || !['asc','desc'].includes(options.secondaryDirection) || !Number.isInteger(options.delay) || options.delay<0 || options.delay>5000)throw Error('Nieprawidłowe ustawienia sortowania.');
            options={...options};
            const initial=inspect(), steps=plan(initial,options);
            if(!steps.length){onStatus(initial.items.length?'Przedmioty są już posortowane.':'Zakładka jest pusta.');return;}
            if(typeof page._g!=='function')throw Error('Poczekaj na połączenie z grą.');
            run={initial,expected:initial.items,completed:0,cancelled:false,inFlight:false};active=run;onBusy(true);
            for(const step of steps) {
                onStatus(`Sortowanie: ${run.completed}/${steps.length} ruchów.`);
                await move(step,run);run.completed++;
                if(run.completed<steps.length){const pause=options.delay-(page.performance.now()-run.lastSentAt);if(pause>0)await sleep(pause);}
            }
            onStatus(`Zakładka posortowana. Ruchów: ${run.completed}.`);
        } catch(error) {
            if(!disposed)onStatus(`${run?`Wykonano ${run.completed} ruchów. `:''}${error.message}${run?.inFlight?' Wysłane przeniesienie może jeszcze zostać wykonane.':''}`);
        } finally {if(run && active===run){active=null;onBusy(false);}}
    }
    const transfers=createClanDepotTransfers({page,inspect,item,stamp,ordered,cells,inside,onStatus,onBusy});
    return {inspect,sort,merge(options){if(!active && !disposed)return transfers.merge(options)},deposits:transfers.deposits,isBagOperationBusy:()=>transfers.busy,stop(){if(active)active.cancelled=true;transfers.stop()},destroy(){disposed=true;if(active)active.cancelled=true;transfers.destroy()},get busy(){return !!active || transfers.busy;}};
}

// Clan item_get/item_put + coordinates confirmed by the user's NI readout.
// Ordinary bag coordinates (7 columns, 6 rows per bag; equipped st=20..22)
// follow Gargonem's findFreeSlotForItem. No key bag or unrelated bag stacks.
function createClanDepotTransfers({page,inspect,item,stamp,ordered,cells,inside,onStatus,onBusy}) {
    let active=null,disposed=false,previousLocations=null;
    const sleep=ms=>new Promise(resolve=>page.setTimeout(resolve,ms));
    const pointKey=p=>`${p.x}:${p.y}`;
    function bagItems() {
        const raw=page.Engine?.items?.fetchLocationItems?.('g');
        if(!raw || typeof raw!=='object')throw Error('Nie udało się odczytać przedmiotów w torbie.');
        const entries=typeof raw.entries==='function'?[...raw.entries()]:Object.entries(raw);
        const items=entries.map(([id,value])=>item(value,id)).filter(d=>d?.loc==='g');
        if(items.some(d=>!Number.isSafeInteger(d.st) || d.st===0 && (!Number.isSafeInteger(d.x) || !Number.isSafeInteger(d.y))))throw Error('Niepełne dane pozycji przedmiotów w torbie.');
        return items;
    }
    function freeBagSlot(subject, bags=bagItems()) {
        const free=Number(page.Engine?.heroEquipment?.getFreeSlots?.());
        if(!Number.isSafeInteger(free) || free<1)throw Error('Brak wolnego miejsca w torbie.');
        for(let index=0;index<3;index++) {
            const definition=bags.find(d=>d.st===20+index),capacity=Number(definition?.stat.bag);
            if(!Number.isInteger(capacity) || capacity<1 || capacity>42)continue;
            const allowed=String(definition.stat.btype || '').split(',').filter(Boolean).map(Number);
            if(allowed.length && !allowed.includes(Number(subject.cl)))continue;
            for(let slot=0;slot<capacity;slot++) {
                const point={x:slot%7,y:index*6+Math.floor(slot/7)};
                if(!bags.some(d=>d.st===0 && d.x===point.x && d.y===point.y))return point;
            }
        }
        throw Error('Brak potwierdzonego wolnego pola w zwykłych torbach.');
    }
    function assertContext(run, allowCancel=false) {
        if(disposed || run.cancelled && !allowCancel)throw Error('Operacja zatrzymana.');
        if(page.Engine?.lock?.check?.('battle'))throw Error('Rozpoczęła się walka.');
        if(page.__gogatkiStosPlus?.busy)throw Error('Poczekaj na zakończenie działania Stos+.');
        const now=inspect(), old=run.initial;
        if(now.engine!==old.engine || now.depot!==old.depot || now.windowNode!==old.windowNode || now.hero!==old.hero || now.clan!==old.clan || now.visible!==run.tab)throw Error('Zmieniono postać, depozyt lub zakładkę.');
        const known=run.tabs.find(tab=>tab.index===run.tab);
        if(known && JSON.stringify(now.range)!==JSON.stringify(known.range))throw Error('Zmieniono wymiary zakładki.');
        return now;
    }
    async function selectTab(run, index) {
        assertContext(run);
        if(run.tab===index)return;
        const card=run.initial.windowNode.querySelector(`.cards-menu .card[data-tab-number="${index+1}"]`);
        if(!card || card.classList.contains('disabled'))throw Error('Zakładka nie jest dostępna.');
        // The native click loads the tab through the game's own API.
        run.tab=index;card.click();const end=Date.now()+10000;
        while(true) {
            if(disposed || run.cancelled)throw Error('Operacja zatrzymana.');
            const current=inspect();
            if(current.visible===index && !card.classList.contains('not-loaded-items')){assertContext(run);return;}
            if(current.visible!==index && current.visible!==run.lastTab)throw Error('Zmieniono zakładkę poza operacją.');
            if(Date.now()>end)throw Error('Nie udało się wczytać zakładki.');
            await sleep(50);
        }
    }
    async function scan(run, allTabs) {
        const first=run.initial;
        let indices=[first.visible];
        if(allTabs) {
            const count=Number(first.depot.getAmountCards?.());
            if(!Number.isInteger(count) || count<1 || count>30)throw Error('Nie udało się odczytać liczby zakładek.');
            indices=Array.from({length:count},(_,i)=>i);
        }
        for(const index of indices) {
            run.lastTab=run.tab;await selectTab(run,index);
            const before=inspect();await sleep(60);const after=assertContext(run);
            if(stamp(before.items)!==stamp(after.items))throw Error('Zawartość zmieniła się podczas odczytu zakładek.');
            run.tabs.push({index,range:after.range});
        }
        run.expected=snapshot(run);
        run.originalIds=new Set(run.expected.filter(d=>d.loc==='c').map(d=>d.id));
    }
    function snapshot(run) {
        assertContext(run);
        const items=run.tabs.flatMap(tab=>inspect(tab.range).items);
        if(new Set(items.map(d=>d.id)).size!==items.length)throw Error('Zakładki mają niespójne dane przedmiotów.');
        return [...items,...bagItems()];
    }
    function assertItems(run) {
        const current=snapshot(run);
        if(stamp(current)!==stamp(run.expected))throw Error('Ktoś zmienił zawartość depozytu lub torby.');
        return current;
    }
    function tabOf(run, point) {
        const tab=run.tabs.find(tab=>inside(point,tab.range));
        if(!tab)throw Error('Pole poza wybranymi zakładkami.');
        return tab.index;
    }
    async function activate(run,index) {
        assertItems(run);run.lastTab=run.tab;await selectTab(run,index);assertItems(run);
    }
    async function request(run, query, expected) {
        assertItems(run);
        const wait=run.delay-(page.performance.now()-run.lastSentAt);
        if(wait>0)await sleep(wait);
        assertItems(run);
        const beforeStamp=stamp(run.expected),afterStamp=stamp(expected);
        let error=null;run.inFlight=true;run.lastSentAt=page.performance.now();
        page._g(query,response=>{if(response && (response.error || /^(?:error|err|fail)$/i.test(String(response.e))))error=Error('Gra odrzuciła operację. Sprawdź uprawnienia do depozytu.');});
        const deadline=Date.now()+10000;
        while(true) {
            if(error)throw error;
            const actual=stamp(snapshot(run));
            if(actual===afterStamp){run.expected=expected;run.inFlight=false;run.requests++;return;}
            if(actual!==beforeStamp)throw Error('Gra zmieniła przedmioty inaczej niż oczekiwano.');
            if(Date.now()>=deadline)throw Error('Brak potwierdzenia. Żądanie nie będzie ponawiane.');
            await sleep(20);
        }
    }
    async function take(run,id) {
        const d=run.expected.find(d=>d.id===id);
        if(!d || d.loc!=='c')throw Error('Przedmiot nie znajduje się w depozycie.');
        await activate(run,tabOf(run,d));
        const to=freeBagSlot(d,run.expected.filter(d=>d.loc==='g'));
        const expected=run.expected.map(d=>d.id===id?{...d,loc:'g',st:0,...to}:d);
        await request(run,`clan&a=depo&op=item_get&id=${id}&x=${to.x}&y=${to.y}`,expected);
    }
    async function put(run,id,to) {
        const d=run.expected.find(d=>d.id===id);
        if(!d || d.loc!=='g' || !run.originalIds.has(id) || run.expected.some(d=>d.loc==='c' && pointKey(d)===pointKey(to)))throw Error('Pole docelowe nie jest wolne lub przedmiot nie należy do tej operacji.');
        await activate(run,tabOf(run,to));
        await request(run,`clan&a=depo&op=item_put&id=${id}&x=${to.x}&y=${to.y}`,run.expected.map(d=>d.id===id?{...d,loc:'c',...to}:d));
    }
    async function sortAll(run,options) {
        const subjects=run.expected.filter(d=>d.loc==='c'),slots=run.tabs.flatMap(tab=>cells(tab.range));
        const targets=new Map(ordered(subjects,options).map((d,i)=>[d.id,slots[i]]));
        for(let guard=0;guard<=subjects.length*3+1;guard++) {
            assertItems(run);
            const pending=[...targets].filter(([id,to])=>{const d=run.expected.find(d=>d.id===id);return d.loc!=='c' || pointKey(d)!==pointKey(to)});
            if(!pending.length)return;
            const ready=pending.find(([,to])=>!run.expected.some(d=>d.loc==='c' && pointKey(d)===pointKey(to)));
            if(!ready){const [id]=pending.find(([id])=>run.expected.find(d=>d.id===id).loc==='c') || [];if(!id)throw Error('Nie udało się zaplanować zamiany.');await take(run,id);continue;}
            const [id,to]=ready,d=run.expected.find(d=>d.id===id);
            if(d.loc==='c' && tabOf(run,d)===tabOf(run,to)) {
                await activate(run,tabOf(run,d));await request(run,`clan&a=depo&op=item_move&id=${id}&x=${to.x}&y=${to.y}`,run.expected.map(d=>d.id===id?{...d,...to}:d));
            } else {if(d.loc==='c')await take(run,id);await put(run,id,to);}
            onStatus(`Sortowanie zakładek: ${run.requests} ruchów.`);
        }
        throw Error('Nie udało się zakończyć sortowania.');
    }
    function mergeInfo(d) {
        let exclusions='Zwój Czerwonego Smoka\nZwój zbiega';try{const saved=GM_getValue('stos-plus:global:v1',{});if(typeof saved?.excludedNames==='string')exclusions=saved.excludedNames}catch{}
        const name=s=>String(s || '').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pl');
        if(exclusions.split(/\r?\n/).some(s=>name(s)===name(d.name)))return null;
        const field=d.stat.amount!==undefined?'amount':d.stat.ammo!==undefined?'ammo':null,amount=Number(d.stat[field]),capacity=Number(d.stat.capacity);
        if(!field || !d.tpl || !Number.isSafeInteger(amount) || !Number.isSafeInteger(capacity) || amount<=0 || amount>=capacity)return null;
        const rest=Object.entries(d.stat).filter(([k])=>k!=='amount' && k!=='ammo').map(([k,v])=>[k,String(v)]).sort(([a],[b])=>a.localeCompare(b));
        return {d,field,amount,capacity,key:JSON.stringify([d.tpl,d.cl,d.name,field,rest])};
    }
    async function mergeStacks(run,options) {
        let count=0;
        for(let guard=0;guard<2000;guard++) {
            assertItems(run);
            const eligible=run.expected.filter(d=>d.loc==='c').map(mergeInfo).filter(Boolean);
            const source=eligible.sort((a,b)=>a.amount-b.amount).find(a=>(!options.sourceIds || options.sourceIds.includes(a.d.id)) && eligible.some(b=>a.d.id!==b.d.id && a.key===b.key));
            const target=source && eligible.filter(b=>source.d.id!==b.d.id && source.key===b.key).sort((a,b)=>b.amount-a.amount)[0];
            if(!source || !target)return count;
            const from={x:source.d.x,y:source.d.y},to={x:target.d.x,y:target.d.y};
            onStatus(`Łączenie: ${source.d.name}…`);
            await take(run,source.d.id);await take(run,target.d.id);
            const b=run.expected.find(d=>d.id===target.d.id),moved=Math.min(source.amount,target.capacity-target.amount),left=source.amount-moved;
            const expected=run.expected.flatMap(d=>d.id===source.d.id?left?[{...d,stat:{...d.stat,[source.field]:String(left)}}]:[]:[d.id===target.d.id?{...d,stat:{...d.stat,[target.field]:String(target.amount+moved)}}:d]);
            await request(run,`moveitem&id=${source.d.id}&st=0&x=${b.x}&y=${b.y}`,expected);
            await put(run,target.d.id,to);if(left)await put(run,source.d.id,from);count++;
        }
        throw Error('Przekroczono limit operacji łączenia.');
    }
    async function execute(kind,options) {
        if(active || disposed)return;
        let run;
        try {
            if(!Number.isInteger(options.delay) || options.delay<0 || options.delay>5000)throw Error('Nieprawidłowa przerwa między ruchami.');
            const initial=inspect(),free=Number(page.Engine?.heroEquipment?.getFreeSlots?.());
            if(!Number.isSafeInteger(free) || free<2)throw Error('Potrzebne są dwa wolne pola w zwykłych torbach.');
            if(typeof page._g!=='function')throw Error('Poczekaj na połączenie z grą.');
            run={initial,tab:initial.visible,lastTab:initial.visible,tabs:[],expected:[],originalIds:new Set(),delay:options.delay,lastSentAt:-Infinity,requests:0,cancelled:false,inFlight:false};active=run;onBusy(true);
            await scan(run,options.allTabs===true);
            if(kind==='sort'){await sortAll(run,options);onStatus(`Zakładki posortowane. Ruchów: ${run.requests}.`);}
            else {const count=await mergeStacks(run,options);onStatus(count?`Połączono par stosów: ${count}. Przedmioty odłożone do depozytu.`:'Brak pasujących niepełnych stosów do połączenia.');}
        } catch(error) {
            if(!disposed){let staged=[];try{staged=bagItems().filter(d=>run?.originalIds.has(d.id)).map(d=>d.name)}catch{}
                onStatus(`${error.message}${staged.length?' W torbie pozostały: '+staged.join(', ')+'.':''}${run?.inFlight?' Wysłane przeniesienie może jeszcze zostać wykonane. Sprawdź torbę.':''}`);}
        } finally {if(run && active===run){active=null;onBusy(false);}}
    }
    function deposits() {
        const map=new Map();
        for(const loc of ['g','c']){const raw=page.Engine?.items?.fetchLocationItems?.(loc);const entries=typeof raw?.entries==='function'?[...raw.entries()]:Object.entries(raw || {});for(const [id,value]of entries){const d=value?.d || value;if(d?.loc===loc)map.set(Number(d.id ?? id),loc);}}
        const ids=previousLocations?[...map].filter(([id,loc])=>loc==='c' && previousLocations.get(id)==='g').map(([id])=>id):[];previousLocations=map;return ids;
    }
    return {sort:options=>execute('sort',options),merge:options=>execute('merge',options),deposits,stop(){if(active)active.cancelled=true},destroy(){disposed=true;if(active)active.cancelled=true},get busy(){return !!active}};
}

// Controls live in the clan deposit window, next to the native item grid.
const w=unsafeWindow,doc=w.document,KEY='clan-depo:global:v1',INSTANCE='__gogatkiClanDepo';
if(w.top!==w.self || w[INSTANCE])return;
const modes=['type','rarity','level','name','amount','value'];
let saved;try{saved=GM_getValue(KEY,{})}catch{}
const state={primary:'type',primaryDirection:'asc',secondary:'rarity',secondaryDirection:'asc',delay:100,allTabs:false,autoMerge:false};
for(const key of ['allTabs','autoMerge'])if(typeof saved?.[key]==='boolean')state[key]=saved[key];
if(modes.includes(saved?.primary))state.primary=saved.primary;
else if(modes.includes(saved?.sortBy)){state.primary=saved.sortBy;if(['level','rarity'].includes(saved.sortBy))state.primaryDirection='desc';}
if(modes.includes(saved?.secondary) || saved?.secondary==='none')state.secondary=saved.secondary;
for(const key of ['primaryDirection','secondaryDirection'])if(['asc','desc'].includes(saved?.[key]))state[key]=saved[key];
if(Number.isInteger(saved?.delay) && saved.delay>=0 && saved.delay<=5000)state.delay=saved.delay;
let host=null,depot=null,disposed=false,scheduled=null,status='';
const style=doc.createElement('style');style.dataset.gogatkiClanDepo='';
style.textContent=`
 .depo-clan:has(#gogatki-clan-depo) .ml-sort-section,.clan_depo:has(#gogatki-clan-depo) .ml-sort-section{display:none!important}
 #gogatki-clan-depo{position:relative;z-index:5;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;padding:5px 4px;box-sizing:border-box;font:12px/1.3 Arial,sans-serif;color:var(--cp-text,#ddd)}
 #gogatki-clan-depo *{box-sizing:border-box;text-shadow:none}
 #gogatki-clan-depo [hidden]{display:none!important}
 #gogatki-clan-depo button,#gogatki-clan-depo select,#gogatki-clan-depo input{font:inherit;color:inherit;line-height:normal}
 #gogatki-clan-depo select{height:25px;width:94px;max-width:27vw;padding:2px;background:var(--cp-panel,#252b31);border:1px solid var(--cp-line,#668298);border-radius:3px;color-scheme:dark;cursor:pointer}
 #gogatki-clan-depo button{height:25px;min-width:24px;padding:0 6px;cursor:pointer;position:relative;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}
 #gogatki-clan-depo button .label{position:relative;display:flex;align-items:center;justify-content:center;padding:0}
 #gogatki-clan-depo button:disabled,#gogatki-clan-depo select:disabled{opacity:.5;cursor:default}
 #gogatki-clan-depo svg{display:block;width:14px;height:14px;pointer-events:none}
 #gogatki-clan-depo :focus-visible{outline:2px solid var(--cp-cyan,#12c9bd);outline-offset:1px}
 #gogatki-clan-depo .clan-options{position:absolute;right:4px;top:100%;z-index:10;min-width:220px;padding:8px;background:var(--cp-panel,#252b31);border:1px solid var(--cp-line,#668298);border-radius:3px;color:var(--cp-text,#ddd);text-align:left}
 #gogatki-clan-depo .clan-options label{display:flex;align-items:center;gap:6px;justify-content:space-between;font-size:11px}
 #gogatki-clan-depo .clan-options input{width:65px;padding:3px;background:var(--cp-bg,#171b20);border:1px solid var(--cp-line,#668298);border-radius:3px}
 #gogatki-clan-depo .clan-options .clan-check{justify-content:flex-start;margin-top:8px;max-width:275px}
 #gogatki-clan-depo .clan-options input[type=checkbox]{appearance:auto;accent-color:var(--cp-cyan,#719b35);width:14px;height:14px;flex:none;margin:0;padding:0}
 #gogatki-clan-depo .clan-status{flex:0 0 100%;font-size:11px;text-align:center;overflow-wrap:anywhere;line-height:1.3;color:var(--cp-text,#ddd)}
 `;
(doc.head||doc.documentElement).append(style);
function save(){try{GM_setValue(KEY,{...state})}catch{say('Nie udało się zapisać ustawień.')}}
function say(message){status=message;const node=host?.querySelector('.clan-status');if(node){node.textContent=message;node.hidden=!message}}
function busy(value){if(!host)return;for(const control of host.querySelectorAll('select,input,.sort-tab,.merge,.direction'))control.disabled=value;host.querySelector('.stop').hidden=!value;host.querySelector('.sort-tab').hidden=value;host.querySelector('.merge').hidden=value;if(!value){try{sorter.deposits()}catch{}refresh()}}
const sorter=createClanDepotSorter({page:w,onStatus:say,onBusy:busy});
const icon=paths=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const button=(cls,label,title)=>`<button type="button" class="bck button small green ${cls}" title="${title}"><span class="background"></span><span class="label">${label}</span></button>`;
function direction(which){
 const name=which+'Direction',control=host.querySelector(`[data-direction=${which}]`),ascending=state[name]==='asc';
 control.querySelector('.label').innerHTML=icon(ascending?'<path d="m6 15 6-6 6 6"/>':'<path d="m6 9 6 6 6-6"/>');
 control.title=`${which==='primary'?'Pierwsze':'Drugie'} kryterium: ${ascending?'rosnąco':'malejąco'}`;control.setAttribute('aria-label',control.title);
}
function refresh(){
 if(!host || disposed || sorter.busy)return;
 try{const snapshot=sorter.inspect();for(const control of host.querySelectorAll('.sort-tab,.merge'))control.disabled=!state.allTabs && !snapshot.items.length;host.querySelector('.sort-tab').title=state.allTabs?'Sortuj wszystkie zakładki przez torbę':`Sortuj tylko otwartą zakładkę · przedmiotów: ${snapshot.items.length}`}
 catch(error){for(const control of host.querySelectorAll('.sort-tab,.merge')){control.disabled=true;control.title=error.message}}
}
function mount(){
 scheduled=null;if(disposed)return;
 const next=w.Engine && [...doc.querySelectorAll('.depo-clan,.clan_depo')].find(node=>node.getClientRects().length && w.getComputedStyle(node).visibility!=='hidden');
 if(!next){if(host){sorter.stop();host.remove();host=null;depot=null}return;}
 if(next===depot && host?.isConnected){refresh();return;}
 if(sorter.busy)sorter.stop();host?.remove();depot=next;
 host=doc.createElement('div');host.id='gogatki-clan-depo';host.className='filter-section gogatki-clan-sort-section';
 const choices=[['type','Typ'],['rarity','Rzadkość'],['level','Poziom'],['name','Nazwa'],['amount','Ilość'],['value','Wartość']].map(([value,label])=>`<option value="${value}">${label}</option>`).join('');
 host.innerHTML=`${button('merge','Połącz','Połącz zgodne stosy przez torbę')}<select class="sort-by" aria-label="Pierwsze kryterium sortowania">${choices}</select>${button('direction primary-direction','','Pierwsze kryterium — kierunek')}<select class="sort-secondary" aria-label="Drugie kryterium sortowania"><option value="none">Brak</option>${choices}</select>${button('direction secondary-direction','','Drugie kryterium — kierunek')}${button('sort-tab','Sortuj','Sortuj otwartą zakładkę')}${button('stop','Zatrzymaj','Zatrzymaj sortowanie')}${button('clan-settings',icon('<path d="m10 3-.8 3-2.7 1-2.5-.8-2 3.5L4 12l-2 2.3 2 3.5 2.5-.8 2.7 1 .8 3h4l.8-3 2.7-1 2.5.8 2-3.5-2-2.3 2-2.3-2-3.5-2.5.8-2.7-1L14 3h-4Z"/><circle cx="12" cy="12" r="3"/>'),'Ustawienia sortowania')}<div class="clan-options" hidden><label>Przerwa między ruchami (ms)<input class="move-delay default" type="number" min="0" max="5000" step="1" aria-label="Przerwa między ruchami w milisekundach"></label><label class="clan-check"><input type="checkbox" class="all-tabs">Wszystkie zakładki (przez torbę)</label><label class="clan-check"><input type="checkbox" class="auto-merge">Łącz automatycznie po wrzuceniu</label></div><output class="clan-status" aria-live="polite" hidden></output>`;
 host.querySelector('.primary-direction').dataset.direction='primary';host.querySelector('.secondary-direction').dataset.direction='secondary';
 host.querySelector('.sort-by').value=state.primary;host.querySelector('.sort-secondary').value=state.secondary;host.querySelector('.move-delay').value=state.delay;
 for(const [selector,key] of [['.sort-by','primary'],['.sort-secondary','secondary']])host.querySelector(selector).addEventListener('change',event=>{state[key]=event.target.value;save()});
 for(const which of ['primary','secondary']){direction(which);host.querySelector(`[data-direction=${which}]`).addEventListener('click',()=>{const key=which+'Direction';state[key]=state[key]==='asc'?'desc':'asc';direction(which);save()})}
 host.querySelector('.move-delay').addEventListener('change',event=>{const input=event.target,value=Number(input.value);if(!input.value || !input.reportValidity() || !Number.isInteger(value)){input.value=state.delay;return}state.delay=value;save()});
 const settings=host.querySelector('.clan-settings'),options=host.querySelector('.clan-options');settings.setAttribute('aria-expanded','false');settings.setAttribute('aria-label','Ustawienia sortowania');
 settings.addEventListener('click',()=>{options.hidden=!options.hidden;settings.setAttribute('aria-expanded',String(!options.hidden))});
 host.querySelector('.sort-tab').addEventListener('click',()=>{options.hidden=true;settings.setAttribute('aria-expanded','false');sorter.sort({...state})});
 host.querySelector('.merge').addEventListener('click',()=>{options.hidden=true;settings.setAttribute('aria-expanded','false');sorter.merge({...state})});
 for(const [selector,key] of [['.all-tabs','allTabs'],['.auto-merge','autoMerge']]){const input=host.querySelector(selector);input.checked=state[key];input.addEventListener('change',()=>{state[key]=input.checked;save();refresh()})}
 host.querySelector('.stop').hidden=!sorter.busy;host.querySelector('.stop').addEventListener('click',()=>sorter.stop());
 for(const type of ['pointerdown','mousedown','contextmenu'])host.addEventListener(type,event=>event.stopPropagation());
 const grid=next.querySelector('.item-section');if(grid)grid.before(host);else next.prepend(host);
 say(status);busy(sorter.busy);refresh();
}
function schedule(){if(!disposed && scheduled===null)scheduled=w.setTimeout(mount,0)}
const observer=new w.MutationObserver(records=>{if(records.some(record=>!host?.contains(record.target) && [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1)))schedule()});
observer.observe(doc.documentElement,{childList:true,subtree:true});
const timer=w.setInterval(mount,750);
const autoTimer=w.setInterval(()=>{if(!host || disposed || sorter.busy)return;try{const ids=sorter.deposits();if(state.autoMerge && ids.length)sorter.merge({...state,sourceIds:ids})}catch{}},250);
function destroy(event){if(disposed || event?.persisted)return;disposed=true;sorter.destroy();observer.disconnect();w.clearInterval(timer);w.clearInterval(autoTimer);w.clearTimeout(scheduled);host?.remove();style.remove();w.removeEventListener('pagehide',destroy);if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE]}
w[INSTANCE]={destroy,isBagOperationBusy:sorter.isBagOperationBusy};w.addEventListener('pagehide',destroy);mount();

}});
