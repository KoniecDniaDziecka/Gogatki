// Clan item_get/item_put + coordinates confirmed by the user's NI readout.
// Ordinary bag coordinates (7 columns, 6 rows per bag; equipped st=20..22)
// follow Gargonem's findFreeSlotForItem. No key bag or unrelated bag stacks.
function createClanDepotTransfers({page,inspect,item,stamp,ordered,cells,inside,onStatus,onBusy}) {
    let active=null,disposed=false,previousLocations=null;
    const sleep=ms=>new Promise(resolve=>page.setTimeout(resolve,ms));
    const pointKey=p=>`${p.x}:${p.y}`;
    function bagItems() {
        const raw=page.Engine?.items?.fetchLocationItems?.('g');
        if(!raw || typeof raw!=='object')throw Error('Nie udało się odczytać przedmiotów w torbie.');
        const entries=typeof raw.entries==='function'?[...raw.entries()]:Object.entries(raw);
        const items=entries.map(([id,value])=>item(value,id)).filter(d=>d?.loc==='g');
        if(items.some(d=>!Number.isSafeInteger(d.st) || d.st===0 && (!Number.isSafeInteger(d.x) || !Number.isSafeInteger(d.y))))throw Error('Niepełne dane pozycji przedmiotów w torbie.');
        return items;
    }
    function freeBagSlot(subject, bags=bagItems()) {
        const free=Number(page.Engine?.heroEquipment?.getFreeSlots?.());
        if(!Number.isSafeInteger(free) || free<1)throw Error('Brak wolnego miejsca w torbie.');
        for(let index=0;index<3;index++) {
            const definition=bags.find(d=>d.st===20+index),capacity=Number(definition?.stat.bag);
            if(!Number.isInteger(capacity) || capacity<1 || capacity>42)continue;
            const allowed=String(definition.stat.btype || '').split(',').filter(Boolean).map(Number);
            if(allowed.length && !allowed.includes(Number(subject.cl)))continue;
            for(let slot=0;slot<capacity;slot++) {
                const point={x:slot%7,y:index*6+Math.floor(slot/7)};
                if(!bags.some(d=>d.st===0 && d.x===point.x && d.y===point.y))return point;
            }
        }
        throw Error('Brak potwierdzonego wolnego pola w zwykłych torbach.');
    }
    function assertContext(run, allowCancel=false) {
        if(disposed || run.cancelled && !allowCancel)throw Error('Operacja zatrzymana.');
        if(page.Engine?.lock?.check?.('battle'))throw Error('Rozpoczęła się walka.');
        if(page.__gogatkiStosPlus?.busy)throw Error('Poczekaj na zakończenie działania Stos+.');
        const now=inspect(), old=run.initial;
        if(now.engine!==old.engine || now.depot!==old.depot || now.windowNode!==old.windowNode || now.hero!==old.hero || now.clan!==old.clan || now.visible!==run.tab)throw Error('Zmieniono postać, depozyt lub zakładkę.');
        const known=run.tabs.find(tab=>tab.index===run.tab);
        if(known && JSON.stringify(now.range)!==JSON.stringify(known.range))throw Error('Zmieniono wymiary zakładki.');
        return now;
    }
    async function selectTab(run, index) {
        assertContext(run);
        if(run.tab===index)return;
        const card=run.initial.windowNode.querySelector(`.cards-menu .card[data-tab-number="${index+1}"]`);
        if(!card || card.classList.contains('disabled'))throw Error('Zakładka nie jest dostępna.');
        // The native click loads the tab through the game's own API.
        run.tab=index;card.click();const end=Date.now()+10000;
        while(true) {
            if(disposed || run.cancelled)throw Error('Operacja zatrzymana.');
            const current=inspect();
            if(current.visible===index && !card.classList.contains('not-loaded-items')){assertContext(run);return;}
            if(current.visible!==index && current.visible!==run.lastTab)throw Error('Zmieniono zakładkę poza operacją.');
            if(Date.now()>end)throw Error('Nie udało się wczytać zakładki.');
            await sleep(50);
        }
    }
    async function scan(run, allTabs) {
        const first=run.initial;
        let indices=[first.visible];
        if(allTabs) {
            const count=Number(first.depot.getAmountCards?.());
            if(!Number.isInteger(count) || count<1 || count>30)throw Error('Nie udało się odczytać liczby zakładek.');
            indices=Array.from({length:count},(_,i)=>i);
        }
        for(const index of indices) {
            run.lastTab=run.tab;await selectTab(run,index);
            const before=inspect();await sleep(60);const after=assertContext(run);
            if(stamp(before.items)!==stamp(after.items))throw Error('Zawartość zmieniła się podczas odczytu zakładek.');
            run.tabs.push({index,range:after.range});
        }
        run.expected=snapshot(run);
        run.originalIds=new Set(run.expected.filter(d=>d.loc==='c').map(d=>d.id));
    }
    function snapshot(run) {
        assertContext(run);
        const items=run.tabs.flatMap(tab=>inspect(tab.range).items);
        if(new Set(items.map(d=>d.id)).size!==items.length)throw Error('Zakładki mają niespójne dane przedmiotów.');
        return [...items,...bagItems()];
    }
    function assertItems(run) {
        const current=snapshot(run);
        if(stamp(current)!==stamp(run.expected))throw Error('Ktoś zmienił zawartość depozytu lub torby.');
        return current;
    }
    function tabOf(run, point) {
        const tab=run.tabs.find(tab=>inside(point,tab.range));
        if(!tab)throw Error('Pole poza wybranymi zakładkami.');
        return tab.index;
    }
    async function activate(run,index) {
        assertItems(run);run.lastTab=run.tab;await selectTab(run,index);assertItems(run);
    }
    async function request(run, query, expected) {
        assertItems(run);
        const wait=run.delay-(page.performance.now()-run.lastSentAt);
        if(wait>0)await sleep(wait);
        assertItems(run);
        const beforeStamp=stamp(run.expected),afterStamp=stamp(expected);
        let error=null;run.inFlight=true;run.lastSentAt=page.performance.now();
        page._g(query,response=>{if(response && (response.error || /^(?:error|err|fail)$/i.test(String(response.e))))error=Error('Gra odrzuciła operację. Sprawdź uprawnienia do depozytu.');});
        const deadline=Date.now()+10000;
        while(true) {
            if(error)throw error;
            const actual=stamp(snapshot(run));
            if(actual===afterStamp){run.expected=expected;run.inFlight=false;run.requests++;return;}
            if(actual!==beforeStamp)throw Error('Gra zmieniła przedmioty inaczej niż oczekiwano.');
            if(Date.now()>=deadline)throw Error('Brak potwierdzenia. Żądanie nie będzie ponawiane.');
            await sleep(20);
        }
    }
    async function take(run,id) {
        const d=run.expected.find(d=>d.id===id);
        if(!d || d.loc!=='c')throw Error('Przedmiot nie znajduje się w depozycie.');
        await activate(run,tabOf(run,d));
        const to=freeBagSlot(d,run.expected.filter(d=>d.loc==='g'));
        const expected=run.expected.map(d=>d.id===id?{...d,loc:'g',st:0,...to}:d);
        await request(run,`clan&a=depo&op=item_get&id=${id}&x=${to.x}&y=${to.y}`,expected);
    }
    async function put(run,id,to) {
        const d=run.expected.find(d=>d.id===id);
        if(!d || d.loc!=='g' || !run.originalIds.has(id) || run.expected.some(d=>d.loc==='c' && pointKey(d)===pointKey(to)))throw Error('Pole docelowe nie jest wolne lub przedmiot nie należy do tej operacji.');
        await activate(run,tabOf(run,to));
        await request(run,`clan&a=depo&op=item_put&id=${id}&x=${to.x}&y=${to.y}`,run.expected.map(d=>d.id===id?{...d,loc:'c',...to}:d));
    }
    async function sortAll(run,options) {
        const subjects=run.expected.filter(d=>d.loc==='c'),slots=run.tabs.flatMap(tab=>cells(tab.range));
        const targets=new Map(ordered(subjects,options).map((d,i)=>[d.id,slots[i]]));
        for(let guard=0;guard<=subjects.length*3+1;guard++) {
            assertItems(run);
            const pending=[...targets].filter(([id,to])=>{const d=run.expected.find(d=>d.id===id);return d.loc!=='c' || pointKey(d)!==pointKey(to)});
            if(!pending.length)return;
            const ready=pending.find(([,to])=>!run.expected.some(d=>d.loc==='c' && pointKey(d)===pointKey(to)));
            if(!ready){const [id]=pending.find(([id])=>run.expected.find(d=>d.id===id).loc==='c') || [];if(!id)throw Error('Nie udało się zaplanować zamiany.');await take(run,id);continue;}
            const [id,to]=ready,d=run.expected.find(d=>d.id===id);
            if(d.loc==='c' && tabOf(run,d)===tabOf(run,to)) {
                await activate(run,tabOf(run,d));await request(run,`clan&a=depo&op=item_move&id=${id}&x=${to.x}&y=${to.y}`,run.expected.map(d=>d.id===id?{...d,...to}:d));
            } else {if(d.loc==='c')await take(run,id);await put(run,id,to);}
            onStatus(`Sortowanie zakładek: ${run.requests} ruchów.`);
        }
        throw Error('Nie udało się zakończyć sortowania.');
    }
    function mergeInfo(d) {
        let exclusions='Zwój Czerwonego Smoka\nZwój zbiega';try{const saved=GM_getValue('stos-plus:global:v1',{});if(typeof saved?.excludedNames==='string')exclusions=saved.excludedNames}catch{}
        const name=s=>String(s || '').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pl');
        if(exclusions.split(/\r?\n/).some(s=>name(s)===name(d.name)))return null;
        const field=d.stat.amount!==undefined?'amount':d.stat.ammo!==undefined?'ammo':null,amount=Number(d.stat[field]),capacity=Number(d.stat.capacity);
        if(!field || !d.tpl || !Number.isSafeInteger(amount) || !Number.isSafeInteger(capacity) || amount<=0 || amount>=capacity)return null;
        const rest=Object.entries(d.stat).filter(([k])=>k!=='amount' && k!=='ammo').map(([k,v])=>[k,String(v)]).sort(([a],[b])=>a.localeCompare(b));
        return {d,field,amount,capacity,key:JSON.stringify([d.tpl,d.cl,d.name,field,rest])};
    }
    async function mergeStacks(run,options) {
        let count=0;
        for(let guard=0;guard<2000;guard++) {
            assertItems(run);
            const eligible=run.expected.filter(d=>d.loc==='c').map(mergeInfo).filter(Boolean);
            const source=eligible.sort((a,b)=>a.amount-b.amount).find(a=>(!options.sourceIds || options.sourceIds.includes(a.d.id)) && eligible.some(b=>a.d.id!==b.d.id && a.key===b.key));
            const target=source && eligible.filter(b=>source.d.id!==b.d.id && source.key===b.key).sort((a,b)=>b.amount-a.amount)[0];
            if(!source || !target)return count;
            const from={x:source.d.x,y:source.d.y},to={x:target.d.x,y:target.d.y};
            onStatus(`Łączenie: ${source.d.name}…`);
            await take(run,source.d.id);await take(run,target.d.id);
            const b=run.expected.find(d=>d.id===target.d.id),moved=Math.min(source.amount,target.capacity-target.amount),left=source.amount-moved;
            const expected=run.expected.flatMap(d=>d.id===source.d.id?left?[{...d,stat:{...d.stat,[source.field]:String(left)}}]:[]:[d.id===target.d.id?{...d,stat:{...d.stat,[target.field]:String(target.amount+moved)}}:d]);
            await request(run,`moveitem&id=${source.d.id}&st=0&x=${b.x}&y=${b.y}`,expected);
            await put(run,target.d.id,to);if(left)await put(run,source.d.id,from);count++;
        }
        throw Error('Przekroczono limit operacji łączenia.');
    }
    async function execute(kind,options) {
        if(active || disposed)return;
        let run;
        try {
            if(!Number.isInteger(options.delay) || options.delay<0 || options.delay>5000)throw Error('Nieprawidłowa przerwa między ruchami.');
            const initial=inspect(),free=Number(page.Engine?.heroEquipment?.getFreeSlots?.());
            if(!Number.isSafeInteger(free) || free<2)throw Error('Potrzebne są dwa wolne pola w zwykłych torbach.');
            if(typeof page._g!=='function')throw Error('Poczekaj na połączenie z grą.');
            run={initial,tab:initial.visible,lastTab:initial.visible,tabs:[],expected:[],originalIds:new Set(),delay:options.delay,lastSentAt:-Infinity,requests:0,cancelled:false,inFlight:false};active=run;onBusy(true);
            await scan(run,options.allTabs===true);
            if(kind==='sort'){await sortAll(run,options);onStatus(`Zakładki posortowane. Ruchów: ${run.requests}.`);}
            else {const count=await mergeStacks(run,options);onStatus(count?`Połączono par stosów: ${count}. Przedmioty odłożone do depozytu.`:'Brak pasujących niepełnych stosów do połączenia.');}
        } catch(error) {
            if(!disposed){let staged=[];try{staged=bagItems().filter(d=>run?.originalIds.has(d.id)).map(d=>d.name)}catch{}
                onStatus(`${error.message}${staged.length?' W torbie pozostały: '+staged.join(', ')+'.':''}${run?.inFlight?' Wysłane przeniesienie może jeszcze zostać wykonane. Sprawdź torbę.':''}`);}
        } finally {if(run && active===run){active=null;onBusy(false);}}
    }
    function deposits() {
        const map=new Map();
        for(const loc of ['g','c']){const raw=page.Engine?.items?.fetchLocationItems?.(loc);const entries=typeof raw?.entries==='function'?[...raw.entries()]:Object.entries(raw || {});for(const [id,value]of entries){const d=value?.d || value;if(d?.loc===loc)map.set(Number(d.id ?? id),loc);}}
        const ids=previousLocations?[...map].filter(([id,loc])=>loc==='c' && previousLocations.get(id)==='g').map(([id])=>id):[];previousLocations=map;return ids;
    }
    return {sort:options=>execute('sort',options),merge:options=>execute('merge',options),deposits,stop(){if(active)active.cancelled=true},destroy(){disposed=true;if(active)active.cancelled=true},get busy(){return !!active}};
}
