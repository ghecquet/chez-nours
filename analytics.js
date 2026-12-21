(() => {
  'use strict';

  const measurementId = document.currentScript?.dataset.measurementId
    ?? window.chezNoursAnalyticsConfig?.measurementId ?? '';
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) return;
  const hostname = new URL(location.origin).hostname;
  if (hostname.startsWith('owner.') || hostname.startsWith('owner-')
    || document.documentElement?.dataset.ownerHost === 'true'
    || /^\/(?:airbnb|mon-sejour|owner|account)(?:\/|$)/.test(location.pathname)) return;

  const app = document.documentElement?.dataset.analyticsApp || 'landing';
  const bookingScreens = { home: 'Accueil', availability: 'Disponibilités', booking: 'Réservation',
    checkout: 'Paiement', signin: 'Connexion', error: 'Erreur' };
  const guideScreens = { accueil: 'Accueil', wifi: 'Wi-Fi', logement: 'Le logement', decouvrir: 'À découvrir', depart: 'Départ' };
  let screen = app === 'booking' ? (location.hash.slice(1) || 'home') : null;
  let lastPage = '';

  const storageKey = 'chez-nours.analytics-consent.v1';
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  if (!document.getElementById('analytics-consent')) {
    const controls = document.createElement('div');
    controls.innerHTML = `<section id="analytics-consent" aria-labelledby="analytics-title" hidden>
      <h2 id="analytics-title">Cookies</h2>
      <p>Nous utilisons, avec votre accord, des cookies Google Analytics pour comprendre la fréquentation du site. Vous pouvez modifier votre choix à tout moment dans les préférences cookies. Votre choix est conservé pendant 6 mois.</p>
      <p><a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">Comment Google utilise les données</a></p>
      <div class="analytics-actions"><button type="button" id="analytics-reject">Refuser</button><button type="button" id="analytics-accept">Accepter les cookies</button></div>
    </section>`;
    document.body.append(controls);
  }
  if (!document.getElementById('analytics-settings')) {
    const button = document.createElement('button');
    button.id = 'analytics-settings';
    button.type = 'button';
    button.textContent = 'Préférences cookies';
    const footer = document.querySelector('footer');
    if (!footer) button.className = 'analytics-floating';
    (footer || document.body).append(button);
  }
  const banner = document.getElementById('analytics-consent');
  const settings = document.getElementById('analytics-settings');
  let started = false;

  function pageDetails() {
    let path = location.pathname;
    let title = 'Chez Nours';
    if (app === 'booking') {
      if (!Object.hasOwn(bookingScreens, screen)) return null;
      // Only fixed route names, never guest identifiers or form contents.
      path = ['/payment/return', '/payment/cancel'].includes(path) ? path : '/';
      path += `#${screen}`;
      title += ` — ${bookingScreens[screen]}`;
    } else if (app === 'guide') {
      const route = location.hash.slice(1);
      const page = Object.hasOwn(guideScreens, route) ? route : 'accueil';
      path = `/tv-guide/#${page}`;
      title += ` — Guide — ${guideScreens[page]}`;
    }
    let referrer = '';
    try { referrer = document.referrer ? new URL(document.referrer).origin : ''; } catch { /* Invalid referrer. */ }
    return { page_location: `${location.origin}${path}`, page_title: title, page_referrer: referrer };
  }

  function pageView() {
    if (!started) return;
    const page = pageDetails();
    window[`ga-disable-${measurementId}`] = !page;
    if (!page) { lastPage = ''; return; }
    if (lastPage === page.page_location) return;
    lastPage = page.page_location;
    window.gtag('set', page);
    window.gtag('event', 'page_view', page);
  }

  function readChoice() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && ['accepted', 'rejected'].includes(saved.choice)
          && saved.expires > Date.now() && saved.expires <= Date.now() + lifetime) {
        return saved.choice;
      }
    } catch { /* Missing or unavailable storage means no consent. */ }
    return null;
  }

  function start() {
    if (started || !pageDetails()) return;
    started = true;
    window[`ga-disable-${measurementId}`] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied',
    });
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: 'none',
      cookie_path: '/',
      cookie_expires: lifetime / 1000,
      send_page_view: false,
      ...pageDetails(),
    });
    pageView();
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    // Avoid including this page's query parameters in the script request referrer.
    script.referrerPolicy = 'origin';
    document.head.append(script);
  }

  function choose(choice) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ choice, expires: Date.now() + lifetime }));
    } catch { /* Apply the choice for this page even if it cannot be saved. */ }
    banner.hidden = true;
    if (choice === 'accepted') {
      start();
    } else {
      window[`ga-disable-${measurementId}`] = true;
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.trim().split('=')[0];
        if (name === '_ga' || name.startsWith('_ga_')) {
          document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
        }
      }
      // Unload the Google runtime as well as disabling collection immediately.
      if (started) location.reload();
    }
    if (!started || choice === 'accepted') settings.focus({ preventScroll: true });
  }

  settings.hidden = false;
  settings.addEventListener('click', () => {
    banner.hidden = false;
    document.getElementById('analytics-reject').focus();
  });
  document.getElementById('analytics-accept').addEventListener('click', () => choose('accepted'));
  document.getElementById('analytics-reject').addEventListener('click', () => choose('rejected'));
  const choice = readChoice();
  banner.hidden = choice !== null;
  if (choice === 'accepted') start();
  window.addEventListener('chez-nours:page-view', event => {
    if (app !== 'booking') return;
    screen = Object.hasOwn(bookingScreens, event.detail?.screen) ? event.detail.screen : null;
    if (!started && readChoice() === 'accepted') start();
    pageView();
  });
  window.addEventListener('hashchange', () => { if (app === 'guide') pageView(); });
  if (app === 'guide') {
    if (!banner.hidden) document.getElementById('analytics-reject').focus();
    document.addEventListener('keydown', event => {
      if (banner.hidden || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(event.key)) return;
      const reject = document.getElementById('analytics-reject');
      const accept = document.getElementById('analytics-accept');
      if (event.key === 'Enter') (document.activeElement === accept ? accept : reject).click();
      else (document.activeElement === reject ? accept : reject).focus();
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }
})();
