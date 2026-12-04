// Everything the app remembers lives in this browser only (localStorage).
// Never stores photos. Reads are defensive: bad or old data falls back to defaults.
import { DIET_IDS, type DietId, type DietProfile } from '@lemmecook/core';

const KEYS = {
  passcode: 'lemmecook.passcode',
  diet: 'lemmecook.diet',
  staplesOff: 'lemmecook.staplesOff',
  bakeoffRounds: 'lemmecook.bakeoff.rounds',
  modelsDownloaded: 'lemmecook.bakeoff.modelsDownloaded',
} as const;

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === undefined || value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the app still works, it just forgets.
  }
}

const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string');

export function loadPasscode(): string | null {
  const v = read(KEYS.passcode);
  return typeof v === 'string' && v.length > 0 ? v : null;
}
export const savePasscode = (passcode: string | null): void => write(KEYS.passcode, passcode);

export const EMPTY_DIET: DietProfile = { diets: [], avoid: [] };

export function loadDiet(): DietProfile {
  const v = read(KEYS.diet);
  if (typeof v !== 'object' || v === null) return EMPTY_DIET;
  const { diets, avoid } = v as { diets?: unknown; avoid?: unknown };
  return {
    diets: isStringList(diets) ? diets.filter((d): d is DietId => (DIET_IDS as readonly string[]).includes(d)) : [],
    avoid: isStringList(avoid) ? avoid : [],
  };
}
export const saveDiet = (diet: DietProfile): void => write(KEYS.diet, diet);

export function loadStaplesOff(): string[] {
  const v = read(KEYS.staplesOff);
  return isStringList(v) ? v : [];
}
export const saveStaplesOff = (names: string[]): void => write(KEYS.staplesOff, names);

export function loadJson<T>(key: keyof typeof KEYS, guard: (v: unknown) => v is T, fallback: T): T {
  const v = read(KEYS[key]);
  return guard(v) ? v : fallback;
}
export const saveJson = (key: keyof typeof KEYS, value: unknown): void => write(KEYS[key], value);

export function loadModelsDownloaded(): string[] {
  const v = read(KEYS.modelsDownloaded);
  return isStringList(v) ? v : [];
}
export const saveModelsDownloaded = (ids: string[]): void => write(KEYS.modelsDownloaded, ids);
