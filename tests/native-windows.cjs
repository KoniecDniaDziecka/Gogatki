const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const helper=fs.readFileSync(path.join(root,'sources/shared/native-windows.js'),'utf8');
const giftSource=fs.readFileSync(path.join(root,'gogatki/modules/gift.js'),'utf8');
const claimTemplate=giftSource.match(/claimRoot\.innerHTML = (`[\s\S]+?`);/)[1];
const themeSource=fs.readFileSync(path.join(root,'gogatki/modules/cyberpunk-ni-0.2.96.js'),'utf8');
const theme=JSON.parse(themeSource.match(/const theme = (\{[^\n]+\});/)[1]);
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1250,height:950}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(5000);
  await page.setContent(`<style>
   body{margin:0;background:repeating-linear-gradient(45deg,#786625 0 2px,#332c18 2px 12px)}p{font-size:16px}.c-window{background:rgb(24,24,24);border:1px solid #888;border-radius:4px;color:#ddd;font:12px Arial}
   .c-window .header-label-positioner{background:#242424}.c-window .header-label .text{color:rgb(228,222,193);font:11px Arial}.c-window div.header-label-positioner{height:24px}.c-window div.header-label > div.text{display:block;text-align:center}
   .c-window .bck.button{background:rgb(44,59,25);color:#e4dec1;border:1px solid #91a16b}
   .c-window .ie-icon-close:before{content:'×'}.c-window input[type=checkbox]{appearance:auto;accent-color:#6e9b2b}
   .border-window > .border-image{opacity:.6}.border-window[data-opacity-lvl="5"] > .border-image{opacity:1}
  </style><button id="game-button">Gra</button>`);
  if(process.env.OLD_NATIVE_HELPER)await page.evaluate(old=>{window.unsafeWindow=window;new Function('unsafeWindow',old)(window)},fs.readFileSync(process.env.OLD_NATIVE_HELPER,'utf8'));
  await page.evaluate(({helper,claimTemplate})=>{window.unsafeWindow=window;window.opacityStore={};window.GM_getValue=(k,d)=>opacityStore[k]??d;window.GM_setValue=(k,v)=>opacityStore[k]=structuredClone(v);new Function('unsafeWindow',helper)(window);window.changes=0;window.toggles=[];window.windows=[];
   const names=['gogatki-backpack','gogatki-dymek-plus','gogatki-stos-plus','gogatki-depo-plus','gogatki-blogo-plus','gogatki-kupiec-plus','gogatki-alerts','gogatki-mapa-plus-settings','gogatki-item-tips','pvp-clan-notificator','anty-x','emergency-item-standalone','smart-autofight-standalone','wild-hunt-standalone','gogatki-proximity-build','gogatki-auto-otchlan','gogatki-gift-options','gogatki-gift-claim','gogatki-update-notice'];
   for(const [index,id] of names.entries()){
    const host=document.createElement('div');host.id=id;host.style.cssText=`position:absolute;left:${15+(index%4)*300}px;top:${15+Math.floor(index/4)*175}px`;
    const view=GogatkiWindows.createSurface(host);
    view.innerHTML=`<style>:host{font:12px Arial}.panel{width:242px;background:#171b20!important;border:1px solid #668298;overflow:hidden}header{display:flex;height:28px;background:#252b31}strong{color:#12c9bd;flex:1}main{padding:8px}button{background:#38566c;color:#c7d0d9;border:1px solid #6d879a;padding:4px}input[type=checkbox]{appearance:none;border:1px solid #668298}input:checked:after{content:'✓';color:#12c9bd}.collapsed{width:28px;height:28px}.collapsed main,.collapsed strong{display:none}</style><section class="panel"><header><strong>Okno ${index+1}</strong><button class="gear q-control toggle control" aria-label="Ikona">◎</button></header><main><label><input type="checkbox" checked>Włączony</label><button class="action">Sprawdź</button></main></section>`;
    if(id==='gogatki-gift-claim'){
     const button=document.createElement('button');button.innerHTML='<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="14" fill="none" stroke="currentColor"/></svg>';
     view.innerHTML=new Function('button','return '+claimTemplate)(button);host.style.width='242px';
    }
    document.body.append(host);const control=view.querySelector('.gear');
    if(control)for(const event of ['click','contextmenu'])control.addEventListener(event,e=>{e.preventDefault();toggles.push({id,event});view.querySelector('section').classList.add('collapsed')});
    view.querySelector('input')?.addEventListener('change',()=>changes++);windows.push(host);
   }
  },{helper,claimTemplate});
  assert.equal(await page.evaluate(()=>GogatkiWindows.version),4);
  assert.equal(await page.locator('style[data-gogatki-native-base]').count(),1,'Upgrade replaces the old base stylesheet');
  assert.equal(await page.locator('.c-window').count(),19);
  const first=page.locator('#gogatki-backpack');
  assert.equal(await first.locator('.header-label-positioner').evaluate(e=>e.tagName),'DIV','Native game header selectors match the actual DIV');
  assert.equal(await first.locator('.header-label > .text').evaluate(e=>e.tagName),'DIV','Native title has the game DOM structure');
  assert.equal(await first.locator('.increase-opacity').evaluate(e=>e.matches('.bck,.button,.small,.green')),false,'Opacity icon never receives the generic button artwork');
  assert.equal(await first.locator('header').evaluate(e=>e.getBoundingClientRect().height),24,'Old addon header height does not enlarge the native header');
  assert.equal(await first.locator('.panel').evaluate(e=>{const panel=e.getBoundingClientRect(),title=e.querySelector('.header-label').getBoundingClientRect();return Math.abs(title.x+title.width/2-panel.x-panel.width/2)<1}),true,'Title is centered on the window, independently of source controls');
  assert.equal(await first.evaluate(e=>e.shadowRoot===null&&!!e.__gogatkiSurface),true,'Game styles can reach the real addon DOM');
  assert.equal(await first.locator('.panel').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(24, 24, 24)','Native skin overrides old inline palette');
  assert.equal(await first.locator('.action').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(44, 59, 25)');
  assert.equal(await first.locator('.text').evaluate(e=>getComputedStyle(e).color),'rgb(228, 222, 193)');
  assert.equal(await first.locator('.panel').evaluate(e=>e.getBoundingClientRect().width),242);
  const gift=page.locator('#gogatki-gift-claim'),giftClose=gift.locator('.close-button');
  const closeBox=await giftClose.boundingBox(),headerBox=await gift.locator('header').boundingBox();
  assert.deepEqual([closeBox.width,closeBox.height],[20,20],'Gift claim button geometry never applies to close');
  assert.ok(closeBox.y+closeBox.height<=headerBox.y+headerBox.height,'Close stays inside the header');
  assert.equal(await gift.locator('[data-hint]').evaluate(e=>getComputedStyle(e).fontSize),'12px','Gift body does not inherit the global 16px paragraph size');
  assert.equal(await first.locator('input').evaluate(e=>getComputedStyle(e,'::after').content),'none','No duplicate addon check mark');
  await first.getByLabel('Włączony').uncheck();assert.equal(await page.evaluate(()=>changes),1);
  await page.addStyleTag({content:theme.css});await page.evaluate(()=>document.documentElement.dataset.cyberpunkNi='on');
  assert.equal(await first.locator('.text').evaluate(e=>getComputedStyle(e).color),'rgb(18, 201, 189)','The real Cyberpunk NI stylesheet styles native headers');
  assert.notEqual(await first.locator('.action').evaluate(e=>getComputedStyle(e).backgroundImage),'none','The current theme supplies the button artwork');
  assert.equal(await first.locator('.panel').evaluate(e=>e.getBoundingClientRect().width),242,'Theme preserves addon layout');
  assert.equal(await gift.locator('section').getAttribute('data-opacity-lvl'),'5');
  assert.equal(await gift.locator('.border-image').evaluate(e=>getComputedStyle(e).opacity),'1','Native backdrop remains opaque over a busy map');
  assert.equal(await gift.locator('.border-image').evaluate(e=>getComputedStyle(e,'::before').backgroundColor),'rgb(12, 17, 24)','Theme provides the opaque window surface');
  const borderBox=await gift.locator('.border-image').boundingBox(),panelBox=await gift.locator('section').boundingBox();
  assert.ok(borderBox.width>=panelBox.width-2&&borderBox.height>=panelBox.height-2,'Native art layer covers the entire window');
  assert.equal(await gift.locator('.increase-opacity').count(),1,'Native opacity control exists');
  assert.equal(await gift.locator('.draggable-window-element').count(),1,'Native drag handle exists');
  const opacity=gift.locator('.increase-opacity');
  for(const level of [0,1,2,3,4,5]){
   await opacity.click();assert.equal(await gift.locator('section').getAttribute('data-opacity-lvl'),String(level));
   assert.equal(await gift.locator('.border-image').evaluate(e=>getComputedStyle(e).opacity),String(level/5));
   assert.equal(await gift.locator('[data-hint]').evaluate(e=>getComputedStyle(e).opacity),'1','Only the art layer fades');
  }
  await opacity.focus();await page.keyboard.press('Enter');assert.equal(await gift.locator('section').getAttribute('data-opacity-lvl'),'0');
  await page.keyboard.press('Space');assert.equal(await gift.locator('section').getAttribute('data-opacity-lvl'),'1');
  assert.equal(await page.evaluate(()=>opacityStore['gogatki:windows:opacity:v1']['gogatki-gift-claim']),1,'Transparency is saved globally for this window');
  const saved=await page.evaluate(()=>structuredClone(opacityStore));
  const restored=await browser.newPage();await restored.setContent('<body></body>');
  await restored.evaluate(({helper,claimTemplate,saved})=>{
   window.unsafeWindow=window;window.GM_getValue=(key,fallback)=>saved[key]??fallback;window.GM_setValue=()=>{};
   new Function('unsafeWindow',helper)(window);
   const host=document.createElement('div');host.id='gogatki-gift-claim';
   const button=document.createElement('button');button.innerHTML='<svg></svg>';
   GogatkiWindows.createSurface(host).innerHTML=new Function('button','return '+claimTemplate)(button);document.body.append(host);
  },{helper,claimTemplate,saved});
  assert.equal(await restored.locator('section').getAttribute('data-opacity-lvl'),'1','Another session restores the saved level');await restored.close();
  for(let i=0;i<4;i++)await opacity.click();
  await page.locator('#game-button').focus();
  await gift.screenshot({path:path.join(root,'gift-native-fixed.png')});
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
