// SPDX-License-Identifier: Apache-2.0
const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./flow-library.cjs');
test('an owned issuer tenant repairs missing status, nonce and schema endpoints including the port', async () => {
  const libraries = load(['errors', 'issuer-bootstrap']);
  const writes = [];
  const origin = 'https://issuer.example:8443';
  const current = {credentialIssuer: origin, authorizationServers: [origin], credentialEndpoint: origin + '/api/issuance/credential'};
  const bootstrap = new libraries['issuer-bootstrap'].IssuerBootstrap({tenant:'peer',publicOrigin:origin}, {
    async call(service, path, options) { if (options) writes.push(JSON.parse(JSON.stringify(options.body))); else return current; }
  });
  await assert.rejects(bootstrap.ensure(), {code:'ISSUER_INITIALIZING'});
  assert.deepEqual(writes, [{...current,nonceEndpoint:origin+'/api/nonce',statusEndpoint:origin+'/api/status',schemaEndpoint:origin+'/api/schema'}]);
});
test('an externally managed tenant configuration is verified without overwriting it', async () => {
  const libraries = load(['errors', 'issuer-bootstrap']);
  let writes = 0;
  const bootstrap = new libraries['issuer-bootstrap'].IssuerBootstrap({tenant:'peer',publicOrigin:'https://issuer.example',managedUpstreamTenant:true}, {
    async call(service,path,options) { if (options) writes++; else return {credentialIssuer:'https://other.example'}; }
  });
  await assert.rejects(bootstrap.ensure(), {code:'ISSUER_TENANT_CONFIGURATION_CONFLICT'});
  assert.equal(writes, 0);
});
