# Web portfolio — three sites, one server

Three complete, self-contained websites for three fictional Lagos businesses, plus a single Node process that serves all of them and stores their form submissions.

The point of the repo is range. Each site is a different industry, a different visual language, and a different kind of form problem — but they share one backend and one deployment.

| Site | Business | Direction | Pages |
|---|---|---|---|
| [`gym/`](gym/) | Forge Athletic — small-group strength gym, Lekki | Sharp, athletic, high-contrast. Space Grotesk + acid green. | 5 |
| [`restaurant/`](restaurant/) | SEIZE — sixteen-seat counter restaurant, Ikoyi | Editorial, typographic, dense. Fraunces + oxblood. | 4 |
| [`hotel/`](hotel/) | Maison Adé — fourteen-room house hotel, Victoria Island | Quiet luxury, sparse, photographic. Spectral + Source Sans 3. | 6 |

Plus a hub page (`/`) that links to all three, and an admin inbox (`/admin.html`) that reads every submission from all three sites in one place.

---

## Running it

Requires **Node 18 or newer**. There are **no dependencies** — nothing to install, no build step.

**Windows** — double-click `start.bat`, or from a terminal:

```bat
start.bat
```

**macOS / Linux:**

```bash
./start.sh
```

**Or through npm**, on any platform:

```bash
npm start
```

All three print the same thing and then run `server/server.js`. Open <http://localhost:3000>.

Defaults are port `3000` and admin token `demo2026`. To override:

```bash
PORT=3210 ADMIN_TOKEN=your-secret ./start.sh      # macOS / Linux
set PORT=3210 && set ADMIN_TOKEN=your-secret && start.bat   # Windows
```

The admin inbox at `/admin.html` asks for that token once and keeps it in `sessionStorage` for the tab's lifetime.

### What runs where

```
/                  hub — links to the three sites
/gym/              Forge Athletic
/restaurant/       SEIZE
/hotel/            Maison Adé
/admin.html        combined inbox (token required)
/api/trials        POST public · GET/PATCH admin
/api/reservations  POST public · GET/PATCH admin
/api/enquiries     POST public · GET/PATCH admin
/api/health        uptime probe
```

---

## The backend

One file, `server/server.js`, about 450 lines, using only `node:http`, `node:fs` and `node:crypto`.

**Storage.** Each submission kind is a JSON array on disk under `data/`. Writes are atomic: the full array is serialised to a temp file, then `rename`d over the real one. `rename` is atomic on POSIX and Windows, so a crash mid-write can never leave a half-written file. All writes for a kind are chained through a promise queue so two simultaneous requests can't interleave read-modify-write and lose one.

**Validation.** Every endpoint validates server-side and returns `422` with a per-field error map, which the front ends render next to the offending input. The client-side checks exist for speed, not for trust.

Beyond field shapes, the validators encode business rules:

- The restaurant is **closed on Mondays** — that date is rejected with a readable message, not a generic error.
- A reservation's **time must belong to the chosen sitting**. Lunch only offers 12:00–14:00, dinner 18:30–21:00, and the form repopulates the time list when the sitting changes.
- **Parties of seven or more are refused** by the form and told to call, because the counter seats sixteen.
- A hotel **departure must be after arrival**; nights and total are computed server-side rather than trusted from the client.
- Hotel rates are seasonal. The server applies the festive (`×1.35`) and Valentine (`×1.2`) multipliers, then 7.5% VAT and the ₦2,500 nightly levy — and `hotel/assets/room.js` mirrors that arithmetic so the page and the invoice never disagree.
- Gym trials require **explicit consent** to be contacted.

**Rate limiting.** Six submissions per IP per ten-minute sliding window, shared across all three sites. The map is swept on an interval and `.unref()`d so it never holds the process open.

**Honeypot.** A visually hidden `website` field. If it is filled, the request gets a convincing `201` with a real-looking id — and nothing is written. Bots that check for success move on.

**Admin auth.** A shared token in the `x-admin-token` header, compared with `crypto.timingSafeEqual`. The length is checked first because `timingSafeEqual` throws on mismatched buffers.

**Static serving.** Three site roots plus two files at the repo root. `/data` and `/server` are explicitly denied — the guest database is not a public file, and neither is the source. Path traversal is blocked by resolving the joined path and confirming it still starts with its base, before any `stat`.

---

## Front-end notes

No frameworks, no CSS libraries, no page builders, no build step, no bundler. Every page is a single HTML file with one shared stylesheet and one shared script per site.

That is a deliberate choice, and it is worth being explicit about what it buys and what it costs:

- **The design is the work.** Each site is a different visual language. A CSS framework ships one grid, one spacing scale and one component vocabulary; three sites built on it look like three themes of the same template, which defeats the point of the portfolio.
- **The hotel stylesheet is measured, not invented.** Its type scale, tracking, colour surfaces, rule weights, container width and button geometry were extracted from the published CSS of a real five-star hotel site — `1rem` on a 14px root, `1.45` line-height, `0.057rem` letter-spacing, `#313131` body on `#fcfaf7`, a 72px display cap, a 1440px container, and `.8em 4em` buttons. Those are the actual token values, not an approximation of the look. Where that site's commercial typefaces were not licensed, the free fallbacks its own stylesheet already names are used at identical metrics.
- **Nothing is downloaded at runtime that isn't a font.** All photography is self-hosted under `<site>/assets/img/`, so the sites work offline and load on a slow connection.
- **The cost:** about 1,750 lines of hand-written CSS for the hotel alone, and no component reuse across pages beyond copy-and-edit. A design system holds that together — custom properties for every colour, size and rhythm, defined once at the top of the file. It is more maintenance than a utility framework, and it is the reason the three sites don't look alike.

Other front-end details:

- **Images are self-hosted** under `<site>/assets/img/`, downloaded from Unsplash once at a capped width and quality. 93 files, about 12 MB total across all three sites, largest 520 KB.
- **Fonts** are loaded from Google Fonts, with `display=swap` so text paints immediately in the fallback.
- **Motion** on the gym site is driven by `IntersectionObserver` — reveal-on-scroll, counters, and the section progress rail. Nothing animates off-screen.
- **Reveal animations are progressive enhancement.** The hidden state lives behind `html.js`, and a timeout fallback reveals anything on screen — so a failed observer can never leave a section blank. All three sites ship a `prefers-reduced-motion` block that flattens transitions and disables hover transforms.
- **The restaurant menu** filters by dietary tag in place. Tags live in a `data-tags` attribute; the filter chips read them and hide non-matching rows, with an empty state when nothing matches.
- **The hotel room pages are one template.** `hotel/room.html` reads `?room=` and `hotel/assets/room.js` holds the four rooms as data — name, size, aspect, rate, prose, specs, amenities and six photographs each. Adding a fifth room is one object, not a fifth page.
- **The hotel booking flow** is a small state machine: dates and guest counts filter the room list by capacity, nights and totals are recomputed on every change, and picking a room fills a summary panel before the enquiry form is submitted.

---

## What each site demonstrates

**Forge Athletic (gym)** — a brochure site that still has to convert. Five pages, a timetable, a duotone gallery with a lightbox, tabbed programme descriptions, a scroll progress rail, and a light/dark theme toggle. The booking form is the only thing that touches the server.

**SEIZE (restaurant)** — the opposite instinct: almost no imagery above the fold, and the type does the work. A full menu page with lunch/dinner tabs and dietary filtering, and a reservation form whose time field depends on the sitting field.

**Maison Adé (hotel)** — restraint. Large photographs, generous space, very little chrome. The index carries an availability widget that forwards its dates to the booking page by query string, so a guest never re-enters what they already typed. Each of the four rooms has its own detail page: a six-photograph mosaic with a lightbox, prose with a drop cap, a specification table, amenities, a seasonal rate table, a sticky reserve bar, and links to the other three rooms.

---

## Honest limitations

This is a portfolio piece, not a production booking system. Specifically:

- **No email is sent.** Submissions land in `data/*.json` and appear in the admin inbox. A real deployment needs a mail provider and a notification on write.
- **The admin token is a shared secret in an environment variable**, with no user accounts, no sessions, and no audit log. Fine for one operator, not for a team.
- **Rate limiting is in-memory**, so it resets on restart and does not work across multiple processes.
- **The gym newsletter form is a demo control** — it validates and confirms, but has no endpoint behind it.
- **There is no 404 page.** Unknown paths return JSON.
- **The hotel photography is stock, and some of it is the wrong region.** Several frames read as a Moroccan riad, an Arabian courtyard or a Northern-European country house rather than a 1962 compound on Victoria Island. The layout is final; those specific photographs are a known re-shoot.

Each of these is a deliberate scope decision for a static-site-plus-form build, and each is a known next step rather than an oversight.

---

## Licence

MIT. The businesses, names, addresses, phone numbers and prices are invented; any resemblance to a real Lagos restaurant, gym or hotel is coincidental.

Photography is from [Unsplash](https://unsplash.com) under the Unsplash Licence. The files are included here at reduced size for the demo; the photographers are credited on Unsplash.
