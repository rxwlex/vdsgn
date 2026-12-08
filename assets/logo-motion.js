(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const svgUrl = (isEn ? '../' : '') + 'assets/ency-logo.svg?v=1';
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
  const ns = 'http://www.w3.org/2000/svg';
  const matrixStr = (amp, off) =>
    `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${amp.toFixed(3)} ${off.toFixed(3)}`;

  // Hardware separable SVG gooey filter used ONLY for the wide initial load reveal (zero banding)
  function createRevealFilter(id) {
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

  // Spatially varying gooey shader:
  // Single pass, zero mask seam. Blur radius sigma(uv) and goo threshold vary continuously
  // from 0 (razor sharp) outside the cursor to ~Services-level organic gooey right under the pointer.
  const VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform vec2 u_res;
    uniform vec2 u_mouse;      // normalized UV (0..1, 0..1)
    uniform vec2 u_trail;      // trailing UV for soft liquid wake
    uniform float u_hover;     // 0..1 overall hover intensity
    uniform float u_reveal;    // 0..1 initial load gooey reveal (1 = melted, 0 = crisp)
    uniform float u_opacity;   // 0..1 fade in
    uniform vec3 u_ink;

    // Smooth radial influence around cursor + subtle trailing wake
    float localField(vec2 uv) {
      vec2 aspect = vec2(u_res.x / u_res.y, 1.0);
      float d1 = length((uv - u_mouse) * aspect);
      float d2 = length((uv - u_trail) * aspect);
      float r1 = 0.37;
      float r2 = 0.31;
      float f1 = smoothstep(r1, 0.0, d1);
      float f2 = smoothstep(r2, 0.0, d2) * 0.62;
      float f = clamp(max(f1, f2), 0.0, 1.0);
      return f * f * (3.0 - 2.0 * f) * u_hover;
    }

    void main() {
      // Map screen UV (with generous padding so goo never clips) to logo texture UV
      // Texture has 20% padding on all sides around the logo
      vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);

      float loc = localField(uv);
      float amt = max(u_reveal, loc);

      if (amt < 0.002) {
        float a = texture2D(u_tex, uv).a * u_opacity;
        gl_FragColor = vec4(u_ink * a, a);
        return;
      }

      // Spatially varying Gaussian blur radius in UV units:
      // Reveal goes wide (0.055), localized cursor hover slightly richer (~+5% over Services)
      float sigma = max(u_reveal * 0.055, loc * 0.0235);
      vec2 stepUV = vec2(sigma * (u_res.y / u_res.x), sigma) * 0.42;

      // Smooth 7x7 isotropic Gaussian kernel (49 taps) for silky ink edges with zero banding
      float sum = 0.0;
      float wSum = 0.0;
      for (int ix = -3; ix <= 3; ix++) {
        for (int iy = -3; iy <= 3; iy++) {
          vec2 off = vec2(float(ix), float(iy));
          float w = exp(-dot(off, off) * 0.24);
          sum += texture2D(u_tex, uv + off * stepUV).a * w;
          wSum += w;
        }
      }

      float blurred = sum / wSum;

      // Exact same feColorMatrix alpha-threshold gooey curve as text-motion.js:
      // reveal: amp 1->20, off 0->-8; cursor hover: slightly stronger organic melt
      float revAmp = 1.0 + 19.0 * u_reveal;
      float revOff = -8.0 * u_reveal;
      float locAmp = 1.0 + 9.6 * loc;
      float locOff = -3.85 * loc;

      float amp = max(revAmp, locAmp);
      float off = min(revOff, locOff);

      float gooA = clamp(blurred * amp + off, 0.0, 1.0) * u_opacity;
      gl_FragColor = vec4(u_ink * gooA, gooA);
    }
  `;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  }

  function initWebGL(el, svgMarkup) {
    // Render crisp high-DPI texture with 20% padding around logo so goo never clips
    const PAD_RATIO = 0.22;
    const TEX_W = 1024;
    const TEX_H = Math.round(TEX_W * (VH / VW));

    const canvas = document.createElement('canvas');
    canvas.className = 'ency-logo-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    // Extend canvas slightly beyond logo box so local gooey spill never clips at edges
    const pct = (PAD_RATIO * 100).toFixed(1);
    canvas.style.cssText =
      `position:absolute;left:-${pct}%;top:-${pct}%;width:${(100 + PAD_RATIO * 200).toFixed(1)}%;` +
      `height:${(100 + PAD_RATIO * 200).toFixed(1)}%;display:block;pointer-events:none;`;

    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return false;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return false;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uTrail = gl.getUniformLocation(prog, 'u_trail');
    const uHover = gl.getUniformLocation(prog, 'u_hover');
    const uReveal = gl.getUniformLocation(prog, 'u_reveal');
    const uOpacity = gl.getUniformLocation(prog, 'u_opacity');
    const uInk = gl.getUniformLocation(prog, 'u_ink');

    // Parse current --ink color (#1f1a24)
    const inkColor = getComputedStyle(el).color || 'rgb(31, 26, 36)';
    const rgb = (inkColor.match(/\d+/g) || [31, 26, 36]).map(n => parseInt(n, 10) / 255);
    gl.uniform3f(uInk, rgb[0], rgb[1], rgb[2]);

    // Rasterize SVG into padded offscreen canvas for WebGL texture
    const img = new Image();
    const paddedSvg = svgMarkup.replace('fill="currentColor"', 'fill="#000000"');
    const blob = new Blob([paddedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    el.innerHTML = '';
    el.appendChild(canvas);
    el.classList.add('is-ready');

    img.onload = () => {
      URL.revokeObjectURL(url);
      const off = document.createElement('canvas');
      off.width = TEX_W;
      off.height = TEX_H;
      const ctx = off.getContext('2d');
      const padX = TEX_W * (PAD_RATIO / (1 + 2 * PAD_RATIO));
      const padY = TEX_H * (PAD_RATIO / (1 + 2 * PAD_RATIO));
      ctx.drawImage(img, padX, padY, TEX_W - padX * 2, TEX_H - padY * 2);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const r = canvas.getBoundingClientRect();
        const w = Math.max(2, Math.round(r.width * dpr));
        const h = Math.max(2, Math.round(r.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uRes, canvas.width, canvas.height);
      }
      resize();
      window.addEventListener('resize', () => { resize(); renderFrame(); }, { passive: true });

      const revealFid = `ency-hero-rev-${Math.random().toString(36).slice(2, 7)}`;
      const revFilter = reduced.matches ? null : createRevealFilter(revealFid);

      let revealAmt = 0;
      let opacityAmt = 1;
      let revealStart = 0;
      let revealing = false;
      let revealed = reduced.matches;

      let mx = 0.5, my = 0.5;
      let smx = 0.5, smy = 0.5;
      let tmx = 0.5, tmy = 0.5;
      let targetHover = 0, hoverAmt = 0;
      let raf = null;
      let lastNow = 0;

      function renderFrame() {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uMouse, smx, smy);
        gl.uniform2f(uTrail, tmx, tmy);
        gl.uniform1f(uHover, hoverAmt);
        gl.uniform1f(uReveal, 0.0);
        gl.uniform1f(uOpacity, 1.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      function tick(now) {
        const dt = lastNow ? Math.min((now - lastNow) / 16.6667, 2.5) : 1;
        lastNow = now;
        let keepRunning = false;

        if (revealing && revFilter) {
          const p = Math.min((now - revealStart) / 1300, 1);
          const e = easeOut(p);
          const op = easeOut(Math.min(1, p * 1.65));
          revFilter.blur.setAttribute('stdDeviation', (36 * (1 - e)).toFixed(2));
          revFilter.matrix.setAttribute('values', matrixStr(20 + (1 - 20) * e, -8 * (1 - e)));
          canvas.style.opacity = op.toFixed(3);
          if (p < 1) {
            keepRunning = true;
          } else {
            revealing = false;
            revealed = true;
            revFilter.blur.setAttribute('stdDeviation', '0');
            revFilter.matrix.setAttribute('values', matrixStr(1, 0));
            canvas.style.filter = '';
            canvas.style.opacity = '';
          }
        }

        // Frame-rate independent, silky viscous follow + liquid trailing wake
        const baseRate = targetHover > hoverAmt ? 0.085 : 0.055;
        const hLerp = 1 - Math.pow(1 - baseRate, dt);
        const mLerp = 1 - Math.pow(1 - 0.12, dt);
        const tLerp = 1 - Math.pow(1 - 0.048, dt);

        hoverAmt += (targetHover - hoverAmt) * hLerp;
        smx += (mx - smx) * mLerp;
        smy += (my - smy) * mLerp;
        tmx += (smx - tmx) * tLerp;
        tmy += (smy - tmy) * tLerp;

        const moving =
          Math.abs(mx - smx) + Math.abs(my - smy) +
          Math.abs(smx - tmx) + Math.abs(smy - tmy) > 0.0008;

        if (hoverAmt > 0.002 || targetHover > 0 || moving) {
          if (hoverAmt < 0.002 && targetHover === 0) hoverAmt = 0;
          else keepRunning = true;
        }

        renderFrame();
        if (keepRunning) {
          raf = requestAnimationFrame(tick);
        } else {
          raf = null;
          lastNow = 0;
        }
      }

      function kick() {
        if (!raf) {
          lastNow = 0;
          raf = requestAnimationFrame(tick);
        }
      }

      function startReveal() {
        if (!revFilter) return;
        revealing = true;
        revealStart = performance.now();
        revFilter.blur.setAttribute('stdDeviation', '36');
        revFilter.matrix.setAttribute('values', matrixStr(20, -8));
        canvas.style.filter = `url(#${revealFid})`;
        canvas.style.opacity = '0';
        renderFrame();
        kick();
      }

      if (reduced.matches) {
        renderFrame();
      } else if (pageReady) {
        startReveal();
      } else {
        canvas.style.opacity = '0';
        renderFrame();
        window.addEventListener('rise:ready', startReveal, { once: true });
      }

      if (!reduced.matches && matchMedia('(hover: hover)').matches) {
        const MARGIN = 24;
        window.addEventListener('pointermove', ev => {
          if (ev.pointerType === 'touch' || !revealed) return;
          const logoRect = el.getBoundingClientRect();
          const inside =
            ev.clientX >= logoRect.left - MARGIN &&
            ev.clientX <= logoRect.right + MARGIN &&
            ev.clientY >= logoRect.top - MARGIN &&
            ev.clientY <= logoRect.bottom + MARGIN;

          if (inside) {
            const cRect = canvas.getBoundingClientRect();
            mx = (ev.clientX - cRect.left) / cRect.width;
            my = (ev.clientY - cRect.top) / cRect.height;
            if (hoverAmt < 0.01) {
              smx = tmx = mx;
              smy = tmy = my;
            }
            targetHover = 1;
            kick();
          } else if (targetHover !== 0) {
            targetHover = 0;
            kick();
          }
        }, { passive: true });

        window.addEventListener('pointerleave', () => {
          if (targetHover !== 0) {
            targetHover = 0;
            kick();
          }
        });
      }
    };
    img.src = url;
    return true;
  }

  fetch(svgUrl)
    .then(r => r.text())
    .then(text => {
      const m = text.match(/d="([^"]+)"/);
      if (!m) return;
      const svgMarkup =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VX} ${VY} ${VW} ${VH}">` +
          `<path fill="currentColor" fill-rule="evenodd" d="${m[1]}"/>` +
        `</svg>`;

      containers.forEach(el => {
        if (!initWebGL(el, svgMarkup)) {
          el.innerHTML = svgMarkup;
          el.classList.add('is-ready');
        }
      });
    })
    .catch(() => {});
})();
