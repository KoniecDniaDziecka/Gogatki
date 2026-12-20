// Controls live in the clan deposit window, next to the native item grid.
const w=unsafeWindow,doc=w.document,KEY='clan-depo:global:v1',INSTANCE='__gogatkiClanDepo';
if(w.top!==w.self || w[INSTANCE])return;
const modes=['type','rarity','level','name','amount','value'];
let saved;try{saved=GM_getValue(KEY,{})}catch{}
const state={primary:'type',primaryDirection:'asc',secondary:'rarity',secondaryDirection:'asc',delay:100,allTabs:false,autoMerge:false};
for(const key of ['allTabs','autoMerge'])if(typeof saved?.[key]==='boolean')state[key]=saved[key];
if(modes.includes(saved?.primary))state.primary=saved.primary;
else if(modes.includes(saved?.sortBy)){state.primary=saved.sortBy;if(['level','rarity'].includes(saved.sortBy))state.primaryDirection='desc';}
if(modes.includes(saved?.secondary) || saved?.secondary==='none')state.secondary=saved.secondary;
for(const key of ['primaryDirection','secondaryDirection'])if(['asc','desc'].includes(saved?.[key]))state[key]=saved[key];
if(Number.isInteger(saved?.delay) && saved.delay>=0 && saved.delay<=5000)state.delay=saved.delay;
let host=null,depot=null,disposed=false,scheduled=null,status='';
const style=doc.createElement('style');style.dataset.gogatkiClanDepo='';
style.textContent=`
 .depo-clan:has(#gogatki-clan-depo) .ml-sort-section,.clan_depo:has(#gogatki-clan-depo) .ml-sort-section{display:none!important}
 #gogatki-clan-depo{position:relative;z-index:5;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;padding:5px 4px;box-sizing:border-box;font:12px/1.3 Arial,sans-serif;color:var(--cp-text,#ddd)}
 #gogatki-clan-depo *{box-sizing:border-box;text-shadow:none}
 #gogatki-clan-depo [hidden]{display:none!important}
 #gogatki-clan-depo button,#gogatki-clan-depo select,#gogatki-clan-depo input{font:inherit;color:inherit;line-height:normal}
 #gogatki-clan-depo select{height:25px;width:94px;max-width:27vw;padding:2px;background:var(--cp-panel,#252b31);border:1px solid var(--cp-line,#668298);border-radius:3px;color-scheme:dark;cursor:pointer}
 #gogatki-clan-depo button{height:25px;min-width:24px;padding:0 6px;cursor:pointer;position:relative;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}
 #gogatki-clan-depo button .label{position:relative;display:flex;align-items:center;justify-content:center;padding:0}
 #gogatki-clan-depo button:disabled,#gogatki-clan-depo select:disabled{opacity:.5;cursor:default}
 #gogatki-clan-depo svg{display:block;width:14px;height:14px;pointer-events:none}
 #gogatki-clan-depo :focus-visible{outline:2px solid var(--cp-cyan,#12c9bd);outline-offset:1px}
 #gogatki-clan-depo .clan-options{position:absolute;right:4px;top:100%;z-index:10;min-width:220px;padding:8px;background:var(--cp-panel,#252b31);border:1px solid var(--cp-line,#668298);border-radius:3px;color:var(--cp-text,#ddd);text-align:left}
 #gogatki-clan-depo .clan-options label{display:flex;align-items:center;gap:6px;justify-content:space-between;font-size:11px}
 #gogatki-clan-depo .clan-options input{width:65px;padding:3px;background:var(--cp-bg,#171b20);border:1px solid var(--cp-line,#668298);border-radius:3px}
 #gogatki-clan-depo .clan-options .clan-check{justify-content:flex-start;margin-top:8px;max-width:275px}
 #gogatki-clan-depo .clan-options input[type=checkbox]{appearance:auto;accent-color:var(--cp-cyan,#719b35);width:14px;height:14px;flex:none;margin:0;padding:0}
 #gogatki-clan-depo .clan-status{flex:0 0 100%;font-size:11px;text-align:center;overflow-wrap:anywhere;line-height:1.3;color:var(--cp-text,#ddd)}
 `;
(doc.head||doc.documentElement).append(style);
function save(){try{GM_setValue(KEY,{...state})}catch{say('Nie udało się zapisać ustawień.')}}
function say(message){status=message;const node=host?.querySelector('.clan-status');if(node){node.textContent=message;node.hidden=!message}}
function busy(value){if(!host)return;for(const control of host.querySelectorAll('select,input,.sort-tab,.merge,.direction'))control.disabled=value;host.querySelector('.stop').hidden=!value;host.querySelector('.sort-tab').hidden=value;host.querySelector('.merge').hidden=value;if(!value){try{sorter.deposits()}catch{}refresh()}}
const sorter=createClanDepotSorter({page:w,onStatus:say,onBusy:busy});
const icon=paths=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const button=(cls,label,title)=>`<button type="button" class="bck button small green ${cls}" title="${title}"><span class="background"></span><span class="label">${label}</span></button>`;
function direction(which){
 const name=which+'Direction',control=host.querySelector(`[data-direction=${which}]`),ascending=state[name]==='asc';
 control.querySelector('.label').innerHTML=icon(ascending?'<path d="m6 15 6-6 6 6"/>':'<path d="m6 9 6 6 6-6"/>');
 control.title=`${which==='primary'?'Pierwsze':'Drugie'} kryterium: ${ascending?'rosnąco':'malejąco'}`;control.setAttribute('aria-label',control.title);
}
function refresh(){
 if(!host || disposed || sorter.busy)return;
 try{const snapshot=sorter.inspect();for(const control of host.querySelectorAll('.sort-tab,.merge'))control.disabled=!state.allTabs && !snapshot.items.length;host.querySelector('.sort-tab').title=state.allTabs?'Sortuj wszystkie zakładki przez torbę':`Sortuj tylko otwartą zakładkę · przedmiotów: ${snapshot.items.length}`}
 catch(error){for(const control of host.querySelectorAll('.sort-tab,.merge')){control.disabled=true;control.title=error.message}}
}
function mount(){
 scheduled=null;if(disposed)return;
 const next=w.Engine && [...doc.querySelectorAll('.depo-clan,.clan_depo')].find(node=>node.getClientRects().length && w.getComputedStyle(node).visibility!=='hidden');
 if(!next){if(host){sorter.stop();host.remove();host=null;depot=null}return;}
 if(next===depot && host?.isConnected){refresh();return;}
 if(sorter.busy)sorter.stop();host?.remove();depot=next;
 host=doc.createElement('div');host.id='gogatki-clan-depo';host.className='filter-section gogatki-clan-sort-section';
 const choices=[['type','Typ'],['rarity','Rzadkość'],['level','Poziom'],['name','Nazwa'],['amount','Ilość'],['value','Wartość']].map(([value,label])=>`<option value="${value}">${label}</option>`).join('');
 host.innerHTML=`${button('merge','Połącz','Połącz zgodne stosy przez torbę')}<select class="sort-by" aria-label="Pierwsze kryterium sortowania">${choices}</select>${button('direction primary-direction','','Pierwsze kryterium — kierunek')}<select class="sort-secondary" aria-label="Drugie kryterium sortowania"><option value="none">Brak</option>${choices}</select>${button('direction secondary-direction','','Drugie kryterium — kierunek')}${button('sort-tab','Sortuj','Sortuj otwartą zakładkę')}${button('stop','Zatrzymaj','Zatrzymaj sortowanie')}${button('clan-settings',icon('<path d="m10 3-.8 3-2.7 1-2.5-.8-2 3.5L4 12l-2 2.3 2 3.5 2.5-.8 2.7 1 .8 3h4l.8-3 2.7-1 2.5.8 2-3.5-2-2.3 2-2.3-2-3.5-2.5.8-2.7-1L14 3h-4Z"/><circle cx="12" cy="12" r="3"/>'),'Ustawienia sortowania')}<div class="clan-options" hidden><label>Przerwa między ruchami (ms)<input class="move-delay default" type="number" min="0" max="5000" step="1" aria-label="Przerwa między ruchami w milisekundach"></label><label class="clan-check"><input type="checkbox" class="all-tabs">Wszystkie zakładki (przez torbę)</label><label class="clan-check"><input type="checkbox" class="auto-merge">Łącz automatycznie po wrzuceniu</label></div><output class="clan-status" aria-live="polite" hidden></output>`;
 host.querySelector('.primary-direction').dataset.direction='primary';host.querySelector('.secondary-direction').dataset.direction='secondary';
 host.querySelector('.sort-by').value=state.primary;host.querySelector('.sort-secondary').value=state.secondary;host.querySelector('.move-delay').value=state.delay;
 for(const [selector,key] of [['.sort-by','primary'],['.sort-secondary','secondary']])host.querySelector(selector).addEventListener('change',event=>{state[key]=event.target.value;save()});
 for(const which of ['primary','secondary']){direction(which);host.querySelector(`[data-direction=${which}]`).addEventListener('click',()=>{const key=which+'Direction';state[key]=state[key]==='asc'?'desc':'asc';direction(which);save()})}
 host.querySelector('.move-delay').addEventListener('change',event=>{const input=event.target,value=Number(input.value);if(!input.value || !input.reportValidity() || !Number.isInteger(value)){input.value=state.delay;return}state.delay=value;save()});
 const settings=host.querySelector('.clan-settings'),options=host.querySelector('.clan-options');settings.setAttribute('aria-expanded','false');settings.setAttribute('aria-label','Ustawienia sortowania');
 settings.addEventListener('click',()=>{options.hidden=!options.hidden;settings.setAttribute('aria-expanded',String(!options.hidden))});
 host.querySelector('.sort-tab').addEventListener('click',()=>{options.hidden=true;settings.setAttribute('aria-expanded','false');sorter.sort({...state})});
 host.querySelector('.merge').addEventListener('click',()=>{options.hidden=true;settings.setAttribute('aria-expanded','false');sorter.merge({...state})});
 for(const [selector,key] of [['.all-tabs','allTabs'],['.auto-merge','autoMerge']]){const input=host.querySelector(selector);input.checked=state[key];input.addEventListener('change',()=>{state[key]=input.checked;save();refresh()})}
 host.querySelector('.stop').hidden=!sorter.busy;host.querySelector('.stop').addEventListener('click',()=>sorter.stop());
 for(const type of ['pointerdown','mousedown','contextmenu'])host.addEventListener(type,event=>event.stopPropagation());
 const grid=next.querySelector('.item-section');if(grid)grid.before(host);else next.prepend(host);
 say(status);busy(sorter.busy);refresh();
}
function schedule(){if(!disposed && scheduled===null)scheduled=w.setTimeout(mount,0)}
const observer=new w.MutationObserver(records=>{if(records.some(record=>!host?.contains(record.target) && [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1)))schedule()});
observer.observe(doc.documentElement,{childList:true,subtree:true});
const timer=w.setInterval(mount,750);
const autoTimer=w.setInterval(()=>{if(!host || disposed || sorter.busy)return;try{const ids=sorter.deposits();if(state.autoMerge && ids.length)sorter.merge({...state,sourceIds:ids})}catch{}},250);
function destroy(event){if(disposed || event?.persisted)return;disposed=true;sorter.destroy();observer.disconnect();w.clearInterval(timer);w.clearInterval(autoTimer);w.clearTimeout(scheduled);host?.remove();style.remove();w.removeEventListener('pagehide',destroy);if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE]}
w[INSTANCE]={destroy,isBagOperationBusy:sorter.isBagOperationBusy};w.addEventListener('pagehide',destroy);mount();
