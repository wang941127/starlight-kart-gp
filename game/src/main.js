// main.js — Starlight Kart GP: race state, the game loop, laps and
// positions, particles and skid marks. Eight karts, three laps, items on.

import { buildCenterline, itemBoxPositions, scatterDecor, TRACK } from "./track.js";
import { makeKart, driveKart, rivalInput, kartCollisions } from "./kart.js";
import { useItem, stepProjectiles, pickupBoxes } from "./items.js";
import { drawWorld, drawHud, drawMenu, drawResults } from "./render.js";
import { makeInput } from "./input.js";
import { startAudio, engineSound, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const view = { w: canvas.width, h: canvas.height, x: 0, y: 0, zoom: 1 };
const input = makeInput(canvas);
const line = buildCenterline();
const lapLength = line.length * 14;

const state = {
  mode: "menu", time: 0, raceTime: 0, countdown: 0, banner: "", bannerUntil: 0,
  line, decor: scatterDecor(line), boxes: [], karts: [], projectiles: [],
  particles: [], skids: [], standings: [], player: null, position: 8,
};

function resetRace() {
  state.karts = Array.from({ length: 8 }, (_, i) => makeKart(i, line));
  state.player = state.karts[0];
  state.boxes = itemBoxPositions(line);
  state.projectiles = [];
  state.particles = [];
  state.skids = [];
  state.raceTime = 0;
  state.standings = [...state.karts];
  updateStandings();
  view.x = state.player.x; view.y = state.player.y;
}

function updateStandings() {
  state.standings = [...state.karts].sort((a, b) =>
    (b.finished - a.finished) || (b.progress - a.progress));
  state.position = state.standings.findIndex((k) => k.id === 0) + 1;
}

function positionsMap() {
  return new Map(state.standings.map((k, i) => [k.id, i + 1]));
}

function burst(x, y, color, n, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random());
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 2.4 + Math.random() * 3.6, life: 0.5 + Math.random() * 0.6, color,
    });
  }
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === "pickup") {
      burst(e.kart.x, e.kart.y, "#ffe66d", 12, 110);
      if (e.kart.id === 0) sfx.pickup();
    } else if (e.type === "spin") {
      burst(e.kart.x, e.kart.y, "#9b8cff", 16, 150);
      if (e.kart.id === 0) sfx.spin();
    } else if (e.type === "blocked") {
      burst(e.kart.x, e.kart.y, "#8cdcff", 14, 130);
      if (e.kart.id === 0) sfx.blocked();
    }
  }
}

function stepRace(dt, autopilot) {
  state.raceTime += dt;
  const events = [];
  for (const k of state.karts) {
    if (k.finished) { // victory lap at cruise speed
      driveKart(k, rivalInput(k, line, k.progress, dt), dt, line, state.raceTime);
      continue;
    }
    let drive;
    if (k.id === 0 && !autopilot) {
      drive = input.drive(view, k);
      if (input.take("Space")) {
        const p = useItem(k, state.karts);
        if (p) state.projectiles.push(p);
        if (k.boost > 0.8) sfx.boost();
      }
    } else {
      drive = rivalInput(k, line, state.player.progress, dt);
      // Rivals use items with a little delay and showmanship.
      if (k.item && Math.random() < dt * 0.55) {
        const p = useItem(k, state.karts);
        if (p) state.projectiles.push(p);
      }
    }
    const prevLap = k.lap;
    driveKart(k, drive, dt, line, state.raceTime);
    k.lap = Math.floor(k.progress / lapLength) + 1;
    if (k.lap > prevLap && k.progress > 0) {
      if (k.lap > TRACK.laps) {
        k.finished = 1;
        k.finishTime = state.raceTime;
        burst(k.x, k.y, "#ffd166", 42, 230);
        if (k.id === 0) {
          state.banner = "FINISH!";
          state.bannerUntil = state.time + 2.2;
          sfx.fanfare();
          setTimeout(() => { if (state.mode === "race") state.mode = "results"; }, 2400);
        }
      } else if (k.id === 0) {
        state.banner = k.lap === TRACK.laps ? "FINAL LAP!" : `LAP ${k.lap}`;
        state.bannerUntil = state.time + 1.7;
        sfx.lap();
      }
    }
    if (k.drift > 0.15) {
      state.skids.push({ x: k.x - Math.cos(k.angle) * 13, y: k.y - Math.sin(k.angle) * 13, life: 2.6 });
      if (Math.random() < 0.65) {
        state.particles.push({
          x: k.x, y: k.y, vx: -k.vx * 0.14, vy: -k.vy * 0.14,
          r: 3.4, life: 0.42, color: k.drift > 1.7 ? "#ff9f1c" : k.drift > 0.85 ? "#4cc9f0" : "#e8ecf8",
        });
      }
    }
    if (k.offroad && Math.abs(k.speed) > 90 && Math.random() < 0.5) {
      state.particles.push({
        x: k.x, y: k.y, vx: -k.vx * 0.2 + (Math.random() - 0.5) * 60,
        vy: -k.vy * 0.2 + (Math.random() - 0.5) * 60, r: 3.8, life: 0.5, color: "#8a9a5b",
      });
    }
  }
  kartCollisions(state.karts);
  pickupBoxes(state.boxes, state.karts, positionsMap(), dt, events);
  state.projectiles = stepProjectiles(state.projectiles, state.karts, dt, events);
  handleEvents(events);
  updateStandings();
  if (state.karts.every((k) => k.finished) && state.mode === "race") state.mode = "results";
}

function stepFx(dt) {
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const s of state.skids) s.life -= dt;
  state.skids = state.skids.filter((s) => s.life > 0).slice(-420);
  if (state.banner && state.time > state.bannerUntil) state.banner = "";
}

function followCamera(dt) {
  const p = state.player;
  const ahead = 0.34;
  const tx = p.x + p.vx * ahead, ty = p.y + p.vy * ahead;
  const ease = Math.min(1, dt * 4.2);
  view.x += (tx - view.x) * ease;
  view.y += (ty - view.y) * ease;
  const targetZoom = p.boost > 0 ? 0.88 : 1;
  view.zoom += (targetZoom - view.zoom) * Math.min(1, dt * 2.4);
}

// Screenshot/demo scenes: ?shot=grid|race|items|finish stages a real race
// moment with the autopilot driving, so captures show the game itself.
function stageShot(kind) {
  resetRace();
  state.mode = "race";
  if (kind === "grid") {
    state.banner = "3 · 2 · 1 · GO!";
    state.bannerUntil = 1e9;
    return;
  }
  const steps = kind === "race" ? 330 : kind === "items" ? 900 : 1500;
  for (let i = 0; i < steps; i++) { state.time += 1 / 60; stepRace(1 / 60, true); stepFx(1 / 60); }
  if (kind === "items") {
    state.player.item = "pepper";
    const rival = state.karts[2];
    rival.shield = 8;
    state.projectiles.push({ kind: "ink", owner: 1, x: state.player.x + 130, y: state.player.y - 60, vx: 0, vy: 0, life: 9, landed: 1 });
    state.banner = "";
  } else if (kind === "finish") {
    for (const k of state.karts) { k.lap = TRACK.laps; }
    state.player.lap = TRACK.laps;
    state.banner = "FINAL LAP!";
  } else {
    state.banner = "";
  }
  state.bannerUntil = 1e9;
  view.x = state.player.x + state.player.vx * 0.3;
  view.y = state.player.y + state.player.vy * 0.3;
}

resetRace();
const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  state.time += dt;

  if (state.mode === "menu") {
    // Slow orbit over the grid behind the title.
    const c = line[0];
    view.x = c.x + Math.sin(state.time * 0.14) * 130;
    view.y = c.y + Math.cos(state.time * 0.11) * 90;
    view.zoom = 0.82;
    if (input.take("Enter") || input.take("Mouse")) {
      startAudio();
      resetRace();
      state.mode = "countdown";
      state.countdown = 3.2;
    }
    drawMenu(ctx, view, state);
  } else if (state.mode === "countdown") {
    view.zoom = 1;
    followCamera(dt);
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after > 0) sfx.count();
    state.banner = state.countdown > 0.2 ? `${Math.max(1, Math.ceil(state.countdown - 0.2))}` : "GO!";
    if (state.countdown <= 0) {
      state.mode = "race";
      state.banner = "GO!";
      state.bannerUntil = state.time + 0.9;
      sfx.go();
    }
    drawWorld(ctx, view, state);
    drawHud(ctx, view, state);
  } else if (state.mode === "race") {
    if (!shot) {
      if (input.take("KeyP")) state.mode = "paused";
      if (input.take("KeyR")) { resetRace(); state.mode = "countdown"; state.countdown = 3.2; }
      stepRace(dt, false);
    }
    stepFx(dt);
    followCamera(dt);
    drawWorld(ctx, view, state);
    drawHud(ctx, view, state);
    engineSound(state.player.speed / 360, state.player.boost > 0);
  } else if (state.mode === "paused") {
    drawWorld(ctx, view, state);
    drawHud(ctx, view, state);
    ctx.fillStyle = "rgba(13,18,36,0.55)";
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = "center";
    ctx.font = "900 52px system-ui, sans-serif"; ctx.fillStyle = "#fff";
    ctx.fillText("PAUSED", view.w / 2, view.h / 2);
    ctx.font = "bold 20px system-ui, sans-serif"; ctx.fillStyle = "#ffd166";
    ctx.fillText("P to resume · R to restart", view.w / 2, view.h / 2 + 42);
    if (input.take("KeyP")) state.mode = "race";
    if (input.take("KeyR")) { resetRace(); state.mode = "countdown"; state.countdown = 3.2; }
  } else if (state.mode === "results") {
    stepFx(dt);
    followCamera(dt);
    drawResults(ctx, view, state);
    if (input.take("Enter") || input.take("Mouse")) {
      resetRace();
      state.mode = "countdown";
      state.countdown = 3.2;
    }
  }
  input.clearPressed();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
