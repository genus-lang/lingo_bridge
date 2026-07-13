/**
 * Lightweight in-memory translation cache for the content script context.
 * We intentionally avoid Dexie/IndexedDB here because:
 * 1. Chrome rejects content scripts that bundle Dexie (UTF-8 non-character issue).
 * 2. An in-memory LRU cache is fast enough for a single browser session.
 *
 * The Popup (separate context) still uses the full Dexie DB for History display.
 */

const MAX_CACHE_SIZE = 200;
const cache = new Map<string, string>();

export function getCachedTranslationSync(hash: string): string | null {
  return cache.get(hash) || null;
}

export function cacheTranslationSync(hash: string, translation: string): void {
  if (cache.size >= MAX_CACHE_SIZE) {
    // Evict the oldest entry
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(hash, translation);
}

export function makeHash(text: string): string {
  // Simple, safe hash that avoids btoa() issues with unicode
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) + h) ^ text.charCodeAt(i);
    h = h >>> 0; // keep unsigned 32-bit
  }
  return h.toString(36);
}
