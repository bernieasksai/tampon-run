import { clamp, hitTime } from "./geometry.js";
import { ROUTES } from "./campaign.js";

export const SHOP_WIDTH = 432, SHOP_HEIGHT = 288;
export const CLOSING_TIME = 110, SHOP_HEARTS = 5, BASH_DELAY = 1.5;
export const SIGN_REACH = 25, SIGN_HALF_ANGLE = Math.PI / 4;
const TILE = 16, COLS = SHOP_WIDTH / TILE, ROWS = SHOP_HEIGHT / TILE;
const ENTRY = { x: 49, y: 244 };
const DOORS = [{x:51,y:62},{x:381,y:61},{x:385,y:242},{x:212,y:64},{x:211,y:243}];
const SHELF = (left, top, width, height) => ({x:left + width/2, y:top + height/2, hw:width/2, hh:height/2});
export const DEPARTMENTS = [
  { name:"Produce", sign:"FRESH PRODUCE", accent:"#a9de81", wall:"#346455", tile:["#6c8177","#73877c"],
    shelves:[SHELF(79,84,86,32),SHELF(244,84,91,32),SHELF(79,163,86,32),SHELF(244,163,91,32)],
    exit:{x:388,y:54}, lineup:["sign","produce","sign","produce","bottle","sign"] },
  { name:"Frozen", sign:"FROZEN FOODS", accent:"#88dfee", wall:"#365d75", tile:["#657f88","#708a92"],
    shelves:[SHELF(88,83,35,102),SHELF(194,107,38,104),SHELF(304,77,35,104)],
    exit:{x:388,y:54}, lineup:["bottle","sign","produce","sign","bottle","sign","produce"] },
  { name:"Personal care", sign:"PERSONAL CARE", accent:"#ffb0ce", wall:"#7b506b", tile:["#857982","#90818a"],
    shelves:[SHELF(74,82,97,30),SHELF(239,82,92,30),SHELF(76,165,123,30),SHELF(271,162,59,37)],
    exit:{x:384,y:69}, lineup:["sign","bottle","produce","sign","bottle","produce","sign"] }
];
const REGISTER = {x:45,y:67};
const arrivals = [.3, 2.5, 5.3, 8.2, 11.1, 14, 16.6];
const enemyData = {
  sign:{hp:3,speed:38,r:6,reach:24,wind:.54,reward:55},
  bottle:{hp:2,speed:31,r:6,reach:123,wind:.64,reward:70},
  produce:{hp:2,speed:32,r:6,reach:112,wind:.72,reward:70},
  bear:{hp:8,speed:39,r:10,reach:126,wind:.91,reward:220}
};
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const cellIndex = (x,y) => Math.floor(y/TILE)*COLS + Math.floor(x/TILE);
const cellX = i => (i%COLS + .5)*TILE;
const cellY = i => (Math.floor(i/COLS) + .5)*TILE;
const neighbors = [-COLS,-1,1,COLS];

function walkable(room,x,y,r) {
  return x>=12+r && x<=SHOP_WIDTH-12-r && y>=38+r && y<=SHOP_HEIGHT-11-r &&
    !room.shelves.some(s => Math.abs(x-s.x)<s.hw+r && Math.abs(y-s.y)<s.hh+r);
}
function move(room,body,dx,dy) {
  if (walkable(room,body.x+dx,body.y,body.r)) body.x+=dx;
  if (walkable(room,body.x,body.y+dy,body.r)) body.y+=dy;
}
function wallTime(room,x,y,dx,dy,padding=0) {
  let t=Infinity;
  for (const s of room.shelves) t=Math.min(t,hitTime(x,y,dx,dy,s,s.hw+padding,s.hh+padding));
  return t;
}

// A shared distance field lets the crowd follow the shopper around closed freezer cases.
function layoutGrid(room) {
  return Uint8Array.from({length:COLS*ROWS},(_,i)=>Number(walkable(room,cellX(i),cellY(i),10)));
}
const grids=DEPARTMENTS.map(layoutGrid);
function nearestCell(grid,x,y) {
  const own=cellIndex(x,y);
  if (grid[own]) return own;
  let nearest=-1, best=Infinity;
  for (let i=0;i<grid.length;i++) if (grid[i]) {
    const d=(cellX(i)-x)**2+(cellY(i)-y)**2;
    if (d<best) { nearest=i; best=d; }
  }
  return nearest;
}

export function pharmacyCamera(shop,width,height) {
  const axis=(pos,world,view) => view>=world ? Math.round((world-view)/2) : Math.round(clamp(pos-view/2,0,world-view));
  return {x:axis(shop.player.x,SHOP_WIDTH,width), y:axis(shop.player.y,SHOP_HEIGHT,height)};
}

export class Pharmacy {
  constructor(random=Math.random, night=0, notice=()=>{}, bear) {
    this.random=random; this.night=night; this.notice=notice;
    this.order=ROUTES[night].order; this.pickedFlow=null;
    this.hasBear=bear ?? (random()<.4);
    this.player={...ENTRY,r:6,hp:SHOP_HEARTS,aimX:1,aimY:0,invul:1.3,walk:0,moving:false};
    this.time=0; this.points=0; this.cleared=0; this.result=null;
    this.cooldown=0; this.shotDelay=0; this.muzzle=0; this.bashTime=0;
    this.startRoom(0);
  }
  startRoom(index) {
    this.roomIndex=index; this.room=DEPARTMENTS[index]; this.phase="fight";
    this.roomTime=0; this.next=0; this.defeated=0; this.flowCell=-1;
    this.lineup=this.room.lineup.slice();
    if (index===1 && this.hasBear) this.lineup[4]="bear";
    this.enemies=[]; this.bolts=[]; this.throws=[]; this.effects=[];
    Object.assign(this.player,ENTRY,{invul:1.2});
    if (index) this.player.hp=Math.min(SHOP_HEARTS,this.player.hp+1);
    this.notice("Aisle "+(index+1)+" · "+this.room.name,"arrive");
  }
  get remaining() { return this.lineup.length-this.defeated; }
  get target() { return this.phase==="register" ? REGISTER : this.room.exit; }
  choosePack(id) {
    if (this.phase!=="choose" || this.result || this.pickedFlow || id!==this.order.id) return false;
    this.pickedFlow=id;
    this.phase="register";
    this.notice(this.order.label+" flow · Head to checkout","buy");
    return true;
  }
  aim(x=0,y=0) {
    const d=Math.hypot(x,y);
    if (d>.07) { this.player.aimX=x/d; this.player.aimY=y/d; }
  }
  fire() {
    if (this.result || this.shotDelay>0) return;
    const p=this.player;
    this.shotDelay=.22; this.muzzle=.095;
    this.bolts.push({x:p.x,y:p.y,dx:p.aimX*237,dy:p.aimY*237,life:.95});
    this.notice("","tag");
  }
  effect(kind,x,y,color,life=.36) {
    this.effects.push({kind,x,y,color,age:0,life});
  }
  hit(enemy,amount,nx,ny) {
    if (enemy.hp<=0 || enemy.state==="arriving") return;
    enemy.hp-=amount; enemy.flash=.17;
    if (enemy.hp<=0) {
      this.defeated++; this.points+=enemyData[enemy.kind].reward;
      this.effect("paper",enemy.x,enemy.y,enemy.kind==="bear"?"#c4f6ff":"#ffe09d",.54);
      this.notice("","ping");
    } else {
      move(this.room,enemy,nx*3,ny*3);
      this.effect("pop",enemy.x,enemy.y,"#fff2b1",.16);
    }
  }
  bash() {
    if (this.result || this.cooldown>0) return;
    this.cooldown=BASH_DELAY; this.bashTime=.33;
    const p=this.player;
    for (const e of this.enemies) {
      const d=distance(p,e);
      if (d>44+e.r || e.hp<=0 || e.state==="arriving" || wallTime(this.room,p.x,p.y,e.x-p.x,e.y-p.y)<=1) continue;
      const nx=(e.x-p.x)/(d||1),ny=(e.y-p.y)/(d||1);
      this.hit(e,2,nx,ny);
      for (let i=0;i<5;i++) move(this.room,e,nx*3,ny*3);
      e.state="rest"; e.timer=.72;
    }
    this.throws=this.throws.filter(o => {
      if (distance(o,p)>45) return true;
      this.effect("paper",o.x,o.y,"#ffc280"); return false;
    });
    this.notice("","bash");
  }
  hurt() {
    const p=this.player;
    if (this.result || p.invul>0) return;
    p.hp--; p.invul=1.65; this.effect("pop",p.x,p.y,"#ff9c9c");
    this.notice("",p.hp ? "hit" : "lose");
    if (p.hp<=0) this.result="down";
  }
  spawn(kind) {
    const n=this.next, data=enemyData[kind];
    let index=kind==="bear"?1:(n*3+this.roomIndex)%DOORS.length;
    if (distance(DOORS[index],this.player)<66) index=(index+2)%DOORS.length;
    const pos=DOORS[index];
    this.enemies.push({...pos,kind,r:data.r,hp:data.hp,maxHp:data.hp,look:n+2*this.roomIndex,state:"arriving",timer:.8,
      dx:0,dy:1,targetX:pos.x,targetY:pos.y,flash:0,age:0,speed:data.speed+this.night*2,hit:false});
    if (kind==="bear") this.notice("Polar bear in frozen foods!","siren");
  }
  updateFlow() {
    const grid=grids[this.roomIndex], raw=cellIndex(this.player.x,this.player.y);
    if (raw===this.flowCell) return;
    this.flowCell=raw;
    const start=nearestCell(grid,this.player.x,this.player.y);
    const flow=new Int16Array(grid.length).fill(-1), queue=[start]; flow[start]=0;
    for (let head=0;head<queue.length;head++) {
      const at=queue[head];
      for (const delta of neighbors) {
        const next=at+delta;
        if (grid[next] && flow[next]<0) { flow[next]=flow[at]+1; queue.push(next); }
      }
    }
    this.flow=flow;
  }
  approach(e,dt) {
    const p=this.player, grid=grids[this.roomIndex];
    let tx=p.x,ty=p.y;
    if (wallTime(this.room,e.x,e.y,tx-e.x,ty-e.y,e.r+1)!==Infinity) {
      const current=nearestCell(grid,e.x,e.y);
      let best=current;
      for (const delta of neighbors) {
        const i=current+delta;
        if (this.flow[i]>=0 && this.flow[i]<this.flow[best]) best=i;
      }
      tx=cellX(best); ty=cellY(best);
      // Moving to the corner cell's centre first keeps a large bear out of the shelf corner.
      if (wallTime(this.room,e.x,e.y,tx-e.x,ty-e.y,e.r)!==Infinity) { tx=cellX(current);ty=cellY(current); }
    }
    const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);
    if (d<.1) return;
    e.dx=dx/d; e.dy=dy/d;
    const step=Math.min(d,e.speed*dt);
    move(this.room,e,e.dx*step,e.dy*step);
  }
  moveEnemy(e,dt) {
    const p=this.player, data=enemyData[e.kind];
    e.age+=dt; e.flash=Math.max(0,e.flash-dt); e.timer-=dt;
    if (e.state==="arriving" || e.state==="rest") {
      if (e.timer<=0) e.state="move";
      return;
    }
    if (e.state==="wind") {
      if (e.timer>0) return;
      if (e.kind==="sign" || e.kind==="bear") {
        e.state=e.kind==="sign"?"swing":"charge"; e.timer=e.kind==="sign"?.24:.76; e.hit=false;
        this.notice("",e.kind==="sign"?"bash":"bear");
      } else {
        this.throws.push({kind:e.kind,sx:e.x,sy:e.y,x:e.x,y:e.y,tx:e.targetX,ty:e.targetY,age:0,
          flight:e.kind==="produce"?.92:.72});
        e.state="rest"; e.timer=1.35; this.notice("","toss");
      }
      return;
    }
    if (e.state==="charge" || e.state==="swing") {
      const bear=e.state==="charge", speed=bear?168:38;
      const ox=e.x,oy=e.y;
      move(this.room,e,e.dx*speed*dt,e.dy*speed*dt);
      const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);
      const inFront = dx*e.dx+dy*e.dy >= (bear ? -4 : d*Math.cos(SIGN_HALF_ANGLE));
      if (!e.hit && d<(bear?18:SIGN_REACH) && inFront &&
          wallTime(this.room,e.x,e.y,dx,dy)===Infinity) { this.hurt(); e.hit=true; }
      if (e.timer<=0 || (bear && Math.hypot(e.x-ox,e.y-oy)<speed*dt*.62)) {
        e.state="rest";e.timer=bear?1.2:.86;
        if (bear) this.effect("pop",e.x,e.y,"#d2f8ff");
      }
      return;
    }
    const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);
    if (d<data.reach && wallTime(this.room,e.x,e.y,dx,dy,e.kind==="bear"?5:1)===Infinity) {
      e.dx=dx/(d||1); e.dy=dy/(d||1); e.targetX=p.x; e.targetY=p.y;
      e.state="wind"; e.timer=data.wind;
    } else this.approach(e,dt);
  }
  updateBolts(dt) {
    for (const b of this.bolts) {
      const dx=b.dx*dt,dy=b.dy*dt;
      let first=null,t=wallTime(this.room,b.x,b.y,dx,dy,.5);
      for (const e of this.enemies) {
        if (e.hp<=0 || e.state==="arriving") continue;
        const at=hitTime(b.x,b.y,dx,dy,e,e.r+2,e.r+2);
        if (at<t) {t=at;first=e;}
      }
      b.x+=dx*Math.min(1,t); b.y+=dy*Math.min(1,t); b.life-=dt;
      if (t<=1) {
        if (first) this.hit(first,1,b.dx/237,b.dy/237);
        else this.effect("pop",b.x,b.y,"#dcf5c5",.12);
        b.life=0;
      }
    }
    this.bolts=this.bolts.filter(b=>b.life>0 && b.x>8 && b.x<SHOP_WIDTH-8 && b.y>32 && b.y<SHOP_HEIGHT-6);
  }
  updateThrows(dt) {
    for (const o of this.throws) {
      o.age+=dt;
      const t=Math.min(1,o.age/o.flight);
      o.x=o.sx+(o.tx-o.sx)*t; o.y=o.sy+(o.ty-o.sy)*t;
      if (t===1) {
        const fruit=o.kind==="produce";
        this.effect("splat",o.x,o.y,fruit?"#ff9d61":"#a9dfef",.53);
        if (distance(o,this.player)<(fruit?18:13)) this.hurt();
      }
    }
    this.throws=this.throws.filter(o=>o.age<o.flight);
  }
  advance() {
    if (this.phase==="fight" && !this.remaining) {
      this.cleared=this.roomIndex+1;
      this.phase=this.roomIndex===2?"pack":"exit";
      this.notice(this.phase==="pack"?"Find the tampon shelf!":"Aisle clear · Follow the arrow","cash");
    }
    if (this.phase==="fight" || distance(this.player,this.target)>17) return;
    if (this.phase==="exit") this.startRoom(this.roomIndex+1);
    else if (this.phase==="pack") { this.phase="choose"; this.notice("","ping"); }
    else if (this.phase==="register" && this.pickedFlow===this.order.id) { this.result="checkout"; this.notice("","arrive"); }
  }
  tick(dt,input={}) {
    if (this.result || this.phase==="choose") return;
    this.time+=dt; this.roomTime+=dt;
    if (this.time>=CLOSING_TIME) { this.time=CLOSING_TIME; this.result="closed"; this.notice("","lose"); return; }
    const p=this.player;
    this.shotDelay=Math.max(0,this.shotDelay-dt); this.cooldown=Math.max(0,this.cooldown-dt);
    this.muzzle=Math.max(0,this.muzzle-dt); this.bashTime=Math.max(0,this.bashTime-dt); p.invul=Math.max(0,p.invul-dt);
    const dx=input.steer ?? (Number(!!input.right)-Number(!!input.left));
    const dy=-(input.throttle ?? (Number(!!input.gas)-Number(!!input.brake)));
    const length=Math.hypot(dx,dy), step=dt*77/Math.max(1,length);
    p.moving=length>.05; p.walk+=p.moving ? dt*length : 0;
    move(this.room,p,dx*step,dy*step);
    this.aim(input.aimX,input.aimY);
    if (input.fire) this.fire();
    if (input.horn) this.bash();
    if (this.next<this.lineup.length && this.roomTime>=arrivals[this.next]) {this.spawn(this.lineup[this.next]);this.next++;}
    this.updateFlow(); this.updateBolts(dt);
    for (const e of this.enemies) if (e.hp>0) this.moveEnemy(e,dt);
    this.enemies=this.enemies.filter(e=>e.hp>0);
    this.updateThrows(dt);
    for (const f of this.effects) f.age+=dt;
    this.effects=this.effects.filter(f=>f.age<f.life);
    if (!this.result) this.advance();
  }
}
