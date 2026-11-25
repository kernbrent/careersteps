import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import { fixture, req, signed } from './helpers.mjs';

test('saved links are private, domain-owned, persistent and independently removable',async()=>{
  const env=fixture(), call=(p,o)=>worker.fetch(req(p,o),env);
  assert.equal((await call('/api/saved-links')).status,401);
  const headers=await signed(worker,env);
  const data={domain:'metrorelief.org',title:'Staff shortcut',url:'https://metro.careersteps.net/staff/'};
  assert.equal((await call('/api/saved-links',{method:'POST',headers:{Cookie:headers.Cookie},body:data})).status,403);
  assert.equal((await worker.fetch(req('/api/saved-links',{method:'POST',headers:{...headers,Origin:'https://example.com'},body:data}),env)).status,403);
  assert.equal((await call('/api/saved-links',{method:'POST',headers,body:{...data,domain:'example.com'}})).status,404);
  const created=await call('/api/saved-links',{method:'POST',headers,body:data});
  assert.equal(created.status,201);
  const {link}=await created.json();
  assert.equal(link.domain,'metrorelief.org');
  assert.equal(link.url,data.url);
  assert.equal((await call('/api/saved-links',{method:'POST',headers,body:data})).status,409);
  assert.deepEqual((await (await call('/api/saved-links',{headers})).json()).links,[link]);
  assert.equal((await call('/api/saved-links/'+link.id,{method:'DELETE',headers})).status,200);
  assert.deepEqual((await (await call('/api/saved-links',{headers})).json()).links,[]);
  assert.equal((await (await call('/api/sites',{headers})).json()).sites.length,12);
});

test('saved URLs reject insecure protocols, embedded login details, and access tokens',async()=>{
  const env=fixture(),headers=await signed(worker,env);
  for(const url of ['javascript:alert(1)','http://metrorelief.org/','https://username:pass@metrorelief.org/','https://metrorelief.org/?access_token=example','https://metrorelief.org/#staff_key=example']){
    const response=await worker.fetch(req('/api/saved-links',{method:'POST',headers,body:{domain:'metrorelief.org',title:'Staff',url}}),env);
    assert.equal(response.status,422);
  }
});
