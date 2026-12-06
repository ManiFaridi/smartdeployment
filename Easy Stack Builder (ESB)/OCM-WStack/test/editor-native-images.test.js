// SPDX-License-Identifier: Apache-2.0
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
test('editor persists operator native image baseline and rejects malformed JSON', () => {
  const html = fs.readFileSync(path.join(__dirname, '../ocmwstack.html'), 'utf8');
  const script = html.match(/<script type="text\/javascript">([\s\S]*?)<\/script>/)[1];
  let definition;
  vm.runInNewContext(script, { RED: { nodes: { registerType: (_name, value) => { definition = value; } } } });
  const field = definition.defaults.nativeImageOverrides;
  assert.equal(field.value, '{}');
  assert.equal(field.validate('{"signer":{"repository":"registry.example.org","name":"esb/signer","tag":"candidate@sha256:'+'a'.repeat(64)+'"}}'), true);
  assert.equal(field.validate('{broken'), false);
  assert.equal(field.validate('[]'), false);
  assert.match(html, /id="node-input-nativeImageOverrides"/);
});
