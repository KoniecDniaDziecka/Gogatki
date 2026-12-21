// UI context shared by the Gogatki adapters for unchanged local MargoLab engines.
// Game APIs pass through; globals, widgets and MargoLab windows belong to one addon.
function createMargoLabUiContext({page,globals=Object.create(null),nodes=new Set(),styles=new Set(),Observer=page.MutationObserver,bindings={},listen,unlisten,frameIds=[],onFrame=()=>{},onNode=()=>{}}){
 const doc=page.document,privateIds=new Set(frameIds),widgets=new Map(),widgetViews=new WeakMap(),managerFrames=new Map();
 let observer=null,disposed=false;
 const nativeId=id=>typeof id==='string'&&/^(?:ml[-_]|margolab(?:[-_]|$))/i.test(id);
 function owns(node){for(let current=node;current&&current!==doc.body;current=current.parentElement)if(nodes.has(current))return true;return false}
 function title(node){const label=node.matches?.('.ml-window,.c-window')?node.querySelector('.header-label .text'):null;return label?.textContent?.trim()||label?.getAttribute('name')?.trim()||''}
 function foreign(node){
  const frame=node?.closest?.('.ml-window,[id^="ml-"],[id^="ml_"],[id^="margolab-"],[id^="margolab_"],#margolab');
  if(frame)return !owns(frame);
  const window=node?.closest?.('.c-window');return !!window&&/^MargoLab\b/i.test(title(window))&&!owns(window);
 }
 function query(selector,all=false){
  // Embedded engines have a Gogatki dock. Their private UI must not discover
  // native pinning targets and repeatedly recreate a removed launcher.
  if(typeof selector==='string'&&selector.includes('.main-buttons-container'))return all?doc.querySelectorAll(':not(*)'):null;
  const found=doc.querySelectorAll(selector),allowed=[...found].filter(node=>!foreign(node));
  if(!all)return allowed[0]||null;
  if(allowed.length===found.length)return found;
  Object.defineProperty(allowed,'item',{value:index=>allowed[index]||null});return allowed;
 }
 function findFrame(id,connectedOnly=false){let found=null;for(const node of nodes)if(node.id===id&&(!connectedOnly||node.isConnected))found=node;return found}
 function getId(id){return findFrame(id,true)||[...doc.querySelectorAll('#'+page.CSS.escape(id))].find(owns)||null}
 function widgetView(owner){
  if(!owner)return owner;if(widgetViews.has(owner))return widgetViews.get(owner);
  const sets=new WeakMap();
  const view=new Proxy(owner,{get(target,key){
   if(key==='getDefaultWidgetSet')return (...args)=>{
    const set=target.getDefaultWidgetSet(...args);if(!set||typeof set!=='object')return set;if(sets.has(set))return sets.get(set);
    const proxy=new Proxy(set,{get(t,k,r){return widgets.has(k)?widgets.get(k):Reflect.get(t,k,r)},set(t,k,v){widgets.set(k,v);return true},defineProperty(t,k,d){if('value'in d)widgets.set(k,d.value);return true}});sets.set(set,proxy);return proxy;
   };
   if(key==='createOneWidget')return (...args)=>{
    const key=typeof args[0]==='string'?args[0]:args[0]?.keyName;
    let definition=typeof args[0]==='object'?args[0]:widgets.get(key);
    if(!definition&&key!=null)try{definition=target.getDefaultWidgetSet?.()?.[key];}catch{}
    const label=String(definition?.txt??definition?.title??definition?.label??'').replace(/<[^>]*>/g,'');
    if(widgets.has(key)||/^addon_ml_|margolab|backpack|player[-_]?tip|deposit[-_]?plus|^ml[_-]/i.test(String(key))||/MargoLab/i.test(label))return null;
    return Reflect.apply(target.createOneWidget,target,args);
   };
   const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
  }});widgetViews.set(owner,view);return view;
 }
 const engine=new Proxy({}, {get(target,key){const owner=page.Engine;if(key==='widgetManager')return widgetView(owner?.widgetManager);const value=owner?.[key];return typeof value==='function'?value.bind(owner):value},set(target,key,value){if(page.Engine)page.Engine[key]=value;return true}});
 const documentView=new Proxy(doc,{get(target,key){
  if(key==='addEventListener'&&listen)return (...args)=>listen(target,...args);
  if(key==='removeEventListener'&&unlisten)return (...args)=>unlisten(target,...args);
  if(key==='createElement'||key==='createElementNS')return (...args)=>{const node=target[key](...args);nodes.add(node);if(node.tagName==='STYLE')styles.add(node);return node};
  if(key==='getElementById')return id=>nativeId(id)?getId(id):target.getElementById(id);
  if(key==='querySelector')return selector=>query(selector);
  if(key==='querySelectorAll')return selector=>query(selector,true);
  if(key==='defaultView')return windowView;
  const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
 }});
 const windowView=new Proxy(page,{get(target,key){
  if(['window','self','top','parent','frames','globalThis','unsafeWindow'].includes(key))return windowView;
  if(Object.hasOwn(globals,key))return globals[key];
  if(key==='document')return documentView;
  if(key==='Engine')return engine;
  if(key==='getEngine')return ()=>engine;
  if(Object.hasOwn(bindings,key))return bindings[key];
  if(key==='addEventListener'&&listen)return (...args)=>listen(target,...args);
  if(key==='removeEventListener'&&unlisten)return (...args)=>unlisten(target,...args);
  if(['getComputedStyle','fetch','matchMedia','mAlert','message','_t'].includes(key))return target[key]?.bind(target);
  if(typeof key==='string'&&key.startsWith('__ml'))return undefined;
  return Reflect.get(target,key,target);
 },set(target,key,value){globals[key]=value;return true}});
 function manager(node){
  if(!owns(node)||privateIds.has(node.id))return false;
  if(!/^(?:ml[-_].*(?:addons?|manager|launcher)|margolab(?:[-_]|$))/i.test(node.id)&&!/^MargoLab\b/i.test(title(node)))return false;
  nodes.add(node);
  if(!managerFrames.has(node)){
   const watched=new Observer(()=>{if(node.style.display!=='none'||node.isConnected){node.style.display='none';node.remove()}});
   watched.observe(node,{attributes:true,attributeFilter:['style']});managerFrames.set(node,watched);
  }
  node.style.display='none';node.remove();return true;
 }
 function suppressNativeWidgets(node){
  const selector='.widget-button,.widget-in-interface-bar,[widget-name],[data-widget-name]';
  for(const widget of [node,...node.querySelectorAll(selector)]){
   if(!owns(widget))continue;
   const name=widget.getAttribute('widget-name')||widget.getAttribute('data-widget-name')||'';
   const fromMargoLab=/^addon_ml_|^ml[_-]|margolab/i.test(name)||[...widget.classList].some(c=>/^widget-addon_ml_|^widget-ml[_-]|^widget-margolab/i.test(c));
   const inNativeBar=widget.matches('.widget-button,.widget-in-interface-bar')&&widget.closest('.main-buttons-container');
   if(!fromMargoLab&&!inNativeBar)continue;
   // Remove only this module's launchers. Never alter the game's widget layout
   // or a widget owned by another script, including the main Gogatki launcher.
   widget.hidden=true;widget.inert=true;widget.remove();
  }
 }
 function inspect(node,requested=true){
  if(!(node instanceof page.Element))return;
  suppressNativeWidgets(node);
  onNode(node);
  const selector='.ml-window,.c-window,[id^="ml-"],[id^="ml_"],[id^="margolab-"]';
  for(const frame of [node,...node.querySelectorAll(selector)]){
   if(!frame.isConnected||!owns(frame))continue;
   if(privateIds.has(frame.id)){nodes.add(frame);onFrame(frame,requested);}else manager(frame);
  }
 }
 return {window:windowView,document:documentView,engine,globals,nodes,findFrame,owns,inspect,
  start(){
   if(observer||disposed)return;
   for(const node of nodes)if(node.isConnected)inspect(node,false);
   observer=new Observer(records=>{for(const record of records){
    if(record.type==='attributes'&&record.target.matches?.('.widget-button,.widget-in-interface-bar,[widget-name],[data-widget-name]'))suppressNativeWidgets(record.target);
    const owner=record.target instanceof page.Element?record.target.closest('.ml-window,.c-window'):null;if(owner)manager(owner);for(const node of record.addedNodes)inspect(node);
   }});
   observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['name','class','widget-name','data-widget-name']});
  },destroy(){disposed=true;observer?.disconnect();for(const watch of managerFrames.values())watch.disconnect();managerFrames.clear();widgets.clear();}
 };
}
