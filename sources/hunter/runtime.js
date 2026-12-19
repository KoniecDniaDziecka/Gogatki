// Hunter+ adapter. The Margolab hunter engine is embedded unchanged by the builder.
const w = unsafeWindow, doc = w.document, INSTANCE = '__gogatkiHunter';
if (w.top !== w.self || w[INSTANCE]) return;
const KEY = 'hunter:global:v1', ENGINE_KEY = 'hunter:engine:v1';
let saved, engineSaved;
try { saved = GM_getValue(KEY, {}); engineSaved = GM_getValue(ENGINE_KEY, {}); } catch {}
const state = {right:20,top:200,collapsed:true};
for (const key of ['right','top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
if (typeof saved?.collapsed === 'boolean') state.collapsed = saved.collapsed;
if (!engineSaved || typeof engineSaved !== 'object' || Array.isArray(engineSaved)) engineSaved = {};
let disposed = false, entry = null, nativePanel = null, timer = null, launched = false;
const timers = new Set(), intervals = new Set(), frames = new Set(), observers = new Set(), styles = new Set(), listeners = [], hooks = [], apiHooks = [];
const privateGlobals = Object.create(null);
function save() { try { GM_setValue(KEY, {...state}); } catch {} }
function withoutPursuit(key,value){
 if(key==='local:margolab'&&typeof value==='string')try{
  const data=JSON.parse(value),config=data?.addons?.hunter?.config;
  if(config&&typeof config==='object'){config.follow=false;return JSON.stringify(data)}
 }catch{}
 return value;
}
for(const key of Object.keys(engineSaved))engineSaved[key]=withoutPursuit(key,engineSaved[key]);
function engineGet(key, fallback) { return withoutPursuit(key,Object.hasOwn(engineSaved,key) ? engineSaved[key] : fallback); }
function engineSet(key, value) { engineSaved[key] = withoutPursuit(key,value); try { GM_setValue(ENGINE_KEY, {...engineSaved}); } catch {} }
const storage = {
  getItem:key=>{const value=engineGet('local:'+key,null);return value===null?null:String(value)},
  setItem:(key,value)=>engineSet('local:'+key,String(value)),
  removeItem:key=>{delete engineSaved['local:'+key];try{GM_setValue(ENGINE_KEY,{...engineSaved})}catch{}},
  clear:()=>{for(const key of Object.keys(engineSaved))if(key.startsWith('local:'))delete engineSaved[key];try{GM_setValue(ENGINE_KEY,{...engineSaved})}catch{}},
  key:index=>Object.keys(engineSaved).filter(k=>k.startsWith('local:'))[index]?.slice(6)??null,
  get length(){return Object.keys(engineSaved).filter(k=>k.startsWith('local:')).length}
};
function runEngine(action) {
  if (disposed) return;
  const owner=w.Engine?.canvasTip, before=owner&&{show:owner.show,hide:owner.hide};
  try { return action(); }
  finally {
    if(owner)for(const key of ['show','hide'])if(owner[key]!==before[key])hooks.push({owner,key,original:before[key],wrapper:owner[key]});
  }
}
function callback(fn,args=[]) { return ()=>{if(!disposed)runEngine(()=>fn(...args))}; }
const engineTimeout=(fn,ms,...args)=>{let id;id=w.setTimeout(()=>{timers.delete(id);callback(fn,args)()},ms);timers.add(id);return id};
const engineInterval=(fn,ms,...args)=>{const id=w.setInterval(callback(fn,args),ms);intervals.add(id);return id};
const engineFrame=fn=>{let id;id=w.requestAnimationFrame(time=>{frames.delete(id);callback(fn,[time])()});frames.add(id);return id};
function editing(event){return event.composedPath().some(node=>node instanceof w.Element&&(node.matches('input,textarea,select')||node.isContentEditable))}
const listenerCapture=value=>typeof value==='boolean'?value:!!value?.capture;
function engineListen(target,type,original,options) {
 if(listeners.some(item=>item.active&&item.target===target&&item.type===type&&item.original===original&&listenerCapture(item.options)===listenerCapture(options)))return;
 const fn=function(event){if(disposed||(/^(keydown|keyup|keypress)$/.test(type)&&editing(event)))return;return runEngine(()=>typeof original==='function'?original.call(this,event):original.handleEvent(event))};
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
  if(key==='createElement')return (...args)=>{const node=target.createElement(...args);if(node.tagName==='STYLE')styles.add(node);return node};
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
  if(key==='createOneWidget')return (...args)=>{const name=typeof args[0]==='string'?args[0]:args[0]?.keyName;if(widgetDefinitions.has(name)||/margolab|hunter|^ml[_-]/i.test(String(name)))return null;return target.createOneWidget(...args)};
  const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
 }});widgetViews.set(owner,view);return view;
}
const engineView=new Proxy({}, {get(target,key){
 if(key==='catchChar')return null;
 const owner=w.Engine;if(key==='widgetManager')return widgetView(owner?.widgetManager);
 const value=owner?.[key];return typeof value==='function'?value.bind(owner):value;
},set(target,key,value){if(key!=='catchChar'&&w.Engine)w.Engine[key]=value;return true}});
const windowView=new Proxy(w,{get(target,key){
  if(Object.hasOwn(privateGlobals,key))return privateGlobals[key];
  if(key==='document')return documentView;
  if(key==='localStorage')return storage;
  if(key==='API')return engineAPI;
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
  if(['getComputedStyle','fetch','matchMedia'].includes(key))return target[key]?.bind(target);
  if(typeof key==='string'&&key.startsWith('__ml'))return undefined;
  return Reflect.get(target,key,target);
},set(target,key,value){privateGlobals[key]=value;return true}});

const host=doc.createElement('div');host.id='gogatki-hunter';host.style.cssText='position:fixed;z-index:2147483000';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
 :host{all:initial;font:12px/1.35 Arial,sans-serif;color:#c7d0d9;color-scheme:dark}*{box-sizing:border-box;font:inherit;text-shadow:none}[hidden]{display:none!important}
 .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
 header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 8px;color:#12c9bd;font-weight:bold}
 .gear{display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}.gear svg{display:block;width:18px;height:18px;pointer-events:none}
 :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}main{padding:8px;max-height:calc(100vh - 40px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.notice{margin:0;color:#ffdc75;font-size:11px}
 .checkbox-custom{display:flex;align-items:center;gap:7px;margin:8px 0}.c-checkbox__label{flex:1;cursor:pointer}.checkbox-custom input{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;margin:0;padding:0;background:#252b31;border:1px solid #668298;border-radius:3px}
 .checkbox-custom input:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}.fb-field{color:#12c9bd;font-weight:bold}.button{display:inline-flex;align-items:center;justify-content:center;padding:5px;background:#38566c;border:1px solid #6d879a;border-radius:3px;color:#c7d0d9;cursor:pointer}.button:hover{background:#43647b}.option-description{min-width:0;font-size:11px}.option-container{margin:6px 0}.button-content{font-size:11px;overflow-wrap:anywhere}
 .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
 </style><section class="panel"><header><strong>Hunter+</strong><button class="gear" type="button" title="LPM: rozwiń lub zwiń · PPM: zwiń" aria-label="Opcje Hunter+"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg></button></header>
 <main><p class="notice" role="status">Uruchamianie…</p><div class="native-settings"></div></main></section>`;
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
const header=root.querySelector('header');let drag=null;
header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;drag={x:event.clientX,y:event.clientY,right:state.right,top:state.top};header.setPointerCapture(event.pointerId)});
header.addEventListener('pointermove',event=>{if(!drag)return;state.right=drag.right+drag.x-event.clientX;state.top=drag.top+event.clientY-drag.y;render()});
function endDrag(){if(drag){drag=null;save()}}
for(const name of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(name,endDrag);
function status(){
 notice.textContent=!w.Engine?'Hunter+ działa na NI.':!entry?'Oczekiwanie na gotowość gry…':'';
 notice.hidden=!notice.textContent;
}
function open(){state.collapsed=false;render();save()}
function initialize(){
 if(disposed||entry||!w.Engine)return;
 if(!launched){
  launched=true;
  runEngine(()=>launchReference(windowView,windowView,documentView,engineGet,engineSet,storage,EngineObserver,engineTimeout,engineInterval,engineFrame,engineAPI,engineView,()=>engineView));
 }
 const reference=privateGlobals.__mlAddonList?.entries?.hunter;if(!reference)return;
 entry=reference;
 const originalClick=entry.onClick;
 runEngine(()=>{if(!entry.toggle.get())entry.toggle.set(true);originalClick.call(entry)});
 nativePanel=doc.getElementById('ml-hunter-settings');
 const content=nativePanel?.querySelector('.lf-content');
 const controls=[...content?.querySelectorAll('input[type=checkbox]')||[]];
 if(controls.length!==5)throw Error('Nie udało się odczytać ustawień Hunter+.');
 // The engine also receives follow=false from scoped storage before it starts.
 const follow=controls[4];if(follow.checked){follow.checked=false;follow.dispatchEvent(new w.Event('change',{bubbles:true}))}
 follow.disabled=true;follow.closest('.checkbox-custom').remove();
 controls[0].closest('.checkbox-custom').remove();
 for(const [index,name]of ['enemies','clanEnemies','autoAttack'].entries())controls[index+1].dataset.setting=name;
 content.style.padding='0';root.querySelector('.native-settings').replaceChildren(content);
 const start=content.querySelector('.button');
 start.classList.add('hunter-action');
 start.setAttribute('role','button');start.tabIndex=0;
 start.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();start.click()}});
 if(nativePanel.style.display!=='none')originalClick.call(entry);
 const observer=new EngineObserver(()=>{if(nativePanel.style.display!=='none'){originalClick.call(entry);nativePanel.remove();open()}});
 observer.observe(nativePanel,{attributes:true,attributeFilter:['style']});nativePanel.remove();
 entry.onClick=open;
 status();
}
function destroy(event){
 if(disposed||event?.persisted)return;
 const action=root.querySelector('.hunter-action');
 try{if(action?.textContent.includes('Zakończ polowanie'))runEngine(()=>action.click())}catch{}
 try{if(entry?.toggle.get())runEngine(()=>entry.toggle.set(false))}catch{}
 disposed=true;w.clearInterval(timer);
 for(const id of timers)w.clearTimeout(id);for(const id of intervals)w.clearInterval(id);for(const id of frames)w.cancelAnimationFrame(id);
 for(const observer of observers)observer.disconnect();
 for(const {owner,args}of apiHooks)try{owner.removeCallbackToEvent?.(...args)}catch{}
 for(const {target,type,fn,options}of listeners)target.removeEventListener(type,fn,options);
 for(const hook of hooks.reverse())if(hook.owner[hook.key]===hook.wrapper)hook.owner[hook.key]=hook.original;
 for(const style of styles)style.remove();
 nativePanel?.remove();widgetDefinitions.clear();
 host.remove();w.removeEventListener('resize',render);w.removeEventListener('pagehide',destroy);
 if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE];
}
w[INSTANCE]={destroy};doc.body.append(host);render();save();
try{
 initialize();status();
 timer=w.setInterval(()=>{try{initialize();status()}catch(error){notice.hidden=false;notice.textContent=error.message}},1000);
}catch(error){notice.hidden=false;notice.textContent=error.message;console.warn('[Hunter+]',error)}
w.addEventListener('resize',render);w.addEventListener('pagehide',destroy);
