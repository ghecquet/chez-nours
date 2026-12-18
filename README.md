# Chez Nours

Chez Nours is a duplex in Cauterets, in the French Pyrenees. The public landing page shows the property and its video tour. The booking application serves direct reservations, Mon séjour and the owner portal.

- [Booking application](booking/README.md) contains the Node server, site assets, provider integrations, database migrations and tests.
- [Public landing page](index.html) is deployed to [chez-nours.com](https://chez-nours.com) by GitHub Pages from `main`.
- [TV guide](tv-guide/README.md) covers the guide displayed at the property.
- [Application deployment](scripts/deploy/README.md) covers GitHub validation, staging promotion and production rollback.
- [Project archive](docs/archive/README.md) holds earlier designs, release notes and prototypes.

## Run locally

To run the booking application with Node 22.14 or newer:

```sh
cd booking
npm ci
npm start
```

Open [the booking site](http://127.0.0.1:4396/). Use [the local demo](http://127.0.0.1:4396/?local-demo=1) for synthetic booking scenarios. The [booking runbook](booking/README.md) covers PostgreSQL, Smoobu, Stripe Test and browser tests.

To preview the public Pages build:

```sh
output=$(mktemp -d)
bash scripts/build-public-site.sh "$output"
python3 -m http.server 8000 --bind 127.0.0.1 --directory "$output"
```

Open [the public-site preview](http://127.0.0.1:8000/). The [Pages workflow](.github/workflows/pages.yml) publishes the landing page, its shared media and the TV guide.

## Audience measurement

The landing page, booking application and TV guide share Google Analytics 4 and
one consent component. Configure the web stream ID once in `analytics-config.js`
(`G-...`, from Google Analytics → Admin → Data streams → Web). An empty ID disables
Analytics and its controls everywhere. The Pages build copies the shared assets,
and the booking server serves them directly from the release root.

Google loads only after the visitor accepts audience measurement. Acceptance and
refusal are remembered in local storage for 180 days, separately for each origin.
Visitors can change their choice through the preferences button on each public
page. Withdrawal disables collection, clears this integration's host-only cookies
and reloads the page. Advertising consent stays denied.

Page views cover the landing page and fixed booking/TV-guide screen names.
Query strings, arbitrary fragments, form contents and dynamic page titles are not
included. Referrers are reduced to their origin. Owner hosts, private stay links
and authenticated account screens are excluded. Versioned booking-terms documents
remain byte-for-byte unchanged because their hashes are part of acceptance records.

Automatic page views are disabled in the tag configuration; in the GA4 web stream,
turn off history-based automatic page views to avoid duplicates. Review other
enhanced measurement features such as forms, outbound links and site search before
enabling them, since they can collect data separately from these explicit events.
Staging uses the same configured stream; distinguish it by hostname in reports.

After deploying, accept measurement and check GA4 Realtime. Refusing visitors are
not counted, and an ad blocker can prevent collection. Consent and route checks:

```sh
node --test scripts/analytics.test.mjs
cd booking
USE_SYSTEM_CHROME=1 node --test --test-name-pattern='analytics consent covers' test/browser.e2e.test.mjs
```
