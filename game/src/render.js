// render.js — all drawing: the circuit, karts with names, item boxes,
// particles, the HUD (position, lap, item, minimap) and menu/results.

import { TRACK } from "./track.js";
import { ITEMS } from "./items.js";

export function drawWorld(ctx, view, state) {
  const { line, decor, boxes, karts, projectiles, particles, skids } = state;
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.x, -view.y);

  // Grass with mowing stripes.
  ctx.fillStyle = "#79c74f";
  ctx.fillRect(view.x - 900, view.y - 620, 1800, 1240);
  ctx.fillStyle = "rgba(255,255,255,0.055)";
  for (let i = -8; i < 8; i++) if (i % 2 === 0) ctx.fillRect(view.x - 900, view.y + i * 90, 1800, 90);

  drawRoad(ctx, line);
  drawStartLine(ctx, line);
  for (const d of decor) drawDecor(ctx, d);
  for (const s of skids) {
    ctx.fillStyle = `rgba(30,30,34,${Math.min(0.5, s.life * 0.2)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, 7); ctx.fill();
  }
  for (const p of projectiles) drawInk(ctx, p);
  for (const b of boxes) if (b.taken <= 0) drawItemBox(ctx, b, state.time);
  const sorted = [...karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, state.time);
  for (const p of particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function strokeLine(ctx, line, width, style, dash) {
  ctx.beginPath();
  line.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = "round";
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoad(ctx, line) {
  strokeLine(ctx, line, TRACK.roadHalf * 2 + 26, "#e8e3d5");        // kerb bed
  // Red/white kerbs: short offset strokes on both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < line.length; i += 4) {
      const p = line[i], q = line[(i + 4) % line.length];
      const nx = -Math.sin(p.angle) * side, ny = Math.cos(p.angle) * side;
      const off = TRACK.roadHalf + 7;
      ctx.beginPath();
      ctx.moveTo(p.x + nx * off, p.y + ny * off);
      ctx.lineTo(q.x + nx * off, q.y + ny * off);
      ctx.lineWidth = 13;
      ctx.strokeStyle = (i / 4) % 2 === 0 ? "#d64545" : "#f7f3e8";
      ctx.stroke();
    }
  }
  strokeLine(ctx, line, TRACK.roadHalf * 2, "#4a4e57");              // asphalt
  strokeLine(ctx, line, TRACK.roadHalf * 2 - 14, "#545963");
  strokeLine(ctx, line, 5, "rgba(255,235,160,0.75)", [26, 30]);      // centre dashes
}

function drawStartLine(ctx, line) {
  const c = line[0], nx = -Math.sin(c.angle), ny = Math.cos(c.angle);
  const tx = Math.cos(c.angle), ty = Math.sin(c.angle);
  for (let r = 0; r < 2; r++) {
    for (let i = -6; i < 6; i++) {
      ctx.fillStyle = (i + r) % 2 === 0 ? "#16181d" : "#f7f3e8";
      const cx = c.x + nx * i * 14.4 + tx * (r * 15 - 7);
      const cy = c.y + ny * i * 14.4 + ty * (r * 15 - 7);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(c.angle);
      ctx.fillRect(-7.5, -7.2, 15, 14.4); ctx.restore();
    }
  }
  // Start gantry banner.
  const gx = c.x - tx * 6, gy = c.y - ty * 6;
  ctx.save(); ctx.translate(gx, gy); ctx.rotate(c.angle + Math.PI / 2);
  ctx.fillStyle = "#1d3557"; ctx.fillRect(-118, -64, 236, 34);
  ctx.fillStyle = "#ffd166"; ctx.font = "bold 21px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.fillText("MOONBERRY CIRCUIT", 0, -41);
  ctx.fillStyle = "#8d99ae";
  ctx.fillRect(-122, -64, 8, 64); ctx.fillRect(114, -64, 8, 64);
  ctx.restore();
}

function drawDecor(ctx, d) {
  if (d.kind === "rock") {
    ctx.fillStyle = "#9aa0a6";
    ctx.beginPath(); ctx.ellipse(d.x, d.y, 17 * d.s, 12 * d.s, d.hue * 3, 0, 7); ctx.fill();
    ctx.fillStyle = "#b7bcc2";
    ctx.beginPath(); ctx.ellipse(d.x - 4, d.y - 4, 10 * d.s, 7 * d.s, d.hue * 3, 0, 7); ctx.fill();
    return;
  }
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.ellipse(d.x + 7, d.y + 9, 24 * d.s, 11 * d.s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = d.hue < 0.22 ? "#e5989b" : "#2d6a4f";
  ctx.beginPath(); ctx.arc(d.x, d.y, 23 * d.s, 0, 7); ctx.fill();
  ctx.fillStyle = d.hue < 0.22 ? "#ffc8dd" : "#40916c";
  ctx.beginPath(); ctx.arc(d.x - 7 * d.s, d.y - 8 * d.s, 15 * d.s, 0, 7); ctx.fill();
  ctx.fillStyle = "#74c69d";
  ctx.beginPath(); ctx.arc(d.x + 8 * d.s, d.y + 4 * d.s, 10 * d.s, 0, 7); ctx.fill();
}

function drawItemBox(ctx, b, time) {
  const bob = Math.sin(time * 3.2 + b.x * 0.02) * 4;
  ctx.save(); ctx.translate(b.x, b.y + bob); ctx.rotate(Math.sin(time * 2 + b.y * 0.01) * 0.16);
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath(); ctx.ellipse(0, 16 - bob, 15, 6, 0, 0, 7); ctx.fill();
  const grad = ctx.createLinearGradient(-15, -15, 15, 15);
  grad.addColorStop(0, "#ffe66d"); grad.addColorStop(0.55, "#ff9f1c"); grad.addColorStop(1, "#ff6b9d");
  ctx.fillStyle = grad;
  roundRect(ctx, -15, -15, 30, 30, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 21px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("?", 0, 8);
  ctx.restore();
}

function drawInk(ctx, p) {
  ctx.fillStyle = p.landed ? "rgba(38,34,72,0.88)" : "#262248";
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.landed ? 27 : 13, p.landed ? 20 : 11, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(150,140,255,0.55)";
  ctx.beginPath(); ctx.arc(p.x - 6, p.y - 5, 6, 0, 7); ctx.fill();
}

export function drawKart(ctx, k, time) {
  ctx.save(); ctx.translate(k.x, k.y);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(3, 7, 24, 13, k.angle, 0, 7); ctx.fill();
  ctx.rotate(k.angle);
  if (k.boost > 0) {
    const flame = 16 + Math.sin(time * 42 + k.id) * 7;
    const grad = ctx.createLinearGradient(-18, 0, -18 - flame - 16, 0);
    grad.addColorStop(0, "#fff3b0"); grad.addColorStop(0.4, "#ff9f1c"); grad.addColorStop(1, "rgba(230,57,70,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-17, -7); ctx.lineTo(-18 - flame - 15, 0); ctx.lineTo(-17, 7);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = "#1b1e24";
  for (const [wx, wy] of [[13, -14], [13, 14], [-13, -15], [-13, 15]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(k.steerVis * 0.42);
    roundRect(ctx, -7, -4.6, 14, 9.2, 3.4); ctx.fill(); ctx.restore();
  }
  // Body and nose.
  ctx.fillStyle = k.color;
  roundRect(ctx, -19, -13, 38, 26, 9); ctx.fill();
  ctx.fillStyle = k.accent;
  roundRect(ctx, 7, -9.5, 15, 19, 7); ctx.fill();
  roundRect(ctx, -19, -4, 11, 8, 3); ctx.fill();
  // Seat and driver.
  ctx.fillStyle = "#22252c";
  roundRect(ctx, -13, -9, 17, 18, 6); ctx.fill();
  ctx.fillStyle = k.accent;
  ctx.beginPath(); ctx.arc(-3, 0, 8.6, 0, 7); ctx.fill();          // helmet
  ctx.fillStyle = "#1d3557";
  ctx.beginPath(); ctx.arc(0.5, 0, 5.4, -0.9, 0.9); ctx.fill();     // visor
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.arc(-4.5, 0, 3.4, 0, 7); ctx.fill();
  ctx.restore();

  if (k.shield > 0) {
    ctx.strokeStyle = "rgba(140,220,255,0.85)";
    ctx.fillStyle = "rgba(140,220,255,0.16)";
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(k.x, k.y, 31 + Math.sin(time * 5) * 2, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  if (k.spin > 0) {
    ctx.fillStyle = "#ffd166"; ctx.font = "17px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("✦ ✦ ✦", k.x, k.y - 30 + Math.sin(time * 9) * 3);
  }
  // Name plate.
  ctx.font = "bold 12.5px system-ui, sans-serif"; ctx.textAlign = "center";
  const w = ctx.measureText(k.name).width + 13;
  ctx.fillStyle = k.id === 0 ? "rgba(230,57,70,0.92)" : "rgba(18,22,34,0.72)";
  roundRect(ctx, k.x - w / 2, k.y - 47, w, 17, 8); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(k.name, k.x, k.y - 34.5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(15,20,36,0.78)";
  roundRect(ctx, x, y, w, h, 13); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 1.4; ctx.stroke();
}

export function drawHud(ctx, view, state) {
  const { player, position, raceTime, banner } = state;
  ctx.textAlign = "left";
  // Position + lap, top-left.
  panel(ctx, 16, 14, 196, 82);
  ctx.fillStyle = "#ffd166";
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText(`${position}`, 30, 64);
  ctx.font = "bold 19px system-ui, sans-serif"; ctx.fillStyle = "#fff";
  ctx.fillText(`/ ${state.karts.length}`, 66, 64);
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText(`LAP ${Math.min(player.lap, TRACK.laps)}/${TRACK.laps}`, 112, 44);
  ctx.font = "15px system-ui, sans-serif"; ctx.fillStyle = "#cdd6f4";
  ctx.fillText(formatTime(raceTime), 112, 68);
  // Held item, top-right.
  panel(ctx, view.w - 172, 14, 156, 82);
  ctx.textAlign = "center";
  if (player.item) {
    ctx.font = "34px system-ui, sans-serif";
    ctx.fillText(ITEMS[player.item].icon, view.w - 94, 52);
    ctx.fillStyle = "#fff"; ctx.font = "bold 14.5px system-ui, sans-serif";
    ctx.fillText(ITEMS[player.item].label, view.w - 94, 76);
    ctx.fillStyle = "#ffd166"; ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillText("SPACE to use", view.w - 94, 92);
  } else {
    ctx.fillStyle = "#8d99ae"; ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillText("no item", view.w - 94, 50);
    ctx.font = "12.5px system-ui, sans-serif";
    ctx.fillText("grab a ? box", view.w - 94, 72);
  }
  // Speed, bottom-right.
  panel(ctx, view.w - 158, view.h - 76, 142, 60);
  ctx.textAlign = "right";
  ctx.fillStyle = "#fff"; ctx.font = "900 34px system-ui, sans-serif";
  ctx.fillText(`${Math.round(Math.abs(player.speed) * 0.36)}`, view.w - 62, view.h - 36);
  ctx.font = "bold 14px system-ui, sans-serif"; ctx.fillStyle = "#ffd166";
  ctx.fillText("km/h", view.w - 28, view.h - 36);
  drawMinimap(ctx, view, state);
  if (banner) {
    ctx.textAlign = "center";
    ctx.font = "900 64px system-ui, sans-serif";
    ctx.lineWidth = 9; ctx.strokeStyle = "rgba(15,20,36,0.85)";
    ctx.strokeText(banner, view.w / 2, view.h * 0.34);
    ctx.fillStyle = "#ffd166";
    ctx.fillText(banner, view.w / 2, view.h * 0.34);
  }
}

function drawMinimap(ctx, view, state) {
  const { line, karts } = state;
  const mw = 168, mh = 168, x0 = 16, y0 = view.h - mh - 16;
  panel(ctx, x0, y0, mw, mh);
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of line) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const s = Math.min((mw - 26) / (maxX - minX), (mh - 26) / (maxY - minY));
  const px = (x) => x0 + mw / 2 + (x - (minX + maxX) / 2) * s;
  const py = (y) => y0 + mh / 2 + (y - (minY + maxY) / 2) * s;
  ctx.beginPath();
  line.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p.x), py(p.y)) : ctx.lineTo(px(p.x), py(p.y))));
  ctx.closePath();
  ctx.lineWidth = 9; ctx.strokeStyle = "#e8e3d5"; ctx.stroke();
  ctx.lineWidth = 6; ctx.strokeStyle = "#4a4e57"; ctx.stroke();
  for (const k of karts) {
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(px(k.x), py(k.y), k.id === 0 ? 5.4 : 4.2, 0, 7); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke();
  }
}

export function formatTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

export function drawMenu(ctx, view, state) {
  drawWorld(ctx, view, state);
  ctx.fillStyle = "rgba(13,18,36,0.55)";
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = "center";
  ctx.font = "900 74px system-ui, sans-serif";
  ctx.lineWidth = 12; ctx.strokeStyle = "rgba(13,18,36,0.9)";
  ctx.strokeText("STARLIGHT KART GP", view.w / 2, 150);
  const grad = ctx.createLinearGradient(0, 90, 0, 160);
  grad.addColorStop(0, "#ffe66d"); grad.addColorStop(1, "#ff6b9d");
  ctx.fillStyle = grad;
  ctx.fillText("STARLIGHT KART GP", view.w / 2, 150);
  ctx.fillStyle = "#fff"; ctx.font = "bold 23px system-ui, sans-serif";
  ctx.fillText("Moonberry Circuit · 3 laps · 8 racers · items on", view.w / 2, 196);
  panel(ctx, view.w / 2 - 265, 232, 530, 168);
  ctx.font = "18px system-ui, sans-serif"; ctx.fillStyle = "#e8ecf8";
  const lines = [
    "↑ / W  accelerate        ↓ / S  brake & reverse",
    "← → / A D  steer          SHIFT  drift (hold for mini-turbo)",
    "SPACE  use item            P  pause        R  restart",
    "Grab ? boxes: Turbo Pepper, Bubble Shield,",
    "Ink Blob and the Comet Magnet turn races around.",
  ];
  lines.forEach((l, i) => ctx.fillText(l, view.w / 2, 268 + i * 29));
  ctx.font = "900 30px system-ui, sans-serif"; ctx.fillStyle = "#ffd166";
  if (Math.sin(state.time * 3.4) > -0.35) ctx.fillText("Press ENTER or click to race", view.w / 2, 468);
}

export function drawResults(ctx, view, state) {
  drawWorld(ctx, view, state);
  ctx.fillStyle = "rgba(13,18,36,0.62)";
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = "center";
  ctx.font = "900 58px system-ui, sans-serif"; ctx.fillStyle = "#ffd166";
  const place = state.standings.findIndex((k) => k.id === 0) + 1;
  ctx.fillText(place === 1 ? "🏆 YOU WIN!" : `FINISHED ${place}${["st", "nd", "rd"][place - 1] || "th"}`, view.w / 2, 104);
  panel(ctx, view.w / 2 - 235, 132, 470, 352);
  state.standings.forEach((k, i) => {
    const y = 172 + i * 40;
    ctx.textAlign = "left";
    ctx.fillStyle = i === 0 ? "#ffd166" : "#fff";
    ctx.font = "900 24px system-ui, sans-serif";
    ctx.fillText(`${i + 1}`, view.w / 2 - 205, y);
    ctx.fillStyle = k.color;
    roundRect(ctx, view.w / 2 - 168, y - 19, 30, 20, 6); ctx.fill();
    ctx.fillStyle = k.id === 0 ? "#ffd166" : "#e8ecf8";
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText(k.name, view.w / 2 - 124, y);
    ctx.textAlign = "right";
    ctx.font = "19px system-ui, sans-serif"; ctx.fillStyle = "#cdd6f4";
    ctx.fillText(k.finishTime ? formatTime(k.finishTime) : "—", view.w / 2 + 205, y);
  });
  ctx.textAlign = "center";
  ctx.font = "900 26px system-ui, sans-serif"; ctx.fillStyle = "#ffd166";
  ctx.fillText("Press ENTER to race again", view.w / 2, 536);
}
