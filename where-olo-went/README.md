# Where Olo went

A small 3D open world platformer for the phone. The moon has gone out and Olo is missing. You are Pim, a baby dragon.

Play: https://claude.ai/artifact/3CgpFjhcKhJHUd1KDiyTSp

## Run it

No build step. From this folder: `python3 -m http.server 8123`, then open http://localhost:8123.

- Phone: left thumb walks, right side looks around, buttons for Jump, Fire and Call.
- Keyboard: WASD or arrows, Space, F, E, Esc, drag to look.

## Files

- `js/world.js`: terrain, sky, sea, scenery, every platform, lantern and crumb.
- `js/actors.js`: Pim, Olo, the hushes, the whale, particles.
- `js/sound.js`: all music and effects, synthesised.
- `js/game.js`: movement, camera, story, saving, touch controls.
- `js/three.min.js`: three.js r160 (MIT), unmodified.
- `test/play.js`: a bot that plays the game start to finish. Needs Playwright and the server above: `node test/play.js`.

To update the published page, republish `index.html` and `js/` to the same artifact.
