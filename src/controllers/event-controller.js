/* Owns event selection state and persistence for route-event encounters. */
export function createEventController({
  getState,
  getActiveNode,
  events,
  chooseEventForAct,
  save,
  random = Math.random
}) {
  function getRandomEvent() {
    const current = getState();
    if (!current) throw new Error('Cannot select a random event without an active run.');

    const act = getActiveNode()?.act ?? Math.floor(((current.routeStep || 0) + 1) / 15);
    current.eventsSeenByAct = current.eventsSeenByAct && typeof current.eventsSeenByAct === 'object'
      ? current.eventsSeenByAct
      : {};

    const selection = chooseEventForAct(events, current.eventsSeenByAct[act] || [], random);
    if (!selection.event) throw new Error('No random events are available.');

    current.eventsSeenByAct[act] = selection.seenTitles;
    save();
    return selection.event;
  }

  return Object.freeze({ getRandomEvent });
}
