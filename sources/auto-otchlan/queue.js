function abyssDay(time=Date.now()) {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(time));
    return ['year','month','day'].map(type=>parts.find(p=>p.type===type).value).join('-');
}
function allAbyssStagesDone(stage) {
    return stage && Number(stage.id)===3 && Number.isFinite(Number(stage.points_cur)) && Number.isFinite(Number(stage.points_max)) && Number(stage.points_max)>0 && Number(stage.points_cur)>=Number(stage.points_max);
}
const abyssCharKey=char=>char.world+':'+char.id;
class AbyssCharacterQueue {
    constructor({store,adapter,tabId,pageId,now=Date.now}) {Object.assign(this,{store,adapter,tabId,pageId,now});this.busy=false;this.destroyed=false;}
    run(){return this.store.get('run',null)}
    active(){const run=this.run();return !!run?.running && run.tabId===this.tabId}
    save(run){run.updatedAt=this.now();this.store.set('run',run);this.adapter.notify?.(run.message)}
    lease(){const old=this.store.get('lease',null),run=this.run(),current=this.adapter.context(),target=run?.queue?.[run.index];
        if(old&&old.pageId!==this.pageId&&old.until>this.now()&&!(run?.phase==='switch'&&target&&abyssCharKey(current)===abyssCharKey(target)&&this.adapter.ready()))return false;
        if(old?.pageId===this.pageId&&old.until>this.now()+15000)return true;
        this.store.set('lease',{pageId:this.pageId,until:this.now()+30000});return true;}
    release(){if(this.store.get('lease',null)?.pageId===this.pageId)this.store.set('lease',null)}
    async inspect(run, kind, callback) {
        const key=kind+'Inspection', attempt=run[key] || {count:0,at:-Infinity};
        if(this.now()<attempt.at+5000)return false;
        if(attempt.count>=3)throw Error('Gra nie potwierdziła '+(kind==='navigation'?'stanu otchłani przed przelogowaniem':'postępu nagród')+'. Otwórz otchłań i uruchom kolejkę ponownie.');
        run[key]={count:attempt.count+1,at:this.now()};this.save(run);
        await callback?.call(this.adapter);this.guard(run);return true;
    }
    guard(run){const latest=this.run(),ctx=this.adapter.context();
        if(this.destroyed||!latest?.running||latest.id!==run.id||latest.tabId!==this.tabId)throw Error('Przerwano kolejkę.');
        if(this.store.get('lease',null)?.pageId!==this.pageId)throw Error('Kolejka jest już w innej karcie.');
        if(run.account!==ctx.account)throw Error('Zmieniono konto. Kolejka zatrzymana.');
        if(run.date!==abyssDay(this.now()))throw Error('Zmienił się dzień. Uruchom kolejkę ponownie.');
        if(this.adapter.conflicting?.())throw Error('Najpierw zatrzymaj kolejkę Gift.');
        return ctx;
    }
    start(characters){
        const ctx=this.adapter.context();if(!ctx.account||!this.adapter.ready())throw Error('Postać nie jest gotowa.');
        const previousRun=this.run();if(previousRun?.running)throw Error('Kolejka już działa.');if(this.adapter.conflicting?.())throw Error('Najpierw zatrzymaj kolejkę Gift.');
        const queue=characters.map(c=>({...c}));if(!queue.length||queue.some(c=>!Number.isSafeInteger(c.id)||c.id<=0||!/^[a-z0-9-]+$/.test(c.world)))throw Error('Wybierz postacie do kolejki.');
        const already=previousRun?.account===ctx.account&&previousRun?.date===abyssDay(this.now())?previousRun.completed||[]:[];
        this.adapter.bind?.();const run={id:this.pageId+':'+this.now(),account:ctx.account,date:abyssDay(this.now()),tabId:this.tabId,running:true,phase:'switch',queue,index:0,completed:[...new Set(already.filter(key=>queue.some(c=>abyssCharKey(c)===key)))],from:{id:ctx.id,world:ctx.world},attempts:0,nextAt:0,previous:this.adapter.preferences(),message:'Uruchamianie kolejki…'};
        this.save(run);this.adapter.hold();void this.tick();
    }
    stop(message='Kolejka zatrzymana.') {const run=this.run();if(run?.running&&run.tabId===this.tabId){this.save({...run,running:false,message});this.adapter.finish(run.previous);this.adapter.unbind?.()}this.release()}
    allowsCombat(){const run=this.run();if(!run?.running)return true;if(run.tabId!==this.tabId)return false;
        const target=run.queue[run.index],ctx=this.adapter.context();return run.phase==='work'&&!!target&&abyssCharKey(ctx)===abyssCharKey(target)&&!this.adapter.completed(ctx)&&!allAbyssStagesDone(this.adapter.summary())&&this.adapter.statusKnown?.()!==false&&this.adapter.combatAllowed?.()!==false&&this.adapter.needsRewardRefresh?.()!==true&&!this.adapter.endedBattle();}
    allowsCollection(){const run=this.run();if(!run?.running)return true;if(run.tabId!==this.tabId)return false;const target=run.queue[run.index];return run.phase==='work'&&!!target&&abyssCharKey(this.adapter.context())===abyssCharKey(target)&&!this.adapter.completed(this.adapter.context())&&this.adapter.statusKnown?.()!==false&&this.adapter.needsRewardRefresh?.()!==true;}
    async tick(){if(this.busy||this.destroyed)return;let run=this.run();if(!run?.running||run.tabId!==this.tabId)return;if(!this.lease())return;
        this.busy=true;
        try{
            // The hero ID can arrive before the character and interface finish loading.
            if(!this.adapter.ready())return;const ctx=this.guard(run);let target=run.queue[run.index];
            if(run.phase==='switch'){
                let skipped=false;
                while(target&&(this.adapter.completed(target)||run.completed.includes(abyssCharKey(target)))){
                    // A completed target already reached is now the origin of the next relog.
                    if(abyssCharKey(ctx)===abyssCharKey(target))run.from={id:ctx.id,world:ctx.world};
                    if(!run.completed.includes(abyssCharKey(target)))run.completed.push(abyssCharKey(target));
                    run.index++;target=run.queue[run.index];skipped=true;
                }
                if(skipped){run.attempts=0;run.nextAt=0;run.message='Pomijam postacie z odebranym kompletem nagród.';this.save(run);this.adapter.hold();}
            }
            if(!target){this.stop('Kolejka zakończona: '+run.completed.length+'/'+run.queue.length+' postaci.');return}
            if(run.phase==='switch'){
                if(abyssCharKey(ctx)===abyssCharKey(target)&&this.adapter.ready()){
                    run.phase=this.adapter.inspectStatus?'check':'work';run.checked=false;run.statusInspection=null;run.attempts=0;run.message='Postać '+(run.index+1)+'/'+run.queue.length+': '+target.nick+' ('+target.world+').';this.save(run);
                    if(run.phase==='work')this.adapter.activate();return;
                }
                if(ctx.id&&run.from&&abyssCharKey(ctx)!==abyssCharKey(run.from))throw Error('Zmieniono postać poza kolejką.');
                if(this.adapter.busy())return;
                if(this.adapter.navigationKnown?.()===false){
                    await this.inspect(run,'navigation',this.adapter.inspectNavigation||this.adapter.inspectStatus);
                    if(this.adapter.navigationKnown?.()===false){run.message='Otwórz otchłań w grze, aby potwierdzić stan przed przelogowaniem.';this.save(run);}return;
                }
                if(this.adapter.searching()){this.adapter.withdraw();return;}
                if(this.now()<run.nextAt||!this.adapter.canSwitch())return;
                if(run.attempts>=3)throw Error('Nie udało się przelogować. Uruchom kolejkę ponownie.');
                run.attempts++;run.nextAt=this.now()+15000;run.message='Przelogowanie na '+target.nick+' ('+target.world+'), próba '+run.attempts+'/3…';this.save(run);this.guard(run);
                try{await this.adapter.switchCharacter(target,{retry:run.attempts>1,assert:()=>this.guard(run)})}catch(error){this.guard(run);run.message='Przelogowanie przerwane: '+error.message+' Ponowienie za 15 s.';this.save(run)}return;
            }
            if(!ctx.id)return;
            if(abyssCharKey(ctx)!==abyssCharKey(target))throw Error('Zmieniono postać poza kolejką.');
            if(!this.adapter.ready()||this.adapter.busy())return;
            if(this.adapter.needsRewardRefresh?.()){await this.adapter.inspectStatus();return;}
            if(this.adapter.endedBattle()&&this.adapter.abyssBattle?.()!==false){await this.adapter.closeEndedBattle();return;}
            if(run.phase==='check'||this.adapter.statusKnown?.()===false){
                if(run.phase!=='check'){run.phase='check';run.checked=false;this.adapter.hold();this.save(run);}
                if(!run.checked||this.adapter.statusKnown?.()===false){
                    if(!await this.inspect(run,'status',async()=>{
                        run.message='Sprawdzam stan nagród: '+target.nick+'…';this.save(run);
                        await this.adapter.inspectStatus?.();
                    }))return;
                    run.checked=true;this.save(run);
                }
                if(this.adapter.statusKnown?.()===false&&!this.adapter.completed(ctx)){
                    run.message='Brak potwierdzonego postępu nagród. Nie rozpoczynam kolejnej walki.';this.save(run);return;
                }
                run.phase='work';run.message='Postać '+(run.index+1)+'/'+run.queue.length+': '+target.nick+' ('+target.world+').';this.save(run);
                this.adapter.activate({collectOnly:!!this.adapter.completed(ctx)});return;
            }
            this.adapter.activate({collectOnly:!!this.adapter.completed(ctx)});
            if(!this.adapter.completed(ctx))return;
            if(this.adapter.searching()){this.adapter.withdraw();return}
            if(!this.adapter.safeToLeave())return;
            this.guard(run);if(!run.completed.includes(abyssCharKey(target)))run.completed.push(abyssCharKey(target));run.index++;
            if(run.index>=run.queue.length){this.save(run);this.stop('Kolejka zakończona: '+run.completed.length+'/'+run.queue.length+' postaci.');return}
            run.phase='switch';run.navigationChecked=false;run.navigationInspection=null;run.from={id:ctx.id,world:ctx.world};run.attempts=0;run.nextAt=0;run.message='Nagrody odebrane. Przechodzę do następnej postaci.';this.save(run);this.adapter.hold();
        }catch(error){const current=this.run();if(!this.destroyed&&current?.running&&current.id===run.id&&this.store.get('lease',null)?.pageId===this.pageId){try{this.adapter.reportError?.(error,run)}catch{}this.stop(error.message)}}finally{this.busy=false}
    }
    destroy(){this.destroyed=true;this.release()}
}

