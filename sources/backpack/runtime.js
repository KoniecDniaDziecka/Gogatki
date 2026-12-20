// Backpack adapter. The Margolab backpack engine is embedded unchanged by the builder.
const w = unsafeWindow, doc = w.document, INSTANCE = '__gogatkiBackpack';
if (w.top !== w.self || w[INSTANCE]) return;
const KEY = 'backpack:global:v1', ENGINE_KEY = 'backpack:engine:v1';
let saved, engineSaved;
try { saved = GM_getValue(KEY, {}); engineSaved = GM_getValue(ENGINE_KEY, {}); } catch {}
const state = {right:20,top:200,collapsed:true};
for (const key of ['right','top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
if (typeof saved?.collapsed === 'boolean') state.collapsed = saved.collapsed;
if (!engineSaved || typeof engineSaved !== 'object' || Array.isArray(engineSaved)) engineSaved = {};
let disposed = false, entry = null, nativePanel = null, timer = null, launched = false;
const timers = new Set(), intervals = new Set(), frames = new Set(), observers = new Set(), styles = new Set(), listeners = [], hooks = [], apiHooks = [];
const privateGlobals = Object.create(null),ownedNodes=new Set(),nativeFrames=new Map();
const nativeUiId=id=>typeof id==='string'&&/^(?:ml[-_]|margolab(?:[-_]|$))/i.test(id);
function moduleOwns(node){for(let current=node;current&&current!==doc.body;current=current.parentElement)if(ownedNodes.has(current))return true;return false}
function foreignUi(node){
 const frame=node?.closest?.('.ml-window,[id^="ml-"],[id^="ml_"],[id^="margolab-"],[id^="margolab_"],#margolab');
 return !!frame&&!moduleOwns(frame);
}
function scopedQuery(selector,all=false){
 const nodes=doc.querySelectorAll(selector),allowed=[...nodes].filter(node=>!foreignUi(node));
 if(!all)return allowed[0]||null;
 if(allowed.length===nodes.length)return nodes;
 Object.defineProperty(allowed,'item',{value:index=>allowed[index]||null});return allowed;
}
function save() { try { GM_setValue(KEY, {...state}); } catch {} }
function engineGet(key, fallback) { return Object.hasOwn(engineSaved,key) ? engineSaved[key] : fallback; }
function engineSet(key, value) { engineSaved[key] = value; try { GM_setValue(ENGINE_KEY, {...engineSaved}); } catch {} }
const storage = {
  getItem:key=>{const value=engineGet('local:'+key,null);return value===null?null:String(value)},
  setItem:(key,value)=>engineSet('local:'+key,String(value)),
  removeItem:key=>{delete engineSaved['local:'+key];try{GM_setValue(ENGINE_KEY,{...engineSaved})}catch{}},
  clear:()=>{for(const key of Object.keys(engineSaved))if(key.startsWith('local:'))delete engineSaved[key];try{GM_setValue(ENGINE_KEY,{...engineSaved})}catch{}},
  key:index=>Object.keys(engineSaved).filter(k=>k.startsWith('local:'))[index]?.slice(6)??null,
  get length(){return Object.keys(engineSaved).filter(k=>k.startsWith('local:')).length}
};
function runEngine(action) {
 if(disposed)return;
 const targets=[[w,['mAlert']],[w.Engine?.interface,['showPopupMenu']],[w.Engine?.heroEquipment,['alertWindow']],[w.Engine?.communication,['parseJSON']]];
 const before=targets.flatMap(([owner,keys])=>owner?keys.map(key=>({owner,key,original:owner[key]})):[]);
 try{return action()}finally{for(const hook of before)if(hook.owner[hook.key]!==hook.original)hooks.push({...hook,wrapper:hook.owner[hook.key]})}
}
function engineRequest(...args){
 if(disposed)return;
 if(typeof w._g!=='function')throw Error('Gra nie udostępniła jeszcze obsługi przedmiotów.');
 const wrapped=args.map(arg=>typeof arg==='function'?function(...data){if(!disposed)return runEngine(()=>arg.apply(this,data))}:arg);
 return Reflect.apply(w._g,w,wrapped);
}
function callback(fn,args=[]) { return ()=>{if(!disposed)runEngine(()=>fn.apply(windowView,args))}; }
const engineTimeout=(fn,ms,...args)=>{let id;id=w.setTimeout(()=>{timers.delete(id);callback(fn,args)()},ms);timers.add(id);return id};
const engineInterval=(fn,ms,...args)=>{const id=w.setInterval(callback(fn,args),ms);intervals.add(id);return id};
const engineFrame=fn=>{let id;id=w.requestAnimationFrame(time=>{frames.delete(id);callback(fn,[time])()});frames.add(id);return id};
function editing(event){return event.composedPath().some(node=>node instanceof w.Element&&(node.matches('input,textarea,select')||node.isContentEditable))}
const listenerCapture=value=>typeof value==='boolean'?value:!!value?.capture;
function engineListen(target,type,original,options) {
 if(listeners.some(item=>item.active&&item.target===target&&item.type===type&&item.original===original&&listenerCapture(item.options)===listenerCapture(options)))return;
 const fn=function(event){
  if(disposed||(/^(keydown|keyup|keypress)$/.test(type)&&editing(event)))return;
  const path=event.composedPath();
  const view=path.includes(host)&&path[0]!==event.target?new Proxy(event,{get(t,key){if(key==='target')return path[0];const value=Reflect.get(t,key,t);return typeof value==='function'?value.bind(t):value}}):event;
  const receiver=this===w?windowView:this===doc?documentView:this;
  return runEngine(()=>typeof original==='function'?original.call(receiver,view):original.handleEvent(view));
 };
 target.addEventListener(type,fn,options);listeners.push({target,type,fn,original,options,active:true});
}
function engineUnlisten(target,type,original,options){
 const found=listeners.find(item=>item.active&&item.target===target&&item.type===type&&item.original===original&&listenerCapture(item.options)===listenerCapture(options));
 if(found)found.active=false;
 target.removeEventListener(type,found?.fn||original,options);
}
class EngineObserver extends w.MutationObserver {
 constructor(fn){super((...args)=>{if(!disposed)runEngine(()=>fn(...args))});observers.add(this)}
 observe(target,options){return super.observe(target===documentView?doc:target,options)}
}
const engineAPI=new Proxy({}, {get(target,key){
 const owner=w.API, value=owner?.[key];
 if(key==='addCallbackToEvent'&&typeof value==='function')return (...args)=>{
  const wrapped=args.map(arg=>typeof arg==='function'?function(...data){if(!disposed)return runEngine(()=>arg.apply(this,data))}:arg);
  const result=value.apply(owner,wrapped);apiHooks.push({owner,args:wrapped});return result;
 };
 return typeof value==='function'?value.bind(owner):value;
}});
const documentView=new Proxy(doc,{get(target,key){
  if(key==='addEventListener')return (...args)=>engineListen(target,...args);
  if(key==='removeEventListener')return (...args)=>engineUnlisten(target,...args);
  if(key==='createElement')return (...args)=>{const node=target.createElement(...args);ownedNodes.add(node);if(node.tagName==='STYLE')styles.add(node);return node};
  if(key==='getElementById')return id=>{
   if(!nativeUiId(id))return target.getElementById(id);
   return ownedFrame(id,true)||[...target.querySelectorAll('#'+w.CSS.escape(id))].find(moduleOwns)||null;
  };
  if(key==='querySelector')return selector=>scopedQuery(selector);
  if(key==='querySelectorAll')return selector=>scopedQuery(selector,true);
  if(key==='defaultView')return windowView;
  const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
}});
// Only this module sees these widget definitions; its launcher belongs to Gogatki.
const widgetDefinitions=new Map(),widgetViews=new WeakMap();
function widgetView(owner){
 if(!owner)return owner;if(widgetViews.has(owner))return widgetViews.get(owner);
 const sets=new WeakMap();
 const view=new Proxy(owner,{get(target,key){
  if(key==='getDefaultWidgetSet')return (...args)=>{
   const set=target.getDefaultWidgetSet(...args);if(!set||typeof set!=='object')return set;if(sets.has(set))return sets.get(set);
   const proxy=new Proxy(set,{get(t,k,r){return widgetDefinitions.has(k)?widgetDefinitions.get(k):Reflect.get(t,k,r)},set(t,k,v){widgetDefinitions.set(k,v);return true},defineProperty(t,k,d){if('value'in d)widgetDefinitions.set(k,d.value);return true}});sets.set(set,proxy);return proxy;
  };
  if(key==='createOneWidget')return (...args)=>{const name=typeof args[0]==='string'?args[0]:args[0]?.keyName;if(widgetDefinitions.has(name)||/margolab|backpack|^ml[_-]/i.test(String(name)))return null;return target.createOneWidget(...args)};
  const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
 }});widgetViews.set(owner,view);return view;
}
const engineView=new Proxy({}, {get(target,key){
 const owner=w.Engine;if(key==='widgetManager')return widgetView(owner?.widgetManager);
 const value=owner?.[key];return typeof value==='function'?value.bind(owner):value;
},set(target,key,value){if(w.Engine)w.Engine[key]=value;return true}});
const windowView=new Proxy(w,{get(target,key){
  if(['window','self','top','parent','frames','globalThis'].includes(key))return windowView;
  if(Object.hasOwn(privateGlobals,key))return privateGlobals[key];
  if(key==='document')return documentView;
  if(key==='localStorage')return storage;
  if(key==='API')return engineAPI;
  if(key==='_g')return engineRequest;
  if(key==='Engine')return engineView;
  if(key==='getEngine')return ()=>engineView;
  if(key==='MutationObserver')return EngineObserver;
  if(key==='setTimeout')return engineTimeout;
  if(key==='setInterval')return engineInterval;
  if(key==='requestAnimationFrame')return engineFrame;
  if(key==='clearTimeout')return id=>{timers.delete(id);w.clearTimeout(id)};
  if(key==='clearInterval')return id=>{intervals.delete(id);w.clearInterval(id)};
  if(key==='cancelAnimationFrame')return id=>{frames.delete(id);w.cancelAnimationFrame(id)};
  if(key==='addEventListener')return (...args)=>engineListen(target,...args);
  if(key==='removeEventListener')return (...args)=>engineUnlisten(target,...args);
  if(['getComputedStyle','fetch','matchMedia','mAlert','message','_t'].includes(key))return target[key]?.bind(target);
  if(typeof key==='string'&&key.startsWith('__ml'))return undefined;
  return Reflect.get(target,key,target);
},set(target,key,value){privateGlobals[key]=value;return true}});

const host=doc.createElement('div');host.id='gogatki-backpack';host.style.cssText='position:fixed;z-index:2147483000';
// Native dropdowns are portalled to the game document, outside the Shadow DOM.
const menuStyle=doc.createElement('style');
menuStyle.textContent=`[data-gogatki-backpack-menu]{font:12px/1.35 Arial,sans-serif;color:#c7d0d9}[data-gogatki-backpack-menu] .menu-wrapper{background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden;box-shadow:0 2px 8px #0008}[data-gogatki-backpack-menu] .option{padding:5px 8px;cursor:pointer}[data-gogatki-backpack-menu] .option:hover,[data-gogatki-backpack-menu] .option.selected{background:#38566c;color:#12c9bd}`;
doc.head.append(menuStyle);styles.add(menuStyle);
function prepareMenu(node){
 if(!ownedNodes.has(node)||!node.classList.contains('console-layer'))return;
 node.dataset.gogatkiBackpackMenu='true';node.style.zIndex='2147483001';
}
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
 :host{all:initial;font:12px/1.35 Arial,sans-serif;color:#c7d0d9;color-scheme:dark}*{box-sizing:border-box;font:inherit;text-shadow:none}[hidden]{display:none!important}
 .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
 header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 8px;color:#12c9bd;font-weight:bold}
 .gear{display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}.gear svg{display:block;width:18px;height:18px;pointer-events:none}
 :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}main{padding:8px;max-height:calc(100vh - 40px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.notice{margin:0;color:#ffdc75;font-size:11px}
 .checkbox-custom{display:flex;align-items:flex-start;gap:7px;margin:8px 0}.c-checkbox__label{flex:1;cursor:pointer}.checkbox-custom input{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;margin:1px 0 0;padding:0;background:#252b31;border:1px solid #668298;border-radius:3px}
 .checkbox-custom input:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}.fb-field{color:#12c9bd;font-weight:bold}.button{display:inline-flex;align-items:center;justify-content:center;padding:5px;background:#38566c;border:1px solid #6d879a;border-radius:3px;color:#c7d0d9;cursor:pointer}.button:hover{background:#43647b}.button.red{background:#633c40;border-color:#98606a}.button.disabled,.lf-fields-container.disabled{opacity:.5;pointer-events:none}
 .option-container{display:grid;grid-template-columns:64px minmax(0,1fr);align-items:center;gap:6px;margin:6px 0}.option-description{min-width:0;font-size:11px}.button-content,.menu-option{font-size:11px;overflow-wrap:anywhere}.menu{position:relative;min-width:0}.menu .button{width:100%;padding-right:18px}.dropdown-menu{position:absolute;right:7px;top:50%;transform:translateY(-50%)}.menu-arrow{width:6px;height:6px;border:solid #12c9bd;border-width:0 1px 1px 0;transform:rotate(45deg)}
 .info-icon:after{content:'i';display:inline-grid;place-items:center;width:12px;height:12px;border:1px solid #668298;border-radius:50%;font:9px Arial,sans-serif;color:#12c9bd}.configuration{margin-top:9px;border-top:1px solid #668298;padding-top:7px}.configuration summary{color:#12c9bd;cursor:pointer}.configuration .option-container{grid-template-columns:1fr;gap:4px}.ni-input input{width:100%;min-width:0;padding:5px;border:1px solid #668298;border-radius:3px;background:#252b31;color:#c7d0d9}.clear-cross{display:none}
 .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
 </style><section class="panel"><header><strong>Backpack</strong><button class="gear" type="button" title="LPM: rozwiń lub zwiń · PPM: zwiń" aria-label="Opcje Backpack"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5V4a3 3 0 0 1 6 0v1M5 11a7 7 0 0 1 14 0v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-9Z"/><path d="M5 11h14M10 11v2h4v-2"/><rect x="8" y="16" width="8" height="4" rx="1"/></svg></button></header>
 <main><p class="notice" role="status">Uruchamianie…</p><div class="native-settings"></div><details class="configuration" hidden><summary>Opcje</summary><div class="native-configuration"></div></details></main></section>`;
const panel=root.querySelector('.panel'),gear=root.querySelector('.gear'),notice=root.querySelector('.notice');
function render(){
 panel.style.setProperty('--tile','28px');
 panel.classList.toggle('collapsed',state.collapsed);gear.setAttribute('aria-expanded',String(!state.collapsed));
 if(!w.__gogatkiTileDock?.isDocked(host)){
  state.right=Math.max(0,Math.min(state.right,Math.max(0,w.innerWidth-host.offsetWidth)));
  state.top=Math.max(0,Math.min(state.top,Math.max(0,w.innerHeight-host.offsetHeight)));
  host.style.right=state.right+'px';host.style.top=state.top+'px';
 }
}
gear.addEventListener('click',()=>{state.collapsed=!state.collapsed;render();save()});
gear.addEventListener('contextmenu',event=>{event.preventDefault();state.collapsed=true;render();save()});
root.querySelector('.configuration').addEventListener('toggle',()=>{render();save()});
const header=root.querySelector('header');let drag=null;
header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;drag={x:event.clientX,y:event.clientY,right:state.right,top:state.top};header.setPointerCapture(event.pointerId)});
header.addEventListener('pointermove',event=>{if(!drag)return;state.right=drag.right+drag.x-event.clientX;state.top=drag.top+event.clientY-drag.y;render()});
function endDrag(){if(drag){drag=null;save()}}
for(const name of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(name,endDrag);
function status(){
 notice.textContent=!w.Engine?'Backpack działa na NI.':!entry?'Oczekiwanie na gotowość gry…':'';
 notice.hidden=!notice.textContent;
}
function open(){state.collapsed=false;render();save()}
function ownedFrame(id,connectedOnly=false){let found=null;for(const node of ownedNodes)if(node.id===id&&(!connectedOnly||node.isConnected))found=node;return found}
function suppressManager(node){
 if(!moduleOwns(node)||/^ml-backpack-(panel|settings)$/.test(node.id))return false;
 const label=node.matches('.ml-window,.c-window')?node.querySelector('.header-label .text'):null;
 const title=label?.textContent?.trim()||label?.getAttribute('name')?.trim()||'';
 const manager=/^(?:ml[-_].*(?:addons?|manager|launcher)|margolab(?:[-_]|$))/i.test(node.id)||/^MargoLab(?:\s|$)/i.test(title);
 if(!manager)return false;
 ownedNodes.add(node);
 if(!nativeFrames.has(node)){
  const observer=new EngineObserver(()=>{if(node.style.display!=='none'||node.isConnected){node.style.display='none';node.remove()}});
  observer.observe(node,{attributes:true,attributeFilter:['style']});nativeFrames.set(node,observer);
 }
 node.style.display='none';node.remove();return true;
}
function inspectUi(node,requested=true){
 if(!(node instanceof w.Element))return;
 prepareMenu(node);
 const selector='.ml-window,.c-window,[id^="ml-"],[id^="ml_"],[id^="margolab-"]';
 for(const frame of [node,...node.querySelectorAll(selector)]){
  if(!frame.isConnected||!moduleOwns(frame))continue;
  if(/^ml-backpack-(panel|settings)$/.test(frame.id))receiveFrame(frame,requested);
  else suppressManager(frame);
 }
}
function receiveFrame(frame,requested=false){
 if(disposed||!ownedNodes.has(frame))return;
 const configuration=frame.id==='ml-backpack-settings',content=frame.querySelector('.lf-content');
 if(content?.querySelector('input,.button')){
  if(configuration){
   const enabled=[...content.querySelectorAll('.checkbox-custom')].find(row=>row.querySelector('label')?.textContent.trim()==='Włączony');enabled?.remove();
  }
  content.style.padding='0';root.querySelector(configuration?'.native-configuration':'.native-settings').replaceChildren(content);
  for(const button of content.querySelectorAll('.button')){
   button.setAttribute('role','button');button.tabIndex=0;if(button.closest('.menu'))button.setAttribute('aria-haspopup','menu');
   button.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&!button.closest('.disabled')){event.preventDefault();event.stopPropagation();button.click()}});
  }
  if(configuration)root.querySelector('.configuration').hidden=false;
 }
 if(frame.style.display!=='none'){
  if(configuration)frame.querySelector('.close-button')?.click();
  else originalPanelClick?.call(entry);
 }
 if(!nativeFrames.has(frame)){
  const observer=new EngineObserver(()=>{if(frame.style.display!=='none')receiveFrame(frame,true)});
  observer.observe(frame,{attributes:true,attributeFilter:['style']});nativeFrames.set(frame,observer);
 }
 frame.remove();
 if(requested){if(configuration)root.querySelector('.configuration').open=true;open()}
}
let originalPanelClick=null;
function initialize(){
 if(disposed||entry||!w.Engine)return;
 const engine=w.Engine;
 if(engine.allInit===false||typeof engine.interface?.showPopupMenu!=='function'||typeof engine.heroEquipment?.getHItems!=='function'||typeof engine.heroEquipment?.getActiveBag!=='function'||typeof engine.items?.fetchLocationItems!=='function'||typeof engine.bags?.forEach!=='function')return;
 if(!launched){
  launched=true;
  runEngine(()=>launchReference(windowView,windowView,documentView,engineGet,engineSet,storage,EngineObserver,engineTimeout,engineInterval,engineFrame,engineAPI,engineView,()=>engineView,engineRequest));
 }
 const reference=privateGlobals.__mlAddonList?.entries?.backpack;if(!reference)return;
 entry=reference;originalPanelClick=entry.onClick;
 runEngine(()=>{if(!entry.toggle.get())entry.toggle.set(true);originalPanelClick.call(entry)});
 nativePanel=ownedFrame('ml-backpack-panel');
 if(!nativePanel?.querySelector('.lf-content .button'))throw Error('Nie udało się odczytać panelu Backpack.');
 runEngine(()=>nativePanel.querySelector('.settings-button')?.click());
 const configuration=ownedFrame('ml-backpack-settings');
 if(!configuration?.querySelector('.lf-content input'))throw Error('Nie udało się odczytać ustawień Backpack.');
 receiveFrame(configuration);receiveFrame(nativePanel);
 entry.onClick=open;
 for(const node of ownedNodes)if(node.isConnected)suppressManager(node);
 const observer=new EngineObserver(records=>{for(const record of records){
  const owner=record.target instanceof w.Element?record.target.closest('.ml-window,.c-window'):null;if(owner)suppressManager(owner);
  for(const node of record.addedNodes)inspectUi(node);
 }});
 observer.observe(doc.body,{childList:true,subtree:true});status();
}
function destroy(event){
 if(disposed||event?.persisted)return;
 try{if(entry?.toggle.get())runEngine(()=>entry.toggle.set(false))}catch{}
 disposed=true;w.clearInterval(timer);
 for(const id of timers)w.clearTimeout(id);for(const id of intervals)w.clearInterval(id);for(const id of frames)w.cancelAnimationFrame(id);
 for(const observer of observers)observer.disconnect();
 for(const {owner,args}of apiHooks)try{owner.removeCallbackToEvent?.(...args)}catch{}
 for(const {target,type,fn,options}of listeners)target.removeEventListener(type,fn,options);
 for(const hook of hooks.reverse())if(hook.owner[hook.key]===hook.wrapper)hook.owner[hook.key]=hook.original;
 for(const style of styles)style.remove();
 for(const node of ownedNodes)if(node.isConnected)node.remove();ownedNodes.clear();nativeFrames.clear();widgetDefinitions.clear();
 host.remove();w.removeEventListener('resize',render);w.removeEventListener('pagehide',destroy);
 if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE];
}
w[INSTANCE]={destroy};doc.body.append(host);render();save();
try{
 initialize();status();
 timer=w.setInterval(()=>{try{initialize();status()}catch(error){notice.hidden=false;notice.textContent=error.message}},1000);
}catch(error){notice.hidden=false;notice.textContent=error.message;console.warn('[Backpack]',error)}
w.addEventListener('resize',render);w.addEventListener('pagehide',destroy);
