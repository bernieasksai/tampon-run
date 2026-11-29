import { clamp } from "./geometry.js";

// Meters on the homeward leg. Leave a full straight between the camera settling and the fork.
export const TURN_END = 54, FORK_AT = TURN_END + 54, REJOIN_AT = FORK_AT + 170, BLOCK_END = REJOIN_AT + 18;
export const STREET_NAMES = { maple:"Maple Lane", cedar:"Cedar Court" };
export const BLOCK_CENTER = 160;
export const TURN_RADIUS = 48, EXIT_STRAIGHT = 88;
const quarterTurn = Math.PI / 2;
const approach = TURN_END * 4 - TURN_RADIUS * quarterTurn - EXIT_STRAIGHT;

// World coordinates face up the side street. Main Street approaches from screen-right in this frame.
export function turnPose(meters, reducedMotion = false) {
  const traveled = clamp(meters, 0, TURN_END) * 4;
  const arc = clamp((traveled - approach) / TURN_RADIUS, 0, quarterTurn);
  const exit = Math.max(0, traveled - approach - TURN_RADIUS * quarterTurn);
  const t = clamp((exit - 6) / (EXIT_STRAIGHT - 22), 0, 1);
  const rotation = reducedMotion ? Number(t >= .5) : t*t*(3-2*t);
  return {
    x: BLOCK_CENTER + Math.max(0, approach - traveled) + TURN_RADIUS * (1 - Math.sin(arc)),
    y: EXIT_STRAIGHT - exit + TURN_RADIUS * Math.cos(arc),
    angle: arc - quarterTurn,
    camera: quarterTurn * (1 - rotation)
  };
}

export function islandHalfWidth(meters) {
  const t = clamp(Math.min((meters-FORK_AT)/23,(REJOIN_AT-meters)/25),0,1);
  return 35*t*t*(3-2*t);
}

export function createDetour() {
  const layout = [
    ["maple","bin",50,false], ["maple","bin",87,true], ["maple","van",132,false],
    ["cedar","van",55,false], ["cedar","bin",104,true], ["cedar","van",139,true]
  ];
  return {
    street:null, cleared:false, turnTime:0,
    hazards:layout.map(([street,kind,offset,inside])=>({street,kind,meters:FORK_AT+offset,inside,age:0,hit:false}))
  };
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
