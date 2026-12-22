// Rebuilds game/assets/manifest.json from the files on disk. Audio durations come from ffprobe.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const A = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../game/assets'), ls = d => fs.existsSync(`${A}/${d}`) ? fs.readdirSync(`${A}/${d}`).sort() : [], sz = f => fs.statSync(`${A}/${f}`).size, o = { models: {}, anim: {}, tex: {}, audio: {} };
const glbTris = f => { const b = fs.readFileSync(f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); let n = 0; for (const m of j.meshes || []) for (const p of m.primitives) n += (p.indices != null ? j.accessors[p.indices].count : j.accessors[p.attributes.POSITION].count) / 3; return n; };
for (const k of ['models', 'anim']) for (const f of ls(k)) if (f.endsWith('.glb')) o[k][f.slice(0, -4)] = { bytes: sz(`${k}/${f}`), tris: glbTris(`${A}/${k}/${f}`) };
for (const f of ls('tex')) o.tex[f] = { bytes: sz('tex/' + f) };
for (const f of ls('audio')) if (f.endsWith('.mp3')) o.audio[f.slice(0, -4)] = { file: f, bytes: sz('audio/' + f), dur: +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${A}/audio/${f}`]).toString()).toFixed(2) };
fs.writeFileSync(`${A}/manifest.json`, JSON.stringify(o)); let t = 0; for (const k in o) { const s = Object.values(o[k]).reduce((a, x) => a + x.bytes, 0); t += s; console.log(k, Object.keys(o[k]).length, (s / 1e6).toFixed(1) + ' MB'); } console.log('total', (t / 1e6).toFixed(1) + ' MB');
