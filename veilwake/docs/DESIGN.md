# VEILWAKE: Chapter One, "The Waking Gate"
A 10 minute, landscape, two-thumb, iPhone-first 3D exploration platformer. WebGL2 (three.js r188, plain ES modules, NO bundler).
Private fan-flavoured project. Blood elf hero. Homage to otherworldly, bioluminescent MMO zones and Avatar's night forests, but every name,
model and story beat is original. NEVER use Blizzard or Avatar names, logos or assets.

## Feel
Hyper-real, wet, filmic, dark but READABLE. Deep blacks with rich saturated light coming FROM living things. Hushed awe, not horror.
Not cartoony, not low-poly, not neon-vaporwave. Reference: a nature documentary shot at night on another planet.
Rule: every 20 seconds the player should see something that makes them stop.

## Story in one breath
Caelith, a young blood elf, wakes in the Gloamwood on the night a sealed gate between two worlds starts to open. The voice of Orun, the Turning Sage
(hooded dervish who has held the worlds apart by whirling for ninety years), guides him. On the way he calms Nim, a small frightened being
that slipped through. He wakes three Songstones in the Lumen Fen, climbs the Shattered Isles, meets Orun on the Turning Ground, learns the
truth ("They are not invading. They are arriving."), and stands before the first colossal being as the Gate opens. It kneels, because he was kind
to Nim. "This is how an age begins. Not with a war. With a greeting."

## World layout (metres, y up, player travels toward NEGATIVE Z). Source of truth: src/world/layout.js
- Z1 GLOAMWOOD  z +20..-130  dark twisted trees, amber lanterns, blue moon mist, small glowing fungi. Move, look, jump, meet Nim.
- ROOT PASS     z -130..-170 narrow rock and root canyon, dark, then the REVEAL.
- Z2 LUMEN FEN  z -170..-380 bowl centred (0,-272) r~100, water level y=-6. Giant glowing mushrooms 15-45 m, manta whales overhead, marsh striders,
  bounce caps, three Songstones (A ground, B high shelves, C glide). All three awake => light column at (0,-352) lifts player.
- Z3 SHATTERED ISLES z -380..-480, y 14..62. Floating islands over a violet cloud void. Updrafts, glide, Frays.
- Z4 TURNING GROUND centre (0,62,-520) r 28 mirror-water plateau, ring of stones, Orun whirling.
- THE GATE (0,40,-660), 110 m tall, floating over the void, visible from the Fen onward as a landmark. Rift crack in the sky above it.

## Beats (target seconds)
title | intro cinematic 45 | gloam 90 | nim 40 | pass+reveal 30 | fen 210 | isles 90 | sage 90 | finale 80 | end card.

## Controls
Left half of screen: floating virtual stick. Right half drag: camera. Buttons bottom right: JUMP (tap, tap again in air = double jump, hold in air =
glide on ember wings) and ATTUNE (light pulse, r=26 m: wakes flora, stones, calms creatures, dissolves Frays). Keyboard for dev: WASD, mouse drag, Space, E.
Player can never get stuck and never sees "game over": falling fades to nearest checkpoint in under 1.2 s.

## Performance budget (iPhone 13 and up, 60 fps, 30 floor)
<= 140 draw calls, <= 450k triangles on screen, <= 260 MB GPU textures, total download <= 45 MB (hard cap 60), each file <= 30 MB.
Internal res: dynamic, up to 1.6x CSS px. One shadow map (1536) around player. All foliage instanced and chunk-culled. No per-frame allocations.
No realtime point lights except max 2; glow lighting comes from the baked LIGHT VOLUME (3D texture) + emissive + bloom.
Avoid discard-heavy overdraw; prefer real geometry blades to alpha cards. highp only where needed.

## Hosting constraints (claude.ai artifact, sandboxed iframe)
Own files by RELATIVE path only. No external hosts, no service worker, no alert/confirm, no eval. localStorage may throw: try/catch.
Images: jpg/png/webp. Audio: mp3. JSON fetch is ok. WASM not relied on. Audio starts only after a tap.

## Architecture contract
`src/main.js` builds global context `G` (src/core/ctx.js) and calls, in order, each module's `export async function init(G)`. init returns
`{ update?(dt,t), lateUpdate?(dt,t), resize?(w,h) }` and may attach its public API to G (names below). A module that throws in init is logged and skipped,
so the game must survive any one missing module: always use optional chaining on other modules' API (`G.audio?.play(...)`).
OWN ONLY YOUR FILES. If you need something from another module, use its documented API; if a contract gap blocks you, add a tiny additive hook and say so in your report.

| G field | file | API |
|---|---|---|
| G.U | core/uniforms.js | shared uniforms, mutate `.value` only |
| G.mat | render/materials.js | `lit(material, opts)` patches any MeshStandardMaterial for volume light, fog, glow, wind; `glowOnly`, chunk strings |
| G.post | render/post.js | `render()`, `grade` params, `flash(color,amt,dur)`, `setQuality(q)` |
| G.sky | render/sky.js | `setZone(mix)`, `riftAmount`, env map |
| G.terrain | world/terrain.js | `height(x,z)`, `normal(x,z,out)`, mesh |
| G.phys | core/physics.js | colliders + capsule mover |
| G.layout | world/layout.js | data |
| G.flora | world/flora.js | instanced plants, `lightSources` list feeding the light volume |
| G.lightvol | render/lightvolume.js | bakes 3D texture at load from sources |
| G.player | actors/player.js | pos, vel, facing, state, `teleport`, `lockInput`, `playAnim(name,opts)` |
| G.cam | core/camera.js | follow camera + `shot(...)` cinematic rail |
| G.creatures | actors/creatures.js | mantas, striders, `nim`, `orun`, `colossus` with states |
| G.vfx | vfx/vfx.js | `pulse(pos)`, `burst(kind,pos)`, wings, portal, frays, light column |
| G.story | story/director.js | beats, checkpoints, objectives |
| G.dialog | story/dialog.js | `say(id)` => Promise when line is done, `choose(list)` |
| G.ui | ui/ui.js | title, HUD, touch buttons, subtitles, letterbox, fade, end card, portrait handling |
| G.input | core/input.js | `{move:{x,y}, look:{dx,dy}, jump, jumpHeld, attune}` edge flags cleared each frame |
| G.audio | audio/audio.js | `play(id,opts)`, `voice(id)=>Promise`, `music(cue)`, `amb(zone)` |
| G.assets | core/assets.js | `model(name)`, `tex(name,opts)`; missing files resolve to null, never throw |
| G.ev | core/ctx.js | tiny emitter `on/emit` |

Events: `beat(name)`, `pulse(pos)`, `stone(i)`, `checkpoint(i)`, `nim`, `mote(count)`, `land(speed,surface)`, `jump`, `glide(on)`, `bounce(pos)`, `respawn`, `zone(name)`, `tremor(strength)`.
