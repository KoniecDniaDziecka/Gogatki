// Standalone UI only. Invitation logic and settings come from the bundled module above.
const doc = page.document;
const positionKey = 'grupa-plus:standalone:position:v1';
let startup = null, observer, launcher, stopped = false;
const removers = [];
function listen(owner, event, callback, options) {
    owner.addEventListener(event, callback, options);
    removers.push(() => owner.removeEventListener(event, callback, options));
}
function attachLauncher() {
    if (stopped || launcher) return;
    const host = doc.getElementById('gogatki-grupa-plus');
    if (!host) return;
    const root = page.GogatkiWindows.root(host), control = root?.querySelector('.gear');
    if (!control) return;
    control.title = 'LPM: zwiń do ikony · PPM: włącz/wyłącz';
    control.setAttribute('aria-label', 'Zwiń Grupa+ do ikony');
    const close = root.querySelector('.close');
    if (close) close.title = 'Zwiń do ikony';
    page.clearInterval(startup); startup = null;
    let saved = {}, settings = {};
    try { saved = GM_getValue(positionKey, {}); settings = GM_getValue('grupa-plus:global:v1', {}); } catch {}
    let right = Number.isFinite(saved?.right) ? saved.right : Number.isFinite(settings?.right) ? settings.right : 18;
    let top = Number.isFinite(saved?.top) ? saved.top : Number.isFinite(settings?.top) ? settings.top : 200;
    let drag, suppressClick = false;
    launcher = doc.createElement('div'); launcher.id = 'grupa-plus-launcher';
    launcher.style.cssText = 'all:initial;position:fixed;display:block;width:28px;height:28px;z-index:2147483001;touch-action:none';
    const surface = launcher.attachShadow({mode:'open'});
    surface.innerHTML = `<style>
      :host{all:initial}button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:28px;height:28px;margin:0;padding:4px;background:#252b31;color:#12c9bd;border:1px solid #668298;border-radius:4px;cursor:pointer;touch-action:none}
      button[data-active="false"]{color:#74838d}button:focus-visible{outline:2px solid #12c9bd;outline-offset:1px}svg{display:block;width:18px;height:18px;pointer-events:none}
    </style><button type="button" aria-label="Otwórz Grupa+"></button>`;
    const button = surface.querySelector('button');
    button.append(control.querySelector('svg').cloneNode(true)); doc.body.append(launcher);
    function position() {
        right = Math.max(0, Math.min(right, Math.max(0, page.innerWidth - 28)));
        top = Math.max(0, Math.min(top, Math.max(0, page.innerHeight - 28)));
        launcher.style.right = right + 'px'; launcher.style.top = top + 'px';
    }
    function save() { try { GM_setValue(positionKey, {right, top}); } catch {} }
    function sync() {
        const collapsed = host.dataset.compact === 'true';
        launcher.style.display = collapsed && !page.__gogatkiTileDock?.isDocked(host) ? 'block' : 'none';
        button.dataset.active = host.dataset.active;
        button.title = 'Grupa+ — ' + (host.dataset.active === 'true' ? 'włączony' : 'wyłączony') + ' · LPM: ustawienia · PPM: włącz/wyłącz · przeciągnij, aby przesunąć';
        button.setAttribute('aria-label', button.title); position();
    }
    observer = new page.MutationObserver(sync);
    observer.observe(host, {attributes:true, attributeFilter:['data-compact','data-active','data-gogatki-docked']});
    listen(button, 'click', event => {
        if (suppressClick && event.detail !== 0) { suppressClick = false; event.preventDefault(); return; }
        if (host.dataset.compact === 'true') control.click();
    });
    listen(button, 'contextmenu', event => {
        event.preventDefault(); event.stopPropagation();
        host.dispatchEvent(new page.CustomEvent('gogatki:toggle-active'));
    });
    listen(button, 'pointerdown', event => {
        if (event.button !== 0) return;
        suppressClick = false;
        drag = {id:event.pointerId, x:event.clientX, y:event.clientY, right, top, moved:false};
        button.setPointerCapture(event.pointerId);
    });
    listen(button, 'pointermove', event => {
        if (!drag || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true; event.preventDefault(); right = drag.right - dx; top = drag.top + dy; position();
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) listen(button, name, event => {
        if (!drag || drag.id !== event.pointerId) return;
        if (drag.moved) { suppressClick = true; save(); }
        drag = null;
        if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    });
    listen(page, 'resize', () => {position(); save();}); sync();
}
function cleanup() {
    if (stopped) return;
    stopped = true; page.clearInterval(startup); observer?.disconnect();
    for (const remove of removers.reverse()) remove();
    launcher?.remove();
}
listen(page, 'pagehide', cleanup, {once:true});
definition.start();
attachLauncher();
if (!launcher) startup = page.setInterval(attachLauncher, 250);
