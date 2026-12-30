// Rendering: the house end from above, a full-sheet strip, and the board.
import { SHEET, TEAMS, MATCH } from './config.js';
import { scoreEnd, countingOrder, distToButton } from './rules.js';

export const VIEW = { x0: 23.5, x1: 42.6, left: 34, top: 148, pxPerM: 63.5 };
export function toPx(x, y) {
  return [VIEW.left + (x - VIEW.x0) * VIEW.pxPerM, VIEW.top + y * VIEW.pxPerM];
}
export function toIce(px, py) {
  return [(px - VIEW.left) / VIEW.pxPerM + VIEW.x0, (py - VIEW.top) / VIEW.pxPerM];
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

export function drawStone(c, s, scale, highlight) {
  const [x, y] = toPx(s.x, s.y);
  const r = SHEET.stoneR * VIEW.pxPerM * (scale || 1);
  const team = TEAMS[s.team];
  c.save();
  c.fillStyle = 'rgba(20,40,70,0.28)';
  c.beginPath(); c.ellipse(x + 2, y + 3, r, r * 0.92, 0, 0, 6.29); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, '#f4f7fa'); g.addColorStop(0.55, '#c9d4de'); g.addColorStop(1, '#8fa3b5');
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill();
  c.strokeStyle = 'rgba(40,60,85,0.55)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = team.stone;
  c.beginPath(); c.arc(x, y, r * 0.62, 0, 6.29); c.fill();
  c.fillStyle = team.dark;
  c.beginPath(); c.arc(x, y, r * 0.62, 0, 6.29); c.globalAlpha = 0.25; c.fill(); c.globalAlpha = 1;
  // handle, rotated by the stone's own angle so rotation reads on screen
  c.translate(x, y); c.rotate(s.angle || 0);
  c.fillStyle = '#eef3f8';
  roundRect(c, -r * 0.52, -r * 0.16, r * 1.04, r * 0.32, r * 0.16); c.fill();
  c.fillStyle = team.dark;
  roundRect(c, -r * 0.52, -r * 0.16, r * 1.04, r * 0.13, r * 0.06); c.fill();
  c.restore();
  if (highlight) {
    c.strokeStyle = '#ffd23e'; c.lineWidth = 2.6;
    c.beginPath(); c.arc(x, y, r + 4, 0, 6.29); c.stroke();
  }
}

function drawSheet(c, state, ui) {
  const top = VIEW.top, h = SHEET.width * VIEW.pxPerM;
  const left = VIEW.left, w = (VIEW.x1 - VIEW.x0) * VIEW.pxPerM;
  // boards and ice
  c.fillStyle = '#123a5e'; c.fillRect(left - 16, top - 18, w + 32, h + 36);
  c.fillStyle = '#0d2c49'; c.fillRect(left - 16, top - 18, w + 32, 8);
  const ice = c.createLinearGradient(0, top, 0, top + h);
  ice.addColorStop(0, '#eaf4fb'); ice.addColorStop(0.5, '#dceef9'); ice.addColorStop(1, '#cfe6f5');
  c.fillStyle = ice; c.fillRect(left, top, w, h);
  // pebbled ice speckle, fixed pattern
  c.fillStyle = 'rgba(120,170,210,0.16)';
  for (let i = 0; i < 420; i++) {
    const x = left + ((i * 197.3) % w), y = top + ((i * 89.7) % h);
    c.fillRect(x, y, 2.2, 1.4);
  }
  // skate scratches along the sheet
  c.strokeStyle = 'rgba(150,190,220,0.20)'; c.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const y = top + ((i * 53.1) % h);
    c.beginPath(); c.moveTo(left + (i * 37) % 300, y); c.lineTo(left + w - (i * 61) % 260, y + ((i % 5) - 2) * 3); c.stroke();
  }
  const line = (x, colour, width, dash) => {
    const [px] = toPx(x, 0);
    c.strokeStyle = colour; c.lineWidth = width; c.setLineDash(dash || []);
    c.beginPath(); c.moveTo(px, top); c.lineTo(px, top + h); c.stroke(); c.setLineDash([]);
  };
  // centre line
  const [, cy] = toPx(0, SHEET.centreY);
  c.strokeStyle = 'rgba(36,86,200,0.5)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(left, cy); c.lineTo(left + w, cy); c.stroke();
  line(SHEET.hogX, '#d8432f', 5);
  line(SHEET.teeX, 'rgba(36,86,200,0.65)', 2.5);
  line(SHEET.backX, 'rgba(36,86,200,0.65)', 2.5);
  // the house: 12ft blue, 8ft white, 4ft red, button
  const [hx, hy] = toPx(SHEET.teeX, SHEET.centreY);
  const rings = ['#2456c8', '#f4f9fd', '#d8432f', '#f4f9fd'];
  SHEET.houseR.forEach((r, i) => {
    c.fillStyle = rings[i];
    c.beginPath(); c.arc(hx, hy, r * VIEW.pxPerM, 0, 6.29); c.fill();
  });
  c.strokeStyle = 'rgba(20,50,90,0.35)'; c.lineWidth = 1.4;
  SHEET.houseR.forEach(r => { c.beginPath(); c.arc(hx, hy, r * VIEW.pxPerM, 0, 6.29); c.stroke(); });
  // labels on the ice
  c.fillStyle = 'rgba(18,58,94,0.75)';
  c.font = '700 13px system-ui, sans-serif'; c.textAlign = 'center';
  const [hogPx] = toPx(SHEET.hogX, 0);
  c.fillText('HOG LINE', hogPx, top + 18);
  c.fillText('THE HOUSE', hx, top + h - 10);
  c.save();
  c.translate(left + 14, cy); c.rotate(-Math.PI / 2);
  c.fillStyle = 'rgba(18,58,94,0.4)'; c.font = '800 15px system-ui, sans-serif';
  c.fillText('BUTTON & BROOM RINK', 0, 0);
  c.restore();
  // brush trail: swept ice shines behind the brooms
  for (const p of ui.trail) {
    const [x, y] = toPx(p.x, p.y);
    c.fillStyle = `rgba(255,255,255,${0.35 * p.life})`;
    c.beginPath(); c.ellipse(x, y, 15 * p.life + 4, 6 * p.life + 2, p.rot || 0, 0, 6.29); c.fill();
  }
  // swept-carry ghost line under the main aim preview
  if (ui.previewSwept && ui.previewSwept.length > 1) {
    c.strokeStyle = 'rgba(95,157,255,0.55)'; c.lineWidth = 2.4; c.setLineDash([3, 8]);
    c.beginPath();
    ui.previewSwept.forEach((p, i) => {
      const [x, y] = toPx(Math.max(p.x, VIEW.x0), p.y);
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    });
    c.stroke(); c.setLineDash([]);
    const g = ui.previewSwept[ui.previewSwept.length - 1];
    const [gx, gy] = toPx(g.x, g.y);
    c.fillStyle = 'rgba(95,157,255,0.9)'; c.font = '800 11px system-ui'; c.textAlign = 'center';
    c.fillText('SWEPT', gx, gy - 16);
  }
  // aim preview
  if (ui.preview && ui.preview.length > 1) {
    c.strokeStyle = 'rgba(255,170,30,0.9)'; c.lineWidth = 3; c.setLineDash([9, 7]);
    c.beginPath();
    ui.preview.forEach((p, i) => {
      const [x, y] = toPx(Math.max(p.x, VIEW.x0), p.y);
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    });
    c.stroke(); c.setLineDash([]);
    const last = ui.preview[ui.preview.length - 1];
    const [lx, ly] = toPx(last.x, last.y);
    c.strokeStyle = '#ffaa1e'; c.lineWidth = 3;
    c.beginPath(); c.arc(lx, ly, 13, 0, 6.29); c.stroke();
    c.beginPath(); c.moveTo(lx - 18, ly); c.lineTo(lx + 18, ly); c.moveTo(lx, ly - 18); c.lineTo(lx, ly + 18); c.stroke();
  }
  if (ui.aimPoint) {
    const [ax, ay] = toPx(ui.aimPoint.x, ui.aimPoint.y);
    c.strokeStyle = 'rgba(216,67,47,0.95)'; c.lineWidth = 2.6;
    c.beginPath(); c.arc(ax, ay, 10, 0, 6.29); c.stroke();
    c.fillStyle = '#d8432f'; c.beginPath(); c.arc(ax, ay, 2.6, 0, 6.29); c.fill();
  }
  // stones, shot stone ringed
  const order = countingOrder(state.stones);
  const shotId = order.length ? order[0].id : null;
  const sorted = [...state.stones].filter(s => s.live).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(c, s, 1, s.id === shotId);
  // sweepers beside a moving stone
  if (ui.sweeping && ui.movingStone) {
    const s = ui.movingStone;
    for (const side of [-1, 1]) {
      const [x, y] = toPx(s.x + 0.35, s.y + side * 0.42);
      c.strokeStyle = TEAMS[s.team].broom; c.lineWidth = 5; c.lineCap = 'round';
      const wig = Math.sin(ui.time * 26 + side) * 9;
      c.beginPath(); c.moveTo(x - 16, y + side * 14); c.lineTo(x + 12 + wig * 0.3, y + wig); c.stroke();
      c.fillStyle = TEAMS[s.team].stone;
      c.beginPath(); c.arc(x - 20, y + side * 17, 8, 0, 6.29); c.fill();
      c.fillStyle = '#f2c9a4'; c.beginPath(); c.arc(x - 20, y + side * 17, 4.6, 0, 6.29); c.fill();
    }
    c.lineCap = 'butt';
  }
  // impact flashes
  for (const f of ui.flashes) {
    const [x, y] = toPx(f.x, f.y);
    c.strokeStyle = `rgba(255,210,62,${f.life})`; c.lineWidth = 3;
    c.beginPath(); c.arc(x, y, 14 + (1 - f.life) * 30, 0, 6.29); c.stroke();
  }
}

function drawStrip(c, state) {
  // full-sheet strip: hack to back board, every stone a dot
  const x = 34, y = 512, w = 1212, h = 44;
  c.fillStyle = '#0d2c49'; roundRect(c, x - 6, y - 6, w + 12, h + 12, 8); c.fill();
  c.fillStyle = '#dceef9'; c.fillRect(x, y, w, h);
  const mx = mxv => x + (mxv / SHEET.length) * w;
  const my = myv => y + (myv / SHEET.width) * h;
  c.fillStyle = '#2456c8';
  c.beginPath(); c.ellipse(mx(SHEET.teeX), my(SHEET.centreY), SHEET.houseR[0] / SHEET.length * w, SHEET.houseR[0] / SHEET.width * h, 0, 0, 6.29); c.fill();
  c.fillStyle = '#f4f9fd';
  c.beginPath(); c.ellipse(mx(SHEET.teeX), my(SHEET.centreY), SHEET.houseR[1] / SHEET.length * w, SHEET.houseR[1] / SHEET.width * h, 0, 0, 6.29); c.fill();
  c.fillStyle = '#d8432f';
  c.beginPath(); c.ellipse(mx(SHEET.teeX), my(SHEET.centreY), SHEET.houseR[2] / SHEET.length * w, SHEET.houseR[2] / SHEET.width * h, 0, 0, 6.29); c.fill();
  c.fillStyle = '#d8432f'; c.fillRect(mx(SHEET.hogX) - 1.5, y, 3, h);
  c.fillStyle = 'rgba(18,58,94,0.8)'; c.font = '700 10px system-ui'; c.textAlign = 'left';
  c.fillText('HACK', mx(SHEET.hackX) - 12, y + h + 0 - 3);
  c.fillText('FULL SHEET', x + 4, y + 12);
  for (const s of state.stones) {
    if (!s.live) continue;
    c.fillStyle = TEAMS[s.team].stone;
    c.beginPath(); c.arc(mx(s.x), my(s.y), 5, 0, 6.29); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
  }
}

function drawBoard(c, state, ui) {
  c.fillStyle = '#0a2138'; c.fillRect(0, 0, 1280, 132);
  c.fillStyle = '#ffd23e'; c.font = '900 30px system-ui, sans-serif'; c.textAlign = 'left';
  c.fillText('BUTTON & BROOM', 34, 42);
  c.fillStyle = '#bcd6ee'; c.font = '600 14px system-ui, sans-serif';
  c.fillText('8 ends · 16 stones an end · hammer to the team scored on', 34, 66);
  // end-by-end scoreboard
  const bx = 470, by = 16, cw = 34;
  c.font = '700 12px system-ui'; c.textAlign = 'center';
  c.fillStyle = '#7fa6c9'; c.fillText('END', bx + 26, by + 12);
  for (let e = 1; e <= MATCH.ends; e++) c.fillText(String(e), bx + 52 + e * cw, by + 12);
  c.fillText('TOTAL', bx + 52 + (MATCH.ends + 1) * cw + 8, by + 12);
  TEAMS.forEach((team, t) => {
    const ry = by + 22 + t * 34;
    c.fillStyle = team.stone; roundRect(c, bx, ry, 52, 28, 6); c.fill();
    c.fillStyle = '#fff'; c.font = '800 13px system-ui';
    c.fillText(team.short + (state.hammer === t ? ' 🔨' : ''), bx + 26, ry + 19);
    c.font = '700 15px system-ui';
    for (let e = 1; e <= MATCH.ends; e++) {
      const v = state.endScores[e - 1] ? state.endScores[e - 1][t] : null;
      c.fillStyle = e === state.end ? 'rgba(255,210,62,0.22)' : 'rgba(255,255,255,0.07)';
      roundRect(c, bx + 52 + e * cw - cw / 2 + 2, ry, cw - 4, 28, 5); c.fill();
      c.fillStyle = v === null ? '#54708c' : '#fff';
      c.fillText(v === null ? '·' : String(v), bx + 52 + e * cw, ry + 19);
    }
    c.fillStyle = '#ffd23e'; c.font = '900 19px system-ui';
    c.fillText(String(state.totals[t]), bx + 52 + (MATCH.ends + 1) * cw + 8, ry + 20);
  });
  // right block: end, hammer, ice, stones left
  const rx = 1010;
  c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '900 22px system-ui';
  c.fillText(`END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, rx, 42);
  c.font = '700 14px system-ui'; c.fillStyle = '#bcd6ee';
  c.fillText(`HAMMER: ${TEAMS[state.hammer].name}`, rx, 66);
  c.fillText(`ICE: ${state.ice.name}`, rx, 88);
  const sc = scoreEnd(state.stones);
  c.fillStyle = sc.team === -1 ? '#bcd6ee' : TEAMS[sc.team].light;
  c.font = '800 15px system-ui';
  c.fillText(sc.team === -1 ? 'HOUSE EMPTY — NO SCORE YET' : `${TEAMS[sc.team].name} COUNTING ${sc.points}`, rx, 112);
  // stones remaining pips under the title
  for (let t = 0; t < 2; t++) {
    c.fillStyle = '#7fa6c9'; c.font = '700 11px system-ui'; c.textAlign = 'left';
    c.fillText(TEAMS[t].short, 34, 92 + t * 20);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const used = state.thrownBy[t] > i;
      c.fillStyle = used ? 'rgba(255,255,255,0.14)' : TEAMS[t].stone;
      c.beginPath(); c.arc(78 + i * 20, 88 + t * 20, 7, 0, 6.29); c.fill();
      if (!used) { c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1; c.stroke(); }
    }
  }
}

export function drawScene(c, state, ui) {
  c.fillStyle = '#081a2e'; c.fillRect(0, 0, 1280, 800);
  drawBoard(c, state, ui);
  drawSheet(c, state, ui);
  drawStrip(c, state);
  if (ui.banner) {
    c.fillStyle = 'rgba(10,33,56,0.88)';
    roundRect(c, 250, 205, 560, 86, 14); c.fill();
    c.strokeStyle = '#ffd23e'; c.lineWidth = 2; roundRect(c, 250, 205, 560, 86, 14); c.stroke();
    c.fillStyle = '#ffd23e'; c.font = '900 34px system-ui'; c.textAlign = 'center';
    c.fillText(ui.banner.title, 530, 244);
    c.fillStyle = '#e8f2fb'; c.font = '600 16px system-ui';
    c.fillText(ui.banner.sub || '', 530, 272);
  }
  // distance readout for the shot stone
  const order = countingOrder(state.stones);
  if (order.length) {
    const s = order[0];
    const [x, y] = toPx(s.x, s.y);
    c.fillStyle = 'rgba(10,33,56,0.85)';
    roundRect(c, x - 62, y - 46, 124, 22, 6); c.fill();
    c.fillStyle = '#ffd23e'; c.font = '800 12px system-ui'; c.textAlign = 'center';
    c.fillText(`SHOT · ${(distToButton(s) * 100).toFixed(0)} cm`, x, y - 31);
  }
}
