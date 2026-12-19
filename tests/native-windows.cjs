const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const helper=fs.readFileSync(path.join(root,'sources/shared/native-windows.js'),'utf8');
const themeSource=fs.readFileSync(path.join(root,'gogatki/modules/cyberpunk-ni-0.2.96.js'),'utf8');
const theme=JSON.parse(themeSource.match(/const theme = (\{[^\n]+\});/)[1]);
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1250,height:950}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(5000);
  await page.setContent(`<style>
   body{margin:0;background:#292929}.c-window{background:rgb(24,24,24);border:1px solid #888;border-radius:4px;color:#ddd;font:12px Arial}
   .c-window .header-label-positioner{background:#242424}.c-window .header-label .text{color:rgb(228,222,193);font:11px Arial}
   .c-window .bck.button{background:rgb(44,59,25);color:#e4dec1;border:1px solid #91a16b}
   .c-window .ie-icon-close:before{content:'×'}.c-window input[type=checkbox]{appearance:auto;accent-color:#6e9b2b}
  </style><button id="game-button">Gra</button>`);
  await page.evaluate(helper=>{window.unsafeWindow=window;new Function('unsafeWindow',helper)(window);window.changes=0;window.toggles=[];window.windows=[];
   const names=['gogatki-backpack','gogatki-dymek-plus','gogatki-stos-plus','gogatki-depo-plus','gogatki-blogo-plus','gogatki-kupiec-plus','gogatki-alerts','gogatki-mapa-plus-settings','gogatki-item-tips','pvp-clan-notificator','anty-x','emergency-item-standalone','smart-autofight-standalone','wild-hunt-standalone','gogatki-proximity-build','gogatki-auto-otchlan','gogatki-gift-options','gogatki-gift-claim','gogatki-update-notice'];
   for(const [index,id] of names.entries()){
    const host=document.createElement('div');host.id=id;host.style.cssText=`position:absolute;left:${15+(index%4)*300}px;top:${15+Math.floor(index/4)*175}px`;
    const view=GogatkiWindows.createSurface(host);
    view.innerHTML=`<style>:host{font:12px Arial}.panel{width:242px;background:#171b20!important;border:1px solid #668298;overflow:hidden}header{display:flex;height:28px;background:#252b31}strong{color:#12c9bd;flex:1}main{padding:8px}button{background:#38566c;color:#c7d0d9;border:1px solid #6d879a;padding:4px}input[type=checkbox]{appearance:none;border:1px solid #668298}input:checked:after{content:'✓';color:#12c9bd}.collapsed{width:28px;height:28px}.collapsed main,.collapsed strong{display:none}</style><section class="panel"><header><strong>Okno ${index+1}</strong><button class="gear q-control toggle control" aria-label="Ikona">◎</button></header><main><label><input type="checkbox" checked>Włączony</label><button class="action">Sprawdź</button></main></section>`;
    document.body.append(host);const control=view.querySelector('.gear');
    for(const event of ['click','contextmenu'])control.addEventListener(event,e=>{e.preventDefault();toggles.push({id,event});view.querySelector('section').classList.add('collapsed')});
    view.querySelector('input').addEventListener('change',()=>changes++);windows.push(host);
   }
  },helper);
  assert.equal(await page.locator('.c-window').count(),19);
  const first=page.locator('#gogatki-backpack');
  assert.equal(await first.evaluate(e=>e.shadowRoot===null&&!!e.__gogatkiSurface),true,'Game styles can reach the real addon DOM');
  assert.equal(await first.locator('.panel').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(24, 24, 24)','Native skin overrides old inline palette');
  assert.equal(await first.locator('.action').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(44, 59, 25)');
  assert.equal(await first.locator('.text').evaluate(e=>getComputedStyle(e).color),'rgb(228, 222, 193)');
  assert.equal(await first.locator('.panel').evaluate(e=>e.getBoundingClientRect().width),242);
  assert.equal(await first.locator('input').evaluate(e=>getComputedStyle(e,'::after').content),'none','No duplicate addon check mark');
  await first.getByLabel('Włączony').uncheck();assert.equal(await page.evaluate(()=>changes),1);
  await page.addStyleTag({content:theme.css});await page.evaluate(()=>document.documentElement.dataset.cyberpunkNi='on');
  assert.equal(await first.locator('.text').evaluate(e=>getComputedStyle(e).color),'rgb(18, 201, 189)','The real Cyberpunk NI stylesheet styles native headers');
  assert.notEqual(await first.locator('.action').evaluate(e=>getComputedStyle(e).backgroundImage),'none','The current theme supplies the button artwork');
  assert.equal(await first.locator('.panel').evaluate(e=>e.getBoundingClientRect().width),242,'Theme preserves addon layout');
  await page.screenshot({path:path.join(root,'native-windows-themed.png'),fullPage:true});
  await page.evaluate(()=>delete document.documentElement.dataset.cyberpunkNi);
  assert.equal(await first.locator('.text').evaluate(e=>getComputedStyle(e).color),'rgb(228, 222, 193)','Disabling a theme restores the native skin');
  await page.screenshot({path:path.join(root,'native-windows-default.png'),fullPage:true});
  for(const [id,event]of [['gogatki-backpack','contextmenu'],['smart-autofight-standalone','click'],['gogatki-proximity-build','click'],['gogatki-mapa-plus-settings','click']]){
   await page.locator('#'+id).getByRole('button',{name:'Zamknij okno dodatku',exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>toggles.at(-1)),{id,event},'Close uses the existing minimize action');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS native windows: 19 real light-DOM windows, native skin, actual Cyberpunk NI CSS on/off, controls, checkbox, no leaked styles, native decorations and safe close actions.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
