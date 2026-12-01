const DAY_MS = 86_400_000;
const DEFAULT_RELEASE_LEAD_HOURS = 48;
const DEFAULT_POLICE_FORM_RETENTION_MONTHS = 6;

function isoDate(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError(`${label} must be YYYY-MM-DD`);
  const parsed = Date.parse(`${value}T12:00:00Z`);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== value) throw new TypeError(`${label} is invalid`);
  return value;
}

function isoDateTime(value, label) {
  const parsed = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(parsed.valueOf())) throw new TypeError(`${label} must be a date-time`);
  return parsed;
}

function addDays(value, days) {
  const date = new Date(`${isoDate(value, 'date')}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addMonths(value, months) {
  const date = new Date(`${isoDate(value, 'date')}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

function parisNoon(value) {
  const date = isoDate(value, 'date');
  let candidate = Date.parse(`${date}T12:00:00Z`);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  for (let i = 0; i < 3; i += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate))
      .filter(({ type }) => type !== 'literal')
      .map(({ type, value: part }) => [type, Number(part)]));
    const localAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    candidate += Date.parse(`${date}T12:00:00Z`) - localAsUtc;
  }
  return new Date(candidate);
}

function normalizeConfig(config = {}) {
  const releaseLeadHours = config.releaseLeadHours ?? DEFAULT_RELEASE_LEAD_HOURS;
  const policeFormRetentionMonths = config.policeFormRetentionMonths ?? DEFAULT_POLICE_FORM_RETENTION_MONTHS;
  if (!Number.isSafeInteger(releaseLeadHours) || releaseLeadHours < 0 || releaseLeadHours > 720) throw new TypeError('releaseLeadHours must be 0..720');
  if (!Number.isSafeInteger(policeFormRetentionMonths) || policeFormRetentionMonths < 1 || policeFormRetentionMonths > 24) throw new TypeError('policeFormRetentionMonths must be 1..24');
  return { releaseLeadHours, policeFormRetentionMonths };
}

/**
 * Evaluate whether sensitive arrival information may be released.
 * This pure policy never includes the sensitive fields themselves.
 */
export function evaluateStayAccess({ checkIn, checkOut, bookerNationality, travellerCount, validatedPoliceFormCount = 0, now = new Date(), cancelled = false, revoked = false, config } = {}) {
  const normalized = normalizeConfig(config);
  isoDate(checkIn, 'checkIn');
  isoDate(checkOut, 'checkOut');
  if (checkIn >= checkOut) throw new TypeError('checkOut must be after checkIn');
  if (!Number.isSafeInteger(travellerCount) || travellerCount < 1 || travellerCount > 99) throw new TypeError('travellerCount must be 1..99');
  if (!Number.isSafeInteger(validatedPoliceFormCount) || validatedPoliceFormCount < 0 || validatedPoliceFormCount > travellerCount) throw new TypeError('validatedPoliceFormCount is invalid');
  const at = isoDateTime(now, 'now');
  const releaseAt = new Date(parisNoon(addDays(checkIn, 0)).valueOf() - normalized.releaseLeadHours * 3_600_000);
  const checkoutAt = parisNoon(checkOut);
  const requiresPoliceForms = String(bookerNationality ?? '').toUpperCase() !== 'FR';
  const requiredPoliceForms = requiresPoliceForms ? travellerCount : 0;
  const base = { releaseAt: releaseAt.toISOString(), requiredPoliceForms, validatedPoliceFormCount };
  if (cancelled) return { ...base, status: 'CANCELLED', reason: 'RESERVATION_CANCELLED', released: false };
  if (revoked) return { ...base, status: 'REVOKED', reason: 'ACCESS_REVOKED', released: false };
  if (at >= checkoutAt) return { ...base, status: 'EXPIRED', reason: 'STAY_FINISHED', released: false };
  if (requiresPoliceForms && validatedPoliceFormCount < requiredPoliceForms) return { ...base, status: 'BLOCKED_POLICE_FORM', reason: 'POLICE_FORMS_INCOMPLETE', released: false };
  if (at < releaseAt) return { ...base, status: 'LOCKED', reason: 'RELEASE_WINDOW_NOT_REACHED', released: false };
  return { ...base, status: 'RELEASED', reason: 'RELEASE_WINDOW_OPEN', released: true };
}

/** Retention schedule projection; it contains dates and categories, never raw customer data. */
export function projectRetentionSchedule({ checkIn, checkOut, policeFormValidatedAt, erasureRequestedAt, config } = {}) {
  const normalized = normalizeConfig(config);
  isoDate(checkIn, 'checkIn');
  isoDate(checkOut, 'checkOut');
  const result = {
    policeForm: {
      category: 'police_form',
      legalRetentionUntil: addMonths(checkIn, normalized.policeFormRetentionMonths),
      deletionEligibleAt: addMonths(checkIn, normalized.policeFormRetentionMonths),
    },
    accessSecrets: { category: 'access_secret', deletionEligibleAt: checkOut, revokeAt: checkOut },
    customerContact: { category: 'customer_contact', erasureRequestedAt: erasureRequestedAt ? isoDateTime(erasureRequestedAt, 'erasureRequestedAt').toISOString() : null, action: erasureRequestedAt ? 'REVIEW_RESTRICTED_RETENTION' : 'RETAIN_UNTIL_REQUEST' },
  };
  if (policeFormValidatedAt) result.policeForm.validatedAt = isoDateTime(policeFormValidatedAt, 'policeFormValidatedAt').toISOString();
  return result;
}

export const STAY_ACCESS_DEFAULTS = Object.freeze({ releaseLeadHours: DEFAULT_RELEASE_LEAD_HOURS, policeFormRetentionMonths: DEFAULT_POLICE_FORM_RETENTION_MONTHS });
