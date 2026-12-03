# Traventix

A responsive travel booking prototype. From this directory run `node preview.mjs`, then open the printed local address.

## Awaargi UI review

The homepage uses a warm off-white canvas, indigo controls, an ornamental top border and handwritten display typography. Its strongest interaction is a large sentence with editable trip inputs for origin, duration, party size, budget and preferences. Mood presets and geographic filters support browsing before visitors know a destination. The compact sticky summary keeps search context visible as visitors scroll through a photo-led card grid. INR estimates, per-person labels and colour-coded cost breakdowns make budget trade-offs visible. The inline controls are expressive, though the long sentence can make it harder to scan individual fields.

Traventix adapts the warm background, editorial typography, mood filters, photography and INR pricing. Its white and cool-gray surfaces with blue and orange text pairs with handwritten Kalam headings and DM Sans interface text. The split hero and service-specific forms organise dates, locations and passenger counts.

## Modules

- `dist/services.mjs` defines each service's form and mood presets.
- `dist/app.mjs` handles search, results, offer details and browser-local saved sample trips.
- `dist/provider.mjs` supplies sample data and a same-origin gateway client.
- `dist/index.html` and `dist/style.css` define the responsive layout.

## Flyshop integration contract

Flyshop publicly describes API access for travel businesses. Its partner portal lists flights, hotels, buses, holidays and visa products. Product listing alone does not establish endpoint availability for a particular partner. Confirm access and coverage per service, especially cabs, visa and holidays, before implementing them.

1. Obtain your partner API documentation, sandbox credentials and product entitlements from Flyshop. Hold credentials exclusively on the server.
2. Implement `POST /api/travel/search` on your application's backend and route by `service` to the contracted supplier operations. The request includes ISO local dates and service-specific values defined in `services.mjs`. Translate location text to supported supplier codes, validate inputs on the server, and normalize supplier errors.
3. Return JSON in the shape `{ offers: [{ id, title, summary, amount, currency: "INR", unit }] }`. Use server-issued IDs tied to the current supplier quote and expiry. The frontend currently calls the demo provider. The gateway client can be tested independently. Before enabling live search, update the demo-specific UI labels, details panel and saved-trip behavior for the connected inventory.
4. Build each entitled service's checkout separately. Reprice on the server, show final taxes and rules, authorize payment, and reconcile confirmations and uncertain outcomes with idempotent booking operations. For visa and packages, use an enquiry flow if the contracted supplier supports only enquiries.

The prototype performs sample searches and saves selections on the current device. Live availability, payment, passport collection, account sign-in and ticket issuance require backend work and partner access.

References
- https://www.awaargi.net/
- https://flyshop.in/
- https://mypartner.flyshop.in/
- https://flyshop.in/fixed-departures
