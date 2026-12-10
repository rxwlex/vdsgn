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

  // Hardware separable SVG gooey filter for wide initial load reveal (zero banding)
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

  // Two-pass separable 21-tap Gaussian blur (= 441-tap 21x21 equivalent) with spatially varying sigma:
  // Eliminates all sampling artifacts & aliasing while keeping razor-sharp edges outside the cursor.
  const VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const COMMON_FIELD = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform vec2 u_res;
    uniform vec2 u_mouse;
    uniform vec2 u_trail;
    uniform float u_hover;

    float localField(vec2 uv) {
      vec2 aspect = vec2(u_res.x / u_res.y, 1.0);
      float d1 = length((uv - u_mouse) * aspect);
      float d2 = length((uv - u_trail) * aspect);
      float f1 = smoothstep(0.24, 0.0, d1);
      float f2 = smoothstep(0.19, 0.0, d2) * 0.62;
      float f = clamp(max(f1, f2), 0.0, 1.0);
      return f * f * (3.0 - 2.0 * f) * u_hover;
    }
  `;

  // Pass 1: horizontal 21-tap Gaussian blur into FBO (stores blurred alpha in RGBA)
  const FRAG_H = COMMON_FIELD + `
    void main() {
      vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
      float loc = localField(uv);
      if (loc < 0.001) {
        float a = texture2D(u_tex, uv).a;
        gl_FragColor = vec4(a, a, a, a);
        return;
      }
      float sigma = loc * 0.0155;
      float stepX = sigma * (u_res.y / u_res.x) * 0.145;
      float sum = 0.0;
      float wSum = 0.0;
      for (int i = -10; i <= 10; i++) {
        float fi = float(i);
        float w = exp(-(fi * fi) * 0.045);
        sum += texture2D(u_tex, uv + vec2(fi * stepX, 0.0)).a * w;
        wSum += w;
      }
      float a = sum / wSum;
      gl_FragColor = vec4(a, a, a, a);
    }
  `;

  // Pass 2: vertical 21-tap Gaussian blur + gooey alpha threshold to screen
  const FRAG_V = COMMON_FIELD + `
    uniform vec3 u_ink;
    void main() {
      // Note: FBO texture is already upright (v_uv.y = 0 at bottom), while localField expects top-down uv
      vec2 screenUV = vec2(v_uv.x, 1.0 - v_uv.y);
      float loc = localField(screenUV);
      if (loc < 0.001) {
        float a = texture2D(u_tex, v_uv).a;
        gl_FragColor = vec4(u_ink * a, a);
        return;
      }
      float sigma = loc * 0.0155;
      float stepY = sigma * 0.145;
      float sum = 0.0;
      float wSum = 0.0;
      for (int i = -10; i <= 10; i++) {
        float fi = float(i);
        float w = exp(-(fi * fi) * 0.045);
        sum += texture2D(u_tex, v_uv + vec2(0.0, fi * stepY)).a * w;
        wSum += w;
      }
      float blurred = sum / wSum;
      float amp = 1.0 + 9.6 * loc;
      float off = -3.85 * loc;
      float gooA = clamp(blurred * amp + off, 0.0, 1.0);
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

  function link(gl, vs, fs) {
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    return prog;
  }

  function initWebGL(el, svgMarkup) {
    const PAD_RATIO = 0.22;
    const TEX_W = 2048;
    const TEX_H = Math.round(TEX_W * (VH / VW));

    const canvas = document.createElement('canvas');
    canvas.className = 'ency-logo-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const pct = (PAD_RATIO * 100).toFixed(1);
    canvas.style.cssText =
      `position:absolute;left:-${pct}%;top:-${pct}%;width:${(100 + PAD_RATIO * 200).toFixed(1)}%;` +
      `height:${(100 + PAD_RATIO * 200).toFixed(1)}%;display:block;pointer-events:none;`;

    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return false;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fsH = compile(gl, gl.FRAGMENT_SHADER, FRAG_H);
    const fsV = compile(gl, gl.FRAGMENT_SHADER, FRAG_V);
    if (!vs || !fsH || !fsV) return false;

    const progH = link(gl, vs, fsH);
    const progV = link(gl, vs, fsV);
    if (!progH || !progV) return false;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const locH = {
      aPos: gl.getAttribLocation(progH, 'a_pos'),
      uRes: gl.getUniformLocation(progH, 'u_res'),
      uMouse: gl.getUniformLocation(progH, 'u_mouse'),
      uTrail: gl.getUniformLocation(progH, 'u_trail'),
      uHover: gl.getUniformLocation(progH, 'u_hover'),
    };
    const locV = {
      aPos: gl.getAttribLocation(progV, 'a_pos'),
      uRes: gl.getUniformLocation(progV, 'u_res'),
      uMouse: gl.getUniformLocation(progV, 'u_mouse'),
      uTrail: gl.getUniformLocation(progV, 'u_trail'),
      uHover: gl.getUniformLocation(progV, 'u_hover'),
      uInk: gl.getUniformLocation(progV, 'u_ink'),
    };

    const inkColor = getComputedStyle(el).color || 'rgb(31, 26, 36)';
    const rgb = (inkColor.match(/\d+/g) || [31, 26, 36]).map(n => parseInt(n, 10) / 255);
    gl.useProgram(progV);
    gl.uniform3f(locV.uInk, rgb[0], rgb[1], rgb[2]);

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

      const srcTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);

      // Intermediate FBO for horizontal blur pass
      const fbo = gl.createFramebuffer();
      const fboTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const r = canvas.getBoundingClientRect();
        const w = Math.max(2, Math.round(r.width * dpr));
        const h = Math.max(2, Math.round(r.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.bindTexture(gl.TEXTURE_2D, fboTex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
      }
      resize();
      window.addEventListener('resize', () => { resize(); renderFrame(); }, { passive: true });

      const revealFid = `ency-hero-rev-${Math.random().toString(36).slice(2, 7)}`;
      const revFilter = reduced.matches ? null : createRevealFilter(revealFid);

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
        const w = canvas.width, h = canvas.height;
        gl.viewport(0, 0, w, h);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);

        // Pass 1: Horizontal blur -> fboTex
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.useProgram(progH);
        gl.enableVertexAttribArray(locH.aPos);
        gl.vertexAttribPointer(locH.aPos, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, srcTex);
        gl.uniform2f(locH.uRes, w, h);
        gl.uniform2f(locH.uMouse, smx, smy);
        gl.uniform2f(locH.uTrail, tmx, tmy);
        gl.uniform1f(locH.uHover, hoverAmt);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // Pass 2: Vertical blur + gooey threshold -> screen
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.useProgram(progV);
        gl.enableVertexAttribArray(locV.aPos);
        gl.vertexAttribPointer(locV.aPos, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, fboTex);
        gl.uniform2f(locV.uRes, w, h);
        gl.uniform2f(locV.uMouse, smx, smy);
        gl.uniform2f(locV.uTrail, tmx, tmy);
        gl.uniform1f(locV.uHover, hoverAmt);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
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
