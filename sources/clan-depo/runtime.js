const w=unsafeWindow, doc=w.document, KEY='clan-depo:global:v1', INSTANCE='__gogatkiClanDepo';
if(w.top!==w.self || w[INSTANCE] || doc.getElementById('gogatki-clan-depo'))return;
let saved;try{saved=GM_getValue(KEY,{})}catch{}
const state={right:20,top:200,collapsed:true,sortBy:'name'};
for(const name of ['right','top'])if(Number.isFinite(saved?.[name]))state[name]=saved[name];
if(typeof saved?.collapsed==='boolean')state.collapsed=saved.collapsed;
if(['name','type','level','rarity'].includes(saved?.sortBy))state.sortBy=saved.sortBy;
const host=doc.createElement('div');host.id='gogatki-clan-depo';host.style.cssText='position:fixed;z-index:2147483000';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
 :host{all:initial;font:12px/1.4 Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box;font-family:Arial,sans-serif;text-shadow:none}[hidden]{display:none!important}
 .panel{width:242px;max-width:100vw;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
 header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 8px;color:#12c9bd;font-size:12px}
 .gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}svg{display:block;width:18px;height:18px;pointer-events:none}
 :focus-visible{outline:2px solid #12c9bd;outline-offset:-2px}main{padding:8px}p{margin:0 0 7px;font-size:11px;color:#b1c0cb;overflow-wrap:anywhere}label{display:flex;align-items:center;justify-content:space-between;gap:7px;margin:8px 0}
 button,select{font:inherit;color:#c7d0d9;background:#38566c;border:1px solid #6d879a;border-radius:3px;padding:4px;cursor:pointer}select{max-width:160px;background:#252b31}.actions{display:flex;gap:5px;margin:8px 0}.actions button{flex:1}button:disabled,select:disabled{opacity:.5;cursor:default}.operation{margin-top:7px}.notice{color:#ffdc75}
 .collapsed{width:28px;height:28px}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
 </style><section class="panel"><header><strong>Depo klanowe+</strong><button class="gear" type="button" title="Rozwiń lub zwiń do docku" aria-label="Depo klanowe+ — rozwiń lub zwiń"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v3M3 9h18v11H3V9Zm0 4h6m6 0h6M9 10h6v6H9z"/></svg></button></header>
 <main><p>Sortowanie przedmiotów w otwartej zakładce depozytu klanowego.</p><label>Sortuj według<select class="sort-by" aria-label="Sposób sortowania"><option value="name">Nazwy</option><option value="type">Rodzaju</option><option value="level">Poziomu</option><option value="rarity">Rzadkości</option></select></label>
 <p class="depot-info notice"></p><div class="actions"><button class="sort-tab" type="button" disabled>Sortuj zakładkę</button><button class="stop" type="button" hidden>Zatrzymaj</button></div><p class="operation" role="status" aria-live="polite">Gotowy.</p></main></section>`;
const panel=root.querySelector('.panel'), gear=root.querySelector('.gear'), select=root.querySelector('.sort-by'), sortButton=root.querySelector('.sort-tab'), stopButton=root.querySelector('.stop'), info=root.querySelector('.depot-info'), status=root.querySelector('.operation');
select.value=state.sortBy;
let disposed=false,drag=null;
function save(){try{GM_setValue(KEY,{...state})}catch{status.textContent='Nie udało się zapisać ustawień.'}}
function place(){
 if(w.__gogatkiTileDock?.isDocked(host))return;
 state.right=Math.max(0,Math.min(state.right,Math.max(0,w.innerWidth-host.offsetWidth)));
 state.top=Math.max(0,Math.min(state.top,Math.max(0,w.innerHeight-host.offsetHeight)));
 host.style.right=state.right+'px';host.style.top=state.top+'px';
}
function render(){panel.classList.toggle('collapsed',state.collapsed);gear.setAttribute('aria-expanded',String(!state.collapsed));place()}
const sorter=createClanDepotSorter({page:w,onStatus:message=>{status.textContent=message},onBusy:busy=>{select.disabled=busy;stopButton.hidden=!busy;sortButton.disabled=busy;if(!busy)refresh()}});
function refresh(){
 if(disposed || sorter.busy)return;
 try{
  const {visible,range,items}=sorter.inspect();
  const free=(range.xEnd-range.xStart)*(range.yEnd-range.yStart)-items.length;
  info.textContent=`Zakładka ${Number(visible)+1} · przedmiotów: ${items.length} · wolnych pól: ${free}.`;
  info.classList.remove('notice');sortButton.disabled=!items.length;
 }catch(error){info.textContent=error.message;info.classList.add('notice');sortButton.disabled=true}
}
function toggle(){state.collapsed=!state.collapsed;render();if(!state.collapsed)refresh();save()}
gear.addEventListener('click',toggle);gear.addEventListener('contextmenu',event=>{event.preventDefault();toggle()});
select.addEventListener('change',()=>{state.sortBy=select.value;save()});
sortButton.addEventListener('click',()=>sorter.sort(state.sortBy));stopButton.addEventListener('click',()=>sorter.stop());
const header=root.querySelector('header');
header.addEventListener('pointerdown',event=>{
 if(event.button!==0 || event.target.closest('button,[role=button]') || state.collapsed)return;
 drag={x:event.clientX,y:event.clientY,right:state.right,top:state.top};header.setPointerCapture(event.pointerId);
});
header.addEventListener('pointermove',event=>{if(!drag)return;state.right=drag.right+drag.x-event.clientX;state.top=drag.top+event.clientY-drag.y;place()});
function endDrag(){if(drag){drag=null;save()}}
for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,endDrag);
function destroy(event){if(disposed || event?.persisted)return;disposed=true;sorter.destroy();w.clearInterval(timer);w.removeEventListener('resize',render);w.removeEventListener('pagehide',destroy);host.remove();if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE]}
w[INSTANCE]={destroy};doc.body.append(host);render();refresh();
const timer=w.setInterval(()=>{if(!state.collapsed)refresh()},750);
w.addEventListener('resize',render);w.addEventListener('pagehide',destroy);
