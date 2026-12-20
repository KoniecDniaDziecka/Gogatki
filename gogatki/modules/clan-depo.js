// GOGATKI-NATIVE-WINDOWS-BEGIN
// Native NI window chrome. Addon controls, saved state and SI panels retain their original behavior.
(() => {
 'use strict';
 const w=typeof unsafeWindow==='undefined'?(typeof window==='undefined'?null:window):unsafeWindow;if(!w?.document)return;const doc=w.document;
 if(w.GogatkiWindows?.version>=5)return;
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
 function createSurface(host){
  if(!w.Engine)return host.shadowRoot||host.attachShadow({mode:'open'});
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
.gogatki-native-window input[type=checkbox]{appearance:auto;accent-color:var(--cp-cyan,#719b35)}
.gogatki-native-window [hidden]{display:none!important}
#wolacz-global-panel[data-gogatki-native-expanded=true]{display:flex;flex-direction:column}
#wolacz-global-panel[data-gogatki-native-expanded=true] .header-label-positioner{order:-1}
#wolacz-global-panel[data-gogatki-native-expanded=true] [aria-label="Uchwyt do przesuwania przycisku"]{display:none!important}
`;
 function install(){(doc.head||doc.documentElement).append(style);scanLegacy();let pending=false;const observer=new w.MutationObserver(records=>{if(pending||!records.some(r=>r.type==='attributes'||r.target.nodeName==='STYLE'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.tagName==='STYLE'||n.matches?.(selector)||n.querySelector?.(selector)))))return;pending=true;w.queueMicrotask(()=>{pending=false;scanLegacy()})});observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-compact']});w.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 w.GogatkiWindows=Object.freeze({version:5,createSurface,root,hasFocus:host=>!!host&&(doc.activeElement===host||host.contains(doc.activeElement))});if(doc.documentElement)install();else doc.addEventListener('DOMContentLoaded',install,{once:true});
})();


// GOGATKI-NATIVE-WINDOWS-END

// Depo klanowe+ 1.0.0 — Gogatki, sort only the current clan-depot tab.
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
        return {id,loc:d.loc,x:coordinate(d.x)?Number(d.x):NaN,y:coordinate(d.y)?Number(d.y):NaN,name:d.name,cl:d.cl,tpl:d.tpl,stat:stats(d.stat)};
    }
    const stamp = items => JSON.stringify(items.map(d=>[d.id,d.loc,d.x,d.y,d.name,d.cl,d.tpl,Object.entries(d.stat).sort(([a],[b])=>a.localeCompare(b))]).sort((a,b)=>a[0]-b[0]));
    function inspect() {
        if (disposed) throw Error('Dodatek został zatrzymany.');
        const engine=page.Engine, depot=engine?.depo;
        if (!engine) throw Error('Depo klanowe+ działa tylko na NI.');
        const windowNode=[...doc.querySelectorAll('.depo-clan,.clan_depo')].find(n=>n.getClientRects().length && page.getComputedStyle(n).visibility!=='hidden');
        if (!windowNode) throw Error('Otwórz depozyt klanowy.');
        const hero=engine.hero?.d?.id;
        if (!hero) throw Error('Poczekaj na wczytanie postaci.');
        if (typeof depot?.getDepoItemTable!=='function' || typeof depot?.getVisible!=='function' || typeof depot?.getDepoOpenTabs!=='function') throw Error('Poczekaj na dane depozytu.');
        const visible=depot.getVisible(), raw=depot.getDepoOpenTabs()?.getSlotsDataToFindFirstFreeSlot?.(visible);
        if (!raw || !['xStart','xEnd','yStart','yEnd'].every(k=>coordinate(raw[k]))) throw Error('Nie udało się odczytać wymiarów zakładki.');
        const range=Object.fromEntries(['xStart','xEnd','yStart','yEnd'].map(k=>[k,Number(raw[k])]));
        if (range.xEnd<=range.xStart || range.yEnd<=range.yStart || (range.xEnd-range.xStart)*(range.yEnd-range.yStart)>2000) throw Error('Nieprawidłowe wymiary zakładki.');
        const table=depot.getDepoItemTable();
        if (!table || typeof table!=='object') throw Error('Niepełne dane depozytu. Otwórz zakładkę ponownie.');
        const known=new Map();
        let fetched;try{fetched=engine.items?.fetchLocationItems?.('c')}catch{}
        for (const [id,value] of entries(fetched)) {const d=item(value,id);if(d?.loc==='c')known.set(d.id,d);}
        // The native window can retain nodes belonging to other loaded tabs.
        for (const node of windowNode.querySelectorAll('.item')) {
            let d;try {d=item(page.jQuery?.(node)?.data?.('item'));} catch {}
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
    function ordered(items, mode) {
        const compare=new Intl.Collator('pl',{numeric:true,sensitivity:'base'}).compare;
        const rarities={common:1,unique:2,heroic:3,upgraded:4,legendary:5}, num=n=>Number.isFinite(Number(n))?Number(n):0;
        return [...items].sort((a,b)=>{
            const primary=mode==='type'?num(a.cl)-num(b.cl):mode==='level'?num(b.stat.lvl)-num(a.stat.lvl):mode==='rarity'?(rarities[b.stat.rarity]||0)-(rarities[a.stat.rarity]||0):0;
            return primary || compare(a.name,b.name) || num(b.stat.lvl)-num(a.stat.lvl) || a.y-b.y || a.x-b.x || a.id-b.id;
        });
    }
    function plan(snapshot, mode) {
        const slots=cells(snapshot.range), sorted=ordered(snapshot.items,mode);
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
            await sleep(100);
        }
    }
    async function sort(mode) {
        if(active || disposed)return;
        let run;
        try {
            if(!['name','type','level','rarity'].includes(mode))throw Error('Wybierz sposób sortowania.');
            const initial=inspect(), steps=plan(initial,mode);
            if(!steps.length){onStatus(initial.items.length?'Przedmioty są już posortowane.':'Zakładka jest pusta.');return;}
            if(typeof page._g!=='function')throw Error('Poczekaj na połączenie z grą.');
            run={initial,expected:initial.items,completed:0,cancelled:false,inFlight:false};active=run;onBusy(true);
            for(const step of steps) {
                onStatus(`Sortowanie: ${run.completed}/${steps.length} ruchów.`);
                await move(step,run);run.completed++;
                if(run.completed<steps.length)await sleep(300);
            }
            onStatus(`Zakładka posortowana. Ruchów: ${run.completed}.`);
        } catch(error) {
            if(!disposed)onStatus(`${run?`Wykonano ${run.completed} ruchów. `:''}${error.message}${run?.inFlight?' Wysłane przeniesienie może jeszcze zostać wykonane.':''}`);
        } finally {if(run && active===run){active=null;onBusy(false);}}
    }
    return {inspect,sort,stop(){if(active)active.cancelled=true;},destroy(){disposed=true;if(active)active.cancelled=true;},get busy(){return !!active;}};
}

const w=unsafeWindow, doc=w.document, KEY='clan-depo:global:v1', INSTANCE='__gogatkiClanDepo';
if(w.top!==w.self || w[INSTANCE] || doc.getElementById('gogatki-clan-depo'))return;
let saved;try{saved=GM_getValue(KEY,{})}catch{}
const state={right:20,top:200,collapsed:true,sortBy:'name'};
for(const name of ['right','top'])if(Number.isFinite(saved?.[name]))state[name]=saved[name];
if(typeof saved?.collapsed==='boolean')state.collapsed=saved.collapsed;
if(['name','type','level','rarity'].includes(saved?.sortBy))state.sortBy=saved.sortBy;
const host=doc.createElement('div');host.id='gogatki-clan-depo';host.style.cssText='position:fixed;z-index:2147483000';
const root=unsafeWindow.GogatkiWindows.createSurface(host);
root.innerHTML=`<style>
 :host{all:initial;font:12px/1.4 Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box;font-family:Arial,sans-serif;text-shadow:none}[hidden]{display:none!important}
 .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
 header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 8px;color:#12c9bd;font-size:12px}
 .gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}svg{display:block;width:18px;height:18px;pointer-events:none}
 :focus-visible{outline:2px solid #12c9bd;outline-offset:-2px}main{padding:8px}p{margin:0 0 7px;font-size:11px;color:#b1c0cb;overflow-wrap:anywhere}label{display:flex;align-items:center;justify-content:space-between;gap:7px;margin:8px 0}
 button,select{font:inherit;color:#c7d0d9;background:#38566c;border:1px solid #6d879a;border-radius:3px;padding:4px;cursor:pointer}select{max-width:160px;background:#252b31}.actions{display:flex;gap:5px;margin:8px 0}.actions button{flex:1}button:disabled,select:disabled{opacity:.5;cursor:default}.operation{margin-top:7px}.notice{color:#ffdc75}
 .collapsed{width:28px;height:28px}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
 </style><section class="panel"><header><strong>Depo klanowe+</strong><button class="gear" type="button" title="Rozwiń lub zwiń do docku" aria-label="Depo klanowe+ — rozwiń lub zwiń"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v3M3 9h18v11H3V9Zm0 4h6m6 0h6M9 10h6v6H9z"/></svg></button></header>
 <main><p>Sortowanie przedmiotów w otwartej zakładce depozytu klanowego.</p><label>Sortuj według<select class="sort-by" aria-label="Sposób sortowania"><option value="name">Nazwy</option><option value="type">Rodzaju</option><option value="level">Poziomu</option><option value="rarity">Rzadkości</option></select></label>
 <p class="depot-info notice"></p><div class="actions"><button class="sort-tab" type="button" disabled>Sortuj zakładkę</button><button class="stop" type="button" hidden>Zatrzymaj</button></div><p class="operation" role="status" aria-live="polite">Gotowy.</p></main></section>`;
const panel=root.querySelector('.panel'), gear=root.querySelector('.gear'), select=root.querySelector('.sort-by'), sortButton=root.querySelector('.sort-tab'), stopButton=root.querySelector('.stop'), info=root.querySelector('.depot-info'), status=root.querySelector('.operation');
select.value=state.sortBy;
let disposed=false,drag=null;
function save(){try{GM_setValue(KEY,{...state})}catch{status.textContent='Nie udało się zapisać ustawień.'}}
function place(){
 if(w.__gogatkiTileDock?.isDocked(host))return;
 state.right=Math.max(0,Math.min(state.right,Math.max(0,w.innerWidth-host.offsetWidth)));
 state.top=Math.max(0,Math.min(state.top,Math.max(0,w.innerHeight-host.offsetHeight)));
 host.style.right=state.right+'px';host.style.top=state.top+'px';
}
function render(){panel.classList.toggle('collapsed',state.collapsed);gear.setAttribute('aria-expanded',String(!state.collapsed));place()}
const sorter=createClanDepotSorter({page:w,onStatus:message=>{status.textContent=message},onBusy:busy=>{select.disabled=busy;stopButton.hidden=!busy;sortButton.disabled=busy;if(!busy)refresh()}});
function refresh(){
 if(disposed || sorter.busy)return;
 try{
  const {visible,range,items}=sorter.inspect();
  const free=(range.xEnd-range.xStart)*(range.yEnd-range.yStart)-items.length;
  info.textContent=`Zakładka ${Number(visible)+1} · przedmiotów: ${items.length} · wolnych pól: ${free}.`;
  info.classList.remove('notice');sortButton.disabled=!items.length;
 }catch(error){info.textContent=error.message;info.classList.add('notice');sortButton.disabled=true}
}
function toggle(){state.collapsed=!state.collapsed;render();if(!state.collapsed)refresh();save()}
gear.addEventListener('click',toggle);gear.addEventListener('contextmenu',event=>{event.preventDefault();toggle()});
select.addEventListener('change',()=>{state.sortBy=select.value;save()});
sortButton.addEventListener('click',()=>sorter.sort(state.sortBy));stopButton.addEventListener('click',()=>sorter.stop());
const header=root.querySelector('header');
header.addEventListener('pointerdown',event=>{
 if(event.button!==0 || event.target.closest('button,[role=button]') || state.collapsed)return;
 drag={x:event.clientX,y:event.clientY,right:state.right,top:state.top};header.setPointerCapture(event.pointerId);
});
header.addEventListener('pointermove',event=>{if(!drag)return;state.right=drag.right+drag.x-event.clientX;state.top=drag.top+event.clientY-drag.y;place()});
function endDrag(){if(drag){drag=null;save()}}
for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,endDrag);
function destroy(event){if(disposed || event?.persisted)return;disposed=true;sorter.destroy();w.clearInterval(timer);w.removeEventListener('resize',render);w.removeEventListener('pagehide',destroy);host.remove();if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE]}
w[INSTANCE]={destroy};doc.body.append(host);render();refresh();
const timer=w.setInterval(()=>{if(!state.collapsed)refresh()},750);
w.addEventListener('resize',render);w.addEventListener('pagehide',destroy);

}});
