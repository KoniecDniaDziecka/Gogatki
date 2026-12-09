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
  else if(q==='match&a=signin')packet={matchmaking_state:window.nativeMatchPhase=1};
  else if(q==='match&a=signout')packet={matchmaking_state:window.nativeMatchPhase=0};
  else if(q==='match&a=collect'){if(window.rejectRewards)packet={e:'ok',alert:'Brak miejsca w torbie.'};else{changeFixture(d=>d.collected.push(id));write('claimed_'+id,true);packet={match_summary:{daily_stage:currentStage()}};}}
  else if(q==='logoff&a=start'){signingOut=true;setTimeout(()=>{const targetId=Number(cookie('mchar_id'));changeFixture(d=>{if(d.switches.at(-1)!==targetId)d.switches.push(targetId)})},50);return}
  else throw Error('Unexpected game command '+q);
  setTimeout(()=>{emit(packet);cb?.(packet)},25);
 };
 window.finishAbyss=()=>{locked=true;emit({matchmaking_state:5,f:{init:1}});write('stage_'+id,{id:3,points_cur:20,points_max:20});emit({matchmaking_state:0,f:{endBattle:1},match_summary:{daily_stage:currentStage()}})};
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
 for(const ni of [true,false])for(const complete of [true,false]){
  const context=await browser.newContext(),p=await context.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await context.route('https://*.margonem.pl/**',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
  const delayedBoot=()=>{
   if(fixtureHero.id!==2)return;window.fixtureBooting=true;if(window.Engine)Engine.allInit=false;else g.init=0;
   const send=window._g;window._g=(q,cb)=>{if(window.fixtureBooting&&/signin|accept_opp|prepared|fight&/.test(q))throw Error('Combat requested before initialization');return send(q,cb)};
   setTimeout(()=>emit({matchmaking_state:0,match_profile:{daily_stages:profileStages()}}),40);
   setTimeout(()=>{if(window.Engine)Engine.allInit=true;else g.init=5;window.fixtureBooting=false},1800);
  };
  await p.addInitScript({content:'('+setup.toString()+')('+JSON.stringify({ni,chars})+');('+delayedBoot.toString()+')();\n'+source});
  await p.goto('https://alpha.margonem.pl/');const host=p.locator('#gogatki-auto-otchlan');await host.waitFor();
  await p.evaluate(({chars,complete})=>{
   const prefix='gogatki:abyss:queue:v1:pl:123:';
   GM_setValue(prefix+'chars',chars);GM_setValue(prefix+'settings',{order:['beta:2','alpha:3'],selected:['beta:2','alpha:3']});
   if(complete){document.cookie='stage_2='+encodeURIComponent(JSON.stringify({id:3,points_cur:15,points_max:15}))+';path=/;domain=.margonem.pl;Secure';document.cookie='claimed_2=true;path=/;domain=.margonem.pl;Secure'}
  },{chars,complete});
  await p.reload();await host.waitFor();await host.locator('summary').click();await host.locator('[data-start-queue]').click();await p.waitForURL('https://beta.margonem.pl/');
  if(complete){
   await p.waitForURL('https://alpha.margonem.pl/',{timeout:20000}).catch(async e=>{throw Error(e.message+' Queue: '+JSON.stringify(await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null))))});
   await host.waitFor();await p.waitForFunction(()=>fixtureHero.id===3&&fixture().commands.includes('3:match&a=signin'));
   const run=await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null));assert.equal(run.running,true);assert.equal(run.index,1);assert.deepEqual(run.completed,['beta:2']);assert.deepEqual(await p.evaluate(()=>fixture().switches),[2,3]);assert(!await p.evaluate(()=>fixture().commands.includes('2:match&a=signin')),'complete first arrival must not search again');
  }else{
   await p.waitForFunction(()=>fixture().commands.includes('2:match&a=signin'));assert.equal(await p.evaluate(()=>window.fixtureBooting),false);const run=await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null));assert.equal(run.running,true);assert.equal(run.index,0);assert.deepEqual(await p.evaluate(()=>fixture().switches),[2]);
  }
  assert.deepEqual(errors,[]);await context.close();console.log((ni?'NI':'SI')+' '+(standalone?'standalone':'module')+' PASS first relog with delayed initialization and '+(complete?'completed':'unfinished')+' native profile');
 }
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
