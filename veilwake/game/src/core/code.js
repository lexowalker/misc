// Source files of chapters two and three. They are fetched all together, quietly, right after the title is up, so that no land depends on the line later.
//   await G.stages.code('shore.js')            a file of src/far
//   await G.stages.code('ch2.js', 'story')     one of the late story files
// It resolves when the WHOLE family is in, or to null when that file does not exist. It never gives up on a bad line: pauses grow to 8 s, are cut short when the phone
// says 'online' or when the player touches (net.nudge), and a request that never answers is left behind after 12 s of silence.
// A browser may remember a module that failed, or wait forever for one that hangs, under its address. So every second round uses another spelling of the folder (f%61r is far):
// the same files for the server, but fresh ones for the browser, all the way down their own imports, while ../core/ and ../world/ stay the ones that are already running.
import { net, patient } from './assets.js';
import { CORE, WORLD } from '../far/modules.js';
const FAMILY = {
  far: { spell: ['far', 'f%61r', 'fa%72', '%66ar'], files: m => m?.far || [...new Set([...CORE, ...Object.values(WORLD).flat(), 'solids'])].map(n => n + '.js') },
  story: { spell: ['story', 'st%6Fry', 'sto%72y', '%73tory'], files: () => ['ch2under.js', 'ch2kit.js', 'shots2.js', 'ch2.js', 'ch3.js'] },
};
export function codeLoader(G) {
  const TEST = G.params.dev || G.params.manual, got = {}, stats = { rounds: 0, ms: 0 };
  const within = (p, ms) => { let t; return Promise.race([p, new Promise((r, j) => { t = setTimeout(j, ms, new Error('no answer')); })]).finally(() => clearTimeout(t)); }; // other downloads may still flow while this one hangs
  async function round(dir, names) { // four at a time. Files that are in already answer at once
    const mods = new Map(), bad = new Map(), q = names.slice(); const work = async () => { while (q.length) { const n = q.shift(); try { mods.set(n, await within(patient(import(`../${dir}/${n}`)), 20000)); } catch (e) { bad.set(n, e); } } };
    await Promise.all([work(), work(), work(), work()]); return { mods, bad };
  }
  async function family(fam) {
    const F = FAMILY[fam], t0 = performance.now(); let names = F.files(await G.assets?.manifest?.()).filter(n => !/^(graybox|modules)\.js$/.test(n)); const reached = new Map(); let plain = false, off = null;
    for (let k = 0; ; k++) {
      const dir = plain ? fam : F.spell[(k >> 1) % F.spell.length], { mods, bad } = await round(dir, names); stats.rounds++; if (!bad.size) { off?.(); stats.ms = Math.round(performance.now() - t0); return mods; }
      const [n0, e0] = [...bad][0]; console.warn(`[code] ${dir}: ${bad.size} of ${names.length} files missing, round ${k + 1}`, n0, String(e0).slice(0, 200));
      // is it the line, or the file? A plain request tells. Only a file that answers well six times and still does not run is given up
      let up = true; await Promise.all([...bad.keys()].slice(0, 6).map(async n => { try { const r = await within(patient(fetch(`./src/${dir}/${n}`, { cache: 'reload' })), 12000); if (r.ok) { reached.set(n, (reached.get(n) || 0) + 1); return; } if (r.status === 404 || r.status === 410) { if (dir !== fam) plain = true; else { console.error('[code] no file', n); names = names.filter(q => q !== n); } } else up = false; } catch { up = false; } }));
      if ([...bad.values()].some(e => /stalled|no answer/.test(e?.message))) k |= 1; // the browser still waits for that address: go on with the next spelling at once
      const dead = [...reached].filter(([, c]) => c >= 6).map(([n]) => n); if (dead.length) { for (const n of dead) console.error('[code] does not run', n, bad.get(n)); names = names.filter(n => !dead.includes(n)); }
      if (up && k) { await net.pause(150); continue; } if (!up) off ||= net.sick(); await net.pause(up ? 300 : Math.min(8000, 500 * 2 ** k));
    }
  }
  const all = fam => got[fam] ||= family(fam);
  const code = async (n, fam = 'far') => { if (TEST) return import(`../${fam}/${n}`).catch(e => { console.warn('[code] no', n, String(e).slice(0, 300)); return null; }); return (await all(fam)).get(n) || null; };
  code.early = () => TEST ? null : Promise.all([all('story'), all('far')]); code.stats = stats; return code;
}
