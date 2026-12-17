'use strict';
// Stand-in for 'base44:runtime' inside the bundled analysis functions.
module.exports = {
  secrets: {
    get(name) {
      return globalThis.__GREENAUDIT_RUNTIME__.env(name) || null;
    },
  },
};
