// BUTTON & BROOM — match flow: aim, deliver, sweep, score the end.
import { SHEET, TEAMS, MATCH, SHOT_CALLS, WEIGHTS, iceForEnd, clamp } from './config.js';
import { makeStone, stepStones, anyMoving, speedOf, previewPath, simulate } from './physics.js';
import { scoreEnd, guardProtected, hogViolation, isGuard } from './rules.js';
import { planShot } from './ai.js';
import { drawScene, toIce, VIEW } from './render.js';
import * as snd from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const el = id => document.getElementById(id);

const state = {
  end: 1, hammer: 1, turn: 0, stones: [], thrownThisEnd: 0,
  thrownBy: [0, 0], endScores: [], totals: [0, 0], ice: iceForEnd(1),
  phase: 'aim', stats: { shots: 0, takeouts: 0, draws: 0, sweeps: 0 },
};
const ui = {
  preview: null, aimPoint: { x: SHEET.teeX, y: SHEET.centreY }, trail: [], flashes: [],
  banner: null, sweeping: false, movingStone: null, time: 0,
};
let aim = { speed: 3.00, spin: 1, call: 'draw' };
let delivery = null;      // stone in flight + rule snapshot
let sweepHeld = false;
let lastTs = 0, accumulator = 0;

function log(msg) {
  const box = el('log');
  const line = document.createElement('div');
  line.textContent = msg;
  box.prepend(line);
  while (box.children.length > 5) box.removeChild(box.lastChild);
}
function setBanner(title, sub, ms) {
  ui.banner = { title, sub };
  if (ms) setTimeout(() => { if (ui.banner && ui.banner.title === title) ui.banner = null; }, ms);
}
function currentDelivery() {
  const angle = Math.atan2(ui.aimPoint.y - SHEET.centreY, ui.aimPoint.x - SHEET.hackX);
  return { team: state.turn, speed: aim.speed, angle, spin: aim.spin, sweep: 0 };
}
function refreshPreview() {
  const aiming = state.phase === 'aim' && state.turn === 0;
  ui.preview = aiming ? previewPath(state.stones, state.ice, currentDelivery()) : null;
  // Ghost line: where hard sweeping would carry the same delivery.
  ui.previewSwept = aiming
    ? previewPath(state.stones, state.ice, { ...currentDelivery(), sweep: 0.85 }) : null;
  const w = WEIGHTS.reduce((a, b) => Math.abs(b.speed - aim.speed) < Math.abs(a.speed - aim.speed) ? b : a);
  el('weightName').textContent = `${w.label} · ${aim.speed.toFixed(2)} m/s`;
  el('curlName').textContent = aim.spin > 0 ? 'IN-TURN ↷ curls left' : 'OUT-TURN ↶ curls right';
}
function syncPanel() {
  el('turnLine').textContent = state.phase === 'match-over' ? 'MATCH COMPLETE'
    : state.turn === 0 ? `YOUR STONE — ${TEAMS[0].name} to throw (${state.thrownBy[0] + 1} of 8)`
    : `${TEAMS[1].name} SKIP IS READING THE ICE…`;
  el('deliver').disabled = !(state.phase === 'aim' && state.turn === 0);
  el('stats').textContent =
    `Shots ${state.stats.shots} · Takeouts ${state.stats.takeouts} · Draws in house ${state.stats.draws} · Swept ${state.stats.sweeps}`;
  document.querySelectorAll('[data-call]').forEach(b =>
    b.classList.toggle('on', b.dataset.call === aim.call));
  refreshPreview();
}

function startEnd() {
  state.stones = [];
  state.thrownThisEnd = 0;
  state.thrownBy = [0, 0];
  state.ice = iceForEnd(state.end);
  state.turn = 1 - state.hammer; // hammer throws last
  state.phase = 'aim';
  ui.trail = [];
  setBanner(state.end > MATCH.ends ? 'EXTRA END' : `END ${state.end}`,
    `${TEAMS[state.hammer].name} hold the hammer · ice ${state.ice.name}`, 2200);
  log(`End ${state.end}: ${TEAMS[state.hammer].name} have hammer. Ice is ${state.ice.name}.`);
  maybeAiTurn();
  syncPanel();
}

function throwStone(del, callName) {
  const before = state.stones.filter(s => s.live).map(s => ({ ...s }));
  const stone = makeStone(del.team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(del.angle) * del.speed;
  stone.vy = Math.sin(del.angle) * del.speed;
  stone.spin = del.spin;
  stone.thrown = true;
  state.stones.push(stone);
  delivery = { stone, before, touched: false, call: callName, sweep: del.sweep || 0, team: del.team };
  state.phase = 'sliding';
  ui.movingStone = stone;
  ui.preview = null;
  snd.ensureAudio(); snd.startRumble();
  log(`${TEAMS[del.team].name} call ${callName} at ${del.speed.toFixed(2)} m/s.`);
  syncPanel();
}

function settleStone() {
  const { stone, before, touched, team } = delivery;
  snd.stopRumble();
  ui.sweeping = false; ui.movingStone = null;
  const removedOpp = before.filter(b => b.team !== team &&
    !state.stones.some(s => s.id === b.id && s.live)).length;
  if (team === 0) {
    state.stats.shots++;
    state.stats.takeouts += removedOpp;
    if (stone.live && Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centreY) <= SHEET.houseR[0]) state.stats.draws++;
  }
  // Hog line: never touched anything and stopped short — stone is removed.
  if (hogViolation(stone, touched)) {
    stone.live = false;
    setBanner('HOGGED', 'the stone never crossed the hog line — removed', 1800);
    log(`${TEAMS[team].name} hogged it. Stone removed.`);
  }
  // Free guard zone: an opponent guard knocked out early is restored.
  const protectedIds = guardProtected(before, state.thrownThisEnd);
  const violated = protectedIds.some(id => {
    const now = state.stones.find(s => s.id === id);
    return !now || !now.live || !isGuard(now);
  });
  if (violated) {
    state.stones = before.map(s => ({ ...s, vx: 0, vy: 0 }));
    setBanner('FREE GUARD ZONE', 'guard restored, thrown stone removed', 2200);
    log('Free guard zone: guard put back, thrown stone taken away.');
  }
  state.thrownThisEnd++;
  state.thrownBy[team]++;
  delivery = null;
  if (state.thrownThisEnd >= MATCH.stonesPerEnd * 2) return finishEnd();
  state.turn = 1 - team;
  state.phase = 'aim';
  const sc = scoreEnd(state.stones);
  if (sc.team !== -1) log(`${TEAMS[sc.team].name} counting ${sc.points} with ${16 - state.thrownThisEnd} stones to come.`);
  maybeAiTurn();
  syncPanel();
}

function finishEnd() {
  const sc = scoreEnd(state.stones);
  const row = [0, 0];
  if (sc.team !== -1) row[sc.team] = sc.points;
  state.endScores[state.end - 1] = row;
  state.totals[0] += row[0]; state.totals[1] += row[1];
  if (sc.team !== -1) state.hammer = 1 - sc.team; // scored-on team gets hammer
  const label = sc.team === -1 ? 'BLANK END' : `${TEAMS[sc.team].name} SCORE ${sc.points}`;
  setBanner(label, `total ${TEAMS[0].short} ${state.totals[0]} — ${state.totals[1]} ${TEAMS[1].short}`, 3400);
  log(`End ${state.end} done: ${label}.`);
  if (sc.team === 0) snd.cheer(sc.points >= 3);
  state.phase = 'end-over';
  syncPanel();
  setTimeout(() => {
    if (state.end >= MATCH.ends && state.totals[0] !== state.totals[1]) return finishMatch();
    state.end++;
    startEnd();
  }, 3600);
}

function finishMatch() {
  state.phase = 'match-over';
  const won = state.totals[0] > state.totals[1];
  setBanner(won ? 'EMBER WIN THE MATCH' : 'GLACIER WIN THE MATCH',
    `final ${state.totals[0]} — ${state.totals[1]} · shots ${state.stats.shots}, takeouts ${state.stats.takeouts}`, 0);
  log(won ? 'You take the match. The broom is yours.' : 'Glacier take it. Run it back?');
  el('deliver').textContent = 'PLAY AGAIN';
  el('deliver').disabled = false;
  syncPanel();
  el('deliver').disabled = false;
}

function maybeAiTurn() {
  if (state.turn !== 1 || state.phase !== 'aim') return;
  state.phase = 'ai';
  syncPanel();
  setTimeout(() => {
    const skill = clamp(0.55 + state.end * 0.04, 0.55, 0.9);
    const plan = planShot(state, skill);
    throwStone(plan.delivery, plan.call);
  }, 950);
}

function deliver() {
  if (state.phase === 'match-over') {
    Object.assign(state, { end: 1, hammer: 1, endScores: [], totals: [0, 0],
      stats: { shots: 0, takeouts: 0, draws: 0, sweeps: 0 } });
    el('deliver').textContent = 'DELIVER STONE';
    startEnd();
    return;
  }
  if (state.phase !== 'aim' || state.turn !== 0) return;
  snd.ensureAudio(); snd.uiClick();
  throwStone(currentDelivery(), aim.call.toUpperCase());
}

// ---- input ---------------------------------------------------------------
canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left) * (1280 / r.width);
  const py = (e.clientY - r.top) * (580 / r.height);
  if (state.phase === 'aim' && state.turn === 0 && py > VIEW.top - 20 && py < VIEW.top + SHEET.width * VIEW.pxPerM + 20) {
    const [ix, iy] = toIce(px, py);
    ui.aimPoint = { x: clamp(ix, 28, 41.5), y: clamp(iy, 0.3, SHEET.width - 0.3) };
    refreshPreview();
  }
});
canvas.addEventListener('mousedown', () => { snd.ensureAudio(); sweepHeld = true; });
window.addEventListener('mouseup', () => { sweepHeld = false; });
window.addEventListener('keydown', e => {
  if (e.code === 'Space') {
    e.preventDefault();
    snd.ensureAudio();
    if (state.phase === 'sliding') sweepHeld = true; else deliver();
  }
  if (e.key === 'q' || e.key === 'Q') { aim.spin = -aim.spin; refreshPreview(); }
  if (e.key === 'ArrowUp') { aim.speed = clamp(aim.speed + 0.03, 2.3, 4.8); el('weight').value = aim.speed; refreshPreview(); }
  if (e.key === 'ArrowDown') { aim.speed = clamp(aim.speed - 0.03, 2.3, 4.8); el('weight').value = aim.speed; refreshPreview(); }
  if (e.key === 'm' || e.key === 'M') { snd.setMuted(!snd.isMuted()); el('mute').textContent = snd.isMuted() ? 'SOUND OFF' : 'SOUND ON'; }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') sweepHeld = false; });
el('weight').addEventListener('input', e => { aim.speed = parseFloat(e.target.value); refreshPreview(); });
el('curl').addEventListener('click', () => { aim.spin = -aim.spin; snd.ensureAudio(); snd.uiClick(); refreshPreview(); });
el('deliver').addEventListener('click', deliver);
el('mute').addEventListener('click', () => {
  snd.ensureAudio(); snd.setMuted(!snd.isMuted());
  el('mute').textContent = snd.isMuted() ? 'SOUND OFF' : 'SOUND ON';
});
document.querySelectorAll('[data-call]').forEach(b => b.addEventListener('click', () => {
  aim.call = b.dataset.call;
  const preset = { draw: 3.00, guard: 2.81, takeout: 3.95, freeze: 2.95 }[aim.call];
  aim.speed = preset; el('weight').value = preset;
  snd.ensureAudio(); snd.uiClick();
  syncPanel();
  log(`${SHOT_CALLS.find(s => s.id === aim.call).name}: ${SHOT_CALLS.find(s => s.id === aim.call).hint}.`);
}));

// ---- main loop ------------------------------------------------------------
function frame(ts) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(50, ts - (lastTs || ts));
  lastTs = ts;
  ui.time += dtMs / 1000;
  if (state.phase === 'sliding' && delivery) {
    accumulator += dtMs / 1000;
    const step = 1 / 240;
    const playerSweep = delivery.team === 0 && sweepHeld ? 1 : 0;
    const sweep = Math.max(playerSweep, delivery.sweep || 0);
    ui.sweeping = sweep > 0.05 && speedOf(delivery.stone) > 0.3;
    if (ui.sweeping && delivery.team === 0 && Math.random() < 0.3) state.stats.sweeps++;
    while (accumulator >= step) {
      const events = [];
      stepStones(state.stones, state.ice, step, sweep, events);
      for (const ev of events) {
        if (ev.type === 'hit') { delivery.touched = true; snd.clack(ev.force); ui.flashes.push({ x: ev.x, y: ev.y, life: 1 }); }
      }
      accumulator -= step;
    }
    const s = delivery.stone;
    snd.setRumble(speedOf(s), ui.sweeping);
    if (ui.sweeping) {
      ui.trail.push({ x: s.x + 0.3, y: s.y, life: 1, rot: Math.atan2(s.vy, s.vx) });
      if (ui.trail.length > 90) ui.trail.shift();
    }
    if (!anyMoving(state.stones)) settleStone();
  }
  for (const p of ui.trail) p.life -= dtMs / 2600;
  ui.trail = ui.trail.filter(p => p.life > 0.03);
  for (const f of ui.flashes) f.life -= dtMs / 420;
  ui.flashes = ui.flashes.filter(f => f.life > 0);
  drawScene(ctx, state, ui);
}

// ---- screenshot staging: real deliveries, played by the real physics -----
function stageShot(name) {
  const ice = iceForEnd(5);
  state.ice = ice; state.end = 5; state.hammer = 0;
  state.endScores = [[2, 0], [0, 1], [1, 0], [0, 2]];
  state.totals = [3, 3];
  const script = [
    { team: 1, speed: 2.808, angle: -0.0173, spin: 1, sweep: 0 },  // glacier centre guard
    { team: 0, speed: 2.988, angle: 0.0264, spin: -1, sweep: 0 },  // ember draw behind it
    { team: 1, speed: 2.963, angle: -0.0297, spin: 1, sweep: 0 },  // glacier draw, top house
    { team: 0, speed: 2.835, angle: -0.0108, spin: -1, sweep: 0 }, // ember corner guard
    { team: 1, speed: 3.017, angle: -0.0232, spin: 1, sweep: 0 },  // glacier draw, back house
    { team: 0, speed: 2.973, angle: 0.0393, spin: -1, sweep: 0 },  // ember freeze
    { team: 1, speed: 2.861, angle: 0.0106, spin: 1, sweep: 0 },   // glacier guard, wing
    { team: 0, speed: 3.720, angle: -0.0232, spin: 1, sweep: 0 },  // ember takeout
    { team: 1, speed: 2.980, angle: -0.0070, spin: -1, sweep: 0 }, // glacier draw
    { team: 0, speed: 2.994, angle: -0.0166, spin: 1, sweep: 0 },  // ember draw, counting
  ];
  let stones = [];
  const upto = name === 'aim' ? 7 : script.length;
  for (let i = 0; i < upto; i++) stones = simulate(stones, ice, script[i]).stones;
  state.stones = stones;
  state.thrownThisEnd = upto;
  state.thrownBy = [Math.ceil(upto / 2), Math.floor(upto / 2)];
  state.turn = upto % 2 === 0 ? 1 : 0;
  state.stats = { shots: 5, takeouts: 2, draws: 4, sweeps: 37 };
  // a fresh brush trail across the house, as a swept stone leaves it
  ui.trail = [];
  for (let i = 0; i < 26; i++) {
    ui.trail.push({ x: 32.6 + i * 0.21, y: 3.55 - i * 0.022 + Math.sin(i * 0.55) * 0.10, life: 0.45 + i / 45, rot: -0.08 });
  }
  if (name === 'cover') {
    state.phase = 'sliding';
    const moving = state.stones.find(s => s.live && s.team === 0 && s.x > 37) || state.stones[state.stones.length - 1];
    ui.movingStone = moving; ui.sweeping = true;
    setBanner('END 5 — EMBER COUNTING', 'hammer with EMBER · two stones to come', 0);
  } else if (name === 'aim') {
    state.turn = 0; state.phase = 'aim';
    aim = { speed: 3.95, spin: 1, call: 'takeout' };
    el('weight').value = aim.speed;
    ui.aimPoint = { x: SHEET.teeX - 0.4, y: SHEET.centreY + 0.35 };
    setBanner('TAKEOUT CALLED', 'hit weight · sweep to hold the line', 0);
  } else if (name === 'end') {
    state.endScores[4] = [2, 0]; state.totals = [5, 3]; state.hammer = 1;
    state.thrownBy = [8, 8]; state.thrownThisEnd = 16;
    state.phase = 'end-over';
    setBanner('EMBER SCORE 2', 'total EMB 7 — 3 GLA · hammer passes to GLACIER', 0);
  } else if (name === 'title') {
    state.end = 1; state.endScores = []; state.totals = [0, 0];
    state.thrownBy = [0, 0]; state.thrownThisEnd = 0; state.hammer = 1;
    setBanner('BUTTON & BROOM', '8 ends · 16 stones an end · sweep to bend the line', 0);
  }
  syncPanel();
  drawScene(ctx, state, ui);
  document.title = 'shot-ready ' + name;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
else { startEnd(); }
requestAnimationFrame(frame);
