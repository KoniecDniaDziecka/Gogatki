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
        return {id,loc:d.loc,st:Number(d.st || 0),x:coordinate(d.x)?Number(d.x):NaN,y:coordinate(d.y)?Number(d.y):NaN,name:d.name,cl:d.cl,tpl:d.tpl,value:d.value,stat:stats(d.stat)};
    }
    const stamp = items => JSON.stringify(items.map(d=>[d.id,d.loc,d.st,d.x,d.y,d.name,d.cl,d.tpl,d.value,Object.entries(d.stat).map(([k,v])=>[k,String(v)]).sort(([a],[b])=>a.localeCompare(b))]).sort((a,b)=>a[0]-b[0]));
    function inspect(selectedRange) {
        if (disposed) throw Error('Dodatek został zatrzymany.');
        const engine=page.Engine, depot=engine?.depo;
        if (!engine) throw Error('Depo klanowe+ działa tylko na NI.');
        const windowNode=[...doc.querySelectorAll('.depo-clan,.clan_depo')].find(n=>n.getClientRects().length && page.getComputedStyle(n).visibility!=='hidden');
        if (!windowNode) throw Error('Otwórz depozyt klanowy.');
        const hero=engine.hero?.d?.id;
        if (!hero) throw Error('Poczekaj na wczytanie postaci.');
        if (typeof depot?.getDepoItemTable!=='function' || typeof depot?.getVisible!=='function' || typeof depot?.getDepoOpenTabs!=='function') throw Error('Poczekaj na dane depozytu.');
        const visible=depot.getVisible(), raw=selectedRange || depot.getDepoOpenTabs()?.getSlotsDataToFindFirstFreeSlot?.(visible);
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
        if(active || transfers.busy || disposed)return;
        if(options?.allTabs)return transfers.sort(options);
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
    const transfers=createClanDepotTransfers({page,inspect,item,stamp,ordered,cells,inside,onStatus,onBusy});
    return {inspect,sort,merge(options){if(!active && !disposed)return transfers.merge(options)},deposits:transfers.deposits,isBagOperationBusy:()=>transfers.busy,stop(){if(active)active.cancelled=true;transfers.stop()},destroy(){disposed=true;if(active)active.cancelled=true;transfers.destroy()},get busy(){return !!active || transfers.busy;}};
}
