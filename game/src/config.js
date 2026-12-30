// BUTTON & BROOM — sheet geometry, teams and tuning, in metres of ice.
export const SHEET = {
  length: 45.7,          // hack to back board, a real sheet
  width: 5.0,
  hackX: 2.2,            // where a delivered stone starts
  teeX: 38.4,            // centre of the house
  hogX: 31.1,            // far hog line: a stone must fully cross it
  backX: 40.2,           // back line
  centreY: 2.5,
  houseR: [1.83, 1.22, 0.61, 0.15], // 12ft, 8ft, 4ft, button
  stoneR: 0.145,
};
export const TEAMS = [
  { id: 0, name: 'EMBER', short: 'EMB', stone: '#d8432f', dark: '#8f2415', light: '#ffb59d', broom: '#ff7a4d' },
  { id: 1, name: 'GLACIER', short: 'GLA', stone: '#2456c8', dark: '#122f73', light: '#a9c6ff', broom: '#5f9dff' },
];
export const MATCH = { ends: 8, stonesPerEnd: 8, freeGuardUntil: 5 };
export const ICE_READS = [
  { name: 'KEEN', note: 'fast ice, stones run long', friction: 0.112, curl: 0.0062 },
  { name: 'HONEST', note: 'true ice, weight is weight', friction: 0.124, curl: 0.0076 },
  { name: 'HEAVY', note: 'slow ice, sweep or stop short', friction: 0.138, curl: 0.0092 },
];
export const SHOT_CALLS = [
  { id: 'draw', name: 'DRAW', hint: 'slide it into the house and sit' },
  { id: 'guard', name: 'GUARD', hint: 'park it in front of the house' },
  { id: 'takeout', name: 'TAKEOUT', hint: 'hit weight: remove their stone' },
  { id: 'freeze', name: 'FREEZE', hint: 'stop touching their shot stone' },
];
export const WEIGHTS = [
  { id: 'guard', label: 'GUARD WEIGHT', speed: 2.81 },
  { id: 'draw', label: 'DRAW WEIGHT', speed: 3.00 },
  { id: 'control', label: 'CONTROL', speed: 3.22 },
  { id: 'hit', label: 'HIT WEIGHT', speed: 3.95 },
  { id: 'peel', label: 'PEEL', speed: 4.55 },
];
export function iceForEnd(end) { return ICE_READS[(end - 1) % ICE_READS.length]; }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
