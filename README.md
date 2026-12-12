# Web portfolio — three sites, one server

Three complete, self-contained websites for three fictional Lagos businesses, plus a single Node process that serves all of them and stores their form submissions.

The point of the repo is range. Each site is a different industry, a different visual language, and a different kind of form problem — but they share one backend and one deployment.

| Site | Business | Direction | Pages |
|---|---|---|---|
| [`gym/`](gym/) | Forge Athletic — small-group strength gym, Lekki | Sharp, athletic, high-contrast. Space Grotesk + acid green. | 5 |
| [`bistro/`](bistro/) | ODA — twenty-eight-seat bistro, Ikoyi | Editorial, typographic, dense. Fraunces + oxblood. | 4 |
| [`hotel/`](hotel/) | The Arbour — fourteen-room house hotel, Victoria Island | Quiet luxury, sparse, photographic. Cormorant Garamond + bronze. | 3 |

Plus a hub page (`/`) that links to all three, and an admin inbox (`/admin.html`) that reads every submission from all three sites in one place.

---

## Running it

Requires Node 18 or newer. There are **no dependencies** — nothing to install.

```bash
npm start
```

Then open <http://localhost:3000>. To use a different port or admin token:

```bash
PORT=3210 ADMIN_TOKEN=your-secret npm start
```

The admin inbox at `/admin.html` asks for that token once and keeps it in `sessionStorage` for the tab's lifetime.

### What runs where

```
/                  hub — links to the three sites
/gym/              Forge Athletic
/bistro/           ODA
/hotel/            The Arbour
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

- The bistro is **closed on Mondays** — that date is rejected with a readable message, not a generic error.
- A reservation's **time must belong to the chosen sitting**. Lunch only offers 12:00–14:00, dinner 18:30–21:00, and the form repopulates the time list when the sitting changes.
- **Parties of seven or more are refused** by the form and told to call, because the room seats twenty-eight.
- A hotel **departure must be after arrival**; nights and total are computed server-side rather than trusted from the client.
- Gym trials require **explicit consent** to be contacted.

**Rate limiting.** Six submissions per IP per ten-minute sliding window, shared across all three sites. The map is swept on an interval and `.unref()`d so it never holds the process open.

**Honeypot.** A visually hidden `website` field. If it is filled, the request gets a convincing `201` with a real-looking id — and nothing is written. Bots that check for success move on.

**Admin auth.** A shared token in the `x-admin-token` header, compared with `crypto.timingSafeEqual`. The length is checked first because `timingSafeEqual` throws on mismatched buffers.

**Static serving.** Three site roots plus two files at the repo root. `/data` and `/server` are explicitly denied — the guest database is not a public file, and neither is the source. Path traversal is blocked by resolving the joined path and confirming it still starts with its base, before any `stat`.

---

## Front-end notes

No frameworks, no build step, no bundler. Every page is a single HTML file with one shared stylesheet and one shared script per site.

- **Images are self-hosted** under `<site>/assets/img/`, downloaded from Unsplash once at a capped 1200px width and quality 58. Nothing is fetched from a third-party CDN at runtime, so the sites work offline and load on a slow connection. Total image payload is about 5.4 MB across 41 files, largest 395 KB.
- **Fonts** are loaded from Google Fonts, with `display=swap` so text paints immediately in the fallback.
- **Motion** on the gym site is driven by `IntersectionObserver` — reveal-on-scroll, counters, and the section progress rail. Nothing animates off-screen. All three sites ship a `prefers-reduced-motion` block that flattens transitions and disables hover transforms.
- **The bistro menu** filters by dietary tag in place. Tags live in a `data-tags` attribute; the filter chips read them and hide non-matching rows, with an empty state when nothing matches.
- **The hotel booking flow** is a small state machine: dates and guest counts filter the room list by capacity, nights and totals are recomputed on every change, and picking a room fills a summary panel before the enquiry form is submitted.

---

## What each site demonstrates

**Forge Athletic (gym)** — a brochure site that still has to convert. Five pages, a timetable, a duotone gallery with a lightbox, tabbed programme descriptions, a scroll progress rail, and a light/dark theme toggle. The booking form is the only thing that touches the server.

**ODA (bistro)** — the opposite instinct: almost no imagery above the fold, and the type does the work. A full menu page with lunch/dinner tabs and dietary filtering, and a reservation form whose time field depends on the sitting field.

**The Arbour (hotel)** — restraint. Large photographs, generous space, very little chrome. The index carries an availability widget that forwards its dates to the booking page by query string, so a guest never re-enters what they already typed.

---

## Honest limitations

This is a portfolio piece, not a production booking system. Specifically:

- **No email is sent.** Submissions land in `data/*.json` and appear in the admin inbox. A real deployment needs a mail provider and a notification on write.
- **The admin token is a shared secret in an environment variable**, with no user accounts, no sessions, and no audit log. Fine for one operator, not for a team.
- **Rate limiting is in-memory**, so it resets on restart and does not work across multiple processes.
- **The gym newsletter form is a demo control** — it validates and confirms, but has no endpoint behind it.
- **There is no 404 page.** Unknown paths return JSON.

Each of these is a deliberate scope decision for a static-site-plus-form build, and each is a known next step rather than an oversight.

---

## Licence

MIT. The businesses, names, addresses, phone numbers and prices are invented; any resemblance to a real Lagos restaurant, gym or hotel is coincidental.

Photography is from [Unsplash](https://unsplash.com) under the Unsplash Licence. The files are included here at reduced size for the demo; the photographers are credited on Unsplash.
