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
    filter.setAttribute('x', '-80%');
    filter.setAttribute('y', '-80%');
    filter.setAttribute('width', '260%');
    filter.setAttribute('height', '260%');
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

  function parsePath(d) {
    const tokens = d.match(/[MCZ]|-?\d+(?:\.\d+)?/g) || [];
    const parts = [];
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

        // Viscous liquid outward spread:
        // Spring-damped vertices + subtle organic wave + dynamic surface-tension gooey filter
        if (matchMedia('(hover: hover)').matches) {
          const curX = new Float32Array(parsed.bx);
          const curY = new Float32Array(parsed.by);
          const vx = new Float32Array(count);
          const vy = new Float32Array(count);
          const centerX = VX + VW * 0.5;
          const centerY = VY + VH * 0.5;

          // Precompute outward unit direction and angle per vertex for smooth liquid ripples
          const outX = new Float32Array(count);
          const outY = new Float32Array(count);
          const angles = new Float32Array(count);
          for (let i = 0; i < count; i++) {
            const dx = parsed.bx[i] - centerX;
            const dy = parsed.by[i] - centerY;
            const d = Math.hypot(dx, dy) || 1;
            outX[i] = dx / d;
            outY[i] = dy / d;
            angles[i] = Math.atan2(dy, dx);
          }

          let active = false;
          let ptrX = centerX, ptrY = centerY;
          let smoothX = centerX, smoothY = centerY;
          let velX = 0, velY = 0;
          let gooLevel = 0;
          let filterActive = false;
          let raf = null;
          let lastTime = 0;

          const RADIUS = 390;     // wide smooth influence radius in viewBox units
          const PUSH = 155;       // strong outward fluid spill
          const STIFFNESS = 0.042; // soft, silky liquid spring
          const DAMPING = 0.84;    // viscous fluid damping with gentle organic settle

          function buildD() {
            const out = new Array(count + 1);
            for (let i = 0; i < count; i++) {
              out[i] = parsed.parts[i] + curX[i].toFixed(1) + ' ' + curY[i].toFixed(1);
            }
            out[count] = parsed.tail;
            return out.join('');
          }

          function tick(now) {
            const dt = lastTime ? Math.min((now - lastTime) / 16.6667, 2) : 1;
            lastTime = now;
            const tSec = now * 0.0028;

            const prevX = smoothX, prevY = smoothY;
            const ptrLerp = 1 - Math.pow(1 - 0.14, dt);
            smoothX += (ptrX - smoothX) * ptrLerp;
            smoothY += (ptrY - smoothY) * ptrLerp;
            velX = velX * 0.86 + (smoothX - prevX) * 0.55;
            velY = velY * 0.86 + (smoothY - prevY) * 0.55;

            let maxEnergy = 0;
            let maxDisp = 0;
            const r2 = RADIUS * RADIUS;
            const damp = Math.pow(DAMPING, dt);

            for (let i = 0; i < count; i++) {
              const bx = parsed.bx[i];
              const by = parsed.by[i];
              let tx = bx;
              let ty = by;

              if (active) {
                const dx = bx - smoothX;
                const dy = by - smoothY;
                const d2 = dx * dx + dy * dy;
                if (d2 < r2) {
                  const d = Math.sqrt(d2) || 1;
                  // Smooth quintic-like bell falloff (zero hard edge)
                  const u = 1 - d / RADIUS;
                  const f = u * u * (3 - 2 * u);
                  const fSoft = f * u;

                  // Organic flowing liquid ripple around the contact area
                  const wave = 1 + 0.28 * Math.sin(angles[i] * 5 + tSec * 1.9) + 0.16 * Math.cos(angles[i] * 3 - tSec * 1.3);

                  // Blend radial push away from pointer + outward spill from logo center
                  const dirX = (dx / d) * 0.55 + outX[i] * 0.45;
                  const dirY = (dy / d) * 0.55 + outY[i] * 0.45;

                  tx = bx + dirX * PUSH * fSoft * wave + velX * 1.9 * f;
                  ty = by + dirY * PUSH * fSoft * wave + velY * 1.9 * f;
                }
              }

              // Viscous spring-damper integration
              vx[i] = (vx[i] + (tx - curX[i]) * STIFFNESS * dt) * damp;
              vy[i] = (vy[i] + (ty - curY[i]) * STIFFNESS * dt) * damp;
              curX[i] += vx[i] * dt;
              curY[i] += vy[i] * dt;

              const disp = Math.abs(curX[i] - bx) + Math.abs(curY[i] - by);
              const spd = Math.abs(vx[i]) + Math.abs(vy[i]);
              if (disp > maxDisp) maxDisp = disp;
              if (disp + spd * 8 > maxEnergy) maxEnergy = disp + spd * 8;
            }

            // Dynamic surface-tension gooey filter proportional to fluid deformation
            const targetGoo = Math.min(1, maxDisp / 95);
            gooLevel += (targetGoo - gooLevel) * (1 - Math.pow(1 - 0.12, dt));

            if (gooLevel > 0.015) {
              if (!filterActive) {
                el.style.filter = `url(#${gooId})`;
                filterActive = true;
              }
              const std = 3.6 * gooLevel;
              const amp = 1 + 12 * gooLevel;
              const off = -4.2 * gooLevel;
              blur.setAttribute('stdDeviation', std.toFixed(2));
              matrix.setAttribute('values', matrixStr(amp, off));
            } else if (filterActive) {
              blur.setAttribute('stdDeviation', '0');
              matrix.setAttribute('values', matrixStr(1, 0));
              el.style.filter = '';
              filterActive = false;
            }

            if (!active && maxEnergy < 0.25 && gooLevel <= 0.015) {
              curX.set(parsed.bx);
              curY.set(parsed.by);
              vx.fill(0);
              vy.fill(0);
              pathEl.setAttribute('d', origD);
              if (filterActive) {
                blur.setAttribute('stdDeviation', '0');
                matrix.setAttribute('values', matrixStr(1, 0));
                el.style.filter = '';
                filterActive = false;
              }
              raf = null;
              lastTime = 0;
              return;
            }

            pathEl.setAttribute('d', buildD());
            raf = requestAnimationFrame(tick);
          }

          function kick() {
            if (!raf) {
              lastTime = 0;
              raf = requestAnimationFrame(tick);
            }
          }

          // Listen slightly beyond the logo's bounding box (+48px) so liquid begins reaching out smoothly
          const MARGIN = 48;
          window.addEventListener('pointermove', ev => {
            if (ev.pointerType === 'touch' || !revealed) return;
            const rect = el.getBoundingClientRect();
            const inside =
              ev.clientX >= rect.left - MARGIN &&
              ev.clientX <= rect.right + MARGIN &&
              ev.clientY >= rect.top - MARGIN &&
              ev.clientY <= rect.bottom + MARGIN;

            if (inside) {
              ptrX = VX + ((ev.clientX - rect.left) / rect.width) * VW;
              ptrY = VY + ((ev.clientY - rect.top) / rect.height) * VH;
              if (!active) {
                smoothX = ptrX;
                smoothY = ptrY;
                active = true;
              }
              kick();
            } else if (active) {
              active = false;
              kick();
            }
          }, { passive: true });

          window.addEventListener('pointerleave', () => {
            if (active) {
              active = false;
              kick();
            }
          });
        }
      });
    })
    .catch(() => {});
})();
