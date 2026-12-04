import { ROUTES } from "./campaign.js";
import { clamp, hitTime } from "./geometry.js";
import { Pharmacy } from "./pharmacy.js";
import { BLOCK_CENTER, CHOICE_AT, TURN_LANE, CONNECTOR_HALF_WIDTH, PICKET_GROUPS, DETOUR_EXTRA, FORK_AT,
  STREET_NAMES, createDetour, detourLeg, hazardPose, islandHalfWidth } from "./suburbs.js";
export { clamp } from "./geometry.js";

export const LEG = ROUTES[0].meters;
export const MAX_HULL = 4;
export const PACK_COST = 799;
export const PLAYER_Y = 186;
export const ROAD = { left: 58, right: 262, lanes: [83, 133, 187, 237] };
export const PARK_LEAD = 36, PARK_X = ROAD.right - 13;
export const HOME_LEAD = 30, DRIVEWAY_X = 305, DRIVEWAY_Y = PLAYER_Y - 32;
export const GANGSTER_BOUNTIES = {
  ram: { label: "Ram bounty", cents: 1000, points: 250 },
  shot: { label: "Shot bounty", cents: 500, points: 125 }
};
const HAZARDS = [
  { at: 40, kind: "grandma", side: 1 }, { at: 152, kind: "cat", side: -1 },
  { at: 259, kind: "dog", side: 1 }, { at: 381, kind: "grandma", side: -1 },
  { at: 479, kind: "dog", side: -1 }, { at: 567, kind: "cat", side: 1 },
  { at: 694, kind: "grandma", side: 1 }, { at: 760, kind: "dog", side: -1 }
];
const HORN_RANGE = 77;
export const driving = mode => mode === "outbound" || mode === "return";
export const controllable = mode => driving(mode) || mode === "pharmacy";
export const autoDriving = mode => mode === "parking" || mode === "departing" || mode === "arriving" || mode === "detourTurn";
export const playing = mode => controllable(mode) || autoDriving(mode);
export const hostile = a => a.kind === "cop" || a.kind === "gang";
export const civilian = a => a.kind === "grandma" || a.kind === "cat" || a.kind === "dog";

export function streetPan(run, width) {
  if (run.parking) return clamp((426-width)*.40, 0, 58)*run.parking.progress;
  const distance = run.leg ? run.length-run.dist : run.dist;
  return clamp((432-width)/2, 0, 85)*clamp(1-distance/42, 0, 1);
}

function parkingProgress(t, initialSlope) {
  return t*t*(3-2*t) + initialSlope*t*(1-t)**2;
}

export function viewport(width, height) {
  const scale = Math.min(height / 256, width / 250);
  const w = Math.max(1, Math.round(width / scale));
  const h = Math.max(256, Math.round(height / scale));
  const top = -Math.round((h - 256) * .70);
  return { w, h, top, bottom: top + h };
}

export class Run {
  constructor(random = Math.random) {
    this.random = random;
    this.viewTop = 0;
    this.viewBottom = 256;
    this.reset();
    this.mode = "title";
  }
  reset(night = 0, parts = []) {
    this.night = clamp(Math.trunc(night), 0, ROUTES.length - 1);
    this.route = ROUTES[this.night];
    this.length = this.route.meters;
    this.bumper = parts.includes("bumper");
    this.rapid = parts.includes("loader");
    this.maxHull = MAX_HULL + Number(parts.includes("armor"));
    Object.assign(this, {
      mode: "outbound", previous: null, shop: null, parking: null, driveway: null, leg: 0, dist: 0, speed: 15,
      detour:null,
      x: 180, vx: 0, lean: 0, time: 0, points: 0, hull: this.maxHull, cash: 2000,
      pack: false, boughtFlow: null, heat: 0, blasted: 0, dodged: 0, bumps: 0,
      bounties: 0, bountyCash: 0, grannies: 0, wrecks: 0, offRoad: 0, settled: false,
      aimX: 0, aimY: -1, shotTimer: 0, muzzle: 0, barrel: 1,
      invul: 1.2, drag: 0, cooldown: 0, ring: 0, shake: 0,
      actors: [], stripes: [], sparks: [], shots: [], explosions: [], popups: [], events: [],
      nextEnemy: 48, nextCar: 8, nextCrew: 19, crossIndex: 0, enemyIndex: 0, crewIndex: 0
    });
  }
  start(night = 0, parts = []) {
    this.reset(night, parts);
    this.beginDriveway(true);
    this.mode = "call";
    this.speed = 0;
    this.notice("", "call");
  }
  answerLucy() {
    if (this.mode === "call") {
      this.mode = "request";
    } else if (this.mode === "request") {
      this.mode = "departing";
      this.notice("Lucy’s list · " + this.route.order.label + " flow", "start");
    }
  }
  title(night = 0, parts = []) {
    this.reset(night, parts);
    this.mode = "title";
  }
  pause() {
    if (playing(this.mode)) { this.previous = this.mode; this.mode = "paused"; }
  }
  resume() {
    if (this.mode === "paused") this.mode = this.previous;
  }
  enterPharmacy() {
    if (this.mode !== "entrance" && this.mode !== "shopRetry") return false;
    const bear = this.shop?.hasBear;
    this.shop = new Pharmacy(this.random, this.night, (text, sound) => this.notice(text, sound), bear);
    this.mode = "pharmacy";
    return true;
  }
  choosePack(id) {
    if (this.mode !== "shelf" || !this.shop.choosePack(id)) return false;
    this.mode = "pharmacy";
    return true;
  }
  buy() {
    if (this.mode !== "store" || this.shop?.result !== "checkout" ||
        this.shop.pickedFlow !== this.route.order.id || this.pack || this.cash < PACK_COST) return false;
    this.cash -= PACK_COST;
    this.boughtFlow = this.shop.pickedFlow;
    this.points += this.shop.points;
    this.shop = null;
    Object.assign(this, {
      mode: "return", leg: 1, dist: 0, parking: null, pack: true, speed: 15, vx: 0, lean: 0, x: 211,
      nextEnemy: 32, nextCar: 12, nextCrew: 27, crossIndex: 0, enemyIndex: 0, crewIndex: 0, invul: 1.5,
      heat: 2, actors: [], stripes: [], sparks: [], shots: [], explosions: [], popups: [],
      aimX: 0, aimY: -1, shotTimer: 0, muzzle: 0, ring: 0, cooldown: 0, drag: 0
    });
    this.points += 250;
    if (this.night === 0) {
      this.detour = createDetour();
      this.x = ROAD.lanes[2];
      this.shake = 0;
    }
    this.notice(this.detour ? "Straight through · Right lane for detour" : "Pack secured · Head home", "buy");
    return true;
  }
  notice(text = "", sound = "", credit = 0) {
    this.events.push({ text, sound, credit });
  }
  score() {
    return Math.max(0, Math.floor(this.points + (this.shop?.points || 0) + this.dist + this.leg * this.route.meters));
  }
  get finishDistance() {
    return this.length - (this.leg === 0 ? PARK_LEAD : HOME_LEAD);
  }
  reachStop() {
    if (this.mode === "outbound") {
      this.dist = this.finishDistance;
      this.parking = { fromX:this.x, arrivalSpeed:this.speed, arrivalAngle:this.lean*.17,
        elapsed:0, progress:0, angle:this.lean*.17,
        duration:clamp(2*PARK_LEAD / Math.max(this.speed, 1), 2.3, 3.8) };
      this.mode = "parking";
      this.vx = this.lean = this.ring = this.muzzle = this.shake = this.invul = 0;
      this.shots = []; this.popups = []; this.sparks = []; this.explosions = [];
      return;
    }
    if (this.mode !== "return") return;
    this.dist = this.finishDistance;
    this.beginDriveway(false);
  }
  beginDriveway(leaving) {
    const startSpeed = leaving ? 0 : this.speed;
    this.driveway = {
      leaving, elapsed:0, progress:0, laneX:leaving ? ROAD.lanes[2] : this.x,
      duration:leaving ? 2.35 : clamp(2*HOME_LEAD / Math.max(startSpeed,1), 2.6, 3.8),
      startSpeed, startAngle:leaving ? Math.PI/2 : this.lean*.17,
      y:leaving ? DRIVEWAY_Y : PLAYER_Y, angle:leaving ? Math.PI/2 : this.lean*.17
    };
    if (leaving) this.x = DRIVEWAY_X;
    this.mode = leaving ? "departing" : "arriving";
    this.vx = this.lean = this.ring = this.muzzle = this.shake = this.invul = 0;
    this.actors = []; this.shots = []; this.popups = []; this.stripes = [];
    this.sparks = []; this.explosions = [];
  }
  driveHomePath(dt) {
    const d = this.driveway;
    d.elapsed += dt;
    const t = clamp((d.elapsed - (d.leaving ? .25 : 0)) / d.duration, 0, 1);
    const slope = d.startSpeed * d.duration / HOME_LEAD;
    const p = parkingProgress(t,slope), across = DRIVEWAY_X - d.laneX;
    const rise = PLAYER_Y - DRIVEWAY_Y;
    d.progress = p;
    // Both curves are tangent to the curb lane and to the garage door.
    if (d.leaving) {
      this.x = d.laneX + across*(1-p)**2;
      d.y = DRIVEWAY_Y + rise*p*p;
      d.angle = Math.atan2(across*(1-p),rise*p);
      this.speed = 3*t*(1-t)*Math.hypot(across*(1-p),rise*p)/d.duration;
    } else {
      this.dist = this.length - HOME_LEAD*(1-p);
      this.x = d.laneX + across*p*p;
      d.y = DRIVEWAY_Y - HOME_LEAD*4*(1-p) + (rise + HOME_LEAD*4)*(1-p)**2;
      d.angle = Math.atan2(across*p,(rise+HOME_LEAD*4)*(1-p)) + d.startAngle*(1-p)**8;
      this.speed = HOME_LEAD / d.duration * (1-t)*(6*t+slope*(1-3*t));
    }
    if (d.elapsed < d.duration + (d.leaving ? .52 : .6)) return;
    if (d.leaving) {
      this.driveway = null;
      this.mode = "outbound";
    } else {
      this.mode = "won";
      this.points += this.hull * 75;
      this.notice("", "win");
    }
  }
  park(dt) {
    const p = this.parking, previous = this.dist;
    p.elapsed += dt;
    const t = Math.min(1, p.elapsed / p.duration);
    // Match the incoming speed, then finish the approach with zero forward and lateral speed.
    const slope = p.arrivalSpeed*p.duration/PARK_LEAD;
    const progress = parkingProgress(t,slope);
    p.progress = progress;
    this.dist = this.length - PARK_LEAD * (1-progress);
    this.speed = PARK_LEAD/p.duration * (1-t) * (6*t+slope*(1-3*t));
    const across = PARK_X - p.fromX;
    this.x = p.fromX + across * progress*progress*(3-2*progress);
    p.angle = Math.atan2(across * 6*progress*(1-progress), 4*PARK_LEAD) +
      p.arrivalAngle * Math.max(0,1-progress/.18);
    const scroll = (this.dist-previous)*4;
    for (const stripe of this.stripes) stripe.y += scroll;
    for (const a of this.actors) {
      a.age += dt;
      a.y += scroll + (a.kind === "cop" ? -42 : a.oncoming ? a.pace : 8)*dt;
      if (a.spin || civilian(a)) a.x += (a.dx || 0)*dt;
    }
    if (p.elapsed >= p.duration + .55) {
      this.mode = "entrance";
      this.notice("", "arrive");
    }
  }
  spawnCivilian(hazard) {
    const dir = this.leg ? -hazard.side : hazard.side;
    const pace = { grandma: 28, cat: 49, dog: 42 }[hazard.kind];
    const y = this.viewTop - 14;
    this.stripes.push({y});
    this.actors.push({ kind: hazard.kind, x: dir > 0 ? 55 : 265, y, dx: pace * dir, dir, age: 0 });
  }
  spawnCrew() {
    const lane = this.crewIndex === 0 ? (this.x < 160 ? 1 : 2) : Math.floor(this.random() * 4);
    const sidewalk = this.crewIndex % 3 === 1;
    let x = ROAD.lanes[lane];
    if (sidewalk) {
      const left = (Math.floor(this.crewIndex / 3) + this.leg) % 2 === 0;
      x = left ? ROAD.left - 10 : ROAD.right + 10;
    }
    const direction = x < 160 ? 1 : -1;
    const y = this.viewTop - 11;
    this.actors.push({ kind: "gangster", x, y, dir: direction, homeX: x, age: 0, sidewalk });
    if (this.night === 1 && this.crewIndex % 2 === 1) {
      const second = ROAD.lanes[(lane + 1) % 4];
      this.actors.push({ kind: "gangster", x: second, y: y - 16, dir: -direction, homeX: second, age: 0 });
    }
    this.crewIndex++;
    this.nextCrew = this.dist + this.route.crew + this.random() * 24;
  }
  spawnCar() {
    const lane = Math.floor(this.random() * 4);
    this.actors.push({
      kind: "traffic", x: ROAD.lanes[lane], y: this.viewTop - 24,
      hp: 2, oncoming: lane < 2, paint: Math.floor(this.random() * 3), pace: 23 + 7 * this.random(), age: 0
    });
    this.nextCar = this.dist + this.route.traffic - 15 + this.random() * 34;
  }
  spawnPursuitVehicle(kind, x) {
    const cop = kind === "cop";
    this.actors.push({kind, x, y:cop ? this.viewBottom+18 : this.viewTop-20,
      hp:cop ? 2 : 3, age:0, pace:39+this.random()*6, kick:0, flash:0});
  }
  pursuitLane() {
    const side = this.x > BLOCK_CENTER ? -1 : 1;
    return clamp(this.x + side*(28+this.random()*29),77,243);
  }
  spawnEnemy() {
    const kind = (this.enemyIndex + this.leg) % 2 ? "gang" : "cop";
    const x = this.pursuitLane();
    this.spawnPursuitVehicle(kind,x);
    if (this.night === 2 && this.enemyIndex % 3 === 1) this.spawnPursuitVehicle("cop",320-x);
    if (this.enemyIndex === 0 && this.leg === 0) this.notice("Cruiser on your tail!", "siren");
    this.enemyIndex++;
    this.heat = Math.min(3, Math.max(this.heat, 1 + this.leg + Number(this.dist > 360 || this.night === 2)));
    this.nextEnemy = this.dist + this.route.pursuit - 10 - this.leg * 15 + this.random() * 24;
  }
  burst(x, y, color, count = 10, energy = 1) {
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const speed = (9 + this.random() * 42) * energy;
      this.sparks.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
        life: .23 + this.random() * .39, color });
    }
  }
  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color, age: 0 });
  }
  aim(x, y) {
    if (this.mode === "pharmacy") { this.shop.aim(x, y); return; }
    const length = Math.hypot(x, y);
    if (length > .06) { this.aimX = x / length; this.aimY = y / length; }
  }
  fire() {
    if (this.mode === "pharmacy") { this.shop.fire(); return; }
    if (!driving(this.mode) || this.shotTimer > .00001) return;
    this.shotTimer = this.rapid ? .125 : .20;
    this.muzzle = .065;
    this.barrel = -this.barrel;
    const side = this.rapid ? this.barrel * 2 : 0;
    this.shots.push({ x: this.x + this.aimX * 10 - this.aimY * side,
      y: PLAYER_Y + this.aimY * 10 + this.aimX * side,
      dx: this.aimX * 343, dy: this.aimY * 343, age: 0 });
    this.notice("", "shot");
  }
  wreck(a, curb = false) {
    if (a.dead) return;
    a.dead = true;
    this.wrecks++;
    const traffic = a.kind === "traffic";
    const reward = traffic ? 0 : curb ? 150 : 175;
    if (curb && !traffic) this.offRoad++;
    if (traffic) this.heat = Math.min(3, this.heat + 1);
    this.points += reward;
    this.shake = Math.max(this.shake, .23);
    this.explosions.push({ x: a.x, y: a.y, age: 0, seed: this.random() * 6.28 });
    this.burst(a.x, a.y, "#ffd27e", 17, 1.9);
    this.burst(a.x, a.y, "#ff7659", 10, 1.4);
    if (reward) this.popup(a.x, a.y - 15, "+" + reward, "#ffe294");
    const name = a.kind === "gang" ? "Gang van" : "Cruiser";
    const message = curb ? name + " off road!" : name + " wrecked!";
    this.notice(traffic ? "Traffic wreck · Heat up" : message + " +" + reward, "boom");
  }
  shove(a, horizontal, vertical = 0) {
    a.spin = .001;
    a.dx = horizontal;
    a.dy = clamp(vertical, -27, 27);
    this.burst(a.x, a.y, "#ffd481", 7);
  }
  blast() {
    if (this.mode === "pharmacy") { this.shop.bash(); return; }
    if (!driving(this.mode) || this.cooldown > .00001) return;
    this.cooldown = 1.35;
    this.ring = .46;
    this.ringX = this.x; this.ringY = PLAYER_Y;
    let hits = 0;
    for (const a of this.actors) {
      if (!hostile(a) || a.dead || a.spin || Math.hypot(a.x - this.x, a.y - PLAYER_Y) > HORN_RANGE) continue;
      const side = Math.sign(a.x - this.x) || (a.x > 160 ? 1 : -1);
      this.shove(a, side * (this.bumper ? 215 : 160), (a.y - PLAYER_Y) * .4);
      this.points += 125; this.blasted++; hits++;
    }
    if (hits) {
      this.shake = .14;
      this.notice(hits === 1 ? "Spinout! +125" : "Double spin! +250", "spin");
    } else this.notice("", "horn");
  }
  collectBounty(a, direction, reward) {
    if (a.hit || a.dead) return;
    a.hit = true; a.tumble = .001; a.dir = Math.sign(direction) || a.dir;
    this.bounties++;
    this.bountyCash += reward.cents;
    this.cash += reward.cents;
    this.points += reward.points;
    const payout = "+$" + reward.cents / 100;
    this.burst(a.x, a.y, "#89edc3", 8);
    this.popup(a.x, a.y - 12, payout, "#8affc9");
    this.notice(reward.label + "! " + payout + " / +" + reward.points, "cash", reward.cents);
  }
  hitTarget(a, shot) {
    if (a.kind === "gangster") {
      this.collectBounty(a, shot.dx, GANGSTER_BOUNTIES.shot);
      return;
    }
    a.hp = (a.hp ?? (a.kind === "gang" ? 3 : 2)) - 1;
    if (a.hp <= 0) { this.wreck(a); return; }
    a.flash = .12;
    a.kick = (a.kick || 0) + shot.dx * .21;
    this.burst(a.x, a.y, "#ffe19e", 7);
    this.notice("", "ping");
  }
  updateShots(dt) {
    for (const shot of this.shots) {
      const dx = shot.dx * dt, dy = shot.dy * dt;
      let first, time = Infinity;
      for (const a of this.actors) {
        if (a.dead || a.hit || civilian(a)) continue;
        const foot = a.kind === "gangster";
        const hit = hitTime(shot.x, shot.y, dx, dy, a, foot ? 6 : 9, foot ? 7 : 14);
        if (hit < time) { time = hit; first = a; }
      }
      if (first) { this.hitTarget(first, shot); shot.used = true; }
      else { shot.x += dx; shot.y += dy; shot.age += dt; }
    }
    this.shots = this.shots.filter(s => !s.used && s.age < 1.45 && s.x > 7 && s.x < 313 &&
      s.y > this.viewTop - 15 && s.y < this.viewBottom + 15);
  }
  collide(a) {
    if (a.hit || a.dead || a.spin) return;
    if (a.kind === "gangster") {
      this.collectBounty(a, a.x - this.x, GANGSTER_BOUNTIES.ram);
      return;
    }
    if (civilian(a)) {
      a.hit = true; a.dx = (a.x >= this.x ? 1 : -1) * 104; a.dir = Math.sign(a.dx);
      a.flee = .75; this.bumps++; this.points -= 35; this.drag = .75;
      const line = { grandma: "Handbag to the hood!", cat: "Cat on the hood!", dog: "Dog steals a hubcap!" };
      this.notice(line[a.kind] + " −35", "oops"); return;
    }
    const offset = a.x - this.x;
    const side = Math.sign(offset) || Math.sign(this.vx);
    const gangFlank = a.kind === "gang" && Math.abs(offset) >= 8;
    const swipe = side * this.vx >= (this.bumper ? 21 : 43) && Math.abs(a.y - PLAYER_Y) < (this.bumper ? 26 : 21);
    if (hostile(a) && (gangFlank || swipe)) {
      const force = (this.bumper ? 182 : 128) + Math.abs(this.vx) * .36;
      this.shove(a, side * force, -8);
      this.points += 50; this.shake = .09;
      this.notice(a.kind === "gang" ? "Gang van sideswipe! +50" : "Sideswipe! +50", "bash"); return;
    }
    if (this.invul > 0) return;
    a.hit = true;
    // A nose-to-nose van impact rebounds along the road. Only a lateral shove is a curb takedown.
    if (a.kind === "gang") this.shove(a, 0, -27);
    else this.shove(a, (side || 1) * (hostile(a) ? 115 : 60), 26);
    this.damageCar("Fender bender!");
  }
  damageCar(message) {
    this.hull--; this.invul = 1.8; this.drag = .62; this.shake = .26;
    this.burst(this.x, PLAYER_Y - 5, "#ffbe78", 13);
    this.notice(this.hull === 1 ? "Last heart!" : message, "hit");
    if (this.hull <= 0) { this.mode = "lost"; this.speed = 0; this.notice("", "lose"); }
  }
  beginCorner(leg) {
    const d = this.detour;
    d.corner = leg;
    d.entryX = this.x;
    this.dist = leg.meters;
    this.mode = "detourTurn";
    this.vx = this.lean = this.ring = this.muzzle = 0;
    this.shots = [];
    this.notice(leg.id === "turnOff" ? "Right on Dock Street" : leg.id === "turnNorth" ? "Left into the neighborhood" :
      leg.id === "turnBack" ? "Left on Bay Street" : "Right on Main · Harbor Row");
  }
  roundCorner(dt) {
    const d = this.detour, corner = d.corner;
    this.speed += clamp(20-this.speed,-24*dt,24*dt);
    this.dist = Math.min(corner.end,this.dist+this.speed*dt);
    const t = (this.dist-corner.meters)/corner.length;
    // Ease the car away from the curb and hand back the wheel on the new street.
    this.x = d.entryX+(BLOCK_CENTER-d.entryX)*t*t*(3-2*t);
    if (this.dist < corner.end) return;
    d.corner = null;
    this.mode = "return";
    if (corner.id === "merge") {
      this.resumeTraffic("Back on Harbor Row · Head home");
    } else {
      this.notice(corner.id === "turnNorth" ? "Your wheel · Maple left or Cedar right" :
        corner.id === "turnOff" ? "Dock Street · Left ahead" : "Bay Street · Right on Main ahead");
    }
  }
  resumeTraffic(message) {
    this.detour.cleared = true;
    this.nextCar = this.dist+12; this.nextEnemy = this.dist+45; this.nextCrew = this.dist+31;
    const mainMeters = this.dist - (this.detour.route === "detour" ? DETOUR_EXTRA : 0);
    while (HAZARDS[this.crossIndex]?.at < mainMeters) this.crossIndex++;
    this.notice(message,"arrive");
  }
  drivePicket(previous) {
    const d = this.detour, contactsBefore = d.contacts;
    for (const person of d.crowd) {
      if (person.hitAt !== null) continue;
      // Sweep the front bumper across the row so a fast pass still registers once.
      if (previous+1 > person.meters || this.dist+4.5 < person.meters || Math.abs(this.x-person.x)>11) continue;
      person.hitAt = this.time;
      person.force = clamp(this.speed/23,.65,1.30);
      person.direction = Math.sign(person.x-this.x) || (person.style%2 ? 1 : -1);
      d.contacts++;
    }
    if (d.contacts > contactsBefore) {
      this.heat = 3;
      this.shake = .10;
      const called = d.contacts >= 3 ? 2 : 1;
      if (called>d.backupCalled) {
        if (!d.backupCalled) d.nextBackup = this.dist+16;
        d.backupCalled = called;
        this.notice(called===1 ? "Dispatch · Cruiser requested on Main!" : "Dispatch · Send another unit!","siren");
      } else this.notice("Placard airborne!","oops");
    }
    if (this.dist >= PICKET_GROUPS.at(-1).end+32) this.resumeTraffic("Last picket line cleared · Head home");
  }
  driveDetour(dt,previous) {
    const d = this.detour;
    if (!d.route) {
      if (this.dist < CHOICE_AT) return;
      d.route = this.x >= TURN_LANE ? "detour" : "main";
      if (d.route === "detour") this.length += DETOUR_EXTRA;
      else this.notice("Main Street · Three picket lines ahead");
    }
    if (d.route === "main") { this.drivePicket(previous); return; }
    const leg = detourLeg(this.dist);
    if (leg?.turn) { this.beginCorner(leg); return; }
    if (leg?.id === "dock" || leg?.id === "bay") {
      const margin = CONNECTOR_HALF_WIDTH-10;
      this.x = clamp(this.x,BLOCK_CENTER-margin,BLOCK_CENTER+margin);
      return;
    }
    if (leg?.id !== "neighborhood") return;
    if (!d.street && this.dist >= FORK_AT) {
      d.street = this.x < BLOCK_CENTER ? "maple" : "cedar";
      this.notice(STREET_NAMES[d.street] + (d.street === "maple" ? " · Trash day" : " · Watch the driveways"), "dodge");
    }
    if (!d.street) return;
    const island = islandHalfWidth(this.dist);
    const barrier = island + Math.min(8,island);
    this.x = d.street === "maple" ? Math.min(this.x,BLOCK_CENTER-barrier) : Math.max(this.x,BLOCK_CENTER+barrier);
    for (const h of d.hazards) {
      if (h.street !== d.street || this.dist < h.meters-45) continue;
      h.age += dt;
      if (h.hit || Math.abs(this.dist-h.meters)*4 > 19) continue;
      const van = h.kind === "van";
      if (Math.abs(hazardPose(h).x-this.x) > (van ? 22 : 13)) continue;
      h.hit = true;
      this.bumps++;
      if (van) {
        if (this.invul<=0) this.damageCar("Reversing van!");
      } else {
        this.drag = .9; this.points -= 20; this.shake = .12;
        this.notice("Wheelie bin! −20", "oops");
      }
    }
  }
  updateActor(a, dt, roadSpeed) {
    if (a.dead) return;
    a.age += dt;
    if (a.spin) {
      a.spin += dt; a.x += a.dx * dt; a.y += a.dy * dt;
      if (hostile(a) && (a.x < ROAD.left - 6 || a.x > ROAD.right + 6)) this.wreck(a, true);
      return;
    }
    if (a.tumble) {
      a.tumble += dt; a.x += a.dir * 65 * dt; a.y += (roadSpeed + 24) * dt;
      if (a.tumble > .47) a.dead = true;
      return;
    }
    if (a.flash) a.flash = Math.max(0, a.flash - dt);
    if (a.kick) { a.x += a.kick * dt; a.kick *= Math.exp(-5 * dt); }
    const pedestrian = civilian(a);
    if (pedestrian) {
      a.x += a.dx * dt; a.y += roadSpeed * dt;
      if (a.flee) a.flee = Math.max(0, a.flee - dt);
    } else if (a.kind === "gangster") {
      a.x = a.homeX + Math.sin(a.age * 1.7) * (a.sidewalk ? 3 : 8) * a.dir;
      a.y += roadSpeed * dt;
    } else if (a.kind === "traffic") {
      a.y += (a.oncoming ? roadSpeed + a.pace : Math.max(15, roadSpeed - a.pace)) * dt;
    } else {
      if (a.kind === "cop") {
        a.y -= (a.age < 4.6 ? a.pace : a.pace + 28) * dt;
        if (a.y > PLAYER_Y - 26) a.x += clamp(this.x - a.x, -20, 20) * dt;
      } else {
        a.y += (roadSpeed * .70 + 19) * dt;
        if (a.y > this.viewTop + 46 && a.y < PLAYER_Y + 13) a.x += clamp(this.x - a.x, -26, 26) * dt;
      }
      if (a.x < ROAD.left - 6 || a.x > ROAD.right + 6) { this.wreck(a, true); return; }
    }
    const small = pedestrian || a.kind === "gangster";
    const halfW = small ? (a.kind === "grandma" ? 9 : 11) : 15;
    if (Math.abs(a.x - this.x) < halfW && Math.abs(a.y - PLAYER_Y) < (small ? 14 : 24)) this.collide(a);
    if (pedestrian && !a.counted && !a.hit && a.y >= PLAYER_Y + 17) {
      a.counted = true; this.dodged++;
      const near = Math.abs(a.x - this.x) < 34;
      if (a.kind === "grandma") {
        this.grannies++;
        const bonus = near ? 150 : 75;
        this.points += bonus; this.popup(a.x, a.y - 12, "+" + bonus, "#a9f2ea");
        this.notice("Granny dodge! +" + bonus, "dodge");
      } else {
        this.points += near ? 50 : 20;
        if (near) this.notice("Clean dodge! +50", "dodge");
      }
    }
  }
  tick(dt, input = {}) {
    if (this.mode === "detourTurn") { this.time += dt; this.roundCorner(dt); return; }
    if (this.mode === "departing" || this.mode === "arriving") {
      this.time += dt; this.driveHomePath(dt); return;
    }
    if (this.mode === "parking") { this.time += dt; this.park(dt); return; }
    if (this.mode === "pharmacy") {
      this.time += dt;
      this.shop.tick(dt, input);
      if (this.shop.result) this.mode = this.shop.result === "checkout" ? "store" : "shopRetry";
      else if (this.shop.phase === "choose") this.mode = "shelf";
      return;
    }
    if (!driving(this.mode)) return;
    this.time += dt;
    for (const key of ["invul", "drag", "cooldown", "ring", "shake", "shotTimer", "muzzle"]) {
      this[key] = Math.max(0, this[key] - dt);
    }
    const throttle = clamp(input.throttle ?? (Number(!!input.gas) - Number(!!input.brake)), -1, 1);
    const targetSpeed = this.drag > 0 ? 10 : 21 + throttle * (throttle > 0 ? 13 : 12);
    const delta = (targetSpeed < this.speed ? 60 : 45) * dt;
    this.speed += clamp(targetSpeed - this.speed, -delta, delta);
    const previous = this.dist;
    this.dist += this.speed * dt;
    const roadSpeed = this.speed * 4;
    const steer = clamp(input.steer ?? (Number(!!input.right) - Number(!!input.left)), -1, 1);
    if (input.steer !== undefined) this.vx = steer * (152 + this.speed * .38);
    else {
      const target = steer * (111 + this.speed * .35);
      this.vx += clamp(target - this.vx, -560 * dt, 560 * dt);
    }
    this.lean += (steer - this.lean) * Math.min(1, dt * 15);
    this.x = clamp(this.x + this.vx * dt, ROAD.left + 8, ROAD.right - 8);
    if (input.aimX || input.aimY) this.aim(input.aimX || 0, input.aimY || 0);
    if (input.fire) this.fire();
    if (input.horn) this.blast();
    if (this.dist >= this.finishDistance) { this.reachStop(); return; }
    if (this.detour && !this.detour.cleared) {
      this.driveDetour(dt,previous);
      if (this.mode === "detourTurn") return;
    } else {
      if (this.dist >= this.nextCar && this.dist < this.finishDistance - 40) this.spawnCar();
      if (this.dist >= this.nextEnemy && this.dist < this.finishDistance - 55) this.spawnEnemy();
      if (this.dist >= this.nextCrew && this.dist < this.finishDistance - 49) this.spawnCrew();
      const cross = HAZARDS[this.crossIndex];
      const mainMeters = this.dist - (this.detour?.route === "detour" ? DETOUR_EXTRA : 0);
      if (cross && mainMeters >= cross.at && this.dist < this.finishDistance - 35) {
        this.spawnCivilian(cross); this.crossIndex++;
      }
    }
    const d = this.detour;
    if (d && d.backupSent < d.backupCalled && this.dist >= d.nextBackup) {
      this.spawnPursuitVehicle("cop",this.pursuitLane());
      d.backupSent++;
      d.nextBackup = this.dist+58;
      this.notice("Backup cruiser on your tail!","siren");
    }
    this.updateShots(dt);
    for (const stripe of this.stripes) stripe.y += roadSpeed * dt;
    for (const a of this.actors) {
      this.updateActor(a, dt, roadSpeed);
      if (!driving(this.mode)) break;
    }
    this.actors = this.actors.filter(a => !a.dead && a.y > this.viewTop - 66 && a.y < this.viewBottom + 52 &&
      a.x > 9 && a.x < 311 && !(a.spin > 2.4));
    this.stripes = this.stripes.filter(s => s.y < this.viewBottom + 29);
    for (const e of this.explosions) { e.age += dt; e.y += roadSpeed * dt * .46; }
    this.explosions = this.explosions.filter(e => e.age < .9);
    for (const p of this.popups) { p.age += dt; p.y -= 13 * dt; }
    this.popups = this.popups.filter(p => p.age < .72);
    for (const s of this.sparks) { s.x += s.dx * dt; s.y += s.dy * dt; s.dy += 28 * dt; s.life -= dt; }
    this.sparks = this.sparks.filter(s => s.life > 0);
  }
}
