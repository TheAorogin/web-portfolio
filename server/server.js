'use strict';

/**
 * Web portfolio server — one process, three sites.
 *
 *   /            portfolio hub
 *   /gym/        Forge Athletic          (L1 + trial form)
 *   /restaurant/ SEIZE                   (L2, slot capacity)
 *   /hotel/      Maison Adé              (L2, inventory + seasons)
 *
 *   GET  /api/hotel/availability?arrive&depart&guests
 *   POST /api/hotel/bookings          public
 *   GET  /api/restaurant/slots?date
 *   POST /api/restaurant/reservations public
 *   POST /api/trials                  gym trial, public
 *   GET  /api/<kind>                  admin token
 *   PATCH /api/<kind>/:id             admin token
 *   GET  /api/health
 *
 * Zero dependencies.
 */

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || crypto.randomBytes(12).toString('hex');

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 8;

const SITES = {
  gym: path.join(ROOT, 'gym'),
  restaurant: path.join(ROOT, 'restaurant'),
  hotel: path.join(ROOT, 'hotel')
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

/* ------------------------------------------------------------ storage */

const chains = {};

function fileFor(kind) {
  return path.join(DATA_DIR, kind + '.json');
}

async function readAll(kind) {
  try {
    const raw = await fsp.readFile(fileFor(kind), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

function writeAll(kind, rows) {
  chains[kind] = (chains[kind] || Promise.resolve()).then(async () => {
    await fsp.mkdir(DATA_DIR, { recursive: true });
    const tmp = fileFor(kind) + '.' + process.pid + '.tmp';
    await fsp.writeFile(tmp, JSON.stringify(rows, null, 2), 'utf8');
    await fsp.rename(tmp, fileFor(kind));
  });
  return chains[kind];
}

/* --------------------------------------------------------- date utils */

const DAY = 86400000;

function parseDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return null;
  const d = new Date(String(s) + 'T12:00:00');
  return isNaN(d) ? null : d;
}

function iso(d) {
  return d.toISOString().slice(0, 10);
}

function today() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function nightsBetween(a, b) {
  return Math.round((b - a) / DAY);
}

/* each date the guest actually sleeps, i.e. arrival .. departure-1 */
function nightsList(arrive, depart) {
  const out = [];
  for (let t = arrive.getTime(); t < depart.getTime(); t += DAY) {
    out.push(new Date(t));
  }
  return out;
}

/* ------------------------------------------------------- hotel model */

const VAT = 0.075;
const LEVY_PER_NIGHT = 2500;

const ROOMS = [
  {
    id: 'garden', name: 'Garden Room', sleeps: 2, size: 38, view: 'Garden',
    rate: 145000, image: 'garden-1.jpg',
    blurb: 'Ground floor, doors straight onto the lawn. The quietest of the four, and the one we would take ourselves.',
    features: ['Private step', 'Bath and shower', 'Garden aspect']
  },
  {
    id: 'terrace', name: 'Terrace Suite', sleeps: 2, size: 62, view: 'Garden',
    rate: 220000, image: 'terrace.jpg',
    blurb: 'First floor with its own planted terrace, wide enough for two chairs and a table that stays out all year.',
    features: ['Private terrace', 'Freestanding bath', 'Butler on request']
  },
  {
    id: 'loft', name: 'Courtyard Loft', sleeps: 3, size: 78, view: 'Courtyard',
    rate: 265000, image: 'loft.jpg',
    blurb: 'Two levels under the old water tank. A mezzanine bed, a library below it, and a window that catches the afternoon.',
    features: ['Two levels', 'Mezzanine bed', 'Library']
  },
  {
    id: 'suite', name: 'The Lagoon Suite', sleeps: 4, size: 120, view: 'Lagoon',
    rate: 380000, image: 'suite.jpg',
    blurb: 'The whole east end of the first floor: two bedrooms, a dining table for six, and the only bath with a view of the lagoon.',
    features: ['Two bedrooms', 'Dining for six', 'Lagoon aspect']
  }
];

/* Peak season and closures — deliberately non-trivial so the calendar has
   something real to grey out. */
const SEASONS = [
  { from: '2026-12-19', to: '2027-01-06', multiplier: 1.35, name: 'Festive' },
  { from: '2027-02-12', to: '2027-02-16', multiplier: 1.2, name: 'Valentine' }
];

const CLOSURES = [
  { room: 'terrace', from: '2026-12-24', to: '2026-12-27', reason: 'Refurbishment' },
  { room: 'loft', from: '2026-12-30', to: '2027-01-03', reason: 'Held for a private let' },
  { room: 'suite', from: '2027-01-10', to: '2027-01-14', reason: 'Held for a private let' }
];

function seasonFor(date) {
  const d = iso(date);
  for (const s of SEASONS) {
    if (d >= s.from && d <= s.to) return s;
  }
  return null;
}

function roomClosed(roomId, date) {
  const d = iso(date);
  for (const c of CLOSURES) {
    if (c.room === roomId && d >= c.from && d <= c.to) return c.reason;
  }
  return null;
}

/* Friday or Saturday anywhere in the stay means two nights minimum. */
function minNightsFor(arrive, depart) {
  const list = nightsList(arrive, depart);
  const weekend = list.some(function (d) {
    const g = d.getDay();
    return g === 5 || g === 6;
  });
  return weekend ? 2 : 1;
}

function quote(room, arrive, depart) {
  const nights = nightsBetween(arrive, depart);
  const list = nightsList(arrive, depart);

  let roomTotal = 0;
  let peakNights = 0;
  let closedReason = null;

  for (const d of list) {
    const reason = roomClosed(room.id, d);
    if (reason && !closedReason) closedReason = reason;
    const season = seasonFor(d);
    if (season) peakNights += 1;
    roomTotal += Math.round(room.rate * (season ? season.multiplier : 1));
  }

  const levy = LEVY_PER_NIGHT * nights;
  const vat = Math.round((roomTotal + levy) * VAT);
  const total = roomTotal + levy + vat;

  return {
    nights: nights,
    roomTotal: roomTotal,
    levy: levy,
    vat: vat,
    total: total,
    peakNights: peakNights,
    averageNight: nights ? Math.round(roomTotal / nights) : 0,
    closedReason: closedReason
  };
}

function availability(arrive, depart, guests) {
  return ROOMS.map(function (room) {
    const q = quote(room, arrive, depart);
    const fits = room.sleeps >= guests;
    const minN = minNightsFor(arrive, depart);
    const shortStay = q.nights < minN;

    let available = true;
    let reason = '';
    if (q.closedReason) { available = false; reason = q.closedReason; }
    else if (!fits) { available = false; reason = 'Sleeps ' + room.sleeps; }
    else if (shortStay) { available = false; reason = 'Two-night minimum over weekends'; }

    return Object.assign({
      id: room.id,
      name: room.name,
      sleeps: room.sleeps,
      size: room.size,
      view: room.view,
      rate: room.rate,
      image: room.image,
      blurb: room.blurb,
      features: room.features,
      available: available,
      reason: reason
    }, q);
  });
}

/* -------------------------------------------------- restaurant model */

const TASTING = 95000;
const PAIRING = 65000;
const SERVICE = 0.10;
const RESTAURANT_VAT = 0.075;

const SITTINGS = {
  Lunch: ['12:00', '12:30', '13:00', '13:30', '14:00'],
  Dinner: ['18:30', '19:00', '19:30', '20:00', '20:30', '21:00']
};

const SEATS_PER_SLOT = 16;

/* Seats already committed, per date and time. Lets the UI show a real
   "2 left" rather than a decorative label. */
const PREBOOKED = {
  '2026-12-19': { '19:00': 14, '19:30': 16, '20:00': 11 },
  '2026-12-20': { '12:30': 9, '13:00': 12, '19:30': 15, '20:00': 16 },
  '2026-12-24': { '18:30': 16, '19:00': 16, '19:30': 14 },
  '2026-12-25': { '12:00': 16, '12:30': 16, '13:00': 16, '18:30': 16, '19:00': 16, '19:30': 16, '20:00': 16 },
  '2026-12-31': { '19:00': 16, '19:30': 16, '20:00': 16, '20:30': 16 }
};

function restaurantClosed(date) {
  const g = date.getDay();
  if (g === 1) return 'We are closed on Mondays.';
  if (g === 0 && iso(date) === '2026-12-27') return 'Closed for the season.';
  return null;
}

async function seatsTaken(dateStr, time) {
  const seeded = (PREBOOKED[dateStr] && PREBOOKED[dateStr][time]) || 0;
  const rows = await readAll('reservations');
  const booked = rows
    .filter(function (r) { return r.date === dateStr && r.time === time && r.status !== 'cancelled'; })
    .reduce(function (sum, r) { return sum + (Number(r.party) || 0); }, 0);
  return seeded + booked;
}

async function slotsFor(date) {
  const dateStr = iso(date);
  const closed = restaurantClosed(date);
  const out = [];

  for (const sitting of Object.keys(SITTINGS)) {
    for (const time of SITTINGS[sitting]) {
      const taken = await seatsTaken(dateStr, time);
      const left = Math.max(0, SEATS_PER_SLOT - taken);
      out.push({ time: time, sitting: sitting, seats: SEATS_PER_SLOT, left: left });
    }
  }

  return { date: dateStr, closed: closed, slots: out };
}

/* --------------------------------------------------------- validation */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function contact(body, errors, clean) {
  const name = String(body.name || '').trim();
  if (name.length < 2 || name.length > 90) errors.name = 'Enter your full name.';
  else clean.name = name;

  const email = String(body.email || '').trim();
  if (!EMAIL_RE.test(email) || email.length > 160) errors.email = 'That email doesn\u2019t look right.';
  else clean.email = email;

  const phone = String(body.phone || '').trim();
  if (phone.replace(/\D/g, '').length < 7) errors.phone = 'Add a number we can reach you on.';
  else clean.phone = phone;
}

function validateTrial(body) {
  const errors = {}; const clean = {};
  contact(body, errors, clean);

  const PROGRAMS = ['Strength Foundations', 'Conditioning', 'Olympic Lifting', 'One-to-one', 'Not sure yet'];
  const program = String(body.program || '').trim();
  if (!PROGRAMS.includes(program)) errors.program = 'Pick a programme.';
  else clean.program = program;

  clean.when = String(body.when || '').slice(0, 80);
  const message = String(body.message || '').trim();
  if (message.length > 1000) errors.message = 'Keep it under 1000 characters.';
  else clean.message = message;

  if (body.consent !== true) errors.consent = 'We need permission to contact you.';
  return { errors: errors, clean: clean };
}

async function validateBooking(body) {
  const errors = {}; const clean = {};
  contact(body, errors, clean);

  const room = ROOMS.find(function (r) { return r.id === String(body.roomId || ''); });
  if (!room) errors.roomId = 'Choose a room.';
  else clean.roomId = room.id;

  const arrive = parseDate(body.arrive);
  const depart = parseDate(body.depart);

  if (!arrive) errors.arrive = 'Choose an arrival date.';
  else if (arrive < today()) errors.arrive = 'That date has passed.';

  if (!depart) errors.depart = 'Choose a departure date.';

  const guests = Number(body.guests) || 2;
  if (!(guests >= 1 && guests <= 8)) errors.guests = 'Between one and eight guests.';

  if (arrive && depart) {
    const nights = nightsBetween(arrive, depart);
    if (nights < 1) errors.depart = 'Departure must be after arrival.';
    else if (nights > 21) errors.depart = 'Please call us for stays over three weeks.';
    else if (nights < minNightsFor(arrive, depart)) {
      errors.depart = 'Two nights minimum when the stay includes a Friday or Saturday.';
    }
  }

  if (room && arrive && depart && !errors.depart) {
    const q = quote(room, arrive, depart);
    if (q.closedReason) errors.roomId = room.name + ' is unavailable: ' + q.closedReason.toLowerCase() + '.';
    else if (room.sleeps < guests) errors.guests = room.name + ' sleeps ' + room.sleeps + '.';
    else {
      clean.arrive = iso(arrive);
      clean.depart = iso(depart);
      clean.guests = guests;
      clean.nights = q.nights;
      clean.roomName = room.name;
      clean.roomTotal = q.roomTotal;
      clean.levy = q.levy;
      clean.vat = q.vat;
      clean.total = q.total;
    }
  }

  const notes = String(body.notes || '').trim();
  if (notes.length > 1000) errors.notes = 'Keep it under 1000 characters.';
  else clean.notes = notes;

  if (body.consent !== true) errors.consent = 'We need permission to contact you.';
  return { errors: errors, clean: clean };
}

async function validateReservation(body) {
  const errors = {}; const clean = {};
  contact(body, errors, clean);

  const date = parseDate(body.date);
  if (!date) errors.date = 'Choose a date.';
  else if (date < today()) errors.date = 'That date has passed.';
  else if (restaurantClosed(date)) errors.date = restaurantClosed(date);

  const sitting = String(body.sitting || '').trim();
  if (!SITTINGS[sitting]) errors.sitting = 'Choose a sitting.';

  const time = String(body.time || '').trim();
  if (SITTINGS[sitting] && SITTINGS[sitting].indexOf(time) === -1) errors.time = 'Choose a time within that sitting.';

  const party = Number(body.party);
  if (!(party >= 1 && party <= 8)) errors.party = 'For nine or more, please call us.';

  if (date && time && party && !errors.time) {
    const taken = await seatsTaken(iso(date), time);
    const left = SEATS_PER_SLOT - taken;
    if (left < party) {
      errors.time = left <= 0
        ? 'That sitting is full. Try another time.'
        : 'Only ' + left + ' seat' + (left === 1 ? '' : 's') + ' left at that sitting.';
    } else {
      clean.date = iso(date);
      clean.time = time;
      clean.sitting = sitting;
      clean.party = party;
      clean.menuPrice = TASTING * party;
      clean.pairingPrice = body.pairing === true ? PAIRING * party : 0;
      clean.pairing = body.pairing === true;
      const sub = clean.menuPrice + clean.pairingPrice;
      clean.service = Math.round(sub * SERVICE);
      clean.vat = Math.round((sub + clean.service) * RESTAURANT_VAT);
      clean.total = sub + clean.service + clean.vat;
    }
  }

  clean.occasion = String(body.occasion || '').slice(0, 60);
  const notes = String(body.notes || '').trim();
  if (notes.length > 1000) errors.notes = 'Keep it under 1000 characters.';
  else clean.notes = notes;

  return { errors: errors, clean: clean };
}

/* private dining and other one-off enquiries */
async function validateEnquiry(body) {
  const errors = {}; const clean = {};
  contact(body, errors, clean);

  const date = parseDate(body.date);
  if (!date) errors.date = 'Choose a date.';
  else if (date < today()) errors.date = 'That date has passed.';
  else clean.date = iso(date);

  const party = Number(body.party);
  if (!(party >= 1 && party <= 40)) errors.party = 'How many guests?';
  else clean.party = party;

  clean.kindOf = String(body.kindOf || 'private dining').slice(0, 60);

  const notes = String(body.notes || '').trim();
  if (notes.length > 1000) errors.notes = 'Keep it under 1000 characters.';
  else clean.notes = notes;

  return { errors: errors, clean: clean };
}

const KINDS = {
  trials: { validate: validateTrial, label: 'trial request' },
  reservations: { validate: validateReservation, label: 'reservation' },
  bookings: { validate: validateBooking, label: 'booking' },
  enquiries: { validate: validateEnquiry, label: 'enquiry' }
};

/* -------------------------------------------------------- rate limit */

const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(function (t) { return now - t < WINDOW_MS; });
  if (recent.length >= MAX_PER_WINDOW) { hits.set(ip, recent); return true; }
  recent.push(now); hits.set(ip, recent); return false;
}

setInterval(function () {
  const now = Date.now();
  for (const [ip, times] of hits) {
    const keep = times.filter(function (t) { return now - t < WINDOW_MS; });
    if (keep.length) hits.set(ip, keep); else hits.delete(ip);
  }
}, WINDOW_MS).unref();

/* ----------------------------------------------------------- helpers */

function json(res, status, body, extra) {
  const payload = JSON.stringify(body);
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store'
  }, extra || {}));
  res.end(payload);
}

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function readJson(req, limit) {
  return new Promise(function (resolve, reject) {
    let size = 0; const chunks = [];
    req.on('data', function (c) {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('payload too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', function () {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(Object.assign(new Error('invalid json'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function authorised(req) {
  const h = req.headers['x-admin-token'] || '';
  if (h.length !== ADMIN_TOKEN.length) return false;
  return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(ADMIN_TOKEN));
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function reference(prefix) {
  let out = '';
  const bytes = crypto.randomBytes(5);
  for (let i = 0; i < 5; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return prefix + '-' + out;
}

/* ------------------------------------------------------------ static */

const DENY = new Set(['server', 'data', 'node_modules', 'package.json', 'package-lock.json']);

function denied(rel) {
  const parts = String(rel).split(/[\\/]+/).filter(Boolean);
  if (!parts.length) return false;
  const first = parts[0].toLowerCase();
  if (first.charAt(0) === '.') return true;
  return DENY.has(first);
}

async function serveFile(res, base, rel) {
  if (denied(rel)) return json(res, 404, { error: 'not found' });

  const target = path.join(base, path.normalize(rel));
  if (!target.startsWith(base + path.sep) && target !== base) {
    return json(res, 403, { error: 'forbidden' });
  }

  let stat;
  try { stat = await fsp.stat(target); }
  catch {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<h1>404</h1><p>Not found. <a href="/">Portfolio</a></p>');
  }

  if (stat.isDirectory()) {
    return serveFile(res, base, path.join(rel, 'index.html'));
  }

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache, must-revalidate'
  });
  fs.createReadStream(target).pipe(res);
}

/* ------------------------------------------------------------ routes */

async function handleCreate(req, res, kind) {
  const def = KINDS[kind];
  const ip = clientIp(req);

  if (rateLimited(ip)) {
    return json(res, 429, { error: 'Too many requests. Try again later.' }, { 'Retry-After': '600' });
  }

  let body;
  try { body = await readJson(req, 16 * 1024); }
  catch (err) { return json(res, err.status || 400, { error: err.message }); }

  if (String(body.website || '').trim()) {
    return json(res, 201, { id: crypto.randomUUID(), reference: reference('XX'), createdAt: new Date().toISOString() });
  }

  const result = await def.validate(body);
  if (Object.keys(result.errors).length) {
    return json(res, 422, { error: 'validation failed', errors: result.errors });
  }

  const clean = result.clean;
  const record = Object.assign(clean, {
    id: crypto.randomUUID(),
    reference: reference(kind === 'bookings' ? 'MA' : kind === 'reservations' ? 'SZ' : 'FA'),
    status: 'new',
    kind: kind,
    createdAt: new Date().toISOString(),
    ip: ip,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200)
  });

  const rows = await readAll(kind);
  rows.unshift(record);
  await writeAll(kind, rows);

  console.log('[' + kind + '] ' + record.reference + ' ' + record.name);
  json(res, 201, {
    id: record.id,
    reference: record.reference,
    total: record.total,
    createdAt: record.createdAt
  });
}

async function handleList(req, res, kind) {
  if (!authorised(req)) return json(res, 401, { error: 'unauthorised' });
  const rows = await readAll(kind);
  json(res, 200, { kind: kind, items: rows, total: rows.length });
}

async function handlePatch(req, res, kind, id) {
  if (!authorised(req)) return json(res, 401, { error: 'unauthorised' });

  let body;
  try { body = await readJson(req, 4096); }
  catch (err) { return json(res, err.status || 400, { error: err.message }); }

  const rows = await readAll(kind);
  const row = rows.find(function (r) { return r.id === id; });
  if (!row) return json(res, 404, { error: 'not found' });

  if (body.status !== 'new' && body.status !== 'handled' && body.status !== 'cancelled') {
    return json(res, 422, { error: 'validation failed', errors: { status: 'Status must be "new", "handled" or "cancelled".' } });
  }

  row.status = body.status;
  row.updatedAt = new Date().toISOString();
  await writeAll(kind, rows);
  json(res, 200, { ok: true, item: row });
}

function fail(res) {
  return function (err) {
    console.error('[error]', err);
    if (!res.headersSent) json(res, 500, { error: 'server error' });
    else res.end();
  };
}

const server = http.createServer(function (req, res) {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = url.pathname;

  if (p === '/api/health') {
    return json(res, 200, { ok: true, uptime: Math.round(process.uptime()) });
  }

  /* ---- hotel availability ---- */
  if (p === '/api/hotel/availability') {
    const arrive = parseDate(url.searchParams.get('arrive'));
    const depart = parseDate(url.searchParams.get('depart'));
    const guests = Math.min(8, Math.max(1, Number(url.searchParams.get('guests')) || 2));

    if (!arrive || !depart || nightsBetween(arrive, depart) < 1) {
      return json(res, 422, { error: 'validation failed', errors: { arrive: 'Choose valid dates.' } });
    }
    if (nightsBetween(arrive, depart) > 21) {
      return json(res, 422, { error: 'validation failed', errors: { depart: 'Please call us for stays over three weeks.' } });
    }

    return json(res, 200, {
      arrive: iso(arrive),
      depart: iso(depart),
      nights: nightsBetween(arrive, depart),
      guests: guests,
      vatRate: VAT,
      levyPerNight: LEVY_PER_NIGHT,
      rooms: availability(arrive, depart, guests)
    });
  }

  /* ---- restaurant slots ---- */
  if (p === '/api/restaurant/slots') {
    const date = parseDate(url.searchParams.get('date'));
    if (!date) return json(res, 422, { error: 'validation failed', errors: { date: 'Choose a date.' } });
    return slotsFor(date).then(function (data) { json(res, 200, data); }).catch(fail(res));
  }

  /* /api/bookings and /api/hotel/bookings are the same endpoint — the
     namespaced form is what the front ends use, the short form stays for
     the admin panel and for curl. */
  const apiMatch = p.match(/^\/api\/(?:hotel\/|restaurant\/)?(trials|reservations|bookings|enquiries)$/);
  if (apiMatch) {
    const kind = apiMatch[1];
    if (req.method === 'POST') return handleCreate(req, res, kind).catch(fail(res));
    if (req.method === 'GET') return handleList(req, res, kind).catch(fail(res));
    return json(res, 405, { error: 'method not allowed' });
  }

  const patchMatch = p.match(/^\/api\/(?:hotel\/|restaurant\/)?(trials|reservations|bookings|enquiries)\/([\w-]+)$/);
  if (patchMatch) {
    if (req.method === 'PATCH') return handlePatch(req, res, patchMatch[1], patchMatch[2]).catch(fail(res));
    return json(res, 405, { error: 'method not allowed' });
  }

  if (p.startsWith('/api/')) return json(res, 404, { error: 'no such endpoint' });

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return json(res, 405, { error: 'method not allowed' });
  }

  const first = p.split('/')[1];
  if (SITES[first]) {
    const rel = p.slice(first.length + 1) || '/';
    return serveFile(res, SITES[first], rel === '/' || rel === '' ? '/index.html' : rel).catch(fail(res));
  }

  if (p === '/' || p === '') {
    return serveFile(res, ROOT, '/index.html').catch(fail(res));
  }

  if (p === '/index.html' || p === '/admin.html' || p === '/favicon.ico') {
    return serveFile(res, ROOT, p).catch(fail(res));
  }

  /* A missing page should look like a missing page, not a JSON error. */
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  return res.end(
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>404 — not here</title><style>' +
    'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f2ec;color:#1b1917;' +
    'font-family:Georgia,serif;text-align:center;padding:24px}' +
    'h1{font-size:clamp(40px,9vw,88px);font-weight:400;margin:0 0 10px;letter-spacing:-.02em}' +
    'p{font-family:system-ui,sans-serif;font-size:14px;color:#4a453e;margin:0 0 26px}' +
    'a{font-family:system-ui,sans-serif;font-size:11px;letter-spacing:.18em;text-transform:uppercase;' +
    'color:#1b1917;border:1px solid #1b1917;padding:13px 22px;text-decoration:none;display:inline-block}' +
    'a:hover{background:#1b1917;color:#f5f2ec}' +
    '</style></head><body><div><h1>404</h1>' +
    '<p>There is nothing at that address.</p>' +
    '<a href="/">Back to the portfolio</a></div></body></html>'
  );
});

server.listen(PORT, HOST, function () {
  console.log('');
  console.log('  Web portfolio');
  console.log('  hub         http://localhost:' + PORT + '/');
  console.log('  gym         http://localhost:' + PORT + '/gym/');
  console.log('  restaurant  http://localhost:' + PORT + '/restaurant/');
  console.log('  hotel       http://localhost:' + PORT + '/hotel/');
  console.log('  admin       http://localhost:' + PORT + '/admin.html');
  console.log('');
  if (!process.env.ADMIN_TOKEN) {
    console.log('  ADMIN_TOKEN not set — generated for this run:');
    console.log('  ' + ADMIN_TOKEN);
    console.log('');
  }
  console.log('  data        ' + DATA_DIR);
  console.log('');
});
