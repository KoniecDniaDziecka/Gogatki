const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixture}=require('./backpack.cjs');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'gogatki/modules/koszty-ulepszen.js'),'utf8');
const library=fs.readFileSync(path.join(root,'margolab-lokalne.user.js'),'utf8');
const bundle=JSON.parse(library.match(/const INLINE_BUNDLES\s*=\s*(\{.*?\});\s*\/\/ END INLINE BUNDLES/s)[1])['item-enhancer'];
assert.equal(bundle.version,'a8598538f9a17b1f');
const cases=[];
for(const level of [1,20,100,101,144,227,300])for(const rarity of ['common','unique','heroic','upgraded','legendary'])for(const upgrade of [0,1,2,3,4,5])for(const salvageItems of [undefined,0,1,4,'12']){
 cases.push({cl:1,name:'Przedmiot testowy',stat:`lvl=${level};rarity=${rarity};enhancement_upgrade_lvl=${upgrade}`,salvageItems});
}
for(const flag of ['cursed','cursed=1','artisan_worthless','artisan_worthless=1'])cases.push({cl:1,name:'Przedmiot testowy',stat:'lvl=144;rarity=legendary;enhancement_upgrade_lvl=5;'+flag,salvageItems:4});
// Compare the visible output of the unchanged original library, through its public
// tooltip parser. No library source is rewritten and no game actions are performed.
const summarize=section=>[...section.children].map(row=>({
 text:row.textContent.replace(/\s/g,' '),
 images:[...row.querySelectorAll('img')].map(img=>({src:img.getAttribute('src'),title:img.title}))
}));
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const ref=await fixture(browser);await ref.ready();
  const expected=await ref.page.evaluate(({bundle,cases,summarize})=>{
   const snapshot=new Function('return ('+summarize+')')();
   window.__mlAddonList={entries:Object.create(null),owner:true};window.GM_getValue=(k,d)=>d;window.GM_setValue=()=>{};
   window.CFG={a_ipath:'https://fixture-assets.margonem.pl/obrazki/itemy/'};
   window.MargoTipsParser={getTip:()=>'<div class="item-tip-section">Wymagany poziom</div>'};
   new Function('window','unsafeWindow','GM_getValue','GM_setValue','__mlApiGet',bundle.code)(window,window,GM_getValue,GM_setValue,undefined);
   __mlAddonList.entries['item-enhancer'].toggle.set(true);
   return cases.map(item=>{const box=document.createElement('div');box.innerHTML=MargoTipsParser.getTip(item);return snapshot(box.querySelector('.ml-enhance-costs'));});
  },{bundle,cases,summarize:summarize.toString()});
  assert.deepEqual(await ref.page.evaluate(()=>stats.queries),[],'Reference rendering never sends game commands');await ref.page.close();
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<body></body>'}):r.fulfill({contentType:'image/gif',body:Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64')}));
  await page.goto('https://fixture.margonem.pl/');
  await page.evaluate(({source,cases})=>{
   window.GM_getValue=(k,d)=>d;window.GM_setValue=()=>{};window.Engine={hero:{d:{id:123}}};window.CFG={a_ipath:'https://fixture-assets.margonem.pl/obrazki/itemy/'};
   window._g=()=>{throw Error('Cost display must never send a game command');};
   window.MargoTipsParser={getTip:()=>'<div class="item-tip-section">Wymagany poziom</div>'};
   new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:d=>d.start()},window,GM_getValue,GM_setValue);
   const fragment=document.createDocumentFragment();
   for(const [index,item]of cases.entries()){
    const tip=document.createElement('div');tip.id='case-'+index;tip.className='tip-wrapper';tip.dataset.type='t_item';
    tip.innerHTML='<div class="content">'+MargoTipsParser.getTip(item)+'</div>';fragment.append(tip);
   }
   document.body.append(fragment);
  },{source,cases});
  await page.waitForFunction(count=>document.querySelectorAll('.gogatki-upgrade-costs').length===count,cases.length);
  const actual=await page.evaluate(({count,summarize})=>{
   const snapshot=new Function('return ('+summarize+')')();return Array.from({length:count},(_,index)=>snapshot(document.querySelector('#case-'+index+' .gogatki-upgrade-costs')));
  },{count:cases.length,summarize:summarize.toString()});
  for(let i=0;i<cases.length;i++)assert.deepEqual(actual[i],expected[i],'Original MargoLab tooltip output for '+JSON.stringify(cases[i]));
  assert.deepEqual(errors,[]);await page.close();
  console.log('PASS '+cases.length+' exact MargoLab tooltip comparisons: five rarities, +0…+5, level boundaries, essence costs/refunds, icons, numeric formatting and native flags.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
