import { ApiClient, ApiProblem } from "./api-client.js";
import { config } from "./config.js";
import { createMockFetch } from "./mock-api.js";
import { activePropertyId, availabilityNightModel, bookingSearchValues, escapeHtml, formatDate, formatMoney, isBookingOpen, isTerminalHold, parseRoute } from "./view-model.js";

const app = document.querySelector("#app");
const mockFetch = config.apiBaseUrl.startsWith("mock:") ? createMockFetch() : null;
const state = {
  property: null,
  availability: null,
  quote: null,
  hold: null,
  ownerToken: sessionStorage.getItem("chez-nours-owner-token"),
  alert: null,
  loading: false,
};
const api = new ApiClient({ baseUrl: config.apiBaseUrl, fetchImpl: mockFetch || fetch, ownerToken: () => state.ownerToken });

function publicHeader() {
  return `
    <div class="preview-banner">${escapeHtml(config.environment)} · aucune réservation réelle</div>
    <header class="site-header">
      <a class="wordmark" href="#/">Chez Nours</a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="public-navigation">Menu</button>
      <nav id="public-navigation" class="site-nav" aria-label="Navigation principale">
        <a href="#/le-logement">Le logement</a>
        <a href="#/cauterets">Cauterets</a>
        <a href="#/infos-pratiques">Infos pratiques</a>
        <a class="button" href="#/reserver">Voir les disponibilités</a>
      </nav>
    </header>`;
}

function publicFooter() {
  return `<footer class="site-footer"><nav class="footer-links" aria-label="Liens légaux"><a href="#/mentions-legales">Mentions légales</a><a href="#/confidentialite">Confidentialité</a><a href="#/conditions">Conditions</a><a href="#/admin/connexion">Espace propriétaire</a></nav><small>Chez Nours · Cauterets, Hautes-Pyrénées</small></footer>`;
}

function renderPublic(content) {
  app.innerHTML = `${publicHeader()}<main id="main-content" tabindex="-1">${content}</main>${publicFooter()}`;
  focusMain();
}

function adminNav(current) {
  const links = [["/admin", "Tableau"], ["/admin/calendrier", "Calendrier"], ["/admin/reservations", "Réservations"], ["/admin/disponibilites", "Disponibilités"], ["/admin/synchronisations", "Synchronisations"]];
  return `<aside class="admin-sidebar"><a class="wordmark" href="#/admin">Chez Nours</a><p class="environment">${escapeHtml(config.environment)}</p><nav class="admin-nav" aria-label="Navigation propriétaire">${links.map(([path, label]) => `<a href="#${path}"${current === path ? ' aria-current="page"' : ""}>${label}</a>`).join("")}<a href="#/" data-action="logout">Déconnexion</a></nav></aside>`;
}

function renderAdmin(current, content) {
  if (!state.ownerToken) { location.hash = "#/admin/connexion"; return; }
  app.innerHTML = `<div class="preview-banner">${escapeHtml(config.environment)} · données de démonstration</div><div class="admin-shell">${adminNav(current)}<main id="main-content" class="admin-content" tabindex="-1">${content}</main></div>`;
  focusMain();
}

function focusMain() {
  requestAnimationFrame(() => document.querySelector("#main-content")?.focus({ preventScroll: true }));
}

function alertMarkup() {
  if (!state.alert) return "";
  return `<div class="notice ${state.alert.type === "error" ? "error" : "success"}" role="${state.alert.type === "error" ? "alert" : "status"}">${escapeHtml(state.alert.message)}</div>`;
}

function setAlert(message, type = "error") { state.alert = { message, type }; }
function clearAlert() { state.alert = null; }
function errorMessage(error) { return error instanceof ApiProblem ? error.message : "Une erreur technique empêche cette action. Réessayez."; }

async function ensureProperty() {
  if (!state.property) state.property = await api.getProperty(config.propertySlug);
  return state.property;
}

function homeView(property) {
  const content = property.content || {};
  const ready = isBookingOpen(property);
  return `<section class="page hero" aria-labelledby="home-title">
    <img class="hero-art" src="../assets/chez-nours-brand.jpeg" srcset="../assets/chez-nours-brand-320.jpeg 320w, ../assets/chez-nours-brand-640.jpeg 640w, ../assets/chez-nours-brand.jpeg 896w" sizes="(max-width: 860px) 62vw, 390px" width="896" height="1200" alt="Chez Nours — duplex cosy à Cauterets" />
    <div class="hero-copy"><p class="eyebrow">${escapeHtml(content.eyebrow || "Chez Nours · Cauterets")}</p><h1 id="home-title">Une adresse chaleureuse dans les Pyrénées.</h1><p class="lead">${escapeHtml(content.summary || "Le contenu détaillé du logement sera publié après validation.")}</p>
      <div class="actions"><a class="button" href="#/reserver">Voir les disponibilités</a><a class="button secondary" href="#/le-logement">Découvrir le logement</a></div>
      <form class="availability-strip" data-form="quick-search"><div class="field"><label for="quick-in">Arrivée</label><input id="quick-in" name="checkIn" type="date" required /></div><div class="field"><label for="quick-out">Départ</label><input id="quick-out" name="checkOut" type="date" required /></div><div class="field"><label for="quick-guests">Voyageurs</label><input id="quick-guests" name="guests" type="number" min="1" value="1" required /></div><button class="button" type="submit" ${ready ? "" : "disabled"}>Rechercher</button></form>
      ${ready ? "" : '<p class="field-help">Les réservations ouvriront lorsque les tarifs, la capacité et les conditions auront été validés.</p>'}
    </div></section>`;
}

function contentView(kind, property) {
  const definitions = {
    "/le-logement": ["Le logement", "Les espaces, couchages, équipements et photos seront publiés après validation de leur contenu."],
    "/cauterets": ["Cauterets", "Les recommandations locales seront publiées après validation."],
    "/infos-pratiques": ["Informations pratiques", "Les modalités d’arrivée, le règlement et les informations d’accès seront publiés après validation."],
    "/mentions-legales": ["Mentions légales", "Les informations légales doivent être fournies avant la mise en production."],
    "/confidentialite": ["Confidentialité", "La politique de traitement des données doit être validée avant la mise en production."],
    "/conditions": ["Conditions de réservation", "Les conditions d’annulation et de remboursement doivent être validées avant l’ouverture des réservations."],
  };
  const [title, message] = definitions[kind];
  return `<section class="page"><div class="section-heading"><p class="eyebrow">${escapeHtml(property.name)}</p><h1>${escapeHtml(title)}</h1></div><div class="card"><p>${escapeHtml(message)}</p><p class="notice">Aucun contenu de remplacement n’est affiché dans cette prévisualisation.</p><div class="actions"><a class="button" href="#/reserver">Voir les disponibilités</a><a class="button secondary" href="#/">Retour à l’accueil</a></div></div></section>`;
}

function availabilityList(availability) {
  if (!availability?.nights?.length) return '<div class="empty">Aucune nuit n’est publiée pour cette période. Aucune disponibilité n’est supposée.</div>';
  return `<div class="night-calendar"><h2>Disponibilités publiées</h2><p class="muted">Choisissez uniquement les boutons « Disponible ». Les dates indisponibles sont désactivées et portent un libellé textuel.</p><ul class="night-grid" aria-label="Liste des nuits disponibles">${availability.nights.map((night) => {
    const model = availabilityNightModel(night);
    return `<li><button class="night ${model.available ? "available" : "unavailable"}" type="button" data-action="select-night" data-date="${escapeHtml(night.date)}" ${model.disabled ? "disabled" : ""} aria-label="Nuit du ${escapeHtml(formatDate(night.date))} : ${model.label}"><span>${escapeHtml(new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" }).format(new Date(`${night.date}T12:00:00`)))}</span><strong>${model.label}</strong>${night.minimumStay ? `<small>${night.minimumStay} nuit${night.minimumStay > 1 ? "s" : ""} min.</small>` : ""}</button></li>`;
  }).join("")}</ul><p class="field-help">Disponibilités générées le ${escapeHtml(new Date(availability.generatedAt).toLocaleString("fr-FR"))}.</p></div>`;
}

function bookingView(property, query = new URLSearchParams(), availability = null) {
  const configured = isBookingOpen(property);
  const search = bookingSearchValues(query);
  return `<section class="page"><div class="section-heading"><p class="eyebrow">Réservation directe</p><h1>Préparer votre séjour</h1><p class="lead">Choisissez vos dates. La disponibilité et le prix sont toujours confirmés par le serveur.</p></div>
    <ol class="stepper" aria-label="Étapes de réservation"><li class="active">1. Dates</li><li>2. Coordonnées</li><li>3. Paiement</li></ol>${alertMarkup()}
    <div class="booking-layout"><div><form class="card form-grid" data-form="quote"><div class="field"><label for="check-in">Arrivée</label><input id="check-in" name="checkIn" type="date" value="${escapeHtml(search.checkIn)}" required /></div><div class="field"><label for="check-out">Départ</label><input id="check-out" name="checkOut" type="date" value="${escapeHtml(search.checkOut)}" required /></div><div class="field full"><label for="guests">Nombre de voyageurs</label><input id="guests" name="guests" type="number" min="1" value="${search.guests}" required /></div><div class="full"><button class="button" type="submit" ${configured ? "" : "disabled"}>Vérifier et obtenir un devis</button></div></form>${availabilityList(availability)}</div>
    <aside class="card summary" aria-labelledby="summary-title"><h2 id="summary-title">Votre séjour</h2>${configured ? '<p class="muted">Sélectionnez vos dates pour obtenir un prix calculé.</p>' : '<div class="notice"><strong>Réservations fermées</strong><p>Les tarifs, la capacité et les conditions de réservation ne sont pas encore configurés.</p></div>'}</aside></div></section>`;
}

function quoteView(quote) {
  return `<section class="page"><div class="section-heading"><p class="eyebrow">Réservation directe</p><h1>Vos coordonnées</h1></div><ol class="stepper"><li>1. Dates</li><li class="active">2. Coordonnées</li><li>3. Paiement</li></ol>${alertMarkup()}<div class="booking-layout"><form class="card form-grid" data-form="hold"><div class="field"><label for="first-name">Prénom</label><input id="first-name" name="firstName" autocomplete="given-name" required /></div><div class="field"><label for="last-name">Nom</label><input id="last-name" name="lastName" autocomplete="family-name" required /></div><div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required /></div><div class="field"><label for="phone">Téléphone <span class="muted">(facultatif)</span></label><input id="phone" name="phone" type="tel" autocomplete="tel" /></div><div class="full"><label><input name="consent" type="checkbox" required style="width:auto;min-height:auto" /> J’accepte les conditions de réservation applicables à ce devis.</label></div><div class="full"><button class="button" type="submit">Verrouiller les dates pendant 30 minutes</button></div></form><aside class="card summary"><h2>Récapitulatif</h2><p>${formatDate(quote.stay.checkIn)} → ${formatDate(quote.stay.checkOut)}</p>${quote.lineItems.map((line) => `<p>${escapeHtml(line.label)} <strong>${formatMoney(line.amount)}</strong></p>`).join("")}<p class="money">${formatMoney(quote.total)}</p></aside></div></section>`;
}

function paymentView(hold) {
  return `<section class="page"><div class="section-heading"><p class="eyebrow">Réservation directe</p><h1>Paiement sécurisé</h1></div><ol class="stepper"><li>1. Dates</li><li>2. Coordonnées</li><li class="active">3. Paiement</li></ol>${alertMarkup()}<div class="card"><p class="notice">Les dates sont verrouillées jusqu’au <strong>${new Intl.DateTimeFormat("fr-FR", { timeStyle: "short" }).format(new Date(hold.expiresAt))}</strong>. La réservation ne sera confirmée qu’après validation serveur du paiement.</p><p class="money">${formatMoney(hold.quote.total)}</p><button class="button" data-action="checkout">Continuer vers Stripe Checkout</button></div></section>`;
}

function confirmationView(hold) {
  const confirmed = hold?.status === "CONSUMED" && hold?.paymentStatus === "SUCCEEDED" && hold?.reservationId;
  const failed = hold && isTerminalHold(hold) && !confirmed;
  return `<section class="page"><div class="section-heading"><p class="eyebrow">Réservation directe</p><h1>${confirmed ? "Votre réservation est confirmée" : failed ? "La réservation n’a pas été confirmée" : "Vérification du paiement"}</h1></div><div class="card" aria-live="polite">${confirmed ? `<div class="notice success"><strong>Confirmation reçue du serveur.</strong><p>Référence : ${escapeHtml(hold.reservationId)}</p><p>Un lien sécurisé sera envoyé à l’adresse fournie.</p></div>` : failed ? `<div class="notice error">Le paiement a échoué ou le verrou a expiré. Aucun séjour n’est annoncé comme confirmé.</div><a class="button" href="#/reserver">Recommencer</a>` : '<p>Nous attendons la confirmation sécurisée du paiement. Vous pouvez laisser cette page ouverte.</p><p class="status warn">Vérification en cours</p>'}</div></section>`;
}

function travelerView(reservation) {
  if (!reservation) return `<section class="page"><h1>Consulter une réservation</h1>${alertMarkup()}<div class="card"><p>Ouvrez le lien sécurisé reçu par email. Un lien invalide, expiré ou révoqué ne révèle aucune information.</p></div></section>`;
  return `<section class="page"><p class="eyebrow">Séjour chez ${escapeHtml(reservation.property.name)}</p><h1>Votre réservation</h1><div class="card"><p><span class="status good">${escapeHtml(reservation.status)}</span></p><p>${formatDate(reservation.stay.checkIn)} → ${formatDate(reservation.stay.checkOut)}</p><p class="money">${formatMoney(reservation.total)}</p><p>Aucune modification ou annulation autonome n’est proposée dans ce MVP.</p></div></section>`;
}

function loginView() {
  return `<section class="page" style="max-width:620px"><p class="eyebrow">Espace privé</p><h1>Connexion propriétaire</h1>${alertMarkup()}<div class="card"><p>Les données de gestion sont réservées au propriétaire authentifié.</p><button class="button" data-action="login">${mockFetch ? "Entrer dans la démonstration" : "Se connecter avec le fournisseur d’identité"}</button></div></section>`;
}

async function dashboardView() {
  const propertyId = activePropertyId(state.property);
  const [calendar, reservations] = await Promise.all([api.getOwnerCalendar(propertyId, monthStart(), monthEnd()), api.listReservations(propertyId)]);
  const errors = calendar.syncFreshness.filter((source) => source.state === "FAILED").length;
  return `<div class="admin-top"><div><p class="eyebrow">Chez Nours</p><h1>Tableau de bord</h1></div><span class="status good">Propriétaire</span></div>${alertMarkup()}<div class="metric-grid"><div class="card"><p class="muted">Réservations</p><p class="metric">${reservations.items.length}</p></div><div class="card"><p class="muted">Événements calendrier</p><p class="metric">${calendar.items.length}</p></div><div class="card"><p class="muted">Alertes de synchronisation</p><p class="metric">${errors}</p></div></div><section class="card"><h2>À venir</h2>${calendar.items.length ? eventList(calendar.items) : '<div class="empty">Aucun événement sur cette période.</div>'}</section>`;
}

function eventList(items) {
  return `<ul class="event-list">${items.map((item) => `<li class="event"><span>${formatDate(item.range.checkIn)}</span><strong>${escapeHtml(item.label)}</strong><span class="status">${escapeHtml(item.origin || item.kind)}</span></li>`).join("")}</ul>`;
}

async function calendarView() {
  const data = await api.getOwnerCalendar(activePropertyId(state.property), monthStart(), monthEnd());
  return `<div class="admin-top"><div><p class="eyebrow">Vue unifiée</p><h1>Calendrier</h1></div></div>${alertMarkup()}<div class="card"><p class="notice">Les imports iCal ne sont pas instantanés. Vérifiez la fraîcheur de chaque source avant toute décision.</p>${data.items.length ? eventList(data.items) : '<div class="empty">Aucune réservation, indisponibilité OTA ou blocage pour cette période.</div>'}</div>`;
}

async function reservationsView() {
  const data = await api.listReservations(activePropertyId(state.property));
  return `<div class="admin-top"><div><p class="eyebrow">Gestion</p><h1>Réservations</h1></div></div>${alertMarkup()}<div class="card">${data.items.length ? eventList(data.items.map((r) => ({ ...r, range: r.stay, label: `${r.guest?.firstName || "Voyageur"} ${r.guest?.lastName || ""}`, kind: r.status }))) : '<div class="empty">Aucune réservation enregistrée.</div>'}</div>`;
}

function blocksView() {
  return `<div class="admin-top"><div><p class="eyebrow">Calendrier</p><h1>Bloquer des dates</h1></div></div>${alertMarkup()}<form class="card form-grid" data-form="block"><div class="field"><label for="block-in">Début</label><input id="block-in" name="checkIn" type="date" required /></div><div class="field"><label for="block-out">Fin</label><input id="block-out" name="checkOut" type="date" required /></div><div class="field full"><label for="reason">Motif <span class="muted">(facultatif)</span></label><textarea id="reason" name="reason" maxlength="500"></textarea></div><div class="full"><button class="button" type="submit">Créer le blocage</button></div></form>`;
}

async function syncView() {
  const { items } = await api.listIcalSources(activePropertyId(state.property));
  return `<div class="admin-top"><div><p class="eyebrow">Airbnb & Booking.com</p><h1>Synchronisations</h1></div><button class="button secondary" data-action="sync">Actualiser maintenant</button></div>${alertMarkup()}<p class="notice">iCal synchronise des indisponibilités avec une latence possible. Les URL sont secrètes et ne sont jamais réaffichées.</p><div class="source-grid">${items.map(sourceCard).join("")}</div>`;
}

function sourceCard(source) {
  const label = source.provider === "AIRBNB" ? "Airbnb" : "Booking.com";
  return `<section class="card"><div style="display:flex;justify-content:space-between;gap:12px"><h2>${label}</h2><span class="status ${source.enabled ? "good" : "warn"}">${source.enabled ? "Active" : "Non configurée"}</span></div><p class="muted">${source.sourceHint ? `Source enregistrée : ${escapeHtml(source.sourceHint)}` : "Aucune URL enregistrée"}</p><p>Dernier succès : ${source.lastSuccessAt ? escapeHtml(new Date(source.lastSuccessAt).toLocaleString("fr-FR")) : "Jamais"}</p><form class="inline-form" data-form="ical"><input type="hidden" name="provider" value="${source.provider}" /><div><label class="visually-hidden" for="ical-${source.provider}">URL iCal ${label}</label><input id="ical-${source.provider}" name="url" type="url" pattern="https://.*" placeholder="https://…" required autocomplete="off" /></div><button class="button" type="submit">${source.configured ? "Remplacer" : "Configurer"}</button></form>${source.configured ? `<button class="button danger" data-action="disable-source" data-provider="${source.provider}">Désactiver</button>` : ""}</section>`;
}

function monthStart() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`; }
function monthEnd() { const date = new Date(); return new Date(date.getFullYear(), date.getMonth() + 2, 0).toISOString().slice(0, 10); }
function addDays(date, days) { const value = new Date(`${date}T12:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); }
function today() { return new Date().toISOString().slice(0, 10); }
function availabilityRange(query) {
  const search = bookingSearchValues(query);
  const from = search.checkIn || today();
  const requestedEnd = search.checkOut || addDays(from, 60);
  return { from, to: requestedEnd > from ? requestedEnd : addDays(from, 60) };
}

async function render() {
  const { path, query } = parseRoute(location.hash);
  try {
    if (path === "/admin/connexion") { renderPublic(loginView()); return; }
    if (path.startsWith("/admin")) {
      if (!state.ownerToken) { location.hash = "#/admin/connexion"; return; }
      await ensureProperty();
      const views = { "/admin": dashboardView, "/admin/calendrier": calendarView, "/admin/reservations": reservationsView, "/admin/disponibilites": async () => blocksView(), "/admin/synchronisations": syncView };
      const view = views[path] || views["/admin"];
      renderAdmin(path, `<p class="muted">Chargement…</p>`);
      renderAdmin(path, await view());
      return;
    }
    const property = await ensureProperty();
    if (path === "/") renderPublic(homeView(property));
    else if (["/le-logement", "/cauterets", "/infos-pratiques", "/mentions-legales", "/confidentialite", "/conditions"].includes(path)) renderPublic(contentView(path, property));
    else if (path === "/reserver") {
      const range = availabilityRange(query);
      state.availability = await api.getAvailability(config.propertySlug, range.from, range.to);
      renderPublic(bookingView(property, query, state.availability));
    }
    else if (path === "/reserver/recapitulatif" && state.quote) renderPublic(quoteView(state.quote));
    else if (path === "/reserver/paiement" && state.hold) renderPublic(paymentView(state.hold));
    else if (path === "/reserver/confirmation") await renderConfirmation(query.get("hold"));
    else if (path === "/reservation") await renderTraveler(query.get("token"));
    else renderPublic(`<section class="page"><h1>Page introuvable</h1><a class="button" href="#/">Retour à l’accueil</a></section>`);
  } catch (error) {
    setAlert(errorMessage(error));
    if (path.startsWith("/admin")) renderAdmin(path, `<h1>Impossible de charger cette page</h1>${alertMarkup()}<button class="button" data-action="retry">Réessayer</button>`);
    else renderPublic(`<section class="page"><h1>Impossible de charger cette page</h1>${alertMarkup()}<button class="button" data-action="retry">Réessayer</button></section>`);
  }
}

async function renderConfirmation(holdId) {
  if (!holdId) { renderPublic(confirmationView(null)); return; }
  let hold;
  try { hold = await api.getHold(holdId); } catch (error) { setAlert(errorMessage(error)); }
  renderPublic(confirmationView(hold));
  if (hold && !isTerminalHold(hold)) setTimeout(() => renderConfirmation(holdId), 2500);
}

async function renderTraveler(token) {
  if (!token) { setAlert("Ce lien sécurisé est invalide, expiré ou révoqué."); renderPublic(travelerView(null)); return; }
  try { renderPublic(travelerView(await api.getTravelerReservation(token))); }
  catch { setAlert("Ce lien sécurisé est invalide, expiré ou révoqué."); renderPublic(travelerView(null)); }
}

async function handleSubmit(event) {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  clearAlert();
  const data = Object.fromEntries(new FormData(form));
  const submit = form.querySelector("button[type=submit]");
  submit?.setAttribute("disabled", "");
  try {
    if (form.dataset.form === "quick-search") { location.hash = `#/reserver?checkIn=${data.checkIn}&checkOut=${data.checkOut}&guests=${data.guests}`; return; }
    if (form.dataset.form === "quote") {
      await api.getAvailability(config.propertySlug, data.checkIn, data.checkOut);
      state.quote = await api.createQuote({ propertyId: activePropertyId(state.property), checkIn: data.checkIn, checkOut: data.checkOut, guests: Number(data.guests) });
      location.hash = "#/reserver/recapitulatif";
    } else if (form.dataset.form === "hold") {
      state.hold = await api.createHold({ quoteId: state.quote.id, guest: { firstName: data.firstName, lastName: data.lastName, email: data.email, ...(data.phone ? { phone: data.phone } : {}) } });
      location.hash = "#/reserver/paiement";
    } else if (form.dataset.form === "block") {
      await api.createManualBlock({ propertyId: activePropertyId(state.property), checkIn: data.checkIn, checkOut: data.checkOut, ...(data.reason ? { reason: data.reason } : {}) });
      setAlert("Blocage créé.", "success");
      renderAdmin("/admin/disponibilites", blocksView());
    } else if (form.dataset.form === "ical") {
      await api.configureIcalSource(data.provider, { propertyId: activePropertyId(state.property), url: data.url });
      setAlert("Source iCal enregistrée. Son URL est maintenant masquée.", "success");
      renderAdmin("/admin/synchronisations", await syncView());
    }
  } catch (error) {
    setAlert(errorMessage(error));
    if (location.hash.includes("admin")) render(); else renderPublic(bookingView(await ensureProperty(), parseRoute(location.hash).query, state.availability));
  } finally { submit?.removeAttribute("disabled"); }
}

async function handleClick(event) {
  const target = event.target.closest("[data-action], .nav-toggle");
  if (!target) return;
  if (target.classList.contains("nav-toggle")) {
    const nav = document.querySelector("#public-navigation");
    const open = nav.classList.toggle("open");
    target.setAttribute("aria-expanded", String(open));
    return;
  }
  const action = target.dataset.action;
  if (action === "retry") render();
  if (action === "select-night") {
    const checkIn = document.querySelector("#check-in");
    const checkOut = document.querySelector("#check-out");
    if (!checkIn || !checkOut) return;
    if (!checkIn.value || checkOut.value) {
      checkIn.value = target.dataset.date;
      checkOut.value = "";
    } else if (target.dataset.date >= checkIn.value) {
      checkOut.value = addDays(target.dataset.date, 1);
    } else {
      checkIn.value = target.dataset.date;
      checkOut.value = "";
    }
    checkOut.focus();
  }
  if (action === "login") {
    if (!mockFetch) { setAlert("Le fournisseur OIDC doit être configuré avant la connexion réelle."); renderPublic(`<main class="page">${loginView()}</main>`); return; }
    state.ownerToken = mockFetch.authenticate();
    sessionStorage.setItem("chez-nours-owner-token", state.ownerToken);
    location.hash = "#/admin";
  }
  if (action === "logout") { state.ownerToken = null; sessionStorage.removeItem("chez-nours-owner-token"); }
  if (action === "checkout" && state.hold) {
    try {
      const base = `${location.origin}${location.pathname}`;
      const session = await api.createCheckoutSession(state.hold.id, { successUrl: `${base}#/reserver/confirmation?hold=${encodeURIComponent(state.hold.id)}`, cancelUrl: `${base}#/reserver/paiement` });
      location.assign(session.checkoutUrl);
    } catch (error) { setAlert(errorMessage(error)); renderPublic(paymentView(state.hold)); }
  }
  if (action === "sync") {
    try { await api.startCalendarSync(activePropertyId(state.property)); setAlert("Synchronisation terminée dans la démonstration.", "success"); renderAdmin("/admin/synchronisations", await syncView()); }
    catch (error) { setAlert(errorMessage(error)); renderAdmin("/admin/synchronisations", await syncView()); }
  }
  if (action === "disable-source") {
    try { await api.disableIcalSource(target.dataset.provider); setAlert("Source désactivée.", "success"); renderAdmin("/admin/synchronisations", await syncView()); }
    catch (error) { setAlert(errorMessage(error)); renderAdmin("/admin/synchronisations", await syncView()); }
  }
}

window.addEventListener("hashchange", () => { clearAlert(); render(); });
document.addEventListener("submit", handleSubmit);
document.addEventListener("click", handleClick);
render();
