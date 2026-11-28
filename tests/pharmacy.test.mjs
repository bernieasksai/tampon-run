import {test} from "node:test";
import assert from "node:assert/strict";
import {Run, PACK_COST} from "../docs/engine.js";
import {hitTime} from "../docs/geometry.js";
import {Pharmacy, CLOSING_TIME, SHOP_HEARTS, pharmacyCamera} from "../docs/pharmacy.js";
import {Sound} from "../docs/sound.js";
import {PHARMACY_TRACK} from "../docs/score.js";

const dt=1/120;
function enter(bear=false,night=0) {
  const g=new Run(()=>bear ? .2 : .8);
  g.start(night);
  g.dist=g.length-.02;
  g.tick(dt);
  assert.equal(g.mode,"entrance");
  assert.equal(g.buy(),false);
  assert.ok(g.enterPharmacy());
  return g;
}
function tickFor(shop,seconds,input={}) {
  for(let n=0;n<Math.ceil(seconds/dt);n++)shop.tick(dt,input);
}
// Play purely through ordinary move, aim, fire and bash inputs. The driver circles
// on the cross-aisle, takes the side passage to each gate, and walks the box to the till.
function shoppingInput(shop) {
  const p=shop.player;
  const visible=e=>shop.room.shelves.every(s=>hitTime(p.x,p.y,e.x-p.x,e.y-p.y,s,s.hw+1,s.hh+1)===Infinity);
  const nearest=shop.enemies.filter(e=>e.state!=="arriving" && visible(e)).sort((a,b)=>
    Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
  let goal=shop.target;
  if(shop.phase==="fight")goal={x:Math.floor(shop.roomTime/4)%2?56:375,y:237};
  else if(shop.phase==="register" && p.y>72)goal={x:p.x,y:60};
  else if(shop.phase!=="register" && Math.abs(goal.x-p.x)>4)goal={x:goal.x,y:238};
  const dx=goal.x-p.x,dy=goal.y-p.y,length=Math.hypot(dx,dy)||1;
  return {steer:dx/length,throttle:-dy/length,aimX:nearest?nearest.x-p.x:0,aimY:nearest?nearest.y-p.y:0,
    fire:!!nearest,horn:!!nearest&&Math.hypot(nearest.x-p.x,nearest.y-p.y)<33};
}

test("three real encounters, the pink box and the till gate every road trip",()=>{
  for(const night of [0,1,2])for(const bear of [false,true]){
    const g=enter(bear,night),shop=g.shop, phases=new Set(), bears=new Set();
    g.hull=2;
    assert.equal(g.enterPharmacy(),false);
    while(g.mode==="pharmacy"){
      phases.add(shop.roomIndex+"/"+shop.phase);
      for(const e of shop.enemies)if(e.kind==="bear")bears.add(e);
      g.tick(dt,shoppingInput(shop));
    }
    assert.equal(g.mode,"store");
    assert.deepEqual([...phases],["0/fight","0/exit","1/fight","1/exit","2/fight","2/pack","2/register"]);
    assert.equal(bears.size,Number(bear));
    assert.ok(shop.time>=55 && shop.time<100);
    assert.equal(shop.cleared,3);
    assert.equal(g.cash,2000);assert.equal(g.pack,false);assert.equal(g.hull,2);
    assert.ok(g.buy());assert.equal(g.buy(),false);
    assert.equal(g.cash,2000-PACK_COST);assert.equal(g.points,250+shop.points);
    assert.equal(g.mode,"return");assert.equal(g.hull,2);
    g.dist=g.length-.02;g.tick(dt);
    assert.equal(g.mode,"won");
  }
});
test("pharmacy retries reset only the store, and paused or hidden play cannot run the closing clock",()=>{
  const g=enter(true),s=g.shop;g.cash=3500;g.bountyCash=1500;g.points=375;g.hull=2;
  tickFor(s,1.1);g.pause();const before=s.time;g.tick(125,{fire:true});assert.equal(s.time,before);
  g.resume();assert.equal(g.mode,"pharmacy");
  s.points=190;s.time=CLOSING_TIME-.001;g.tick(dt);
  assert.equal(g.mode,"shopRetry");assert.equal(s.result,"closed");assert.equal(s.time,CLOSING_TIME);
  assert.ok(g.enterPharmacy());assert.ok(g.shop.hasBear);assert.equal(g.shop.roomIndex,0);assert.equal(g.shop.points,0);
  for(let i=0;i<SHOP_HEARTS;i++){g.shop.player.invul=0;g.shop.hurt();}
  g.tick(dt);assert.equal(g.mode,"shopRetry");assert.equal(g.shop.result,"down");assert.equal(g.buy(),false);
  assert.ok(g.enterPharmacy());assert.equal(g.shop.player.hp,SHOP_HEARTS);
  assert.equal(g.hull,2);assert.equal(g.cash,3500);assert.equal(g.bountyCash,1500);assert.equal(g.points,375);
});
test("shelves block movement and price tags, with sliding and immediate eight-way steering",()=>{
  const s=enter().shop, p=s.player;p.x=60;p.y=95;
  s.spawn("sign");const e=s.enemies[0];Object.assign(e,{x:177,y:95,state:"move"});
  s.aim(1,0);s.fire();s.updateBolts(.7);assert.equal(e.hp,e.maxHp);assert.equal(s.bolts.length,0);
  s.enemies=[];s.next=s.lineup.length;
  tickFor(s,.65,{steer:1});assert.ok(p.x<=74 && p.x>71);
  tickFor(s,.2,{steer:1,throttle:1});assert.ok(p.y<90);
  const x=p.x;s.tick(dt,{steer:-1});assert.ok(p.x<x);
  p.x=210;p.y=230;const y=p.y;s.tick(dt,{steer:1,throttle:1});
  assert.ok(Math.abs(Math.hypot(p.x-210,p.y-y)-77*dt)<.0001);
  for(const [w,h] of [[250,462],[890,256],[400,256]]) {
    const c=pharmacyCamera(s,w,h);
    assert.ok(p.x-c.x>0 && p.x-c.x<w && p.y-c.y>0 && p.y-c.y<h);
  }
});
test("sign swings and bear charges lock their direction and can be sidestepped",()=>{
  for(const kind of ["sign","bear"]){
    const s=enter().shop;Object.assign(s.player,{x:208,y:219,invul:0});s.spawn(kind);
    const e=s.enemies[0];Object.assign(e,{x:226,y:219,state:"move",timer:0});
    s.moveEnemy(e,dt);assert.equal(e.state,"wind");assert.equal(s.player.hp,SHOP_HEARTS);
    const locked=e.dx;s.player.y+=38;
    for(let k=0;k<210;k++)s.moveEnemy(e,dt);
    assert.equal(s.player.hp,SHOP_HEARTS);assert.ok(locked<0);
    Object.assign(e,{x:225,y:s.player.y,state:"move"});s.moveEnemy(e,dt);
    for(let k=0;k<145;k++)s.moveEnemy(e,dt);
    assert.equal(s.player.hp,SHOP_HEARTS-1);
  }
  const s=enter().shop;
  Object.assign(s.player,{x:207,y:238,invul:0});
  s.spawn("sign");
  const sign=s.enemies[0];
  Object.assign(sign,{x:205,y:222,state:"swing",timer:.24,dx:1,dy:0});
  s.moveEnemy(sign,dt);
  assert.equal(s.player.hp,SHOP_HEARTS,"stepping just outside the marked arc avoids the sign");
});
test("pill bottles and produce land on their marked tile and basket bashes interrupt them",()=>{
  for(const kind of ["bottle","produce"]){
    const s=enter().shop;Object.assign(s.player,{x:200,y:236,invul:0});s.spawn(kind);
    const e=s.enemies[0];Object.assign(e,{x:250,y:236,state:"move",timer:0});
    s.moveEnemy(e,dt);assert.equal(e.state,"wind");
    s.player.y-=36;for(let i=0;i<95;i++)s.moveEnemy(e,dt);
    assert.equal(s.throws.length,1);const obj=s.throws[0];
    assert.equal(obj.ty,236);assert.equal(obj.kind,kind);
    s.updateThrows(obj.flight+.01);assert.equal(s.player.hp,SHOP_HEARTS);
    Object.assign(s.player,{x:obj.tx,y:obj.ty,invul:0});s.throws=[{...obj,age:0}];
    s.updateThrows(obj.flight+.01);assert.equal(s.player.hp,SHOP_HEARTS-1);
    s.throws=[{...obj,x:s.player.x,y:s.player.y,age:0}];s.bash();assert.equal(s.throws.length,0);
    const charge=s.cooldown;s.bash();assert.equal(s.cooldown,charge);
  }
  const s=enter().shop;s.spawn("sign");const e=s.enemies[0];
  Object.assign(e,{x:s.player.x+12,y:s.player.y,state:"wind"});s.bash();
  assert.equal(e.state,"rest");assert.equal(e.hp,1);assert.ok(e.x>s.player.x+12);
});
test("the scanner chiptune uses the indoor score, preserves pause and hands back to the return theme",()=>{
  const sound=new Sound(false,true),tracks=[],resets=[];
  sound.ctx={state:"running"};sound.score={reset:n=>resets.push(n),pause(){},update:(_n,_h,track)=>tracks.push(track)};
  sound.setScene("pharmacy",1);sound.music(2);sound.setScene("paused",1);sound.music(2);
  sound.setScene("pharmacy",1);sound.music(1);sound.setScene("store",1);sound.setScene("return",1);sound.music(2);
  assert.deepEqual(tracks,[PHARMACY_TRACK,PHARMACY_TRACK,undefined]);assert.deepEqual(resets,[0,8]);
  assert.equal(PHARMACY_TRACK.bars.length,16);
  for(const bar of PHARMACY_TRACK.bars){assert.equal(bar.lead.length,16);assert.ok(bar.chord.length>=3);}
});
