import { Run, GANGSTER_BOUNTIES, PACK_COST, driving, viewport } from "./engine.js";
import { ROUTES, PARTS, readProfile, updateProfile, installPart, completeRoute } from "./campaign.js";
import { Controls } from "./controls.js";
import { renderStreet, paintPack } from "./street.js";
import { drawMap, icon, setIcon } from "./interface-art.js";
import { Sound } from "./sound.js";
import { TRACKS } from "./score.js";

const $ = id => document.getElementById(id);
const street = $("street"), map = $("map"), screen = $("screen");
const cover = $("cover"), hud = $("road-hud"), overlay = $("overlay");
const primary = $("primary-action"), secondary = $("secondary-action");
const pauseButton = $("pause-button"), soundButton = $("sound-button"), fullButton = $("fullscreen-button");
const musicButton = $("music-button");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
let storage;
try { storage = window.localStorage; } catch {}
function read(k, fallback) { try { return storage.getItem(k) ?? fallback; } catch { return fallback; } }
function write(k, v) { try { storage.setItem(k, String(v)); } catch {} }
let profile = readProfile(storage);
let best = Math.max(0, Number(read("midnight-tamponrun-best",0)) || 0);
const oldAudio = read("midnight-tamponrun-audio","on");
const audio = new Sound(read("midnight-tamponrun-sfx",oldAudio) !== "off", read("midnight-tamponrun-music",oldAudio) !== "off");
const game = new Run();
game.title(profile.selected, profile.parts);
const controls = new Controls(game, { drive: $("drive-stick"), aim: $("aim-stick"), horn: $("pad-horn"), surface: street }, () => audio.unlock());
let lastMode = "", toastUntil = 0, lastUi = -1, lastMap = "";
let previousFrame = 0, accumulator = 0;
const STEP = 1 / 120;
const money = cents => "$" + (cents / 100).toFixed(2);
const padded = n => String(n).padStart(6,"0");
const duration = t => Math.floor(t/60) + ":" + String(Math.floor(t%60)).padStart(2,"0");
const setText = (node, value) => { const text = String(value); if (node.textContent !== text) node.textContent = text; };

document.querySelectorAll("[data-i]").forEach(el => setIcon(el,el.dataset.i));
for (const el of document.querySelectorAll("[data-bounty]")) {
  const { cents, points } = GANGSTER_BOUNTIES[el.dataset.bounty];
  el.textContent = "$" + cents / 100 + " and " + points + " pts";
}
const hornMeter = document.createElement("div");
hornMeter.className = "horn-meter";
hornMeter.append(icon("bolt"), document.createTextNode("Horn"));
const meter = document.createElement("span");
meter.className = "meter-chunks";
for (let i = 0; i < 4; i++) meter.append(document.createElement("b"));
hornMeter.append(meter); hud.append(hornMeter);
const bestTag = document.createElement("div");
bestTag.className = "best-tag"; cover.append(bestTag);

let pendingProfile = Promise.resolve();
function mutateProfile(change) {
  const write = pendingProfile.then(() => updateProfile(storage, profile, change));
  pendingProfile = write.then(saved => { profile = saved.profile; });
  return write.then(saved => saved.result);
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
  profile = readProfile(storage,profile);
  game.reset(profile.selected,profile.parts); game.mode = "garage";
  refresh(true);
}
async function mainAction() {
  audio.unlock();
  const previous = game.mode;
  if (previous === "garage" || previous === "title") await pendingProfile;
  if (game.mode !== previous) return;
  switch (game.mode) {
    case "title": case "garage":
      profile = readProfile(storage,profile);
      game.start(profile.selected,profile.parts); break;
    case "lost":
      game.start(game.night,profile.parts); break;
    case "won": openGarage(); return;
    case "paused": game.resume(); break;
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
  $("start").focus({preventScroll:true});
}
function togglePause() {
  if (driving(game.mode)) game.pause();
  else if (game.mode === "paused") { audio.unlock(); game.resume(); }
  refresh(true);
}
$("start").addEventListener("click",mainAction); $("open-garage").addEventListener("click",openGarage);
primary.addEventListener("click",mainAction); secondary.addEventListener("click",titleScreen);
pauseButton.addEventListener("click",togglePause);
window.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === "Enter" || event.code === "NumpadEnter") {
    if (event.target instanceof HTMLButtonElement && event.target.getClientRects().length &&
        ![primary,$("start")].includes(event.target)) return;
    if (!driving(game.mode)) { event.preventDefault(); if (!event.repeat) mainAction(); }
    return;
  }
  if (event.code === "KeyP" || event.code === "Escape") {
    if (driving(game.mode) || game.mode === "paused") { event.preventDefault(); if (!event.repeat) togglePause(); }
    else if (game.mode === "garage" && event.code === "Escape") titleScreen();
    return;
  }
  controls.keyDown(event);
});
window.addEventListener("keyup",event => controls.keyUp(event));
function suspend() {
  controls.clear(); accumulator = 0; previousFrame = 0;
  if (driving(game.mode)) { game.pause(); refresh(true); }
}
window.addEventListener("blur",suspend);
document.addEventListener("visibilitychange",() => { if (document.hidden) suspend(); });
window.matchMedia("(orientation:landscape)").addEventListener("change",() => { controls.clear(); accumulator = 0; });
window.addEventListener("storage",() => {
  profile = readProfile(storage,profile);
  if (game.mode === "garage") { garageOptions(); updateScore(); }
  else if (game.mode === "title") { game.title(profile.selected,profile.parts); modeUI(); updateScore(); routeUI(); }
});

function gauge(id, count, max, on, off, word) {
  const root = $(id), key = count + "/" + max;
  if (root.dataset.value === key) return;
  root.dataset.value = key; root.replaceChildren();
  for (let i = 0; i < max; i++) root.append(icon(i < count ? on : off, i < count ? "" : "dim"));
  root.setAttribute("aria-label",count + " of " + max + " " + word);
}
function updateScore() {
  gauge("hearts",game.hull,game.maxHull,"heart","heartOff","health");
  gauge("stars",game.heat,3,"star","starOff","heat");
  setText($("cash"),money(game.mode === "garage" ? profile.bank : game.cash));
  setText($("score"),padded(game.score()));
  setText($("speed"),Math.round(game.speed*3.6));
  setText($("remaining"),Math.max(0,Math.ceil((game.length-game.dist)/5)*5) + " m");
  const charge = Math.max(0,1-game.cooldown/1.35);
  Array.from(meter.children).forEach((chunk,i) => chunk.classList.toggle("charged",i < Math.floor(charge*4)));
  $("pad-charge").style.transform = "scaleX(" + charge.toFixed(2) + ")";
}
function routeUI() {
  const p = game.leg ? 1-game.dist/game.length : game.dist/game.length;
  const live = game.mode !== "title" && game.mode !== "garage";
  const key = [map.width,map.height,Math.round(p*180),live,game.night].join("/");
  if (key !== lastMap && map.width && map.height) { drawMap(map,p,live,game.night); lastMap = key; }
}
function setObjectives() {
  const stage = game.mode === "won" ? 3 : game.pack ? 2 : game.mode === "store" ? 1 : 0;
  Array.from($("objectives").children).forEach((li,i) => {
    li.classList.toggle("current",i===stage); li.classList.toggle("done",i<stage);
    setText(li.firstElementChild,i < stage ? "✓" : "0"+(i+1));
    if (i === stage) li.setAttribute("aria-current","step"); else li.removeAttribute("aria-current");
  });
  const request = [
    "“Babe, can you grab me a pack of tampons?”",
    "“The market pharmacy has my brand. Pink box, remember?”",
    "“Only the dockside pharmacy is open. I owe you one.”"
  ];
  setText($("message"), game.mode === "won" ? "“You got the right ones! Love you. Where’s the hubcap?”"
    : game.mode === "lost" ? "“You’re okay, right? I can come get you.”"
    : game.mode === "store" ? "“Yep, those are the ones. Pink box. Thank you!”"
    : game.pack ? "“I left the porch light on. See you in a minute.”" : request[game.night]);
  setText($("district-title"),"Night "+(game.night+1)+" · "+game.route.name+", ME");
  musicButton.title = "Toggle music · " + TRACKS[game.night].name;
  setText($("night-hud"),"N"+(game.night+1));
  setText($("destination-name"),game.pack ? "HOME" : "PHARMACY");
  setIcon($("dest-icon"),game.pack ? "home" : "cross");
  setText($("start-label"),profile.cleared ? "Start night "+(profile.selected+1) : "Start run");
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
  const garage = game.mode === "garage";
  overlay.classList.toggle("garage",garage); $("garage-options").hidden = !garage;
  if (garage) {
    heading = "The garage";
  } else if (game.mode === "paused") {
    label = "Night "+(game.night+1)+" · "+game.route.name; heading="Paused"; act="Resume run";
    body = game.pack ? "Your girlfriend is waiting at home." : "The pharmacy is still open.";
    art.append(icon("pause","large-icon"));
  } else if (game.mode === "store") {
    label=game.route.name+" Pharmacy"; heading="The usual, please."; act="Buy pack · "+money(PACK_COST); symbol="check";
    body="One pack of tampons. Your total is "+money(PACK_COST)+".";
    const pack=document.createElement("canvas"); paintPack(pack); art.append(pack);
  } else if (game.mode === "won" || game.mode === "lost") {
    const freshUnlock=game.night>=profile.cleared;
    settle();
    const won=game.mode==="won";
    label="Night "+(game.night+1)+" · "+game.route.name;
    heading=won?"Pack delivered!":"Wrecked!";
    body=won?(game.night<ROUTES.length-1?(freshUnlock?ROUTES[game.night+1].name+" unlocked. ":"")+"$12.01 in change went to the garage.":"All three routes cleared. “Thanks, babe. Did you keep the receipt?”")
      :game.pack?"The pack is fine. Your coupe needs a tow.":"Your coupe needs a tow. The pharmacy is still open.";
    act=won?"Visit garage":"Retry night "+(game.night+1); symbol=won?"wrench":"retry";
    art.append(icon(won?"heart":"bolt","large-icon"));
  }
  setText($("overlay-label"),label); setText($("overlay-title"),heading); $("overlay-body").textContent=body;
  if (game.mode === "paused") {
    const track = document.createElement("span"); track.className = "results track-title";
    track.append(icon("music"), document.createTextNode(TRACKS[game.night].name));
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
  if (garage) garageOptions(); else primary.replaceChildren(icon(symbol),document.createTextNode(act));
  secondary.hidden=game.mode==="store";
  primary.focus({preventScroll:true});
}
function modeUI() {
  controls.clear(); accumulator=0;
  audio.setScene(game.mode, game.night);
  const title=game.mode==="title", go=driving(game.mode), card=!title&&!go;
  document.body.classList.toggle("in-game",!title);
  screen.dataset.mode=title?"title":"road"; cover.hidden=!title; street.hidden=title;
  hud.hidden=!go; overlay.hidden=!card; $("touch-controls").hidden=!go;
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
  if (force) { updateScore(); routeUI(); }
}
function resizeStreet() {
  const bounds=screen.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const view=viewport(bounds.width,bounds.height);
  if (street.width!==view.w) street.width=view.w;
  if (street.height!==view.h) street.height=view.h;
  game.viewTop=view.top; game.viewBottom=view.bottom;
  if (game.mode!=="title") renderStreet(street,game,controls.read(),motion.matches);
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
  if (latest && driving(game.mode)) {
    setText($("toast"),latest); $("toast").classList.add("show"); toastUntil=seconds+1.28;
  }
}
function frame(time) {
  requestAnimationFrame(frame);
  const seconds=time/1000, delta=previousFrame?Math.min(.085,(time-previousFrame)/1000):0;
  previousFrame=time;
  if (document.hidden) return;
  let active=driving(game.mode);
  if (active) {
    const input=controls.read(); accumulator+=delta;
    while (accumulator>=STEP && driving(game.mode)) { game.tick(STEP,input); accumulator-=STEP; }
    active=driving(game.mode);
    renderStreet(street,game,input,motion.matches);
  }
  if (game.events.length) deliverEvents(seconds);
  refresh(); audio.music(game.heat);
  if (active && seconds-lastUi>.065) { updateScore(); routeUI(); lastUi=seconds; }
  if (toastUntil && seconds>toastUntil) { $("toast").classList.remove("show"); toastUntil=0; }
}
refresh(true); resizeMap(); requestAnimationFrame(frame);
