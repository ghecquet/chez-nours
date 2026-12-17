// Cauterets' published 2026 and 2027 rates for unclassified accommodation.
// https://cauterets.taxesejour.fr/#tarifs
export function calculateCauteretsTouristTax({ checkIn, checkOut, accommodationMinor, guestCount, adults }) {
  const nights = (Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000;
  if (checkIn < '2026-01-01' || checkOut > '2028-01-01' || !Number.isSafeInteger(nights) || nights < 1
      || !Number.isSafeInteger(accommodationMinor) || accommodationMinor < 0
      || !Number.isSafeInteger(guestCount) || !Number.isSafeInteger(adults) || adults < 1 || adults > guestCount) {
    throw new Error('CAUTERETS_TOURIST_TAX_UNAVAILABLE');
  }
  const nightlyPrice = Math.round(accommodationMinor / nights);
  const pricePerOccupant = Math.round(nightlyPrice / guestCount);
  const municipality = Math.min(364, Math.round(pricePerOccupant * 5 / 100));
  const department = Math.round(municipality * 10 / 100);
  const region = Math.round(municipality * 34 / 100);
  return (municipality + department + region) * nights * adults;
}
