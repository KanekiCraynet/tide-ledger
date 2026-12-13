# Tide Ledger

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/KanekiCraynet/tide-ledger/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/KanekiCraynet/tide-ledger/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

Fish the tide, sell the dawn. A complete harbour fishing game for the
[make.fun best fishing game bounty](https://make.fun/c/best-fishing-game-20261213-1200),
played in a desktop browser from static files, no network, keyboard and mouse.

![A Glassfin Koi leaping on the line](screenshots/1-hooked-koi.jpg)

## How to play

One harbour day, dawn (05:00) to dusk (19:00). Your score is the ledger:
what the day's catch actually sold for.

- **Aim** with the mouse, **W/S** picks the sonar depth stratum
  (Surface, Reef, Wreck, Abyss), **click / Space** casts.
- **Read the tide clock.** The dial shows each species' bite-window band for
  your chosen stratum; fish bite fast inside their window and barely at all
  outside it. The water level itself rises and falls with the tide.
- **Watch the bobber.** Nibbles are lies. When it dunks with a **!**, strike
  within a second — early strikes spook the fish.
- **Fight the tension.** Hold to reel, release when the fish **SURGE**s.
  Full tension snaps the line; a slack line shakes the hook free.
- **Sell at the dawn auction [B].** Price = rarity × weight × freshness ×
  market. Freshness decays in the hold while the market ticker wanders:
  sell now, or hold and bet. Spend coins in the chandlery on a Carbon Rod,
  Glow Lure, Ice Hold and Brass Reel — each changes how you fish.
- **Logbook [L]** inks all 12 species with the tide and depth they were
  caught at, best weight and count.

Keys: mouse aim · click/Space cast, hook, reel · W/S depth · B auction ·
L logbook · P pause · M mute · R new dawn after dusk.

## The systems

- `game/js/species.js` — 12 species, 3 per stratum, tide windows, rarity.
- `game/js/tide-clock.js` — tide phase, water level, dial, day sky.
- `game/js/sonar.js` — depth strata, sonar strip, ambient fish, fish shapes.
- `game/js/auction.js` — freshness decay, market ticker, ledger, gear.
- `game/js/logbook.js` — species grid with tide/depth of each catch.
- `game/js/render.js` — sky, water, dock, angler, panels, auction floor.
- `game/js/audio.js` — WebAudio synth, no assets.
- `game/js/main.js` — loop, casting, bite reading, tension fight.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: copies game/ + screenshots/, writes dossier.json
```

MIT licensed. Original idea, art, names and sounds.
