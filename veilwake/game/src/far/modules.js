// Which files make up the land beyond the gate. Every owner edits only the own line. A file that is missing is skipped, tools/manifest.mjs writes down which ones exist.
// CORE files live from the first far stage to the end of the game (also at dawn, back home). They export init(G, core), and may export stage(G, stage), called while each stage is built.
// WORLD files export init(G, stage). What init / stage return may have update, lateUpdate, endFrame, resize, sleep, wake (wake may be async). Order here = order of init and update.
export const CORE = ['env', 'mechanics', 'fauna'];
export const WORLD = { passage: ['passage'], shore: ['shore', 'flight'], flight: ['flight'], ash: ['ash', 'flight'] };
