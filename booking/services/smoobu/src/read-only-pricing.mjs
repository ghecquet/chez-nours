import { signedSmoobuRead } from './signed-read.mjs';
import { calculateCauteretsTouristTax } from './cauterets-tourist-tax.mjs';

export const SMOOBU_READ_ONLY = 'SMOOBU_READ_ONLY';
const APARTMENT_DETAILS_TTL_MS = 60_000;
const ACCOMMODATION_PRICE_TYPES = new Set(['basePrice', 'longStayDiscount', 'coupon', 'additionalGuestFee', 'additionalChildFee']);

function euroMinor(amount) {
  if (typeof amount !== 'number') return null;
  const minor = Math.round(amount * 100);
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}

export function createSmoobuReadOnlyPricing({ key, secret, depositAddonId, touristTaxEnabled = false, fetchImpl, now = Date.now } = {}) {
  if (!key || !secret) throw new Error('SMOOBU_HMAC_CREDENTIALS_REQUIRED');

  async function read(args) {
    const response = await signedSmoobuRead({ ...args, key, secret, fetchImpl });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('SMOOBU_READ_FAILED');
    }
    return response.json();
  }

  let apartmentDetails;
  function readApartmentDetails(apartmentId) {
    if (apartmentDetails?.apartmentId === apartmentId && now() < apartmentDetails.expiresAt) {
      return apartmentDetails.promise;
    }
    const entry = { apartmentId, expiresAt: now() + APARTMENT_DETAILS_TTL_MS };
    entry.promise = read({ path: '/api/apartments/' + apartmentId }).then(details => {
      if (details.currency !== 'EUR') throw new Error('SMOOBU_PROPERTY_CURRENCY_MISMATCH');
      return details.rooms?.maxOccupancy;
    }).catch(error => {
      if (apartmentDetails === entry) apartmentDetails = undefined;
      throw error;
    });
    apartmentDetails = entry;
    return entry.promise;
  }

  let identity;
  function readIdentity() {
    identity ??= (async () => {
      const [user, properties] = await Promise.all([read({ path: '/api/me' }), read({ path: '/api/apartments' })]);
      const matches = properties.apartments?.filter(property => property.name === 'Chez Nours');
      const apartmentId = matches?.[0]?.id;
      if (matches?.length !== 1 || !Number.isSafeInteger(apartmentId) || !Number.isSafeInteger(user.id)) {
        throw new Error('SMOOBU_PROPERTY_NOT_VERIFIED');
      }
      await readApartmentDetails(apartmentId);
      return { apartmentId, customerId: user.id };
    })().catch(error => {
      identity = undefined;
      throw error;
    });
    return identity;
  }

  async function readDepositMinor() {
    const { apartmentId } = await readIdentity();
    const { addons } = await read({ path: '/api/addons/' + apartmentId });
    const matches = Array.isArray(addons) ? addons.filter(addon => addon.id === depositAddonId) : [];
    const [addon] = matches;
    const minor = addon?.amount === 0 ? 0 : euroMinor(addon?.amount);
    if (matches.length !== 1 || minor === null || addon.optional !== false || addon.usePercentage !== false
        || addon.calculationType !== 0 || addon.maxQuantity !== 1 || addon.tax !== 0
        || ![null, 0, 1].includes(addon.whereVisible)) {
      throw new Error('SMOOBU_DEPOSIT_ADDON_INVALID');
    }
    return minor;
  }

  return {
    readIdentity,
    ...(depositAddonId !== undefined ? { readDepositMinor } : {}),
    async readMaxGuests() {
      const { apartmentId } = await readIdentity();
      const maxGuests = await readApartmentDetails(apartmentId);
      if (!Number.isSafeInteger(maxGuests) || maxGuests < 1 || maxGuests > 99) {
        throw new Error('SMOOBU_CAPACITY_INVALID');
      }
      return maxGuests;
    },
    async readNights(dates) {
      const { apartmentId } = await readIdentity();
      const { data } = await read({
        path: '/api/rates',
        query: { 'apartments[]': apartmentId, start_date: dates[0], end_date: dates.at(-1) },
      });
      const rates = data?.[apartmentId];
      if (!rates || typeof rates !== 'object' || Array.isArray(rates)) throw new Error('SMOOBU_RATES_INVALID');
      return dates.map(date => {
        const rate = rates[date];
        const available = Number.isSafeInteger(rate?.available) && rate.available > 0;
        const priceMinor = euroMinor(rate?.price);
        return {
          date, status: available ? 'AVAILABLE' : 'UNAVAILABLE',
          reasonCode: available ? null : rate?.available === 0 ? 'PROVIDER_UNAVAILABLE' : 'PROVIDER_OBSERVATION_UNKNOWN',
          ...(available && priceMinor !== null ? { priceMinor, priceCurrency: 'EUR' } : {}),
        };
      });
    },

    async readQuote({ checkIn, checkOut, guestCount, adults }) {
      const { apartmentId, customerId } = await readIdentity();
      const result = await read({
        path: '/booking/checkApartmentAvailability',
        body: { arrivalDate: checkIn, departureDate: checkOut, guests: guestCount, apartments: [apartmentId], customerId },
      });
      if (!Array.isArray(result.availableApartments) || result.availableApartments.some(id => id !== apartmentId)) {
        throw new Error('SMOOBU_AVAILABILITY_INVALID');
      }
      if (!result.availableApartments.includes(apartmentId)) {
        const error = result.errorMessages?.[apartmentId];
        const minimumNights = error?.errorCode === 401 ? error.minimumLengthOfStay : null;
        const maxGuests = error?.errorCode === 400 ? error.numberOfGuest : null;
        return {
          available: false, totalMinor: null,
          ...(Number.isSafeInteger(minimumNights) && minimumNights > 0 ? { minimumNights } : {}),
          ...(Number.isSafeInteger(maxGuests) && maxGuests > 0 ? { maxGuests } : {}),
        };
      }
      const quote = result.prices?.[apartmentId];
      const euros = quote?.currency === 'EUR' || quote?.currency === '€';
      const totalMinor = euros ? euroMinor(quote.price) : null;
      if (totalMinor === null) return { available: true, totalMinor };
      const depositMinor = depositAddonId === undefined ? 0 : await readDepositMinor();
      // Smoobu's quote already includes this required Booking Engine item.
      if (totalMinor <= depositMinor) throw new Error('SMOOBU_DEPOSIT_QUOTE_INVALID');
      const stayMinor = totalMinor - depositMinor;
      const cleaning = Array.isArray(quote.priceElements) ? quote.priceElements.filter(item => item?.type === 'cleaningFee') : [];
      const cleaningFeeMinor = cleaning.length === 1 && cleaning[0].currencyCode === 'EUR'
        ? euroMinor(cleaning[0].amount) : null;
      let touristTaxMinor = 0;
      if (touristTaxEnabled && adults !== undefined) {
        const elements = quote.priceElements;
        // The configured deposit and separately priced cleaning are outside the accommodation tax base.
        // Reject unrecognised charges so a tourist tax configured independently in Smoobu cannot be charged twice.
        if (!Array.isArray(elements) || !elements.some(item => item?.type === 'basePrice')
            || elements.some(item => !item || item.currencyCode !== 'EUR' || (item.tax != null && item.tax !== 0)
              || typeof item.amount !== 'number' || !Number.isSafeInteger(Math.round(item.amount * 100))
              || (!ACCOMMODATION_PRICE_TYPES.has(item.type) && item.type !== 'cleaningFee'
                && !(item.type === 'addon' && depositAddonId !== undefined && item.additionalInfo?.id === depositAddonId)))
            || elements.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) !== totalMinor
            || elements.filter(item => item.type === 'addon').reduce((sum, item) => sum + Math.round(item.amount * 100), 0) !== depositMinor
            || cleaning.length > 1 || (cleaning.length === 1 && cleaning[0].amount !== 0 && cleaningFeeMinor === null)) {
          throw new Error('SMOOBU_TOURIST_TAX_BASE_UNVERIFIED');
        }
        touristTaxMinor = calculateCauteretsTouristTax({
          checkIn, checkOut, guestCount, adults, accommodationMinor: stayMinor - (cleaningFeeMinor ?? 0),
        });
      }
      return {
        available: true, totalMinor: stayMinor + touristTaxMinor,
        ...(touristTaxMinor ? { touristTaxMinor } : {}),
        ...(depositAddonId !== undefined ? { depositMinor } : {}),
        ...(cleaningFeeMinor !== null && cleaningFeeMinor <= stayMinor ? { cleaningFeeMinor } : {}),
      };
    },
  };
}
