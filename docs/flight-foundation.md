# Flight search foundation

## Scope and acceptance

The initial traveller is an India-market customer comparing domestic or international travel options. This increment covers route, traveller and cabin entry, validation, sample results, quote expiry, and recheck. Arrival at a supported origin and country pair is not implied by the sample results. Flights use the same-origin server API. Hotels, buses, cabs, visa and holidays retain their existing labelled sample flows. Signed-in users can save sample flights to their account. Other sample selections remain browser-local. Saved selections are not reservations.

| Story | Acceptance |
| --- | --- |
| Search one-way or return | A valid request returns labelled INR sample offers. Invalid dates, same origin and destination, or invalid party size return a structured 400. |
| Inspect and recheck a quote | Details show a five-minute expiry. Recheck uses the signed quote, asks the adapter again, and reports a changed price or an unavailable offer. |
| Recover from provider failure | A slow or invalid adapter response returns a controlled 504 or 502, with an opaque request ID and no internal provider details. |
| Preserve existing flows | Other service searches and My trips continue through their existing entry points. |
| Make supplier implementation replaceable | The API injects a provider adapter that normalizes offers independently of the frontend. The only configured adapter is sample data. |

## Runtime design

Browser → same-origin Worker → validated flight search or revalidation → injected adapter → normalized offer with a signed quote.

The current private Sites deployment protects the demo. The Worker is built from the same source that the local preview runs. It uses the host-provided user ID for saved flights. It has no payment, document or booking routes. Signed sample quotes are stateless and last five minutes. Recheck refreshes them for up to thirty minutes after expiry. The quote carries the search inputs and a signature, so it contains no passenger, payment, or identity data. The signature is not encryption. Do not include secrets or passenger information in offer tokens.

The PostgreSQL migration is a proposed durable flight search and quote model for the transactional backend. It can be applied to a dedicated PostgreSQL environment, but the private demo intentionally uses stateless quotes. The initial data model separates demo, sandbox and live records and stores currency amounts in minor units. The current demo API prices use whole INR and do not write database records.

## API

Both requests use POST and application/json. Responses use Cache-Control no-store.

- /api/v1/flights/search receives service (flights), from, to, mode (One-way or Round trip), start and optional end as ISO calendar dates, people (1–6), and cabin. It returns mode (demo) and offers. Each offer includes id, title, summary, amount, currency, unit, demo, expiresAt and quote. /api/travel/search remains an alias for flight search.
- /api/v1/flights/revalidate receives quote and returns offer, priceChanged and wasExpired. A withdrawn offer or a quote beyond its recheck window returns 409.
- Errors return error.code, error.message and requestId. Codes include INVALID_SEARCH, INVALID_QUOTE, QUOTE_EXPIRED, QUOTE_UNAVAILABLE, PROVIDER_TIMEOUT and INVALID_PROVIDER_RESPONSE.

## Next release gates

1. Provision isolated development and staging environments and an approved database. Validate migrations and establish migrations, backup and rollback procedures. Account-owned demo flights now use D1 on the private deployment. A production store still needs a migration and access-control plan.
2. Obtain Flyshop flight and hotel API docs, sandbox entitlements, revalidation and servicing rules. Validate normalized offer fields, timeouts, retry safety and unavailable or expired inventory.
3. Choose a payment sandbox, decide authorization/capture and settlement, and reconcile payment and supplier state. Test duplicate requests, pending supplier outcomes, charge without booking, and refund handling before enabling live transactions.
4. Add tax and legal review, operating support, and an approved hosting and release process. Stage competitor research and later modules behind verified data and operational dependencies.

Security review for this increment focuses on validation, bounded request size, same-origin requests, signed quote integrity, server-only secrets, and clear isolation from live inventory. Before public live traffic, add enforceable rate limits, durable monitoring and access controls, plus automated end-to-end supplier and payment tests.

Run `npm test` for automated API cases and `npm run preview` for the browser flow. GitHub receives application source and docs. The Sites hosting identity stays in the private deployment source.
