// The ride on Isura (stage flight) and the way home (stage ash). Contract: docs/API2.md, section flightworld. The parts live in ./flight/.
//   kit.js     reef tile texture, materials, geometry builder, streamed instances        canyon.js  walls, arches, corals, hanging gardens, falls that run upward
//   sea.js     mirror sea, wake, spray, stacks, the school of light                       sky.js     the ocean's skin, the breach, reef continents among the stars
//   lagoon.js  the first metres, still on the shore stage: the black lagoon wakes under her
//   grey.js    the border, the grey land, ash, the far husk                                air.js     streaks and drops that make speed felt          home.js  the way home
export async function init(G, stage) {
  if (stage.name === 'ash') return (await import('./flight/home.js')).init(G, stage);
  if (stage.name === 'shore') return (await import('./flight/lagoon.js')).init(G, stage);
  if (stage.name !== 'flight') return null;
  const names = ['canyon', 'sea', 'sky', 'grey', 'air'], K = await import('./flight/kit.js'), files = names.map(n => import(`./flight/${n}.js`).catch(e => { console.error('[flight] load ' + n, e); return null; })), F = await K.context(G, stage), live = [];
  try { await (await files[0])?.ready(F); } catch (e) { console.error('[flight] plants', e); }
  for (let i = 0; i < names.length; i++) { const m = await files[i]; if (m && !G.params.skip.includes('flight.' + names[i])) try { const r = await m.build(F); if (r) live.push(r); } catch (e) { console.error('[flight] ' + names[i], e); } await stage.slice(); }
  await F.finish(); const run = (f, a, b) => { for (const m of live) m[f]?.(a, b); };
  return { update(dt, t) { F.update(dt, t); run('update', dt, t); }, lateUpdate(dt, t) { F.late(dt, t); run('lateUpdate', dt, t); }, endFrame() { run('endFrame'); }, resize(w, h) { run('resize', w, h); }, sleep() { run('sleep'); }, wake() { F.wake(); run('wake'); } };
}
