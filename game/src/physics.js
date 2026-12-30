// Stone physics: friction, curl, sweeping and elastic collisions, fixed-step.
import { SHEET, clamp } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28, live: true, thrown: false, id: Math.random().toString(36).slice(2, 8) };
}
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }
export function anyMoving(stones) { return stones.some(s => s.live && speedOf(s) > 0.012); }

// One fixed step. sweep = 0..1 how hard the brooms work in front of the
// moving stone: sweeping cuts friction and holds the line straighter.
export function stepStones(stones, ice, dt, sweep, events) {
  for (const s of stones) {
    if (!s.live) continue;
    const sp = speedOf(s);
    if (sp <= 0.001) { s.vx = 0; s.vy = 0; continue; }
    const swept = s.thrown && sweep > 0 && sp > 0.25;
    const mu = ice.friction * (swept ? 1 - 0.38 * sweep : 1);
    // Curl grows as the stone slows: late break is the whole game.
    const curlAmt = ice.curl * s.spin * clamp(1.15 - sp / 3.2, 0.12, 1) * (swept ? 1 - 0.55 * sweep : 1);
    const px = -s.vy / sp, py = s.vx / sp; // left of travel
    s.vx += px * curlAmt * dt;
    s.vy += py * curlAmt * dt;
    const dec = mu * dt;
    const nsp = Math.max(0, speedOf(s) - dec);
    if (nsp === 0) { s.vx = 0; s.vy = 0; }
    else { const k = nsp / speedOf(s); s.vx *= k; s.vy *= k; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
  }
  // Stone-on-stone: equal masses, restitution 0.92, tangential grip 0.06.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const rel = rvx * nx + rvy * ny;
      if (rel >= 0) continue;
      const imp = -(1 + 0.92) * rel / 2;
      a.vx -= imp * nx; a.vy -= imp * ny;
      b.vx += imp * nx; b.vy += imp * ny;
      const tx = -ny, ty = nx;
      const grip = (rvx * tx + rvy * ty) * 0.05;
      a.vx += grip * tx; a.vy += grip * ty;
      b.vx -= grip * tx; b.vy -= grip * ty;
      if (events) events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: Math.abs(rel) });
    }
  }
  // Boards: a stone touching a side line or past the back line is out.
  for (const s of stones) {
    if (!s.live) continue;
    if (s.y < SHEET.stoneR || s.y > SHEET.width - SHEET.stoneR || s.x > SHEET.backX + SHEET.stoneR || s.x < 0.4) {
      s.live = false;
      if (events) events.push({ type: 'out', x: s.x, y: s.y, team: s.team });
    }
  }
}

// Simulate a delivery to rest without touching the real stones.
// Returns the final stone list (clones) so callers can score the result.
export function simulate(stones, ice, delivery) {
  const sim = stones.filter(s => s.live).map(s => ({ ...s, vx: 0, vy: 0, thrown: false }));
  const thrown = makeStone(delivery.team, SHEET.hackX, SHEET.centreY);
  thrown.vx = Math.cos(delivery.angle) * delivery.speed;
  thrown.vy = Math.sin(delivery.angle) * delivery.speed;
  thrown.spin = delivery.spin;
  thrown.thrown = true;
  sim.push(thrown);
  const dt = 1 / 240;
  for (let t = 0; t < 40; t += dt) {
    stepStones(sim, ice, dt, delivery.sweep || 0, null);
    if (!anyMoving(sim)) break;
  }
  return { stones: sim, thrown };
}

// Where a stone thrown at this weight would stop, for the aim preview.
export function previewPath(stones, ice, delivery) {
  const sim = stones.filter(s => s.live).map(s => ({ ...s, vx: 0, vy: 0, thrown: false }));
  const thrown = makeStone(delivery.team, SHEET.hackX, SHEET.centreY);
  thrown.vx = Math.cos(delivery.angle) * delivery.speed;
  thrown.vy = Math.sin(delivery.angle) * delivery.speed;
  thrown.spin = delivery.spin;
  thrown.thrown = true;
  sim.push(thrown);
  const pts = [{ x: thrown.x, y: thrown.y }];
  const dt = 1 / 120;
  for (let t = 0; t < 40; t += dt) {
    stepStones(sim, ice, dt, delivery.sweep || 0, null);
    if (pts.length === 0 || Math.hypot(thrown.x - pts[pts.length - 1].x, thrown.y - pts[pts.length - 1].y) > 1.1) {
      pts.push({ x: thrown.x, y: thrown.y });
    }
    if (!anyMoving(sim)) break;
  }
  pts.push({ x: thrown.x, y: thrown.y, end: true });
  return pts;
}
