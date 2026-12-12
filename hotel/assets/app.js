/* The Arbour — nav, availability checker, enquiry form */

(function () {
  'use strict';

  var btn = document.getElementById('menuBtn');
  var links = document.getElementById('navLinks');
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Close' : 'Menu';
    });
  }

  /* ---------- the index page widget just forwards to book.html ---------- */
  var quick = document.getElementById('availForm');
  if (quick && !document.getElementById('searchForm')) {
    var d = new Date();
    d.setDate(d.getDate() + 1);
    var minDate = d.toISOString().slice(0, 10);
    quick.querySelectorAll('input[type="date"]').forEach(function (i) { i.min = minDate; });
    return;
  }

  /* ---------- availability ---------- */
  var ROOMS = [
    {
      id: 'garden', name: 'Garden Room', sleeps: 2, rate: 145000,
      img: 'https://images.unsplash.com/photo-1776763255122-3d35e32aee64?w=600&q=70'
    },
    {
      id: 'terrace', name: 'Terrace Suite', sleeps: 2, rate: 220000,
      img: 'https://images.unsplash.com/photo-1776763018821-8feeaeeee0a5?w=600&q=70'
    },
    {
      id: 'loft', name: 'Courtyard Loft', sleeps: 3, rate: 265000,
      img: 'https://images.unsplash.com/photo-1761757821641-3b347c034042?w=600&q=70'
    },
    {
      id: 'suite', name: 'The Arbour Suite', sleeps: 4, rate: 380000,
      img: 'https://images.unsplash.com/photo-1759264244726-adde4e4318fc?w=600&q=70'
    }
  ];

  var form = document.getElementById('searchForm');
  if (!form) return;

  var arrive = document.getElementById('arrive');
  var depart = document.getElementById('depart');
  var guests = document.getElementById('guests');
  var roomsSel = document.getElementById('rooms');
  var results = document.getElementById('results');
  var block = document.getElementById('enquiryBlock');
  var state = { room: null, nights: 0, total: 0 };

  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var minArrive = new Date(today);
  minArrive.setDate(minArrive.getDate() + 1);
  arrive.min = minArrive.toISOString().slice(0, 10);

  function money(n) {
    return '₦' + n.toLocaleString('en-NG');
  }

  function pretty(iso) {
    if (!iso) return '—';
    var d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function nightsBetween(a, b) {
    var x = new Date(a + 'T12:00:00');
    var y = new Date(b + 'T12:00:00');
    return Math.round((y - x) / 86400000);
  }

  function mark(el, ok, msg) {
    var field = el.closest('.field');
    if (field) field.classList.toggle('invalid', !ok);
    var err = field && field.querySelector('.err');
    if (err && msg) err.textContent = msg;
    return ok;
  }

  function validateDates() {
    var ok = true;
    if (!arrive.value) ok = mark(arrive, false, 'Pick an arrival date.') && ok;
    else mark(arrive, true);

    if (!depart.value) ok = mark(depart, false, 'Pick a departure date.') && ok;
    else if (arrive.value && depart.value && nightsBetween(arrive.value, depart.value) < 1) {
      ok = mark(depart, false, 'Departure must be at least one night after arrival.') && ok;
    } else mark(depart, true);

    return ok;
  }

  function render() {
    var nights = nightsBetween(arrive.value, depart.value);
    var want = Number(guests.value) * Number(roomsSel.value);

    var fits = ROOMS.filter(function (r) {
      return r.sleeps * Number(roomsSel.value) >= want;
    });

    results.innerHTML = '<p class="label" style="margin-bottom:18px">' +
      nights + (nights === 1 ? ' night' : ' nights') + ' · ' +
      pretty(arrive.value) + ' – ' + pretty(depart.value) + ' · ' +
      want + (want === 1 ? ' guest' : ' guests') + '</p>' +
      fits.map(function (r) {
        var total = r.rate * nights * Number(roomsSel.value);
        return '<article class="result">' +
          '<img src="' + r.img + '" alt="' + r.name + '" loading="lazy">' +
          '<div>' +
            '<h3>' + r.name + '</h3>' +
            '<p class="sub">Sleeps ' + r.sleeps + ' · ' + money(r.rate) + ' per night</p>' +
          '</div>' +
          '<div class="result-actions">' +
            '<p class="total">' + money(total) + '<span>total</span></p>' +
            '<button class="btn" data-room="' + r.id + '" data-nights="' + nights +
              '" data-total="' + total + '">Enquire</button>' +
          '</div>' +
        '</article>';
      }).join('');

    if (!fits.length) {
      results.innerHTML += '<div class="notice">Nothing sleeps ' + want +
        ' across ' + roomsSel.value + ' room(s). Try more rooms, or call us — we can sometimes open the loft as a pair.</div>';
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateDates()) return;
    render();
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  results.addEventListener('click', function (e) {
    var b = e.target.closest('[data-room]');
    if (!b) return;

    var room = ROOMS.filter(function (r) { return r.id === b.dataset.room; })[0];
    state.room = room;
    state.nights = Number(b.dataset.nights);
    state.total = Number(b.dataset.total);

    document.getElementById('sumRoom').textContent = room.name;
    document.getElementById('sumArrive').textContent = pretty(arrive.value);
    document.getElementById('sumDepart').textContent = pretty(depart.value);
    document.getElementById('sumNights').textContent = state.nights;
    document.getElementById('sumGuests').textContent = guests.value;
    document.getElementById('sumTotal').textContent = money(state.total);
    document.getElementById('selectionLabel').textContent =
      room.name + ' · ' + money(state.total);

    block.style.display = 'block';
    block.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('name').focus({ preventScroll: true });
  });

  /* ---------- enquiry form ---------- */
  var eForm = document.getElementById('enquiryForm');
  var thanks = document.getElementById('thanks');
  var failure = document.getElementById('failure');
  var refOut = document.getElementById('ref');
  var submit = eForm.querySelector('button[type="submit"]');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

  function vField(el) {
    var v = (el.value || '').trim();
    if (el.id === 'email') return mark(el, EMAIL.test(v), 'That email doesn\u2019t look right.');
    if (el.id === 'phone') return mark(el, v.replace(/\D/g, '').length >= 7, 'A number we can reach you on.');
    if (el.hasAttribute('required')) return mark(el, v.length > 0, 'This is needed.');
    return true;
  }

  eForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!state.room) return;

    var fields = eForm.querySelectorAll('input[required]');
    var firstBad = null;
    for (var i = 0; i < fields.length; i++) {
      if (!vField(fields[i]) && !firstBad) firstBad = fields[i];
    }
    if (firstBad) { firstBad.focus(); return; }

    failure.classList.remove('on');
    submit.disabled = true;
    var label = submit.textContent;
    submit.textContent = 'Sending…';

    fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('name').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        room: state.room.name,
        arrive: arrive.value,
        depart: depart.value,
        nights: state.nights,
        guests: guests.value,
        rooms: roomsSel.value,
        total: state.total,
        notes: document.getElementById('notes').value.trim(),
        website: document.getElementById('website') ? document.getElementById('website').value : ''
      })
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (b) {
          return { status: res.status, body: b };
        });
      })
      .then(function (r) {
        if (r.status === 201) {
          thanks.classList.add('on');
          if (refOut && r.body.id) refOut.textContent = r.body.id.slice(0, 8).toUpperCase();
          eForm.style.display = 'none';
          thanks.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        if (r.status === 422 && r.body.errors) {
          Object.keys(r.body.errors).forEach(function (k) {
            var el = document.getElementById(k);
            if (el) mark(el, false, r.body.errors[k]);
          });
          failure.classList.add('on');
          failure.querySelector('p').textContent = 'Check the highlighted fields and send again.';
          return;
        }
        if (r.status === 429) {
          failure.classList.add('on');
          failure.querySelector('p').textContent = 'Too many requests from this connection. Call us instead.';
          return;
        }
        failure.classList.add('on');
        failure.querySelector('p').textContent = 'Something went wrong on our side. Call +234 800 000 0002.';
      })
      .catch(function () {
        failure.classList.add('on');
        failure.querySelector('p').textContent = 'Could not reach the booking service. Call +234 800 000 0002.';
      })
      .then(function () {
        submit.disabled = false;
        submit.textContent = label;
      });
  });

  /* ---------- prefill from the index widget ---------- */
  var q = new URLSearchParams(location.search);
  if (q.get('arrive') && q.get('depart')) {
    arrive.value = q.get('arrive');
    depart.value = q.get('depart');
    if (q.get('guests')) guests.value = q.get('guests');
    if (q.get('rooms')) roomsSel.value = q.get('rooms');
    if (validateDates()) render();
  }
})();
