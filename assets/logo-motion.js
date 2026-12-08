(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const svgUrl = (isEn ? '../' : '') + 'assets/ency-logo.svg?v=1';
  const ns = 'http://www.w3.org/2000/svg';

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
        `<svg class="ency-logo-svg" viewBox="381 54 880 840" aria-hidden="true">` +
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
        const meltId = `ency-hero-melt-${idx}`;
        const { blur, matrix } = createCssGooFilter(revealId, 0, 1, 0);
        // Localized cursor-melt filter: organic liquid soften (~35% gooey)
        createCssGooFilter(meltId, 7.5, 11, -3.8);
        meltLayer.style.filter = `url(#${meltId})`;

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

        // Localized cursor liquid melt: follows pointer with viscous inertia
        if (matchMedia('(hover: hover)').matches) {
          let tx = 50, ty = 50, cx = 50, cy = 50;
          let targetR = 0, curR = 0;
          let hoverRaf = null;

          function updateMasks() {
            cx += (tx - cx) * 0.18;
            cy += (ty - cy) * 0.18;
            curR += (targetR - curR) * 0.14;

            if (curR < 0.4 && targetR === 0) {
              curR = 0;
              meltLayer.style.opacity = '0';
              meltLayer.style.maskImage = '';
              meltLayer.style.webkitMaskImage = '';
              sharpLayer.style.maskImage = '';
              sharpLayer.style.webkitMaskImage = '';
              hoverRaf = null;
              return;
            }

            const rPx = curR.toFixed(1) + 'px';
            const pos = `${cx.toFixed(1)}% ${cy.toFixed(1)}%`;
            const meltMask = `radial-gradient(circle ${rPx} at ${pos}, #000 0%, #000 38%, transparent 100%)`;
            const sharpMask = `radial-gradient(circle ${rPx} at ${pos}, transparent 0%, transparent 24%, #000 92%)`;

            meltLayer.style.opacity = '1';
            meltLayer.style.maskImage = meltMask;
            meltLayer.style.webkitMaskImage = meltMask;
            sharpLayer.style.maskImage = sharpMask;
            sharpLayer.style.webkitMaskImage = sharpMask;

            hoverRaf = requestAnimationFrame(updateMasks);
          }

          function kick() {
            if (!hoverRaf) hoverRaf = requestAnimationFrame(updateMasks);
          }

          el.addEventListener('pointermove', ev => {
            if (ev.pointerType === 'touch' || !revealed) return;
            const rect = el.getBoundingClientRect();
            tx = ((ev.clientX - rect.left) / rect.width) * 100;
            ty = ((ev.clientY - rect.top) / rect.height) * 100;
            if (curR < 1) { cx = tx; cy = ty; }
            targetR = Math.max(52, rect.width * 0.36);
            kick();
          });

          el.addEventListener('pointerleave', () => {
            targetR = 0;
            kick();
          });
        }
      });
    })
    .catch(() => {});
})();
