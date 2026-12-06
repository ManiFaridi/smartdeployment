// SPDX-License-Identifier: Apache-2.0
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const load = require('./flow-library.cjs');
const compact = claims => ['eyJhbGciOiJFUzI1NiJ9', Buffer.from(JSON.stringify(claims)).toString('base64url'), 'fixture-signature'].join('.');

test('ordinary JWT import preserves bytes and normal verification delegates to the native Signer', async () => {
  const libs = load(['errors', 'credentials', 'adapters'], {libraries: {http: {}, offers: {}}});
  const raw = compact({iss: 'did:web:issuer.example', exp: Math.floor(Date.now()/1000)+3600,
    vc: {type: ['VerifiableCredential'], credentialSubject: {id: 'did:web:holder.example'}}});
  const calls = [];
  const adapter = new libs.adapters.Adapters({tenant: 'ocm'}, {call: async (service, endpoint, options) => {
    calls.push({service, endpoint, options}); return {valid: true};
  }});
  adapter.call = async (...args) => { assert.equal(args[1], 'storage'); assert.equal(args[3], 'PUT'); assert.equal(args[4], raw); };
  adapter.storagePath = () => '/credential/ocm/test';
  adapter.raw = async () => raw;
  const imported = await adapter.importCredential({tenant:'ocm',group:'test'}, {credential:raw}, 'jwt-fixture');
  assert.equal(imported.credentialId, 'jwt-fixture');
  const result = await adapter.verify({}, 'jwt-fixture');
  assert.equal(result.format, 'jwt_vc_json'); assert.equal(result.overall, 'valid');
  assert.equal(calls.length, 1); assert.equal(calls[0].service, 'signer');
  assert.equal(calls[0].endpoint, '/v1/credential/verify');
  assert.equal(calls[0].options.headers['x-format'], 'jwt_vc_json');
  assert.equal(Buffer.from(calls[0].options.body.credential, 'base64').toString(), raw);
  assert.equal(Object.hasOwn(calls[0].options.body, 'disclosureFrame'), false);
});

test('ordinary JWT receives native rejection and declared expiry without reporting success', async () => {
  const libs = load(['errors','credentials','adapters'], {libraries:{http:{},offers:{}}});
  for (const [valid, exp] of [[false, 4102444800], [true, 946684800]]) {
    const adapter = new libs.adapters.Adapters({}, {call:async()=>({valid})});
    adapter.raw=async()=>compact({iss:'did:web:issuer.example',exp,vc:{type:['VerifiableCredential'],credentialSubject:{id:'did:web:holder'}}});
    assert.equal((await adapter.verify({},'fixture')).overall, 'invalid');
  }
});

test('holder key metadata renders in all actual UI languages without inventing a holder DID', () => {
  const {credentials} = load(['errors','credentials']);
  const summary = credentials.summarize('fixture', compact({cnf:{jwk:{kty:'EC',crv:'P-256',kid:'holder-key',x:'not-displayed'}},vc:{type:['VerifiableCredential']}}));
  assert.equal(summary.holder.id, null); assert.equal(summary.holder.label, null);
  assert.deepEqual(Object.keys(summary.holder.key).sort(), ['crv','kid','kty']);
  const source = fs.readFileSync(path.join(__dirname,'../charts-runtime/files/ui/index.js'),'utf8');
  const start = source.indexOf('function holderLabel('), end = source.indexOf('\nconst locales =');
  const holderLabel = vm.runInNewContext('('+source.slice(start,end)+')');
  const json = source.slice(source.indexOf('{',end), source.indexOf('\n};',end)+2);
  const locales = JSON.parse(json);
  for(const [language, expected] of [['en','Holder key binding'],['de','Schlüsselbindung des Inhabers'],['fr','Liaison de clé du titulaire']]) {
    const t = key => locales[language][key];
    assert.equal(holderLabel(summary,t), expected+' (EC, P-256, holder-key)');
    assert.equal(holderLabel({holder:{kind:'key-binding',id:'did:key:123'}},t),'did:key:123');
    assert.equal(holderLabel({holder:{kind:'not-declared'}},t),t('notDeclared'));
  }
});
