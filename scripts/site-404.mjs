#!/usr/bin/env node
// Writes the root 404.html from the hub card list. Overwrites the file on every run.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { hubCards, page404 } from './bm-shell.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const cards = hubCards(await readFile(path.join(root, 'tools/index.html'), 'utf8'));
if (cards.length < 46) throw new Error('hub cards found: ' + cards.length);
await writeFile(path.join(root, '404.html'), page404(cards));
console.log(`site-404: wrote 404.html with ${cards.length} tools.`);
