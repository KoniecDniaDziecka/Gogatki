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
