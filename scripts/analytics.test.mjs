import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../analytics.js', import.meta.url), 'utf8');
const key = 'chez-nours.analytics-consent.v1';

function fixture({ id = 'G-TEST123', choice, expires = Date.now() + 60_000, blocked = false,
  app = 'landing', origin = 'https://chez-nours.com', pathname = '/', hash = '#secret' } = {}) {
  const elements = Object.fromEntries(['analytics-consent', 'analytics-settings', 'analytics-accept', 'analytics-reject'].map(id => [id, {
    hidden: true, listeners: {}, focus() {},
    addEventListener(event, handler) { this.listeners[event] = handler; },
  }]));
  const scripts = [];
  const deletedCookies = [];
  const storage = new Map(choice ? [[key, JSON.stringify({ choice, expires })]] : []);
  let reloads = 0;
  const document = {
    currentScript: { dataset: { measurementId: id } },
    documentElement: { dataset: { analyticsApp: app } },
    referrer: 'https://example.com/search?private=value',
    getElementById: id => elements[id],
    addEventListener() {},
    createElement: () => ({}), head: { append: script => scripts.push(script) },
    get cookie() { return '_ga=123; _ga_TEST123=456; other=keep'; },
    set cookie(value) { deletedCookies.push(value); },
  };
  const listeners = {};
  const window = { addEventListener(type, listener) { listeners[type] = listener; } };
  const location = { origin, pathname, search: '?private=value', hash, reload() { reloads++; } };
  vm.runInNewContext(source, {
    document, window, URL, location,
    localStorage: {
      getItem(key) { if (blocked) throw Error('blocked'); return storage.get(key) ?? null; },
      setItem(key, value) { if (blocked) throw Error('blocked'); storage.set(key, value); },
    },
  });
  return { elements, scripts, storage, window, deletedCookies, location,
    navigate(screen) { listeners['chez-nours:page-view']?.({ detail: { screen } }); },
    hashchange(hash) { location.hash = hash; listeners.hashchange?.(); },
    click: id => elements[id].listeners.click(), get reloads() { return reloads; } };
}

test('no Google request before consent; refusal is persisted without loading Google', () => {
  const f = fixture();
  assert.equal(f.scripts.length, 0);
  assert.equal(f.elements['analytics-consent'].hidden, false);
  f.click('analytics-reject');
  assert.equal(f.scripts.length, 0);
  assert.equal(JSON.parse(f.storage.get(key)).choice, 'rejected');
  assert.equal(f.deletedCookies.length, 2);
  assert.equal(f.elements['analytics-consent'].hidden, true);
});

test('acceptance loads once with advertising denied and sanitized page details', () => {
  const f = fixture();
  f.click('analytics-accept');
  f.click('analytics-accept');
  assert.equal(f.scripts.length, 1);
  assert.equal(f.scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-TEST123');
  assert.equal(f.scripts[0].referrerPolicy, 'origin');
  const commands = f.window.dataLayer.map(args => [...args]);
  assert.equal(commands[0][2].ad_storage, 'denied');
  assert.equal(commands[1][2].analytics_storage, 'granted');
  const config = commands.find(args => args[0] === 'config')[2];
  assert.equal(config.page_location, 'https://chez-nours.com/');
  assert.equal(config.page_referrer, 'https://example.com');
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.send_page_view, false);
  assert.equal(commands.filter(args => args[0] === 'event' && args[1] === 'page_view').length, 1);
});

test('footer preferences allow withdrawal and unload the runtime', () => {
  const f = fixture({ choice: 'accepted' });
  assert.equal(f.scripts.length, 1);
  assert.equal(f.elements['analytics-consent'].hidden, true);
  f.click('analytics-settings');
  assert.equal(f.elements['analytics-consent'].hidden, false);
  f.click('analytics-reject');
  assert.equal(f.window['ga-disable-G-TEST123'], true);
  assert.equal(f.reloads, 1);
  assert.equal(JSON.parse(f.storage.get(key)).choice, 'rejected');
});

test('remembered refusal, expired acceptance and blocked storage never load Google', () => {
  for (const options of [{ choice: 'rejected' }, { choice: 'accepted', expires: Date.now() - 1 }, { blocked: true }]) {
    const f = fixture(options);
    assert.equal(f.scripts.length, 0);
    assert.equal(f.elements['analytics-consent'].hidden, options.choice === 'rejected');
  }
  const f = fixture({ blocked: true });
  f.click('analytics-accept');
  assert.equal(f.scripts.length, 1);
});

test('missing or invalid measurement ID leaves Analytics and controls disabled', () => {
  for (const id of ['', 'invalid']) {
    const f = fixture({ id });
    assert.equal(f.scripts.length, 0);
    assert.equal(f.elements['analytics-consent'].hidden, true);
    assert.equal(f.elements['analytics-settings'].hidden, true);
  }
});

test('booking screen views require consent and never include private screen details', () => {
  const f = fixture({ app: 'booking', hash: '#home' });
  f.navigate('availability');
  assert.equal(f.scripts.length, 0);
  f.click('analytics-accept');
  f.navigate('booking');
  f.navigate('booking');
  f.navigate('account');
  assert.equal(f.window['ga-disable-G-TEST123'], true);
  f.navigate('guest-private-token');
  f.navigate('home');
  const events = Array.from(f.window.dataLayer).filter(args => args[0] === 'event').map(args => args[2]);
  assert.deepEqual(events.map(page => page.page_location), [
    'https://chez-nours.com/#availability', 'https://chez-nours.com/#booking', 'https://chez-nours.com/#home',
  ]);
  assert.equal(f.window['ga-disable-G-TEST123'], false);
  assert.ok(events.every(page => !JSON.stringify(page).includes('private')));
});

test('TV guide tracks only named sections after consent', () => {
  const f = fixture({ app: 'guide', pathname: '/tv-guide/', hash: '#accueil', choice: 'accepted' });
  f.hashchange('#wifi');
  f.hashchange('#wifi');
  f.hashchange('#secret-token');
  const events = Array.from(f.window.dataLayer).filter(args => args[0] === 'event').map(args => args[2].page_location);
  assert.deepEqual(events, ['https://chez-nours.com/tv-guide/#accueil', 'https://chez-nours.com/tv-guide/#wifi',
    'https://chez-nours.com/tv-guide/#accueil']);
});

test('owner hosts and private stay links never initialize Analytics even with accepted consent', () => {
  for (const options of [{ origin: 'https://owner.chez-nours.com' },
    { origin: 'https://owner-staging.chez-nours.com' }, { pathname: '/mon-sejour/' },
    { pathname: '/airbnb/' }, { app: 'booking', hash: '#account' },
    { app: 'booking', hash: '#constructor' }]) {
    const f = fixture({ ...options, choice: 'accepted' });
    assert.equal(f.scripts.length, 0);
  }
});
