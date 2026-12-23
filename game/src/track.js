// track.js — the circuit: a closed spline, sampled into a centerline the
// racers follow, with road width, item rows and a start/finish line.

export const TRACK = {
  name: "Moonberry Circuit",
  roadHalf: 86,          // half the road width in world units
  laps: 3,
  // Control points of the closed loop (world units). The loop has a fast
  // sweeper, a tight hairpin and a shortcut across the infield grass.
  points: [
    [0, -620], [420, -600], [760, -430], [860, -90], [700, 190],
    [820, 470], [560, 700], [180, 640], [-60, 860], [-470, 780],
    [-720, 470], [-560, 150], [-860, -160], [-760, -500], [-380, -660],
  ],
};

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the spline into evenly spaced centerline points with headings.
export function buildCenterline(samplesPerSegment = 26) {
  const pts = TRACK.points, n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < samplesPerSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / samplesPerSegment);
      out.push({ x, y, angle: 0, curve: 0 });
    }
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < out.length; i++) {
    const prev = out[(i - 4 + out.length) % out.length], next = out[(i + 4) % out.length];
    let d = next.angle - prev.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    out[i].curve = d;
  }
  return out;
}

// Nearest centerline index to a position, searching near a hint index.
export function nearestIndex(line, x, y, hint) {
  const n = line.length;
  let best = hint, bestD = Infinity;
  for (let k = -40; k <= 60; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = line[i].x - x, dy = line[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Item box rows sit at these fractions of a lap, five boxes across the road.
export const ITEM_ROWS = [0.16, 0.38, 0.57, 0.79];

export function itemBoxPositions(line) {
  const boxes = [];
  for (const f of ITEM_ROWS) {
    const i = Math.floor(f * line.length) % line.length;
    const c = line[i], nx = -Math.sin(c.angle), ny = Math.cos(c.angle);
    for (const off of [-56, -28, 0, 28, 56]) {
      boxes.push({ x: c.x + nx * off, y: c.y + ny * off, taken: 0, row: f });
    }
  }
  return boxes;
}

// Decorative trees and rocks scattered off the road, seeded so every
// visit to Moonberry Circuit looks the same.
export function scatterDecor(line) {
  let seed = 1234567;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const decor = [];
  for (let tries = 0; tries < 900 && decor.length < 150; tries++) {
    const x = -1150 + rand() * 2300, y = -950 + rand() * 2050;
    let clear = true;
    for (let i = 0; i < line.length; i += 6) {
      const dx = line[i].x - x, dy = line[i].y - y;
      if (dx * dx + dy * dy < 150 * 150) { clear = false; break; }
    }
    if (clear) decor.push({ x, y, kind: rand() < 0.72 ? "tree" : "rock", s: 0.7 + rand() * 0.8, hue: rand() });
  }
  return decor;
}
