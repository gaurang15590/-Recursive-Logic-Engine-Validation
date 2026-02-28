/** Generates a short UUID-like identifier */
export function generateId(): string {
  // globalThis.crypto is available in browsers and Node ≥ 19 as a global.
  // For safety we also fall back to a random string.
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  // Fallback: random hex string
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
