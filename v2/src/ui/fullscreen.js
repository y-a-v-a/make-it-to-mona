/**
 * Phones only. Android and iPad browsers go full screen when asked. Safari on an iPhone does not,
 * but a game that was added to the home screen opens without browser bars, so there we say that.
 */
export function setUpFullscreen({ button, tip }) {
  const page = document.documentElement;
  const request = page.requestFullscreen ?? page.webkitRequestFullscreen;
  const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
  const current = () => document.fullscreenElement ?? document.webkitFullscreenElement;
  const iPhone = /iPhone|iPod/.test(navigator.userAgent);
  const touch = matchMedia('(pointer: coarse)').matches;
  const installed = navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const possible = !iPhone && !!request && !!(document.fullscreenEnabled ?? document.webkitFullscreenEnabled);

  button.hidden = !touch || installed || !possible;
  tip.hidden = !touch || installed || possible;
  button.addEventListener('click', async () => {
    button.blur();
    try {
      await (current() ? exit.call(document) : request.call(page, { navigationUI: 'hide' }));
    } catch { /* the browser said no: keep playing in the tab */ }
  });
}
