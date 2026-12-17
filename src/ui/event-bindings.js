/* Centralized binding for static UI controls and lifecycle events. */
(() => {
  function bindGameEvents({ document: documentRef, window: windowRef, clicks = {}, inputs = {}, dexFilter, pileModalClick, pagehide, visibilitychange }) {
    Object.entries(clicks).forEach(([id, handler]) => {
      const element = documentRef.getElementById(id);
      if (element && typeof handler === 'function') element.addEventListener('click', handler);
    });
    Object.entries(inputs).forEach(([id, handler]) => {
      const element = documentRef.getElementById(id);
      if (element && typeof handler === 'function') element.addEventListener('input', handler);
    });
    if (typeof dexFilter === 'function') {
      documentRef.querySelectorAll('[data-dex-filter]').forEach(button => {
        button.addEventListener('click', () => dexFilter(button.dataset.dexFilter));
      });
    }
    const pileModal = documentRef.getElementById('pileModal');
    if (pileModal && typeof pileModalClick === 'function') pileModal.addEventListener('click', pileModalClick);
    if (typeof pagehide === 'function') windowRef.addEventListener('pagehide', pagehide);
    if (typeof visibilitychange === 'function') documentRef.addEventListener('visibilitychange', visibilitychange);
  }

  window.EmberQuestBindings = Object.freeze({ bindGameEvents });
})();
