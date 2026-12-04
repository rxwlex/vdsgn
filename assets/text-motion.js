(() => {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';

  // Exact cubic-bezier solver matching bleibtgleich.dev GSAP CustomEase curves
  function cubicBezier(x1, y1, x2, y2) {
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const cx = 3 * x1;
        const bx = 3 * (x2 - x1) - cx;
        const ax = 1 - cx - bx;
        const curX = ((ax * t + bx) * t + cx) * t - x;
        const slope = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(slope) < 1e-6) break;
        t -= curX / slope;
      }
      const cy = 3 * y1;
      const by = 3 * (y2 - y1) - cy;
      const ay = 1 - cy - by;
      return ((ay * t + by) * t + cy) * t;
    };
  }

  const easeOut = cubicBezier(0.25, 1, 0.5, 1);
  const easeIn = cubicBezier(0.5, 0, 0.75, 0);
  const easeInOut = cubicBezier(0.76, 0, 0.24, 1);

  const AMP_INIT = 20;
  const OFF_INIT = -8;
  const DUR_L = 1200;
  const DUR_S = 400;
  const STAGGER = 100;

  const matrixStr = (amp, off) =>
    `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${amp.toFixed(3)} ${off.toFixed(3)}`;

  let defsEl = null;
  let filterSerial = 0;

  function ensureDefs() {
    if (defsEl) return defsEl;
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('id', 'goo-defs');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    defsEl = document.createElementNS(ns, 'defs');
    svg.appendChild(defsEl);
    document.body.prepend(svg);
    return defsEl;
  }

  function createGooUnit(el) {
    if (el._gooUnit) return el._gooUnit;
    const id = `goo-${filterSerial++}`;
    const filter = document.createElementNS(ns, 'filter');
    filter.setAttribute('id', id);
    filter.setAttribute('x', '-25%');
    filter.setAttribute('y', '-40%');
    filter.setAttribute('width', '150%');
    filter.setAttribute('height', '180%');
    filter.setAttribute('color-interpolation-filters', 'sRGB');

    const blur = document.createElementNS(ns, 'feGaussianBlur');
    blur.setAttribute('in', 'SourceGraphic');
    blur.setAttribute('stdDeviation', '50');
    blur.setAttribute('result', 'blur');

    const matrix = document.createElementNS(ns, 'feColorMatrix');
    matrix.setAttribute('in', 'blur');
    matrix.setAttribute('type', 'matrix');
    matrix.setAttribute('values', matrixStr(AMP_INIT, OFF_INIT));
    matrix.setAttribute('result', 'goo');

    filter.append(blur, matrix);
    ensureDefs().appendChild(filter);

    const unit = { el, id, blur, matrix, raf: null, timer: null, std: 0, amp: 1, off: 0 };
    el._gooUnit = unit;
    return unit;
  }

  function hoverUnit(unit, active) {
    if (preference.matches) return;
    stopUnit(unit);
    const fs = parseFloat(getComputedStyle(unit.el).fontSize) || 48;
    // ~30% of full liquid effect: subtle organic melt that stays fully readable
    const targetStd = active ? Math.max(2.6, Math.min(5.2, fs * 0.095)) : 0;
    const targetAmp = active ? 7 : 1;
    const targetOff = active ? -2.4 : 0;

    const fromStd = unit.std;
    const fromAmp = unit.amp;
    const fromOff = unit.off;
    const duration = active ? 300 : 380;

    unit.el.style.filter = `url(#${unit.id})`;
    const t0 = performance.now();

    function frame(now) {
      const p = Math.min((now - t0) / duration, 1);
      const e = easeOut(p);
      unit.std = fromStd + (targetStd - fromStd) * e;
      unit.amp = fromAmp + (targetAmp - fromAmp) * e;
      unit.off = fromOff + (targetOff - fromOff) * e;
      unit.blur.setAttribute('stdDeviation', unit.std.toFixed(2));
      unit.matrix.setAttribute('values', matrixStr(unit.amp, unit.off));

      if (p < 1) {
        unit.raf = requestAnimationFrame(frame);
      } else {
        unit.raf = null;
        if (!active) {
          unit.std = 0; unit.amp = 1; unit.off = 0;
          unit.blur.setAttribute('stdDeviation', '0');
          unit.matrix.setAttribute('values', matrixStr(1, 0));
          unit.el.style.filter = '';
        }
      }
    }
    unit.raf = requestAnimationFrame(frame);
  }

  function stopUnit(unit) {
    if (unit.timer) { clearTimeout(unit.timer); unit.timer = null; }
    if (unit.raf) { cancelAnimationFrame(unit.raf); unit.raf = null; }
  }

  function getMaxBlur(el) {
    const fs = parseFloat(getComputedStyle(el).fontSize) || 48;
    return Math.max(28, Math.min(50, fs * 0.82));
  }

  function setInitialGoo(unit) {
    stopUnit(unit);
    const maxBlur = getMaxBlur(unit.el);
    unit.blur.setAttribute('stdDeviation', String(maxBlur));
    unit.matrix.setAttribute('values', matrixStr(AMP_INIT, OFF_INIT));
    unit.el.style.filter = `url(#${unit.id})`;
  }

  function revealUnit(unit, delayMs = 0, durationMs = DUR_L, customBlur = null) {
    if (preference.matches) {
      stopUnit(unit);
      unit.el.style.filter = '';
      return Promise.resolve();
    }
    const maxBlur = customBlur ?? getMaxBlur(unit.el);
    stopUnit(unit);
    unit.blur.setAttribute('stdDeviation', String(maxBlur));
    unit.matrix.setAttribute('values', matrixStr(AMP_INIT, OFF_INIT));
    unit.el.style.filter = `url(#${unit.id})`;

    return new Promise(resolve => {
      unit.timer = setTimeout(() => {
        unit.timer = null;
        const t0 = performance.now();
        function frame(now) {
          const p = Math.min((now - t0) / durationMs, 1);
          const std = maxBlur * (1 - easeOut(p));
          unit.blur.setAttribute('stdDeviation', std.toFixed(2));

          if (p < 0.65) {
            unit.matrix.setAttribute('values', matrixStr(AMP_INIT, OFF_INIT));
          } else if (p < 1) {
            const k = (p - 0.65) / 0.35;
            const amp = AMP_INIT + (1 - AMP_INIT) * k;
            const off = OFF_INIT + (0 - OFF_INIT) * k;
            unit.matrix.setAttribute('values', matrixStr(amp, off));
          }

          if (p < 1) {
            unit.raf = requestAnimationFrame(frame);
          } else {
            unit.raf = null;
            unit.blur.setAttribute('stdDeviation', '0');
            unit.matrix.setAttribute('values', matrixStr(1, 0));
            unit.el.style.filter = '';
            resolve();
          }
        }
        unit.raf = requestAnimationFrame(frame);
      }, delayMs);
    });
  }

  function hideUnit(unit, delayMs = 0, durationMs = DUR_S, customBlur = null) {
    if (preference.matches) {
      stopUnit(unit);
      unit.el.style.opacity = '0';
      return Promise.resolve();
    }
    stopUnit(unit);
    const maxBlur = customBlur ?? getMaxBlur(unit.el);
    unit.blur.setAttribute('stdDeviation', '0');
    unit.matrix.setAttribute('values', matrixStr(1, 0));
    unit.el.style.filter = `url(#${unit.id})`;

    return new Promise(resolve => {
      unit.timer = setTimeout(() => {
        unit.timer = null;
        const t0 = performance.now();
        function frame(now) {
          const p = Math.min((now - t0) / durationMs, 1);
          const std = maxBlur * easeIn(p);
          unit.blur.setAttribute('stdDeviation', std.toFixed(2));

          const k = Math.min(p / 0.3, 1);
          const amp = 1 + (AMP_INIT - 1) * k;
          const off = OFF_INIT * k;
          unit.matrix.setAttribute('values', matrixStr(amp, off));

          if (p < 1) {
            unit.raf = requestAnimationFrame(frame);
          } else {
            unit.raf = null;
            unit.el.style.opacity = '0';
            unit.el.style.filter = '';
            resolve();
          }
        }
        unit.raf = requestAnimationFrame(frame);
      }, delayMs);
    });
  }

  // Expose goo helpers for preloader counter
  window.vdsgnGoo = { createGooUnit, setInitialGoo, revealUnit, hideUnit, easeInOut };

  // 1. Per-character staggered wave hover (bleibtgleich.dev animateLink) on all text links
  function initCharRoll(root = document) {
    if (preference.matches) return;
    const targets = root.querySelectorAll(
      '.site-header a, .header-contact > span, .intro-scroll-line, .project h3, .contact-info a, .footer-social a, .ghost-breadcrumb a, .ghost-info a, .ghost-footer a, .ghost-more-grid a span'
    );

    targets.forEach(el => {
      if (el.dataset.charRollInit) return;
      const raw = el.textContent;
      if (!raw || !raw.trim()) return;
      el.dataset.charRollInit = '1';

      const interactive = el.closest('a, button') || el;
      if (!interactive.getAttribute('aria-label')) {
        interactive.setAttribute('aria-label', interactive.textContent.replace(/\s+/g, ' ').trim());
      }
      if (!el.closest('.project-link') && !el.closest('.ghost-more-grid') && !el.closest('.intro-scroll')) {
        interactive.setAttribute('data-char-roll', '');
      }

      const chars = [...raw];
      const totalChars = chars.filter(ch => ch.trim() !== '').length || 1;
      const stepMs = Math.min(14, 75 / totalChars);

      const frag = document.createDocumentFragment();
      const tokens = raw.split(/(\s+)/);
      let charIndex = 0;

      tokens.forEach(token => {
        if (!token) return;
        if (/^\s+$/.test(token)) {
          frag.appendChild(document.createTextNode(token));
          return;
        }
        const wordSpan = document.createElement('span');
        wordSpan.className = 'char-roll-word';
        wordSpan.setAttribute('aria-hidden', 'true');

        [...token].forEach(ch => {
          const slot = document.createElement('span');
          slot.className = 'char-roll-slot';
          slot.style.setProperty('--char-d', `${(charIndex * stepMs).toFixed(1)}ms`);

          const top = document.createElement('span');
          top.className = 'char-roll-top';
          top.textContent = ch;

          const shadow = document.createElement('span');
          shadow.className = 'char-roll-shadow';
          shadow.textContent = ch;

          slot.append(top, shadow);
          wordSpan.appendChild(slot);
          charIndex++;
        });

        frag.appendChild(wordSpan);
      });

      el.textContent = '';
      el.appendChild(frag);
    });
  }

  initCharRoll();
  window.vdsgnInitCharRoll = initCharRoll;

  // 1b. ~30% liquid/goo hover on Services (.expertise-item) and Footer CTA handle (.footer-handle)
  if (!preference.matches) {
    document.querySelectorAll('.expertise-item, .contact-social a, .footer-handle').forEach(el => {
      let target = el.querySelector('.expertise-item-text');
      if (!target) {
        target = document.createElement('span');
        target.className = 'goo-hover-text';
        target.style.display = 'inline-block';
        while (el.firstChild) target.appendChild(el.firstChild);
        el.appendChild(target);
      }
      const unit = createGooUnit(target);
      unit.blur.setAttribute('stdDeviation', '0');
      unit.matrix.setAttribute('values', matrixStr(1, 0));
      el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') hoverUnit(unit, true); });
      el.addEventListener('pointerleave', () => hoverUnit(unit, false));
      el.addEventListener('focus', () => hoverUnit(unit, true));
      el.addEventListener('blur', () => hoverUnit(unit, false));
    });
  }

  if (!('IntersectionObserver' in window) || preference.matches) {
    document.documentElement.classList.remove('js-text-motion');
    return;
  }

  // 2. True line-by-line cascade animation for ALL gray secondary text
  const graySlideTargets = [];

  function splitVisualLines(el, baseDelay = 0, stepMs = 65) {
    const rawHtml = el.innerHTML;
    const paragraphs = rawHtml.split(/<br\s*\/?>|\n\n/i).map(s => s.trim()).filter(Boolean);
    const hasExplicitBreaks = /<br\s*\/?>/i.test(rawHtml);

    if (hasExplicitBreaks) {
      el.innerHTML = '';
      paragraphs.forEach((line, idx) => {
        const mask = document.createElement('span');
        mask.className = 'gray-line-mask';
        const inner = document.createElement('span');
        inner.className = 'gray-line-inner';
        inner.style.transitionDelay = `${baseDelay + idx * stepMs}ms`;
        inner.innerHTML = line;
        mask.appendChild(inner);
        el.appendChild(mask);
      });
      return [...el.querySelectorAll('.gray-line-inner')];
    }

    // Measure actual rendered visual lines word-by-word
    const text = el.textContent.trim();
    if (!text) return [];
    const blocks = text.split(/\n+/).map(b => b.trim()).filter(Boolean);
    const allLines = [];

    blocks.forEach((block, blockIdx) => {
      if (blockIdx > 0) allLines.push('');
      const words = block.split(/\s+/);
      el.innerHTML = '';
      const spans = words.map((word, wi) => {
        const s = document.createElement('span');
        s.textContent = word;
        el.appendChild(s);
        if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
        return s;
      });

      let currentTop = null;
      let lineWords = [];
      spans.forEach(s => {
        const top = s.offsetTop;
        if (currentTop === null || Math.abs(top - currentTop) <= 3) {
          currentTop = currentTop === null ? top : currentTop;
          lineWords.push(s.textContent);
        } else {
          allLines.push(lineWords.join(' '));
          currentTop = top;
          lineWords = [s.textContent];
        }
      });
      if (lineWords.length) allLines.push(lineWords.join(' '));
    });

    el.innerHTML = '';
    let lineIdx = 0;
    allLines.forEach(line => {
      if (line === '') {
        const spacer = document.createElement('span');
        spacer.style.cssText = 'display:block;height:.9em';
        el.appendChild(spacer);
        return;
      }
      const mask = document.createElement('span');
      mask.className = 'gray-line-mask';
      const inner = document.createElement('span');
      inner.className = 'gray-line-inner';
      inner.style.transitionDelay = `${baseDelay + lineIdx * stepMs}ms`;
      inner.textContent = line;
      mask.appendChild(inner);
      el.appendChild(mask);
      lineIdx++;
    });

    return [...el.querySelectorAll('.gray-line-inner')];
  }

  function animateGrayTextUpdate(el, text) {
    if (preference.matches) {
      el.textContent = text;
      return;
    }
    el.textContent = text;
    const inners = splitVisualLines(el, 0, 55);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        inners.forEach(node => node.classList.add('is-visible'));
      });
    });
  }

  window.vdsgnAnimateGrayLines = animateGrayTextUpdate;

  function initGrayTargets() {
    document.querySelectorAll('.intro-description, .footer-note p').forEach(el => {
      splitVisualLines(el, 120, 70);
      graySlideTargets.push(el);
    });

    document.querySelectorAll('.expertise-description, .ghost-about').forEach(el => {
      splitVisualLines(el, 40, 65);
      graySlideTargets.push(el);
    });

    document.querySelectorAll('.contact-info a, .ghost-info dd').forEach((el, idx) => {
      const mask = document.createElement('span');
      mask.className = 'gray-line-mask';
      const inner = document.createElement('span');
      inner.className = 'gray-line-inner';
      inner.style.transitionDelay = `${idx * 75}ms`;
      while (el.firstChild) inner.appendChild(el.firstChild);
      mask.appendChild(inner);
      el.appendChild(mask);
      graySlideTargets.push(el);
    });
  }

  const grayObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.querySelectorAll('.gray-line-inner').forEach(s => s.classList.add('is-visible'));
      grayObserver.unobserve(entry.target);
    });
  }, { threshold: 0.15 });

  // 3. Gooey Liquid Morph Reveal on bold [data-text-reveal] display elements
  const groups = new Map();
  document.querySelectorAll('[data-text-reveal]').forEach(heading => {
    let lines = [...heading.querySelectorAll('.intro-line')];
    if (!lines.length) lines = [heading];

    const units = lines.map(lineEl => {
      const wrap = document.createElement('span');
      wrap.className = 'goo-line';
      while (lineEl.firstChild) wrap.appendChild(lineEl.firstChild);
      lineEl.appendChild(wrap);
      const unit = createGooUnit(wrap);
      setInitialGoo(unit);
      return unit;
    });

    groups.set(heading, units);
  });

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRatio < 0.15) continue;
      const units = groups.get(entry.target);
      entry.target.classList.add('text-ready');
      if (units) {
        units.forEach((unit, idx) => revealUnit(unit, idx * 90));
      }
      observer.unobserve(entry.target);
    }
  }, { threshold: [0, 0.15] });

  function startObserving() {
    document.documentElement.classList.remove('js-text-motion');
    initGrayTargets();
    groups.forEach((_, heading) => observer.observe(heading));
    graySlideTargets.forEach(el => grayObserver.observe(el));
  }

  if (document.documentElement.classList.contains('is-loading')) {
    window.addEventListener('rise:ready', startObserving, { once: true });
  } else if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 500))]).then(startObserving);
  } else {
    startObserving();
  }

  preference.addEventListener('change', () => {
    if (!preference.matches) return;
    observer.disconnect();
    grayObserver.disconnect();
    document.documentElement.classList.remove('js-text-motion');
    groups.forEach((units, heading) => {
      heading.classList.add('text-ready');
      units.forEach(u => { stopUnit(u); u.el.style.filter = ''; });
    });
    document.querySelectorAll('.gray-line-inner').forEach(el => el.classList.add('is-visible'));
  });
})();
