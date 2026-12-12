const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=process.env.ABYSS_TEST_BASE||path.join(__dirname,'../gogatki'),standalone=process.env.AUTO_ABYSS_STANDALONE==='1';const source=fs.readFileSync(path.join(base,standalone?'standalone/auto-otchlan.user.js':'modules/otchlan-plus.js'),'utf8');
const chars=[{id:1,nick:'Pierwsza',world:'alpha',lvl:100,prof:'w'},{id:2,nick:'Druga',world:'beta',lvl:50,prof:'m'},{id:3,nick:'Trzecia',world:'alpha',lvl:80,prof:'p'}];
function setup({ni,chars}){
 const cookie=name=>document.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
 const read=(key,fallback)=>{try{return cookie(key)?JSON.parse(decodeURIComponent(cookie(key))):fallback}catch{return fallback}};
 const write=(key,value)=>{document.cookie=key+'='+encodeURIComponent(JSON.stringify(value))+';path=/;domain=.margonem.pl;Secure;SameSite=Lax'};
 window.unsafeWindow=window;document.cookie='user_id=123;path=/;domain=.margonem.pl';document.cookie='hs3=fixture;path=/;domain=.margonem.pl';
 const id=Number(cookie('mchar_id')||1),char=chars.find(c=>c.id===id);window.fixtureHero={...char,x:1,y:1};window.locked=false;window.signingOut=false;
 window.fixture=()=>read('fixture_abyss',{commands:[],switches:[],collected:[]});window.changeFixture=fn=>{const data=fixture();fn(data);write('fixture_abyss',data)};
 window.GM_getValue=(k,d)=>read('gm_'+encodeURIComponent(k),d);window.GM_setValue=(k,v)=>write('gm_'+encodeURIComponent(k),v);
 window.GogatkiRuntime={register:d=>d.start()};window.nativeParser=packet=>{delete packet.match_summary;delete packet.match_main;delete packet.match_profile;delete packet.f;return 'parsed'};
 const close=()=>{changeFixture(d=>d.commands.push('close:'+id));locked=false;emit({matchmaking_state:0,f:{close:1}})};
 if(ni){window.Engine={allInit:true,hero:{d:fixtureHero},map:{d:{id:1}},communication:{parseJSON:nativeParser},items:{test:()=>({items:{}})},lock:{check:k=>k==='battle'?locked:signingOut},battle:{close},changePlayer:{changePlayerRequest(targetId){const target=chars.find(c=>c.id===targetId);changeFixture(d=>d.switches.push(targetId));document.cookie='mchar_id='+targetId+';path=/;domain=.margonem.pl';location.replace('https://'+target.world+'.margonem.pl/')}}};window.emit=packet=>Engine.communication.parseJSON(packet)}else{window.hero=fixtureHero;window.g={init:5,item:{},lock:{check:k=>k==='battle'?locked:signingOut}};window.parseInput=nativeParser;window.emit=packet=>parseInput(packet);window.battle_close=close}
 window.currentStage=()=>read('stage_'+id,{id:0,points_cur:0,points_max:20});
 window.profileStages=()=>{
  const current=currentStage(),stages={};
  for(let n=0;n<4;n++){const max=[6,9,12,15][n],done=n<current.id||n===current.id&&current.points_cur>=current.points_max,points=done?max:n===current.id?current.points_cur:0,rewards=done?max/3:Math.floor(points/3);
   stages[n]={id:n,points_cur:points,points_max:max,points_step:3,rewards_last:done&&n<current.id||read('claimed_'+id,false)?rewards:0,rewards_cur:rewards,rewards_max:max/3};}
  return stages;
 };
 window._g=(q,cb)=>{
  changeFixture(d=>d.commands.push(id+':'+q));let packet={};
  if(q==='match&a=main')packet={matchmaking_state:window.nativeMatchPhase||0,match_main:{status:1,matches_cur:108,matches_min:0,season:20,warnings_max:9,warnings_cur:0}};
  else if(q==='match&a=profile')packet={match_profile:window.missingProgress?{}:{daily_stages:profileStages()}};
  else if(q==='fight&a=exit')packet={matchmaking_state:0,f:{close:1}};
  else if(q==='match&a=signin')packet={matchmaking_state:window.nativeMatchPhase=1};
  else if(q==='match&a=signout')packet={matchmaking_state:window.nativeMatchPhase=0};
  else if(q==='match&a=collect'){if(window.rejectRewards)packet={e:'ok',alert:'Brak miejsca w torbie.'};else{changeFixture(d=>d.collected.push(id));write('claimed_'+id,true);packet={match_summary:{daily_stage:currentStage()}};}}
  else if(q==='logoff&a=start'){signingOut=true;setTimeout(()=>{const targetId=Number(cookie('mchar_id'));changeFixture(d=>{if(d.switches.at(-1)!==targetId)d.switches.push(targetId)})},50);return}
  else throw Error('Unexpected game command '+q);
  setTimeout(()=>{if(q==='fight&a=exit'){locked=false;window.nativeMatchPhase=0;}emit(packet);cb?.(packet)},25);
 };
 window.finishAbyss=()=>{locked=true;emit({matchmaking_state:5,f:{init:1}});write('stage_'+id,{id:3,points_cur:20,points_max:20});emit({matchmaking_state:0,f:{endBattle:1},match_summary:{daily_stage:currentStage()}})};
}
function finalRewardFixture(scenario){
 window.finalScenario=scenario;
 const cookie=name=>document.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
 const write=(key,value)=>document.cookie=key+'='+encodeURIComponent(JSON.stringify(value))+';path=/;domain=.margonem.pl;Secure';
 const counts=window.profileStages;window.profileStages=()=>{
  if(fixtureHero.id!==1)return counts();
  const stage=currentStage(),list={};
  for(let id=0;id<4;id++){const max=[6,9,12,15][id],points=id<3?max:stage.points_cur,cur=Math.floor(points/3);
   list[id]={id,points_cur:points,points_max:max,points_step:3,rewards_cur:cur,rewards_max:max/3,rewards_last:id<3?cur:Number(cookie('last_1')||4)};}
  return list;
 };
 window.confirmFinalClose=()=>{locked=false;window.nativeMatchPhase=0;emit({matchmaking_state:0,f:{close:1},msg:['Możesz zapisać się od następnego dnia']})};
 const send=window._g;window._g=(q,cb)=>{
  if(fixtureHero.id===1&&q==='fight&a=nextmatch'){
   changeFixture(d=>d.commands.push('1:'+q));const packet={matchmaking_state:0,msg:['Możesz zapisać się od następnego dnia']};setTimeout(()=>{emit(packet);cb?.(packet)},25);return;
  }
  if(fixtureHero.id===1&&q==='fight&a=exit'){
   if(scenario==='noack'){changeFixture(d=>d.commands.push('1:'+q));setTimeout(()=>cb?.({e:'ok'}),25);return;}
   if(scenario==='manual'){changeFixture(d=>d.commands.push('1:'+q));confirmFinalClose();cb?.({e:'ok'});return;}
   return send(q,packet=>{confirmFinalClose();cb?.(packet)});
  }
  if(fixtureHero.id===1&&q==='match&a=collect'){
   return send(q,packet=>{write('last_1',5);emit({match_profile:{daily_stages:profileStages()},msg:['Możesz zapisać się od następnego dnia']});cb?.(packet)});
  }
  return send(q,cb);
 };
 window.finishFinalAbyss=()=>{
  locked=true;emit({matchmaking_state:5,f:{init:1}});write('stage_1',{id:3,points_cur:15,points_max:15});
  // The final reward summary is only delivered after exiting the ended fight.
  emit({matchmaking_state:0,f:{endBattle:1}});
 };
}
function nativeCallbacks(order){
 if(!window.Engine)return;
 window.closeCalls=[];window.forwarded=[];window.lastCloseOptions=null;window.pendingCloseError='';
 const nativeClose=function(options){const automatic=options.auto;closeCalls.push(automatic);lastCloseOptions=options;return automatic?'automatic-close':'manual-close'};
 function pvpHook(original){const after=args=>forwarded.push(args);return function wrapper(...args){const result=Reflect.apply(original,this,args);try{after(args)}catch(error){console.error('[PVP Info]',error)}return result;}}
 Engine.battle.close=pvpHook(nativeClose);window.addLateWrapper=()=>{Engine.battle.close=pvpHook(Engine.battle.close);window.outerClose=Engine.battle.close;};
 const parse=Engine.communication.parseJSON;
 Engine.communication.parseJSON=function(packet){if(packet?.f?.close)Engine.battle.close();return parse(packet)};
 const original=window._g,blockedTarget=()=>null,notify=()=>{};
 window._g=function filteredRequest(...args){const target=blockedTarget(args[0]);if(target){args[0]='fight';notify('blocked')}return Reflect.apply(original,this,args)};
 const send=window._g;
 window._g=function(...args){
  if(args[0]!=='fight&a=exit')return send.apply(this,args);
  changeFixture(d=>d.commands.push('1:'+args[0]));
  // An unrelated callback before the server close must retain its original contract.
  try{Engine.battle.close()}catch(error){pendingCloseError=error.message}
  emit({f:{close:0}});try{Engine.battle.close()}catch(error){pendingCloseError=error.message}
  const packet={matchmaking_state:0,f:{close:1}};locked=false;window.nativeMatchPhase=0;
  if(order==='callbackFirst')args[1]?.(structuredClone(packet));emit(packet);confirmFinalClose();if(order!=='callbackFirst')args[1]?.(packet);
 };
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
 for(const order of ['before','after','callbackFirst']){
  const context=await browser.newContext(),p=await context.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await context.route('https://*.margonem.pl/**',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
  await p.addInitScript({content:'('+setup.toString()+')('+JSON.stringify({ni:true,chars})+');('+finalRewardFixture.toString()+')("automatic");('+nativeCallbacks.toString()+')('+JSON.stringify(order)+');\n'+source});
  await p.goto('https://alpha.margonem.pl/');const host=p.locator('#gogatki-auto-otchlan');await host.waitFor();
  await p.evaluate(chars=>{const prefix='gogatki:abyss:queue:v1:pl:123:';GM_setValue(prefix+'chars',chars);GM_setValue(prefix+'settings',{order:['alpha:1','beta:2'],selected:['alpha:1','beta:2']});document.cookie='stage_1='+encodeURIComponent(JSON.stringify({id:3,points_cur:14,points_max:15}))+';path=/;domain=.margonem.pl;Secure';document.cookie='last_1=4;path=/;domain=.margonem.pl;Secure';},chars);
  await p.reload();await host.waitFor();
  if(order==='after'){await p.evaluate(()=>addLateWrapper());await p.waitForTimeout(600);assert(await p.evaluate(()=>Engine.battle.close===outerClose),'polling must preserve PVP Info wrapper');}
  const manual=await p.evaluate(()=>{let error='';try{Engine.battle.close()}catch(e){error=e.message}const options={auto:false,manual:true};const result=Engine.battle.close(options);return {error,result,same:lastCloseOptions===options}});
  assert(manual.error.includes('auto'));assert.equal(manual.result,'manual-close');assert.equal(manual.same,true,'explicit native options are preserved');
  await host.locator('[data-auto-collect]').check();await host.locator('summary').click();await host.locator('[data-start-queue]').click();await p.waitForFunction(()=>fixture().commands.includes('1:match&a=signin'));await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-phase]').textContent.includes('Wyszukiwanie'));
  // Keep the result in persistent fixture storage before native relog replaces the page.
  await p.evaluate(()=>{const original=Engine.battle.close;Engine.battle.close=function(...args){const result=original.apply(this,args);changeFixture(d=>{d.normalized=closeCalls.includes(true);d.unrelatedPreserved=pendingCloseError.includes('auto');d.optionAuto=args[0]?.auto;});return result;};finishFinalAbyss();});
  await p.waitForURL('https://beta.margonem.pl/',{timeout:20000}).catch(async e=>{throw Error(e.message+' Queue: '+JSON.stringify(await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null))))});await host.waitFor();await p.waitForFunction(()=>fixture().commands.includes('2:match&a=signin'));
  const data=await p.evaluate(()=>fixture());assert.equal(data.normalized,true,'server close supplied native automatic-close options');assert.equal(data.unrelatedPreserved,true,'no option injection before close acknowledgment');assert.equal(data.collected.filter(id=>id===1).length,1);assert.deepEqual(data.switches,[2]);assert.equal(await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null).running),true);assert.deepEqual(errors,[]);
  if(!process.env.ABYSS_TEST_BASE){assert.equal(await p.evaluate(()=>__gogatkiAutoAbyss.version),'1.1.9');assert.equal(await host.getAttribute('data-gogatki-version'),'1.1.9');}
  await context.close();console.log((standalone?'standalone':'module')+' PASS native auto option compatibility with PVP Info wrapper '+order+' Otchłań+');
 }
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
