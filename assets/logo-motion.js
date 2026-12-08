(() => {
  const containers = document.querySelectorAll('.studio-logo');
  if (!containers.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const svgUrl = (isEn ? '../' : '') + 'assets/ency-logo.svg?v=1';
  const VX = 381, VY = 54, VW = 880, VH = 840;

  // Exact same cubic-bezier curves and gooey constants as text-motion.js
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

  fetch(svgUrl)
    .then(r => r.text())
    .then(text => {
      const m = text.match(/d="([^"]+)"/);
      if (!m) return;
      const d = m[1];

      containers.forEach((el, idx) => {
        const uid = 'ency-lg-' + idx;
        const fid = `${uid}-goo`;
        const mid = `${uid}-mask`;
        const gid = `${uid}-grad`;

        el.innerHTML =
          `<svg class="ency-logo-svg" viewBox="${VX} ${VY} ${VW} ${VH}" aria-hidden="true">` +
            `<defs>` +
              `<filter id="${fid}" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">` +
                `<feGaussianBlur in="SourceGraphic" stdDeviation="0" result="blur"/>` +
                `<feColorMatrix in="blur" type="matrix" values="${matrixStr(1, 0)}" result="goo"/>` +
              `</filter>` +
              `<linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="0%">` +
                `<stop offset="0%" stop-color="#fff"/>` +
                `<stop offset="75%" stop-color="#fff"/>` +
                `<stop offset="100%" stop-color="#000"/>` +
              `</linearGradient>` +
              `<mask id="${mid}">` +
                `<rect class="logo-mask-rect" x="${VX - 200}" y="${VY - 200}" width="${VW + 400}" height="${VH + 400}" fill="url(#${gid})"/>` +
              `</mask>` +
            `</defs>` +
            `<g class="logo-goo-group">` +
              `<path fill="currentColor" fill-rule="evenodd" d="${d}"/>` +
            `</g>` +
          `</svg>`;
        el.classList.add('is-ready');

        if (reduced.matches) return;

        const group = el.querySelector('.logo-goo-group');
        const blur = el.querySelector('feGaussianBlur');
        const matrix = el.querySelector('feColorMatrix');
        const maskRect = el.querySelector('.logo-mask-rect');

        const state = { std: 0, amp: 1, off: 0, op: 1, raf: null };

        function stop() {
          if (state.raf) { cancelAnimationFrame(state.raf); state.raf = null; }
        }

        // Full liquid reveal matching display headings (text-motion.js: std 50->0, amp 20->1, off -8->0, 1200ms)
        // combined with soft left-to-right sweep mask
        function playReveal() {
          stop();
          const DUR = 1200;
          const t0 = performance.now();
          state.std = 50; state.amp = 20; state.off = -8; state.op = 0;
          group.setAttribute('filter', `url(#${fid})`);
          group.setAttribute('mask', `url(#${mid})`);
          group.style.opacity = '0';

          function frame(now) {
            const p = Math.min((now - t0) / DUR, 1);
            const e = easeOut(p);
            state.std = 50 * (1 - e);
            state.amp = 20 + (1 - 20) * e;
            state.off = -8 * (1 - e);
            state.op = Math.min(1, easeOut(Math.min(1, p * 2.2)));

            blur.setAttribute('stdDeviation', state.std.toFixed(2));
            matrix.setAttribute('values', matrixStr(state.amp, state.off));
            group.style.opacity = state.op.toFixed(3);

            // Soft left-to-right reveal sweep across the logo
            const sweepW = (VW + 700) * Math.min(1, e * 1.15);
            maskRect.setAttribute('width', sweepW.toFixed(1));

            if (p < 1) {
              state.raf = requestAnimationFrame(frame);
            } else {
              state.raf = null;
              state.std = 0; state.amp = 1; state.off = 0; state.op = 1;
              blur.setAttribute('stdDeviation', '0');
              matrix.setAttribute('values', matrixStr(1, 0));
              group.removeAttribute('filter');
              group.removeAttribute('mask');
              group.style.opacity = '';
            }
          }
          state.raf = requestAnimationFrame(frame);
        }

        // ~30% organic liquid hover matching Services & Footer handle (300ms in / 380ms out)
        function playHover(active) {
          stop();
          group.removeAttribute('mask');
          group.style.opacity = '';
          const targetStd = active ? 22 : 0;
          const targetAmp = active ? 7 : 1;
          const targetOff = active ? -2.4 : 0;
          const dur = active ? 300 : 380;
          const s0 = state.std, a0 = state.amp, o0 = state.off;
          const t0 = performance.now();
          group.setAttribute('filter', `url(#${fid})`);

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
                group.removeAttribute('filter');
              }
            }
          }
          state.raf = requestAnimationFrame(frame);
        }

        if (document.documentElement.classList.contains('is-loading')) {
          group.style.opacity = '0';
          window.addEventListener('rise:ready', playReveal, { once: true });
        } else {
          playReveal();
        }

        const trigger = el.closest('.studio-label') || el;
        trigger.addEventListener('pointerenter', ev => {
          if (ev.pointerType !== 'touch') playHover(true);
        });
        trigger.addEventListener('pointerleave', () => playHover(false));
        trigger.addEventListener('focus', () => playHover(true));
        trigger.addEventListener('blur', () => playHover(false));
      });
    })
    .catch(() => {});
})();
