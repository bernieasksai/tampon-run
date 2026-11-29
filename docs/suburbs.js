import { clamp } from "./geometry.js";

// Meters along the existing homeward leg. Both streets meet the same intersection.
export const BLOCK_START = 12, FORK_AT = 44, REJOIN_AT = 214, BLOCK_END = 232;
export const STREET_NAMES = { maple:"Maple Lane", cedar:"Cedar Court" };
export const BLOCK_CENTER = 160;

export function islandHalfWidth(meters) {
  const t = clamp(Math.min((meters-FORK_AT)/23,(REJOIN_AT-meters)/25),0,1);
  return 35*t*t*(3-2*t);
}

export function createDetour() {
  const layout = [
    ["maple","bin",94,false], ["maple","bin",131,true], ["maple","van",176,false],
    ["cedar","van",99,false], ["cedar","bin",148,true], ["cedar","van",183,true]
  ];
  return {
    street:null, cleared:false,
    hazards:layout.map(([street,kind,meters,inside])=>({street,kind,meters,inside,age:0,hit:false}))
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
