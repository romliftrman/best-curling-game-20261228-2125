// The Glacier skip: plans by simulating candidate deliveries and scoring
// the house each one leaves, the same physics the player throws with.
import { SHEET, clamp } from './config.js';
import { simulate } from './physics.js';
import { scoreEnd, countingOrder, distToButton, inHouse, isGuard } from './rules.js';

function valueFor(stones, team, lastStone) {
  const sc = scoreEnd(stones);
  let v = 0;
  if (sc.team === team) v += sc.points * 10;
  else if (sc.team === 1 - team) v -= sc.points * 10;
  const order = countingOrder(stones);
  order.forEach((s, i) => {
    const w = (order.length - i) * 0.55;
    v += s.team === team ? w : -w;
    if (s.team === team && distToButton(s) < 0.35) v += 2.2; // buried on the button
  });
  for (const s of stones) {
    if (!s.live) continue;
    if (isGuard(s)) v += s.team === team ? 1.1 : -1.1;
    if (s.team === team && inHouse(s)) v += 0.4;
  }
  if (lastStone && sc.team === 1 - team) v -= 6; // never give up the steal cheap
  return v;
}

export function planShot(state, skill) {
  const team = state.turn;
  const lastStone = state.thrownThisEnd === 15;
  const base = valueFor(state.stones, team, lastStone);
  const candidates = [];
  const speeds = [2.72, 2.82, 2.92, 3.00, 3.09, 3.20, 3.40, 3.66, 3.95, 4.32];
  for (const speed of speeds) {
    for (let a = -0.028; a <= 0.028; a += 0.004) {
      for (const spin of [-1, 1]) {
        candidates.push({ team, speed, angle: a, spin, sweep: 0.35 });
      }
    }
  }
  let best = null;
  for (const c of candidates) {
    const { stones } = simulate(state.stones, state.ice, c);
    const v = valueFor(stones, team, lastStone);
    if (!best || v > best.v) best = { ...c, v };
  }
  // Human error: the skip is good, not perfect. Skill 0..1 tightens the miss.
  const err = (1 - skill) * 0.011;
  const delivery = {
    team,
    speed: best.speed * (1 + (Math.random() * 2 - 1) * err * 1.6),
    angle: best.angle + (Math.random() * 2 - 1) * err,
    spin: best.spin,
    sweep: clamp(0.3 + skill * 0.5, 0, 0.85),
  };
  const call = best.speed > 3.5 ? 'TAKEOUT' : best.speed < 2.88 ? 'GUARD' : 'DRAW';
  return { delivery, call, gain: best.v - base };
}
