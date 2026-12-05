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
      const bubble = this.querySelector('[data-live2d-message]');
      if (!bubble) return;

      const { base } = this.dataset;
      const messages = JSON.parse(this.dataset.messages);
      const taps = JSON.parse(this.dataset.taps);
      const controller = new AbortController();
      const { signal } = controller;
      const themeRoot = document.documentElement;
      const characterForTheme = () => themeRoot.classList.contains('dark') ? 'haruto' : 'koharu';
      let widget, stage, requested, updating = false;

      const dispose = async () => {
        const previous = widget;
        widget = undefined;
        if (stage) {
          // The widget's destroy method removes its stage directly from the body.
          stage.hidden = true;
          document.body.append(stage);
          stage = undefined;
        }
        await previous?.destroy();
      };

      const syncTheme = async () => {
        const character = characterForTheme();
        if (signal.aborted || updating || requested === character) return;
        requested = character;
        updating = true;
        delete this.dataset.ready;
        delete this.dataset.character;

        try {
          const { createWidget } = await loadWidget(base);
          // Version 0.1.1 can stall in switchModel during renderer teardown.
          await dispose();
          if (signal.aborted || character !== characterForTheme()) return;

          const canvases = new Set(document.querySelectorAll('canvas'));
          const next = createWidget({
            model: { path: `${base}${character}/runtime/${character}.model3.json`, volume: 0, tips: false },
            position: 'bottom-right',
            size: { width: 176, height: 204 },
            transitionType: 'fade',
            transitionDuration: 120,
            menus: { items: [], style: { display: 'none' } },
            statusBar: { style: { display: 'none' } },
          });
          widget = next;

          const canvas = [...document.querySelectorAll('canvas')].find(node => !canvases.has(node));
          stage = canvas.parentElement;
          Object.assign(stage.style, { position: 'relative', inset: 'auto', width: '100%', height: 'auto', zIndex: 'auto' });
          Object.assign(canvas.style, { display: 'block', height: 'auto', pointerEvents: 'none', cursor: 'pointer' });
          canvas.setAttribute('aria-label', 'Koharu & Haruto Live2D');
          this.append(stage);

          const index = character === 'koharu' ? 0 : 1;
          next.l2d.on('loaded', () => {
            if (signal.aborted || widget !== next || character !== characterForTheme()) return;
            canvas.style.pointerEvents = 'auto';
            bubble.textContent = messages[index];
            this.dataset.character = character;
            this.dataset.ready = 'true';
          });
          canvas.addEventListener('pointerup', () => {
            void next.l2d.playMotion('Tap', undefined, 3);
            bubble.textContent = taps[index];
          }, { signal });
        } catch (error) {
          console.warn('Koharu & Haruto Live2D unavailable', error);
        } finally {
          updating = false;
          if (requested !== characterForTheme()) void syncTheme();
        }
      };

      const observer = new MutationObserver(() => void syncTheme());
      observer.observe(themeRoot, { attributes: true, attributeFilter: ['class'] });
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
