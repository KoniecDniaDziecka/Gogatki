function startAutoAbyss(options) {
    'use strict';
    options=options || {};
    const w=unsafeWindow,doc=w.document;
    const title=options.title || 'Auto Otchłań',version='__AUTO_ABYSS_VERSION__';
    if(w.top!==w.self) return;
    if(w.__gogatkiAutoAbyss) {
        if(options.panel && typeof w.__gogatkiAutoAbyss.destroy==='function') w.__gogatkiAutoAbyss.destroy();
        else return;
    }
    const world=/^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(w.location.hostname.toLowerCase());
    if(!world || ['www','forum','commons','new','dev-commons'].includes(world[1])) return;
    // __CORE__
    // __BUILDS__
    // __CHARACTERS__
    // __QUEUE__
    // __QUEUE_UI__
    const SETTINGS='gogatki:auto-otchlan:settings:v1';
    const defaults={enabled:false,autoF:false,autoCollect:false,collapsed:false,x:null,y:100};
    function read(key,fallback){try{return GM_getValue(key,fallback)}catch{return fallback}}
    const saved=read(SETTINGS,{});
    const config={...defaults,...saved};
    config.enabled=config.enabled===true;config.autoF=config.autoF===true;config.autoCollect=config.autoCollect===true;config.collapsed=config.collapsed===true;
    const state=createState(),restorers=[],pendingRequests=new Set(),mainReads=new Set();
    let stopped=false,host=null,root=null,controller=null,hookOwner=null,hookWrapper=null,hookKey='',parserDepth=0,parserFailed=false,packets=[];
    let characterQueue=null,sizeObserver=null,exitScope=null;
    const closeOwners=new WeakSet(),reportedErrors=new WeakSet();
    let profile=null,mappings={},buildSignature='',collecting=false,checkingRewards=false,loadTimer=null,loop=null;
    const hero=()=>w.Engine?.hero?.d || w.hero;
    const profileOf=()=>/^[1-9]\d*$/.test(String(hero()?.id??''))?w.location.hostname.toLowerCase()+':'+hero().id:null;
    const buildSource=createAbyssBuildSource({w,state,read,write:(key,value)=>GM_setValue(key,value),getProfile:profileOf});
    const ready=()=>!stopped && typeof w._g==='function' && !!profileOf() && !!hookWrapper &&
        (w.Engine?w.Engine.allInit!==false:w.g?.init==null||w.g.init>4) && !(w.Engine?.lock || w.g?.lock)?.check?.('logoff');
    function save(){try{GM_setValue(SETTINGS,{...config})}catch{say('Nie udało się zapisać ustawień.')}}
    function mappingKey(){return 'gogatki:auto-otchlan:builds:v1:'+profile}
    function updateProfile(){
        const next=profileOf();
        if(next===profile){buildSource.sync();return;}
        profile=next;const revision=state.revision+1;Object.assign(state,createState(),{profile,revision});
        const stored=profile?read(mappingKey(),{}):{};
        mappings=stored&&typeof stored==='object'&&!Array.isArray(stored)?{...stored}:{};
        buildSource.sync();buildSignature='';render();
    }
    function say(text){if(root)root.querySelector('[role=status]').textContent=text;else w.console?.debug('[Auto Otchłań]',text)}
    function reportError(error,stage){
        if(error&&typeof error==='object'){if(reportedErrors.has(error))return;reportedErrors.add(error);}
        w.console?.error?.('['+title+' '+version+'] '+stage,error);
    }
    function ownsClose(scope,owner){
        return scope && !stopped && scope.profile===profileOf() && scope.engine===w.Engine && scope.battle===owner && scope.serial===state.battleSerial && (scope.pending||scope.confirmed);
    }
    function releaseCloseScope(scope){
        queueMicrotask(()=>{if(exitScope===scope&&!scope.pending&&scope.handled)exitScope=null;});
    }
    function installNativeCloseAdapter(){
        const owner=w.Engine?.battle,original=owner?.close;
        if(!owner||typeof original!=='function'||closeOwners.has(owner))return;
        function compatibleClose(...args){
            const scope=exitScope,owned=ownsClose(scope,owner);
            // A server-confirmed exit is an automatic UI close, including through other addons' wrappers.
            if(owned&&scope.confirmed&&args[0]==null)args[0]={auto:true};
            const result=original.apply(this,args);
            if(owned&&scope.confirmed){scope.handled=true;releaseCloseScope(scope);}
            return result;
        }
        try{owner.close=compatibleClose;if(owner.close!==compatibleClose)return}catch{return}
        closeOwners.add(owner);restorers.push(()=>{if(owner.close===compatibleClose)owner.close=original});
    }
    function pause(text){if(characterQueue?.active())characterQueue.stop(text);config.enabled=false;controller?.disable();save();say(text);render()}
    function snapshot(packet){
        if(!packet||typeof packet!=='object')return null;
        try{return JSON.parse(JSON.stringify({builds:packet.builds,f:packet.f,matchmaking_state:packet.matchmaking_state,
            matchmaking_confirmation:packet.matchmaking_confirmation,matchmaking_preparation:packet.matchmaking_preparation,
            match_summary:packet.match_summary,match_main:packet.match_main,match_profile:packet.match_profile,msg:packet.msg,e:packet.e,error:packet.error}))}catch{return null}
    }
    function receive(packet){
        if(stopped||!packet)return;
        updateProfile();consume(state,packet,profile,hero()?.id);buildSource.observe(packet.builds);
        if(packet.f?.close&&packet.f.close!=='0'&&ownsClose(exitScope,w.Engine?.battle))exitScope.confirmed=true;
        if([...mainReads].some(scope=>scope.profile===profile&&scope.engine===w.Engine&&scope.owner===(w.Engine?.communication||w)))confirmAbyssMainState(state,packet);
        if(Array.isArray(packet.msg)&&packet.msg.some(text=>String(text).includes('Możesz zapisać się od '))){
            if(characterQueue?.active()){
                config.enabled=false;controller?.disable();save();say('Limit walk tej postaci. Kończę odbiór nagród przed przelogowaniem.');
            }else pause('Dzienny limit otchłani został osiągnięty.');
        }
        render();
    }
    function installHook(force=false){
        const owner=w.Engine?.communication || w,key=w.Engine?'parseJSON':'parseInput';
        if(typeof owner?.[key]!=='function'||owner===hookOwner&&key===hookKey&&(!force||owner[key]===hookWrapper))return;
        const original=owner[key],observedEngine=w.Engine;
        function wrapped(...args){
            if(!parserDepth)parserFailed=false;
            const packet=snapshot(args[0]);
            if(packet?.f?.close&&packet.f.close!=='0'&&w.Engine===observedEngine&&(w.Engine?.communication||w)===owner&&ownsClose(exitScope,w.Engine?.battle))exitScope.confirmed=true;
            packets.push(packet);parserDepth++;
            try{return original.apply(this,args)}catch(error){parserFailed=true;throw error}
            finally{parserDepth--;if(!parserDepth){const queued=packets;packets=[];if(!parserFailed&&!stopped&&w.Engine===observedEngine&&(w.Engine?.communication||w)===owner)for(const packet of queued)receive(packet)}}
        }
        try{owner[key]=wrapped;if(owner[key]!==wrapped)return}catch{return}
        hookOwner=owner;hookKey=key;hookWrapper=wrapped;
        restorers.push(()=>{if(owner[key]===wrapped)owner[key]=original});
    }
    function request(command){
        return new Promise((resolve,reject)=>{
            if(stopped||!profile){reject(Error('Postać nie jest gotowa.'));return}
            const requestedProfile=profile,requestedEngine=w.Engine,requestedOwner=w.Engine?.communication||w;let finished=false;
            const closeScope=command==='fight&a=exit'?{profile:requestedProfile,engine:requestedEngine,battle:requestedEngine?.battle,serial:state.battleSerial,pending:true,confirmed:false,handled:false}:null;
            if(closeScope){exitScope=closeScope;installNativeCloseAdapter();}
            const mainScope=command==='match&a=main'?{profile:requestedProfile,engine:requestedEngine,owner:requestedOwner}:null;if(mainScope)mainReads.add(mainScope);
            const finish=(error,response)=>{if(finished)return;finished=true;w.clearTimeout(timer);pendingRequests.delete(cancel);mainReads.delete(mainScope);if(closeScope){closeScope.pending=false;if(error&&!closeScope.confirmed&&exitScope===closeScope)exitScope=null;else releaseCloseScope(closeScope);}if(error&&!stopped)reportError(error,'żądanie '+command);
                if(error?.name==='TypeError'){
                    const step=command==='fight&a=exit'?'Zamykanie walki':command==='match&a=collect'?'Odbiór nagród':'Sprawdzanie stanu gry';
                    error=new Error(step+': '+error.message,{cause:error});
                }
                error?reject(error):resolve(response)};
            const cancel=()=>finish(Error('Zatrzymano dodatek.'));
            const timer=w.setTimeout(()=>finish(Error('Brak odpowiedzi serwera.')),10000);pendingRequests.add(cancel);
            try{w._g(command,response=>{
                if(!stopped)updateProfile();
                if(stopped||profileOf()!==requestedProfile||w.Engine!==requestedEngine||(w.Engine?.communication||w)!==requestedOwner){finish(Error('Zmieniono postać lub sesję gry.'));return}
                const collectProblem=command==='match&a=collect' && (!response || typeof response!=='object' ? 'Gra nie potwierdziła odbioru nagród.' : response.alert || response.warning);
                if(response?.e==='error'||response?.error||collectProblem){finish(Error(String(response?.error||collectProblem||response?.w||'Serwer odrzucił polecenie.')));return}
                receive(snapshot(response));finish(null,response);
            })}catch(error){finish(error)}
        });
    }
    controller=createController(state,{settings:()=>config,mappings:()=>mappings,ready:()=>ready()&&!checkingRewards,now:()=>Date.now(),
        allowQueueActions:()=>characterQueue?.allowsCombat()!==false,
        onRewardsCollected:proof=>characterQueue?.recordCollection(proof),
        canCollect:()=>characterQueue?.allowsCollection()!==false && !collecting && !(w.Engine?.lock || w.g?.lock)?.check?.('battle'),
        skillsOpen:()=>w.Engine?!!w.Engine.skills:doc.getElementById('skills')?.style.display==='block',
        delay:ms=>new Promise(resolve=>w.setTimeout(resolve,ms)),request,status:say,pause});
    const icon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="10"/><ellipse cx="12" cy="12" rx="4.5" ry="6.5"/><path d="M10 10c3-4 6 3 2 5M3 19l3-3m12-8 3-3"/></svg>';
    function place(){
        if(!host||host.hidden||w.__gogatkiTileDock?.isDocked(host))return;
        const r=host.getBoundingClientRect();
        if(!Number.isFinite(config.x))config.x=w.innerWidth-r.width-20;
        if(!Number.isFinite(config.y))config.y=100;
        host.style.left=Math.max(0,Math.min(config.x,w.innerWidth-r.width))+'px';
        host.style.top=Math.max(0,Math.min(config.y,w.innerHeight-r.height))+'px';
    }
    function collapse(){const r=host.getBoundingClientRect();config.collapsed=!config.collapsed;layout();config.x=r.right-host.getBoundingClientRect().width;place();save()}
    function layout(){if(!root)return;root.querySelector('section').classList.toggle('collapsed',config.collapsed);root.querySelector('main').hidden=config.collapsed;root.querySelector('.control').title=(config.collapsed?'Rozwiń ':'Zwiń ')+title;place()}
    function render(){
        if(!root)return;
        root.querySelector('[data-enabled]').checked=config.enabled;root.querySelector('[data-auto-f]').checked=config.autoF;root.querySelector('[data-auto-collect]').checked=config.autoCollect;
        root.querySelector('.control').style.opacity=config.enabled?'1':'.5';
        const phases=['Poza kolejką','Wyszukiwanie przeciwnika','Znaleziono przeciwnika','Przygotowanie','Gotowość potwierdzona','Walka'];
        root.querySelector('[data-phase]').textContent=phases[state.phase] || 'Oczekiwanie na dane otchłani';
        root.querySelector('[data-character]').textContent=hero()?.nick || (hero()?.id?'Postać #'+hero().id:'Oczekiwanie na postać');
        const daily=state.summary;root.querySelector('[data-progress]').textContent=daily?'Etap '+(Number(daily.id)+1)+'/4 · '+daily.points_cur+'/'+daily.points_max+' pkt':'';
        root.querySelector('[data-collect]').disabled=!ready()||collecting||controller?.isBusy()||state.battle.active||state.phase===PHASE.BATTLING;
        const signature=JSON.stringify([profile,mappings,state.builds]);if(signature===buildSignature)return;buildSignature=signature;
        for(const [prof,label]of Object.entries(PROFESSIONS)){
            const select=root.querySelector('[data-prof="'+prof+'"]');select.replaceChildren();
            select.add(new Option('Aktualny zestaw','-1'));
            for(const build of Object.values(state.builds).sort((a,b)=>a.id-b.id))select.add(new Option(build.name&&!/^\[SET\.\d+\]$/.test(build.name)?build.name:'Zestaw '+build.id,String(build.id)));
            const selected=String(mappings[prof]??'')||'-1';if(selected!=='-1'&&!state.builds[selected])select.add(new Option('Niedostępny zestaw '+selected,selected));select.value=selected;
        }
    }
    function mount(){
        host=doc.createElement('div');host.id='gogatki-auto-otchlan';host.dataset.gogatkiVersion=version;host.style.cssText='all:initial;position:fixed;z-index:2147483000;';root=host.attachShadow({mode:'open'});
        root.innerHTML=`<style>
            :host{font:12px Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box;font:inherit;text-shadow:none;-webkit-text-stroke:0}[hidden]{display:none!important}
            section{width:min(242px,100vw);background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif}
            header{height:28px;display:flex;align-items:center;padding:0 6px;gap:6px;background:#252b31;cursor:grab;touch-action:none;user-select:none}strong{color:#12c9bd;font-weight:600;flex:1}
            button,select{color:#c7d0d9;background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;font:12px Arial,sans-serif;cursor:pointer}button:disabled{opacity:.5;cursor:default}
            button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}.control{display:flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;color:#12c9bd;background:none;border:0}
            main{padding:8px;max-height:calc(100vh - 30px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.switch{display:flex;align-items:center;gap:6px;margin:6px 0}
            input[type=checkbox]{appearance:none;display:inline-grid;place-content:center;width:14px;height:14px;margin:0;border:1px solid #668298;border-radius:3px;background:#171b20}input:checked:after{content:'';width:8px;height:5px;border-left:2px solid #12c9bd;border-bottom:2px solid #12c9bd;transform:rotate(-45deg) translateY(-1px)}
            .row{display:flex;align-items:center;gap:6px;margin:5px 0}.row span{flex:1}.row select{width:132px;max-width:65%;min-width:0}h3{margin:9px 0 5px;color:#12c9bd;font-weight:600}.hint,[data-character]{font-size:11px;color:#b1c0cb}.hint{margin:7px 0}.phase{margin-top:8px;color:#12c9bd}[role=status]{font-size:11px;margin-top:6px;overflow-wrap:anywhere}.actions{display:flex;gap:5px;margin-top:8px}.actions button{flex:1;min-width:0;background:#38566c;border-color:#6d879a}.character-list{max-height:210px;overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.character-row{display:flex;align-items:center;gap:3px;margin:5px 0}.character-row label{display:flex;align-items:center;gap:5px;flex:1;min-width:0}.character-row span{overflow-wrap:anywhere;font-size:11px}.character-row button{display:flex;padding:3px}.character-row input{flex-shrink:0}
            .collapsed{width:28px;height:28px}.collapsed header{height:26px;justify-content:center;padding:0}.collapsed header strong{display:none}.collapsed .control{width:26px;height:26px}
        </style><section class="panel"><header><strong data-title></strong><button class="control" type="button" aria-label="Zwiń lub rozwiń Auto Otchłań">${icon}</button></header><main><div data-character></div><label class="switch"><input type="checkbox" data-enabled>Włącz auto otchłań</label><label class="switch"><input type="checkbox" data-auto-f>Auto F</label><label class="switch"><input type="checkbox" data-auto-collect>Automatycznie odbieraj nagrody</label><h3>Zestawy pod profesje</h3><div data-builds></div><p class="hint">Domyślnie pozostaje aktualny zestaw.</p><div class="phase" data-phase></div><div data-progress></div><div class="actions"><button type="button" data-refresh>Odśwież zestawy</button><button type="button" data-collect>Odbierz skrzynki</button></div><details><summary>Postacie i kolejność</summary><div data-character-queue></div></details><div role="status">Gotowy. Włącz automat, aby zacząć.</div></main></section>`;
        root.querySelector('[data-title]').textContent=title;
        root.querySelector('.control').setAttribute('aria-label','Zwiń lub rozwiń '+title);
        for(const [prof,label]of Object.entries(PROFESSIONS)){const row=doc.createElement('label');row.className='row';const text=doc.createElement('span');text.textContent=label;const select=doc.createElement('select');select.dataset.prof=prof;select.setAttribute('aria-label','Zestaw — '+label);select.onchange=()=>{mappings[prof]=select.value;try{GM_setValue(mappingKey(),{...mappings})}catch{say('Nie udało się zapisać zestawu.')}controller.changed()};row.append(text,select);root.querySelector('[data-builds]').append(row)}
        root.querySelector('[data-enabled]').onchange=event=>{config.enabled=event.target.checked;if(!config.enabled&&characterQueue?.active())characterQueue.stop('Kolejka zatrzymana.');if(config.enabled)controller.changed();else controller.disable();save();say(config.enabled?'Automat włączony.':'Automat wyłączony.');render()};
        root.querySelector('[data-auto-f]').onchange=event=>{config.autoF=event.target.checked;controller.changed();save()};
        root.querySelector('[data-auto-collect]').onchange=event=>{config.autoCollect=event.target.checked;if(!config.autoCollect&&characterQueue?.active())characterQueue.stop('Wyłączono odbiór nagród. Kolejka zatrzymana.');config.autoCollect=event.target.checked;controller.collectChanged();save()};
        root.querySelector('[data-refresh]').onclick=()=>{installHook(true);buildSource.refresh(true);buildSignature='';render();say(Object.keys(state.builds).length?'Lista odświeżona.':'Otwórz zestawy postaci w grze, aby wczytać ich listę.')};
        root.querySelector('[data-collect]').onclick=async()=>{if(!ready()||collecting||controller.isBusy()||state.battle.active||state.phase===PHASE.BATTLING)return;const battle=state.battleSerial,summary=state.summary?{...state.summary}:null;collecting=true;render();try{await request('match&a=collect');if(state.battleSerial===battle)controller.rewardsCollected(summary);say('Skrzynki odebrane.')}catch(error){say(error.message)}finally{collecting=false;render()}};
        const control=root.querySelector('.control');control.onclick=collapse;control.oncontextmenu=event=>{event.preventDefault();collapse()};
        const header=root.querySelector('header');let drag=null;
        header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;const r=host.getBoundingClientRect();drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:r.left,top:r.top};header.setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation()});
        header.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;config.x=drag.left+event.clientX-drag.x;config.y=drag.top+event.clientY-drag.y;place()});
        const end=event=>{if(!drag||drag.id!==event.pointerId)return;drag=null;const r=host.getBoundingClientRect();config.x=r.left;config.y=r.top;save();if(header.hasPointerCapture(event.pointerId))header.releasePointerCapture(event.pointerId)};
        for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,end);
        doc.body.append(host);updateProfile();layout();render();
        characterQueue=installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status:say,request,reportError,inspecting:value=>{checkingRewards=value}});
        sizeObserver=new ResizeObserver(place);sizeObserver.observe(root.querySelector('section'));
    }
    function refresh(){
        if(stopped)return;
        installHook();installNativeCloseAdapter();updateProfile();buildSource.refresh();
        if(!host&&doc.body&&hero()?.id)mount();
        if(host){if(!characterQueue)characterQueue=installAbyssCharacterQueue({w,root,state,config,controller,ready,read,save,status:say,request,reportError,inspecting:value=>{checkingRewards=value}});characterQueue?.tick();render();void controller.tick()}
    }
    function destroy(){if(stopped)return;stopped=true;sizeObserver?.disconnect();characterQueue?.destroy();controller.destroy();w.clearInterval(loadTimer);w.clearInterval(loop);for(const cancel of [...pendingRequests])cancel();for(const restore of restorers.reverse())restore();host?.remove();w.removeEventListener('resize',place);delete w.__gogatkiAutoAbyss}
    w.__gogatkiAutoAbyss=Object.freeze({destroy,version});
    w.addEventListener('resize',place);w.addEventListener('pagehide',destroy,{once:true});
    installHook();refresh();
    loadTimer=w.setInterval(()=>{installHook();if(hookWrapper){w.clearInterval(loadTimer);loadTimer=null}},10);
    loop=w.setInterval(refresh,250);
}

