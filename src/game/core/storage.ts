/**
 * Safe localStorage helpers for small client-side preferences/records.
 * All access is guarded so private browsing, quota errors, or non-browser
 * environments never break the game.
 */

export function readLocalStorage(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocalStorage(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') {
      return;
    }
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures (private mode, quota, disabled storage).
  }
}
