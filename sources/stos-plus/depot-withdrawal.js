// Sequential depot withdrawal adapted from the previous Gogatki Depo+ controller.
function createStosDepotWithdrawal({page, readItem, bagItems, props, statsOf, amount, openDepot, identity, canStart, onBusy, onStatus, onDone}) {
    let batch = null, transfer = null, disposed = false;
    function stackKey(item) {
        const stats = statsOf(item.stat), field = stats.amount !== undefined ? 'amount' : stats.ammo !== undefined ? 'ammo' : '';
        return `${item.tpl ?? item.name}|${field}|${props(item)}`;
    }
    function bagTotal(item) {
        const key = stackKey(item);
        return bagItems().filter(i=>stackKey(i)===key).reduce((sum,i)=>sum+amount(i),0);
    }
    function valid(run) {
        if (disposed || batch !== run || run.cancelled) throw Error('Wyjmowanie zatrzymane.');
        if (identity() !== run.identity || page.Engine !== run.engine) throw Error('Zmieniono postać lub silnik gry.');
        if (!openDepot()) throw Error('Depozyt został zamknięty.');
        if ((page.Engine?.lock || page.g?.lock)?.check?.('battle')) throw Error('Rozpoczęła się walka.');
        if (typeof page._g !== 'function') throw Error('Gra nie udostępnia wyjmowania przedmiotów.');
    }
    function stop(message='Zatrzymano wyjmowanie.') {
        if (!batch || batch.cancelled) return;
        batch.cancelled=true;
        transfer?.reject(Error(message));
        batch.endDelay?.();
        onStatus(message);
    }
    function text(value) {
        if (typeof value === 'string') return value.replace(/<[^>]*>/g,'').slice(0,300);
        return value && typeof value === 'object' ? text(value.message || value.text || value.msg) : '';
    }
    function observe(packet) {
        const entry=transfer;if(!entry)return;
        const detail=text(packet.error || packet.alert || packet.warning || packet.w);
        if(packet.t==='reload' || packet.e==='error' || packet.error || packet.alert || packet.warning || packet.ask || packet.w==='error' || /(?:brak|nie ma|nie masz|za mało).*(?:miejsc|woln)|torb.*pełn/i.test(detail)) {
            entry.reject(Error(detail || 'Gra zatrzymała wyjmowanie.'));return;
        }
        const updates=Object.entries(packet.item || {});
        const patch=updates.find(([id,raw])=>Number(raw?.id ?? id)===entry.item.id)?.[1];
        if(patch?.del)entry.deleted=true;
        if(patch && !patch.del && (patch.loc==='g' || readItem(entry.item.id)?.loc==='g')) {entry.resolve();return;}
        // A deletion alone is not an acknowledgement: the game may have merged
        // the stack into another bag ID. Require the corresponding quantity gain.
        if(entry.deleted && updates.length && bagTotal(entry.item)>=entry.before+amount(entry.item))entry.resolve();
    }
    function withdraw(item,run) {
        valid(run);
        return new Promise((resolve,reject)=>{
            const entry={item,before:bagTotal(item),deleted:false,timer:null,
                resolve(){if(transfer!==entry)return;page.clearTimeout(entry.timer);transfer=null;resolve();},
                reject(error){if(transfer!==entry)return;page.clearTimeout(entry.timer);transfer=null;reject(error);}};
            transfer=entry;
            entry.timer=page.setTimeout(()=>entry.reject(Error('Brak potwierdzenia wyjęcia. Sprawdź przedmiot w torbie; żądanie nie będzie ponawiane.')),10000);
            try{page._g('depo&get='+item.id);}catch(error){entry.reject(error);}
        });
    }
    async function start(items,accept,name) {
        if(disposed || batch)return;
        if(!canStart()){onStatus('Trwa inna operacja Stos+. Spróbuj po jej zakończeniu.');return;}
        if(!items.length){onStatus('Brak pasujących przedmiotów do wyjęcia. Sprawdź depozyt ponownie.');onDone();return;}
        const run={identity:identity(),engine:page.Engine,cancelled:false,completed:0,endDelay:null};
        batch=run;onBusy(true);
        const monitor=page.setInterval(()=>{try{valid(run);}catch(error){stop(error.message);}},100);
        try{
            for(const selected of items){
                valid(run);
                const item=readItem(selected.id);
                if(!item || item.loc!=='d' || !accept(item,selected))continue;
                onStatus(`Wyjmowanie: ${name} · ${run.completed}/${items.length}`);
                await withdraw(item,run);run.completed++;valid(run);
                if(run.completed<items.length)await new Promise(resolve=>{
                    const timer=page.setTimeout(finish,150);
                    function finish(){page.clearTimeout(timer);run.endDelay=null;resolve();}run.endDelay=finish;
                });
            }
            onStatus(`Wyjęto: ${run.completed}/${items.length}.`);
        }catch(error){if(!run.cancelled)onStatus(`Wyjęto: ${run.completed}/${items.length}. ${error.message}`);}
        finally{page.clearInterval(monitor);if(batch===run)batch=null;if(!disposed){onBusy(false);onDone();}}
    }
    return {start,observe,stop,get busy(){return !!batch;},destroy(){disposed=true;stop();}};
}
