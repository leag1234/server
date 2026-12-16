const {describe, test, expect} = require('@jest/globals');
const http = require('http');
const https = require('https');
const {RequestFilteringHttpAgent, RequestFilteringHttpsAgent} = require('../../Common/sources/requestFilteringAgent');

// GHSA-r3r9-wp5j-pq5g: request-filtering-agent versions that throw synchronously from createConnection() for a
// literal private IP crash the process when the request starts outside a promise (a redirect followed from a
// response handler). The agents we use must keep blocking private addresses and report the block through the
// request 'error' event.
function requestOutcome(protocol, port, agent) {
  return new Promise(resolve => {
    let req;
    try {
      req = protocol.get({host: '127.0.0.1', port, path: '/', agent, rejectUnauthorized: false});
    } catch (e) {
      resolve('thrown: ' + e.message);
      return;
    }
    req.on('error', e => resolve('error: ' + e.message));
    req.on('response', () => resolve('response'));
  });
}

describe('request filtering agent', () => {
  test.each([
    ['http', http, () => new RequestFilteringHttpAgent({})],
    ['https', https, () => new RequestFilteringHttpsAgent({})]
  ])('a private literal IP is blocked through the error event, without a synchronous throw (%s)', async (_name, protocol, makeAgent) => {
    let hits = 0;
    const server = http.createServer((req, res) => {
      hits++;
      res.end('reachable');
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const {port} = server.address();
    try {
      const outcome = await requestOutcome(protocol, port, makeAgent());
      expect(outcome).toMatch(/^error: .*not allowed/);
      expect(hits).toBe(0);
    } finally {
      server.close();
    }
  });

  test('a private literal IP stays reachable when the configuration allows private addresses', async () => {
    const server = http.createServer((req, res) => res.end('reachable'));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const {port} = server.address();
    try {
      const outcome = await requestOutcome(http, port, new RequestFilteringHttpAgent({allowPrivateIPAddress: true}));
      expect(outcome).toBe('response');
    } finally {
      server.close();
    }
  });
});
