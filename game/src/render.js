// All drawing. The sheet fills the frame edge to edge; HUD lives in two
// thin bands so the house, the crack and the forecast lines own the picture.

import {
  W, H, SHEET, HOUSE, HACK, HOG_X, STONE_R, TEAMS, ICE_TYPES, ENDS,
  STONES_PER_END, mulberry, clamp,
} from './config.js';

const INK = '#12283f';
const PAPER = '#f4faff';

let iceCache = null;

function iceTexture(ice) {
  if (iceCache && iceCache.id === ice.id) return iceCache.canvas;
  const c = document.createElement('canvas');
  c.width = SHEET.w; c.height = SHEET.h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, SHEET.w, SHEET.h);
  grad.addColorStop(0, ice.ice);
  grad.addColorStop(0.55, ice.iceDeep);
  grad.addColorStop(1, ice.ice);
  g.fillStyle = grad;
  g.fillRect(0, 0, SHEET.w, SHEET.h);
  // Pebble: thousands of tiny frozen bumps catching one light source.
  const rng = mulberry(ice.id.length * 977 + 13);
  for (let i = 0; i < 5200; i++) {
    const x = rng() * SHEET.w, y = rng() * SHEET.h, r = 0.8 + rng() * 1.9;
    g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(90,140,180,0.13)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // Long skate-polish streaks along the sheet.
  for (let i = 0; i < 46; i++) {
    const y = rng() * SHEET.h;
    g.strokeStyle = `rgba(255,255,255,${0.05 + rng() * 0.08})`;
    g.lineWidth = 2 + rng() * 7;
    g.beginPath();
    g.moveTo(rng() * 300, y);
    g.lineTo(SHEET.w - rng() * 300, y + (rng() - 0.5) * 26);
    g.stroke();
  }
  iceCache = { id: ice.id, canvas: c };
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function chip(g, x, y, text, fill, fg = '#fff', size = 19) {
  g.font = `800 ${size}px system-ui, sans-serif`;
  const w = g.measureText(text).width + 26;
  g.fillStyle = fill;
  roundRect(g, x - w / 2, y - size * 0.92, w, size * 1.72, size * 0.86);
  g.fill();
  g.fillStyle = fg;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, x, y + 1);
  return w;
}

function drawSheet(g, state) {
  const { ice } = state;
  // Boards and the dark surround.
  g.fillStyle = '#0d2036';
  g.fillRect(0, 0, W, H);
  g.fillStyle = ice.board;
  roundRect(g, SHEET.x - 14, SHEET.y - 14, SHEET.w + 28, SHEET.h + 28, 26);
  g.fill();
  g.save();
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  g.clip();
  g.drawImage(iceTexture(ice), SHEET.x, SHEET.y);

  // House rings.
  const rings = [
    [HOUSE.r, '#2f6fb4'], [HOUSE.r * 0.68, '#f7fbff'],
    [HOUSE.r * 0.4, '#e2483d'], [HOUSE.r * 0.16, '#f7fbff'],
  ];
  for (const [r, col] of rings) {
    g.fillStyle = col;
    g.beginPath(); g.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(18,40,63,0.25)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(HOUSE.x, HOUSE.y, HOUSE.r, 0, Math.PI * 2); g.stroke();

  // Lines: centre, tee, hog, back, hack.
  g.strokeStyle = ice.line;
  g.lineWidth = 3;
  g.setLineDash([]);
  line(g, SHEET.x + 18, HOUSE.y, SHEET.x + SHEET.w - 18, HOUSE.y);
  line(g, HOUSE.x, SHEET.y + 16, HOUSE.x, SHEET.y + SHEET.h - 16);
  g.strokeStyle = '#e2483d';
  g.lineWidth = 5;
  line(g, HOG_X, SHEET.y + 14, HOG_X, SHEET.y + SHEET.h - 14);
  g.fillStyle = 'rgba(226,72,61,0.85)';
  g.font = '800 15px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textAlign = 'left';
  g.fillText('HOG LINE', HOG_X + 44, SHEET.y + 30);
  g.textAlign = 'center';
  g.strokeStyle = ice.line; g.lineWidth = 3;
  line(g, HOUSE.x + HOUSE.r + 34, SHEET.y + 16, HOUSE.x + HOUSE.r + 34, SHEET.y + SHEET.h - 16);
  // Hack footholds.
  g.fillStyle = '#33506e';
  roundRect(g, HACK.x - 34, HACK.y - 30, 16, 24, 5); g.fill();
  roundRect(g, HACK.x - 34, HACK.y + 6, 16, 24, 5); g.fill();
  // Stone racks in the left corners: stones still to throw this end.
  for (const [team, ry] of [['pink', SHEET.y + 44], ['blue', SHEET.y + SHEET.h - 44]]) {
    g.fillStyle = 'rgba(13,32,54,0.55)';
    roundRect(g, SHEET.x + 22, ry - 24, 252, 48, 14); g.fill();
    g.fillStyle = '#cfe6ff';
    g.font = '800 13px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`${TEAMS[team].name} LEFT`, SHEET.x + 34, ry + 1);
    for (let i = 0; i < STONES_PER_END; i++) {
      const x = SHEET.x + 118 + i * 20;
      g.fillStyle = i < state.thrown[team] ? 'rgba(255,255,255,0.16)' : TEAMS[team].main;
      g.beginPath(); g.arc(x, ry, 8.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 1.6; g.stroke();
    }
  }
  g.restore();
}

function line(g, x1, y1, x2, y2) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}

// A crack is a glowing groove with chevrons pointing along the bend, never
// a spiderweb: at thumbnail size it must read as a track, not damage.
function drawCrack(g, c, now) {
  const pulse = 0.75 + 0.25 * Math.sin(now / 260 + c.x1);
  const len = Math.hypot(c.x2 - c.x1, c.y2 - c.y1);
  const ux = (c.x2 - c.x1) / len, uy = (c.y2 - c.y1) / len;
  const nx = -uy, ny = ux;
  // A jagged groove, not a straight baton: deterministic jitter along the
  // segment, a dark fractured bed, a glowing core and small branch cracks.
  const rng = mulberry(Math.floor(c.x1 * 3 + c.y1 * 7));
  const pts = [];
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const taper = Math.sin(t * Math.PI);
    const j = (rng() - 0.5) * 15 * taper;
    pts.push({
      x: c.x1 + (c.x2 - c.x1) * t + nx * j,
      y: c.y1 + (c.y2 - c.y1) * t + ny * j,
      w: taper,
    });
  }
  const trace = (width, style) => {
    g.strokeStyle = style;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
    g.stroke();
  };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  trace(26, 'rgba(64,224,255,0.16)');
  trace(17, 'rgba(8,58,84,0.88)');
  trace(9, `rgba(64,224,255,${0.6 * pulse})`);
  trace(3, 'rgba(240,253,255,0.95)');
  // Branch fractures feathering off the main groove.
  g.strokeStyle = 'rgba(8,58,84,0.55)';
  g.lineWidth = 3;
  for (let i = 2; i < segs - 1; i += 3) {
    const p = pts[i];
    const side = i % 2 ? 1 : -1;
    const bl = 26 + rng() * 30;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + (nx * side + ux * 0.5) * bl, p.y + (ny * side + uy * 0.5) * bl);
    g.stroke();
  }
  // Subtle chevrons showing which way the groove bends a stone.
  g.strokeStyle = 'rgba(234,252,255,0.6)';
  g.lineWidth = 3.4;
  for (let t = 0.3; t < 0.9; t += 0.3) {
    const x = c.x1 + (c.x2 - c.x1) * t, y = c.y1 + (c.y2 - c.y1) * t;
    g.beginPath();
    g.moveTo(x - ux * 7 - nx * 6, y - uy * 7 - ny * 6);
    g.lineTo(x + ux * 7, y + uy * 7);
    g.lineTo(x - ux * 7 + nx * 6, y - uy * 7 + ny * 6);
    g.stroke();
  }
  g.restore();
}

function drawTrail(g, stone) {
  if (stone.trail.length < 2) return;
  g.save();
  g.lineCap = 'round';
  // Swept ice: a polished bright streak where the brushes have been.
  for (let i = 1; i < stone.trail.length; i++) {
    const a = stone.trail[i - 1], b = stone.trail[i];
    const fade = i / stone.trail.length;
    g.strokeStyle = b.swept
      ? `rgba(255,255,255,${0.38 * fade})`
      : `rgba(120,170,210,${0.22 * fade})`;
    g.lineWidth = b.swept ? 21 : 11;
    line(g, a.x, a.y, b.x, b.y);
  }
  g.restore();
}

function drawStone(g, s, now) {
  const team = TEAMS[s.team];
  // Soft shadow from the one light source, up and to the left.
  g.fillStyle = 'rgba(18,40,63,0.30)';
  g.beginPath();
  g.ellipse(s.x + 7, s.y + 11, STONE_R * 1.02, STONE_R * 0.82, 0, 0, Math.PI * 2);
  g.fill();
  const body = g.createRadialGradient(s.x - 9, s.y - 11, 4, s.x, s.y, STONE_R);
  body.addColorStop(0, '#f2f5f7');
  body.addColorStop(0.55, '#c3ccd4');
  body.addColorStop(1, '#7e8b97');
  g.fillStyle = body;
  g.beginPath(); g.arc(s.x, s.y, STONE_R, 0, Math.PI * 2); g.fill();
  // Team-colour rim so pink vs blue reads at thumbnail size.
  g.strokeStyle = team.main;
  g.lineWidth = 7;
  g.beginPath(); g.arc(s.x, s.y, STONE_R - 3.5, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(18,40,63,0.45)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(s.x, s.y, STONE_R, 0, Math.PI * 2); g.stroke();
  // Granite speckle.
  const rng = mulberry(s.id * 131);
  g.fillStyle = 'rgba(70,85,100,0.5)';
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, r = rng() * (STONE_R - 6);
    g.fillRect(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 2, 2);
  }
  // Handle in team colours, slowly turning with the stone's spin.
  const rot = s.moving ? now / 420 * s.spin : s.id;
  g.save();
  g.translate(s.x, s.y);
  g.rotate(rot);
  g.strokeStyle = team.dark;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath(); g.arc(0, 0, STONE_R * 0.46, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
  g.fillStyle = team.main;
  roundRect(g, -STONE_R * 0.55, -5.5, STONE_R * 1.1, 11, 5.5);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(g, -STONE_R * 0.55, -5.5, STONE_R * 1.1, 4.5, 2.5);
  g.fill();
  g.fillStyle = team.dark;
  g.beginPath(); g.arc(0, 0, 4.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

// Two brushes working in front of a sliding stone.
function drawSweepers(g, s, now, active) {
  if (!s.moving) return;
  const sp = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / sp, uy = s.vy / sp;
  const nx = -uy, ny = ux;
  for (const side of [-1, 1]) {
    const wob = Math.sin(now / 55 + side * 2.1) * (active ? 13 : 5);
    const bx = s.x + ux * (STONE_R + 26) + nx * side * 30 + ux * wob * 0.4;
    const by = s.y + uy * (STONE_R + 26) + ny * side * 30 + ny * wob;
    g.save();
    g.translate(bx, by);
    g.rotate(Math.atan2(uy, ux));
    g.strokeStyle = '#8a5a33';
    g.lineWidth = 6; g.lineCap = 'round';
    line(g, 6, 0, 58, side * 26);
    g.fillStyle = active ? '#ffd23e' : '#d9b23c';
    roundRect(g, -16, -9, 34, 18, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = -12; i <= 12; i += 6) g.fillRect(i, 7, 3, 7);
    g.restore();
  }
  if (active) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    const rng = mulberry(Math.floor(now / 90));
    for (let i = 0; i < 14; i++) {
      const x = s.x + ux * (30 + rng() * 50) + nx * (rng() - 0.5) * 80;
      const y = s.y + uy * (30 + rng() * 50) + ny * (rng() - 0.5) * 80;
      g.beginPath(); g.arc(x, y, 1.6 + rng() * 2.4, 0, Math.PI * 2); g.fill();
    }
  }
}

function drawForecast(g, f) {
  if (!f.pts || f.pts.length < 2) return;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = f.color;
  g.globalAlpha = f.active ? 0.95 : 0.92;
  g.lineWidth = f.active ? 8 : 8.5;
  g.setLineDash(f.dashed ? [22, 11] : []);
  g.beginPath();
  g.moveTo(f.pts[0].x, f.pts[0].y);
  for (const p of f.pts.slice(1)) g.lineTo(p.x, p.y);
  g.stroke();
  g.setLineDash([]);
  const end = f.pts[f.pts.length - 1];
  g.fillStyle = f.color;
  g.beginPath(); g.arc(end.x, end.y, f.active ? 11 : 9, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
  const prev = f.pts[Math.max(0, f.pts.length - 4)];
  const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
  g.beginPath();
  g.moveTo(end.x + Math.cos(ang) * 24, end.y + Math.sin(ang) * 24);
  g.lineTo(end.x + Math.cos(ang + 2.55) * 17, end.y + Math.sin(ang + 2.55) * 17);
  g.lineTo(end.x + Math.cos(ang - 2.55) * 17, end.y + Math.sin(ang - 2.55) * 17);
  g.closePath();
  g.fill();
  g.restore();
}

function drawForecastLabel(g, f) {
  if (!f.label || !f.pts || f.pts.length < 2) return;
  const mid = f.pts[Math.floor(f.pts.length * (f.labelAt ?? 0.62))];
  chip(g, mid.x, mid.y + (f.labelDy ?? -34), f.label,
    f.active ? f.chipFill : 'rgba(120,72,4,0.92)', '#fff', 21);
}

function drawHud(g, state) {
  g.fillStyle = '#0d2036';
  g.fillRect(0, 0, W, 64);
  g.textBaseline = 'middle';
  // End.
  g.textAlign = 'left';
  g.fillStyle = PAPER;
  g.font = '900 27px system-ui, sans-serif';
  g.fillText(`END ${state.end}/${ENDS}`, 30, 33);
  g.font = '700 15px system-ui, sans-serif';
  g.fillStyle = '#9fc6e6';
  g.fillText(state.ice.name, 30, 54);
  // Score, centre.
  g.textAlign = 'center';
  g.font = '900 34px system-ui, sans-serif';
  g.fillStyle = TEAMS.pink.main;
  g.fillText(`PINK ${state.score.pink}`, W / 2 - 118, 33);
  g.fillStyle = PAPER;
  g.fillText('–', W / 2, 33);
  g.fillStyle = TEAMS.blue.main;
  g.fillText(`${state.score.blue} BLUE`, W / 2 + 118, 33);
  // Hammer + sweeps, right.
  const hammerTeam = TEAMS[state.hammer];
  chip(g, W - 300, 32, `HAMMER ${hammerTeam.name}`, hammerTeam.dark, '#fff', 18);
  g.textAlign = 'left';
  g.fillStyle = PAPER;
  g.font = '800 17px system-ui, sans-serif';
  g.fillText('SWEEPS', W - 205, 33);
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i < state.sweeps.pink ? '#ffd23e' : 'rgba(255,255,255,0.22)';
    roundRect(g, W - 118 + i * 34, 20, 26, 24, 6);
    g.fill();
  }
}

function drawBottom(g, state) {
  g.fillStyle = '#0d2036';
  g.fillRect(0, H - 40, W, 40);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = '#cfe6ff';
  g.font = '700 17px system-ui, sans-serif';
  g.fillText(state.message || '', 30, H - 20);
  g.textAlign = 'right';
  g.fillStyle = '#7fa8c9';
  g.font = '600 15px system-ui, sans-serif';
  g.fillText('MOUSE aim · HOLD throw · S sweep · A/D curl · R restart', W - 30, H - 20);
}

function drawAim(g, state) {
  const { aim } = state;
  if (!aim) return;
  // Power meter beside the hack.
  const x = 78, y0 = 520, h = 210;
  g.fillStyle = 'rgba(13,32,54,0.72)';
  roundRect(g, x - 24, y0 - h - 44, 48, h + 58, 14); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(g, x - 11, y0 - h, 22, h, 10); g.fill();
  const frac = clamp((aim.power - 200) / 520, 0, 1);
  const grad = g.createLinearGradient(0, y0, 0, y0 - h);
  grad.addColorStop(0, '#57d977');
  grad.addColorStop(0.62, '#ffd23e');
  grad.addColorStop(1, '#e2483d');
  g.fillStyle = grad;
  roundRect(g, x - 11, y0 - h * frac, 22, h * frac, 10); g.fill();
  // Crack threshold tick: the throw weight whose stone still arrives at
  // the house fast enough to fracture this ice on impact.
  const crackPower = Math.sqrt(state.ice.crackAt ** 2 + 2 * state.ice.friction * 880);
  const crackFrac = clamp((crackPower - 200) / 520, 0, 1);
  g.strokeStyle = '#40e0ff'; g.lineWidth = 3;
  line(g, x - 18, y0 - h * crackFrac, x + 18, y0 - h * crackFrac);
  g.fillStyle = '#eafcff';
  g.font = '800 13px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('CRACK', x, y0 - h * crackFrac - 12);
  g.fillText('POWER', x, y0 + 20);
  chip(g, HACK.x + 6, HACK.y - 58, aim.spin > 0 ? 'CURL ↷' : 'CURL ↶', 'rgba(13,32,54,0.8)', '#fff', 16);
}

function drawParticles(g, state) {
  for (const p of state.particles) {
    g.fillStyle = p.color;
    g.globalAlpha = clamp(p.life, 0, 1);
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

function drawTitle(g, state) {
  g.fillStyle = 'rgba(9,24,42,0.55)';
  g.fillRect(0, 64, W, H - 104);
  g.textAlign = 'center';
  g.fillStyle = PAPER;
  g.font = '900 64px system-ui, sans-serif';
  g.fillText('CRACK THE ICE,', W / 2, 212);
  g.fillText('SWEEP THE LINE', W / 2, 282);
  g.font = '700 24px system-ui, sans-serif';
  g.fillStyle = '#bfe3ff';
  g.fillText('Heavy takeouts fracture the sheet. Later stones bend on the crack —', W / 2, 336);
  g.fillText('sweep to hold your line. 8 ends · 8 stones a side · 4 ice types.', W / 2, 370);
  chip(g, W / 2, 448, 'CLICK OR PRESS SPACE TO PLAY', '#c72c6b', '#fff', 22);
  // The four sheets, previewed.
  ICE_TYPES.forEach((ice, i) => {
    const x = W / 2 - 330 + i * 220;
    g.fillStyle = ice.iceDeep;
    roundRect(g, x - 92, 512, 184, 74, 14); g.fill();
    g.strokeStyle = ice.board; g.lineWidth = 4; g.stroke();
    g.fillStyle = INK;
    g.font = '900 17px system-ui, sans-serif';
    g.fillText(ice.name, x, 540);
    g.font = '600 13px system-ui, sans-serif';
    g.fillText(`ENDS ${i * 2 + 1}–${i * 2 + 2}`, x, 564);
  });
}

function drawFinal(g, state) {
  const x = 52, y = 178, w = 400, h = 330;
  g.fillStyle = 'rgba(9,24,42,0.86)';
  roundRect(g, x, y, w, h, 22); g.fill();
  g.strokeStyle = 'rgba(159,198,230,0.6)'; g.lineWidth = 2; g.stroke();
  g.textAlign = 'left';
  g.fillStyle = '#9fc6e6';
  g.font = '800 16px system-ui, sans-serif';
  g.fillText('FINAL · CRACK THE ICE, SWEEP THE LINE', x + 28, y + 40);
  const winner = state.score.pink > state.score.blue ? 'pink' : 'blue';
  g.fillStyle = TEAMS[winner].main;
  g.font = '900 52px system-ui, sans-serif';
  g.fillText(`${TEAMS[winner].name} WINS`, x + 28, y + 96);
  g.fillStyle = PAPER;
  g.font = '900 40px system-ui, sans-serif';
  g.fillText(`${state.score.pink} – ${state.score.blue}`, x + 28, y + 148);
  g.font = '700 18px system-ui, sans-serif';
  g.fillStyle = '#cfe6ff';
  g.fillText(`8 ends · ${state.stats.cracks} cracks made · ${state.stats.sweeps} sweeps`, x + 28, y + 188);
  ICE_TYPES.forEach((ice, i) => {
    const ix = x + 28 + i * 90;
    const current = ice.id === state.ice.id;
    g.fillStyle = current ? ice.board : 'rgba(159,198,230,0.28)';
    roundRect(g, ix, y + 214, 78, 52, 10); g.fill();
    g.strokeStyle = current ? '#ffd23e' : 'rgba(159,198,230,0.45)';
    g.lineWidth = current ? 3.5 : 2; g.stroke();
    g.fillStyle = current ? '#fff' : '#9fc6e6';
    g.font = '900 11px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(ice.name.replace(' ICE', ''), ix + 39, y + 244);
    g.textAlign = 'left';
  });
  g.fillStyle = '#9fc6e6';
  g.font = '700 16px system-ui, sans-serif';
  g.fillText('4 ICE TYPES PLAYED · PRESS R TO REMATCH', x + 28, y + 302);
}

export function draw(g, state, now) {
  drawSheet(g, state);
  for (const c of state.cracks) drawCrack(g, c, now);
  for (const s of state.stones) if (!s.dead) drawTrail(g, s);
  for (const f of state.forecasts || []) drawForecast(g, f);
  const sorted = [...state.stones].filter((s) => !s.dead).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(g, s, now);
  if (state.movingStone && !state.movingStone.dead) {
    drawSweepers(g, state.movingStone, now, state.sweepingNow);
  }
  for (const f of state.forecasts || []) drawForecastLabel(g, f);
  drawParticles(g, state);
  if (state.phase === 'aim') drawAim(g, state);
  if (state.banner) {
    chip(g, W / 2, 122, state.banner, 'rgba(13,32,54,0.88)', '#fff', 26);
  }
  if (state.phase === 'title') drawTitle(g, state);
  if (state.phase === 'final') drawFinal(g, state);
  drawHud(g, state);
  drawBottom(g, state);
}
