import { clamp, controllable, PLAYER_Y, streetPan } from "./engine.js";
import { pharmacyCamera } from "./pharmacy.js";

const keys = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
  "KeyI", "KeyJ", "KeyK", "KeyL", "KeyF", "Space", "KeyX"
]);

export function stickVector(dx, dy, radius) {
  const length = Math.hypot(dx, dy);
  const dead = Math.max(1.5, radius * .052);
  if (length <= dead) return { x: 0, y: 0 };
  const strength = clamp((length - dead) / (radius * .80 - dead), 0, 1);
  return { x: dx / length * strength, y: dy / length * strength };
}

class Stick {
  constructor(element, enabled, onInput) {
    this.element = element;
    this.base = element.querySelector(".stick-base");
    this.knob = element.querySelector(".stick-knob");
    this.id = null;
    this.x = this.y = 0; this.used = false;
    element.addEventListener("pointerdown", event => {
      if (!enabled() || this.id !== null || event.button !== 0) return;
      event.preventDefault();
      const bounds = this.base.getBoundingClientRect();
      this.cx = bounds.left + bounds.width / 2;
      this.cy = bounds.top + bounds.height / 2;
      this.radius = Math.max(12, bounds.width / 2);
      this.id = event.pointerId; this.used = true;
      element.classList.add("pressed");
      element.setAttribute("aria-pressed", "true");
      try { element.setPointerCapture(this.id); } catch {}
      this.move(event);
      onInput(true);
    });
    element.addEventListener("pointermove", event => {
      if (event.pointerId !== this.id) return;
      this.move(event);
      onInput(false);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      element.addEventListener(type, event => { if (this.id === event.pointerId) this.clear(); });
    }
    element.addEventListener("contextmenu", event => event.preventDefault());
  }
  move(event) {
    const vector = stickVector(event.clientX - this.cx, event.clientY - this.cy, this.radius);
    this.x = vector.x; this.y = vector.y;
    const travel = this.radius * .53;
    this.knob.style.transform = "translate3d(" + (this.x * travel).toFixed(1) + "px," + (this.y * travel).toFixed(1) + "px,0)";
  }
  clear() {
    const old = this.id;
    this.id = null; this.x = this.y = 0;
    this.element.classList.remove("pressed");
    this.element.setAttribute("aria-pressed", "false");
    this.knob.style.transform = "";
    if (old !== null && this.element.hasPointerCapture?.(old)) this.element.releasePointerCapture(old);
  }
}

export class Controls {
  constructor(game, elements, unlock) {
    this.game = game;
    this.held = new Set();
    this.mouseId = this.hornId = null;
    this.mousePoint = null;
    const enabled = () => controllable(game.mode);
    this.drive = new Stick(elements.drive, enabled, first => { if (first) unlock(); });
    this.aim = new Stick(elements.aim, enabled, first => {
      game.aim(this.aim.x, this.aim.y);
      if (first) { unlock(); game.fire(); }
    });
    this.hornButton = elements.horn;
    this.surface = elements.surface;
    const horn = this.hornButton, surface = this.surface;
    horn.addEventListener("pointerdown", event => {
      if (!enabled() || this.hornId !== null || event.button !== 0) return;
      event.preventDefault();
      this.hornId = event.pointerId;
      try { horn.setPointerCapture(this.hornId); } catch {}
      unlock(); game.blast(); horn.classList.add("pressed");
    });
    horn.addEventListener("click", event => {
      if (event.detail === 0 && enabled()) { unlock(); game.blast(); }
    });
    const mouseAim = event => {
      const b = surface.getBoundingClientRect();
      if (!b.width || !b.height) return;
      this.mousePoint = { x:(event.clientX-b.left)/b.width, y:(event.clientY-b.top)/b.height };
      const dir=this.mouseDirection();
      game.aim(dir.x,dir.y);
    };
    surface.addEventListener("pointermove", event => {
      if (enabled() && this.aim.id === null && (event.pointerType === "mouse" || event.pointerType === "pen")) mouseAim(event);
    });
    surface.addEventListener("pointerdown", event => {
      if (!enabled() || event.pointerType === "touch" || event.button !== 0 || this.mouseId !== null) return;
      event.preventDefault(); this.mouseId = event.pointerId;
      try { surface.setPointerCapture(this.mouseId); } catch {}
      mouseAim(event); unlock(); game.fire();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      surface.addEventListener(type, event => { if (this.mouseId === event.pointerId) this.mouseId = null; });
      horn.addEventListener(type, event => {
        if (this.hornId === event.pointerId) { this.hornId = null; horn.classList.remove("pressed"); }
      });
    }
  }
  mouseDirection() {
    const game=this.game, surface=this.surface;
    const x=this.mousePoint.x*surface.width, y=this.mousePoint.y*surface.height;
    if (game.mode==="pharmacy") {
      const shop=game.shop, camera=pharmacyCamera(shop,surface.width,surface.height);
      return {x:x+camera.x-shop.player.x,y:y+camera.y-shop.player.y};
    }
    return {x:x-surface.width/2+160+streetPan(game,surface.width)-game.x,y:y+game.viewTop-PLAYER_Y};
  }
  keyDown(event) {
    if (!controllable(this.game.mode) || !keys.has(event.code)) return;
    event.preventDefault();
    this.held.add(event.code);
    if (event.repeat) return;
    if (event.code === "Space" || event.code === "KeyX") this.game.blast();
    else if (["KeyI","KeyJ","KeyK","KeyL","KeyF"].includes(event.code)) {
      const state = this.read();
      this.game.aim(state.aimX, state.aimY);
      this.game.fire();
    }
  }
  keyUp(event) { if (this.held.delete(event.code)) event.preventDefault(); }
  read() {
    const h = this.held;
    const right = h.has("ArrowRight") || h.has("KeyD"), left = h.has("ArrowLeft") || h.has("KeyA");
    const up = h.has("ArrowUp") || h.has("KeyW"), down = h.has("ArrowDown") || h.has("KeyS");
    const ix = Number(h.has("KeyL")) - Number(h.has("KeyJ"));
    const iy = Number(h.has("KeyK")) - Number(h.has("KeyI"));
    const throttle = this.drive.id === null ? Number(up) - Number(down) : -this.drive.y;
    let ax = ix, ay = iy;
    if (this.aim.id !== null) { ax = this.aim.x; ay = this.aim.y; }
    else if (!ix && !iy && this.mousePoint && (this.mouseId !== null || this.game.mode==="pharmacy")) {
      const dir=this.mouseDirection(); ax=dir.x; ay=dir.y;
    }
    return {
      steer: this.drive.id !== null || (this.drive.used && !right && !left) ? this.drive.x : undefined, right, left,
      throttle, brake: throttle < -.12,
      aimX: ax, aimY: ay,
      fire: this.aim.id !== null || this.mouseId !== null || h.has("KeyF") || !!ix || !!iy,
      horn: this.hornId !== null || h.has("Space") || h.has("KeyX")
    };
  }
  clear() {
    this.held.clear(); this.drive.clear(); this.aim.clear(); this.mousePoint=null;
    const mouse = this.mouseId, horn = this.hornId;
    this.mouseId = this.hornId = null;
    if (mouse !== null && this.surface.hasPointerCapture?.(mouse)) this.surface.releasePointerCapture(mouse);
    if (horn !== null && this.hornButton.hasPointerCapture?.(horn)) this.hornButton.releasePointerCapture(horn);
    this.hornButton.classList.remove("pressed");
  }
}
