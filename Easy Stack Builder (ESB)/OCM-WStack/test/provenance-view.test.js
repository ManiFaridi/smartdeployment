// SPDX-License-Identifier: Apache-2.0
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const load = require('./flow-library.cjs');
const source = fs.readFileSync(path.join(__dirname, '../charts-runtime/files/ui/index.js'), 'utf8');
const helper = source.slice(source.indexOf('function holderLabel('), source.indexOf('\nconst locales ='));
const component = source.slice(source.indexOf('const ProvenanceGraph ='), source.indexOf('// RelationshipsView'));
const h = (tag, props, children) => ({tag, children: children === undefined ? props : children});
function texts(node) {
  if (node == null) return [];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (typeof node === 'object') return texts(node.children);
  return [String(node)];
}

test('key-bound credentials render a localized provenance graph without a fabricated DID', () => {
  const {provenance} = load(['errors','credentials','provenance']);
  const raw = 'e30.' + Buffer.from(JSON.stringify({cnf:{jwk:{kty:'EC',crv:'P-256',kid:'holder-key'}},
    vc:{type:['VerifiableCredential'],credentialSubject:{name:'Fixture'}}})).toString('base64url') + '.signature';
  const graph = provenance.graph({fixture:raw}, 'fixture');
  const holder = graph.nodes.find(n => n.id === 'holder-key:fixture');
  assert.equal(holder.label, null);
  assert.equal(holder.holder.kind, 'key-binding');
  assert.equal(holder.did, undefined);
  const context = {h}; vm.runInNewContext(helper + component + '\nthis.view = ProvenanceGraph;', context);
  for (const label of ['Holder key binding','Schlüsselbindung des Inhabers','Liaison de clé du titulaire']) {
    const render = context.view.setup({graph,controller:{s:{},t:k=>k==='holderKeyBinding'?label:k,
      date:()=>'',openGraphNode:()=>{},can:()=>false,pre:()=>null}});
    assert.ok(texts(render()).includes(label+' (EC, P-256, holder-key)'));
    assert.equal(holder.label,null,'rendering must not mutate API data');
  }
});

const logoutStart = source.indexOf('async () => {', source.indexOf("button('logout',"));
const logoutBody = source.slice(logoutStart, source.indexOf('}) : null',logoutStart)+1);
function logoutFixture(implementation) {
  const s={me:{id:'test'},busy:false,items:[1],detail:{},result:{},claims:{},offer:'fixture'};
  let stopped=0;
  const handler=vm.runInNewContext('('+logoutBody+')',{s,auth:{logout:implementation},
    abort:{abort:()=>stopped++},socket:{disconnect:()=>stopped++},clearInterval:()=>{},timer:1,refreshTimer:2});
  return {s,handler,stopped:()=>stopped};
}
test('logout keeps the old screen busy until the server confirms, preventing a second login racing its redirect', async () => {
  let finish,calls=0;
  const f=logoutFixture(()=>{calls++;return new Promise(resolve=>{finish=resolve;});});
  const pending=f.handler();
  assert.equal(f.s.busy,true);assert.ok(f.s.me);assert.equal(f.stopped(),0);
  await f.handler();assert.equal(calls,1);
  finish();await pending;
  assert.equal(f.s.me,null);assert.equal(f.s.busy,true);assert.equal(f.stopped(),2);
});
test('a failed logout keeps the current actor and reports the error without presenting a fresh login form', async () => {
  const f=logoutFixture(async()=>{throw Error('UPSTREAM_UNAVAILABLE');});
  await f.handler();assert.ok(f.s.me);assert.equal(f.s.busy,false);assert.equal(f.stopped(),0);
  assert.equal(f.s.error.code,'UPSTREAM_UNAVAILABLE');
});
