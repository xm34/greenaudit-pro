'use strict';
// Stand-in for 'npm:@base44/sdk' inside the bundled analysis functions.
module.exports = {
  createClientFromRequest() {
    return globalThis.__GREENAUDIT_RUNTIME__.client;
  },
  createClient() {
    return globalThis.__GREENAUDIT_RUNTIME__.client;
  },
};
