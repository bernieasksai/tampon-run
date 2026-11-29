import { test } from "node:test";
import assert from "node:assert/strict";
import { PLAYER_Y, ROAD, Run, viewport } from "../docs/engine.js";
import { ROUTES, readProfile, saveProfile, installPart, completeRoute } from "../docs/campaign.js";
import { Controls, stickVector } from "../docs/controls.js";

const step = 1/120;
function emptyRoad(parts = []) {
  const game = new Run(() => .5);
  game.start(0, parts);
  game.answerLucy(); game.answerLucy();
  game.tick(4);
  game.nextCrew = game.nextCar = game.nextEnemy = Infinity;
  game.crossIndex = 99;
  return game;
}
// Road-specific tests resume at a checked-out register. The full three-aisle trip
// is exercised with movement and combat inputs in pharmacy.test.mjs.
function reachRegister(g) {
  g.reachStop();
  assert.equal(g.mode,"parking");
  g.tick(5);
  assert.equal(g.buy(),false);
  assert.ok(g.enterPharmacy());
  g.shop.phase="pack"; Object.assign(g.shop.player,g.shop.target); g.tick(step);
  assert.ok(g.choosePack(g.route.order.id));
  Object.assign(g.shop.player,g.shop.target);
  g.tick(step);
  assert.equal(g.mode,"store");
}
function vehicle(kind,x,y) {
  return { kind,x,y,hp:kind==="gang"?3:2,age:0,pace:36 };
}
test("portrait and landscape show both shoulders with an undistorted world", () => {
  for(const [w,h] of [[393,655],[412,542],[872,307],[330,610],[1400,715]]){
    const view=viewport(w,h);
    assert.ok(view.w>=250 && view.h>=256);
    assert.ok(Math.abs(view.w/view.h-w/h)<.012);
    assert.equal(view.bottom-view.top,view.h);
    assert.ok(view.top<PLAYER_Y && view.bottom>PLAYER_Y);
  }
});
test("thumb steering starts, reverses and releases on one simulation step", () => {
  const g=emptyRoad(),start=g.x;
  g.tick(step,{steer:1}); assert.ok(g.x>start+1);
  g.tick(step,{steer:-1}); assert.ok(g.x<start+.02);
  const stopped=g.x;g.tick(step,{steer:0});assert.equal(g.x,stopped);
  assert.deepEqual(stickVector(1,0,50),{x:0,y:0});
  const v=stickVector(15,-15,52);assert.ok(v.x>.1 && v.x<1 && v.y<0);
});
test("tracers hit the closest target in every quadrant and stock vehicles explode once", () => {
  for(const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1],[.6,.8]]){
    const g=emptyRoad();
    const cop=vehicle("cop",g.x+dx*30,PLAYER_Y+dy*30),van=vehicle("gang",g.x+dx*61,PLAYER_Y+dy*61);
    g.actors=[van,cop];g.aim(dx,dy);
    for(let shot=0;shot<2;shot++){g.shotTimer=0;g.fire();g.updateShots(.21);}
    assert.equal(cop.dead,true);assert.equal(van.hp,3);assert.equal(g.explosions.length,1);
    const score=g.points;g.wreck(cop);assert.equal(g.points,score);
  }
});
test("a physical sideswipe crosses the curb before the off-road explosion pays", () => {
  const g=emptyRoad();g.x=207;
  const cop=vehicle("cop",222,PLAYER_Y);g.actors=[cop];g.invul=0;
  g.tick(step,{steer:1});assert.ok(cop.spin>0);assert.equal(g.hull,4);assert.equal(g.offRoad,0);
  for(let i=0;i<150 && !cop.dead;i++)g.tick(step,{steer:0});
  assert.ok(cop.x>ROAD.right+6);assert.equal(g.offRoad,1);assert.equal(g.explosions.length,1);assert.equal(g.points,200);
});
test("even a light sideswipe sends a gang van over either curb with full health and positive score", () => {
  for (const side of [-1, 1]) {
    const g = emptyRoad();
    g.x = side < 0 ? 86 : 234;
    g.invul = 0;
    g.points = 300;
    const van = vehicle("gang", g.x + side * 13, PLAYER_Y - 22);
    g.actors.push(van);
    g.tick(step, { steer: side * .05 });
    assert.ok(van.spin > 0);
    assert.equal(g.points, 350);
    for (let i = 0; i < 180 && !van.dead; i++) g.tick(step, { steer: 0 });
    assert.ok(side < 0 ? van.x < ROAD.left - 6 : van.x > ROAD.right + 6);
    assert.equal(g.points, 500);
    assert.equal(g.hull, g.maxHull);
    assert.equal(g.heat, 0);
    assert.equal(g.offRoad, 1);
    assert.equal(g.events.at(-1).text, "Gang van off road! +150");
  }
});
test("a head-on gang crash stays in the lane and cannot be counted as a curb takedown", () => {
  const g = emptyRoad();
  g.x = ROAD.right - 8;
  g.invul = 0;
  const van = vehicle("gang", g.x, PLAYER_Y - 20);
  g.actors.push(van);
  for (let i = 0; i < 300; i++) g.tick(step, { steer: 0 });
  assert.equal(g.hull, g.maxHull - 1);
  assert.equal(g.offRoad, 0);
  assert.equal(g.points, 0);
});
test("horn can eject a cruiser, and civilian traffic wrecks earn heat instead of points", () => {
  const g=emptyRoad();const cop=vehicle("cop",g.x-9,PLAYER_Y+9);g.actors=[cop];g.blast();
  for(let i=0;i<170 && !cop.dead;i++)g.tick(step,{steer:0});
  assert.equal(g.offRoad,1);assert.equal(g.points,275);
  const car=vehicle("traffic",179,40), pts=g.points;g.hitTarget(car,{dx:0});g.hitTarget(car,{dx:0});
  assert.equal(car.dead,true);assert.equal(g.points,pts);assert.ok(g.heat>0);
});
test("ram and shot bounties pay their own amounts once across both legs", () => {
  const g = emptyRoad();
  const rammed = { kind: "gangster", x: g.x, y: PLAYER_Y, dir: 1 };
  g.collide(rammed);
  g.collide(rammed);
  g.hitTarget(rammed, { dx: 12 });
  assert.equal(g.cash, 3000);
  assert.equal(g.points, 250);
  reachRegister(g);
  g.buy();
  const beforeShot = g.points;
  const shot = { kind: "gangster", x: 203, y: 100, dir: 1 };
  g.hitTarget(shot, { dx: -12 });
  g.hitTarget(shot, { dx: -12 });
  g.collide(shot);
  assert.equal(g.points - beforeShot, 125);
  assert.equal(g.bounties, 2);
  assert.equal(g.bountyCash, 1500);
  assert.equal(g.cash, 2701);
  assert.deepEqual(g.events.filter(e => e.credit).map(e => e.credit), [1000, 500]);
  assert.equal(g.cash - g.bountyCash, 1201);
  g.start();
  assert.equal(g.bounties, 0);
  assert.equal(g.bountyCash, 0);
  assert.equal(g.cash, 2000);
});
test("both sidewalks have visible lookouts outside bumper reach that can be shot from the middle lane", () => {
  for (const leg of [0, 1]) {
    for (const side of [-1, 1]) {
      const g = emptyRoad();
      if (leg) { reachRegister(g); g.buy(); g.tick(6); assert.equal(g.mode,"return"); }
      for (let i = 0; i < 5; i++) g.spawnCrew();
      const target = g.actors.find(a => a.sidewalk && Math.sign(a.homeX - 160) === side);
      assert.ok(target);
      assert.ok(g.actors.some(a => !a.sidewalk));
      g.actors = [target];
      g.nextCrew = g.nextCar = g.nextEnemy = Infinity;
      g.crossIndex = 99;
      const view = viewport(330, 610);
      g.x = side < 0 ? ROAD.left + 8 : ROAD.right - 8;
      for (let i = 0; i < 240; i++) {
        target.y = PLAYER_Y;
        g.tick(step, { steer: side });
        assert.ok(Math.abs(target.x - g.x) >= 11);
        assert.ok(Math.abs(target.x - 160) + 8 <= view.w / 2);
      }
      assert.equal(g.bounties, 0);
      g.x = 160;
      g.speed = 21;
      const flightTime = (Math.abs(target.x - g.x) - 10) / 343;
      target.y = PLAYER_Y - flightTime * g.speed * 4;
      const before = g.points;
      for (let i = 0; i < 70; i++) g.tick(step, { steer: 0, aimX: side, fire: true });
      assert.equal(g.points - before, 125);
      assert.equal(g.bountyCash, 500);
      assert.equal(g.events.filter(e => e.credit).length, 1);
    }
  }
});
test("grannies reward near and clean passes", () => {
  const g = emptyRoad();
  for(const [x,bonus] of [[g.x+20,150],[g.x+62,75]]){
    const before=g.points, person={kind:"grandma",x,y:PLAYER_Y+18,age:0,dx:0,dir:1};
    g.updateActor(person,step,50);g.updateActor(person,step,50);
    assert.equal(g.points-before,bonus);
  }
  const granny={kind:"grandma",x:g.x,y:PLAYER_Y,age:0,dx:0,dir:1};
  g.collide(granny);const pts=g.points;granny.y=PLAYER_Y+20;g.updateActor(granny,step,50);
  assert.equal(g.points,pts);assert.equal(g.grannies,2);
});
test("garage purchases, reload, route selection and fresh errand money", () => {
  let raw;const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};
  let p=readProfile(storage);assert.deepEqual(p.parts,[]);assert.equal(p.selected,0);
  p.bank+=500;completeRoute(p,0,1201);assert.equal(p.bank,1701);assert.equal(p.selected,1);
  assert.equal(installPart(p,"armor"),false);assert.equal(installPart(p,"loader"),true);assert.equal(installPart(p,"loader"),false);
  saveProfile(storage,p);p=readProfile(storage);assert.deepEqual(p.parts,["loader"]);assert.equal(p.bank,201);assert.equal(p.cleared,1);
  const g=emptyRoad();g.start(p.selected,p.parts);assert.equal(g.rapid,true);assert.equal(g.length,ROUTES[1].meters);
  g.answerLucy();g.answerLucy();
  g.tick(4);
  reachRegister(g);assert.ok(g.buy());assert.ok(!g.buy());assert.equal(g.cash,1201);
  g.reachStop();assert.equal(g.mode,"arriving");g.tick(6);assert.equal(g.mode,"won");
  const upgraded=emptyRoad(["armor","bumper","loader"]);assert.equal(upgraded.hull,5);
  upgraded.fire();assert.equal(upgraded.shotTimer,.125);
  raw='{"version":1,"bank":-5,"selected":5,"parts":["bogus","armor","armor"]}';
  assert.deepEqual(readProfile(storage).parts,["armor"]);assert.equal(readProfile(storage).selected,0);
});
test("each thumb retains its own pointer through overlapping touches, release and cancellation", () => {
  class Pad {
    constructor(){ this.handlers={};this.captured=new Set();this.style={};this.classList={add(){},remove(){}}; }
    querySelector(){return this;}
    setAttribute(){}
    addEventListener(key,fn){(this.handlers[key]??=[]).push(fn);}
    getBoundingClientRect(){return {left:0,top:0,width:100,height:100};}
    setPointerCapture(id){this.captured.add(id);}
    hasPointerCapture(id){return this.captured.has(id);}
    releasePointerCapture(id){this.captured.delete(id);}
    send(type,id,x=50,y=50){for(const fn of this.handlers[type]||[]) fn({pointerId:id,pointerType:"touch",button:0,clientX:x,clientY:y,preventDefault(){}});}
  }
  const g=emptyRoad(),el={drive:new Pad(),aim:new Pad(),horn:new Pad(),surface:new Pad()},c=new Controls(g,el,()=>{});
  el.drive.send("pointerdown",8,11,42);el.aim.send("pointerdown",9,92,50);
  let input=c.read();assert.ok(input.steer<-.9);assert.ok(input.aimX>.9);assert.ok(input.fire);assert.equal(g.shots.length,1);
  el.aim.send("pointerdown",11,1,50);el.aim.send("pointerup",11);assert.equal(c.aim.id,9);
  el.horn.send("pointerdown",10);assert.ok(c.read().horn);
  el.drive.send("pointermove",8,90,45);assert.ok(c.read().steer>.9);
  el.aim.send("pointercancel",9);input=c.read();assert.ok(!input.fire && input.steer>.9 && input.horn);
  el.drive.send("lostpointercapture",8);assert.equal(c.read().steer,0);
  c.clear();assert.ok(!c.read().horn && !c.read().fire);
});

test("two garage windows cannot double-spend or overwrite an earned bounty", async () => {
  const {updateProfile} = await import("../docs/campaign.js");
  let raw,queue=Promise.resolve();
  const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};
  const lock={request:(_,fn)=>{const work=queue.then(fn);queue=work.then(()=>{});return work;}};
  const initial=readProfile(storage);initial.bank=1500;saveProfile(storage,initial);
  const [first,second]=await Promise.all([
    updateProfile(storage,initial,p=>installPart(p,"loader"),lock),
    updateProfile(storage,initial,p=>installPart(p,"bumper"),lock),
    updateProfile(storage,initial,p=>{p.bank+=500;},lock)
  ]);
  assert.equal(first.result,true);assert.equal(second.result,false);
  assert.deepEqual(readProfile(storage).parts,["loader"]);assert.equal(readProfile(storage).bank,500);
});
