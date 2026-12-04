import { PLAYER_Y, PARK_X, DRIVEWAY_Y, ROAD, civilian, streetPan } from "./engine.js";
import { FLOW_PACKS, ROUTES } from "./campaign.js";
import { BLOCK_CENTER, CHOICE_AT, TURN_LANE, CONNECTOR_HALF_WIDTH, PICKET_GROUPS, DOCK_Y, BAY_Y, PARALLEL_X, PARALLEL_END,
  FORK_AT, FORK_END, hazardPose, islandHalfWidth, picketFlight, roadPose } from "./suburbs.js";

const TILE_W = 768, TILE_H = 186, SHIFT = (TILE_W - 320) / 2;
const boardCache = new Map();
const R = (c, color, x, y, w, h) => { c.fillStyle=color; c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); };
function poly(c, color, points) {
  c.fillStyle = color; c.beginPath(); c.moveTo(...points[0]);
  for (const p of points.slice(1)) c.lineTo(...p);
  c.closePath(); c.fill();
}
export function seeded(seed) {
  let n = seed >>> 0;
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}
export function sprite(rows, colors) {
  const s=document.createElement("canvas");s.width=Math.max(...rows.map(r=>r.length));s.height=rows.length;
  const c=s.getContext("2d");
  rows.forEach((row,y)=>[...row].forEach((k,x)=>{ if(colors[k]) R(c,colors[k],x,y,1,1); }));
  return s;
}
const coupeRows = [
".....kkkkkkkk.....","...kkggggggggkk...","..kwwchhhhhhccwk..","..kwWwhhhhhhwWwk..",
"..kdLhhhhhhhhLdk..","..kdLrhhrrhhrLdk..","..kdLrrrhhrrrLdk..",".kkdLrrrrrrrrLdkk.",
".kkdLabbbbbaaLdkk.",".kkdabCCbbbbaadkk.","..kdabCCbbbbbadk..","..kdbCCCCbbbbbdk..",
".kLrhhrrhhrrhhLrk.",".kLrhrhhrrhhrhLrk.","..kLrrhhhhhhrrLk..","..kLrrhrrrrhrrLk..",
"..kLrrhrrrrhrrLk..","..kLrrhrrrrhrrLk..","..kLrrhhhhhhrrLk..","..kLrbbbaabbbdLk..",
".kkdabbCCCCbbadkk.",".kkdabbbbbbbbadkk.",".kkdrddddddddrdkk.","..kLrrrhhhhrrrLk..",
"..kLrrrrrrrrrrLk..","..kggggggggggggk..",".kkhhhhhhhhhhhhkk.",".kkdddtggggtdddkk.",
"..kllltgbbgtlllk..","...kkddddddddkk...","....kkkkkkkkkk...."
];
const coupePalette={k:"#101725",g:"#b2b5b8",r:"#ec4459",h:"#ff7371",L:"#ff9a87",d:"#942e49",a:"#6b939f",b:"#243749",C:"#3f6277",c:"#a13646",w:"#ffdf9d",W:"#fff7ca",l:"#ff4b64",t:"#642840"};
const playerSprite=sprite(coupeRows,coupePalette);
const trafficSprites=[
  {r:"#3286a1",h:"#6db6bb",L:"#99d8d3",d:"#28516b",l:"#fc7581"},
  {r:"#be914e",h:"#dbb06a",L:"#f4cf8a",d:"#78573d",l:"#ff6b58"},
  {r:"#679476",h:"#89b69a",L:"#a9cfab",d:"#385957",l:"#ff6b6c"}
].map(p=>sprite(coupeRows,{...coupePalette,...p}));
const policeRows = [
".....kkkkkkkk.....","...kkggggggggkk...","..kwwkrrrrrrkwwk..","..kwwrrhrrhrrwwk..",
"..khrrrrrrrrrrhk..","..kgrrrrrrrrrrgk..","..kgrrhhhhhhrrgk..",".kkdbbbbbbbbbbdkk.",
".kkgbbCbbbbbCbgkk.",".kkgbCCbbbbCCbgkk.","..kgwaaaaaaaawgk..","..kgwwwwwwwwwwgk..",
".kgwwwwwwwwwwwwgk.",".kgwwrrrkkBBBwwgk.","..kwwRRRkkbbbwwk..","..kgwwwwwwwwwwgk..",
"..kgwwgggwggwwgk..","..kgwwwgwwgwwwwk..","..kgwwgggwggwwgk..","..kgbbbbCbbbbbgk..",
".kkgbbbbCbbbbbgkk.",".kkgbbCCCCbbbagkk.",".kkgrrrrrrrrrrgkk.","..khrrrrrrrrrrhk..",
"..kgrrrhhhhrrrgk..","..kgrrrrrrrrrrgk..","..kLddggwwggddLk..","...kllgrrrrgllk...",
"....kkkkkkkkkk...."
];
const policeSprite=sprite(policeRows,{...coupePalette,w:"#e1e7d9",g:"#899ba9",r:"#283243",h:"#49556a",d:"#273245",R:"#ff657a",B:"#76c3ff",L:"#b4c2c1"});
const vanRows=[
"....kkkkkkkkkkkk....","..kkLwwddddddwwLkk..","..kLwwrrrrrrrrwwLk..","..kLrrhhrrrrhhrrLk..","..kLrrrrhhhhrrrrLk..",
".kkLaaabbaabbbaaLkk.",".kkLaCCCbbbbbbbaLkk.",".kkLaCCbbbbbbbCaLkk.","..kLaaBBBBBBBbaaLk..","..kLhrrrrrrrrrrhLk..",
".kLrhrrrrrrrrrrhrLk.",".kLrhrrrddddrrrhrLk.","..kLrrrdttttdrrrLk..","..kLrrdttttttdrrLk..",
"..kLrrdtkttktdrrLk..","..kLrrdttkkttdrrLk..","..kLrrrdttttdrrrLk..","..kLrrrdtktkdrrrLk..",
"..kLrrrrddddrrrrLk..","..kLrrrrrrrrrrrrLk..",".kkLhrrrrrrrrrrhLkk.",".kkLhrrrrrrrrrrhLkk.",
".kkLddddddddddddLkk.","..kLaBBBBaaBBBBaLk..","..kLaBBBBaaBBBBaLk..","..kLddddddddddddLk..","..kLllrraaaarrllLk..",
"..kkllgggwwgggllkk..","....kkkkkkkkkkkk...."
];
const vanSprite=sprite(vanRows,{...coupePalette,r:"#9662bd",h:"#c58ed5",L:"#d299e3",d:"#593e76",t:"#f0d2c7",B:"#30354b"});
const granny=sprite([".....bbb.....","....bwwb.....","...bwwwwb....","...bwwwssb...","....stteb....","....btttb....","...pPPPb.....","..pPppPps..g.","..pPpPPps.gg.","...pPpPp.s.g.","..pPPPPpp..g.",".mpPpPPp...g.",".MmpPPpp...g.",".MMbkkb....g.","...b..b...gg.","..bb..bb....."],
{b:"#382e3d",w:"#ddd8ca",s:"#c9957d",t:"#efbf94",e:"#242d38",p:"#79518b",P:"#b589bf",g:"#d9ba80",M:"#ba7c51",m:"#e2a775",k:"#495061"});
const cat=sprite(["............k.k..","k...........kok..","ko..kkkkkk.kOoOk.","okkkoOoOOokOOooEk",".koOOoOOoOOOOoook","..koooOoooOOokkk.","...kOooooook.....","...ko..kk.ko.....","...kk..k..kk....."],
{k:"#452f39",o:"#e18c52",O:"#ffbd77",E:"#fce8ac"});
const dog=sprite(["...........bbb....","..b.......bTTtb...","..btb.....bTbtbbb.",".btbtbbbbbtTtTEttb","..btTTTTTTTttttwwb","...bTtTTtTTwbbbbb.","...btTtttTtwb.....","...btbbtttbtb.....","...btb.btb.btb....","...bbb..bb..bb...."],
{b:"#493744",T:"#e7bd87",t:"#be895e",w:"#f5d5a1",E:"#262d36"});
const lookout = sprite([
  "......kkkkk.....",".....kppPPPk....","....kPPPPPPPk...","...kppPpppPPPk..",
  "....kGgggGttk...","....ktGtGtltk...",".....ktttttk....","...kkkPPpPkkk...",
  "..kPPQpPPpQPPk..",".ktkpppkPpppktk.",".ktkqppppppqktk.","..kkqQQQQQQqkk..",
  "....kbbkkbbk....","....kbBk.kBk....","....kBBk.kBBk...","...kLLLk.kLLLk.."
], { k:"#241c32",p:"#b23d85",P:"#fa6aaf",t:"#c89673",l:"#f0be93",
     G:"#a1f4dc",g:"#304d58",q:"#57405b",Q:"#e589c7",b:"#354157",B:"#45536a",L:"#9ea3ae" });
const packRows=[
".........kkkkkkkkkkkkkkkkkkk....",".......kkwwwwwwwwwwwwwwwwggk....",".....kkwwwwwwwwwwwwwwwwwggbk....",
"....kgggggggggggggggggggbbbk....","....ktTTTTTTTTTTTTTTTTTTbBbk....","....ktTTTwwwwTTTTTTTTTTTbBbk....",
"....ktTTwTTTTwTTTTTTTTTTbBbk....","....ktTTTwTTTwTTpTTTTTTTbBbk....","....ktTTTTwwwwpppTTTTTTTbBbk....",
"....ktTTTTTTTpppTTTTTTTTbBbk....","....ktTTTTTTpTTTTTTTTTTTbBbk....","....ktTTTTTTTTTTTTTTTTTTbBbk....",
"....kwwwwwwwwwwwwwwwwwwwbBbk....","....kwkkkkkkkkkkkkkkwwwwbBbk....","....kwwwwwwwwwwwwwwwwwwwbBk.....",
"....kpppppppppppppppppppbk......","....kkkkkkkkkkkkkkkkkkkkk......."];
const packSprites = new Map(FLOW_PACKS.map(pack => {
  const art = sprite(packRows,{k:"#252a3e",w:"#f7e5cb",g:"#c5c5b4",t:pack.base,T:pack.color,p:pack.shade,b:pack.shade,B:pack.base});
  const c = art.getContext("2d");
  for (let i=0; i<pack.drops; i++) {
    R(c,"#fff5df",19+i*2,6,1,2);
    R(c,pack.shade,19+i*2,8,1,1);
  }
  return [pack.id,art];
}));
export function paintPack(canvas, pack=FLOW_PACKS[1]) {
  const art=packSprites.get(pack.id);
  canvas.width=art.width; canvas.height=art.height;
  canvas.getContext("2d").drawImage(art,0,0);
}
export function drawShelfPack(c, pack, x, y) { c.drawImage(packSprites.get(pack.id),x,y,15,9); }

const roofs = [
 ["#26323d","#354452","#50606b","#303d49"],["#3d3445","#514354","#6f5866","#3e3446"],
 ["#253a3f","#334d50","#506a66","#2a4147"],["#383941","#494951","#69666b","#373a44"]
];
function rooftop(c,r,x,y,w,h,side,theme) {
  const [wall,roof,light,seam]=roofs[theme];
  R(c,"#171e2a",x+4,y+5,w,h); R(c,wall,x,y,w,h);
  R(c,roof,x+3,y+3,w-6,h-8); R(c,light,x+1,y+1,w-3,2); R(c,light,x+1,y+3,2,h-6);
  R(c,seam,x+5,y+5,w-10,1); R(c,wall,x+w-6,y+4,1,h-10);
  for(let yy=y+12;yy<y+h-8;yy+=14) {
    R(c,seam,x+5,yy,w-10,1);
    const dx=Math.floor(r()*(w-19));
    R(c,wall,x+dx+4,yy,1,11); R(c,seam,x+dx+5,yy+2,3,1);
  }
  const vents=1+Math.floor(r()*3);
  for(let i=0;i<vents;i++) {
    const ax=x+8+Math.floor(r()*Math.max(1,w-31)),ay=y+8+Math.floor(r()*Math.max(1,h-29));
    R(c,wall,ax+2,ay+3,13,11);R(c,light,ax,ay,13,10);R(c,roof,ax+1,ay+1,11,8);
    R(c,seam,ax+3,ay+2,6,5);R(c,wall,ax+4,ay+1,3,7);R(c,light,ax+3,ay+4,6,1);
    R(c,wall,ax+9,ay+1,1,7);
  }
  const accent=["#9a5669","#568a89","#a98563","#656f90"][theme];
  const glow=["#e4878a","#84d6c5","#e8ba81","#9daecc"][theme];
  const edge=side<0?x+w-2:x-3;
  for(let yy=y+12;yy<y+h-6;yy+=12) {
    R(c,"#202831",edge,yy,5,8);R(c,accent,edge+(side>0?0:2),yy+1,3,5);
    if(r()>.35)R(c,glow,edge+1,yy+1,1,4);
  }
  if(h>42){
    const py=y+Math.floor(h*.47),kx=edge+(side<0?2:-4);
    R(c,"#111b27",kx+1,py+4,7,20);R(c,accent,kx,py,7,20);
    for(let yy=py;yy<py+19;yy+=5)R(c,light,kx,yy,7,2);
  }
}
function tree(c,x,y,shade=0) {
  const ink="#17252b", dark=shade?"#284340":"#243b3c", mid=shade?"#3a584b":"#354e49";
  R(c,"#202a30",x-7,y+2,17,8);R(c,"#4c4640",x-1,y,3,8);
  R(c,ink,x-7,y-7,14,15);R(c,ink,x-10,y-4,19,9);
  R(c,dark,x-7,y-6,14,12);R(c,dark,x-9,y-2,17,6);R(c,mid,x-6,y-6,10,6);
  R(c,mid,x-8,y-3,3,4);R(c,"#53685a",x-4,y-6,4,1);R(c,mid,x+2,y,5,2);
}
function water(c,r,x,y,w,h) {
  R(c,"#162e40",x,y,w,h);
  for(let i=0;i<w*h/18;i++) {
    const xx=x+r()*w, yy=y+r()*h;
    R(c,i%7===0?"#345362":"#213d4e",xx,yy,1+r()*6,1);
  }
  R(c,"#4d5154",x+w-6,y,6,h);
  for(let yy=y+15;yy<y+h;yy+=60) {
    R(c,"#202e39",x+w-52,yy+3,48,8);R(c,"#62534a",x+w-54,yy,50,7);
    for(let xx=x+w-52;xx<x+w-6;xx+=4)R(c,"#80705c",xx,yy,1,7);
    R(c,"#a89575",x+w-51,yy-1,2,2);
  }
}
function lamp(c,x,y,dir) {
  const grd=c.createRadialGradient(x,y,1,x,y,16);grd.addColorStop(0,"rgba(241,197,129,.21)");grd.addColorStop(1,"rgba(241,197,129,0)");
  c.fillStyle=grd;c.fillRect(x-17,y-17,34,34);
  R(c,"#222c36",x-1,y+1,3,10);R(c,"#74848a",x,y+1,1,9);R(c,"#697880",x-1,y+9,3,2);
  R(c,"#aab2a0",dir>0?x:x-4,y,5,1);R(c,"#ffe3a1",x+dir*4-1,y-1,3,2);
}
const signLetters = {
  " ":[0,0,0,0,0],
  A:[2,5,7,5,5],B:[6,5,6,5,6],C:[3,4,4,4,3],D:[6,5,5,5,6],E:[7,4,6,4,7],
  F:[7,4,6,4,4],H:[5,5,7,5,5],I:[7,2,2,2,7],K:[5,6,4,6,5],L:[4,4,4,4,7],M:[5,7,7,5,5],
  N:[5,7,7,7,5],O:[2,5,5,5,2],P:[6,5,6,4,4],R:[6,5,6,5,5],S:[3,4,2,1,6],
  T:[7,2,2,2,2],U:[5,5,5,5,7],X:[5,5,2,5,5],Y:[5,5,2,2,2]
};
function neon(c,x,y,word,color) {
  const w=word.length*4+5;
  R(c,"#1b2331",x+2,y+3,w+2,11);R(c,"#1c2732",x,y,w+2,11);
  R(c,"#59616a",x,y,w+2,1);R(c,color,x+2,y+9,w-2,1);
  for(let i=0;i<word.length;i++){
    const glyph=signLetters[word[i]];
    for(let row=0;row<5;row++)for(let col=0;col<3;col++){
      if(glyph[row] & (4>>col)) R(c,color,x+3+i*4+col,y+2+row,1,1);
    }
  }
  R(c,"#879094",x+2,y+11,2,3);R(c,"#414c58",x+w-4,y+11,2,3);
}
function tiedBoat(c,x,y,flip) {
  c.save();c.translate(x,y);c.scale(flip,1);
  R(c,"#2c4755",-19,5,35,2);R(c,"#243f50",-22,7,10,1);
  poly(c,"#172732",[[-18,-5],[7,-5],[16,-2],[20,0],[15,3],[7,5],[-18,5]]);
  poly(c,"#c5c3aa",[[-17,-4],[7,-4],[14,-2],[17,0],[12,2],[6,3],[-17,3]]);
  R(c,"#8a5555",-16,-3,25,2);R(c,"#655950",-15,-1,12,4);
  R(c,"#384750",-3,-3,10,6);R(c,"#9ba89d",-2,-3,7,5);R(c,"#48707a",1,-2,3,3);
  R(c,"#d7ccb2",-3,-4,8,1);R(c,"#34353a",-18,-1,3,3);R(c,"#d69269",-13,0,3,2);
  c.restore();
}
function addLandmarks(c,key) {
  const shop=["BAIT","DINER","MOTEL","PARK","EATS","FUEL","ARCADE","EATS","BAIT","DOCKS","DINER","CAFE","MOTEL","EATS","FUEL"][key];
  const accent=["#f1b27e","#fa8c9a","#8ed2c5","#a4c2a0"][key%4];
  const y=26+(key*11)%82;
  if(key%5!==3){
    R(c,"#18232e",288,y-4,39,20);R(c,"#65727b",289,y-5,38,2);
    R(c,"#3d5361",289,y-3,36,13);R(c,"#557a82",291,y-2,9,9);R(c,"#84b1a7",291,y-2,6,2);
    R(c,"#384b59",304,y-2,6,9);R(c,"#768c8a",311,y-2,11,9);
    neon(c,276,y+10,shop,accent);
  }
  if([0,1,2,8,9].includes(key)){
    tiedBoat(c,-19,26+(key%2)*60,key%2?1:-1);
    tiedBoat(c,-62,86+(key%2)*60,1);
    for(let i=0;i<2;i++){
      const xx=13+i*5, yy=68+key%3*20;
      R(c,"#292e35",xx+1,yy+2,6,5);R(c,"#846950",xx,yy,5,5);R(c,"#b0946e",xx,yy,5,1);
      R(c,"#4c4641",xx+2,yy+1,1,3);
    }
    const bx=-41-key*3,by=53+key%3*47;
    R(c,"#49616a",bx-1,by+3,6,1);R(c,"#cb7765",bx,by,3,3);R(c,"#d2bc9d",bx+1,by-1,1,2);
  }else if(key%3===2){neon(c,18,64,"CAFE","#9ccdc3");}
  if(key%3===2) {
    for(const x of [52,266]){
      R(c,"#212a34",x,19,2,11);R(c,"#7f8481",x,20,1,9);
      R(c,"#17202a",x-2,11,5,9);R(c,"#d6aa6c",x-2,11,5,1);
      R(c,"#8bd5b1",x-1,17,2,2);R(c,"#633d48",x-1,13,2,2);
    }
  }
}
function districtScenery(c, night, key) {
  if (night === 1) {
    for (const x of [30, 267]) {
      for (let j = 0; j < 3; j++) {
        const y = 17 + j * 54 + (key % 3) * 3;
        R(c,"#272333",x+2,y+3,22,15);
        R(c,"#5d3549",x,y,22,12);
        for (let k = 0; k < 5; k++) R(c,k%2 ? "#ffd2a0" : "#cd627f",x+k*4,y,4,10);
        R(c,"#9a5870",x-1,y+10,24,3);
        R(c,"#e6a2b4",x,y+14,2,3);
      }
    }
    for(let x=59;x<262;x+=16) {
      R(c,"#5c4a65",x,18,12,1);
      R(c,x%3 ? "#edac87" : "#e58fb8",x+5,19,2,2);
    }
  } else if (night === 2) {
    for(const x of [-27, 275, 310]) {
      for(let j=0;j<3;j++) {
        const y=12+j*60+(key%2)*5;
        const shades=[["#8c5447","#b0775e"],["#3f6570","#6b9294"],["#726743","#a29361"]][(key+j)%3];
        R(c,"#1d2932",x+3,y+4,24,39);
        R(c,shades[0],x,y,24,39);
        for(let lane=3;lane<23;lane+=4) R(c,shades[1],x+lane,y+2,1,35);
        R(c,"#beb49f",x+3,y+6,5,2);
      }
    }
    for(const x of [53,263]) for(let y=0;y<TILE_H;y+=9) {
      R(c,"#a08f57",x,y,4,4); R(c,"#333c42",x,y+4,4,5);
    }
  }
}
let cachedNight = -1;
function makeBlock(index, night, sideStreets=true) {
  if (cachedNight !== night) { boardCache.clear(); cachedNight = night; }
  const key=((index%15)+15)%15;
  const cacheKey=sideStreets ? key : key+15;
  if(boardCache.has(cacheKey))return boardCache.get(cacheKey);
  const s=document.createElement("canvas");s.width=TILE_W;s.height=TILE_H;
  const c=s.getContext("2d");c.translate(SHIFT,0);
  const rand=seeded(414 + key*1957 + night*1201);
  R(c,"#232c37",-SHIFT,0,TILE_W,TILE_H);
  for(const side of [-1,1]) {
    const seafront=side<0 && night!==1 && (night===2 ? key%3!==2 : [0,1,2,8,9].includes(key));
    if(seafront) water(c,rand,-SHIFT,0,234,TILE_H);
    else {
      const curb=side<0?28:292;
      for(let n=0;n<3;n++){
        const w=69+Math.floor(rand()*17), x=side<0?curb-w-n*89:curb+n*89;
        let y=-9;
        while(y<TILE_H){
          const h=47+Math.floor(rand()*52);
          if(n===0 && key%5===3 && y>24){
            R(c,"#293d39",x+3,y+2,w-5,h-5);R(c,"#6a6961",x+Math.floor(w*.45),y+2,5,h-5);
            tree(c,x+20,y+19,1);tree(c,x+w-19,y+38,1);
          }else rooftop(c,rand,x,y,w,h,side,(key+n+Math.floor(rand()*4))%4);
          y+=h+5+Math.floor(rand()*7);
        }
      }
    }
    const sx=side<0?28:262;
    R(c,"#424950",sx,0,30,TILE_H);
    for(let yy=2;yy<TILE_H;yy+=15)R(c,"#353d48",sx,yy,30,1);
    for(const dx of [6,20])R(c,"#3d454e",sx+dx,0,1,TILE_H);
    const ex=side<0?56:262;
    R(c,"#818887",ex,0,2,TILE_H);R(c,"#505b61",ex+(side<0?-2:2),0,2,TILE_H);
    for(let i=0;i<13;i++)R(c,"#333d47",sx+rand()*27,rand()*TILE_H,2,1);
    for(let yy=28;yy<TILE_H;yy+=61){R(c,"#374149",sx+6,yy,7,4);R(c,"#61676b",sx+6,yy,7,1);}
    if(key%4!==0)tree(c,side<0?40:280,38+(key*23)%103,key%2);
    if(key%3===0){const x=side<0?49:269;R(c,"#202b36",x,98,4,7);R(c,"#b75e59",x,96,3,6);R(c,"#ec9b78",x,96,2,1);}
  }
  R(c,["#303443","#3e3548","#303d43"][night],ROAD.left,0,ROAD.right-ROAD.left,TILE_H);
  R(c,"#262e3a",ROAD.left,0,4,TILE_H);R(c,"#3a3d47",ROAD.right-4,0,3,TILE_H);
  for(let i=0;i<600;i++) {
    R(c,i%5?"#343846":"#3d414a",60+rand()*199,rand()*TILE_H,1+Math.floor(rand()*3),1);
  }
  for (const x of [158,162]) R(c,"#b19a64",x,0,1,TILE_H);
  for(const x of [109,211]) for(let y=-8;y<TILE_H;y+=31){R(c,"#899095",x,y,2,13);R(c,"#a4aaa6",x,y,1,5);}
  for(const x of [65,254]) R(c,"#747a7a",x,0,1,TILE_H);
  if(key%3===1){
    const xx=ROAD.lanes[(key+1)%4], yy=68;
    for(let d=0;d<3;d++){R(c,"#727b80",xx-d-1,yy+d,2+d*2,1);}
    R(c,"#727b80",xx-1,yy+3,2,7);
  }
  const gx=key%2?68:247,gy=92;
  R(c,"#1e2834",gx,gy,7,4);for(let x=gx+1;x<gx+6;x+=2)R(c,"#545a60",x,gy+1,1,2);
  if(sideStreets && key%3===2){
    const y=10;R(c,"#333746",-SHIFT,y,TILE_W,23);
    for(let x=-SHIFT+2;x<TILE_W-SHIFT;x+=23){if(x<48 || x>267)R(c,"#889091",x,y+11,9,1);}
    for(const x of [57,260])for(let sy=y+1;sy<y+23;sy+=5)R(c,"#a7a9a1",x-4,sy,7,2);
  }
  lamp(c,50,67+(key*5)%55,1);lamp(c,269,135-(key*9)%82,-1);
  if (night === 0) addLandmarks(c,key);
  else districtScenery(c,night,key);
  boardCache.set(cacheKey,s);return s;
}
function cone(c,x,y) {
  R(c,"#1a202c",x-3,y+2,7,2);R(c,"#e4895a",x-2,y,5,2);R(c,"#ead2ab",x-1,y-2,3,2);R(c,"#e4895a",x,y-4,1,2);
}
let homeBlock;
function stop(c,s) {
  const homeY = DRIVEWAY_Y + (s.leg ? s.dist-s.length : s.dist)*4;
  // The road normally rotates for the homeward leg. Frame Lucy's whole block
  // in the same direction for the opening and closing driveway shots.
  if (homeY+2*TILE_H>s.viewTop && homeY-2*TILE_H<s.viewBottom) {
    if (!homeBlock) {
      homeBlock=document.createElement("canvas");homeBlock.width=TILE_W;homeBlock.height=4*TILE_H;
      const ctx=homeBlock.getContext("2d");
      for(let row=0;row<4;row++)ctx.drawImage(makeBlock(4+row,0),0,row*TILE_H);
      ctx.translate(SHIFT,2*TILE_H);homeFront(ctx,0);
    }
    c.drawImage(homeBlock,-SHIFT,Math.round(homeY)-2*TILE_H);
  }
  const y=PLAYER_Y-(s.length-s.dist)*4;
  if(y<s.viewTop-70||y>s.viewBottom+65)return;
  if(s.leg===0) pharmacyFront(c,Math.round(y));
}
function cottage(c,x,y,roof) {
  // Shingles, a brick chimney and warm front windows read at the game's native scale.
  R(c,"#202c32",x+3,y+5,69,47); R(c,"#bac3ab",x+2,y+26,63,17);
  for(let row=29;row<42;row+=4)R(c,"#829b98",x+2,y+row,63,1);
  poly(c,"#26343a",[[x-3,y+27],[x+5,y+1],[x+57,y+1],[x+68,y+27],[x+65,y+30],[x-3,y+30]]);
  poly(c,roof,[[x-2,y+26],[x+6,y+2],[x+56,y+2],[x+66,y+26]]);
  for(let row=6;row<26;row+=5)R(c,"#534758",x+6-(row>>3),y+row,50+2*(row>>3),1);
  R(c,"#c09083",x+6,y+1,51,2); R(c,"#e0ceaa",x-2,y+27,69,2);
  R(c,"#624451",x+43,y-5,7,14); R(c,"#bb836d",x+42,y-6,9,3);
  for(const wx of [8,43]){
    R(c,"#354754",x+wx,y+30,13,10); R(c,"#ffd58e",x+wx+2,y+31,9,7);
    R(c,"#a26c59",x+wx+6,y+31,1,7); R(c,"#9c7869",x+wx+2,y+34,9,1);
  }
  R(c,"#435d63",x+28,y+30,9,13); R(c,"#ffe4b2",x+34,y+37,1,1);
  R(c,"#89958a",x+25,y+43,16,3);
}
function homeFront(c,y) {
  R(c,"#354c42",264,y-86,157,171); R(c,"#405749",280,y-80,130,156);
  for(const fy of [-82,78]){
    R(c,"#a19880",275,y+fy,134,2);
    for(let fx=275;fx<410;fx+=9)R(c,"#d2c6a6",fx,y+fy-2,3,6);
  }
  R(c,"#687577",258,y-15,70,32); R(c,"#9a9d8e",262,y-15,65,2);
  R(c,"#555f62",263,y+15,64,2);
  for(const sx of [273,292,313])R(c,"#576466",sx,y-12,1,25);
  R(c,"#25343c",325,y-17,46,35); R(c,"#97aaa0",324,y-18,43,31);
  R(c,"#d8ceb1",324,y-15,6,27);
  for(let slat=-13;slat<12;slat+=5)R(c,"#758781",324,y+slat,6,1);
  cottage(c,313,y-60,"#865a66");
  R(c,"#635b53",295,y-31,40,6); R(c,"#b3ab92",295,y-30,40,2);
  lamp(c,320,y-18,-1);
  R(c,"#c1b39c",271,y+20,2,8); R(c,"#24333c",267,y+17,10,5);
  R(c,"#7bb4ae",267,y+16,9,4); R(c,"#ed816f",274,y+14,2,4);
  tree(c,296,y+52,1); tree(c,389,y-40); tree(c,383,y+49,1);
}

function laneArrow(c,x,y,turn,color) {
  c.save();c.translate(x,y);
  if (turn<0) c.scale(-1,1);
  const points = turn ? [[-3,10],[-3,-6],[5,-6],[5,-11],[15,-3],[5,5],[5,0],[2,0],[2,10]]
    : [[-2,10],[-2,-3],[-7,-3],[0,-12],[7,-3],[2,-3],[2,10]];
  poly(c,color,points);c.restore();
}

// Fixed world landmarks let both routes pass the same intersections and pharmacy.
const districtLeft=-560, districtRight=PARALLEL_X+580, districtTop=BAY_Y-144, districtBottom=320;
let harborBlock;
function makeHarborBlock() {
  if (harborBlock) return harborBlock;
  const img=document.createElement("canvas");
  img.width=districtRight-districtLeft;img.height=districtBottom-districtTop;
  const c=img.getContext("2d");
  c.translate(-districtLeft,-districtTop);
  R(c,"#344b43",districtLeft,districtTop,img.width,img.height);
  const roofs=["#795e69","#566b7a","#846c58"], rand=seeded(310);
  for(let y=districtTop-65;y<districtBottom;y+=113){
    for(let x=districtLeft-30;x<districtRight;x+=109){
      R(c,"#40564a",x+3,y+2,104,97);
      cottage(c,x+5,y+6,roofs[Math.floor(rand()*3)]);
      tree(c,x+86,y+66,Math.floor(rand()*2));R(c,"#8e9984",x+2,y+96,101,2);
    }
  }
  // Bake the same return-leg tiles at their normal world positions, including
  // the block beyond Bay Street, so the camera can leave the district seamlessly.
  const offset=88+ROUTES[0].meters*4, base=Math.floor(offset/TILE_H), first=offset%TILE_H-TILE_H;
  for(let i=Math.floor((PLAYER_Y-districtBottom-first)/TILE_H); first+i*TILE_H<PLAYER_Y-districtTop; i++){
    const tileY=PLAYER_Y-first-(i+1)*TILE_H, index=base+1-i;
    if(tileY<districtTop+40){
      c.save();c.translate(320,PLAYER_Y);c.scale(-1,-1);
      c.drawImage(makeBlock(index,0),-SHIFT,first+i*TILE_H);c.restore();
    }else{
      c.drawImage(makeBlock(index,0,false),-SHIFT,tileY);
    }
  }
  const neighborhood=makeSuburbBlock();
  c.save();c.beginPath();c.rect(PARALLEL_X-207,BAY_Y,480,DOCK_Y-BAY_Y);c.clip();
  c.drawImage(neighborhood,PARALLEL_X-BLOCK_CENTER-SHIFT,BAY_Y);c.restore();

  for(const y of [DOCK_Y,BAY_Y]) {
    const left=ROAD.right-10,right=PARALLEL_X+102,half=CONNECTOR_HALF_WIDTH;
    R(c,"#92998c",left,y-half-5,right-left+3,half*2+10);
    R(c,"#373d49",left,y-half,right-left,half*2);
    // Open the curb into the parallel street at its two ends.
    const opening=y===DOCK_Y ? y-half-6 : y+half-2;
    R(c,"#373d49",PARALLEL_X-100,opening,200,9);
    for(let x=left+15;x<PARALLEL_X-65;x+=27)R(c,"#bfa776",x,y,14,2);
    for(let x=left+20;x<right;x+=22){
      R(c,"#535964",x,y+half-9,3,1);R(c,"#48515a",x-7,y-half+14,2,1);
    }
    for(const dy of [-half-4,half+5]) lamp(c,left+29,y+dy,-1);
  }
  pharmacyFront(c,12);
  for(const approach of [CHOICE_AT-34,CHOICE_AT-12]){
    const y=-approach*4;
    laneArrow(c,185,y,0,"#9bc5b4");laneArrow(c,236,y,1,"#e7ba73");
    for(let dy=-18;dy<18;dy+=8)R(c,"#dabc82",TURN_LANE,y+dy,2,4);
  }
  // Painted lane legends remain readable behind the arrows and leave the asphalt clear.
  for(const [x,word,color] of [[171,"MAIN ST","#a7c9b9"],[224,"DETOUR","#e6bf7e"]]){
    const y=-(CHOICE_AT-22)*4;
    for(let i=0;i<word.length;i++){
      const glyph=signLetters[word[i]];
      for(let row=0;row<5;row++)for(let col=0;col<3;col++){
        if(glyph[row] & (4>>col)) R(c,color,x+i*4+col,y+row*2,1,2);
      }
    }
  }
  // Cones occupy the shoulders. The picketers themselves stand in the through lanes.
  for(const x of [ROAD.left-4,ROAD.right+4]) {
    for(let dy=0;dy<96;dy+=30)cone(c,x,DOCK_Y-91-dy);
  }
  neon(c,ROAD.left-32,DOCK_Y-83,"PICKET","#efab99");
  neon(c,ROAD.right+37,DOCK_Y+77,"DOCK ST","#efc68a");
  neon(c,PARALLEL_X-139,BAY_Y+92,"BAY ST","#efc68a");
  neon(c,ROAD.left-35,BAY_Y+40,"MAIN ST","#9be0c5");
  laneArrow(c,PARALLEL_X+33,BAY_Y+105,-1,"#e8c783");
  c.save();c.translate(ROAD.right+36,BAY_Y-27);c.rotate(-Math.PI/2);
  laneArrow(c,0,0,1,"#9bc5b4");c.restore();
  harborBlock=img;
  return img;
}

const coats=["#db7d79","#78adbe","#d2a05f","#ab8cbf","#80ac8f","#cb88a3"];
const faces=["#e7bd9b","#ab785e","#ce9879","#936952"];
const signColors=[
  ["#eed4ac","#f2b68e","#e7aaa9"], ["#b2dcd0","#a0cadb","#e1dbaf"], ["#e9b0bd","#d2b9e2","#f0d8a8"]
];
const sidewalkPickets=PICKET_GROUPS.flatMap((group,index)=>{
  const people=[];
  const first=group.at-(index===0 ? 40 : 7);
  for(let row=0,m=first;m<group.end+7;row++,m+=4.5){
    for(const side of [-1,1]){
      // Keep the Dock Street turn lane open where it crosses the east sidewalk.
      if(side>0 && Math.abs(-4*m-DOCK_Y)<CONNECTOR_HALF_WIDTH+12)continue;
      const curb=side<0?ROAD.left:ROAD.right;
      const x=curb+side*(10+(row*5+index)%6), style=row*3+index+(side+1);
      people.push({x,meters:m+side*.65,group:index,style});
      if((row+index)%3!==1)people.push({x:x+side*12,meters:m+1.9,group:index,style:style+5});
    }
  }
  return people.sort((a,b)=>b.meters-a.meters);
});
const standingPickets=[];
function picketer(c,person,time,reducedMotion) {
  // Coat, skin, sign and hat combinations repeat every twelve styles.
  const n=person.style%12, t=picketFlight(person,time);
  const y=Math.round(-person.meters*4);
  if(!t){
    const bob=reducedMotion ? 0 : Math.floor((time*3+n)%2);
    const key=(person.group*12+n)*2+bob;
    if(!standingPickets[key]){
      const tile=document.createElement("canvas");tile.width=34;tile.height=36;
      const pen=tile.getContext("2d");pen.translate(17,28);
      paintPicketer(pen,n,person.group,bob,0,0,1,false);
      standingPickets[key]=tile;
    }
    c.drawImage(standingPickets[key],person.x-17,y-28);
    return;
  }
  c.save();c.translate(person.x,y);
  paintPicketer(c,n,person.group,0,t,person.direction,person.force,reducedMotion);
  c.restore();
}
function paintPicketer(c,n,group,bob,t,dir,force,reducedMotion) {
  const x=dir*(54*t-15*t*t)*force,y=-18*t*force;
  const hop=4*t*(1-t)*force;
  const ink="#30303b",face=faces[n%faces.length];
  R(c,"#242d37",x-5,y+3,10,3);
  c.save();c.translate(Math.round(x),Math.round(y-(reducedMotion?8:33)*hop));
  if(t) c.rotate(dir*(reducedMotion ? .48*t : t*(Math.PI*2+.48)));
  R(c,ink,-4,-1,3,6);R(c,ink,1,-1,3,6);
  R(c,"#8c908e",-5,4,3,2);R(c,"#8c908e",1,4,4,2);
  R(c,ink,-5,-7+bob,10,8);R(c,coats[n%coats.length],-4,-6+bob,8,7);
  R(c,face,-3,-12+bob,6,6);R(c,n%3?"#57434b":"#bf9973",-3,-13+bob,6,2);
  if(n%4===1){R(c,"#48586b",-4,-14+bob,7,3);R(c,"#85a0a9",-4,-12+bob,9,1);}
  if(n%4===2)R(c,"#59434a",-4,-11+bob,2,4);
  R(c,face,-6,-5+bob,2,3);R(c,face,4,-6+bob,2,3);c.restore();

  const side=n%2?1:-1;
  c.save();c.translate(Math.round(side*5+dir*75*t*force),Math.round(y-5+bob-(reducedMotion?12:45)*hop));
  c.rotate(t ? dir*t*(reducedMotion?1.4:5.1) : side*.07);
  R(c,"#bc9e79",0,-13,2,15);R(c,"#413842",-7,-18,15,9);
  R(c,signColors[group][n%3],-6,-17,13,7);
  if(n%4===0){
    R(c,"#a35364",-3,-15,2,2);R(c,"#a35364",1,-15,2,2);
    R(c,"#a35364",-2,-13,4,1);R(c,"#a35364",-1,-12,2,1);
  }else{
    R(c,"#665465",-4,-15,9,1);R(c,"#665465",-3,-13,7,1);
  }
  c.restore();
}

let suburbBlock;
function makeSuburbBlock() {
  if (suburbBlock) return suburbBlock;
  const img=document.createElement("canvas");
  img.width=TILE_W; img.height=DOCK_Y-BAY_Y;
  const c=img.getContext("2d"), height=img.height;
  const northMeters=PARALLEL_END+(roadPose(PARALLEL_END,"detour").y-BAY_Y)/4;
  const yAt=m=>(northMeters-m)*4;
  c.translate(SHIFT,0);
  R(c,"#334a43",-SHIFT,0,TILE_W,height);
  const rand=seeded(7307), tiles=["#725767","#586779","#796353"];
  for(let y=-25,i=0;y<height;y+=103,i++){
    for(const side of [-1,1]){
      const x=side<0?-36:287, xx=side<0?13:263;
      R(c,"#40574a",side<0?-129:271,y,155,92);
      R(c,"#7e847c",xx,y+49,44,21);
      for(let k=0;k<3;k++)R(c,"#626d6a",xx+k*17,y+50,1,18);
      cottage(c,x,y,tiles[(i+(side>0?1:0))%3]);
      cottage(c,x+side*94,y+13,tiles[(i+2)%3]);
      tree(c,side<0?24:284,y+79,i%2);
      R(c,"#a8a38a",side<0?-87:280,y+92,126,2);
      for(let f=0;f<126;f+=11)R(c,"#cfbea3",(side<0?-87:280)+f,y+89,2,6);
    }
  }
  R(c,"#373d49",ROAD.left,0,ROAD.right-ROAD.left,height);
  for(let n=0;n<1350;n++)R(c,n%5?"#3c424d":"#484c54",58+rand()*204,rand()*height,1+rand()*2,1);
  for(const x of [ROAD.left,ROAD.right]){
    R(c,"#858b88",x-1,0,3,height);
    R(c,"#687473",x===ROAD.left?x-7:x+2,0,5,height);
    for(let y=0;y<height;y+=19)R(c,"#4d5c61",x===ROAD.left?x-7:x+2,y,5,1);
  }
  for(let y=0;y<height;y++){
    const m=northMeters-y/4, half=Math.round(islandHalfWidth(m));
    if(half>0){
      R(c,"#99a294",BLOCK_CENTER-half,y,half*2,1);
      if(half>3){
        R(c,"#41574b",BLOCK_CENTER-half+2,y,half*2-4,1);
      }
    }else if(y%21<12){
      R(c,"#c2a974",159,y,2,1);
    }
    if(y%26<10){
      const centerLeft=(ROAD.left+BLOCK_CENTER-half)/2;
      R(c,"#9d9e90",centerLeft,y,2,1);
      R(c,"#9d9e90",320-centerLeft,y,2,1);
    }
  }
  for(const [i,offset] of [50,79,108,137].entries()){
    const y=yAt(FORK_AT+offset);
    if(i===1 || i===3){
      c.save();c.translate(135,y-13);c.scale(.76,.76);cottage(c,0,0,tiles[i%3]);c.restore();
    }else{
      tree(c,146,y);tree(c,168,y+20,1);R(c,"#a6a18b",135,y-14,49,2);
    }
    lamp(c,127,y+28,1);
  }
  tree(c,155,yAt(FORK_AT+20));tree(c,171,yAt(FORK_AT+27),1);
  for(const [x,dir] of [[108,-1],[212,1]]){
    const y=yAt(FORK_AT-4);
    c.save();c.translate(x,y);c.scale(dir,1);
    poly(c,"#f1ce87",[[-7,6],[1,-2],[-3,-5],[9,-8],[7,4],[4,1],[-3,9]]);c.restore();
  }
  neon(c,72,yAt(FORK_AT+7),"MAPLE","#a6dcb7");neon(c,214,yAt(FORK_AT+7),"CEDAR","#f1c097");
  neon(c,135,yAt(FORK_END-10),"BAY ST","#e8ce99");
  suburbBlock=img;
  return img;
}
const suburbanVan=sprite(vanRows,{...coupePalette,r:"#728a92",h:"#9cb4b5",L:"#c0cfbe",d:"#435c6e",t:"#79919b",B:"#354d60"});
function drawHarbor(c,s,pose,reducedMotion) {
  c.save();c.translate(BLOCK_CENTER,PLAYER_Y);c.rotate(-pose.camera);c.translate(-pose.x,-pose.y);
  c.drawImage(makeHarborBlock(),districtLeft,districtTop);
  const viewRadius=Math.hypot(c.canvas.width,c.canvas.height);
  const cs=Math.cos(pose.camera),sn=Math.sin(pose.camera);
  const halfWidth=c.canvas.width/2+4;
  for(const group of [sidewalkPickets,s.detour.crowd]){
    for(const person of group){
      const dx=person.x-pose.x,dy=-person.meters*4-pose.y;
      const screenY=PLAYER_Y+dy*cs-dx*sn;
      const margin=person.hitAt==null ? 32 : 138;
      if(Math.abs(dx*cs+dy*sn)>halfWidth+margin || screenY<s.viewTop-margin || screenY>s.viewBottom+margin)continue;
      picketer(c,person,s.time,reducedMotion);
    }
  }
  c.translate(PARALLEL_X-BLOCK_CENTER,0);
  for(const h of s.detour.hazards){
    const y=roadPose(h.meters,"detour").y;
    if(Math.abs(y-pose.y)>viewRadius)continue;
    const {x,direction,travel}=hazardPose(h);
    if(h.kind==="van"){
      const angle=-direction*Math.PI/2;
      drawCar(c,suburbanVan,x,y,angle,"traffic",s.time,0,h.age>1.7 && h.age<3.65);
      if(h.age>0 && h.age<3.8){
        c.save();c.translate(Math.round(x),Math.round(y));c.rotate(angle);
        for(const dx of [-6,4])R(c,"#fff6d4",dx,10,3,3);
        c.restore();
      }
    }else{
      c.save();c.translate(Math.round(x),Math.round(y));
      const wobble=h.hit ? .65 : h.age>0 && travel<89 ? Math.sin(h.age*15)*.12 : 0;
      c.rotate(wobble*direction);R(c,"#202e36",-4,3,10,5);R(c,"#708e79",-5,-4,10,10);
      R(c,"#466858",-3,-3,6,8);R(c,"#8fab88",-6,-6-(h.age>0 && h.age<.6?2:0),12,3);
      R(c,"#bec9a9",-2,-1,4,2);R(c,"#1d2931",-5,5,3,3);R(c,"#1d2931",2,5,3,3);c.restore();
    }
  }
  c.restore();
}
function pharmacyFront(c,y) {
  // The curb bay and the door share the same world anchor as the end of the parking path.
  R(c,"#303b42",PARK_X-12,y-28,25,55);
  for(const dy of [-27,26]) {
    R(c,"#e7d7a1",PARK_X-11,y+dy,23,2);
    R(c,"#e7d7a1",PARK_X-12,y+(dy<0?-27:20),2,8);
  }
  R(c,"#e4cd88",261,y-28,3,57);
  R(c,"#697778",264,y-46,12,92);
  for(let row=-43;row<=43;row+=12) R(c,"#475b62",264,y+row,11,1);
  R(c,"#1c2831",277,y-50,85,99); R(c,"#547575",278,y-50,81,94);
  R(c,"#94a69a",279,y-49,78,3); R(c,"#364e58",283,y-43,70,77);
  for (const ry of [-34,25]) R(c,"#425c63",297,y+ry,50,1);
  for (const rx of [310,335]) {
    R(c,"#263c48",rx+2,y+10,13,10); R(c,"#70858a",rx,y+8,13,10);
    for(let vy=0;vy<6;vy+=2) R(c,"#3f5662",rx+2,y+10+vy,8,1);
  }
  for(const wy of [-36,17]) {
    R(c,"#203744",278,y+wy,15,20); R(c,"#94c7bd",279,y+wy+1,12,16);
    R(c,"#4e8f8e",282,y+wy+3,8,13); R(c,"#d5e9cf",279,y+wy+2,2,8);
  }
  R(c,"#20303b",272,y-12,21,22); R(c,"#f5d79e",274,y-10,15,18);
  R(c,"#4f7d80",276,y-8,11,14); R(c,"#d1ebe0",280,y-8,1,14);
  R(c,"#fce9c3",283,y-1,1,3);
  for(let i=0;i<5;i++) R(c,i%2?"#c5daca":"#509d94",272+i*4,y-15,4,4);
  R(c,"#d9ceaa",269,y+10,24,3);
  neon(c,288,y-23,"PHARMACY","#99f3d8");
  R(c,"#1d343a",268,y-31,15,15); R(c,"#96f5d7",274,y-29,3,11); R(c,"#96f5d7",270,y-25,11,3);
  neon(c,266,y+22,"P","#ffe49f");
}
function crosswalk(c,y){
  for(let x=ROAD.left+5;x<ROAD.right-3;x+=12){R(c,"#b3b0a0",x,y-4,7,6);R(c,"#898e87",x,y+2,7,2);}
  R(c,"#808787",ROAD.left+5,y+12,93,1);R(c,"#808787",165,y-12,91,1);
}
function lights(c,kind) {
  const color=kind==="gang"?"211,149,248":kind==="cop"?"175,209,234":"255,223,147";
  for(const x of [-5,5]){
    poly(c,"rgba("+color+",.065)",[[x-1,-12],[x+2,-12],[x+10,-42],[x-8,-42]]);
    poly(c,"rgba("+color+",.11)",[[x-1,-13],[x+2,-13],[x+6,-28],[x-5,-28]]);
  }
}
function drawCar(c,art,x,y,angle,kind,t,spin=0,brake=false){
  c.save();c.translate(Math.round(x),Math.round(y));c.rotate(angle);
  const w=art.width,h=art.height,ox=-Math.floor(w/2),oy=-Math.floor(h/2);
  R(c,"#192330",ox+3,oy+3,w-3,h-3);lights(c,kind);c.drawImage(art,ox,oy);
  if(kind==="cop" && !spin){
    const flash=Math.floor(t*7)%2===0;
    R(c,flash?"#ff496a":"#8f4056",-5,-2,4,2);
    R(c,flash?"#3575b6":"#9ce1ff",1,-2,4,2);
    R(c,flash?"#ff9aa6":"#bddfff",flash?-4:2,-3,2,2);
    const g=c.createRadialGradient(flash?-4:3,-2,0,flash?-4:3,-2,15);
    g.addColorStop(0,flash?"#ff56766b":"#69baff80");g.addColorStop(1,"transparent");
    c.fillStyle=g;c.fillRect(-19,-18,38,31);
  }
  if(brake){R(c,"#ff9899",-6,12,3,2);R(c,"#ff9899",3,12,3,2);}
  c.restore();
}
function drawPerson(c,a){
  const art={cat,dog,grandma:granny}[a.kind],stride=Math.floor(a.age*(a.kind==="grandma"?5:9))%2;
  c.save();c.translate(Math.round(a.x),Math.round(a.y));c.scale(a.dir,1);
  R(c,"#202a33",-5,3,12,3);
  if(a.kind!=="grandma" && stride){R(c,"#cc9b70",-5,3,3,2);R(c,"#cc9b70",3,4,2,2);}
  c.drawImage(art,-Math.floor(art.width/2),-Math.floor(art.height/2)-stride);
  if(a.flee>0){R(c,"#ffda96",1,-13,2,4);R(c,"#ffda96",1,-8,2,1);}
  c.restore();
}
function drawActor(c, a, s) {
  if (civilian(a)) { drawPerson(c,a); return; }
  if (a.kind === "gangster") {
    const stride = Math.floor(a.age * 7) % 2;
    c.save(); c.translate(Math.round(a.x),Math.round(a.y));
    if (a.tumble) c.rotate(a.tumble * 12 * a.dir);
    R(c,"#222634",-6,4,13,4);
    c.drawImage(lookout,-8,-9-stride);
    if (!a.hit) {
      poly(c,"#38233b",[[0,-24],[6,-18],[0,-12],[-6,-18]]);
      R(c,"#f18ec9",-4,-22,8,8);R(c,"#41233b",-3,-21,6,6);
      R(c,"#c8ffdc",-2,-20,4,1);R(c,"#c8ffdc",-2,-19,1,1);R(c,"#c8ffdc",-1,-18,3,1);
      R(c,"#c8ffdc",1,-17,1,1);R(c,"#c8ffdc",-2,-16,4,1);R(c,"#c8ffdc",0,-21,1,1);
    }
    c.restore(); return;
  }
  const angle = a.spin ? a.spin * (a.dx < 0 ? -7 : 7) : a.oncoming ? Math.PI : 0;
  const art = a.kind === "cop" ? policeSprite : a.kind === "gang" ? vanSprite : trafficSprites[a.paint || 0];
  drawCar(c,art,a.x,a.y,angle,a.kind,s.time,a.spin);
  if (a.flash > 0) {
    R(c,"#ffe5ad",a.x-7,a.y-6,2,9);R(c,"#fff3ce",a.x-5,a.y-10,6,2);
  }
}
function rain(c,w,h,t) {
  c.save();c.strokeStyle="rgba(170,203,218,.14)";c.lineWidth=1;c.beginPath();
  for(let n=0;n<27;n++){
    const x=(n*83.7 + t*17)%(w+10)-5,y=(n*73.1+t*125)%(h+10)-5;
    c.moveTo(Math.round(x),Math.round(y));c.lineTo(Math.round(x)-1,Math.round(y)+3);
  }
  c.stroke();c.restore();
}
function puff(c,color,x,y,r) {
  const n=Math.max(1,Math.round(r)),half=Math.ceil(n*.53);
  R(c,color,x-n,y-half,2*n,2*half);R(c,color,x-half,y-n,2*half,2*n);
  R(c,color,x-n+2,y-n+2,Math.max(1,2*n-4),Math.max(1,2*n-4));
}
function explosion(c,e) {
  const age=e.age;
  const spread=Math.min(1,age/.26);
  const glow=Math.max(0,1-age/.5);
  c.save();c.translate(Math.round(e.x),Math.round(e.y));
  for(let i=0;i<7;i++){
    const a=e.seed+i*6.283/7;
    const dx=Math.cos(a)*(4+spread*13),dy=Math.sin(a)*(4+spread*10)-age*11;
    const r=(3+Math.sin(a*2)*1.5+spread*5)*(1-age/.98);
    puff(c,age>.48?"#38404b":"#543d4c",dx,dy,Math.max(1,r+2));
    if(age<.48)puff(c,age<.23?"#ff8849":"#ca5549",dx,dy,Math.max(1,r));
    if(age<.28)puff(c,"#ffd074",dx*.83,dy*.83,Math.max(1,r*.68));
  }
  if(glow>0) {
    puff(c,"#ffb056",0,-2,11*glow);
    puff(c,"#fff0b8",-1,-3,7*glow);
  }
  if(age<.28){
    c.globalAlpha=1-age/.28;c.strokeStyle="#ffd38c";c.lineWidth=1;c.beginPath();
    c.ellipse(0,1,6+age*94,4+age*65,0,0,Math.PI*2);c.stroke();
  }
  c.restore();
}
function roofGun(c,s) {
  const x=Math.round(s.x),y=PLAYER_Y,ax=s.aimX,ay=s.aimY;
  function line(along,side,span,color) {
    const u=x-ay*side,v=y+ax*side;
    c.strokeStyle=color;c.lineWidth=span;c.beginPath();
    c.moveTo(Math.round(u+ax*2),Math.round(v+ay*2));
    c.lineTo(Math.round(u+ax*along),Math.round(v+ay*along));c.stroke();
  }
  R(c,"#142431",x-3,y-3,7,6);R(c,"#83a9ac",x-2,y-2,5,4);
  if(s.rapid){line(9,-2,2,"#b1d9db");line(9,2,2,"#b1d9db");}
  else {line(9,0,3,"#253b4a");line(9,-.6,1,"#dcdfce");}
  if(s.bumper)R(c,"#8ed7da",x-6,y-14,12,2);
  if(s.muzzle>0) {
    const mx=x+ax*12,my=y+ay*12;
    puff(c,"#ff9c56",mx,my,3);puff(c,"#fff2ba",mx+ax*2,my+ay*2,2);
  }
  const rx=Math.round(x+ax*27),ry=Math.round(y+ay*27);
  R(c,"#f9d98f",rx-4,ry,2,1);R(c,"#f9d98f",rx+3,ry,2,1);
  R(c,"#f9d98f",rx,ry-4,1,2);R(c,"#f9d98f",rx,ry+3,1,2);
}
export function renderStreet(canvas,s,input,reducedMotion) {
  if(!canvas.width || !canvas.height)return;
  const c=canvas.getContext("2d");c.imageSmoothingEnabled=false;
  const w=canvas.width,h=canvas.height;
  c.setTransform(1,0,0,1,0,0);R(c,"#202b36",0,0,w,h);
  c.save();
  const dx=!reducedMotion && s.shake>0 ? Math.round(Math.sin(s.time*91)*s.shake*9) : 0;
  const curbPan=streetPan(s,w);
  c.translate(Math.round(w/2-160+dx-curbPan),-s.viewTop);
  const offset=88+(s.leg ? s.length-s.dist : s.dist)*4;
  const base=Math.floor(offset/TILE_H), firstY=Math.floor(offset%TILE_H)-TILE_H;
  const top=s.leg ? PLAYER_Y*2-s.viewBottom : s.viewTop;
  const bottom=s.leg ? PLAYER_Y*2-s.viewTop : s.viewBottom;
  c.save();
  if(s.leg){c.translate(320,PLAYER_Y*2);c.scale(-1,-1);}
  for(let i=Math.floor((top-firstY)/TILE_H);firstY+i*TILE_H<bottom;i++) {
    c.drawImage(makeBlock(base+1-i,s.night),-SHIFT,firstY+i*TILE_H);
  }
  c.restore();
  const corner=s.detour?.corner;
  if(s.detour){
    const pose=roadPose(s.dist,s.detour.route,reducedMotion);
    if(pose.y+s.viewBottom-PLAYER_Y+4>=districtTop) drawHarbor(c,s,pose,reducedMotion);
    // Gameplay uses car-relative coordinates. Carry its sprites and effects through the same camera turn.
    if(pose.heading!==pose.camera){
      c.translate(BLOCK_CENTER,PLAYER_Y);c.rotate(pose.heading-pose.camera);c.translate(-BLOCK_CENTER,-PLAYER_Y);
    }
  }
  for(const mark of s.stripes)crosswalk(c,Math.round(mark.y));
  stop(c,s);
  for(const a of s.actors)drawActor(c,a,s);
  if(!(s.invul>0 && s.hull<s.maxHull && Math.floor(s.invul*8)%2===0)){
    const path=s.driveway || s.parking;
    const angle=path?.angle ?? s.lean*.17;
    const carY=s.driveway?.y ?? PLAYER_Y;
    drawCar(c,playerSprite,s.x,carY,angle,"player",s.time,0,Boolean(path) || input.brake);
    c.save();c.translate(s.x,carY);c.rotate(angle);
    if (s.hull<s.maxHull) { R(c,"#704457",-6,-11,2,5); R(c,"#b9a79a",-5,-8,3,1); }
    if (s.hull<=2) { R(c,"#584655",2,6,5,2); R(c,"#c6a59b",4,5,2,1); }
    if (path || corner) {
      R(c,"#516875",-3,-3,6,6);R(c,"#ccd3c7",-1,-8,2,7);
      if (s.bumper) R(c,"#8ed7da",-6,-14,12,2);
      if ((corner || path.progress<1) && Math.floor(s.time*3.5)%2===0) {
        const lampX=corner?.turn<0 ? -7 : 5;
        R(c,"#ffcf74",lampX,-12,3,2);
        if(corner)R(c,"#ffcf74",lampX,12,3,2);
      }
      if (s.mode==="departing" && path.progress<1) {
        R(c,"#fff3ce",-5,12,2,2); R(c,"#fff3ce",3,12,2,2);
      }
    }
    c.restore();
    if (!path && !corner) roofGun(c,s);
  }
  for(const shot of s.shots) {
    c.strokeStyle="#ffa95c";c.lineWidth=2;c.beginPath();
    c.moveTo(Math.round(shot.x-shot.dx*.027),Math.round(shot.y-shot.dy*.027));
    c.lineTo(Math.round(shot.x),Math.round(shot.y));c.stroke();
    R(c,"#fff9c5",shot.x-1,shot.y-1,3,3);
  }
  for(const e of s.explosions)explosion(c,e);
  if(s.ring>0){
    const p=1-s.ring/.46,rad=Math.max(2,77*p);
    c.save();c.globalAlpha=.93*(1-p*.85);c.lineWidth=2;
    c.strokeStyle="#ffdb96";c.beginPath();c.ellipse(s.ringX,s.ringY,rad,rad*.91,0,0,Math.PI*2);c.stroke();
    if(rad>8){c.strokeStyle="#ff897d";c.lineWidth=1;c.beginPath();c.ellipse(s.ringX,s.ringY,rad-5,rad*.91-4,0,0,Math.PI*2);c.stroke();}
    c.restore();
  }
  for(const part of s.sparks)R(c,part.color,part.x,part.y,part.life>.15?2:1,1);
  c.font="bold 8px monospace";c.textAlign="center";
  for(const p of s.popups) {
    const x=Math.round(Math.max(174-w/2,Math.min(146+w/2,p.x))),y=Math.round(p.y);
    c.strokeStyle="#1c2130";c.lineWidth=2;c.strokeText(p.text,x,y);c.fillStyle=p.color;c.fillText(p.text,x,y);
  }
  c.restore();if(!reducedMotion)rain(c,w,h,s.time);
}
