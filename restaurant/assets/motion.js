/* SEIZE — motion.
 *
 * Three behaviours, all opt-in via attributes, all sharing one
 * requestAnimationFrame loop so a page full of them still costs one
 * frame callback rather than one per element.
 *
 *   [data-magnetic="6"]  leans toward the pointer by up to 6px
 *   [data-spot]          a brass pool of light follows the cursor inside
 *   .rv                  fades up on scroll, staggered by --i
 *
 * Everything here is additive. With the script missing, the buttons sit
 * still, the cards keep their flat background and the .rv elements are
 * visible, because the hidden state lives behind html.js.
 */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');

  function pointerOK() {
    return !reduce.matches && fine.matches;
  }

  /* ── reveal on scroll ─────────────────────────────────────────────
     Runs even for reduced-motion users, but instantly. */

  (function reveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.rv'));
    if (!items.length) return;

    function show(el) { el.classList.add('in'); }

    if (reduce.matches || !('IntersectionObserver' in window)) {
      items.forEach(show);
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          show(e.target);
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

    items.forEach(function (el) { io.observe(el); });

    /* If the observer never fires — a layout thrash, a hidden tab, an
       old browser quirk — anything already on screen is revealed after
       a beat rather than staying invisible forever. */
    setTimeout(function () {
      items.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) show(el);
      });
    }, 1200);
  })();

  /* ── pointer effects ──────────────────────────────────────────── */

  if (!pointerOK()) return;

  var EASE = 0.14;
  var REST = 0.1;

  var mags = Array.prototype.slice.call(document.querySelectorAll('[data-magnetic]')).map(function (el) {
    return {
      el: el,
      max: parseFloat(el.getAttribute('data-magnetic')) || 6,
      tx: 0, ty: 0,
      cx: 0, cy: 0
    };
  });

  var running = false;

  function frame() {
    var moving = false;

    for (var i = 0; i < mags.length; i++) {
      var it = mags[i];

      it.cx += (it.tx - it.cx) * EASE;
      it.cy += (it.ty - it.cy) * EASE;

      if (Math.abs(it.tx - it.cx) > REST || Math.abs(it.ty - it.cy) > REST) {
        moving = true;
      } else {
        it.cx = it.tx;
        it.cy = it.ty;
      }

      it.el.style.setProperty('--mag-x', it.cx.toFixed(2) + 'px');
      it.el.style.setProperty('--mag-y', it.cy.toFixed(2) + 'px');
    }

    if (moving) requestAnimationFrame(frame);
    else running = false;
  }

  function kick() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  mags.forEach(function (it) {
    var el = it.el;

    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;

      var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);

      it.tx = Math.max(-1, Math.min(1, dx)) * it.max;
      it.ty = Math.max(-1, Math.min(1, dy)) * it.max;
      kick();
    });

    el.addEventListener('pointerleave', function () {
      it.tx = 0; it.ty = 0; kick();
    });

    el.addEventListener('blur', function () {
      it.tx = 0; it.ty = 0; kick();
    });
  });

  /* ── spotlight ────────────────────────────────────────────────────
     Writes the cursor position as two percentages. The gradient itself
     is CSS, so the browser composites it rather than us redrawing a
     background on every frame. */

  Array.prototype.slice.call(document.querySelectorAll('[data-spot]')).forEach(function (el) {
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;

      el.style.setProperty('--sx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      el.style.setProperty('--sy', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    });

    /* Park the light in the middle when the pointer leaves, so the next
       hover does not start from wherever it last was. */
    el.addEventListener('pointerleave', function () {
      el.style.setProperty('--sx', '50%');
      el.style.setProperty('--sy', '50%');
    });
  });
})();
