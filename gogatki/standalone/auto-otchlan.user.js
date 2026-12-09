// ==UserScript==
// @name         Auto Otchłań — samodzielny (SI/NI)
// @namespace    gogatki.local.auto-otchlan.standalone
// @version      1.0.2
// @description  Auto Otchłań wyodrębnione z Gargonem: kolejka, akceptacja, zestawy pod profesje, Auto F i odbiór skrzynek.
// @author       Gogatki; oryginalny moduł: Gargonem
// @match        https://*.margonem.pl/*
// @match        https://*.margonem.com/*
// @match        http://*.margonem.pl/*
// @match        http://*.margonem.com/*
// @exclude      *://www.margonem.pl/*
// @exclude      *://www.margonem.com/*
// @exclude      *://forum.margonem.pl/*
// @exclude      *://forum.margonem.com/*
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
// @exclude      *://dev-commons.margonem.pl/*
// @exclude      *://dev-commons.margonem.com/*
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @noframes
// @downloadURL  https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/auto-otchlan.user.js
// @updateURL    https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/auto-otchlan.user.js
// ==/UserScript==
(() => {
function startAutoAbyss(options) {
    'use strict';
    options=options || {};
    const w=unsafeWindow,doc=w.document;
    const title=options.title || 'Auto Otchłań';
    if(w.top!==w.self) return;
    if(w.__gogatkiAutoAbyss) {
        if(options.panel && typeof w.__gogatkiAutoAbyss.destroy==='function') w.__gogatkiAutoAbyss.destroy();
        else return;
    }
    const world=/^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(w.location.hostname.toLowerCase());
    if(!world || ['www','forum','commons','new','dev-commons'].includes(world[1])) return;
    // Extracted from Gargonem's autoAbyss and matchmaking helpers.
// Original source: KoniecDniaDziecka/test/margonem-sources/gargonem.original.js
// Gargonem SHA-256: 1fa3e175c079698bc29ed0a5df223fd5b07297a58b95974e2b83bddf10ac5859
// Independent adapter; no React, Gargonem runtime, purchases or remote code loading.
const PHASE = Object.freeze({NONE:0, SEARCHING:1, FOUND:2, PREPARATION:3, ACCEPTED:4, BATTLING:5});
const PROFESSIONS = Object.freeze({w:'Wojownik',p:'Paladyn',b:'Tancerz ostrzy',m:'Mag',t:'Tropiciel',h:'Łowca'});
function suitableProfessions(build, heroProf, item) {
    const name = String(build.name || '').toLowerCase();
    if (!Array.isArray(build.items) || !Number.isFinite(build.skillsLearnt) || !Number.isFinite(build.skillsTotal) ||
        build.skillsLearnt < .7 * build.skillsTotal || build.items.some((id,index) => !(item(id)?.loc === 'g' || index === 6 && heroProf === 'w')) ||
        ['kolos','tytan','ustawk','10'].some(word => name.includes(word))) return [];
    if (name.includes('exp')) return Object.keys(PROFESSIONS);
    const abbreviated = name.replace(/pvp|1h|2h|ogień|ogien|blysk|błysk|zimno|fizyk|gr|truta|\s/g,'').trim();
    if (/^[wpbmth]+$/.test(abbreviated)) return [...new Set(abbreviated)];
    const aliases = {w:['woj','wojownik'],p:['pal','paladyn'],b:['tanc','tancerz','tańc'],m:['mag'],h:['lowca','łowca'],t:['trop','tropiciel']};
    const named = Object.keys(aliases).filter(prof => aliases[prof].some(word => name.includes(word)));
    if (named.length) return named;
    const has = (...words) => words.some(word => name.includes(word));
    if (heroProf === 'w') { if (has('1h','gr')) return ['b','h','t']; if (has('2h')) return ['m','p','w']; }
    if (heroProf === 'p' || heroProf === 't') { if (has('ogien','ogień')) return ['b','h','t']; if (has('blysk','błysk')) return ['p','w']; if (has('zimno')) return ['m']; }
    if (heroProf === 'b' && has('gr','truta')) return Object.keys(PROFESSIONS);
    if (heroProf === 'm') { if (has('ogien','ogień')) return ['b','h','t']; if (has('zimno','blysk','błysk')) return ['m','p','w']; }
    if (heroProf === 'h') { if (has('truta')) return ['m','p','w']; if (has('gr')) return ['p','w','b','h','t']; }
    return [];
}
function chooseBuild(prof, mappings, builds, heroProf, item) {
    if (Object.hasOwn(mappings,prof) && mappings[prof] !== '') {
        if (String(mappings[prof]) === '-1') return {build:null};
        const build = builds[String(mappings[prof])];
        return build ? {build} : {error:'Wybrany zestaw jest niedostępny. Otwórz zestawy postaci w grze.'};
    }
    let best = null, specificity = Infinity;
    for (const build of Object.values(builds)) {
        const professions = suitableProfessions(build,heroProf,item);
        if (professions.includes(prof) && professions.length < specificity) { best = build; specificity = professions.length; }
    }
    return {build:best};
}
function createState() {
    return {profile:null,phase:null,revision:0,confirmation:null,preparation:null,builds:{},current:null,battle:{active:false,ended:false,auto:false},summary:null,battleSerial:0,rewardSerial:0,rewardSignature:null};
}
function consume(state, packet, profile, heroId) {
    if (!packet || typeof packet !== 'object' || !profile) return;
    if (state.profile !== profile) { const revision=state.revision+1; Object.assign(state,createState(),{profile,revision}); }
    const before = JSON.stringify([state.phase,state.preparation?.opponent_prof,state.preparation?.opponent_id,state.confirmation?.opponent_id,state.confirmation?.accept]);
    if (packet.builds) {
        const data = packet.builds;
        if (data.action === 'INIT') state.builds = {};
        for (const build of Array.isArray(data.list)?data.list:[]) if (build && Number.isInteger(Number(build.id)) && Number(build.id)>=0) {
            state.builds[String(build.id)] = {...state.builds[String(build.id)],...build,id:Number(build.id)};
        }
        if (data.currentId != null && Number.isInteger(Number(data.currentId))) state.current = Number(data.currentId);
    }
    if (Number.isInteger(Number(packet.matchmaking_state)) && packet.matchmaking_state != null && Number(packet.matchmaking_state)>=0 && Number(packet.matchmaking_state)<=5) {
        state.phase = Number(packet.matchmaking_state);
        if (state.phase !== PHASE.FOUND) state.confirmation=null;
        if (![PHASE.PREPARATION,PHASE.ACCEPTED].includes(state.phase)) state.preparation=null;
    }
    if (packet.matchmaking_confirmation && state.phase === PHASE.FOUND) state.confirmation={...packet.matchmaking_confirmation};
    if (packet.matchmaking_preparation && [PHASE.PREPARATION,PHASE.ACCEPTED].includes(state.phase)) state.preparation={...packet.matchmaking_preparation};
    if (packet.f) {
        const f=packet.f;
        if (f.init != null) {
            if (!state.battle.active || state.battle.ended) state.battleSerial++;
            state.battle={active:true,ended:false,auto:false};
        }
        const self=f.w?.[String(heroId)] ?? Object.values(f.w || {}).find(w=>String(w.id)===String(heroId));
        if (self?.fast != null) state.battle.auto=Number(self.fast)===1;
        if (Number(f.auto)===1) state.battle.auto=true;
        if (Number(f.endBattle)===1) state.battle.ended=true;
        if (Number(f.close)===1) state.battle={active:false,ended:false,auto:false};
    }
    if (packet.match_summary?.daily_stage) {
        state.summary={...packet.match_summary.daily_stage};
        const signature=JSON.stringify([state.battleSerial,state.summary.id,state.summary.points_cur,state.summary.points_max]);
        if(signature!==state.rewardSignature){state.rewardSignature=signature;state.rewardSerial++;}
    }
    const after=JSON.stringify([state.phase,state.preparation?.opponent_prof,state.preparation?.opponent_id,state.confirmation?.opponent_id,state.confirmation?.accept]);
    if (before!==after) state.revision++;
}
function createController(state, api) {
    let busy=false,stopped=false,withdraw=false,syncedProfile=null,collected=null;
    const cooldown=new Map();
    const settings=()=>api.settings();
    const stamp=()=>({revision:state.revision,profile:state.profile});
    const valid=(token,enabled=true)=>!stopped && api.ready() && state.profile===token.profile && state.revision===token.revision && settings().enabled===enabled;
    async function action(command,text,token,enabled=true,guard=()=>true) {
        if ((cooldown.get(command) ?? -Infinity)+2000>api.now()) return false;
        await api.delay(450+Math.random()*300);
        if (!valid(token,enabled) || !guard()) return false;
        cooldown.set(command,api.now()); api.status(text);
        await api.request(command);
        return true;
    }
    const rewardKey=()=>state.profile+':'+state.rewardSerial;
    const canCollect=()=>[PHASE.NONE,PHASE.SEARCHING].includes(state.phase) && !state.battle.active && (api.canCollect?.() ?? true);
    async function autoCollect(token) {
        const key=rewardKey(),battle=state.battleSerial,enabled=settings().enabled;
        let attempted=false;
        try {
            if(await action('match&a=collect','Odbieranie nagród z otchłani…',token,enabled,()=>{
                if(!settings().autoCollect||!canCollect())return false;
                attempted=true;return true;
            })) {
                collected=state.battleSerial===battle?rewardKey():key;
                api.status('Nagrody z otchłani odebrane.');
            }
        } catch(error) {
            if(attempted && state.profile===token.profile)collected=key;
            if(valid(token,enabled))api.status('Nie udało się odebrać nagród: '+error.message+' Możesz ponowić ręcznie.');
        }
    }
    async function tick() {
        if (busy || stopped || !api.ready() || !state.profile) return;
        const token=stamp();
        busy=true;
        try {
            if (!settings().enabled && withdraw && state.phase===PHASE.SEARCHING) {
                await action('match&a=signout','Wypisywanie z kolejki…',token,false); return;
            }
            if(settings().autoCollect && canCollect() && collected!==rewardKey()) {
                await autoCollect(token); return;
            }
            if (state.phase===null && (settings().enabled || settings().autoCollect)) {
                if (syncedProfile===state.profile) { api.status('Otwórz otchłań w grze, aby odczytać jej stan.'); return; }
                if (await action('match&a=main','Odczyt stanu otchłani…',token,settings().enabled)) syncedProfile=token.profile;
                return;
            }
            if (!settings().enabled) return;
            withdraw=false;
            if (state.phase===PHASE.NONE) {
                if (!state.battle.active) await action('match&a=signin','Zapisywanie do kolejki…',token);
                else if (state.battle.ended) await action('fight&a=nextmatch','Przechodzenie do kolejnej walki…',token);
            } else if (state.phase===PHASE.FOUND && state.confirmation?.accept!=null && Number(state.confirmation.accept)===0) {
                await action('match&a=accept_opp&ans=1','Akceptowanie przeciwnika…',token,true,()=>state.confirmation?.accept!=null&&Number(state.confirmation.accept)===0);
            } else if (state.phase===PHASE.PREPARATION) {
                const prof=state.preparation?.opponent_prof;
                if (!Object.hasOwn(PROFESSIONS,prof)) { api.status('Oczekiwanie na profesję przeciwnika…'); return; }
                const selection=chooseBuild(prof,api.mappings(),state.builds,api.heroProf(),api.item);
                if (selection.error) { api.pause(selection.error); return; }
                const build=selection.build;
                if (build && String(build.id)!==String(state.current)) {
                    const skillshop=api.skillsOpen()?'&skillshop=1':'';
                    if (!await action('builds&action=updateCurrent&id='+build.id+skillshop,'Zmiana zestawu na '+(build.name||build.id)+'…',token)) return;
                    for(let i=0;i<50 && valid(token) && String(state.current)!==String(build.id);i++) await api.delay(100);
                    if (!valid(token)) return;
                    if (String(state.current)!==String(build.id)) { api.pause('Gra nie potwierdziła zmiany zestawu. Sprawdź zestaw i włącz ponownie.'); return; }
                }
                if(valid(token)) await action('match&a=prepared','Potwierdzanie przygotowania…',token);
            } else if (state.phase===PHASE.BATTLING && settings().autoF && state.battle.active && !state.battle.auto && !state.battle.ended) {
                await action('fight&a=f&enabled=1','Włączanie Auto F…',token,true,()=>settings().autoF&&state.battle.active&&!state.battle.auto&&!state.battle.ended);
            }
        } catch(error) { if (valid(token)) api.pause('Automat zatrzymany: '+error.message); }
        finally { busy=false; }
    }
    return {tick,disable(){withdraw=true;state.revision++;void tick();},changed(){syncedProfile=null;state.revision++;},collectChanged(){collected=null;syncedProfile=null;state.revision++;},rewardsCollected(){collected=rewardKey();},destroy(){stopped=true;state.revision++;},isBusy:()=>busy};
}

    const SETTINGS='gogatki:auto-otchlan:settings:v1';
    const defaults={enabled:false,autoF:false,autoCollect:false,collapsed:false,x:null,y:100};
    function read(key,fallback){try{return GM_getValue(key,fallback)}catch{return fallback}}
    const saved=read(SETTINGS,{});
    const config={...defaults,...saved};
    config.enabled=config.enabled===true;config.autoF=config.autoF===true;config.autoCollect=config.autoCollect===true;config.collapsed=config.collapsed===true;
    const state=createState(),restorers=[],pendingRequests=new Set();
    let stopped=false,host=null,root=null,controller=null,hookOwner=null,hookWrapper=null,hookKey='',parserDepth=0,parserFailed=false,packets=[];
    let profile=null,mappings={},buildSignature='',collecting=false,loadTimer=null,loop=null;
    const hero=()=>w.Engine?.hero?.d || w.hero;
    const profileOf=()=>hero()?.id?w.location.hostname.toLowerCase()+':'+hero().id:null;
    const ready=()=>!stopped && typeof w._g==='function' && !!hero()?.id && !!hookWrapper &&
        (w.Engine?w.Engine.allInit!==false:w.g?.init==null||w.g.init>4) && !(w.Engine?.lock || w.g?.lock)?.check?.('logoff');
    function save(){try{GM_setValue(SETTINGS,{...config})}catch{say('Nie udało się zapisać ustawień.')}}
    function mappingKey(){return 'gogatki:auto-otchlan:builds:v1:'+profile}
    function updateProfile(){
        const next=profileOf();
        if(next===profile)return;
        profile=next;const revision=state.revision+1;Object.assign(state,createState(),{profile,revision});
        const stored=profile?read(mappingKey(),{}):{};
        mappings=stored&&typeof stored==='object'&&!Array.isArray(stored)?{...stored}:{};
        buildSignature='';render();
    }
    function say(text){if(root)root.querySelector('[role=status]').textContent=text;else w.console?.debug('[Auto Otchłań]',text)}
    function pause(text){config.enabled=false;controller?.disable();save();say(text);render()}
    function item(id){try{return w.Engine?Object.values(w.Engine.items?.test?.()?.items || {}).find(i=>String(i.id)===String(id)):w.g?.item?.[id]}catch{return null}}
    function snapshot(packet){
        if(!packet||typeof packet!=='object')return null;
        try{return JSON.parse(JSON.stringify({builds:packet.builds,f:packet.f,matchmaking_state:packet.matchmaking_state,
            matchmaking_confirmation:packet.matchmaking_confirmation,matchmaking_preparation:packet.matchmaking_preparation,
            match_summary:packet.match_summary,msg:packet.msg}))}catch{return null}
    }
    function receive(packet){
        if(stopped||!packet)return;
        updateProfile();consume(state,packet,profile,hero()?.id);
        if(Array.isArray(packet.msg)&&packet.msg.some(text=>String(text).includes('Możesz zapisać się od '))) pause('Dzienny limit otchłani został osiągnięty.');
        render();
    }
    function installHook(){
        const owner=w.Engine?.communication || w,key=w.Engine?'parseJSON':'parseInput';
        if(typeof owner?.[key]!=='function'||owner[key]===hookWrapper)return;
        const original=owner[key];
        function wrapped(...args){
            if(!parserDepth)parserFailed=false;
            packets.push(snapshot(args[0]));parserDepth++;
            try{return original.apply(this,args)}catch(error){parserFailed=true;throw error}
            finally{parserDepth--;if(!parserDepth){const queued=packets;packets=[];if(!parserFailed&&!stopped)for(const packet of queued)receive(packet)}}
        }
        try{owner[key]=wrapped;if(owner[key]!==wrapped)return}catch{return}
        hookOwner=owner;hookKey=key;hookWrapper=wrapped;
        restorers.push(()=>{if(owner[key]===wrapped)owner[key]=original});
    }
    function request(command){
        return new Promise((resolve,reject)=>{
            if(stopped||!profile){reject(Error('Postać nie jest gotowa.'));return}
            const requestedProfile=profile;let finished=false;
            const finish=(error,response)=>{if(finished)return;finished=true;w.clearTimeout(timer);pendingRequests.delete(cancel);error?reject(error):resolve(response)};
            const cancel=()=>finish(Error('Zatrzymano dodatek.'));
            const timer=w.setTimeout(()=>finish(Error('Brak odpowiedzi serwera.')),10000);pendingRequests.add(cancel);
            try{w._g(command,response=>{
                if(stopped||profileOf()!==requestedProfile){finish(Error('Zmieniono postać.'));return}
                if(response?.e==='error'||response?.error){finish(Error(String(response.error||response.w||'Serwer odrzucił polecenie.')));return}
                receive(snapshot(response));finish(null,response);
            })}catch(error){finish(error)}
        });
    }
    controller=createController(state,{settings:()=>config,mappings:()=>mappings,ready,now:()=>Date.now(),
        canCollect:()=>!collecting && !(w.Engine?.lock || w.g?.lock)?.check?.('battle'),
        heroProf:()=>hero()?.prof,item,skillsOpen:()=>w.Engine?!!w.Engine.skills:doc.getElementById('skills')?.style.display==='block',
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
            select.add(new Option('Automatycznie',''));select.add(new Option('Aktualny zestaw','-1'));
            for(const build of Object.values(state.builds).sort((a,b)=>a.id-b.id))select.add(new Option(build.name&&!/^\[SET\.\d+\]$/.test(build.name)?build.name:'Zestaw '+build.id,String(build.id)));
            const selected=String(mappings[prof]??'');if(selected!==''&&selected!=='-1'&&!state.builds[selected])select.add(new Option('Niedostępny zestaw '+selected,selected));select.value=selected;
        }
    }
    function mount(){
        host=doc.createElement('div');host.id='gogatki-auto-otchlan';host.style.cssText='all:initial;position:fixed;z-index:2147483000;';root=host.attachShadow({mode:'open'});
        root.innerHTML=`<style>
            :host{font:12px Arial,sans-serif;color:#c7d0d9}*{box-sizing:border-box;font:inherit;text-shadow:none;-webkit-text-stroke:0}[hidden]{display:none!important}
            section{width:min(280px,100vw);background:#171b20;color:#c7d0d9;border:1px solid #668298;border-radius:4px;overflow:hidden;font:12px/1.4 Arial,sans-serif}
            header{height:28px;display:flex;align-items:center;padding:0 6px;gap:6px;background:#252b31;cursor:grab;touch-action:none;user-select:none}strong{color:#12c9bd;font-weight:600;flex:1}
            button,select{color:#c7d0d9;background:#252b31;border:1px solid #668298;border-radius:3px;padding:4px;font:12px Arial,sans-serif;cursor:pointer}button:disabled{opacity:.5;cursor:default}
            button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}.control{display:flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;color:#12c9bd;background:none;border:0}
            main{padding:8px;max-height:calc(100vh - 30px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.switch{display:flex;align-items:center;gap:6px;margin:6px 0}
            input[type=checkbox]{appearance:none;display:inline-grid;place-content:center;width:14px;height:14px;margin:0;border:1px solid #668298;border-radius:3px;background:#171b20}input:checked:after{content:'';width:8px;height:5px;border-left:2px solid #12c9bd;border-bottom:2px solid #12c9bd;transform:rotate(-45deg) translateY(-1px)}
            .row{display:flex;align-items:center;gap:6px;margin:5px 0}.row span{flex:1}.row select{width:152px;min-width:0}h3{margin:9px 0 5px;color:#12c9bd;font-weight:600}.hint,[data-character]{font-size:11px;color:#b1c0cb}.hint{margin:7px 0}.phase{margin-top:8px;color:#12c9bd}[role=status]{font-size:11px;margin-top:6px;overflow-wrap:anywhere}.actions{display:flex;gap:5px;margin-top:8px}.actions button{flex:1;background:#38566c;border-color:#6d879a}
            .collapsed{width:28px;height:28px}.collapsed header{height:26px;justify-content:center;padding:0}.collapsed header strong{display:none}.collapsed .control{width:26px;height:26px}
        </style><section class="panel"><header><strong data-title></strong><button class="control" type="button" aria-label="Zwiń lub rozwiń Auto Otchłań">${icon}</button></header><main><div data-character></div><label class="switch"><input type="checkbox" data-enabled>Włącz auto otchłań</label><label class="switch"><input type="checkbox" data-auto-f>Auto F</label><label class="switch"><input type="checkbox" data-auto-collect>Automatycznie odbieraj nagrody</label><h3>Zestawy pod profesje</h3><div data-builds></div><p class="hint">Automatycznie: dobór po nazwie zestawu; bez dopasowania zostaje aktualny.</p><div class="phase" data-phase></div><div data-progress></div><div class="actions"><button type="button" data-refresh>Odśwież zestawy</button><button type="button" data-collect>Odbierz skrzynki</button></div><div role="status">Gotowy. Włącz automat, aby zacząć.</div></main></section>`;
        root.querySelector('[data-title]').textContent=title;
        root.querySelector('.control').setAttribute('aria-label','Zwiń lub rozwiń '+title);
        for(const [prof,label]of Object.entries(PROFESSIONS)){const row=doc.createElement('label');row.className='row';const text=doc.createElement('span');text.textContent=label;const select=doc.createElement('select');select.dataset.prof=prof;select.setAttribute('aria-label','Zestaw — '+label);select.onchange=()=>{mappings[prof]=select.value;try{GM_setValue(mappingKey(),{...mappings})}catch{say('Nie udało się zapisać zestawu.')}controller.changed()};row.append(text,select);root.querySelector('[data-builds]').append(row)}
        root.querySelector('[data-enabled]').onchange=event=>{config.enabled=event.target.checked;if(config.enabled)controller.changed();else controller.disable();save();say(config.enabled?'Automat włączony.':'Automat wyłączony.');render()};
        root.querySelector('[data-auto-f]').onchange=event=>{config.autoF=event.target.checked;controller.changed();save()};
        root.querySelector('[data-auto-collect]').onchange=event=>{config.autoCollect=event.target.checked;controller.collectChanged();save()};
        root.querySelector('[data-refresh]').onclick=()=>{buildSignature='';render();say(Object.keys(state.builds).length?'Lista odświeżona.':'Otwórz zestawy postaci w grze, aby wczytać ich listę.')};
        root.querySelector('[data-collect]').onclick=async()=>{if(!ready()||collecting||controller.isBusy()||state.battle.active||state.phase===PHASE.BATTLING)return;const battle=state.battleSerial;collecting=true;render();try{await request('match&a=collect');if(state.battleSerial===battle)controller.rewardsCollected();say('Skrzynki odebrane.')}catch(error){say(error.message)}finally{collecting=false;render()}};
        const control=root.querySelector('.control');control.onclick=collapse;control.oncontextmenu=event=>{event.preventDefault();collapse()};
        const header=root.querySelector('header');let drag=null;
        header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;const r=host.getBoundingClientRect();drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:r.left,top:r.top};header.setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation()});
        header.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;config.x=drag.left+event.clientX-drag.x;config.y=drag.top+event.clientY-drag.y;place()});
        const end=event=>{if(!drag||drag.id!==event.pointerId)return;drag=null;const r=host.getBoundingClientRect();config.x=r.left;config.y=r.top;save();if(header.hasPointerCapture(event.pointerId))header.releasePointerCapture(event.pointerId)};
        for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,end);
        doc.body.append(host);updateProfile();layout();render();
    }
    function refresh(){
        if(stopped)return;
        installHook();updateProfile();
        if(!host&&doc.body&&hero()?.id)mount();
        if(host){render();void controller.tick()}
    }
    function destroy(){if(stopped)return;stopped=true;controller.destroy();w.clearInterval(loadTimer);w.clearInterval(loop);for(const cancel of [...pendingRequests])cancel();for(const restore of restorers.reverse())restore();host?.remove();w.removeEventListener('resize',place);delete w.__gogatkiAutoAbyss}
    w.__gogatkiAutoAbyss=Object.freeze({destroy});
    w.addEventListener('resize',place);w.addEventListener('pagehide',destroy,{once:true});
    installHook();refresh();
    loadTimer=w.setInterval(()=>{installHook();if(hookWrapper){w.clearInterval(loadTimer);loadTimer=null}},10);
    loop=w.setInterval(refresh,250);
}

startAutoAbyss();
})();
