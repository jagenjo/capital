// The client plays by the same economy settings as the server (its copy of the rules computes prices and previews): load them at start and again whenever the server's change.
import '../../shared/tuning.js';
import { applyConfig } from '../../shared/config.js';
import { api } from './api.js';

let rev = -1;
/** Fetches the economy config and applies it. Without a server answer the defaults stay. */
export async function loadEconomy(): Promise<void> { try { const r = await api.config(); applyConfig(r.config, r.rev); rev = r.rev; } catch { /* an older server: the defaults */ } }
/** Call with every view: loads the config again when the server has a new one. Returns true if it changed. */
export async function syncEconomy(v: { configRev?: number }): Promise<boolean> { if (v.configRev == null || v.configRev === rev) return false; await loadEconomy(); return true; }
