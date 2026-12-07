/**
 * Shared utility functions used across frontend features.
 */

/**
 * Generates a unique identifier.
 *
 * Uses the browser's UUID generator when available.
 * Falls back to a timestamp and random value otherwise.
 *
 * @returns {string} A unique identifier.
 */
export function makeId() {
  return globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
