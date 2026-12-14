function installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status,request,reportError,inspecting}) {
    const doc=w.document,cookie=name=>{try{const value=doc.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));return value?decodeURIComponent(value.slice(name.length+1)):''}catch{return ''}};
    const suffix=w.location.hostname.endsWith('.margonem.pl')?'pl':'com',account=cookie('user_id');
    const area=root.querySelector('[data-character-queue]');
    if(!/^[1-9]\d*$/.test(account)){area.textContent='Wybór postaci będzie dostępny po wczytaniu konta.';return null}
    const prefix='gogatki:abyss:queue:v1:'+suffix+':'+account+':',store={get:(key,fallback)=>read(prefix+key,fallback),set:(key,value)=>GM_setValue(prefix+key,value)};
    const uuid=()=>w.crypto.randomUUID?.()||Array.from(w.crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('-');
    const marker='\n__gogatki_abyss_queue__=',existing=/\n__gogatki_abyss_queue__=([a-zA-Z0-9-]+)(?=\n|$)/.exec(String(w.name)),tabId=existing?.[1]||uuid(),pageId=uuid();
    const bind=()=>{if(!String(w.name).includes(marker+tabId))w.name=String(w.name)+marker+tabId},unbind=()=>{w.name=String(w.name).replace(marker+tabId,'')};
    const context=()=>({id:Number(w.Engine?.hero?.d?.id||w.hero?.id),world:w.location.hostname.split('.')[0],account:cookie('user_id')});
    let closeKey='',closeAt=0,closeAttempts=0;
    let chars=store.get('chars',[]),settings=store.get('settings',{order:[],selected:[]}),loading=false,aborted=false,abort=null,renderKey='',selectedWorld='';
    if(!Array.isArray(chars))chars=[];if(!settings||!Array.isArray(settings.order)||!Array.isArray(settings.selected))settings={order:[],selected:[]};
    try{const native=gameCharacters(w.localStorage,account);if(!chars.length&&native.length)chars=native}catch{}
    const statusKnown=()=>validAbyssStage(state.summary)&&state.progressAt!=null&&abyssDay(state.progressAt)===abyssDay();
    const completed=ctx=>{
        const current=context();
        if(ctx.account!==undefined&&ctx.account!==account)return false;
        if(current.account===account&&abyssCharKey(ctx)===abyssCharKey(current)&&state.profile===w.location.hostname.toLowerCase()+':'+current.id&&statusKnown()&&abyssProfileRewardsCollected(state.dailyStages)){
            const done=store.get('complete',{}),key=abyssCharKey(ctx);
            if(done[key]?.date!==abyssDay()){done[key]={date:abyssDay(),summary:{...state.dailyStages[3]}};store.set('complete',done)}
            return true;
        }
        const proof=store.get('complete',{})[abyssCharKey(ctx)];return proof?.date===abyssDay()&&allAbyssStagesDone(proof.summary);
    };
    async function inspectStatus(){
        inspecting(true);
        try{
            await request('match&a=main');if(aborted)return;await request('match&a=profile');
            if(state.rewardCheckPending&&!state.dailyStages)throw Error('Gra nie potwierdziła postępu nagród po zamknięciu walki.');
            state.rewardCheckPending=false;
        }
        finally{inspecting(false)}
    }
    const lock=()=>w.Engine?.lock||w.g?.lock;
    const queue=new AbyssCharacterQueue({store,tabId,pageId,adapter:{context,ready,reportError:(error,run)=>reportError?.(error,'kolejka: '+run.phase),
        busy:()=>controller.isBusy(),statusKnown,navigationKnown:()=>state.phase!==null,
        async inspectNavigation(){inspecting(true);try{await request('match&a=main')}finally{inspecting(false)}},
        inspectStatus,needsRewardRefresh:()=>state.rewardCheckPending,canSwitch:()=>typeof w._g==='function'&&!!context().id&&!state.battle.active&&!lock()?.check?.('battle')&&w.navigator.onLine!==false,
        safeToLeave:()=>state.phase===PHASE.NONE&&!state.battle.active&&!lock()?.check?.('battle'),searching:()=>state.phase===PHASE.SEARCHING,
        summary:()=>state.summary,completed,abyssBattle:()=>state.abyssBattle,combatAllowed:()=>!state.dailyLimit,endedBattle:()=>state.battle.active&&state.battle.ended,
        async closeEndedBattle(){
            const key=state.profile+':'+state.battleSerial;
            if(closeKey!==key){closeKey=key;closeAt=0;closeAttempts=0;}
            if(Date.now()<closeAt+2000)return;
            if(closeAttempts>=3){status('Gra nie potwierdziła zamknięcia walki. Zamknij ją ręcznie, aby kontynuować kolejkę.');return;}
            closeAt=Date.now();closeAttempts++;inspecting(true);
            try{
                await request('fight&a=exit');
                // The native close packet must clear both the UI and the battle lock first.
                if(aborted||state.battle.active)return;
                await inspectStatus();
            }finally{inspecting(false)}
        },
        conflicting:()=>read('gogatki:gift:queue:v1:'+suffix+':'+account+':run',null)?.running===true,
        preferences:()=>({autoCollect:config.autoCollect}),
        activate({collectOnly=false}={}){
            const enabled=!collectOnly&&!state.dailyLimit,collectChanged=!config.autoCollect;
            if(config.enabled===enabled&&!collectChanged)return;
            config.enabled=enabled;config.autoCollect=true;controller.changed();
            if(collectChanged)controller.collectChanged();if(!enabled)controller.disable();save();
        },
        hold(){config.enabled=false;controller.disable();save()},
        withdraw(){config.enabled=false;controller.disable();save()},
        finish(previous){config.enabled=false;config.autoCollect=previous?.autoCollect===true;controller.disable();save()},bind,unbind,notify:text=>{renderKey='';status(text)},
        async switchCharacter(char,{retry,assert}){
            assert();const current=context();if(retry&&current.id===char.id&&current.world===char.world&&!ready()){w.location.reload();return}
            if(lock()?.check?.('battle')||(!retry&&lock()?.check?.('logoff')))throw Error('Poczekaj na koniec walki lub wylogowania.');
            if(typeof w.Engine?.changePlayer?.changePlayerRequest==='function')w.Engine.changePlayer.changePlayerRequest(char.id);
            else if(!w.Engine){w._g('logoff&a=start');doc.cookie='mchar_id='+char.id+';path=/;domain=.margonem.'+suffix+';SameSite=Lax'+(w.location.protocol==='https:'?';Secure':'');await new Promise(r=>w.setTimeout(r,500));assert();w.location.replace('https://'+char.world+'.margonem.'+suffix+'/')}
            else throw Error('Nie znaleziono mechanizmu zmiany postaci.');
        }
    }});
    area.innerHTML='<div class="actions"><button type="button" data-load-characters>Wczytaj postacie</button></div><label class="row"><span>Serwer</span><select data-character-world aria-label="Serwer postaci"></select></label><p class="hint" data-character-hint></p><div class="character-list" data-character-list></div><div class="actions"><button type="button" data-start-queue>Uruchom kolejkę</button><button type="button" data-stop-queue>Zatrzymaj</button></div><p class="hint" data-queue-progress>Wybierz postacie i ustaw kolejność strzałkami.</p>';
    function ordered(){const keys=[...new Set([...settings.order,...chars.map(abyssCharKey)])];return keys.map(key=>chars.find(c=>abyssCharKey(c)===key)).filter(Boolean)}
    function saveSettings(){store.set('settings',settings);renderKey='';render()}
    function render(){if(aborted)return;
        const worlds=[...new Set(chars.map(char=>char.world))].sort((a,b)=>a.localeCompare(b));
        if(!worlds.includes(selectedWorld))selectedWorld='';
        const run=queue.run(),running=!!run?.running,key=JSON.stringify([chars,settings,selectedWorld,loading,running,run?.index,run?.phase,run?.message]);if(key===renderKey)return;renderKey=key;
        area.querySelector('[data-load-characters]').disabled=loading||running;area.querySelector('[data-start-queue]').disabled=loading||running||!settings.selected.length;area.querySelector('[data-stop-queue]').disabled=!queue.active();
        area.querySelector('[data-queue-progress]').textContent=run?.message||'Wybierz postacie i ustaw kolejność strzałkami.';
        const worldSelect=area.querySelector('[data-character-world]');
        worldSelect.replaceChildren(new Option('Wybierz serwer…',''));
        for(const world of worlds)worldSelect.add(new Option(world.charAt(0).toUpperCase()+world.slice(1),world));
        worldSelect.value=selectedWorld;worldSelect.disabled=loading||!worlds.length;
        area.querySelector('[data-character-hint]').textContent=!worlds.length?'Wczytaj postacie, a następnie wybierz serwer.':
            (!selectedWorld?'Wybierz serwer, aby zobaczyć postacie. ':'Numery oznaczają kolejność między serwerami. ')+'Wybrano łącznie: '+settings.selected.length+'.';
        const list=area.querySelector('[data-character-list]');list.replaceChildren();const entries=ordered();
        for(const [index,char]of entries.entries()){
            if(char.world!==selectedWorld)continue;
            const key=abyssCharKey(char),row=doc.createElement('div');row.className='character-row';row.dataset.character=key;const label=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=settings.selected.includes(key);input.disabled=running;input.setAttribute('aria-label','Wybierz '+char.nick+' ('+char.world+')');
            input.onchange=()=>{settings.selected=input.checked?[...new Set([...settings.selected,key])]:settings.selected.filter(k=>k!==key);saveSettings()};const text=doc.createElement('span');text.textContent=(index+1)+'. '+char.nick+' ('+char.world+') · '+(Number.isFinite(Number(char.lvl))&&Number(char.lvl)>0?Number(char.lvl)+' lvl':'poziom ?');label.append(input,text);row.append(label);
            for(const [delta,glyph,title]of [[-1,'M6 14l6-6 6 6','Przesuń w górę'],[1,'M6 10l6 6 6-6','Przesuń w dół']]){const button=doc.createElement('button');button.type='button';button.title=title;button.setAttribute('aria-label',title+' — '+char.nick);button.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="'+glyph+'"/></svg>';button.disabled=running||index+delta<0||index+delta>=entries.length;button.onclick=()=>{const order=entries.map(abyssCharKey);[order[index],order[index+delta]]=[order[index+delta],order[index]];settings.order=order;saveSettings()};row.append(button)}list.append(row);
        }
    }
    area.querySelector('[data-character-world]').onchange=event=>{selectedWorld=event.target.value;renderKey='';render()};
    area.querySelector('[data-load-characters]').onclick=async()=>{
        if(loading||queue.run()?.running)return;if(cookie('user_id')!==account){status('Zmieniono konto. Odśwież grę.');return}loading=true;abort=new AbortController();render();const originalAccount=account;
        try{
            const native=gameCharacters(w.localStorage,account);if(native.length){chars=native;store.set('chars',chars);renderKey='';render()}
            const token=cookie('hs3');if(!token&&!chars.length)throw Error('Otwórz wybór postaci w grze i ponów wczytywanie.');
            if(token){const timer=w.setTimeout(()=>abort.abort(),15000);try{
                const response=await w.fetch('https://public-api.margonem.'+suffix+'/account/charlist?hs3='+encodeURIComponent(token),{credentials:'include',signal:abort.signal});
                if(aborted)return;
                if(cookie('user_id')!==originalAccount)throw Error('Zmieniono konto.');if(!response.ok)throw Error('Nie udało się pobrać postaci (HTTP '+response.status+').');
                const data=await response.json();if(aborted)return;chars=normalizeChars(data);store.set('chars',chars);
            }finally{w.clearTimeout(timer)}}
            settings.order=[...new Set([...settings.order,...chars.map(abyssCharKey)])].filter(key=>chars.some(c=>abyssCharKey(c)===key));settings.selected=settings.selected.filter(key=>chars.some(c=>abyssCharKey(c)===key));store.set('settings',settings);status('Lista postaci wczytana. Wybierz serwer, aby zobaczyć postacie.');
        }catch(error){if(!aborted)status((chars.length?'Zachowano poprzednią listę. ':'')+error.message)}finally{loading=false;abort=null;renderKey='';render()}
    };
    area.querySelector('[data-start-queue]').onclick=()=>{try{if(cookie('user_id')!==account)throw Error('Zmieniono konto. Odśwież grę.');queue.start(ordered().filter(c=>settings.selected.includes(abyssCharKey(c))));render()}catch(error){status(error.message)}};
    area.querySelector('[data-stop-queue]').onclick=()=>{queue.stop();render()};render();
    return {active:()=>queue.active(),allowsCombat:()=>queue.allowsCombat(),allowsCollection:()=>queue.allowsCollection(),stop:message=>queue.stop(message),
        async tick(){await queue.tick();render()},
        recordCollection({profile,summary,previousSummary}){if(allAbyssStagesDone(previousSummary))summary=previousSummary;const ctx=context();if(ctx.account!==account)return;if(profile!==w.location.hostname.toLowerCase()+':'+ctx.id||!allAbyssStagesDone(summary))return;const done=store.get('complete',{});done[abyssCharKey(ctx)]={date:abyssDay(),summary:{...summary}};store.set('complete',done)},
        destroy(){aborted=true;abort?.abort();queue.destroy()}
    };
}

