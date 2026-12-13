// sonar.js — the depth strata. The water column is four bands; the sonar
// strip in the side panel mirrors them with pings, and ambient fish swim
// their own stratum so the chosen depth always reads at a glance.

import { SPECIES, STRATA } from "./species.js";

export const WATER_LEFT = 0;
export const WATER_RIGHT = 872;
export const WATER_BOTTOM = 720;

// Stratum band edges as fractions of the water column below the surface.
const EDGES = [0, 0.24, 0.5, 0.76, 1];

export function stratumBand(stratum, surface) {
  const depth = WATER_BOTTOM - surface;
  return {
    top: surface + EDGES[stratum] * depth,
    bottom: surface + EDGES[stratum + 1] * depth,
  };
}

export function stratumMidY(stratum, surface) {
  const band = stratumBand(stratum, surface);
  return (band.top + band.bottom) / 2;
}

// Ambient swimmers: two per stratum, drifting with a sine wiggle.
export function makeAmbient(rand) {
  const fish = [];
  for (let stratum = 0; stratum < 4; stratum++) {
    const species = SPECIES.filter((s) => s.stratum === stratum);
    for (let i = 0; i < 3; i++) {
      fish.push({
        species: species[i % species.length],
        stratum,
        x: 120 + rand() * 680,
        dir: rand() < 0.5 ? -1 : 1,
        speed: 14 + rand() * 22,
        wobble: rand() * Math.PI * 2,
        depthFrac: 0.25 + rand() * 0.5,
        scale: 0.55 + rand() * 0.5,
      });
    }
  }
  return fish;
}

export function updateAmbient(fish, dt, time) {
  for (const f of fish) {
    f.x += f.dir * f.speed * dt;
    if (f.x > WATER_RIGHT - 70) f.dir = -1;
    if (f.x < 90) f.dir = 1;
    f.y = Math.sin(time * 0.9 + f.wobble) * 7;
  }
}

// The sonar strip: four stacked bands with labels, species silhouettes as
// pings, and a bright frame on the stratum the lure will sink to.
export function drawSonarStrip(ctx, x, y, w, h, chosen, ambient, time, discovered) {
  const bandH = h / 4;
  ctx.save();
  ctx.fillStyle = "#0a1a24";
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  for (let i = 0; i < 4; i++) {
    const top = y + i * bandH;
    ctx.fillStyle = STRATA[i].color;
    ctx.globalAlpha = i === chosen ? 0.95 : 0.55;
    ctx.fillRect(x, top, w, bandH - 2);
    ctx.globalAlpha = 1;
    if (i === chosen) {
      ctx.strokeStyle = "#ffc94d";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, top + 1, w - 2, bandH - 4);
    }
    ctx.fillStyle = "#eaf4ec";
    ctx.font = "bold 15px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(STRATA[i].name, x + 10, top + 22);
    ctx.font = "12px Georgia, serif";
    ctx.fillStyle = "#bcd4c4";
    ctx.fillText(STRATA[i].sub, x + 10, top + 39);
    // Species pings in this stratum.
    const here = SPECIES.filter((s) => s.stratum === i);
    here.forEach((s, j) => {
      const px = x + w - 118 + j * 38;
      const py = top + bandH / 2 + Math.sin(time * 1.6 + j * 2.1 + i) * 4;
      const known = discovered[s.id] && discovered[s.id].count > 0;
      drawFishSilhouette(ctx, px, py, 30, 1, known ? s.body : "rgba(6,20,28,0.75)", known ? s.fin : "rgba(6,20,28,0.75)");
    });
  }
  // Sweep line, sonar style.
  const sweep = ((time * 0.14) % 1) * w;
  const grad = ctx.createLinearGradient(x + sweep - 46, 0, x + sweep, 0);
  grad.addColorStop(0, "rgba(127,216,230,0)");
  grad.addColorStop(1, "rgba(127,216,230,0.28)");
  ctx.fillStyle = grad;
  ctx.fillRect(x + Math.max(0, sweep - 46), y, Math.min(46, sweep), h);
  ctx.restore();
}

// One fish shape, reused everywhere: body ellipse, tail fan, fin, eye, gill.
// dir = 1 faces right, -1 faces left. len is nose-to-tail in pixels.
export function drawFishShape(ctx, x, y, len, dir, species, alpha) {
  const h = len * 0.34;
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  // Tail
  ctx.beginPath();
  ctx.moveTo(-len * 0.38, 0);
  ctx.lineTo(-len * 0.62, -h * 0.72);
  ctx.quadraticCurveTo(-len * 0.5, 0, -len * 0.62, h * 0.72);
  ctx.closePath();
  ctx.fillStyle = species.fin;
  ctx.fill();
  // Body
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.62, species.body);
  grad.addColorStop(1, species.belly);
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.46, h / 2, 0, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  // Dorsal fin
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -h * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.95, len * 0.18, -h * 0.4);
  ctx.closePath();
  ctx.fillStyle = species.fin;
  ctx.fill();
  // Pectoral fin
  ctx.beginPath();
  ctx.ellipse(len * 0.08, h * 0.18, len * 0.13, h * 0.16, 0.6, 0, Math.PI * 2);
  ctx.fillStyle = species.fin;
  ctx.globalAlpha *= 0.85;
  ctx.fill();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  // Gill curve + eye + mouth
  ctx.beginPath();
  ctx.arc(len * 0.22, 0, h * 0.34, -1.1, 1.1);
  ctx.strokeStyle = "rgba(10,30,36,0.45)";
  ctx.lineWidth = Math.max(1.5, len * 0.02);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(len * 0.32, -h * 0.12, Math.max(2, len * 0.045), 0, Math.PI * 2);
  ctx.fillStyle = "#10222b";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(len * 0.335, -h * 0.16, Math.max(0.8, len * 0.016), 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
}

export function drawFishSilhouette(ctx, x, y, len, dir, bodyColor, finColor) {
  drawFishShape(ctx, x, y, len, dir, { body: bodyColor, belly: bodyColor, fin: finColor }, 1);
}
