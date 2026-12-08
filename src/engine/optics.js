/**
 * G0921: Fjord Periscope - 2D Raycasting & Law-of-Reflection Light Optics Engine
 */
(function (FP) {
  function normalize(vx, vy) {
    const len = Math.hypot(vx, vy);
    if (len < 1e-8) return { x: 1, y: 0 };
    return { x: vx / len, y: vy / len };
  }

  function reflect(dx, dy, nx, ny) {
    let alignedNx = nx;
    let alignedNy = ny;
    let dot = dx * alignedNx + dy * alignedNy;
    if (dot > 0) {
      alignedNx = -alignedNx;
      alignedNy = -alignedNy;
      dot = -dot;
    }
    return normalize(dx - 2 * dot * alignedNx, dy - 2 * dot * alignedNy);
  }

  function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
    const ocx = ox - cx;
    const ocy = oy - cy;
    const b = ocx * dx + ocy * dy;
    const c = ocx * ocx + ocy * ocy - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const sqrtDisc = Math.sqrt(disc);
    let t = -b - sqrtDisc;
    if (t <= 2) {
      t = -b + sqrtDisc;
    }
    if (t <= 2) return null;
    return {
      t,
      x: ox + dx * t,
      y: oy + dy * t,
    };
  }

  function intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2) {
    const sx = x2 - x1;
    const sy = y2 - y1;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-8) return null;
    const qpx = x1 - ox;
    const qpy = y1 - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t > 1.5 && u >= 0 && u <= 1) {
      return {
        t,
        u,
        x: ox + dx * t,
        y: oy + dy * t,
      };
    }
    return null;
  }

  function intersectRayRect(ox, oy, dx, dy, rect) {
    const edges = [
      [rect.x, rect.y, rect.x + rect.w, rect.y],
      [rect.x + rect.w, rect.y, rect.x + rect.w, rect.y + rect.h],
      [rect.x + rect.w, rect.y + rect.h, rect.x, rect.y + rect.h],
      [rect.x, rect.y + rect.h, rect.x, rect.y],
    ];
    let best = null;
    for (const [x1, y1, x2, y2] of edges) {
      const hit = intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2);
      if (hit && (!best || hit.t < best.t)) {
        best = hit;
      }
    }
    return best;
  }

  function intersectRayPolygon(ox, oy, dx, dy, points) {
    let best = null;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const hit = intersectRaySegment(ox, oy, dx, dy, a.x, a.y, b.x, b.y);
      if (hit && (!best || hit.t < best.t)) {
        best = hit;
      }
    }
    return best;
  }

  function intersectRayBounds(ox, oy, dx, dy, w, h) {
    const edges = [
      [0, 0, w, 0],
      [w, 0, w, h],
      [w, h, 0, h],
      [0, h, 0, 0],
    ];
    let best = null;
    for (const [x1, y1, x2, y2] of edges) {
      const hit = intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2);
      if (hit && (!best || hit.t < best.t)) {
        best = hit;
      }
    }
    return best || { t: 1600, x: ox + dx * 1600, y: oy + dy * 1600 };
  }

  class OpticsEngine {
    constructor() {
      this.pulseTime = 0;
    }

    update(dt) {
      this.pulseTime += dt;
    }

    trace(params) {
      const {
        emitter,
        prisms = [],
        fixedMirrors = [],
        obstacles = [],
        icebergs = [],
        beacon = null,
        width = FP.CONFIG.LOGICAL_WIDTH,
        height = FP.CONFIG.LOGICAL_HEIGHT,
        maxBounces = FP.CONFIG.MAX_LIGHT_BOUNCES,
      } = params;

      for (const p of prisms) p.isLit = false;

      const segments = [];
      if (!emitter) {
        return { segments, hitBeacon: false };
      }

      const initAngle = ((emitter.angleDeg || 0) * Math.PI) / 180;
      let ox = emitter.x;
      let oy = emitter.y;
      let dir = normalize(Math.cos(initAngle), Math.sin(initAngle));
      let lastReflector = null;
      let hitBeacon = false;

      for (let bounce = 0; bounce <= maxBounces; bounce++) {
        let closest = null;

        // 1. Bounds
        const boundHit = intersectRayBounds(ox, oy, dir.x, dir.y, width, height);
        closest = { type: 'BOUND', t: boundHit.t, x: boundHit.x, y: boundHit.y };

        // 2. Stationary glacier obstacles
        for (const obs of obstacles) {
          const hit = obs.points
            ? intersectRayPolygon(ox, oy, dir.x, dir.y, obs.points)
            : intersectRayRect(ox, oy, dir.x, dir.y, obs);
          if (hit && hit.t < closest.t) {
            closest = { type: 'OBSTACLE', t: hit.t, x: hit.x, y: hit.y };
          }
        }

        // 3. Moving calving icebergs
        for (const berg of icebergs) {
          const hit = berg.getPolygon
            ? intersectRayPolygon(ox, oy, dir.x, dir.y, berg.getPolygon())
            : intersectRayCircle(ox, oy, dir.x, dir.y, berg.x, berg.y, berg.radius);
          if (hit && hit.t < closest.t) {
            closest = { type: 'ICEBERG', t: hit.t, x: hit.x, y: hit.y };
          }
        }

        // 4. Exit beacon
        if (beacon) {
          const hit = intersectRayCircle(
            ox,
            oy,
            dir.x,
            dir.y,
            beacon.x,
            beacon.y,
            beacon.radius || 22
          );
          if (hit && hit.t < closest.t) {
            closest = { type: 'BEACON', t: hit.t, x: hit.x, y: hit.y };
          }
        }

        // 5. Rotatable Prism Stalks
        for (const prism of prisms) {
          if (prism === lastReflector) continue;
          const hit = intersectRayCircle(
            ox,
            oy,
            dir.x,
            dir.y,
            prism.x,
            prism.y,
            prism.radius || 22
          );
          if (hit && hit.t < closest.t) {
            closest = {
              type: 'PRISM',
              t: hit.t,
              x: prism.x,
              y: prism.y,
              entity: prism,
            };
          }
        }

        // 6. Fixed Crystal Reflectors
        for (const mirror of fixedMirrors) {
          if (mirror === lastReflector) continue;
          const rad = ((mirror.angleDeg || 0) * Math.PI) / 180;
          const half = (mirror.length || 52) * 0.5;
          const nx = Math.cos(rad);
          const ny = Math.sin(rad);
          const tx = -ny;
          const ty = nx;
          const hit = intersectRaySegment(
            ox,
            oy,
            dir.x,
            dir.y,
            mirror.x - tx * half,
            mirror.y - ty * half,
            mirror.x + tx * half,
            mirror.y + ty * half
          );
          if (hit && hit.t < closest.t) {
            closest = {
              type: 'MIRROR',
              t: hit.t,
              x: hit.x,
              y: hit.y,
              nx,
              ny,
              entity: mirror,
            };
          }
        }

        segments.push({
          x1: ox,
          y1: oy,
          x2: closest.x,
          y2: closest.y,
          hitType: closest.type,
        });

        if (closest.type === 'BEACON') {
          hitBeacon = true;
          break;
        }
        if (closest.type === 'PRISM') {
          const prism = closest.entity;
          prism.isLit = true;
          const normal = prism.getNormal();
          dir = reflect(dir.x, dir.y, normal.x, normal.y);
          ox = prism.x;
          oy = prism.y;
          lastReflector = prism;
        } else if (closest.type === 'MIRROR') {
          dir = reflect(dir.x, dir.y, closest.nx, closest.ny);
          ox = closest.x;
          oy = closest.y;
          lastReflector = closest.entity;
        } else {
          break;
        }
      }

      return { segments, hitBeacon };
    }

    renderEmitter(ctx, emitter) {
      if (!emitter) return;
      const rad = ((emitter.angleDeg || 0) * Math.PI) / 180;
      ctx.save();
      ctx.translate(emitter.x, emitter.y);

      // Ice mount base
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(13, 45, 74, 0.9)';
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Rotating barrel
      ctx.rotate(rad);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(4, -7, 22, 14);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(4, -7, 22, 14);

      // Core lens
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#e0faff';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.restore();
    }

    renderFixedMirrors(ctx, fixedMirrors) {
      if (!fixedMirrors || !fixedMirrors.length) return;
      for (const m of fixedMirrors) {
        const rad = ((m.angleDeg || 0) * Math.PI) / 180;
        const half = (m.length || 52) * 0.5;
        const tx = -Math.sin(rad);
        const ty = Math.cos(rad);
        ctx.save();
        // Backing glacier bracket
        ctx.strokeStyle = '#1e4b70';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x - tx * (half + 4), m.y - ty * (half + 4));
        ctx.lineTo(m.x + tx * (half + 4), m.y + ty * (half + 4));
        ctx.stroke();

        // Reflective crystal surface
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 4.5;
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(m.x - tx * half, m.y - ty * half);
        ctx.lineTo(m.x + tx * half, m.y + ty * half);
        ctx.stroke();
        ctx.restore();
      }
    }

    renderBeams(ctx, traceResult) {
      if (!traceResult || !traceResult.segments.length) return;
      ctx.save();
      ctx.lineCap = 'round';

      for (const seg of traceResult.segments) {
        // Outer glow
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Mid beam
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.65)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Bright core
        ctx.strokeStyle = '#f0fdff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Traveling photon pulse
        const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
        if (len > 30) {
          const offset = (this.pulseTime * 190) % len;
          const u = offset / len;
          const px = seg.x1 + (seg.x2 - seg.x1) * u;
          const py = seg.y1 + (seg.y2 - seg.y1) * u;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Reflection / termination spark
        if (seg.hitType !== 'BOUND') {
          ctx.fillStyle =
            seg.hitType === 'BEACON'
              ? 'rgba(45, 212, 191, 0.9)'
              : 'rgba(186, 230, 253, 0.85)';
          ctx.beginPath();
          ctx.arc(seg.x2, seg.y2, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  FP.OpticsEngine = OpticsEngine;
  FP.OpticsMath = {
    normalize,
    reflect,
    intersectRayCircle,
    intersectRaySegment,
    intersectRayRect,
    intersectRayPolygon,
  };
})((window.FjordPeriscope = window.FjordPeriscope || {}));
