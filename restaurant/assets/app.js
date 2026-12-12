/* ============================================================
   SEIZE — front end
   Shared by index, menu, reserve and visit.
   ============================================================ */
(function () {
  'use strict';

  var MENU = 95000;
  var PAIRING = 65000;
  var SERVICE = 0.10;
  var VAT = 0.075;

  var money = new Intl.NumberFormat('en-NG', {
    style: 'currency', currency: 'NGN', maximumFractionDigits: 0
  });

  function ngn(n) { return money.format(n).replace('NGN', '₦').replace(/\s/g, ''); }

  function iso(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function parse(s) {
    if (!s) return null;
    var p = String(s).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12, 0, 0);
    return isNaN(d) ? null : d;
  }

  function today() {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    return d;
  }

  function nextOpen(from) {
    var d = new Date(from.getTime());
    for (var i = 0; i < 10; i++) {
      var g = d.getDay();
      if (g !== 0 && g !== 1) return d;
      d = new Date(d.getTime() + 86400000);
    }
    return d;
  }

  /* ---------------- nav ---------------- */

  var toggle = document.querySelector('.nav-toggle');
  var links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---------------- menu filtering ---------------- */

  var courses = document.getElementById('courses');
  if (courses) {
    var cards = Array.prototype.slice.call(courses.querySelectorAll('.course'));
    var countEl = document.getElementById('count');
    var qInput = document.getElementById('q');
    var activeFilter = 'all';

    function apply() {
      var q = (qInput.value || '').trim().toLowerCase();
      var shown = 0;

      cards.forEach(function (c) {
        var tags = (c.getAttribute('data-tags') || '').split(/\s+/);
        var text = c.textContent.toLowerCase();

        var tagOk = activeFilter === 'all' ||
          (activeFilter === 'fish' && tags.indexOf('fish') > -1) ||
          (activeFilter === 'meat' && (tags.indexOf('meat') > -1 || tags.indexOf('goat') > -1)) ||
          tags.indexOf(activeFilter) > -1;

        var qOk = !q || text.indexOf(q) > -1;
        var show = tagOk && qOk;

        c.classList.toggle('hide', !show);
        if (show) shown++;
      });

      countEl.textContent = shown + ' of ' + cards.length + ' courses' +
        (activeFilter === 'all' && !q ? '' : ' match');
    }

    document.getElementById('chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      document.querySelectorAll('#chips .chip').forEach(function (c) { c.classList.remove('on'); });
      b.classList.add('on');
      activeFilter = b.getAttribute('data-filter');
      apply();
    });

    qInput.addEventListener('input', apply);
    apply();
  }

  /* ---------------- reservation flow ---------------- */

  var stepsEl = document.getElementById('steps');
  if (stepsEl) {
    var qs = new URLSearchParams(location.search);

    var state = {
      date: parse(qs.get('date')) || nextOpen(today()),
      party: Number(qs.get('party')) || 2,
      pairing: qs.get('pairing') === '1',
      slot: null,
      contact: null,
      slots: []
    };

    var panels = document.querySelectorAll('.panel');
    var stepEls = document.querySelectorAll('.step');
    var dateEl = document.getElementById('date');
    var partyEl = document.getElementById('party');
    var pairingEl = document.getElementById('pairing');
    var slotsEl = document.getElementById('slots');
    var slotLine = document.getElementById('slotLine');
    var slotAlert = document.getElementById('slotAlert');
    var toSlots = document.getElementById('toSlots');
    var toDetails = document.getElementById('toDetails');
    var summaryBody = document.getElementById('summaryBody');

    dateEl.value = iso(state.date);
    dateEl.min = iso(today());
    partyEl.value = String(state.party);
    pairingEl.checked = state.pairing;

    /* restore draft */
    try {
      var draft = JSON.parse(sessionStorage.getItem('sz_draft') || 'null');
      if (draft && draft.date) {
        state.date = parse(draft.date) || state.date;
        state.party = draft.party || state.party;
        state.pairing = !!draft.pairing;
        state.slot = draft.slot || null;
        state.contact = draft.contact || null;
        dateEl.value = iso(state.date);
        partyEl.value = String(state.party);
        pairingEl.checked = state.pairing;
      }
    } catch (e) { /* ignore */ }

    function saveDraft() {
      try {
        sessionStorage.setItem('sz_draft', JSON.stringify({
          date: iso(state.date), party: state.party, pairing: state.pairing,
          slot: state.slot, contact: state.contact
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
      var top = stepsEl.getBoundingClientRect().top + window.scrollY - 92;
      if (n > 1) window.scrollTo({ top: top, behavior: 'smooth' });
      if (n === 2) loadSlots();
      if (n === 4) renderReview();
    }

    function totals() {
      var menu = MENU * state.party;
      var pair = state.pairing ? PAIRING * state.party : 0;
      var sub = menu + pair;
      var service = Math.round(sub * SERVICE);
      var vat = Math.round((sub + service) * VAT);
      return { menu: menu, pairing: pair, service: service, vat: vat, total: sub + service + vat };
    }

    function renderSummary() {
      if (!state.date) {
        summaryBody.innerHTML = '<div class="empty-note">Choose a date to see the total.</div>';
        return;
      }

      var t = totals();
      var html = '<div class="body">';
      html += '<div class="line"><span>Date</span><b>' + state.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + '</b></div>';
      html += '<div class="line"><span>Guests</span><b>' + state.party + '</b></div>';
      html += '<div class="line"><span>Time</span><b>' + (state.slot ? state.slot.time : '—') + '</b></div>';
      html += '<div class="line" style="margin-top:10px;padding-top:14px;border-top:1px solid var(--line-soft)"><span>Menu × ' + state.party + '</span><b>' + ngn(t.menu) + '</b></div>';
      if (state.pairing) {
        html += '<div class="line"><span>Pairing × ' + state.party + '</span><b>' + ngn(t.pairing) + '</b></div>';
      }
      html += '<div class="line"><span>Service 10%</span><b>' + ngn(t.service) + '</b></div>';
      html += '<div class="line"><span>VAT 7.5%</span><b>' + ngn(t.vat) + '</b></div>';
      html += '<div class="line total"><span>Total</span><b>' + ngn(t.total) + '</b></div>';
      html += '</div><div class="note">Nothing is charged now. We hold the table and send a payment link.</div>';

      summaryBody.innerHTML = html;
    }

    dateEl.addEventListener('change', function () {
      var d = parse(dateEl.value);
      if (!d) return;
      state.date = d;
      state.slot = null;
      saveDraft();
      renderSummary();
    });

    partyEl.addEventListener('change', function () {
      state.party = Number(partyEl.value);
      state.slot = null;
      saveDraft();
      renderSummary();
    });

    pairingEl.addEventListener('change', function () {
      state.pairing = pairingEl.checked;
      saveDraft();
      renderSummary();
    });

    toSlots.addEventListener('click', function () {
      slotAlert.classList.remove('on');
      go(2);
    });

    /* ---- slots ---- */

    function loadSlots() {
      slotsEl.innerHTML = '<p class="label">Checking the room…</p>';
      slotLine.textContent = ' ';
      slotAlert.classList.remove('on');

      fetch('/api/restaurant/slots?date=' + iso(state.date))
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.closed) {
            slotsEl.innerHTML = '';
            slotLine.textContent = state.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
            slotAlert.textContent = data.closed;
            slotAlert.classList.add('on');
            toDetails.disabled = true;
            return;
          }

          state.slots = data.slots || [];

          var bySitting = {};
          state.slots.forEach(function (s) {
            (bySitting[s.sitting] = bySitting[s.sitting] || []).push(s);
          });

          slotLine.textContent = state.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) +
            ' · ' + state.party + ' guest' + (state.party === 1 ? '' : 's') +
            ' · sixteen seats a sitting';

          var html = '';
          Object.keys(bySitting).forEach(function (sitting) {
            html += '<div class="sitting-block"><span class="label">' + sitting + '</span><div class="slots">';
            bySitting[sitting].forEach(function (s) {
              var full = s.left < state.party;
              var on = state.slot && state.slot.time === s.time ? ' on' : '';
              var left = s.left === 0 ? 'Full' : s.left + ' left';
              html += '<button type="button" class="slot' + on + '" data-time="' + s.time +
                '" data-sitting="' + s.sitting + '"' + (full ? ' disabled' : '') + '>' +
                s.time + '<small>' + left + '</small></button>';
            });
            html += '</div></div>';
          });

          slotsEl.innerHTML = html;
          toDetails.disabled = !state.slot;

          slotsEl.querySelectorAll('.slot').forEach(function (b) {
            b.addEventListener('click', function () {
              slotsEl.querySelectorAll('.slot').forEach(function (x) { x.classList.remove('on'); });
              b.classList.add('on');
              state.slot = {
                time: b.getAttribute('data-time'),
                sitting: b.getAttribute('data-sitting')
              };
              toDetails.disabled = false;
              saveDraft();
              renderSummary();
            });
          });
        })
        .catch(function () {
          slotsEl.innerHTML = '';
          slotAlert.textContent = 'Could not reach the server.';
          slotAlert.classList.add('on');
        });
    }

    toDetails.addEventListener('click', function () { go(3); });

    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () { go(Number(b.getAttribute('data-back'))); });
    });

    /* ---- details ---- */

    var form = document.getElementById('detailsForm');
    var formAlert = document.getElementById('formAlert');

    function setBad(el, bad) {
      var f = el.closest('.field');
      if (f) f.classList.toggle('bad', bad);
      return !bad;
    }

    function check(el) {
      var v = (el.value || '').trim();
      if (el.id === 'name') return setBad(el, v.length < 2);
      if (el.id === 'email') return setBad(el, !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v));
      if (el.id === 'phone') return setBad(el, v.replace(/\D/g, '').length < 7);
      return true;
    }

    ['name', 'email', 'phone'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('blur', function () { check(el); });
      el.addEventListener('input', function () {
        if (el.closest('.field').classList.contains('bad')) check(el);
      });
    });

    if (state.contact) {
      document.getElementById('name').value = state.contact.name || '';
      document.getElementById('email').value = state.contact.email || '';
      document.getElementById('phone').value = state.contact.phone || '';
      document.getElementById('notes').value = state.contact.notes || '';
      document.getElementById('occasion').value = state.contact.occasion || '';
      document.getElementById('consent').checked = !!state.contact.consent;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      formAlert.classList.remove('on');

      var ok = true;
      ['name', 'email', 'phone'].forEach(function (id) {
        if (!check(document.getElementById(id))) ok = false;
      });

      if (!document.getElementById('consent').checked) {
        ok = false;
        formAlert.textContent = 'Please confirm you understand the cancellation terms.';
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
        occasion: document.getElementById('occasion').value,
        consent: true
      };
      saveDraft();
      go(4);
    });

    /* ---- review ---- */

    function renderReview() {
      var c = state.contact || {};
      var t = totals();
      var html = '<div class="summary" style="position:static;max-width:560px">' +
        '<div class="body">' +
        '<div class="line"><span>Date</span><b>' + state.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + '</b></div>' +
        '<div class="line"><span>Time</span><b>' + (state.slot ? state.slot.time + ' · ' + state.slot.sitting : '—') + '</b></div>' +
        '<div class="line"><span>Guests</span><b>' + state.party + '</b></div>' +
        '<div class="line"><span>Pairing</span><b>' + (state.pairing ? 'Yes' : 'No') + '</b></div>' +
        '<div class="line"><span>Name</span><b>' + (c.name || '') + '</b></div>' +
        '<div class="line"><span>Email</span><b>' + (c.email || '') + '</b></div>' +
        '<div class="line"><span>Phone</span><b>' + (c.phone || '') + '</b></div>' +
        (c.notes ? '<div class="line"><span>Notes</span><b style="max-width:58%;text-align:right">' + c.notes + '</b></div>' : '') +
        '<div class="line total"><span>Total</span><b>' + ngn(t.total) + '</b></div>' +
        '</div><div class="note">Menu ₦95,000 and pairing ₦65,000 per person, plus 10% service and 7.5% VAT.</div>' +
      '</div>';

      document.getElementById('review').innerHTML = html;
    }

    /* ---- submit ---- */

    var confirmBtn = document.getElementById('confirm');
    var submitAlert = document.getElementById('submitAlert');

    confirmBtn.addEventListener('click', function () {
      if (!state.slot || !state.contact) return;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Holding…';
      submitAlert.classList.remove('on');

      fetch('/api/restaurant/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: state.contact.name,
          email: state.contact.email,
          phone: state.contact.phone,
          date: iso(state.date),
          time: state.slot.time,
          sitting: state.slot.sitting,
          party: state.party,
          pairing: state.pairing,
          occasion: state.contact.occasion,
          notes: state.contact.notes,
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
            try { sessionStorage.removeItem('sz_draft'); } catch (e) { /* ignore */ }
            go(5);
            return;
          }
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Confirm the table';
          submitAlert.textContent = (r.body.errors && Object.values(r.body.errors)[0]) ||
            r.body.error || 'Something went wrong. Please try again.';
          submitAlert.classList.add('on');
          if (r.body.errors && r.body.errors.time) {
            /* the slot filled while they were filling the form */
            setTimeout(function () { go(2); }, 1600);
          }
        })
        .catch(function () {
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Confirm the table';
          submitAlert.textContent = 'Could not reach the server. Please try again.';
          submitAlert.classList.add('on');
        });
    });

    renderSummary();
  }

  /* ---------------- private dining enquiry ---------------- */

  var enq = document.getElementById('enquiryForm');
  if (enq) {
    var alertBox = document.getElementById('enqAlert');
    var eDate = document.getElementById('eDate');
    eDate.min = iso(today());
    eDate.value = iso(nextOpen(new Date(today().getTime() + 7 * 86400000)));

    function eCheck(el) {
      var v = (el.value || '').trim();
      var bad = false;
      if (el.id === 'eName') bad = v.length < 2;
      if (el.id === 'eEmail') bad = !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v);
      if (el.id === 'ePhone') bad = v.replace(/\D/g, '').length < 7;
      if (el.id === 'eDate') bad = !v;
      var f = el.closest('.field');
      if (f) f.classList.toggle('bad', bad);
      return !bad;
    }

    ['eName', 'eEmail', 'ePhone', 'eDate'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('blur', function () { eCheck(el); });
    });

    enq.addEventListener('submit', function (e) {
      e.preventDefault();
      alertBox.classList.remove('on');

      var ok = true;
      ['eName', 'eEmail', 'ePhone', 'eDate'].forEach(function (id) {
        if (!eCheck(document.getElementById(id))) ok = false;
      });

      if (!ok) {
        alertBox.textContent = 'Please check the fields marked above.';
        alertBox.classList.add('on');
        return;
      }

      var btn = enq.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Sending…';

      fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('eName').value.trim(),
          email: document.getElementById('eEmail').value.trim(),
          phone: document.getElementById('ePhone').value.trim(),
          date: eDate.value,
          party: Number(document.getElementById('eParty').value),
          notes: document.getElementById('eNotes').value.trim(),
          kindOf: 'private dining',
          website: document.getElementById('eWebsite').value
        })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (b) {
            return { status: res.status, body: b };
          });
        })
        .then(function (r) {
          if (r.status === 201) {
            enq.hidden = true;
            var done = document.getElementById('enqDone');
            done.hidden = false;
            document.getElementById('enqRef').textContent = r.body.reference || '—';
            return;
          }
          btn.disabled = false;
          btn.textContent = 'Send the enquiry';
          alertBox.textContent = (r.body.errors && Object.values(r.body.errors)[0]) ||
            r.body.error || 'Something went wrong.';
          alertBox.classList.add('on');
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = 'Send the enquiry';
          alertBox.textContent = 'Could not reach the server.';
          alertBox.classList.add('on');
        });
    });
  }
})();
