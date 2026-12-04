import { BALANCE } from './config.js';
const KEY = 'empire-genesis:v1';

export class SaveStore {
  constructor(storage) {
    this.storage = storage;
    this.state = { normal: null, hardcore: null, history: [],
      legacy: Array(BALANCE.legacySlots).fill(null), settings: { effects: true, detail: true } };
    this.failed = false;
    try {
      const saved = JSON.parse(storage.getItem(KEY));
      if (!saved || typeof saved !== 'object') return;
      this.state.normal = saved.normal ?? null;
      this.state.hardcore = saved.hardcore ?? null;
      if (Array.isArray(saved.history)) this.state.history = saved.history.slice(0, BALANCE.maxHistory);
      if (Array.isArray(saved.legacy)) this.state.legacy = this.state.legacy.map((_, i) => saved.legacy[i] ?? null);
      this.state.settings = { ...this.state.settings, ...saved.settings };
    } catch { this.failed = true; }
  }

  // A single localStorage write records death statistics and clears the active hardcore run together.
  flush() {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.state));
      this.failed = false;
    } catch { this.failed = true; }
    return !this.failed;
  }

  save(run) {
    this.state[run.mode] = run;
    return this.flush();
  }

  hardcoreDeath(run) {
    const entry = { elapsed: run.elapsed, level: run.player.level, kills: run.monstersKilled,
      reason: run.player.deathCause, status: 'Погиб', achievements: [...run.achievements] };
    this.state.history.unshift(entry);
    this.state.history = this.state.history.slice(0, BALANCE.maxHistory);
    this.state.hardcore = null;
    this.flush();
    return entry;
  }

  setLegacy(slot, itemId) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= BALANCE.legacySlots) return false;
    this.state.legacy[slot] = itemId;
    return this.flush();
  }
}
