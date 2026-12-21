// Booster+ adapter. The Margolab booster-plus engine is embedded unchanged by the builder.
const w = unsafeWindow, doc = w.document, INSTANCE = '__gogatkiBoosterPlus';
if (w.top !== w.self || w[INSTANCE]) return;
const KEY = 'booster-plus:global:v1', ENGINE_KEY = 'booster-plus:engine:v1';
let saved, engineSaved;
try { saved = GM_getValue(KEY, {}); engineSaved = GM_getValue(ENGINE_KEY, {}); } catch {}
const state = {right:20,top:200,collapsed:true};
for (const key of ['right','top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
if (typeof saved?.collapsed === 'boolean') state.collapsed = saved.collapsed;
if (!engineSaved || typeof engineSaved !== 'object' || Array.isArray(engineSaved)) engineSaved = {};
const firstRun=Object.keys(engineSaved).length===0;
let conflict=false;
let disposed = false, entry = null, nativePanel = null, timer = null, launched = false;
const timers = new Set(), intervals = new Set(), frames = new Set(), observers = new Set(), styles = new Set(), listeners = [], hooks = [], apiHooks = [];
const privateGlobals = Object.create(null),ownedNodes=new Set(),nativeFrames=new Map();
const animationBindings=new WeakMap();
function boundAnimation(fn){if(typeof fn!=='function')return fn;if(!animationBindings.has(fn))animationBindings.set(fn,new Proxy(fn,{apply(target,receiver,args){return Reflect.apply(target,w,args)}}));return animationBindings.get(fn)}
// Booster limits the game's scene through the global animation-frame API.
// Forward only these two intentional hooks; keep UI/registry globals private.
for(const key of ['requestAnimationFrame','cancelAnimationFrame'])Object.defineProperty(privateGlobals,key,{enumerable:true,configurable:true,
 get:()=>boundAnimation(w[key]),set(value){const original=w[key];if(value!==original){w[key]=value;hooks.push({owner:w,key,original,wrapper:value})}}
});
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
function captureHooks() {
 const targets=[[w,['mAlert']],[w.Engine?.interface,['showPopupMenu']],[w.Engine?.communication,['parseJSON']]];
 return targets.flatMap(([owner,keys])=>owner?keys.map(key=>({owner,key,original:owner[key]})):[]);
}
function recordHooks(before){for(const hook of before)if(hook.owner[hook.key]!==hook.original)hooks.push({...hook,wrapper:hook.owner[hook.key]})}
function runEngine(action) {
 if(disposed)return;
 const before=captureHooks();try{return action()}finally{recordHooks(before)}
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
const ui=createMargoLabUiContext({page:w,globals:privateGlobals,nodes:ownedNodes,styles,Observer:EngineObserver,
 bindings:{localStorage:storage,API:engineAPI,_g:engineRequest,MutationObserver:EngineObserver,setTimeout:engineTimeout,setInterval:engineInterval,requestAnimationFrame:engineFrame,
  clearTimeout:id=>{timers.delete(id);w.clearTimeout(id)},clearInterval:id=>{intervals.delete(id);w.clearInterval(id)},cancelAnimationFrame:id=>{frames.delete(id);w.cancelAnimationFrame(id)}},
 listen:engineListen,unlisten:engineUnlisten,frameIds:['ml-margo-booster-panel'],onFrame:receiveFrame,onNode:prepareMenu});
// Observe the native engine's own writes, including asynchronous installation.
// Game calls still reach the original renderer and keep their original receiver.
const engineViews=new WeakMap();
const childKinds={engine:{renderer:'renderer',miniMapController:'minimap',settingsStorage:'settings',communication:'communication',interface:'interface'},minimap:{handHeldMiniMapController:'handheld'}};
const methodKeys={engine:['renderer','miniMapController','setCTXScaleMode'],renderer:['draw'],minimap:['handHeldMiniMapController'],handheld:['updateAndDraw'],settings:['sendRequest'],communication:['parseJSON'],interface:['showPopupMenu']};
function nativeEngineView(owner,kind){
 if(!owner||typeof owner!=='object')return owner;if(engineViews.has(owner))return engineViews.get(owner);
 function record(key,before){const after=Object.getOwnPropertyDescriptor(owner,key);if(before?.value!==after?.value||before?.get!==after?.get||before?.set!==after?.set)hooks.push({owner,key,original:before?.value,wrapper:after?.value,beforeDescriptor:before,afterDescriptor:after});}
 const view=new Proxy(owner,{
  get(target,key){
   if(kind==='engine'&&key==='widgetManager')return ui.engine.widgetManager;
   const value=Reflect.get(target,key,target),child=childKinds[kind]?.[key];
   if(child)return nativeEngineView(value,child);
   return typeof value==='function'&&!methodKeys[kind]?.includes(key)?value.bind(target):value;
  },
  set(target,key,value){const before=Object.getOwnPropertyDescriptor(target,key),result=Reflect.set(target,key,value,target);if(methodKeys[kind]?.includes(key))record(key,before);return result;},
  defineProperty(target,key,descriptor){const before=Object.getOwnPropertyDescriptor(target,key),result=Reflect.defineProperty(target,key,descriptor);if(methodKeys[kind]?.includes(key))record(key,before);return result;}
 });engineViews.set(owner,view);return view;
}
const engineView=new Proxy({}, {get(target,key){const engine=nativeEngineView(w.Engine,'engine');return engine?.[key]},set(target,key,value){const engine=nativeEngineView(w.Engine,'engine');if(engine)engine[key]=value;return true}});
privateGlobals.Engine=engineView;privateGlobals.getEngine=()=>engineView;
const windowView=ui.window,documentView=ui.document;

const host=doc.createElement('div');host.id='gogatki-booster-plus';host.style.cssText='position:fixed;z-index:2147483000';
// Native dropdowns are portalled to the game document, outside the Shadow DOM.
const menuStyle=doc.createElement('style');
menuStyle.textContent=`[data-gogatki-booster-menu]{font:12px/1.35 Arial,sans-serif;color:#c7d0d9}[data-gogatki-booster-menu] .menu-wrapper{background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden;box-shadow:0 2px 8px #0008}[data-gogatki-booster-menu] .option{padding:5px 8px;cursor:pointer}[data-gogatki-booster-menu] .option:hover,[data-gogatki-booster-menu] .option.selected{background:#38566c;color:#12c9bd}`;
doc.head.append(menuStyle);styles.add(menuStyle);
function prepareMenu(node){
 if(!ownedNodes.has(node)||!node.classList.contains('console-layer'))return;
 node.dataset.gogatkiBoosterMenu='true';node.style.zIndex='2147483001';
}
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
 :host{all:initial;font:12px/1.35 Arial,sans-serif;color:#c7d0d9;color-scheme:dark}*{box-sizing:border-box;font:inherit;text-shadow:none}[hidden]{display:none!important}
 .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
 header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 8px;color:#12c9bd;font-weight:bold}
 .gear{display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}.gear svg{display:block;width:18px;height:18px;pointer-events:none}
 :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}main{padding:8px;max-height:calc(100vh - 40px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.notice{margin:0;color:#ffdc75;font-size:11px}
 .checkbox-custom{position:relative;display:block;margin:8px 0}.c-checkbox__label{display:block;padding-left:22px;cursor:pointer}.checkbox-custom input{display:block;position:absolute;left:2px;top:3px;z-index:2;opacity:0;pointer-events:auto;width:14px;height:14px;margin:0;padding:0}
 .checkbox-custom input:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}.fb-field{color:#12c9bd;font-weight:bold}.button{display:inline-flex;align-items:center;justify-content:center;padding:5px;background:#38566c;border:1px solid #6d879a;border-radius:3px;color:#c7d0d9;cursor:pointer}.button:hover{background:#43647b}.button.red{background:#633c40;border-color:#98606a}.button.disabled,.lf-fields-container.disabled{opacity:.5;pointer-events:none}
 .option-container{display:grid;grid-template-columns:minmax(0,1fr) 65px;align-items:center;gap:6px;margin:6px 0}.option-container:has(.menu){grid-template-columns:64px minmax(0,1fr)}.option-description{min-width:0;font-size:11px}.button-content,.menu-option{font-size:11px;overflow-wrap:anywhere}.menu{position:relative;min-width:0}.menu .button{width:100%;padding-right:18px}.dropdown-menu{position:absolute;right:7px;top:50%;transform:translateY(-50%)}.menu-arrow{width:6px;height:6px;border:solid #12c9bd;border-width:0 1px 1px 0;transform:rotate(45deg)}
 .info-icon:after{content:'i';display:inline-grid;place-items:center;width:12px;height:12px;border:1px solid #668298;border-radius:50%;font:9px Arial,sans-serif;color:#12c9bd}.configuration{margin-top:9px;border-top:1px solid #668298;padding-top:7px}.configuration summary{color:#12c9bd;cursor:pointer}.configuration .option-container{grid-template-columns:1fr;gap:4px}.ni-input input{width:100%;min-width:0;padding:5px;border:1px solid #668298;border-radius:3px;background:#252b31;color:#c7d0d9}.clear-cross{display:none}
 .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
 </style><section class="panel"><header><strong>Booster+</strong><button class="gear" type="button" title="LPM: rozwiń lub zwiń · PPM: zwiń" aria-label="Opcje Booster+"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19a10 10 0 1 1 16 0H4Z"/><path d="m12 13 5-6M5 10l2 1m10 0 2-1M8 5l1 2m3-3v2"/><circle cx="12" cy="13" r="1.5"/></svg></button></header>
 <main><p class="notice" role="status">Uruchamianie…</p><div class="native-settings"></div></main></section>`;
const panel=root.querySelector('.panel'),gear=root.querySelector('.gear'),notice=root.querySelector('.notice');
function syncActive(){
 const enabled=!disposed && entry?.toggle?.get?.()===true;
 if(gear.classList.contains('active')!==enabled)gear.classList.toggle('active',enabled);
 if(host.dataset.active!==String(enabled))host.dataset.active=String(enabled);
}
function toggleActive(){
 if(disposed||!entry)return;
 const input=[...root.querySelectorAll('.native-settings .checkbox-custom')].find(row=>row.querySelector('label')?.textContent.trim()==='Włączony')?.querySelector('input');
 if(input)runEngine(()=>input.click());syncActive();
}
host.addEventListener('gogatki:toggle-active',toggleActive);
root.addEventListener('change',syncActive);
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
const header=root.querySelector('header');let drag=null;
header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;drag={x:event.clientX,y:event.clientY,right:state.right,top:state.top};header.setPointerCapture(event.pointerId)});
header.addEventListener('pointermove',event=>{if(!drag)return;state.right=drag.right+drag.x-event.clientX;state.top=drag.top+event.clientY-drag.y;render()});
function endDrag(){if(drag){drag=null;save()}}
for(const name of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(name,endDrag);
function status(){
 notice.textContent=!w.Engine?'Booster+ działa na NI.':conflict?'Margo Booster działa w innym skrypcie. Wyłącz tamtą kopię i odśwież grę.':!entry||typeof w.Engine.renderer?.draw!=='function'?'Oczekiwanie na gotowość gry…':'';
 notice.hidden=!notice.textContent;
 syncActive();
}
function open(){state.collapsed=false;render();save()}
function ownedFrame(id,connectedOnly=false){return ui.findFrame(id,connectedOnly)}
function receiveFrame(frame,requested=false){
 if(disposed||!ownedNodes.has(frame))return;
 const content=frame.querySelector('.lf-content');
 if(content?.querySelector('input,.button')){
  content.style.padding='0';root.querySelector('.native-settings').replaceChildren(content);
  for(const button of content.querySelectorAll('.button')){
   button.setAttribute('role','button');button.tabIndex=0;if(button.closest('.menu'))button.setAttribute('aria-haspopup','menu');
   button.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&!button.closest('.disabled')){event.preventDefault();event.stopPropagation();button.click()}});
  }
 }
 if(frame.style.display!=='none')originalPanelClick?.call(entry);
 if(!nativeFrames.has(frame)){
  const observer=new EngineObserver(()=>{if(frame.style.display!=='none')receiveFrame(frame,true)});
  observer.observe(frame,{attributes:true,attributeFilter:['style']});nativeFrames.set(frame,observer);
 }
 frame.remove();if(requested)open();
}
let originalPanelClick=null;
function initialize(){
 if(disposed||entry||!w.Engine)return;
 const external=w.__mlAddonList?.entries?.['margo-booster'];
 if(external?.toggle?.get?.()){conflict=true;return;}conflict=false;
 const engine=w.Engine;
 if(engine.allInit===false||!engine.interface||!engine.hero)return;
 if(!launched){
  launched=true;
  runEngine(()=>launchReference(windowView,windowView,documentView,engineGet,engineSet,storage,EngineObserver,engineTimeout,engineInterval,engineFrame,engineAPI,engineView,()=>engineView,engineRequest));
 }
 const reference=privateGlobals.__mlAddonList?.entries?.['margo-booster'];if(!reference)return;
 entry=reference;originalPanelClick=entry.onClick;
 runEngine(()=>{if(firstRun&&!entry.toggle.get())entry.toggle.set(true);originalPanelClick.call(entry)});
 nativePanel=ownedFrame('ml-margo-booster-panel');
 if(!nativePanel?.querySelector('.lf-content .button'))throw Error('Nie udało się odczytać panelu Booster+.');
 receiveFrame(nativePanel);
 entry.onClick=open;
 ui.start();status();
}
function destroy(event){
 if(disposed||event?.persisted)return;
 const persisted={...engineSaved};try{if(entry?.toggle.get())runEngine(()=>entry.toggle.set(false))}catch{}finally{engineSaved=persisted;try{GM_setValue(ENGINE_KEY,{...engineSaved})}catch{}}
 disposed=true;ui.destroy();w.clearInterval(timer);
 for(const id of timers)w.clearTimeout(id);for(const id of intervals)w.clearInterval(id);for(const id of frames)w.cancelAnimationFrame(id);
 for(const observer of observers)observer.disconnect();
 for(const {owner,args}of apiHooks)try{owner.removeCallbackToEvent?.(...args)}catch{}
 for(const {target,type,fn,options}of listeners)target.removeEventListener(type,fn,options);
 for(const hook of hooks.reverse()){
  if(hook.afterDescriptor){const current=Object.getOwnPropertyDescriptor(hook.owner,hook.key),after=hook.afterDescriptor;if(current?.value===after.value&&current?.get===after.get&&current?.set===after.set){if(hook.beforeDescriptor)Object.defineProperty(hook.owner,hook.key,hook.beforeDescriptor);else delete hook.owner[hook.key]}}
  else if(hook.owner[hook.key]===hook.wrapper)hook.owner[hook.key]=hook.original;
 }
 for(const style of styles)style.remove();
 for(const node of ownedNodes)if(node.isConnected)node.remove();ownedNodes.clear();nativeFrames.clear();
 host.remove();w.removeEventListener('resize',render);w.removeEventListener('pagehide',destroy);
 if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE];
}
w[INSTANCE]={destroy};doc.body.append(host);render();save();
try{
 initialize();status();
 timer=w.setInterval(()=>{try{initialize();status()}catch(error){notice.hidden=false;notice.textContent=error.message}},1000);
}catch(error){notice.hidden=false;notice.textContent=error.message;console.warn('[Booster+]',error)}
w.addEventListener('resize',render);w.addEventListener('pagehide',destroy);
