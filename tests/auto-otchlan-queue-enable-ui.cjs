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
 for(const ni of [true,false])for(const scenario of ['resume','unclaimed','error']){
  const context=await browser.newContext(),p=await context.newPage(),errors=[];p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
  await context.route('https://*.margonem.pl/**',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
  function resume(scenario){
   const prefix='gogatki:abyss:queue:v1:pl:123:',existing=GM_getValue(prefix+'run',null);
   if(!existing){
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),date=['year','month','day'].map(t=>parts.find(p=>p.type===t).value).join('-');
    GM_setValue(prefix+'run',{id:'fixture-resume',account:'123',date,tabId:'resume-tab',running:true,phase:'work',queue:[{id:1,world:'alpha',nick:'Pierwsza'}],index:0,completed:[],from:{id:1,world:'alpha'},previous:{autoCollect:false},message:'Postać 1/1'});
    GM_setValue('gogatki:auto-otchlan:settings:v1',{enabled:false,autoCollect:false});
    if(scenario==='unclaimed')document.cookie='stage_1='+encodeURIComponent(JSON.stringify({id:3,points_cur:15,points_max:15}))+';path=/;domain=.margonem.pl;Secure';
    if(scenario==='error')GM_setValue('gogatki:auto-otchlan:builds:v1:alpha.margonem.pl:1',{m:'999'});
   }
   const send=window._g;window._g=(q,cb)=>{if(q==='match&a=collect')changeFixture(d=>{(d.collectEnabled??=[]).push(GM_getValue('gogatki:auto-otchlan:settings:v1',{}).enabled)});return send(q,cb)};
   if(GM_getValue(prefix+'run',null)?.running&&!window.name.includes('__gogatki_abyss_queue__'))window.name+='\n__gogatki_abyss_queue__=resume-tab';
  }
  await p.addInitScript({content:'('+setup.toString()+')('+JSON.stringify({ni,chars})+');('+resume.toString()+')('+JSON.stringify(scenario)+');\n'+source+'\nemit({matchmaking_state:0,match_profile:{daily_stages:profileStages()}});'});
  await p.goto('https://alpha.margonem.pl/');const host=p.locator('#gogatki-auto-otchlan');await host.waitFor();
  if(scenario==='unclaimed'){
   await p.waitForFunction(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null)?.running===false);
   assert(await p.evaluate(()=>fixture().collected.includes(1)));assert(await p.evaluate(()=>fixture().collectEnabled.every(Boolean)),'Auto Otchłań remains enabled until pending final rewards are collected');assert(!await p.evaluate(()=>fixture().commands.includes('1:match&a=signin')),'points already complete must collect without new fights');
  }else{
   await p.waitForFunction(()=>fixture().commands.includes('1:match&a=signin'));
   assert(await host.locator('[data-enabled]').isChecked(),'active queue checks Auto Otchłań automatically');
   if(scenario==='resume'){
    await p.evaluate(()=>{const key='gogatki:auto-otchlan:settings:v1';GM_setValue(key,{...GM_getValue(key,{}),enabled:false,autoCollect:false});});
    await p.reload();await host.waitFor();await p.waitForFunction(()=>GM_getValue('gogatki:auto-otchlan:settings:v1',{}).enabled===true);assert(await host.locator('[data-enabled]').isChecked(),'automation restored after F5 with native progress already loaded');
    await host.locator('[data-enabled]').uncheck();await p.waitForFunction(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null)?.running===false);await p.waitForTimeout(1000);assert(!(await host.locator('[data-enabled]').isChecked()),'manual stop is respected');
   }else{
    await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-phase]').textContent.includes('Wyszukiwanie'));
    await p.evaluate(()=>emit({matchmaking_state:3,matchmaking_preparation:{opponent_prof:'m',opponent_id:77}}));
    await p.waitForFunction(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null)?.running===false);assert((await host.locator('[role=status]').textContent()).includes('Wybrany zestaw jest niedostępny'));await p.waitForTimeout(1200);assert(!(await host.locator('[data-enabled]').isChecked()),'validation failure must stop queue instead of being re-enabled');
    assert(!await p.evaluate(()=>fixture().commands.some(q=>q.includes('prepared'))));
   }
  }
  assert.deepEqual(errors,[]);await context.close();console.log((ni?'NI':'SI')+' '+(standalone?'standalone':'module')+' PASS queue-managed automation: '+scenario);
 }
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
