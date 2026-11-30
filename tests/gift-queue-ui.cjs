const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base=path.join(__dirname,'../gogatki');
const sources=Object.fromEntries(['catalogue.json','dock.js','modules/gift.js'].map(file=>[file,fs.readFileSync(path.join(base,file),'utf8')]));
const loader=fs.readFileSync(path.join(base,'gogatki.user.js'),'utf8');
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
    {id:3,nick:'Mala',world:'beta',lvl:24,prof:'t'}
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
   window.GM_getTab=callback=>callback(read('tab',{}));window.GM_saveTab=value=>write('tab',value);
   if(GM_getValue('gogatek:modules:v1',null)===null)GM_setValue('gogatek:modules:v1',{gift:true});
   window.GM_xmlhttpRequest=options=>{
    const file=new URL(options.url).pathname.split('/gogatki/')[1];
    setTimeout(()=>options.onload({status:sources[file]?200:404,responseText:sources[file]||''}),0);
   };
   const id=Number(location.hash.slice(1))||Number(cookie('mchar_id'))||1;
   const hero={id,nick:id===1?'Pierwsza':'Druga',lvl:id===1?100:25};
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
   if(mode==='NI')window.Engine={allInit:true,hero:{d:hero},map:{d:{id:1}},communication:{parseJSON:parse},rewardsCalendarActive:true,getWorldTime:()=>Date.now()/1000,lock:{check:()=>false},changePlayer:{changePlayerRequest(next){const data=state();data.switches.push(next);save(data);location.assign('https://beta.margonem.pl/#'+next);}}};
   else {
    window.hero=hero;window.g={init:5,lock:{check:()=>false}};window.parseInput=parse;window.getWorldTime=()=>Date.now()/1000;
    document.addEventListener('DOMContentLoaded',()=>{const icon=document.createElement('div');icon.id='new_event_calendar';document.body.append(icon);});
   }
   window._g=(query,callback)=>{
    const data=state();data.calls.push([id,query]);let response;
    const calendar=()=>({start_ts:start,end_ts:start+86400,days:{0:{isOpened:data.opened.includes(id)?1:0}}});
    if(query==='rewards_calendar&action=show')response={rewards_calendar:calendar()};
    else if(query.startsWith('rewards_calendar&action=open')){data.opened.push(id);response={rewards_calendar:{ok:true}};}
    else if(query==='promotions&a=show')response={promotions:{active:[{id:id*10+1,is_used:data.used.includes(id*10+1)?1:0},{id:id*10+2,price:0,is_used:data.used.includes(id*10+2)?1:0},{id:id*10+3,price:5,is_used:0},{id:id*10+4,price:0,is_used:1}]}};
    else if(query.startsWith('promotions&a=use&id=')){const gift=Number(query.split('id=')[1]);if(gift%10>2)throw Error('Paid/used gift');data.used.push(gift);response={promotion_changed:true};}
    else if(query==='logoff&a=start'){data.switches.push('SI');response={};}
    else throw Error('Unexpected game query '+query);
    save(data);
    setTimeout(()=>{if(mode==='NI')Engine.communication.parseJSON(response);else parseInput(response);callback?.(response);},5);
   };
   window.fixtureState=state;
  },{sources,mode});
  await page.addInitScript({content:loader});
  await page.goto('https://alpha.margonem.pl/');
  const tile=page.locator('#standalone-free-gift');await tile.waitFor();
  await page.waitForFunction(()=>document.getElementById('standalone-free-gift')?.dataset.reward==='true');
  assert.equal(await page.locator('#gogatki-gift-options').isVisible(),false);
  await tile.click({button:'right'});
  const options=page.locator('#gogatki-gift-options');await options.waitFor({state:'visible'});
  assert.ok(await tile.evaluate(node=>node.closest('#gogatki-tile-dock')!==null),'uses real dock tile');
  await options.getByRole('button',{name:'Wczytaj postacie',exact:true}).click();
  await options.getByText('Wybrano 0 z 2 postaci.',{exact:true}).waitFor();
  await options.getByRole('button',{name:'Wszystkie',exact:true}).click();
  assert.equal(await options.getByLabel('Mala (24t) — wymagany 25 poziom',{exact:true}).isDisabled(),true);
  assert.equal(await options.locator('input[type=checkbox]:checked').count(),2);
  await page.screenshot({path:`/tmp/gift-queue-${mode}.png`});
  await options.getByRole('button',{name:'Start',exact:true}).click();
  await page.waitForURL('https://beta.margonem.pl/**');
  await page.waitForFunction(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null)?.running===false);
  const run=await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:run',null));
  assert.equal(run.results.length,2);assert.equal(run.results.reduce((n,r)=>n+r.promotionsClaimed,0),4);
  assert.equal(run.results.every(r=>r.result==='odebrano'),true);
  assert.equal(await options.isVisible(),false,'reload keeps options closed while continuing');
  await page.locator('#standalone-free-gift').click({button:'right'});
  await options.getByText('Gotowe: 2 okienek kalendarza, 4 darmowych pakietów, 2 sprawdzonych postaci.',{exact:true}).waitFor();
  assert.equal(await options.locator('input[type=checkbox]:checked').count(),2,'selection persists across worlds');
  const state=await page.evaluate(()=>fixtureState());assert.deepEqual(state.used,[11,12,21,22]);
  assert.deepEqual(state.opened,[1,2]);assert.equal(state.calls.some(([id])=>id===3),false);
  await page.locator('#standalone-free-gift').click({button:'right'});assert.equal(await options.isVisible(),false);
  await page.locator('#standalone-free-gift').click({button:'right'});assert.equal(await options.isVisible(),true);
  await page.setViewportSize({width:320,height:300});await page.waitForTimeout(150);
  const bounds=await options.boundingBox();assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=321&&bounds.y+bounds.height<=301);
  assert.deepEqual(errors,[]);
  console.log(mode+': PASS — rzeczywisty loader i dock, PPM, wybór 25+, kalendarz i Gift, zmiana świata, wznowienie, zapis wyboru, mały ekran.');
  await context.close();
 }
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
