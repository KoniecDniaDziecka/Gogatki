const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base=path.join(__dirname,'../gogatki');
const sources=Object.fromEntries(['catalogue.json','dock.js','modules/gift.js'].map(file=>[file,fs.readFileSync(path.join(base,file),'utf8')]));
const standalone=process.env.GIFT_STANDALONE==='1';
const loader=fs.readFileSync(path.join(base,standalone?'standalone/gift.user.js':'gogatki.user.js'),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 for(const mode of ['NI','SI']){
  const context=await browser.newContext({viewport:{width:1000,height:740}});
  const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://*.margonem.pl/**',route=>{
   if(route.request().url().includes('public-api.'))return route.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':new URL(route.request().headers().origin||'https://alpha.margonem.pl').origin,'Access-Control-Allow-Credentials':'true'},body:JSON.stringify([
    {id:1,nick:'Pierwsza',world:'alpha',lvl:100,prof:'w'},
    {id:2,nick:'Druga',world:'beta',lvl:25,prof:'m'},
    {id:3,nick:'Mala',world:'beta',lvl:24,prof:'t'},
    {id:4,nick:'Glowna',world:'alpha',lvl:60,prof:'p'}
   ])});
   return route.fulfill({contentType:'text/html',body:'<!doctype html><body style="background:#333a40"></body>'});
  });
  await page.addInitScript(({sources,mode})=>{
   const cookie=name=>document.cookie.split(';').map(p=>p.trim()).find(p=>p.startsWith(name+'='))?.slice(name.length+1);
   const read=(name,fallback)=>{const raw=cookie(name);return raw?JSON.parse(decodeURIComponent(raw)):fallback;};
   const write=(name,value)=>{document.cookie=name+'='+encodeURIComponent(JSON.stringify(value))+';path=/;domain=.margonem.pl;Secure;SameSite=Lax';};
   window.unsafeWindow=window;document.cookie='user_id=123;path=/;domain=.margonem.pl';document.cookie='hs3=fixture;path=/;domain=.margonem.pl';
   window.GM_getValue=(key,fallback)=>read('gm_'+encodeURIComponent(key),fallback);
   window.GM_setValue=(key,value)=>write('gm_'+encodeURIComponent(key),value);
   if(GM_getValue('gogatek:modules:v1',null)===null)GM_setValue('gogatek:modules:v1',{gift:true});
   window.fixtureModuleDownloads=0;
   window.GM_xmlhttpRequest=options=>{
    fixtureModuleDownloads++;
    const file=new URL(options.url).pathname.split('/gogatki/')[1];
    setTimeout(()=>options.onload({status:sources[file]?200:404,responseText:sources[file]||''}),0);
   };
   const id=Number(location.hash.slice(1))||Number(cookie('mchar_id'))||1;
   const hero={id,nick:id===1?'Pierwsza':id===4?'Glowna':'Druga',lvl:id===1?100:id===4?60:25};
   const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
   const get=type=>parts.find(p=>p.type===type).value;
   // Convert Warsaw midnight without depending on the host's timezone.
   const midnight=Date.parse(`${get('year')}-${get('month')}-${get('day')}T00:00:00Z`)/1000;
   const offset=new Intl.DateTimeFormat('en',{timeZone:'Europe/Warsaw',timeZoneName:'shortOffset'}).formatToParts(new Date(midnight*1000)).find(p=>p.type==='timeZoneName').value;
   const start=midnight-Number(offset.match(/GMT\+(\d+)/)[1])*3600;
   window.message=()=>{};
   const state=()=>read('game',{opened:[],used:[],calls:[],switches:[]});
   const save=value=>write('game',value);
   const parse=()=>42;
   const runKey='gogatki:gift:queue:v1:pl:123:run';
   const navigationAttempt=next=>{
    const failure=read('navigation-failure',{enabled:false,attempts:{}});
    if(!failure.enabled)return true;
    const run=GM_getValue(runKey,null),key=run.phase+':'+next;
    failure.attempts[key]=(failure.attempts[key]||0)+1;write('navigation-failure',failure);
    const blocked=(key==='switch:2'&&failure.attempts[key]<=2)||(key==='return:1'&&failure.attempts[key]===1);
    write('navigation-stuck',blocked);
    if(blocked){
     if(mode==='NI'&&failure.attempts[key]===1)return false;
     throw Error('Symulowane przerwane przelogowanie');
    }
    if(mode==='NI'&&key==='switch:2'&&failure.attempts[key]===3)write('navigation-stall-target',true);
    return true;
   };
   window.fixtureBreakNavigation=()=>write('navigation-failure',{enabled:true,attempts:{}});
   window.fixtureNavigation=()=>read('navigation-failure',{enabled:false,attempts:{}});
   const lock={check:kind=>kind==='logoff'&&read('navigation-stuck',false)};
   const stalled=mode==='NI'&&id===2&&read('navigation-stall-target',false);
   if(stalled)write('navigation-stall-target',false);
   if(mode==='NI')window.Engine={allInit:!stalled,hero:{d:hero},map:{d:{id:1}},communication:{parseJSON:parse},rewardsCalendarActive:true,getWorldTime:()=>Date.now()/1000+read('fixtureOffsetDays',0)*86400,lock,changePlayer:{changePlayerRequest(next){if(!navigationAttempt(next))return;const data=state();data.switches.push(next);save(data);location.assign('https://'+(next===2?'beta':'alpha')+'.margonem.pl/?character='+next+'#'+next);}}};
   else {
    window.hero=hero;window.g={init:5,lock};window.parseInput=parse;window.getWorldTime=()=>Date.now()/1000+read('fixtureOffsetDays',0)*86400;
    document.addEventListener('DOMContentLoaded',()=>{const icon=document.createElement('div');icon.id='new_event_calendar';document.body.append(icon);});
   }
   window.fixtureCalendar=()=>({start_ts:start+read('fixtureOffsetDays',0)*86400,end_ts:start+(read('fixtureOffsetDays',0)+31)*86400,days:{0:{isOpened:state().opened.includes(id)?1:0}}});
   window.fixtureNewReward=()=>{
    write('fixtureOffsetDays',read('fixtureOffsetDays',0)+1);
    const data=state();data.opened=[];data.used=[];save(data);
    const packet={rewards_calendar:fixtureCalendar()};
    if(mode==='NI')Engine.communication.parseJSON(packet);else parseInput(packet);
   };
   window._g=(query,callback)=>{
    const data=state();data.calls.push([id,query]);data.calls=data.calls.slice(-20);let response;
    const calendar=()=>fixtureCalendar();
    if(query==='rewards_calendar&action=show')response={rewards_calendar:calendar()};
    else if(query.startsWith('rewards_calendar&action=open')){data.opened.push(id);response={rewards_calendar:{ok:true}};}
    else if(query==='promotions&a=show')response={promotions:{active:[{id:id*10+1,is_used:data.used.includes(id*10+1)?1:0},{id:id*10+2,price:0,is_used:data.used.includes(id*10+2)?1:0},{id:id*10+3,price:5,is_used:0},{id:id*10+4,price:0,is_used:1}]}};
    else if(query.startsWith('promotions&a=use&id=')){const gift=Number(query.split('id=')[1]);if(gift%10>2)throw Error('Paid/used gift');data.used.push(gift);response={promotion_changed:true};}
    else if(query==='logoff&a=start'){const run=GM_getValue(runKey,null);navigationAttempt(run.phase==='return'?run.home.id:run.queue[run.index].id);data.switches.push('SI');response={};}
    else throw Error('Unexpected game query '+query);
    save(data);
    setTimeout(()=>{if(mode==='NI')Engine.communication.parseJSON(response);else parseInput(response);callback?.(response);},5);
   };
   window.fixtureState=state;
  },{sources,mode});
  await page.addInitScript({content:loader});
  await page.goto('https://alpha.margonem.pl/');
  await page.evaluate(()=>{window.name='margonem-game-window';});
  const tile=page.locator('#standalone-free-gift');await tile.waitFor();
  await page.waitForFunction(()=>document.getElementById('standalone-free-gift')?.dataset.reward==='true');
  {
   const rewardStyle=await tile.evaluate(node=>{
    const box=node.getBoundingClientRect(),svg=node.querySelector('svg'),button=node.querySelector('button');
    return{width:box.width,height:box.height,icon:parseFloat(getComputedStyle(svg).width),animation:getComputedStyle(svg).animationName,border:getComputedStyle(node).borderTopColor,background:getComputedStyle(node).backgroundColor,header:getComputedStyle(node.querySelector('header')).backgroundColor,button:getComputedStyle(button).backgroundColor,color:getComputedStyle(svg).color};
   });
   assert.deepEqual(rewardStyle,{width:42,height:42,icon:24,animation:'gogatki-gift-pulse',border:standalone?'rgb(102, 130, 152)':'rgba(0, 0, 0, 0)',background:standalone?'rgba(23, 27, 32, 0.82)':'rgba(0, 0, 0, 0)',header:'rgba(0, 0, 0, 0)',button:'rgba(0, 0, 0, 0)',color:'rgb(18, 201, 189)'},'Ready Gift matches the dock while preserving its enlarged animated icon');
  }
  if(standalone){
   assert.equal(await page.locator('#gogatek-panel').count(),0,'no Gogatki panel');
   assert.equal(await page.evaluate(()=>typeof window.GogatkiRuntime),'undefined','registry is private');
   assert.equal(await page.evaluate(()=>fixtureModuleDownloads),0,'no module or panel downloads');
   const before=await tile.boundingBox();
   await page.mouse.move(before.x+before.width/2,before.y+before.height/2);await page.mouse.down();
   await page.mouse.move(before.x+before.width/2-80,before.y+before.height/2-60,{steps:6});await page.mouse.up();
   const moved=await tile.boundingBox();assert.ok(Math.abs(moved.x-before.x+80)<1&&Math.abs(moved.y-before.y+60)<1,'floating tile can be dragged');
   assert.deepEqual((await page.evaluate(()=>fixtureState())).used,[],'drag does not claim rewards');
   await page.reload();await page.waitForFunction(()=>document.getElementById('standalone-free-gift')?.dataset.reward==='true');
   const restored=await tile.boundingBox();assert.ok(Math.abs(restored.x-moved.x)<1&&Math.abs(restored.y-moved.y)<1,'floating position survives reload');
  }
  assert.equal(await page.locator('#gogatki-gift-options').isVisible(),false);
  if(!standalone){
   const dock=page.locator('#gogatki-tile-dock');
   await dock.locator('.grip').dblclick();
   assert.equal(await dock.getAttribute('data-collapsed'),'true');
   assert.equal(await tile.isVisible(),true,'A ready Gift remains available with a collapsed dock');
   assert.deepEqual(await tile.evaluate(n=>[n.offsetWidth,n.offsetHeight]),[42,42]);
  }
  await tile.click({button:'right'});
  const options=page.locator('#gogatki-gift-options');await options.waitFor({state:'visible'});
  if(!standalone){
   const dock=page.locator('#gogatki-tile-dock');
   assert.equal(await dock.getAttribute('data-collapsed'),'true','Gift options open without expanding the dock');
   await dock.locator('.grip').click();
   await tile.click({button:'right'});
  }
  assert.equal(await tile.evaluate(node=>node.closest('#gogatki-tile-dock')!==null),!standalone,standalone?'independent floating tile':'uses real dock tile');
  await options.getByRole('button',{name:'Wczytaj postacie',exact:true}).click();
  await options.getByText('Wybrano 0 z 3 postaci.',{exact:true}).waitFor();
  await options.getByRole('button',{name:'Wszystkie',exact:true}).click();
  assert.equal(await options.getByLabel('Mala (24t) — wymagany 25 poziom',{exact:true}).isDisabled(),true);
  assert.equal(await options.locator('.list input[type=checkbox]:checked').count(),3);
  await options.getByLabel('Glowna (60p)',{exact:true}).uncheck();
  await options.getByRole('combobox').selectOption('alpha:1');
  assert.equal(await options.getByLabel('Uruchamiaj automatycznie po nowej nagrodzie kalendarza',{exact:true}).isChecked(),false);
  await page.screenshot({path:`/tmp/gift-queue-${mode}.png`});
  await options.getByRole('button',{name:'Start',exact:true}).click();
  await page.waitForURL('https://beta.margonem.pl/**');
  await page.waitForURL('https://alpha.margonem.pl/**');
  await page.waitForFunction(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null)?.running===false);
  const run=await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null));
  if(!standalone){
   await page.waitForFunction(()=>document.getElementById('standalone-free-gift')?.dataset.reward==='false');
   await page.mouse.move(0,0);
   const idleStyle=await tile.evaluate(node=>{
    const box=node.getBoundingClientRect(),button=node.querySelector('button'),svg=button.querySelector('svg');
    return{width:box.width,height:box.height,icon:svg.getBoundingClientRect().width,color:getComputedStyle(svg).color,opacity:getComputedStyle(button).opacity,background:getComputedStyle(node).backgroundColor,header:getComputedStyle(node.querySelector('header')).backgroundColor,button:getComputedStyle(button).backgroundColor,border:getComputedStyle(node).borderTopColor,shadow:getComputedStyle(node).boxShadow,disabled:button.disabled};
   });
   assert.deepEqual(idleStyle,{width:28,height:28,icon:18,color:'rgb(18, 201, 189)',opacity:'1',background:'rgba(0, 0, 0, 0)',header:'rgba(0, 0, 0, 0)',button:'rgba(0, 0, 0, 0)',border:'rgba(0, 0, 0, 0)',shadow:'none',disabled:true},'Idle Gift matches other dock icons without enabling empty claims');
   await tile.hover();
   const hoverStyle=await tile.locator('button').evaluate(node=>{
    const style=getComputedStyle(node);
    return{background:style.backgroundColor,border:style.borderTopWidth,radius:style.borderRadius,shadow:style.boxShadow,before:getComputedStyle(node,'::before').content,after:getComputedStyle(node,'::after').content};
   });
   assert.deepEqual(hoverStyle,{background:'rgba(0, 0, 0, 0)',border:'0px',radius:'0px',shadow:'none',before:'none',after:'none'},'Idle Gift has no circle or decoration, including on hover');
   const dock=page.locator('#gogatki-tile-dock');
   await dock.locator('.grip').dblclick();
   assert.equal(await tile.isVisible(),false,'Collected rewards no longer pin Gift to the collapsed dock');
   await dock.locator('.grip').click();
  }
  assert.equal(await page.evaluate(()=>window.name),'margonem-game-window','original window name restored after queue');
  assert.equal(run.results.length,2);assert.equal(run.results.reduce((n,r)=>n+r.promotionsClaimed,0),4);
  assert.equal(run.results.every(r=>r.result==='odebrano'),true);
  assert.equal(await options.isVisible(),false,'reload keeps options closed while continuing');
  await page.locator('#standalone-free-gift').click({button:'right'});
  await options.getByText('Gotowe: 2 okienek kalendarza, 4 darmowych pakietów, 2 sprawdzonych postaci. Powrót: Pierwsza (alpha).',{exact:true}).waitFor();
  assert.equal(await options.locator('.list input[type=checkbox]:checked').count(),2,'selection persists across worlds');
  assert.equal(await options.getByRole('combobox').inputValue(),'alpha:1');
  const state=await page.evaluate(()=>fixtureState());assert.deepEqual(state.used,[11,12,21,22]);
  assert.deepEqual(state.opened,[1,2]);assert.equal(state.calls.some(([id])=>id===3),false);
  await page.locator('#standalone-free-gift').click({button:'right'});assert.equal(await options.isVisible(),false);
  await page.locator('#standalone-free-gift').click({button:'right'});assert.equal(await options.isVisible(),true);
  await options.getByRole('combobox').selectOption('alpha:4');
  await options.getByLabel('Uruchamiaj automatycznie po nowej nagrodzie kalendarza',{exact:true}).check();
  await page.locator('#standalone-free-gift').click({button:'right'});
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).id),run.id,'does not restart for an already collected reward');
  await page.evaluate(()=>fixtureNewReward());
  await page.waitForFunction(old=>{const run=GM_getValue('gogatki:gift:queue:v1:pl:123:run',null);return run.id!==old&&run.source==='auto';},run.id);
  await page.waitForFunction(()=>Number(window.Engine?.hero?.d?.id ?? window.hero?.id)===4);
  await page.waitForFunction(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null)?.running===false);
  const autoRun=await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null));
  assert.equal(autoRun.source,'auto');assert.equal(autoRun.results.length,2);
  assert.equal(autoRun.home.id,4);assert.deepEqual(autoRun.results.map(r=>r.id),[1,2]);
  assert.equal(autoRun.results.reduce((n,r)=>n+r.promotionsClaimed,0),4);
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).id),autoRun.id,'no repeated auto start on unselected main character with a reward');
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).running),false);
  await page.locator('#standalone-free-gift').click({button:'right'});
  assert.equal(await options.getByRole('combobox').inputValue(),'alpha:4');
  assert.equal(await options.getByLabel('Uruchamiaj automatycznie po nowej nagrodzie kalendarza',{exact:true}).isChecked(),true);
  assert.equal(await options.locator('.list input[type=checkbox]:checked').count(),2);
  await options.getByLabel('Uruchamiaj automatycznie po nowej nagrodzie kalendarza',{exact:true}).uncheck();
  await options.getByRole('combobox').selectOption('alpha:1');
  await page.evaluate(()=>fixtureBreakNavigation());
  await options.getByRole('button',{name:'Start',exact:true}).click();
  await page.waitForFunction(()=>fixtureNavigation().attempts['switch:2']===1).catch(async error=>{
   console.error('Navigation fixture:',await page.evaluate(()=>({url:location.href,run:GM_getValue('gogatki:gift:queue:v1:pl:123:run',null),navigation:fixtureNavigation(),state:fixtureState()})));throw error;
  });
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).running),true);
  const retryDue=()=>page.evaluate(()=>{
   const key='gogatki:gift:queue:v1:pl:123:run',run=GM_getValue(key,null);run.navigation.nextAttemptAt=Date.now()-1;GM_setValue(key,run);
  });
  await retryDue();
  await page.waitForFunction(()=>fixtureNavigation().attempts['switch:2']===2);
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).running),true);
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).results.length),1);
  await retryDue();
  if(mode==='NI'){
   await page.waitForFunction(()=>window.Engine?.hero?.d?.id===2&&window.Engine.allInit===false);
   await retryDue();
  }
  await page.waitForFunction(()=>fixtureNavigation().attempts['return:1']===1);
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).phase),'return');
  await retryDue();
  await page.waitForFunction(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null).running===false);
  const retries=await page.evaluate(()=>fixtureNavigation().attempts);
  assert.equal(retries['switch:2'],3);assert.equal(retries['return:1'],2);
  assert.deepEqual((await page.evaluate(()=>fixtureState())).used,[11,12,21,22],'no duplicate reward collection during retries');
  assert.equal(await page.evaluate(()=>Number(window.Engine?.hero?.d?.id??window.hero?.id)),1);
  await page.locator('#standalone-free-gift').click({button:'right'});
  await page.setViewportSize({width:320,height:300});await page.waitForTimeout(150);
  const bounds=await options.boundingBox();assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=321&&bounds.y+bounds.height<=301);
  assert.deepEqual(errors,[]);
  console.log(mode+': PASS — '+(standalone?'samodzielny userscript, przeciąganie i zapis pozycji':'loader i dock')+', PPM, automat, powrót na główną postać, ponowienia przelogowania, zachowany postęp i mały ekran.');
  await context.close();
 }
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
