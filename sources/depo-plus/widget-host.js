// The native module may register both its own widget and the shared MargoLab
// launcher. Gogatki supplies those controls, so keep their definitions local.
// This adapter uses the widget manager's public registration methods only.
function installDepoWidgetHost(page,registry,onDepotWindow) {
    const manager=page.Engine.widgetManager, nativeGet=manager.getDefaultWidgetSet, nativeCreate=manager.createOneWidget;
    const local=new Map(),proxies=new WeakMap();
    const owns=()=>page.__mlAddonList===registry && Object.keys(registry.entries).every(id=>id==='deposit-plus');
    const named=key=>typeof key==='string' && /(?:margolab|^ml(?:[-_:]|addon|deposit)|^deposit[-_]?plus$)/i.test(key);
    function ours(key,value){
        if(named(key)||local.has(key))return true;
        if(!value||typeof value!=='object')return false;
        const title=String(value.txt??value.title??value.label??value.name??'').replace(/<[^>]*>/g,'');
        return /margolab/i.test(title)||/^Depozyt\+(?:\s|$)/i.test(title);
    }
    function getSet(...args){
        const set=Reflect.apply(nativeGet,this,args);
        if(!set||typeof set!=='object'||!owns())return set;
        if(proxies.has(set))return proxies.get(set);
        const proxy=new Proxy(set,{
            get(target,key,receiver){return owns()&&local.has(key)?local.get(key):Reflect.get(target,key,receiver);},
            set(target,key,value,receiver){if(owns()&&ours(key,value)){local.set(key,value);return true;}return Reflect.set(target,key,value,receiver);},
            defineProperty(target,key,desc){if(owns()&&'value'in desc&&ours(key,desc.value)){local.set(key,desc.value);return true;}return Reflect.defineProperty(target,key,desc);}
        });
        proxies.set(set,proxy);return proxy;
    }
    function create(...args){
        const key=typeof args[0]==='string'?args[0]:args[0]?.keyName;
        let definition=typeof args[0]==='object'?args[0]:local.get(key);
        if(!definition&&key!=null)try{definition=Reflect.apply(nativeGet,this,[])?.[key];}catch{}
        if(owns()&&ours(key,definition))return null;
        return Reflect.apply(nativeCreate,this,args);
    }
    manager.getDefaultWidgetSet=getSet;manager.createOneWidget=create;
    // Remove only a restored shared manager window belonging to this isolated
    // registry. Other addons and separately installed MargoLab instances remain owned by their scripts.
    function clean(root){
        if(!(root instanceof page.Element))return;
        const selector='.ml-window,#ml-deposit-plus-panel';
        const nodes=[...(root.matches(selector)?[root]:[]),...root.querySelectorAll(selector)];
        for(const node of nodes){
            if(node.id==='ml-deposit-plus-panel'&&node.isConnected){onDepotWindow?.(node,node.style.display!=='none');continue;}
            if(owns()&&/^MargoLab(?:\s|$)/i.test(node.querySelector('.header-label .text')?.textContent?.trim()||''))node.remove();
        }
    }
    const observer=new page.MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)clean(node);});
    observer.observe(page.document.body,{childList:true,subtree:true});
    return ()=>{observer.disconnect();if(manager.getDefaultWidgetSet===getSet)manager.getDefaultWidgetSet=nativeGet;if(manager.createOneWidget===create)manager.createOneWidget=nativeCreate;local.clear();};
}
