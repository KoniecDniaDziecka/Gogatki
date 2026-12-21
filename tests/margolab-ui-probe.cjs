const assert=require('node:assert/strict');
// Exercise the adapter's public window/document bindings from inside its native
// wrapper, without inspecting or changing the embedded engine implementation.
const uiProbe=`
const __gogatkiUiProbe=window.stats.bridge={
 aliases:[window.window===window,window.self===window,window.top===window,window.parent===window,window.globalThis===window,globalThis===window,document.defaultView===window],
 foreignLookup:document.getElementById('ml-addons-list'),foreignQuery:document.querySelector('#ml-addons-list'),
 frames:[],widgets:[],
 widgetTile(name='addon_ml_fixture',nested=false,late=false){
  const holder=document.createElement('div'),widget=nested?document.createElement('div'):holder;
  if(nested)holder.append(widget);
  if(!late){widget.className='widget-button widget-in-interface-bar widget-'+name;widget.setAttribute('widget-name',name);}
  widget.textContent='Module tile';window.stats.nativeBar.append(holder);__gogatkiUiProbe.widgets.push(widget);return widget;
 },
 finishWidget(index){const widget=__gogatkiUiProbe.widgets[index];widget.className='widget-button widget-addon_ml_fixture';widget.setAttribute('widget-name','addon_ml_fixture');},
 restoreWidget(index){window.stats.nativeBar.append(__gogatkiUiProbe.widgets[index]);},
 nativeBars(){return [document.querySelector('.main-buttons-container'),document.querySelectorAll('.main-buttons-container').length];},
 create(nested=false,delayed=false){
  const holder=document.createElement('div');
  if(nested)holder.innerHTML='<div class="c-window ml-window" id="ml-addons-list"><div class="header-label"><div class="text">MargoLab</div></div></div>';
  else{holder.className='c-window ml-window';holder.id=delayed?'fixture-late-title':'ml-addons-list';holder.innerHTML='<div class="header-label"><div class="text">'+(delayed?'':'MargoLab')+'</div></div>';}
  const frame=nested?holder.firstElementChild:holder;frame.style.display='block';document.body.append(holder);__gogatkiUiProbe.frames.push(frame);
  if(!delayed)frame.privateLookup=document.getElementById('ml-addons-list')===frame&&document.querySelector('#ml-addons-list')===frame;
 },
 restore(index){const frame=__gogatkiUiProbe.frames[index];frame.style.display='block';document.body.append(frame);},
 title(index,attribute=false){const label=__gogatkiUiProbe.frames[index].querySelector('.text');if(attribute)label.setAttribute('name','MargoLab');else label.textContent='MargoLab';},
 widget(name='ml-addons-list'){if(name==='ml-addons-list')globalThis.Engine.widgetManager.getDefaultWidgetSet()[name]={txt:'MargoLab'};globalThis.Engine.widgetManager.createOneWidget(name);}
};
window.addEventListener('margolab-probe-window',function(){__gogatkiUiProbe.windowThisPrivate=this===window;this.Engine.widgetManager.createOneWidget('ml-addons-list');});
document.addEventListener('margolab-probe-document',function(){__gogatkiUiProbe.documentThisPrivate=this===document;__gogatkiUiProbe.eventLookup=this.getElementById('ml-addons-list');});
setTimeout(function(){__gogatkiUiProbe.timerThisPrivate=this===window;},0);
`;

async function verifyUiIsolation(page){
 const before=await page.evaluate(()=>Object.keys(stats.defaultSet));
 assert.deepEqual(await page.evaluate(()=>stats.bridge.aliases),[true,true,true,true,true,true,true],'Window aliases must use private bindings');
 assert.equal(await page.evaluate(()=>stats.bridge.foreignLookup===null&&stats.bridge.foreignQuery===null),true,'Native IDs cannot select another script’s panel');
 await page.evaluate(()=>{window.dispatchEvent(new Event('margolab-probe-window'));document.dispatchEvent(new Event('margolab-probe-document'));});
 await page.waitForFunction(()=>stats.bridge.timerThisPrivate!==undefined);
 assert.deepEqual(await page.evaluate(()=>[stats.bridge.windowThisPrivate,stats.bridge.documentThisPrivate,stats.bridge.timerThisPrivate]),[true,true,true],'Events and timers retain private receivers');
 assert.equal(await page.evaluate(()=>stats.bridge.eventLookup),null);
 await page.evaluate(()=>{stats.bridge.widget();stats.bridge.create();});
 await page.waitForFunction(()=>!stats.bridge.frames[0].isConnected);
 await page.evaluate(()=>stats.bridge.create(true));
 await page.waitForFunction(()=>stats.bridge.frames.every(node=>!node.isConnected));
 assert.equal(await page.evaluate(()=>stats.bridge.frames.every(node=>node.privateLookup)),true,'Duplicate native IDs resolve to module-owned windows');
 await page.evaluate(()=>stats.bridge.restore(1));await page.waitForFunction(()=>!stats.bridge.frames[1].isConnected);
 await page.evaluate(()=>stats.bridge.create(false,true));await page.evaluate(()=>stats.bridge.title(2));await page.waitForFunction(()=>!stats.bridge.frames[2].isConnected);
 await page.evaluate(()=>stats.bridge.create(false,true));await page.evaluate(()=>stats.bridge.title(3,true));await page.waitForFunction(()=>!stats.bridge.frames[3].isConnected);
 assert.deepEqual(await page.evaluate(()=>stats.widgets),[],'No shared launcher may be registered');
 assert.deepEqual(await page.evaluate(()=>Object.keys(stats.defaultSet)),before);
 await page.evaluate(()=>{foreignManager.style.display='block';foreignManager.append(document.createElement('span'));});
 assert.equal(await page.evaluate(()=>foreignManager.isConnected&&foreignManager.style.display==='block'&&foreignManager.textContent==='MargoLab innego skryptu'),true,'Foreign visible panels remain untouched');
 await page.evaluate(()=>{foreignManager.style.display='none';});
 await page.evaluate(()=>{
  let bar=document.querySelector('.main-buttons-container');if(!bar){bar=document.createElement('div');bar.className='main-buttons-container';document.body.append(bar)}stats.nativeBar=bar;
  const foreign=document.createElement('div');foreign.id='foreign-native-widget';foreign.className='widget-button widget-in-interface-bar widget-addon_ml_foreign';foreign.setAttribute('widget-name','addon_ml_foreign');foreign.textContent='Other script';bar.append(foreign);
  const main=document.createElement('div');main.id='fixture-gogatki-native';main.className='widget-button widget-in-interface-bar widget-gogatki_addonsManager';main.setAttribute('widget-name','gogatki_addonsManager');main.textContent='Gogatki';bar.append(main);
  stats.bridge.widgetTile();stats.bridge.widgetTile('addon_ml_nested',true);stats.bridge.widgetTile('addon_ml_late',false,true);
 });
 await page.waitForFunction(()=>stats.bridge.widgets.slice(0,2).every(node=>!node.isConnected));
 assert.deepEqual(await page.evaluate(()=>stats.bridge.nativeBars()),[null,0],'Only embedded MargoLab engines lose access to pinning targets');
 await page.evaluate(()=>stats.bridge.finishWidget(2));await page.waitForFunction(()=>!stats.bridge.widgets[2].isConnected);
 await page.evaluate(()=>stats.bridge.restoreWidget(0));await page.waitForFunction(()=>!stats.bridge.widgets[0].isConnected);
 assert.equal(await page.evaluate(()=>document.getElementById('foreign-native-widget').isConnected&&document.getElementById('fixture-gogatki-native').isConnected),true,'Keep foreign widgets and the native Gogatki launcher');
 await page.evaluate(()=>stats.bridge.widget('addon_ml_margo-booster'));
 assert.deepEqual(await page.evaluate(()=>stats.widgets),[],'No MargoLab key can fall back to the real widget manager');
}
module.exports={uiProbe,verifyUiIsolation};
