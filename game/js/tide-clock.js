// tide-clock.js — one tide cycle drives the water level, the dial in the
// side panel, and every species' bite window. Phase 0 = low water slack.

export const TIDE_CYCLE_SEC = 72; // a full turn of the dial
export const DAY_SEC = 300; // dawn to dusk at the harbour

export function tidePhase(dayTime) {
  return ((dayTime / TIDE_CYCLE_SEC) % 1 + 1) % 1;
}

// Water level -1 (low) .. +1 (high). Phase 0.25 is high water.
export function tideLevel(phase) {
  return Math.cos((phase - 0.25) * Math.PI * 2);
}

export function tideLabel(phase) {
  if (phase < 0.12 || phase >= 0.88) return "LOW SLACK";
  if (phase < 0.38) return "RISING ▲";
  if (phase < 0.62) return "HIGH WATER";
  return "FALLING ▼";
}

// Pixel y of the surface for a phase: high tide climbs the harbour wall.
export function surfaceY(phase) {
  const level = Math.cos((phase - 0.25) * Math.PI * 2); // +1 at phase .25
  return 292 - level * 34;
}

export function dayClock(dayTime) {
  const frac = Math.min(1, dayTime / DAY_SEC);
  const minutes = 5 * 60 + frac * 14 * 60; // 05:00 dawn .. 19:00 dusk
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

export function dayPhase(dayTime) {
  const f = dayTime / DAY_SEC;
  if (f < 0.12) return "DAWN";
  if (f < 0.45) return "MORNING";
  if (f < 0.7) return "AFTERNOON";
  if (f < 0.92) return "GOLDEN HOUR";
  return "DUSK";
}

// Sky colours lerp through the day: [top, horizon] pairs per stop.
const SKY_STOPS = [
  { at: 0.0, top: "#2b3a67", horizon: "#f2a65a" },
  { at: 0.18, top: "#3d7ca8", horizon: "#bfe3e0" },
  { at: 0.55, top: "#2e6da4", horizon: "#a8d8dc" },
  { at: 0.82, top: "#4a4a7c", horizon: "#f28c5a" },
  { at: 1.0, top: "#1d2440", horizon: "#c96a4a" },
];

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return "rgb(" + mixed.join(",") + ")";
}

export function skyColors(dayTime) {
  const f = Math.min(1, Math.max(0, dayTime / DAY_SEC));
  for (let i = 1; i < SKY_STOPS.length; i++) {
    if (f <= SKY_STOPS[i].at) {
      const a = SKY_STOPS[i - 1];
      const b = SKY_STOPS[i];
      const t = (f - a.at) / (b.at - a.at);
      return { top: hexLerp(a.top, b.top, t), horizon: hexLerp(a.horizon, b.horizon, t) };
    }
  }
  const last = SKY_STOPS[SKY_STOPS.length - 1];
  return { top: last.top, horizon: last.horizon };
}

// Draw the tide dial: a ring with every species' bite-window band for the
// selected stratum, and a needle at the current phase.
export function drawTideDial(ctx, cx, cy, radius, phase, bandSpecies, inWindowFn) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = "#10231f";
  ctx.fill();
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Base ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "#274b42";
  ctx.lineWidth = 13;
  ctx.stroke();

  // Bite-window bands, one arc per species in the chosen stratum.
  bandSpecies.forEach((s, i) => {
    const r = radius - 10 + i * 10; // three concentric bite-window bands
    const [a, b] = s.tide;
    ctx.beginPath();
    ctx.arc(cx, cy, r, phaseAngle(a), phaseAngle(b), false);
    ctx.strokeStyle = s.body;
    ctx.globalAlpha = inWindowFn(s, phase) ? 0.98 : 0.38;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

  // Cardinal labels: LOW at top, HIGH at bottom of the turn.
  ctx.fillStyle = "#d9e6dd";
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("LOW", cx, cy - radius - 12);
  ctx.fillText("HIGH", cx, cy + radius + 20);

  // Needle
  const ang = phaseAngle(phase);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * (radius - 4), cy + Math.sin(ang) * (radius - 4));
  ctx.strokeStyle = "#ffc94d";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffc94d";
  ctx.fill();
  ctx.restore();
}

export function phaseAngle(phase) {
  return -Math.PI / 2 + phase * Math.PI * 2;
}
