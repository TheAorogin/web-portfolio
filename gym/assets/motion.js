/* FORGE ATHLETIC — motion.
 *
 * Two behaviours, sharing one requestAnimationFrame loop so a page full of
 * buttons still costs a single frame callback rather than one per element.
 *
 *   .btn            leans toward the pointer, and carries the door hover
 *   cards           a cursor spotlight behind the content
 *
 * Unlike SEIZE, the markup here is not touched: this finds the elements by
 * selector and adds the attributes the stylesheet keys off. That keeps five
 * pages of existing HTML out of the diff.
 *
 * Everything is additive. With the script missing, the buttons sit still and
 * the cards keep their flat background.
 */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');

  if (reduce.matches || !fine.matches) return;

  function all(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }

  /* ── magnetic pull ────────────────────────────────────────────── */

  var EASE = 0.14;
  var REST = 0.1;
  var MAX = 5;

  var mags = all('.btn').map(function (el) {
    el.setAttribute('data-magnetic', String(MAX));
    return { el: el, tx: 0, ty: 0, cx: 0, cy: 0 };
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

      it.tx = Math.max(-1, Math.min(1, dx)) * MAX;
      it.ty = Math.max(-1, Math.min(1, dy)) * MAX;
      kick();
    });

    el.addEventListener('pointerleave', function () {
      it.tx = 0; it.ty = 0; kick();
    });
  });

  /* ── spotlight ────────────────────────────────────────────────────
     Writes the cursor position as two percentages; the gradient itself is
     CSS, so the browser composites it rather than us repainting a
     background on every frame. */

  all('.card, .pcard, .tcard, .coach, .prog, [data-spot]').forEach(function (el) {
    if (el.hasAttribute('data-spot')) return;

    /* Only where the element can actually hold an inset layer. */
    if (getComputedStyle(el).position === 'static') return;
    el.setAttribute('data-spot', '');

    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;

      el.style.setProperty('--sx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      el.style.setProperty('--sy', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    });

    el.addEventListener('pointerleave', function () {
      el.style.setProperty('--sx', '50%');
      el.style.setProperty('--sy', '50%');
    });
  });
})();
