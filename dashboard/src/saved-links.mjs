import { registeredDomain } from '../public/domain-groups.js';
import { Problem, body, json } from './security.mjs';

export const savedLinksSchema = `
CREATE TABLE saved_links (
  id TEXT PRIMARY KEY, domain TEXT NOT NULL, title TEXT NOT NULL,
  url TEXT NOT NULL, created_at INTEGER NOT NULL, UNIQUE(domain,url)
);
CREATE INDEX saved_links_domain ON saved_links(domain,created_at);
`;

function normalizeLink(entry) {
  const { domain, title, url } = entry ?? {};
  if (typeof domain !== 'string' || !/^[a-z0-9](?:[a-z0-9.-]{0,250}[a-z0-9])?$/.test(domain) ||
      !domain.includes('.') || registeredDomain('https://' + domain) !== domain) {
    throw new Problem(422, 'Choose an existing website domain.');
  }
  if (typeof title !== 'string' || !title.trim() || title.length > 100 || /[\x00-\x1f\x7f]/.test(title)) {
    throw new Problem(422, 'Enter a link name of 1 to 100 characters.');
  }
  let link;
  try { if (typeof url !== 'string' || url.length > 1600 || /[\x00-\x1f\x7f]/.test(url)) throw Error(); link = new URL(url); }
  catch { throw new Problem(422, 'Enter a valid HTTPS link.'); }
  if (link.protocol !== 'https:' || link.username || link.password || !link.hostname.includes('.') ||
      link.hostname.includes(':') || /^\d+\./.test(link.hostname)) {
    throw new Problem(422, 'Enter an HTTPS link without an embedded username or password.');
  }
  const sensitive = /(?:^|[_-])(?:password|passwd|passcode|secret|token|auth|signature|api[_-]?key|staff[_-]?key)(?:$|[_-])/i;
  if ([...link.searchParams.keys(), ...new URLSearchParams(link.hash.slice(1)).keys()].some(key => sensitive.test(key))) {
    throw new Problem(422, 'Save the sign-in page, not a URL containing an access key or token.');
  }
  return { domain, title: title.trim(), url: link.href };
}

export async function savedLinks(request, env, id) {
  if (request.method === 'GET' && !id) {
    const {results} = await env.DB.prepare('SELECT id, domain, title, url FROM saved_links ORDER BY created_at, id').all();
    return json({links:results});
  }
  if (request.method === 'POST' && !id) {
    const link = normalizeLink(await body(request, 4000));
    const {results} = await env.DB.prepare('SELECT public_url FROM sites').all();
    if (!results.some(row => registeredDomain(row.public_url) === link.domain)) throw new Problem(404, 'This website domain is not in your dashboard.');
    const row = await env.DB.prepare('INSERT INTO saved_links(id,domain,title,url,created_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM saved_links WHERE domain=?) < 100 ON CONFLICT(domain,url) DO NOTHING RETURNING id,domain,title,url')
      .bind(crypto.randomUUID(),link.domain,link.title,link.url,Date.now(),link.domain).first();
    if (!row) throw new Problem(409, 'That link is already saved, or this tile has reached 100 links.');
    return json({link:row},201);
  }
  if (request.method === 'DELETE' && id) {
    const result = await env.DB.prepare('DELETE FROM saved_links WHERE id=?').bind(id).run();
    if (!result.meta.changes) throw new Problem(404, 'That saved link was already removed.');
    return json({ok:true});
  }
  throw new Problem(405, 'Method not allowed.');
}

// Optional production-only starter links. Once installed, later removals stay removed.
export function bootstrapSavedLinks(storage, raw) {
  if (!raw || storage.sql.exec("SELECT value FROM settings WHERE key='saved_links_bootstrap_v1'").toArray().length) return;
  const entries = JSON.parse(raw);
  if (!Array.isArray(entries) || entries.length > 20) throw Error('Invalid starter links');
  const links = entries.map(normalizeLink);
  storage.transactionSync(() => {
    const known = storage.sql.exec('SELECT public_url FROM sites').toArray().map(row => registeredDomain(row.public_url));
    for (const link of links) {
      if (!known.includes(link.domain)) continue;
      storage.sql.exec('INSERT INTO saved_links(id,domain,title,url,created_at) VALUES(?,?,?,?,?) ON CONFLICT(domain,url) DO NOTHING',
        crypto.randomUUID(),link.domain,link.title,link.url,Date.now()).toArray();
    }
    storage.sql.exec("INSERT INTO settings(key,value) VALUES('saved_links_bootstrap_v1','1')").toArray();
  });
}
