import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { groupSites, registeredDomain } from '../public/domain-groups.js';
import { productionSchema, testSchema } from '../src/schema.mjs';

function registry(schema) {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const rows = db.prepare('SELECT id, name, public_url AS publicUrl, mode, category, notes FROM sites ORDER BY sort_order').all();
  db.close();
  return rows;
}

test('every seeded production website stays accessible under its public domain', () => {
  const sites = registry(productionSchema);
  const groups = groupSites(sites);
  assert.equal(groups.length, 9);
  assert.deepEqual(groups.flatMap(g => g.visible.map(s => s.id)).sort(), sites.map(s => s.id).sort());
  const career = groups.find(g => g.domain === 'careersteps.net');
  assert.equal(career.primary.id, 'careersteps');
  assert.deepEqual(career.members.map(s => s.id), ['careersteps', 'intervarsity', 'metro-review']);
  assert.equal(groups.find(g => g.domain === 'metrorelief.org').primary.id, 'metro-live');
  assert.deepEqual(groups.find(g => g.domain === 'hopesojourns.com').members.map(s => s.id), ['hopesojourns','prayer']);
});

test('host boundaries honor country and private suffixes, aliases, and subdomain-only groups', () => {
  assert.equal(registeredDomain('https://shop.example.co.uk'), 'example.co.uk');
  assert.equal(registeredDomain('https://preview.one.pages.dev'), 'one.pages.dev');
  assert.equal(registeredDomain('https://city.kawasaki.jp'), 'city.kawasaki.jp');
  assert.equal(registeredDomain('https://www.hopesojourns.com.'), 'hopesojourns.com');
  assert.equal(registeredDomain('http://127.0.0.1:3000'), '127.0.0.1');
  const testHope = groupSites(registry(testSchema)).find(g => g.domain === 'hopesojourns.com');
  assert.equal(testHope.primary, null);
  assert.deepEqual(testHope.visible.map(s => s.id), ['hopesojourns','prayer']);
});

test('search and filters find subdomains without creating separate top-level tiles', () => {
  const sites = registry(productionSchema);
  const [prayer] = groupSites(sites, {query:'prayer'});
  assert.equal(prayer.primary.id,'hopesojourns');
  assert.deepEqual(prayer.visible.map(s => s.id),['prayer']);
  const groups = groupSites(sites,{mode:'placeholder'});
  assert.deepEqual(groups.flatMap(g => g.visible.map(s => s.id)),['intervarsity','lightappraisal']);
  const preview = {id:'toni', publicUrl:'https://toniguy.careersteps.net/',mode:'public'};
  assert.equal(groupSites([...sites, preview])[0].members.at(-1).id, 'toni');
  const own = {...preview, publicUrl:'https://toniguy.com/'};
  assert.equal(groupSites([...sites, own]).at(-1).primary.id,'toni');
});
