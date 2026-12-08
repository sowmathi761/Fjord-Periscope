/**
 * G0921: Fjord Periscope - Polar Glacier Background, Animated Water & Snow Particles
 */
(function (FP) {
  const THEMES = {
    1: {
      skyTop: '#0b2944',
      skyBottom: '#123e61',
      waterTop: '#07223a',
      waterBottom: '#041322',
      auroraAlpha: 0.18,
      snowCount: 55,
      windX: -18,
    },
    2: {
      skyTop: '#081f38',
      skyBottom: '#0e3052',
      waterTop: '#061b30',
      waterBottom: '#030e1b',
      auroraAlpha: 0.28,
      snowCount: 75,
      windX: -28,
    },
    3: {
      skyTop: '#051528',
      skyBottom: '#0a2540',
      waterTop: '#041425',
      waterBottom: '#020a14',
      auroraAlpha: 0.36,
      snowCount: 95,
      windX: -38,
    },
    4: {
      skyTop: '#040e1f',
      skyBottom: '#0b1e3b',
      waterTop: '#031020',
      waterBottom: '#010710',
      auroraAlpha: 0.55,
      snowCount: 135,
      windX: -62,
    },
  };

  class Environment {
    constructor() {
      this.time = 0;
      this.levelNumber = 1;
      this.frictionState = FP.CONFIG.FRICTION_STATES.HIGH;
      this.particles = [];
      this.glints = [];
      this.initParticles(90);
      this.initWaterGlints(36);
    }

    setTheme(levelNumber) {
      this.levelNumber = levelNumber || 1;
      const theme = THEMES[this.levelNumber] || THEMES[1];
      this.initParticles(theme.snowCount);
    }

    setFrictionState(state) {
      this.frictionState = state;
    }

    initParticles(count) {
      const w = FP.CONFIG.LOGICAL_WIDTH;
      const h = FP.CONFIG.LOGICAL_HEIGHT;
      this.particles = [];
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.8 + Math.random() * 2.2,
          speedY: 18 + Math.random() * 34,
          driftPhase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.6,
        });
      }
    }

    initWaterGlints(count) {
      const w = FP.CONFIG.LOGICAL_WIDTH;
      const h = FP.CONFIG.LOGICAL_HEIGHT;
      this.glints = [];
      for (let i = 0; i < count; i++) {
        this.glints.push({
          x: Math.random() * w,
          y: 90 + Math.random() * (h - 140),
          len: 24 + Math.random() * 68,
          speed: 10 + Math.random() * 22,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    update(dt) {
      this.time += dt;
      const w = FP.CONFIG.LOGICAL_WIDTH;
      const h = FP.CONFIG.LOGICAL_HEIGHT;
      const theme = THEMES[this.levelNumber] || THEMES[1];
      const windMultiplier =
        this.frictionState === FP.CONFIG.FRICTION_STATES.ZERO ? 1.25 : 0.9;

      for (const p of this.particles) {
        p.x += (theme.windX * windMultiplier + Math.sin(this.time * 1.4 + p.driftPhase) * 12) * dt;
        p.y += p.speedY * dt;
        if (p.y > h + 6) {
          p.y = -6;
          p.x = Math.random() * w;
        }
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;
      }

      for (const g of this.glints) {
        g.x += g.speed * (this.frictionState === FP.CONFIG.FRICTION_STATES.ZERO ? 1.6 : 0.7) * dt;
        if (g.x > w + 80) {
          g.x = -g.len - 20;
          g.y = 90 + Math.random() * (h - 140);
        }
      }
    }

    render(ctx, w, h) {
      const theme = THEMES[this.levelNumber] || THEMES[1];

      // Deep polar sky / fjord water gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, theme.skyTop);
      bgGrad.addColorStop(0.18, theme.skyBottom);
      bgGrad.addColorStop(0.24, theme.waterTop);
      bgGrad.addColorStop(1, theme.waterBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      this.renderAurora(ctx, w, theme.auroraAlpha);
      this.renderDistantGlaciers(ctx, w);
      this.renderWaterRipples(ctx, w, h);
      this.renderFrictionOverlay(ctx, w, h);
    }

    renderAurora(ctx, w, alpha) {
      ctx.save();
      for (let band = 0; band < 2; band++) {
        ctx.beginPath();
        const baseY = 44 + band * 26;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 40) {
          const wave =
            Math.sin(x * 0.006 + this.time * (0.6 + band * 0.25) + band) * 16 +
            Math.cos(x * 0.014 - this.time * 0.4) * 8;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(w, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, 0, w, 120);
        grad.addColorStop(0, `rgba(45, 212, 191, ${alpha * 0.65})`);
        grad.addColorStop(0.5, `rgba(56, 189, 248, ${alpha})`);
        grad.addColorStop(1, `rgba(129, 140, 248, ${alpha * 0.55})`);
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.restore();
    }

    renderDistantGlaciers(ctx, w) {
      ctx.save();
      const peaks = [
        [0, 126], [85, 72], [175, 114], [270, 56], [380, 118],
        [490, 68], [610, 120], [720, 50], [840, 108], [960, 62],
        [1080, 116], [1200, 74], [1200, 145], [0, 145],
      ];
      ctx.beginPath();
      peaks.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      const ridgeGrad = ctx.createLinearGradient(0, 48, 0, 145);
      ridgeGrad.addColorStop(0, 'rgba(190, 234, 255, 0.22)');
      ridgeGrad.addColorStop(1, 'rgba(13, 45, 74, 0.42)');
      ctx.fillStyle = ridgeGrad;
      ctx.fill();

      // Subtle shoreline shimmer
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 145);
      ctx.lineTo(w, 145);
      ctx.stroke();
      ctx.restore();
    }

    renderWaterRipples(ctx, w, h) {
      ctx.save();
      // Subtle current grid lines
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.055)';
      ctx.lineWidth = 1;
      for (let y = 175; y < h; y += 56) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 60) {
          const offset = Math.sin(x * 0.012 + this.time * 1.1 + y * 0.03) * 4;
          if (x === 0) ctx.moveTo(x, y + offset);
          else ctx.lineTo(x, y + offset);
        }
        ctx.stroke();
      }

      // Specular glints
      for (const g of this.glints) {
        const pulse = 0.08 + 0.08 * Math.sin(this.time * 2 + g.phase);
        ctx.strokeStyle = `rgba(186, 230, 253, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(g.x + g.len, g.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    renderFrictionOverlay(ctx, w, h) {
      ctx.save();
      const isZero = this.frictionState === FP.CONFIG.FRICTION_STATES.ZERO;
      ctx.strokeStyle = isZero
        ? 'rgba(56, 189, 248, 0.22)'
        : 'rgba(251, 191, 36, 0.14)';
      ctx.lineWidth = isZero ? 4 : 2;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.restore();
    }

    renderSnow(ctx) {
      ctx.save();
      for (const p of this.particles) {
        ctx.fillStyle = `rgba(232, 248, 255, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  FP.Environment = Environment;
})((window.FjordPeriscope = window.FjordPeriscope || {}));
