// species.js — the twelve fish of the harbour, three per sonar stratum.
// Each species bites only inside its tide window (phase 0..1 on the tide dial),
// lives in one depth stratum, and carries a rarity that prices the dawn auction.

export const STRATA = [
  { name: "SURFACE", sub: "0–6 m", color: "#1d6f7a" },
  { name: "REEF", sub: "6–18 m", color: "#175a6e" },
  { name: "WRECK", sub: "18–40 m", color: "#123f5c" },
  { name: "ABYSS", sub: "40 m +", color: "#0a2742" },
];

export const RARITY = ["", "Common", "Uncommon", "Rare", "Epic", "Legendary"];
export const RARITY_COLOR = ["", "#b9c9bd", "#7fd08c", "#5ec8e6", "#c792ff", "#ffc94d"];

export const SPECIES = [
  // Surface — fast, cheap, honest.
  { id: "sprat", name: "Silver Sprat", stratum: 0, tide: [0.05, 0.45], rarity: 1, base: 6, kg: [0.2, 0.8], fight: 0.35, body: "#c7d8dc", belly: "#eef6f2", fin: "#7fa8ad", len: 46, note: "Schools at first light." },
  { id: "mackerel", name: "Ember Mackerel", stratum: 0, tide: [0.3, 0.7], rarity: 2, base: 14, kg: [0.6, 1.8], fight: 0.55, body: "#e07840", belly: "#f6d9a8", fin: "#a64b24", len: 62, note: "Stripes like cooling coals." },
  { id: "koi", name: "Glassfin Koi", stratum: 0, tide: [0.55, 0.9], rarity: 3, base: 34, kg: [1.2, 3.4], fight: 0.7, body: "#f2b8c6", belly: "#fff0f3", fin: "#e58aa5", len: 74, note: "Fins you can read through." },
  // Reef — colour and teeth.
  { id: "parrot", name: "Parrot Wrasse", stratum: 1, tide: [0.1, 0.5], rarity: 2, base: 18, kg: [0.8, 2.6], fight: 0.6, body: "#2fbfa0", belly: "#b8f0d8", fin: "#1d7f73", len: 68, note: "Crunches coral, grins about it." },
  { id: "lion", name: "Lionfish", stratum: 1, tide: [0.45, 0.85], rarity: 3, base: 42, kg: [0.5, 1.6], fight: 0.65, body: "#c94f38", belly: "#f3d9b8", fin: "#7e2a1c", len: 60, note: "Handle with tongs and respect." },
  { id: "turtle", name: "Reef Snapper", stratum: 1, tide: [0.7, 0.15], rarity: 3, base: 48, kg: [2.0, 6.5], fight: 0.95, body: "#d94f6a", belly: "#f7cdd4", fin: "#8e2c42", len: 88, note: "Old, red, and entirely unbothered." },
  // Wreck — things that moved into the drowned ship.
  { id: "eel", name: "Wreck Eel", stratum: 2, tide: [0.0, 0.35], rarity: 3, base: 38, kg: [1.5, 5.0], fight: 1.05, body: "#5a7d4f", belly: "#cfe0b8", fin: "#37512f", len: 110, note: "Long as a mooring rope." },
  { id: "grouper", name: "Bell Grouper", stratum: 2, tide: [0.35, 0.75], rarity: 4, base: 55, kg: [4.0, 12.0], fight: 1.3, body: "#8a6d3b", belly: "#e3d3a8", fin: "#5c4722", len: 104, note: "Swallowed the ship's bell, allegedly." },
  { id: "ghost", name: "Ghost Cod", stratum: 2, tide: [0.75, 0.2], rarity: 4, base: 65, kg: [2.5, 7.0], fight: 1.15, body: "#dfe9e4", belly: "#ffffff", fin: "#9db8ad", len: 92, note: "Pale as a sail at midnight." },
  // Abyss — the ledger's dark pages.
  { id: "lantern", name: "Lanternfish", stratum: 3, tide: [0.15, 0.55], rarity: 4, base: 55, kg: [0.4, 1.4], fight: 0.8, body: "#2c4a7c", belly: "#7fd8e6", fin: "#16294a", len: 58, note: "Carries its own harbour light." },
  { id: "oarfish", name: "Silver Oarfish", stratum: 3, tide: [0.5, 0.9], rarity: 5, base: 90, kg: [6.0, 18.0], fight: 1.55, body: "#b9cdd6", belly: "#eef6f8", fin: "#e05a4e", len: 150, note: "A ribbon the sea keeps losing." },
  { id: "leviathan", name: "Ledger Leviathan", stratum: 3, tide: [0.82, 0.12], rarity: 5, base: 130, kg: [10.0, 30.0], fight: 1.9, body: "#3d2c5c", belly: "#8a76c9", fin: "#ffc94d", len: 168, note: "Every harbour book ends with it." },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id);
}

// Is tide phase p inside a species' bite window? Windows may wrap past 1.
export function inTideWindow(species, phase) {
  const [a, b] = species.tide;
  if (a <= b) return phase >= a && phase <= b;
  return phase >= a || phase <= b;
}

// Which species can bite right now at this stratum? In-window fish are
// three times as likely; out-of-window fish almost never take the lure.
export function bitePool(stratum, phase, glowLure) {
  const pool = [];
  for (const s of SPECIES) {
    if (s.stratum !== stratum) continue;
    let w = inTideWindow(s, phase) ? 3 : 0.25;
    if (glowLure && stratum === 3) w *= 1.8;
    w /= s.rarity;
    pool.push({ species: s, weight: w });
  }
  return pool;
}

export function pickSpecies(stratum, phase, glowLure, rand) {
  const pool = bitePool(stratum, phase, glowLure);
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  let roll = rand() * total;
  for (const p of pool) {
    roll -= p.weight;
    if (roll <= 0) return p.species;
  }
  return pool[pool.length - 1].species;
}

export function rollWeight(species, rand) {
  const [lo, hi] = species.kg;
  const skew = Math.pow(rand(), 1.6); // big fish are earned, not given
  return Math.round((lo + (hi - lo) * skew) * 10) / 10;
}
