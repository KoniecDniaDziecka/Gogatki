const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const source = fs.readFileSync(`${__dirname}/../gogatki/modules/gift.js`, 'utf8');
const sandbox = {module:{exports:{}},crypto:webcrypto,structuredClone,AbortController,setInterval,clearInterval,setTimeout,clearTimeout};
vm.runInNewContext(source.slice(source.indexOf('(() => {'), source.lastIndexOf('})();')+5), sandbox);
const {BatchRunner,collectRewards,controller,normalizeChars,freePromotions,availableCalendarDay,tabIdentity,fetchCharacters,gameCharacters} = sandbox.module.exports;
const now = Date.parse('2026-12-03T12:00:00Z');
const start = Date.parse('2026-12-01T00:00:00+01:00')/1000;
const chars = [{id:1,nick:'Pierwsza',world:'alpha',lvl:100},{id:2,nick:'Druga',world:'beta',lvl:25},{id:3,nick:'Mala',world:'beta',lvl:24}];
function fixture() {
 const values = new Map(), calls = [], opened = new Set(), used = new Set();
 const store = {get:(k,fallback)=>values.has(k)?structuredClone(values.get(k)):fallback,set:(k,v)=>values.set(k,structuredClone(v))};
 let current = {...chars[0],account:'123'}, active = true, clock = now;
 const calendar = () => ({start_ts:start,end_ts:start+31*86400,days:{0:{isOpened:0},1:{isOpened:0},2:{isOpened:opened.has(current.id)?1:0}}});
 const promotions = () => ({active:[
  {id:current.id*10+1,is_used:used.has(current.id*10+1)?1:0},
  {id:current.id*10+2,price:0,is_used:used.has(current.id*10+2)?1:0},
  {id:current.id*10+3,price:8,is_used:0}, {id:current.id*10+4,price:0,is_used:1}
 ]});
 const game = {
  calendarActive:()=>active,worldTime:()=>now/1000,clearNotice:()=>{},
  async request(query,key,signal) {
   assert.equal(signal.aborted,false); calls.push([current.id,query,key]);
   if(query==='rewards_calendar&action=show')return {rewards_calendar:calendar()};
   if(query.startsWith('rewards_calendar&action=open')){opened.add(current.id);return {rewards_calendar:{ok:true}};}
   if(query==='promotions&a=show')return {promotions:promotions()};
   if(query.startsWith('promotions&a=use&id=')){assert.equal(key,'promotion_changed');used.add(Number(query.split('id=')[1]));return {promotion_changed:true};}
   throw Error('Unexpected query '+query);
  }
 };
 const adapter = {context:()=>current,collect:options=>collectRewards(game,options),switchCharacter:async char=>calls.push(['switch',char.id,char.world])};
 const make = (tabId='tab')=>new BatchRunner({store,adapter,tabId,now:()=>clock});
 return {store,calls,opened,used,game,adapter,make,calendar,advance:ms=>{clock+=ms;},setCurrent:char=>{current={...char,account:'123'};},inactive:()=>{active=false;}};
}

test('identyfikator karty nie wymaga GM_getTab i przywraca wcześniejszą nazwę',()=>{
 const win={name:'Margonem — gra'};
 const identity=tabIdentity(win);
 assert.equal(win.name,'Margonem — gra','no change before starting a queue');
 identity.bind();identity.bind();
 const reloaded={name:win.name};
 const continued=tabIdentity(reloaded);
 assert.equal(continued.id,identity.id,'same tab after another world loads');
 continued.release();assert.equal(reloaded.name,'Margonem — gra');
 identity.release();assert.equal(win.name,'Margonem — gra');
});
test('różne karty mają różne identyfikatory mimo wspólnego magazynu GM',()=>{
 const first={name:''},second={name:''};
 const a=tabIdentity(first),b=tabIdentity(second);
 assert.notEqual(a.id,b.id);a.bind();b.bind();
 assert.notEqual(first.name,second.name);
 a.release();assert.equal(first.name,'');assert.notEqual(second.name,'');
});

test('zachowuje natywny format Gift: brak ceny, obiekt days i czas serwera',()=>{
 const f=fixture();
 assert.equal(freePromotions({promotions:{active:[{id:1},{id:2,price:0,is_used:0},{id:3,price:1},{id:4,price:0,is_used:1}]}}).length,2);
 assert.equal(availableCalendarDay(f.calendar(),now/1000),3);
 assert.throws(()=>normalizeChars([]),/pustą listę/);
 assert.equal(normalizeChars(chars).length,3);
});
test('kalendarz i dwa darmowe pakiety, potwierdzenia, potem zmiana świata i wznowienie',async()=>{
 const f=fixture(); await f.make().start(chars);
 assert.deepEqual(f.calls.filter(call=>call[0]==='switch'),[['switch',2,'beta']]);
 assert.equal(f.store.get('run').index,1);
 assert.equal(f.store.get('run').queue.length,2);
 assert.equal(f.store.get('run').results[0].promotionsClaimed,2);
 assert.equal(f.calls.some(call=>call[1]==='promotions&a=use&id=13'),false);
 assert.deepEqual(f.calls.slice(0,3).map(call=>call[1]),['rewards_calendar&action=show','rewards_calendar&action=open&day_no=3','rewards_calendar&action=show']);
 f.setCurrent(chars[1]); await f.make().drive();
 assert.equal(f.store.get('run').running,false);
 assert.equal(f.store.get('run').results.length,2);
 assert.equal(f.used.size,4);
 assert.equal(f.store.get('lease'),null);
});
test('Gift pobiera aktualności przy nieaktywnym kalendarzu i nie otwiera okna nieaktywnego eventu',async()=>{
 const f=fixture();f.inactive(); await f.make().start([chars[0]]);
 assert.equal(f.calls.some(call=>typeof call[1]==='string'&&call[1].startsWith('rewards_calendar')),false);
 assert.equal(f.store.get('run').results[0].promotionsClaimed,2);
});
test('odebrany kalendarz i pakiety są pomijane po odświeżeniu',async()=>{
 const f=fixture();f.opened.add(1);f.used.add(11);f.used.add(12);await f.make().start([chars[0]]);
 assert.deepEqual(f.calls.map(call=>call[1]),['rewards_calendar&action=show','promotions&a=show']);
 assert.equal(f.store.get('run').results[0].result,'już odebrane');
});
test('brak potwierdzenia kalendarza zatrzymuje przed przelogowaniem',async()=>{
 const f=fixture(), request=f.game.request;
 f.game.request=async(query,...args)=>query.startsWith('rewards_calendar&action=open')?{rewards_calendar:{ok:true}}:request(query,...args);
 await f.make().start(chars);
 assert.equal(f.store.get('run').running,false);
 assert.match(f.store.get('run').message,/Brak potwierdzenia/);
 assert.equal(f.calls.some(call=>call[0]==='switch'),false);
});
test('promotion_changed bez faktycznego odbioru nie wystarcza do przelogowania',async()=>{
 const f=fixture(), request=f.game.request;
 f.game.request=async(query,...args)=>query.startsWith('promotions&a=use')?{promotion_changed:true}:request(query,...args);
 await f.make().start(chars);
 assert.equal(f.store.get('run').running,false);
 assert.match(f.store.get('run').message,/Brak potwierdzenia odbioru pakietu/);
 assert.equal(f.calls.some(call=>call[0]==='switch'),false);
});
test('Stop w trakcie odpowiedzi blokuje kolejne odbiory i przelogowanie',async()=>{
 const f=fixture(), runner=f.make();let finish;
 f.game.request=()=>new Promise(resolve=>{finish=resolve;});
 const work=runner.start(chars);runner.stop();finish({rewards_calendar:f.calendar()});await work;
 assert.equal(f.store.get('run').running,false);assert.equal(f.used.size,0);
});
test('ręczna zmiana postaci podczas odpowiedzi zatrzymuje odbiór',async()=>{
 const f=fixture(), request=f.game.request;
 f.game.request=async(...args)=>{const response=await request(...args);f.setCurrent(chars[1]);return response;};
 await f.make().start(chars);assert.equal(f.store.get('run').running,false);assert.equal(f.opened.size,0);
});
test('kolejki nie przejmuje inna karta',async()=>{
 const f=fixture();await f.make().start(chars);f.setCurrent(chars[1]);const count=f.calls.length;await f.make('other').drive();assert.equal(f.calls.length,count);
});
test('wznowiona stara kolejka pomija postać poniżej 25 poziomu bez przelogowania na nią',async()=>{
 const f=fixture();await f.make().start(chars);const run=f.store.get('run');run.queue.splice(1,0,chars[2]);f.store.set('run',run);f.calls.length=0;await f.make().drive();
 assert.deepEqual(f.calls,[['switch',2,'beta']]);assert.match(f.store.get('run').results[1].result,/pominięto/);
});
test('25 poziom jest dozwolony, wybór samych słabszych postaci nie uruchamia kolejki',async()=>{
 const f=fixture();await assert.rejects(f.make().start([chars[2]]),/co najmniej 25/);assert.equal(f.store.get('run',null),null);
 f.setCurrent(chars[1]);await f.make().start([chars[1]]);assert.equal(f.store.get('run').results[0].promotionsClaimed,2);
});
test('kolejka z poprzedniego dnia zatrzymuje się przed wysłaniem zapytania',async()=>{
 const f=fixture();await f.make().start(chars);f.setCurrent(chars[1]);const run=f.store.get('run');run.date='2026-12-02';f.store.set('run',run);const count=f.calls.length;await f.make().drive();assert.equal(f.calls.length,count);assert.equal(f.store.get('run').running,false);
});
test('dotychczasowe ręczne odbieranie Gift nadal używa promotion_changed',async()=>{
 const f=fixture();const requests=[];const request=f.game.request;f.game.request=(query,key)=>{requests.push([query,key]);return request(query,key,new AbortController().signal);};
 const offered=new Set(),view={busy(){},status(message){throw Error(message);},offer:kind=>offered.add(kind),remove:kind=>offered.delete(kind)};
 const api=controller(f.game,view);await api.check();assert.equal(offered.size,2);await api.acceptAll();assert.equal(offered.size,0);
 assert.equal(requests.filter(([query,key])=>query.startsWith('promotions&a=use')&&key==='promotion_changed').length,2);
});
test('po całej kolejce wraca na główną postać spoza wyboru i nic na niej nie odbiera',async()=>{
 const f=fixture(), home={id:4,nick:'Glowna',world:'alpha',lvl:10};
 await f.make().start(chars,{home,source:'auto',calendarEvent:'event:3'});
 f.setCurrent(chars[1]);await f.make().drive();
 assert.equal(f.store.get('run').running,true);
 assert.equal(f.store.get('run').phase,'return');
 assert.equal(f.store.get('run').source,'auto');
 assert.deepEqual(f.calls.filter(call=>call[0]==='switch'),[['switch',2,'beta'],['switch',4,'alpha']]);
 f.setCurrent(home);const count=f.calls.length;await f.make().drive();
 assert.equal(f.calls.length,count);assert.equal(f.store.get('run').running,false);
 assert.match(f.store.get('run').message,/Powrót: Glowna/);
 assert.equal(f.store.get('run').results.length,2);
});
test('nie przelogowuje ponownie, jeśli ostatnia postać jest główną',async()=>{
 const f=fixture();await f.make().start([chars[0]],{home:chars[0]});
 assert.equal(f.calls.some(call=>call[0]==='switch'),false);
 assert.equal(f.store.get('run').running,false);
});
test('Stop podczas powrotu nie wznawia kolejki po załadowaniu głównej postaci',async()=>{
 const f=fixture();await f.make().start([chars[0]],{home:chars[1]});
 assert.equal(f.store.get('run').phase,'return');
 f.make().stop();f.setCurrent(chars[1]);const count=f.calls.length;await f.make().drive();assert.equal(f.calls.length,count);
});
test('wykrywanie nowej nagrody kalendarza odróżnia dni i ignoruje odebrane okienko',()=>{
 const f=fixture(), view={busy(){},status(){},offer(){},remove(){}};
 const api=controller(f.game,view);
 const calendar=f.calendar();calendar.days[3]={isOpened:0};api.observeCalendar(calendar);
 const first=api.calendarReward();assert.equal(first.day,3);
 f.game.worldTime=()=>now/1000+86400;
 assert.equal(api.calendarReward().day,4);assert.notEqual(first.key,api.calendarReward().key);
 calendar.days[3].isOpened=1;api.observeCalendar(calendar);assert.equal(api.calendarReward(),null);
});
test('ponawia ciche nieudane przelogowanie po 15 sekundach i zachowuje odebrane nagrody',async()=>{
 const f=fixture();await f.make().start(chars);
 const switches=()=>f.calls.filter(call=>call[0]==='switch').length;
 assert.equal(switches(),1);await f.make().retryNavigation();assert.equal(switches(),1);
 f.advance(14999);await f.make().retryNavigation();assert.equal(switches(),1);
 f.advance(1);await f.make().retryNavigation();assert.equal(switches(),2);
 assert.equal(f.store.get('run').navigation.attempts,2);assert.equal(f.store.get('run').index,1);
 assert.equal(f.store.get('run').results.length,1);assert.equal(f.opened.size,1);assert.equal(f.used.size,2);
 await f.make().retryNavigation();assert.equal(switches(),2,'no rapid retries');
 f.advance(15000);await f.make().retryNavigation();assert.equal(switches(),3);
});
test('błąd wywołania przelogowania pozostawia aktywną kolejkę do ponowienia',async()=>{
 const f=fixture();let calls=0;
 f.adapter.switchCharacter=async()=>{calls++;throw Error('Przerwane połączenie');};
 await f.make().start(chars);
 assert.equal(f.store.get('run').running,true);assert.equal(f.store.get('run').phase,'switch');
 assert.match(f.store.get('run').message,/Ponowię za 15 s/);
 f.advance(15000);await f.make().retryNavigation();assert.equal(calls,2);assert.equal(f.store.get('run').running,true);
});
test('nie ponawia po dotarciu na cel, kontynuuje odbiór i kasuje stan ponawiania',async()=>{
 const f=fixture();await f.make().start(chars);f.setCurrent(chars[1]);f.advance(16000);
 const count=f.calls.length;await f.make().retryNavigation();assert.equal(f.calls.length,count);
 await f.make().drive();assert.equal(f.store.get('run').running,false);assert.equal(f.store.get('run').navigation,null);
 assert.equal(f.calls.filter(call=>call[0]==='switch').length,1);assert.equal(f.opened.size,2);
});
test('ponawia wejście, jeśli postać jest wybrana, ale jej ładowanie utknęło',async()=>{
 const f=fixture();await f.make().start(chars);f.setCurrent(chars[1]);f.adapter.isReady=()=>false;f.advance(15000);
 const count=f.calls.length;await f.make().retryNavigation();assert.equal(f.calls.length,count+1);
 assert.deepEqual(f.calls.at(-1),['switch',2,'beta']);assert.equal(f.store.get('run').running,true);
 assert.equal(f.store.get('run').results.length,1);
 f.adapter.isReady=()=>true;await f.make().drive();assert.equal(f.store.get('run').running,false);
});
test('ponawia również powrót na główną postać bez ponawiania odbioru',async()=>{
 const f=fixture();await f.make().start([chars[0]],{home:chars[1]});
 f.advance(15000);await f.make().retryNavigation();
 assert.equal(f.store.get('run').phase,'return');assert.equal(f.store.get('run').navigation.attempts,2);
 assert.equal(f.opened.size,1);f.setCurrent(chars[1]);await f.make().drive();assert.equal(f.store.get('run').running,false);
});
test('Stop i inna karta nie mogą uruchomić ponowienia',async()=>{
 const f=fixture();await f.make().start(chars);f.advance(15000);const count=f.calls.length;
 await f.make('other-tab').retryNavigation();assert.equal(f.calls.length,count);
 f.make().stop();await f.make().retryNavigation();assert.equal(f.calls.length,count);
});
test('zatrzymanie podczas trwającej ponownej próby nie odtwarza kolejki',async()=>{
 const f=fixture();await f.make().start(chars);f.advance(15000);let finish;
 f.adapter.switchCharacter=()=>new Promise(resolve=>{finish=resolve;});
 const runner=f.make(), work=runner.retryNavigation();runner.stop();finish();await work;
 assert.equal(f.store.get('run').running,false);f.advance(30000);await runner.retryNavigation();assert.equal(f.store.get('run').running,false);
});
test('walka lub brak sieci odkładają próbę bez zużywania kolejnych podejść',async()=>{
 const f=fixture();await f.make().start(chars);f.advance(15000);
 f.adapter.canSwitch=()=>false;const count=f.calls.length;await f.make().retryNavigation();assert.equal(f.calls.length,count);
 f.adapter.canSwitch=()=>true;await f.make().retryNavigation();assert.equal(f.store.get('run').navigation.attempts,2);
});
test('ręczna zmiana na inną postać zatrzymuje ponawianie',async()=>{
 const f=fixture();await f.make().start(chars);f.setCurrent(chars[2]);f.advance(15000);const count=f.calls.length;
 await f.make().retryNavigation();assert.equal(f.calls.length,count);assert.equal(f.store.get('run').running,false);
});
test('zmiana konta lub dnia zatrzymuje ponowienie przed wysłaniem zapytania',async()=>{
 for(const change of ['account','day']){
  const f=fixture();await f.make().start(chars);f.advance(15000);const count=f.calls.length;
  if(change==='account'){const original=f.adapter.context;f.adapter.context=()=>({...original(),account:'other'});}else f.advance(86400000);
  await f.make().retryNavigation();assert.equal(f.calls.length,count);assert.equal(f.store.get('run').running,false);
 }
});
test('stary zapis oczekiwania na postać również jest wznawiany',async()=>{
 const f=fixture();await f.make().start(chars);const run=f.store.get('run');delete run.navigation;f.store.set('run',run);f.advance(15000);
 await f.make().retryNavigation();assert.equal(f.store.get('run').navigation.attempts,2);assert.equal(f.store.get('run').running,true);
});
test('brak obsługi zmiany postaci jest błędem kończącym kolejkę',async()=>{
 const f=fixture();f.adapter.switchCharacter=async()=>{const error=Error('Brak mechanizmu');error.retryable=false;throw error;};
 await f.make().start(chars);assert.equal(f.store.get('run').running,false);f.advance(15000);await f.make().retryNavigation();assert.equal(f.store.get('run').running,false);
});
test('pobieranie postaci ponawia błąd sieci i pustą odpowiedź, potem zwraca poprawną listę',async()=>{
 let calls=0;const delays=[],attempts=[];
 const list=await fetchCharacters({request:async()=>{calls++;if(calls===1)throw Error('Network');return calls===2?[]:chars;},
  wait:async ms=>delays.push(ms),onAttempt:n=>attempts.push(n)});
 assert.equal(list.length,3);assert.equal(calls,3);assert.deepEqual(delays,[2000,5000]);assert.deepEqual(attempts,[1,2,3]);
});
test('trzy nieudane pobrania nie modyfikują poprzedniej listy',async()=>{
 const cached=structuredClone(chars);let calls=0;
 await assert.rejects(fetchCharacters({request:async()=>{calls++;return [];},cached,wait:async()=>{}}),/pustą listę/);
 assert.equal(calls,3);assert.deepEqual(cached,chars);
});
test('chwilowo skrócona lista jest potwierdzana kolejnym pobraniem',async()=>{
 let calls=0;
 const result=await fetchCharacters({request:async()=>++calls===1?[chars[0]]:chars,cached:chars,wait:async()=>{}});
 assert.equal(calls,2);assert.equal(result.length,3);
});
test('poprawna stale krótsza lista może zostać przyjęta po trzech próbach',async()=>{
 let calls=0;
 const result=await fetchCharacters({request:async()=>{calls++;return [chars[0]];},cached:chars,wait:async()=>{}});
 assert.equal(calls,3);assert.equal(result.length,1);
});
test('zmiana konta nie wywołuje kolejnych zapytań listy',async()=>{
 let calls=0;
 await assert.rejects(fetchCharacters({request:async()=>{calls++;const error=Error('Zmieniono konto');error.retryable=false;throw error;},wait:async()=>{}}),/Zmieniono konto/);
 assert.equal(calls,1);
});
test('anulowanie pobierania w odstępie między próbami zapobiega następnemu żądaniu',async()=>{
 const controller=new AbortController();let calls=0;
 await assert.rejects(fetchCharacters({signal:controller.signal,request:async()=>{calls++;return [];},wait:async()=>controller.abort()}),/Anulowano/);
 assert.equal(calls,1);
});
test('odpowiedź otrzymana po anulowaniu nie jest zwracana jako poprawna lista',async()=>{
 const controller=new AbortController();let calls=0;
 await assert.rejects(fetchCharacters({signal:controller.signal,request:async()=>{calls++;controller.abort();return chars;},wait:async()=>{}}),/Anulowano/);
 assert.equal(calls,1);
});
test('czyta natywne postacie tylko dla bieżącego konta, ze wszystkich światów',()=>{
 const storage={getItem:key=>{assert.equal(key,'Margonem');return JSON.stringify({charlist:{123:chars,999:[{...chars[0],nick:'Obce konto'}]}});}};
 const result=gameCharacters(storage,'123');assert.equal(result.length,3);assert.equal(result.some(char=>char.world==='beta'),true);
 assert.equal(result.some(char=>char.nick==='Obce konto'),false);assert.equal(gameCharacters(storage,'456').length,0);
 assert.equal(gameCharacters(storage,'__proto__').length,0);
});
test('obsługuje natywne krotki i obiekty, pomijając pojedynczy uszkodzony wpis',()=>{
 const native=[[1,'Pierwsza','alpha',100,'w'],{character:{characterId:2,nickname:'Druga',worldName:'beta',level:25,profession:'m'}},null,{d:{ID:3,NICK:'Mala',WORLD:'beta',LVL:24,PROF:'t'}}];
 const result=gameCharacters({getItem:()=>JSON.stringify({charlist:{123:native}})},123);
 assert.equal(result.length,3);assert.equal(result.find(char=>char.id===2).lvl,25);assert.equal(result.find(char=>char.id===3).nick,'Mala');
});
test('uszkodzona lub niedostępna pamięć gry nie powoduje błędu modułu',()=>{
 assert.equal(gameCharacters({getItem:()=>'{broken'},123).length,0);
 assert.equal(gameCharacters({getItem:()=>{throw Error('Storage disabled');}},123).length,0);
 assert.equal(gameCharacters({getItem:()=>JSON.stringify({charlist:{999:chars}})},123).length,0);
});
test('HTTP 404 nie jest bez końca ponawiane na tym samym adresie',async()=>{
 let calls=0;
 await assert.rejects(fetchCharacters({request:async()=>{calls++;const error=Error('HTTP 404');error.retryable=false;throw error;},wait:async()=>{}}),/HTTP 404/);
 assert.equal(calls,1);
});
