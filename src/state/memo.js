// The two ways a derived value is kept instead of worked out again. Each
// call builds its own cache, owned by whoever holds the function: nothing is
// remembered at module level.

/**
 * A function that answers from its last call while it is given the very
 * same arguments.
 * @template {(...args: any[]) => any} F
 * @param {F} fn
 * @returns {F}
 */
export function memo(fn) {
  let args = null;
  let value;
  return (...next) => {
    if (!args || next.length !== args.length || next.some((arg, i) => arg !== args[i])) {
      value = fn(...next);
      args = next;
    }
    return value;
  };
}

/**
 * A function of an object that gives the same result back for the same
 * object, as long as what else it depends on, said as text, did not change.
 * A list mapped through it keeps the results of the items that stayed.
 * @template {object} T, V
 * @param {(item: T, ...rest: any[]) => V} make
 * @param {(item: T, ...rest: any[]) => string} [signature] what `rest` means for this item
 * @returns {(item: T, ...rest: any[]) => V}
 */
export function perItem(make, signature = () => "") {
  const made = new WeakMap();
  return (item, ...rest) => {
    const sig = signature(item, ...rest);
    const known = made.get(item);
    if (known && known.sig === sig) return known.value;
    const value = make(item, ...rest);
    made.set(item, { sig, value });
    return value;
  };
}
