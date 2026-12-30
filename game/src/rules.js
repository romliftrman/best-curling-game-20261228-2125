// Curling rules: who is counting, what an end is worth, guard protection.
import { SHEET, MATCH, dist } from './config.js';

export function distToButton(s) { return dist(s.x, s.y, SHEET.teeX, SHEET.centreY); }
export function inHouse(s) { return s.live && distToButton(s) <= SHEET.houseR[0] + SHEET.stoneR; }
export function isGuard(s) {
  return s.live && s.x > SHEET.hogX && s.x < SHEET.teeX - SHEET.houseR[0] && Math.abs(s.y - SHEET.centreY) < 1.5;
}
// Stones in the house, closest first.
export function countingOrder(stones) {
  return stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
}
// { team, points } for the end as it stands; team -1 when blank.
export function scoreEnd(stones) {
  const order = countingOrder(stones);
  if (!order.length) return { team: -1, points: 0 };
  const winner = order[0].team;
  let points = 0;
  for (const s of order) { if (s.team === winner) points++; else break; }
  return { team: winner, points };
}
export function shotStone(stones) { const o = countingOrder(stones); return o.length ? o[0] : null; }
// Free guard zone: before the 6th stone of the end, an opponent guard that
// is removed (or knocked out of play) is restored and the thrown stone goes.
export function guardProtected(stonesBefore, thrownCount) {
  if (thrownCount >= MATCH.freeGuardUntil) return [];
  return stonesBefore.filter(isGuard).map(s => s.id);
}
export function hogViolation(thrown, touched) {
  return thrown.live && !touched && thrown.x + SHEET.stoneR < SHEET.hogX;
}
export function endSummary(stones) {
  const sc = scoreEnd(stones);
  const inPlay = stones.filter(s => s.live).length;
  const guards = stones.filter(isGuard).length;
  return { ...sc, inPlay, guards, shot: shotStone(stones) };
}
