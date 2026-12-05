'use strict';
function createUpdateState() {
  let current = { status: 'idle' };
  return {
    get() { return { ...current }; },
    set(next) {
      if (!next || typeof next.status !== 'string') throw new TypeError('An update status is required.');
      current = { ...current, ...next };
      return { ...current };
    }
  };
}
module.exports = { createUpdateState };
