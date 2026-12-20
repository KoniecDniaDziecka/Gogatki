// Depo klanowe+ 1.1.0 — embedded controls; confirmed moves within one tab.
GogatkiRuntime.register({id:'clan-depo',name:'Depo klanowe+',description:'Sortowanie otwartej zakładki depozytu klanowego (NI).',start(){
'use strict';
// Clan-depot adapter based on Gogatki Depo+'s empty-cell sorting planner.
// Protocol and loc=c verified by the user's NI readout. Never crosses tabs.
function createClanDepotSorter({page, onStatus, onBusy}) {
    const doc = page.document;
    let active = null, disposed = false;
    const key = p => `${p.x}:${p.y}`;
    const coordinate = n => n !== null && n !== undefined && n !== '' && Number.isSafeInteger(Number(n)) && Number(n) >= 0;
    const get = (object, name) => typeof object?.get === 'function' ? object.get(name) ?? object.get(String(name)) : object?.[name];
    const entries = object => typeof object?.entries === 'function' ? [...object.entries()] : Object.entries(object || {});
    const inside = (p, r) => p.x >= r.xStart && p.x < r.xEnd && p.y >= r.yStart && p.y < r.yEnd;
    const cells = r => Array.from({length:(r.xEnd-r.xStart)*(r.yEnd-r.yStart)}, (_,i) => ({x:r.xStart+i%(r.xEnd-r.xStart), y:r.yStart+Math.floor(i/(r.xEnd-r.xStart))}));
    function stats(raw) {
        if (raw && typeof raw === 'object') return {...raw};
        return Object.fromEntries(String(raw || '').split(';').filter(Boolean).map(part => {const at=part.indexOf('=');return at<0?[part,true]:[part.slice(0,at),part.slice(at+1)];}));
    }
    function item(raw, fallbackId) {
        if (!raw || typeof raw !== 'object') return null;
        const d=raw.itemData || raw.d || raw, id=Number(d.id ?? fallbackId);
        if (!Number.isSafeInteger(id) || id<=0 || d.del) return null;
        return {id,loc:d.loc,x:coordinate(d.x)?Number(d.x):NaN,y:coordinate(d.y)?Number(d.y):NaN,name:d.name,cl:d.cl,tpl:d.tpl,value:d.value,stat:stats(d.stat)};
    }
    const stamp = items => JSON.stringify(items.map(d=>[d.id,d.loc,d.x,d.y,d.name,d.cl,d.tpl,d.value,Object.entries(d.stat).sort(([a],[b])=>a.localeCompare(b))]).sort((a,b)=>a[0]-b[0]));
    function inspect() {
        if (disposed) throw Error('Dodatek został zatrzymany.');
        const engine=page.Engine, depot=engine?.depo;
        if (!engine) throw Error('Depo klanowe+ działa tylko na NI.');
        const windowNode=[...doc.querySelectorAll('.depo-clan,.clan_depo')].find(n=>n.getClientRects().length && page.getComputedStyle(n).visibility!=='hidden');
        if (!windowNode) throw Error('Otwórz depozyt klanowy.');
        const hero=engine.hero?.d?.id;
        if (!hero) throw Error('Poczekaj na wczytanie postaci.');
        if (typeof depot?.getDepoItemTable!=='function' || typeof depot?.getVisible!=='function' || typeof depot?.getDepoOpenTabs!=='function') throw Error('Poczekaj na dane depozytu.');
        const visible=depot.getVisible(), raw=depot.getDepoOpenTabs()?.getSlotsDataToFindFirstFreeSlot?.(visible);
        if (!raw || !['xStart','xEnd','yStart','yEnd'].every(k=>coordinate(raw[k]))) throw Error('Nie udało się odczytać wymiarów zakładki.');
        const range=Object.fromEntries(['xStart','xEnd','yStart','yEnd'].map(k=>[k,Number(raw[k])]));
        if (range.xEnd<=range.xStart || range.yEnd<=range.yStart || (range.xEnd-range.xStart)*(range.yEnd-range.yStart)>2000) throw Error('Nieprawidłowe wymiary zakładki.');
        const table=depot.getDepoItemTable();
        if (!table || typeof table!=='object') throw Error('Niepełne dane depozytu. Otwórz zakładkę ponownie.');
        const known=new Map();
        let fetched;try{fetched=engine.items?.fetchLocationItems?.('c')}catch{}
        for (const [id,value] of entries(fetched)) {const raw=value?.d || value;if(raw?.loc!=='c' || !inside(raw,range))continue;const d=item(value,id);if(d)known.set(d.id,d);}
        // The native window can retain nodes belonging to other loaded tabs.
        for (const node of windowNode.querySelectorAll('.item')) {
            let d;try {const raw=page.jQuery?.(node)?.data?.('item');if(raw?.loc==='c' && inside(raw,range))d=item(raw);} catch {}
            if (d?.loc==='c' && !known.has(d.id)) known.set(d.id,d);
        }
        const items=[], ids=new Set();
        for (const point of cells(range)) {
            const rawCell=get(get(table,point.x),point.y), contents=entries(rawCell);
            if (contents.length>1) throw Error('Kilka przedmiotów zajmuje jedno pole. Odśwież zakładkę.');
            for (const [id,value] of contents) {
                const tableItem=item(value,id);
                let native;try{native=item(engine.items?.getItemById?.(id),id)}catch{}
                const d=native || known.get(Number(id)) || tableItem;
                if (!d || d.loc!=='c' || d.id!==Number(id) || d.x!==point.x || d.y!==point.y || ids.has(d.id) || typeof d.name!=='string') throw Error('Niepełne lub zmienione dane przedmiotów. Otwórz zakładkę ponownie.');
                if (tableItem && (tableItem.id!==d.id || tableItem.loc && tableItem.loc!=='c' || Number.isFinite(tableItem.x) && tableItem.x!==d.x || Number.isFinite(tableItem.y) && tableItem.y!==d.y)) throw Error('Dane pozycji nie są jeszcze spójne. Poczekaj chwilę.');
                items.push(d);ids.add(d.id);
            }
        }
        for (const d of known.values()) if (inside(d,range) && !ids.has(d.id)) throw Error('Niepełna lista przedmiotów w zakładce. Otwórz ją ponownie.');
        const clan=engine.hero?.d?.clan;
        return {engine,depot,windowNode,hero:String(hero),clan:JSON.stringify(clan && typeof clan==='object' ? [clan.id,clan.name] : clan ?? ''),visible,range,items};
    }
    function ordered(items, options) {
        const compare=new Intl.Collator('pl',{numeric:true,sensitivity:'base'}).compare;
        const rarities={common:1,unique:2,heroic:3,upgraded:4,legendary:5}, num=n=>Number.isFinite(Number(n))?Number(n):0;
        function criterion(a,b,mode,direction) {
            const value=mode==='type'?num(a.cl)-num(b.cl):mode==='level'?num(a.stat.lvl)-num(b.stat.lvl):mode==='rarity'?(rarities[a.stat.rarity]||0)-(rarities[b.stat.rarity]||0):mode==='amount'?num(a.stat.amount ?? a.stat.ammo ?? 1)-num(b.stat.amount ?? b.stat.ammo ?? 1):mode==='value'?num(a.value)-num(b.value):mode==='name'?compare(a.name,b.name):0;
            return direction==='desc'?-value:value;
        }
        return [...items].sort((a,b)=>criterion(a,b,options.primary,options.primaryDirection) || criterion(a,b,options.secondary,options.secondaryDirection) || compare(a.name,b.name) || a.y-b.y || a.x-b.x || a.id-b.id);
    }
    function plan(snapshot, options) {
        const slots=cells(snapshot.range), sorted=ordered(snapshot.items,options);
        const targets=new Map(sorted.map((d,i)=>[d.id,slots[i]]));
        const positions=new Map(snapshot.items.map(d=>[d.id,{x:d.x,y:d.y}]));
        const occupied=new Map(snapshot.items.map(d=>[key(d),d.id]));
        const reserved=new Set([...targets.values()].map(key)), steps=[];
        function move(id,to) {
            const from=positions.get(id);
            if (!inside(from,snapshot.range) || !inside(to,snapshot.range) || occupied.has(key(to))) throw Error('Pole docelowe nie jest wolne w otwartej zakładce.');
            steps.push({id,from:{...from},to:{...to}});occupied.delete(key(from));occupied.set(key(to),id);positions.set(id,{...to});
        }
        for(let i=0;i<=targets.size*3+1;i++) {
            const pending=[...targets].filter(([id,to])=>key(positions.get(id))!==key(to));
            if(!pending.length)return steps;
            const ready=pending.find(([,to])=>!occupied.has(key(to)));
            if(ready){move(...ready);continue;}
            const buffer=slots.find(p=>!occupied.has(key(p)) && !reserved.has(key(p)));
            if(!buffer)throw Error('Do zamiany miejsc potrzebne jest jedno wolne pole w tej zakładce.');
            move(pending[0][0],buffer);
        }
        throw Error('Nie udało się zaplanować sortowania.');
    }
    function check(run) {
        if (disposed || run.cancelled) throw Error('Sortowanie zatrzymane.');
        if (page.Engine?.lock?.check?.('battle')) throw Error('Rozpoczęła się walka. Sortowanie zatrzymane.');
        const current=inspect(), old=run.initial;
        if(current.engine!==old.engine || current.depot!==old.depot || current.windowNode!==old.windowNode || current.hero!==old.hero || current.clan!==old.clan || current.visible!==old.visible || JSON.stringify(current.range)!==JSON.stringify(old.range)) throw Error('Zmieniono postać, depozyt lub zakładkę. Sortowanie zatrzymane.');
        return current;
    }
    const sleep = ms => new Promise(resolve=>page.setTimeout(resolve,ms));
    async function move(step, run) {
        if(stamp(check(run).items)!==stamp(run.expected))throw Error('Zawartość zakładki zmieniła się. Sortowanie zatrzymane.');
        const expected=run.expected.map(d=>d.id===step.id?{...d,...step.to}:d);
        const beforeStamp=stamp(run.expected), afterStamp=stamp(expected);
        let error=null;
        run.inFlight=true;
        run.lastSentAt=page.performance.now();
        page._g(`clan&a=depo&op=item_move&id=${step.id}&x=${step.to.x}&y=${step.to.y}`, response=>{
            if(response && (response.error || /^(?:error|err|fail)$/i.test(String(response.e)))) error=Error('Gra odrzuciła przeniesienie. Sprawdź uprawnienia do depozytu.');
        });
        const deadline=Date.now()+10000;
        while(true) {
            if(error)throw error;
            const actual=stamp(check(run).items);
            if(actual===afterStamp){run.expected=expected;run.inFlight=false;return;}
            if(actual!==beforeStamp)throw Error('Zawartość zakładki zmieniła się podczas przenoszenia. Sortowanie zatrzymane.');
            if(Date.now()>=deadline)throw Error('Brak potwierdzenia przeniesienia. Żądanie nie będzie ponawiane.');
            await sleep(20);
        }
    }
    async function sort(options) {
        if(active || disposed)return;
        let run;
        try {
            const modes=['name','type','level','rarity','amount','value'];
            if(!options || !modes.includes(options.primary) || options.secondary!=='none' && !modes.includes(options.secondary) || !['asc','desc'].includes(options.primaryDirection) || !['asc','desc'].includes(options.secondaryDirection) || !Number.isInteger(options.delay) || options.delay<0 || options.delay>5000)throw Error('Nieprawidłowe ustawienia sortowania.');
            options={...options};
            const initial=inspect(), steps=plan(initial,options);
            if(!steps.length){onStatus(initial.items.length?'Przedmioty są już posortowane.':'Zakładka jest pusta.');return;}
            if(typeof page._g!=='function')throw Error('Poczekaj na połączenie z grą.');
            run={initial,expected:initial.items,completed:0,cancelled:false,inFlight:false};active=run;onBusy(true);
            for(const step of steps) {
                onStatus(`Sortowanie: ${run.completed}/${steps.length} ruchów.`);
                await move(step,run);run.completed++;
                if(run.completed<steps.length){const pause=options.delay-(page.performance.now()-run.lastSentAt);if(pause>0)await sleep(pause);}
            }
            onStatus(`Zakładka posortowana. Ruchów: ${run.completed}.`);
        } catch(error) {
            if(!disposed)onStatus(`${run?`Wykonano ${run.completed} ruchów. `:''}${error.message}${run?.inFlight?' Wysłane przeniesienie może jeszcze zostać wykonane.':''}`);
        } finally {if(run && active===run){active=null;onBusy(false);}}
    }
    return {inspect,sort,stop(){if(active)active.cancelled=true;},destroy(){disposed=true;if(active)active.cancelled=true;},get busy(){return !!active;}};
}

// Controls live in the clan deposit window, next to the native item grid.
const w=unsafeWindow,doc=w.document,KEY='clan-depo:global:v1',INSTANCE='__gogatkiClanDepo';
if(w.top!==w.self || w[INSTANCE])return;
const modes=['type','rarity','level','name','amount','value'];
let saved;try{saved=GM_getValue(KEY,{})}catch{}
const state={primary:'type',primaryDirection:'asc',secondary:'rarity',secondaryDirection:'asc',delay:100};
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
 #gogatki-clan-depo .clan-status{flex:0 0 100%;font-size:11px;text-align:center;overflow-wrap:anywhere;line-height:1.3;color:var(--cp-text,#ddd)}
 `;
(doc.head||doc.documentElement).append(style);
function save(){try{GM_setValue(KEY,{...state})}catch{say('Nie udało się zapisać ustawień.')}}
function say(message){status=message;const node=host?.querySelector('.clan-status');if(node){node.textContent=message;node.hidden=!message}}
function busy(value){if(!host)return;for(const control of host.querySelectorAll('select,input,.sort-tab,.direction'))control.disabled=value;host.querySelector('.stop').hidden=!value;if(!value)refresh()}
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
 try{const snapshot=sorter.inspect();host.querySelector('.sort-tab').disabled=!snapshot.items.length;host.querySelector('.sort-tab').title=`Sortuj tylko otwartą zakładkę · przedmiotów: ${snapshot.items.length}`}
 catch(error){host.querySelector('.sort-tab').disabled=true;host.querySelector('.sort-tab').title=error.message}
}
function mount(){
 scheduled=null;if(disposed)return;
 const next=w.Engine && [...doc.querySelectorAll('.depo-clan,.clan_depo')].find(node=>node.getClientRects().length && w.getComputedStyle(node).visibility!=='hidden');
 if(!next){if(host){sorter.stop();host.remove();host=null;depot=null}return;}
 if(next===depot && host?.isConnected){refresh();return;}
 if(sorter.busy)sorter.stop();host?.remove();depot=next;
 host=doc.createElement('div');host.id='gogatki-clan-depo';host.className='filter-section gogatki-clan-sort-section';
 const choices=[['type','Typ'],['rarity','Rzadkość'],['level','Poziom'],['name','Nazwa'],['amount','Ilość'],['value','Wartość']].map(([value,label])=>`<option value="${value}">${label}</option>`).join('');
 host.innerHTML=`<select class="sort-by" aria-label="Pierwsze kryterium sortowania">${choices}</select>${button('direction primary-direction','','Pierwsze kryterium — kierunek')}<select class="sort-secondary" aria-label="Drugie kryterium sortowania"><option value="none">Brak</option>${choices}</select>${button('direction secondary-direction','','Drugie kryterium — kierunek')}${button('sort-tab','Sortuj','Sortuj otwartą zakładkę')}${button('stop','Zatrzymaj','Zatrzymaj sortowanie')}${button('clan-settings',icon('<path d="m10 3-.8 3-2.7 1-2.5-.8-2 3.5L4 12l-2 2.3 2 3.5 2.5-.8 2.7 1 .8 3h4l.8-3 2.7-1 2.5.8 2-3.5-2-2.3 2-2.3-2-3.5-2.5.8-2.7-1L14 3h-4Z"/><circle cx="12" cy="12" r="3"/>'),'Ustawienia sortowania')}<div class="clan-options" hidden><label>Przerwa między ruchami (ms)<input class="move-delay default" type="number" min="0" max="5000" step="1" aria-label="Przerwa między ruchami w milisekundach"></label></div><output class="clan-status" aria-live="polite" hidden></output>`;
 host.querySelector('.primary-direction').dataset.direction='primary';host.querySelector('.secondary-direction').dataset.direction='secondary';
 host.querySelector('.sort-by').value=state.primary;host.querySelector('.sort-secondary').value=state.secondary;host.querySelector('.move-delay').value=state.delay;
 for(const [selector,key] of [['.sort-by','primary'],['.sort-secondary','secondary']])host.querySelector(selector).addEventListener('change',event=>{state[key]=event.target.value;save()});
 for(const which of ['primary','secondary']){direction(which);host.querySelector(`[data-direction=${which}]`).addEventListener('click',()=>{const key=which+'Direction';state[key]=state[key]==='asc'?'desc':'asc';direction(which);save()})}
 host.querySelector('.move-delay').addEventListener('change',event=>{const input=event.target,value=Number(input.value);if(!input.value || !input.reportValidity() || !Number.isInteger(value)){input.value=state.delay;return}state.delay=value;save()});
 const settings=host.querySelector('.clan-settings'),options=host.querySelector('.clan-options');settings.setAttribute('aria-expanded','false');settings.setAttribute('aria-label','Ustawienia sortowania');
 settings.addEventListener('click',()=>{options.hidden=!options.hidden;settings.setAttribute('aria-expanded',String(!options.hidden))});
 host.querySelector('.sort-tab').addEventListener('click',()=>{options.hidden=true;settings.setAttribute('aria-expanded','false');sorter.sort({...state})});
 host.querySelector('.stop').hidden=!sorter.busy;host.querySelector('.stop').addEventListener('click',()=>sorter.stop());
 for(const type of ['pointerdown','mousedown','contextmenu'])host.addEventListener(type,event=>event.stopPropagation());
 const grid=next.querySelector('.item-section');if(grid)grid.before(host);else next.prepend(host);
 say(status);busy(sorter.busy);refresh();
}
function schedule(){if(!disposed && scheduled===null)scheduled=w.setTimeout(mount,0)}
const observer=new w.MutationObserver(records=>{if(records.some(record=>!host?.contains(record.target) && [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1)))schedule()});
observer.observe(doc.documentElement,{childList:true,subtree:true});
const timer=w.setInterval(mount,750);
function destroy(event){if(disposed || event?.persisted)return;disposed=true;sorter.destroy();observer.disconnect();w.clearInterval(timer);w.clearTimeout(scheduled);host?.remove();style.remove();w.removeEventListener('pagehide',destroy);if(w[INSTANCE]?.destroy===destroy)delete w[INSTANCE]}
w[INSTANCE]={destroy};w.addEventListener('pagehide',destroy);mount();

}});
