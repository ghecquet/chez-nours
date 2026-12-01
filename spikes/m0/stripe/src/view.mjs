const COPY = {
  fr: {
    VERIFYING: ["Vérification du paiement", "Nous attendons la confirmation sécurisée de Stripe. Ne relancez pas le paiement.", "polite", "status"],
    CONFIRMED: ["Réservation confirmée", "Le paiement et la réservation ont été confirmés par le serveur.", "polite", "status"],
    PAYMENT_FAILED: ["Paiement non confirmé", "Le paiement a échoué. Vérifiez vos informations ou recommencez avec un nouveau contrôle de disponibilité.", "assertive", "alert"],
    HOLD_EXPIRED: ["Délai de réservation expiré", "Les dates ne sont plus bloquées. Vérifiez à nouveau le prix et la disponibilité avant de recommencer.", "assertive", "alert"],
    MANUAL_REVIEW: ["Vérification manuelle nécessaire", "Votre paiement est en cours de rapprochement. Ne payez pas une seconde fois. Nous vous tiendrons informé.", "assertive", "alert"],
    REFUNDED: ["Remboursement confirmé", "Stripe a confirmé le remboursement associé à cette réservation.", "polite", "status"],
    NOT_FOUND: ["Suivi indisponible", "Ce suivi de paiement est invalide ou n’est plus accessible.", "assertive", "alert"],
    reference: "Référence",
    retry: "Vérifier à nouveau les disponibilités",
  },
  en: {
    VERIFYING: ["Verifying payment", "We are waiting for secure confirmation from Stripe. Do not submit another payment.", "polite", "status"],
    CONFIRMED: ["Booking confirmed", "The server has confirmed both payment and booking.", "polite", "status"],
    PAYMENT_FAILED: ["Payment not confirmed", "Payment failed. Check your details or start again after a fresh availability check.", "assertive", "alert"],
    HOLD_EXPIRED: ["Booking hold expired", "The dates are no longer held. Check price and availability again before retrying.", "assertive", "alert"],
    MANUAL_REVIEW: ["Manual review required", "We are reconciling your payment. Do not pay a second time. We will keep you informed.", "assertive", "alert"],
    REFUNDED: ["Refund confirmed", "Stripe confirmed the refund associated with this booking.", "polite", "status"],
    NOT_FOUND: ["Tracking unavailable", "This payment tracking reference is invalid or no longer accessible.", "assertive", "alert"],
    reference: "Reference",
    retry: "Check availability again",
  },
  es: {
    VERIFYING: ["Verificando el pago", "Estamos esperando la confirmación segura de Stripe. No realice otro pago.", "polite", "status"],
    CONFIRMED: ["Reserva confirmada", "El servidor ha confirmado el pago y la reserva.", "polite", "status"],
    PAYMENT_FAILED: ["Pago no confirmado", "El pago ha fallado. Revise sus datos o vuelva a empezar tras comprobar la disponibilidad.", "assertive", "alert"],
    HOLD_EXPIRED: ["El bloqueo ha caducado", "Las fechas ya no están bloqueadas. Compruebe de nuevo el precio y la disponibilidad.", "assertive", "alert"],
    MANUAL_REVIEW: ["Se necesita una revisión manual", "Estamos conciliando su pago. No pague una segunda vez. Le mantendremos informado.", "assertive", "alert"],
    REFUNDED: ["Reembolso confirmado", "Stripe ha confirmado el reembolso asociado a esta reserva.", "polite", "status"],
    NOT_FOUND: ["Seguimiento no disponible", "Esta referencia de pago no es válida o ya no está disponible.", "assertive", "alert"],
    reference: "Referencia",
    retry: "Comprobar de nuevo la disponibilidad",
  },
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[character]);
}

export function verificationViewModel(verification, locale = "fr") {
  const safeLocale = COPY[locale] ? locale : "fr";
  const state = COPY[safeLocale][verification.state] ? verification.state : "NOT_FOUND";
  const [heading, message, ariaLive, role] = COPY[safeLocale][state];
  return {
    locale: safeLocale,
    state,
    heading,
    message,
    ariaLive,
    role,
    referenceLabel: COPY[safeLocale].reference,
    retryLabel: COPY[safeLocale].retry,
    reference: verification.reservationId || verification.reference || null,
    retryAllowed: ["PAYMENT_FAILED", "HOLD_EXPIRED"].includes(state),
  };
}

export function renderVerificationPage(verification, locale = "fr") {
  const view = verificationViewModel(verification, locale);
  const retry = view.retryAllowed
    ? `<p><a href="/booking">${escapeHtml(view.retryLabel)}</a></p>`
    : "";
  const reference = view.reference
    ? `<p><strong>${escapeHtml(view.referenceLabel)}:</strong> ${escapeHtml(view.reference)}</p>`
    : "";
  return `<!doctype html><html lang="${view.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${escapeHtml(view.heading)}</title></head><body><main id="main-content" tabindex="-1"><section data-state="${view.state}" role="${view.role}" aria-live="${view.ariaLive}" aria-atomic="true"><h1>${escapeHtml(view.heading)}</h1><p>${escapeHtml(view.message)}</p>${reference}${retry}</section></main></body></html>`;
}
