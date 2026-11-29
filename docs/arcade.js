import { Run, GANGSTER_BOUNTIES, PACK_COST, playing, autoDriving, viewport } from "./engine.js";
import { ROUTES, PARTS, FLOW_PACKS, PROFILE_KEY, LEGACY_PROFILE_KEY, readProfile, updateProfile, startCampaign, installPart, completeRoute } from "./campaign.js";
import { Controls } from "./controls.js";
import { renderStreet, paintPack } from "./street.js";
import { drawMap, drawDetourMap, icon, setIcon } from "./interface-art.js";
import { REJOIN_AT, STREET_NAMES } from "./suburbs.js";
import { Sound } from "./sound.js";
import { TRACKS, PHARMACY_TRACK } from "./score.js";
import { CLOSING_TIME, SHOP_HEARTS, BASH_DELAY } from "./pharmacy.js";
import { renderPharmacy, drawPharmacyMap } from "./pharmacy-art.js";

const $ = id => document.getElementById(id);
const street = $("street"), map = $("map"), screen = $("screen");
const cover = $("cover"), hud = $("road-hud"), overlay = $("overlay");
const primary = $("primary-action"), secondary = $("secondary-action");
const newGameButton = $("new-game"), continueButton = $("continue-game"), resetDialog = $("reset-dialog");
const pauseButton = $("pause-button"), soundButton = $("sound-button"), fullButton = $("fullscreen-button");
const musicButton = $("music-button");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
let storage;
try { storage = window.localStorage; } catch {}
function read(k, fallback) { try { return storage.getItem(k) ?? fallback; } catch { return fallback; } }
function write(k, v) { try { storage.setItem(k, String(v)); } catch {} }
let campaignStorage = storage;
let profile = readProfile(campaignStorage);
let best = Math.max(0, Number(read("midnight-tamponrun-best",0)) || 0);
const oldAudio = read("midnight-tamponrun-audio","on");
const audio = new Sound(read("midnight-tamponrun-sfx",oldAudio) !== "off", read("midnight-tamponrun-music",oldAudio) !== "off");
const game = new Run();
game.title(profile.selected, profile.parts);
const controls = new Controls(game, { drive: $("drive-stick"), aim: $("aim-stick"), horn: $("pad-horn"), surface: street }, () => audio.unlock());
let lastMode = "", toastUntil = 0, lastUi = -1, lastMap = "";
let lastObjective = "";
let previousFrame = 0, accumulator = 0;
const STEP = 1 / 120;
const money = cents => "$" + (cents / 100).toFixed(2);
const padded = n => String(n).padStart(6,"0");
const wantedPackText = pack => pack.id+"-flow tampons";
const duration = t => Math.floor(t/60) + ":" + String(Math.floor(t%60)).padStart(2,"0");
const setText = (node, value) => { const text = String(value); if (node.textContent !== text) node.textContent = text; };

document.querySelectorAll("[data-i]").forEach(el => setIcon(el,el.dataset.i));
for (const el of document.querySelectorAll("[data-bounty]")) {
  const { cents, points } = GANGSTER_BOUNTIES[el.dataset.bounty];
  el.textContent = "$" + cents / 100 + " and " + points + " pts";
}
const hornMeter = document.createElement("div");
hornMeter.className = "horn-meter";
const meterLabel=document.createElement("span"); meterLabel.textContent="Horn";
hornMeter.append(icon("bolt"),meterLabel);
const meter = document.createElement("span");
meter.className = "meter-chunks";
for (let i = 0; i < 4; i++) meter.append(document.createElement("b"));
hornMeter.append(meter); hud.append(hornMeter);
const bestTag = document.createElement("div");
bestTag.className = "best-tag"; cover.append(bestTag);

function selectPack(pack) {
  if (game.mode !== "shelf") return;
  audio.unlock();
  if (game.choosePack(pack.id)) {
    refresh(true);
  } else {
    setText($("pack-feedback"),"That’s "+pack.id+" flow. Lucy asked for "+game.route.order.id+" flow. Try another box.");
    audio.play("oops");
  }
}
for (const pack of FLOW_PACKS) {
  const button=document.createElement("button"), art=document.createElement("canvas");
  const label=document.createElement("strong"), flow=document.createElement("span");
  button.type="button"; button.style.setProperty("--pack-color",pack.color);
  button.setAttribute("aria-label",pack.label+" flow tampons");
  art.setAttribute("aria-hidden","true"); paintPack(art,pack);
  label.textContent=pack.label; flow.textContent="Flow";
  button.append(art,label,flow);
  button.addEventListener("click",()=>selectPack(pack));
  $("pack-options").append(button);
}

let pendingProfile = Promise.resolve();
function mutateProfile(change, expectedId = profile.campaignId) {
  const write = pendingProfile.then(async () => {
    if (profile.campaignId !== expectedId) return false;
    const saved = await updateProfile(campaignStorage, profile, change);
    if (saved.replaced) syncProfile(saved.profile);
    else {
      profile = saved.profile;
      if (!saved.persisted) campaignStorage = undefined;
    }
    return saved.result;
  });
  pendingProfile = write;
  return write;
}
function updateAudioButtons() {
  soundButton.setAttribute("aria-pressed",String(audio.effectsOn));
  setText(soundButton.querySelector("span"), audio.effectsOn ? "SFX on" : "SFX off");
  setIcon(soundButton.querySelector("i"),audio.effectsOn ? "sound" : "mute");
  musicButton.setAttribute("aria-pressed",String(audio.musicOn));
  setText(musicButton.querySelector("span"), audio.musicOn ? "Music on" : "Music off");
  setIcon(musicButton.querySelector("i"),audio.musicOn ? "music" : "musicOff");
}
soundButton.addEventListener("click", () => {
  audio.setEffects(!audio.effectsOn);
  write("midnight-tamponrun-sfx", audio.effectsOn ? "on" : "off"); updateAudioButtons();
});
musicButton.addEventListener("click", () => {
  audio.setMusic(!audio.musicOn);
  write("midnight-tamponrun-music", audio.musicOn ? "on" : "off"); updateAudioButtons();
});
updateAudioButtons();
function fullscreenUI() {
  const active = Boolean(document.fullscreenElement || document.body.classList.contains("immersive"));
  const desc = active ? "Exit fullscreen" : "Enter fullscreen";
  fullButton.title = desc; fullButton.setAttribute("aria-label",desc);
  setIcon(fullButton.querySelector("i"), active ? "shrink" : "expand");
}
fullButton.addEventListener("click",async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.body.classList.contains("immersive")) document.body.classList.remove("immersive");
    else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else document.body.classList.add("immersive");
  } catch { document.body.classList.toggle("immersive"); }
  fullscreenUI();
});
document.addEventListener("fullscreenchange",fullscreenUI);

async function openGarage() {
  const previous = game.mode;
  await pendingProfile;
  if (game.mode !== previous) return;
  profile = readProfile(campaignStorage,profile);
  game.reset(profile.selected,profile.parts); game.mode = "garage";
  refresh(true);
}
async function startFromMenu(mode, fresh = false, expectedId = profile.campaignId) {
  if (fresh || !expectedId) {
    const created = await mutateProfile(startCampaign, expectedId);
    if (!created || game.mode !== mode) return;
  }
  game.start(profile.selected,profile.parts);
  refresh(true);
}
let resetTargetId;
async function chooseNewGame() {
  audio.unlock();
  await pendingProfile;
  if (game.mode !== "title" || resetDialog.open) return;
  profile = readProfile(campaignStorage,profile);
  if (!profile.campaignId) return startFromMenu("title",true);
  resetTargetId = profile.campaignId;
  const night = "Night " + (profile.selected+1) + " · " + ROUTES[profile.selected].name;
  setText($("reset-detail"),"Replace your save at "+night+"? You’ll start Night 1 with $0 in the garage and no upgrades. Your best score stays.");
  resetDialog.showModal();
}
async function mainAction() {
  audio.unlock();
  const previous = game.mode;
  if (previous === "garage" || previous === "title") await pendingProfile;
  if (game.mode !== previous || resetDialog.open) return;
  switch (game.mode) {
    case "title": case "garage":
      profile = readProfile(campaignStorage,profile);
      return startFromMenu(previous);
    case "lost":
      game.start(game.night,profile.parts); break;
    case "call": case "request": game.answerLucy(); break;
    case "won": openGarage(); return;
    case "paused": game.resume(); break;
    case "entrance": case "shopRetry": game.enterPharmacy(); break;
    case "store": game.buy(); break;
    default: return;
  }
  refresh(true);
}
async function titleScreen() {
  const previous = game.mode;
  await pendingProfile;
  if (game.mode !== previous) return;
  game.title(profile.selected, profile.parts); refresh(true);
  (profile.campaignId ? continueButton : newGameButton).focus({preventScroll:true});
}
function togglePause() {
  if (playing(game.mode)) game.pause();
  else if (game.mode === "paused") { audio.unlock(); game.resume(); }
  refresh(true);
}
newGameButton.addEventListener("click",chooseNewGame);
continueButton.addEventListener("click",mainAction);
$("keep-save").addEventListener("click",() => resetDialog.close());
$("replace-save").addEventListener("click",() => {
  if (!resetDialog.open || game.mode !== "title") return;
  resetDialog.close();
  startFromMenu("title",true,resetTargetId);
});
$("open-garage").addEventListener("click",openGarage);
primary.addEventListener("click",mainAction); secondary.addEventListener("click",titleScreen);
pauseButton.addEventListener("click",togglePause);
window.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (resetDialog.open) {
    if (event.repeat && (event.key === "Enter" || event.code === "Space")) event.preventDefault();
    return;
  }
  if (game.mode==="shelf") {
    const digit=/^(?:Digit|Numpad)([123])$/.exec(event.code);
    if (digit) { event.preventDefault(); if (!event.repeat) selectPack(FLOW_PACKS[Number(digit[1])-1]); }
    if (event.repeat && (event.key==="Enter" || event.code==="Space")) event.preventDefault();
    return;
  }
  if (event.code === "Enter" || event.code === "NumpadEnter") {
    if (event.target instanceof HTMLButtonElement && event.target.getClientRects().length && event.target !== primary) {
      if (event.repeat) event.preventDefault();
      return;
    }
    if (!playing(game.mode)) { event.preventDefault(); if (!event.repeat) mainAction(); }
    return;
  }
  if (event.code === "KeyP" || event.code === "Escape") {
    if (playing(game.mode) || game.mode === "paused") { event.preventDefault(); if (!event.repeat) togglePause(); }
    else if (game.mode === "garage" && event.code === "Escape") titleScreen();
    return;
  }
  controls.keyDown(event);
});
window.addEventListener("keyup",event => controls.keyUp(event));
function suspend() {
  controls.clear(); accumulator = 0; previousFrame = 0;
  if (playing(game.mode)) { game.pause(); refresh(true); }
}
window.addEventListener("blur",suspend);
document.addEventListener("visibilitychange",() => { if (document.hidden) suspend(); });
window.matchMedia("(orientation:landscape)").addEventListener("change",() => { controls.clear(); accumulator = 0; });
function syncProfile(next) {
  const replaced = next.campaignId !== profile.campaignId;
  profile = next;
  if (replaced || game.mode === "title") {
    if (replaced && resetDialog.open) resetDialog.close();
    game.title(profile.selected,profile.parts);
    refresh(true);
    setObjectives();
  } else if (game.mode === "garage") {
    game.reset(profile.selected,profile.parts); game.mode = "garage";
    garageOptions(); setObjectives(); refresh(true);
  }
}
window.addEventListener("storage",event => {
  if (campaignStorage && (event.key === PROFILE_KEY || event.key === LEGACY_PROFILE_KEY || event.key === null)) {
    syncProfile(readProfile(campaignStorage));
  }
});

function gauge(id, count, max, on, off, word) {
  const root = $(id), key = [count,max,on,off,word].join("/");
  if (root.dataset.value === key) return;
  root.dataset.value = key; root.replaceChildren();
  for (let i = 0; i < max; i++) root.append(icon(i < count ? on : off, i < count ? "" : "dim"));
  root.setAttribute("aria-label",count + " of " + max + " " + word);
}
function updateScore() {
  const shop=game.shop;
  gauge("hearts",shop?shop.player.hp:game.hull,shop?SHOP_HEARTS:game.maxHull,"heart","heartOff",shop?"shopper health":"health");
  gauge("stars",shop?shop.cleared:game.heat,3,"star","starOff",shop?"aisles cleared":"heat");
  setText($("cash"),money(game.mode === "garage" ? profile.bank : game.cash));
  setText($("score"),padded(game.score()));
  setText($("speed"),shop ? duration(Math.ceil(CLOSING_TIME-shop.time)) : Math.round(game.speed*3.6));
  setText($("speed-unit"),shop ? "LEFT" : "km/h");
  $("speed").parentElement.classList.toggle("time-low",!!shop && CLOSING_TIME-shop.time<=20);
  const goal=shop && ({exit:"Next aisle",pack:"Tampon shelf",choose:"Choose pack",register:"Checkout"})[shop.phase];
  const detour = game.detour && !game.detour.cleared;
  const meters = (detour ? REJOIN_AT : game.length) - game.dist;
  const roadRemaining = game.mode==="parking" ? "Curbside" : game.driveway ? "Driveway" : Math.max(0,Math.ceil(meters/5)*5)+" m";
  setText($("remaining"),shop ? goal || shop.remaining+" left" : roadRemaining);
  const charge = shop ? Math.max(0,1-shop.cooldown/BASH_DELAY) : Math.max(0,1-game.cooldown/1.35);
  Array.from(meter.children).forEach((chunk,i) => chunk.classList.toggle("charged",i < Math.floor(charge*4)));
  $("pad-charge").style.transform = "scaleX(" + charge.toFixed(2) + ")";
}
function routeUI() {
  if (game.shop) {
    const shop=game.shop, key=["shop",map.width,map.height,shop.roomIndex,Math.floor(shop.time*5),shop.phase].join("/");
    if (lastMap!==key && map.width && map.height) { drawPharmacyMap(map,shop); lastMap=key; }
    return;
  }
  if (game.detour && !game.detour.cleared) {
    const key=["detour",map.width,map.height,game.detour.street,Math.round(game.dist*2),motion.matches].join("/");
    if (lastMap!==key && map.width && map.height) {
      const north=drawDetourMap(map,game.detour,game.dist,motion.matches);
      $("map-north").style.transform="rotate("+north+"rad)";
      lastMap=key;
    }
    return;
  }
  const p = game.leg ? 1-game.dist/game.length : game.dist/game.length;
  const live = game.mode !== "title" && game.mode !== "garage";
  const key = [map.width,map.height,Math.round(p*180),live,game.night].join("/");
  if (key !== lastMap && map.width && map.height) { drawMap(map,p,live,game.night); lastMap = key; }
}
function setObjectives() {
  const stage = game.mode === "won" ? 3 : game.pack ? 2 : (game.shop || game.mode==="entrance") ? 1 : 0;
  Array.from($("objectives").children).forEach((li,i) => {
    li.classList.toggle("current",i===stage); li.classList.toggle("done",i<stage);
    setText(li.firstElementChild,i < stage ? "✓" : "0"+(i+1));
    if (i === stage) li.setAttribute("aria-current","step"); else li.removeAttribute("aria-current");
  });
  const order=game.route.order, wanted=wantedPackText(order);
  setText($("message"), game.mode === "won" ? "“You got the right ones! Love you. Where’s the hubcap?”"
    : game.mode === "lost" ? "“You’re okay, right? I can come get you.”"
    : game.mode === "store" ? "“Yep, "+order.id+" flow. Those are the ones. Gracias, amor!”"
    : game.pack ? "“I left the porch light on. See you in a minute.”"
    : game.mode==="title" || game.mode==="call" || game.mode==="garage" ? "“"+game.route.hello+"”" : "“"+game.route.request+"”");
  const shop=game.shop;
  const shopGoal = shop && ({exit:"Head to the next aisle",pack:"Find the tampon shelf",choose:"Choose "+wanted,register:"Take the "+order.id+"-flow pack to checkout"})[shop.phase];
  const beforeOrder=["title","garage","call"].includes(game.mode);
  setText($("shop-objective"),shop ? shopGoal || "Clear the "+shop.room.name.toLowerCase()+" aisle" : beforeOrder ? "Get Lucy’s tampons" : "Buy "+wanted);
  setText($("hud-order"),(game.pack ? "In the bag · " : shop?.pickedFlow ? "In the basket · " : "Lucy’s list · ")+order.label+" flow");
  $("hud-order").style.setProperty("--pack-color",order.color);
  musicButton.title = "Toggle music · " + (shop ? PHARMACY_TRACK : TRACKS[game.night]).name;
  setText($("night-hud"),shop ? (shop.roomIndex+1)+"/3" : "N"+(game.night+1));
  const detour=game.detour && !game.detour.cleared ? game.detour : null;
  const streetName=detour && STREET_NAMES[detour.street];
  const turning=game.mode==="detourTurn" || (game.mode==="paused" && game.previous==="detourTurn");
  const roadGoal = turning ? "RIGHT TURN →" : detour ? (streetName?.toUpperCase() || "DETOUR ← →") : game.mode==="departing" ? "BACKING OUT" : autoDriving(game.mode) ? "AUTO-PARK" : game.pack ? "HOME" : "PHARMACY";
  setText($("destination-name"),shop ? shop.room.name.toUpperCase() : roadGoal);
  setText($("home-objective"),turning ? "Main Street is blocked. Turning right into the neighborhood." : detour ? (streetName ? "Follow "+streetName+" back to Harbor Row" : "Steer left for Maple or right for Cedar") : "Make it home");
  setText($("map-title-text"),shop?"Store map":turning?"Main Street closure":detour?"Suburban detour":"Route map");
  setText($("map-home-text"),shop?"You":detour?"Harbor Row":"Home");
  if(!detour)$("map-north").style.transform="";
  map.setAttribute("aria-label",shop?"Pharmacy floor plan, your position and the aisle objective":turning?"Main Street is closed ahead. The car turns right at the pharmacy.":detour?"Maple Lane on the left and Cedar Court on the right both rejoin Harbor Row":"Route from home to the pharmacy in Gull Harbor");
  setIcon($("dest-icon"),turning ? "right" : game.pack ? "home" : "cross");
  if (game.mode === "title") {
    const saved = Boolean(profile.campaignId);
    cover.dataset.saved = String(saved);
    continueButton.disabled = !saved;
    continueButton.title = saved ? "Continue from the start of Night "+(profile.selected+1) : "Start a new game to create a save";
    const saveLabel = campaignStorage ? "Saved · " : "This session · ";
    setText($("district-title"),(saved ? saveLabel : "")+"Night "+(game.night+1)+" · "+game.route.name+", ME");
  }
}
function garageOptions() {
  const picker = $("night-picker"), parts = $("parts-list");
  picker.replaceChildren(); parts.replaceChildren();
  const selected = profile.selected;
  setText($("overlay-label"),"Garage cash · "+money(profile.bank));
  setText($("route-detail"),ROUTES[selected].name + " · "+ROUTES[selected].meters+" m each way. "+ROUTES[selected].description);
  ROUTES.forEach((route,i) => {
    const button = document.createElement("button");
    button.type = "button"; button.disabled = i > profile.cleared;
    button.setAttribute("aria-pressed",String(i===selected));
    button.setAttribute("aria-label","Night "+(i+1)+" · "+route.name+(button.disabled ? " · locked" : ""));
    button.textContent = "Night "+(i+1)+(button.disabled ? " 🔒" : i < profile.cleared ? " ✓" : "");
    button.addEventListener("click",async () => {
      if (i === profile.selected) return;
      await mutateProfile(p => { if (i <= p.cleared) p.selected = i; });
      if (game.mode !== "garage") return;
      game.reset(profile.selected,profile.parts); game.mode = "garage";
      garageOptions(); setObjectives(); updateScore(); routeUI();
      picker.children[i]?.focus({preventScroll:true});
    });
    picker.append(button);
  });
  for (const part of PARTS) {
    const owned = profile.parts.includes(part.id), button = document.createElement("button");
    button.type = "button"; button.className = owned ? "part installed" : "part";
    button.disabled = owned || profile.bank < part.price;
    const label = document.createElement("span"), name = document.createElement("strong"), detail = document.createElement("small");
    name.textContent = part.name; detail.textContent = part.effect; label.append(name,detail);
    const price = document.createElement("span"); price.className = "price"; price.textContent = owned ? "Installed ✓" : money(part.price);
    button.append(label,price);
    button.addEventListener("click",async () => {
      button.disabled = true;
      audio.unlock();
      const installed = await mutateProfile(p => installPart(p,part.id));
      if (game.mode !== "garage") return;
      if (installed) { audio.unlock(); audio.play("buy"); }
      game.reset(profile.selected,profile.parts); game.mode = "garage";
      garageOptions(); updateScore();
    });
    parts.append(button);
  }
  primary.replaceChildren(icon("play"),document.createTextNode("Start night "+(selected+1)));
}
function settle() {
  if (game.settled) return;
  game.settled = true;
  const score = game.score();
  best = Math.max(best, Number(read("midnight-tamponrun-best",0)) || 0, score);
  write("midnight-tamponrun-best",best);
  if (game.mode === "won") {
    // Bounty cash was already deposited at the point of impact.
    const night = game.night, change = game.cash - game.bountyCash;
    mutateProfile(p => completeRoute(p,night,change));
  }
}
function showCard() {
  const art = $("overlay-art"); art.replaceChildren();
  let label="", heading="", body="", act="", symbol="play";
  const garage = game.mode === "garage", calling = game.mode==="call" || game.mode==="request";
  const shelf=game.mode==="shelf", order=game.route.order;
  overlay.classList.toggle("calling",calling); overlay.classList.toggle("shopping",shelf);
  overlay.classList.toggle("at-curb",game.mode==="entrance");
  $("pack-options").hidden=!shelf; $("pack-feedback").hidden=!shelf; setText($("pack-feedback"),"");
  $("call-order").hidden=game.mode!=="request";
  if (game.mode==="request") {
    setText($("call-order"),"Lucy’s list · "+order.label+" flow");
    $("call-order").style.setProperty("--pack-color",order.color);
  }
  overlay.classList.toggle("garage",garage); $("garage-options").hidden = !garage;
  if (calling) {
    label="Call from home · Night "+(game.night+1)+" · "+game.route.name; heading="Lucy";
    const portrait=document.createElement("img"); portrait.src="assets/girlfriend.png"; portrait.alt=""; art.append(portrait);
    const first=game.mode==="call";
    body="“"+(first?game.route.hello:game.route.request)+"”";
    act=first?"Which ones?":"Grab the keys"; symbol=first?"radio":"play";
  } else if (shelf) {
    label="Personal care"; heading="Choose a pack";
    body="Lucy asked for "+wantedPackText(order)+".";
  } else if (garage) {
    heading = "The garage";
  } else if (game.mode === "paused") {
    label = "Night "+(game.night+1)+" · "+game.route.name; heading="Paused"; act="Resume run";
    body = game.shop ? "The closing clock is paused." : game.previous==="detourTurn" ? "Turning right at the Main Street blockade." : game.previous==="parking" ? "Pulling in at the pharmacy." : game.pack ? "Lucy is waiting at home." : "Lucy asked for "+wantedPackText(order)+".";
    art.append(icon("pause","large-icon"));
  } else if (game.mode === "entrance") {
    label=game.route.name+" Pharmacy"; heading="Cleanup on aisle three"; act="Enter pharmacy"; symbol="basket";
    body="Clear three aisles, pick Lucy’s "+order.id+"-flow pack and reach checkout before the 1:50 bell. Move and aim with twin sticks or WASD and mouse. Bash with the basket or Space.";
    art.append(icon("basket","large-icon"));
  } else if (game.mode === "shopRetry") {
    label=game.shop.room.name+" · Aisle "+(game.shop.roomIndex+1);
    heading=game.shop.result==="closed"?"Closing time!":"Carted out!";
    body="Try again from the sliding doors. Your coupe and road cash are waiting outside.";
    act="Retry pharmacy";symbol="retry";art.append(icon("basket","large-icon"));
  } else if (game.mode === "store") {
    label=game.route.name+" Pharmacy"; heading="The usual, please."; act="Buy pack · "+money(PACK_COST); symbol="check";
    body="One "+order.id+"-flow pack for Lucy. Three aisles in "+duration(game.shop.time)+". Your total is "+money(PACK_COST)+".";
    const pack=document.createElement("canvas"); paintPack(pack,order); art.append(pack);
  } else if (game.mode === "won" || game.mode === "lost") {
    const freshUnlock=game.night>=profile.cleared;
    settle();
    const won=game.mode==="won";
    label="Night "+(game.night+1)+" · "+game.route.name;
    heading=won?"Pack delivered!":"Wrecked!";
    body=won?(game.night<ROUTES.length-1?(freshUnlock?ROUTES[game.night+1].name+" unlocked. ":"")+money(game.cash-game.bountyCash)+" in change went to the garage.":"All three routes cleared. “Thanks, babe. Did you keep the receipt?”")
      :game.pack?"The pack is fine. Your coupe needs a tow.":"Your coupe needs a tow. The pharmacy is still open.";
    act=won?"Visit garage":"Retry night "+(game.night+1); symbol=won?"wrench":"retry";
    art.append(icon(won?"heart":"bolt","large-icon"));
  }
  setText($("overlay-label"),label); setText($("overlay-title"),heading); $("overlay-body").textContent=body;
  if (game.mode === "paused") {
    const track = document.createElement("span"); track.className = "results track-title";
    track.append(icon("music"), document.createTextNode((game.shop ? PHARMACY_TRACK : TRACKS[game.night]).name));
    $("overlay-body").append(track);
  }
  if (game.mode==="won" || game.mode==="lost") {
    const stats=document.createElement("span"); stats.className="results";
    stats.textContent=duration(game.time)+" · "+game.wrecks+" wrecks · "+game.grannies+" granny dodges";
    const bank=document.createElement("span"); bank.className="results";
    const bountySummary=game.bounties+(game.bounties===1?" bounty":" bounties")+" · "+money(game.bountyCash)+" earned · Garage ";
    bank.textContent=bountySummary+money(profile.bank);
    pendingProfile.then(() => { if (bank.isConnected) setText(bank,bountySummary+money(profile.bank)); });
    const record=document.createElement("span"); record.className="results record";
    record.textContent="Score "+padded(game.score())+" / Best "+padded(best);
    $("overlay-body").append(stats,bank,record);
  }
  if (garage) garageOptions(); else if (!shelf) primary.replaceChildren(icon(symbol),document.createTextNode(act));
  primary.hidden=shelf; secondary.hidden=game.mode==="store" || shelf || calling;
  (shelf ? $("overlay-title") : primary).focus({preventScroll:true});
}
function modeUI() {
  controls.clear(); accumulator=0;
  audio.setScene(game.mode, game.night);
  const title=game.mode==="title", go=playing(game.mode), card=!title&&!go;
  const shop=!!game.shop;
  screen.dataset.scene=shop?"pharmacy":"road";
  screen.dataset.parking=String(autoDriving(game.mode));
  setText($("health-label"),shop?"Shopper HP":"Car health"); setText($("heat-label"),shop?"Aisles":"Heat level");
  setText(meterLabel,shop?"Bash":"Horn"); setText($("drive-label"),shop?"Move":"Drive");
  setText($("aim-label"),shop?"Aim / Tag":"Aim / Fire"); setText($("pad-action"),shop?"Bash":"Horn");
  $("drive-stick").setAttribute("aria-label",shop?"Move stick. Walk in any direction.":"Drive stick. Left and right steer. Up accelerates, down brakes.");
  $("aim-stick").setAttribute("aria-label",shop?"Aim and tag stick. Hold and drag to fire the price gun.":"Aim and fire stick. Hold to shoot, drag to aim.");
  $("pad-horn").setAttribute("aria-label",shop?"Swing shopping basket":"Blast shock horn");
  setIcon($("drive-stick").querySelector("i"),shop?"compass":"wheel"); setIcon($("pad-horn").querySelector("i"),shop?"basket":"bolt");
  setText($("key-move"),shop?"Move":"Drive");setText($("key-action"),shop?"Basket bash":"Shock horn");
  setText($("mobile-tip"),shop?"Walk with the left stick. Aim and tag with the right. Bash swings your basket.":"Left stick steers. Push up for gas and down for brake. Hold and drag the right stick to aim and fire.");
  $("shop-tip").hidden=!shop;$("road-tip").hidden=shop;
  setText($("map-goal-text"),shop?"Objective":"Pharmacy");
  street.setAttribute("aria-label",shop?"Pharmacy floor. Move with the left stick or WASD, aim and tag with the right stick or mouse. Bash to clear space.":"Overhead road. Drive with the left stick, aim and fire with the right stick, or use keyboard and mouse.");
  document.body.classList.toggle("in-game",!title);
  screen.dataset.mode=title?"title":"road"; cover.hidden=!title; street.hidden=title;
  hud.hidden=!go; overlay.hidden=!card; $("touch-controls").hidden=!go;
  $("touch-controls").inert=autoDriving(game.mode);
  pauseButton.hidden=!(go||game.mode==="paused");
  bestTag.hidden=!best; setText(bestTag,"Best "+padded(best));
  setText(pauseButton.querySelector("span"),game.mode==="paused"?"Resume":"Pause");
  pauseButton.setAttribute("aria-label",game.mode==="paused"?"Resume game":"Pause game");
  setIcon(pauseButton.querySelector("i"),game.mode==="paused"?"play":"pause");
  setText($("cash").previousElementSibling,game.mode==="garage"?"Garage cash":"Run cash");
  $("toast").classList.remove("show"); toastUntil=0;
  if (card) showCard();
  setObjectives();
  if (!title) resizeStreet();
}
function refresh(force=false) {
  if (game.mode!==lastMode) { lastMode=game.mode; modeUI(); force=true; }
  const objective=game.shop ? game.shop.roomIndex+"/"+game.shop.phase : game.detour && !game.detour.cleared ? (game.detour.street || "fork") : "";
  if (objective!==lastObjective) { lastObjective=objective; setObjectives();force=true; }
  if (force) { updateScore(); routeUI(); }
}
function renderGame(input) {
  if (game.shop) renderPharmacy(street,game.shop,motion.matches);
  else renderStreet(street,game,input,motion.matches);
}
function resizeStreet() {
  const bounds=screen.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const view=viewport(bounds.width,bounds.height);
  if (street.width!==view.w) street.width=view.w;
  if (street.height!==view.h) street.height=view.h;
  game.viewTop=view.top; game.viewBottom=view.bottom;
  if (game.mode!=="title") renderGame(controls.read());
}
function resizeMap() {
  const box=map.parentElement.getBoundingClientRect();
  if (!box.width || !box.height) return;
  map.width=Math.max(110,Math.round((box.width-2)/1.45));
  map.height=Math.max(52,Math.round((box.height-2)/1.45));
  lastMap=""; routeUI();
}
new ResizeObserver(resizeStreet).observe(screen);
new ResizeObserver(resizeMap).observe(map.parentElement);

function deliverEvents(seconds) {
  let latest="";
  for (const event of game.events) {
    if (event.credit) mutateProfile(p => { p.bank+=event.credit; });
    if (event.sound) audio.play(event.sound);
    if (event.text) latest=event.text;
  }
  game.events.length=0;
  if (latest && playing(game.mode)) {
    setText($("toast"),latest); $("toast").classList.add("show"); toastUntil=seconds+1.28;
  }
}
function frame(time) {
  requestAnimationFrame(frame);
  const seconds=time/1000, delta=previousFrame?Math.min(.085,(time-previousFrame)/1000):0;
  previousFrame=time;
  if (document.hidden) return;
  let active=playing(game.mode);
  if (active) {
    const input=controls.read(); accumulator+=delta;
    while (accumulator>=STEP && playing(game.mode)) { game.tick(STEP,input); accumulator-=STEP; }
    active=playing(game.mode);
    renderGame(input);
  }
  refresh();
  if (game.events.length) deliverEvents(seconds);
  audio.music(game.shop ? Math.min(3,game.shop.enemies.length) : game.heat);
  if (active && seconds-lastUi>.065) { updateScore(); routeUI(); lastUi=seconds; }
  if (toastUntil && seconds>toastUntil) { $("toast").classList.remove("show"); toastUntil=0; }
}
refresh(true); resizeMap(); requestAnimationFrame(frame);
