/**
 * G0921: Fjord Periscope - Collision Detection, Safe Corridor Detection & Obstacles
 */
(function (FP) {
  function distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const l2 = distSq(x1, y1, x2, y2);
    if (l2 < 1e-8) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    const projX = x1 + t * (x2 - x1);
    const projY = y1 + t * (y2 - y1);
    return Math.hypot(px - projX, py - projY);
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const cross = (p1x, p1y, p2x, p2y, p3x, p3y) =>
      (p2x - p1x) * (p3y - p1y) - (p2y - p1y) * (p3x - p1x);
    const d1 = cross(cx, cy, dx, dy, ax, ay);
    const d2 = cross(cx, cy, dx, dy, bx, by);
    const d3 = cross(ax, ay, bx, by, cx, cy);
    const d4 = cross(ax, ay, bx, by, dx, dy);

    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
      return true;
    }
    return false;
  }

  function segmentToSegmentDistance(ax, ay, bx, by, cx, cy, dx, dy) {
    if (segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) return 0;
    return Math.min(
      pointToSegmentDistance(ax, ay, cx, cy, dx, dy),
      pointToSegmentDistance(bx, by, cx, cy, dx, dy),
      pointToSegmentDistance(cx, cy, ax, ay, bx, by),
      pointToSegmentDistance(dx, dy, ax, ay, bx, by)
    );
  }

  function circleIntersectsRect(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    return distSq(cx, cy, closestX, closestY) <= r * r;
  }

  function pointInPolygon(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x;
      const yi = pts[i].y;
      const xj = pts[j].x;
      const yj = pts[j].y;
      const intersect =
        yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function circleIntersectsPolygon(cx, cy, r, pts) {
    if (!pts || pts.length < 3) return false;
    if (pointInPolygon(cx, cy, pts)) return true;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (pointToSegmentDistance(cx, cy, a.x, a.y, b.x, b.y) <= r) {
        return true;
      }
    }
    return false;
  }

  function circleIntersectsCircle(x1, y1, r1, x2, y2, r2) {
    return distSq(x1, y1, x2, y2) <= (r1 + r2) * (r1 + r2);
  }

  /**
   * Evaluates which safe corridor segments are illuminated by the traced beam.
   */
  function updateCorridorIllumination(corridors, beamSegments) {
    if (!corridors || !corridors.length) return;
    for (const c of corridors) {
      const sx = c.sensorX !== undefined ? c.sensorX : (c.x1 + c.x2) * 0.5;
      const sy = c.sensorY !== undefined ? c.sensorY : (c.y1 + c.y2) * 0.5;
      const sensorRadius = c.sensorRadius || 28;
      let lit = false;

      for (const seg of beamSegments) {
        if (pointToSegmentDistance(sx, sy, seg.x1, seg.y1, seg.x2, seg.y2) <= sensorRadius) {
          lit = true;
          break;
        }
        if (
          c.allowAlongCorridor !== false &&
          segmentToSegmentDistance(c.x1, c.y1, c.x2, c.y2, seg.x1, seg.y1, seg.x2, seg.y2) <=
            (c.width || 44) * 0.32
        ) {
          lit = true;
          break;
        }
      }
      c.isLit = lit;
    }
  }

  function isPointInLitCorridor(px, py, corridors) {
    if (!corridors) return false;
    for (const c of corridors) {
      if (!c.isLit) continue;
      const halfW = (c.width || 46) * 0.55;
      if (pointToSegmentDistance(px, py, c.x1, c.y1, c.x2, c.y2) <= halfW) {
        return true;
      }
    }
    return false;
  }

  function checkRigObstacleCollision(rig, obstacles) {
    for (const obs of obstacles || []) {
      const hit = obs.points
        ? circleIntersectsPolygon(rig.x, rig.y, rig.radius, obs.points)
        : circleIntersectsRect(rig.x, rig.y, rig.radius, obs);
      if (hit) return obs;
    }
    return null;
  }

  function renderObstacles(ctx, obstacles) {
    if (!obstacles || !obstacles.length) return;
    ctx.save();
    for (const obs of obstacles) {
      ctx.beginPath();
      if (obs.points) {
        obs.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
      } else {
        ctx.roundRect
          ? ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8)
          : ctx.rect(obs.x, obs.y, obs.w, obs.h);
      }

      const grad = obs.points
        ? ctx.createLinearGradient(0, 0, 0, FP.CONFIG.LOGICAL_HEIGHT)
        : ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
      grad.addColorStop(0, '#c8ecff');
      grad.addColorStop(0.45, '#5b9ec4');
      grad.addColorStop(1, '#1d4c6e');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(224, 247, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderCorridors(ctx, corridors, time) {
    if (!corridors || !corridors.length) return;
    ctx.save();
    for (const c of corridors) {
      const w = c.width || 44;
      const sx = c.sensorX !== undefined ? c.sensorX : (c.x1 + c.x2) * 0.5;
      const sy = c.sensorY !== undefined ? c.sensorY : (c.y1 + c.y2) * 0.5;

      // Channel lane corridor
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x1, c.y1);
      ctx.lineTo(c.x2, c.y2);
      ctx.strokeStyle = c.isLit
        ? 'rgba(45, 212, 191, 0.24)'
        : 'rgba(148, 197, 224, 0.08)';
      ctx.lineWidth = w;
      ctx.stroke();

      // Dashed guide line
      ctx.beginPath();
      ctx.moveTo(c.x1, c.y1);
      ctx.lineTo(c.x2, c.y2);
      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = c.isLit ? -time * 36 : 0;
      ctx.strokeStyle = c.isLit
        ? 'rgba(94, 234, 212, 0.85)'
        : 'rgba(148, 197, 224, 0.28)';
      ctx.lineWidth = c.isLit ? 2.8 : 1.6;
      ctx.stroke();
      ctx.setLineDash([]);

      // Corridor optical relay buoy
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.fillStyle = c.isLit ? '#2dd4bf' : '#163a59';
      ctx.fill();
      ctx.strokeStyle = c.isLit ? '#ccfbf1' : 'rgba(143, 208, 242, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  FP.Physics = {
    distSq,
    pointToSegmentDistance,
    segmentsIntersect,
    segmentToSegmentDistance,
    circleIntersectsRect,
    circleIntersectsPolygon,
    circleIntersectsCircle,
    updateCorridorIllumination,
    isPointInLitCorridor,
    checkRigObstacleCollision,
    renderObstacles,
    renderCorridors,
  };
})((window.FjordPeriscope = window.FjordPeriscope || {}));
