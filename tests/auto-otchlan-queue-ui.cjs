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
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{for(const ni of [true,false]){const context=await browser.newContext({viewport:{width:1100,height:900}}),p=await context.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 await context.route('https://*.margonem.pl/**',r=>r.request().url().includes('public-api.')?r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':new URL(r.request().headers().origin||'https://alpha.margonem.pl').origin,'Access-Control-Allow-Credentials':'true'},body:JSON.stringify(chars)}):r.fulfill({contentType:'text/html',body:'<html><body style="background:#333a40"></body></html>'}));
 await p.addInitScript({content:'('+setup.toString()+')('+JSON.stringify({ni,chars})+');\n'+source});await p.goto('https://alpha.margonem.pl/');const host=p.locator('#gogatki-auto-otchlan');await host.waitFor();await host.locator('summary').click();
 const servers=host.getByRole('combobox',{name:'Serwer postaci'}),rows=host.locator('.character-row');
 assert.equal(await servers.isDisabled(),true);assert.equal(await rows.count(),0);
 await host.locator('[data-load-characters]').click();await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-character-world]').options.length===3);
 assert.equal(await servers.inputValue(),'');assert.equal(await rows.count(),0,'loading characters only exposes servers, not an unfiltered character list');
 assert.deepEqual(await servers.locator('option').evaluateAll(options=>options.map(o=>o.value)),['','alpha','beta']);
 await servers.selectOption('alpha');assert.deepEqual(await rows.evaluateAll(rows=>rows.map(r=>r.dataset.character)),['alpha:1','alpha:3']);
 await host.getByRole('checkbox',{name:/^Wybierz Pierwsza/}).check();
 await servers.selectOption('beta');assert.deepEqual(await rows.evaluateAll(rows=>rows.map(r=>r.dataset.character)),['beta:2']);
 await host.getByRole('button',{name:'Przesuń w górę — Druga',exact:true}).click();
 assert.deepEqual(await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:settings',{}).order),['alpha:1','beta:2','alpha:3'],'arrows preserve the shared queue order while other servers are hidden');
 await host.getByRole('checkbox',{name:/^Wybierz Druga/}).check();
 await servers.selectOption('alpha');assert(await host.getByRole('checkbox',{name:/^Wybierz Pierwsza/}).isChecked(),'switching servers preserves selection');
 await host.getByRole('checkbox',{name:/^Wybierz Trzecia/}).check();
 await servers.selectOption('');assert.equal(await rows.count(),0);assert.equal(await host.locator('[data-start-queue]').isEnabled(),true,'hidden selections remain part of the queue');
 assert((await host.locator('[data-character-hint]').textContent()).includes('Wybrano łącznie: 3'));
 await p.reload();await host.waitFor();await host.locator('summary').click();
 assert.equal(await servers.inputValue(),'');assert.equal(await rows.count(),0,'cached characters also stay hidden until a server is chosen');
 await servers.selectOption('beta');assert(await host.getByRole('checkbox',{name:/^Wybierz Druga/}).isChecked(),'saved selection on another server survives reload');
 await servers.selectOption('alpha');assert.equal(await rows.locator('input:checked').count(),2);
 await host.locator('[data-start-queue]').click();await p.waitForFunction(()=>fixture().commands.some(q=>q==='1:match&a=signin'));assert.deepEqual(await p.evaluate(()=>fixture().switches),[]);
 await p.evaluate(()=>{window.rejectRewards=true;finishAbyss()});await p.waitForFunction(()=>document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[role=status]').textContent.includes('Brak miejsca'));assert.deepEqual(await p.evaluate(()=>fixture().switches),[],'a rejected reward must not advance the character');await p.evaluate(()=>window.rejectRewards=false);await host.locator('[data-collect]').click();await p.waitForURL('https://beta.margonem.pl/',{timeout:20000});await host.waitFor();await p.waitForFunction(()=>fixture().commands.some(q=>q==='2:match&a=signin'));
 await p.reload();await host.waitFor();await p.waitForFunction(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null)?.index===1);await p.evaluate(()=>finishAbyss());await p.waitForURL('https://alpha.margonem.pl/',{timeout:20000});await host.waitFor();await p.waitForFunction(()=>fixtureHero.id===3&&fixture().commands.some(q=>q==='3:match&a=signin'));
 await p.evaluate(()=>finishAbyss());await p.waitForFunction(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null)?.running===false,{},{timeout:20000});const run=await p.evaluate(()=>GM_getValue('gogatki:abyss:queue:v1:pl:123:run',null));assert.deepEqual(run.completed,['alpha:1','beta:2','alpha:3']);assert.deepEqual(await p.evaluate(()=>fixture().switches),[2,3]);assert.equal(await p.evaluate(()=>GM_getValue('gogatki:auto-otchlan:settings:v1',{}).enabled),false);assert.equal(await p.evaluate(()=>String(window.name).includes('__gogatki_abyss_queue__')),false);assert.deepEqual(errors,[]);
 await context.close();console.log((ni?'NI':'SI')+': PASS '+(standalone?'standalone':'module')+' server-first character filtering, cross-server selection and saved order, no early switching, final-stage collection, native close, cross-world navigation, reload resume, saved completion and stop.');}
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});

