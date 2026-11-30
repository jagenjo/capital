// The economy config on disk: config/economy.json holds every tunable value of the game (see shared/config.ts and shared/tuning.ts).
// It is created with the defaults on first start, loaded at start-up, and rewritten whenever the admin saves a change. It can be edited by hand
// too (restart the server, or save from the admin page). Values that are missing or out of range fall back to the defaults / their limits.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyConfig, CFG, PARAMS, TABLE_VALUES, CONFIG_REV, type ConfigFile, type TableValues } from '../shared/config.js';
import { TABLE_DEFS, TABLE_DEFAULTS, normalizeTables } from '../shared/tuning.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONFIG_FILE = process.env.CONFIG_FILE ?? path.join(ROOT, 'config', 'economy.json');
const ABOUT = 'Capital: the tunable values of the economy. Edit here or on the admin page (Economy). "params" are single values, "tables" have a row per product, building, terrain... Anything missing uses its default. Changes apply to every running game.';

/** Every value as it is now, spelled out so the file is easy to read and edit. */
export function snapshot(): ConfigFile & { _about: string } {
  const params: Record<string, number> = {}; for (const p of PARAMS) params[p.key] = CFG[p.key];
  const tables: TableValues = {}; const norm = normalizeTables(TABLE_VALUES);
  for (const t of TABLE_DEFS) { tables[t.id] = {}; for (const [r, cols] of Object.entries(TABLE_DEFAULTS[t.id])) { tables[t.id][r] = {}; for (const [c, def] of Object.entries(cols)) tables[t.id][r][c] = norm[t.id]?.[r]?.[c] ?? def; } }
  return { _about: ABOUT, params, tables };
}
function write() { fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true }); fs.writeFileSync(CONFIG_FILE, JSON.stringify(snapshot(), null, 1) + '\n'); }
/** Reads the file (creating it with the defaults if there is none) and applies it. */
export function loadConfig(): string {
  let note = 'defaults';
  try { const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) as ConfigFile; raw.tables = normalizeTables(raw.tables); const n = applyConfig(raw, Date.now()); note = n ? `${n} values changed from the defaults` : 'all default values'; }
  catch (e: any) { if (e.code !== 'ENOENT') console.warn('config/economy.json could not be read, using the defaults:', e.message); applyConfig(null, Date.now()); }
  write(); return note;
}
/** Replaces the config (the admin page sends everything it shows); returns what is now in force. */
export function setConfig(cf: ConfigFile) { applyConfig({ params: cf.params ?? {}, tables: normalizeTables(cf.tables) }, Date.now()); write(); return snapshot(); }
export const configRev = () => CONFIG_REV;
