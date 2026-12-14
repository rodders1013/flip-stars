// HEAD bypasses the game's cache-first GET handler, even on older installations.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const workers = navigator.serviceWorker;
  const manual = location.pathname.endsWith('/update.html');
  let controller = workers.controller;
  let checking = false;
  let pending = false;
  function applyUpdate() {
    if (!pending || document.hidden) return;
    if (manual) {
      location.replace('index.html#home');
      return;
    }
    if (!document.querySelector('#home.on') || document.querySelector('.sheet.on, dialog[open]')) return;
    pending = false;
    location.reload();
  }
  workers.addEventListener('controllerchange', () => {
    const previous = controller;
    controller = workers.controller;
    if ((!previous && !manual) || !controller || pending) return;
    pending = true;
    const observer = new MutationObserver(applyUpdate);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'open'] });
    applyUpdate();
  });

  async function checkUpdate() {
    if (pending) return applyUpdate();
    if (document.hidden || checking || !navigator.onLine) return;
    checking = true;
    try {
      const response = await fetch('sw.js', { method: 'HEAD', cache: 'no-store' });
      if (!response.ok) throw Error('Release unavailable');
      const revision = response.headers.get('last-modified') || response.headers.get('etag');
      const url = new URL('sw.js', location.href);
      if (revision) url.searchParams.set('release', revision);
      if (!controller || controller.scriptURL !== url.href) {
        await workers.register(url.href, { updateViaCache: 'none' });
      } else if (manual) {
        location.replace('index.html#home');
      } else if (!revision) {
        await (await workers.ready).update();
      }
    } catch {
      // Offline play remains available even when a release check fails.
      if (manual) document.querySelector('p').textContent = 'Connect to the internet and try again.';
    } finally {
      checking = false;
    }
  }
  addEventListener('load', checkUpdate);
  document.addEventListener('visibilitychange', checkUpdate);
  addEventListener('online', checkUpdate);
  setInterval(checkUpdate, 5 * 60 * 1000);
}
