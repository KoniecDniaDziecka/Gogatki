// Gogatki owns the launcher and settings frame. The native module's controls
// retain their listeners and persistence when moved into this Shadow DOM.
function createDepoPlusPanel(page,findFrame=id=>page.document.getElementById(id)) {
    const doc=page.document,KEY='depo-plus:standalone:v1';
    let saved;try{saved=GM_getValue(KEY,{});}catch{}
    const state={enabled:true,collapsed:true,right:20,top:180};
    for(const key of ['enabled','collapsed'])if(typeof saved?.[key]==='boolean')state[key]=saved[key];
    for(const key of ['right','top'])if(Number.isFinite(saved?.[key]))state[key]=saved[key];
    const host=doc.createElement('div');host.id='gogatki-depo-plus';host.style.cssText='position:fixed;z-index:2147483000';
    const root=host.attachShadow({mode:'open'});
    root.innerHTML=`<style>
        :host{all:initial;font:12px/1.4 Arial,sans-serif;color:#c7d0d9;color-scheme:dark}*{box-sizing:border-box;font:inherit;text-shadow:none}[hidden]{display:none!important}
        .panel{width:242px;max-width:calc(100vw - 8px);background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
        header{display:flex;align-items:center;height:28px;background:#252b31;cursor:move;touch-action:none}strong{flex:1;padding:0 7px;font-weight:bold;color:#12c9bd}
        .gear{display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}.gear svg{display:block;width:18px;height:18px;pointer-events:none}
        main{padding:8px;max-height:calc(100vh - 40px);overflow:auto;scrollbar-width:thin;scrollbar-color:#668298 #171b20}.status{margin:0;color:#b1c0cb;font-size:11px}
        .checkbox-custom{display:flex;align-items:flex-start;gap:6px;margin:0 0 8px}.c-checkbox__label{flex:1;cursor:pointer}.checkbox-custom input{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;margin:1px 0 0;padding:0;background:#252b31;border:1px solid #668298;border-radius:3px}
        .checkbox-custom input:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}
        .fb-field{color:#12c9bd}.option-description{margin:4px 0}.ni-input input{width:100%;padding:5px;border:1px solid #668298;border-radius:3px;background:#252b31;color:#c7d0d9}.clear-cross{display:none}.info-icon{color:#12c9bd}.info-icon:after{content:'i';display:inline-grid;place-items:center;width:13px;height:13px;border:1px solid #668298;border-radius:50%;font:10px Arial,sans-serif}
        .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
    </style><section class="panel"><header><strong>Depo+</strong><button type="button" class="gear" aria-label="Depo+ — rozwiń lub zwiń" title="LPM: ustawienia · PPM: zwiń"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 9h18v12H3zM2 4h20v5H2zM9 13h6"/></svg></button></header><main><p class="status" role="status">Oczekiwanie na gotowość gry…</p><div class="native-settings"></div></main></section>`;
    doc.body.append(host);
    function save(){try{GM_setValue(KEY,{...state});}catch{message('Nie udało się zapisać ustawień.');}}
    function message(text){const node=root.querySelector('.status');node.hidden=!text;node.textContent=text;}
    function place(){
        if(page.__gogatkiTileDock?.isDocked(host))return;
        state.right=Math.max(0,Math.min(state.right,page.innerWidth-host.offsetWidth));
        state.top=Math.max(0,Math.min(state.top,page.innerHeight-host.offsetHeight));
        host.style.right=state.right+'px';host.style.top=state.top+'px';
    }
    function layout(){
        const tile=doc.querySelector('#gogatek-panel')?.shadowRoot?.querySelector('.launcher')?.getBoundingClientRect().height||28;
        host.style.setProperty('--tile',tile+'px');root.querySelector('.panel').classList.toggle('collapsed',state.collapsed);
        root.querySelector('.gear').setAttribute('aria-expanded',String(!state.collapsed));place();
    }
    function open(){state.collapsed=false;layout();save();}
    let entry=null,originalClick=null;
    const observedFrames=new Map();
    function receiveNativeWindow(native,requested=true){
        const content=native?.querySelector('.lf-content');
        if(content?.querySelector('input,select,textarea,button')){
            root.querySelector('.native-settings').replaceChildren(content);
            content.addEventListener('change',()=>{state.enabled=!!entry.toggle.get();save();});
            message('');
        }
        // The native callback has its own visibility flag. Close it through
        // that same callback so every later native opening starts from closed.
        if(native.style.display!=='none')originalClick.call(entry);
        if(!observedFrames.has(native)){
            let display=native.style.display;
            const observer=new page.MutationObserver(()=>{
                const next=native.style.display;
                if(next!==display){display=next;if(next!=='none'){originalClick.call(entry);native.remove();open();}}
            });
            observer.observe(native,{attributes:true,attributeFilter:['style']});observedFrames.set(native,observer);
        }
        native.remove();
        if(requested)open();else layout();
    }
    const gear=root.querySelector('.gear');
    gear.addEventListener('click',()=>{state.collapsed=!state.collapsed;layout();save();});
    gear.addEventListener('contextmenu',event=>{event.preventDefault();state.collapsed=true;layout();save();});
    const header=root.querySelector('header');let drag=null;
    header.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('button'))return;drag={x:event.clientX,y:event.clientY,right:state.right,top:state.top};header.setPointerCapture(event.pointerId);});
    header.addEventListener('pointermove',event=>{if(!drag)return;state.right=drag.right+drag.x-event.clientX;state.top=drag.top+event.clientY-drag.y;place();});
    for(const name of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(name,()=>{if(drag){drag=null;save();}});
    page.addEventListener('resize',layout);layout();
    return {host,message,receiveNativeWindow,connect(nativeEntry){
        if(typeof nativeEntry?.onClick!=='function'||typeof nativeEntry?.toggle?.set!=='function')throw Error('Moduł nie udostępnił ustawień Depo+.');
        entry=nativeEntry;originalClick=entry.onClick;
        entry.toggle.set(state.enabled);
        originalClick.call(entry);
        const native=findFrame('ml-deposit-plus-panel');
        try{
            if(!native?.querySelector('.lf-content input,.lf-content select,.lf-content textarea,.lf-content button'))throw Error('Nie udało się odczytać ustawień Depo+.');
            receiveNativeWindow(native,false);
            // Public menu entries must open the Gogatki panel. Older callbacks
            // may still hold the original function; the frame observer forwards those too.
            entry.onClick=open;
        }finally{native?.remove();}
    },destroy(){for(const observer of observedFrames.values())observer.disconnect();observedFrames.clear();if(entry?.onClick===open)entry.onClick=originalClick;page.removeEventListener('resize',layout);host.remove();}};
}
