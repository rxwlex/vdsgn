(() => {
  const containers = document.querySelectorAll('.studio-logo');
  if (!containers.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const svgUrl = (isEn ? '../' : '') + 'assets/ency-logo.svg?v=1';
  const ns = 'http://www.w3.org/2000/svg';

  function cubicBezier(x1, y1, x2, y2) {
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
        const curX = ((ax * t + bx) * t + cx) * t - x;
        const slope = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(slope) < 1e-6) break;
        t -= curX / slope;
      }
      const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
      return ((ay * t + by) * t + cy) * t;
    };
  }
  const easeOut = cubicBezier(0.25, 1, 0.5, 1);
  const easeInOut = cubicBezier(0.76, 0, 0.24, 1);
  const matrixStr = (amp, off) =>
    `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${amp.toFixed(3)} ${off.toFixed(3)}`;

  function createCssGooFilter(id) {
    let defs = document.querySelector('#goo-defs defs');
    if (!defs) {
      const svg = document.createElementNS(ns, 'svg');
      svg.id = 'goo-defs';
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
      defs = document.createElementNS(ns, 'defs');
      svg.appendChild(defs);
      document.body.prepend(svg);
    }
    const filter = document.createElementNS(ns, 'filter');
    filter.id = id;
    filter.setAttribute('x', '-45%');
    filter.setAttribute('y', '-45%');
    filter.setAttribute('width', '190%');
    filter.setAttribute('height', '190%');
    filter.setAttribute('color-interpolation-filters', 'sRGB');

    const blur = document.createElementNS(ns, 'feGaussianBlur');
    blur.setAttribute('in', 'SourceGraphic');
    blur.setAttribute('stdDeviation', '0');
    blur.setAttribute('result', 'blur');

    const matrix = document.createElementNS(ns, 'feColorMatrix');
    matrix.setAttribute('in', 'blur');
    matrix.setAttribute('type', 'matrix');
    matrix.setAttribute('values', matrixStr(1, 0));
    matrix.setAttribute('result', 'goo');

    filter.append(blur, matrix);
    defs.appendChild(filter);
    return { blur, matrix };
  }

  let pageReady = !document.documentElement.classList.contains('is-loading');
  if (!pageReady) {
    window.addEventListener('rise:ready', () => { pageReady = true; }, { once: true });
  }

  fetch(svgUrl)
    .then(r => r.text())
    .then(text => {
      const m = text.match(/d="([^"]+)"/);
      if (!m) return;
      const d = m[1];

      containers.forEach((el, idx) => {
        el.innerHTML =
          `<svg class="ency-logo-svg" viewBox="381 54 880 840" aria-hidden="true">` +
            `<path fill="currentColor" fill-rule="evenodd" d="${d}"/>` +
          `</svg>`;
        el.classList.add('is-ready');

        const trigger = el.closest('.studio-label') || el;
        const header = el.closest('.site-header');

        if (trigger && !trigger.querySelector('.studio-wordmark')) {
          const wm = document.createElement('span');
          wm.className = 'studio-wordmark';
          wm.textContent = '© ency';
          trigger.appendChild(wm);
        }

        let isScrolled = window.scrollY >= 80;
        if (header) header.classList.toggle('is-scrolled', isScrolled);

        if (reduced.matches) {
          window.addEventListener('scroll', () => {
            const want = window.scrollY >= 80;
            if (want !== isScrolled) {
              isScrolled = want;
              if (header) header.classList.toggle('is-scrolled', isScrolled);
            }
          }, { passive: true });
          return;
        }

        const fid = `ency-logo-goo-${idx}`;
        const { blur, matrix } = createCssGooFilter(fid);
        let raf = null;

        function stop() {
          if (raf) { cancelAnimationFrame(raf); raf = null; }
        }

        // Smooth liquid reveal matching display headings (text-motion.js)
        function playReveal() {
          stop();
          const DUR = 1400;
          const t0 = performance.now();
          trigger.style.filter = `url(#${fid})`;
          trigger.style.opacity = '0';

          function frame(now) {
            const p = Math.min((now - t0) / DUR, 1);
            const e = easeOut(p);
            const op = easeInOut(Math.min(1, p * 1.4));
            blur.setAttribute('stdDeviation', (50 * (1 - e)).toFixed(2));
            matrix.setAttribute('values', matrixStr(20 + (1 - 20) * e, -8 * (1 - e)));
            trigger.style.opacity = op.toFixed(3);

            if (p < 1) {
              raf = requestAnimationFrame(frame);
            } else {
              raf = null;
              blur.setAttribute('stdDeviation', '0');
              matrix.setAttribute('values', matrixStr(1, 0));
              trigger.style.filter = '';
              trigger.style.opacity = '';
            }
          }
          raf = requestAnimationFrame(frame);
        }

        // Full zero-point liquid gooey morph between SVG logo <-> © ency on scroll:
        // melts completely to opacity 0 (std 0->42), swaps invisibly at 0, then crystallizes out (std 42->0)
        function morphScrollState(nextScrolled) {
          if (!header || nextScrolled === isScrolled) return;
          isScrolled = nextScrolled;
          stop();

          const OUT_MS = 340;
          const IN_MS = 680;
          const PEAK_STD = 42;
          const PEAK_AMP = 20;
          const PEAK_OFF = -8;
          let swapped = false;
          const t0 = performance.now();

          trigger.style.filter = `url(#${fid})`;

          function step(now) {
            const elapsed = now - t0;
            if (elapsed < OUT_MS) {
              const e = easeInOut(elapsed / OUT_MS);
              blur.setAttribute('stdDeviation', (PEAK_STD * e).toFixed(2));
              matrix.setAttribute('values', matrixStr(1 + (PEAK_AMP - 1) * e, PEAK_OFF * e));
              trigger.style.opacity = (1 - e).toFixed(3);
              raf = requestAnimationFrame(step);
            } else {
              if (!swapped) {
                swapped = true;
                trigger.style.opacity = '0';
                header.classList.toggle('is-scrolled', isScrolled);
              }
              const p = Math.min((elapsed - OUT_MS) / IN_MS, 1);
              const e = easeOut(p);
              const op = easeInOut(Math.min(1, p * 1.45));
              blur.setAttribute('stdDeviation', (PEAK_STD * (1 - e)).toFixed(2));
              matrix.setAttribute('values', matrixStr(PEAK_AMP + (1 - PEAK_AMP) * e, PEAK_OFF * (1 - e)));
              trigger.style.opacity = op.toFixed(3);
              if (p < 1) {
                raf = requestAnimationFrame(step);
              } else {
                raf = null;
                blur.setAttribute('stdDeviation', '0');
                matrix.setAttribute('values', matrixStr(1, 0));
                trigger.style.filter = '';
                trigger.style.opacity = '';
              }
            }
          }
          raf = requestAnimationFrame(step);
        }

        if (pageReady) {
          playReveal();
        } else {
          trigger.style.opacity = '0';
          window.addEventListener('rise:ready', playReveal, { once: true });
        }

        window.addEventListener('scroll', () => {
          const want = window.scrollY >= 80;
          if (want !== isScrolled) morphScrollState(want);
        }, { passive: true });
      });
    })
    .catch(() => {});
})();
