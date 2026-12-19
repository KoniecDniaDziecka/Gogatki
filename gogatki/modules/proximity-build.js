// GOGATKI-NATIVE-WINDOWS-BEGIN
// Gogatki native windows. Uses Margonem/MargoLab DOM classes; game and theme CSS own the skin.
(() => {
 'use strict';
 const w=unsafeWindow,doc=w.document;
 if(w.GogatkiWindows?.version>=1)return;
 const surfaces=new WeakMap(),styled=new WeakMap(),decorated=new WeakSet();let serial=0;
 const legacy={
  'standalone-fullmetal':{control:'[data-min]',event:'contextmenu'},
  'standalone-loot-filter':{control:'[data-settings]',event:'click'},
  'wolacz-global-panel':{control:'[aria-label="Uchwyt do przesuwania przycisku"]',event:'contextmenu'}
 };
 const selector=Object.keys(legacy).map(id=>'#'+id).join(',');
 const cosmetic=/^(?:all|color|background(?:-.+)?|border(?:-.+)?|box-shadow|text-shadow|font(?:-.+)?|letter-spacing|accent-color|appearance|-webkit-appearance|-webkit-text-.+|scrollbar-color|color-scheme|content|fill|stroke)$/;
 const palette=/#(?:171b20|252b31|668298|12c9bd|c7d0d9|b1c0cb|38566c|6d879a|171719\w*|dce6ee|c0ced8|edf3f7|eee)(?![\da-f])/i;
 function root(host){return host?.__gogatkiSurface||host?.shadowRoot||null}
 function addClasses(node,...names){const missing=names.filter(name=>!node.classList.contains(name));if(missing.length)node.classList.add(...missing)}
 function styleText(text,host,scoped){
  const sheet=new w.CSSStyleSheet();try{sheet.replaceSync(text)}catch{return ''}
  const hostSelector='#'+w.CSS.escape(host.id),surfaceSelector=hostSelector+' > [data-gogatki-surface]';
  function rules(list){let layout='',skin='';
   for(const rule of list){
    if(rule.type===w.CSSRule.STYLE_RULE){
     if(/(?:input|\.info-icon)[^,{]*::?(?:before|after)/.test(rule.selectorText))continue;
     let selected=rule.selectorText;
     if(scoped)selected=selected.split(/,(?![^()]*\))/).map(part=>{
      part=part.trim();if(part.includes(hostSelector))return part;if(part.includes(':host'))return part.replace(/:host\(([^)]+)\)/g,hostSelector+'$1').replaceAll(':host',hostSelector);
      return surfaceSelector+' '+part;
     }).join(',');
     let geometry='',appearance='';
     for(const property of rule.style){
      const value=rule.style.getPropertyValue(property),priority=rule.style.getPropertyPriority(property);
      if(cosmetic.test(property)){
       if(/input(?:\[type[=\s"']*checkbox|:checked)/.test(rule.selectorText))continue;
       if(property!=='all')appearance+=property+':'+value+';';
      }else geometry+=property+':'+value+(priority?'!important':'')+';';
     }
     if(geometry)layout+=selected+'{'+geometry+'}';
     if(appearance){if(/\.launcher|\.gear|#gear|\.q-control|\.strategy-control|\.auto-active|\.collapsed/.test(rule.selectorText))layout+=selected+'{'+appearance+'}';else skin+=selected+'{'+appearance+'}'}
    }else if(rule.type===w.CSSRule.MEDIA_RULE||rule.type===w.CSSRule.SUPPORTS_RULE){
     const nested=rules(rule.cssRules),at=rule.cssText.slice(0,rule.cssText.indexOf('{'));
     if(nested.layout)layout+=at+'{'+nested.layout+'}';if(nested.skin)skin+=at+'{'+nested.skin+'}';
    }else layout+=rule.cssText;
   }return{layout,skin};
  }
  const result=rules(sheet.cssRules);
  return '@layer gogatki-native-layout-skin {'+result.skin+'}\n'+result.layout;
 }
 function scopeStyles(surface,host){
  for(const style of surface.querySelectorAll('style')){
   if(styled.get(style)===style.textContent)continue;
   const next=styleText(style.textContent,host,true);style.textContent=next;styled.set(style,next);
  }
 }
 function isCompact(host,panel){return panel.classList.contains('collapsed')||host.dataset.compact==='true'}
 function close(host,panel,header){
  const overrides={
   'smart-autofight-standalone':{control:'.q-control',event:'click'},
   'gogatki-proximity-build':{control:'.gear',event:'click'},
   'gogatki-mapa-plus-settings':{control:'.toggle',event:'click'},
   'spell-trigger-battle-queue':{host:doc.getElementById('spell-trigger-standalone'),control:'.strategy-control',event:'contextmenu'}
  };
  const config=overrides[host.id]||legacy[host.id]||{},owner=config.host||host;
  const controlSelector=config.control||'.gear,#gear,.q-control,.strategy-control,.control,[data-settings]';
  const control=(root(owner)||owner).querySelector(controlSelector);
  if(control){
   const type=config.event||'contextmenu';
   control.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true}));
  }else if(panel.matches('[role="dialog"]')||host.id.includes('claim'))host.hidden=true;
  else host.hidden=true;
 }
 function frame(host,panel){
  let header=panel.querySelector(':scope > header,:scope > .header-label-positioner');
  if(!header&&host.id==='wolacz-global-panel'){
   header=doc.createElement('header');header.className='gogatki-legacy-header';header.innerHTML='<strong>Wołacz Kolosy</strong>';panel.append(header);
   header.addEventListener('pointerdown',event=>{if(event.button===0&&!event.target.closest('button'))panel.querySelector(legacy[host.id].control)?.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:event.pointerId,button:event.button,clientX:event.clientX,clientY:event.clientY}))});
  }
  if(!header||header.tagName==='STYLE')return;
  const compact=isCompact(host,panel);
  for(const name of ['c-window','border-window','transparent','ml-window'])panel.classList.toggle(name,!compact);
  addClasses(panel,'gogatki-native-window');panel.dataset.opacityLvl='3';
  header.classList.toggle('header-label-positioner',!compact);addClasses(header,'gogatki-native-header');
  if(!decorated.has(panel)){
   decorated.add(panel);
   const title=header.querySelector('strong,b,h2,.title,.name,[id*="title"],[data-name]');
   if(title){
    const label=doc.createElement('div');label.className='header-label gogatki-native-title';
    const left=doc.createElement('div'),right=doc.createElement('div');left.className='left-decor';right.className='right-decor';
    title.before(label);label.append(left,right,title);addClasses(title,'text');title.setAttribute('name',title.textContent.trim());
   }
   const content=panel.querySelector(':scope > main,:scope > .content');
   if(content)addClasses(content,'content','inner-content');
   let button=header.querySelector('.close,[data-close],[aria-label="Zamknij"]');
   if(!button){
    button=doc.createElement('button');button.type='button';button.setAttribute('aria-label','Zamknij okno dodatku');
    button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();close(host,panel,header)});
   }
   addClasses(button,'close-button');button.innerHTML='<div class="ie-icon ie-icon-close"></div>';
   for(const type of ['pointerdown','mousedown'])button.addEventListener(type,event=>event.stopPropagation());
   const corner=doc.createElement('div');corner.className='close-button-corner-decor gogatki-native-close';header.append(corner);corner.append(button);
   for(const name of ['border-image','c-window__bottom-bar']){const decoration=doc.createElement('div');decoration.className=name;decoration.setAttribute('aria-hidden','true');if(name==='c-window__bottom-bar')decoration.innerHTML='<div class="interface-element-bottom-bar-background-stretch"></div>';panel.append(decoration)}
  }
  for(const node of panel.querySelectorAll('button,[role="button"],input,textarea,select')){
   if(node.matches('input[type="checkbox"]')){
    const parent=node.closest('label,.checkbox-custom');if(parent)addClasses(parent,'checkbox-custom','c-checkbox');
   }else if(node.matches('input:not([type="button"]),textarea,select'))addClasses(node,'default');
   else if(!header.contains(node)&&!node.classList.contains('item-slot'))addClasses(node,'bck','button','small',...(node.matches('.red,.danger')?[]:['green']));
  }
  if(!compact)for(const node of [panel,header,...panel.querySelectorAll('button,input,textarea,select')]){
   for(const property of [...node.style])if(cosmetic.test(property)&&(palette.test(node.style.getPropertyValue(property))||[panel,header].includes(node)&&/^(?:background.*|border.*|box-shadow|color|font.*)$/.test(property)))node.style.removeProperty(property);
  }
 }
 function normalize(surface,host){
  scopeStyles(surface,host);
  const panel=surface.querySelector(':scope > .panel,:scope > section,:scope > [role="dialog"],:scope > .box');
  if(panel)frame(host,panel);
 }
 function createSurface(host){
  if(surfaces.has(host))return surfaces.get(host);
  if(!host.id)host.id='gogatki-native-host-'+(++serial);
  const surface=doc.createElement('div');surface.dataset.gogatkiSurface='';surface.host=host;
  surface.getElementById=id=>surface.querySelector('#'+w.CSS.escape(id));host.__gogatkiSurface=surface;
  const html=Object.getOwnPropertyDescriptor(w.Element.prototype,'innerHTML');
  Object.defineProperty(surface,'innerHTML',{get(){return html.get.call(this)},set(value){
   const template=doc.createElement('template');template.innerHTML=value;
   for(const style of template.content.querySelectorAll('style')){style.textContent=styleText(style.textContent,host,true);styled.set(style,style.textContent)}
   html.set.call(this,template.innerHTML);
   for(const style of this.querySelectorAll('style'))styled.set(style,style.textContent);
   normalize(this,host);
  }});
  host.append(surface);surfaces.set(host,surface);
  let pending=false;
  const observer=new w.MutationObserver(()=>{if(!pending){pending=true;w.queueMicrotask(()=>{pending=false;normalize(surface,host)})}});
  observer.observe(surface,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  return surface;
 }
 function legacyStyles(){
  for(const style of doc.querySelectorAll('style')){
   const text=style.textContent;if(styled.get(style)===text||text.includes('html[data-cyberpunk')||text.length>90000)continue;
   if(Object.keys(legacy).some(id=>text.includes('#'+id))){const next=styleText(text,{id:'gogatki-native-legacy'},false);style.textContent=next;styled.set(style,next)}
  }
 }
 function scanLegacy(){legacyStyles();for(const panel of doc.querySelectorAll(selector))frame(panel,panel)}
 const fallback=doc.createElement('style');fallback.dataset.gogatkiNativeBase='';fallback.textContent=`
 @layer gogatki-native-fallback {
  .gogatki-native-window{font:12px/1.35 Arial,sans-serif;color:#d4d4d4;background:#171717;border:1px solid #888;border-radius:4px}
  .gogatki-native-window .header-label .text{font-size:11px;color:#e5dfc2}
  .gogatki-native-window input[type=checkbox]{appearance:auto;accent-color:#6e9b2b}
  .gogatki-native-window .bck.button{color:#e5dfc2;background:#263514;border:1px solid #82925b;border-radius:4px}
 }
 [data-gogatki-surface]{display:contents}
 .gogatki-native-window{box-sizing:border-box;isolation:isolate}
 #wolacz-global-panel:not([data-compact="true"]){padding-top:26px}
 #wolacz-global-panel > .gogatki-legacy-header{position:absolute;inset:0 0 auto;height:26px}
 #wolacz-global-panel[data-compact="true"] > .gogatki-legacy-header{display:none!important}
 [data-gogatki-surface] > .gogatki-native-window{position:relative}
 .gogatki-native-header{position:relative;z-index:2;box-sizing:border-box;min-height:26px;flex-shrink:0}
 .gogatki-native-window > .content{position:relative;z-index:1}
 .gogatki-native-header > .header-label{pointer-events:none;position:absolute;inset:0 28px;display:flex;align-items:center;justify-content:center;overflow:hidden}
 .gogatki-native-header > .header-label .text{position:static;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;margin:0;padding:0;pointer-events:none}
 .gogatki-native-header > .header-label :is([role="button"],[tabindex],a){pointer-events:auto}
 .gogatki-native-header > button{position:relative;z-index:2;flex-shrink:0}
 .gogatki-native-header .gogatki-native-close{position:absolute;right:3px;top:3px;z-index:3;display:flex;align-items:center;justify-content:center;width:22px;height:22px}
 .gogatki-native-close > .close-button{display:grid;place-items:center;flex:none;width:22px;height:22px;padding:0;min-height:0;cursor:pointer}
 .gogatki-native-window > .border-image,.gogatki-native-window > .c-window__bottom-bar{pointer-events:none;z-index:-1}
 .gogatki-native-window.collapsed .gogatki-native-title,[data-compact="true"] .gogatki-native-title{display:contents!important}
 .gogatki-native-window.collapsed .gogatki-native-title > :is(.left-decor,.right-decor),[data-compact="true"] .gogatki-native-title > :is(.left-decor,.right-decor),
 .gogatki-native-window.collapsed .gogatki-native-close,.gogatki-native-window.collapsed > .border-image,.gogatki-native-window.collapsed > .c-window__bottom-bar,
 [data-compact="true"] .gogatki-native-close,[data-compact="true"] > .border-image,[data-compact="true"] > .c-window__bottom-bar{display:none!important}
 .gogatki-native-window [hidden]{display:none!important}
 `;
 function install(){(doc.head||doc.documentElement).append(fallback);scanLegacy();let pending=false;const observer=new w.MutationObserver(records=>{
  if(pending||!records.some(r=>r.type==='attributes'||r.target.nodeName==='STYLE'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.tagName==='STYLE'||n.matches?.(selector)||n.querySelector?.(selector)))))return;
  pending=true;w.queueMicrotask(()=>{pending=false;scanLegacy()});
 });observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-compact']});w.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 w.GogatkiWindows=Object.freeze({version:1,createSurface,root,hasFocus:host=>!!host&&(doc.activeElement===host||host.contains(doc.activeElement))});
 if(doc.documentElement)install();else doc.addEventListener('DOMContentLoaded',install,{once:true});
})();

// GOGATKI-NATIVE-WINDOWS-END

// Zestaw pod przeciwnika 1.0.10 — integracja z Gogatkami.
(() => {
'use strict';
const PROFESSIONS = {w:'Wojownik',p:'Paladyn',b:'Tancerz ostrzy',m:'Mag',t:'Tropiciel',h:'Łowca'};
const BOSS_LOCATIONS = [{"kind": "tytan", "name": "Dziewicza Orlica", "level": 51, "map": "Migotliwa Pieczara", "vestibule": "Mroczna Pieczara p.0", "source": "https://margohelp.pl/mob/29", "mapId": 1800, "mapSource": "https://www.margoworld.pl/world/view/1800/migotliwa-pieczara", "vestibuleId": 189, "vestibuleSource": "https://www.margoworld.pl/world/view/189/mroczna-pieczara-p0"}, {"kind": "tytan", "name": "Zabójczy Królik", "level": 70, "map": "Grota Caerbannoga - leże bestii", "vestibule": "Grota Caerbannoga", "source": "https://margohelp.pl/mob/38", "mapId": 1745, "mapSource": "https://www.margoworld.pl/world/view/1745/grota-caerbannoga-leze-bestii", "vestibuleId": 1746, "vestibuleSource": "https://www.margoworld.pl/world/view/1746/grota-caerbannoga"}, {"kind": "tytan", "name": "Renegat Baulus", "level": 101, "map": "Bandyckie Chowisko - skarbiec", "vestibule": "Bandyckie Chowisko", "source": "https://margohelp.pl/mob/39", "mapId": 6950, "mapSource": "https://www.margoworld.pl/world/view/6950/bandyckie-chowisko-skarbiec", "vestibuleId": 6949, "vestibuleSource": "https://www.margoworld.pl/world/view/6949/bandyckie-chowisko"}, {"kind": "tytan", "name": "Piekielny Arcymag", "level": 131, "map": "Wulkan Politraki - Piekielne Czeluście", "vestibule": "Wulkan Politraki - przedsionek", "source": "https://margohelp.pl/mob/40", "mapId": 7061, "mapSource": "https://www.margoworld.pl/world/view/7061/wulkan-politraki-piekielne-czeluscie", "vestibuleId": 7060, "vestibuleSource": "https://www.margoworld.pl/world/view/7060/wulkan-politraki-przedsionek"}, {"kind": "tytan", "name": "Versus Zoons", "level": 154, "map": "Lokum Złych Goblinów - pracownia", "vestibule": "Lokum Złych Goblinów p.4", "source": "https://margohelp.pl/mob/41", "mapId": 7478, "mapSource": "https://www.margoworld.pl/world/view/7478/lokum-zlych-goblinow-pracownia", "vestibuleId": 7477, "vestibuleSource": "https://www.margoworld.pl/world/view/7477/lokum-zlych-goblinow-p4"}, {"kind": "tytan", "name": "Łowczyni Wspomnień", "level": 177, "map": "Źródło Wspomnień", "vestibule": "Jaskinia Ulotnych Wspomnień", "source": "https://margohelp.pl/mob/42", "mapId": 6058, "mapSource": "https://www.margoworld.pl/world/view/6058/zrodlo-wspomnien", "vestibuleId": 6477, "vestibuleSource": "https://www.margoworld.pl/world/view/6477/jaskinia-ulotnych-wspomnien"}, {"kind": "tytan", "name": "Przyzywacz Demonów", "level": 204, "map": "Komnata Krwawych Obrzędów", "vestibule": "Korytarz Ostatnich Nadziei", "source": "https://margohelp.pl/mob/43", "mapId": 5947, "mapSource": "https://www.margoworld.pl/world/view/5947/komnata-krwawych-obrzedow", "vestibuleId": 5946, "vestibuleSource": "https://www.margoworld.pl/world/view/5946/korytarz-ostatnich-nadziei"}, {"kind": "tytan", "name": "Maddok Magua", "level": 231, "map": "Nora Jaszczurzych Koszmarów - źródło", "vestibule": "Nora Jaszczurzych Koszmarów p.1 - sala 2", "source": "https://margohelp.pl/mob/44", "mapId": 7849, "mapSource": "https://www.margoworld.pl/world/view/7849/nora-jaszczurzych-koszmarow-zrodlo", "vestibuleId": 7848, "vestibuleSource": "https://www.margoworld.pl/world/view/7848/nora-jaszczurzych-koszmarow-p1-sala-2"}, {"kind": "tytan", "name": "Tezcatlipoca", "level": 258, "map": "Teotihuacan", "vestibule": "Teotihuacan - przedsionek", "source": "https://margohelp.pl/mob/45", "mapId": 5710, "mapSource": "https://www.margoworld.pl/world/view/5710/teotihuacan", "vestibuleId": 5709, "vestibuleSource": "https://www.margoworld.pl/world/view/5709/teotihuacan-przedsionek"}, {"kind": "tytan", "name": "Barbatos Smoczy Strażnik", "level": 285, "map": "Sala Zrujnowanej Świątyni", "vestibule": "Sekretne Przejście Kapłanów", "source": "https://margohelp.pl/mob/276", "mapId": 3313, "mapSource": "https://www.margoworld.pl/world/view/3313/sala-zrujnowanej-swiatyni", "vestibuleId": 3312, "vestibuleSource": "https://www.margoworld.pl/world/view/3312/sekretne-przejscie-kaplanow"}, {"kind": "tytan", "name": "Tanroth", "level": 300, "map": "Sala Tronowa", "vestibule": "Przejście Władców Mrozu", "source": "https://margohelp.pl/mob/46", "mapId": 2758, "mapSource": "https://www.margoworld.pl/world/view/2758/sala-tronowa", "vestibuleId": 2355, "vestibuleSource": "https://www.margoworld.pl/world/view/2355/przejscie-wladcow-mrozu"}, {"kind": "kolos", "name": "Mamlambo", "level": 36, "map": "Świątynia Mzintlavy", "vestibule": "Pradawne Wzgórze Przodków", "source": "https://margoworld.pl/npc/view/322898/swiatynia-mzintlavy-0lvl", "mapId": 3370, "mapSource": "https://www.margoworld.pl/world/view/3370/swiatynia-mzintlavy", "vestibuleId": 3361, "vestibuleSource": "https://www.margoworld.pl/world/view/3361/pradawne-wzgorze-przodkow"}, {"kind": "kolos", "name": "Regulus Mętnooki", "level": 63, "map": "Pieczara Szaleńców - sala Regulusa Mętnookiego", "vestibule": "Pieczara Szaleńców - przedsionek", "source": "https://margohelp.pl/mob/32", "mapId": 3884, "mapSource": "https://www.margoworld.pl/world/view/3884/pieczara-szalencow-sala-regulusa-metnookiego", "vestibuleId": 3883, "vestibuleSource": "https://www.margoworld.pl/world/view/3883/pieczara-szalencow-przedsionek"}, {"kind": "kolos", "name": "Amaimon Soploręki", "level": 83, "map": "Zmarzlina Amaimona Soplorękiego - sala", "vestibule": "Zmarzlina Amaimona Soplorękiego - przedsionek", "source": "https://margohelp.pl/mob/34", "mapId": 4047, "mapSource": "https://www.margoworld.pl/world/view/4047/zmarzlina-amaimona-soplorekiego-sala", "vestibuleId": 4046, "vestibuleSource": "https://www.margoworld.pl/world/view/4046/zmarzlina-amaimona-soplorekiego-przedsionek"}, {"kind": "kolos", "name": "Umibozu", "level": 114, "map": "Głębia Przeklętych Fal - sala", "vestibule": "Głębia Przeklętych Fal - przedsionek", "source": "https://margohelp.pl/mob/33", "mapId": 7354, "mapSource": "https://www.margoworld.pl/world/view/7354/glebia-przekletych-fal-sala", "vestibuleId": 7353, "vestibuleSource": "https://www.margoworld.pl/world/view/7353/glebia-przekletych-fal-przedsionek"}, {"kind": "kolos", "name": "Vashkar", "level": 144, "map": "Przepaść Zadumy - sala", "vestibule": "Przepaść Zadumy - przedsionek", "source": "https://margohelp.pl/mob/36", "mapId": 4162, "mapSource": "https://www.margoworld.pl/world/view/4162/przepasc-zadumy-sala", "vestibuleId": 4161, "vestibuleSource": "https://www.margoworld.pl/world/view/4161/przepasc-zadumy-przedsionek"}, {"kind": "kolos", "name": "Hydrokora Chimeryczna", "level": 167, "map": "Czeluść Chimerycznej Natury - sala", "vestibule": "Czeluść Chimerycznej Natury - przedsionek", "source": "https://margohelp.pl/mob/35", "mapId": 4067, "mapSource": "https://www.margoworld.pl/world/view/4067/czelusc-chimerycznej-natury-sala", "vestibuleId": 4066, "vestibuleSource": "https://www.margoworld.pl/world/view/4066/czelusc-chimerycznej-natury-przedsionek"}, {"kind": "kolos", "name": "Lulukav", "level": 190, "map": "Grobowiec Przeklętego Krakania - sala", "vestibule": "Grobowiec Przeklętego Krakania - przedsionek", "source": "https://margohelp.pl/mob/37", "mapId": 4197, "mapSource": "https://www.margoworld.pl/world/view/4197/grobowiec-przekletego-krakania-sala", "vestibuleId": 4196, "vestibuleSource": "https://www.margoworld.pl/world/view/4196/grobowiec-przekletego-krakania-przedsionek"}, {"kind": "kolos", "name": "Arachin Podstępny", "level": 213, "map": "Grota Przebiegłego Tkacza - sala", "vestibule": "Grota Przebiegłego Tkacza - przedsionek", "source": "https://margohelp.pl/mob/125", "mapId": 4207, "mapSource": "https://www.margoworld.pl/world/view/4207/grota-przebieglego-tkacza-sala", "vestibuleId": 4206, "vestibuleSource": "https://www.margoworld.pl/world/view/4206/grota-przebieglego-tkacza-przedsionek"}, {"kind": "kolos", "name": "Reuzen", "level": 244, "map": "Grota Martwodrzewów - sala", "vestibule": "Grota Martwodrzewów - przedsionek", "source": "https://margohelp.pl/mob/132", "mapId": 4267, "mapSource": "https://www.margoworld.pl/world/view/4267/grota-martwodrzewow-sala", "vestibuleId": 4266, "vestibuleSource": "https://www.margoworld.pl/world/view/4266/grota-martwodrzewow-przedsionek"}, {"kind": "kolos", "name": "Wernoradzki Drakolisz", "level": 279, "map": "Katakumby Antycznego Gniewu - sala", "vestibule": "Katakumby Antycznego Gniewu - przedsionek", "source": "https://margohelp.pl/mob/134", "mapId": 4269, "mapSource": "https://www.margoworld.pl/world/view/4269/katakumby-antycznego-gniewu-sala", "vestibuleId": 4268, "vestibuleSource": "https://www.margoworld.pl/world/view/4268/katakumby-antycznego-gniewu-przedsionek"}];
const bossMapIds=new Set(BOSS_LOCATIONS.flatMap(b=>[b.mapId,b.vestibuleId]));
function blockedBossMap(mapId){
  return mapId!=null && /^\d+$/.test(String(mapId)) && bossMapIds.has(Number(mapId));
}

function environment(w,capture){
  const current=w.Engine?.map?.d || {};
  const town=capture.town;
  const mismatched=town?.id!=null && current.id!=null && String(town.id)!==String(current.id);
  const map=mismatched ? {} : {...current,...town};
  const party=capture.partyKnown ? capture.party : w.Engine?.party;
  return {id:map.id??null,pvp:map.pvp==null?null:Number(map.pvp),name:map.name || '',inGroup:!!party};
}
function pauseReason(config,env){
  if(env.pvp!==2)return 'Zmiana wstrzymana — mapa nie jest aktualnie czerwona.';
  if(config.skipInGroup && env.inGroup)return 'Zmiana wstrzymana — jesteś w grupie.';
  if(config.skipBossMaps && env.id==null)return 'Zmiana wstrzymana — oczekiwanie na ID mapy.';
  if(config.skipBossMaps && blockedBossMap(env.id))return 'Zmiana wstrzymana — mapa bossa lub jego przedsionek.';
  return '';
}
function protectedPlayer(p, hero) {
  const clanId = c => typeof c === 'object' ? c?.id : c;
  const own = clanId(hero.clan), other = clanId(p.clan);
  return [2,4,5,7].includes(Number(p.relation)) || !!(own && other && String(own) === String(other));
}
function nearby(players, hero, radius, strangersAreEnemies = true) {
  if (![hero.x,hero.y].every(v => v != null && Number.isFinite(Number(v)))) return [];
  return players.filter(p => p && String(p.id) !== String(hero.id) && !protectedPlayer(p,hero) &&
    ([3,6,8].includes(Number(p.relation)) || (strangersAreEnemies && Number(p.relation) === 1)) && PROFESSIONS[p.prof] &&
    [p.x,p.y].every(v => v != null && Number.isFinite(Number(v))))
    .map(p => ({...p,distance:Math.max(Math.abs(Number(p.x)-Number(hero.x)),Math.abs(Number(p.y)-Number(hero.y)))}))
    .filter(p => p.distance <= (typeof radius === 'function' ? radius(p,hero) : radius)).sort((a,b) => a.distance-b.distance || String(a.id).localeCompare(String(b.id)));
}
// Fixed symmetric grid range: 5 on an axis, 4 when both axes differ.
function directionalRange(player, hero) {
  return Number(player.x)!==Number(hero.x) && Number(player.y)!==Number(hero.y) ? 4 : 5;
}
function createApproachScanner() {
  return (players, hero, strangersAreEnemies) => nearby(players,hero,directionalRange,strangersAreEnemies);
}
function nearest(players, hero, radius, strangersAreEnemies = true) {
  return nearby(players,hero,radius,strangersAreEnemies)[0] || null;
}
function selectBuild(targets, builds) {
  if (!targets.length) return '';
  return String((targets.length >= 2 && builds.multiple !== undefined && builds.multiple !== '' ? builds.multiple : builds[targets[0].prof]) ?? '');
}

GogatkiRuntime.register({id:'proximity-build',name:'Zestaw pod przeciwnika',description:'NI: dobór zestawu do profesji przeciwnika lub grupy w pobliżu.',
  // Pure functions retained for integration tests; ignored by the Gogatki launcher.
  testing:{directionalRange,createApproachScanner,nearest,nearby,selectBuild,protectedPlayer,environment,pauseReason,blockedBossMap,BOSS_LOCATIONS},
  start: function start() {
    const w = unsafeWindow;
    if(w.top !== w.self)return;
    if(!w.Engine){
      if(typeof w.message==='function')w.message('Zestaw pod przeciwnika działa tylko na NI.');
      return;
    }
// Observe packets without changing game processing.
function installGogatkiBuildCapture(w) {
  if(w.__gogatkiBuildCapture?.apiVersion===2){w.__gogatkiBuildCapture.refresh();return w.__gogatkiBuildCapture;}
  w.__gogatkiBuildCapture?.cleanup?.();
  const state={apiVersion:2,profile:null,builds:{},current:null,version:0,inBattle:false,town:null,party:null,partyKnown:false};
  const restores=[];
  let stopped=false,owner=null,wrapped=null,engine=null,signature='',liveList=false,bridgeVersion=-1,staged=null;
  function profile(id=w.Engine?.hero?.d?.id){
    return /^[1-9]\d*$/.test(String(id??''))?String(w.location.hostname).toLowerCase()+':'+id:null;
  }
  const cacheKey=()=>state.profile&&'gogatki:proximity:build-list:v1:'+state.profile;
  function entries(list){
    return Array.isArray(list)?list.filter(b=>b&&b.id!=null&&Number.isInteger(Number(b.id))&&Number(b.id)>=0):[];
  }
  function metadata(){return Object.values(state.builds).map(b=>({id:Number(b.id),name:String(b.name??'')})).sort((a,b)=>a.id-b.id);}
  function storeList(){
    const key=cacheKey(),value=metadata(),next=JSON.stringify(value);
    if(!key||next===signature)return;
    signature=next;
    try{GM_setValue(key,{list:value});}catch(error){console.warn('[Gogatki: zestawy] Zapis listy:',error);}
  }
  function restoreList(){
    const key=cacheKey();if(!key||liveList)return;
    let saved;try{saved=GM_getValue(key,null);}catch{return;}
    if(!Array.isArray(saved?.list))return;
    const next={};for(const b of entries(saved.list))next[b.id]={id:Number(b.id),name:String(b.name??'')};
    if(JSON.stringify(next)!==JSON.stringify(state.builds)){state.builds=next;state.version++;}
    signature=JSON.stringify(metadata());
    // A cached name list is useful in the UI; an old active build is never trusted.
  }
  function sync(next=profile()){
    if(state.profile===next&&engine===w.Engine)return;
    const previous=state.profile;
    state.profile=next;engine=w.Engine;state.builds={};state.current=null;state.inBattle=false;
    state.town=null;state.party=null;state.partyKnown=false;state.version++;
    signature='';liveList=false;bridgeVersion=-1;
    if(previous!==null||staged?.engine!==engine)staged=null;
    restoreList();
  }
  function applyBuilds(data){
    if(!data||typeof data!=='object')return;
    const before=JSON.stringify(state.builds),current=state.current;
    if(data.action==='INIT')state.builds={};
    if(Array.isArray(data.list)){
      for(const b of entries(data.list))state.builds[b.id]={id:Number(b.id),name:String(b.name??state.builds[b.id]?.name??'')};
      liveList=true;
    }
    if(data.currentId!=null)state.current=data.currentId;
    if(before!==JSON.stringify(state.builds)||String(current)!==String(state.current))state.version++;
    if(Array.isArray(data.list))storeList();
  }
  state.consume=function(packet,expectedProfile){
    if(stopped||!packet||typeof packet!=='object')return;
    if(expectedProfile&&(profile()!==expectedProfile||state.profile!==expectedProfile))return;
    sync(profile(packet.h?.id??w.Engine?.hero?.d?.id));
    if(!state.profile){if(packet.builds)staged={data:JSON.parse(JSON.stringify(packet.builds)),engine:w.Engine};return;}
    if(packet.town&&typeof packet.town==='object'){
      const changed=packet.town.file||(packet.town.id!=null&&state.town?.id!=null&&String(packet.town.id)!==String(state.town.id));
      state.town=changed?{...packet.town}:{...state.town,...packet.town};
    }
    if(Object.prototype.hasOwnProperty.call(packet,'party')){
      state.partyKnown=true;
      state.party=packet.party&&typeof packet.party==='object'&&Object.keys(packet.party).length?packet.party:null;
    }
    applyBuilds(packet.builds);
    if(packet.f?.init!=null)state.inBattle=true;
    if(packet.f?.endBattle||packet.town?.file)state.inBattle=false;
  };
  function hook(force=false){
    const next=w.Engine?.communication;if(typeof next?.parseJSON!=='function')return;
    // Other addons may wrap our parser; leave that chain intact during polling.
    if(next===owner&&(!force||next.parseJSON===wrapped))return;
    if(owner&&owner!==next){staged=null;state.current=null;state.version++;}
    owner=next;const observedEngine=w.Engine,original=next.parseJSON;
    wrapped=function(...args){
      let snapshot;
      try{const p=args[0];snapshot=p&&typeof p==='object'?JSON.parse(JSON.stringify({builds:p.builds,h:p.h?.id!=null?{id:p.h.id}:undefined,town:p.town,party:p.party,f:p.f?{init:p.f.init,endBattle:p.f.endBattle}:undefined})):null;
        if(p&&!Object.hasOwn(p,'party')&&snapshot)delete snapshot.party;
      }catch(error){console.warn('[Gogatki: zestawy] Kopia danych:',error);}
      const result=original.apply(this,args);
      try{if(w.Engine===observedEngine&&w.Engine?.communication===next)state.consume(snapshot);}catch(error){console.warn('[Gogatki: zestawy] Dane zestawów:',error);}
      return result;
    };
    const installed=wrapped;next.parseJSON=installed;
    restores.push(()=>{if(next.parseJSON===installed)next.parseJSON=original;});
  }
  state.refresh=function(reloadCache=false){
    if(stopped)return;
    sync();hook(reloadCache);
    if(!state.profile)return;
    if(staged&&staged.engine===engine){const data=staged.data;staged=null;applyBuilds(data);}
    const early=w.__gogatkiEarlyBuilds?.peek?.();
    if(early&&early.profile===state.profile&&early.engine===engine&&early.communication===w.Engine?.communication&&early.version!==bridgeVersion){
      bridgeVersion=early.version;
      if(early.received)applyBuilds({action:early.complete?'INIT':'UPDATE_DATA',list:Object.values(early.builds),currentId:early.current});
    }
    if(reloadCache)restoreList();
    // This is the same native current-build indicator used by Maddonz.
    if(state.current==null&&w.Engine?.allInit!==false&&!w.Engine?.lock?.check?.('logoff')){
      const text=w.document.querySelector('.builds-interface .build-index')?.textContent?.trim();
      if(text&&/^\d+$/.test(text)&&state.builds[text]&&String(state.current)!==text){state.current=Number(text);state.version++;}
    }
  };
  const timer=w.setInterval(()=>{try{state.refresh();}catch(error){console.warn('[Gogatki: zestawy] Odświeżanie:',error);}},100);
  state.cleanup=()=>{if(stopped)return;stopped=true;w.clearInterval(timer);for(const restore of restores.reverse())restore();if(w.__gogatkiBuildCapture===state)delete w.__gogatkiBuildCapture;};
  w.addEventListener('pagehide',state.cleanup,{once:true});
  w.__gogatkiBuildCapture=state;state.refresh();
  return state;
}

installGogatkiBuildCapture(w);
    if (w.__gogatkiProximity) return;
    const hero = () => w.Engine?.hero?.d || {};
    // Engine.hero can exist before the character's ID arrives during startup.
    // Never read/write an "unknown" profile or change the destination after load.
    const characterId=String(hero().id ?? '');
    if(!/^[1-9]\d*$/.test(characterId)){
      if(!w.__gogatkiProximityWait){
        w.__gogatkiProximityWait=w.setTimeout(()=>{delete w.__gogatkiProximityWait;start();},100);
      }
      return;
    }
    const world=String(w.location?.hostname || 'margonem').toLowerCase();
    const profile=world+':'+characterId;
    const storageKey='gogatki:proximity:v2:'+profile;
    const legacyKey='gogatki:proximity:v1:'+characterId;
    let saved=GM_getValue(storageKey,null);
    if(saved===null){
      const legacy=GM_getValue(legacyKey,null);
      if(legacy && typeof legacy==='object' && !Array.isArray(legacy)){
        saved=JSON.parse(JSON.stringify(legacy));
        GM_setValue(storageKey,saved);
      }
    }
    if(!saved || typeof saved!=='object' || Array.isArray(saved))saved={};
    const config={enabled:false,strangersAreEnemies:false,skipInGroup:false,skipBossMaps:false,builds:{},...saved};
    config.builds={...(saved.builds || {})};
    delete config.radius; // Retired manual range; ignore legacy profiles.
    const save=()=>GM_setValue(storageKey,JSON.parse(JSON.stringify(config)));
    const capture=installGogatkiBuildCapture(w);
    const host=document.createElement('div'); host.id='gogatki-proximity-build';
    const root=unsafeWindow.GogatkiWindows.createSurface(host);
    root.innerHTML=`<style>
    :host{all:initial;position:fixed;right:18px;top:135px;z-index:2147483646;font:12px/1.45 Arial;color:#c7d0d9}*{box-sizing:border-box;font-family:Arial}button,input,select{font:inherit;color:inherit}button,select{cursor:pointer}button,select,input{background:#252b31;border:1px solid #668298;border-radius:3px;padding:5px}button:hover{border-color:#12c9bd}.gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;color:#74838d;background:#252b31}.gear.active{color:#12c9bd}svg{display:block;pointer-events:none}button{background:#38566c;border-color:#6d879a}.collapsed{width:var(--tile,28px);height:var(--tile,28px);overflow:hidden}.collapsed header{padding:0;height:100%}.collapsed strong,.collapsed .body,.collapsed .status{display:none}.collapsed .gear{width:100%;height:100%}header{min-height:28px;height:auto}strong{flex:1;min-width:0}section{margin-top:0;max-height:calc(100vh - 30px);overflow:auto;width:242px;max-width:calc(100vw - 30px);background:#171b20;border:1px solid #668298;border-radius:4px;box-shadow:0 6px 22px #0009}header{padding:7px 9px;background:#252b31;display:flex;justify-content:space-between;align-items:center;cursor:move;touch-action:none}strong,th{color:#12c9bd}header button{flex-shrink:0;border:0;padding:0 5px}.body{padding:10px}label{display:flex;align-items:center;justify-content:space-between;gap:7px;margin-bottom:9px}input[type=checkbox]{appearance:none;display:grid;place-content:center;width:14px;min-width:14px;height:14px;flex:none;margin:0;padding:0;border:1px solid #668298;border-radius:3px;background:#252b31;cursor:pointer}input[type=checkbox]::before,input[type=checkbox]::after{content:none}input[type=checkbox]:checked::after{content:'✓';font:12px/12px Arial;color:#12c9bd}table{width:100%;border-collapse:collapse;table-layout:fixed;font:inherit;color:inherit}th:first-child,td:first-child{width:44%}th,td{text-align:left;padding:5px 2px}select{max-width:205px;width:100%;min-width:0}label select{width:100px;flex-shrink:0}tr:last-child td{border-top:1px solid #66829855}p{margin:9px 0;color:#b1c0cb}.status{border-top:1px solid #66829855;padding:9px;overflow-wrap:anywhere}[hidden]{display:none!important}:focus-visible{outline:2px solid #12c9bd}
    </style><section class="panel"><header><strong>Zestaw pod przeciwnika</strong><button class="gear" type="button" aria-label="Ustawienia zestawu pod przeciwnika" title="LPM: rozwiń lub zwiń do docku · PPM: włącz/wyłącz"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3 21 7v6c0 4-9 8-9 8s-9-4-9-8V7z"/><path d="m8 12 3 3 5-6"/></svg></button></header><div class="body"><label>Nieznajomi są wrogami <input type="checkbox" id="strangers"></label><label>Zmieniaj w grupie <input type="checkbox" id="skip-group"></label><label>Zmieniaj na mapach tytanowych <input type="checkbox" id="skip-boss"></label><table><thead><tr><th>Przeciwnik / sytuacja</th><th>Twój zestaw</th></tr></thead><tbody></tbody></table><button id="refresh">Odśwież listę zestawów</button><p>Automatycznie zmienia zestaw pod pobliskiego przeciwnika lub grupę na czerwonych mapach.</p></div><div class="status" role="status"></div></section>`;
    document.body.appendChild(host);
    const status=root.querySelector('.status'), panel=root.querySelector('section'), tile=root.querySelector('.gear');
    const say=text=>{status.textContent=text;};
    const windowStateKey='gogatki:proximity:window-open:v1:'+profile;
    function setOpen(value,persist=true){
      panel.classList.toggle('collapsed',!value);
      root.querySelector('.body').hidden=!value;
      tile.setAttribute('aria-expanded',String(value));
      tile.setAttribute('aria-label',value?'Zwiń zestaw pod przeciwnika do docku':'Rozwiń zestaw pod przeciwnika');
      host.dataset.compact=String(!value);
      const launcher=unsafeWindow.GogatkiWindows.root(document.querySelector('#gogatek-panel'))?.querySelector('.launcher');
      panel.style.setProperty('--tile',(launcher?.getBoundingClientRect().height || 28)+'px');
      if(persist)GM_setValue(windowStateKey,value);
      if(value){capture.refresh();renderBuilds();}
      clampPosition();
    }
    tile.onclick=()=>setOpen(panel.classList.contains('collapsed'));
    tile.addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();toggleEnabled();});
    root.addEventListener('keydown',e=>{if(e.key==='Escape')setOpen(false);});
    function refreshEnabled(){
      const active=config.enabled===true;
      tile.classList.toggle('active',active);host.dataset.active=String(active);
    }
    function toggleEnabled(){
      config.enabled=!config.enabled;refreshEnabled();save();
      say(config.enabled?'Automatyczna zmiana włączona.':'Automatyczna zmiana wyłączona.');
    }
    host.addEventListener('gogatki:toggle-active',toggleEnabled);
    refreshEnabled();
    const strangers=root.querySelector('#strangers');strangers.checked=config.strangersAreEnemies===true;
    strangers.onchange=()=>{config.strangersAreEnemies=strangers.checked;save();};
    for(const [selector,field] of [['#skip-group','skipInGroup'],['#skip-boss','skipBossMaps']]){
      // Keep legacy skip flags: a checked permission means the block is disabled.
      const input=root.querySelector(selector);input.checked=config[field]!==true;
      input.onchange=()=>{config[field]=!input.checked;save();};
    }
    const selects={};
    for(const [prof,name] of Object.entries({...PROFESSIONS,multiple:'2 lub więcej przeciwników'})){
      const row=document.createElement('tr'),label=document.createElement('td'),cell=document.createElement('td'),select=document.createElement('select');
      label.textContent=name;select.setAttribute('aria-label','Zestaw przeciw: '+name);selects[prof]=select;
      select.onchange=()=>{config.builds[prof]=select.value;save();};cell.append(select);row.append(label,cell);root.querySelector('tbody').append(row);
    }
    function renderBuilds(){
      for(const [prof,select] of Object.entries(selects)){
        select.replaceChildren(new Option(prof==='multiple'?'Według najbliższej profesji':'Bez zmiany',''));
        for(const build of Object.values(capture.builds)) select.add(new Option(build.name || 'Zestaw '+build.id,String(build.id)));
        const selected=String(config.builds[prof]??'');
        if(selected&&!capture.builds[selected]) select.add(new Option('Niedostępny zestaw '+selected,selected));
        select.value=selected;
      }
    }
    root.querySelector('#refresh').onclick=()=>{capture.refresh(true);renderBuilds();say(Object.keys(capture.builds).length?'Lista zestawów odświeżona.':'Gra nie przesłała jeszcze listy — otwórz zestawy postaci w grze.');};
    renderBuilds();
    let version=-1,pending=null,lastAttempt=0,blockedUntil=0,inBattle=false;
    let lastMap=null;
    const scanApproach=createApproachScanner();
    function tick(){
      try{
        if(String(hero().id ?? '')!==characterId){
          // An in-page character change must not keep the previous profile alive.
          w.clearInterval(timer);host.remove();delete w.__gogatkiProximity;
          start();return;
        }
        capture.refresh();
        if(w.Engine?.allInit===false||w.Engine?.lock?.check?.('logoff')){say('Oczekiwanie na zalogowanie postaci.');return;}
        if(version!==capture.version){version=capture.version;renderBuilds();}
        inBattle=!!capture.inBattle || !!w.Engine?.lock?.check?.('battle');
        if(typeof w._g!=='function'){say('Oczekiwanie na komunikację gry.');return;}
        if(!config.enabled){say('Wyłączony — PPM na kafelku włącza automat.');return;}
        if(inBattle){say('Walka — zmiana zestawu wstrzymana.');return;}
        // Pending requests were already sent: never cancel confirmation bookkeeping.
        // Resume normal scanning only after every live environment guard has passed.
        const paused=pauseReason(config,environment(w,capture));
        if(paused && !pending){say(paused);return;}
        const map=w.Engine?.map?.d?.id;
        if(map!==lastMap){lastMap=map;pending=null;blockedUntil=Date.now()+600;}
        if(pending){
          if(String(capture.current)===pending.build){say('Zmieniono zestaw na '+(capture.builds[pending.build]?.name || pending.build)+'.');pending=null;}
          else if(Date.now()-pending.time>5000){config.enabled=false;refreshEnabled();save();say('Brak potwierdzenia zmiany. Automat zatrzymany; sprawdź komunikat gry i zestawy.');pending=null;}
          return;
        }
        if(paused){say(paused);return;}
        const list=w.Engine?.others?.check?.() ?? w.Engine?.others?.getAll?.() ?? {};
        const players=Object.entries(list).map(([id,p])=>({...p?.d??p,id:p?.d?.id??p?.id??id}));
        const targets=scanApproach(players,hero(),config.strangersAreEnemies===true,map);
        const target=targets[0];
        if(!target){say('Brak obcych graczy w zasięgu.');return;}
        const build=selectBuild(targets,config.builds);
        const situation=targets.length>=2 && config.builds.multiple!==undefined && config.builds.multiple!=='' ? targets.length+' przeciwników w zasięgu' : (target.nick||target.id)+' · '+PROFESSIONS[target.prof]+' · '+target.distance+' kr.';
        if(!build){say((target.nick||target.id)+' · '+PROFESSIONS[target.prof]+' · '+target.distance+' kr. — nie przypisano zestawu.');return;}
        if(!capture.builds[build]){say('Wybrany zestaw jest niedostępny. Odśwież listę zestawów.');return;}
        if(capture.current==null){say('Brak informacji o aktywnym zestawie. Odśwież grę.');return;}
        if(String(capture.current)===build){say(situation+' — właściwy zestaw aktywny.');return;}
        if(Date.now()<blockedUntil||Date.now()-lastAttempt<2500)return;
        lastAttempt=Date.now();pending={build,time:lastAttempt};
        const request='builds&action=updateCurrent&id='+encodeURIComponent(build)+(w.Engine?.skills?'&skillshop=1':'');
        say('Zmiana zestawu: '+situation);
        w._g(request,packet=>{capture.consume?.(packet,profile);});
      }catch(error){config.enabled=false;refreshEnabled();save();say('Automat zatrzymany: '+error.message);console.error('[Gogatki: zestawy]',error);}
    }
    const timer=w.setInterval(tick,250);
    const positionKey='gogatki:proximity:window-position:v2:'+profile;
    function place(left,top){
      if(w.__gogatkiTileDock?.isDocked(host))return;
      host.style.right=Math.max(0,Math.min(w.innerWidth-host.offsetWidth,w.innerWidth-left-host.offsetWidth))+'px';
      host.style.top=Math.max(0,Math.min(w.innerHeight-host.offsetHeight,top))+'px';host.style.left='auto';
    }
    function clampPosition(){
      if(w.__gogatkiTileDock?.isDocked(host))return;
      const box=host.getBoundingClientRect();place(box.left,box.top);
    }
    w.addEventListener('resize',clampPosition);
    try{const pos=GM_getValue(positionKey,null);if(Number.isFinite(pos?.left)&&Number.isFinite(pos?.top))place(pos.left,pos.top);}catch{}
    let drag=null;
    const header=root.querySelector('header');
    header.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target.closest('button'))return;
      const box=host.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:box.left,top:box.top};
      e.preventDefault();header.setPointerCapture(e.pointerId);
    });
    header.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)place(drag.left+e.clientX-drag.x,drag.top+e.clientY-drag.y);});
    function finishDrag(e){
      if(!drag||drag.id!==e.pointerId)return;
      if(e.type==='pointercancel')place(drag.left,drag.top);
      drag=null;
      if(header.hasPointerCapture(e.pointerId))header.releasePointerCapture(e.pointerId);
      const box=host.getBoundingClientRect();GM_setValue(positionKey,{left:box.left,top:box.top});
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,finishDrag);
    w.addEventListener('pagehide',()=>{w.clearInterval(timer);w.removeEventListener('resize',clampPosition);capture.cleanup?.();},{once:true});
    w.__gogatkiProximity={host,profile,open:()=>setOpen(true)};
    setOpen(GM_getValue(windowStateKey,true)===true,false);tick();
  }
});
})();





