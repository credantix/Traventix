# Traventix

Traventix is a travel booking demo from Credantix Tech. Flight search runs through a versioned server API. Hotels, buses, cabs, visas and holidays have browser-local sample search flows. All prices and selections are illustrative. The Trip Planner turns a natural-language brief into an illustrative itinerary locally using destination templates and rules. It does not call a model or fetch live travel data.

## Run locally

Use Node.js 24 or newer. There are no runtime package dependencies.

```sh
npm test
npm run preview
```

Open the local URL printed by the preview. Use `npm run build` to generate the server bundle at `dist/server/index.js`.

## Source layout

- `dist/` contains the browser source. The generated `dist/server/` is ignored.
- `server/worker.mjs` handles the demo flight API and provider boundary.
- `scripts/build.mjs` bundles the demo assets and server for the existing private Sites deployment.
- `db/migrations/` contains the proposed PostgreSQL search and quote tables for a future durable store.
- [Flight foundation](docs/flight-foundation.md) documents API behavior, test criteria and release gates.

## Flyshop integration

The active adapter returns sample inventory. A live adapter requires official Flyshop API documentation, sandbox credentials and product entitlements. Confirm search, revalidation, booking, ticketing and servicing separately. Keep supplier secrets in the backend secret store. The public product catalogue does not establish entitlement for a specific partner.

- [Flyshop fixed-departure API offering](https://flyshop.in/fixed-departures)
- [Flyshop partner portal](https://mypartner.flyshop.in/)

On the private Sites deployment, set `TRAVENTIX_QUOTE_SECRET` to a strong random signing key through the hosting secret manager. The local preview generates a temporary key by default. The current demo does not collect passenger documents or create bookings, payments, refunds, tickets or financial records.

## Saved sample flights

On the private site, My trips uses the Sites account identity to list, save and remove sample flights across sessions. The API uses the signed flight quote to derive the record and checks price and availability again before saving. Duplicate saves resolve to one record. Existing device-only selections remain in the This device section.

To try account saving locally, set the optional environment variable `TRAVENTIX_PREVIEW_ACCOUNT=1` before launching the loopback preview. The preview uses a fixed local test identity and an ignored SQLite file. The hosted implementation uses D1 and the migration under `drizzle/`.
