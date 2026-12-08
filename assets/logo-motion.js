(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const svgUrl = (isEn ? '../' : '') + 'assets/ency-logo.svg?v=1';
  const ns = 'http://www.w3.org/2000/svg';
  const VX = 381, VY = 54, VW = 880, VH = 840;

  // Smooth scroll to top when clicking © ency on the home page
  document.querySelectorAll('.studio-label').forEach(link => {
    if (link.tagName !== 'A') return;
    link.addEventListener('click', ev => {
      const p = location.pathname;
      const onHome = p === '/' || p === '/index.html' || p === '/en/' || p === '/en/index.html';
      if (onHome) {
        ev.preventDefault();
        window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
      }
    });
  });

  const containers = document.querySelectorAll('.hero-logo');
  if (!containers.length) return;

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
    filter.setAttribute('x', '-60%');
    filter.setAttribute('y', '-60%');
    filter.setAttribute('width', '220%');
    filter.setAttribute('height', '220%');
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
          `<svg class="ency-logo-svg" viewBox="${VX} ${VY} ${VW} ${VH}" aria-hidden="true">` +
            `<path fill="currentColor" fill-rule="evenodd" d="${d}"/>` +
          `</svg>`;
        el.classList.add('is-ready');

        if (reduced.matches) return;

        const gooId = `ency-hero-goo-${idx}`;
        const { blur, matrix } = createCssGooFilter(gooId);
        let revealed = false;

        function playReveal() {
          const DUR = 1300;
          const t0 = performance.now();
          const START_STD = 36;
          el.style.filter = `url(#${gooId})`;
          el.style.opacity = '0';

          function frame(now) {
            const p = Math.min((now - t0) / DUR, 1);
            const e = easeOut(p);
            const op = easeOut(Math.min(1, p * 1.65));
            blur.setAttribute('stdDeviation', (START_STD * (1 - e)).toFixed(2));
            matrix.setAttribute('values', matrixStr(20 + (1 - 20) * e, -8 * (1 - e)));
            el.style.opacity = op.toFixed(3);

            if (p < 1) {
              requestAnimationFrame(frame);
            } else {
              blur.setAttribute('stdDeviation', '0');
              matrix.setAttribute('values', matrixStr(1, 0));
              el.style.filter = '';
              el.style.opacity = '';
              revealed = true;
            }
          }
          requestAnimationFrame(frame);
        }

        if (pageReady) {
          playReveal();
        } else {
          el.style.opacity = '0';
          window.addEventListener('rise:ready', playReveal, { once: true });
        }

        // Proximity-driven Services-style (~30% gooey) hover on the whole logo — zero mask, zero seam
        if (matchMedia('(hover: hover)').matches) {
          let target = 0;
          let cur = 0;
          let filterOn = false;
          let raf = null;

          const MAX_STD = 4.8;
          const MAX_AMP = 7.5;
          const MAX_OFF = -2.5;

          function tick() {
            const rate = target > cur ? 0.11 : 0.085;
            cur += (target - cur) * rate;

            if (cur < 0.006 && target === 0) {
              cur = 0;
              if (filterOn) {
                blur.setAttribute('stdDeviation', '0');
                matrix.setAttribute('values', matrixStr(1, 0));
                el.style.filter = '';
                filterOn = false;
              }
              raf = null;
              return;
            }

            if (!filterOn) {
              el.style.filter = `url(#${gooId})`;
              filterOn = true;
            }
            blur.setAttribute('stdDeviation', (MAX_STD * cur).toFixed(2));
            matrix.setAttribute('values', matrixStr(1 + (MAX_AMP - 1) * cur, MAX_OFF * cur));
            raf = requestAnimationFrame(tick);
          }

          function kick() {
            if (!raf) raf = requestAnimationFrame(tick);
          }

          window.addEventListener('pointermove', ev => {
            if (ev.pointerType === 'touch' || !revealed) return;
            const rect = el.getBoundingClientRect();
            const cx = rect.left + rect.width * 0.5;
            const cy = rect.top + rect.height * 0.5;
            const dist = Math.hypot(ev.clientX - cx, ev.clientY - cy);
            const outerR = rect.width * 0.95;
            const innerR = rect.width * 0.25;

            if (dist < outerR) {
              const u = Math.min(1, Math.max(0, (outerR - dist) / (outerR - innerR)));
              // Smooth S-curve proximity ramp
              target = u * u * (3 - 2 * u);
              kick();
            } else if (target !== 0) {
              target = 0;
              kick();
            }
          }, { passive: true });

          window.addEventListener('pointerleave', () => {
            if (target !== 0) {
              target = 0;
              kick();
            }
          });
        }
      });
    })
    .catch(() => {});
})();
