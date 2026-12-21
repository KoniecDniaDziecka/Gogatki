// Frozen released helpers reproduce an installed userscript loading newer remote modules.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const next=read('../sources/shared/native-windows.js');
const versions=[['fresh',''],['v5',read('fixtures/native-windows-v5.js')],['v6',read('fixtures/native-windows-v6.js')]];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{for(const [version,old]of versions){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(`<style id="legacy">#wolacz-global-panel{display:flex;color:red}#standalone-loot-filter button{padding:3px;background:red}</style>
   <div id="wolacz-global-panel"><button aria-label="Uchwyt do przesuwania przycisku">Wołacz</button><main><input type="checkbox" checked></main></div>
   <div id="existing"></div><div id="new"></div>`);
  await page.evaluate(({old,next})=>{
   window.Engine={};window.unsafeWindow=window;window.stats={observers:0,callbacks:0,cutoff:false,changes:0};
   const NativeObserver=window.MutationObserver,active=[];
   window.MutationObserver=class extends NativeObserver{constructor(fn){super((...args)=>{
    // Bound a broken mutation loop so the regression fails without hanging Chromium.
    if(++stats.callbacks>100){stats.cutoff=true;active.forEach(o=>o.disconnect());return}fn(...args);
   });stats.observers++;active.push(this)}};
   if(old)eval(old);else eval(next);
   window.existingHost=document.getElementById('existing');window.existingSurface=GogatkiWindows.createSurface(existingHost);
   existingSurface.innerHTML='<section><header>Istniejące okno</header><main><label><input type="checkbox" checked>Ustawienie</label></main></section>';
   window.originalHelpers=GogatkiWindows;window.observersBefore=stats.observers;
   // Dock, performance tools and independently downloaded addons all carry the helper.
   for(let i=0;i<25;i++)eval(next);
   stats.sameSurface=GogatkiWindows.createSurface(existingHost)===existingSurface;
   stats.reusedFocus=GogatkiWindows.hasFocus===originalHelpers.hasFocus;
   const surface=GogatkiWindows.createSurface(document.getElementById('new'));
   surface.innerHTML='<section><header>Nowe okno</header><main><label><input type="checkbox">Nowe ustawienie</label></main></section>';
   surface.addEventListener('change',()=>stats.changes++);
   stats.observersAfter=stats.observers;
   setTimeout(()=>stats.timerFired=true,0);
  },{old,next});
  await page.waitForFunction(()=>stats.timerFired,{},{timeout:3000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const result=await page.evaluate(()=>({...stats,observersBefore,headers:document.querySelectorAll('#wolacz-global-panel .header-label-positioner').length,
   existingHeaders:existingSurface.querySelectorAll('.header-label-positioner').length,style:document.getElementById('legacy').textContent,
   checkedAppearance:getComputedStyle(document.querySelector('#wolacz-global-panel input')).appearance}));
  assert.equal(result.cutoff,false,version+': no mutation feedback loop');
  assert.ok(result.callbacks<15,version+': initialization settles');
  assert.equal(result.observersAfter,result.observersBefore+1,version+': only the new surface needs an observer');
  assert.equal(result.sameSurface,true,version+': preserve existing surface');assert.equal(result.reusedFocus,true,version+': preserve live helper API');
  assert.equal(result.headers,1,version+': no duplicate legacy chrome');assert.equal(result.existingHeaders,1,version+': no duplicate surface chrome');
  assert.equal(result.checkedAppearance,'none');
  await page.getByText('Nowe ustawienie',{exact:true}).click();assert.equal(await page.evaluate(()=>stats.changes),1);
  await page.waitForTimeout(50);
  assert.equal(await page.locator('#legacy').textContent(),result.style,version+': processed legacy stylesheet stays stable');
  // SI roots still receive checkbox skin when their owner is an older helper.
  await page.evaluate(()=>{delete window.Engine;const host=document.createElement('div');host.id='si';document.body.append(host);const root=GogatkiWindows.createSurface(host);root.innerHTML='<input type="checkbox" checked>'});
  assert.equal(await page.locator('#si input').evaluate(e=>getComputedStyle(e).appearance),'none');
  assert.deepEqual(errors,[]);await page.close();console.log('PASS helper upgrade '+version+': one engine, stable styles, single chrome, responsive timers and working NI/SI controls.');
 }}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
