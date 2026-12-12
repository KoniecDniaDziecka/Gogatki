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
  if(q==='match&a=main')packet={match_main:{status:1,matches_cur:108,matches_min:0,season:20,warnings_max:9,warnings_cur:0}};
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
 for(const ni of [true,false])for(const first of [1,2]){
  const context=await browser.newContext(),p=await context.newPage(),errors=[];p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
  await context.route('https://*.margonem.pl/**',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
  await p.addInitScript({content:'('+setup.toString()+')('+JSON.stringify({ni,chars})+');\n'+source});await p.goto('https://alpha.margonem.pl/');const host=p.locator('#gogatki-auto-otchlan');await host.waitFor();
  await p.evaluate(({chars,first})=>{const prefix='gogatki:abyss:queue:v1:pl:123:';GM_setValue(prefix+'chars',chars);const order=first===1?['alpha:1','beta:2']:['beta:2','alpha:1'];GM_setValue(prefix+'settings',{order,selected:order});},{chars,first});
  await p.reload();await host.waitFor();await host.locator('summary').click();await host.locator('[data-start-queue]').click();
  if(first===2)await p.waitForURL('https://beta.margonem.pl/');
  await p.waitForFunction(id=>fixture().commands.includes(id+':match&a=signin'),first);
  assert(await host.locator('[data-enabled]').isChecked());const data=await p.evaluate(()=>fixture());assert(!data.commands.some(q=>q.endsWith('match&a=collect')),'zero unlocked rewards must not issue an empty collection request');
  const run=await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null));assert.equal(run.running,true);assert.equal(run.phase,'work');assert.equal(run.index,0);assert.equal(run.queue[0].id,first);assert.deepEqual(data.switches,first===1?[]:[2]);assert.deepEqual(errors,[]);
  await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-phase]').textContent.includes('Wyszukiwanie'));assert.equal(data.commands.filter(q=>q===first+':match&a=signin').length,1);
  await context.close();console.log((ni?'NI':'SI')+' '+(standalone?'standalone':'module')+' PASS automatic relog queue joins first selected character '+first+' with zero unlocked rewards and idle main omitting matchmaking_state');
 }
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
