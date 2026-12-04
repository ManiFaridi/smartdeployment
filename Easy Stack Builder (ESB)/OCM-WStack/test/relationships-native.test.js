// SPDX-License-Identifier: Apache-2.0
const test=require('node:test'), assert=require('node:assert/strict');
const load=require('./flow-library.cjs');

test('native invitation and acceptance notifications carry the authenticated UI scope',async()=>{
 const libs=load(['errors','credentials','adapters'],{libraries:{http:{},offers:{}}});
 const calls=[],adapter=new libs.adapters.Adapters({didcommTopic:'didcomm-connector',didcommEventType:'didcomm.message',relationshipHosts:['peer.example']},{});
 adapter.call=async(...args)=>{calls.push(args);return 'https://peer.example/invitation';};
 const scope={tenant:'tenant',group:'group',account:'account'};
 await adapter.relationAction(scope,null,'invitations',{});
 await adapter.relationAction(scope,null,'accept',{invitation:'https://peer.example/invitation'});
 for(const args of calls){assert.equal(args[4].properties.tenant_id,'tenant');assert.equal(args[4].properties.group_id,'group');}
});
test('relationship list and detail read the native block registry instead of inferring status',async()=>{
  let blocked=false, unavailable=false; const paths=[];
  const c={group:'ours'}; const native={remoteDid:'did:peer:partner',group:'ours',properties:{label:'Partner'}};
  const lib=load(['errors','credentials','adapters'],{libraries:{http:{},offers:{}}});
  const adapter=new lib.adapters.Adapters({}, {async call(service,path){
    paths.push(path);
    if(path==='/admin/connections?group=ours')return [native,{remoteDid:'did:peer:other',group:'other'}];
    if(path.startsWith('/admin/connections/isblocked/')){if(unavailable)throw Object.assign(Error(),{code:'UPSTREAM_UNAVAILABLE'});return blocked;}
    return native;
  }});
  assert.equal((await adapter.relationships(c)).items[0].status,'connected');
  blocked=true;
  assert.equal((await adapter.relationship(c,native.remoteDid)).blocked,true);
  assert.equal((await adapter.relationships(c)).items[0].status,'blocked');
  assert.ok(!paths.some(x=>x.includes('other')),'Does not inspect another group');
  unavailable=true;
  const result=(await adapter.relationships(c)).items[0];
  assert.equal(result.status,'unknown');assert.equal(result.statusReason,'UPSTREAM_UNAVAILABLE');
  await assert.rejects(adapter.relationship(c,native.remoteDid),{code:'UPSTREAM_UNAVAILABLE'});
});

test('relationship detail exposes the native block state and available lineage fields',async()=>{
  const lib=load(['errors','modules/Relationships']);
  const native={remoteDid:'did:peer:partner',blocked:true,group:'ours',properties:{label:'Partner',issuer:'did:web:issuer',direction:'inbound'}};
  const module=lib['modules/Relationships'];
  const result=await module.execute.call({adapters:{async relationship(){return native;}}},'relationship',{},native.remoteDid);
  assert.equal(result.did,native.remoteDid);assert.equal(result.blocked,true);assert.equal(result.status,'blocked');
  assert.equal(result.label,'Partner');assert.equal(result.issuer,'did:web:issuer');assert.equal(result.holder,null);
});
