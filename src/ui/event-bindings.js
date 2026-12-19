/* Centralized delegated bindings for static and dynamically rendered UI controls. */
export function bindGameEvents({ document: documentRef, window: windowRef, clicks = {}, inputs = {}, dexFilter, pileModalClick, pagehide, visibilitychange }) {
  documentRef.addEventListener('click', event => {
    const element = event.target?.closest?.('button[id]');
    if (!element || !documentRef.contains(element)) return;
    const handler = clicks[element.id];
    if (typeof handler === 'function' && !element.disabled) handler(event);
  });

  documentRef.addEventListener('input', event => {
    const element = event.target?.closest?.('[id]');
    if (!element || !documentRef.contains(element)) return;
    const handler = inputs[element.id];
    if (typeof handler === 'function') handler(event);
  });

  if (typeof dexFilter === 'function') {
    documentRef.addEventListener('click', event => {
      const button = event.target?.closest?.('[data-dex-filter]');
      if (button && documentRef.contains(button)) dexFilter(button.dataset.dexFilter);
    });
  }

  const pileModal = documentRef.getElementById('pileModal');
  if (pileModal && typeof pileModalClick === 'function') pileModal.addEventListener('click', pileModalClick);
  if (typeof pagehide === 'function') windowRef.addEventListener('pagehide', pagehide);
  if (typeof visibilitychange === 'function') documentRef.addEventListener('visibilitychange', visibilitychange);
}
