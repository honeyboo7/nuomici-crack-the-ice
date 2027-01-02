// Crack the Ice, Sweep the Line — shared constants and the four ice types.
// The sheet is drawn left (hack) to right (house) on a 1280x720 canvas.

export const W = 1280;
export const H = 720;

export const SHEET = { x: 28, y: 96, w: 1224, h: 568 }; // arena frame: crowd band above
export const HOUSE = { x: 1035, y: 380, r: 148 };
export const HACK = { x: 150, y: 380 };
export const HOG_X = 735;          // a stone that stops short of here is removed
export const BACK_X = 1218;        // back board
export const STONE_R = 36;          // diameter 72px = 5.6% of frame width

export const ENDS = 8;
export const STONES_PER_END = 8;   // per team
export const SWEEPS_PER_END = 3;   // sweep charges per team per end

export const TEAMS = {
  pink: { name: 'PINK', main: '#ff5f9e', dark: '#c72c6b', light: '#ffd3e4' },
  blue: { name: 'BLUE', main: '#3d8bff', dark: '#1d5fc4', light: '#cfe6ff' },
};

// Ice rotates every two ends, so one match plays all four sheets.
// friction: deceleration px/s^2. curl: lateral acceleration at low speed.
// crackAt: collision impulse (px/s of closing speed) that fractures the ice.
export const ICE_TYPES = [
  {
    id: 'club', name: 'CLUB ICE', friction: 54, curl: 15, crackAt: 300,
    ice: '#cfe6f3', iceDeep: '#a8cde6', line: '#7fb3d5', board: '#274b73',
    note: 'balanced sheet', param: 'balanced · mid grip',
  },
  {
    id: 'glass', name: 'GLASS ICE', friction: 42, curl: 21, crackAt: 345,
    ice: '#d8edf8', iceDeep: '#aed6ee', line: '#8fc7e8', board: '#1f4a6e',
    note: 'fast, big curl, hard to crack', param: 'fast · big curl',
  },
  {
    id: 'frost', name: 'FROST ICE', friction: 66, curl: 10, crackAt: 250,
    ice: '#e2ecf1', iceDeep: '#bcccda', line: '#93aebe', board: '#3a5a74',
    note: 'slow, straight, cracks easily', param: 'slow · cracks early',
  },
  {
    id: 'deep', name: 'DEEP BLUE ICE', friction: 48, curl: 18, crackAt: 285,
    ice: '#bcd9ef', iceDeep: '#87b7dd', line: '#5f97c4', board: '#173a5e',
    note: 'night sheet, lively stones', param: 'lively · night ice',
  },
];

export function iceForEnd(end) {
  return ICE_TYPES[Math.min(ICE_TYPES.length - 1, Math.floor((end - 1) / 2))];
}

// Deterministic RNG so screenshot scenes and AI error are reproducible.
export function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
