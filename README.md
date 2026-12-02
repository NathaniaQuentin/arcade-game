[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/NathaniaQuentin/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/NathaniaQuentin/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Starlight Salvage — Arcade Game

A complete original arcade game for the [make.fun bounty](https://make.fun/bounty/best-arcade-game-20261201-2000): pilot a salvage ship through a neon arena, blast drift wraiths, bank the salvage they drop, and spend it on ship upgrades between waves. Waves escalate, combos multiply the score, power-ups drop from wrecks, and a Leviathan boss guards every fifth wave.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No build step, no network, everything is self-contained.

| Key | Action |
| --- | --- |
| WASD / arrows | Fly |
| Mouse | Aim |
| Hold click / Space | Fire the salvage cannon |
| 1–6 | Buy an upgrade in the Salvage Bay |
| Enter | Launch the next wave |
| P | Pause · M | Mute |

Chain kills to raise the combo multiplier (up to x8) — the chain only lives 4 seconds, so keep shooting. Every wreck drops ⬡ salvage orbs; grab them to fill your bank. Between waves the Salvage Bay opens with six upgrades — Hull Plating, Twin Cannon, Rapid Loader, Ion Thrusters, Magnet Coil, Salvage Booster — each bought again and again at a rising price. Ship paints unlock at 10,000 / 25,000 / 50,000 points (Ember Red, Frost Blue, Void Violet) and can be picked in the bay. Power-ups drop from wrecks: Shield, Magnet, Overdrive and the Nova Bomb, which clears the whole screen. You have 3 hull; a Leviathan boss with its own health bar guards every 5th wave. The title screen runs a live attract-mode demo behind the logo.

## What is inside

- `game/` — the playable game as static files: `index.html` plus ES modules under `game/src/` (world simulation, canvas renderer, synthesized Web Audio sound, input, and the deterministic screenshot stager).
- `main.ts` — the Node 22 hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — real renders of the game's own code: title, mid-fight action, the Salvage Bay shop, and game over with the final score.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## Screenshots

![Title screen](screenshots/1-title.jpg)
![Mid-fight action](screenshots/2-play.jpg)
![The Salvage Bay shop](screenshots/3-upgrade.jpg)
![Game over with final score](screenshots/4-over.jpg)

## License

MIT — see [LICENSE](LICENSE).
