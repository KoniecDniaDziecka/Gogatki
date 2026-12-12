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
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
 for(const ni of [true,false])for(const scenario of (process.env.ABYSS_SCENARIO?[process.env.ABYSS_SCENARIO]:['automatic','manual','noack','ordinary'])){
  const context=await browser.newContext(),p=await context.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await context.route('https://*.margonem.pl/**',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
  await p.addInitScript({content:'('+setup.toString()+')('+JSON.stringify({ni,chars})+');('+finalRewardFixture.toString()+')('+JSON.stringify(scenario)+');\n'+source});
  await p.goto('https://alpha.margonem.pl/');const host=p.locator('#gogatki-auto-otchlan');await host.waitFor();
  await p.evaluate(chars=>{const prefix='gogatki:abyss:queue:v1:pl:123:';GM_setValue(prefix+'chars',chars);GM_setValue(prefix+'settings',{order:['alpha:1','beta:2'],selected:['alpha:1','beta:2']});document.cookie='stage_1='+encodeURIComponent(JSON.stringify({id:3,points_cur:14,points_max:15}))+';path=/;domain=.margonem.pl;Secure';document.cookie='last_1=4;path=/;domain=.margonem.pl;Secure';},chars);
  await p.reload();await host.waitFor();await host.locator('[data-auto-collect]').check();await host.locator('summary').click();await host.locator('[data-start-queue]').click();await p.waitForFunction(()=>fixture().commands.includes('1:match&a=signin'));await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-phase]').textContent.includes('Wyszukiwanie'));
  if(scenario==='ordinary'){
   await p.evaluate(()=>{locked=true;emit({matchmaking_state:0,f:{init:1,endBattle:1}})});await p.waitForTimeout(1000);
   const data=await p.evaluate(()=>fixture());assert(!data.commands.includes('1:fight&a=exit'));assert(!data.commands.includes('1:fight&a=nextmatch'));assert(!data.collected.includes(1));assert.deepEqual(data.switches,[]);assert.deepEqual(errors,[]);await context.close();console.log((ni?'NI':'SI')+' '+(standalone?'standalone':'module')+' PASS ordinary ended fight is left for the player');continue;
  }
  await p.evaluate(scenario=>{finishFinalAbyss();if(scenario==='manual')_g('fight&a=exit')},scenario);
  if(scenario==='noack'){
   await p.waitForFunction(()=>fixture().commands.includes('1:fight&a=exit'));await p.waitForTimeout(1000);assert(!await p.evaluate(()=>fixture().collected.includes(1)),'no reward collection before native close acknowledgment');assert.deepEqual(await p.evaluate(()=>fixture().switches),[]);assert(await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null)?.running),'lack of close confirmation must not finish the character');await p.evaluate(()=>confirmFinalClose());
  }
  await p.waitForURL('https://beta.margonem.pl/',{timeout:20000}).catch(async e=>{throw Error(e.message+' Queue: '+JSON.stringify(await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null))))});
  await host.waitFor();await p.waitForFunction(()=>fixture().commands.includes('2:match&a=signin'));
  const data=await p.evaluate(()=>fixture()),run=await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null));assert.equal(run.running,true,'daily-limit notice must not stop relogging');assert.equal(run.index,1);assert.deepEqual(run.completed,['alpha:1']);assert.deepEqual(data.switches,[2]);assert.equal(data.collected.filter(id=>id===1).length,1);assert(!data.commands.includes('1:fight&a=nextmatch'),'exit before checking final rewards rather than seeking a new match');assert.equal(data.commands.filter(q=>q==='1:fight&a=exit').length,1,'no close-request spam');assert(data.commands.indexOf('1:fight&a=exit')<data.commands.indexOf('1:match&a=collect'));assert.deepEqual(errors,[]);
  await context.close();console.log((ni?'NI':'SI')+' '+(standalone?'standalone':'module')+' PASS final reward '+scenario+': close confirmation, one collection, daily-limit notice, next character');
 }
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
