// Local, opt-in measurement of the whole game page. No game requests or addon toggles.
GogatkiPerformanceRuntime.register({
  apiVersion: 1,
  create({ getContext = () => ({}), readValue = (_key, fallback) => fallback, writeValue = () => {} } = {}) {
    const w = unsafeWindow, doc = w.document, version = '1.0.0';
    if (w.__gogatkiPerformance) return w.__gogatkiPerformance;
    const root = doc.getElementById('gogatek-panel')?.shadowRoot, footer = root?.querySelector('footer');
    if (!footer) throw Error('Brak panelu Gogatków.');
    const previousKey = 'gogatki:performance:last:v1';
    let disposed = false, measuring = null, toolsBusy = false, resultTimer = null;
    const host = doc.createElement('div');
    host.style.cssText = 'display:inline-block;position:relative;margin-left:4px';
    const trigger = doc.createElement('button');
    trigger.type = 'button'; trigger.className = 'refresh-list'; trigger.dataset.gogatkiTools = 'true';
    trigger.textContent = 'Narzędzia'; trigger.title = 'Pomiar płynności gry i diagnostyka';
    trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', 'gogatki-tools-menu');
    const menu = doc.createElement('div');
    menu.id = 'gogatki-tools-menu'; menu.hidden = true; menu.setAttribute('role', 'group'); menu.setAttribute('aria-label', 'Narzędzia Gogatków');
    menu.style.cssText = 'position:absolute;left:0;bottom:calc(100% + 4px);width:210px;padding:4px;background:#171b20;border:1px solid #668298;border-radius:4px;box-shadow:0 3px 12px #0008;z-index:2;box-sizing:border-box';
    const button = doc.createElement('button');
    button.type = 'button'; button.className = 'refresh-list'; button.dataset.gogatkiPerformance = 'true';
    button.textContent = 'Sprawdź płynność gry';
    button.title = 'Przez 20 sekund poruszaj się lub walcz. Zapisuje lokalny raport całej gry i porównuje z poprzednim pomiarem. Esc: anuluj.';
    button.style.cssText = 'display:block;width:100%;margin:0;padding:6px 7px;text-align:left;white-space:normal';
    menu.append(button); host.append(trigger, menu); footer.insertBefore(host, footer.querySelector('.apply'));
    const notice = doc.createElement('div');
    notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
    notice.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:#171b20;color:#c7d0d9;border:1px solid #668298;padding:8px 12px;border-radius:4px;font:12px Arial;text-shadow:none;max-width:90vw';
    function show(text) { notice.textContent = text; if (!notice.isConnected) doc.body.append(notice); }
    function close(focus = false) { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); if (focus) trigger.focus(); }
    function open() {
      menu.style.position = 'absolute'; menu.style.marginTop = '0'; menu.hidden = false;
      if (menu.getBoundingClientRect().top < Math.max(0, footer.closest('section')?.getBoundingClientRect().top || 0)) { menu.style.position = 'static'; menu.style.marginTop = '4px'; }
      trigger.setAttribute('aria-expanded', 'true'); button.focus();
    }
    function setBusy(value) { toolsBusy = !!value; trigger.disabled = toolsBusy; for (const action of menu.querySelectorAll('button')) action.disabled = toolsBusy; }
    const onOutside = event => { if (!event.composedPath().includes(host)) close(); };
    trigger.addEventListener('click', () => menu.hidden ? open() : close());
    trigger.addEventListener('keydown', event => { if (event.key === 'ArrowDown') { event.preventDefault(); open(); } });
    host.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { event.preventDefault(); event.stopPropagation(); close(true); } });
    host.addEventListener('focusout', event => { if (!host.contains(event.relatedTarget)) close(); });
    doc.addEventListener('pointerdown', onOutside, true);
    const tools = Object.freeze({ host, trigger, menu, close, setBusy, get busy() { return toolsBusy; } });
    const round = value => Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
    function url(value) {
      if (!value) return null;
      try { const result = new w.URL(value, w.location.href); return /^https?:$/.test(result.protocol) ? (result.origin + result.pathname).slice(0, 350) : result.protocol; }
      catch { return String(value).split(/[?#]/)[0].slice(0, 200); }
    }
    function text(value) { return String(value || '').replace(/https?:\/\/[^\s)]+/g, match => url(match)).slice(0, 1600); }
    function snapshot() {
      let context = {};
      try { context = getContext() || {}; } catch {}
      const activeModules = Array.isArray(context.modules) ? context.modules.slice(0, 100).map(mod => {
        let version = null;
        try { const value = new w.URL(mod.url).searchParams.get('v'); if (/^[\w.-]{1,60}$/.test(value || '')) version = value; } catch {}
        return { id: mod.id, name: mod.name, enabled: mod.enabled === true, running: mod.running === true, version, source: url(mod.url) };
      }) : [];
      const lock = w.Engine?.lock || w.g?.lock;
      let battle = null;
      try { battle = typeof lock?.check === 'function' ? !!lock.check('battle') : !!w.g?.battle; } catch {}
      return {
        gogatkiVersion: context.version || null, interface: w.Engine ? 'NI' : w.g ? 'SI' : 'unknown',
        viewport: { width: w.innerWidth, height: w.innerHeight, pixelRatio: w.devicePixelRatio || 1 },
        battle, modules: activeModules, themeEnabled: doc.documentElement.getAttribute('data-cyberpunk-ni') === 'on',
        integrations: { gargonem: !!w.Gargonem, maddonz: !!w.MaddonzAPI },
        scripts: [...new Set([...doc.querySelectorAll('script[src]')].map(script => url(script.src)).filter(Boolean))].slice(0, 80),
        dom: { elements: doc.getElementsByTagName('*').length, canvases: doc.getElementsByTagName('canvas').length }
      };
    }
    function frames(gaps) {
      const sorted = [...gaps].sort((a, b) => a - b), total = gaps.reduce((sum, gap) => sum + gap, 0);
      const percentile = fraction => sorted.length ? round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]) : null;
      return { samples: gaps.length, fps: total > 0 ? round(gaps.length * 1000 / total) : null,
        medianGapMs: percentile(.5), p95GapMs: percentile(.95), p99GapMs: percentile(.99), maxGapMs: round(sorted.at(-1)),
        gapsOver50ms: gaps.filter(gap => gap > 50).length, gapsOver100ms: gaps.filter(gap => gap > 100).length };
    }
    function download(report) {
      const objectUrl = w.URL.createObjectURL(new w.Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
      const link = doc.createElement('a'); link.href = objectUrl; link.download = 'gogatki-plynnosc.json';
      doc.body.append(link); link.click(); link.remove();
      w.setTimeout(() => w.URL.revokeObjectURL(objectUrl), 10000);
    }
    function measure(durationMs) {
      let finish;
      const promise = new Promise((resolve, reject) => {
        // Take potentially expensive DOM/context snapshots outside the measured interval.
        const start = snapshot(), gaps = [], buckets = [], tasks = [], animations = [], errors = [], observers = [];
        const report = { schema: 1, kind: 'gogatki-game-performance', version, createdAt: new Date().toISOString(),
          browser: { userAgent: w.navigator.userAgent, hardwareConcurrency: w.navigator.hardwareConcurrency || null, deviceMemoryGb: w.navigator.deviceMemory || null },
          requestedDurationMs: durationMs, start, capabilities: { longTasks: false, longAnimationFrames: false, resourceTiming: typeof w.performance.getEntriesByType === 'function' } };
        const started = w.performance.now();
        let ended = false, previous = null, visible = !doc.hidden, visibleSince = started, visibleMs = 0, hiddenCount = doc.hidden ? 1 : 0;
        let taskCount = 0, taskDuration = 0, blockingDuration = 0, animationCount = 0, errorCount = 0;
        let frame = null, timer = null, bucketStart = 0, bucketGaps = [];
        const elapsed = () => visibleMs + (visible ? w.performance.now() - visibleSince : 0);
        function bucket() {
          const end = elapsed();
          if (end > bucketStart) buckets.push({ startMs: round(bucketStart), durationMs: round(end - bucketStart), ...frames(bucketGaps) });
          bucketStart = end; bucketGaps = [];
        }
        function onVisibility() {
          if (visible && doc.hidden) { visibleMs += w.performance.now() - visibleSince; visible = false; hiddenCount++; }
          else if (!visible && !doc.hidden) { visibleSince = w.performance.now(); visible = true; }
          previous = null;
        }
        function onError(event) {
          errorCount++;
          if (errors.length >= 30) return;
          const error = event.error || event.reason;
          errors.push({ atMs: round(elapsed()), message: text(event.message || error?.message || error), source: url(event.filename), stack: text(error?.stack) });
        }
        function observe(type, consume) {
          let observer;
          try {
            if (!w.PerformanceObserver || (w.PerformanceObserver.supportedEntryTypes && !w.PerformanceObserver.supportedEntryTypes.includes(type))) return;
            observer = new w.PerformanceObserver(list => { if (!ended) consume(list.getEntries()); });
            observer.observe({ type, buffered: false }); observers.push({ observer, consume });
            if (type === 'longtask') report.capabilities.longTasks = true;
            if (type === 'long-animation-frame') report.capabilities.longAnimationFrames = true;
          } catch { observer?.disconnect(); }
        }
        observe('longtask', entries => {
          for (const entry of entries) {
            if (entry.startTime < started) continue;
            taskCount++; taskDuration += entry.duration; blockingDuration += Math.max(0, entry.duration - 50);
            if (tasks.length < 100) tasks.push({ startMs: round(entry.startTime - started), durationMs: round(entry.duration) });
          }
        });
        observe('long-animation-frame', entries => {
          for (const entry of entries) {
            if (entry.startTime < started) continue;
            animationCount++;
            if (animations.length < 60) animations.push({ startMs: round(entry.startTime - started), durationMs: round(entry.duration), blockingDurationMs: round(entry.blockingDuration),
              scripts: [...(entry.scripts || [])].slice(0, 20).map(script => ({ source: url(script.sourceURL), function: text(script.sourceFunctionName),
                durationMs: round(script.duration), forcedLayoutMs: round(script.forcedStyleAndLayoutDuration), invoker: text(script.invokerType) })) });
          }
        });
        const onEscape = event => { if (event.key === 'Escape') finish(true); };
        doc.addEventListener('visibilitychange', onVisibility);
        doc.addEventListener('keydown', onEscape, true);
        w.addEventListener('error', onError); w.addEventListener('unhandledrejection', onError);
        function tick(timestamp) {
          if (ended) return;
          if (visible && !doc.hidden) {
            if (previous !== null && timestamp > previous) { const gap = timestamp - previous; gaps.push(gap); bucketGaps.push(gap); }
            previous = timestamp;
          } else previous = null;
          frame = w.requestAnimationFrame(tick);
        }
        finish = cancelled => {
          if (ended) return;
          // Drain queued observer entries before disconnecting.
          for (const { observer, consume } of observers) { try { consume(observer.takeRecords()); } catch {} observer.disconnect(); }
          ended = true;
          w.cancelAnimationFrame(frame); w.clearInterval(timer);
          doc.removeEventListener('visibilitychange', onVisibility); doc.removeEventListener('keydown', onEscape, true);
          w.removeEventListener('error', onError); w.removeEventListener('unhandledrejection', onError);
          if (cancelled) { resolve(null); return; }
          try {
            bucket();
            report.visibleDurationMs = round(elapsed()); report.wallDurationMs = round(w.performance.now() - started);
            report.hiddenCount = hiddenCount; report.complete = report.visibleDurationMs >= durationMs - 20 && gaps.length > 1;
            report.frames = frames(gaps); report.timeline = buckets;
            report.longTasks = { count: taskCount, totalDurationMs: round(taskDuration), blockingDurationMs: round(blockingDuration), entries: tasks, truncated: taskCount > tasks.length };
            report.longAnimationFrames = { count: animationCount, entries: animations, truncated: animationCount > animations.length };
            report.errors = { count: errorCount, entries: errors, truncated: errorCount > errors.length };
            const sources = new Map();
            for (const animation of animations) for (const script of animation.scripts) {
              const key = script.source || '(brak źródła w API przeglądarki)';
              if (!sources.has(key)) sources.set(key, { source: key, samples: 0, durationMs: 0, forcedLayoutMs: 0 });
              const item = sources.get(key); item.samples++; item.durationMs += script.durationMs || 0; item.forcedLayoutMs += script.forcedLayoutMs || 0;
            }
            report.scriptSamples = [...sources.values()].map(item => ({ ...item, durationMs: round(item.durationMs), forcedLayoutMs: round(item.forcedLayoutMs) })).sort((a, b) => b.durationMs - a.durationMs);
            let resources = [];
            try { resources = w.performance.getEntriesByType('resource').filter(entry => entry.startTime >= started); } catch {}
            report.resources = { count: resources.length, entries: resources.slice(0, 100).map(entry => ({ source: url(entry.name), initiator: entry.initiatorType,
              durationMs: round(entry.duration), transferBytes: entry.transferSize, status: entry.responseStatus || null })), truncated: resources.length > 100 };
            report.end = snapshot();
            report.notes = ['Pomiar obejmuje całą stronę gry z aktualnie działającymi dodatkami.', 'Czasy skryptów pochodzą z próbek długich klatek; nie są pełnym pomiarem CPU każdego dodatku.', 'Zasoby sieciowe obejmują Resource Timing; wiadomości WebSocket nie są mierzone.'];
            if (hiddenCount) report.notes.push('FPS pomija czas ukrycia karty; długie zadania obejmują cały czas pomiaru.');
            resolve(report);
          } catch (error) { reject(error); }
        };
        frame = w.requestAnimationFrame(tick);
        timer = w.setInterval(() => {
          if (elapsed() - bucketStart >= 1000) bucket();
          show(doc.hidden ? 'Pomiar płynności wstrzymany — wróć do karty gry. Esc: anuluj.' : `Pomiar płynności: ${Math.max(0, Math.ceil((durationMs - elapsed()) / 1000))} s · poruszaj się lub walcz · Esc: anuluj`);
          if (elapsed() >= durationMs || w.performance.now() - started > durationMs + 60000) finish(false);
        }, 250);
      });
      return { promise, cancel: () => finish?.(true) };
    }
    function summary(report) { return { schema: 1, createdAt: report.createdAt, visibleDurationMs: report.visibleDurationMs, hiddenCount: report.hiddenCount, frames: report.frames,
      longTasks: { count: report.longTasks.count, blockingDurationMs: report.longTasks.blockingDurationMs }, errors: { count: report.errors.count }, context: report.start }; }
    function compare(report, previous) {
      if (!report.complete || !Number.isFinite(report.frames.fps) || previous?.schema !== 1 || !Number.isFinite(previous.frames?.fps) || !Array.isArray(previous.context?.modules)) return null;
      const before = new Set(previous.context.modules.filter(mod => mod.running).map(mod => mod.id));
      const after = new Set(report.start.modules.filter(mod => mod.running).map(mod => mod.id));
      return { previous, delta: { fps: round(report.frames.fps - previous.frames.fps), p95GapMs: round(report.frames.p95GapMs - previous.frames.p95GapMs),
        longTasks: report.longTasks.count - previous.longTasks.count, errors: report.errors.count - previous.errors.count },
        modulesStarted: [...after].filter(id => !before.has(id)), modulesStopped: [...before].filter(id => !after.has(id)),
        comparable: !report.hiddenCount && !previous.hiddenCount && report.start.interface === previous.context.interface && report.start.viewport.width === previous.context.viewport?.width && report.start.viewport.height === previous.context.viewport?.height && report.start.viewport.pixelRatio === previous.context.viewport?.pixelRatio && Math.abs(report.visibleDurationMs - previous.visibleDurationMs) <= 1000,
        note: 'Różne sceny, walki i obciążenie komputera wpływają na wynik. Porównanie nie przypisuje przyczyny pojedynczemu dodatkowi.' };
    }
    async function start({ durationMs = 20000, saveFile = true } = {}) {
      if (disposed || measuring || toolsBusy) return null;
      durationMs = Math.max(250, Math.min(60000, Number(durationMs) || 20000));
      close(); setBusy(true); w.clearTimeout(resultTimer);
      root.querySelector('section header button[aria-label="Zamknij"]')?.click();
      show(`Pomiar płynności: ${Math.ceil(durationMs / 1000)} s · poruszaj się lub walcz · Esc: anuluj`);
      try {
        measuring = measure(durationMs);
        const report = await measuring.promise;
        if (!report || disposed) { notice.remove(); return null; }
        let previous = null;
        try { previous = readValue(previousKey, null); } catch {}
        report.comparison = compare(report, previous);
        if (report.complete) { try { writeValue(previousKey, summary(report)); } catch {} }
        if (saveFile) download(report);
        show(`${report.complete ? 'Pomiar zakończony' : 'Pomiar niepełny'} · FPS: ${report.frames.fps ?? '—'} · klatki >50 ms: ${report.frames.gapsOver50ms}${saveFile ? ' · raport zapisany' : ''}`);
        resultTimer = w.setTimeout(() => notice.remove(), 8000);
        return report;
      } catch (error) {
        if (!disposed) show('Nie udało się wykonać pomiaru płynności.');
        console.warn('[Gogatki: płynność]', error); return null;
      } finally { measuring = null; if (!disposed) setBusy(false); }
    }
    function destroy() {
      if (disposed) return; disposed = true; measuring?.cancel(); w.clearTimeout(resultTimer);
      doc.removeEventListener('pointerdown', onOutside, true); w.removeEventListener('pagehide', destroy);
      notice.remove(); host.remove(); if (w.__gogatkiPerformance === api) delete w.__gogatkiPerformance;
    }
    const api = Object.freeze({ version, tools, start, cancel: () => measuring?.cancel(), destroy });
    button.addEventListener('click', () => { void start(); });
    w.addEventListener('pagehide', destroy, { once: true }); w.__gogatkiPerformance = api;
    w.dispatchEvent(new w.Event('gogatki-performance-ready'));
    return api;
  }
});
