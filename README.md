# NOVA SALVAGE

An original single-screen arcade space shooter. Pilot a salvage skiff
through escalating waves of rogue drones — Scrap Mites, Hex Wasps, armoured
Bulwarks and streaking Comets — blast them apart, haul the glowing cores
they drop, and chain kills to raise your combo multiplier up to x5. Three
lives, shield and overdrive power-ups, particle explosions, screen shake,
synthesized sound effects, and a game-over screen with your final score and
run summary.

## How to play

- **WASD / Arrow keys** — fly
- **Mouse** — aim
- **Hold click / Space** — fire
- **P** — pause · **M** — mute · **R** — restart after a run

## Run it

Serve `game/` with any static server and open `index.html` in a desktop
browser (no network needed — every file is local). For example:

```
node serve.ts   # serves game/ on http://localhost:8080
```

## Screenshots

The four screenshots are real renders of the game, staged at dense
late-game states via `?shot=play|storm|over|title` (see `game/src/shots.js`):
wave 6 mid-combo, the title screen, wave 9 in full storm, and the game-over
screen with its final score.

## License

MIT — see `LICENSE`.
