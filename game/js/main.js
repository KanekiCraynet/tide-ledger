// main.js — Tide Ledger game loop and rules: aim, cast, read the bite,
// hook, fight the tension, land the fish, sell it before freshness fades.
// The tide clock and sonar depth decide what can bite; the auction decides
// what the day was worth.

import { SPECIES, STRATA, speciesById, pickSpecies, rollWeight, inTideWindow } from "./species.js";
import { tidePhase, surfaceY, DAY_SEC } from "./tide-clock.js";
import { makeAmbient, updateAmbient, stratumMidY, stratumBand } from "./sonar.js";
import { tickMarket, sellFish, sellAll, buyGear } from "./auction.js";
import { emptyLogbook, recordCatch } from "./logbook.js";
import { drawGame, rodTip, W, H } from "./render.js";
import { ensureAudio, toggleMute, sfx } from "./audio.js";

// Seeded RNG so ?seed= screenshots are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const rand = mulberry32(Number(params.get("seed") || 7));
const shotMode = params.get("shot");

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

function freshState() {
  return {
    mode: "aim", // aim | cast | wait | bite | fight | caught
    overlay: "none", // none | auction | logbook | dayend
    paused: false,
    dayTime: 18,
    phase: 0,
    surface: 292,
    stratum: 1,
    aim: { x: 520, y: 300 },
    lure: { x: 520, y: 420 },
    castT: 0,
    castFrom: { x: 0, y: 0 },
    waitT: 0,
    biteAt: 0,
    biteWindow: 0,
    nibbles: [],
    pending: null, // species on its way to the lure
    fight: null,
    caughtCard: null,
    catches: 0,
    coins: 40,
    ledgerTotal: 0,
    hold: [],
    ledger: [],
    log: emptyLogbook(),
    gear: { rod: false, lure: false, ice: false, reel: false },
    market: 1.08,
    marketDrift: 0,
    marketHistory: [],
    ambient: makeAmbient(rand),
    particles: [],
    buttons: [],
    message: "",
    messageUntil: 0,
    holding: false,
    reelClickT: 0,
    dayOver: false,
  };
}

let state = freshState();
let clock = 0; // wall seconds, for animation even while paused overlays tick

function say(message, seconds) {
  state.message = message;
  state.messageUntil = clock + (seconds || 2.6);
}

function splash(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (rand() - 0.5) * 190,
      vy: -60 - rand() * 190,
      r: 1.6 + rand() * 3.2,
      life: 0.7 + rand() * 0.6,
      color: color || "#dff4ee",
    });
  }
}

function bubbles(x, y, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (rand() - 0.5) * 50,
      y: y + (rand() - 0.5) * 30,
      vx: (rand() - 0.5) * 24,
      vy: -34 - rand() * 40,
      r: 1.4 + rand() * 2.6,
      life: 0.8 + rand() * 0.8,
      color: "rgba(190,235,240,0.85)",
    });
  }
}

// ---- casting -------------------------------------------------------------

function startCast() {
  const tip = rodTip(state);
  state.mode = "cast";
  state.castT = 0;
  state.castFrom = { x: tip.x, y: tip.y };
  state.lure = { x: tip.x, y: tip.y };
  sfx.cast();
}

function updateCast(dt) {
  state.castT += dt / 0.85;
  const t = Math.min(1, state.castT);
  const from = state.castFrom;
  const toX = state.aim.x;
  const toY = stratumMidY(state.stratum, state.surface);
  state.lure.x = from.x + (toX - from.x) * t;
  const arc = Math.sin(t * Math.PI) * 150;
  const sink = t < 0.55 ? state.surface : state.surface + (toY - state.surface) * ((t - 0.55) / 0.45);
  state.lure.y = t < 0.55
    ? from.y + (state.surface - from.y) * (t / 0.55) - arc * (1 - t)
    : sink;
  if (t >= 0.55 && !state.castSplashed) {
    state.castSplashed = true;
    splash(toX, state.surface, 22);
    sfx.plip();
  }
  if (t >= 1) {
    state.castSplashed = false;
    beginWait();
  }
}

function beginWait() {
  state.mode = "wait";
  state.waitT = 0;
  const pool = SPECIES.filter((s) => s.stratum === state.stratum);
  const biting = pool.filter((s) => inTideWindow(s, state.phase));
  state.pending = pickSpecies(state.stratum, state.phase, state.gear.lure, rand);
  const inWindow = inTideWindow(state.pending, state.phase);
  // In-window fish arrive fast; wrong tide means a long, honest wait.
  state.biteAt = inWindow ? 2.2 + rand() * 3.4 : 6.5 + rand() * 6;
  if (state.gear.lure && state.stratum === 3) state.biteAt *= 0.7;
  state.nibbles = [];
  const nibbleCount = Math.floor(rand() * 3);
  for (let i = 0; i < nibbleCount; i++) {
    state.nibbles.push(0.8 + rand() * Math.max(0.5, state.biteAt - 1.4));
  }
  say(biting.length
    ? STRATA[state.stratum].name + ": " + biting.map((s) => s.name).join(", ") + " biting"
    : "Nothing bites " + STRATA[state.stratum].name + " on this tide…", 3);
}

function updateWait(dt) {
  state.waitT += dt;
  state.lure.y = stratumMidY(state.stratum, state.surface) + Math.sin(clock * 1.8) * 9;
  for (const at of state.nibbles) {
    if (Math.abs(state.waitT - at) < dt) {
      sfx.nibble();
      splash(state.aim.x, state.surface, 5);
      say("…a nibble. Not yet.", 1.2);
    }
  }
  if (state.waitT >= state.biteAt) {
    state.mode = "bite";
    state.biteWindow = 0.95;
    sfx.bite();
    splash(state.aim.x, state.surface, 30);
  }
}

function hookAttempt() {
  if (state.mode === "wait") {
    // Struck at a shadow: the fish spooks, wait restarts longer.
    say("Too soon — you spooked it!", 2.2);
    sfx.splash();
    splash(state.aim.x, state.surface, 16);
    state.waitT = 0;
    state.biteAt = 5 + rand() * 5;
    state.nibbles = [];
    return;
  }
  if (state.mode !== "bite") return;
  const species = state.pending;
  const kg = rollWeight(species, rand);
  state.mode = "fight";
  state.fight = {
    species,
    kg,
    x: state.lure.x,
    y: state.lure.y,
    distance: 26 + species.fight * 16 + kg * 1.6,
    tension: 34,
    stamina: 0.55 + species.fight * 0.5,
    surge: 0,
    surgeAt: 1.6 + rand() * 2.2,
    slackT: 0,
    angle: 0,
    jumpT: 0,
  };
  sfx.hook();
  splash(state.aim.x, state.surface, 36);
  say("HOOKED! " + species.name + " — hold to reel, ease on surges", 3);
}

// ---- the fight -----------------------------------------------------------

function updateFight(dt) {
  const f = state.fight;
  const rodMul = state.gear.rod ? 0.65 : 1;
  const reelMul = state.gear.reel ? 1.4 : 1;
  f.surgeAt -= dt;
  if (f.surgeAt <= 0 && f.surge <= 0) {
    f.surge = 0.85 + rand() * 0.7;
    f.surgeAt = 2.4 + rand() * 2.6;
    splash(f.x, Math.min(f.y, state.surface + 6), 18);
  }
  if (f.surge > 0) f.surge -= dt;
  const surging = f.surge > 0;
  if (state.holding) {
    const pull = (surging ? 30 : 15) * f.species.fight * rodMul;
    f.tension += pull * dt * (0.7 + f.stamina * 0.5);
    f.distance -= (surging ? 1.1 : 4.6) * reelMul * dt;
    f.stamina -= dt * 0.055;
    f.slackT = 0;
    state.reelClickT -= dt;
    if (state.reelClickT <= 0) {
      state.reelClickT = 0.14;
      sfx.reelClick();
    }
  } else {
    f.tension -= 34 * dt;
    f.distance += (surging ? 5.2 : 0.7) * f.species.fight * dt;
    f.stamina -= dt * 0.012;
    if (f.tension < 9) {
      f.slackT += dt;
      if (f.slackT > 1.5) return loseFish("Slack line — it shook the hook free.");
    } else {
      f.slackT = 0;
    }
  }
  f.tension = Math.max(0, Math.min(112, f.tension));
  f.stamina = Math.max(0.12, f.stamina);
  if (f.tension >= 100) return loseFish("SNAP! The line parted at full tension.");
  if (f.distance > 74) return loseFish("It ran for the wreck and won.");
  // Fish position: distance maps to x, depth shallows as it tires;
  // near the surface it leaps.
  const targetX = 250 + f.distance * 8.4;
  const band = stratumBand(f.species.stratum, state.surface);
  let targetY = band.top + (band.bottom - band.top) * (0.25 + f.stamina * 0.5);
  if (f.distance < 15) targetY = state.surface + 16 + Math.sin(clock * 5) * 8;
  f.x += (targetX - f.x) * Math.min(1, dt * 3.2);
  f.y += (targetY - f.y) * Math.min(1, dt * 2.6);
  f.angle = Math.sin(clock * (surging ? 11 : 6)) * (surging ? 0.34 : 0.16);
  if (f.y < state.surface + 26 && rand() < dt * 7) splash(f.x, state.surface, 10);
  bubbles(f.x - 30, f.y, rand() < dt * 9 ? 2 : 0);
  if (f.distance <= 3.2) landFish();
}

function loseFish(message) {
  sfx.snap();
  splash(state.fight.x, Math.min(state.fight.y, state.surface + 8), 30);
  say(message, 3.2);
  state.fight = null;
  state.mode = "aim";
}

function landFish() {
  const f = state.fight;
  const isNew = recordCatch(state.log, f.species, f.kg, state.phase);
  state.catches += 1;
  state.hold.push({ species: f.species, kg: f.kg, caughtAt: state.dayTime });
  state.caughtCard = { species: f.species, kg: f.kg, isNew, until: clock + 4.2 };
  splash(250, state.surface, 44);
  sfx.caught();
  state.fight = null;
  state.mode = "aim";
}

// ---- input ---------------------------------------------------------------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

function press() {
  ensureAudio();
  if (state.overlay !== "none") return;
  if (state.mode === "aim") startCast();
  else if (state.mode === "wait" || state.mode === "bite") hookAttempt();
  else if (state.mode === "fight") state.holding = true;
}

canvas.addEventListener("mousemove", (event) => {
  const p = canvasPos(event);
  if (p.x > 270 && p.x < 856) state.aim.x = p.x;
  state.aim.y = p.y;
});
canvas.addEventListener("mousedown", (event) => {
  const p = canvasPos(event);
  ensureAudio();
  if (state.overlay !== "none") {
    const hit = state.buttons.find(
      (b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h,
    );
    if (hit) handleButton(hit.id);
    else if (state.overlay === "logbook") state.overlay = "none";
    return;
  }
  press();
});
window.addEventListener("mouseup", () => { state.holding = false; });

function handleButton(id) {
  if (id.startsWith("sell:")) {
    const row = sellFish(state, Number(id.slice(5)));
    if (row) { sfx.coin(); say("Sold " + row.name + " for " + row.price + " coins", 2.4); }
  } else if (id === "sellall") {
    const total = sellAll(state);
    if (total) { sfx.coin(); say("Hold cleared: +" + total + " coins", 2.6); }
  } else if (id.startsWith("buy:")) {
    if (buyGear(state, id.slice(4))) sfx.buy(); else sfx.denied();
  } else if (id === "close") {
    state.overlay = "none";
  } else if (id === "restart") {
    restartDay();
  }
}

function restartDay() {
  const keepLog = state.log;
  const keepGear = state.gear;
  const keepCoins = state.coins;
  state = freshState();
  state.log = keepLog;
  state.gear = keepGear;
  state.coins = keepCoins;
  say("A new dawn. The tide book opens again.", 3);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " ") {
    event.preventDefault();
    if (!event.repeat) press();
    if (state.mode === "fight") state.holding = true;
  } else if (key === "w" || key === "arrowup") {
    state.stratum = Math.max(0, state.stratum - 1);
  } else if (key === "s" || key === "arrowdown") {
    state.stratum = Math.min(3, state.stratum + 1);
  } else if (key === "b") {
    state.overlay = state.overlay === "auction" ? "none" : "auction";
    ensureAudio();
  } else if (key === "l") {
    state.overlay = state.overlay === "logbook" ? "none" : "logbook";
  } else if (key === "p") {
    state.paused = !state.paused;
  } else if (key === "m") {
    ensureAudio();
    say(toggleMute() ? "Sound off" : "Sound on", 1.4);
  } else if (key === "r" && state.overlay === "dayend") {
    restartDay();
  } else if (key === "escape") {
    state.overlay = "none";
  }
});
window.addEventListener("keyup", (event) => {
  if (event.key === " ") state.holding = false;
});

// ---- screenshot staging --------------------------------------------------
// ?shot=cast|fight|auction|logbook pre-populates a mid-day harbour so each
// screenshot shows the systems working, not an empty first minute.

function stageShot(kind) {
  state.dayTime = 96;
  state.stratum = 1;
  state.catches = 7;
  state.coins = 186;
  state.ledgerTotal = 342;
  state.market = 1.34;
  state.marketHistory = Array.from({ length: 140 }, (_, i) =>
    0.92 + Math.sin(i * 0.07) * 0.16 + i * 0.0026 + Math.sin(i * 0.31) * 0.045);
  const caught = [
    ["sprat", 0.6], ["mackerel", 1.4], ["koi", 2.4], ["parrot", 1.9],
    ["lion", 1.1], ["eel", 3.2], ["lantern", 0.9], ["turtle", 4.6],
  ];
  for (const [id, kg] of caught) recordCatch(state.log, speciesById(id), kg, 0.42);
  state.log.koi.count = 2;
  state.log.sprat.count = 3;
  state.hold = [
    { species: speciesById("koi"), kg: 2.4, caughtAt: 88 },
    { species: speciesById("lion"), kg: 1.1, caughtAt: 79 },
    { species: speciesById("eel"), kg: 3.2, caughtAt: 64 },
    { species: speciesById("lantern"), kg: 0.9, caughtAt: 92 },
  ];
  state.ledger = [
    { name: "Reef Snapper", kg: 4.6, rarity: "Rare", price: 148, at: 70 },
    { name: "Ember Mackerel", kg: 1.4, rarity: "Uncommon", price: 41, at: 52 },
    { name: "Silver Sprat", kg: 0.6, rarity: "Common", price: 9, at: 30 },
  ];
  state.phase = tidePhase(state.dayTime);
  state.surface = surfaceY(state.phase);
  if (kind === "cast") {
    // Cover: a Glassfin Koi leaping on the line, panels all alive.
    state.mode = "fight";
    state.stratum = 0;
    state.fight = {
      species: speciesById("koi"), kg: 2.4, x: 560, y: state.surface - 34,
      distance: 12, tension: 58, stamina: 0.4, surge: 0, surgeAt: 9,
      slackT: 0, angle: -0.42, jumpT: 0,
    };
    splash(560, state.surface, 40);
    splash(500, state.surface, 18);
  } else if (kind === "fight") {
    state.mode = "fight";
    state.stratum = 2;
    const band = stratumBand(2, state.surface);
    state.fight = {
      species: speciesById("grouper"), kg: 8.7, x: 640, y: (band.top + band.bottom) / 2,
      distance: 38, tension: 84, stamina: 0.72, surge: 0.8, surgeAt: 9,
      slackT: 0, angle: 0.22, jumpT: 0,
    };
    bubbles(600, state.fight.y, 16);
  } else if (kind === "auction") {
    state.overlay = "auction";
    state.mode = "aim";
  } else if (kind === "logbook") {
    state.overlay = "logbook";
    state.mode = "aim";
  }
}

// ---- main loop -----------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (!state.paused && state.overlay !== "dayend") {
    if (state.overlay === "none" && !shotMode) {
      state.dayTime += dt;
      if (state.dayTime >= DAY_SEC && !state.dayOver) {
        state.dayOver = true;
        state.overlay = "dayend";
        sfx.dayEnd();
      }
    }
    state.phase = tidePhase(state.dayTime);
    state.surface = surfaceY(state.phase);
    tickMarket(state, dt, rand);
    updateAmbient(state.ambient, dt, clock);
    if (state.overlay === "none") {
      if (state.mode === "cast") updateCast(dt);
      else if (state.mode === "wait") updateWait(dt);
      else if (state.mode === "bite") {
        state.biteWindow -= dt;
        if (state.biteWindow <= 0) {
          say("It spat the lure and vanished.", 2.4);
          state.mode = "aim";
        }
      } else if (state.mode === "fight" && !shotMode) {
        updateFight(dt);
      }
    }
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.color.includes("190") ? -30 : 420) * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
  }
  drawGame(ctx, state, clock);
  requestAnimationFrame(frame);
}

if (shotMode) stageShot(shotMode);
requestAnimationFrame(frame);
