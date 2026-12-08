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
  const matrixStr = (amp, off) =>
    `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${amp.toFixed(3)} ${off.toFixed(3)}`;

  // Put SVG filter in document.body so CSS filter: url(#...) runs in real CSS pixels,
  // 100% identical to text-motion.js headings & services!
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

        const label = el.closest('.studio-label');
        if (label && !label.querySelector('.studio-wordmark')) {
          const wm = document.createElement('span');
          wm.className = 'studio-wordmark';
          wm.textContent = '© ency';
          label.appendChild(wm);
        }

        if (reduced.matches) return;

        const fid = `ency-logo-goo-${idx}`;
        const { blur, matrix } = createCssGooFilter(fid);
        const state = { std: 0, amp: 1, off: 0, raf: null };

        function stop() {
          if (state.raf) { cancelAnimationFrame(state.raf); state.raf = null; }
        }

        // Exact same liquid reveal as display headings (text-motion.js):
        // real CSS-pixel blur (std 50 -> 0), feColorMatrix (20 / -8 -> 1 / 0), 1200ms
        function playReveal() {
          stop();
          const DUR = 1200;
          const t0 = performance.now();
          state.std = 50; state.amp = 20; state.off = -8;
          el.style.filter = `url(#${fid})`;
          el.style.opacity = '0';

          function frame(now) {
            const p = Math.min((now - t0) / DUR, 1);
            const e = easeOut(p);
            state.std = 50 * (1 - e);
            state.amp = 20 + (1 - 20) * e;
            state.off = -8 * (1 - e);
            blur.setAttribute('stdDeviation', state.std.toFixed(2));
            matrix.setAttribute('values', matrixStr(state.amp, state.off));
            el.style.opacity = Math.min(1, easeOut(Math.min(1, p * 1.8))).toFixed(3);

            if (p < 1) {
              state.raf = requestAnimationFrame(frame);
            } else {
              state.raf = null;
              state.std = 0; state.amp = 1; state.off = 0;
              blur.setAttribute('stdDeviation', '0');
              matrix.setAttribute('values', matrixStr(1, 0));
              el.style.filter = '';
              el.style.opacity = '';
            }
          }
          state.raf = requestAnimationFrame(frame);
        }

        // Exact same ~30% organic liquid hover as Services (.expertise-item)
        function playHover(active) {
          stop();
          el.style.opacity = '';
          const targetStd = active ? 4.2 : 0;
          const targetAmp = active ? 7 : 1;
          const targetOff = active ? -2.4 : 0;
          const dur = active ? 300 : 380;
          const s0 = state.std, a0 = state.amp, o0 = state.off;
          const t0 = performance.now();
          el.style.filter = `url(#${fid})`;

          function frame(now) {
            const p = Math.min((now - t0) / dur, 1);
            const e = easeOut(p);
            state.std = s0 + (targetStd - s0) * e;
            state.amp = a0 + (targetAmp - a0) * e;
            state.off = o0 + (targetOff - o0) * e;
            blur.setAttribute('stdDeviation', state.std.toFixed(2));
            matrix.setAttribute('values', matrixStr(state.amp, state.off));

            if (p < 1) {
              state.raf = requestAnimationFrame(frame);
            } else {
              state.raf = null;
              if (!active) {
                state.std = 0; state.amp = 1; state.off = 0;
                blur.setAttribute('stdDeviation', '0');
                matrix.setAttribute('values', matrixStr(1, 0));
                el.style.filter = '';
              }
            }
          }
          state.raf = requestAnimationFrame(frame);
        }

        if (pageReady) {
          playReveal();
        } else {
          el.style.opacity = '0';
          window.addEventListener('rise:ready', playReveal, { once: true });
        }

        const trigger = el.closest('.studio-label') || el;
        const header = el.closest('.site-header');
        let isScrolled = window.scrollY >= 80;
        let morphRaf = null;

        if (header) header.classList.toggle('is-scrolled', isScrolled);

        // Liquid gooey morph between SVG logo <-> © ency (same physics as preloader steps)
        function morphScrollState(nextScrolled) {
          if (!header || nextScrolled === isScrolled) return;
          isScrolled = nextScrolled;
          stop();
          el.style.filter = '';
          if (morphRaf) { cancelAnimationFrame(morphRaf); morphRaf = null; }

          const OUT_MS = 190;
          const IN_MS = 280;
          const PEAK_STD = 14;
          const PEAK_AMP = 14;
          const PEAK_OFF = -5;
          let swapped = false;
          const t0 = performance.now();

          trigger.style.filter = `url(#${fid})`;

          function step(now) {
            const elapsed = now - t0;
            if (elapsed < OUT_MS) {
              const p = elapsed / OUT_MS;
              const e = p * p;
              blur.setAttribute('stdDeviation', (PEAK_STD * e).toFixed(2));
              matrix.setAttribute('values', matrixStr(1 + (PEAK_AMP - 1) * e, PEAK_OFF * e));
              trigger.style.opacity = (1 - 0.65 * e).toFixed(3);
              morphRaf = requestAnimationFrame(step);
            } else {
              if (!swapped) {
                swapped = true;
                header.classList.toggle('is-scrolled', isScrolled);
              }
              const p = Math.min((elapsed - OUT_MS) / IN_MS, 1);
              const e = easeOut(p);
              blur.setAttribute('stdDeviation', (PEAK_STD * (1 - e)).toFixed(2));
              matrix.setAttribute('values', matrixStr(PEAK_AMP + (1 - PEAK_AMP) * e, PEAK_OFF * (1 - e)));
              trigger.style.opacity = (0.35 + 0.65 * e).toFixed(3);
              if (p < 1) {
                morphRaf = requestAnimationFrame(step);
              } else {
                morphRaf = null;
                blur.setAttribute('stdDeviation', '0');
                matrix.setAttribute('values', matrixStr(1, 0));
                trigger.style.filter = '';
                trigger.style.opacity = '';
              }
            }
          }
          morphRaf = requestAnimationFrame(step);
        }

        window.addEventListener('scroll', () => {
          const want = window.scrollY >= 80;
          if (want !== isScrolled) morphScrollState(want);
        }, { passive: true });

        trigger.addEventListener('pointerenter', ev => {
          if (ev.pointerType !== 'touch' && !isScrolled && !morphRaf) playHover(true);
        });
        trigger.addEventListener('pointerleave', () => {
          if (!morphRaf) playHover(false);
        });
        trigger.addEventListener('focus', () => {
          if (!isScrolled && !morphRaf) playHover(true);
        });
        trigger.addEventListener('blur', () => {
          if (!morphRaf) playHover(false);
        });
      });
    })
    .catch(() => {});
})();
