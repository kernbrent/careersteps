import { suffixRules } from './domain-rules.js';

const exact = new Set(), wildcard = new Set(), exception = new Set();
for (const rule of suffixRules.split('\n')) {
  if (rule.startsWith('!')) exception.add(rule.slice(1));
  else if (rule.startsWith('*.')) wildcard.add(rule.slice(2));
  else exact.add(rule);
}

function siteHost(value) {
  try { return new URL(value).hostname.toLowerCase().replace(/\.$/, ''); }
  catch { return ''; }
}

export function registeredDomain(value) {
  const host = siteHost(value);
  if (!host.includes('.') || /^(?:\d+\.){3}\d+$/.test(host)) return host;
  const labels = host.split('.');
  let suffixLength = 1;
  for (let i = 0; i < labels.length; i++) {
    const suffix = labels.slice(i).join('.');
    if (exception.has(suffix)) { suffixLength = labels.length - i - 1; break; }
    if (exact.has(suffix)) suffixLength = Math.max(suffixLength, labels.length - i);
    if (i && wildcard.has(suffix)) suffixLength = Math.max(suffixLength, labels.length - i + 1);
  }
  return labels.slice(-(suffixLength + 1)).join('.');
}

export function groupSites(sites, { query = '', mode = 'all' } = {}) {
  const groups = new Map(), q = query.trim().toLowerCase();
  for (const site of sites) {
    const host = siteHost(site.publicUrl);
    const domain = registeredDomain(site.publicUrl);
    const key = domain || 'site:' + site.id;
    if (!groups.has(key)) groups.set(key, { key, domain, primary: null, members: [] });
    const group = groups.get(key);
    group.members.push(site);
    if (host && (host === domain || host === 'www.' + domain)) {
      const primaryHost = siteHost(group.primary?.publicUrl);
      if (!group.primary || (host === domain && primaryHost !== domain)) group.primary = site;
    } else if (!domain) {
      group.primary ||= site;
    }
  }
  return [...groups.values()].map(group => ({
    ...group,
    visible: group.members.filter(site =>
      (mode === 'all' || site.mode === mode) &&
      (!q || group.domain.includes(q) || [site.name, site.publicUrl, site.category, site.username, site.notes]
        .some(value => String(value ?? '').toLowerCase().includes(q)))
    ),
  })).filter(group => group.visible.length);
}
