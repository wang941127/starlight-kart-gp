// input.js — keyboard (arrows/WASD, shift drift, space item) plus
// mouse steering: hold the mouse and the kart steers toward the cursor.

export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  const pressed = new Set();

  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("mousedown", (e) => { mouse.down = true; mouse.x = e.offsetX; mouse.y = e.offsetY; pressed.add("Mouse"); });
  addEventListener("mouseup", () => { mouse.down = false; });
  canvas.addEventListener("mousemove", (e) => { mouse.x = e.offsetX; mouse.y = e.offsetY; });

  return {
    // One-frame key presses, consumed by the game loop.
    take(code) { const hit = pressed.has(code); pressed.delete(code); return hit; },
    clearPressed() { pressed.clear(); },
    drive(view, player) {
      let steer = 0;
      if (keys.has("ArrowLeft") || keys.has("KeyA")) steer -= 1;
      if (keys.has("ArrowRight") || keys.has("KeyD")) steer += 1;
      if (mouse.down && steer === 0) {
        const dx = mouse.x - view.w / 2, dy = mouse.y - view.h / 2;
        let want = Math.atan2(dy, dx) - player.angle;
        while (want > Math.PI) want -= Math.PI * 2;
        while (want < -Math.PI) want += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, want * 2.2));
      }
      return {
        steer,
        gas: keys.has("ArrowUp") || keys.has("KeyW") || mouse.down,
        brake: keys.has("ArrowDown") || keys.has("KeyS"),
        drift: keys.has("ShiftLeft") || keys.has("ShiftRight"),
      };
    },
  };
}
