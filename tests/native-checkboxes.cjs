const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../sources/shared/native-windows.js'),'utf8');
const controls=`<label><input id="plain" type="checkbox">Zwykły</label>
 <div class="checkbox-custom"><input id="native" type="checkbox" checked><label class="c-checkbox__label" for="native">Etykieta gry</label></div>
 <label><input id="disabled" type="checkbox" disabled checked>Wyłączony</label>
 <label><input id="mixed" type="checkbox">Częściowy</label>
 <label class="mk-switch"><input id="switch" type="checkbox">Przełącznik</label>
 <input id="hidden" type="checkbox" hidden><input id="role-switch" type="checkbox" role="switch">`;
const hostile=`input[type=checkbox]{appearance:auto;background:white;width:30px;height:30px;border-radius:0}
 .checkbox-custom{display:block;position:relative}.checkbox-custom input{position:absolute;opacity:0}
 .c-checkbox__label{padding-left:22px}.c-checkbox__label::before{content:'SPRITE';position:absolute}
 .mk-switch input{width:0;height:0;opacity:0;position:absolute}`;
async function appearance(locator){return locator.evaluate(e=>{const s=getComputedStyle(e),a=getComputedStyle(e,'::after');return {
 width:s.width,height:s.height,appearance:s.appearance,background:s.backgroundColor,border:s.borderTopColor,
 opacity:s.opacity,position:s.position,tick:a.content,tickDisplay:a.display,outline:s.outlineStyle
}})}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage(),errors=[];page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<style>'+hostile+'</style><label><input id="game" type="checkbox">Gra</label><div id="addon"></div>');
  const original=await appearance(page.locator('#game'));
  await page.evaluate(({source,controls})=>{
   window.Engine={};window.GogatkiWindows={version:5};eval(source);
   const surface=GogatkiWindows.createSurface(document.getElementById('addon'));
   surface.innerHTML='<section><header>Test</header><main>'+controls+'</main></section>';
   surface.querySelector('#mixed').indeterminate=true;
   window.changes=[];surface.addEventListener('change',e=>changes.push(e.target.id));
  },{source,controls});
  assert.equal(await page.evaluate(()=>GogatkiWindows.version),7);
  const addon=page.locator('#addon'),plain=addon.locator('#plain'),native=addon.locator('#native');
  const expected={width:'14px',height:'14px',appearance:'none',background:'rgb(37, 43, 49)',border:'rgb(102, 130, 152)',opacity:'1',position:'relative',tick:'none',tickDisplay:'none',outline:'none'};
  assert.deepEqual(await appearance(plain),expected);
  assert.deepEqual(await appearance(native),{...expected,border:'rgb(18, 201, 189)',tick:'""',tickDisplay:'block'});
  assert.equal(await native.evaluate(e=>getComputedStyle(e.previousElementSibling||e.parentNode.querySelector('label'),'::before').content),'none');
  assert.equal(await addon.locator('.c-checkbox__label').evaluate(e=>getComputedStyle(e).paddingLeft),'0px');
  await addon.getByText('Etykieta gry',{exact:true}).click();assert.equal(await native.isChecked(),false);
  await native.focus();await page.keyboard.press('Shift+Tab');assert.equal((await appearance(plain)).outline,'solid');await page.keyboard.press('Space');assert.equal(await plain.isChecked(),true);
  assert.deepEqual(await page.evaluate(()=>changes),['native','plain']);
  assert.equal((await appearance(addon.locator('#disabled'))).opacity,'0.45');
  await addon.getByText('Wyłączony',{exact:true}).evaluate(e=>e.click());assert.deepEqual(await page.evaluate(()=>changes),['native','plain']);
  assert.equal(await addon.locator('#mixed').evaluate(e=>getComputedStyle(e,'::after').transform),'none');
  assert.equal(await addon.locator('#switch').evaluate(e=>getComputedStyle(e).opacity),'0');
  assert.equal(await addon.locator('#hidden').isVisible(),false);
  assert.equal((await appearance(addon.locator('#role-switch'))).appearance,'auto');
  assert.deepEqual(await appearance(page.locator('#game')),original,'Game controls remain untouched');
  // Legacy addons use owned light-DOM roots instead of createSurface.
  for(const id of ['standalone-fullmetal','gogatki-clan-depo','e2-caller-panel','standalone-loot-filter','wolacz-global-panel']){
   await page.evaluate(id=>{const host=document.createElement('div');host.id=id;host.innerHTML='<label><input type="checkbox" checked>Test</label>';document.body.append(host)},id);
   assert.equal((await appearance(page.locator('#'+id+' input'))).tickDisplay,'block',id);
  }
  await page.evaluate(source=>eval(source),source);assert.equal(await page.locator('[data-gogatki-native-base]').count(),1);
  // Shadow-DOM panels retain the shared skin across content replacements in SI.
  await page.evaluate(({controls,hostile})=>{
   delete window.Engine;const host=document.createElement('div');host.id='si-addon';document.body.append(host);
   const root=GogatkiWindows.createSurface(host);root.innerHTML='<style>'+hostile+'</style>'+controls;
   root.innerHTML='<style>'+hostile+'</style>'+controls;
   GogatkiWindows.createSurface(host);
  },{controls,hostile});
  assert.equal(await page.locator('#si-addon').evaluate(e=>e.shadowRoot.adoptedStyleSheets.length),1);
  assert.deepEqual(await appearance(page.locator('#si-addon #plain')),expected);
  await page.locator('#si-addon').getByText('Zwykły',{exact:true}).click();assert.equal(await page.locator('#si-addon #plain').isChecked(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS shared checkboxes: native/SI panels, hostile game CSS, labels, keyboard/focus, disabled/mixed states, hidden switches, legacy roots, version upgrade and isolation.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
