/* ============================================================
   Maison Adé — front end
   Shared by index, rooms, book, gallery and house.
   ============================================================ */
(function () {
  'use strict';

  var DAY = 86400000;
  var money = new Intl.NumberFormat('en-NG', {
    style: 'currency', currency: 'NGN', maximumFractionDigits: 0
  });

  function ngn(n) { return money.format(n).replace('NGN', '₦').replace(/\s/g, ''); }

  function iso(d) {
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function parse(s) {
    if (!s) return null;
    var p = s.split('-');
    if (p.length !== 3) return null;
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12, 0, 0);
  }

  function addDays(d, n) { return new Date(d.getTime() + n * DAY); }

  function today() {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    return d;
  }

  function nights(a, b) { return Math.round((b - a) / DAY); }

  /* ---------------- nav ---------------- */

  var toggle = document.querySelector('.nav-toggle');
  var links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---------------- query params ---------------- */

  var qs = new URLSearchParams(location.search);

  function seedDates(arriveEl, departEl) {
    if (!arriveEl || !departEl) return;
    var a = parse(qs.get('arrive')) || addDays(today(), 1);
    var d = parse(qs.get('depart')) || addDays(a, 2);
    if (d <= a) d = addDays(a, 2);
    arriveEl.value = iso(a);
    departEl.value = iso(d);
    arriveEl.min = iso(today());
    departEl.min = iso(addDays(a, 1));
  }

  /* ---------------- availability widget (index + rooms) ---------------- */

  var availForm = document.getElementById('availForm');
  if (availForm) {
    var aEl = document.getElementById('arrive');
    var dEl = document.getElementById('depart');
    seedDates(aEl, dEl);

    if (qs.get('guests')) document.getElementById('guests').value = qs.get('guests');
    if (qs.get('rooms')) document.getElementById('rooms').value = qs.get('rooms');

    aEl.addEventListener('change', function () {
      var a = parse(aEl.value);
      if (!a) return;
      dEl.min = iso(addDays(a, 1));
      if (!dEl.value || parse(dEl.value) <= a) dEl.value = iso(addDays(a, 2));
    });

    availForm.addEventListener('submit', function (e) {
      var a = parse(aEl.value);
      var d = parse(dEl.value);
      if (!a || !d || d <= a) { e.preventDefault(); aEl.focus(); return; }
      if (availForm.getAttribute('action') === 'rooms.html') {
        e.preventDefault();
        var u = 'rooms.html?arrive=' + aEl.value + '&depart=' + dEl.value +
          '&guests=' + document.getElementById('guests').value +
          '&rooms=' + document.getElementById('rooms').value;
        location.href = u;
      }
    });
  }

  /* ---------------- rooms page ---------------- */

  var grid = document.getElementById('grid');
  if (grid) {
    var all = [];
    var filter = 'all';
    var sortBy = 'low';
    var resultLine = document.getElementById('resultLine');
    var emptyEl = document.getElementById('empty');

    var arrive = parse(qs.get('arrive')) || addDays(today(), 1);
    var depart = parse(qs.get('depart')) || addDays(arrive, 2);
    var guests = Number(qs.get('guests')) || 2;
    var roomCount = Number(qs.get('rooms')) || 1;

    var ctx = document.getElementById('arrive');
    if (ctx) {
      ctx.value = iso(arrive);
      document.getElementById('depart').value = iso(depart);
      document.getElementById('guests').value = String(guests);
      document.getElementById('rooms').value = String(roomCount);
    }

    function card(r) {
      var flag = r.peakNights ? '<span class="flag">Peak · ' + r.peakNights + ' night' + (r.peakNights > 1 ? 's' : '') + '</span>' : '';
      var disabled = r.available ? '' : ' disabled';
      var priceNote = r.available ? ngn(r.rate) + ' <span>per night</span>' : '<span style="font-family:var(--sans);font-size:11px;color:#9c3b2e">' + r.reason + '</span>';

      return '<article class="rcard" data-id="' + r.id + '">' +
        '<a class="shot" href="room.html?room=' + r.id + '">' + flag +
          '<img src="assets/img/' + r.image + '" alt="' + r.name + '" loading="lazy"></a>' +
        '<div class="body">' +
          '<h3 class="h3"><a href="room.html?room=' + r.id + '">' + r.name + '</a></h3>' +
          '<p class="desc">' + r.blurb + '</p>' +
          '<div class="meta"><span>' + r.size + ' m²</span><span>Sleeps ' + r.sleeps + '</span><span>' + r.view + '</span></div>' +
          '<div class="foot">' +
            '<div class="price">' + priceNote + '</div>' +
            '<div class="acts">' +
              '<a href="room.html?room=' + r.id + '">Details</a>' +
              '<button class="btn btn-sm' + (r.available ? ' btn-fill' : '') + '" type="button"' + disabled +
                ' data-book="' + r.id + '">' + (r.available ? 'Choose' : 'Unavailable') + '</button>' +
            '</div>' +
          '</div>' +
          (r.available ? '<p class="quiet" style="margin-top:14px">' + r.nights + ' nights · ' + ngn(r.total) + ' total</p>' : '') +
        '</div>' +
      '</article>';
    }

    function render() {
      var rows = all.slice();

      if (filter === 'all') { /* keep all */ }
      else if (filter === '2') rows = rows.filter(function (r) { return r.sleeps === 2; });
      else if (filter === '3') rows = rows.filter(function (r) { return r.sleeps >= 3; });
      else rows = rows.filter(function (r) { return r.view === filter; });

      rows.sort(function (a, b) {
        if (sortBy === 'high') return b.total - a.total;
        if (sortBy === 'size') return b.size - a.size;
        return a.total - b.total;
      });

      grid.innerHTML = rows.map(card).join('');
      emptyEl.hidden = rows.length > 0;

      var open = rows.filter(function (r) { return r.available; }).length;
      resultLine.textContent = rows.length + ' room type' + (rows.length === 1 ? '' : 's') +
        ' · ' + open + ' available for ' + nights(arrive, depart) + ' night' +
        (nights(arrive, depart) === 1 ? '' : 's') + ', ' + guests + ' guest' + (guests === 1 ? '' : 's');

      grid.querySelectorAll('[data-book]').forEach(function (b) {
        b.addEventListener('click', function () {
          location.href = 'book.html?arrive=' + iso(arrive) + '&depart=' + iso(depart) +
            '&guests=' + guests + '&rooms=' + roomCount + '&room=' + b.getAttribute('data-book');
        });
      });
    }

    fetch('/api/hotel/availability?arrive=' + iso(arrive) + '&depart=' + iso(depart) + '&guests=' + guests)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        all = data.rooms || [];
        render();
      })
      .catch(function () {
        resultLine.textContent = 'Could not load availability.';
      });

    document.getElementById('chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      document.querySelectorAll('#chips .chip').forEach(function (c) { c.classList.remove('on'); });
      b.classList.add('on');
      filter = b.getAttribute('data-filter');
      render();
    });

    document.getElementById('sort').addEventListener('change', function (e) {
      sortBy = e.target.value;
      render();
    });
  }

  /* ---------------- booking flow ---------------- */

  var stepsEl = document.getElementById('steps');
  if (stepsEl) {
    var state = {
      arrive: parse(qs.get('arrive')) || addDays(today(), 1),
      depart: parse(qs.get('depart')) || addDays(today(), 3),
      guests: Number(qs.get('guests')) || 2,
      rooms: Number(qs.get('rooms')) || 1,
      room: null,
      contact: null,
      view: parse(qs.get('arrive')) || addDays(today(), 1)
    };
    if (state.depart <= state.arrive) state.depart = addDays(state.arrive, 2);

    var panels = document.querySelectorAll('.panel');
    var stepEls = document.querySelectorAll('.step');
    var calGrid = document.getElementById('calGrid');
    var calTitle = document.getElementById('calTitle');
    var calPrev = document.getElementById('calPrev');
    var calNext = document.getElementById('calNext');
    var toRooms = document.getElementById('toRooms');
    var toDetails = document.getElementById('toDetails');
    var optionsEl = document.getElementById('options');
    var availLine = document.getElementById('availLine');
    var summaryBody = document.getElementById('summaryBody');

    /* restore a draft */
    try {
      var saved = JSON.parse(sessionStorage.getItem('ma_draft') || 'null');
      if (saved && saved.arrive) {
        state.arrive = parse(saved.arrive);
        state.depart = parse(saved.depart);
        state.guests = saved.guests;
        state.rooms = saved.rooms;
        state.room = saved.room;
        state.contact = saved.contact;
        state.view = parse(saved.arrive);
      }
    } catch (e) { /* ignore */ }

    document.getElementById('guests').value = String(state.guests);
    document.getElementById('roomsSel').value = String(state.rooms);

    function saveDraft() {
      try {
        sessionStorage.setItem('ma_draft', JSON.stringify({
          arrive: iso(state.arrive), depart: iso(state.depart),
          guests: state.guests, rooms: state.rooms, room: state.room, contact: state.contact
        }));
      } catch (e) { /* ignore */ }
    }

    function go(n) {
      panels.forEach(function (p) { p.classList.toggle('on', Number(p.getAttribute('data-panel')) === n); });
      stepEls.forEach(function (s) {
        var k = Number(s.getAttribute('data-step'));
        s.classList.toggle('on', k === n);
        s.classList.toggle('done', k < n);
      });
      var top = stepsEl.getBoundingClientRect().top + window.scrollY - 90;
      if (n > 1) window.scrollTo({ top: top, behavior: 'smooth' });
      if (n === 2) loadRooms();
      if (n === 4) renderReview();
    }

    /* ---- calendar ---- */

    function renderCal() {
      var y = state.view.getFullYear();
      var m = state.view.getMonth();
      var first = new Date(y, m, 1, 12);
      var start = new Date(first);
      var offset = (first.getDay() + 6) % 7; /* Monday first */
      start = addDays(first, -offset);

      calTitle.textContent = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

      var html = '';
      for (var i = 0; i < 42; i++) {
        var d = addDays(start, i);
        var cls = 'day';
        if (d.getMonth() !== m) cls += ' edge';

        var t = today();
        var disabled = d < t;

        if (!disabled && state.arrive && state.depart) {
          if (+d === +state.arrive) cls += ' start';
          else if (+d === +state.depart) cls += ' end';
          else if (d > state.arrive && d < state.depart) cls += ' in-range';
        } else if (!disabled && state.arrive && +d === +state.arrive) {
          cls += ' start';
        }

        html += '<button type="button" class="' + cls + '" data-date="' + iso(d) + '"' +
          (disabled ? ' disabled' : '') + '>' + d.getDate() + '</button>';
      }
      calGrid.innerHTML = html;

      var now = today();
      calPrev.disabled = (y === now.getFullYear() && m <= now.getMonth());
      calNext.disabled = (y - now.getFullYear()) * 12 + (m - now.getMonth()) >= 11;

      toRooms.disabled = !(state.arrive && state.depart && nights(state.arrive, state.depart) >= 1);
    }

    calGrid.addEventListener('click', function (e) {
      var b = e.target.closest('.day');
      if (!b || b.disabled) return;
      var d = parse(b.getAttribute('data-date'));

      if (!state.arrive || (state.arrive && state.depart) || d <= state.arrive) {
        state.arrive = d;
        state.depart = null;
      } else {
        state.depart = d;
      }
      saveDraft();
      renderCal();
      renderSummary();
    });

    calPrev.addEventListener('click', function () {
      state.view = new Date(state.view.getFullYear(), state.view.getMonth() - 1, 1, 12);
      renderCal();
    });
    calNext.addEventListener('click', function () {
      state.view = new Date(state.view.getFullYear(), state.view.getMonth() + 1, 1, 12);
      renderCal();
    });

    document.getElementById('guests').addEventListener('change', function (e) {
      state.guests = Number(e.target.value);
      saveDraft(); renderSummary();
    });
    document.getElementById('roomsSel').addEventListener('change', function (e) {
      state.rooms = Number(e.target.value);
      saveDraft(); renderSummary();
    });

    toRooms.addEventListener('click', function () { go(2); });

    /* ---- room options ---- */

    function loadRooms() {
      optionsEl.innerHTML = '<p class="label">Checking availability…</p>';
      availLine.textContent = ' ';

      fetch('/api/hotel/availability?arrive=' + iso(state.arrive) + '&depart=' + iso(state.depart) + '&guests=' + state.guests)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          var rows = data.rooms || [];
          if (data.errors) {
            availLine.textContent = 'Those dates do not work — please go back.';
            optionsEl.innerHTML = '';
            return;
          }

          var open = rows.filter(function (r) { return r.available; });
          availLine.textContent = open.length + ' of ' + rows.length + ' room types available · ' +
            data.nights + ' nights · ' + state.guests + ' guests';

          optionsEl.innerHTML = rows.map(function (r) {
            var selected = state.room && state.room.id === r.id ? ' on' : '';
            var cost = r.available
              ? ngn(r.total) + '<span>' + r.nights + ' nights</span>'
              : '<span style="font-family:var(--sans);font-size:10px;color:#9c3b2e;letter-spacing:0">' + r.reason + '</span>';

            return '<button type="button" class="option' + selected + '" data-room="' + r.id + '"' +
              (r.available ? '' : ' disabled') + '>' +
              '<img src="assets/img/' + r.image + '" alt="' + r.name + '" loading="lazy">' +
              '<span>' +
                '<h4 class="h4">' + r.name + '</h4>' +
                '<span class="sub">' + r.size + ' m² · sleeps ' + r.sleeps + ' · ' + r.view + '</span>' +
              '</span>' +
              '<span class="cost">' + cost + '</span>' +
            '</button>';
          }).join('');

          if (state.room) {
            var still = rows.filter(function (r) { return r.id === state.room.id && r.available; })[0];
            state.room = still || null;
          }
          toDetails.disabled = !state.room;
          renderSummary();
        })
        .catch(function () {
          optionsEl.innerHTML = '<p class="label">Could not reach the server.</p>';
        });
    }

    optionsEl.addEventListener('click', function (e) {
      var b = e.target.closest('.option');
      if (!b || b.disabled) return;
      optionsEl.querySelectorAll('.option').forEach(function (o) { o.classList.remove('on'); });
      b.classList.add('on');

      var id = b.getAttribute('data-room');
      fetch('/api/hotel/availability?arrive=' + iso(state.arrive) + '&depart=' + iso(state.depart) + '&guests=' + state.guests)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          state.room = (data.rooms || []).filter(function (r) { return r.id === id; })[0] || null;
          toDetails.disabled = !state.room;
          saveDraft();
          renderSummary();
        });
    });

    toDetails.addEventListener('click', function () { go(3); });

    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () { go(Number(b.getAttribute('data-back'))); });
    });

    /* ---- summary ---- */

    function renderSummary() {
      if (!state.arrive) {
        summaryBody.innerHTML = '<div class="empty-note">Pick your dates to see the rate.</div>';
        return;
      }

      var n = state.depart ? nights(state.arrive, state.depart) : 0;
      var html = '<div class="body">';
      html += '<div class="line"><span>Arrive</span><b>' + state.arrive.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + '</b></div>';
      if (state.depart) {
        html += '<div class="line"><span>Depart</span><b>' + state.depart.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + '</b></div>';
        html += '<div class="line"><span>Nights</span><b>' + n + '</b></div>';
      }
      html += '<div class="line"><span>Guests</span><b>' + state.guests + '</b></div>';
      html += '<div class="line"><span>Rooms</span><b>' + state.rooms + '</b></div>';

      if (state.room) {
        html += '<div class="line" style="margin-top:10px;padding-top:14px;border-top:1px solid var(--line-soft)"><span>' + state.room.name + '</span><b></b></div>';
        html += '<div class="line"><span>Room total</span><b>' + ngn(state.room.roomTotal) + '</b></div>';
        html += '<div class="line"><span>Levy</span><b>' + ngn(state.room.levy) + '</b></div>';
        html += '<div class="line"><span>VAT 7.5%</span><b>' + ngn(state.room.vat) + '</b></div>';
        html += '<div class="line total"><span>Total</span><b>' + ngn(state.room.total) + '</b></div>';
        html += '</div><div class="note">Breakfast included. Nothing is charged now.</div>';
      } else {
        html += '</div><div class="note">Choose a room to see the total.</div>';
      }

      summaryBody.innerHTML = html;
    }

    /* ---- details form ---- */

    var form = document.getElementById('detailsForm');
    var formAlert = document.getElementById('formAlert');

    function setBad(el, bad) {
      var f = el.closest('.field');
      if (f) f.classList.toggle('bad', bad);
      return !bad;
    }

    function checkField(el) {
      var v = (el.value || '').trim();
      if (el.id === 'name') return setBad(el, v.length < 2);
      if (el.id === 'email') return setBad(el, !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v));
      if (el.id === 'phone') return setBad(el, v.replace(/\D/g, '').length < 7);
      return true;
    }

    ['name', 'email', 'phone'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('blur', function () { checkField(el); });
      el.addEventListener('input', function () {
        if (el.closest('.field').classList.contains('bad')) checkField(el);
      });
    });

    if (state.contact) {
      document.getElementById('name').value = state.contact.name || '';
      document.getElementById('email').value = state.contact.email || '';
      document.getElementById('phone').value = state.contact.phone || '';
      document.getElementById('notes').value = state.contact.notes || '';
      document.getElementById('consent').checked = !!state.contact.consent;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      formAlert.classList.remove('on');

      var ok = true;
      ['name', 'email', 'phone'].forEach(function (id) {
        if (!checkField(document.getElementById(id))) ok = false;
      });

      if (!document.getElementById('consent').checked) {
        ok = false;
        formAlert.textContent = 'Please confirm we may contact you about this booking.';
        formAlert.classList.add('on');
      }

      if (!ok) {
        if (!formAlert.classList.contains('on')) {
          formAlert.textContent = 'Please check the fields marked above.';
          formAlert.classList.add('on');
        }
        return;
      }

      state.contact = {
        name: document.getElementById('name').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        notes: document.getElementById('notes').value.trim(),
        arriveTime: document.getElementById('arriveTime').value,
        consent: true
      };
      saveDraft();
      go(4);
    });

    /* ---- review ---- */

    function renderReview() {
      var c = state.contact || {};
      var r = state.room || {};
      var n = nights(state.arrive, state.depart);

      var html = '<div class="summary" style="position:static;max-width:560px">' +
        '<div class="body">' +
        '<div class="line"><span>Room</span><b>' + r.name + '</b></div>' +
        '<div class="line"><span>Arrive</span><b>' + state.arrive.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + '</b></div>' +
        '<div class="line"><span>Depart</span><b>' + state.depart.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + '</b></div>' +
        '<div class="line"><span>Nights</span><b>' + n + '</b></div>' +
        '<div class="line"><span>Guests</span><b>' + state.guests + '</b></div>' +
        '<div class="line"><span>Name</span><b>' + (c.name || '') + '</b></div>' +
        '<div class="line"><span>Email</span><b>' + (c.email || '') + '</b></div>' +
        '<div class="line"><span>Phone</span><b>' + (c.phone || '') + '</b></div>' +
        (c.notes ? '<div class="line"><span>Notes</span><b style="max-width:60%;text-align:right">' + c.notes + '</b></div>' : '') +
        '<div class="line total"><span>Total</span><b>' + ngn(r.total) + '</b></div>' +
        '</div>' +
        '<div class="note">Includes breakfast, VAT at 7.5% and the ₦2,500 nightly levy.</div>' +
      '</div>';

      document.getElementById('review').innerHTML = html;
    }

    /* ---- submit ---- */

    var confirmBtn = document.getElementById('confirm');
    var submitAlert = document.getElementById('submitAlert');

    confirmBtn.addEventListener('click', function () {
      if (!state.room || !state.contact) return;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Holding…';
      submitAlert.classList.remove('on');

      fetch('/api/hotel/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: state.contact.name,
          email: state.contact.email,
          phone: state.contact.phone,
          roomId: state.room.id,
          arrive: iso(state.arrive),
          depart: iso(state.depart),
          guests: state.guests,
          rooms: state.rooms,
          notes: (state.contact.notes || '') + (state.contact.arriveTime ? '\nArriving: ' + state.contact.arriveTime : ''),
          consent: true,
          website: (document.getElementById('website') || {}).value || ''
        })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (b) {
            return { status: res.status, body: b };
          });
        })
        .then(function (r) {
          if (r.status === 201) {
            document.getElementById('refOut').textContent = r.body.reference || '—';
            try { sessionStorage.removeItem('ma_draft'); } catch (e) { /* ignore */ }
            go(5);
            return;
          }

          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Hold the room';
          submitAlert.textContent = (r.body.errors && Object.values(r.body.errors)[0]) ||
            r.body.error || 'Something went wrong. Please try again.';
          submitAlert.classList.add('on');
        })
        .catch(function () {
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Hold the room';
          submitAlert.textContent = 'Could not reach the server. Please try again.';
          submitAlert.classList.add('on');
        });
    });

    /* ---- boot ---- */

    renderCal();
    renderSummary();

    if (qs.get('room')) {
      /* deep link from the rooms page — jump to room choice once loaded */
      state.room = null;
      go(2);
    }
  }

  /* ---------------- gallery ---------------- */

  var gal = document.getElementById('gal');
  if (gal) {
    var lb = document.getElementById('lightbox');
    var lbImg = document.getElementById('lbImg');
    var lbCount = document.getElementById('lbCount');
    var shots = Array.prototype.slice.call(gal.querySelectorAll('button'));
    var idx = 0;

    function show(i) {
      idx = (i + shots.length) % shots.length;
      var b = shots[idx];
      lbImg.src = b.getAttribute('data-src');
      lbImg.alt = b.querySelector('img').alt;
      lbCount.textContent = (idx + 1) + ' / ' + shots.length;
    }

    function open(i) {
      show(i);
      lb.classList.add('on');
      document.body.style.overflow = 'hidden';
      document.getElementById('lbClose').focus();
    }

    function close() {
      lb.classList.remove('on');
      document.body.style.overflow = '';
      shots[idx].focus();
    }

    gal.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      open(shots.indexOf(b));
    });

    document.getElementById('lbClose').addEventListener('click', close);
    document.getElementById('lbPrev').addEventListener('click', function () { show(idx - 1); });
    document.getElementById('lbNext').addEventListener('click', function () { show(idx + 1); });

    lb.addEventListener('click', function (e) {
      if (e.target === lb) close();
    });

    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('on')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
  }
})();
