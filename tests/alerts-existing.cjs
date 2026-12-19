const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(process.env.ALERTS_MODULE||path.join(__dirname,'../gogatki/modules/alerts.js'),'utf8');
async function fixture(browser,mode,options={}){
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<main id="game"></main>');
 await page.evaluate(({source,mode,options})=>{
  window.unsafeWindow=window;window.stats={messages:[],locks:0,closed:0,ack:0,callbacks:0};
  window.saved={'alerts:global:v1':{noMore:options.enabled!==false,level:false,status:false,forgetMeNot:false}};
  window.GM_getValue=(k,d)=>saved[k]??d;window.GM_setValue=(k,v)=>saved[k]=structuredClone(v);
  window.message=text=>stats.messages.push(text);
  const h={id:1,nick:'Tester',lvl:10,exp:0,ttl:1};
  if(mode==='NI')window.Engine={hero:{d:options.noHero?{}:h},communication:{parseJSON:p=>p}};
  else{window.hero=options.noHero?{}:h;window.parseInput=p=>p}
  window.makeAlert=(html,kind='info',extra={})=>{
   let layer=document.querySelector('.mAlert-layer');
   if(mode==='NI'&&!layer){layer=document.createElement('div');layer.className='mAlert-layer';document.body.append(layer)}
   const node=document.createElement('div');node.className=mode==='NI'?'c-window':'mAlert';
   if(mode==='SI'&&!document.getElementById('alert'))node.id='alert';
   if(extra.marker)node.dataset.alertType=extra.marker;
   node.innerHTML='<div class="header-label"><span class="text">Komunikat</span></div><button class="close-button" aria-label="Zamknij"><span class="ie-icon"></span></button><div class="content"><div class="message">'+html+'</div><div class="buttons"></div></div>';
   if(kind==='prompt')node.querySelector('.content').insertAdjacentHTML('beforeend','<input name="mAlertInput" type="text">');
   const close=()=>{stats.closed++;const finish=()=>{if(node.isConnected){node.remove();stats.locks--}};extra.delay?setTimeout(finish,extra.delay):finish()};
   node.querySelector('.close-button').onclick=close;
   for(const name of kind==='question'?['Tak','Nie']:['OK']){const button=document.createElement('button');button.textContent=name;button.onclick=()=>{stats.ack++;extra.callback?.();close()};node.querySelector('.buttons').append(button)}
   if(extra.hidden)node.style.display='none';
   (layer||document.body).append(node);stats.locks++;return node;
  };
  window.nativeAlert=function(text,option){return makeAlert(text,typeof option==='function'?'callback':option?'question':'info',{callback:typeof option==='function'?option:undefined})};
  window.mAlert=nativeAlert;
  window.install=()=>new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:d=>d.start()},window,GM_getValue,GM_setValue);
 },{source,mode,options});
 return{page,async done(){await page.evaluate(()=>dispatchEvent(new Event('pagehide')));assert.deepEqual(errors,[]);await page.close()}};
}
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  for(const mode of ['NI','SI']){
   {
    const f=await fixture(browser,mode);const p=f.page;
    await p.evaluate(()=>{makeAlert('<strong>Stary alert</strong><br>Już otwarty');makeAlert('Potwierdzenie','question');makeAlert('Podaj liczbę','prompt');makeAlert('Wymaga decyzji','info',{marker:'confirm'});install()});
    assert.deepEqual(await p.evaluate(()=>stats.messages),['[b]Stary alert[/b]\nJuż otwarty'],mode+' converts an alert opened before the module');
    assert.deepEqual(await p.evaluate(()=>[stats.closed,stats.ack,stats.locks]),[1,0,3],mode+' native close releases only the informational modal');
    await p.waitForTimeout(1100);assert.equal(await p.evaluate(()=>stats.messages.length),1,'No repeated message on later scans');
    await p.evaluate(()=>{mAlert('Akcja po zatwierdzeniu',()=>stats.callbacks++);window.foreign=document.createElement('div');foreign.className='c-window';foreign.innerHTML='<div class="content">Inny dodatek</div><button>OK</button>';document.body.append(foreign)});
    await p.waitForTimeout(1100);
    assert.deepEqual(await p.evaluate(()=>[stats.messages.length,stats.callbacks,foreign.isConnected,stats.locks]),[1,0,true,4],'Callback dialogs and unrelated windows are preserved');
    await f.done();
   }
   {
    const f=await fixture(browser,mode,{enabled:false});const p=f.page;
    await p.evaluate(()=>{makeAlert('Opcja wyłączona');install();mAlert('Zachowaj callback',()=>stats.callbacks++)});
    assert.equal(await p.evaluate(()=>stats.messages.length),0);
    await p.locator('#gogatki-alerts [data-key=noMore]').evaluate(e=>e.click());
    assert.deepEqual(await p.evaluate(()=>stats.messages),['Opcja wyłączona'],'Enabling No More scans existing dialogs immediately');
    assert.equal(await p.evaluate(()=>stats.locks),1,'The existing callback dialog stays open');
    await f.done();
   }
   {
    const f=await fixture(browser,mode);const p=f.page;
    await p.evaluate(()=>{window.delivered=message;delete window.message;makeAlert('Czekam na wiadomości');install()});
    assert.equal(await p.evaluate(()=>stats.locks),1,'Do not close the modal when message API is unavailable');
    await p.evaluate(()=>window.message=delivered);
    await p.waitForFunction(()=>stats.messages.includes('Czekam na wiadomości'));
    assert.equal(await p.evaluate(()=>stats.locks),0);
    await p.evaluate(()=>{window.hiddenAlert=makeAlert('Później widoczny','info',{hidden:true})});
    await p.waitForTimeout(1100);assert.equal(await p.evaluate(()=>stats.messages.length),1);
    await p.evaluate(()=>hiddenAlert.style.display='');await p.waitForFunction(()=>stats.messages.includes('Później widoczny'));
    await p.evaluate(()=>makeAlert('Animowane zamknięcie','info',{delay:1400}));
    await p.waitForFunction(()=>stats.messages.includes('Animowane zamknięcie'));
    const count=await p.evaluate(()=>stats.messages.length);await p.waitForTimeout(1600);
    assert.equal(await p.evaluate(()=>stats.messages.length),count,'An animated close does not duplicate the message');
    assert.equal(await p.evaluate(()=>stats.locks),0);
    await p.evaluate(()=>makeAlert('Animowane zamknięcie'));
    await p.waitForFunction(count=>stats.messages.length===count+1,count);
    assert.equal(await p.evaluate(()=>stats.locks),0,'A new identical alert is still converted');
    await f.done();
   }
   {
    const f=await fixture(browser,mode,{noHero:true});const p=f.page;
    await p.evaluate(()=>{makeAlert('Przed załadowaniem postaci');install()});
    assert.deepEqual(await p.evaluate(()=>stats.messages),['Przed załadowaniem postaci']);
    assert.equal(await p.locator('#gogatki-alerts').count(),0,'Dialog handling need not wait for hero data');
    await p.evaluate(()=>{dispatchEvent(new Event('pagehide'));makeAlert('Po wyłączeniu')});
    await p.waitForTimeout(1100);assert.equal(await p.evaluate(()=>stats.locks),1,'Cleanup stops the existing-dialog scanner');
    await f.done();
   }
   console.log(mode+' existing alerts passed');
  }
  console.log('PASS No More: pre-existing alerts, native dismissal, confirmations/forms/callbacks, toggle, late message API, hidden windows, delayed close, repeated text, late hero and cleanup.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
