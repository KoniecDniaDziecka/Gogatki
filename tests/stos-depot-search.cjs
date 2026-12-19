const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {fixture,item}=require('./stos-plus.cjs');
async function openSearch(f) {
    await f.open();
    await f.page.evaluate(()=>{
        const node=document.createElement('div');node.className='depo';node.textContent='fixture';document.body.append(node);
    });
    await f.host.getByRole('tab',{name:'Depozyt',exact:true}).click();
    await f.host.getByRole('button',{name:'Sprawdź depozyt',exact:true}).click();
}
(async()=>{
    const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
    try{
        for(const mode of ['NI','SI']){
            const initial={
                1:item(1,30,'g',{x:2,y:36}),2:item(2,50,'d',{x:14,y:1}),
                3:item(3,100,'d',{tpl:20,name:'Pełna'}),4:item(4,10,'g',{tpl:20,name:'Pełna'}),
                5:item(5,30,'d',{tpl:30,name:'Zwój Czerwonego Smoka'}),6:item(6,20,'g',{tpl:30,name:'Zwój Czerwonego Smoka'}),
                7:item(7,20,'g',{tpl:40,name:'Inne wiązanie'}),8:item(8,30,'d',{tpl:40,name:'Inne wiązanie',stat:'amount=30;capacity=100;bind=2'}),
                9:item(9,1,'d',{tpl:50,name:'Zbroja',stat:'rarity=common'}),10:item(10,1,'d',{tpl:50,name:'Zbroja',stat:'rarity=unique'}),
                11:item(11,1,'d',{tpl:51,name:'Samotny hełm',stat:'rarity=unique'}),
                12:item(12,20,'g',{tpl:60,name:'Strzały',stat:'ammo=20;capacity=100;bind=1'}),13:item(13,30,'d',{tpl:60,name:'Strzały',stat:'ammo=30;capacity=100;bind=1'}),
                14:item(14,10,'d',{tpl:70,name:'Nieznany limit',stat:'amount=10;bind=1'}),15:item(15,10,'g',{tpl:70,name:'Nieznany limit',stat:'amount=10;bind=1'}),
                16:item(16,20,'g',{tpl:80,name:'Para tylko w torbie'}),17:item(17,30,'g',{tpl:80,name:'Para tylko w torbie'}),18:item(18,100,'d',{tpl:80,name:'Para tylko w torbie'}),
                19:item(19,20,'d',{tpl:90,name:'Para w depo'}),20:item(20,30,'d',{tpl:90,name:'Para w depo'})
            };
            const f=await fixture(browser,mode,initial,{saved:{automatic:false}}),p=f.page;
            const before=await p.evaluate(()=>structuredClone(test.items));
            await openSearch(f);
            let groups=f.host.locator('.depot-group');
            assert.equal(await groups.count(),4,'Cross-bag matches and depot duplicates, including non-stacking duplicates');
            const potion=groups.filter({hasText:'Mikstura'});
            assert((await potion.textContent()).includes('do połączenia z torbami'));
            assert.equal(await potion.locator('li').count(),0,'Positions are lazy');
            await potion.locator('summary').click();
            await potion.locator('li').first().waitFor();
            assert((await potion.textContent()).includes('Zakładka 2 · pole 1, 2'));
            assert((await potion.textContent()).includes('Torba · pole 3, 37'));
            assert((await groups.filter({hasText:'Para w depo'}).textContent()).includes('stosy do połączenia w depo'));
            await f.host.getByLabel('Tylko do połączenia z torbami',{exact:true}).check();
            assert.equal(await groups.count(),2,'Only matching bag/depot pairs; full, excluded, binding-mismatched and unknown-capacity stacks omitted');
            await f.host.getByLabel('Tylko do połączenia z torbami',{exact:true}).uncheck();
            await f.host.getByRole('searchbox').fill('samotny HEŁM');
            assert.equal(await groups.count(),1,'Name search also finds single depot items');
            await f.host.getByRole('searchbox').fill('zbroja');
            assert.equal(await groups.count(),1,'Loose search groups differing properties');
            await f.host.getByLabel('Tylko identyczne właściwości',{exact:true}).check();
            assert.equal(await groups.count(),2,'Exact search separates properties');
            await f.host.getByLabel('Tylko identyczne właściwości',{exact:true}).uncheck();
            await f.host.getByRole('searchbox').fill('Pełna');
            assert((await groups.textContent()).includes('brak pasujących niepełnych stosów'));
            await groups.locator('summary').click();
            await groups.locator('li').first().waitFor();
            assert((await groups.textContent()).includes('pełny stos'));
            await f.host.getByRole('searchbox').fill('');
            await f.host.getByLabel('Tylko do połączenia z torbami',{exact:true}).check();
            await f.host.getByRole('tab',{name:'Torby',exact:true}).click();
            await f.host.locator('[data-exclusions]').fill('Mikstura\nZwój Czerwonego Smoka\nZwój zbiega');
            await f.host.getByRole('tab',{name:'Depozyt',exact:true}).click();
            await p.waitForFunction(()=>document.getElementById('gogatki-stos-plus').shadowRoot.querySelectorAll('.depot-group').length===1);
            assert.equal(await groups.count(),1,'Edited Stos+ exclusions update search');
            assert.deepEqual(await p.evaluate(()=>test.items),before,'Search never changes inventory');
            assert.deepEqual(await p.evaluate(()=>test.requests),[],'Search issues no game commands');
            await p.evaluate(()=>test.parse({item:{13:{del:1}}}));
            await p.waitForFunction(()=>!document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.depot-group'));
            await f.done();
        }
        {
            const f=await fixture(browser,'NI',{1:item(1,20,'g'),2:item(2,30,'d')},{saved:{automatic:false}}),p=f.page;
            await p.evaluate(()=>{
                test.scans=0;const native=Engine.items.fetchLocationItems;
                Engine.items.fetchLocationItems=function(loc){if(loc==='d')test.scans++;return native(loc);};
            });
            await f.open();await f.host.getByRole('tab',{name:'Depozyt',exact:true}).click();
            await f.host.getByRole('button',{name:'Sprawdź depozyt',exact:true}).click();
            assert.equal(await f.host.locator('.depot-group').count(),0,'Closed depot is explained');
            await p.evaluate(()=>{const n=document.createElement('div');n.className='depo';n.textContent='fixture';document.body.append(n);});
            await f.host.getByRole('button',{name:'Sprawdź depozyt',exact:true}).click();
            const reads=await p.evaluate(()=>test.scans);
            await p.waitForTimeout(650);assert.equal(await p.evaluate(()=>test.scans),reads,'No periodic depot rescans');
            await f.host.getByRole('button',{name:'Stos+ — rozwiń lub zwiń'}).click();
            await p.evaluate(()=>{for(let n=0;n<40;n++)test.parse({item:{2:{stat:'amount=35;capacity=100;bind=1'}}});});
            await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>test.scans),reads,'Collapsed search skips packet-triggered scans');
            await f.host.getByRole('button',{name:'Stos+ — rozwiń lub zwiń'}).click();
            await p.waitForFunction(()=>test.scans>0&&document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.depot-group').textContent.includes('35 szt.'));
            assert.equal(await p.evaluate(()=>test.scans),reads+1,'Deferred updates coalesce into one scan on expansion');
            await p.evaluate(()=>{for(let n=0;n<40;n++)test.parse({item:{2:{stat:'amount=40;capacity=100;bind=1'}}});});
            await p.waitForFunction(()=>document.getElementById('gogatki-stos-plus').shadowRoot.querySelector('.depot-group').textContent.includes('40 szt.'));
            assert.equal(await p.evaluate(()=>test.scans),reads+2,'Visible burst uses one scan');
            await p.evaluate(()=>{test.parse({item:{2:{stat:'amount=45;capacity=100;bind=1'}}});Engine.hero.d.id=999;test.parse({});});
            await p.waitForTimeout(250);
            assert.equal(await f.host.locator('.depot-group').count(),0,'Character change clears previous results');
            await f.done();
        }
        {
            const initial={};for(let id=1;id<=6000;id++)initial[id]=item(id,20,'d',{tpl:Math.ceil(id/2),name:'Przedmiot '+Math.ceil(id/2)});
            const f=await fixture(browser,'NI',initial,{saved:{automatic:false}}),p=f.page;
            await openSearch(f);
            assert.equal(await f.host.locator('.depot-group').count(),100,'Large depots render results in batches');
            assert((await f.host.locator('.depot-status').textContent()).includes('Wyniki: 3000'));
            await f.host.getByRole('searchbox').fill('Przedmiot 3000');
            assert.equal(await f.host.locator('.depot-group').count(),1,'Search includes entries beyond the first rendered batch');
            assert.deepEqual(await p.evaluate(()=>test.requests),[]);
            await f.done();
        }
        console.log('PASS Stos+ depot search: NI/SI matching, duplicates, name/exact filters, exclusions, positions, read-only behavior, event coalescing, character reset and 6000-item depot.');
    }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
