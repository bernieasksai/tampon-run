export const FLOW_PACKS = [
  { id:"light", label:"Light", color:"#8be6cb", base:"#42a592", shade:"#2b6768", drops:1 },
  { id:"medium", label:"Medium", color:"#ffa4bb", base:"#df698c", shade:"#9a486e", drops:2 },
  { id:"heavy", label:"Heavy", color:"#bdaff8", base:"#9383d4", shade:"#604f91", drops:3 }
];

export const ROUTES = [
  { name: "Harbor Row", meters: 700, traffic: 92, pursuit: 109, crew: 102, accent: "#78d9d2", description: "Waterfront cruisers and the first road crew.",
    order:FLOW_PACKS[0], hello:"Amor, can you go get me some tampons? I finally got comfortable and the cat’s asleep on my feet.",
    request:"Light flow tonight, please. I’ll save your spot on the couch. The cat makes no promises." },
  { name: "Neon Market", meters: 760, traffic: 68, pursuit: 95, crew: 85, accent: "#ee9fca", description: "Market traffic and pairs of gang lookouts.",
    order:FLOW_PACKS[1], hello:"Hey, babe. I’ve got the movie queued up, but I’m out of tampons. Can you make a run to the market?",
    request:"Medium flow this time. You get the tampons, I’ll make the popcorn. Deal?" },
  { name: "Dry Docks", meters: 820, traffic: 77, pursuit: 81, crew: 81, accent: "#ffc376", description: "Shipyard convoys with police escorts.",
    order:FLOW_PACKS[2], hello:"Babe, I’m staying right here with my heating pad. Can you pick up some tampons? The dockside pharmacy’s still open.",
    request:"Heavy flow tonight, amor. And if that bear’s back, let it have the right of way." }
];

export const PARTS = [
  { id: "bumper", name: "Ram bumper", price: 1000, effect: "Harder shoves on gentler sideswipes." },
  { id: "loader", name: "Rapid loader", price: 1500, effect: "Raises fire rate from 5 to 8 shots per second." },
  { id: "armor", name: "Armor plates", price: 1800, effect: "Start every run with an extra heart." }
];

export const PROFILE_KEY = "midnight-tamponrun-garage-v2";
export const LEGACY_PROFILE_KEY = "midnight-tamponrun-garage-v1";
const whole = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

export function readProfile(storage, fallback) {
  let value;
  try { value = JSON.parse(storage.getItem(PROFILE_KEY) ?? storage.getItem(LEGACY_PROFILE_KEY)); } catch {}
  const stored = value?.version === 2 || value?.version === 1;
  if (!stored) value = fallback || {};
  const cleared = Math.min(ROUTES.length, whole(value.cleared));
  const unlocked = Math.min(cleared, ROUTES.length - 1);
  // Every garage saved by the original game belongs to its first campaign.
  const campaignId = typeof value.campaignId === "string" && value.campaignId
    ? value.campaignId : stored && value.version === 1 ? "legacy" : null;
  return {
    version: 2, campaignId, cleared,
    selected: Math.min(unlocked, whole(value.selected ?? unlocked)),
    bank: whole(value.bank),
    parts: PARTS.map(p => p.id).filter(id => Array.isArray(value.parts) && value.parts.includes(id))
  };
}

export function startCampaign(profile) {
  const campaignId = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  Object.assign(profile, {campaignId, cleared:0, selected:0, bank:0, parts:[]});
  return true;
}

export function saveProfile(storage, profile) {
  try { storage.setItem(PROFILE_KEY, JSON.stringify(profile)); return true; } catch { return false; }
}

// Re-read the wallet inside the shared lock so two open games cannot spend the same cash.
export async function updateProfile(storage, fallback, change, locks = globalThis.navigator?.locks) {
  const apply = () => {
    const profile = readProfile(storage, fallback);
    // An open tab may still be finishing a night from a replaced campaign.
    if (fallback && profile.campaignId !== fallback.campaignId) return {profile, result:false, replaced:true};
    const result = change(profile);
    return { profile, result, persisted:saveProfile(storage, profile) };
  };
  if (storage && locks) {
    try { return await locks.request(PROFILE_KEY, apply); }
    catch (error) { if (error.name !== "SecurityError" && error.name !== "NotAllowedError") throw error; }
  }
  return apply();
}

export function installPart(profile, id) {
  const part = PARTS.find(item => item.id === id);
  if (!part || profile.parts.includes(id) || profile.bank < part.price) return false;
  profile.bank -= part.price;
  profile.parts.push(id);
  return true;
}

export function completeRoute(profile, night, balance) {
  profile.bank += balance;
  profile.cleared = Math.max(profile.cleared, Math.min(ROUTES.length, night + 1));
  profile.selected = Math.min(night + 1, profile.cleared, ROUTES.length - 1);
}
