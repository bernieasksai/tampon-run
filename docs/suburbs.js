import { clamp } from "./geometry.js";

// Road distances are in meters. The street renderer uses four world pixels per meter.
export const BLOCK_CENTER = 160, TURN_LANE = 211, CHOICE_AT = 64, CONNECTOR_HALF_WIDTH = 68;
export const STREET_NAMES = {maple:"Maple Lane", cedar:"Cedar Court"};
const quarter = Math.PI / 2;
const radius = 28, crossStreet = 54, neighborhood = 223;
const bend = radius * quarter;
const smooth = t => t*t*(3-2*t);

// North is up. Dock Street goes east, the residential streets run north parallel
// to Main, and Bay Street runs west to the intersection above the picket line.
const legs = [];
let end = {x:BLOCK_CENTER, y:0, heading:0, meters:0};
function addLeg(id, length, turn = 0) {
  const leg = {...end, id, length, turn, end:end.meters + length};
  legs.push(leg);
  end = {...pointOnLeg(leg,1), meters:leg.end};
  return leg;
}
function pointOnLeg(leg,t) {
  const a = leg.heading, b = a + leg.turn * quarter * t;
  if (!leg.turn) {
    return {x:leg.x+Math.sin(a)*leg.length*t*4, y:leg.y-Math.cos(a)*leg.length*t*4, heading:a};
  }
  const r = leg.turn*radius*4;
  return {x:leg.x+r*(Math.cos(a)-Math.cos(b)), y:leg.y+r*(Math.sin(a)-Math.sin(b)), heading:b};
}
addLeg("approach",CHOICE_AT);
addLeg("turnOff",bend,1);
addLeg("dock",crossStreet);
addLeg("turnNorth",bend,-1);
const parallel = addLeg("neighborhood",neighborhood);
addLeg("turnBack",bend,-1);
addLeg("bay",crossStreet);
addLeg("merge",bend,1);

export const FORK_AT = parallel.meters+48, FORK_END = parallel.end-9;
export const REJOIN_AT = end.meters, MAIN_REJOIN = -end.y/4;
export const DETOUR_EXTRA = REJOIN_AT-MAIN_REJOIN;
export const PARALLEL_X = parallel.x, PARALLEL_END = parallel.end;
export const DOCK_Y = -(CHOICE_AT+radius)*4, BAY_Y = -(MAIN_REJOIN-radius)*4;
export const CROWD_START = CHOICE_AT+33, CROWD_END = CROWD_START+36;

export function detourLeg(meters) {
  return legs.find(leg => meters < leg.end);
}
export function roadPose(meters, route, reducedMotion = false) {
  const leg = route === "detour" && detourLeg(meters);
  if (!leg) {
    const north = route === "detour" ? meters-DETOUR_EXTRA : meters;
    return {x:BLOCK_CENTER,y:-north*4,heading:0,camera:0};
  }
  const t = clamp((meters-leg.meters)/leg.length,0,1);
  const follow = reducedMotion ? Number(t>=.62) : smooth(clamp((t-.24)/.76,0,1));
  return {...pointOnLeg(leg,t),camera:leg.heading + leg.turn*quarter*follow};
}

export function islandHalfWidth(meters) {
  const t = clamp(Math.min((meters-FORK_AT)/23,(FORK_END-meters)/25),0,1);
  return 35*smooth(t);
}

export function createDetour() {
  const layout = [
    ["maple","bin",50,false], ["maple","bin",87,true], ["maple","van",132,false],
    ["cedar","van",55,false], ["cedar","bin",104,true], ["cedar","van",139,true]
  ];
  // Each sign belongs to a person. Stagger the picket so there are openings to steer through.
  const rows = [[81,110,141,182,237], [94,128,177,207,247], [76,115,145,185,228], [89,133,179,215,245]];
  const crowd = rows.flatMap((xs,row)=>xs.map((x,col)=>({
    x, meters:CROWD_START+row*12+(col*2+row)%5-2, style:row*5+col, hitAt:null, direction:0
  })));
  return {
    route:null, street:null, cleared:false, corner:null, entryX:0,
    crowd, contacts:0, backupCalled:0, backupSent:0, nextBackup:Infinity,
    hazards:layout.map(([street,kind,offset,inside])=>({street,kind,meters:FORK_AT+offset,inside,age:0,hit:false}))
  };
}

const guidance = {
  approach:["↑ MAIN  /  → DETOUR","Stay straight through the picket line or take the marked right lane. Bumper hits bring extra cruisers."],
  main:["MAIN STREET","Pick a gap in the crowd. Bumper hits call police backup."],
  turnOff:["RIGHT TURN","Turning right off Main onto Dock Street."],
  dock:["DOCK STREET","Follow Dock Street to the left turn into the neighborhood."],
  turnNorth:["LEFT TURN","Turning left onto the streets that run parallel to Main."],
  neighborhood:["MAPLE / CEDAR","Steer left for Maple Lane or right for Cedar Court."],
  maple:["MAPLE LANE","Follow Maple Lane past the bins to the left turn for Bay Street."],
  cedar:["CEDAR COURT","Follow Cedar Court past the driveways to the left turn for Bay Street."],
  turnBack:["LEFT TURN","Turning left onto Bay Street, back toward Main."],
  bay:["BAY STREET","Follow Bay Street to the right turn onto Main."],
  merge:["RIGHT TURN","Turning right onto Main above the protest. Lucy’s house is straight ahead."],
  home:["HOME","Follow Main Street back to Lucy’s driveway."]
};
export function routeGuidance(d,meters) {
  if (!d.route) return guidance.approach;
  if (d.cleared) return guidance.home;
  if (d.route === "main") return guidance.main;
  const id = detourLeg(meters)?.id;
  return guidance[id === "neighborhood" && d.street ? d.street : id] || guidance.home;
}

export function picketFlight(person,time) {
  return person.hitAt == null ? 0 : clamp((time-person.hitAt)/.92,0,1);
}

export function hazardPose(h) {
  const side = h.street === "maple" ? -1 : 1;
  const direction = h.inside ? side : -side;
  const edge = BLOCK_CENTER + side*(h.inside ? islandHalfWidth(h.meters) : 102);
  const van = h.kind === "van";
  // A van shows its reverse lamps, backs out, waits, then drives into its driveway.
  const moving = Math.max(0,h.age - (van ? .75 : .5));
  const travel = van ? clamp(Math.min(moving/1.05,(4.15-moving)/1.1),0,1)*50 : Math.min(90,moving*47);
  return {x:edge + direction*(travel-(van ? 17 : 5)), direction, travel};
}
