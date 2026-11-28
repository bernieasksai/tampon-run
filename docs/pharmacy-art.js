import { DEPARTMENTS, SHOP_WIDTH as W, SHOP_HEIGHT as H, SIGN_REACH, SIGN_HALF_ANGLE, pharmacyCamera } from "./pharmacy.js";
import { sprite, seeded } from "./street.js";

const ink="#202a35", cream="#f8edce", mint="#8ff9dd", coral="#ff8c82";
function box(c,color,x,y,w,h) {c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
function ring(c,color,x,y,rx,ry=rx) {
  c.strokeStyle=color;c.lineWidth=1.5;c.beginPath();c.ellipse(Math.round(x),Math.round(y),rx,ry,0,0,Math.PI*2);c.stroke();
}
function line(c,color,x,y,x2,y2,width=1) {
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(Math.round(x),Math.round(y));c.lineTo(Math.round(x2),Math.round(y2));c.stroke();
}
const glyphs={A:"25755",B:"65656",C:"34443",D:"65556",E:"74647",F:"74644",G:"34553",H:"55755",I:"72227",J:"11152",K:"55655",L:"44447",M:"57755",N:"57775",O:"25552",P:"65644",Q:"25573",R:"65655",S:"34216",T:"72222",U:"55557",V:"55552",W:"55775",X:"55255",Y:"55222",Z:"71247","0":"75557","1":"26227","2":"71247","3":"71317","4":"55711","5":"74617","6":"74757","7":"71122","8":"75757","9":"75717","!":"22202","+":"02720","-":"00700","?":"71202","$":"36736"};
function lettering(c,text,cx,y,color,size=1) {
  let x=Math.round(cx-(text.length*4-1)*size/2);
  for (const ch of text) {
    const code=glyphs[ch];
    if (code) for(let row=0;row<5;row++) for(let col=0;col<3;col++)
      if (Number(code[row])&(4>>col)) box(c,color,x+col*size,y+row*size,size,size);
    x+=4*size;
  }
}
function plaque(c,text,x,y,fg,bg=ink) {
  const w=text.length*4+7;
  box(c,"#14202b",x-w/2-1,y-2,w+2,10);box(c,bg,x-w/2,y-1,w,8);
  lettering(c,text,x,y,fg);
}
const human=[
  "......kkkkk......",".....kHHhhHk.....","....kHHhjjHHk....","....kHHhjjHHk....",
  "....kHhkkksHk....",".....kseesSk.....",".....ksSSSSk.....","......ksskk......",
  "....kkJNNJkk.....","...kJJJNnJJJk....","...kJjJNNjJjk....","...kSksBbjkSk....",
  "....kklBBllk.....",".....kBBBBBk.....",".....kbbkbbk.....",".....kbbkbbk.....",
  ".....klbkblk.....",".....kkk.kkk....."
];
const backs=[
  "......kkkkk......",".....kHHhhHk.....","....kHHhjjHHk....","....kHhhjjHHk....",
  "....kHhhjjhHk....",".....khhhhhk.....",".....khhhshk.....","......ksskk......",
  "....kkJJJJkk.....","...kJJjNNjJJk....","...kJjjNNjjjk....","...kSkjNNjkSk....",
  "....kkJJJJJk.....",".....kBBBBBk.....",".....kbbkbbk.....",".....kbbkbbk.....",
  ".....klbkblk.....",".....kkk.kkk....."
];
const wardrobes=[
  {H:"#71452e",h:"#53364a",j:"#af7052",J:"#f48255",N:"#ffe19a",n:"#ba5c41",B:"#294452",b:"#354f65",l:"#537484"},
  {H:"#ff83b8",h:"#8f54b3",j:"#6ce7d2",J:"#c4a16c",N:"#82566b",n:"#ede2a2",B:"#594263",b:"#534566",l:"#79708f"},
  {H:"#8ae1f2",h:"#4d7dd0",j:"#ff91c5",J:"#718cc5",N:"#ffe38c",n:"#705f9b",B:"#394352",b:"#45486b",l:"#78799a"},
  {H:"#bded77",h:"#37a6a0",j:"#b48ceb",J:"#a971bb",N:"#69e1c3",n:"#92526f",B:"#483e58",b:"#554a66",l:"#797185"},
  {H:"#ffbe5e",h:"#e36080",j:"#83eabd",J:"#669d87",N:"#ffa9ac",n:"#326e72",B:"#40526a",b:"#445975",l:"#7c8ca1"}
];
const people=wardrobes.map((p,i)=>{
  const skin=[["#d39971","#ffd1a1"],["#b57e5d","#eab68b"],["#a76952","#d49875"],["#d59171","#ffc99b"],["#91624e","#c7906b"]][i];
  const palette={...p,k:ink,s:skin[0],S:skin[1],e:"#42353c"};
  return [sprite(human,palette),sprite(backs,palette)];
});
const polar=sprite([
  "......................kk...kk....",".....................kwwkkkwwk...",".....kkkkkkkkkk.....kcwwwwwwwwk..",
  "...kkhhcwwwwwwwkkkkkcwwwuwwewwk..","..kchcwwwwwwwwwwwwwwwLwwwwwuwwkk.",".kkhhcwwwwLLwwwwwwwwwwLwwccwwwwnk",
  "kwkcwwwwwLLLLwwwwwwwwwwwccccwwknk",".kkcwwwwwwLLwwwwwwwwwwwwchhhkkk..","..kcwwwwwwwwwwwwwwwwwwwchhhk.....",
  "..kccwwwwwwwwwwwwwwwwcchhhk......","..khhcwwwwccwwwwwwwwchhhhck......","...khhcwwchhhccccccchhhwwck......",
  "...khhccckkkhhhhkkkchhcwwk.......","...khccck..kkhhk...khcccwk.......","..kcwwwk...kccck...kcwwwck.......",
  "..kknnkk..kknnkk...kknnnkk......."
],{k:"#354655",h:"#869faa",c:"#b9d1d3",w:"#f3f0da",L:"#fffbe5",u:"#c9ccc1",e:"#21343f",n:"#354450"});
const pinkPack=sprite([".kkkkkkkkkkk.","kppppppppppPk","kPPPPPPPPPPPk","kpwwwPPPPPPPk","kpwPwwwwwwppk","kppPPPPPPpppk","kppHHwwHHpppk","kpppppppppppk",".kkkkkkkkkkk."],{k:"#75465d",p:"#e97e9f",P:"#ffacc7",w:"#fff6dd",H:"#c45e8c"});
const terrains=new Map();

function rack(c,s,index,type) {
  const x=s.x-s.hw,y=s.y-s.hh,w=s.hw*2,h=s.hh*2;
  box(c,"#475559",x+3,y+5,w,h);box(c,"#303d44",x,y,w,h);
  box(c,type===0?"#896e50":"#819194",x+1,y+1,w-2,h-5);
  box(c,"#d8cfb0",x+2,y+1,w-4,2);
  if(type===0) {
    const fruit=[["#37533d","#739b57","#bbce72"],["#824a39","#ce7146","#ffc271"],["#874851","#da6c61","#ffa889"],["#51435a","#94779c","#d6a2b4"]];
    for(let i=0;i<4;i++) {
      const left=x+3+i*Math.floor((w-5)/4),bw=Math.floor((w-5)/4)-2, pal=fruit[(index+i)%4];
      box(c,"#574a40",left,y+5,bw,h-11);
      for(let row=0;row<3;row++) for(let col=0;col<3;col++) {
        const fx=left+1+col*5+(row%2),fy=y+7+row*5;
        box(c,pal[0],fx,fy+1,5,4);box(c,pal[1],fx+1,fy,4,4);box(c,pal[2],fx+1,fy+1,2,1);
      }
      box(c,"#c79b6e",left,y+h-7,bw,2);
    }
  } else if(type===1) {
    for(let dy=4;dy<h-9;dy+=23) {
      box(c,"#2a505e",x+3,y+dy,w-6,21);box(c,"#6095a0",x+5,y+dy+2,w-10,17);
      for(let k=0;k<4;k++) {
        const fx=x+6+k*5,fy=y+dy+7+(k%2)*3;
        box(c,["#c2b1a6","#a0c9b6","#9eacbf","#b8c6bd"][k],fx,fy,4,7);
      }
      line(c,"#afdae0",x+6,y+dy+10,x+12,y+dy+3);
      line(c,"#8bbac5",x+w-12,y+dy+16,x+w-7,y+dy+10);
      box(c,"#dbe2d5",x+w-7,y+dy+8,2,7);
    }
  } else {
    const colors=["#e9afac","#b7d0b0","#a6becf","#dfa7cb","#e5cd95"];
    for(let row=0;row<2;row++) for(let offset=4;offset<w-9;offset+=9) {
      const fx=x+offset,fy=y+3+row*10, tone=colors[(Math.floor(offset/9)+row+index)%colors.length];
      box(c,"#555566",fx+1,fy+1,7,8);box(c,tone,fx,fy,6,8);
      box(c,"#fff1d5",fx+1,fy+2,4,2);box(c,"#797f89",fx+2,fy+6,3,1);
    }
  }
  box(c,"#4d5153",x+1,y+h-5,w-2,4);
  for(let tx=x+6;tx<x+w-5;tx+=16){box(c,"#e7d8b0",tx,y+h-5,6,3);box(c,"#b18c6e",tx+2,y+h-4,2,1);}
}
function coolerDoors(c) {
  for(let i=0;i<3;i++){
    const x=302+i*25;
    box(c,"#253d4e",x,14,23,20);box(c,"#7395a7",x+2,16,19,16);box(c,"#9bbfcb",x+3,17,16,11);
    line(c,"#d1e6e1",x+4,23,x+10,17);box(c,"#344f62",x+17,22,2,6);
  }
}
function till(c) {
  box(c,"#444553",16,41,55,13);box(c,"#c0b8a0",15,39,55,11);box(c,"#e1dbc4",15,38,55,3);
  box(c,"#4b6164",19,42,24,6);box(c,"#2d3c45",48,32,15,12);box(c,"#8cdec2",50,34,11,6);box(c,"#d9d7bd",46,44,18,3);
}
function makeFloor(index) {
  const room=DEPARTMENTS[index],rand=seeded(714+index*31);
  const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
  const c=canvas.getContext("2d");box(c,ink,0,0,W,H);
  for(let y=32;y<H-8;y+=16) for(let x=8;x<W-8;x+=16){
    box(c,"#536168",x,y,16,16);box(c,room.tile[((x-8)/16+(y-32)/16)%2],x+1,y+1,15,15);
    if(rand()<.24)box(c,"#a3a399",x+3+rand()*9,y+3+rand()*9,2,1);
  }
  box(c,room.wall,4,4,W-8,29);box(c,"#232e3a",6,28,W-12,8);
  box(c,room.accent,6,26,W-12,2);box(c,"#546369",9,34,W-18,4);
  for(let x=15;x<W-16;x+=50){box(c,"#456169",x,6,32,4);box(c,"#e0e5cb",x+1,6,29,2);}
  for(let y=42;y<H-16;y+=21) {box(c,"#66757b",5,y,3,14);box(c,"#66757b",W-8,y,3,14);}
  box(c,"#354450",9,H-11,W-18,6);box(c,"#8b9387",9,H-11,W-18,2);
  box(c,"#294849",19,12,73,12);box(c,"#9ef0cc",24,15,7,2);box(c,"#9ef0cc",27,12,2,8);
  lettering(c,"NIGHT RX",61,15,cream);
  const heading=room.sign.length*8+22;
  box(c,ink,W/2-heading/2,8,heading,17);box(c,room.accent,W/2-heading/2,8,4,17);
  lettering(c,room.sign,W/2+2,12,cream,2);
  if(index===1)coolerDoors(c);
  else { plaque(c,index===0?"LOCAL GROWERS":"RX PICKUP",359,16,room.accent); }
  for(const near of [14,W-19]){box(c,room.wall,near,76,5,152);box(c,room.accent,near+1,82,2,140);}
  for(let x=29;x<W-20;x+=12){box(c,"#9d9e8e",x,224,6,1);box(c,"#5d6d6e",x,226,6,1);}
  box(c,"#46565c",25,252,50,16);for(let y=254;y<266;y+=3)box(c,"#738581",27,y,46,1);
  lettering(c,"ENTRY",51,257,"#d3d5bb");
  room.shelves.forEach((s,i)=>rack(c,s,i,index));
  if(index<2){box(c,ink,367,27,40,12);box(c,"#849e9e",370,29,34,7);box(c,"#b9d6c0",386,29,2,7);}
  else {till(c);box(c,"#664b61",367,40,36,12);box(c,"#e3b1bf",368,39,34,6);lettering(c,"CARE",385,39,ink);}
  return canvas;
}
function shadow(c,x,y,w) {
  box(c,"#4e5b5d",x-w/2+2,y-2,w-4,5);box(c,"#4e5b5d",x-w/2,y-1,w,3);
}
function person(c,x,y,skin,dx,dy,walk,object,pose,flash) {
  const bob=walk && (Math.floor(walk*8)%2);
  c.save();c.translate(Math.round(x),Math.round(y));shadow(c,0,0,17);
  if(dx<-.12)c.scale(-1,1);
  if(bob){box(c,ink,-4,0,3,2);box(c,"#768492",1,-1,3,2);}
  c.drawImage(people[skin][dy<-.42?1:0],-8,-16-bob);
  if(flash) {box(c,cream,-4,-11-bob,2,3);box(c,cream,2,-9-bob,3,2);}
  if(object==="sign"){
    const swing=pose==="swing",lift=pose==="wind";
    c.save();c.translate(5,-5);c.rotate(swing?1.05:lift?-.43:.12);
    box(c,"#544139",0,-14,3,19);box(c,"#b79262",0,-14,1,18);
    box(c,ink,-6,-19,16,11);box(c,"#d9b581",-5,-18,14,9);
    box(c,cream,-5,-18,13,2);lettering(c,skin%2?"NO!":"BOO",2,-16,"#7c4250");
    c.restore();
  }else if(object==="produce"){box(c,"#904a4b",5,-7,5,5);box(c,"#fd9565",6,-8,4,4);box(c,"#85b45c",7,-10,2,2);}
  else if(object==="bottle"){box(c,"#b96640",5,-8,5,7);box(c,cream,5,-8,5,2);box(c,"#8adcdb",5,-4,4,2);}
  else if(object==="player"){
    box(c,"#563e38",-9,-5,7,7);box(c,"#f2bd69",-8,-5,6,2);box(c,"#bd8053",-8,-2,5,2);
  }
  c.restore();
}
function drawEnemy(c,e) {
  if(e.state==="arriving"){
    ring(c,e.kind==="bear"?"#dffbff":coral,e.x,e.y,7+(1-e.timer)*7,4+(1-e.timer)*4);
    lettering(c,"!",e.x,e.y-12,cream);return;
  }
  if(e.kind==="bear"){
    shadow(c,e.x,e.y,30);c.save();c.translate(Math.round(e.x),Math.round(e.y));
    if(e.dx<0)c.scale(-1,1);
    const bob=e.state==="move"||e.state==="charge"?Math.floor(e.age*7)%2:0;
    c.drawImage(polar,-17,-14-bob);c.restore();
    if(e.state==="rest")lettering(c,"+",e.x,e.y-19,"#ffdc85");
  }else person(c,e.x,e.y,1+e.look%4,e.dx,e.dy,e.state==="move"?e.age:0,e.kind,e.state,e.flash>0);
  if(e.state==="wind") {box(c,ink,e.x-3,e.y-28,7,9);lettering(c,"!",e.x,e.y-26,"#ffe295");}
  if(e.hp<e.maxHp && e.hp>0){
    box(c,ink,e.x-6,e.y+5,12,2);
    box(c,e.kind==="bear"?"#b9ecf5":"#fdac98",e.x-6,e.y+5,Math.ceil(12*e.hp/e.maxHp),1);
  }
}
function telegraph(c,e) {
  if(e.state==="wind" && (e.kind==="bear" || e.kind==="sign")){
    const range=e.kind==="bear"?112:26,color=e.kind==="bear"?"#e6fbff":"#ffb088";
    c.save();c.setLineDash([4,3]);line(c,color,e.x,e.y,e.x+e.dx*range,e.y+e.dy*range,2);c.restore();
    if(e.kind==="sign") {
      const a=Math.atan2(e.dy,e.dx);
      c.strokeStyle=color;c.beginPath();c.arc(e.x,e.y,SIGN_REACH,a-SIGN_HALF_ANGLE,a+SIGN_HALF_ANGLE);c.stroke();
    }
  }
}
function thrown(c,o){
  const t=o.age/o.flight, height=5+Math.sin(t*Math.PI)*30, fruit=o.kind==="produce";
  shadow(c,o.x,o.y,6);c.save();c.translate(Math.round(o.x),Math.round(o.y-height));c.rotate(Math.floor(t*8)*Math.PI/4);
  if(fruit){box(c,"#834e40",-3,-2,7,5);box(c,"#ff9662",-3,-3,6,5);box(c,"#bbdc70",-1,-5,3,2);box(c,"#ffd3a0",-2,-2,2,1);}
  else{box(c,"#653f3a",-3,-4,6,9);box(c,"#ee9a53",-2,-3,4,7);box(c,"#e7ebe2",-3,-5,6,2);box(c,"#bbebe0",-2,-1,4,3);}
  c.restore();
}
function marker(c,shop,still){
  const {x,y}=shop.target,open=shop.phase!=="fight",tick=still?0:Math.sin(shop.time*4);
  if(!open && shop.roomIndex===2){c.drawImage(pinkPack,x-6,y-7);return;}
  if(!open){box(c,"#89525a",x-15,y-4,30,4);for(let i=-12;i<=12;i+=8)box(c,"#ffc290",x+i,y-4,3,4);return;}
  ring(c,mint,x,y,14+tick*1.5,7+tick);ring(c,"#548c89",x,y,17,9);
  if(shop.phase==="pack")c.drawImage(pinkPack,x-6,y-10+Math.round(tick));
  else {line(c,cream,x-4,y-1,x,y-5,2);line(c,cream,x,y-5,x+4,y-1,2);}
  plaque(c,shop.phase==="exit"?"NEXT AISLE":shop.phase==="pack"?"PINK BOX":"CHECKOUT",x,y-23,mint);
}
function effect(c,e) {
  const t=e.age/e.life;
  c.save();c.globalAlpha=Math.min(1,2-2*t);
  if(e.kind==="splat")ring(c,e.color,e.x,e.y,3+13*t,2+6*t);
  for(let i=0;i<(e.kind==="paper"?11:5);i++){
    const a=i*2.4,r=(e.kind==="paper"?19:10)*t;
    box(c,i%3?e.color:cream,e.x+Math.cos(a)*r,e.y+Math.sin(a)*r-6*Math.sin(t*Math.PI),2+(i%2),2);
  }
  c.restore();
}
function edgeHint(c,shop,cam,w,h){
  let target=shop.target, color=mint;
  if(shop.phase==="fight"){
    if(!shop.enemies.length || shop.enemies.some(e=>e.x>cam.x+12 && e.x<cam.x+w-12 && e.y>cam.y+18 && e.y<cam.y+h-12))return;
    target=shop.enemies.reduce((a,b)=>Math.hypot(a.x-shop.player.x,a.y-shop.player.y)<Math.hypot(b.x-shop.player.x,b.y-shop.player.y)?a:b);
    color=coral;
  }
  const dx=target.x-cam.x,dy=target.y-cam.y;
  if(dx>=13 && dx<=w-13 && dy>=26 && dy<=h-12)return;
  const x=Math.round(Math.max(13,Math.min(w-13,dx))),y=Math.round(Math.max(30,Math.min(h-13,dy)));
  const a=Math.atan2(dy-y,dx-x);c.save();c.translate(x,y);c.rotate(a);
  c.fillStyle=ink;c.fillRect(-7,-5,11,10);c.fillStyle=color;c.beginPath();c.moveTo(5,0);c.lineTo(-4,-4);c.lineTo(-4,4);c.fill();c.restore();
}
export function renderPharmacy(canvas,shop,reducedMotion) {
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,cam=pharmacyCamera(shop,w,h),p=shop.player;
  c.imageSmoothingEnabled=false;
  box(c,"#19252e",0,0,w,h);
  for(let y=12;y<h;y+=32)for(let x=12;x<w;x+=32)box(c,"#20303a",x,y,2,2);
  if(!terrains.has(shop.roomIndex))terrains.set(shop.roomIndex,makeFloor(shop.roomIndex));
  c.save();c.translate(-cam.x,-cam.y);c.drawImage(terrains.get(shop.roomIndex),0,0);
  marker(c,shop,reducedMotion);
  for(const e of shop.enemies)telegraph(c,e);
  for(const o of shop.throws){ring(c,o.kind==="produce"?"#ffe096":"#a2f0f2",o.tx,o.ty,o.kind==="produce"?16:11,8);line(c,cream,o.tx-3,o.ty,o.tx+3,o.ty);}
  const actors=[...shop.enemies,p].sort((a,b)=>a.y-b.y);
  for(const actor of actors){
    if(actor!==p){drawEnemy(c,actor);continue;}
    ring(c,mint,p.x,p.y,10,5);
    c.save();if(p.invul>0 && p.hp<5 && !reducedMotion)c.globalAlpha=.55+.45*Math.abs(Math.cos(shop.time*12));
    person(c,p.x,p.y,0,p.aimX,p.aimY,p.moving?p.walk:0,"player","",false);
    const muzzleX=p.x+p.aimX*11,muzzleY=p.y-3+p.aimY*11;
    line(c,ink,p.x,p.y-3,muzzleX,muzzleY,4);line(c,"#b5efda",p.x+p.aimX*5,p.y-3+p.aimY*5,muzzleX,muzzleY,2);
    if(shop.muzzle)box(c,"#ffe59b",muzzleX-1,muzzleY-1,3,3);
    c.restore();
    const ax=p.x+p.aimX*24,ay=p.y+p.aimY*24;
    box(c,"#b3f7da",ax-1,ay-1,2,2);
    if(shop.bashTime>0){const f=1-shop.bashTime/.33;ring(c,"#ffe6a3",p.x,p.y,9+36*f,5+27*f);}
  }
  for(const b of shop.bolts){line(c,"#6c9c6c",b.x-b.dx*.025,b.y-b.dy*.025,b.x,b.y,2);box(c,"#fff5ad",b.x-2,b.y-1,5,3);box(c,"#5b7660",b.x,b.y,1,1);}
  for(const o of shop.throws)thrown(c,o);
  for(const e of shop.effects)effect(c,e);
  c.restore();edgeHint(c,shop,cam,w,h);
}
export function drawPharmacyMap(canvas,shop){
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  box(c,"#1d2b32",0,0,w,h);const sx=(w-12)/W,sy=(h-9)/H,ox=6,oy=4;
  box(c,"#5a6c73",ox,oy,W*sx,H*sy);box(c,"#2e424a",ox+2,oy+2,W*sx-4,H*sy-4);
  for(const s of shop.room.shelves)box(c,shop.room.accent,ox+(s.x-s.hw)*sx,oy+(s.y-s.hh)*sy,s.hw*2*sx,s.hh*2*sy);
  for(const e of shop.enemies)box(c,coral,ox+e.x*sx-1,oy+e.y*sy-1,3,3);
  const gx=ox+shop.target.x*sx, gy=oy+shop.target.y*sy;
  box(c,"#ffda96",gx-3,gy-1,7,3);box(c,"#ffda96",gx-1,gy-3,3,7);
  ring(c,mint,ox+shop.player.x*sx,oy+shop.player.y*sy,4);box(c,cream,ox+shop.player.x*sx-1,oy+shop.player.y*sy-1,3,3);
}
