/**
 * 128-bit random hex id (DATA_MODEL.md section 1). Lives outside src/engine on purpose: the engine
 * may not use randomness, but storage ids do not need to be reproducible.
 */
export function randomId(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) {
    c.getRandomValues(bytes);
  } else {
    // crypto can be missing on some file:// contexts; ids only need to be unlikely to collide.
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
