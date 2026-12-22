# Module contracts (exact). Read with DESIGN.md. If code and this file disagree, fix the code or note it in your report.

## Conventions
- Metres, Y up, player travels toward -Z. Yaw: direction = (sin yaw, 0, cos yaw), so yaw PI faces -Z. Colours in shaders are linear.
- Lighting pipeline is LINEAR HDR. renderer tone mapping is OFF once post.js is real; post.js does bloom, exposure, AgX-like tone map, grade, sRGB encode.
- Exposure anchors (linear, before tone map): moonlit ground 0.03..0.12, lit skin 0.2..0.5, glowing flora 0.8..3, hot cores (motes, lantern flame, portal) 4..12.
  Deep shade must never crush to pure black: keep ambient so forms stay readable on a phone in daylight.
- Palette: Gloamwood = moon blue mist, amber lanterns, faint cyan-green fungi. Fen = teal, cyan, magenta, violet, gold spores. Isles = violet void, rose and gold rims.
  Sanctum = indigo mirror, starlight, white gold. Finale = everything plus violet-white rift.
- `G.mat.lit(material, opts)` on EVERY opaque material you create (volume light + fog + pulse reactions). For custom ShaderMaterials include `G.mat.GLSL_COMMON`
  and spread `G.mat.commonUniforms()`; call `vwFogApply(col, worldPos, cameraPosition)` yourself.
- Never call `new` in update loops. Never add THREE lights except sky's moon (and max 2 point lights total: player owns 0, sky owns 1 "hero fill").
- Shadows: only trees near path, player, structures cast. Set castShadow deliberately.
- Everything must work when an asset is missing (`await G.assets.model('x')` returns null): build a decent procedural stand-in.

## Models: game/assets/models/<name>.glb  (written by tools/pipeline, consumed through G.assets.model(name) -> gltf|null)
All normalised by the pipeline: metres, Y up, FORWARD = +Z, one mesh, one MeshStandardMaterial with baseColor, normal, ORM (occlusion/rough/metal), emissive.
Origin = base centre at y 0 unless stated. `<name>_l.glb` = low LOD where stated. Geometry must be cloned or shared, never mutated.
| name | size | origin / notes |
|---|---|---|
| hero | 1.85 m tall | rigged, mixamorig bones, skinned. animations live in anim/hero.glb (retargeted clips, names below) |
| colossus | 1.9 m authored, scale it up x45..60 in game | rigged, mixamorig bones, clips in anim/colossus.glb (idle, reach, kneel) |
| sage_whirl | 1.85 m | spinning pose, static, spin about Y at origin |
| sage_stand | 1.85 m (staff may exceed) | static, faces +Z |
| manta | wingspan 1 (scale in game 9..22) | origin centre, faces +Z, wings flap in vertex shader using abs(x) |
| strider | 1 unit tall (scale 7..12) | legs animated in vertex shader or procedurally |
| nim | 0.55 m tall | origin centre |
| gate | 110 m tall | origin centre base |
| tree, tree_l | 14 m | trunk base at origin. tree_l <= 2.2k tris |
| mushroom, mushroom_l | 10 m tall | stem base at origin. mushroom_l <= 1.4k tris |
| boulder | 2 m wide | |
| isle | radius 1 (scale xz by r, y by ~r) | origin at TOP walkable centre, rock hangs below |
| songstone | 5 m tall | |
| arch | 9 m tall | gateway opening along Z axis |
| bulbs | 1.2 m tall | |
| bouncer | radius 1, flat glowing cap | |
| fan | 2.2 m tall | |
| lantern | 2.6 m tall | flame/glass is emissive |
Animations clip names (anim/hero.glb): idle, walk, run, jump, fall, glide, land, attune, look (standing, looking up in awe), kneel. Missing clip => fall back procedurally.
Tile textures: game/assets/tex/<name>_{albedo,normal,orm}.webp (land owner makes them): moss, soil, rock, sand (fen shore). Tileable, 1024 albedo and normal, 512 orm.
assets/manifest.json {models:{name:{bytes,tris}}, tex:{file:{bytes}}, audio:{id:{file,dur}}} is written by tools/manifest.mjs (assets owner). Run it after adding files.

## Runtime APIs
**G.sky** (render): owns moon light + shadow (follow player, texel snapped), background dome (stars, nebula, moon, rift crack driven by U.uRift, distant silhouettes), fog + ambient uniforms per zone.
  Its update() picks the zone blend from the CAMERA position by itself. `G.sky.override = null | {name, k}`; `G.sky.env` PMREM env texture is set as scene.environment at low intensity.
**G.post**: `render()`, `scaleRes(f)`, `flash([r,g,b], amount, seconds)`, `grade {exposure, bloom, sat, vignette, rays, tint[3], chroma, letter}` lerped targets via `gradeTo(obj, seconds)`; `fade` 0..1 (black).
**G.phys**: see file header. `add(collider)`, `groundAt(x,z,maxY) -> {y,c}` (shared object, read immediately), `move(body,dt)`, `lifts: []` list of `{x,z,r,y0,y1,power,auto,enabled}`;
  in a lift a gliding player rises; `auto:true` lifts anyone and pulls to the axis (the light column).
**G.player**: `pos, vel, facing, grounded, gliding, state, lockInput, hidden`, `teleport(x,y,z,yaw)` (y undefined = ground), `playAnim(name,{loop,fade,speed,hold}) `, `stopAnim()`, `walkTo(x,z,speed) -> Promise` (cinematics),
  `lookAt(vec3|null)` head IK, `knock(dirVec3, power)`, `bones {head, handL, handR, spine, hips}` (Object3D or null), `wingK` 0..1 glide wing openness (vfx reads it), `glowColor`.
  Emits jump{n}, land{speed,surface}, glide(bool), bounce(pos), step{surface,foot}, pulse(pos) (ATTUNE, 1.1 s cooldown, `attuneCooldown` 0..1 for the UI).
  On pulse the player module writes U.uPulse/U.uPulseAmp? NO: vfx does, on event 'pulse'.
**G.cam**: `yaw,pitch,dist,want,shake,side`, `shot({path,look,dur,fov,ease,hold}) -> Promise` (path/look: arrays of [x,y,z] or function(t)->Vector3), `cut()`, `snap()`. `G.cam.follow = {want,height,fov}` can be eased with `G.cam.ease(obj, secs)`.
**G.flora**: instanced vegetation only (non-gameplay). `stats`. Calls `G.lightvol.addSource({x,y,z,r,g,b,rad})` for glowing things during init, `G.phys.add` for trunks and stems near playable space.
**G.structures** (world/structures.js): every gameplay solid: lanterns, logs, bouncers, shelves, mesa, isles, sanctum, gate, ruins, songstones.
  `stones[i] {pos, awake, wake(silent)}`: wakes when a 'pulse' happens within 11 m, emits 'stone' {i, count}; animates U.uWake toward count/3. `lift {setActive(on)}`: column at layout.LIFT, adds phys.lifts entry `auto`.
  `gate {setOpen(0..1), open, pos, portalCenter: Vector3}` portal surface shader included, brightness follows open. `sanctum {ringSpin}`. `lanterns[i] {pos, lit}`: light up as the player approaches (within 16 m).
**G.vfx**: pulse rings (writes U.uPulse, U.uPulseAmp), `burst(kind,pos,opts)` kinds: attune, stone, jump, land, bounce, mote, fray, splash, respawn, reveal; ember wings on the player, ambient spores/fireflies/embers per zone (GPU points),
  `frays[i] {pos, alive}` (from layout.FRAYS: dark tears in the air, knock the player back on touch with a flash, dissolve on pulse within 15 m, emit 'fray'), ember motes (collectibles, about 45 placed along the way, `ev 'mote' {count,total}`, set G.stats.motes),
  updraft visuals for layout.UPDRAFTS (enabled always), light column visual (when structures.lift is active), `beam(on)`, `riftSpill(k)` (light and debris streaming from the gate), `orunTrails(on)`.
**G.creatures**: `nim {pos, state, setState('hidden'|'scared'|'curious'|'follow'|'guide'|'goto'|'reunite'), guide(vec3|null), goto(vec3)->Promise, chirp(kind)}`: calms when pulsed within 9 m while 'scared' => emits 'nim'.
  `orun {setState('whirl'|'slowing'|'stand'|'gesture'|'farewell'), pos, headPos, spin 0..1}`. `colossus {setStage('hidden'|'silhouette'|'emerge'|'look'|'kneel'), headPos, handPos}`. Mantas (6) circle the fen, dip low when stone 1 wakes; striders (4) wade the fen edge;
  small ambient life (glow fish, moths, floating jellies). All cheap.
**G.dialog**: `say(id) -> Promise` (subtitle + voice, resolves at line end; also resolves by tap-to-skip), `queue([...ids])`, `stop()`, `choose([{id,label}]) -> Promise<id>`, `lines` table {id:{who,text}}. Durations come from audio manifest, else text length * 0.062 + 1.2 s.
**G.ui**: `letterbox(on)`, `fade(to 0..1, secs)->Promise`, `subtitle(who,text)|null`, `objective(text|null)`, `hint(kind|null)` ('move','look','jump','glide','attune'), `title()->Promise` (resolves on tap, inside the user gesture), `chapterCard()`,
  `choice(list)->Promise<id>`, `endCard(stats)`, `controls(on)`, `toast(text)`, `prompt`. Touch widgets write G.input._tm (stick), G.input.look, G.input.jump/_tj, G.input.attune.
**G.audio**: `unlock()` (call inside a tap), `play(id,{vol,rate,pos})`, `loop(id,on,{vol})`, `voice(id)->Promise` (resolves at end or null if missing), `music(cue|null,{fade})` cues: title, gloam, fen, isles, sanctum, finale, `amb(zone)`, `duck(on)`, `setVolume`.
**G.story**: `beat`, `start(beat)`, `skipIntro()`. Beats: title,intro,gloam,nim,pass,fen,lift,isles,sage,finale,end. Checkpoints + respawn + objectives + guide targets for Nim live here.

## Testing (every owner)
`node tools/shot.mjs OUTDIR "name|x,z|yawDeg|pitchDeg|js|steps" ...` or `"name|cam:x,y,z|look:x,y,z|js|steps"`. Software GL, so frame times here mean nothing; draw calls and triangles do.
`--query=start=fen` starts at a beat (works once the story module exists). Write shots to the scratchpad, never into the repo. LOOK at your images with the Read tool and iterate.
Do not touch git. Another agent may be mid-edit in its own files: if the boot breaks because of someone else's file, use `--query=skip=<substring>` to leave that module out and carry on.

# Chapters two and three: see DESIGN2.md. Exact contracts of the new parts are kept in docs/API2.md by their owners.
