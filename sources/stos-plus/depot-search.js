// Search, item icons and group withdrawal adapted from the earlier Gogatki Depo+.
function createStosDepotSearch({page, mount, bagItems, cachedItems, deleted, info, statsOf, normalizeName, isExcluded, isCollapsed, identity, canStart, onBusy, place}) {
    const doc = page.document;
    const section = doc.createElement('details'); section.className = 'depot-search';
    section.open = true;
    section.innerHTML = `<summary>Depozyt — wyszukiwanie i stosy</summary>
        <button type="button" class="depot-scan">Sprawdź depozyt</button>
        <button type="button" class="depot-stop" hidden>Stop wyjmowania</button>
        <p class="depot-operation" aria-live="polite" hidden></p>
        <label class="depot-query">Szukaj w depozycie<input type="search" maxlength="120" placeholder="Nazwa przedmiotu"></label>
        <label><input type="checkbox" class="depot-exact"> Tylko identyczne właściwości</label>
        <label><input type="checkbox" class="depot-matches"> Tylko do połączenia</label>
        <p class="depot-status" aria-live="polite">Otwórz depozyt i kliknij „Sprawdź depozyt”.</p>
        <small>PPM na grupie: wyjmij przedmioty. Z filtrem: tylko pasujące stosy. Wyniki obejmują wczytane zakładki. Brakującą zakładkę otwórz i sprawdź ponownie. Bez wpisanej nazwy: duplikaty i stosy do połączenia.</small>
        <div class="depot-results"></div>`;
    mount.append(section);
    const query = section.querySelector('input[type=search]'), exact = section.querySelector('.depot-exact');
    const matches = section.querySelector('.depot-matches'), results = section.querySelector('.depot-results'), status = section.querySelector('.depot-status');
    // Retain the old search preferences without modifying MargoLab's settings.
    let saved;
    try { saved = GM_getValue('stos-plus:depot-search:v1', null) ?? GM_getValue('depo-plus:global:v1', {}); } catch {}
    exact.checked = saved?.exact === true; matches.checked = saved?.onlyMergeable === true;
    let scanned = false, dirty = false, timer = null, disposed = false, snapshot = null, inventory = [], grouped = null;
    const operation=section.querySelector('.depot-operation'), stopButton=section.querySelector('.depot-stop');
    function say(message){operation.hidden=false;operation.textContent=message;}
    function controls(){
        for(const node of [query,exact,matches,section.querySelector('.depot-scan'),...results.querySelectorAll('.depot-take')])node.disabled=withdrawal.busy;
        stopButton.hidden=!withdrawal.busy;onBusy();
    }
    function readItem(id){
        let native;try{native=page.Engine?.items?.getItemById?.(id) || page.g?.item?.[id];}catch{}
        return data(native || cachedItems().get(id),id);
    }
    const withdrawal=createStosDepotWithdrawal({page,readItem,bagItems,props,statsOf,amount,openDepot,identity,canStart,
        onBusy:controls,onStatus:say,onDone(){if(disposed || !scanned)return;dirty=true;if(visible())scan();}});
    stopButton.addEventListener('click',()=>withdrawal.stop());
    function visible() { return section.open && !isCollapsed(); }
    function openDepot() {
        if ([...doc.querySelectorAll('.depo-clan,.clan_depo')].some(node => node.getClientRects().length && page.getComputedStyle(node).visibility !== 'hidden')) return false;
        if (!page.Engine && page.g?.depo?.vis) return true;
        return [...doc.querySelectorAll('.depo,.depo-window,.depo-wnd,.window-depo,#depo')].some(node => {
            if (node.closest('.depo-clan,.clan_depo')) return false;
            return node.getClientRects().length && page.getComputedStyle(node).visibility !== 'hidden';
        });
    }
    function data(raw, id) {
        if (!raw || typeof raw !== 'object') return null;
        const d = raw.d || raw, item = {...raw, ...d, id:Number(d.id ?? raw.id ?? id)};
        return Number.isSafeInteger(item.id) && item.id > 0 && !deleted.has(item.id) && !item.del ? item : null;
    }
    function readDepot() {
        const map = new Map();
        function collect(raw) {
            if (!raw || typeof raw !== 'object') return false;
            for (const [id, value] of raw instanceof page.Map ? raw : Object.entries(raw)) {
                const item = data(value, id);
                if (item?.loc === 'd') map.set(item.id, item);
            }
            return true;
        }
        let read = false;
        try { read = collect(page.Engine?.items?.fetchLocationItems?.('d')); } catch {}
        if (!read) try { read = collect(page.Engine?.items?.test?.()?.items); } catch {}
        if (!read) collect(page.g?.item);
        for (const [id, cached] of cachedItems()) {
            if (map.has(id) || deleted.has(id)) continue;
            let native;
            try { native = page.Engine?.items?.getItemById?.(id) || page.g?.item?.[id]; } catch {}
            const item = data(native || cached, id);
            if (item?.loc === 'd') map.set(id, item);
        }
        return [...map.values()];
    }
    function props(item) {
        return String(item.stat || '').split(';').filter(p => p && !/^(amount|ammo)=/.test(p)).sort().join(';');
    }
    function groupKey(item) {
        return normalizeName(item.name) + (exact.checked ? `|${item.tpl ?? ''}|${props(item)}` : '');
    }
    function amount(item) {
        const stats = statsOf(item.stat), value = Number(stats.amount ?? stats.ammo ?? 1);
        return Number.isFinite(value) && value > 0 ? value : 1;
    }
    function partial(item) {
        const stack = info(item);
        return stack && Number.isFinite(stack.capacity) && stack.amount < stack.capacity ? stack : null;
    }
    function groups() {
        if (!grouped) grouped = buildGroups();
        const text = normalizeName(query.value);
        return grouped.filter(g => (!text || normalizeName(g.name).includes(text)) &&
            (!matches.checked || mergeable(g)) && (text || g.depot.length > 1 || mergeable(g)));
    }
    function mergeable(group) {return group.matching.size>0 || group.duplicateMatches.size>0;}
    function buildGroups() {
        const byName = new Map(), bags = new Map(), partialBags = new Map(), partialDepot = new Map();
        for (const item of inventory) {
            const key = groupKey(item);
            if (!bags.has(key)) bags.set(key, []);
            bags.get(key).push(item);
            const stack = partial(item);
            if (stack) partialBags.set(stack.key, (partialBags.get(stack.key) || 0) + 1);
        }
        for (const item of snapshot || []) {
            if (!item.name) continue;
            const key = groupKey(item);
            if (!byName.has(key)) byName.set(key, {key, name:String(item.name), icon:item.icon, depot:[], bag:bags.get(key) || [], matching:new Set(), duplicateMatches:new Set()});
            const group=byName.get(key);group.depot.push(item);if(!group.icon)group.icon=item.icon;
            const stack = partial(item);
            if (stack) partialDepot.set(stack.key, (partialDepot.get(stack.key) || 0) + 1);
        }
        for (const group of byName.values()) {
            for (const item of group.depot) {
                const stack = partial(item);
                if (!stack) continue;
                if (partialBags.has(stack.key)) group.matching.add(stack.key);
                if (partialDepot.get(stack.key) > 1) group.duplicateMatches.add(stack.key);
            }
        }
        return [...byName.values()].sort((a,b) => Number(mergeable(b))-Number(mergeable(a)) || b.depot.length-a.depot.length || a.name.localeCompare(b.name,'pl'));
    }
    function position(item, bag) {
        const valid = value => value !== null && value !== undefined && value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0;
        if (!valid(item.x) || !valid(item.y)) return bag ? 'Torba' : 'Pozycja niedostępna';
        const x = Number(item.x), y = Number(item.y);
        return bag ? `Torba · pole ${x+1}, ${y+1}` : `Zakładka ${Math.floor(x/14)+1} · pole ${x%14+1}, ${y+1}`;
    }
    function itemLine(item, group, bag) {
        const line = doc.createElement('li'), stack = info(item), candidate = partial(item);
        const known = Number(statsOf(item.stat).capacity), full = Number.isFinite(known) && known > 0 && amount(item) >= known;
        const match = candidate && group.matching.has(candidate.key);
        line.textContent = `${position(item,bag)} · ${amount(item)}${known>0?'/'+known:''} szt.` +
            (isExcluded(item) ? ' · wykluczony w Stos+' : full ? ' · pełny stos' : match ? ' · pasuje torba ↔ depo' : candidate && group.duplicateMatches.has(candidate.key) && !bag ? ' · do połączenia w depo' : !stack ? ' · nie tworzy stosu' : '');
        return line;
    }
    function groupNode(group) {
        const node = doc.createElement('details'); node.className = 'depot-group'; node.dataset.key = group.key;
        const summary = doc.createElement('summary'), name = doc.createElement('span'), note = doc.createElement('span');
        const depotRows=matches.checked?group.depot.filter(item=>{const s=partial(item);return s&&(group.matching.has(s.key)||group.duplicateMatches.has(s.key));}):group.depot;
        const bagRows=matches.checked?group.bag.filter(item=>{const s=partial(item);return s&&group.matching.has(s.key);}):group.bag;
        const displayedIdentity=identity(),displayedEngine=page.Engine;
        const take=()=>{
            if(disposed || withdrawal.busy || !node.isConnected)return;
            if(identity()!==displayedIdentity || page.Engine!==displayedEngine){say('Zmieniono postać. Sprawdź depozyt ponownie.');return;}
            const onlyMatches=matches.checked;
            try{
                const current=readDepot(),bagKeys=()=>new Set(bagItems().map(partial).filter(Boolean).map(stack=>stack.key));
                const depotPartners=new Map();
                if(onlyMatches)for(const item of current){
                    const stack=partial(item);if(!stack)continue;
                    if(!depotPartners.has(stack.key))depotPartners.set(stack.key,new Set());
                    depotPartners.get(stack.key).add(item.id);
                }
                function hasDepotPartner(source){
                    const partners=depotPartners.get(source.key);if(!partners)return false;
                    for(const id of partners){
                        if(id===source.id)continue;
                        const item=readItem(id),stack=partial(item);
                        if(item?.loc==='d'&&stack?.key===source.key)return true;
                        partners.delete(id);
                    }
                    return false;
                }
                const eligible=(item,keys)=>{
                    if(groupKey(item)!==group.key)return false;
                    if(!onlyMatches)return true;
                    const source=partial(item);
                    return source && (keys.has(source.key)||hasDepotPartner(source));
                };
                // Re-read the group before a click and revalidate each ID before sending.
                const initialKeys=onlyMatches?bagKeys():null;
                void withdrawal.start(current.filter(item=>eligible(item,initialKeys)),(item,selected)=>eligible(item,onlyMatches?bagKeys():null) && (!onlyMatches || props(item)===props(selected)),group.name);
            }catch(error){say('Nie udało się rozpocząć wyjmowania: '+error.message);}
        };
        summary.title=matches.checked?'PPM: wyjmij pasujące stosy do połączenia':'PPM: wyjmij wszystkie pozycje tej grupy';
        node.addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();take();});
        const visual=doc.createElement('span');visual.className='depot-icon';visual.setAttribute('aria-hidden','true');
        const fallback='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v9l9 5 9-5V8M12 13v9"/></svg>';
        let imageURL;
        if(typeof group.icon==='string' && group.icon)try{
            const base=new page.URL(page.CFG?.a_ipath || page.CFG?.ipath || page.location.href,page.location.href);
            const url=new page.URL(group.icon,base);
            if(['https:','http:'].includes(url.protocol) || /^data:image\//i.test(url.href))imageURL=url.href;
        }catch{}
        if(imageURL){const img=doc.createElement('img');img.src=imageURL;img.alt='';img.loading='lazy';img.decoding='async';img.addEventListener('error',()=>{visual.innerHTML=fallback;},{once:true});visual.append(img);}
        else visual.innerHTML=fallback;
        name.textContent = group.name; note.className = 'depot-note'; note.dataset.match = String(mergeable(group));
        const matchingBags = bagRows.filter(item => {const s=partial(item);return s && group.matching.has(s.key);});
        note.textContent = `Depo: ${depotRows.reduce((n,i)=>n+amount(i),0)} szt. · ${depotRows.length} poz.` +
            (group.matching.size ? ` · do połączenia z torbami (${matchingBags.length} stosów)` : group.duplicateMatches.size ? ' · stosy do połączenia w depo' : group.depot.every(isExcluded) ? ' · wykluczone w Stos+' : ' · brak pasujących niepełnych stosów');
        const description=doc.createElement('span');description.className='depot-info';description.append(name,note);
        summary.append(visual,description); node.append(summary);
        let filled = false;
        node.addEventListener('toggle', () => {
            if (!node.open || filled) return;
            filled = true;
            const list = doc.createElement('ul'), entries = [...depotRows.map(item=>[item,false]), ...bagRows.map(item=>[item,true])];
            let count = 0;
            const more = doc.createElement('button'); more.type='button'; more.textContent='Pokaż kolejne pozycje';
            function append() {
                const end = Math.min(count+100,entries.length), fragment = doc.createDocumentFragment();
                for (;count<end;count++) fragment.append(itemLine(entries[count][0],group,entries[count][1]));
                list.append(fragment); more.hidden=count>=entries.length;
            }
            const takeButton=doc.createElement('button');takeButton.type='button';takeButton.className='depot-take';
            takeButton.textContent=matches.checked?'Wyjmij pasujące stosy':'Wyjmij wszystkie';takeButton.disabled=withdrawal.busy;takeButton.addEventListener('click',take);
            more.addEventListener('click',append); node.append(list,more,takeButton); append(); place();
        });
        return node;
    }
    function render() {
        if (!snapshot) return;
        const found = groups(), open = new Set([...results.querySelectorAll('.depot-group[open]')].map(n=>n.dataset.key));
        results.replaceChildren();
        status.textContent = `Wczytane pozycje depo: ${snapshot.length}. Wyniki: ${found.length}. Do połączenia: ${found.filter(mergeable).length}.`;
        let count = 0;
        const more = doc.createElement('button'); more.type='button'; more.textContent='Pokaż kolejne wyniki';
        function append() {
            const fragment = doc.createDocumentFragment(), end=Math.min(count+100,found.length);
            for (;count<end;count++) {const node=groupNode(found[count]);node.open=open.has(found[count].key);fragment.append(node);}
            results.insertBefore(fragment,more);more.hidden=count>=found.length;
        }
        more.addEventListener('click',append);results.append(more);append();place();
    }
    function scan() {
        if (disposed || !visible() || withdrawal.busy) return;
        if (!openDepot()) {
            snapshot=null;inventory=[];results.replaceChildren();
            status.textContent='Otwórz prywatny depozyt i kliknij „Sprawdź depozyt”.';return;
        }
        try {snapshot=readDepot();inventory=bagItems();grouped=null;dirty=false;render();}
        catch (error) {status.textContent='Nie udało się odczytać depozytu. Sprawdź ponownie.';console.warn('[Stos+] Depozyt:',error);}
    }
    function changed() {
        dirty=true;
        if (disposed || withdrawal.busy || !scanned || !visible() || timer!==null) return;
        timer=page.setTimeout(()=>{timer=null;scan();},180);
    }
    function resumed() {if (scanned && dirty && visible()) changed();}
    section.querySelector('.depot-scan').addEventListener('click',()=>{scanned=true;scan();});
    query.addEventListener('input',()=>{if(dirty)scan();else render();});
    for (const input of [exact,matches]) input.addEventListener('change',()=>{
        if (input === exact) grouped = null;
        try {GM_setValue('stos-plus:depot-search:v1',{exact:exact.checked,onlyMergeable:matches.checked});} catch {}
        if(dirty)scan();else render();
    });
    section.addEventListener('toggle',()=>{resumed();place();});
    return {changed,resumed,observe:withdrawal.observe,get busy(){return withdrawal.busy;},reset(){withdrawal.stop('Zmieniono postać. Wyjmowanie zatrzymane.');page.clearTimeout(timer);timer=null;snapshot=null;inventory=[];grouped=null;scanned=false;dirty=false;results.replaceChildren();status.textContent='Zmieniono postać. Otwórz depozyt i sprawdź ponownie.';},destroy(){disposed=true;withdrawal.destroy();page.clearTimeout(timer);section.remove();}};
}
