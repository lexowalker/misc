# VEILWAKE API, chapters two and three
One section per owner. Short and exact. What is not written here is private. Look and beats: DESIGN2.md. Chapter one: API.md.

## foundation (core/*, main.js, world/layout2.js, far/modules.js, far/solids.js, far/graybox.js, actors/player.js, tools)
**Where things are**: `import * as L2 from '../world/layout2.js'` or `G.layout2` or `stage.L`. Read its comments, it is the only place for positions, sizes, times and tunings: PLATFORMS, BOUNCERS2, TETHERS + TETHER, SCALLOPS + ECHO, CORALS, NAUTILUS, OOMA, RAIL + railSpeed(s) + FLIGHT + RINGS + ARCHES + TUBE, HOMEWARD, ASH_PATH, CHASM, RIBCAGES, SHELTERS, STATUES, HEARTS, PIPES + pipeY(p, clock), UPDRAFTS2, WAVE, LIFE, HUSK, SUN, PASSAGE, OFFER, DAWN, MOTES2, CHECKPOINTS2.
Every hop in it was played by `node tools/walk2.mjs` (5 tries each, late and crooked thumbs). If you change a number there, run it again. Rails: `RAIL.at(s, out)`, `.tan(s, out)`, `.near(x, y, z) -> s`, `.len`.

**Your file**: put its name in your line of `game/src/far/modules.js`. World files export `async init(G, stage)`. CORE files (env, mechanics, fauna) export `init(G, core)` once and may export `stage(G, stage)`, called for each stage while it is built. Both may return `{update(dt, t), lateUpdate, endFrame, resize(w, h), sleep(), wake()}`. Stage hooks run only while that stage is awake, core hooks always from the first far stage on (dawn too). One module failing never stops the others.

**stage**: `name` passage | shore | flight | ash, `root` (Group at the origin, only in the scene while awake), `L`, `spec` (= L2.STAGES2[name]), `clock` (seconds since it woke, 0 at every wake), `awake`, `items`.
- `stage.add(obj)` puts things in. Never use G.scene.add: what hangs in `stage.root` is hidden, warmed, and freed on the GPU for you (geometry, textures, instance and bone data). Extra render targets or textures that no material shows: `stage.own(target)`, disposed at each sleep, three makes them again at the next use.
- `await stage.slice()` inside every long loop: gives the frame back after 8 ms. The stage is built while the player plays.
- `await stage.model('coral')` gltf or null (same as G.assets.model, shared, do not mutate).
- `stage.solid(id)` the collider(s) of a thing, all solids of layout2 exist already (far/solids.js): platform ids, bouncer ids, `pipe0`.., `coral0`.., `nautilus` (list), `shell0`.., `chime0:0`.., `statue:first`, `statue:s0`.., `rock0`.. (index in SHELTERS), `ribs0`.. (lists), `sun:k0`.., `sun:c0`.., `husk` (list), `huskDoor`. You only draw. Things with `off: true` (hands, grow0, sun:k*) start with `enabled = false`: set it when they appear. Pipes move by themselves with stage.clock.
- `stage.collider({type: 'cyl', x, z, r, y0, y1} | {type: 'box', x, y, z, hx, hy, hz, yaw})`, `stage.lift({x, z, r, y0, y1, power, auto, enabled, updraft})` for extras.
- `stage.item(id, handle)` says "I draw this" and the plain stand-in of far/graybox.js goes away. Groups: ground, water, platforms, bouncers, corals, nautilus, scallops, chimes, statues, lanterns, updrafts, elder, motes, rings, arches, canyon, tunnel, ribs, rocks, pipes, husk, huskDoor, hearts, sun. Or one thing by its id (`col0`, `t3`, `statue:s4`, `ring2`, `heart:1`). Claim in init. `handle` is what others may use: `G.stages.get('shore').items.elder`. `item('ride')` switches off the stand-in that carries him through passage and flight.
- `stage.setHeight(fn)` a finer ground than layout2 (at most 0.12 m away from it).

**G.stages**: `await prepare(name)` during play, a good while before it is needed (shore: when the passage starts; flight: when Ooma wakes; ash: when the ride starts; home: when homeward starts). `await go(name, {at, yaw})` with the picture hidden (white or black), at = checkpoint id or [x, y, z]. `now`, `busy`, `state(name)`, `get(name)`, `core`, `startAt(beat)`. Events `stage {now, was}`, `stage-ready name`. While busy he stands still.
**No new lights**: never add THREE lights, one more light recompiles every program in the game. Use emissive, U.uFillPos or the env owner's uniforms.

**G.realm**: `at(z)` entry of STAGES2 or null at home, `far(z)`. **G.zone(x?, y?, z?)** zone name for every z, `G.zone.force = 'dawn'` overrides, null gives back. Event `zone` is sent for all of them. `G.waterAt(x, z)` water surface or -1e3. `G.terrain.height / normal(x, z)` answer for every stage (-1e3 = no ground).
**G.phys** new: `place(c, x, topY, z)` moves a collider and carries whoever stands on it (call it every step), `drop(c)`. Collider flags: `noSafe` (never a place to come back to), `noLedge`, `noCam`.
**He falls** (below voidY of the stage): `P.recover()` runs by itself, 1.1 s, back on the last solid place, events `fell`, `respawn`. `P.onFall = () => true` takes over. `P.safe`, `P.safeYaw` may be set.

**Hooks of the player** (`P = G.player`)
- `const stop = P.drive(fn, {pose, grounded})`: from now on `fn(dt, P, input)` moves him instead of the controller, once per step. Write `P.pos` and `P.vel` (for ride and stand also `P.facing`, `P.bank`, `P.pitch`). input: `x, z, m` wish in the world, `sx, sy` raw stick, `jump`, `attune` (pressed this step), `jumpHeld`. Return false or call `P.release({vx, vy, vz, jumps: true, grounded})`: he flies on with that speed and both jumps back. teleport ends a drive too. Locked input arrives as zeros.
- pose: `hang` (from a lantern), `ride` (sits, leans), `stand` (carried), `glide` (wings open), null. Change it with `P.setPose(p)`. `P.mode` walk | drive.
- `P.onAttune.push(pos => used)`: asked first at every press of the attune button, return true when you used it (tether, chime, heart). Otherwise the pulse goes out as always. Holding: read `G.input.attuneHeld`.
- `P.extra = 1` one more jump in the air. `P.knock(dir, power)` pushes him (grief wave).
**Hooks of the camera**: `G.cam.ride((dt, o) => { o.pos; o.look; o.fov; o.roll; }, {blend})` frames the ride, `o.yaw`, `o.pitch` hold the thumb's small look around. `G.cam.ride(null, {blend})` gives it back. shot(), gaze() work as before and win over it.
**G.input.attuneHeld** true while the attune button, E or the pad button is down (false while input is locked).

**Start**: `?start=<beat>` any of BEATS2, opens there without a title. `#platform`, `#far-shore`, `#quiet-sun`: `G.params.open` = offer | shore | ash, the stage is awake behind the title, one tap should call `start(G.params.open)`. `G.params.far` = that stage or ''. Until the story knows a beat, `?start=` only puts him there.
**Tests**: `node tools/walk2.mjs` movement (1 s, no browser). `node tools/shot.mjs OUT --q=high --query=start=shore "name|x,z,y|yaw|pitch"` pictures (`--hash=far-shore` for the title). `node tools/perf.mjs --stage=shore` budgets of a stage, `--stages` memory while all of them come and go. Leave out a half written file of somebody else: `--query=start=shore&skip=flightworld`. After adding a file in game/src: `node tools/manifest.mjs` (safe to run any time, packs only what changed).


## Assets (owner: assets). Models of chapters two and three
Files `game/assets/models/<name>.glb`, one mesh, one material (base, normal, ORM, most with emissive), metres, Y up, faces +Z, origin as listed, geometry shared: never mutate it.
`<name>_l.glb` and `<name>_s.glb` are lower levels WITH THE SAME UVS: put the material (textures) of `<name>` on them when they are seen large, their own 64..384 px textures are enough for far away.
Every model carries two vertex attributes, normalised bytes, 0..1. In three.js `geometry.attributes._mask` and `._aux`, in GLSL `attribute vec4 _mask; attribute vec4 _aux;`
`_aux` is the same everywhere: x thin (1 = light passes through: membrane, rim, petal, tentacle), y open (large scale occlusion, 1 = open sky, 0 = deep fold), z random 0..1 (per branch, column, plate, petal or tentacle where parts exist, else slow noise), w model specific. An empty cell is 0.
| name | tris main, _l, _s | size, origin | `_mask` x, y, z, w | `_aux.w` |
|---|---|---|---|---|
| coral, _l, _s | 12000, 3600, 900 | 12 m tall, trunk base | sway 0 trunk..1 tips, white tip, vein, height | |
| anemone, _l | 9599, 1999 | radius 1, base, top .86 | disc (radius .73), tentacle, along the tentacle to the tip, body | |
| nautilus, _l | 29673, 5999 | 60 m tall, base, mouth +Z, cut-away side +X | nacre inside, reef foot, chamber walls, angle along the spiral | |
| leviathan, _l | 33000, 6999 | length 1, centre, wings along X | front wing 0 root..1 tip, tail 0 hips..1 end, neck and head 0 chest..1 nose, rear fins and crest | glow line |
| elder, _l | 39923, 8999 | 1 tall, base | antlers 0 root..1 tip, hands 0 wrist..1 fingers, reef and moss, glowing face slit | head 0 neck..1 |
| sun, _l | 33999, 5999 | 1 tall, base | robe looseness 0 shoulders..1 hem, eclipse disc: 1 at its centre falling to .52 at the glowing ring (inside the ring = above .52), hands and forearms, crown rays 0 root..1 tip | hood |
| statue, _l, _s | 11500, 2599, 799 | 3 m tall, base | plinth, carved drape, head and face, raised arm (+X) | height |
| ribs, _l | 12000, 2600 | 1 tall, tunnel along Z, base | along the rib 0 spine..1 tip, spine blocks, inner side, | rib number / 8 |
| columns, _l | 8000, 1800 | 6 m tall, base | walkable top faces, reef at the foot, height, height of its own column / 6 | |
| heart, _l | 13452, 3000 | 4 m tall, base | crystal, petal 0 base..1 tip, thread, root foot | crystal: random per facet, thread: 0 crystal..1 petal |
| jelly, _l | 7000, 1600 | radius 1, middle of the bell on the axis | bell 0 apex..1 rim, arms 0 root..1 tip, rim frill, underside | |
| husk, _l | 15400, 3500 | radius 1, centre | crack depth, inside surface, rim of a hole or plate, random per plate | depth below the plate tops |
| scallop, _l | 8800, 2000 | 3 m wide, base, open towards +Z | inner face, upper valve, golden rim, angle across the fan 0..1 (light the ribs one by one) | |

**Data on the mesh** (`mesh.userData`, main model only, model units):
- `columns.userData.columns`: 24 tops `[x, y, z]`.
- `heart.userData`: `crystal {center [0,2.47,0], half [.90,.98,.56]}`. Petal id = `round(_aux.z * 6 - .5)`, petal k points to azimuth k * 60 degrees from +X towards +Z, so petals can open round their base (y about 1.25). Threads carry the id of their petal and `_mask.y` runs from 0 at the crystal to the value of the petal, so they follow. `heart_l` has no threads.
- `sun.userData`: `face {center [-.002,.814,.097], radius .0335}`, `hands [[.221,.276,.059], [-.224,.308,.066]]`.
- `anemone.userData`: `top .859`, `discRadius .73`.
- `husk.userData`: `plates 138`, `holes` = 2 openings seen from the centre: `dir`, `half` (largest half angle, degrees) and the `min`, `max` of the unit directions. The big one faces +Z: directions x -.42..+.50, y -.41..+.47 (at radius 45 an irregular gap about 41 m wide and 39 m high). The other looks to (-.76, .64, -.09). The wall lies between radius .79 and 1.0. Third attribute `_plate`: xyz = centre direction of the plate * .5 + .5, w = 1 minus crack depth. Open the shell with `position += normalize(_plate.xyz * 2. - 1.) * amount` for the outside (`_mask.y` below .5); plates share vertices in the cracks, so small amounts stretch the ember seams and large ones need the piece hidden.
- `elder.userData`: `joints` (name, parent, pos) and `wrist`. The mesh has `skinIndex` and `skinWeight` but no skeleton and loads as a plain Mesh. To move it: `import { rigElder } from './rig_elder.js'` (`game/src/far/`, owner assets), `const r = rigElder(gltf, material)`, add `r.mesh`, then per frame move `r.hands.position` (rest position `r.hands.rest`, both hands are one cup) and turn `r.head`, `r.neck`, `r.chest`, call `r.solve()`: both arms follow by two bone IK. Reachable: from the lap (0,.145,.062) up to about (0,.60,.20).

**Shader advice**: draw with `G.mat.lit(gltf material.clone(), {rim})`, never with the raw glTF material: in the backlight of the realm the raw one goes black. All albedo is clean living colour, ash is a mix in the shader (`_aux.y` for dust in folds, `normal.y` for dust on top). Emissive maps are weak on purpose: raise `emissiveIntensity` for elder slit and spores, sun ring and veins, heart crystal, husk embers, leviathan line. Main textures 2048 (base, normal; statue 1536 x 1024) on nautilus, leviathan, elder, sun, husk, 1024 on the others, ORM half of that.
**Rebuild**: `python tools/pipeline/process.py <name> --out=DIR` (config.py sizes, far.py one function per model), then `node tools/manifest.mjs`.

## audio (owner: audio). Files: `game/src/audio/audio.js`, `far.js` (all tables), `tools/audio/far.py`, `tools/audio/manifest.json`
Everything of chapter one still holds. Nothing here throws, and a missing file borrows a relative (table `STAND`) or stays silent, so call freely.
**Who plays what.** The engine reacts to `beat` and `zone` by itself (ambience, reverb, music if nobody asked within 2 s, fetching the next place, letting go of the last). It does NOT listen to the new mechanics: each mechanic plays its own sounds with `G.audio.play(id, {vol, rate, pos})` and `G.audio.loop(id, on, {vol, rate, pos})`. A loop with `pos` must be called again (10 times a second is enough) when source or camera moves.
**Beats and zones known**: offer, passage, shore, shell, elder, flight, ash, hearts, sun (= husk), homeward, dawn. During offer, homeward and dawn the zones of chapter one do not bring their old music back.
**Music** `G.audio.music(cue, {fade, restart, from})`, `from` = seconds into the cue. Loops: offer, shore (also used in shell), elder, flight, ash, hearts, sun. Once: passage (then shore), sun_full (then silence), dawn (then offer, softly, for "Stay a while").
Two cues need the story: `music('sun_full', {fade: 2.5})` when he starts the last hold or gives the answer (the quiet sun cue loops until then), and `music('dawn', {fade: 4})` at the moment he lets go of the ember. The dawn beat itself opens with the offer music.
**Ambience** by zone: shore, shell, ash, husk, dawn. `G.audio.amb(zone)`. **Reverb** spaces: passage, shore, shell, elder, flight, ash, hearts, husk. `G.audio.space(name)`.
**Effects**: tether, tether_release, jelly_chime, echo_a echo_b echo_c echo_d (D4, F sharp 4, B4, E5: any order sounds good over the shore music, never change their rate), echo_ok, echo_wrong, shell_sing (before a phrase), ooma_wake, ooma_move, isura_call_1 (joy), isura_call_2 (worry), isura_wing (one beat), breach, ash_step (1, 2), life_bloom, statue_wake, wave_far (when the front leaves the husk), wave_hit (at the player), wave_break (golden bubble), heart_beat (one beat, repeat it), heart_wake, husk_open, sun_weep, sun_ring, tear_fall, tear_catch, sunrise. Loops: wind_ride (vol 0.4..1.2 and rate 0.8..1.3 with speed), ember_loop, woken_loop (the woken humming a D major chord, raise vol with their number).
**Steps**: `step {surface}` also understands ash, sand, pearl, coral, nacre, shell, glass, palm, hand, bone.
**Voices** `G.audio.voice(id)` for every id of SCRIPT2. Ooma, the Sun and Orun across the door (t01, d02, d04, d06, d08, b04, b10) carry their own space in the file.
**Moments to hit** (seconds into the cue as shipped now): passage bursts into light at 33.6 and then falls silent; flight is highest from 48 to 67; sun_full arrives in D major at 17.6; dawn: the sun breaks the edge at 62, release from about 80, end at 103.
**Status 2026-12-22**: the voice, music and sound service refused every request, so the 77 lines of SCRIPT2 have NO recordings yet. `voice(id)` returns null at once for them and dialog.js times the subtitles by length. Music and effects of these chapters are synthesised here and complete. The recordings drop in without code changes: see `pending` in tools/audio/manifest.json.
**Loading**: `G.audio.prefetch(zone) -> Promise<number of files>` fetches the compressed files of a zone (optional, the engine fetches the next zone 6 s after entering one), `G.audio.release(zone)` drops all that is not near that zone (automatic). Decoded sound is an LRU capped at 46 MB, reverbs of the current neighbourhood add about 7 MB. With `?start=<beat>` or `#platform`, `#far-shore`, `#quiet-sun` only that place is fetched at boot, not chapter one.

## env
(owner writes here)

## shoreworld
(owner writes here)

## flightworld
(owner writes here)

## ashworld
(owner writes here)

## fauna
(owner writes here)

## mechanics
(owner writes here)

## story
(owner writes here)
