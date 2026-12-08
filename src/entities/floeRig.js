/**
 * G0921: Fjord Periscope - Player Glacier-Floe Periscope Rig Entity
 */
(function (FP) {
  class FloeRig {
    constructor(startPos) {
      this.startX = startPos ? startPos.x : 100;
      this.startY = startPos ? startPos.y : 360;
      this.x = this.startX;
      this.y = this.startY;
      this.vx = 0;
      this.vy = 0;
      this.radius = 16;
      this.heading = 0;
      this.corridorIndex = 0;
      this.shielded = false;
      this.wakeTime = 0;
    }

    reset(startPos) {
      if (startPos) {
        this.startX = startPos.x;
        this.startY = startPos.y;
      }
      this.x = this.startX;
      this.y = this.startY;
      this.vx = 0;
      this.vy = 0;
      this.heading = 0;
      this.corridorIndex = 0;
      this.shielded = false;
    }

    update(dt, corridors, effectiveFriction) {
      this.wakeTime += dt;
      const isZero = effectiveFriction === FP.CONFIG.FRICTION_STATES.ZERO;
      this.shielded = FP.Physics
        ? FP.Physics.isPointInLitCorridor(this.x, this.y, corridors)
        : false;

      if (!corridors || !corridors.length) return;

      // Advance corridor index when close to current corridor end
      while (this.corridorIndex < corridors.length - 1) {
        const current = corridors[this.corridorIndex];
        const distToEnd = Math.hypot(current.x2 - this.x, current.y2 - this.y);
        if (distToEnd < 18) {
          this.corridorIndex += 1;
        } else {
          break;
        }
      }

      const activeCorridor = corridors[this.corridorIndex];
      const tx = activeCorridor.x2 - this.x;
      const ty = activeCorridor.y2 - this.y;
      const dist = Math.hypot(tx, ty);

      if (dist > 1) {
        this.heading = Math.atan2(ty, tx);
      }

      if (isZero) {
        if (activeCorridor.isLit && dist > 2) {
          // Glide smoothly along the revealed safe corridor
          const nx = tx / dist;
          const ny = ty / dist;
          const accel = 320;
          this.vx += nx * accel * dt;
          this.vy += ny * accel * dt;
          const maxSpeed = 155;
          const speed = Math.hypot(this.vx, this.vy);
          if (speed > maxSpeed) {
            this.vx = (this.vx / speed) * maxSpeed;
            this.vy = (this.vy / speed) * maxSpeed;
          }
        } else {
          // Corridor ahead is unlit: glide with low water drag
          const drag = Math.exp(-1.8 * dt);
          this.vx *= drag;
          this.vy *= drag;
        }
      } else {
        // High friction anchor brakes immediately
        const brake = Math.exp(-14 * dt);
        this.vx *= brake;
        this.vy *= brake;
        if (Math.hypot(this.vx, this.vy) < 2) {
          this.vx = 0;
          this.vy = 0;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Clamp to fjord bounds
      this.x = Math.max(this.radius, Math.min(FP.CONFIG.LOGICAL_WIDTH - this.radius, this.x));
      this.y = Math.max(this.radius, Math.min(FP.CONFIG.LOGICAL_HEIGHT - this.radius, this.y));
    }

    render(ctx, effectiveFriction) {
      const isZero = effectiveFriction === FP.CONFIG.FRICTION_STATES.ZERO;
      const speed = Math.hypot(this.vx, this.vy);

      ctx.save();
      ctx.translate(this.x, this.y);

      // Optical shield halo when inside an illuminated safe corridor
      if (this.shielded) {
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(45, 212, 191, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Water wake when gliding
      if (speed > 14) {
        ctx.save();
        ctx.rotate(this.heading);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, -6);
        ctx.lineTo(-28 - Math.sin(this.wakeTime * 10) * 4, -12);
        ctx.moveTo(-14, 6);
        ctx.lineTo(-28 - Math.cos(this.wakeTime * 10) * 4, 12);
        ctx.stroke();
        ctx.restore();
      }

      // Hexagonal glacier-floe raft
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.25;
        const r = this.radius + 3;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = isZero ? '#b7ecff' : '#d8f1ff';
      ctx.fill();
      ctx.strokeStyle = isZero ? '#38bdf8' : '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Central periscope rig turret
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = '#0c2c4a';
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Forward direction chevron
      ctx.rotate(this.heading);
      ctx.fillStyle = isZero ? '#38bdf8' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(4, -4);
      ctx.lineTo(4, 4);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  FP.FloeRig = FloeRig;
})((window.FjordPeriscope = window.FjordPeriscope || {}));
