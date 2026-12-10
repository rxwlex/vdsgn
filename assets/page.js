(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lenis, frame = null;
  let ready = !document.documentElement.classList.contains('is-loading');
  function tick(time) { if (!lenis) return; lenis.raf(time); frame = requestAnimationFrame(tick); }
  function sync() {
    if (reduced.matches) { cancelAnimationFrame(frame); frame = null; lenis?.destroy(); lenis = null; }
    else if (!lenis && window.Lenis) { lenis = new Lenis({ lerp: .1, wheelMultiplier: 1 }); if (!document.hidden && ready) frame = requestAnimationFrame(tick); }
  }
  sync(); reduced.addEventListener('change', sync);
  window.addEventListener('rise:ready', () => { ready = true; if (lenis && frame === null && !document.hidden) frame = requestAnimationFrame(tick); }, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(frame); frame = null; } else if (ready && lenis && frame === null) frame = requestAnimationFrame(tick); });
  const sheet = document.querySelector('.page-sheet');
  if (document.documentElement.classList.contains('has-blue-hero') && sheet) {
    const updateHeroHeader = () => {
      document.documentElement.classList.toggle('is-over-hero', sheet.getBoundingClientRect().top > 24);
    };
    updateHeroHeader();
    window.addEventListener('scroll', updateHeroHeader, { passive: true });
    window.addEventListener('resize', updateHeroHeader, { passive: true });
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!lenis || !link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1)); if (!target) return;
    event.preventDefault(); history.replaceState(null, '', link.hash);
    if (target.id === 'contact') lenis.scrollTo(document.documentElement.scrollHeight);
    else if (target.id === 'selected-work' && sheet && document.documentElement.classList.contains('has-blue-hero')) lenis.scrollTo(sheet, { offset: 0 });
    else lenis.scrollTo(target, { offset: target.id === 'top' ? 0 : -90 });
  });
  const description = document.getElementById('expertise-description');
  const serviceList = document.querySelector('.expertise-list');
  if (description && serviceList) {
    const initial = description.textContent.trim();
    let currentText = initial;
    const showDescription = text => {
      if (!text || currentText === text) return;
      currentText = text;
      if (window.vdsgnAnimateGrayLines && !reduced.matches) {
        window.vdsgnAnimateGrayLines(description, text);
      } else {
        description.textContent = text;
      }
    };
    const update = button => { if (button) showDescription(button.dataset.description); };
    serviceList.querySelectorAll('.expertise-item').forEach(button => {
      button.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') update(button); });
      button.addEventListener('focus', () => update(button));
      button.addEventListener('click', () => update(button));
    });
    serviceList.addEventListener('pointerleave', () => { if (!serviceList.contains(document.activeElement)) showDescription(initial); });
    serviceList.addEventListener('focusout', event => { if (!serviceList.contains(event.relatedTarget)) showDescription(initial); });
  }
  if ('IntersectionObserver' in window) {
    const row = document.querySelector('.clients-row');
    new IntersectionObserver(entries => row.classList.toggle('is-offscreen', !entries[0].isIntersecting), { threshold: .01 }).observe(document.querySelector('.clients-viewport'));
    if (!reduced.matches) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
      }), { threshold: .01, rootMargin: '100px 0px' });
      document.querySelectorAll('.project').forEach(el => { el.classList.add('reveal'); observer.observe(el); });
    }
  }
})();
