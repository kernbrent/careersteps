// Actual marks from the corresponding site projects, served from this dashboard's origin.
const logoByHost = new Map(Object.entries({
  'careersteps.net': 'career-steps.png',
  'dashboard.careersteps.net': 'career-steps.png',
  'dashboard-test.careersteps.net': 'career-steps.png',
  'admin-api.careersteps.net': 'career-steps.png',
  'christiansteps.net': 'christian-steps.png',
  'hopesojourns.com': 'hope-sojourns.png',
  'test.hopesojourns.com': 'hope-sojourns.png',
  'prayer.hopesojourns.com': 'prayer-portal.png',
  'prayer-test.hopesojourns.com': 'prayer-portal.png',
  'choice1recruiting.com': 'choice1.png',
  'joshbeyondborders.org': 'josh-beyond-borders.png',
  'ntxearthquakes.com': 'ntx-earthquakes.png',
  'streetfc.org': 'street-fc.png',
  'intervarsity.careersteps.net': 'benzi-george.svg',
  'lightappraisal.com': 'light-appraisal.svg',
  'lightappraisal.careersteps.net': 'light-appraisal.svg',
  'lightappraisals.careersteps.net': 'light-appraisal.svg',
  'metrorelief.org': 'metro-relief.png',
  'metro.careersteps.net': 'metro-relief.png',
  'portalworks.careersteps.net': 'portalworks.svg',
  'coffee-nutz.com': 'coffee-nutz.png',
  // Official TONI&GUY Help Centre wordmark (support.toniandguy.com).
  'toniguy.careersteps.net': 'toni-and-guy.png',
  'toniguy.com': 'toni-and-guy.png',
}));

export function siteLogo(site) {
  try {
    const url = new URL(site.publicUrl);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
    const logo = logoByHost.get(host);
    return logo ? '/site-logos/' + logo : null;
  } catch {
    return null;
  }
}
