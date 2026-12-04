(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lenis = null;
  let frame = null;

  if (!reduced.matches && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    const tick = t => { lenis.raf(t); frame = requestAnimationFrame(tick); };
    const sync = () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = null; }
      else if (frame === null) frame = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    history.replaceState(null, '', link.hash);
    if (lenis) {
      if (target.id === 'contact') lenis.scrollTo(document.documentElement.scrollHeight);
      else lenis.scrollTo(target, { offset: -90 });
    } else {
      window.scrollTo({ top: target.id === 'contact' ? document.documentElement.scrollHeight : target.offsetTop - 90, behavior: reduced.matches ? 'auto' : 'smooth' });
    }
  });
})();
