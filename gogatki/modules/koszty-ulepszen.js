// Koszty ulepszeń + Extended Item Tip 1.2.1
// Rozszerzenia dymków: Maddonz (Barlag), margonem-sources/maddonz.original.js.
// Wzory i rozpoznawanie dymków: Dark-Sad, Panel dodatków 6.1.5,
// Sebastian00P/PanelDodatkow/script.js (blob e589b5b7ccb42279d2e9ff386777d6bb2631b86c).
GogatkiRuntime.register({
    id: 'koszty-ulepszen',
    name: 'Koszty ulepszeń',
    description: 'Koszty ulepszeń i rozszerzone dymki przedmiotów (Extended Item Tip).',
    start() {
        'use strict';
        const window = unsafeWindow;
        const document = window.document;
        const INSTANCE = '__gogatkiUpgradeCosts';
        const STYLE_ID = 'gogatki-upgrade-costs-style';
        const SECTION_CLASS = 'gogatki-upgrade-costs';
        const TIP_SELECTOR = '.tip-wrapper';
        if (window.top !== window.self || window[INSTANCE]) return;
        const isNI = Boolean(window.Engine);
        const KEY = 'koszty-ulepszen:global:v1';
        const defaults = { costs:true, hiddenSignature:false, legendaryInfo:true, essenceValue:true,
            percentToHeal:true, healToPercent:true, itemIcons:false, extractionValue:true, collapsed:true, right:18, top:160 };
        let saved;
        try { saved = GM_getValue(KEY, null); } catch {}
        if (saved == null) {
            try { saved = JSON.parse(window.localStorage.getItem('maddonz-extracted:extended-item-tip:v1')); } catch {}
        }
        const settings = { ...defaults };
        for (const name of Object.keys(defaults)) {
            if (typeof saved?.[name] === typeof defaults[name] &&
                (typeof saved[name] !== 'number' || Number.isFinite(saved[name]))) settings[name] = saved[name];
        }
        const save = () => { try { GM_setValue(KEY, { ...settings }); } catch {} };
        let disposed = false;
        const hooks = [];


        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            .item-tip-section.${SECTION_CLASS}{box-sizing:border-box;margin:5px 0;padding:0;border:0;border-radius:0;background:none;color:#cac094;font:11px/18px Arial,sans-serif;text-align:left;text-shadow:none}
            .item-tip-section.${SECTION_CLASS} *{box-sizing:border-box;font:11px/18px Arial,sans-serif;text-shadow:none;-webkit-text-stroke:0;letter-spacing:normal;color:inherit}
            .${SECTION_CLASS} .guc-heading{margin:0;color:#cac094;font-weight:400}
            .${SECTION_CLASS} .guc-row{display:flex;align-items:center;gap:3px;white-space:nowrap;color:#cac094;min-height:18px}
            .${SECTION_CLASS} .guc-label{flex:none}.${SECTION_CLASS} .guc-step .guc-label{min-width:16px;font-weight:700}
            .${SECTION_CLASS} .guc-value{white-space:nowrap}.${SECTION_CLASS} .guc-total{margin-top:3px}
            .${SECTION_CLASS} .guc-points{display:block;flex:none;width:14px;height:14px;max-width:none;margin:0 1px;padding:0;border:0;object-fit:contain}
        `;
        (document.head || document.documentElement).appendChild(style);

        style.textContent += '.guc-item-data{display:none!important}';
        const costCSS = style.textContent;
        function updateExtendedStyle() {
            style.textContent = costCSS + (settings.hiddenSignature ?
                '.item-tip-section.s-6 .looter,#tip i.looter,#tip i.looter+br{display:none!important}' : '') +
                (settings.itemIcons ? '.tip-wrapper .item-type{opacity:0}#tip .item-head .head-icons{bottom:0!important}#tip .item-name{min-height:2.5lh}' +
                '.cl-icon.icon-21{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-19px -38px}' +
                '.cl-icon.icon-28{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-335px -119px}' +
                '.cl-icon.icon-29{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-401px -100px}' +
                '.cl-icon.icon-32{background-image:url(https://cronus.margonem.com/img/gui/notyfikacje-sprite.png);background-position:-355px -119px}' : '');
        }
        const escape = value => String(value ?? '').replace(/[&<>"']/g,
            char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
        function readStats(item) {
            const raw = item?.d || item || {};
            const parsed = Object.fromEntries(String(raw.stat ?? item?.stat ?? '').split(';').filter(Boolean).map(pair => {
                const separator = pair.indexOf('=');
                return separator < 0 ? [pair, ''] : [pair.slice(0, separator), pair.slice(separator + 1)];
            }));
            return { ...(item?._cachedStats || {}), ...(raw._cachedStats || {}), ...parsed };
        }
        const hasFlag = (stats, key) => Object.hasOwn(stats, key) && ![false, undefined, null, 0, '0'].includes(stats[key]);
        const QUALITY = { common:1, unique:10, heroic:100, upgraded:150, legendary:1000 };
        function itemModel(item) {
            const stats = readStats(item), level = Number(stats.lvl), cl = Number(item?.cl ?? item?.d?.cl);
            const rarity = stats.rarity || 'common', upgrade = Number(stats.enhancement_upgrade_lvl ?? 0);
            if (!((cl >= 1 && cl <= 14) || cl === 29) || !Number.isInteger(cl) || !Number.isSafeInteger(level) || level <= 0 || level > 10000 ||
                !Object.hasOwn(QUALITY, rarity) || !Number.isInteger(upgrade) || upgrade < 0 || upgrade > 5 || hasFlag(stats, 'cursed')) return null;
            return { level, rarity, upgrade, extractable: !hasFlag(stats, 'artisan_worthless') };
        }
        function attachModel(item, html) {
            if (!isNI || !item || typeof item !== 'object' || typeof html !== 'string') return html;
            // Bind the cost model to the exact parsed tooltip, including comparison tips.
            // Only validated cost fields are stored; native HTML remains untouched.
            html = html.replace(/<span class="guc-item-data"[^>]*><\/span>/g, '');
            return html + '<span class="guc-item-data" hidden aria-hidden="true" data-guc="' + escape(JSON.stringify(itemModel(item))) + '"></span>';
        }
        function transformTip(item, html) {
            if (!item || typeof html !== 'string') return html;
            const stats = readStats(item);
            if (settings.legendaryInfo && stats.rarity === 'legendary' && stats.loot) {
                const [nick, , count, timestamp, monster] = String(stats.loot).split(',');
                const group = Number(count) === 2 ? ' wraz z ziomeczkiem' :
                    Number(count) > 2 ? ' w ' + Number(count) + '-osobowej drużynie' : '';
                const time = window.ut_fulltime?.(Number(timestamp)) || new Date(Number(timestamp) * 1000).toLocaleString('pl-PL');
                const text = 'W dniu ' + time + ' został(a) pokonany(a) ' + monster + ' przez ' + nick + group;
                html = html.replace(/(<i[^>]*\blooter[^>]*>)([\s\S]*?)(<\/i>)/,
                    (_, open, old, close) => open + escape(text) + close);
            }
            const cl = Number(item.cl);
            if (settings.essenceValue && ((cl > 0 && cl < 15) || cl === 29) && Number(stats.lvl) >= 20 &&
                !('cursed' in stats) && !('artisan_worthless' in stats) && item.salvageItems != null) {
                html = html.replace(/(<div[^>]*class="[^"]*\bitem-name\b[^"]*"[^>]*>.*?)(<\/div>)/,
                    (_, name, end) => name + ' [' + escape(item.salvageItems) + '] ' + end);
            }
            const hero = isNI ? window.Engine?.hero?.d : window.hero;
            const hp = Number(hero?.maxhp ?? hero?.warrior_stats?.maxhp);
            if (hp > 0 && settings.percentToHeal && Number(stats.perheal) > 0) {
                html = html.replace(/Leczy <span class="damage">(\d+%)<\/span> życia/g,
                    `Leczy <span class="damage">$1 (${Math.floor(Number(stats.perheal) / 100 * hp)})</span> życia`);
            }
            if (hp > 0 && settings.healToPercent && Number(stats.leczy) > 0) {
                html = html.replace(/Leczy <span class="damage">(.+?)<\/span> punktów życia/g,
                    `Leczy <span class="damage">$1 (${(Number(stats.leczy) / hp * 100).toFixed(0)}%)</span> życia`);
            }
            if (settings.itemIcons) {
                const flags = ['artisan_worthless','permbound','soulbound','binds','noauction','nodepo','nodepoclan'].filter(key => key in stats);
                const icons = (Number.isInteger(cl) ? [String(cl)] : []).concat(flags)
                    .map(key => '<div class="cl-icon icon-' + key + '"></div>').join('');
                html = html.replace('<div class="head-icons">', '$&' + icons);
            }
            return html;
        }
        function installParser() {
            if (disposed) return;
            const owner = isNI ? window.MargoTipsParser : window;
            const name = isNI ? 'getTip' : 'itemTip';
            if (!owner || typeof owner[name] !== 'function' || hooks.some(hook => hook.owner === owner && hook.name === name)) return;
            const original = owner[name];
            function wrapped(...args) {
                const result = Reflect.apply(original, this, args);
                if (disposed) return result;
                try { return attachModel(args[0], transformTip(args[0], result)); }
                catch (error) { console.error('[Koszty ulepszeń]', error); return result; }
            }
            try { owner[name] = wrapped; } catch { return; }
            if (owner[name] === wrapped) hooks.push({owner, name, original, wrapped});
        }

        const host = document.createElement('div');
        host.id = 'gogatki-item-tips';
        host.style.cssText = 'all:initial;display:block;position:fixed;z-index:2147483000;';
        const root = host.attachShadow({mode:'open'});
        const fields = [
            ['costs', 'Koszty kolejnych ulepszeń (NI)'],
            ['extractionValue', 'Punkty po ekstrakcji ulepszeń (NI)'],
            ['hiddenSignature', 'Usuń podpis z legendy'],
            ['legendaryInfo', 'Godzina i grupa zdobycia legendy'],
            ['essenceValue', 'Wartość esencji z rozbicia'],
            ['percentToHeal', 'Leczenie procentowe jako punkty życia'],
            ['healToPercent', 'Punkty leczenia jako procent życia'],
            ['itemIcons', 'Ikony przedmiotów']
        ];
        root.innerHTML = `<style>
            :host{all:initial;color-scheme:dark}*{box-sizing:border-box;text-shadow:none}[hidden]{display:none!important}
            .panel{width:242px;max-width:100vw;font:12px/1.4 Arial,sans-serif;color:#c7d0d9;background:#171b20;border:1px solid #668298;border-radius:4px;overflow:hidden}
            header{height:28px;display:flex;align-items:center;justify-content:space-between;background:#252b31;cursor:move;touch-action:none;user-select:none}
            strong{padding-left:8px;color:#12c9bd}.gear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:3px;border:0;background:#252b31;color:#12c9bd;cursor:pointer}.gear svg{display:block;pointer-events:none}
            main{padding:8px;max-height:calc(100vh - 32px);overflow:auto}.options{display:grid;gap:8px;margin-top:8px}label{display:flex;align-items:center;gap:7px;cursor:pointer}
            input[type=checkbox]{appearance:none;display:grid;place-content:center;flex:none;width:14px;height:14px;margin:0;padding:0;background:#171b20;border:1px solid #668298;border-radius:2px}
            input[type=checkbox]:checked:after{content:'';width:7px;height:4px;border:solid #12c9bd;border-width:0 0 2px 2px;transform:rotate(-45deg)}
            :focus-visible{outline:2px solid #12c9bd;outline-offset:1px}small{font-size:11px;line-height:1.4;color:#b1c0cb}
            .collapsed{width:var(--tile);height:var(--tile)}.collapsed header,.collapsed .gear{width:100%;height:100%}.collapsed strong,.collapsed main{display:none}
        </style><section class="panel" aria-label="Koszty ulepszeń i Extended Item Tip"><header><strong>Koszty ulepszeń</strong><button type="button" class="gear" aria-label="Opcje dymków przedmiotów" title="LPM: rozwiń lub zwiń do docku · PPM: zwiń"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 2.4 4.8 5.3.8-3.9 3.8.9 5.3L9 17.2l-4.7 2.5.9-5.3-3.9-3.8 5.3-.8L9 5Z"/><circle cx="18" cy="5" r="4"/><path d="m17 4 1-1v4m-1 0h2"/></svg></button></header><main><small>Koszty ulepszenia i wartość po ekstrakcji${isNI ? '' : ' (koszty dostępne na NI)'}</small><div class="options">${fields.map(([key,label]) => `<label><input type="checkbox" data-key="${key}">${label}</label>`).join('')}</div></main></section>`;
        document.body.append(host);
        function placePanel() {
            if (window.__gogatkiTileDock?.isDocked(host)) return;
            const box = host.getBoundingClientRect();
            settings.right = Math.max(0, Math.min(settings.right, window.innerWidth - box.width));
            settings.top = Math.max(0, Math.min(settings.top, window.innerHeight - box.height));
            host.style.right = settings.right + 'px'; host.style.top = settings.top + 'px';
        }
        function renderPanel() {
            const size = document.querySelector('#gogatek-panel')?.shadowRoot?.querySelector('.launcher')?.getBoundingClientRect().height || 28;
            host.style.setProperty('--tile', size + 'px');
            root.querySelector('.panel').classList.toggle('collapsed', settings.collapsed);
            root.querySelector('.gear').setAttribute('aria-expanded', String(!settings.collapsed));
            placePanel();
        }
        for (const input of root.querySelectorAll('input')) {
            const name = input.dataset.key; input.checked = settings[name];
            if (['costs','extractionValue'].includes(name) && !isNI) input.disabled = true;
            input.addEventListener('change', () => {
                settings[name] = input.checked; save(); updateExtendedStyle();
                document.querySelectorAll(TIP_SELECTOR).forEach(updateTip);
            });
        }
        const gear = root.querySelector('.gear'), header = root.querySelector('header');
        let drag, moved = false;
        gear.addEventListener('click', () => {
            if (moved) return;
            settings.collapsed = !settings.collapsed;
            renderPanel(); save();
        });
        gear.addEventListener('contextmenu', event => {event.preventDefault();settings.collapsed = !settings.collapsed;renderPanel();save();});
        header.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            moved = false; drag = {x:event.clientX,y:event.clientY,right:settings.right,top:settings.top};
            if (!gear.contains(event.target)) header.setPointerCapture(event.pointerId);
        });
        header.addEventListener('pointermove', event => {
            if (!drag) return;
            const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
            if (!moved && Math.hypot(dx,dy) < 4) return;
            moved = true; header.setPointerCapture(event.pointerId);
            settings.right = drag.right - dx; settings.top = drag.top + dy; placePanel();
        });
        function endDrag() {if (drag) {drag = null;save();}}
        for (const event of ['pointerup','pointercancel','lostpointercapture']) header.addEventListener(event, endDrag);
        function resizePanel() {renderPanel();save();}
        window.addEventListener('resize', resizePanel);
        renderPanel(); updateExtendedStyle(); save();

        // Point factors and extraction values match the Ulepszarka item tooltip
        // in margolab-lokalne.user.js, bundle item-enhancer a8598538f9a17b1f.
        // The adapter uses item metadata; it never requests or performs an upgrade.
        function calcCosts(model) {
            const base = (model.level + 180) * QUALITY[model.rarity];
            const cumulative = [1, 2.1, 3.4, 5, 7].map(multiplier => Math.round(base * multiplier));
            const points = cumulative.map((value, index) => value - (cumulative[index - 1] || 0));
            const spent = cumulative[model.upgrade - 1] || 0;
            return { points, spent, remaining: points.slice(model.upgrade).reduce((sum, value) => sum + value, 0), extraction: Math.floor(spent * 0.75) };
        }
        const format = value => value.toLocaleString('pl-PL', { useGrouping: true }).replace(/\s/g, ' ');
        // Same native point graphics and rarity mapping as Margolab's item tooltip.
        const POINT_ICONS = { common:'comm', unique:'uniq', heroic:'hero', upgraded:'uniq', legendary:'lege' };
        function makeSection(model, costs) {
            if (!(settings.costs && model.upgrade < 5) && !(settings.extractionValue && model.extractable && costs.extraction > 0)) return null;
            const section = document.createElement('div');
            section.className = 'item-tip-section ' + SECTION_CLASS;
            section.dataset.level = String(model.level); section.dataset.upgrade = String(model.upgrade); section.dataset.rarity = model.rarity;
            section.dataset.model = JSON.stringify([model, settings.costs, settings.extractionValue]);
            const heading = document.createElement('div'); heading.className = 'guc-heading';
            heading.textContent = 'Koszt ulepszeń:'; if (settings.costs && model.upgrade < 5) section.append(heading);
            function row(label, value, total = false, hint = '') {
                const element = document.createElement('div'); element.className = 'guc-row' + (total ? ' guc-total' : '');
                if (/^\+\d/.test(label)) element.classList.add('guc-step');
                if (hint) element.title = hint;
                const name = document.createElement('span'); name.className = 'guc-label'; name.textContent = label;
                const number = document.createElement('span'); number.className = 'guc-value'; number.textContent = format(value);
                const point = document.createElement('img');
                const imageRoot = typeof window.CFG?.a_ipath === 'string' && window.CFG.a_ipath.trim() ? window.CFG.a_ipath : 'https://micc.garmory-cdn.cloud/';
                point.src = imageRoot.replace(/\/?$/, '/') + `obrazki/itemy/upg/${POINT_ICONS[model.rarity]}_enh_ball.gif`;
                point.className = 'guc-points'; point.alt = ''; point.title = 'Punkty ulepszania';
                point.width = point.height = 14; point.draggable = false; point.setAttribute('aria-hidden','true');
                element.append(name, point, number); section.append(element);
            }
            if (settings.costs && model.upgrade < 5) {
                for (let index = model.upgrade; index < 5; index++) {
                    const cumulative = costs.points.slice(0, index + 1).reduce((sum, value) => sum + value, 0);
                    row(`+${index + 1}`, cumulative, false, `Łączny koszt od +0 do +${index + 1}: ${format(cumulative)} pkt. Od obecnego +${model.upgrade}: ${format(cumulative - costs.spent)} pkt. (pełne stopnie).`);
                }
                if (model.upgrade > 0) row(`Do +5 z +${model.upgrade}:`, costs.remaining, true,
                    'Suma dla całych pozostałych stopni. Nie odejmuje niepotwierdzonego postępu w bieżącym stopniu.');
            }
            if (settings.extractionValue && model.extractable && costs.extraction > 0) {
                row('Po ekstrakcji:', costs.extraction, true, '75% punktów wydanych na osiągnięte stopnie ulepszenia.');
            }
            return section;
        }
        function fallbackModel(wrapper, content) {
            const level = Number(content.querySelector('.tip-item-stat-lvl.level-required')?.textContent.match(/poziom:\s*(\d+)/i)?.[1]);
            if (!Number.isSafeInteger(level) || level <= 0 || level > 10000 || content.querySelector('.tip-item-stat-cursed')) return null;
            const rarityNode = content.querySelector('.tip-item-stat-rarity.item-rarity');
            const types = { 't-leg':'legendary', 't-uni':'unique', 't-her':'heroic', 't-upg':'upgraded', 't-nor':'common' };
            const rarity = types[wrapper.getAttribute('data-item-type')] || Object.keys(QUALITY).find(key => rarityNode?.classList.contains(key)) ||
                (/legendarny/i.test(rarityNode?.textContent || '') ? 'legendary' : null);
            if (!rarity) return null;
            const name = content.querySelector('.item-name')?.textContent || '';
            const upgrade = Number(/(?:^|\s)\+([0-5])(?:\b|$)/.exec(name)?.[1] || 0);
            return { level, rarity, upgrade, extractable: !content.querySelector('.tip-item-stat-artisan_worthless') };
        }
        function updateTip(wrapper) {
            const content = wrapper.querySelector('.content'); if (!content) return;
            const existing = content.querySelector(':scope > .' + SECTION_CLASS);
            if (content.querySelector('.ml-enhance-costs')) { existing?.remove(); return; }
            if (!isNI || wrapper.getAttribute('data-type') !== 't_item' || (!settings.costs && !settings.extractionValue)) { existing?.remove(); return; }
            const marker = content.querySelector('.guc-item-data'); let model;
            if (marker) {
                try {
                    const value = JSON.parse(marker.getAttribute('data-guc'));
                    if (value && Number.isSafeInteger(value.level) && value.level > 0 && value.level <= 10000 && Object.hasOwn(QUALITY, value.rarity) &&
                        Number.isInteger(value.upgrade) && value.upgrade >= 0 && value.upgrade <= 5 && typeof value.extractable === 'boolean') model = value;
                } catch {}
            } else model = fallbackModel(wrapper, content);
            if (!model) { existing?.remove(); return; }
            const signature = JSON.stringify([model, settings.costs, settings.extractionValue]);
            const costs = calcCosts(model), section = existing?.dataset.model === signature ? existing : makeSection(model, costs);
            if (!section) { existing?.remove(); return; }
            if (section === existing) return;
            if (existing) existing.replaceWith(section);
            else {
                const before = [...content.querySelectorAll(':scope > .item-tip-section')].find(part =>
                    part.querySelector('.tip-item-stat-permbound, .tip-item-stat-soulbound, .tip-item-stat-lvl.level-required') ||
                    /Wymagana profesja|Wymagany poziom|Związany z właścicielem/i.test(part.textContent));
                content.insertBefore(section, before || null);
            }
        }

        const observer = new window.MutationObserver(mutations => {
            const wrappers = new Set();
            for (const mutation of mutations) {
                const target = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
                if (target?.closest('.' + SECTION_CLASS)) continue;
                const wrapper = target?.closest(TIP_SELECTOR);
                if (wrapper) wrappers.add(wrapper);
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    if (node.matches(TIP_SELECTOR)) wrappers.add(node);
                    node.querySelectorAll(TIP_SELECTOR).forEach(tip => wrappers.add(tip));
                }
            }
            wrappers.forEach(wrapper => { if (wrapper.isConnected) updateTip(wrapper); });
        });
        function destroy(event) {
            if (event?.persisted) return;
            disposed = true;
            observer.disconnect();
            window.clearInterval(parserTimer);
            for (const { owner, name, original, wrapped } of hooks) {
                if (owner[name] === wrapped) owner[name] = original;
            }
            window.removeEventListener('resize', resizePanel);
            host.remove();
            document.querySelectorAll('.' + SECTION_CLASS + ',.guc-item-data').forEach(section => section.remove());
            style.remove();
            window.removeEventListener('pagehide', destroy);
            if (window[INSTANCE]?.destroy === destroy) delete window[INSTANCE];
        }
        window[INSTANCE] = { destroy };
        installParser();
        const parserTimer = window.setInterval(installParser, 500);
        document.querySelectorAll(TIP_SELECTOR).forEach(updateTip);
        observer.observe(document.body, {
            childList: true, subtree: true, characterData: true, attributes: true,
            attributeFilter: ['data-type', 'data-item-type', 'data-guc', 'class', 'style']
        });
        window.addEventListener('pagehide', destroy);
    }
});
