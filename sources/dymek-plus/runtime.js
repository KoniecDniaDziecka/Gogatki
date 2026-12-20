// Dymek+ adapter. The Margolab player-tip engine is embedded unchanged by the builder.
const w = unsafeWindow, doc = w.document, INSTANCE = '__gogatkiDymekPlus';
if (w.top !== w.self || w[INSTANCE]) return;
const KEY = 'dymek-plus:global:v1', ENGINE_KEY = 'dymek-plus:engine:v1';
let saved, engineSaved;
try { saved = GM_getValue(KEY, {}); engineSaved = GM_getValue(ENGINE_KEY, {}); } catch {}
const state = {right:20,top:200,collapsed:true};
for (const key of ['right','top']) if (Number.isFinite(saved?.[key])) state[key] = saved[key];
if (typeof saved?.collapsed === 'boolean') state.collapsed = saved.collapsed;
if (!engineSaved || typeof engineSaved !== 'object' || Array.isArray(engineSaved)) engineSaved = {};
let disposed = false, entry = null, nativePanel = null, timer = null, launched = false;
const timers = new Set(), intervals = new Set(), frames = new Set(), observers = new Set(), styles = new Set(), listeners = [], hooks = [], apiHooks = [];
const privateGlobals = Object.create(null),ownedNodes=new Set(),nativeFrames=new Map();
let originalPanelClick=null;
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
  if (disposed) return;
  const owner=w.Engine?.canvasTip, before=owner&&{show:owner.show,hide:owner.hide};
  try { return action(); }
  finally {
    if(owner)for(const key of ['show','hide'])if(owner[key]!==before[key])hooks.push({owner,key,original:before[key],wrapper:owner[key]});
  }
}
function callback(fn,args=[]) { return ()=>{if(!disposed)runEngine(()=>fn.apply(windowView,args))}; }
const engineTimeout=(fn,ms,...args)=>{let id;id=w.setTimeout(()=>{timers.delete(id);callback(fn,args)()},ms);timers.add(id);return id};
const engineInterval=(fn,ms,...args)=>{const id=w.setInterval(callback(fn,args),ms);intervals.add(id);return id};
const engineFrame=fn=>{let id;id=w.requestAnimationFrame(time=>{frames.delete(id);callback(fn,[time])()});frames.add(id);return id};
const capture=value=>typeof value==='boolean'?value:!!value?.capture;
function engineListen(target,type,original,options){
 if(listeners.some(item=>item.active&&item.target===target&&item.type===type&&item.original===original&&capture(item.options)===capture(options)))return;
 const fn=function(event){if(disposed)return;const receiver=this===w?windowView:this===doc?documentView:this;return runEngine(()=>typeof original==='function'?original.call(receiver,event):original.handleEvent(event))};
 target.addEventListener(type,fn,options);listeners.push({target,type,fn,original,options,active:true});
}
function engineUnlisten(target,type,original,options){const found=listeners.find(item=>item.active&&item.target===target&&item.type===type&&item.original===original&&capture(item.options)===capture(options));if(found)found.active=false;target.removeEventListener(type,found?.fn||original,options);}

class EngineObserver extends w.MutationObserver {
 constructor(fn){super((...args)=>{if(!disposed)runEngine(()=>fn.apply(windowView,args))});observers.add(this)}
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
 bindings:{localStorage:storage,API:engineAPI,MutationObserver:EngineObserver,setTimeout:engineTimeout,setInterval:engineInterval,requestAnimationFrame:engineFrame,
  clearTimeout:id=>{timers.delete(id);w.clearTimeout(id)},clearInterval:id=>{intervals.delete(id);w.clearInterval(id)},cancelAnimationFrame:id=>{frames.delete(id);w.cancelAnimationFrame(id)}},
 listen:engineListen,unlisten:engineUnlisten,frameIds:['ml-player-tip-settings'],onFrame:receiveFrame});
const windowView=ui.window,documentView=ui.document;

const host=doc.createElement('div');host.id='gogatki-dymek-plus';host.style.cssText='position:fixed;z-index:2147483000';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
 :host{all:initial;font:12px/1.3 Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box;font-family:Arial,sans-serif;text-shadow:none}[hidden]{display:none!important}
 .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
 header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 8px;color:#12c9bd;font-size:12px}
 .gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}svg{display:block;width:18px;height:18px;pointer-events:none}
 :focus-visible{outline:2px solid #12c9bd;outline-offset:-2px}main{padding:8px}p{margin:0 0 7px;font-size:11px;color:#b1c0cb}label{display:flex;align-items:center;gap:7px;margin:8px 0}
 input[type=checkbox]{appearance:none;display:grid;place-content:center;width:14px;height:14px;flex:none;margin:0;padding:0;background:#252b31;border:1px solid #668298;border-radius:3px}
 input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}input:disabled{opacity:.5}.notice{color:#ffdc75}
 .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
 </style><section class="panel"><header><strong>Dymek+</strong><button class="gear" type="button" title="LPM: rozwiń lub zwiń · PPM: zwiń" aria-label="Opcje Dymek+"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a7 7 0 0 1-7 7H8l-5 3 1-6a7 7 0 0 1-1-4V9a7 7 0 0 1 7-7h3a7 7 0 0 1 7 7Z"/><circle cx="11" cy="8" r="2"/><path d="M7 14a4 4 0 0 1 8 0"/></svg></button></header>
 <main><p>Ekwipunek i jego moc w dymku postaci.</p><div class="fields"><label><input type="checkbox" data-setting="equipment" disabled>Ekwipunek w dymku</label><label><input type="checkbox" data-setting="power" disabled>Moc ekwipunku</label></div><p class="notice" role="status">Uruchamianie…</p></main></section><div class="engine-ui" hidden></div>`;
const panel=root.querySelector('.panel'),gear=root.querySelector('.gear'),notice=root.querySelector('.notice');
const fields=[...root.querySelectorAll('[data-setting]')];
const engineUi=root.querySelector('.engine-ui').attachShadow({mode:'open'});
let controls=[];
function render(){
 panel.style.setProperty('--tile',(doc.querySelector('#gogatek-panel')?.shadowRoot?.querySelector('.launcher')?.getBoundingClientRect().height||28)+'px');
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
for(const [index,field]of fields.entries())field.addEventListener('change',()=>{
 const input=controls[index];if(!input)return;
 runEngine(()=>{input.checked=field.checked;input.dispatchEvent(new w.Event('change',{bubbles:true}))});
});
function status(){
 notice.textContent=!w.Engine?'Dymek+ działa na NI.':typeof w.Engine.canvasTip?.show!=='function'?'Oczekiwanie na dymki gry…':'';
 notice.hidden=!notice.textContent;
}
function open(){state.collapsed=false;render();save()}
function receiveFrame(frame,requested=false){
 if(disposed||!ui.owns(frame))return;
 const inputs=[...frame.querySelectorAll('input[type=checkbox]')].slice(1,3);
 if(inputs.length===2){nativePanel=frame;controls=inputs;if(frame.parentNode!==engineUi)engineUi.append(frame);for(const [index,field]of fields.entries()){field.checked=controls[index].checked;field.disabled=false}}
 // The complete native form stays in the hidden engine UI. Do not invoke its
 // toggle while moving it: that callback can reattach the old window to body.
 frame.style.display='none';
 if(!nativeFrames.has(frame)){const observer=new EngineObserver(()=>{if(frame.style.display!=='none')receiveFrame(frame,true)});observer.observe(frame,{attributes:true,attributeFilter:['style']});nativeFrames.set(frame,observer);}
 if(requested)open();
}
function initialize(){
 if(disposed||entry||!w.Engine)return;
 if(!launched){
  launched=true;
  runEngine(()=>launchReference(windowView,windowView,documentView,engineGet,engineSet,storage,EngineObserver,engineTimeout,engineInterval,engineFrame,engineAPI));
 }
 const reference=privateGlobals.__mlAddonList?.entries?.['player-tip'];if(!reference)return;
 entry=reference;originalPanelClick=entry.onClick;
 runEngine(()=>{if(!entry.toggle.get())entry.toggle.set(true);originalPanelClick.call(entry)});
 nativePanel=ui.findFrame('ml-player-tip-settings');
 if(!nativePanel)throw Error('Nie udało się utworzyć ustawień dymka.');
 controls=[...nativePanel.querySelectorAll('input[type=checkbox]')].slice(1,3);
 if(controls.length!==2)throw Error('Nieprawidłowe ustawienia dymka.');
 receiveFrame(nativePanel);entry.onClick=open;ui.start();status();
}
function destroy(event){
 if(disposed||event?.persisted)return;
 try{if(entry?.toggle.get())runEngine(()=>entry.toggle.set(false))}catch{}
 disposed=true;ui.destroy();w.clearInterval(timer);
 for(const id of timers)w.clearTimeout(id);for(const id of intervals)w.clearInterval(id);for(const id of frames)w.cancelAnimationFrame(id);
 for(const observer of observers)observer.disconnect();
 for(const {owner,args}of apiHooks)try{owner.removeCallbackToEvent?.(...args)}catch{}
 for(const {target,type,fn,options}of listeners)target.removeEventListener(type,fn,options);
 for(const hook of hooks.reverse())if(hook.owner[hook.key]===hook.wrapper)hook.owner[hook.key]=hook.original;
 for(const style of styles)style.remove();
 for(const node of ownedNodes)if(node.isConnected)node.remove();ownedNodes.clear();nativeFrames.clear();
 host.remove();w.removeEventListener('resize',render);w.removeEventListener('pagehide',destroy);
 if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE];
}
w[INSTANCE]={destroy};doc.body.append(host);render();save();
try{
 initialize();status();
 timer=w.setInterval(()=>{try{initialize();status()}catch(error){notice.hidden=false;notice.textContent=error.message}},1000);
}catch(error){notice.hidden=false;notice.textContent=error.message;console.warn('[Dymek+]',error)}
w.addEventListener('resize',render);w.addEventListener('pagehide',destroy);
