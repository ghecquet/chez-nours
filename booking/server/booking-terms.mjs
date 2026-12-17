import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const version = '2026-12-16';
export const bookingTermsHtml = new Map();
export const BOOKING_TERMS = Object.freeze(Object.fromEntries(
  Object.entries({ fr: '', en: '.en', es: '.es' }).map(([language, suffix]) => {
    const url = `/conditions-generales-de-vente/${version}${suffix}.html`;
    const content = readFileSync(new URL('../public' + url, import.meta.url));
    bookingTermsHtml.set(url, content);
    return [language, Object.freeze({ version, url, sha256: createHash('sha256').update(content).digest('hex') })];
  }),
));
