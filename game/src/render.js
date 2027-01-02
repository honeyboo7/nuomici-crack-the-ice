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

// Arena frame: a thin, muted crowd band above the sheet carrying the game
// wordmark, plus one sponsor board fully inside the right edge, so the
// frame reads as a match in a venue, not a diagram. The crowd is seeded
// (mulberry), never Math.random, so screenshot scenes are reproducible.
// Nothing here covers ice, stones, house or trails.
function drawArena(g, state) {
  g.fillStyle = '#0a1a2e';
  g.fillRect(0, 64, W, 32);
  const rng = mulberry(4242);
  const coats = ['#9c4a44', '#b8a24e', '#4a6f9c', '#a85f7d', '#5d8a68', '#c9d4dc', '#a07a3e'];
  g.globalAlpha = 0.62;
  for (let row = 0; row < 2; row++) {
    for (let x = 14 + row * 11; x < W - 8; x += 23) {
      if (x > 322 && x < 958) continue; // wordmark gap
      const y = 73 + row * 13 + rng() * 3;
      g.fillStyle = coats[Math.floor(rng() * coats.length)];
      g.beginPath(); g.arc(x, y + 4.5, 4.6, Math.PI, 0); g.fill();
      g.fillStyle = '#d9b48f';
      g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
  // Wordmark banner: the game's name, desaturated so the cover fork and
  // its verdict rings stay the first read.
  g.fillStyle = '#5e3a50';
  roundRect(g, 332, 65, 616, 30, 8); g.fill();
  g.strokeStyle = 'rgba(255,211,228,0.55)'; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = '#fdf3f7';
  g.font = '900 26px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CRACK THE ICE, SWEEP THE LINE · ARENA', W / 2, 81);
}

// Right sponsor board, drawn after the sheet so it sits fully inside the
// frame edge with no clipped sliver (the old left board was half-covered
// by the sheet rail and read as a cropping error).
function drawSideBoard(g) {
  g.fillStyle = '#6e3350';
  g.fillRect(W - 28, 96, 28, 584);
  g.save();
  g.translate(W - 14, 388);
  g.rotate(-Math.PI / 2);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.font = '900 16px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('4 RIVAL SKIPS'.split('').join(' '), 0, 0);
  g.restore();
}

function drawSheet(g, state) {
  const { ice } = state;
  // Boards and the dark surround.
  g.fillStyle = '#0d2036';
  g.fillRect(0, 0, W, H);
  drawArena(g, state);
  g.fillStyle = ice.board;
  roundRect(g, SHEET.x - 14, SHEET.y - 6, SHEET.w + 28, SHEET.h + 20, 26);
  g.fill();
  g.save();
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  g.clip();
  g.drawImage(iceTexture(ice), SHEET.x, SHEET.y);
  // Vignette: darkened sheet edges and a deep-blue rail so the bright ice
  // and the glowing groove carry the contrast at thumbnail size.
  const vig = g.createRadialGradient(W / 2, H / 2, 330, W / 2, H / 2, 860);
  vig.addColorStop(0, 'rgba(10,30,55,0)');
  vig.addColorStop(1, 'rgba(10,30,55,0.34)');
  g.fillStyle = vig;
  g.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);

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
  g.font = '800 17px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textAlign = 'left';
  g.fillText('HOG LINE', HOG_X + 44, SHEET.y + 30);
  g.textAlign = 'center';
  g.strokeStyle = ice.line; g.lineWidth = 3;
  line(g, HOUSE.x + HOUSE.r + 34, SHEET.y + 16, HOUSE.x + HOUSE.r + 34, SHEET.y + SHEET.h - 16);
  // The hack: a steel plate with two rubber footholds, drawn as equipment
  // rather than two stray dark blocks.
  g.fillStyle = '#5b7186';
  roundRect(g, HACK.x - 46, HACK.y - 44, 30, 88, 8); g.fill();
  g.strokeStyle = 'rgba(18,40,63,0.6)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#22384f';
  roundRect(g, HACK.x - 40, HACK.y - 36, 18, 30, 5); g.fill();
  roundRect(g, HACK.x - 40, HACK.y + 6, 18, 30, 5); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (const dy of [-36, 6]) for (let i = 0; i < 3; i++) g.fillRect(HACK.x - 37, HACK.y + dy + 5 + i * 9, 12, 3);
  g.fillStyle = 'rgba(18,40,63,0.75)';
  g.font = '800 15px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('HACK', HACK.x - 31, HACK.y - 56);
  // Stone racks in the left corners: stones still to throw this end.
  for (const [team, ry] of [['pink', SHEET.y + 44], ['blue', SHEET.y + SHEET.h - 44]]) {
    g.fillStyle = 'rgba(13,32,54,0.55)';
    roundRect(g, SHEET.x + 22, ry - 24, 252, 48, 14); g.fill();
    g.fillStyle = '#cfe6ff';
    g.font = '800 15px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`${TEAMS[team].name} LEFT`, SHEET.x + 32, ry + 1);
    for (let i = 0; i < STONES_PER_END; i++) {
      const x = SHEET.x + 126 + i * 19;
      g.fillStyle = i < state.thrown[team] ? 'rgba(255,255,255,0.16)' : TEAMS[team].main;
      g.beginPath(); g.arc(x, ry, 8.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 1.6; g.stroke();
    }
  }
  g.restore();
  drawSideBoard(g);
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
  if (c.sealed) {
    // Sealed flat: a pale scar, no glow — the bend is gone this end.
    trace(20, 'rgba(120,150,175,0.35)');
    trace(6, 'rgba(235,245,252,0.75)');
    g.restore();
    return;
  }
  const deep = c.depth ? 1.35 : 1;
  trace(52 * deep, 'rgba(64,224,255,0.15)');
  trace(34 * deep, 'rgba(8,58,84,0.90)');
  trace(18 * deep, `rgba(64,224,255,${0.62 * pulse})`);
  trace(7, 'rgba(240,253,255,0.95)');
  // A couple of branch fractures feathering off the main groove.
  g.strokeStyle = 'rgba(8,58,84,0.45)';
  g.lineWidth = 4;
  for (let i = 3; i < segs - 1; i += 6) {
    const p = pts[i];
    const side = i % 2 ? 1 : -1;
    const bl = 18 + rng() * 18;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + (nx * side + ux * 0.5) * bl, p.y + (ny * side + uy * 0.5) * bl);
    g.stroke();
  }
  // Subtle chevrons showing which way the groove bends a stone.
  g.strokeStyle = 'rgba(234,252,255,0.85)';
  g.lineWidth = 6;
  for (const t of [0.34, 0.68]) {
    const x = c.x1 + (c.x2 - c.x1) * t, y = c.y1 + (c.y2 - c.y1) * t;
    g.beginPath();
    g.moveTo(x - ux * 13 - nx * 12, y - uy * 13 - ny * 12);
    g.lineTo(x + ux * 13, y + uy * 13);
    g.lineTo(x - ux * 13 + nx * 12, y - uy * 13 + ny * 12);
    g.stroke();
  }
  // White impact star at the fracture point: this groove was struck here.
  const mx = (c.x1 + c.x2) / 2, my = (c.y1 + c.y2) / 2;
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 3.5;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.beginPath();
    g.moveTo(mx + Math.cos(a) * 7, my + Math.sin(a) * 7);
    g.lineTo(mx + Math.cos(a) * 18, my + Math.sin(a) * 18);
    g.stroke();
  }
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(mx, my, 5, 0, Math.PI * 2); g.fill();
  g.restore();
}

// Deepened-crack status labels, drawn in the top pass (after stones) at the
// crack's tail end, offset along its normal so the chip never sits on a
// stone face or the groove's impact star.
function drawCrackLabels(g, state) {
  for (const c of state.cracks) {
    if (!c.depth || c.sealed) continue;
    const len = Math.hypot(c.x2 - c.x1, c.y2 - c.y1) || 1;
    const nx = -(c.y2 - c.y1) / len, ny = (c.x2 - c.x1) / len;
    const lx = clamp(c.x2 + nx * 62, 150, W - 150);
    const ly = clamp(c.y2 + ny * 62, 140, H - 90);
    chip(g, lx, ly, 'DEFLECTION ×2', '#8e2a63', '#fff', 20);
  }
}

function drawTrail(g, stone) {
  if (stone.trail.length < 2) return;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const boost = stone.trailBoost || 1;
  const path = (pts) => {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
    g.stroke();
  };
  // Unswept approach: a faint polished line.
  const plain = stone.trail.filter((p) => !p.swept);
  if (plain.length > 1) {
    g.strokeStyle = 'rgba(120,170,210,0.28)';
    g.lineWidth = 16 * boost;
    path(plain);
  }
  // Swept ice: one continuous streak, cool-grey outline under a bright
  // core so it keeps contrast against pale ice at thumbnail size.
  const swept = stone.trail.filter((p) => p.swept);
  if (swept.length > 1) {
    g.strokeStyle = `rgba(70,105,140,${Math.min(0.6, 0.42 * boost)})`;
    g.lineWidth = 46 * boost;
    path(swept);
    g.strokeStyle = `rgba(255,255,255,${Math.min(0.92, 0.68 * boost)})`;
    g.lineWidth = 36 * boost;
    path(swept);
  }
  g.restore();
}

function drawStone(g, s, now) {
  const team = TEAMS[s.team];
  const R = STONE_R * (s.scale || 1);
  // Soft shadow from the one light source, up and to the left.
  g.fillStyle = 'rgba(18,40,63,0.30)';
  g.beginPath();
  g.ellipse(s.x + 8, s.y + 13, R * 1.02, R * 0.82, 0, 0, Math.PI * 2);
  g.fill();
  const body = g.createRadialGradient(s.x - 11, s.y - 13, 4, s.x, s.y, R);
  body.addColorStop(0, '#f2f5f7');
  body.addColorStop(0.55, '#c3ccd4');
  body.addColorStop(1, '#7e8b97');
  g.fillStyle = body;
  g.beginPath(); g.arc(s.x, s.y, R, 0, Math.PI * 2); g.fill();
  // Team-colour rim so pink vs blue reads at thumbnail size.
  g.strokeStyle = team.main;
  g.lineWidth = 9;
  g.beginPath(); g.arc(s.x, s.y, R - 4.5, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(18,40,63,0.45)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(s.x, s.y, R, 0, Math.PI * 2); g.stroke();
  // Granite speckle.
  const rng = mulberry(s.id * 131);
  g.fillStyle = 'rgba(70,85,100,0.5)';
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, r = rng() * (R - 7);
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
  g.beginPath(); g.arc(0, 0, R * 0.46, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
  g.fillStyle = team.main;
  roundRect(g, -R * 0.55, -6.5, R * 1.1, 13, 6.5);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(g, -R * 0.55, -6.5, R * 1.1, 5.5, 2.5);
  g.fill();
  g.fillStyle = team.dark;
  g.beginPath(); g.arc(0, 0, 4.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

// Two sweepers in team kit working in front of a sliding stone: cap, jacket
// in team colours, legs driving, brush in both hands on the ice.
function drawSweepers(g, s, now, active) {
  if (!s.moving) return;
  const sp = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / sp, uy = s.vy / sp;
  const nx = -uy, ny = ux;
  // Default: both sweepers work just ahead of the stone. A scene may pass
  // explicit along/side offsets (cover: one upstream, one house-side) so
  // the figures never stand on the decision fork.
  const spots = s.sweeperSpots || [
    { along: STONE_R + 34, side: -38 }, { along: STONE_R + 34, side: 38 },
  ];
  for (const spot of spots) {
    const side = spot.side < 0 ? -1 : 1;
    const wob = Math.sin(now / 55 + side * 2.1) * (active ? 13 : 5);
    const bx = s.x + ux * spot.along + nx * spot.side + ux * wob * 0.4;
    const by = s.y + uy * spot.along + ny * spot.side + ny * wob;
    g.save();
    g.translate(bx, by);
    g.rotate(Math.atan2(uy, ux));
    const team = TEAMS[s.team];
    const stride = Math.sin(now / 90 + side * 2.4) * (active ? 7 : 3);
    // Legs (dark trousers) trailing behind the brush.
    g.strokeStyle = '#22384f';
    g.lineWidth = 8; g.lineCap = 'round';
    line(g, 52, side * 22, 78 + stride, side * 30);
    line(g, 52, side * 22, 76 - stride, side * 12);
    // Torso leaning over the brush, team jacket.
    g.strokeStyle = team.main;
    g.lineWidth = 17;
    line(g, 34, side * 17, 54, side * 23);
    g.strokeStyle = team.dark;
    g.lineWidth = 5;
    line(g, 40, side * 19, 52, side * 22);
    // Arms down the handle.
    g.strokeStyle = team.dark;
    g.lineWidth = 6.5;
    line(g, 38, side * 18, 14, side * 4);
    // Head with team cap.
    g.fillStyle = '#f2c9a0';
    g.beginPath(); g.arc(58, side * 25, 10.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = team.dark;
    g.beginPath(); g.arc(58, side * 25, 10.5, Math.PI * 0.95, Math.PI * 1.95); g.fill();
    g.fillRect(46, side * 25 - 3, 13, 5);
    // Brush shaft and head on the ice.
    g.strokeStyle = '#8a5a33';
    g.lineWidth = 6;
    line(g, 6, 0, 40, side * 17);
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
  g.lineWidth = f.active ? 16 : 17;
  g.setLineDash(f.dashed ? [30, 16] : []);
  g.beginPath();
  g.moveTo(f.pts[0].x, f.pts[0].y);
  for (const p of f.pts.slice(1)) g.lineTo(p.x, p.y);
  g.stroke();
  g.setLineDash([]);
  const end = f.pts[f.pts.length - 1];
  // Endpoint verdict: target rings + check where the swept line finishes,
  // a red crossed ring where the bent line dies outside the house. Shape
  // survives thumbnail size even when the label text does not.
  if (f.verdict === 'good') {
    for (const [r, col] of [[30, '#0e7490'], [21, '#ffffff'], [12, '#22d3ee']]) {
      g.fillStyle = col;
      g.beginPath(); g.arc(end.x, end.y, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(end.x - 9, end.y + 1); g.lineTo(end.x - 3, end.y + 8); g.lineTo(end.x + 11, end.y - 8);
    g.stroke();
  } else if (f.verdict === 'bad') {
    g.strokeStyle = '#e2483d'; g.lineWidth = 9;
    g.beginPath(); g.arc(end.x, end.y, 24, 0, Math.PI * 2); g.stroke();
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(end.x - 13, end.y - 13); g.lineTo(end.x + 13, end.y + 13);
    g.moveTo(end.x + 13, end.y - 13); g.lineTo(end.x - 13, end.y + 13);
    g.stroke();
  } else if (f.verdict === 'hold') {
    // Line-held marker (no target rings): the swept line stays straight
    // but does not finish on the button, so it must not borrow the
    // cover's check-on-button symbol.
    const prev = f.pts[Math.max(0, f.pts.length - 4)];
    const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
    g.strokeStyle = '#0e7490'; g.lineWidth = 9; g.lineCap = 'round';
    for (const back of [0, 26]) {
      const cx = end.x - Math.cos(ang) * back, cy = end.y - Math.sin(ang) * back;
      g.beginPath();
      g.moveTo(cx - Math.cos(ang + 2.5) * 20, cy - Math.sin(ang + 2.5) * 20);
      g.lineTo(cx, cy);
      g.lineTo(cx - Math.cos(ang - 2.5) * 20, cy - Math.sin(ang - 2.5) * 20);
      g.stroke();
    }
  } else {
    g.fillStyle = f.color;
    g.beginPath(); g.arc(end.x, end.y, 11, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
  }
  g.restore();
}

function drawForecastLabel(g, f) {
  if (!f.label || !f.pts || f.pts.length < 2) return;
  const mid = f.pts[Math.floor(f.pts.length * (f.labelAt ?? 0.62))];
  chip(g, mid.x, mid.y + (f.labelDy ?? -34), f.label,
    f.active ? f.chipFill : 'rgba(120,72,4,0.94)', '#fff', 27);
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
  g.font = '700 16px system-ui, sans-serif';
  g.fillStyle = '#9fc6e6';
  g.fillText(state.ice.name, 30, 54);
  if (state.rival) {
    chip(g, 292, 32, `TIER ${state.tier}/4 · ${state.rival.name}`,
      state.rival.color, '#fff', 18);
  }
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
  chip(g, W - 300, 32, `HAMMER ${hammerTeam.name}`, hammerTeam.dark, '#fff', 19);
  g.textAlign = 'left';
  g.fillStyle = PAPER;
  g.font = '800 18px system-ui, sans-serif';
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
  g.font = '700 18px system-ui, sans-serif';
  g.fillText(state.message || '', 30, H - 20);
  g.textAlign = 'right';
  if (state.coach) {
    g.fillStyle = '#ffd23e';
    g.font = '800 17px system-ui, sans-serif';
    g.fillText(state.coach, W - 30, H - 20);
  } else {
    g.fillStyle = '#7fa8c9';
    g.font = '600 16px system-ui, sans-serif';
    g.fillText('MOUSE aim · HOLD throw · S sweep · click crack: seal/deepen', W - 30, H - 20);
  }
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
  chip(g, HACK.x + 52, HACK.y - 58, aim.spin > 0 ? 'CURL ↷' : 'CURL ↶', 'rgba(13,32,54,0.8)', '#fff', 16);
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
  g.fillText('sweep to hold your line, or seal the crack flat. 8 ends · 4 rival skips.', W / 2, 370);
  if (state.rivals) {
    g.font = '900 19px system-ui, sans-serif';
    g.fillStyle = '#ffd23e';
    g.fillText('CHAMPIONSHIP LADDER — BEAT EACH SKIP TO CLIMB', W / 2, 408);
    state.rivals.forEach((r, i) => {
      const x = W / 2 - 330 + i * 220;
      const unlocked = i < state.unlocked;
      const current = i === state.tier - 1;
      g.fillStyle = current ? r.color : 'rgba(159,198,230,0.25)';
      roundRect(g, x - 92, 424, 184, 52, 12); g.fill();
      if (current) { g.strokeStyle = '#ffd23e'; g.lineWidth = 3; g.stroke(); }
      g.fillStyle = current ? '#fff' : '#9fc6e6';
      g.font = '900 16px system-ui, sans-serif';
      g.fillText(unlocked ? `${i + 1}. ${r.name}` : `${i + 1}. ???`, x, 442);
      g.font = '700 12px system-ui, sans-serif';
      g.fillText(unlocked ? r.style : 'LOCKED', x, 462);
    });
  }
  chip(g, W / 2, 502, 'CLICK OR PRESS SPACE TO PLAY', '#c72c6b', '#fff', 22);
  // The four sheets, previewed.
  ICE_TYPES.forEach((ice, i) => {
    const x = W / 2 - 330 + i * 220;
    g.fillStyle = ice.iceDeep;
    roundRect(g, x - 92, 536, 184, 74, 14); g.fill();
    g.strokeStyle = ice.board; g.lineWidth = 4; g.stroke();
    g.fillStyle = INK;
    g.font = '900 17px system-ui, sans-serif';
    g.fillText(ice.name, x, 564);
    g.font = '600 13px system-ui, sans-serif';
    g.fillText(`ENDS ${i * 2 + 1}–${i * 2 + 2}`, x, 588);
  });
}

function drawFinal(g, state) {
  const x = 52, y = 176, w = 412, h = 410;
  g.fillStyle = '#09182a';
  roundRect(g, x, y, w, h, 22); g.fill();
  g.strokeStyle = 'rgba(159,198,230,0.6)'; g.lineWidth = 2; g.stroke();
  g.textAlign = 'left';
  g.fillStyle = '#9fc6e6';
  g.font = '800 16px system-ui, sans-serif';
  g.fillText('FINAL · SEAL OR DEEPEN', x + 28, y + 34);
  const winner = state.score.pink > state.score.blue ? 'pink' : 'blue';
  g.fillStyle = TEAMS[winner].main;
  g.font = '900 50px system-ui, sans-serif';
  g.fillText(`${TEAMS[winner].name} WINS`, x + 28, y + 86);
  g.fillStyle = PAPER;
  g.font = '900 38px system-ui, sans-serif';
  g.fillText(`${state.score.pink} – ${state.score.blue}`, x + 28, y + 132);
  g.font = '700 18px system-ui, sans-serif';
  g.fillStyle = '#cfe6ff';
  g.fillText(`8 ends · ${state.stats.cracks} cracks · ${state.stats.sweeps} sweeps`, x + 28, y + 166);
  g.fillStyle = '#ffd23e';
  g.font = '900 19px system-ui, sans-serif';
  g.fillText(`SEALED ${state.stats.sealed || 0} · DEEPENED ${state.stats.deepened || 0}`, x + 28, y + 196);
  ICE_TYPES.forEach((ice, i) => {
    const ix = x + 28 + (i % 2) * 184;
    const iy = y + 214 + Math.floor(i / 2) * 62;
    const current = ice.id === state.ice.id;
    g.fillStyle = current ? ice.board : 'rgba(39,75,115,0.85)';
    roundRect(g, ix, iy, 172, 54, 10); g.fill();
    g.strokeStyle = current ? '#ffd23e' : 'rgba(159,198,230,0.8)';
    g.lineWidth = current ? 3.5 : 2; g.stroke();
    g.fillStyle = '#ffffff';
    g.font = '900 17px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(ice.name, ix + 14, iy + 20);
    g.font = '700 16px system-ui, sans-serif';
    g.fillStyle = '#cfe6ff';
    g.fillText(ice.param, ix + 14, iy + 42);
    g.strokeStyle = '#57d977'; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ix + 142, iy + 16); g.lineTo(ix + 149, iy + 23); g.lineTo(ix + 162, iy + 8);
    g.stroke();
  });
  g.fillStyle = '#ffd23e';
  g.font = '900 19px system-ui, sans-serif';
  g.fillText(state.ladderLine || '4 ICE TYPES PLAYED', x + 28, y + 362);
  g.fillStyle = '#9fc6e6';
  g.font = '700 16px system-ui, sans-serif';
  g.fillText('PRESS R TO REMATCH', x + 28, y + 390);
}

// Opponent card overlaid on a live sheet shot: avatar block, name, style
// tag and ladder record. Never a standalone card screen.
function drawRivalCard(g, state) {
  const card = state.rivalCard;
  if (!card) return;
  const { rival, x, y } = card;
  const w = 326, h = 104;
  g.save();
  g.fillStyle = 'rgba(9,24,42,0.88)';
  roundRect(g, x, y, w, h, 16); g.fill();
  g.strokeStyle = rival.color; g.lineWidth = 3; g.stroke();
  // Avatar: rival-colour stone with handle.
  g.fillStyle = '#e8edf1';
  g.beginPath(); g.arc(x + 52, y + 52, 34, 0, Math.PI * 2); g.fill();
  g.strokeStyle = rival.color; g.lineWidth = 8;
  g.beginPath(); g.arc(x + 52, y + 52, 29, 0, Math.PI * 2); g.stroke();
  g.fillStyle = rival.color;
  roundRect(g, x + 52 - 19, y + 46, 38, 12, 6); g.fill();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.font = '900 25px system-ui, sans-serif';
  g.fillText(`${rival.name}`, x + 102, y + 30);
  g.fillStyle = rival.color;
  g.font = '900 18px system-ui, sans-serif';
  g.fillText(rival.style, x + 102, y + 56);
  g.fillStyle = '#cfe6ff';
  g.font = '700 16px system-ui, sans-serif';
  g.fillText(card.record, x + 102, y + 80);
  g.restore();
}

// Four-cell ladder progress track on the cover: beaten rivals ticked,
// current rival lit, final rival still to play.
function drawLadderTrack(g, state) {
  if (!state.ladderTrack) return;
  const names = ['BRUNO', 'WALLACE', 'SABLE', 'VESPER'];
  const x = 56, y = 518, cw = 118, h = 52;
  g.save();
  g.fillStyle = 'rgba(9,24,42,0.88)';
  roundRect(g, x - 8, y - 8, cw * 4 + 16, h + 16, 16); g.fill();
  names.forEach((name, i) => {
    const cx = x + i * cw;
    const beaten = i < state.tier - 1;
    const current = i === state.tier - 1;
    g.fillStyle = current ? '#0e7490' : 'rgba(39,75,115,0.85)';
    roundRect(g, cx + 4, y, cw - 8, h, 10); g.fill();
    g.strokeStyle = current ? '#ffd23e' : 'rgba(159,198,230,0.7)';
    g.lineWidth = current ? 3 : 1.6; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = '900 17px system-ui, sans-serif';
    g.fillText(name, cx + cw / 2, y + 18);
    g.font = '900 18px system-ui, sans-serif';
    g.fillStyle = beaten ? '#57d977' : current ? '#ffd23e' : '#9fc6e6';
    g.fillText(beaten ? '✓ BEATEN' : current ? '● NOW' : 'TO PLAY', cx + cw / 2, y + 39);
  });
  g.restore();
}


// Scout pill: the rival's real planned intent, top-centre inside the sheet.
function drawScout(g, state) {
  if (!state.scout) return;
  g.font = '800 18px system-ui, sans-serif';
  const w = g.measureText(state.scout).width + 44;
  const x = W / 2 - w / 2, y = 106;
  g.fillStyle = 'rgba(9,24,42,0.9)';
  roundRect(g, x, y, w, 36, 18); g.fill();
  g.strokeStyle = '#ffd23e'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#ffe9a8';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(state.scout, W / 2, y + 19);
}

// SEAL / DEEPEN option cards. Each card carries a mini trajectory preview
// computed by the same physics (previewIceEdit), a miniature house as the
// reference frame, and the true endpoint verdict (distance from the button
// measured off the preview points, never typed by hand). Card colours are
// white-blue (seal flat) vs magenta (deepen) so they cannot be misread as
// the cyan/amber sweep forecast pair. The panel is narrow enough that the
// crack being edited stays fully visible beside it.
export const ICE_PANEL = { x: 306, y: 472, w: 518, h: 176 };
function drawIcePanel(g, state) {
  const panel = state.icePanel;
  if (!panel) return;
  const { x, y, w, h } = ICE_PANEL;
  const crackNo = state.cracks.indexOf(panel.crack) + 1;
  g.save();
  g.fillStyle = 'rgba(9,24,42,0.94)';
  roundRect(g, x, y, w, h, 18); g.fill();
  g.strokeStyle = '#e8f4ff'; g.lineWidth = 2.5; g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.font = '900 19px system-ui, sans-serif';
  g.fillText(panel.blocked
    ? `ICE EDIT · crack ${crackNo} of ${state.cracks.length} — BLOCKED`
    : `ICE EDIT · crack ${crackNo} of ${state.cracks.length} · once per end`,
  x + 18, y + 24);
  const verdict = (pts) => {
    if (!pts || pts.length < 2) return '';
    const end = pts[pts.length - 1];
    const d = Math.round(Math.hypot(end.x - HOUSE.x, end.y - HOUSE.y));
    return d <= HOUSE.r ? `✓ IN · ${d}px from button` : `✕ OUT · ${d}px from button`;
  };
  const cards = [
    {
      key: '1', title: 'SEAL', sub: 'seal it flat — bend gone',
      pts: panel.sealPts, color: '#bfe3ff', fill: '#1d425f', icon: 'flat',
    },
    {
      key: '2', title: 'DEEPEN', sub: 'deflection ×2 — bend doubles',
      pts: panel.deepenPts, color: '#ff8fd6', fill: '#5b2149', icon: 'bend',
    },
  ];
  cards.forEach((card, i) => {
    const cx = x + 14 + i * 251, cy = y + 42, cw = 239, ch = 122;
    g.fillStyle = panel.blocked ? 'rgba(70,85,100,0.55)' : card.fill;
    roundRect(g, cx, cy, cw, ch, 14); g.fill();
    g.strokeStyle = panel.blocked ? '#8aa4ba' : card.color;
    g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#ffffff';
    g.font = '900 22px system-ui, sans-serif';
    g.fillText(`${card.key} · ${card.title}`, cx + 14, cy + 21);
    // Icon: a flat bar for seal, a bent chevron for deepen.
    g.strokeStyle = card.color; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath();
    if (card.icon === 'flat') {
      g.moveTo(cx + cw - 44, cy + 21); g.lineTo(cx + cw - 14, cy + 21);
    } else {
      g.moveTo(cx + cw - 44, cy + 13); g.lineTo(cx + cw - 28, cy + 28);
      g.lineTo(cx + cw - 12, cy + 13);
    }
    g.stroke();
    g.font = '700 16px system-ui, sans-serif';
    g.fillStyle = '#eaf6ff';
    g.fillText(panel.blocked ? 'BLOCKED — stone on ice' : card.sub, cx + 14, cy + 45);
    g.font = '900 16px system-ui, sans-serif';
    g.fillStyle = panel.blocked ? '#c9d4dc' : card.color;
    g.fillText(panel.blocked ? 'cannot edit this crack' : verdict(card.pts), cx + 14, cy + 68);
    // Mini preview over the house end of the sheet (x 600..1230, y 170..670)
    // so the miniature house rings are the reference the line is judged by.
    const px0 = cx + 12, pw = cw - 24, py0 = cy + 78, ph = 40;
    const mx = (px) => px0 + ((px - 600) / 630) * pw;
    const my = (py) => py0 + ((py - 170) / 500) * ph;
    g.save();
    roundRect(g, px0 - 4, py0 - 4, pw + 8, ph + 8, 8);
    g.fillStyle = 'rgba(220,238,250,0.16)'; g.fill();
    g.clip();
    // Miniature house rings (ellipses under the anisotropic map).
    for (const [r, col] of [
      [HOUSE.r, '#2f6fb4'], [HOUSE.r * 0.68, '#f7fbff'],
      [HOUSE.r * 0.4, '#e2483d'], [HOUSE.r * 0.16, '#f7fbff'],
    ]) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(mx(HOUSE.x), my(HOUSE.y), (r / 630) * pw, (r / 500) * ph, 0, 0, Math.PI * 2);
      g.fill();
    }
    // The crack being edited, in mini-map coords.
    const c = panel.crack;
    if (c) {
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(mx(c.x1), my(c.y1)); g.lineTo(mx(c.x2), my(c.y2)); g.stroke();
    }
    if (card.pts && card.pts.length > 1) {
      const pts = card.pts.filter((pt) => pt.x >= 590);
      g.strokeStyle = panel.blocked ? '#8aa4ba' : card.color;
      g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(mx(pts[0].x), my(pts[0].y));
      for (const pt of pts.slice(1)) g.lineTo(mx(pt.x), my(pt.y));
      g.stroke();
      const end = card.pts[card.pts.length - 1];
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#12283f'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(mx(end.x), my(end.y), 7, 0, Math.PI * 2);
      g.fill(); g.stroke();
    }
    g.restore();
  });
  g.restore();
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
  drawCrackLabels(g, state);
  drawParticles(g, state);
  if (state.phase === 'aim') drawAim(g, state);
  if (state.icePanel && state.icePanel.crack) {
    // The crack being edited: white outline rails along both edges of the
    // groove plus a THIS CRACK tag with a leader, so the panel's two
    // options visibly belong to this one crack. Fixed alpha (no time
    // pulse) keeps screenshot scenes byte-reproducible.
    const c = state.icePanel.crack;
    const len = Math.hypot(c.x2 - c.x1, c.y2 - c.y1) || 1;
    const nx = -(c.y2 - c.y1) / len, ny = (c.x2 - c.x1) / len;
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 6; g.lineCap = 'round';
    for (const off of [-31, 31]) {
      g.beginPath();
      g.moveTo(c.x1 + nx * off, c.y1 + ny * off);
      g.lineTo(c.x2 + nx * off, c.y2 + ny * off);
      g.stroke();
    }
    const mx = (c.x1 + c.x2) / 2, my = (c.y1 + c.y2) / 2;
    // Tag placement: first candidate clear of the option panel and frame.
    const cand = [[-200, -70], [-180, 70], [180, -130], [130, 150], [-70, -180], [70, 180]]
      .map(([dx, dy]) => [clamp(mx + dx, 120, W - 120), clamp(my + dy, 140, H - 90)])
      .find(([px, py]) => !(px > ICE_PANEL.x - 90 && px < ICE_PANEL.x + ICE_PANEL.w + 90
        && py > ICE_PANEL.y - 40 && py < ICE_PANEL.y + ICE_PANEL.h + 40))
      || [mx - 200, my - 70];
    const [lx, ly] = cand;
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 3.5;
    const t = clamp(((lx - c.x1) * (c.x2 - c.x1) + (ly - c.y1) * (c.y2 - c.y1)) / (len * len), 0, 1);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(c.x1 + (c.x2 - c.x1) * t, c.y1 + (c.y2 - c.y1) * t);
    g.stroke();
    chip(g, lx, ly, 'THIS CRACK', '#ffffff', '#12283f', 19);
    g.restore();
  }
  drawScout(g, state);
  if (state.banner) {
    chip(g, W / 2, state.scout ? 168 : 130, state.banner, 'rgba(13,32,54,0.88)', '#fff', 26);
  }
  drawIcePanel(g, state);
  if (state.phase === 'title') drawTitle(g, state);
  if (state.phase === 'final') drawFinal(g, state);
  drawRivalCard(g, state);
  drawLadderTrack(g, state);
  drawHud(g, state);
  drawBottom(g, state);
}
