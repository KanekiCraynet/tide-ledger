// logbook.js — the species grid. Every catch is inked in with the tide and
// depth it was caught at; undiscovered fish stay as harbour rumours.

import { SPECIES, STRATA, RARITY, RARITY_COLOR } from "./species.js";
import { drawFishShape } from "./sonar.js";
import { tideLabel } from "./tide-clock.js";

export function emptyLogbook() {
  const log = {};
  for (const s of SPECIES) log[s.id] = { count: 0, bestKg: 0, tidePhase: null, stratum: null };
  return log;
}

export function recordCatch(log, species, kg, phase) {
  const entry = log[species.id];
  const isNew = entry.count === 0;
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, kg);
  entry.tidePhase = phase;
  entry.stratum = species.stratum;
  return isNew;
}

export function discoveredCount(log) {
  return SPECIES.filter((s) => log[s.id].count > 0).length;
}

function tideWindowText(species) {
  const names = ["LOW", "RISING", "HIGH", "FALLING"];
  const a = names[Math.floor(species.tide[0] * 4) % 4];
  const b = names[Math.floor(species.tide[1] * 4) % 4];
  return a + "→" + b;
}

// Full-panel logbook overlay: 4 columns (one per stratum) x 3 species.
export function drawLogbook(ctx, state, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "rgba(8,22,20,1)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

  ctx.textAlign = "left";
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText("HARBOUR LOGBOOK", x + 28, y + 48);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = "#bcd4c4";
  ctx.fillText(
    discoveredCount(state.log) + " / " + SPECIES.length + " species inked  ·  " +
      state.catches + " caught today  ·  ledger " + state.ledgerTotal + " coins",
    x + 28, y + 78,
  );

  const colW = (w - 56 - 30) / 4;
  const rowH = (h - 176) / 3;
  for (let stratum = 0; stratum < 4; stratum++) {
    const cx = x + 28 + stratum * (colW + 10);
    ctx.fillStyle = STRATA[stratum].color;
    ctx.fillRect(cx, y + 96, colW, 30);
    ctx.fillStyle = "#eaf4ec";
    ctx.font = "bold 17px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(STRATA[stratum].name + "  " + STRATA[stratum].sub, cx + colW / 2, y + 117);
    const here = SPECIES.filter((s) => s.stratum === stratum);
    here.forEach((s, row) => {
      const cy = y + 136 + row * rowH;
      const entry = state.log[s.id];
      const known = entry.count > 0;
      ctx.fillStyle = known ? "#14302a" : "#0d201c";
      ctx.fillRect(cx, cy, colW, rowH - 10);
      ctx.strokeStyle = known ? RARITY_COLOR[s.rarity] : "#274b42";
      ctx.lineWidth = known ? 2 : 1;
      ctx.strokeRect(cx + 0.5, cy + 0.5, colW - 1, rowH - 11);
      if (known) {
        drawFishShape(ctx, cx + colW / 2, cy + 34, Math.min(120, s.len), 1, s, 1);
      } else {
        drawFishShape(ctx, cx + colW / 2, cy + 34, Math.min(120, s.len), 1,
          { body: "#1c3833", belly: "#1c3833", fin: "#142a26" }, 1);
        ctx.fillStyle = "#5f7f70";
        ctx.font = "bold 30px Georgia, serif";
        ctx.fillText("?", cx + colW / 2, cy + 44);
      }
      ctx.fillStyle = known ? "#f3e5c3" : "#7d9a8a";
      ctx.font = "bold 18px Georgia, serif";
      ctx.fillText(known ? s.name : "— rumour —", cx + colW / 2, cy + 70);
      ctx.font = "15px Georgia, serif";
      ctx.fillStyle = RARITY_COLOR[s.rarity];
      ctx.fillText("★".repeat(s.rarity) + " " + RARITY[s.rarity], cx + colW / 2, cy + 89);
      ctx.fillStyle = "#bcd4c4";
      if (known) {
        ctx.fillText("best " + entry.bestKg.toFixed(1) + " kg · ×" + entry.count, cx + colW / 2, cy + 108);
        ctx.fillText("tide " + tideWindowText(s) + " · " + STRATA[s.stratum].name, cx + colW / 2, cy + 126);
      } else {
        ctx.fillText("bites " + tideWindowText(s), cx + colW / 2, cy + 108);
        ctx.fillText(s.note, cx + colW / 2, cy + 126);
      }
    });
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#9fb8a8";
  ctx.font = "16px Georgia, serif";
  ctx.fillText("L or click to close · fish bite hardest inside their tide window", x + w / 2, y + h - 14);
  ctx.restore();
}

export { tideLabel };
