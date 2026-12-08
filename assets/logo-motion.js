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

  function createCssGooFilter(id, initStd, initAmp, initOff) {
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
    blur.setAttribute('stdDeviation', String(initStd));
    blur.setAttribute('result', 'blur');

    const matrix = document.createElementNS(ns, 'feColorMatrix');
    matrix.setAttribute('in', 'blur');
    matrix.setAttribute('type', 'matrix');
    matrix.setAttribute('values', matrixStr(initAmp, initOff));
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
      const svgMarkup =
        `<svg class="ency-logo-svg" viewBox="${VX} ${VY} ${VW} ${VH}" aria-hidden="true">` +
          `<path fill="currentColor" fill-rule="evenodd" d="${d}"/>` +
        `</svg>`;

      containers.forEach((el, idx) => {
        el.innerHTML =
          `<span class="hero-logo-layer hero-logo-layer--sharp">${svgMarkup}</span>` +
          `<span class="hero-logo-layer hero-logo-layer--melt" aria-hidden="true">${svgMarkup}</span>`;
        el.classList.add('is-ready');

        if (reduced.matches) return;

        const sharpLayer = el.querySelector('.hero-logo-layer--sharp');
        const meltLayer = el.querySelector('.hero-logo-layer--melt');

        const revealId = `ency-hero-goo-${idx}`;
        const hoverId = `ency-hero-svc-${idx}`;
        const { blur, matrix } = createCssGooFilter(revealId, 0, 1, 0);
        // Exact same subtle ~30% organic gooey effect as Services (.expertise-item)
        const hoverGoo = createCssGooFilter(hoverId, 0, 1, 0);
        meltLayer.style.filter = `url(#${hoverId})`;

        let revealed = false;

        function playReveal() {
          const DUR = 1300;
          const t0 = performance.now();
          const START_STD = 36;
          el.style.filter = `url(#${revealId})`;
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

        // Subtle localized Services-style (~30% gooey) hover right around the cursor
        if (matchMedia('(hover: hover)').matches) {
          let tx = 50, ty = 50, cx = 50, cy = 50;
          let targetAmt = 0, amt = 0;
          let radiusPx = 96;
          let raf = null;

          // Match Services hover parameters: std ~5.0, amp 7.5, off -2.5
          const MAX_STD = 5.2;
          const MAX_AMP = 7.5;
          const MAX_OFF = -2.5;

          function tick() {
            cx += (tx - cx) * 0.14;
            cy += (ty - cy) * 0.14;
            amt += (targetAmt - amt) * 0.10;

            if (amt < 0.008 && targetAmt === 0) {
              amt = 0;
              hoverGoo.blur.setAttribute('stdDeviation', '0');
              hoverGoo.matrix.setAttribute('values', matrixStr(1, 0));
              meltLayer.style.opacity = '0';
              meltLayer.style.maskImage = '';
              meltLayer.style.webkitMaskImage = '';
              sharpLayer.style.maskImage = '';
              sharpLayer.style.webkitMaskImage = '';
              raf = null;
              return;
            }

            const std = MAX_STD * amt;
            const amp = 1 + (MAX_AMP - 1) * amt;
            const off = MAX_OFF * amt;
            hoverGoo.blur.setAttribute('stdDeviation', std.toFixed(2));
            hoverGoo.matrix.setAttribute('values', matrixStr(amp, off));

            const r = (radiusPx * (0.7 + 0.3 * amt)).toFixed(1) + 'px';
            const pos = `${cx.toFixed(1)}% ${cy.toFixed(1)}%`;

            // Seamless ultra-soft radial crossfade: no hard seam, subtle localized melt
            const meltMask = `radial-gradient(circle ${r} at ${pos}, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 35%, rgba(0,0,0,0) 100%)`;
            const sharpMask = `radial-gradient(circle ${r} at ${pos}, rgba(0,0,0,${(1 - amt).toFixed(3)}) 0%, rgba(0,0,0,${(1 - 0.85 * amt).toFixed(3)}) 35%, rgba(0,0,0,1) 100%)`;

            meltLayer.style.opacity = amt.toFixed(3);
            meltLayer.style.maskImage = meltMask;
            meltLayer.style.webkitMaskImage = meltMask;
            sharpLayer.style.maskImage = sharpMask;
            sharpLayer.style.webkitMaskImage = sharpMask;

            raf = requestAnimationFrame(tick);
          }

          function kick() {
            if (!raf) raf = requestAnimationFrame(tick);
          }

          const MARGIN = 24;
          window.addEventListener('pointermove', ev => {
            if (ev.pointerType === 'touch' || !revealed) return;
            const rect = el.getBoundingClientRect();
            const inside =
              ev.clientX >= rect.left - MARGIN &&
              ev.clientX <= rect.right + MARGIN &&
              ev.clientY >= rect.top - MARGIN &&
              ev.clientY <= rect.bottom + MARGIN;

            if (inside) {
              tx = ((ev.clientX - rect.left) / rect.width) * 100;
              ty = ((ev.clientY - rect.top) / rect.height) * 100;
              radiusPx = Math.max(76, rect.width * 0.48);
              if (amt < 0.02) { cx = tx; cy = ty; }
              targetAmt = 1;
              kick();
            } else if (targetAmt !== 0) {
              targetAmt = 0;
              kick();
            }
          }, { passive: true });

          window.addEventListener('pointerleave', () => {
            if (targetAmt !== 0) {
              targetAmt = 0;
              kick();
            }
          });
        }
      });
    })
    .catch(() => {});
})();
