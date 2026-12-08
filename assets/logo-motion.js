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
    filter.setAttribute('x', '-100%');
    filter.setAttribute('y', '-100%');
    filter.setAttribute('width', '300%');
    filter.setAttribute('height', '300%');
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
          wm.setAttribute('data-char-roll', '');
          const labelText = '© ency';
          const word = document.createElement('span');
          word.className = 'char-roll-word';
          Array.from(labelText).forEach((ch, ci) => {
            const slot = document.createElement('span');
            slot.className = 'char-roll-slot';
            const d = ci * 45;
            const top = document.createElement('span');
            top.className = 'char-roll-top';
            top.style.setProperty('--char-d', d + 'ms');
            top.textContent = ch === ' ' ? '\u00a0' : ch;
            const shadow = document.createElement('span');
            shadow.className = 'char-roll-shadow';
            shadow.setAttribute('aria-hidden', 'true');
            shadow.style.setProperty('--char-d', d + 'ms');
            shadow.textContent = ch === ' ' ? '\u00a0' : ch;
            slot.append(top, shadow);
            word.appendChild(slot);
          });
          wm.appendChild(word);
          trigger.appendChild(wm);
        }

        // Click on logo or © ency: on home page scroll smoothly to top; on case pages navigate to home
        if (trigger && trigger.tagName === 'A') {
          trigger.addEventListener('click', ev => {
            const p = location.pathname;
            const onHome = p === '/' || p === '/index.html' || p === '/en/' || p === '/en/index.html';
            if (onHome) {
              ev.preventDefault();
              window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
            }
          });
        }

        const SCROLL_THRESHOLD = 24;
        let isScrolled = window.scrollY >= SCROLL_THRESHOLD;
        if (header) header.classList.toggle('is-scrolled', isScrolled);

        if (reduced.matches) {
          window.addEventListener('scroll', () => {
            const want = window.scrollY >= SCROLL_THRESHOLD;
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

        // Smooth liquid reveal tuned to the 88px logo's stroke thickness (~7px)
        // so every frame is visibly morphing rather than clipped by the alpha threshold
        function playReveal() {
          stop();
          const DUR = 1200;
          const t0 = performance.now();
          const START_STD = isScrolled ? 4.5 : 16;
          const START_AMP = isScrolled ? 10 : 14;
          const START_OFF = isScrolled ? -3.2 : -5;
          trigger.style.filter = `url(#${fid})`;
          trigger.style.opacity = '0';

          function frame(now) {
            const p = Math.min((now - t0) / DUR, 1);
            const e = easeOut(p);
            const op = easeOut(Math.min(1, p * 1.6));
            blur.setAttribute('stdDeviation', (START_STD * (1 - e)).toFixed(2));
            matrix.setAttribute('values', matrixStr(START_AMP + (1 - START_AMP) * e, START_OFF * (1 - e)));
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

        // Full zero-point liquid morph with stroke-matched blur for both states:
        // SVG logo (~7px strokes): std 14, amp 14, off -5
        // © ency (12px text, ~1.8px strokes): std 4.5, amp 10, off -3.2
        function morphScrollState(nextScrolled) {
          if (!header || nextScrolled === isScrolled) return;
          const leavingWordmark = isScrolled;
          isScrolled = nextScrolled;
          stop();

          const OUT_MS = 520;
          const IN_MS = 560;
          const outStd = leavingWordmark ? 4.5 : 16;
          const outAmp = leavingWordmark ? 10 : 14;
          const outOff = leavingWordmark ? -3.2 : -5;
          const inStd = isScrolled ? 4.5 : 16;
          const inAmp = isScrolled ? 10 : 14;
          const inOff = isScrolled ? -3.2 : -5;

          let swapped = false;
          const t0 = performance.now();
          trigger.style.filter = `url(#${fid})`;

          function step(now) {
            const elapsed = now - t0;
            if (elapsed < OUT_MS) {
              const p = elapsed / OUT_MS;
              const e = easeInOut(p);
              // Keep full opacity while melting first, then fade smoothly to 0 in the second half
              const fade = p < 0.42 ? 0 : easeInOut((p - 0.42) / 0.58);
              blur.setAttribute('stdDeviation', (outStd * e).toFixed(2));
              matrix.setAttribute('values', matrixStr(1 + (outAmp - 1) * e, outOff * e));
              trigger.style.opacity = (1 - fade).toFixed(3);
              raf = requestAnimationFrame(step);
            } else {
              if (!swapped) {
                swapped = true;
                trigger.style.opacity = '0';
                header.classList.toggle('is-scrolled', isScrolled);
              }
              const p = Math.min((elapsed - OUT_MS) / IN_MS, 1);
              const e = easeOut(p);
              const op = easeOut(Math.min(1, p * 1.35));
              blur.setAttribute('stdDeviation', (inStd * (1 - e)).toFixed(2));
              matrix.setAttribute('values', matrixStr(inAmp + (1 - inAmp) * e, inOff * (1 - e)));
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
          const want = window.scrollY >= SCROLL_THRESHOLD;
          if (want !== isScrolled) morphScrollState(want);
        }, { passive: true });
      });
    })
    .catch(() => {});
})();
