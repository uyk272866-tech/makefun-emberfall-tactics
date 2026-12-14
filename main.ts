// Emberfall Tactics — hand-in program. Copies game/ and screenshots/
// from this repository to the output directory and writes dossier.json
// with the kit's buildDossier, byte for byte as the scorer rebuilds it.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The grader gives a fresh, empty /output; MAKEFUN_OUTPUT_DIR stands in
// for it locally. Creating it first keeps both runs identical.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Emberfall Tactics handed in: dossier.json (${dossier.length} bytes) written to ${out}`);
