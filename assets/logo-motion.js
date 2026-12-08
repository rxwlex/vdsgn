(() => {
  const containers = document.querySelectorAll('.studio-logo');
  if (!containers.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const svgUrl = (isEn ? '../' : '') + 'assets/ency-logo.svg?v=1';
  const SLICES = 6;
  const VX = 381, VY = 54, VW = 880, VH = 840;
  const PAD = 120;

  const easeOut = t => 1 - Math.pow(1 - t, 3);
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
        const sliceW = VW / SLICES;
        let defs = `<symbol id="${uid}-sym" viewBox="${VX} ${VY} ${VW} ${VH}"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></symbol>`;
        let body = '';

        for (let i = 0; i < SLICES; i++) {
          const x = +(VX + i * sliceW).toFixed(2);
          const w = +(sliceW + (i < SLICES - 1 ? 2 : 0)).toFixed(2);
          const cid = `${uid}-c${i}`;
          const fid = `${uid}-f${i}`;
          defs += `<clipPath id="${cid}"><rect x="${x}" y="${VY - PAD}" width="${w}" height="${VH + PAD * 2}"/></clipPath>`;
          defs += `<filter id="${fid}" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">` +
            `<feGaussianBlur in="SourceGraphic" stdDeviation="0" result="b"/>` +
            `<feColorMatrix in="b" type="matrix" values="${matrixStr(1, 0)}" result="g"/>` +
            `</filter>`;
          body +=
            `<g clip-path="url(#${cid})">` +
              `<g class="logo-goo-slice" data-slice="${i}">` +
                `<use href="#${uid}-sym" x="${VX}" y="${VY}" width="${VW}" height="${VH}"/>` +
              `</g>` +
            `</g>`;
        }

        el.innerHTML = `<svg class="ency-logo-svg" viewBox="${VX} ${VY} ${VW} ${VH}" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
        el.classList.add('is-ready');

        if (reduced.matches) return;

        const units = Array.from(el.querySelectorAll('.logo-goo-slice')).map((g, i) => {
          const f = el.querySelector(`#${uid}-f${i}`);
          return {
            g,
            fid: `${uid}-f${i}`,
            blur: f.querySelector('feGaussianBlur'),
            matrix: f.querySelector('feColorMatrix'),
            std: 0, amp: 1, off: 0, op: 1, raf: null, timer: null
          };
        });

        function animateUnit(u, targetStd, targetAmp, targetOff, targetOp, dur, delay, clearAtEnd) {
          if (u.raf) cancelAnimationFrame(u.raf);
          if (u.timer) clearTimeout(u.timer);
          const run = () => {
            const s0 = u.std, a0 = u.amp, o0 = u.off, op0 = u.op;
            const t0 = performance.now();
            u.g.setAttribute('filter', `url(#${u.fid})`);
            const step = now => {
              const p = Math.min((now - t0) / dur, 1);
              const e = easeOut(p);
              u.std = s0 + (targetStd - s0) * e;
              u.amp = a0 + (targetAmp - a0) * e;
              u.off = o0 + (targetOff - o0) * e;
              u.op = op0 + (targetOp - op0) * e;
              u.blur.setAttribute('stdDeviation', u.std.toFixed(2));
              u.matrix.setAttribute('values', matrixStr(u.amp, u.off));
              u.g.style.opacity = u.op.toFixed(3);
              if (p < 1) {
                u.raf = requestAnimationFrame(step);
              } else {
                u.raf = null;
                if (clearAtEnd) {
                  u.std = 0; u.amp = 1; u.off = 0; u.op = 1;
                  u.blur.setAttribute('stdDeviation', '0');
                  u.matrix.setAttribute('values', matrixStr(1, 0));
                  u.g.removeAttribute('filter');
                  u.g.style.opacity = '';
                }
              }
            };
            u.raf = requestAnimationFrame(step);
          };
          if (delay > 0) u.timer = setTimeout(run, delay);
          else run();
        }

        // Initial left-to-right liquid reveal (matching display headings)
        const playReveal = () => {
          units.forEach((u, i) => {
            u.std = 42; u.amp = 18; u.off = -7; u.op = 0;
            u.blur.setAttribute('stdDeviation', '42');
            u.matrix.setAttribute('values', matrixStr(18, -7));
            u.g.setAttribute('filter', `url(#${u.fid})`);
            u.g.style.opacity = '0';
            animateUnit(u, 0, 1, 0, 1, 950, i * 65, true);
          });
        };

        if (document.documentElement.classList.contains('is-loading')) {
          window.addEventListener('rise:ready', playReveal, { once: true });
        } else {
          playReveal();
        }

        // Left-to-right ~30% gooey hover (matching Services & Footer handle)
        const trigger = el.closest('.studio-label') || el;
        trigger.addEventListener('pointerenter', ev => {
          if (ev.pointerType === 'touch') return;
          units.forEach((u, i) => animateUnit(u, 18, 8, -2.8, 1, 300, i * 42, false));
        });
        trigger.addEventListener('pointerleave', () => {
          units.forEach((u, i) => animateUnit(u, 0, 1, 0, 1, 380, i * 35, true));
        });
        trigger.addEventListener('focus', () => {
          units.forEach((u, i) => animateUnit(u, 18, 8, -2.8, 1, 300, i * 42, false));
        });
        trigger.addEventListener('blur', () => {
          units.forEach((u, i) => animateUnit(u, 0, 1, 0, 1, 380, i * 35, true));
        });
      });
    })
    .catch(() => {});
})();
