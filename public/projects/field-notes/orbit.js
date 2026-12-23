(() => {
  "use strict";

  const radians = Math.PI / 180;
  const identity = [0, 0, 0, 1];
  const coastDuration = 320;
  const coastDecay = 83;

  function axisAngle(x, y, z, angle) {
    const length = Math.hypot(x, y, z);
    if (!length || !angle) return identity;
    const scale = Math.sin(angle / 2) / length;
    return [x * scale, y * scale, z * scale, Math.cos(angle / 2)];
  }

  // Apply a rotation in screen coordinates, including after the book is inverted.
  function compose([a, b, c, d], [x, y, z, w]) {
    const result = [
      d * x + a * w + b * z - c * y,
      d * y - a * z + b * w + c * x,
      d * z + a * y - b * x + c * w,
      d * w - a * x - b * y - c * z
    ];
    const norm = Math.hypot(...result);
    return result.map(value => value / norm);
  }

  function fromDegrees(yawDegrees, pitchDegrees, rollDegrees) {
    const yaw = axisAngle(0, 1, 0, yawDegrees * radians);
    const pitch = axisAngle(1, 0, 0, pitchDegrees * radians);
    const roll = axisAngle(0, 0, 1, rollDegrees * radians);
    return compose(roll, compose(pitch, yaw));
  }

  function create(stage, model, { onChange } = {}) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const originalTransform = model.style.transform;
    let orientation = identity;
    let drag = null;
    let motion = null;
    let frameId = 0;
    let destroyed = false;
    let suppressCardClick = false;

    function paint() {
      const [x, y, z, w] = orientation;
      const frontFacing = 1 - 2 * (x * x + y * y);
      const matrix = [
        1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0,
        2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0,
        2 * (x * z + w * y), 2 * (y * z - w * x), frontFacing, 0,
        0, 0, 0, 1
      ];
      model.style.transform = "matrix3d(" + matrix.join(",") + ")";
      onChange?.({ matrix, frontFacing, isHome: Math.abs(w) > Math.cos(0.25 * radians), dragging: !!drag });
    }

    function schedule() {
      if (!destroyed && !frameId) frameId = window.requestAnimationFrame(tick);
    }

    function tick(now) {
      frameId = 0;
      if (destroyed) return;
      if (motion) {
        const elapsed = Math.max(0, Math.min(now - motion.start, motion.duration));
        if (motion.kind === "view") {
          const remaining = (1 - elapsed / motion.duration) ** 3;
          orientation = compose(axisAngle(...motion.axis, motion.angle * remaining), motion.to);
        } else {
          const angle = motion.speed * coastDecay * (1 - Math.exp(-elapsed / coastDecay));
          orientation = compose(axisAngle(...motion.axis, angle), motion.from);
        }
        if (elapsed === motion.duration) motion = null;
      }
      paint();
      if (motion) schedule();
    }

    function clearDrag() {
      if (!drag) return;
      const { target, id } = drag;
      drag = null;
      stage.classList.remove("orbit-dragging");
      target.removeEventListener("lostpointercapture", lostCapture);
      if (target.hasPointerCapture?.(id)) target.releasePointerCapture(id);
    }

    function interrupt() {
      motion = null;
      clearDrag();
      schedule();
    }

    function view(yawDegrees = 0, pitchDegrees = 0, rollDegrees = 0, animate = true) {
      if (destroyed || ![yawDegrees, pitchDegrees, rollDegrees].every(Number.isFinite)) return;
      interrupt();
      const to = fromDegrees(yawDegrees, pitchDegrees, rollDegrees);
      const [a, b, c, d] = to;
      const [x, y, z, w] = compose(orientation, [-a, -b, -c, d]);
      // Interpolate the shortest rotation between the current and requested
      // coordinate frames. The two signs describe the same final orientation.
      const sign = w < 0 ? -1 : 1;
      const angle = 2 * Math.acos(Math.min(1, Math.abs(w)));
      if (!animate || reducedMotion.matches || angle < 0.01) {
        orientation = to;
      } else {
        motion = {
          kind: "view", start: performance.now(), duration: 180 + 165 * angle / Math.PI,
          axis: [sign * x, sign * y, sign * z], angle, to
        };
      }
      schedule();
    }

    function reset(animate = true) {
      view(0, 0, 0, animate);
    }

    function rotate(yawDegrees = 0, pitchDegrees = 0, rollDegrees = 0) {
      if (destroyed || ![yawDegrees, pitchDegrees, rollDegrees].every(Number.isFinite)) return;
      interrupt();
      orientation = compose(fromDegrees(yawDegrees, pitchDegrees, rollDegrees), orientation);
      schedule();
    }

    function beginDrag(event, captureTarget = stage) {
      if (destroyed || drag || event.isPrimary === false) return false;
      if (event.type === "pointerdown" && event.button !== 0) return false;
      if (event.pointerType === "mouse" && !(event.buttons & 1)) return false;
      const bounds = stage.getBoundingClientRect();
      const width = Math.max(1, model.offsetWidth);
      const height = Math.max(1, model.offsetHeight);
      motion = null;
      drag = {
        id: event.pointerId, target: captureTarget, x: event.clientX, y: event.clientY,
        card: captureTarget.matches?.("a[data-card]"),
        cx: bounds.left + bounds.width / 2, cy: bounds.top + bounds.height / 2,
        rx: Math.max(1, Math.min(bounds.width, width) / 2),
        ry: Math.max(1, Math.min(bounds.height, height) / 2),
        radiansPerPixel: Math.PI / Math.max(165, width * 0.7),
        lastTime: event.timeStamp, velocity: [0, 0, 0]
      };
      stage.classList.add("orbit-dragging");
      captureTarget.addEventListener("lostpointercapture", lostCapture);
      // Moving from the reader into its inspection dialog can transfer an
      // existing capture. Window listeners also work when capture is absent.
      try { captureTarget.setPointerCapture?.(event.pointerId); } catch { /* pointer already moved to another surface */ }
      if (!drag.card && event.cancelable) event.preventDefault();
      schedule();
      return true;
    }

    function stageDown(event) {
      const control = event.target.closest?.("button, a, input, select, textarea");
      if (control && control !== stage && !model.contains(control)) return;
      suppressCardClick = false;
      const card = model.contains(control) && control.matches("a[data-card]") ? control : null;
      beginDrag(event, card || stage);
    }

    function consumeDragClick(event) {
      if (suppressCardClick && event.detail !== 0) {
        suppressCardClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }

    function move(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!dx && !dy) return;
      if (drag.card && !suppressCardClick) {
        if (Math.hypot(dx, dy) < 7) return;
        suppressCardClick = true;
      }
      const mx = (event.clientX + drag.x) / 2 - drag.cx;
      const my = (event.clientY + drag.y) / 2 - drag.cy;
      const radius = Math.max(1, Math.hypot(mx, my));
      const nx = mx / radius;
      const ny = my / radius;
      // Near the perimeter, tangential travel twists the book like turning
      // a record. Straight center drags always give unrestricted yaw or pitch.
      const edge = Math.min(1, Math.max(0, (Math.hypot(mx / drag.rx, my / drag.ry) - 0.55) / 0.55));
      const rollTravel = (-ny * dx + nx * dy) * edge * edge * (3 - 2 * edge);
      const delta = [
        -(dy - nx * rollTravel) * drag.radiansPerPixel,
        (dx + ny * rollTravel) * drag.radiansPerPixel,
        rollTravel / radius
      ];
      orientation = compose(axisAngle(...delta, Math.hypot(...delta)), orientation);

      const gap = Math.max(1, event.timeStamp - drag.lastTime);
      const dt = Math.max(5, gap);
      const blend = 1 - Math.exp(-dt / 22);
      drag.velocity = delta.map((value, i) =>
        drag.velocity[i] * (1 - blend) + value / dt * blend);
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.lastTime = event.timeStamp;
      if (event.cancelable) event.preventDefault();
      schedule();
    }

    function release(event) {
      if (!drag || event.pointerId !== drag.id) return;
      move(event);
      const { velocity, lastTime } = drag;
      clearDrag();
      const speed = Math.min(0.006, Math.hypot(...velocity));
      if (!reducedMotion.matches && speed > 0.0007 && event.timeStamp - lastTime < 75) {
        motion = { kind: "coast", start: performance.now(), duration: coastDuration,
          from: orientation, axis: velocity, speed };
      }
      schedule();
    }

    function lostCapture(event) {
      if (drag && event.pointerId === drag.id && event.target === drag.target) interrupt();
    }

    function cancel(event) {
      if (drag && event.pointerId === drag.id) interrupt();
    }

    function motionPreferenceChanged() {
      if (!reducedMotion.matches) return;
      if (motion?.kind === "view") orientation = motion.to;
      interrupt();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      clearDrag();
      motion = null;
      if (frameId) window.cancelAnimationFrame(frameId);
      stage.removeEventListener("pointerdown", stageDown);
      stage.removeEventListener("click", consumeDragClick, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", interrupt);
      reducedMotion.removeEventListener("change", motionPreferenceChanged);
      model.style.transform = originalTransform;
    }

    stage.addEventListener("pointerdown", stageDown, { passive: false });
    stage.addEventListener("click", consumeDragClick, true);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", interrupt);
    reducedMotion.addEventListener("change", motionPreferenceChanged);
    schedule();
    return { reset, destroy, rotate, view, beginDrag };
  }

  window.FolioOrbit = { create };
})();
