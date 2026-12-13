// auction.js — the dawn auction. A fish is worth rarity x weight, decays
// as it loses freshness in the hold, and rides a market ticker that wanders
// while you decide: sell now, or hold and gamble on the next tick.

import { RARITY } from "./species.js";

export const GEAR = [
  { id: "rod", name: "Carbon Rod", price: 120, blurb: "Tension rises 35% slower. Forgiving." },
  { id: "lure", name: "Glow Lure", price: 90, blurb: "Abyss fish bite far more often." },
  { id: "ice", name: "Ice Hold", price: 80, blurb: "Freshness decays half as fast." },
  { id: "reel", name: "Brass Reel", price: 150, blurb: "Reel in 40% faster, same tension." },
];

export function freshnessOf(fish, now, iceHold) {
  const age = Math.max(0, now - fish.caughtAt);
  const halfLife = iceHold ? 240 : 120;
  return Math.max(0.25, Math.pow(0.5, age / halfLife));
}

export function fishPrice(fish, now, market, iceHold) {
  const rarityMul = [0, 1, 1.35, 1.9, 2.7, 3.8][fish.species.rarity];
  const fresh = freshnessOf(fish, now, iceHold);
  return Math.max(1, Math.round(fish.species.base * rarityMul * (0.6 + Math.sqrt(fish.kg) * 0.45) * fresh * market));
}

export function holdValue(state) {
  return state.hold.reduce(
    (sum, f) => sum + fishPrice(f, state.dayTime, state.market, state.gear.ice),
    0,
  );
}

// The ticker: a slow random walk with momentum, clamped to a sane band.
export function tickMarket(state, dt, rand) {
  state.marketDrift += (rand() - 0.5) * 0.05 * dt;
  state.marketDrift *= Math.pow(0.4, dt);
  state.market += state.marketDrift * dt + Math.sin(state.dayTime * 0.11) * 0.008 * dt;
  state.market = Math.min(1.85, Math.max(0.55, state.market));
  state.marketHistory.push(state.market);
  if (state.marketHistory.length > 140) state.marketHistory.shift();
}

export function marketMood(market) {
  if (market >= 1.45) return "FEVER — sell!";
  if (market >= 1.15) return "Strong";
  if (market >= 0.9) return "Fair";
  if (market >= 0.7) return "Soft";
  return "Dead — hold if you can";
}

export function sellFish(state, index) {
  const fish = state.hold[index];
  if (!fish) return null;
  const price = fishPrice(fish, state.dayTime, state.market, state.gear.ice);
  state.hold.splice(index, 1);
  state.coins += price;
  state.ledgerTotal += price;
  const row = {
    name: fish.species.name,
    kg: fish.kg,
    rarity: RARITY[fish.species.rarity],
    price,
    at: state.dayTime,
  };
  state.ledger.unshift(row);
  return row;
}

export function sellAll(state) {
  let total = 0;
  while (state.hold.length) total += sellFish(state, 0).price;
  return total;
}

export function buyGear(state, gearId) {
  const item = GEAR.find((g) => g.id === gearId);
  if (!item || state.gear[gearId] || state.coins < item.price) return false;
  state.coins -= item.price;
  state.gear[gearId] = true;
  return true;
}
