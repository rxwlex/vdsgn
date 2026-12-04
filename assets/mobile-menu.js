(() => {
  const toggle = document.querySelector('.menu-toggle');
  const drawer = document.getElementById('mobile-menu');
  if (!toggle || !drawer) return;

  const root = document.documentElement;
  const mq = matchMedia('(min-width: 768px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const navSpans = [...drawer.querySelectorAll('.mobile-menu-nav a span')];
  let units = null;
  let isOpen = false;

  function ensureUnits() {
    if (units || reduced.matches || !window.vdsgnGoo) return units;
    units = navSpans.map(span => {
      const u = window.vdsgnGoo.createGooUnit(span);
      window.vdsgnGoo.setInitialGoo(u);
      return u;
    });
    return units;
  }

  function setOpen(next) {
    if (isOpen === next) return;
    isOpen = next;
    root.classList.toggle('is-menu-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
    drawer.setAttribute('aria-hidden', String(!isOpen));

    const list = ensureUnits();
    if (isOpen) {
      drawer.removeAttribute('inert');
      if (list && !reduced.matches) {
        list.forEach((u, idx) => window.vdsgnGoo.revealUnit(u, 150 + idx * 85, 880, 36));
      }
    } else {
      drawer.setAttribute('inert', '');
      if (list && !reduced.matches) {
        setTimeout(() => {
          if (!isOpen) list.forEach(u => window.vdsgnGoo.setInitialGoo(u));
        }, 520);
      }
    }
  }

  drawer.setAttribute('inert', '');

  toggle.addEventListener('click', () => setOpen(!isOpen));

  drawer.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    setOpen(false);
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen) {
      setOpen(false);
      toggle.focus();
    }
  });

  mq.addEventListener('change', event => {
    if (event.matches && isOpen) setOpen(false);
  });
})();
