import { seeded } from "./street.js";
import { BLOCK_CENTER, PARALLEL_X, MAIN_REJOIN, REJOIN_AT, PICKET_GROUPS, islandHalfWidth, roadPose } from "./suburbs.js";
const shapes = {
  basket:["....#..#....","...#....#...","..#......#..","############",".##########.",".#.#.##.#.#.","..#.####.#..","..########.."],
  wheel:["...######...","..##....##..",".##......##.","##........##","##.######.##","#####..#####","##..####..##",".##..##..##.",".##..##..##.","..##.##.##..","...######..."],
  reticle:[".....##.....",".....##.....","...######...","..##....##..","..#......#..","###..##..###","###..##..###","..#......#..","..##....##..","...######...",".....##.....",".....##....."],
  wrench:["........###.",".......##...",".......##..#",".......#####","......#####.",".....###....","....###.....","...###......","..###.......",".###........","###.........",".#.........."],
  flag:[".......##.............","......##.##.##........",".....##.#..#..#.##....",".....##..##.##.#..#...","....##.##..#..#.##.##.","...##.#..##.##.#..#..#","...##..##..#..#.##.##.","..##.##..##.##.#..#...","..##...##..#..#.##....",".##.......#.##........",".##...................","##...................."],
  sound:["......#.....",".....##..#..","....###...#.",".######.#..#",".######..#.#",".######..#.#",".######.#..#","....###...#.",".....##..#..","......#....."],
  mute:["......#.....",".....##.....","....###.....",".######.#..#",".######..##.",".######..##.",".######.#..#","....###.....",".....##.....","......#....."],
  music:["........####","....########","....######.#","....##....##","....##....##","....##....##","....##..####","..####.#####",".#####..###.",".####.......","..##........"],
  musicOff:["....#####...","....#####...","....##......","....##..#..#","....##...##.","....##...##.","..####..#..#",".#####......",".####.......","..##........"],
  expand:["#####..#####","##........##","#..........#","#..........#","............","............","............","............","#..........#","#..........#","##........##","#####..#####"],
  shrink:["...#....#...","...#....#...","...#....#...","####....####","............","............","............","............","####....####","...#....#...","...#....#...","...#....#..."],
  play:["##......","####....","######..","########","########","######..","####....","##......"],
  pause:["####..####","####..####","####..####","####..####","####..####","####..####","####..####","####..####"],
  pin:["...####...","..######..",".###..###.",".##....##.",".###..###.","..######..","..######..","...####...","....##....","....##...."],
  radio:["...........##..",".........##....",".......##......",".....##........","..############.",".##############",".##...........#",".##############",".##..##.#..####",".##..##.##.####",".##############","..############."],
  map:["###.....####..","#####..#######","##.######...##","##..##.##...##","##..##.##...##","##..##.##...##","##..##.##...##","##..##.##...##","######.##...##","..########.###",".....######...",".......###...."],
  compass:["....##....","....##....","...####...","...####...","..######..","..######..",".###..###.",".##....##.","##......##"],
  gamepad:["...##########...","..############..",".###..#########.",".##....###..###.","###....#########","##......####..##","####..####....##","####..##########","#####......#####","####........####",".##..........##."],
  heart:[".###..###.","##########","##########","##########",".########.","..######..","...####...","....##...."],
  heartOff:[".###..###.","#...##...#","#........#","#........#",".#......#.","..#....#..","...#..#...","....##...."],
  star:[".....#.....","....###....","....###....",".#########.","###########","..#######..","...#####...","..#######..","..##...##..",".#.......#."],
  starOff:[".....#.....","....#.#....","....#.#....",".###...###.","#.........#","..#.....#..","...#...#...","..#..#..#..","..#.#.#.#..",".##.....##."],
  cross:["...####...","...####...","...####...","##########","##########","##########","##########","...####...","...####...","...####..."],
  home:[".....##.....","....####....","...######...","..########..",".##########.","############","..########..","..##..####..","..##..####..","..##..####.."],
  left:[".....##....","....##.....","...##......","..#########",".##########","..#########","...##......","....##.....",".....##...."],
  right:["....##.....",".....##....","......##...","#########..","##########.","#########..","......##...",".....##....","....##....."],
  bolt:[".....#####","....#####.","...#####..","..#####...",".#######..","#######...","...###....","..###.....",".##.......","#........."],
  retry:["...######...","..##....##..",".##......##.","##........##","##..........","##...#......",".##.##......","..####......","..####......","............"],
  check:[".........##.","........###.",".......###..",".#....###...","###..###....",".######.....","..####......","...##......."]
};
const iconUrls={};
export function setIcon(el,name) {
  if(!shapes[name])return;
  if(!iconUrls[name]){
    const rows=shapes[name],w=Math.max(...rows.map(r=>r.length)),h=rows.length,sz=64;
    const c=document.createElement("canvas");c.width=c.height=sz;
    const ctx=c.getContext("2d");ctx.fillStyle="#fff";
    const factor=Math.max(1,Math.floor(sz/Math.max(w,h))),ox=Math.floor((sz-w*factor)/2),oy=Math.floor((sz-h*factor)/2);
    rows.forEach((row,y)=>[...row].forEach((p,x)=>{if(p==="#")ctx.fillRect(ox+x*factor,oy+y*factor,factor,factor);}));
    iconUrls[name]='url('+c.toDataURL()+')';
  }
  el.dataset.i=name;el.style.setProperty("--icon",iconUrls[name]);el.setAttribute("aria-hidden","true");
}
export function icon(name,cls="") {
  const node=document.createElement("i");if(cls)node.className=cls;setIcon(node,name);return node;
}

function chartBackground(w,h,night) {
  const img=document.createElement("canvas");img.width=w;img.height=h;
  const c=img.getContext("2d"),r=seeded(9292 + night * 17);
  const x=n=>Math.round(n*w),y=n=>Math.round(n*h);
  const xs=[-.09,.06,.17,.32,.47,.60,.73,.86,1.03].map(x);
  const ys=[-.14,.13,.31,.49,.67,.84,1.08].map(y);
  c.fillStyle="#36454d";c.fillRect(0,0,w,h);
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
    const left=xs[i]+2,top=ys[j]+2,bw=xs[i+1]-left-2,bh=ys[j+1]-top-2;
    c.fillStyle=(i+j)%6===0?"#283e3e":"#202d36";c.fillRect(left,top,bw,bh);
    const col=["#34434c","#2e4047","#30404a","#394951","#35464a"];
    for(let ry=top+2;ry<top+bh-2;ry+=7){
      let rx=left+2;
      while(rx<left+bw-3){const rw=Math.min(3+Math.floor(r()*9),left+bw-2-rx);
        c.fillStyle=col[Math.floor(r()*col.length)];c.fillRect(rx,ry,rw,Math.min(bh+top-ry-1,3+Math.floor(r()*3)));rx+=rw+2;
      }
    }
  }
  for(const t of xs){c.fillStyle="#426068";c.fillRect(t,0,1,h);}
  for(const t of ys){c.fillStyle="#405760";c.fillRect(0,t,w,1);}
  const shore=[[x(.98),y(.42)],[w,y(.42)],[w,h],[x(.50),h],[x(.50),y(.94)],[x(.61),y(.94)],[x(.61),y(.81)],[x(.74),y(.81)],[x(.74),y(.70)],[x(.87),y(.70)],[x(.87),y(.56)],[x(.98),y(.56)]];
  c.beginPath();shore.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.fillStyle="#122d3a";c.fill();
  c.save();c.clip();for(let i=0;i<w*h/21;i++){c.fillStyle=i%7?"#173645":"#214453";c.fillRect(r()*w,r()*h,2+r()*4,1);}
  for(let i=0;i<4;i++){c.fillStyle="#42474a";c.fillRect(x(.66+i*.078),y(.78-i*.065),2,y(.13));}
  c.restore();
  const paths = [
    [[2,5],[2,4],[3,4],[3,2],[5,2],[5,1],[7,1]],
    [[2,5],[2,3],[4,3],[4,4],[5,4],[5,2],[7,2],[7,1]],
    [[2,5],[4,5],[4,3],[6,3],[6,2],[5,2],[5,1],[7,1]]
  ];
  const pts=paths[night].map(([i,j])=>[xs[i],ys[j]]);
  c.lineWidth=3;c.lineJoin="miter";c.strokeStyle="#592e40";c.beginPath();pts.forEach(([px,py],i)=>i?c.lineTo(px+.5,py+.5):c.moveTo(px+.5,py+.5));c.stroke();
  c.lineWidth=1.5;c.strokeStyle="#ff727b";c.stroke();
  for(let i=1;i<pts.length-1;i++){const [px,py]=pts[i];c.fillStyle="#f5a4a0";c.fillRect(px-1,py-1,3,3);}
  const [hx,hy]=pts[0],[px,py]=pts.at(-1);
  c.fillStyle="#192730";c.fillRect(hx-5,hy-5,11,11);c.fillStyle="#ff626e";c.fillRect(hx-4,hy-4,9,9);
  c.fillStyle="#25303b";c.fillRect(hx-1,hy,3,3);
  c.fillStyle="#172c32";c.fillRect(px-6,py-6,13,13);c.fillStyle="#72ded1";c.fillRect(px-2,py-5,5,11);c.fillRect(px-5,py-2,11,5);
  const len=pts.slice(1).map(([xp,yp],i)=>Math.abs(xp-pts[i][0])+Math.abs(yp-pts[i][1]));
  return {img,pts,len,night,total:len.reduce((a,b)=>a+b,0)};
}
let base;
export function drawDetourMap(canvas,detour,distance,reducedMotion,homeMeters) {
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const current=roadPose(distance,detour.route,reducedMotion);
  const cs=Math.cos(current.camera),sn=Math.sin(current.camera);
  function project(x,y) {
    // Give the neighborhood room on the chart while keeping both Main Street junctions aligned.
    const north=-y/4;
    const u=-.53+1.10*(x-BLOCK_CENTER)/(PARALLEL_X-BLOCK_CENTER);
    const v=.81-1.10*Math.min(north,MAIN_REJOIN)/MAIN_REJOIN
      -.56*Math.max(0,north-MAIN_REJOIN)/(homeMeters-MAIN_REJOIN);
    return [w*(.5+.44*(cs*u+sn*v)),h*(.5+.44*(-sn*u+cs*v))];
  }
  function trace(points,color,width) {
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  c.fillStyle="#283c3b";c.fillRect(0,0,w,h);
  const start=project(BLOCK_CENTER,0),end=project(BLOCK_CENTER,-homeMeters*4);
  trace([start,end],detour.route==="detour"?"#859793":"#a9debf",3);
  for(const [side,name] of [[-1,"maple"],[1,"cedar"]]){
    const points=[];
    for(let m=0;m<REJOIN_AT;m+=4){
      const p=roadPose(m,"detour");
      points.push(project(p.x+side*1.8*islandHalfWidth(m),p.y));
    }
    points.push(project(BLOCK_CENTER,-MAIN_REJOIN*4));
    const dim=detour.route==="main" || (detour.street && detour.street!==name);
    trace(points,dim?"#617770":side<0?"#b3d6ae":"#efc18f",detour.street===name?3:2);
  }
  for(const group of PICKET_GROUPS){
    const [px,py]=project(BLOCK_CENTER,-(group.at+group.end)*2);
    c.fillStyle="#ec9687";c.fillRect(px-4,py-1,2,3);c.fillRect(px,py-2,2,3);
  }
  const [hx,hy]=end;
  c.fillStyle="#ed9092";c.fillRect(hx-3,hy-1,7,5);
  trace([[hx-5,hy],[hx,hy-4],[hx+5,hy]],"#ed9092",2);
  c.fillStyle="#83dbca";c.fillRect(start[0]-2,start[1]-5,4,10);c.fillRect(start[0]-5,start[1]-2,10,4);
  const side=detour.street==="maple"?-1:detour.street==="cedar"?1:0;
  const [x,y]=project(current.x+side*1.8*islandHalfWidth(distance),current.y);
  c.fillStyle="#242a36";c.fillRect(x-4,y-4,8,8);c.fillStyle="#fff0b7";c.fillRect(x-2,y-2,4,4);
  return -current.camera;
}
export function drawMap(canvas,progress,active,night=0) {
  const w=canvas.width,h=canvas.height;if(!w || !h)return;
  if(!base || base.img.width!==w || base.img.height!==h || base.night!==night)base=chartBackground(w,h,night);
  const c=canvas.getContext("2d");c.imageSmoothingEnabled=false;c.drawImage(base.img,0,0);
  if(!active)return;
  let pos=base.total*Math.min(1,Math.max(0,progress)),seg=0;
  while(seg<base.len.length-1 && pos>base.len[seg])pos-=base.len[seg++];
  const [a,b]=base.pts.slice(seg,seg+2),f=pos/base.len[seg];
  const x=Math.round(a[0]+(b[0]-a[0])*f), y=Math.round(a[1]+(b[1]-a[1])*f);
  c.fillStyle="#172630";c.fillRect(x-3,y-3,7,7);c.fillStyle="#fff0b7";c.fillRect(x-2,y-2,5,5);c.fillStyle="#ff646f";c.fillRect(x,y,1,1);
}
