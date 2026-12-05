(() => {
  if (customElements.get('koharu-live2d')) return;

  let runtime;
  function loadWidget(base) {
    runtime ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `${base}vendor/l2d-widget-0.1.1.min.js`;
      script.onload = () => resolve(window.L2D_WIDGET);
      script.onerror = () => reject(new Error('Unable to load l2d-widget'));
      document.head.append(script);
    }).catch(error => { runtime = undefined; throw error; });
    return runtime;
  }

  class KoharuLive2D extends HTMLElement {
    connectedCallback() {
      if (this.cleanup) return;
      const { base } = this.dataset;
      const messages = JSON.parse(this.dataset.messages);
      const taps = JSON.parse(this.dataset.taps);
      const controller = new AbortController();
      const { signal } = controller;
      const themeRoot = document.documentElement;
      const compact = matchMedia('(max-width: 650px)');
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      const characterForTheme = () => themeRoot.classList.contains('dark') ? 'haruto' : 'koharu';
      let widget, requestedCharacter, requestedCompact, updating = false;
      const needsRefresh = () => requestedCharacter !== characterForTheme() || requestedCompact !== compact.matches;

      const dispose = async () => {
        const previous = widget;
        widget = undefined;
        await previous?.destroy();
      };

      const syncTheme = async () => {
        if (signal.aborted || updating || !needsRefresh()) return;
        const character = requestedCharacter = characterForTheme();
        const small = requestedCompact = compact.matches;
        updating = true;
        delete this.dataset.ready;
        delete this.dataset.character;

        try {
          const { createWidget } = await loadWidget(base);
          // Version 0.1.1 can stall in switchModel during renderer teardown.
          await dispose();
          if (signal.aborted || needsRefresh()) return;

          const canvases = new Set(document.querySelectorAll('canvas'));
          const index = character === 'koharu' ? 0 : 1;
          const next = createWidget({
            model: {
              path: `${base}${character}/runtime/${character}.model3.json`,
              volume: 0,
              tips: {
                welcomeMessage: [messages[index]],
                messages: [taps[index]],
                offset: { y: 12 },
              },
            },
            position: 'bottom-right',
            size: small ? { width: 144, height: 167 } : { width: 216, height: 250 },
            transitionType: 'fade',
            transitionDuration: reducedMotion.matches ? 0 : 120,
            menus: { items: [], style: { display: 'none' } },
            statusBar: { style: { display: 'none' } },
          });
          widget = next;

          const canvas = [...document.querySelectorAll('canvas')].find(node => !canvases.has(node));
          canvas.parentElement.style.marginRight = small ? '3.5rem' : '4.5rem';
          canvas.setAttribute('aria-label', 'Koharu & Haruto Live2D');
          next.l2d.on('loaded', () => {
            if (signal.aborted || widget !== next || needsRefresh()) return;
            this.dataset.character = character;
            this.dataset.ready = 'true';
          });
          canvas.addEventListener('pointerup', () => {
            if (widget === next && this.dataset.ready) void next.l2d.playMotion('Tap', undefined, 3);
          });
        } catch (error) {
          console.warn('Koharu & Haruto Live2D unavailable', error);
        } finally {
          updating = false;
          if (needsRefresh()) void syncTheme();
        }
      };

      const observer = new MutationObserver(() => void syncTheme());
      observer.observe(themeRoot, { attributes: true, attributeFilter: ['class'] });
      compact.addEventListener('change', syncTheme, { signal });
      this.cleanup = () => {
        controller.abort();
        observer.disconnect();
        delete this.dataset.ready;
        delete this.dataset.character;
        void dispose().catch(error => console.warn('Unable to release Live2D', error));
      };
      void syncTheme();
    }

    disconnectedCallback() { this.cleanup?.(); this.cleanup = undefined; }
  }

  customElements.define('koharu-live2d', KoharuLive2D);
})();
