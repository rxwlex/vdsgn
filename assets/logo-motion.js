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

  // Parse SVG path d (M / C / Z) into compact typed arrays for fast 60fps vertex deformation
  function parsePath(d) {
    const tokens = d.match(/[MCZ]|-?\d+(?:\.\d+)?/g) || [];
    const parts = []; // strings before each (x,y) pair
    const bx = [];
    const by = [];
    let prefix = '';
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      if (tok === 'M' || tok === 'C') {
        prefix += (prefix ? ' ' : '') + tok;
        i++;
      } else if (tok === 'Z') {
        prefix += ' Z';
        i++;
      } else {
        parts.push(prefix + ' ');
        prefix = '';
        bx.push(parseFloat(tok));
        by.push(parseFloat(tokens[i + 1]));
        i += 2;
      }
    }
    return {
      parts,
      tail: prefix,
      bx: Float32Array.from(bx),
      by: Float32Array.from(by)
    };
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
      const origD = m[1];
      const parsed = parsePath(origD);
      const count = parsed.bx.length;

      containers.forEach((el, idx) => {
        el.innerHTML =
          `<svg class="ency-logo-svg" viewBox="${VX} ${VY} ${VW} ${VH}" aria-hidden="true">` +
            `<path fill="currentColor" fill-rule="evenodd" d="${origD}"/>` +
          `</svg>`;
        el.classList.add('is-ready');

        if (reduced.matches) return;

        const pathEl = el.querySelector('path');
        const revealId = `ency-hero-goo-${idx}`;
        const { blur, matrix } = createCssGooFilter(revealId);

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

        // Outward liquid vertex spread: SVG path itself flows outward where the cursor touches
        if (matchMedia('(hover: hover)').matches) {
          const curX = new Float32Array(parsed.bx);
          const curY = new Float32Array(parsed.by);
          const centerX = VX + VW * 0.5;
          const centerY = VY + VH * 0.5;

          let hovering = false;
          let ptrX = centerX, ptrY = centerY;
          let smoothX = centerX, smoothY = centerY;
          let velX = 0, velY = 0;
          let raf = null;

          const RADIUS = 280;      // influence radius in viewBox units
          const PUSH = 105;        // outward liquid spread amplitude

          function buildD() {
            const out = new Array(count + 1);
            for (let i = 0; i < count; i++) {
              out[i] = parsed.parts[i] + curX[i].toFixed(1) + ' ' + curY[i].toFixed(1);
            }
            out[count] = parsed.tail;
            return out.join('');
          }

          function tick() {
            const prevX = smoothX, prevY = smoothY;
            smoothX += (ptrX - smoothX) * 0.22;
            smoothY += (ptrY - smoothY) * 0.22;
            velX = velX * 0.78 + (smoothX - prevX) * 0.45;
            velY = velY * 0.78 + (smoothY - prevY) * 0.45;

            let maxDelta = 0;
            const r2 = RADIUS * RADIUS;

            for (let i = 0; i < count; i++) {
              const bx = parsed.bx[i];
              const by = parsed.by[i];
              let tx = bx;
              let ty = by;

              if (hovering) {
                const dx = bx - smoothX;
                const dy = by - smoothY;
                const d2 = dx * dx + dy * dy;
                if (d2 < r2) {
                  const d = Math.sqrt(d2) || 1;
                  const falloff = 1 - d / RADIUS;
                  const f2 = falloff * falloff;

                  // Push outward away from cursor + outward from logo center so ink spills outward
                  const odx = bx - centerX;
                  const ody = by - centerY;
                  const od = Math.hypot(odx, ody) || 1;

                  const pushX = (dx / d) * 0.65 + (odx / od) * 0.35;
                  const pushY = (dy / d) * 0.65 + (ody / od) * 0.35;

                  tx = bx + pushX * PUSH * f2 + velX * 1.4 * f2;
                  ty = by + pushY * PUSH * f2 + velY * 1.4 * f2;
                }
              }

              const ease = hovering ? 0.16 : 0.11;
              curX[i] += (tx - curX[i]) * ease;
              curY[i] += (ty - curY[i]) * ease;

              const err = Math.abs(curX[i] - bx) + Math.abs(curY[i] - by);
              if (err > maxDelta) maxDelta = err;
            }

            if (!hovering && maxDelta < 0.25) {
              curX.set(parsed.bx);
              curY.set(parsed.by);
              pathEl.setAttribute('d', origD);
              raf = null;
              return;
            }

            pathEl.setAttribute('d', buildD());
            raf = requestAnimationFrame(tick);
          }

          function kick() {
            if (!raf) raf = requestAnimationFrame(tick);
          }

          el.addEventListener('pointermove', ev => {
            if (ev.pointerType === 'touch' || !revealed) return;
            const rect = el.getBoundingClientRect();
            ptrX = VX + ((ev.clientX - rect.left) / rect.width) * VW;
            ptrY = VY + ((ev.clientY - rect.top) / rect.height) * VH;
            if (!hovering) {
              smoothX = ptrX;
              smoothY = ptrY;
              hovering = true;
            }
            kick();
          });

          el.addEventListener('pointerleave', () => {
            hovering = false;
            kick();
          });
        }
      });
    })
    .catch(() => {});
})();
