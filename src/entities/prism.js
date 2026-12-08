/**
 * G0921: Fjord Periscope - Rotatable Prism Stalk Entity & Friction-Driven Angular Physics
 */
(function (FP) {
  function normalizeAngle(rad) {
    let a = rad % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return a;
  }

  function shortestAngleDiff(from, to) {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  class PrismStalk {
    constructor(config) {
      this.id = config.id || 1;
      this.x = config.x;
      this.y = config.y;
      this.angle = normalizeAngle(((config.angleDeg || 0) * Math.PI) / 180);
      this.initialAngle = this.angle;
      this.angularVelocity = 0;
      this.radius = config.radius || 22;
      this.hitRadius = 42;
      this.selected = false;
      this.hovered = false;
      this.isLit = false;
      this.bobPhase = Math.random() * Math.PI * 2;
    }

    reset() {
      this.angle = this.initialAngle;
      this.angularVelocity = 0;
      this.isLit = false;
    }

    getNormal() {
      return {
        x: Math.cos(this.angle),
        y: Math.sin(this.angle),
      };
    }

    getAngleDegrees() {
      return Math.round((normalizeAngle(this.angle) * 180) / Math.PI) % 360;
    }

    aimAtPoint(px, py, dt, frictionState) {
      const targetAngle = Math.atan2(py - this.y, px - this.x);
      const diff = shortestAngleDiff(this.angle, targetAngle);
      const maxStep = frictionState === FP.CONFIG.FRICTION_STATES.HIGH ? 6.5 * dt : 9.5 * dt;
      const step = Math.max(-maxStep, Math.min(maxStep, diff));
      this.angle = normalizeAngle(this.angle + step);
      this.angularVelocity = dt > 0 ? step / dt : 0;
      if (frictionState === FP.CONFIG.FRICTION_STATES.HIGH) {
        this.angularVelocity *= 0.25;
      }
    }

    update(dt, inputDir, frictionState, isBeingDragged) {
      this.bobPhase += dt * 1.8;
      const isZero = frictionState === FP.CONFIG.FRICTION_STATES.ZERO;

      if (!isBeingDragged) {
        if (this.selected && inputDir !== 0) {
          if (isZero) {
            this.angularVelocity += inputDir * 4.8 * dt;
            const maxVel = 2.8;
            this.angularVelocity = Math.max(-maxVel, Math.min(maxVel, this.angularVelocity));
          } else {
            this.angularVelocity = inputDir * 1.28;
          }
        } else {
          if (isZero) {
            // Very low angular drag: prism keeps coasting smoothly
            this.angularVelocity *= Math.exp(-0.22 * dt);
            if (Math.abs(this.angularVelocity) < 0.01) this.angularVelocity = 0;
          } else {
            // High friction: immediate precision lock
            this.angularVelocity = 0;
          }
        }
        this.angle = normalizeAngle(this.angle + this.angularVelocity * dt);
      }
    }

    containsPoint(px, py) {
      const dx = px - this.x;
      const dy = py - this.y;
      return dx * dx + dy * dy <= this.hitRadius * this.hitRadius;
    }

    render(ctx, frictionState) {
      const bobY = Math.sin(this.bobPhase) * 2.2;
      const cx = this.x;
      const cy = this.y + bobY;
      const isZero = frictionState === FP.CONFIG.FRICTION_STATES.ZERO;

      ctx.save();

      // Floating glacier-floe pedestal base
      ctx.beginPath();
      ctx.ellipse(cx, cy + 5, 31, 24, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Selection / hover outer dial ring
      if (this.selected || this.hovered) {
        ctx.beginPath();
        ctx.arc(cx, cy, 35, 0, Math.PI * 2);
        ctx.strokeStyle = this.selected
          ? isZero
            ? 'rgba(56, 189, 248, 0.95)'
            : 'rgba(251, 191, 36, 0.95)'
          : 'rgba(224, 242, 254, 0.45)';
        ctx.lineWidth = this.selected ? 2.5 : 1.5;
        ctx.setLineDash(this.selected ? [6, 4] : [3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Periscope turret housing
      ctx.beginPath();
      ctx.arc(cx, cy, this.radius, 0, Math.PI * 2);
      const bodyGrad = ctx.createRadialGradient(cx - 5, cy - 6, 3, cx, cy, this.radius);
      bodyGrad.addColorStop(0, this.isLit ? '#26618f' : '#1b4568');
      bodyGrad.addColorStop(1, '#091f34');
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = this.isLit ? '#67e8f9' : 'rgba(143, 208, 242, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Mirror plane & normal guide
      const nx = Math.cos(this.angle);
      const ny = Math.sin(this.angle);
      const tx = -ny;
      const ty = nx;
      const halfMirror = 19;

      // Mirror crystal slab
      ctx.save();
      ctx.strokeStyle = this.isLit ? '#ffffff' : '#bae6fd';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.shadowColor = this.isLit ? '#38bdf8' : 'transparent';
      ctx.shadowBlur = this.isLit ? 12 : 0;
      ctx.beginPath();
      ctx.moveTo(cx - tx * halfMirror, cy - ty * halfMirror);
      ctx.lineTo(cx + tx * halfMirror, cy + ty * halfMirror);
      ctx.stroke();
      ctx.restore();

      // Subtle normal vector pointer
      ctx.strokeStyle = this.selected ? '#fbbf24' : 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + nx * 16, cy + ny * 16);
      ctx.stroke();

      // Prism ID tag
      ctx.fillStyle = '#eaf8ff';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`P${this.id}`, cx, cy - 30);

      ctx.restore();
    }
  }

  FP.PrismStalk = PrismStalk;
})((window.FjordPeriscope = window.FjordPeriscope || {}));
