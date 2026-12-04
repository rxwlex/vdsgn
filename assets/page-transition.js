(() => {
  const key = 'rise-page-transition';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let pending = false;
  let busy = false;

  try {
    pending = sessionStorage.getItem(key) === '1' && !reduce.matches;
    sessionStorage.removeItem(key);
  } catch {}

  if (pending) document.documentElement.classList.add('rise-transition-pending');

  const style = document.createElement('style');
  style.textContent =
    'html.rise-transition-pending::before{content:"";position:fixed;inset:0;background:#fff;z-index:900;pointer-events:none}' +
    '.rise-transition-cover{position:fixed;inset:0;background:#fff;z-index:900;pointer-events:none;opacity:0}';
  document.head.append(style);

  function enter() {
    if (!pending) return;
    pending = false;
    const main = document.querySelector('main');
    const cover = document.createElement('div');
    cover.className = 'rise-transition-cover';
    cover.setAttribute('aria-hidden', 'true');
    cover.style.opacity = '1';
    document.body.append(cover);
    document.documentElement.classList.remove('rise-transition-pending');

    const anim = cover.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
    );

    if (main) {
      main.animate(
        [
          { opacity: 0, transform: 'translateY(18px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 680, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    }

    anim.finished.catch(() => {}).then(() => cover.remove());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enter, { once: true });
  } else {
    enter();
  }

  document.addEventListener('click', event => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      reduce.matches ||
      busy
    ) return;

    const a = event.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;

    const href = a.getAttribute('href');
    if (!href || href.startsWith('#')) return;

    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;

    event.preventDefault();
    busy = true;
    try { sessionStorage.setItem(key, '1'); } catch {}

    const cover = document.createElement('div');
    cover.className = 'rise-transition-cover';
    cover.setAttribute('aria-hidden', 'true');
    document.body.append(cover);

    const main = document.querySelector('main');
    if (main) {
      main.animate(
        [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-10px)' }
        ],
        { duration: 300, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', fill: 'forwards' }
      );
    }

    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        location.href = url.href;
      }
    };

    cover.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 220, delay: 140, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', fill: 'forwards' }
    ).finished.then(finish, finish);

    setTimeout(finish, 700);
  });

  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    busy = false;
    document.documentElement.classList.remove('rise-transition-pending');
    document.querySelectorAll('.rise-transition-cover').forEach(e => e.remove());
    document.querySelector('main')?.getAnimations().forEach(a => a.cancel());
  });
})();
