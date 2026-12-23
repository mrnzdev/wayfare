# Wayfare

Small-group tour booking for travel agencies in Uruguay. Travelers search tours by type, date or map, hold seats and pay in pesos with Mercado Pago. The agency manages tours, departures and bookings from an admin panel.

**Live demo:** [wayfare.orbe.studio](https://wayfare.orbe.studio). It runs a sample catalog with Mercado Pago test credentials, so no real payments go through.

![Wayfare home page: the headline “Uruguay, sin apuro.”, a photo of the Colonia lighthouse at sunset and the tour search bar](docs/screenshot.png)

## Highlights

- **A design system from one token file.** `src/design/tokens.json` generates the Tailwind theme (`scripts/tokens.mjs`). The [`/sistema`](https://wayfare.orbe.studio/sistema) page shows every component in light and dark mode.
- **Brand colors that stay readable.** Each agency sets one brand color. `src/lib/brand.ts` derives the light and dark variants and enforces contrast: 4.5:1 for text and 3:1 for the brand color on dark backgrounds. Tests cover both.
- **Accessible controls.** Every control has a visible keyboard focus state. Themes follow the operating system, or can be forced.
- **Searches you can share.** Filters, dates and the list or map view all live in the URL (`/salidas?tipo=playa&vista=mapa`), so any search can be bookmarked or shared.
- **A map that fits the brand.** MapLibre with free OpenFreeMap tiles, repainted with the Wayfare tokens and repainted again when the theme changes. Prices appear as clustered markers. The map loads in its own chunk, only in the browser.
- **No double bookings.** Seats are held with a single conditional `INSERT … SELECT`, so two people can't take the last seat. Holds expire on their own, with no cleanup job. The tests run these exact queries against SQLite with the real migrations.
- **Safe payments.** Mercado Pago Checkout Pro. The webhook is acted on only with a valid signature, every payment is read back from Mercado Pago before it changes a booking, and all of it is idempotent.
- **Emails at the right moment.** Confirmations, payment receipts and cancellations. A daily Cron Trigger sends trip reminders and alerts the waitlist when seats open up.

## Stack

| Layer | Technology |
| --- | --- |
| Framework | React 19, TanStack Start (SSR), TypeScript |
| Styling | Tailwind CSS v4, shadcn/ui on Base UI, styled with the Wayfare tokens |
| Hosting | Cloudflare Workers, D1 (SQLite), Cron Triggers, Email Sending |
| Maps | MapLibre GL JS, OpenFreeMap |
| Payments | Mercado Pago Checkout Pro |
| Admin access | Cloudflare Access |
| Tooling | pnpm, Biome, `node --test` |

## Running it locally

```bash
pnpm install
pnpm db:migrate   # create the local D1 tables
pnpm db:seed      # load the sample catalog
pnpm dev          # http://localhost:3000
```

Without Mercado Pago credentials, `pnpm dev` uses a simulated checkout that applies payments through the same code. Emails are logged to the console instead of being sent.

```bash
pnpm test         # search, dates, brand contrast, bookings, payments, emails, admin
pnpm typecheck
pnpm check        # Biome format and lint
```

## Documentation

The full developer documentation, in Spanish, is in [`docs/development.md`](docs/development.md). It covers the project structure, routes, conventions, the data model, payments, emails, admin access and the staging environment.

Tour photos are from Wikimedia Commons under Creative Commons licenses. Authors and licenses are listed on the site's [`/creditos`](https://wayfare.orbe.studio/creditos) page.
