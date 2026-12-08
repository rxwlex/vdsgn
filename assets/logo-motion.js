(() => {
  const containers = document.querySelectorAll('.studio-logo');
  if (!containers.length) return;
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const svgUrl = (isEn ? '../' : '') + 'assets/ency-logo.svg?v=1';
  const SLICES = 10;
  const VX = 381, VY = 54, VW = 880, VH = 840;

  fetch(svgUrl)
    .then(r => r.text())
    .then(text => {
      const m = text.match(/d="([^"]+)"/);
      if (!m) return;
      const d = m[1];
      containers.forEach((el, idx) => {
        const uid = 'ency-logo-' + idx;
        const sliceW = VW / SLICES;
        let defs = `<symbol id="${uid}-sym" viewBox="${VX} ${VY} ${VW} ${VH}"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></symbol>`;
        let body = '';
        for (let i = 0; i < SLICES; i++) {
          const x = +(VX + i * sliceW).toFixed(2);
          // Slight 1.5px overlap eliminates hairline seams between vertical slices
          const w = +(sliceW + (i < SLICES - 1 ? 1.5 : 0)).toFixed(2);
          const cid = `${uid}-c${i}`;
          defs += `<clipPath id="${cid}"><rect x="${x}" y="${VY}" width="${w}" height="${VH}"/></clipPath>`;
          body +=
            `<g clip-path="url(#${cid})">` +
              `<g class="logo-slice-track" style="--slice-d:${i * 32}ms">` +
                `<use href="#${uid}-sym" x="${VX}" y="${VY}" width="${VW}" height="${VH}"/>` +
                `<use href="#${uid}-sym" x="${VX}" y="${VY + VH}" width="${VW}" height="${VH}"/>` +
              `</g>` +
            `</g>`;
        }
        el.innerHTML = `<svg class="ency-logo-svg" viewBox="${VX} ${VY} ${VW} ${VH}" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
        el.classList.add('is-ready');
      });
    })
    .catch(() => {});
})();
