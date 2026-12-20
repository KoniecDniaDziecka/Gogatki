const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:750}}),errors=[];page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));await page.goto('https://test.margonem.pl/');
  const module=fs.readFileSync(path.join(__dirname,'../gogatki/modules/strategy.js'),'utf8'),dock=fs.readFileSync(path.join(__dirname,'../gogatki/dock.js'),'utf8');
  await page.evaluate(({module,dock})=>{
   window.unsafeWindow=window;window.saved={};window.requests=[];window._g=q=>requests.push(q);
   window.Engine={hero:{d:{id:1,prof:'w'}},communication:{parseJSON:x=>x},battle:{warriorsList:{},getBattleSkill:()=>({}),getMarkObject:()=>2,close(){}}};
   window.GM_getValue=(k,f)=>saved[k]??f;window.GM_setValue=(k,v)=>saved[k]=structuredClone(v);
   new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',module)({register:d=>d.start()},window,GM_getValue,GM_setValue);
   new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dock)({register:d=>window.__gogatkiTileDock=d.create()},window,GM_getValue,GM_setValue);
  },{module,dock});
  const tile=page.locator('#gogatki-tile-dock > button[data-gogatki-dock-item="spell-trigger-standalone"]');await tile.waitFor({state:'visible'});
  await page.evaluate(()=>{
   Engine.communication.parseJSON({f:{init:1,myteam:1,w:{1:{name:'Hero',team:1,prof:'w',y:0,hp:{hpp:100}},2:{name:'Enemy',team:2,y:0,hp:{hpp:100}}}}});
   const skill=document.createElement('div');skill.className='battle-skill';skill.setAttribute('battle-skill-id','-1');document.body.append(skill);skill.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}));
  });
  const queue=page.locator('#spell-trigger-battle-queue');await queue.locator('button.move').waitFor({state:'visible'});
  assert.equal(await queue.locator('.c-window').count(),1);assert.equal(await queue.locator('.move .skill-icon').count(),1);
  await queue.getByRole('button',{name:'Pauza',exact:true}).click();assert.equal(await page.evaluate(()=>saved['strategy:global:v1'].paused),true);
  await queue.getByRole('button',{name:'Zamknij okno dodatku',exact:true}).click();assert.equal(await queue.isVisible(),false);
  assert.equal(await page.evaluate(()=>saved['strategy:global:v1'].showBattleQueue),false);assert.equal(await page.evaluate(()=>saved['strategy:global:v1'].paused),true,'Close hides the window without changing pause');
  await tile.click({button:'right'});await queue.waitFor({state:'visible'});assert.equal(await queue.locator('.move').count(),1,'Queued move survives closing');
  await queue.getByRole('button',{name:'Wznów',exact:true}).click();await queue.getByRole('button',{name:'Wyczyść',exact:true}).click();assert.equal(await queue.locator('.move').count(),0);
  assert.equal(await page.evaluate(()=>saved['strategy:global:v1'].paused),false);assert.deepEqual(errors,[]);
  console.log('PASS Strategy: native battle queue, skill icon, pause, close/reopen through dock, saved visibility, retained moves and clear.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
