// items.js — item boxes and the four pickups. Boxes grant an item by
// race position: leaders get defence, trailers get the comeback tools.

export const ITEMS = {
  pepper: { label: "Turbo Pepper", icon: "🌶", blurb: "a fiery burst of speed" },
  bubble: { label: "Bubble Shield", icon: "🫧", blurb: "blocks one hit" },
  ink:    { label: "Ink Blob", icon: "💧", blurb: "lob it ahead, spin a rival" },
  magnet: { label: "Comet Magnet", icon: "🧲", blurb: "pulls you toward the leader" },
};

export function rollItem(position, fieldSize, rand = Math.random) {
  const r = rand();
  if (position <= 2) return r < 0.55 ? "bubble" : r < 0.85 ? "ink" : "pepper";
  if (position >= fieldSize - 1) return r < 0.45 ? "magnet" : r < 0.8 ? "pepper" : "ink";
  return r < 0.34 ? "pepper" : r < 0.58 ? "ink" : r < 0.8 ? "bubble" : "magnet";
}

// Use the held item. Returns a projectile to add, or null.
export function useItem(kart, karts) {
  const item = kart.item;
  if (!item) return null;
  kart.item = null;
  if (item === "pepper") { kart.boost = Math.max(kart.boost, 1.5); return null; }
  if (item === "bubble") { kart.shield = 9; return null; }
  if (item === "magnet") {
    const leader = karts.reduce((a, b) => (b.progress > a.progress ? b : a));
    if (leader !== kart) {
      kart.boost = Math.max(kart.boost, 2.4);
      kart.angle = Math.atan2(leader.y - kart.y, leader.x - kart.x) * 0.25 + kart.angle * 0.75;
    } else kart.boost = Math.max(kart.boost, 1.2);
    return null;
  }
  // ink: a lobbed blob that lands ahead and slicks the road
  return {
    kind: "ink", owner: kart.id,
    x: kart.x + Math.cos(kart.angle) * 30, y: kart.y + Math.sin(kart.angle) * 30,
    vx: kart.vx + Math.cos(kart.angle) * 260, vy: kart.vy + Math.sin(kart.angle) * 260,
    life: 9, landed: 0,
  };
}

export function stepProjectiles(projectiles, karts, dt, events) {
  for (const p of projectiles) {
    p.life -= dt;
    if (!p.landed) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.25, dt); p.vy *= Math.pow(0.25, dt);
      if (Math.hypot(p.vx, p.vy) < 60) p.landed = 1;
    }
    for (const k of karts) {
      if (k.id === p.owner || k.spin > 0) continue;
      const dx = k.x - p.x, dy = k.y - p.y;
      if (dx * dx + dy * dy < 30 * 30) {
        if (k.shield > 0) { k.shield = 0; events.push({ type: "blocked", kart: k }); }
        else { k.spin = 1.15; events.push({ type: "spin", kart: k }); }
        p.life = 0;
        break;
      }
    }
  }
  return projectiles.filter((p) => p.life > 0);
}

export function pickupBoxes(boxes, karts, positions, dt, events) {
  for (const box of boxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of karts) {
      if (k.item) continue;
      const dx = k.x - box.x, dy = k.y - box.y;
      if (dx * dx + dy * dy < 30 * 30) {
        k.item = rollItem(positions.get(k.id) || 4, karts.length);
        box.taken = 6;
        events.push({ type: "pickup", kart: k });
        break;
      }
    }
  }
}
