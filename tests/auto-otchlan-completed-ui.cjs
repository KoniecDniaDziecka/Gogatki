const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.join(__dirname,'../gogatki'),standalone=process.env.AUTO_ABYSS_STANDALONE==='1';const source=fs.readFileSync(path.join(base,standalone?'standalone/auto-otchlan.user.js':'modules/otchlan-plus.js'),'utf8');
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
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{for(const ni of [true,false]){for(const scenario of (process.env.ABYSS_SCENARIO?[process.env.ABYSS_SCENARIO]:['complete','unclaimed','missing','saved','searching'])){
 const context=await browser.newContext(),p=await context.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 await context.route('https://*.margonem.pl/**',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
 await context.addCookies([{name:'mchar_id',value:'1',domain:'.margonem.pl',path:'/',secure:true}]);
 await p.addInitScript({content:'('+setup.toString()+')('+JSON.stringify({ni,chars})+');\n'+source});await p.goto('https://alpha.margonem.pl/');const host=p.locator('#gogatki-auto-otchlan');await host.waitFor();
 await p.evaluate(({chars,scenario})=>{
  const prefix='gogatki:abyss:queue:v1:pl:123:';
  GM_setValue(prefix+'chars',chars);GM_setValue(prefix+'settings',{order:['alpha:1','beta:2'],selected:['alpha:1','beta:2']});
  if(scenario==='complete'||scenario==='unclaimed'||scenario==='searching'){
   document.cookie='stage_1='+encodeURIComponent(JSON.stringify({id:3,points_cur:15,points_max:15}))+';path=/;domain=.margonem.pl;Secure';
   if(scenario==='complete'||scenario==='searching')document.cookie='claimed_1=true;path=/;domain=.margonem.pl;Secure';
  }
  if(scenario==='saved'){
   // Already proved completion of another selected character: no need to visit it again.
   const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
   const date=['year','month','day'].map(t=>parts.find(p=>p.type===t).value).join('-');
   GM_setValue(prefix+'complete',{'alpha:1':{date,summary:{id:3,points_cur:15,points_max:15}}});
  }
 },{chars,scenario});
 await p.reload();await host.waitFor();await host.locator('summary').click();
 if(scenario==='missing')await p.evaluate(()=>window.missingProgress=true);
 if(scenario==='searching')await p.evaluate(()=>{window.nativeMatchPhase=1;emit({matchmaking_state:1})});
 await host.locator('[data-start-queue]').click();
 if(scenario==='missing'){
  await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-queue-progress]').textContent.includes('Brak potwierdzonego'));
  await p.waitForTimeout(1200);const data=await p.evaluate(()=>fixture());assert(!data.commands.some(q=>q.includes('signin')||q.includes('accept_opp')||q.includes('prepared')));assert.deepEqual(data.switches,[]);
 }else{
  await p.waitForURL('https://beta.margonem.pl/',{timeout:20000});await host.waitFor();await p.waitForFunction(()=>fixture().commands.includes('2:match&a=signin'));
  const data=await p.evaluate(()=>fixture());assert(!data.commands.includes('1:match&a=signin'),'completed character must never search again');
  if(scenario==='searching')assert(data.commands.includes('1:match&a=signout'),'existing search withdrawn before navigation');
  if(scenario==='complete')assert(!data.commands.includes('1:match&a=collect'),'already claimed reward needs no collection');
  if(scenario==='unclaimed')assert(data.commands.includes('1:match&a=collect'),'unclaimed final reward collected before switching');
  if(scenario==='saved')assert(!data.commands.includes('1:match&a=profile'),'saved completed target skipped without unnecessary profile request');
  await p.reload();await host.waitFor();await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-queue-progress]').textContent.includes('2/2'));
  assert.equal(await p.evaluate(()=>fixtureHero.id),2,'F5 resumes current target');
 }
 assert.deepEqual(errors,[]);await context.close();console.log((ni?'NI':'SI')+' '+(standalone?'standalone':'module')+' PASS '+scenario);
}}}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
