const assert=require('node:assert/strict');
// Exercise the adapter's public window/document bindings from inside its native
// wrapper, without inspecting or changing the embedded engine implementation.
const uiProbe=`
const __gogatkiUiProbe=window.stats.bridge={
 aliases:[window.window===window,window.self===window,window.top===window,window.parent===window,window.globalThis===window,globalThis===window,document.defaultView===window],
 foreignLookup:document.getElementById('ml-addons-list'),foreignQuery:document.querySelector('#ml-addons-list'),
 frames:[],
 create(nested=false,delayed=false){
  const holder=document.createElement('div');
  if(nested)holder.innerHTML='<div class="c-window ml-window" id="ml-addons-list"><div class="header-label"><div class="text">MargoLab</div></div></div>';
  else{holder.className='c-window ml-window';holder.id=delayed?'fixture-late-title':'ml-addons-list';holder.innerHTML='<div class="header-label"><div class="text">'+(delayed?'':'MargoLab')+'</div></div>';}
  const frame=nested?holder.firstElementChild:holder;frame.style.display='block';document.body.append(holder);__gogatkiUiProbe.frames.push(frame);
  if(!delayed)frame.privateLookup=document.getElementById('ml-addons-list')===frame&&document.querySelector('#ml-addons-list')===frame;
 },
 restore(index){const frame=__gogatkiUiProbe.frames[index];frame.style.display='block';document.body.append(frame);},
 title(index,attribute=false){const label=__gogatkiUiProbe.frames[index].querySelector('.text');if(attribute)label.setAttribute('name','MargoLab');else label.textContent='MargoLab';},
 widget(){globalThis.Engine.widgetManager.getDefaultWidgetSet()['ml-addons-list']={txt:'MargoLab'};globalThis.Engine.widgetManager.createOneWidget('ml-addons-list');}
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
}
module.exports={uiProbe,verifyUiIsolation};
