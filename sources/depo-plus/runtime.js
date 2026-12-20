// Run the unchanged local depot engine inside the shared Gogatki UI context.
'use strict';
function startMargoLabDepo(bundle){
 const page=unsafeWindow,doc=page.document,INSTANCE='__gogatkiDepoPlus',SLUG='deposit-plus',ENGINE_KEY='depo-plus:engine:v1';
 if(page.top!==page.self)return;if(page[INSTANCE])return page[INSTANCE];
 if(bundle.context!=='page')throw Error('Depo+: nieobsługiwany kontekst modułu.');
 const instance={source:'margolab-deposit-plus',version:'2.2.0',bundleVersion:bundle.version,state:'waiting'};page[INSTANCE]=instance;
 let timer=null,panel=null,entry=null,disposed=false,engineSaved;
 try{engineSaved=GM_getValue(ENGINE_KEY,null);}catch{}
 if(!engineSaved||typeof engineSaved!=='object'||Array.isArray(engineSaved)){
  engineSaved={};
  // Copy only this addon's existing settings, leaving the original storage intact.
  try{const old=JSON.parse(page.localStorage.getItem('margolab')||'null')?.addons?.[SLUG];if(old)engineSaved['local:margolab']=JSON.stringify({addons:{[SLUG]:old}});}catch{}
 }
 const timers=new Set(),intervals=new Set(),animationFrames=new Set(),observers=new Set(),styles=new Set(),listeners=[],hooks=[],apiHooks=[];
 const privateGlobals={__mlAddonList:{entries:Object.create(null),owner:true}},ownedNodes=new Set();
 function engineGet(key,fallback){return Object.hasOwn(engineSaved,key)?engineSaved[key]:fallback;}
 function engineSet(key,value){engineSaved[key]=value;try{GM_setValue(ENGINE_KEY,{...engineSaved});}catch{}}
 const storage={getItem:key=>{const value=engineGet('local:'+key,null);return value===null?null:String(value)},setItem:(key,value)=>engineSet('local:'+key,String(value)),removeItem:key=>{delete engineSaved['local:'+key];try{GM_setValue(ENGINE_KEY,{...engineSaved});}catch{}},key:index=>Object.keys(engineSaved).filter(k=>k.startsWith('local:'))[index]?.slice(6)??null,get length(){return Object.keys(engineSaved).filter(k=>k.startsWith('local:')).length}};
 function run(action){
  if(disposed)return;
  const targets=[[page,['mAlert']],[page.Engine?.interface,['showPopupMenu']],[page.Engine?.communication,['parseJSON']]];
  const before=targets.flatMap(([owner,keys])=>owner?keys.map(key=>({owner,key,original:owner[key]})):[]);
  try{return action();}finally{for(const hook of before)if(hook.owner[hook.key]!==hook.original)hooks.push({...hook,wrapper:hook.owner[hook.key]});}
 }
 const callback=(fn,args=[])=>()=>{if(!disposed)return run(()=>fn.apply(windowView,args));};
 const engineTimeout=(fn,ms,...args)=>{let id;id=page.setTimeout(()=>{timers.delete(id);callback(fn,args)();},ms);timers.add(id);return id;};
 const engineInterval=(fn,ms,...args)=>{const id=page.setInterval(callback(fn,args),ms);intervals.add(id);return id;};
 const engineFrame=fn=>{let id;id=page.requestAnimationFrame(time=>{animationFrames.delete(id);callback(fn,[time])();});animationFrames.add(id);return id;};
 const clearTimer=id=>{timers.delete(id);page.clearTimeout(id);},clearInterval=id=>{intervals.delete(id);page.clearInterval(id);},clearFrame=id=>{animationFrames.delete(id);page.cancelAnimationFrame(id);};
 const capture=options=>typeof options==='boolean'?options:!!options?.capture;
 function listen(target,type,original,options){
  if(listeners.some(l=>l.active&&l.target===target&&l.type===type&&l.original===original&&capture(l.options)===capture(options)))return;
  const fn=function(event){if(disposed)return;const receiver=this===page?windowView:this===doc?documentView:this;return run(()=>typeof original==='function'?original.call(receiver,event):original.handleEvent(event));};
  target.addEventListener(type,fn,options);listeners.push({target,type,original,fn,options,active:true});
 }
 function unlisten(target,type,original,options){const found=listeners.find(l=>l.active&&l.target===target&&l.type===type&&l.original===original&&capture(l.options)===capture(options));if(found)found.active=false;target.removeEventListener(type,found?.fn||original,options);}
 class EngineObserver extends page.MutationObserver{constructor(fn){super((...args)=>{if(!disposed)run(()=>fn(...args));});observers.add(this);}observe(target,options){return super.observe(target===documentView?doc:target,options);}}
 const api=new Proxy({}, {get(target,key){const owner=page.API,value=owner?.[key];if(key==='addCallbackToEvent'&&typeof value==='function')return(...args)=>{const wrapped=args.map(arg=>typeof arg==='function'?function(...data){if(!disposed)return run(()=>arg.apply(this,data));}:arg);const result=value.apply(owner,wrapped);apiHooks.push({owner,args:wrapped});return result;};return typeof value==='function'?value.bind(owner):value;}});
 function request(...args){if(disposed)return;if(typeof page._g!=='function')throw Error('Gra nie udostępniła obsługi depozytu.');const wrapped=args.map(arg=>typeof arg==='function'?function(...data){if(!disposed)return run(()=>arg.apply(this,data));}:arg);return Reflect.apply(page._g,page,wrapped);}
 const ui=createMargoLabUiContext({page,globals:privateGlobals,nodes:ownedNodes,styles,Observer:EngineObserver,listen,unlisten,
  bindings:{localStorage:storage,API:api,_g:request,MutationObserver:EngineObserver,setTimeout:engineTimeout,setInterval:engineInterval,requestAnimationFrame:engineFrame,clearTimeout:clearTimer,clearInterval,cancelAnimationFrame:clearFrame},
  frameIds:['ml-deposit-plus-panel'],onFrame:(frame,requested)=>panel?.receiveNativeWindow(frame,requested)});
 const windowView=ui.window,documentView=ui.document;
 function stopWaiting(){if(timer!==null)page.clearInterval(timer);timer=null;}
 function destroy(event){
  if(disposed||event?.persisted)return;
  try{if(entry?.toggle.get())run(()=>entry.toggle.set(false));}catch{}
  disposed=true;stopWaiting();ui.destroy();
  for(const id of timers)page.clearTimeout(id);for(const id of intervals)page.clearInterval(id);for(const id of animationFrames)page.cancelAnimationFrame(id);for(const observer of observers)observer.disconnect();
  for(const {target,type,fn,options}of listeners)target.removeEventListener(type,fn,options);
  for(const {owner,args}of apiHooks)try{owner.removeCallbackToEvent?.(...args);}catch{}
  for(const hook of hooks.reverse())if(hook.owner[hook.key]===hook.wrapper)hook.owner[hook.key]=hook.original;
  for(const style of styles)style.remove();for(const node of ownedNodes)if(node.isConnected)node.remove();ownedNodes.clear();panel?.destroy();
  page.removeEventListener('pagehide',destroy);if(page[INSTANCE]===instance)delete page[INSTANCE];
 }
 instance.destroy=destroy;
 function startWhenReady(){
  if(disposed)return;
  if(!panel&&doc.body){panel=createDepoPlusPanel(page,id=>ui.findFrame(id,true));instance.host=panel.host;}
  const engine=page.Engine,manager=engine?.widgetManager;
  if(!panel||!(engine?.interface&&engine.apiData&&engine.hero&&engine.items&&typeof manager?.getDefaultWidgetSet==='function'&&typeof manager?.createOneWidget==='function'))return;
  stopWaiting();
  if(page.__mlLocalOfflineOwners?.[SLUG]||page.__mlAddonList?.entries?.[SLUG]){instance.state='external';panel.message('Depozyt+ działa już w innym skrypcie. Wyłącz tamtą kopię i odśwież grę, aby używać samodzielnego Depo+.');return;}
  try{
   const names=['window','unsafeWindow','document','globalThis','Engine','getEngine','API','GM_getValue','GM_setValue','localStorage','MutationObserver','setTimeout','setInterval','requestAnimationFrame','clearTimeout','clearInterval','cancelAnimationFrame','_g','__mlApiGet'];
   const args=[windowView,windowView,documentView,windowView,ui.engine,()=>ui.engine,api,engineGet,engineSet,storage,EngineObserver,engineTimeout,engineInterval,engineFrame,clearTimer,clearInterval,clearFrame,request,undefined];
   run(()=>new Function(...names,bundle.code).apply(windowView,args));
   entry=privateGlobals.__mlAddonList.entries[SLUG];if(!entry)throw Error('Moduł nie udostępnił interfejsu Depo+.');
   run(()=>panel.connect(entry));ui.start();instance.state='loaded';
  }catch(error){instance.state='error';panel.message('Nie udało się uruchomić Depo+: '+error.message);console.error('[Gogatki] Depo+',error);}
 }
 page.addEventListener('pagehide',destroy);startWhenReady();if(instance.state==='waiting')timer=page.setInterval(startWhenReady,100);return instance;
}
