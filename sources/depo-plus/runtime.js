// Run the unchanged local MargoLab depot engine with a Gogatki-owned interface.
'use strict';
function startMargoLabDepo(bundle) {
    const page=unsafeWindow,doc=page.document,INSTANCE='__gogatkiDepoPlus',SLUG='deposit-plus';
    if(page.top!==page.self)return;
    if(page[INSTANCE])return page[INSTANCE];
    if(bundle.context!=='page')throw Error('Depo+: nieobsługiwany kontekst modułu.');
    const instance={source:'margolab-deposit-plus',version:'2.1.1',bundleVersion:bundle.version,state:'waiting'};
    page[INSTANCE]=instance;
    let timer=null,panel=null,restoreWidgets=null,entry=null,disposed=false;
    function stopWaiting(){if(timer!==null)page.clearInterval(timer);timer=null;}
    function destroy(event){
        if(disposed||event?.persisted)return;
        disposed=true;stopWaiting();restoreWidgets?.();panel?.destroy();
        page.removeEventListener('pagehide',destroy);
        if(!event&&instance.state==='loaded')entry?.toggle?.set(false);
        if(page[INSTANCE]===instance)delete page[INSTANCE];
    }
    instance.destroy=destroy;
    function startWhenReady(){
        if(disposed)return;
        if(!panel&&doc.body){panel=createDepoPlusPanel(page);instance.host=panel.host;}
        const engine=page.Engine,manager=engine?.widgetManager;
        if(!panel||!(engine?.interface&&engine.apiData&&engine.hero&&engine.items&&
            typeof manager?.getDefaultWidgetSet==='function'&&typeof manager?.createOneWidget==='function'))return;
        stopWaiting();
        const owners=page.__mlLocalOfflineOwners||(page.__mlLocalOfflineOwners=Object.create(null));
        if(owners[SLUG]||page.__mlAddonList?.entries?.[SLUG]){
            instance.state='external';panel.message('Depozyt+ działa już w innym skrypcie. Wyłącz tamtą kopię i odśwież grę, aby używać samodzielnego Depo+.');return;
        }
        // Supply an isolated registry before the native framework initializes.
        const registry=page.__mlAddonList||(page.__mlAddonList={entries:Object.create(null),owner:true});
        restoreWidgets=installDepoWidgetHost(page,registry,panel.receiveNativeWindow);
        const script=doc.createElement('script');
        script.textContent='(function(__mlApiGet){\n'+bundle.code+'\n})(undefined);';
        try{
            (doc.head||doc.documentElement).appendChild(script);
            entry=registry.entries[SLUG];
            if(!entry)throw Error('Moduł nie udostępnił interfejsu Depo+.');
            panel.connect(entry);
            owners[SLUG]=true;instance.state='loaded';
        }catch(error){instance.state='error';panel.message('Nie udało się uruchomić Depo+: '+error.message);console.error('[Gogatki] Depo+',error);}
        finally{script.remove();}
    }
    page.addEventListener('pagehide',destroy);startWhenReady();
    if(instance.state==='waiting')timer=page.setInterval(startWhenReady,100);
    return instance;
}
