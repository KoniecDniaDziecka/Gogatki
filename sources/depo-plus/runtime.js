// Bootstrap adapted from margolab-lokalne.user.js. The bundled MargoLab module
// remains unchanged and owns its depot interface, settings and item operations.
'use strict';
function startMargoLabDepo(bundle) {
    const page = unsafeWindow, doc = page.document;
    const INSTANCE = '__gogatkiDepoPlus', SLUG = 'deposit-plus';
    if (page.top !== page.self) return;
    if (page[INSTANCE]) return page[INSTANCE];
    if (bundle.context !== 'page') throw new Error('Depo+: nieobsługiwany kontekst modułu.');

    const instance = { source: 'margolab-deposit-plus', version: '2.0.0', bundleVersion: bundle.version, state: 'waiting' };
    page[INSTANCE] = instance;
    let timer = null;
    function stopWaiting() {
        if (timer !== null) page.clearInterval(timer);
        timer = null;
        page.removeEventListener('pagehide', onPageHide);
    }
    function onPageHide(event) {
        if (event.persisted) return;
        stopWaiting();
        if (page[INSTANCE] === instance) delete page[INSTANCE];
    }
    function startWhenReady() {
        const engine = page.Engine;
        if (!(engine && engine.interface && engine.apiData && engine.hero && engine.items)) return;
        stopWaiting();
        const owners = page.__mlLocalOfflineOwners || (page.__mlLocalOfflineOwners = Object.create(null));
        if (owners[SLUG] || page.__mlAddonList?.entries?.[SLUG]) {
            instance.state = 'external';
            return;
        }
        const script = doc.createElement('script');
        // Use the original local bundle in the game's realm, with the same
        // absent account API bridge as the existing local MargoLab loader.
        script.textContent = '(function(__mlApiGet){\n' + bundle.code + '\n})(undefined);';
        try {
            (doc.head || doc.documentElement).appendChild(script);
            owners[SLUG] = true;
            instance.state = 'loaded';
        } catch (error) {
            instance.state = 'error';
            console.error('[Gogatki] Nie udało się uruchomić Depo+.', error);
        } finally {
            script.remove();
        }
    }
    page.addEventListener('pagehide', onPageHide);
    startWhenReady();
    if (instance.state === 'waiting') timer = page.setInterval(startWhenReady, 100);
    return instance;
}
