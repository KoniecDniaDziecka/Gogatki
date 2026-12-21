const { chromium }=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../gogatki/modules/koszty-ulepszen.js'),'utf8');
let checks=0;
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:800,height:700}}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.route('https://fixture-assets.margonem.pl/obrazki/itemy/upg/*_enh_ball.gif',route=>route.fulfill({contentType:'image/gif',body:Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64')}));
 try{
  await page.setContent('<style>body{background:#24272b;color:#cac094}.tip-wrapper{width:240px;background:#171b20;padding:8px}.content span{font-size:35px;color:red}</style>');
  await page.evaluate(source=>{
   window.unsafeWindow=window;window.saved={};window.GM_getValue=(k,d)=>saved[k]??d;window.GM_setValue=(k,v)=>saved[k]=structuredClone(v);
   window.Engine={hero:{d:{id:1,maxhp:1000}}};window.CFG={a_ipath:'https://fixture-assets.margonem.pl/obrazki/itemy/'};window._g=()=>{throw Error('Tooltip must not send commands')};
   window.nativeTip=function(item,token){window.context=this;window.token=token;const raw=item.d||item;return '<div class="item-name">'+(raw.name||'Przedmiot')+'</div><div class="item-tip-section"><span class="tip-item-stat-rarity item-rarity legendary">legendarny</span></div><div class="item-tip-section"><span class="tip-item-stat-lvl level-required">Wymagany poziom: 100</span></div>'};
   window.MargoTipsParser={getTip:nativeTip};
   window.install=()=>new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',source)({register:d=>d.start()},window,GM_getValue,GM_setValue);install();
   window.renderItem=(item,id='tip')=>{document.getElementById(id)?.remove();const el=document.createElement('div');el.id=id;el.className='tip-wrapper';el.dataset.type='t_item';el.dataset.itemType='t-leg';el.innerHTML='<div class="content">'+MargoTipsParser.getTip(item,'kept')+'</div>';document.body.append(el)};
  },source);
  async function render(item,id='tip'){
   await page.evaluate(({item,id})=>renderItem(item,id),{item,id});await page.waitForTimeout(30);
   return page.locator('#'+id+' .gogatki-upgrade-costs');
  }
  const item=(rarity,upgrade=0,extra={})=>({cl:1,name:'Miecz',stat:`lvl=100;rarity=${rarity};enhancement_upgrade_lvl=${upgrade}`,...extra});
  const nums=async s=>s.locator('.guc-value').allTextContents();
  const formatted=n=>n.toLocaleString('pl-PL',{useGrouping:true}).replace(/\s/g,' ');
  for(const [rarity,factor] of [['common',1],['unique',10],['heroic',100],['upgraded',150],['legendary',1000]]){
   for(const upgrade of [0,1,2,4,5]){
    const s=await render(item(rarity,upgrade));assert.equal(await s.count(),1);
    // Values captured from the reference tooltip for level 100.
    const cumulative=[280,588,952,1400,1960].map(n=>n*factor),spent=upgrade?cumulative[upgrade-1]:0;
    const expected=cumulative.slice(upgrade);
    if(upgrade>0&&upgrade<5)expected.push(1960*factor-spent);
    if(upgrade>0)expected.push(Math.floor(spent*.75));
    assert.deepEqual(await nums(s),expected.map(formatted));
    assert.equal(await s.getAttribute('data-rarity'),rarity);assert.equal(await s.getAttribute('data-upgrade'),String(upgrade));
    const icon={common:'comm',unique:'uniq',heroic:'hero',upgraded:'uniq',legendary:'lege'}[rarity];
    assert.deepEqual(await s.locator('img.guc-points').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.getAttribute('src')))]),[`https://fixture-assets.margonem.pl/obrazki/itemy/upg/${icon}_enh_ball.gif`]);checks+=5;
   }
  }
  {
   const s=await render(item('legendary',0,{stat:'lvl=227;rarity=legendary'}));
   assert.deepEqual(await nums(s),['407 000','854 700','1 383 800','2 035 000','2 849 000']);
   assert.equal(await s.locator('.guc-points').count(),5);assert.equal(await s.locator('img').count(),5);
   assert.deepEqual(await s.locator('.guc-points').first().evaluate(e=>[getComputedStyle(e).width,getComputedStyle(e).height]),['14px','14px']);
   assert.equal(await s.locator('.guc-row').first().evaluate(e=>getComputedStyle(e).fontSize),'11px');
   assert.equal(await s.locator('.guc-row').first().evaluate(e=>getComputedStyle(e).color),'rgb(202, 192, 148)');
   assert.equal(await s.locator('.guc-row').first().evaluate(e=>e.scrollWidth>e.clientWidth),false);
   await page.screenshot({path:'/workspace/tooltip-icons/tooltip-227.png'});checks+=7;
  }
  {
   const s=await render(item('legendary',0,{stat:'lvl=144;rarity=legendary'}));
   assert.deepEqual(await nums(s),['324 000','680 400','1 101 600','1 620 000','2 268 000'],'Amounts match the supplied MargoLab screenshot');
   // Reference markup captured from the unchanged MargoLab tooltip's public output.
   const comparison=await s.evaluate(section=>{
    const ref=document.createElement('div');ref.style.cssText='font-family:Arial;width:224px';
    const style='display:block;font-size:11px;line-height:18px;color:rgb(202,192,148);white-space:nowrap';
    ref.innerHTML='<span style="'+style+'">Koszt ulepszeń:</span>'+['324 000','680 400','1 101 600','1 620 000','2 268 000'].map((value,i)=>'<span style="'+style+'"><span style="font-weight:700">+'+(i+1)+'</span><img src="https://fixture-assets.margonem.pl/obrazki/itemy/upg/lege_enh_ball.gif" style="width:14px;height:14px;vertical-align:-3px;margin:0 2px 0 3px">'+value+'</span>').join('');
    document.body.append(ref);
    const measure=(row,img,value)=>{
     const box=row.getBoundingClientRect(),icon=img.getBoundingClientRect(),text=value.getBoundingClientRect();
     return{height:box.height,icon:[icon.x-box.x,icon.y-box.y,icon.width,icon.height],value:text.x-box.x};
    };
    const ours=[...section.querySelectorAll('.guc-step')].map(row=>measure(row,row.querySelector('img'),row.querySelector('.guc-value')));
    const native=[...ref.children].slice(1).map(row=>{const range=document.createRange();range.selectNodeContents(row.lastChild);return measure(row,row.querySelector('img'),range)});
    ref.remove();return{ours,native};
   });
   assert.deepEqual(comparison.ours,comparison.native,'Line height, icon baseline and spacing match the native MargoLab layout');checks+=2;
  }
  {
   const s=await render(item('upgraded',1,{stat:'lvl=101;rarity=upgraded;enhancement_upgrade_lvl=1'}));
   assert.deepEqual(await nums(s),['88 515','143 310','210 750','295 050','252 900','31 612']);checks++;
  }
  for(const extra of [
   {cl:16},{cl:32},{stat:'lvl=100;rarity=legendary;cursed'},{stat:'lvl=0;rarity=legendary'},
   {stat:'lvl=100;rarity=unknown'},{stat:'lvl=100;rarity=legendary;enhancement_upgrade_lvl=6'},
   {stat:'lvl=100;rarity=legendary;enhancement_upgrade_lvl=-1'},{stat:'lvl=100;rarity=legendary;enhancement_upgrade_lvl=1.5'}
  ]){const s=await render(item('legendary',0,extra));assert.equal(await s.count(),0,'Invalid/non-equipment metadata must not fall back to legendary HTML');checks++}
  {
   const s=await render(item('legendary',1,{_cachedStats:{lvl:300,rarity:'heroic',enhancement_upgrade_lvl:4,cursed:false}}));
   assert.deepEqual(await nums(s),['588 000','952 000','1 400 000','1 960 000','1 680 000','210 000']);checks++;
  }
  {
   const s=await render({d:item('legendary',2)});assert.equal(await s.getAttribute('data-upgrade'),'2');checks++;
   await page.evaluate(()=>document.querySelector('#tip .guc-item-data').setAttribute('data-guc',JSON.stringify({level:100,rarity:'legendary',upgrade:3,extractable:true})));
   await page.waitForFunction(()=>document.querySelector('#tip .gogatki-upgrade-costs')?.dataset.upgrade==='3');
   assert.deepEqual(await nums(s),['1 400 000','1 960 000','1 008 000','714 000']);checks++;
  }
  {
   const a=await render(item('legendary',1),'left'),b=await render(item('unique',4),'right');
   assert.equal(await a.getAttribute('data-upgrade'),'1');assert.equal(await b.getAttribute('data-upgrade'),'4');
   assert.deepEqual(await nums(b),['19 600','5 600','10 500']);checks+=3;
  }
  {
   const s=await render(item('legendary',5));
   await page.evaluate(()=>GogatkiWindows.root(document.getElementById('gogatki-item-tips')).querySelector('[data-key=costs]').click());
   assert.deepEqual(await nums(s),['1 470 000']);
   await page.evaluate(()=>GogatkiWindows.root(document.getElementById('gogatki-item-tips')).querySelector('[data-key=extractionValue]').click());
   await s.waitFor({state:'detached'});checks+=2;
  }
  {
   await page.evaluate(()=>{const root=GogatkiWindows.root(document.getElementById('gogatki-item-tips'));for(const key of ['costs','extractionValue']){const c=root.querySelector('[data-key='+key+']');if(!c.checked)c.click()}});
   const s=await render(item('common',2,{stat:'lvl=105;enhancement_upgrade_lvl=2'}));
   assert.deepEqual(await nums(s),['969','1 425','1 995','1 396','449']);checks++;
   await page.evaluate(()=>{const e=document.createElement('div');e.className='ml-enhance-costs';e.textContent='Koszt z ulepszarki';document.querySelector('#tip .content').append(e)});
   await s.waitFor({state:'detached'});assert.equal(await page.locator('#tip .ml-enhance-costs').count(),1);
   await page.evaluate(()=>document.querySelector('#tip .ml-enhance-costs').remove());await s.waitFor();checks+=2;
  }
  assert.deepEqual(await page.evaluate(()=>[context===MargoTipsParser,token]),[true,'kept']);
  await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
  assert.equal(await page.locator('.guc-item-data,.gogatki-upgrade-costs').count(),0);
  assert.equal(await page.evaluate(()=>MargoTipsParser.getTip===nativeTip),true);
  assert.deepEqual(errors,[]);assert.deepEqual([...new Set(requests)].sort(),['comm','uniq','hero','lege'].map(icon=>`https://fixture-assets.margonem.pl/obrazki/itemy/upg/${icon}_enh_ball.gif`).sort());checks+=5;
  console.log('Item tooltip cost model: '+checks+' checks passed (five qualities, levels +0…+5, reference costs, extraction, metadata, reuse, native Margolab icons, image requests only).');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
