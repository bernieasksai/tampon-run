import { test } from "node:test";
import assert from "node:assert/strict";
import { Run, PACK_COST, controllable, DRIVEWAY_X } from "../docs/engine.js";
import { BLOCK_CENTER, CHOICE_AT, CONNECTOR_HALF_WIDTH, FORK_AT, REJOIN_AT, MAIN_REJOIN, DETOUR_EXTRA,
  BAY_Y, PICKET_GROUPS, FORK_END, detourLeg, hazardPose, islandHalfWidth, picketFlight, roadPose } from "../docs/suburbs.js";

const step=1/120;
function leaveShop(night=0) {
  const g=new Run(()=>.5);
  g.reset(night);
  g.mode="store";
  g.shop={result:"checkout",pickedFlow:g.route.order.id,points:0};
  assert.ok(g.buy());assert.equal(g.buy(),false);
  return g;
}
function driveUntil(g,condition,input={},limit=40) {
  for(let n=0;n<limit/step && !condition();n++)g.tick(step,typeof input==="function"?input():input);
  assert.ok(condition(),"drive reached its next landmark");
}
const near=(x,y,epsilon=1e-7)=>assert.ok(Math.abs(x-y)<epsilon,x+" vs "+y);

test("a driver has an approach to choose Main or the right lane using keyboard or stick",()=>{
  for(const [input,route] of [[{},"main"],[{right:true},"detour"],[{steer:1},"detour"]]){
    const g=leaveShop(),base=g.length;
    assert.equal(g.mode,"return");assert.ok(controllable(g.mode));assert.equal(g.detour.route,null);
    const paid=g.cash;
    driveUntil(g,()=>g.dist>=CHOICE_AT/2,input);
    assert.equal(g.detour.route,null);
    driveUntil(g,()=>!!g.detour.route,input);
    assert.equal(g.detour.route,route);
    assert.equal(g.mode,route==="main"?"return":"detourTurn");
    assert.equal(g.length,base+(route==="main"?0:DETOUR_EXTRA));
    near(g.score(),Math.floor(g.points+g.dist+base));
    assert.equal(g.cash,paid);
  }
  for(const night of [1,2])assert.equal(leaveShop(night).detour,null);
});

test("every corner is tangent, the parallel block returns to Main facing home, and reduced motion snaps the camera",()=>{
  const turns=[];
  for(let m=0;m<REJOIN_AT;){
    const leg=detourLeg(m),before=roadPose(leg.end-1e-6,"detour"),after=roadPose(leg.end,"detour");
    near(before.x,after.x,1e-4);near(before.y,after.y,1e-4);
    near(before.heading,after.heading,1e-5);near(before.camera,after.camera,1e-5);
    if(leg.turn){
      turns.push(leg.turn);
      const early=roadPose(m+leg.length*.20,"detour"),mid=roadPose(m+leg.length*.75,"detour");
      near(early.camera,leg.heading);assert.notEqual(early.heading,early.camera);
      assert.ok(Math.abs(mid.camera-leg.heading)>0 && Math.abs(mid.camera-leg.heading)<Math.PI/2);
      near(roadPose(m+leg.length*.30,"detour",true).camera,leg.heading);
      near(roadPose(m+leg.length*.80,"detour",true).camera,leg.heading+leg.turn*Math.PI/2);
    }
    m=leg.end;
  }
  assert.deepEqual(turns,[1,-1,-1,1]);assert.ok(DETOUR_EXTRA>150);
  assert.deepEqual(roadPose(REJOIN_AT,"detour"),roadPose(MAIN_REJOIN,"main"));
  assert.deepEqual(roadPose(700+DETOUR_EXTRA,"detour"),roadPose(700,"main"));
});

test("both neighborhood forks keep the player on their street and reach Lucy’s original driveway",()=>{
  for(const [street,side] of [["maple",-1],["cedar",1]]){
    const g=leaveShop();
    driveUntil(g,()=>g.mode==="detourTurn",{right:true});
    const original=[g.cash,g.points,g.hull,g.boughtFlow];
    g.pause();const frozen=[g.time,g.dist,g.x];g.tick(8,{steer:-1});assert.deepEqual([g.time,g.dist,g.x],frozen);g.resume();
    const corners=new Set();
    for(let i=0;i<5000 && !g.detour.cleared;i++){
      const leg=detourLeg(g.dist);
      if(g.mode==="detourTurn"){
        corners.add(leg.id);
        assert.equal(controllable(g.mode),false);g.fire();g.blast();assert.equal(g.shots.length,0);
      }
      g.tick(step,{steer:g.detour.street?-side:side,throttle:1});
      if(["dock","bay"].includes(detourLeg(g.dist)?.id)){
        assert.ok(Math.abs(g.x-BLOCK_CENTER)<=CONNECTOR_HALF_WIDTH-9);
      }
      if(g.detour.street && g.dist<FORK_END){
        const island=islandHalfWidth(g.dist);
        assert.ok((g.x-BLOCK_CENTER)*side>=island+Math.min(8,island)-.001);
      }
    }
    assert.deepEqual([...corners],["turnOff","turnNorth","turnBack","merge"]);
    assert.equal(g.detour.street,street);assert.equal(g.detour.cleared,true);
    near(g.dist,REJOIN_AT);assert.equal(g.mode,"return");
    const bins=g.detour.hazards.filter(h=>h.kind==="bin" && h.hit).length;
    const vans=g.detour.hazards.filter(h=>h.kind==="van" && h.hit).length;
    assert.deepEqual([g.cash,g.points+20*bins,g.hull+vans,g.boughtFlow],original);
    assert.equal(g.detour.contacts,0);assert.equal(g.detour.backupCalled,0);
    driveUntil(g,()=>g.actors.some(a=>a.kind==="traffic"));
    driveUntil(g,()=>g.mode==="arriving",{left:true,throttle:1,horn:true});
    g.tick(6);assert.equal(g.mode,"won");assert.equal(g.x,DRIVEWAY_X);
    assert.equal(g.events.filter(e=>e.text.includes("Back on Harbor Row")).length,1);
  }
});

test("the bin tips and the van signals before moving, and one contact costs once",()=>{
  for(const [street,side] of [["maple",-1],["cedar",1]]){
    const g=leaveShop(),h=g.detour.hazards.find(o=>o.street===street);
    driveUntil(g,()=>g.dist>FORK_AT,{steer:1,throttle:1});
    g.detour.street=street;g.dist=h.meters-44;g.x=160+side*58;
    const parked=hazardPose(h).x;
    for(let n=0;n<30;n++)g.tick(step);
    assert.equal(hazardPose(h).x,parked);assert.ok(h.age>0);
    g.pause();const age=h.age;g.tick(7);assert.equal(h.age,age);g.resume();
    h.age=1.55;g.dist=h.meters;g.x=hazardPose(h).x;g.invul=0;
    g.tick(step);assert.ok(h.hit);assert.equal(g.bumps,1);
    assert.equal(g.hull,street==="cedar"?g.maxHull-1:g.maxHull);
    for(let i=0;i<12;i++)g.tick(step);
    assert.equal(g.bumps,1);assert.equal(g.cash,2000-PACK_COST);
  }
});

test("picket contacts tumble once, freeze on pause, and dispatch actual extra cruisers without paying bounties",()=>{
  const g=leaveShop(),base=g.length,paid=g.cash;
  driveUntil(g,()=>g.detour.contacts===1);
  const first=g.detour.crowd.find(p=>p.hitAt!==null);
  assert.ok(first);assert.equal(g.detour.route,"main");assert.equal(g.heat,3);
  g.tick(.12);g.pause();const frozen=picketFlight(first,g.time);g.tick(10);assert.equal(picketFlight(first,g.time),frozen);g.resume();
  driveUntil(g,()=>g.detour.backupSent===1);
  const firstDispatch=g.dist;assert.equal(g.actors.filter(a=>a.kind==="cop").length,1);
  driveUntil(g,()=>g.detour.backupSent===2);
  assert.ok(g.dist>firstDispatch+50);assert.ok(g.detour.contacts>=3);
  assert.equal(g.events.filter(e=>e.text.includes("Backup cruiser on your tail")).length,2);
  assert.equal(g.detour.cleared,false);
  driveUntil(g,()=>g.detour.cleared);
  const touched=g.detour.crowd.filter(p=>p.hitAt!==null);
  assert.equal(g.detour.contacts,touched.length);
  assert.equal(new Set(touched.map(p=>p.group)).size,3);
  assert.equal(g.detour.backupSent,2);assert.equal(picketFlight(first,g.time),1);
  assert.deepEqual([g.length,g.cash,g.bounties,g.bountyCash],[base,paid,0,0]);
});

test("three dense, separated pickets fit between the turnoff and Bay Street",()=>{
  const {crowd}=leaveShop().detour;
  assert.equal(PICKET_GROUPS.length,3);assert.ok(crowd.length>=150);
  let last=CHOICE_AT;
  for(const [i,group] of PICKET_GROUPS.entries()){
    const members=crowd.filter(p=>p.group===i);
    assert.ok(members.length>=40);
    const first=Math.min(...members.map(p=>p.meters));
    assert.ok(first-last>(i===0?25:45),"there is room to choose a lane");
    last=Math.max(...members.map(p=>p.meters));
    assert.ok(last<=group.end);
  }
  assert.ok(last<-BAY_Y/4-25,"the detour returns beyond the last crowd");
});

test("the shifting openings can be driven cleanly, and backup carries across groups",()=>{
  for(const {lanes,contacts} of [
    {lanes:[160,100,220],contacts:[0,0,0]},
    {lanes:[160,100,212],contacts:[0,0,1]},
    {lanes:[153,106,212],contacts:[1,2,3]}
  ]){
    const g=leaveShop();
    for(const [i,group] of PICKET_GROUPS.entries()){
      driveUntil(g,()=>g.dist>=group.end+8,()=>{
        const dx=lanes[i]-g.x;
        return {steer:Math.abs(dx)>.8?Math.sign(dx):0,throttle:1};
      });
      assert.equal(g.detour.route,"main");assert.equal(g.detour.cleared,false);
      assert.equal(g.detour.contacts,contacts[i]);
      assert.equal(g.detour.backupCalled,contacts[i]>=3?2:Number(contacts[i]>0));
    }
    driveUntil(g,()=>g.detour.cleared);
    assert.equal(g.detour.backupSent,g.detour.backupCalled);
    assert.equal(g.heat,contacts[2]?3:2);
    assert.equal(g.events.filter(e=>e.text.includes("Last picket line cleared")).length,1);
    driveUntil(g,()=>g.mode==="arriving",{left:true,throttle:1,horn:true});
    g.tick(6);assert.equal(g.mode,"won");assert.equal(g.x,DRIVEWAY_X);
    g.start();assert.equal(g.detour,null);assert.equal(g.heat,0);
  }
});
