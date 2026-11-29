import { test } from "node:test";
import assert from "node:assert/strict";
import { Run, PACK_COST } from "../docs/engine.js";
import { FORK_AT, REJOIN_AT, hazardPose, islandHalfWidth } from "../docs/suburbs.js";

const step=1/120;
function leaveShop(night=0) {
  const g=new Run(()=>.5);
  g.reset(night);
  g.mode="store";
  g.shop={result:"checkout",pickedFlow:g.route.order.id,points:0};
  assert.ok(g.buy());assert.equal(g.buy(),false);
  return g;
}

test("Harbor Row has two steerable alternatives that rejoin the same return leg",()=>{
  for(const [street,direction] of [["maple",-1],["cedar",1]]){
    const g=leaveShop();
    while(g.dist<FORK_AT)g.tick(step,{steer:direction,throttle:-1});
    assert.equal(g.detour.street,street);
    for(let n=0;!g.detour.cleared && n<3500;n++){
      g.tick(step,{steer:-direction,throttle:-1});
      const island=islandHalfWidth(g.dist);
      if(!g.detour.cleared)assert.ok((g.x-160)*direction>=island+Math.min(8,island)-.001);
    }
    assert.equal(g.mode,"return");assert.equal(g.detour.cleared,true);
    assert.ok(Math.abs(g.dist-REJOIN_AT)<1);assert.equal(g.boughtFlow,"light");
    assert.equal(g.cash,2000-PACK_COST);assert.equal(g.actors.length,0);
    for(let n=0;n<200;n++)g.tick(step);
    assert.ok(g.actors.some(a=>a.kind==="traffic"));
    assert.equal(g.events.filter(e=>e.text.includes("Back on Harbor Row")).length,1);
    g.reachStop();assert.equal(g.mode,"arriving");g.tick(6);assert.equal(g.mode,"won");
  }
  for(const night of [1,2])assert.equal(leaveShop(night).detour,null);
});

test("the bin tips and the van signals before moving, and one contact costs once",()=>{
  for(const [street,side] of [["maple",-1],["cedar",1]]){
    const g=leaveShop(),h=g.detour.hazards.find(o=>o.street===street);
    g.dist=h.meters-44;g.x=160+side*58;
    const parked=hazardPose(h).x;
    for(let n=0;n<30;n++)g.tick(step);
    assert.equal(hazardPose(h).x,parked);assert.ok(h.age>0);assert.equal(g.detour.street,street);
    g.pause();const age=h.age;g.tick(7);assert.equal(h.age,age);g.resume();
    h.age=1.55;g.dist=h.meters;g.x=hazardPose(h).x;g.invul=0;
    assert.notEqual(g.x,parked);
    g.tick(step);assert.ok(h.hit);assert.equal(g.bumps,1);
    assert.equal(g.hull,street==="cedar"?g.maxHull-1:g.maxHull);
    for(let i=0;i<12;i++)g.tick(step);
    assert.equal(g.bumps,1);assert.equal(g.cash,1201);
  }
});
