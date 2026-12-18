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
