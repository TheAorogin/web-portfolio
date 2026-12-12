'use strict';

/**
 * Web portfolio server — one process, three sites, three APIs.
 *
 *   node server/server.js
 *
 *   /            portfolio hub
 *   /gym/        Forge Athletic
 *   /bistro/     ODA
 *   /hotel/      The Arbour
 *
 *   POST /api/trials        gym trial request      (public)
 *   POST /api/reservations  restaurant booking     (public)
 *   POST /api/enquiries     hotel enquiry          (public)
 *   GET  /api/<kind>        list                   (admin token)
 *   PATCH /api/<kind>/:id   mark handled           (admin token)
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
const MAX_PER_WINDOW = 6;

/* site folders served from disk */
const SITES = {
  gym: path.join(ROOT, 'gym'),
  bistro: path.join(ROOT, 'bistro'),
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

/* --------------------------------------------------------- validation */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function base(body, errors, clean) {
  const name = String(body.name || '').trim();
  if (name.length < 2 || name.length > 90) errors.name = 'Enter your full name.';
  else clean.name = name;

  const email = String(body.email || '').trim();
  if (!EMAIL_RE.test(email) || email.length > 160) errors.email = 'That email doesn\'t look right.';
  else clean.email = email;

  const phone = String(body.phone || '').trim();
  if (phone.replace(/\D/g, '').length < 7) errors.phone = 'Add a number we can reach you on.';
  else clean.phone = phone;
}

function isoDate(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
}

/* gym */
const PROGRAMS = ['Strength Foundations', 'Conditioning', 'Olympic Lifting', 'One-to-one', 'Not sure yet'];

function validateTrial(body) {
  const errors = {}; const clean = {};
  base(body, errors, clean);

  const program = String(body.program || '').trim();
  if (!PROGRAMS.includes(program)) errors.program = 'Pick a programme.';
  else clean.program = program;

  clean.when = String(body.when || '').slice(0, 80);
  const message = String(body.message || '').trim();
  if (message.length > 1000) errors.message = 'Keep it under 1000 characters.';
  else clean.message = message;

  if (body.consent !== true) errors.consent = 'We need permission to contact you.';
  return { errors, clean };
}

/* restaurant */
const SITTINGS = {
  'Lunch': ['12:00', '12:30', '13:00', '13:30', '14:00'],
  'Dinner': ['18:30', '19:00', '19:30', '20:00', '20:30', '21:00'],
  'Sunday lunch': ['12:30', '13:00', '13:30', '14:00', '14:30']
};

function validateReservation(body) {
  const errors = {}; const clean = {};
  base(body, errors, clean);

  const date = String(body.date || '');
  if (!isoDate(date)) {
    errors.date = 'Pick a date.';
  } else {
    const d = new Date(date + 'T12:00:00');
    const now = new Date(); now.setHours(0, 0, 0, 0);
    if (isNaN(d)) errors.date = 'That date is not valid.';
    else if (d < now) errors.date = 'That date has passed.';
    else if (d.getDay() === 1) errors.date = 'We are closed on Mondays.';
    else clean.date = date;
  }

  const sitting = String(body.sitting || '').trim();
  if (!SITTINGS[sitting]) errors.sitting = 'Pick a sitting.';
  else clean.sitting = sitting;

  const time = String(body.time || '').trim();
  if (SITTINGS[sitting] && SITTINGS[sitting].indexOf(time) === -1) errors.time = 'Pick a time within that sitting.';
  else if (time) clean.time = time;

  const party = Number(body.party);
  if (!(party >= 1 && party <= 6)) errors.party = 'Parties of seven or more, please call.';
  else clean.party = party;

  clean.occasion = String(body.occasion || '').slice(0, 60);
  const notes = String(body.notes || '').trim();
  if (notes.length > 1000) errors.notes = 'Keep it under 1000 characters.';
  else clean.notes = notes;

  return { errors, clean };
}

/* hotel */
function validateEnquiry(body) {
  const errors = {}; const clean = {};
  base(body, errors, clean);

  clean.room = String(body.room || '').slice(0, 60);
  if (!clean.room) errors.room = 'Pick a room.';

  ['arrive', 'depart'].forEach(function (k) {
    if (!isoDate(body[k])) errors[k] = 'Pick a date.';
    else clean[k] = body[k];
  });

  if (clean.arrive && clean.depart) {
    const a = new Date(clean.arrive + 'T12:00:00');
    const b = new Date(clean.depart + 'T12:00:00');
    if (b <= a) errors.depart = 'Departure must be after arrival.';
    else clean.nights = Math.round((b - a) / 86400000);
  }

  clean.guests = Math.min(8, Math.max(1, Number(body.guests) || 2));
  clean.rooms = Math.min(4, Math.max(1, Number(body.rooms) || 1));
  clean.total = Math.max(0, Number(body.total) || 0);

  const notes = String(body.notes || '').trim();
  if (notes.length > 1000) errors.notes = 'Keep it under 1000 characters.';
  else clean.notes = notes;

  return { errors, clean };
}

const KINDS = {
  trials: { validate: validateTrial, label: 'trial request' },
  reservations: { validate: validateReservation, label: 'reservation' },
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

/* ------------------------------------------------------------ static */

/* Never serve these, whatever the request path looks like. */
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

  /* honeypot: pretend success, store nothing */
  if (String(body.website || '').trim()) {
    return json(res, 201, { id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  }

  const { errors, clean } = def.validate(body);
  if (Object.keys(errors).length) {
    return json(res, 422, { error: 'validation failed', errors: errors });
  }

  const record = Object.assign(clean, {
    id: crypto.randomUUID(),
    status: 'new',
    kind: kind,
    createdAt: new Date().toISOString(),
    ip: ip,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200)
  });

  const rows = await readAll(kind);
  rows.unshift(record);
  await writeAll(kind, rows);

  console.log('[' + kind + '] ' + record.name + ' · ' + (record.program || record.room || record.sitting || ''));
  json(res, 201, { id: record.id, createdAt: record.createdAt });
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

  if (body.status !== 'new' && body.status !== 'handled') {
    return json(res, 422, { error: 'validation failed', errors: { status: 'Status must be "new" or "handled".' } });
  }

  row.status = body.status;
  row.updatedAt = new Date().toISOString();
  await writeAll(kind, rows);
  json(res, 200, { ok: true, item: row });
}

/* -------------------------------------------------------------- boot */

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

  const apiMatch = p.match(/^\/api\/(trials|reservations|enquiries)$/);
  if (apiMatch) {
    const kind = apiMatch[1];
    if (req.method === 'POST') return handleCreate(req, res, kind).catch(fail(res));
    if (req.method === 'GET') return handleList(req, res, kind).catch(fail(res));
    return json(res, 405, { error: 'method not allowed' });
  }

  const patchMatch = p.match(/^\/api\/(trials|reservations|enquiries)\/([\w-]+)$/);
  if (patchMatch) {
    if (req.method === 'PATCH') return handlePatch(req, res, patchMatch[1], patchMatch[2]).catch(fail(res));
    return json(res, 405, { error: 'method not allowed' });
  }

  if (p.startsWith('/api/')) return json(res, 404, { error: 'no such endpoint' });

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return json(res, 405, { error: 'method not allowed' });
  }

  /* /gym/... /bistro/... /hotel/... */
  const first = p.split('/')[1];
  if (SITES[first]) {
    const rel = p.slice(first.length + 1) || '/';
    return serveFile(res, SITES[first], rel === '/' || rel === '' ? '/index.html' : rel).catch(fail(res));
  }

  if (p === '/' || p === '') {
    return serveFile(res, ROOT, '/index.html').catch(fail(res));
  }

  /* The hub and the admin panel are self-contained. Nothing else at the
     root is public — /data holds guest records, /server holds this file. */
  if (p === '/index.html' || p === '/admin.html' || p === '/favicon.ico') {
    return serveFile(res, ROOT, p).catch(fail(res));
  }

  return json(res, 404, { error: 'not found' });
});

server.listen(PORT, HOST, function () {
  console.log('');
  console.log('  Web portfolio');
  console.log('  hub      http://localhost:' + PORT + '/');
  console.log('  gym      http://localhost:' + PORT + '/gym/');
  console.log('  bistro   http://localhost:' + PORT + '/bistro/');
  console.log('  hotel    http://localhost:' + PORT + '/hotel/');
  console.log('  admin    http://localhost:' + PORT + '/admin.html');
  console.log('');
  if (!process.env.ADMIN_TOKEN) {
    console.log('  ADMIN_TOKEN not set — generated for this run:');
    console.log('  ' + ADMIN_TOKEN);
    console.log('');
  }
  console.log('  data     ' + DATA_DIR);
  console.log('');
});
