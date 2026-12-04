(() => {
  const root = document.documentElement;
  const loader = document.querySelector('.page-loader');
  const number = loader?.querySelector('.loader-number');
  if (!loader || !number || !root.classList.contains('is-loading')) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const goo = window.vdsgnGoo;
  let done = false;
  const numberUnit = goo && !reduced.matches ? goo.createGooUnit(number) : null;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function finish() {
    if (done) return;
    done = true;
    clearTimeout(window.riseLoaderTimeout);

    if (!reduced.matches) {
      root.classList.add('is-revealing');

      const meltDone = numberUnit
        ? goo.hideUnit(numberUnit, 0, 380, 46)
        : number.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }).finished.catch(() => {});

      await wait(110);
      root.classList.add('hero-entering');
      root.classList.remove('is-loading');
      window.dispatchEvent(new Event('rise:ready'));

      const fadeDone = loader.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: 340, easing: 'cubic-bezier(0.25, 1, 0.5, 1)', fill: 'forwards' }
      ).finished.catch(() => {});

      await Promise.all([meltDone, fadeDone]);
    } else {
      root.classList.remove('is-loading');
      window.dispatchEvent(new Event('rise:ready'));
    }

    root.classList.remove('is-revealing');
    loader.remove();
    setTimeout(() => root.classList.remove('hero-entering'), 1600);
  }

  async function start() {
    if (reduced.matches) {
      await finish();
      return;
    }

    await Promise.race([
      document.fonts?.ready || Promise.resolve(),
      wait(220)
    ]);
    if (done) return;

    const steps = [7, 19, 36, 57, 83, 100];
    number.classList.add('is-shown');

    for (let i = 0; i < steps.length; i++) {
      if (done) return;
      number.textContent = String(steps[i]);
      if (numberUnit) {
        goo.revealUnit(numberUnit, 0, i === 0 ? 440 : 340, i === 0 ? 44 : 26);
      }
      await wait(i === steps.length - 1 ? 340 : 360);
    }

    await finish();
  }

  window.addEventListener('rise:loader-timeout', finish, { once: true });
  start().catch(finish);
})();
