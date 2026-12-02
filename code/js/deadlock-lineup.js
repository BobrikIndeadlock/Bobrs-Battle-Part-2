(() => {
  'use strict';

  const size = 6;
  function valid(assignment, picks) {
    return Array.isArray(assignment) && assignment.length === size &&
      picks.length === size && new Set(assignment).size === size &&
      Array.from(assignment).every(hero => picks.includes(hero));
  }

  const api = Object.freeze({size, valid});
  globalThis.BobrsDeadlockLineup = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
