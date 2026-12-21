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

// Koszty ulepszeń + Extended Item Tip 1.2.1
// Rozszerzenia dymków: Maddonz (Barlag), margonem-sources/maddonz.original.js.
// Wzory i rozpoznawanie dymków: Dark-Sad, Panel dodatków 6.1.5,
// Sebastian00P/PanelDodatkow/script.js (blob e589b5b7ccb42279d2e9ff386777d6bb2631b86c).
GogatkiRuntime.register({
    id: 'koszty-ulepszen',
    name: 'Koszty ulepszeń',
    description: 'Koszty ulepszeń i rozszerzone dymki przedmiotów (Extended Item Tip).',
    start() {
        'use strict';
        const window = unsafeWindow;
        const document = window.document;
        const INSTANCE = '__gogatkiUpgradeCosts';
        const STYLE_ID = 'gogatki-upgrade-costs-style';
        const SECTION_CLASS = 'gogatki-upgrade-costs';
        const TIP_SELECTOR = '.tip-wrapper';
        if (window.top !== window.self || window[INSTANCE]) return;
        const isNI = Boolean(window.Engine);
        const KEY = 'koszty-ulepszen:global:v1';
        const defaults = { costs:true, hiddenSignature:false, legendaryInfo:true, essenceValue:true,
            percentToHeal:true, healToPercent:true, itemIcons:false, extractionValue:true, collapsed:true, right:18, top:160 };
        let saved;
        try { saved = GM_getValue(KEY, null); } catch {}
        if (saved == null) {
            try { saved = JSON.parse(window.localStorage.getItem('maddonz-extracted:extended-item-tip:v1')); } catch {}
        }
        const settings = { ...defaults };
        for (const name of Object.keys(defaults)) {
            if (typeof saved?.[name] === typeof defaults[name] &&
                (typeof saved[name] !== 'number' || Number.isFinite(saved[name]))) settings[name] = saved[name];
        }
        const save = () => { try { GM_setValue(KEY, { ...settings }); } catch {} };
        let disposed = false;
        const hooks = [];


        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            .item-tip-section.${SECTION_CLASS}{box-sizing:border-box;color:#cac094;font:11px/18px Arial,sans-serif;text-align:left;text-shadow:none}
            .item-tip-section.${SECTION_CLASS} *{box-sizing:border-box;font:11px/18px Arial,sans-serif;text-shadow:none;-webkit-text-stroke:0;letter-spacing:normal;color:inherit}
            .${SECTION_CLASS} .guc-heading{margin:0;color:#cac094;font-weight:400}
            .${SECTION_CLASS} .guc-row{display:block;white-space:nowrap;color:#cac094;min-height:18px}
            .${SECTION_CLASS} .guc-step .guc-label{font-weight:700}
            .${SECTION_CLASS} .guc-value,.${SECTION_CLASS} .guc-essence-value{white-space:nowrap}
            .${SECTION_CLASS} .guc-points,.${SECTION_CLASS} .guc-essence{display:inline-block;width:14px;height:14px;max-width:none;vertical-align:-3px;margin:0 2px 0 3px;padding:0;border:0;object-fit:contain}
        `;
        (document.head || document.documentElement).appendChild(style);

        style.textContent += '.guc-item-data{display:none!important}';
        const costCSS = style.textContent;
        function updateExtendedStyle() {
            style.textContent = costCSS + (settings.hiddenSignature ?
                '.item-tip-section.s-6 .looter,#tip i.looter,#tip i.looter+br{display:none!important}' : '') +
                (settings.itemIcons ? '.tip-wrapper .item-type{opacity:0}#tip .item-head .head-icons{bottom:0!important}#tip .item-name{min-height:2.5lh}' +
                '.cl-icon.icon-21{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-19px -38px}' +
                '.cl-icon.icon-28{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-335px -119px}' +
                '.cl-icon.icon-29{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-401px -100px}' +
                '.cl-icon.icon-32{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-355px -119px}' : '');
        }
        const escape = value => String(value ?? '').replace(/[&<>"']/g,
            char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
        function readStats(item) {
            const raw = item?.d || item || {};
            const parsed = Object.fromEntries(String(raw.stat ?? item?.stat ?? '').split(';').filter(Boolean).map(pair => {
                const separator = pair.indexOf('=');
                return separator < 0 ? [pair, ''] : [pair.slice(0, separator), pair.slice(separator + 1)];
            }));
            return { ...(item?._cachedStats || {}), ...(raw._cachedStats || {}), ...parsed };
        }
        const QUALITY = { common:1, unique:10, heroic:100, upgraded:150, legendary:1000 };
        function itemModel(item) {
            const stats = readStats(item), level = Number(stats.lvl), cl = Number(item?.cl ?? item?.d?.cl);
            const rarity = stats.rarity || 'common', upgrade = Number(stats.enhancement_upgrade_lvl ?? 0);
            if (!((cl >= 1 && cl <= 14) || cl === 29) || !Number.isInteger(cl) || !Number.isSafeInteger(level) || level <= 0 || level > 10000 ||
                !Object.hasOwn(QUALITY, rarity) || !Number.isInteger(upgrade) || upgrade < 0 || upgrade > 5) return null;
            const salvageItems = Number(item?.salvageItems ?? item?.d?.salvageItems);
            const essences = Number.isFinite(salvageItems) && salvageItems > 0 ? salvageItems * 3 : 0;
            return { level, rarity, upgrade, extractable: true, essences };
        }
        function attachModel(item, html) {
            if (!isNI || !item || typeof item !== 'object' || typeof html !== 'string') return html;
            // Bind the cost model to the exact parsed tooltip, including comparison tips.
            // Only validated cost fields are stored; native HTML remains untouched.
            html = html.replace(/<span class="guc-item-data"[^>]*><\/span>/g, '');
            return html + '<span class="guc-item-data" hidden aria-hidden="true" data-guc="' + escape(JSON.stringify(itemModel(item))) + '"></span>';
        }
        function transformTip(item, html) {
            if (!item || typeof html !== 'string') return html;
            const stats = readStats(item);
            if (settings.legendaryInfo && stats.rarity === 'legendary' && stats.loot) {
                const [nick, , count, timestamp, monster] = String(stats.loot).split(',');
                const group = Number(count) === 2 ? ' wraz z ziomeczkiem' :
                    Number(count) > 2 ? ' w ' + Number(count) + '-osobowej drużynie' : '';
                const time = window.ut_fulltime?.(Number(timestamp)) || new Date(Number(timestamp) * 1000).toLocaleString('pl-PL');
                const text = 'W dniu ' + time + ' został(a) pokonany(a) ' + monster + ' przez ' + nick + group;
                html = html.replace(/(<i[^>]*\blooter[^>]*>)([\s\S]*?)(<\/i>)/,
                    (_, open, old, close) => open + escape(text) + close);
            }
            const cl = Number(item.cl);
            if (settings.essenceValue && ((cl > 0 && cl < 15) || cl === 29) && Number(stats.lvl) >= 20 &&
                !('cursed' in stats) && !('artisan_worthless' in stats) && item.salvageItems != null) {
                html = html.replace(/(<div[^>]*class="[^"]*\bitem-name\b[^"]*"[^>]*>.*?)(<\/div>)/,
                    (_, name, end) => name + ' [' + escape(item.salvageItems) + '] ' + end);
            }
            const hero = isNI ? window.Engine?.hero?.d : window.hero;
            const hp = Number(hero?.maxhp ?? hero?.warrior_stats?.maxhp);
            if (hp > 0 && settings.percentToHeal && Number(stats.perheal) > 0) {
                html = html.replace(/Leczy <span class="damage">(\d+%)<\/span> życia/g,
                    `Leczy <span class="damage">$1 (${Math.floor(Number(stats.perheal) / 100 * hp)})</span> życia`);
            }
            if (hp > 0 && settings.healToPercent && Number(stats.leczy) > 0) {
                html = html.replace(/Leczy <span class="damage">(.+?)<\/span> punktów życia/g,
                    `Leczy <span class="damage">$1 (${(Number(stats.leczy) / hp * 100).toFixed(0)}%)</span> życia`);
            }
            if (settings.itemIcons) {
                const flags = ['artisan_worthless','permbound','soulbound','binds','noauction','nodepo','nodepoclan'].filter(key => key in stats);
                const icons = (Number.isInteger(cl) ? [String(cl)] : []).concat(flags)
                    .map(key => '<div class="cl-icon icon-' + key + '"></div>').join('');
                html = html.replace('<div class="head-icons">', '$&' + icons);
            }
            return html;
        }
        function installParser() {
            if (disposed) return;
            const owner = isNI ? window.MargoTipsParser : window;
            const name = isNI ? 'getTip' : 'itemTip';
            if (!owner || typeof owner[name] !== 'function' || hooks.some(hook => hook.owner === owner && hook.name === name)) return;
            const original = owner[name];
            function wrapped(...args) {
                const result = Reflect.apply(original, this, args);
                if (disposed) return result;
                try { return attachModel(args[0], transformTip(args[0], result)); }
                catch (error) { console.error('[Koszty ulepszeń]', error); return result; }
            }
            try { owner[name] = wrapped; } catch { return; }
            if (owner[name] === wrapped) hooks.push({owner, name, original, wrapped});
        }

        const host = document.createElement('div');
        host.id = 'gogatki-item-tips';
        host.style.cssText = 'all:initial;display:block;position:fixed;z-index:2147483000;';
        const root = unsafeWindow.GogatkiWindows.createSurface(host);
        const fields = [
            ['costs', 'Koszty kolejnych ulepszeń (NI)'],
            ['extractionValue', 'Punkty po ekstrakcji ulepszeń (NI)'],
            ['hiddenSignature', 'Usuń podpis z legendy'],
            ['legendaryInfo', 'Godzina i grupa zdobycia legendy'],
            ['essenceValue', 'Wartość esencji z rozbicia'],
            ['percentToHeal', 'Leczenie procentowe jako punkty życia'],
            ['healToPercent', 'Punkty leczenia jako procent życia'],
            ['itemIcons', 'Ikony przedmiotów']
        ];
        root.innerHTML = `<style>
            :host{all:initial;color-scheme:dark}*{box-sizing:border-box;text-shadow:none}[hidden]{display:none!important}
            .panel{width:242px;max-width:100vw;font:12px/1.4 Arial,sans-serif;color:#c7d0d9;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
            header{height:28px;display:flex;align-items:center;justify-content:space-between;background:#252b31;cursor:move;touch-action:none;user-select:none}
            strong{padding-left:8px;color:#12c9bd}.gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}.gear svg{display:block;pointer-events:none}
            main{padding:8px;max-height:calc(100vh - 32px);overflow:auto}.options{display:grid;gap:8px;margin-top:8px}label{display:flex;align-items:center;gap:7px;cursor:pointer}
            input[type=checkbox]{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;margin:0;padding:0;background:#171b20;border:1px solid #668298;border-radius:2px}
            input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}
            :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}small{font-size:11px;line-height:1.4;color:#b1c0cb}
            .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
        </style><section class="panel" aria-label="Koszty ulepszeń i Extended Item Tip"><header><strong>Koszty ulepszeń</strong><button type="button" class="gear" aria-label="Opcje dymków przedmiotów" title="LPM: rozwiń lub zwiń do docku · PPM: zwiń"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 2.4 4.8 5.3.8-3.9 3.8.9 5.3L9 17.2l-4.7 2.5.9-5.3-3.9-3.8 5.3-.8L9 5Z"/><circle cx="18" cy="5" r="4"/><path d="m17 4 1-1v4m-1 0h2"/></svg></button></header><main><small>Koszty ulepszenia i wartość po ekstrakcji${isNI ? '' : ' (koszty dostępne na NI)'}</small><div class="options">${fields.map(([key,label]) => `<label><input type="checkbox" data-key="${key}">${label}</label>`).join('')}</div></main></section>`;
        document.body.append(host);
        function placePanel() {
            if (window.__gogatkiTileDock?.isDocked(host)) return;
            const box = host.getBoundingClientRect();
            settings.right = Math.max(0, Math.min(settings.right, window.innerWidth - box.width));
            settings.top = Math.max(0, Math.min(settings.top, window.innerHeight - box.height));
            host.style.right = settings.right + 'px'; host.style.top = settings.top + 'px';
        }
        function renderPanel() {
            const size = unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'))?.querySelector('.launcher')?.getBoundingClientRect().height || 28;
            host.style.setProperty('--tile', size + 'px');
            root.querySelector('.panel').classList.toggle('collapsed', settings.collapsed);
            root.querySelector('.gear').setAttribute('aria-expanded', String(!settings.collapsed));
            placePanel();
        }
        for (const input of root.querySelectorAll('input')) {
            const name = input.dataset.key; input.checked = settings[name];
            if (['costs','extractionValue'].includes(name) && !isNI) input.disabled = true;
            input.addEventListener('change', () => {
                settings[name] = input.checked; save(); updateExtendedStyle();
                document.querySelectorAll(TIP_SELECTOR).forEach(updateTip);
            });
        }
        const gear = root.querySelector('.gear'), header = root.querySelector('header');
        let drag, moved = false;
        gear.addEventListener('click', () => {
            if (moved) return;
            settings.collapsed = !settings.collapsed;
            renderPanel(); save();
        });
        gear.addEventListener('contextmenu', event => {event.preventDefault();settings.collapsed = !settings.collapsed;renderPanel();save();});
        header.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            moved = false; drag = {x:event.clientX,y:event.clientY,right:settings.right,top:settings.top};
            if (!gear.contains(event.target)) header.setPointerCapture(event.pointerId);
        });
        header.addEventListener('pointermove', event => {
            if (!drag) return;
            const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
            if (!moved && Math.hypot(dx,dy) < 4) return;
            moved = true; header.setPointerCapture(event.pointerId);
            settings.right = drag.right - dx; settings.top = drag.top + dy; placePanel();
        });
        function endDrag() {if (drag) {drag = null;save();}}
        for (const event of ['pointerup','pointercancel','lostpointercapture']) header.addEventListener(event, endDrag);
        function resizePanel() {renderPanel();save();}
        window.addEventListener('resize', resizePanel);
        renderPanel(); updateExtendedStyle(); save();

        // Point factors and extraction values match the Ulepszarka item tooltip
        // in margolab-lokalne.user.js, bundle item-enhancer a8598538f9a17b1f.
        // The adapter uses item metadata; it never requests or performs an upgrade.
        function calcCosts(model) {
            const base = (model.level + 180) * QUALITY[model.rarity];
            const cumulative = [1, 2.1, 3.4, 5, 7].map(multiplier => Math.round(base * multiplier));
            const points = cumulative.map((value, index) => value - (cumulative[index - 1] || 0));
            const spent = cumulative[model.upgrade - 1] || 0;
            const essences = Number.isFinite(model.essences) && model.essences > 0 ? model.essences : 0;
            return { points, spent, extraction: Math.floor(spent * 0.75), essences,
                extractionEssences: model.upgrade === 5 ? Math.floor(essences * 0.75) : 0 };
        }
        const format = value => value.toLocaleString('pl-PL').replace(/\s/g, ' ');
        // Same native point graphics and rarity mapping as Margolab's item tooltip.
        const POINT_ICONS = { common:'comm', unique:'uniq', heroic:'hero', upgraded:'uniq', legendary:'lege' };
        const ESSENCE_ICONS = { common:'ese_zwycz', unique:'ese_unikat', heroic:'ese_hero', upgraded:'ese_ulep', legendary:'pyl-sakryfikacji' };
        function makeSection(model, costs) {
            if (!(settings.costs && model.upgrade < 5) && !(settings.extractionValue && model.extractable && costs.extraction > 0)) return null;
            const section = document.createElement('div');
            section.className = 'item-tip-section ' + SECTION_CLASS;
            section.dataset.level = String(model.level); section.dataset.upgrade = String(model.upgrade); section.dataset.rarity = model.rarity;
            section.dataset.model = JSON.stringify([model, settings.costs, settings.extractionValue]);
            const lineStyle = 'display:block;font-size:11px;line-height:18px;color:rgb(202,192,148);white-space:nowrap';
            const heading = document.createElement('span'); heading.className = 'guc-heading'; heading.style.cssText = lineStyle;
            heading.textContent = 'Koszt ulepszeń:'; if (settings.costs && model.upgrade < 5) section.append(heading);
            function image(file, title, className) {
                const img = document.createElement('img');
                const imageRoot = typeof window.CFG?.a_ipath === 'string' && window.CFG.a_ipath.trim() ? window.CFG.a_ipath.trim() : 'https://micc.garmory-cdn.cloud/obrazki/itemy/';
                img.src = imageRoot.replace(/\/?$/, '/') + file;
                img.className = className; img.alt = ''; img.title = title;
                img.style.cssText = 'width:14px;height:14px;vertical-align:-3px;margin:0 2px 0 3px';
                img.width = img.height = 14; img.draggable = false; img.setAttribute('aria-hidden','true');
                return img;
            }
            function row(label, value, essences = 0) {
                const element = document.createElement('span'); element.className = 'guc-row'; element.style.cssText = lineStyle;
                if (/^\+\d/.test(label)) element.classList.add('guc-step');
                const name = document.createElement('span'); name.className = 'guc-label'; name.textContent = label;
                const number = document.createElement('span'); number.className = 'guc-value'; number.textContent = format(value);
                const point = image(`upg/${POINT_ICONS[model.rarity]}_enh_ball.gif`, 'punkty ulepszania', 'guc-points');
                element.append(name, point, number);
                if (essences > 0) {
                    const amount = document.createElement('span'); amount.className = 'guc-essence-value'; amount.textContent = format(essences);
                    element.append(image(`neu/${ESSENCE_ICONS[model.rarity]}.gif`, 'esencje', 'guc-essence'), amount);
                }
                section.append(element);
            }
            if (settings.costs && model.upgrade < 5) {
                for (let index = model.upgrade; index < 5; index++) {
                    const cumulative = costs.points.slice(0, index + 1).reduce((sum, value) => sum + value, 0);
                    row(`+${index + 1}`, cumulative, index === 4 ? costs.essences : 0);
                }
            }
            if (settings.extractionValue && model.extractable && costs.extraction > 0) {
                row('Po ekstrakcji:', costs.extraction, costs.extractionEssences);
            }
            return section;
        }
        function fallbackModel(wrapper, content) {
            const level = Number(content.querySelector('.tip-item-stat-lvl.level-required')?.textContent.match(/poziom:\s*(\d+)/i)?.[1]);
            if (!Number.isSafeInteger(level) || level <= 0 || level > 10000) return null;
            const rarityNode = content.querySelector('.tip-item-stat-rarity.item-rarity');
            const types = { 't-leg':'legendary', 't-uni':'unique', 't-her':'heroic', 't-upg':'upgraded', 't-nor':'common' };
            const rarity = types[wrapper.getAttribute('data-item-type')] || Object.keys(QUALITY).find(key => rarityNode?.classList.contains(key)) ||
                (/legendarny/i.test(rarityNode?.textContent || '') ? 'legendary' : null);
            if (!rarity) return null;
            const name = content.querySelector('.item-name')?.textContent || '';
            const upgrade = Number(/(?:^|\s)\+([0-5])(?:\b|$)/.exec(name)?.[1] || 0);
            return { level, rarity, upgrade, extractable: true, essences: 0 };
        }
        function updateTip(wrapper) {
            const content = wrapper.querySelector('.content'); if (!content) return;
            const existing = content.querySelector(':scope > .' + SECTION_CLASS);
            if (content.querySelector('.ml-enhance-costs')) { existing?.remove(); return; }
            if (!isNI || wrapper.getAttribute('data-type') !== 't_item' || (!settings.costs && !settings.extractionValue)) { existing?.remove(); return; }
            const marker = content.querySelector('.guc-item-data'); let model;
            if (marker) {
                try {
                    const value = JSON.parse(marker.getAttribute('data-guc'));
                    if (value && Number.isSafeInteger(value.level) && value.level > 0 && value.level <= 10000 && Object.hasOwn(QUALITY, value.rarity) &&
                        Number.isInteger(value.upgrade) && value.upgrade >= 0 && value.upgrade <= 5 && typeof value.extractable === 'boolean') model = value;
                } catch {}
            } else model = fallbackModel(wrapper, content);
            if (!model) { existing?.remove(); return; }
            const signature = JSON.stringify([model, settings.costs, settings.extractionValue]);
            const costs = calcCosts(model), section = existing?.dataset.model === signature ? existing : makeSection(model, costs);
            if (!section) { existing?.remove(); return; }
            if (section === existing) return;
            if (existing) existing.replaceWith(section);
            else {
                const before = [...content.querySelectorAll(':scope > .item-tip-section')].find(part =>
                    part.querySelector('.tip-item-stat-permbound, .tip-item-stat-soulbound, .tip-item-stat-lvl.level-required') ||
                    /Wymagana profesja|Wymagany poziom|Związany z właścicielem/i.test(part.textContent));
                content.insertBefore(section, before || null);
            }
        }

        const observer = new window.MutationObserver(mutations => {
            const wrappers = new Set();
            for (const mutation of mutations) {
                const target = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
                if (target?.closest('.' + SECTION_CLASS)) continue;
                const wrapper = target?.closest(TIP_SELECTOR);
                if (wrapper) wrappers.add(wrapper);
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    if (node.matches(TIP_SELECTOR)) wrappers.add(node);
                    node.querySelectorAll(TIP_SELECTOR).forEach(tip => wrappers.add(tip));
                }
            }
            wrappers.forEach(wrapper => { if (wrapper.isConnected) updateTip(wrapper); });
        });
        function destroy(event) {
            if (event?.persisted) return;
            disposed = true;
            observer.disconnect();
            window.clearInterval(parserTimer);
            for (const { owner, name, original, wrapped } of hooks) {
                if (owner[name] === wrapped) owner[name] = original;
            }
            window.removeEventListener('resize', resizePanel);
            host.remove();
            document.querySelectorAll('.' + SECTION_CLASS + ',.guc-item-data').forEach(section => section.remove());
            style.remove();
            window.removeEventListener('pagehide', destroy);
            if (window[INSTANCE]?.destroy === destroy) delete window[INSTANCE];
        }
        window[INSTANCE] = { destroy };
        installParser();
        const parserTimer = window.setInterval(installParser, 500);
        document.querySelectorAll(TIP_SELECTOR).forEach(updateTip);
        observer.observe(document.body, {
            childList: true, subtree: true, characterData: true, attributes: true,
            attributeFilter: ['data-type', 'data-item-type', 'data-guc', 'class', 'style']
        });
        window.addEventListener('pagehide', destroy);
    }
});
