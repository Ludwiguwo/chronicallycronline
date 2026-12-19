import { useCallback, useMemo, useRef, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';

export type Validators = Record<string, (value: unknown) => boolean>;
const prefix = 'cc.v1.';
const transient = new Map<string, string>();
const changes = new EventTarget();
const warning = 'Storage unavailable or full. Changes kept in this tab only. Export before closing.';
let problem = '';

function notify(key: string) {
  changes.dispatchEvent(new Event(key));
}

function failed() {
  problem = warning;
  notify('!warning');
}

export function useSaveWarning() {
  return useSyncExternalStore((fn) => {
    changes.addEventListener('!warning', fn);
    return () => changes.removeEventListener('!warning', fn);
  }, () => problem);
}

function getRaw(key: string) {
  if (transient.has(key)) return transient.get(key)!;
  try {
    return localStorage.getItem(prefix + key);
  } catch {
    return null;
  }
}

function decode<T>(raw: string | null, initial: T, valid: Validators[string]): T {
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (valid(parsed)) return parsed as T;
    } catch { /* Corrupt or unsupported version. */ }
  }
  return initial;
}

export function readStored<T>(key: string, initial: T, valid: Validators[string]): T {
  return decode(getRaw(key), initial, valid);
}

export function writeStored<T>(key: string, value: T): void {
  const raw = JSON.stringify(value);
  try {
    localStorage.setItem(prefix + key, raw);
    transient.delete(key);
  } catch {
    transient.set(key, raw);
    failed();
  }
  notify(key);
}

export function useStored<T>(
  key: string, initial: T, valid: Validators[string],
): [T, Dispatch<SetStateAction<T>>] {
  const subscribe = useCallback((fn: () => void) => {
    const update = (event: StorageEvent) => {
      if (event.key === null || event.key === prefix + key) fn();
    };
    changes.addEventListener(key, fn);
    window.addEventListener('storage', update);
    return () => {
      changes.removeEventListener(key, fn);
      window.removeEventListener('storage', update);
    };
  }, [key]);
  const raw = useSyncExternalStore(subscribe, () => getRaw(key));
  const defaults = useRef({ initial, valid });
  defaults.current = { initial, valid };
  const value = useMemo(() => decode(raw, defaults.current.initial, defaults.current.valid), [key, raw]);
  const set = useCallback<Dispatch<SetStateAction<T>>>((next) => {
    const { initial, valid } = defaults.current;
    const updated = typeof next === 'function'
      ? (next as (value: T) => T)(readStored(key, initial, valid)) : next;
    if (valid(updated)) writeStored(key, updated);
  }, [key]);
  return [value, set];
}

export const MAX_BACKUP_SIZE = 8 * 1024 * 1024;

export function makeBackup(validators: Validators) {
  const data = Object.create(null) as Record<string, unknown>;
  for (const [key, valid] of Object.entries(validators)) {
    const value = readStored(key, undefined, valid);
    if (value !== undefined) data[key] = value;
  }
  return JSON.stringify({ app: 'ChronicallyCronline', version: 1, data });
}

export function parseBackup(text: string, validators: Validators) {
  const error = new Error('Invalid or incompatible backup. No changes were made.');
  if (text.length > MAX_BACKUP_SIZE) throw error;
  try {
    const backup = JSON.parse(text);
    if (backup?.app !== 'ChronicallyCronline' || backup.version !== 1 ||
        !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) throw error;
    const entries = Object.entries(backup.data);
    if (!entries.length || entries.some(([key, value]) => !Object.hasOwn(validators, key) || !validators[key](value))) throw error;
    return entries;
  } catch {
    throw error;
  }
}

// Only replace records present in the file. Notify React after all writes succeed.
export function restoreBackup(text: string, validators: Validators) {
  const entries = parseBackup(text, validators);
  const previous = new Map<string, string | null>();
  try {
    for (const [key, value] of entries) {
      const old = localStorage.getItem(prefix + key);
      localStorage.setItem(prefix + key, JSON.stringify(value));
      previous.set(key, old);
    }
  } catch {
    for (const [key, value] of previous) {
      if (value === null) localStorage.removeItem(prefix + key);
      else localStorage.setItem(prefix + key, value);
    }
    throw new Error('Cannot save backup. Check browser storage permissions and free space.');
  }
  for (const key of previous.keys()) {
    transient.delete(key);
    notify(key);
  }
  if (!transient.size) {
    problem = '';
    notify('!warning');
  }
}
