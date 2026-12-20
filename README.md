# Aurora Rescue — Night Thermal Flight

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/dk1515122-lang/makefun-aurora-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/dk1515122-lang/makefun-aurora-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Fly the Kestrel rescue seaplane over the Lantern Isles at dawn: take off from
the lit home runway, thread five aurora rings, swoop low past a rescue flare
on Storm Shelf, ride the gust front home and land gently — all on one tank.

- Controls: W/S pitch, A/D bank, Shift throttle, Ctrl brake, mouse steer,
  C chase/cockpit camera, P pause, R restart.
- Offline static files under `game/`; open `game/index.html` in desktop Chrome.
- `main.ts` (Node 22, standard library only) hands the game in: it copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- Source split by job: `world.js` archipelago, `flight.js` flight model,
  `render.js` chase/cockpit renderer, `hud.js` instruments, `audio.js`
  procedural sound, `main.js` loop and missions.
