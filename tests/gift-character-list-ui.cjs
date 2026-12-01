const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../gogatki/modules/gift.js'),'utf8');
const chars=[{id:1,nick:'Pierwsza',world:'alpha',lvl:100,prof:'w'},{id:2,nick:'Druga',world:'beta',lvl:25,prof:'m'},{id:3,nick:'Mala',world:'beta',lvl:24,prof:'t'},{id:4,nick:'Glowna',world:'alpha',lvl:60,prof:'p'}];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 for(const mode of ['NI','SI']){
  const context=await browser.newContext({viewport:{width:1000,height:800}}),page=await context.newPage();
  page.setDefaultTimeout(10000);const errors=[],requests=[];let plan=['503','empty','full'],held=null;
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
   if(!route.request().url().includes('public-api.'))return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
   requests.push(route.request().url());const step=plan.shift()||'full';
   if(step==='hold'){held=route;return;}
   const headers={'Access-Control-Allow-Origin':'https://alpha.margonem.pl','Access-Control-Allow-Credentials':'true'};
   if(step==='503')return route.fulfill({status:503,headers:{...headers,'Set-Cookie':'hs3=fixture-new; Domain=.margonem.pl; Path=/; Secure; SameSite=Lax'},body:'Service unavailable'});
   if(step==='404')return route.fulfill({status:404,headers,body:'Not found'});
   if(step==='404-native')return page.evaluate(chars=>localStorage.setItem('Margonem',JSON.stringify({charlist:{123:chars}})),chars)
    .then(()=>route.fulfill({status:404,headers,body:'Not found'}));
   return route.fulfill({headers,contentType:'application/json',body:step==='bad-json'?'{broken':JSON.stringify(step==='empty'?[]:step==='short'?[chars[0]]:chars)});
  });
  await page.goto('https://alpha.margonem.pl/');
  await page.evaluate(({source,mode})=>{
   const timeout=window.setTimeout.bind(window);
   window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===2000||ms===5000?150:ms,...args);
   const prefix='gogatki:gift:queue:v1:pl:123:';
   window.values=new Map([[prefix+'chars','broken cache'],[prefix+'selection',['beta:2']],[prefix+'settings',{autoStart:false,homeKey:'alpha:4'}]]);
   window.GM_getValue=(key,fallback)=>values.has(key)?structuredClone(values.get(key)):fallback;
   window.GM_setValue=(key,value)=>values.set(key,structuredClone(value));
   window.fixtureFetch=[];const fetcher=window.fetch.bind(window);
   window.fetch=(url,options)=>{fixtureFetch.push({url,cache:options.cache,credentials:options.credentials});return fetcher(url,options);};
   const hero={id:1,nick:'Pierwsza',lvl:100};
   if(mode==='NI')window.Engine={allInit:true,hero:{d:hero},communication:{parseJSON(){}},rewardsCalendarActive:false,getWorldTime:()=>Date.now()/1000,lock:{check:()=>false}};
   else{window.hero=hero;window.g={init:5,lock:{check:()=>false}};window.parseInput=()=>{};window.getWorldTime=()=>Date.now()/1000;}
   window._g=(query,callback)=>{
    if(query!=='promotions&a=show')throw Error('Unexpected game query '+query);
    const response={promotions:{active:[]}};
    queueMicrotask(()=>{if(mode==='NI')Engine.communication.parseJSON(response);else parseInput(response);callback?.(response);});
   };
   new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:module=>module.start()},window,GM_getValue,GM_setValue);
  },{source,mode});
  await page.locator('#standalone-free-gift').waitFor();
  assert.equal(await page.locator('#gogatki-gift-options').count(),0,'waits for account cookie instead of fixing an empty account key');
  await page.evaluate(()=>{document.cookie='user_id=123;path=/;domain=.margonem.pl';document.cookie='hs3=fixture-old;path=/;domain=.margonem.pl';});
  const options=page.locator('#gogatki-gift-options');await options.waitFor({state:'attached'});
  await page.locator('#standalone-free-gift').click({button:'right'});
  await options.getByText('Wybrano 1 z 3 postaci.',{exact:true}).waitFor();
  await page.waitForFunction(()=>!document.getElementById('gogatki-gift-options').shadowRoot.querySelector('.reload').disabled);
  assert.equal(requests.length,3,'HTTP error and empty response retried automatically on PPM');
  assert.equal(await options.getByLabel('Druga (25m)',{exact:true}).isChecked(),true);
  assert.equal(await options.getByRole('combobox').inputValue(),'alpha:4');
  assert.equal(new URL(requests[0]).searchParams.get('hs3'),'fixture-old');
  assert.equal(new URL(requests[2]).searchParams.get('hs3'),'fixture-new','auth cookie reread on each attempt');
  assert.equal((await page.evaluate(()=>fixtureFetch)).every(request=>request.cache===undefined&&request.credentials==='include'),true);
  assert.equal(requests.every(url=>Array.from(new URL(url).searchParams.keys()).join(',')==='hs3'),true);
  const reload=options.getByRole('button',{name:'Wczytaj postacie',exact:true});
  const idle=()=>page.waitForFunction(()=>!document.getElementById('gogatki-gift-options').shadowRoot.querySelector('.reload').disabled);
  plan=['503','503','503'];let before=requests.length;
  await reload.click();assert.equal(await options.locator('.list input').count(),4,'cached rows remain during refresh');
  await idle();assert.equal(requests.length-before,3);
  assert.equal(await options.getByLabel('Druga (25m)',{exact:true}).isChecked(),true);assert.equal(await options.getByRole('combobox').inputValue(),'alpha:4');
  assert.match(await options.locator('.status').textContent(),/ostatnią poprawną listę/);
  plan=['short','short','short'];before=requests.length;await reload.click();await idle();
  assert.equal(requests.length-before,3,'short list is confirmed');assert.equal(await options.locator('.list input').count(),1);
  assert.deepEqual(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:selection',[])),['beta:2'],'missing row does not erase the stored checkbox');
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:settings',{}).homeKey),'alpha:4');
  plan=['bad-json','full'];before=requests.length;await reload.click();await idle();assert.equal(requests.length-before,2);
  assert.equal(await options.getByLabel('Druga (25m)',{exact:true}).isChecked(),true,'selection restored when API returns the character');
  assert.equal(await options.getByRole('combobox').inputValue(),'alpha:4');
  await page.evaluate(chars=>localStorage.setItem('Margonem',JSON.stringify({charlist:{123:chars.map(char=>[char.id,char.nick,char.world,char.lvl,char.prof]),999:[{...chars[0],nick:'Obce konto'}]}})),chars);
  plan=['404'];before=requests.length;await reload.click();await idle();
  assert.equal(requests.length-before,1,'original API request falls back to native game list on 404');
  assert.equal(await options.getByLabel('Druga (25m)',{exact:true}).isChecked(),true);
  assert.equal(await options.getByRole('combobox').inputValue(),'alpha:4');
  assert.equal(await options.getByText('Obce konto',{exact:false}).count(),0);
  await page.evaluate(()=>localStorage.removeItem('Margonem'));
  plan=['404'];before=requests.length;await reload.click();await idle();
  assert.equal(requests.length-before,1,'hard 404 is not retried on the same endpoint');
  assert.match(await options.locator('.status').textContent(),/standardowy wybór postaci/);
  assert.equal(await options.locator('.list input').count(),4,'404 keeps Gift cache visible');
  plan=['404-native'];before=requests.length;await reload.click();await idle();
  assert.equal(requests.length-before,1);assert.match(await options.locator('.status').textContent(),/Lista postaci wczytana/);
  assert.equal(await options.getByLabel('Druga (25m)',{exact:true}).isChecked(),true,'uses native list that appeared during the API request');
  await page.evaluate(chars=>localStorage.setItem('Margonem',JSON.stringify({charlist:{999:chars}})),chars);
  plan=['404'];before=requests.length;await reload.click();await idle();
  assert.equal(requests.length-before,1,'another account native cache does not replace the list');
  plan=['hold'];before=requests.length;await reload.click();
  const waiting=Date.now();while(!held&&Date.now()-waiting<10000)await page.waitForTimeout(10);
  assert.ok(held,'character list request started');
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(500);assert.equal(requests.length-before,1,'pagehide cancels fetch and its retries');
  assert.equal(await page.evaluate(()=>GM_getValue('gogatki:gift:queue:v1:pl:123:chars',[]).length),4);
  await held.fulfill({status:200,contentType:'application/json',body:JSON.stringify(chars)}).catch(()=>{});
  assert.deepEqual(errors,[]);
  console.log(mode+': PASS — natywna lista konta, niedostępne API/404, sesja, HTTP/JSON/puste odpowiedzi, świeży token, cache i zachowanie ustawień.');
  await context.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
