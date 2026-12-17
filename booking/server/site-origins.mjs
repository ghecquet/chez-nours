export const STAGING_ORIGIN = 'https://staging.chez-nours.com';
export const SITE_ORIGIN = 'https://chez-nours.com';

const ownerOrigins = new Map([
  [STAGING_ORIGIN, 'https://owner-staging.chez-nours.com'],
  [SITE_ORIGIN, 'https://owner.chez-nours.com'],
]);

export function namedSite(publicOrigin) {
  const origin = String(publicOrigin).replace(/\/$/, '');
  const ownerOrigin = ownerOrigins.get(origin);
  return ownerOrigin ? { origin, ownerOrigin } : null;
}

export function webhookSiteOrigin(publicOrigin = STAGING_ORIGIN) {
  const site = namedSite(publicOrigin);
  if (!site) throw new Error('PUBLIC_ORIGIN must be the Chez Nours site or staging HTTPS origin');
  return site.origin;
}
