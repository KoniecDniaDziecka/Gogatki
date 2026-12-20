const window = unsafeWindow;
const tileHeight = 28;
(() => {
    'use strict';
    const domain = window.location.hostname.toLowerCase();
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(domain)?.[1];
    if (window.top !== window.self || !world || ['www', 'forum', 'commons', 'new'].includes(world)) return;
    function isGameReady() {
        return typeof window._g === 'function' && !!(
            window.Engine?.hero && window.Engine?.map || window.hero?.id && window.g
        );
    }
    function mountWhenReady() {
        if (!isGameReady()) return false;
        if (window.__gogatkiWolaczKolosyLoaded) return true;
        window.__gogatkiWolaczKolosyLoaded = true;
        mount();
        return true;
    }
    function mount() {


    const MAPY = {
        3361: '36',
        3883: '63',
        4046: '83',
        7353: '114',
        4161: '144',
        4066: '167',
        4196: '190',
        4206: '213',
        4266: '244',
        4268: '279',
    };
    const LIMIT_GRUPY = 10;
    const PRZERWA_MS = 3000;
    const KANAL = 'global';
    const POSITION_KEY = 'wolaczGlobalPosition';

    if (document.getElementById('wolacz-global-panel')) return;

    const panel = document.createElement('div');
    panel.id = 'wolacz-global-panel';
    Object.assign(panel.style, {
        position: 'fixed', top: '20px', left: '20px', zIndex: '10000',
        display: 'flex', flexDirection: 'column', alignItems: 'stretch',
        gap: '0', width: '242px', maxWidth: '100vw', boxSizing: 'border-box', font: '12px/1.3 Arial',
        background: '#171b20', color: '#c7d0d9', border: '1px solid #668298',
        borderRadius: '4px', boxShadow: '0 4px 16px #0006', overflow: 'visible',
    });

    const header = document.createElement('header');
    Object.assign(header.style, {
        display: 'flex', alignItems: 'center', height: '28px', minHeight: '28px',
        background: '#252b31', cursor: 'move', touchAction: 'none', userSelect: 'none',
    });
    const title = document.createElement('strong');
    title.textContent = 'Wołacz Kolosy';
    Object.assign(title.style, {flex:'1', padding:'0 8px', color:'#12c9bd', fontSize:'12px'});
    header.append(title);
    const content = document.createElement('main');
    content.className = 'content';

    const button = document.createElement('button');
    button.type = 'button';
    Object.assign(button.style, {
        boxSizing: 'border-box', padding: '0 8px', border: '1px solid #668298', borderRadius: '4px',
        background: '#252b31', color: '#12c9bd', font: '12px/1 Arial',
        height: '28px', minHeight: '28px', flex: '1', whiteSpace: 'normal', cursor: 'pointer',
    });
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    Object.assign(status.style, {
        color: '#12c9bd', padding: '5px 8px', fontSize: '11px',
        borderTop: '1px solid #66829855', overflowWrap: 'anywhere', display: 'none',
    });
    const controls = document.createElement('div');
    Object.assign(controls.style, {
        display: 'flex', alignItems: 'center', gap: '4px',
        padding: '4px', background: 'transparent',
    });
    const handle = document.createElement('div');
    handle.innerHTML = "<svg viewBox=\"0 0 12 18\" width=\"10\" height=\"16\" aria-hidden=\"true\" focusable=\"false\" style=\"display:block;pointer-events:none;flex-shrink:0;fill:currentColor\"><circle cx=\"4\" cy=\"4\" r=\"1\"/><circle cx=\"8\" cy=\"4\" r=\"1\"/><circle cx=\"4\" cy=\"9\" r=\"1\"/><circle cx=\"8\" cy=\"9\" r=\"1\"/><circle cx=\"4\" cy=\"14\" r=\"1\"/><circle cx=\"8\" cy=\"14\" r=\"1\"/></svg>";
    handle.title = 'Przeciągnij, aby zmienić pozycję. Pozycja zapisuje się automatycznie.';
    handle.setAttribute('aria-label', 'Uchwyt do przesuwania przycisku');
    Object.assign(handle.style, {
        padding: '0', color: '#b1c0cb', flexShrink: '0',
        width: '18px', height: '28px', background: '#252b31', borderRadius: '3px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'grab', userSelect: 'none', touchAction: 'none',
        font: '12px/1 Arial',
    });
    header.append(handle);
    controls.append(button);
    content.append(controls, status);
    panel.append(header, content);
    document.body.appendChild(panel);

    let lastAttempt = -Infinity;
    let notificationTimer = null;
    let drag = null, dragged = false;
    const COMPACT_KEY = 'wolaczGlobalCompact';
    const gripIcon = handle.innerHTML;
    const megaphoneIcon = "<svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" style=\"display:block;pointer-events:none\"><path d=\"M3 10v4h4l12 5V5L7 10H3Z\"/><path d=\"m7 14 2 7h4l-2-5M7 10v4M22 9v6\"/></svg>";
    let compact = false;
    try { compact = localStorage.getItem(COMPACT_KEY) === 'true'; } catch {}

    function applyCompact() {
        dragged = false;
        panel.dataset.compact = String(compact);
        panel.style.width = compact ? tileHeight + 'px' : '242px';
        panel.style.height = compact ? tileHeight + 'px' : '';
        panel.style.overflow = compact ? 'hidden' : 'visible';
        header.style.height = compact ? '100%' : '28px';
        header.style.minHeight = compact ? '0' : '28px';
        content.hidden = compact;
        title.hidden = compact;
        if (compact) {
            panel.style.padding = '0';
            panel.style.background = '#171b20';
            panel.style.border = '1px solid #668298';
            panel.style.borderRadius = '4px';
        } else {
            panel.style.removeProperty('padding');
        }
        handle.innerHTML = compact ? megaphoneIcon : gripIcon;
        handle.style.width = compact ? '100%' : '18px';
        handle.style.height = compact ? '100%' : '28px';
        if (compact) { handle.setAttribute('role', 'button'); handle.tabIndex = 0; }
        else { handle.removeAttribute('role'); handle.removeAttribute('tabindex'); }
        button.style.display = compact ? 'none' : '';
        status.style.display = !compact && status.textContent ? 'block' : 'none';
        controls.style.gap = compact ? '0' : '4px';
        handle.title = compact ? 'Wołacz Kolosy — kliknij, aby rozwinąć. PPM również rozwija.' : 'Przeciągnij, aby zmienić pozycję. PPM: zwiń Wołacza.';
        handle.setAttribute('aria-expanded', String(!compact));
        setPosition(parseFloat(panel.style.left), parseFloat(panel.style.top));
    }
    handle.addEventListener('contextmenu', event => {
        event.preventDefault();
        event.stopPropagation();
        compact = !compact;
        applyCompact();
        try { localStorage.setItem(COMPACT_KEY, String(compact)); }
        catch { notify('Przeglądarka nie pozwala zapisać zwinięcia.'); }
    });

    function setPosition(left, top) {
        if (window.__gogatkiTileDock?.isDocked(panel)) return;
        const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
        const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
        panel.style.left = `${Math.min(maxLeft, Math.max(0, left))}px`;
        panel.style.top = `${Math.min(maxTop, Math.max(0, top))}px`;
    }

    function savePosition() {
        if (window.__gogatkiTileDock?.isDocked(panel)) return;
        try {
            localStorage.setItem(POSITION_KEY, JSON.stringify({
                left: parseFloat(panel.style.left), top: parseFloat(panel.style.top),
            }));
        } catch (error) {
            notify('Przeglądarka nie pozwala zapisać pozycji.');
            console.warn('[Wołacz GLOBAL] Zapis pozycji:', error);
        }
    }

    function restorePosition() {
        let left = 20;
        let top = 20;
        try {
            const saved = JSON.parse(localStorage.getItem(POSITION_KEY));
            if (Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) {
                ({ left, top } = saved);
            }
        } catch (error) {
            console.warn('[Wołacz GLOBAL] Odczyt pozycji:', error);
        }
        setPosition(left, top);
    }

    header.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag || event.target.closest('button')) return;
        dragged = false;
        event.preventDefault();
        event.stopPropagation();
        const rect = panel.getBoundingClientRect();
        drag = {
            id: event.pointerId, offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top, left: rect.left, top: rect.top,
        };
        header.setPointerCapture(event.pointerId);
        handle.style.cursor = 'grabbing';
    });
    header.addEventListener('pointermove', event => {
        if (!drag || drag.id !== event.pointerId) return;
        event.preventDefault();
        event.stopPropagation();
        if (Math.hypot(event.clientX - drag.left - drag.offsetX, event.clientY - drag.top - drag.offsetY) > 4) dragged = true;
        setPosition(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
    });
    function finishDrag(event) {
        if (!drag || drag.id !== event.pointerId) return;
        event.stopPropagation();
        if (event.type === 'pointercancel') setPosition(drag.left, drag.top);
        else savePosition();
        drag = null;
        handle.style.cursor = 'grab';
        if (header.hasPointerCapture(event.pointerId)) {
            header.releasePointerCapture(event.pointerId);
        }
        if (compact && !dragged && event.type === 'pointerup') expandFromIcon();
    }
    header.addEventListener('pointerup', finishDrag);
    header.addEventListener('pointercancel', finishDrag);
    header.addEventListener('lostpointercapture', () => {
        drag = null;
        handle.style.cursor = 'grab';
    });
    function expandFromIcon() {
        handle.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}));
    }
    handle.addEventListener('click', event => {
        event.stopPropagation();
        if (event.detail === 0 && compact && !dragged) expandFromIcon();
    });
    handle.addEventListener('keydown', event => {
        if (!compact || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault(); expandFromIcon();
    });
    window.addEventListener('resize', () => {
        setPosition(parseFloat(panel.style.left), parseFloat(panel.style.top));
        savePosition();
    });

    function prepare() {
        const engine = window.Engine || null;
        const mapId = engine?.map?.d?.id ?? engine?.map?.id ?? window.map?.id;
        if (mapId == null) throw new Error('Oczekiwanie na dane mapy.');
        if (!Object.hasOwn(MAPY, String(mapId))) {
            throw new Error(`Brak wołania dla mapy ${mapId}.`);
        }

        const members = engine?.party?.getMembers?.();
        const count = members == null ? 0 : members.size;
        if (!Number.isInteger(count) || count < 0 || count > LIMIT_GRUPY) {
            throw new Error('Brak poprawnych danych grupy.');
        }
        if (typeof window._g !== 'function') {
            throw new Error('Oczekiwanie na czat gry.');
        }
        const displayedCount = count >= 2 && count <= 7 ? count + 2 : count === 8 ? 9 : count;
        const groupText = count <= 1 ? 'Zapraszam!' : `${displayedCount}/${LIMIT_GRUPY}`;
        return { message: `${MAPY[mapId]} ${groupText}` };
    }

    function update() {
        try {
            const { message } = prepare();
            button.textContent = `Wołaj: ${message}`;
            button.title = `Wyślij tę wiadomość na kanał ${KANAL.toUpperCase()}`;
            button.disabled = Date.now() - lastAttempt < PRZERWA_MS;
        } catch (error) {
            button.textContent = 'Wołacz niedostępny';
            button.title = error.message;
            button.disabled = true;
        }
        button.style.opacity = '1';
        button.style.cursor = button.disabled ? 'default' : 'pointer';
    }

    function notify(text, duration = 0) {
        clearTimeout(notificationTimer);
        notificationTimer = null;
        status.textContent = text;
        status.style.display = text && !compact ? 'block' : 'none';
        if (text && duration > 0) {
            notificationTimer = setTimeout(() => {
                status.textContent = '';
                status.style.display = 'none';
                notificationTimer = null;
            }, duration);
        }
    }

    button.addEventListener('click', () => {
        if (Date.now() - lastAttempt < PRZERWA_MS) return;
        try {
            const { message } = prepare();
            lastAttempt = Date.now();
            window._g(`chat&channel=${KANAL}`, null, { c: message });
            notify('Wysłano.', 5000);
        } catch (error) {
            notify(error.message);
            console.warn('[Wołacz GLOBAL]', error);
        }
        update();
    });

    update();
    applyCompact();
    restorePosition();
    setInterval(update, 500);
    }
    if (!mountWhenReady()) {
        let attempts = 0;
        const wait = setInterval(() => {
            if (mountWhenReady() || ++attempts >= 600) clearInterval(wait);
        }, 100);
        window.addEventListener('pagehide', () => clearInterval(wait), {once:true});
    }
})();
