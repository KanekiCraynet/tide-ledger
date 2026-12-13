// render.js — every pixel of Tide Ledger: dawn sky, strata water, the dock
// and angler, line and lure, side panel (tide dial + sonar + ledger), the
// auction floor and the HUD. Canvas only, no image assets.

import { SPECIES, STRATA, RARITY, RARITY_COLOR, inTideWindow } from "./species.js";
import { drawTideDial, tideLabel, dayClock, dayPhase, skyColors } from "./tide-clock.js";
import { drawSonarStrip, drawFishShape, stratumBand, WATER_RIGHT } from "./sonar.js";
import { GEAR, fishPrice, freshnessOf, holdValue, marketMood } from "./auction.js";
import { drawLogbook, discoveredCount } from "./logbook.js";

export const W = 1280;
export const H = 720;
const PANEL_X = 872;

function panelBox(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || "#10231f";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#2c4a3e";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function text(ctx, str, x, y, size, color, align, bold) {
  ctx.fillStyle = color;
  ctx.font = (bold ? "bold " : "") + size + "px Georgia, serif";
  ctx.textAlign = align || "left";
  ctx.fillText(str, x, y);
}

export function drawGame(ctx, state, time) {
  state.buttons = [];
  drawSky(ctx, state, time);
  drawWater(ctx, state, time);
  drawAmbientFish(ctx, state);
  drawDockAndAngler(ctx, state, time);
  drawLineAndLure(ctx, state, time);
  drawParticles(ctx, state);
  drawSidePanel(ctx, state, time);
  drawHud(ctx, state);
  drawBanner(ctx, state, time);
  if (state.overlay === "logbook") drawLogbook(ctx, state, 24, 84, 1232, 612);
  if (state.overlay === "auction") drawAuction(ctx, state);
  if (state.overlay === "dayend") drawDayEnd(ctx, state);
  if (state.paused && state.overlay === "none") {
    ctx.fillStyle = "rgba(4,14,18,0.55)";
    ctx.fillRect(0, 64, WATER_RIGHT, H - 64);
    text(ctx, "PAUSED — P to fish on", WATER_RIGHT / 2, 380, 40, "#f3e5c3", "center", true);
  }
}

function drawSky(ctx, state, time) {
  const sky = skyColors(state.dayTime);
  const grad = ctx.createLinearGradient(0, 64, 0, state.surface);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 64, WATER_RIGHT, state.surface - 64);
  // Sun low at dawn, climbing, sinking at dusk.
  const f = Math.min(1, state.dayTime / 300);
  const sunX = 140 + f * 620;
  const sunY = state.surface - 26 - Math.sin(f * Math.PI) * 130;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  glow.addColorStop(0, "rgba(255,214,140,0.95)");
  glow.addColorStop(0.25, "rgba(255,180,90,0.55)");
  glow.addColorStop(1, "rgba(255,160,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 95, sunY - 95, 190, 190);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe3a8";
  ctx.fill();
  // Headland + lighthouse on the right of the scene.
  ctx.fillStyle = "rgba(24,44,52,0.85)";
  ctx.beginPath();
  ctx.moveTo(640, state.surface);
  ctx.quadraticCurveTo(740, state.surface - 88, 830, state.surface - 52);
  ctx.lineTo(WATER_RIGHT, state.surface - 30);
  ctx.lineTo(WATER_RIGHT, state.surface);
  ctx.closePath();
  ctx.fill();
  const lx = 792;
  const ly = state.surface - 58;
  ctx.fillStyle = "#e8e2d2";
  ctx.fillRect(lx - 9, ly - 64, 18, 64);
  ctx.fillStyle = "#c94f38";
  ctx.fillRect(lx - 9, ly - 48, 18, 12);
  ctx.fillRect(lx - 9, ly - 24, 18, 12);
  ctx.fillStyle = "#24343c";
  ctx.fillRect(lx - 11, ly - 76, 22, 12);
  const beam = 0.5 + 0.5 * Math.sin(time * 0.7);
  ctx.fillStyle = "rgba(255,233,168," + (0.25 + beam * 0.4) + ")";
  ctx.beginPath();
  ctx.arc(lx, ly - 70, 6, 0, Math.PI * 2);
  ctx.fill();
  // Gulls.
  ctx.strokeStyle = "rgba(20,40,48,0.8)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const gx = ((time * (14 + i * 4) + i * 230) % 980) - 40;
    const gy = 118 + i * 26 + Math.sin(time * 2 + i * 2) * 5;
    const flap = Math.sin(time * 7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(gx - 13, gy + flap);
    ctx.quadraticCurveTo(gx - 4, gy - 4, gx, gy);
    ctx.quadraticCurveTo(gx + 4, gy - 4, gx + 13, gy + flap);
    ctx.stroke();
  }
}

function drawWater(ctx, state, time) {
  const surface = state.surface;
  const grad = ctx.createLinearGradient(0, surface, 0, H);
  grad.addColorStop(0, "#1d7a86");
  grad.addColorStop(0.35, "#155e73");
  grad.addColorStop(0.7, "#0e3d5c");
  grad.addColorStop(1, "#071f38");
  ctx.fillStyle = grad;
  ctx.fillRect(0, surface, WATER_RIGHT, H - surface);
  // Stratum bands + labels; the chosen band glows.
  for (let i = 0; i < 4; i++) {
    const band = stratumBand(i, surface);
    if (i === state.stratum) {
      ctx.fillStyle = "rgba(255,201,77,0.13)";
      ctx.fillRect(0, band.top, WATER_RIGHT, band.bottom - band.top);
      ctx.strokeStyle = "rgba(255,201,77,0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 7]);
      ctx.strokeRect(1, band.top + 1, WATER_RIGHT - 2, band.bottom - band.top - 2);
      ctx.setLineDash([]);
    }
    text(ctx, STRATA[i].name + " " + STRATA[i].sub, WATER_RIGHT - 14, band.top + 22, 15,
      i === state.stratum ? "#ffd98a" : "rgba(210,232,222,0.62)", "right", i === state.stratum);
  }
  // Sun glitter path.
  ctx.fillStyle = "rgba(255,220,150,0.16)";
  for (let i = 0; i < 26; i++) {
    const gx = 300 + ((i * 67 + Math.floor(time * 22)) % 340);
    const gy = surface + 8 + (i % 7) * 13;
    ctx.fillRect(gx, gy, 22 - (i % 5) * 3, 2.5);
  }
  // Surface waves, two sine layers.
  for (const [amp, alpha, speed] of [[4, 0.75, 1.6], [2.5, 0.45, 2.4]]) {
    ctx.beginPath();
    for (let x = 0; x <= WATER_RIGHT; x += 8) {
      const y = surface + Math.sin(x * 0.028 + time * speed) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(220,246,240," + alpha + ")";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  drawReefAndWreck(ctx, state, time);
}

function drawReefAndWreck(ctx, state, time) {
  const surface = state.surface;
  // Coral reef in the reef band, left of centre.
  const reef = stratumBand(1, surface);
  const corals = ["#c96a7a", "#d9905a", "#9a7fc9", "#c95a72"];
  for (let i = 0; i < 11; i++) {
    const cx = 238 + i * 30;
    const base = reef.bottom - 2;
    const sway = Math.sin(time * 1.2 + i * 1.3) * 3;
    ctx.globalAlpha = 0.82;
    ctx.strokeStyle = corals[i % corals.length];
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.quadraticCurveTo(cx + b * 7, base - 16, cx + b * 13 + sway, base - 27 - (i % 3) * 6);
      ctx.stroke();
    }
    ctx.fillStyle = corals[(i + 1) % corals.length];
    ctx.beginPath();
    ctx.arc(cx + sway, base - 30 - (i % 3) * 6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.lineCap = "butt";
  // Seaweed ribbons along the reef edge.
  ctx.strokeStyle = "rgba(63,143,106,0.75)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const cx = 600 + i * 34;
    ctx.beginPath();
    ctx.moveTo(cx, reef.bottom);
    ctx.quadraticCurveTo(cx + Math.sin(time + i * 2) * 10, reef.bottom - 30, cx + Math.sin(time * 1.3 + i) * 14, reef.bottom - 58);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  // The drowned ship in the wreck band.
  const wreck = stratumBand(2, surface);
  ctx.save();
  ctx.translate(560, wreck.bottom - 16);
  ctx.rotate(-0.06);
  ctx.fillStyle = "rgba(16,34,44,0.92)";
  ctx.beginPath();
  ctx.moveTo(-150, 0);
  ctx.lineTo(150, 0);
  ctx.lineTo(112, 34);
  ctx.lineTo(-104, 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-14, -78, 9, 80); // mast
  ctx.beginPath();
  ctx.moveTo(-10, -74);
  ctx.lineTo(58, -30);
  ctx.lineTo(-8, -26);
  ctx.closePath();
  ctx.fillStyle = "rgba(210,220,205,0.28)"; // tattered sail
  ctx.fill();
  ctx.fillStyle = "rgba(255,201,77,0.75)";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(-96 + i * 48, 15, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Abyss glow-plankton + rock teeth on the floor.
  ctx.fillStyle = "rgba(127,216,230,0.8)";
  for (let i = 0; i < 34; i++) {
    const px = (i * 173) % WATER_RIGHT;
    const py = H - 18 - ((i * 61 + Math.floor(time * 9)) % 96);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.4 + i * 1.9));
    ctx.beginPath();
    ctx.arc(px, py, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#081a2c";
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= WATER_RIGHT; x += 72) {
    ctx.lineTo(x + 36, H - 20 - ((x * 7) % 26));
    ctx.lineTo(x + 72, H - 6);
  }
  ctx.lineTo(WATER_RIGHT, H);
  ctx.closePath();
  ctx.fill();
}

function drawAmbientFish(ctx, state) {
  for (const f of state.ambient) {
    const band = stratumBand(f.stratum, state.surface);
    const y = band.top + (band.bottom - band.top) * f.depthFrac + (f.y || 0);
    const known = state.log[f.species.id].count > 0;
    if (known) {
      drawFishShape(ctx, f.x, y, f.species.len * f.scale, f.dir, f.species, 0.82);
    } else {
      drawFishShape(ctx, f.x, y, f.species.len * f.scale, f.dir,
        { body: "rgba(8,28,40,0.72)", belly: "rgba(8,28,40,0.72)", fin: "rgba(8,28,40,0.72)" }, 1);
    }
  }
}

export function rodTip(state) {
  const bend = state.mode === "fight" ? state.fight.tension * 0.5 : state.mode === "aim" ? 6 : 14;
  return { x: 232 + bend * 0.35, y: state.surface - 118 + bend };
}

function drawDockAndAngler(ctx, state, time) {
  const surface = state.surface;
  const deckY = surface - 34;
  // Dock planks + posts.
  ctx.fillStyle = "#5c4630";
  ctx.fillRect(0, deckY, 236, 14);
  ctx.fillStyle = "#6e563c";
  for (let x = 4; x < 232; x += 30) ctx.fillRect(x, deckY + 2, 24, 4);
  ctx.fillStyle = "#46351f";
  for (const px of [26, 108, 196]) ctx.fillRect(px, deckY + 12, 13, H - deckY);
  // Crates, bucket, lantern.
  ctx.fillStyle = "#7a5c38";
  ctx.fillRect(18, deckY - 34, 38, 34);
  ctx.strokeStyle = "#4c3820";
  ctx.strokeRect(18.5, deckY - 33.5, 37, 33);
  ctx.beginPath();
  ctx.moveTo(18, deckY - 34);
  ctx.lineTo(56, deckY);
  ctx.moveTo(56, deckY - 34);
  ctx.lineTo(18, deckY);
  ctx.stroke();
  ctx.fillStyle = "#8a94a0";
  ctx.beginPath();
  ctx.moveTo(74, deckY - 26);
  ctx.lineTo(104, deckY - 26);
  ctx.lineTo(99, deckY);
  ctx.lineTo(79, deckY);
  ctx.closePath();
  ctx.fill();
  if (state.hold.length) {
    const top = state.hold[state.hold.length - 1].species;
    drawFishShape(ctx, 89, deckY - 30, 44, 1, top, 1);
  }
  const flicker = 0.75 + 0.25 * Math.sin(time * 9);
  ctx.fillStyle = "rgba(255,201,77," + flicker + ")";
  ctx.fillRect(208, deckY - 58, 13, 18);
  ctx.strokeStyle = "#2c2114";
  ctx.strokeRect(208.5, deckY - 57.5, 12, 17);
  ctx.fillStyle = "#2c2114";
  ctx.fillRect(213, deckY - 40, 3, 40);

  // Angler: oilskin coat, hat, leaning into the fight.
  const ax = 152;
  const lean = state.mode === "fight" ? -8 - state.fight.tension * 0.12 : 0;
  ctx.save();
  ctx.translate(ax, deckY);
  ctx.rotate(lean * Math.PI / 180);
  ctx.fillStyle = "#24343c"; // legs / boots
  ctx.fillRect(-13, -44, 11, 44);
  ctx.fillRect(4, -44, 11, 44);
  ctx.fillStyle = "#16222a";
  ctx.fillRect(-16, -6, 17, 6);
  ctx.fillRect(3, -6, 17, 6);
  ctx.fillStyle = "#d9a441"; // oilskin coat
  ctx.beginPath();
  ctx.moveTo(-17, -44);
  ctx.lineTo(-13, -96);
  ctx.quadraticCurveTo(0, -104, 14, -96);
  ctx.lineTo(19, -44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#b9822e";
  ctx.fillRect(-16, -58, 34, 7); // belt
  ctx.beginPath(); // head
  ctx.arc(2, -110, 13, 0, Math.PI * 2);
  ctx.fillStyle = "#e0ac82";
  ctx.fill();
  ctx.fillStyle = "#7a4a26"; // beard
  ctx.beginPath();
  ctx.arc(6, -102, 9, 0.2, Math.PI - 0.4);
  ctx.fill();
  ctx.fillStyle = "#8e2c42"; // harbour hat
  ctx.fillRect(-15, -122, 36, 6);
  ctx.fillRect(-8, -136, 22, 15);
  // Arms to the rod grip.
  ctx.strokeStyle = "#d9a441";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(10, -90);
  ctx.lineTo(38, -72);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, -78);
  ctx.lineTo(30, -60);
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.restore();
  // Rod, bent by tension.
  const tip = rodTip(state);
  const grip = { x: ax + 34, y: deckY - 66 };
  ctx.beginPath();
  ctx.moveTo(grip.x - 22, grip.y + 14);
  ctx.quadraticCurveTo(grip.x + 52, grip.y - 46, tip.x, tip.y);
  ctx.strokeStyle = state.gear.rod ? "#3a3f4a" : "#6e4a26";
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.beginPath(); // reel
  ctx.arc(grip.x + 4, grip.y + 8, 9, 0, Math.PI * 2);
  ctx.fillStyle = state.gear.reel ? "#c9a86a" : "#8a94a0";
  ctx.fill();
  ctx.strokeStyle = "#2c343c";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLineAndLure(ctx, state, time) {
  const tip = rodTip(state);
  const mode = state.mode;
  if (mode === "aim") {
    // Casting arc preview to the aim point.
    const aim = state.aim;
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + aim.x) / 2, Math.min(tip.y, aim.y) - 90, aim.x, state.surface);
    ctx.strokeStyle = "rgba(255,243,214,0.75)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(aim.x, state.surface, 13 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffc94d";
    ctx.lineWidth = 3;
    ctx.stroke();
    // Depth ghost: where the lure will sink.
    const band = stratumBand(state.stratum, state.surface);
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.moveTo(aim.x, state.surface);
    ctx.lineTo(aim.x, (band.top + band.bottom) / 2);
    ctx.strokeStyle = "rgba(255,201,77,0.6)";
    ctx.stroke();
    ctx.setLineDash([]);
    drawLure(ctx, aim.x, (band.top + band.bottom) / 2, state, time);
    return;
  }
  if (mode === "cast" || mode === "wait" || mode === "bite") {
    const lure = state.lure;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + lure.x) / 2, Math.min(tip.y, lure.y) + 26, lure.x, lure.y);
    ctx.strokeStyle = "rgba(255,248,228,0.92)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Bobber at the surface above the lure.
    const bobY = state.surface + Math.sin(time * 2.6) * 3 + (mode === "bite" ? 13 : 0);
    ctx.beginPath();
    ctx.moveTo(lure.x, bobY);
    ctx.lineTo(lure.x, lure.y);
    ctx.strokeStyle = "rgba(255,248,228,0.5)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lure.x, bobY, 10, Math.PI, 0);
    ctx.fillStyle = "#e05a4e";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lure.x, bobY, 10, 0, Math.PI);
    ctx.fillStyle = "#f6f0e2";
    ctx.fill();
    ctx.fillStyle = "#2c343c";
    ctx.fillRect(lure.x - 1.5, bobY - 20, 3, 12);
    if (mode === "bite") {
      const pulse = 26 + Math.sin(time * 16) * 7;
      ctx.beginPath();
      ctx.arc(lure.x, bobY, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffc94d";
      ctx.lineWidth = 4;
      ctx.stroke();
      text(ctx, "!", lure.x, bobY - 42, 54, "#ffc94d", "center", true);
    }
    drawLure(ctx, lure.x, lure.y, state, time);
    return;
  }
  if (mode === "fight" || mode === "caught") {
    const f = state.fight;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    const sag = Math.max(0, 46 - f.tension * 0.6);
    ctx.quadraticCurveTo((tip.x + f.x) / 2, (tip.y + f.y) / 2 + sag, f.x - f.species.len * 0.4, f.y);
    ctx.strokeStyle = f.tension > 78 ? "#ff7a5c" : "rgba(255,248,228,0.95)";
    ctx.lineWidth = f.tension > 78 ? 3 : 2.2;
    ctx.stroke();
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle || 0);
    drawFishShape(ctx, 0, 0, f.species.len * (0.8 + f.kg * 0.05), -1, f.species, 1);
    ctx.restore();
    if (f.surge > 0) {
      text(ctx, "SURGE! EASE OFF", f.x, f.y - 58, 26, "#ff9a7a", "center", true);
    }
    drawTensionBar(ctx, state);
  }
}

function drawLure(ctx, x, y, state, time) {
  const glow = state.gear.lure;
  if (glow) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 42);
    g.addColorStop(0, "rgba(127,216,230,0.75)");
    g.addColorStop(1, "rgba(127,216,230,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 44, y - 44, 88, 88);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 3) * 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = glow ? "#7fd8e6" : "#e8c85a";
  ctx.fill();
  ctx.strokeStyle = "#7a5c1e";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath(); // hook
  ctx.arc(11, 7, 6, -0.4, Math.PI * 1.15);
  ctx.strokeStyle = "#d7dee4";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawTensionBar(ctx, state) {
  const f = state.fight;
  const x = 286;
  const y = 96;
  const w = 420;
  panelBox(ctx, x - 14, y - 34, w + 28, 76, "rgba(10,26,24,0.88)");
  text(ctx, f.species.name + "  " + f.kg.toFixed(1) + " kg", x, y - 8, 23, "#f3e5c3", "left", true);
  text(ctx, Math.max(0, f.distance).toFixed(0) + " m", x + w, y - 8, 23, "#bcd4c4", "right", true);
  ctx.fillStyle = "#1c3833";
  ctx.fillRect(x, y + 2, w, 20);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#7fd08c");
  grad.addColorStop(0.62, "#ffc94d");
  grad.addColorStop(0.85, "#ff7a5c");
  grad.addColorStop(1, "#e03a2c");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y + 2, (w * Math.min(100, f.tension)) / 100, 20);
  ctx.strokeStyle = "#c9a86a";
  ctx.strokeRect(x + 0.5, y + 2.5, w - 1, 19);
  text(ctx, "LINE TENSION", x, y + 40, 14, "#9fb8a8", "left", true);
  text(ctx, f.surge > 0 ? "release!" : "hold to reel", x + w, y + 40, 15,
    f.surge > 0 ? "#ff9a7a" : "#bcd4c4", "right", true);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSidePanel(ctx, state, time) {
  ctx.fillStyle = "#0c1f1b";
  ctx.fillRect(PANEL_X, 64, W - PANEL_X, H - 64);
  ctx.fillStyle = "#c9a86a";
  ctx.fillRect(PANEL_X, 64, 3, H - 64);
  const x = PANEL_X + 20;
  const w = W - PANEL_X - 40;

  text(ctx, "TIDE CLOCK", x, 94, 19, "#f3e5c3", "left", true);
  text(ctx, tideLabel(state.phase), x + w, 94, 19, "#ffc94d", "right", true);
  const bandSpecies = SPECIES.filter((s) => s.stratum === state.stratum);
  drawTideDial(ctx, x + 74, 178, 56, state.phase, bandSpecies, inTideWindow);
  // Legend: which fish bite now at this depth.
  bandSpecies.forEach((s, i) => {
    const ly = 138 + i * 42;
    const biting = inTideWindow(s, state.phase);
    drawFishShape(ctx, x + 176, ly - 6, 46, 1, s, biting ? 1 : 0.32);
    text(ctx, s.name, x + 206, ly, 17, biting ? "#f3e5c3" : "#7d9a8a", "left", biting);
    text(ctx, biting ? "BITING NOW" : "waiting on tide", x + 206, ly + 19, 13,
      biting ? "#7fd08c" : "#5f7f70", "left", biting);
  });

  text(ctx, "SONAR — W/S DEPTH", x, 282, 19, "#f3e5c3", "left", true);
  text(ctx, STRATA[state.stratum].name, x + w, 282, 19, "#ffc94d", "right", true);
  drawSonarStrip(ctx, x, 294, w, 216, state.stratum, state.ambient, time, state.log);

  // Ledger mini-panel: hold, value, last sales.
  const ly = 528;
  panelBox(ctx, x, ly, w, 168, "#10231f");
  text(ctx, "THE LEDGER", x + 14, ly + 30, 19, "#f3e5c3", "left", true);
  text(ctx, state.coins + " coins", x + w - 14, ly + 30, 20, "#ffc94d", "right", true);
  text(ctx, "Hold: " + state.hold.length + " fish · worth ~" + holdValue(state),
    x + 14, ly + 58, 17, "#bcd4c4", "left", false);
  text(ctx, "Market ×" + state.market.toFixed(2) + " " + marketMood(state.market),
    x + 14, ly + 82, 17, state.market >= 1.15 ? "#7fd08c" : "#bcd4c4", "left", state.market >= 1.15);
  if (state.ledger.length) {
    state.ledger.slice(0, 2).forEach((row, i) => {
      text(ctx, "sold " + row.name + " " + row.kg.toFixed(1) + "kg", x + 14, ly + 108 + i * 22, 15, "#9fb8a8");
      text(ctx, "+" + row.price, x + w - 14, ly + 108 + i * 22, 15, "#7fd08c", "right", true);
    });
  } else {
    text(ctx, "No sales yet — B opens the auction.", x + 14, ly + 108, 15, "#9fb8a8");
  }
  text(ctx, "[B] Auction   [L] Logbook " + discoveredCount(state.log) + "/12",
    x + w / 2, ly + 156, 16, "#d9e6dd", "center", true);
}

function drawHud(ctx, state) {
  ctx.fillStyle = "#0a1a17";
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = "#c9a86a";
  ctx.fillRect(0, 62, W, 2);
  text(ctx, "⚓ TIDE LEDGER", 20, 42, 30, "#f3e5c3", "left", true);
  const items = [
    ["CAUGHT", String(state.catches)],
    ["LEDGER", state.ledgerTotal + " coins"],
    ["HOLD", state.hold.length + " fish"],
    ["DAY", dayClock(state.dayTime) + " " + dayPhase(state.dayTime)],
    ["TIDE", tideLabel(state.phase)],
  ];
  let x = 330;
  for (const [label, value] of items) {
    text(ctx, label, x, 24, 13, "#7d9a8a", "left", true);
    text(ctx, value, x, 50, 22, "#eaf4ec", "left", true);
    x += label === "DAY" ? 210 : 158;
  }
}

function drawBanner(ctx, state, time) {
  if (state.overlay !== "none") return;
  if (state.caughtCard && state.caughtCard.until > time) {
    const c = state.caughtCard;
    const x = 246;
    const y = 470;
    panelBox(ctx, x, y, 420, 132, "rgba(10,26,24,0.94)");
    ctx.strokeStyle = RARITY_COLOR[c.species.rarity];
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1, y + 1, 418, 130);
    drawFishShape(ctx, x + 92, y + 56, Math.min(140, c.species.len), 1, c.species, 1);
    text(ctx, c.isNew ? "NEW SPECIES!" : "CAUGHT!", x + 182, y + 40, 24,
      c.isNew ? "#ffc94d" : "#7fd08c", "left", true);
    text(ctx, c.species.name, x + 182, y + 70, 26, "#f3e5c3", "left", true);
    text(ctx, c.kg.toFixed(1) + " kg · " + "★".repeat(c.species.rarity) + " " + RARITY[c.species.rarity],
      x + 182, y + 96, 18, RARITY_COLOR[c.species.rarity], "left", false);
    text(ctx, "in the hold — sell at the auction [B]", x + 182, y + 120, 15, "#9fb8a8");
    return;
  }
  if (state.message && state.messageUntil > time) {
    ctx.font = "bold 26px Georgia, serif";
    const w = ctx.measureText(state.message).width + 44;
    panelBox(ctx, (WATER_RIGHT - w) / 2, 84, w, 48, "rgba(10,26,24,0.9)");
    text(ctx, state.message, WATER_RIGHT / 2, 117, 26, "#f3e5c3", "center", true);
    return;
  }
  const prompts = {
    aim: "Aim with mouse · W/S depth · CLICK to cast",
    cast: "…",
    wait: "Watch the bobber — hook on the dunk!",
    bite: "NOW! CLICK / SPACE to hook!",
    fight: "Hold to reel · release on SURGE · don't let it go slack",
    caught: "",
  };
  const prompt = prompts[state.mode];
  if (prompt) {
    ctx.font = "bold 21px Georgia, serif";
    const w = ctx.measureText(prompt).width + 40;
    panelBox(ctx, (WATER_RIGHT - w) / 2, H - 54, w, 42, "rgba(10,26,24,0.82)");
    text(ctx, prompt, WATER_RIGHT / 2, H - 26, 21, "#eaf4ec", "center", true);
  }
}

function button(ctx, state, id, x, y, w, h, label, opts) {
  const o = opts || {};
  ctx.fillStyle = o.disabled ? "#22332e" : o.primary ? "#b9822e" : "#1d4038";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = o.disabled ? "#33473f" : "#c9a86a";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  text(ctx, label, x + w / 2, y + h / 2 + 7, o.size || 18,
    o.disabled ? "#6d8578" : "#f6ecd4", "center", true);
  if (!o.disabled) state.buttons.push({ id, x, y, w, h });
}

function drawAuction(ctx, state) {
  const x = 24;
  const y = 84;
  const w = 1232;
  const h = 612;
  ctx.fillStyle = "rgba(8,22,20,1)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  text(ctx, "DAWN AUCTION", x + 28, y + 50, 36, "#f3e5c3", "left", true);
  text(ctx, "rarity × weight × freshness × market — hold and the ticker moves, the fish fades",
    x + 28, y + 80, 18, "#bcd4c4");
  text(ctx, state.coins + " coins", x + w - 28, y + 50, 30, "#ffc94d", "right", true);

  // Market ticker + sparkline, top right.
  const tx = x + 700;
  panelBox(ctx, tx, y + 96, 504, 118, "#0d201c");
  text(ctx, "MARKET ×" + state.market.toFixed(2), tx + 18, y + 132, 30,
    state.market >= 1.15 ? "#7fd08c" : "#f3e5c3", "left", true);
  text(ctx, marketMood(state.market), tx + 486, y + 132, 20, "#ffc94d", "right", true);
  const hist = state.marketHistory;
  if (hist.length > 1) {
    ctx.beginPath();
    hist.forEach((v, i) => {
      const px = tx + 18 + (i / 139) * 468;
      const py = y + 200 - ((v - 0.5) / 1.45) * 52;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = "#7fd8e6";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  text(ctx, "ticker — every second you hold is a bet", tx + 18, y + 206, 14, "#7d9a8a");

  // Hold list, left.
  text(ctx, "IN THE HOLD (" + state.hold.length + ")", x + 28, y + 122, 20, "#f3e5c3", "left", true);
  if (!state.hold.length) {
    text(ctx, "Empty. The auctioneer stares at the harbour.", x + 28, y + 162, 19, "#9fb8a8");
    text(ctx, "Catch something, then come back while it's fresh.", x + 28, y + 190, 19, "#9fb8a8");
  }
  state.hold.slice(0, 6).forEach((fish, i) => {
    const ry = y + 138 + i * 66;
    panelBox(ctx, x + 28, ry, 640, 58, "#122a25");
    drawFishShape(ctx, x + 92, ry + 29, Math.min(96, fish.species.len), 1, fish.species, 1);
    text(ctx, fish.species.name, x + 152, ry + 26, 21, "#f3e5c3", "left", true);
    text(ctx, fish.kg.toFixed(1) + " kg · " + "★".repeat(fish.species.rarity) + " " + RARITY[fish.species.rarity],
      x + 152, ry + 49, 15, RARITY_COLOR[fish.species.rarity]);
    const fresh = freshnessOf(fish, state.dayTime, state.gear.ice);
    text(ctx, "fresh", x + 392, ry + 22, 13, "#7d9a8a");
    ctx.fillStyle = "#1c3833";
    ctx.fillRect(x + 392, ry + 28, 104, 12);
    ctx.fillStyle = fresh > 0.65 ? "#7fd08c" : fresh > 0.4 ? "#ffc94d" : "#ff7a5c";
    ctx.fillRect(x + 392, ry + 28, 104 * fresh, 12);
    const price = fishPrice(fish, state.dayTime, state.market, state.gear.ice);
    text(ctx, price + " c", x + 556, ry + 38, 24, "#ffc94d", "right", true);
    button(ctx, state, "sell:" + i, x + 568, ry + 10, 88, 38, "SELL", { primary: true });
  });
  if (state.hold.length > 6) {
    text(ctx, "+ " + (state.hold.length - 6) + " more in the hold — SELL ALL clears them",
      x + 28, y + 138 + 6 * 66 + 6, 16, "#9fb8a8");
  }

  // Gear shop, right under ticker.
  text(ctx, "CHANDLERY — GEAR", tx, y + 252, 20, "#f3e5c3", "left", true);
  GEAR.forEach((item, i) => {
    const gy = y + 266 + i * 62;
    const owned = state.gear[item.id];
    panelBox(ctx, tx, gy, 504, 54, owned ? "#173528" : "#122a25");
    text(ctx, item.name, tx + 16, gy + 24, 20, owned ? "#7fd08c" : "#f3e5c3", "left", true);
    text(ctx, item.blurb, tx + 16, gy + 45, 15, "#9fb8a8");
    if (owned) {
      text(ctx, "OWNED", tx + 486, gy + 34, 18, "#7fd08c", "right", true);
    } else {
      button(ctx, state, "buy:" + item.id, tx + 386, gy + 8, 100, 38,
        item.price + " c", { disabled: state.coins < item.price });
    }
  });

  // Ledger rows, bottom left.
  const ly = y + h - 118;
  text(ctx, "LEDGER — SALES", x + 28, ly, 18, "#f3e5c3", "left", true);
  if (!state.ledger.length) text(ctx, "No sales inked yet today.", x + 28, ly + 28, 16, "#9fb8a8");
  state.ledger.slice(0, 3).forEach((row, i) => {
    text(ctx, row.name + " " + row.kg.toFixed(1) + "kg (" + row.rarity + ")",
      x + 28, ly + 28 + i * 24, 16, "#bcd4c4");
    text(ctx, "+" + row.price + " coins", x + 420, ly + 28 + i * 24, 16, "#7fd08c", "right", true);
  });
  text(ctx, "Day total " + state.ledgerTotal + " coins", x + 28, ly + 100, 18, "#ffc94d", "left", true);

  button(ctx, state, "sellall", tx, y + h - 74, 240, 50, "SELL ALL", { primary: true, size: 21, disabled: !state.hold.length });
  button(ctx, state, "close", tx + 264, y + h - 74, 240, 50, "HOLD & FISH [B]", { size: 20 });
}

function drawDayEnd(ctx, state) {
  const x = 290;
  const y = 150;
  const w = 700;
  const h = 440;
  ctx.fillStyle = "rgba(8,22,20,1)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  text(ctx, "THE DAY IS INKED", x + w / 2, y + 64, 40, "#f3e5c3", "center", true);
  const rows = [
    ["Fish caught", String(state.catches)],
    ["Species in logbook", discoveredCount(state.log) + " / 12"],
    ["Ledger total (score)", state.ledgerTotal + " coins"],
    ["Coins in purse", state.coins + " coins"],
    ["Still in hold", state.hold.length + " fish (~" + holdValue(state) + " c unsold)"],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, x + 70, y + 130 + i * 46, 23, "#bcd4c4");
    text(ctx, value, x + w - 70, y + 130 + i * 46, 25, "#f3e5c3", "right", true);
  });
  const verdict = state.ledgerTotal >= 900 ? "The harbour book bows to you."
    : state.ledgerTotal >= 450 ? "A fine day's ink."
    : state.ledgerTotal >= 180 ? "Honest work. The tide owes you one."
    : "The fish kept their secrets today.";
  text(ctx, verdict, x + w / 2, y + 382, 21, "#ffc94d", "center", false);
  button(ctx, state, "restart", x + w / 2 - 150, y + h - 58, 300, 46, "NEW DAWN [R]", { primary: true, size: 21 });
}
