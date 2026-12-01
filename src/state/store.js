// A store in its smallest form: one immutable state object, replaced on
// every change, and listeners told right away. Rendering synchronously on
// each change keeps the page and the frame height in step with the state.

/**
 * @template S
 * @param {S} initial
 */
export function createStore(initial) {
  let state = initial;
  const listeners = new Set();

  /** @returns {S} */
  function get() {
    return state;
  }

  /**
   * Merges a patch into the state, or the patch a function works out from
   * the current state.
   * @param {Partial<S> | ((state: S) => Partial<S>)} patch
   */
  function set(patch) {
    state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
    for (const listener of [...listeners]) listener(state);
  }

  /**
   * @param {(state: S) => void} listener
   * @returns {() => void} stops listening
   */
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { get, set, subscribe };
}
