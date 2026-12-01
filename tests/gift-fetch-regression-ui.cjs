const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const source=fs.readFileSync(path.join(__dirname,'../gogatki/modules/gift.js'),'utf8');
const calls=[];
const chars=[{id:1,nick:'Pierwsza',world:'alpha',lvl:100,prof:'w'},{id:2,nick:'Druga',world:'beta',lvl:25,prof:'m'}];
const server=http.createServer((request,response)=>{
 if(!request.url.startsWith('/account/charlist')){response.writeHead(200,{'Content-Type':'text/html'});response.end('<!doctype html><body></body>');return;}
 const entry={url:request.url,cacheControl:request.headers['cache-control'],pragma:request.headers.pragma};calls.push(entry);
 if(entry.cacheControl?.includes('no-cache')||entry.pragma?.includes('no-cache')){
  response.writeHead(404,{'Content-Type':'text/plain'});response.end('Non-standard request variant');return;
 }
 response.writeHead(200,{'Content-Type':'application/json'});response.end(JSON.stringify(chars));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 for(const mode of ['NI','SI']){
  const context=await browser.newContext(),page=await context.newPage();const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  const forced=await page.evaluate(async()=>{
   const response=await fetch('/account/charlist?hs3=fixture',{credentials:'include',cache:'no-store'});return response.status;
  });
  assert.equal(forced,404,'control: no-store changes actual browser request headers');
  const before=calls.length;
  await page.evaluate(({source,mode})=>{
   document.cookie='user_id=123;path=/';document.cookie='hs3=fixture;path=/';
   const values=new Map();window.GM_getValue=(key,fallback)=>values.has(key)?structuredClone(values.get(key)):fallback;window.GM_setValue=(key,value)=>values.set(key,structuredClone(value));
   const nativeFetch=window.fetch.bind(window);
   window.fetch=(url,options)=>{
    const request=new URL(url);return nativeFetch(location.origin+request.pathname+request.search,options);
   };
   const hero={id:1,nick:'Pierwsza',lvl:100};
   if(mode==='NI')window.Engine={allInit:true,hero:{d:hero},communication:{parseJSON(){}},rewardsCalendarActive:false,lock:{check:()=>false},getWorldTime:()=>Date.now()/1000};
   else{window.hero=hero;window.g={init:5,lock:{check:()=>false}};window.parseInput=()=>{};window.getWorldTime=()=>Date.now()/1000;}
   window._g=(query,callback)=>{
    if(query!=='promotions&a=show')throw Error('Unexpected game query');
    const data={promotions:{active:[]}};queueMicrotask(()=>{if(mode==='NI')Engine.communication.parseJSON(data);else parseInput(data);callback?.(data);});
   };
   new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:module=>module.start()},window,GM_getValue,GM_setValue);
  },{source,mode});
  await page.locator('#standalone-free-gift').waitFor();await page.locator('#gogatki-gift-options').waitFor({state:'attached'});
  await page.locator('#standalone-free-gift').click({button:'right'});
  const options=page.locator('#gogatki-gift-options');await options.getByText('Wybrano 0 z 2 postaci.',{exact:true}).waitFor();
  assert.equal(calls.length-before,1,'original request loads the list on first attempt');
  assert.equal(calls.at(-1).cacheControl,undefined);assert.equal(calls.at(-1).pragma,undefined);
  assert.equal(calls.at(-1).url,'/account/charlist?hs3=fixture');
  assert.match(await options.locator('header').textContent(),/Gift 1\.2\.4/);
  assert.equal(await options.getByLabel('Druga (25m)',{exact:true}).count(),1);
  assert.deepEqual(errors,[]);
  console.log(mode+': PASS — prawdziwe nagłówki Chromium: no-store zmienia żądanie, przywrócony fetch wczytuje listę bez Cache-Control/Pragma.');
  await context.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
