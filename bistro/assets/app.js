/* ODA — nav, menu tabs, dietary filter, reservation form */

(function () {
  'use strict';

  /* ---------- mobile nav ---------- */
  var btn = document.getElementById('menuBtn');
  var links = document.getElementById('navLinks');
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Close' : 'Menu';
    });
  }

  /* ---------- menu: lunch / dinner tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.menu-tabs button'));
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) {
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        var on = t === tab;
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        if (panel) {
          if (on) panel.removeAttribute('hidden');
          else panel.setAttribute('hidden', '');
        }
      });
      applyFilter();
    });
  });

  /* ---------- menu: dietary filter ---------- */
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var currentFilter = 'all';

  function applyFilter() {
    var rows = document.querySelectorAll('.dish-row');
    var visible = 0;

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var panel = row.closest('[role="tabpanel"]');
      var inActivePanel = panel && !panel.hasAttribute('hidden');
      var tags = (row.dataset.tags || '').split(',').map(function (s) { return s.trim(); });
      var match = currentFilter === 'all' || tags.indexOf(currentFilter) !== -1;
      var show = inActivePanel && match;
      row.classList.toggle('hide', !show);
      if (show) visible++;
    }

    var note = document.getElementById('noResults');
    if (!note) return;
    note.style.display = visible === 0 ? 'block' : 'none';
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.remove('on'); });
      chip.classList.add('on');
      currentFilter = chip.dataset.filter;
      applyFilter();
    });
  });

  applyFilter();

  /* ---------- reservation form ---------- */
  var form = document.getElementById('resForm');
  if (!form) return;

  var sitting = document.getElementById('sitting');
  var time = document.getElementById('time');
  var date = document.getElementById('date');
  var thanks = document.getElementById('thanks');
  var failure = document.getElementById('failure');
  var refOut = document.getElementById('ref');
  var submit = form.querySelector('button[type="submit"]');

  var TIMES = {
    'Lunch': ['12:00', '12:30', '13:00', '13:30', '14:00'],
    'Dinner': ['18:30', '19:00', '19:30', '20:00', '20:30', '21:00'],
    'Sunday lunch': ['12:30', '13:00', '13:30', '14:00', '14:30']
  };

  /* earliest bookable date is tomorrow */
  var t = new Date();
  t.setDate(t.getDate() + 1);
  date.min = t.toISOString().slice(0, 10);

  sitting.addEventListener('change', function () {
    var list = TIMES[sitting.value] || [];
    time.innerHTML = list.length
      ? '<option value="">Choose a time</option>' + list.map(function (v) {
          return '<option>' + v + '</option>';
        }).join('')
      : '<option value="">Choose a sitting first</option>';
    time.closest('.field').classList.remove('invalid');
  });

  var EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

  function mark(el, ok, message) {
    var field = el.closest('.field');
    if (field) field.classList.toggle('invalid', !ok);
    el.setAttribute('aria-invalid', ok ? 'false' : 'true');
    var err = field && field.querySelector('.err');
    if (err && message) err.textContent = message;
    return ok;
  }

  function validate(el) {
    var v = (el.value || '').trim();
    if (el.id === 'email') return mark(el, EMAIL.test(v));
    if (el.id === 'phone') return mark(el, v.replace(/\D/g, '').length >= 7);
    if (el.id === 'date') {
      if (!v) return mark(el, false);
      var day = new Date(v + 'T12:00:00').getDay();
      if (day === 1) return mark(el, false, 'We are closed on Mondays — pick another day.');
      return mark(el, true);
    }
    if (el.hasAttribute('required')) return mark(el, v.length > 0);
    return true;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var fields = form.querySelectorAll('input[required], select[required]');
    var firstBad = null;
    for (var i = 0; i < fields.length; i++) {
      if (!validate(fields[i]) && !firstBad) firstBad = fields[i];
    }
    if (firstBad) { firstBad.focus(); return; }

    failure.classList.remove('on');
    submit.disabled = true;
    var label = submit.textContent;
    submit.textContent = 'Sending…';

    var body = {
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      date: document.getElementById('date').value,
      sitting: document.getElementById('sitting').value,
      time: document.getElementById('time').value,
      party: document.getElementById('party').value,
      occasion: document.getElementById('occasion').value,
      notes: document.getElementById('notes').value.trim(),
      website: document.getElementById('website') ? document.getElementById('website').value : ''
    };

    fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (b) {
          return { status: res.status, body: b };
        });
      })
      .then(function (r) {
        if (r.status === 201) {
          form.style.display = 'none';
          thanks.classList.add('on');
          if (refOut && r.body.id) refOut.textContent = r.body.id.slice(0, 8).toUpperCase();
          thanks.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        if (r.status === 422 && r.body.errors) {
          Object.keys(r.body.errors).forEach(function (k) {
            var el = document.getElementById(k);
            if (el) mark(el, false, r.body.errors[k]);
          });
          var first = Object.keys(r.body.errors)[0];
          if (first && document.getElementById(first)) document.getElementById(first).focus();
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
        failure.querySelector('p').textContent = 'Something went wrong on our side. Call +234 800 000 0001.';
      })
      .catch(function () {
        failure.classList.add('on');
        failure.querySelector('p').textContent = 'Could not reach the booking service. Call +234 800 000 0001.';
      })
      .then(function () {
        submit.disabled = false;
        submit.textContent = label;
      });
  });

  form.addEventListener('input', function (e) {
    var field = e.target.closest('.field');
    if (field && field.classList.contains('invalid')) validate(e.target);
  });
  form.addEventListener('change', function (e) {
    if (e.target.tagName === 'SELECT') validate(e.target);
  });
})();
