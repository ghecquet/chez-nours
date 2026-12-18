(() => {
  'use strict';

  const measurementId = document.currentScript?.dataset.measurementId || '';
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) return;

  const storageKey = 'chez-nours.analytics-consent.v1';
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  const banner = document.getElementById('analytics-consent');
  const settings = document.getElementById('analytics-settings');
  let started = false;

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
    if (started) return;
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
      // Do not forward query parameters or fragments to Analytics.
      page_location: `${location.origin}${location.pathname}`,
      page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    });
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
    if (!started || choice === 'accepted') settings.focus();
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
})();
