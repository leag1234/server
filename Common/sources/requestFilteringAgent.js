// SPDX-FileCopyrightText: 2026 ElixirOffice contributors
// SPDX-License-Identifier: AGPL-3.0-only

'use strict';

// request-filtering-agent 2.x throws from createConnection() when it blocks a literal IP address
// (GHSA-r3r9-wp5j-pq5g). Inside a callback, such as a redirect that follow-redirects starts from a response
// handler, nothing catches that throw and the process stops. These agents pass the error to the createConnection
// callback instead: Node's http.Agent then reports it through the request 'error' event.
const filtering = require('request-filtering-agent');

function reportThrownBlock(err, callback) {
  if (typeof callback !== 'function') {
    throw err;
  }
  process.nextTick(callback, err);
  return undefined;
}

class RequestFilteringHttpAgent extends filtering.RequestFilteringHttpAgent {
  createConnection(options, callback) {
    try {
      return super.createConnection(options, callback);
    } catch (err) {
      return reportThrownBlock(err, callback);
    }
  }
}

class RequestFilteringHttpsAgent extends filtering.RequestFilteringHttpsAgent {
  createConnection(options, callback) {
    try {
      return super.createConnection(options, callback);
    } catch (err) {
      return reportThrownBlock(err, callback);
    }
  }
}

module.exports = {RequestFilteringHttpAgent, RequestFilteringHttpsAgent};
