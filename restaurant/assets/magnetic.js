/* Magnetic pull.
 *
 * Any element with [data-magnetic] leans toward the pointer by a few
 * pixels, then settles back when the pointer leaves. The value of the
 * attribute is the maximum pull in pixels.
 *
 * Two things worth knowing about how this is built:
 *
 * 1. There is no CSS transition on the transform. A transition would
 *    fight the loop below, which already damps the movement frame by
 *    frame — you would get the two easing against each other and the
 *    result feels rubbery. The loop owns the motion; CSS only reads the
 *    custom properties it writes.
 *
 * 2. It is opt-in and it bails out entirely for reduced-motion users and
 *    for touch, where there is no pointer to be attracted to. Nothing
 *    here is load-bearing: if the script never runs, the elements sit
 *    still and everything still works.
 */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');

  function eligible() {
    return !reduce.matches && fine.matches;
  }

  var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-magnetic]'));
  if (!nodes.length || !eligible()) return;

  /* Damping factor. Lower is heavier and slower to settle; 0.14 reads as
     "weighted" without feeling laggy. */
  var EASE = 0.14;
  var REST = 0.1;

  var items = nodes.map(function (el) {
    return {
      el: el,
      max: parseFloat(el.getAttribute('data-magnetic')) || 6,
      tx: 0, ty: 0,   /* where it wants to be */
      cx: 0, cy: 0    /* where it is */
    };
  });

  var running = false;

  function frame() {
    var moving = false;

    for (var i = 0; i < items.length; i++) {
      var it = items[i];

      it.cx += (it.tx - it.cx) * EASE;
      it.cy += (it.ty - it.cy) * EASE;

      if (Math.abs(it.tx - it.cx) > REST || Math.abs(it.ty - it.cy) > REST) {
        moving = true;
      } else {
        /* Snap the last fraction of a pixel, otherwise the loop never
           ends and we keep a rAF alive forever. */
        it.cx = it.tx;
        it.cy = it.ty;
      }

      it.el.style.setProperty('--mag-x', it.cx.toFixed(2) + 'px');
      it.el.style.setProperty('--mag-y', it.cy.toFixed(2) + 'px');
    }

    if (moving) {
      requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function kick() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  items.forEach(function (it) {
    var el = it.el;

    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;

      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;

      /* -1 at the left/top edge, +1 at the right/bottom. */
      var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);

      it.tx = Math.max(-1, Math.min(1, dx)) * it.max;
      it.ty = Math.max(-1, Math.min(1, dy)) * it.max;
      kick();
    });

    el.addEventListener('pointerleave', function () {
      it.tx = 0;
      it.ty = 0;
      kick();
    });

    /* If the pointer is pulled away by a scroll or a dialog opening, the
       element would otherwise stay frozen mid-lean. */
    el.addEventListener('blur', function () {
      it.tx = 0;
      it.ty = 0;
      kick();
    });
  });
})();
