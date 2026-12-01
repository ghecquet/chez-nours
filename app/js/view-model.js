export function parseRoute(hash = "") {
  const source = hash.replace(/^#/, "") || "/";
  const [pathPart, queryPart = ""] = source.split("?");
  return { path: pathPart.startsWith("/") ? pathPart : `/${pathPart}`, query: new URLSearchParams(queryPart) };
}

export function formatMoney(money, locale = "fr-FR") {
  if (!money || !Number.isInteger(money.amount) || !money.currency) return "—";
  return new Intl.NumberFormat(locale, { style: "currency", currency: money.currency }).format(money.amount / 100);
}

export function formatDate(value, locale = "fr-FR") {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(`${value}T12:00:00`));
}

export function isTerminalHold(hold) {
  return ["CONSUMED", "EXPIRED", "RELEASED"].includes(hold?.status) || ["FAILED", "EXPIRED"].includes(hold?.paymentStatus);
}

export function isBookingOpen(property) {
  return property?.bookingConfigured === true;
}

export function activePropertyId(property) {
  if (!property?.id) throw new Error("Le logement actif ne possède pas d’identifiant.");
  return property.id;
}

export function bookingSearchValues(query) {
  const checkIn = /^\d{4}-\d{2}-\d{2}$/.test(query?.get("checkIn") || "") ? query.get("checkIn") : "";
  const checkOut = /^\d{4}-\d{2}-\d{2}$/.test(query?.get("checkOut") || "") ? query.get("checkOut") : "";
  const rawGuests = Number(query?.get("guests"));
  const guests = Number.isInteger(rawGuests) && rawGuests > 0 ? rawGuests : 1;
  return { checkIn, checkOut, guests };
}

export function availabilityNightModel(night) {
  const available = night?.available === true;
  return { available, disabled: !available, label: available ? "Disponible" : "Indisponible" };
}

export function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}
