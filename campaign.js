export const ROUTES = [
  { name: "Harbor Row", meters: 700, traffic: 92, pursuit: 109, crew: 102, accent: "#78d9d2", description: "Waterfront cruisers and the first road crew." },
  { name: "Neon Market", meters: 760, traffic: 68, pursuit: 95, crew: 85, accent: "#ee9fca", description: "Market traffic and pairs of gang lookouts." },
  { name: "Dry Docks", meters: 820, traffic: 77, pursuit: 81, crew: 81, accent: "#ffc376", description: "Shipyard convoys with police escorts." }
];

export const PARTS = [
  { id: "bumper", name: "Ram bumper", price: 1000, effect: "Harder shoves on gentler sideswipes." },
  { id: "loader", name: "Rapid loader", price: 1500, effect: "Raises fire rate from 5 to 8 shots per second." },
  { id: "armor", name: "Armor plates", price: 1800, effect: "Start every run with an extra heart." }
];

const PROFILE_KEY = "midnight-tamponrun-garage-v1";
const whole = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

export function readProfile(storage, fallback) {
  let value;
  try { value = JSON.parse(storage.getItem(PROFILE_KEY)); } catch {}
  if (!value || value.version !== 1) value = fallback || {};
  const cleared = Math.min(ROUTES.length, whole(value.cleared));
  const unlocked = Math.min(cleared, ROUTES.length - 1);
  return {
    version: 1, cleared,
    selected: Math.min(unlocked, whole(value.selected ?? unlocked)),
    bank: whole(value.bank),
    parts: PARTS.map(p => p.id).filter(id => Array.isArray(value.parts) && value.parts.includes(id))
  };
}

export function saveProfile(storage, profile) {
  try { storage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {}
}

// Re-read the wallet inside the shared lock so two open games cannot spend the same cash.
export async function updateProfile(storage, fallback, change, locks = globalThis.navigator?.locks) {
  const apply = () => {
    const profile = readProfile(storage, fallback);
    const result = change(profile);
    saveProfile(storage, profile);
    return { profile, result };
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
