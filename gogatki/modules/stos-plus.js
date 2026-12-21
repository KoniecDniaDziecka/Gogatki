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

// Stos+ 1.4.2 — torby i wyszukiwanie w depozycie; bag merging adapted from Dark-Sad itemMerge.
GogatkiRuntime.register({
    id:'stos-plus',name:'Stos+',
    description:'Łączenie stosów w torbach, wyszukiwanie w depozycie i porównanie stosów.',
    start(){
// Sequential depot withdrawal adapted from the previous Gogatki Depo+ controller.
function createStosDepotWithdrawal({page, readItem, bagItems, props, statsOf, amount, openDepot, identity, canStart, onBusy, onStatus, onDone}) {
    let batch = null, transfer = null, disposed = false;
    function stackKey(item) {
        const stats = statsOf(item.stat), field = stats.amount !== undefined ? 'amount' : stats.ammo !== undefined ? 'ammo' : '';
        return `${item.tpl ?? item.name}|${field}|${props(item)}`;
    }
    function bagTotal(item) {
        const key = stackKey(item);
        return bagItems().filter(i=>stackKey(i)===key).reduce((sum,i)=>sum+amount(i),0);
    }
    function valid(run) {
        if (disposed || batch !== run || run.cancelled) throw Error('Wyjmowanie zatrzymane.');
        if (identity() !== run.identity || page.Engine !== run.engine) throw Error('Zmieniono postać lub silnik gry.');
        if (!openDepot()) throw Error('Depozyt został zamknięty.');
        if ((page.Engine?.lock || page.g?.lock)?.check?.('battle')) throw Error('Rozpoczęła się walka.');
        if (typeof page._g !== 'function') throw Error('Gra nie udostępnia wyjmowania przedmiotów.');
    }
    function stop(message='Zatrzymano wyjmowanie.') {
        if (!batch || batch.cancelled) return;
        batch.cancelled=true;
        transfer?.reject(Error(message));
        batch.endDelay?.();
        onStatus(message);
    }
    function text(value) {
        if (typeof value === 'string') return value.replace(/<[^>]*>/g,'').slice(0,300);
        return value && typeof value === 'object' ? text(value.message || value.text || value.msg) : '';
    }
    function observe(packet) {
        const entry=transfer;if(!entry)return;
        const detail=text(packet.error || packet.alert || packet.warning || packet.w);
        if(packet.t==='reload' || packet.e==='error' || packet.error || packet.alert || packet.warning || packet.ask || packet.w==='error' || /(?:brak|nie ma|nie masz|za mało).*(?:miejsc|woln)|torb.*pełn/i.test(detail)) {
            entry.reject(Error(detail || 'Gra zatrzymała wyjmowanie.'));return;
        }
        const updates=Object.entries(packet.item || {});
        const patch=updates.find(([id,raw])=>Number(raw?.id ?? id)===entry.item.id)?.[1];
        if(patch?.del)entry.deleted=true;
        if(patch && !patch.del && (patch.loc==='g' || readItem(entry.item.id)?.loc==='g')) {entry.resolve();return;}
        // A deletion alone is not an acknowledgement: the game may have merged
        // the stack into another bag ID. Require the corresponding quantity gain.
        if(entry.deleted && updates.length && bagTotal(entry.item)>=entry.before+amount(entry.item))entry.resolve();
    }
    function withdraw(item,run) {
        valid(run);
        return new Promise((resolve,reject)=>{
            const entry={item,before:bagTotal(item),deleted:false,timer:null,
                resolve(){if(transfer!==entry)return;page.clearTimeout(entry.timer);transfer=null;resolve();},
                reject(error){if(transfer!==entry)return;page.clearTimeout(entry.timer);transfer=null;reject(error);}};
            transfer=entry;
            entry.timer=page.setTimeout(()=>entry.reject(Error('Brak potwierdzenia wyjęcia. Sprawdź przedmiot w torbie; żądanie nie będzie ponawiane.')),10000);
            try{page._g('depo&get='+item.id);}catch(error){entry.reject(error);}
        });
    }
    async function start(items,accept,name) {
        if(disposed || batch)return;
        if(!canStart()){onStatus('Trwa inna operacja Stos+. Spróbuj po jej zakończeniu.');return;}
        if(!items.length){onStatus('Brak pasujących przedmiotów do wyjęcia. Sprawdź depozyt ponownie.');onDone();return;}
        const run={identity:identity(),engine:page.Engine,cancelled:false,completed:0,endDelay:null};
        batch=run;onBusy(true);
        const monitor=page.setInterval(()=>{try{valid(run);}catch(error){stop(error.message);}},100);
        try{
            for(const selected of items){
                valid(run);
                const item=readItem(selected.id);
                if(!item || item.loc!=='d' || !accept(item,selected))continue;
                onStatus(`Wyjmowanie: ${name} · ${run.completed}/${items.length}`);
                await withdraw(item,run);run.completed++;valid(run);
                if(run.completed<items.length)await new Promise(resolve=>{
                    const timer=page.setTimeout(finish,150);
                    function finish(){page.clearTimeout(timer);run.endDelay=null;resolve();}run.endDelay=finish;
                });
            }
            onStatus(`Wyjęto: ${run.completed}/${items.length}.`);
        }catch(error){if(!run.cancelled)onStatus(`Wyjęto: ${run.completed}/${items.length}. ${error.message}`);}
        finally{page.clearInterval(monitor);if(batch===run)batch=null;if(!disposed){onBusy(false);onDone();}}
    }
    return {start,observe,stop,get busy(){return !!batch;},destroy(){disposed=true;stop();}};
}

// Search, item icons and group withdrawal adapted from the earlier Gogatki Depo+.
function createStosDepotSearch({page, mount, bagItems, cachedItems, deleted, info, statsOf, normalizeName, isExcluded, isCollapsed, identity, canStart, onBusy, place}) {
    const doc = page.document;
    const section = doc.createElement('details'); section.className = 'depot-search';
    section.open = true;
    section.innerHTML = `<summary>Depozyt — wyszukiwanie i stosy</summary>
        <button type="button" class="depot-scan">Sprawdź depozyt</button>
        <button type="button" class="depot-stop" hidden>Stop wyjmowania</button>
        <p class="depot-operation" aria-live="polite" hidden></p>
        <label class="depot-query">Szukaj w depozycie<input type="search" maxlength="120" placeholder="Nazwa przedmiotu"></label>
        <label><input type="checkbox" class="depot-exact"> Tylko identyczne właściwości</label>
        <label><input type="checkbox" class="depot-matches"> Tylko do połączenia</label>
        <p class="depot-status" aria-live="polite">Otwórz depozyt i kliknij „Sprawdź depozyt”.</p>
        <small>PPM na grupie: wyjmij przedmioty. Z filtrem: tylko pasujące stosy. Wyniki obejmują wczytane zakładki. Brakującą zakładkę otwórz i sprawdź ponownie. Bez wpisanej nazwy: duplikaty i stosy do połączenia.</small>
        <div class="depot-results"></div>`;
    mount.append(section);
    const query = section.querySelector('input[type=search]'), exact = section.querySelector('.depot-exact');
    const matches = section.querySelector('.depot-matches'), results = section.querySelector('.depot-results'), status = section.querySelector('.depot-status');
    // Retain the old search preferences without modifying MargoLab's settings.
    let saved;
    try { saved = GM_getValue('stos-plus:depot-search:v1', null) ?? GM_getValue('depo-plus:global:v1', {}); } catch {}
    exact.checked = saved?.exact === true; matches.checked = saved?.onlyMergeable === true;
    let scanned = false, dirty = false, timer = null, disposed = false, snapshot = null, inventory = [], grouped = null;
    const operation=section.querySelector('.depot-operation'), stopButton=section.querySelector('.depot-stop');
    function say(message){operation.hidden=false;operation.textContent=message;}
    function controls(){
        for(const node of [query,exact,matches,section.querySelector('.depot-scan'),...results.querySelectorAll('.depot-take')])node.disabled=withdrawal.busy;
        stopButton.hidden=!withdrawal.busy;onBusy();
    }
    function readItem(id){
        let native;try{native=page.Engine?.items?.getItemById?.(id) || page.g?.item?.[id];}catch{}
        return data(native || cachedItems().get(id),id);
    }
    const withdrawal=createStosDepotWithdrawal({page,readItem,bagItems,props,statsOf,amount,openDepot,identity,canStart,
        onBusy:controls,onStatus:say,onDone(){if(disposed || !scanned)return;dirty=true;if(visible())scan();}});
    stopButton.addEventListener('click',()=>withdrawal.stop());
    function visible() { return section.open && !isCollapsed(); }
    function openDepot() {
        if ([...doc.querySelectorAll('.depo-clan,.clan_depo')].some(node => node.getClientRects().length && page.getComputedStyle(node).visibility !== 'hidden')) return false;
        if (!page.Engine && page.g?.depo?.vis) return true;
        return [...doc.querySelectorAll('.depo,.depo-window,.depo-wnd,.window-depo,#depo')].some(node => {
            if (node.closest('.depo-clan,.clan_depo')) return false;
            return node.getClientRects().length && page.getComputedStyle(node).visibility !== 'hidden';
        });
    }
    function data(raw, id) {
        if (!raw || typeof raw !== 'object') return null;
        const d = raw.d || raw, item = {...raw, ...d, id:Number(d.id ?? raw.id ?? id)};
        return Number.isSafeInteger(item.id) && item.id > 0 && !deleted.has(item.id) && !item.del ? item : null;
    }
    function readDepot() {
        const map = new Map();
        function collect(raw) {
            if (!raw || typeof raw !== 'object') return false;
            for (const [id, value] of raw instanceof page.Map ? raw : Object.entries(raw)) {
                const item = data(value, id);
                if (item?.loc === 'd') map.set(item.id, item);
            }
            return true;
        }
        let read = false;
        try { read = collect(page.Engine?.items?.fetchLocationItems?.('d')); } catch {}
        if (!read) try { read = collect(page.Engine?.items?.test?.()?.items); } catch {}
        if (!read) collect(page.g?.item);
        for (const [id, cached] of cachedItems()) {
            if (map.has(id) || deleted.has(id)) continue;
            let native;
            try { native = page.Engine?.items?.getItemById?.(id) || page.g?.item?.[id]; } catch {}
            const item = data(native || cached, id);
            if (item?.loc === 'd') map.set(id, item);
        }
        return [...map.values()];
    }
    function props(item) {
        return String(item.stat || '').split(';').filter(p => p && !/^(amount|ammo)=/.test(p)).sort().join(';');
    }
    function groupKey(item) {
        return normalizeName(item.name) + (exact.checked ? `|${item.tpl ?? ''}|${props(item)}` : '');
    }
    function amount(item) {
        const stats = statsOf(item.stat), value = Number(stats.amount ?? stats.ammo ?? 1);
        return Number.isFinite(value) && value > 0 ? value : 1;
    }
    function partial(item) {
        const stack = info(item);
        return stack && Number.isFinite(stack.capacity) && stack.amount < stack.capacity ? stack : null;
    }
    function groups() {
        if (!grouped) grouped = buildGroups();
        const text = normalizeName(query.value);
        return grouped.filter(g => (!text || normalizeName(g.name).includes(text)) &&
            (!matches.checked || mergeable(g)) && (text || g.depot.length > 1 || mergeable(g)));
    }
    function mergeable(group) {return group.matching.size>0 || group.duplicateMatches.size>0;}
    function buildGroups() {
        const byName = new Map(), bags = new Map(), partialBags = new Map(), partialDepot = new Map();
        for (const item of inventory) {
            const key = groupKey(item);
            if (!bags.has(key)) bags.set(key, []);
            bags.get(key).push(item);
            const stack = partial(item);
            if (stack) partialBags.set(stack.key, (partialBags.get(stack.key) || 0) + 1);
        }
        for (const item of snapshot || []) {
            if (!item.name) continue;
            const key = groupKey(item);
            if (!byName.has(key)) byName.set(key, {key, name:String(item.name), icon:item.icon, depot:[], bag:bags.get(key) || [], matching:new Set(), duplicateMatches:new Set()});
            const group=byName.get(key);group.depot.push(item);if(!group.icon)group.icon=item.icon;
            const stack = partial(item);
            if (stack) partialDepot.set(stack.key, (partialDepot.get(stack.key) || 0) + 1);
        }
        for (const group of byName.values()) {
            for (const item of group.depot) {
                const stack = partial(item);
                if (!stack) continue;
                if (partialBags.has(stack.key)) group.matching.add(stack.key);
                if (partialDepot.get(stack.key) > 1) group.duplicateMatches.add(stack.key);
            }
        }
        return [...byName.values()].sort((a,b) => Number(mergeable(b))-Number(mergeable(a)) || b.depot.length-a.depot.length || a.name.localeCompare(b.name,'pl'));
    }
    function position(item, bag) {
        const valid = value => value !== null && value !== undefined && value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0;
        if (!valid(item.x) || !valid(item.y)) return bag ? 'Torba' : 'Pozycja niedostępna';
        const x = Number(item.x), y = Number(item.y);
        return bag ? `Torba · pole ${x+1}, ${y+1}` : `Zakładka ${Math.floor(x/14)+1} · pole ${x%14+1}, ${y+1}`;
    }
    function itemLine(item, group, bag) {
        const line = doc.createElement('li'), stack = info(item), candidate = partial(item);
        const known = Number(statsOf(item.stat).capacity), full = Number.isFinite(known) && known > 0 && amount(item) >= known;
        const match = candidate && group.matching.has(candidate.key);
        line.textContent = `${position(item,bag)} · ${amount(item)}${known>0?'/'+known:''} szt.` +
            (isExcluded(item) ? ' · wykluczony w Stos+' : full ? ' · pełny stos' : match ? ' · pasuje torba ↔ depo' : candidate && group.duplicateMatches.has(candidate.key) && !bag ? ' · do połączenia w depo' : !stack ? ' · nie tworzy stosu' : '');
        return line;
    }
    function groupNode(group) {
        const node = doc.createElement('details'); node.className = 'depot-group'; node.dataset.key = group.key;
        const summary = doc.createElement('summary'), name = doc.createElement('span'), note = doc.createElement('span');
        const depotRows=matches.checked?group.depot.filter(item=>{const s=partial(item);return s&&(group.matching.has(s.key)||group.duplicateMatches.has(s.key));}):group.depot;
        const bagRows=matches.checked?group.bag.filter(item=>{const s=partial(item);return s&&group.matching.has(s.key);}):group.bag;
        const displayedIdentity=identity(),displayedEngine=page.Engine;
        const take=()=>{
            if(disposed || withdrawal.busy || !node.isConnected)return;
            if(identity()!==displayedIdentity || page.Engine!==displayedEngine){say('Zmieniono postać. Sprawdź depozyt ponownie.');return;}
            const onlyMatches=matches.checked;
            try{
                const current=readDepot(),bagKeys=()=>new Set(bagItems().map(partial).filter(Boolean).map(stack=>stack.key));
                const depotPartners=new Map();
                if(onlyMatches)for(const item of current){
                    const stack=partial(item);if(!stack)continue;
                    if(!depotPartners.has(stack.key))depotPartners.set(stack.key,new Set());
                    depotPartners.get(stack.key).add(item.id);
                }
                function hasDepotPartner(source){
                    const partners=depotPartners.get(source.key);if(!partners)return false;
                    for(const id of partners){
                        if(id===source.id)continue;
                        const item=readItem(id),stack=partial(item);
                        if(item?.loc==='d'&&stack?.key===source.key)return true;
                        partners.delete(id);
                    }
                    return false;
                }
                const eligible=(item,keys)=>{
                    if(groupKey(item)!==group.key)return false;
                    if(!onlyMatches)return true;
                    const source=partial(item);
                    return source && (keys.has(source.key)||hasDepotPartner(source));
                };
                // Re-read the group before a click and revalidate each ID before sending.
                const initialKeys=onlyMatches?bagKeys():null;
                void withdrawal.start(current.filter(item=>eligible(item,initialKeys)),(item,selected)=>eligible(item,onlyMatches?bagKeys():null) && (!onlyMatches || props(item)===props(selected)),group.name);
            }catch(error){say('Nie udało się rozpocząć wyjmowania: '+error.message);}
        };
        summary.title=matches.checked?'PPM: wyjmij pasujące stosy do połączenia':'PPM: wyjmij wszystkie pozycje tej grupy';
        node.addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();take();});
        const visual=doc.createElement('span');visual.className='depot-icon';visual.setAttribute('aria-hidden','true');
        const fallback='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v9l9 5 9-5V8M12 13v9"/></svg>';
        let imageURL;
        if(typeof group.icon==='string' && group.icon)try{
            const base=new page.URL(page.CFG?.a_ipath || page.CFG?.ipath || page.location.href,page.location.href);
            const url=new page.URL(group.icon,base);
            if(['https:','http:'].includes(url.protocol) || /^data:image\//i.test(url.href))imageURL=url.href;
        }catch{}
        if(imageURL){const img=doc.createElement('img');img.src=imageURL;img.alt='';img.loading='lazy';img.decoding='async';img.addEventListener('error',()=>{visual.innerHTML=fallback;},{once:true});visual.append(img);}
        else visual.innerHTML=fallback;
        name.textContent = group.name; note.className = 'depot-note'; note.dataset.match = String(mergeable(group));
        const matchingBags = bagRows.filter(item => {const s=partial(item);return s && group.matching.has(s.key);});
        note.textContent = `Depo: ${depotRows.reduce((n,i)=>n+amount(i),0)} szt. · ${depotRows.length} poz.` +
            (group.matching.size ? ` · do połączenia z torbami (${matchingBags.length} stosów)` : group.duplicateMatches.size ? ' · stosy do połączenia w depo' : group.depot.every(isExcluded) ? ' · wykluczone w Stos+' : ' · brak pasujących niepełnych stosów');
        const description=doc.createElement('span');description.className='depot-info';description.append(name,note);
        summary.append(visual,description); node.append(summary);
        let filled = false;
        node.addEventListener('toggle', () => {
            if (!node.open || filled) return;
            filled = true;
            const list = doc.createElement('ul'), entries = [...depotRows.map(item=>[item,false]), ...bagRows.map(item=>[item,true])];
            let count = 0;
            const more = doc.createElement('button'); more.type='button'; more.textContent='Pokaż kolejne pozycje';
            function append() {
                const end = Math.min(count+100,entries.length), fragment = doc.createDocumentFragment();
                for (;count<end;count++) fragment.append(itemLine(entries[count][0],group,entries[count][1]));
                list.append(fragment); more.hidden=count>=entries.length;
            }
            const takeButton=doc.createElement('button');takeButton.type='button';takeButton.className='depot-take';
            takeButton.textContent=matches.checked?'Wyjmij pasujące stosy':'Wyjmij wszystkie';takeButton.disabled=withdrawal.busy;takeButton.addEventListener('click',take);
            more.addEventListener('click',append); node.append(list,more,takeButton); append(); place();
        });
        return node;
    }
    function render() {
        if (!snapshot) return;
        const found = groups(), open = new Set([...results.querySelectorAll('.depot-group[open]')].map(n=>n.dataset.key));
        results.replaceChildren();
        status.textContent = `Wczytane pozycje depo: ${snapshot.length}. Wyniki: ${found.length}. Do połączenia: ${found.filter(mergeable).length}.`;
        let count = 0;
        const more = doc.createElement('button'); more.type='button'; more.textContent='Pokaż kolejne wyniki';
        function append() {
            const fragment = doc.createDocumentFragment(), end=Math.min(count+100,found.length);
            for (;count<end;count++) {const node=groupNode(found[count]);node.open=open.has(found[count].key);fragment.append(node);}
            results.insertBefore(fragment,more);more.hidden=count>=found.length;
        }
        more.addEventListener('click',append);results.append(more);append();place();
    }
    function scan() {
        if (disposed || !visible() || withdrawal.busy) return;
        if (!openDepot()) {
            snapshot=null;inventory=[];results.replaceChildren();
            status.textContent='Otwórz prywatny depozyt i kliknij „Sprawdź depozyt”.';return;
        }
        try {snapshot=readDepot();inventory=bagItems();grouped=null;dirty=false;render();}
        catch (error) {status.textContent='Nie udało się odczytać depozytu. Sprawdź ponownie.';console.warn('[Stos+] Depozyt:',error);}
    }
    function changed() {
        dirty=true;
        if (disposed || withdrawal.busy || !scanned || !visible() || timer!==null) return;
        timer=page.setTimeout(()=>{timer=null;scan();},180);
    }
    function resumed() {if (scanned && dirty && visible()) changed();}
    section.querySelector('.depot-scan').addEventListener('click',()=>{scanned=true;scan();});
    query.addEventListener('input',()=>{if(dirty)scan();else render();});
    for (const input of [exact,matches]) input.addEventListener('change',()=>{
        if (input === exact) grouped = null;
        try {GM_setValue('stos-plus:depot-search:v1',{exact:exact.checked,onlyMergeable:matches.checked});} catch {}
        if(dirty)scan();else render();
    });
    section.addEventListener('toggle',()=>{resumed();place();});
    return {changed,resumed,observe:withdrawal.observe,get busy(){return withdrawal.busy;},reset(){withdrawal.stop('Zmieniono postać. Wyjmowanie zatrzymane.');page.clearTimeout(timer);timer=null;snapshot=null;inventory=[];grouped=null;scanned=false;dirty=false;results.replaceChildren();status.textContent='Zmieniono postać. Otwórz depozyt i sprawdź ponownie.';},destroy(){disposed=true;withdrawal.destroy();page.clearTimeout(timer);section.remove();}};
}

// Adapted from itemMerge in Dark-Sad Panel dodatków 6.2.4:
// https://github.com/Sebastian00P/PanelDodatkow/blob/76693958cc96cc48d9f390b1c4b32e95cef8ab92/script.js
// Gogatki panel, storage and parser adapter. The merging logic is shared with the extracted standalone version.
(() => {
    'use strict';
    const page = unsafeWindow, doc = page.document;
    const INSTANCE = '__gogatkiStosPlus', LEGACY_INSTANCE = '__gogatkiItemMergeStandalone', KEY = 'stos-plus:global:v1';
    if (page.top !== page.self || page[INSTANCE]) return;
    // Replace the earlier standalone instance; retain its marker to prevent
    // a later standalone start from running the same automation twice.
    if (typeof page[LEGACY_INSTANCE]?.destroy === 'function') page[LEGACY_INSTANCE].destroy();
    let saved;
    try { saved = GM_getValue(KEY, {}); } catch { saved = {}; }
    const state = { automatic: true, toast: true, collapsed: true, right: 20, top: 140,
        excludedNames: 'Zwój Czerwonego Smoka\nZwój zbiega', exclusionDefaultsVersion: 1 };
    for (const key of ['automatic', 'toast', 'collapsed']) if (typeof saved?.[key] === 'boolean') state[key] = saved[key];
    for (const key of ['right', 'top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
    if (typeof saved?.excludedNames === 'string') state.excludedNames = saved.excludedNames;
    const normalizeName = value => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');
    // Apply this newly requested exclusion once, retaining the user's other entries.
    // A later deliberate removal stays removed after restarting the addon.
    if (typeof saved?.excludedNames === 'string' && saved?.exclusionDefaultsVersion !== 1 &&
        !state.excludedNames.split(/\r?\n/).some(name => normalizeName(name) === normalizeName('Zwój zbiega'))) {
        state.excludedNames += (state.excludedNames && !state.excludedNames.endsWith('\n') ? '\n' : '') + 'Zwój zbiega';
    }
    let excludedNames = new Set(state.excludedNames.split(/\r?\n/).map(normalizeName).filter(Boolean));
    const isExcluded = item => excludedNames.has(normalizeName(item?.name));
    const items = new Map(), deleted = new Set(), queue = new Set(), pending = new Set();
    let disposed = false, busy = false, epoch = 0, hook = null, host = null, root = null;
    let lastDepoAt = -Infinity, debounce = null, poll = null, toastTimer = null, toastHost = null;
    let depotSearch = null;
    let status = 'Gotowy — oczekiwanie na przedmioty z depozytu.', identity = null;
    const heroId = () => String(page.Engine?.hero?.d?.id || page.hero?.id || '');
    function save() { try { GM_setValue(KEY, { ...state }); } catch { report('Nie udało się zapisać ustawień.'); } }
    function report(message) {
        status = message;
        if (root) { root.querySelector('[role=status]').textContent = message; root.querySelector('.gear').title = message; }
    }
    function notify(message) {
        report(message);
        if (!state.toast || !doc.body || disposed) return;
        if (!toastHost) {
            toastHost = doc.createElement('div'); toastHost.dataset.itemMergeToast = '';
            toastHost.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;pointer-events:none;max-width:320px';
            const shadow = toastHost.attachShadow({ mode: 'open' });
            shadow.innerHTML = '<style>:host{all:initial;display:block}:host([hidden]){display:none!important}div{font:12px/1.4 Arial,sans-serif;color:#c7d0d9;background:#171b20;border:1px solid #668298;border-radius:4px;padding:8px;overflow-wrap:anywhere}</style><div role="status"></div>';
            doc.body.append(toastHost);
        }
        unsafeWindow.GogatkiWindows.root(toastHost).querySelector('div').textContent = message;
        toastHost.hidden = false;
        page.clearTimeout(toastTimer);
        toastTimer = page.setTimeout(() => { toastHost.hidden = true; }, 3500);
    }
    function statsOf(stat) {
        const stats = {};
        for (const part of String(stat || '').split(';')) {
            if (!part) continue;
            const i = part.indexOf('=');
            stats[i < 0 ? part : part.slice(0, i)] = i < 0 ? true : part.slice(i + 1);
        }
        return stats;
    }
    function readEngineItem(id) {
        try {
            const object = page.Engine?.items?.getItemById?.(id) || page.g?.item?.[id];
            if (!object) return null;
            const d = object.d || object;
            return { id: Number(id), loc: d.loc ?? object.loc, x: d.x ?? object.x, y: d.y ?? object.y,
                st: d.st ?? object.st, tpl: d.tpl ?? object.tpl, stat: d.stat ?? object.stat, name: d.name ?? object.name, icon:d.icon ?? object.icon };
        } catch { return null; }
    }
    function getItem(id) { return deleted.has(id) ? null : items.get(id) || readEngineItem(id); }
    function inBag(item) {
        return item?.loc === 'g' && !Number(item.st || 0) && Number.isInteger(Number(item.x)) && Number(item.x) >= 0 &&
            Number.isInteger(Number(item.y)) && Number(item.y) >= 0;
    }
    function info(item) {
        if (!item || isExcluded(item)) return null;
        const stats = statsOf(item.stat), field = stats.amount !== undefined ? 'amount' : stats.ammo !== undefined ? 'ammo' : '';
        const amount = Number(stats[field]), capacity = Number(stats.capacity), base = item.tpl ?? item.name;
        if (!field || !base || !Number.isSafeInteger(Number(item.id)) || Number(item.id) <= 0 || !Number.isFinite(amount) || amount <= 0) return null;
        const rest = String(item.stat || '').split(';').filter(part => part && !/^(amount|ammo)=/.test(part)).sort().join(';');
        return { id: Number(item.id), key: `${base}|${field}|${rest}`, amount,
            capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : Infinity,
            x: Number(item.x), y: Number(item.y), name: String(item.name || 'przedmiot') };
    }
    function bagItems() {
        const map = new Map();
        try {
            const raw = page.Engine?.items?.fetchLocationItems?.('g');
            const list = raw instanceof page.Map ? [...raw.values()] : Array.isArray(raw) ? raw : Object.values(raw || {});
            for (const object of list) {
                const id = Number(object?.id ?? object?.d?.id), item = readEngineItem(id);
                if (item) map.set(id, item);
            }
        } catch { /* SI fallback below. */ }
        for (const key of Object.keys(page.g?.item || {})) {
            const id = Number(key), item = readEngineItem(id);
            if (item) map.set(id, item);
        }
        for (const [id, item] of items) map.set(id, { ...map.get(id), ...item });
        for (const id of deleted) map.delete(id);
        return [...map.values()].filter(inBag);
    }
    function inspectBags() {
        // Ręczny, lokalny odczyt. Nie wysyła poleceń do gry ani nie przenosi przedmiotów.
        const snapshot = { schema: 1, version: '1.4.2', interface: page.Engine ? 'NI' : 'SI',
            createdAt: new Date().toISOString(), excludedNames: [...excludedNames], sources: {} };
        const ids = new Set();
        const scalarStats = value => value && typeof value === 'object'
            ? Object.fromEntries(Object.entries(value).filter(([, v]) => v === null || ['string', 'number', 'boolean'].includes(typeof v))) : null;
        function capture(name, read) {
            try {
                const raw = read(), entries = raw instanceof page.Map ? [...raw.entries()] : Object.entries(raw || {});
                const result = { count: entries.length, locations: {}, items: [], truncated: false };
                for (const [key, object] of entries) {
                    if (!object || typeof object !== 'object') continue;
                    const d = object.d || object;
                    const item = Object.fromEntries(['id', 'loc', 'st', 'x', 'y', 'tpl', 'cl', 'name'].map(field => [field, d[field] ?? object[field] ?? (field === 'id' ? key : undefined)]));
                    const stat = d.stat ?? object.stat, cached = scalarStats(d._cachedStats ?? object._cachedStats ?? d.stats ?? object.stats);
                    item.stat = typeof stat === 'string' ? stat : scalarStats(stat);
                    item._cachedStats = cached;
                    result.locations[item.loc] = (result.locations[item.loc] || 0) + 1;
                    const stats = typeof stat === 'string' ? statsOf(stat) : scalarStats(stat) || cached || {};
                    if (item.loc !== 'g' && ![24, 32].includes(Number(item.cl)) && stats.teleport === undefined && stats.custom_teleport === undefined && stats.bag === undefined) continue;
                    if (result.items.length >= 800) { result.truncated = true; continue; }
                    item.acceptedByStos = inBag(item);
                    item.excludedByName = isExcluded(item);
                    item.stackRecognized = !!info(item);
                    result.items.push(item);
                    if (Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0) ids.add(Number(item.id));
                }
                snapshot.sources[name] = result;
            } catch (error) { snapshot.sources[name] = { error: error.name }; }
        }
        capture('engineBags', () => page.Engine?.items?.fetchLocationItems?.('g'));
        capture('engineAll', () => page.Engine?.items?.test?.()?.items);
        capture('legacy', () => page.g?.item);
        capture('packets', () => items);
        if (typeof page.Engine?.items?.getItemById === 'function') capture('engineById', () => new page.Map([...ids].map(id => [id, page.Engine.items.getItemById(id)])));
        const url = page.URL.createObjectURL(new page.Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }));
        const link = doc.createElement('a'); link.href = url; link.download = 'stos-plus-torby.json';
        doc.body.append(link); link.click(); link.remove();
        page.setTimeout(() => page.URL.revokeObjectURL(url), 10000);
        report('Raport torby zapisany.');
    }
    function depoOpen() {
        if (Date.now() - lastDepoAt < 10000) return true;
        return [...doc.querySelectorAll('.depo, .depo-window, .depo-wnd, .window-depo, #depo')]
            .some(node => node.getClientRects().length && page.getComputedStyle(node).visibility !== 'hidden');
    }
    function delay(ms) {
        return new Promise(resolve => {
            let timer;
            const finish = () => { page.clearTimeout(timer); pending.delete(finish); resolve(); };
            pending.add(finish); timer = page.setTimeout(finish, ms);
        });
    }
    function cancel(message = 'Zatrzymano łączenie.') {
        epoch++; queue.clear(); page.clearTimeout(debounce); debounce = null;
        for (const finish of [...pending]) finish();
        report(message);
    }
    function schedule() {
        if (disposed || !state.automatic || debounce !== null) return;
        debounce = page.setTimeout(() => { debounce = null; void run(false); }, 250);
    }
    function onPacket(data) {
        if (disposed) return;
        const nextId = heroId();
        if (identity && nextId && identity !== nextId) { cancel('Zmieniono postać.'); items.clear(); deleted.clear(); lastDepoAt = -Infinity; depotSearch?.reset(); }
        if (nextId) identity = nextId;
        if (data.depo !== undefined) lastDepoAt = Date.now();
        for (const [key, raw] of Object.entries(data.item || {})) {
            const id = Number(raw?.id ?? key);
            if (!Number.isSafeInteger(id) || id <= 0 || !raw || typeof raw !== 'object') continue;
            if (raw.del) { items.delete(id); deleted.add(id); continue; }
            const prev = items.get(id), current = { ...readEngineItem(id), ...prev, ...raw, id };
            deleted.delete(id); items.set(id, current);
            if (current.loc === 'd') lastDepoAt = Date.now();
            if (!page.__gogatkiDepoPlus?.isBagOperationBusy?.() && state.automatic && current.loc === 'g' && (prev ? prev.loc === 'd' : depoOpen()) && info(current)) {
                queue.add(id); schedule();
            }
        }
        depotSearch?.observe(data);
        if (data.depo !== undefined || Object.keys(data.item || {}).length) depotSearch?.changed();
    }
    async function moveOnto(source, target, token) {
        if (disposed || token !== epoch || typeof page._g !== 'function') return false;
        // Waiter is installed before sending: even an immediate native response
        // is observed. A move without a quantity change is not a successful merge.
        let settle;
        const updated = new Promise(resolve => {
            let timer;
            settle = () => { page.clearTimeout(timer); pending.delete(settle); resolve(); };
            pending.add(settle); timer = page.setTimeout(settle, 2500);
        });
        try {
            page._g(`moveitem&id=${source.id}&st=0&x=${target.x}&y=${target.y}`);
            for (let i = 0; i < 50 && !disposed && token === epoch; i++) {
                const s = info(getItem(source.id)), t = info(getItem(target.id));
                if (deleted.has(source.id) || (s && s.amount < source.amount) || (t && t.amount > target.amount)) { settle(); return true; }
                await Promise.race([updated, delay(50)]);
            }
            return false;
        } finally { settle(); }
    }
    function targetFor(source) {
        return bagItems().map(info).filter(item => item && item.id !== source.id && item.key === source.key && item.amount < item.capacity)
            .sort((a, b) => b.amount - a.amount)[0];
    }
    async function mergeOne(id, token) {
        for (let guard = 0; guard < 8 && !disposed && token === epoch && state.automatic; guard++) {
            const raw = getItem(id), source = info(raw);
            if (!inBag(raw) || !source || source.amount >= source.capacity) return;
            const target = targetFor(source);
            if (!target) return;
            if (!await moveOnto(source, target, token)) { if (token === epoch) notify(`Nie udało się połączyć: ${source.name}`); return; }
            notify(`Połączono: ${source.name}`); await delay(300);
        }
    }
    async function mergeAll(token) {
        let count = 0;
        for (let guard = 0; guard < 60 && !disposed && token === epoch; guard++) {
            const groups = new Map();
            for (const raw of bagItems()) {
                const item = info(raw);
                if (item && item.amount < item.capacity) {
                    if (!groups.has(item.key)) groups.set(item.key, []);
                    groups.get(item.key).push(item);
                }
            }
            const group = [...groups.values()].find(group => group.length > 1);
            if (!group) break;
            group.sort((a, b) => b.amount - a.amount);
            const source = group[group.length - 1], target = group[0];
            if (!await moveOnto(source, target, token)) { if (token === epoch) notify(`Nie udało się połączyć: ${source.name}`); return; }
            count++; await delay(300);
        }
        if (!disposed && token === epoch) notify(count ? `Połączono stosy: ${count}.` : 'Nie ma czego łączyć.');
    }
    function renderBusy() { if (root) { root.querySelector('.merge').disabled = busy || !!depotSearch?.busy; root.querySelector('.stop').disabled = !busy; } }
    async function run(manual) {
        if (depotSearch?.busy) {if(!manual)schedule();return;}
        if (page.__gogatkiDepoPlus?.isBagOperationBusy?.()) { if (manual) report('Trwa łączenie w depozycie.'); else schedule(); return; }
        if (busy || disposed || !heroId() || (!manual && !state.automatic)) return;
        if (typeof page._g !== 'function') { report('Gra nie udostępnia teraz przenoszenia przedmiotów.'); return; }
        const token = epoch; busy = true; renderBusy();
        try {
            if (manual) { report('Łączenie stosów…'); await mergeAll(token); }
            else while (queue.size && !disposed && token === epoch && state.automatic) {
                const id = queue.values().next().value; queue.delete(id); await mergeOne(id, token);
            }
        } catch (error) { report(`Błąd łączenia: ${error.message}`); console.warn('[Stos+]', error); }
        finally { busy = false; renderBusy(); if (!disposed && queue.size && state.automatic) schedule(); }
    }
    function attachParser() {
        const owner = page.Engine?.communication || page, key = page.Engine ? 'parseJSON' : 'parseInput';
        if (typeof owner[key] !== 'function' || (hook?.owner === owner && owner[key] === hook.wrapper)) return;
        if (hook?.owner === owner) return; // Do not wrap another addon's wrapper around us.
        detachParser();
        // Existing bag contents are a baseline, not newly withdrawn items.
        for (const item of bagItems()) if (!items.has(Number(item.id))) items.set(Number(item.id), item);
        if (heroId()) identity = heroId();
        const original = owner[key];
        function wrapper(...args) {
            let data = args[0];
            if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
            const snapshot = data && typeof data === 'object' ? {
                ...(data.depo !== undefined && { depo: true }),
                ...Object.fromEntries(['t','e','error','alert','warning','ask','w'].filter(key=>data[key]!==undefined).map(key=>[key,data[key]])),
                item: Object.fromEntries(Object.entries(data.item || {}).filter(([, value]) => value && typeof value === 'object').map(([id, value]) => [id, { ...value }]))
            } : null;
            const result = original.apply(this, args);
            if (!disposed && snapshot) try { onPacket(snapshot); } catch (error) { console.warn('[Stos+] Dane:', error); }
            return result;
        }
        owner[key] = wrapper; hook = { owner, key, original, wrapper };
    }
    function detachParser() { if (hook && hook.owner[hook.key] === hook.wrapper) hook.owner[hook.key] = hook.original; hook = null; }
    function place() {
        if (!host || page.__gogatkiTileDock?.isDocked(host)) return;
        state.right = Math.max(0, Math.min(state.right, page.innerWidth - host.offsetWidth));
        state.top = Math.max(0, Math.min(state.top, page.innerHeight - host.offsetHeight));
        host.style.right = state.right + 'px'; host.style.top = state.top + 'px';
    }
    function renderPanel() {
        if (!root) return;
        const tile = unsafeWindow.GogatkiWindows.root(doc.querySelector('#gogatek-panel'))?.querySelector('.launcher')?.getBoundingClientRect().height || 28;
        host.style.setProperty('--tile', tile + 'px');
        root.querySelector('.panel').classList.toggle('collapsed', state.collapsed);
        root.querySelector('.gear').setAttribute('aria-expanded', String(!state.collapsed));
        report(status); renderBusy(); place(); depotSearch?.resumed();
    }
    function mount() {
        if (host || !doc.body) return;
        host = doc.createElement('div'); host.id = 'gogatki-stos-plus';
        host.style.cssText = 'position:fixed;z-index:2147483000;';
        root = unsafeWindow.GogatkiWindows.createSurface(host);
        root.innerHTML = `<style>
            :host{all:initial;font:12px/1.4 Arial,sans-serif;color:#c7d0d9;color-scheme:dark}*{box-sizing:border-box;font:inherit;text-shadow:none}
            .panel{width:242px;max-width:calc(100vw - 8px);background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
            header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 7px;color:#12c9bd;font-weight:bold}
            button{background:#38566c;color:#c7d0d9;border:1px solid #6d879a;border-radius:3px;padding:4px;cursor:pointer}button:disabled{opacity:.5;cursor:default}
            .gear{display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd}svg{display:block;width:18px;height:18px;pointer-events:none}
            main{padding:8px;max-height:calc(100vh - 40px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}[hidden]{display:none!important}label{display:flex;align-items:center;gap:6px;margin-bottom:7px}input[type=checkbox]{appearance:none;display:grid;place-content:center;width:14px;height:14px;flex:none;margin:0;padding:0;background:#252b31;border:1px solid #668298;border-radius:3px}
            input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}.actions{display:flex;gap:5px}.merge{flex:1}p{margin:7px 0 0;font-size:11px;color:#b1c0cb;overflow-wrap:anywhere}
            .bag-report{width:100%;margin-top:6px}.exclusions{display:block}textarea{display:block;width:100%;margin-top:4px;padding:5px;min-height:64px;resize:vertical;background:#252b31;color:#c7d0d9;border:1px solid #668298;border-radius:3px}small{display:block;margin:4px 0 8px;color:#b1c0cb;font-size:11px}
            .tabs{display:flex;gap:5px;margin-bottom:8px}.tabs button{flex:1}.tabs button[aria-selected=true]{border-color:#12c9bd;color:#12c9bd;background:#173838}.depot-search{margin:0;padding:0}.depot-search>summary{color:#12c9bd;cursor:pointer;margin-bottom:8px}.depot-scan{width:100%;margin-bottom:8px}.depot-query{display:block}.depot-query input{display:block;appearance:auto;width:100%;min-width:0;margin-top:4px;padding:5px;background:#252b31;color:#c7d0d9;border:1px solid #668298;border-radius:3px}.depot-group{border-top:1px solid #668298;padding:6px 0}.depot-group summary{display:flex;align-items:center;gap:7px;cursor:pointer;overflow-wrap:anywhere;list-style:none}.depot-group summary::marker{content:""}.depot-info{flex:1;min-width:0}.depot-info>span{display:block}.depot-icon{flex:none;display:grid;place-items:center;width:32px;height:32px;color:#12c9bd}.depot-icon img,.depot-icon svg{display:block;width:32px;height:32px;object-fit:contain}.depot-stop,.depot-take{width:100%;margin-bottom:6px}.depot-note{font-size:11px;color:#b1c0cb}.depot-note[data-match=true]{color:#12c9bd}.depot-group ul{padding-left:17px;font-size:11px;color:#b1c0cb}.depot-group li{margin:4px 0}.depot-results>button{width:100%}
            .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
        </style><section class="panel"><header><strong>Stos+</strong><button class="gear" type="button" aria-label="Stos+ — rozwiń lub zwiń"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/></svg></button></header>
        <main><label><input type="checkbox" data-option="automatic"> Automatycznie po wyjęciu z depozytu</label><label><input type="checkbox" data-option="toast"> Komunikaty po połączeniu</label><label class="exclusions">Nie łącz — pełna nazwa w osobnym wierszu<textarea data-exclusions rows="3" spellcheck="false"></textarea></label><small>Wykluczenia dotyczą łączenia i porównania stosów.</small><div class="actions"><button class="merge" type="button">Połącz wszystko</button><button class="stop" type="button">Stop</button></div><p role="status"></p></main></section>`;
        const main = root.querySelector('main'), bagView = doc.createElement('div'), depotView = doc.createElement('div');
        bagView.id='stos-bag-view';bagView.setAttribute('role','tabpanel');bagView.setAttribute('aria-labelledby','stos-tab-bag');
        depotView.id='stos-depot-view';depotView.setAttribute('role','tabpanel');depotView.setAttribute('aria-labelledby','stos-tab-depot');
        while(main.firstChild) bagView.append(main.firstChild);
        const tabs = doc.createElement('div');tabs.className='tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Stos+');
        tabs.innerHTML='<button type="button" role="tab" id="stos-tab-bag" data-view="bag" aria-controls="stos-bag-view">Torby</button><button type="button" role="tab" id="stos-tab-depot" data-view="depot" aria-controls="stos-depot-view">Depozyt</button>';
        main.append(tabs,bagView,depotView);
        function selectView(value) {
            depotView.hidden=value!=='depot';bagView.hidden=!depotView.hidden;
            for(const button of tabs.querySelectorAll('button'))button.setAttribute('aria-selected',String(button.dataset.view===value));
            depotSearch?.resumed();place();
        }
        for(const button of tabs.querySelectorAll('button'))button.addEventListener('click',()=>{
            selectView(button.dataset.view);
            try{GM_setValue('stos-plus:view:v1',button.dataset.view);}catch{}
        });
        let initialView='bag';try{if(GM_getValue('stos-plus:view:v1','bag')==='depot')initialView='depot';}catch{}
        selectView(initialView);
        const exclusions = root.querySelector('[data-exclusions]');
        exclusions.value = state.excludedNames;
        exclusions.addEventListener('input', () => {
            state.excludedNames = exclusions.value;
            excludedNames = new Set(state.excludedNames.split(/\r?\n/).map(normalizeName).filter(Boolean));
            cancel('Lista wykluczeń zapisana.');
            save();
            depotSearch?.changed();
        });
        for (const input of root.querySelectorAll('input[data-option]')) {
            input.checked = state[input.dataset.option];
            input.addEventListener('change', () => {
                state[input.dataset.option] = input.checked;
                if (input.dataset.option === 'automatic' && !input.checked) cancel('Automatyczne łączenie wyłączone.');
                save();
            });
        }
        root.querySelector('.merge').addEventListener('click', () => { void run(true); });
        root.querySelector('.stop').addEventListener('click', () => { cancel(); });
        const bagReport = doc.createElement('button'); bagReport.type = 'button'; bagReport.className = 'bag-report'; bagReport.textContent = 'Sprawdź torby';
        bagReport.title = 'Zapisuje lokalny raport zawartości toreb; nie łączy ani nie przenosi przedmiotów.';
        root.querySelector('.actions').after(bagReport);
        bagReport.addEventListener('click', () => { try { inspectBags(); } catch { report('Nie udało się zapisać raportu toreb.'); } });
        depotSearch = createStosDepotSearch({page, mount:depotView, bagItems, cachedItems:()=>items,
            deleted, info, statsOf, normalizeName, isExcluded, isCollapsed:()=>state.collapsed || depotView.hidden,
            identity:()=>page.location.hostname+':'+heroId(),canStart:()=>!busy && !!heroId() && !page.__gogatkiDepoPlus?.isBagOperationBusy?.(),
            onBusy:()=>{renderBusy();if(!depotSearch?.busy && queue.size)schedule();},place});
        const gear = root.querySelector('.gear');
        gear.addEventListener('click', () => { state.collapsed = !state.collapsed; renderPanel(); save(); });
        gear.addEventListener('contextmenu', event => { event.preventDefault(); state.collapsed = true; renderPanel(); save(); });
        let drag = null;
        const header = root.querySelector('header');
        header.addEventListener('pointerdown', event => {
            if (event.button !== 0 || event.target.closest('button')) return;
            drag = { x: event.clientX, y: event.clientY, right: state.right, top: state.top }; header.setPointerCapture(event.pointerId);
        });
        header.addEventListener('pointermove', event => {
            if (!drag) return;
            state.right = drag.right + drag.x - event.clientX; state.top = drag.top + event.clientY - drag.y; place();
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(type, () => { if (drag) { drag = null; save(); } });
        doc.body.append(host); renderPanel();
    }
    function tick() { if (!disposed) { attachParser(); mount(); } }
    function destroy(event) {
        if (disposed || event?.persisted) return;
        disposed = true; depotSearch?.destroy(); cancel(); page.clearInterval(poll); page.clearTimeout(toastTimer); detachParser();
        host?.remove(); toastHost?.remove(); items.clear(); deleted.clear();
        page.removeEventListener('resize', renderPanel); page.removeEventListener('pagehide', destroy);
        if (page[INSTANCE]?.destroy === destroy) delete page[INSTANCE];
        if (page[LEGACY_INSTANCE]?.destroy === destroy) delete page[LEGACY_INSTANCE];
    }
    page[INSTANCE] = { destroy, get busy() { return busy; } };
    page[LEGACY_INSTANCE] = page[INSTANCE];
    page.addEventListener('resize', renderPanel); page.addEventListener('pagehide', destroy);
    tick();
    if (saved?.exclusionDefaultsVersion !== 1) save();
    poll = page.setInterval(tick, 200);
})();

    }
});
