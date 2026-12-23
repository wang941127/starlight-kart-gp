// kart.js — kart physics and the rival drivers. A kart drifts when you
// hold the drift key through a turn; a long drift charges a mini-turbo.

import { nearestIndex, TRACK } from "./track.js";

export const RACERS = [
  { name: "You",    color: "#e63946", accent: "#ffd166" },
  { name: "Pippa",  color: "#4361ee", accent: "#caf0f8" },
  { name: "Bram",   color: "#2a9d8f", accent: "#fefae0" },
  { name: "Yuki",   color: "#f4a261", accent: "#264653" },
  { name: "Noor",   color: "#9b5de5", accent: "#f1fa8c" },
  { name: "Felix",  color: "#00bbf9", accent: "#ffffff" },
  { name: "Greta",  color: "#ef476f", accent: "#06d6a0" },
  { name: "Otto",   color: "#606c38", accent: "#dda15e" },
];

export function makeKart(i, line) {
  // Grid slots: two columns behind the start line, pole on the inside.
  const row = Math.floor(i / 2), col = i % 2;
  const back = 46 + row * 52;
  const idx = ((line.length - Math.round(back / 14)) % line.length + line.length) % line.length;
  const c = line[idx], nx = -Math.sin(c.angle), ny = Math.cos(c.angle);
  const off = col === 0 ? -34 : 34;
  return {
    id: i, name: RACERS[i].name, color: RACERS[i].color, accent: RACERS[i].accent,
    x: c.x + nx * off, y: c.y + ny * off, angle: c.angle,
    vx: 0, vy: 0, speed: 0, steerVis: 0,
    idx, progress: -back, lap: 1, finished: 0, finishTime: 0,
    item: null, shield: 0, boost: 0, spin: 0, drift: 0, driftDir: 0, offroad: false,
    skill: i === 0 ? 1 : 0.9 + ((i * 37) % 10) / 55,   // rivals vary a little
    lane: (i % 3 - 1) * 30, wobble: i * 1.7,
  };
}

const MAX_SPEED = 335, ACCEL = 265, BRAKE = 420;

export function driveKart(k, input, dt, line, raceTime) {
  const near = nearestIndex(line, k.x, k.y, k.idx);
  // Unwrapped progress along the centerline drives laps and positions.
  let delta = near.index - k.idx;
  if (delta > line.length / 2) delta -= line.length;
  if (delta < -line.length / 2) delta += line.length;
  k.progress += delta * 14;
  k.idx = near.index;
  k.offroad = near.dist > TRACK.roadHalf - 6;

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11;
    k.speed *= Math.pow(0.12, dt);
  } else {
    const drifting = input.drift && Math.abs(input.steer) > 0 && k.speed > 150;
    if (drifting && k.drift === 0) k.driftDir = Math.sign(input.steer);
    if (drifting) {
      k.drift += dt;
      k.angle += k.driftDir * dt * 2.05 + input.steer * dt * 0.55;
    } else {
      if (k.drift > 0.85) k.boost = Math.max(k.boost, k.drift > 1.7 ? 1.15 : 0.6);
      k.drift = 0;
      const grip = Math.min(1, Math.abs(k.speed) / 130);
      k.angle += input.steer * dt * 2.35 * grip * (k.speed < 0 ? -1 : 1);
    }
    k.steerVis += ((input.steer || 0) - k.steerVis) * Math.min(1, dt * 10);

    let top = MAX_SPEED * (k.offroad ? 0.42 : 1);
    if (k.boost > 0) { k.boost -= dt; top = 470; }
    if (input.gas) k.speed += ACCEL * dt * (k.boost > 0 ? 1.5 : 1);
    else if (input.brake) k.speed -= BRAKE * dt;
    else k.speed -= k.speed * dt * 0.55;
    if (k.speed > top) k.speed -= (k.speed - top) * dt * 2.4;
    if (k.speed < -105) k.speed = -105;
  }

  // Velocity blends toward the heading; drifting keeps some slide.
  const slide = k.drift > 0 ? 0.86 : 0.965;
  const tx = Math.cos(k.angle) * k.speed, ty = Math.sin(k.angle) * k.speed;
  k.vx += (tx - k.vx) * Math.min(1, dt * (slide * 9));
  k.vy += (ty - k.vy) * Math.min(1, dt * (slide * 9));
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  if (k.shield > 0) k.shield -= dt;
  void raceTime;
}

// Rival AI: aim at a point up the centerline, brake for sharp curves,
// hold a personal lane, and rubber-band gently so comebacks stay alive.
export function rivalInput(k, line, playerProgress, dt) {
  const look = 9 + Math.floor(Math.abs(k.speed) / 26);
  const target = line[(k.idx + look) % line.length];
  const nx = -Math.sin(target.angle), ny = Math.cos(target.angle);
  k.wobble += dt * 0.35;
  const lane = k.lane + Math.sin(k.wobble) * 16;
  const tx = target.x + nx * lane, ty = target.y + ny * lane;
  let want = Math.atan2(ty - k.y, tx - k.x) - k.angle;
  while (want > Math.PI) want -= Math.PI * 2;
  while (want < -Math.PI) want += Math.PI * 2;
  const curveAhead = Math.abs(line[(k.idx + 16) % line.length].curve);
  const gap = playerProgress - k.progress;
  const catchUp = Math.max(-0.05, Math.min(0.09, gap / 9000));
  const pace = k.skill + catchUp;
  return {
    steer: Math.max(-1, Math.min(1, want * 2.6)),
    gas: true,
    brake: curveAhead > 0.62 && k.speed > 235 * pace,
    drift: curveAhead > 0.4 && Math.abs(want) > 0.32 && k.speed > 210,
    pace,
  };
}

export function kartCollisions(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < 34 * 34) {
        const d = Math.sqrt(d2), push = (34 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const bump = (a.speed - b.speed) * 0.12;
        a.speed -= bump; b.speed += bump;
      }
    }
  }
}
