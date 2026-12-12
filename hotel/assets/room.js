/* ============================================================
   Maison Adé — room detail page
   One template, four rooms. Reads ?room=<id> and fills the page.
   Loaded before app.js so the gallery buttons exist in time for
   the shared lightbox to bind to them.
   ============================================================ */
(function () {
  'use strict';

  var ngn = function (n) {
    return '₦' + n.toLocaleString('en-NG');
  };

  /* Prices mirror server/server.js exactly: base rate, festive x1.35
     (19 Dec – 6 Jan), Valentine x1.2 (12 – 16 Feb), VAT 7.5%, levy 2500. */
  var ROOMS = {
    garden: {
      name: 'Garden Room',
      size: 38,
      sleeps: 2,
      view: 'Garden',
      rate: 145000,
      lede: 'The room we would take ourselves. Doors onto the lawn, and a bath you can hear the garden from.',
      prose: [
        'Ground floor, on the quiet side of the house, with a pair of doors that open flat against the wall and a step down onto grass. There is no corridor outside it, which is the whole point — you leave the room and you are outside.',
        'The bed faces the garden rather than the door, the bath sits under the window, and the only thing on the wall is a landscape we found in the house when we bought it. In the morning the light comes through the leaves before it reaches the room, which is why the curtains are linen and not blackout.'
      ],
      specs: [
        ['Size', '38 m² / 409 sq ft'],
        ['Sleeps', 'Two'],
        ['Bed', 'King, 180 × 200 cm'],
        ['Aspect', 'Garden, ground floor'],
        ['Outside', 'Private step and two chairs'],
        ['Bathroom', 'Bath under the window, separate shower'],
        ['Access', 'No stairs — step-free from the courtyard']
      ],
      amen: [
        'Linen bedding, changed on request',
        'Bath sheets and a cotton robe each',
        'Aesop in the bath',
        'Filter coffee and a kettle',
        'Minibar with Lagos-brewed beer',
        'Ceiling fan and air conditioning',
        'Writing desk, 120 cm',
        'Safe, laptop-sized',
        'Wifi, 200 Mbps, no password',
        'Blackout lining behind the linen'
      ],
      images: [
        ['garden-1.jpg', 'The Garden Room sitting area, doors open onto greenery'],
        ['garden-5.jpg', 'The Garden Room bed with linen curtains and a framed landscape'],
        ['garden-2.jpg', 'The bath, set under the window in pale marble'],
        ['garden-6.jpg', 'The bathroom, with a deep tub and a window onto the garden'],
        ['garden-4.jpg', 'The room from the doorway, bed made up in white linen'],
        ['courtyard.jpg', 'The courtyard pool, two minutes from the door']
      ]
    },

    terrace: {
      name: 'Terrace Suite',
      size: 62,
      sleeps: 2,
      view: 'Garden',
      rate: 220000,
      lede: 'A planted terrace that is genuinely yours, and the best light in the house at four in the afternoon.',
      prose: [
        'First floor, at the corner where the building turns. The terrace runs the length of the suite — fourteen square metres of it, planted with frangipani and something we have never identified — and it is reached from both the bedroom and the bathroom, which sounds excessive and is.',
        'Inside, the sitting room and the bed share one long space divided by a low wall, so the room reads as bigger than it is. The bath is freestanding and sits in the window. In the evening the terrace holds the heat long after the garden has gone cool, and most guests end up eating out there rather than downstairs.'
      ],
      specs: [
        ['Size', '62 m² / 667 sq ft'],
        ['Sleeps', 'Two, plus a daybed for a third'],
        ['Bed', 'King, 180 × 200 cm'],
        ['Aspect', 'Garden and pool, first floor'],
        ['Outside', 'Private planted terrace, 14 m²'],
        ['Bathroom', 'Freestanding bath, rain shower, double vanity'],
        ['Access', 'One flight of stairs']
      ],
      amen: [
        'Linen bedding, changed on request',
        'Bath sheets and a cotton robe each',
        'Aesop in the bath',
        'Nespresso and a kettle',
        'Minibar with Lagos-brewed beer',
        'Air conditioning in both rooms',
        'Terrace furniture and an outdoor light',
        'Safe, laptop-sized',
        'Wifi, 200 Mbps, no password',
        'Turndown with the terrace doors left open'
      ],
      images: [
        ['terrace.jpg', 'The Terrace Suite bed, linen bedding and reading lamps'],
        ['terrace-4.jpg', 'The sitting room, a low sofa around a stone table'],
        ['terrace-2.jpg', 'The double vanity, backlit mirrors over stone'],
        ['terrace-5.jpg', 'The suite at dusk, the window holding the last light'],
        ['terrace-1.jpg', 'The bedroom from the sitting room, television recessed in the wall'],
        ['palms.jpg', 'The courtyard pool below the terrace, at midday']
      ]
    },

    loft: {
      name: 'Courtyard Loft',
      size: 78,
      sleeps: 3,
      view: 'Courtyard',
      rate: 265000,
      lede: 'Two levels under the old water tank, with a library at the bottom and a bed at the top.',
      prose: [
        'The loft was the house’s water tank and then its storage, and for thirty years nothing. We kept the volume and put a mezzanine in it: the bed sits up top under the original steel, and below there is a library, a long table, and a window that takes the afternoon sun across the floor.',
        'It is the only room with a proper desk and a door that closes, which is why it gets taken by people who are meant to be working. The stairs are steep and there is no lift, so it is not the room for everyone — but it is the one guests ask for again.'
      ],
      specs: [
        ['Size', '78 m² / 840 sq ft'],
        ['Sleeps', 'Three'],
        ['Bed', 'King below, single on the mezzanine'],
        ['Aspect', 'Courtyard, first floor and mezzanine'],
        ['Outside', 'Shared courtyard, four steps away'],
        ['Bathroom', 'Bath, double vanity, separate shower'],
        ['Access', 'Steep stairs — no lift']
      ],
      amen: [
        'Linen bedding, changed on request',
        'Bath sheets and a cotton robe each',
        'Aesop in the bath',
        'Filter coffee, kettle and a grinder',
        'Minibar with Lagos-brewed beer',
        'Air conditioning, plus a ceiling fan',
        'Library of about four hundred books',
        'Desk, 180 cm, with a door that closes',
        'Safe, laptop-sized',
        'Wifi, 200 Mbps, no password'
      ],
      images: [
        ['loft-1.jpg', 'The library below the mezzanine, dark shelving and a low fire'],
        ['loft-3.jpg', 'The mezzanine bed under the original steel roof'],
        ['loft-2.jpg', 'The bathroom, stone and dark timber, a round mirror'],
        ['loft-4.jpg', 'The sitting corner, a lamp and two deep chairs'],
        ['loft-5.jpg', 'The bath, cut into stone, with a timber ceiling'],
        ['loft.jpg', 'The loft sitting room from the stairs, curtains drawn']
      ]
    },

    suite: {
      name: 'The Lagoon Suite',
      size: 120,
      sleeps: 4,
      view: 'Lagoon',
      rate: 380000,
      lede: 'The east end of the first floor, with a dining table for six and the only bath that looks at the water.',
      prose: [
        'Two bedrooms, a sitting room and a dining table that seats six, all of it taking the east end of the first floor. The windows run along two walls, so in the afternoon the suite is brighter than anywhere else in the house, and from the bath you can see the lagoon through the palms.',
        'It was the family’s own apartment when this was a compound, and it still feels like one — a corridor you can walk down, doors you can close, a kitchenette nobody uses because dinner is downstairs. It is the room for a family, or for two couples who would rather not share a wall.'
      ],
      specs: [
        ['Size', '120 m² / 1,292 sq ft'],
        ['Sleeps', 'Four'],
        ['Bed', 'Two kings, in separate bedrooms'],
        ['Aspect', 'Lagoon, east end of the first floor'],
        ['Outside', 'Shared terrace, 22 m²'],
        ['Bathroom', 'Two — one with a lagoon view'],
        ['Living', 'Separate sitting room and dining for six'],
        ['Access', 'One flight of stairs']
      ],
      amen: [
        'Linen bedding, changed daily',
        'Bath sheets and a cotton robe each',
        'Aesop in both baths',
        'Nespresso, kettle and a stocked fridge',
        'Minibar with Lagos-brewed beer',
        'Air conditioning throughout',
        'Dining table for six',
        'Kitchenette with a sink and a hob',
        'Butler on request, at cost',
        'Wifi, 200 Mbps, no password'
      ],
      images: [
        ['suite-1.jpg', 'The Lagoon Suite main bedroom, bed facing the lagoon windows'],
        ['suite-5.jpg', 'The sitting room, low chairs around a table'],
        ['suite-2.jpg', 'The second bath, stone surround and twin basins'],
        ['suite-6.jpg', 'The sitting room at night, television and a low fire'],
        ['suite-4.jpg', 'The second bedroom, striped headboard and parquet'],
        ['suite-3.jpg', 'The lagoon seen from the suite’s east window']
      ]
    }
  };

  var ORDER = ['garden', 'terrace', 'loft', 'suite'];
  var id = (new URLSearchParams(location.search).get('room') || '').toLowerCase();
  if (ORDER.indexOf(id) === -1) id = 'garden';
  var r = ROOMS[id];

  function setAll(name, value, attr) {
    document.querySelectorAll('[data-f="' + name + '"]').forEach(function (el) {
      if (attr) el.setAttribute(attr, value);
      else el.textContent = value;
    });
  }

  /* ---- head ---- */
  document.title = r.name + ' — Maison Adé';
  var md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute('content', r.name + ' at Maison Adé, Victoria Island: ' + r.size +
    ' m², sleeps ' + r.sleeps + ', ' + r.view.toLowerCase() + ' aspect, from ' + ngn(r.rate) + ' a night.');

  /* ---- hero ---- */
  var hero = document.querySelector('[data-f="hero"]');
  if (hero) {
    hero.src = 'assets/img/' + r.images[0][0];
    hero.alt = r.images[0][1];
  }

  setAll('name', r.name);
  setAll('crumb', r.name);
  setAll('rate', ngn(r.rate));

  var subHtml = '<span>' + r.size + ' m²</span><i>·</i><span>Sleeps ' + r.sleeps +
    '</span><i>·</i><span>' + r.view + '</span>';
  document.querySelectorAll('[data-f="sub"]').forEach(function (el) { el.innerHTML = subHtml; });
  setAll('subplain', r.size + ' m² · Sleeps ' + r.sleeps + ' · ' + r.view);

  document.querySelectorAll('[data-f="booklink"]').forEach(function (a) {
    a.href = 'book.html?room=' + id;
  });

  setAll('lede', r.lede);

  var prose = document.querySelector('[data-f="prose"]');
  if (prose) {
    prose.innerHTML = r.prose.map(function (p, i) {
      return '<p' + (i === 0 ? ' class="drop"' : '') + '>' + p + '</p>';
    }).join('');
  }

  /* ---- gallery ---- */
  var gal = document.getElementById('gal');
  if (gal) {
    gal.innerHTML = r.images.map(function (im, i) {
      return '<button type="button" class="g' + (i + 1) + '" data-src="assets/img/' + im[0] + '" ' +
        'aria-label="Open photograph ' + (i + 1) + ' of ' + r.images.length + '">' +
        '<img src="assets/img/' + im[0] + '" alt="' + im[1] + '"' + (i > 0 ? ' loading="lazy"' : '') + '></button>';
    }).join('');
  }

  var cap = document.querySelector('[data-f="caption"]');
  if (cap) {
    cap.textContent = r.images.length + ' photographs — ' + r.name.toLowerCase() +
      ', the bath, and the house around it';
  }

  /* ---- specs ---- */
  var specs = document.querySelector('[data-f="specs"]');
  if (specs) {
    specs.innerHTML = r.specs.map(function (row) {
      return '<div class="spec-row"><dt>' + row[0] + '</dt><dd>' + row[1] + '</dd></div>';
    }).join('');
  }

  /* ---- amenities ---- */
  var amen = document.querySelector('[data-f="amen"]');
  if (amen) {
    amen.innerHTML = r.amen.map(function (a) { return '<li>' + a + '</li>'; }).join('');
  }

  /* ---- rates by season (mirrors the server) ---- */
  var rates = document.querySelector('[data-f="rates"]');
  if (rates) {
    var seasons = [
      ['Standard', '7 January – 18 December', '2 nights if Fri or Sat', r.rate],
      ['Festive', '19 December – 6 January', '2 nights if Fri or Sat', Math.round(r.rate * 1.35)],
      ['Valentine', '12 – 16 February', '2 nights', Math.round(r.rate * 1.2)]
    ];
    rates.innerHTML = seasons.map(function (s) {
      return '<tr><td class="season">' + s[0] + '</td><td>' + s[1] + '</td><td>' + s[2] +
        '</td><td class="num">' + ngn(s[3]) + '</td></tr>';
    }).join('');
  }

  /* ---- the other three ---- */
  var other = document.querySelector('[data-f="other"]');
  if (other) {
    other.innerHTML = ORDER.filter(function (k) { return k !== id; }).map(function (k) {
      var o = ROOMS[k];
      return '<a class="ocard" href="room.html?room=' + k + '">' +
        '<div class="shot"><img src="assets/img/' + o.images[1][0] + '" alt="' + o.images[1][1] + '" loading="lazy"></div>' +
        '<h3 class="h4">' + o.name + '</h3>' +
        '<p class="meta">' + o.size + ' m² · Sleeps ' + o.sleeps + ' · from ' + ngn(o.rate) + '</p>' +
      '</a>';
    }).join('');
  }

  /* ---- nav, reveal, reserve bar ---- */
  var nav = document.getElementById('nav');
  var rb = document.getElementById('reserveBar');
  var heroEl = document.querySelector('.roomhero');

  function onScroll() {
    var y = window.scrollY;
    if (nav) nav.classList.toggle('solid', y > 60);
    if (rb) rb.classList.toggle('on', y > (heroEl ? heroEl.offsetHeight : 600));
  }

  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var items = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && items.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });

    /* fallback: reveal anything already on screen if the observer mis-fires */
    setTimeout(function () {
      items.forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('in');
      });
    }, 1200);
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---- sub-bar scroll spy ---- */
  var links = document.querySelectorAll('.sb-links a');
  if (links.length && 'IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) {
          a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id);
        });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    ['gallery', 'detail', 'rates'].forEach(function (s) {
      var el = document.getElementById(s);
      if (el) spy.observe(el);
    });
  }
})();
