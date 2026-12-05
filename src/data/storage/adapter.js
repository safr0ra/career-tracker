/**
 * Storage adapter contract (async for future HTTP backends).
 * @typedef {{
 *   get(key: string): Promise<unknown | null>,
 *   set(key: string, value: unknown): Promise<void>,
 *   remove(key: string): Promise<void>,
 *   clear(): Promise<void>
 * }} StorageAdapter
 */

export class StorageError extends Error {
  /**
   * @param {string} message
   * @param {'quota' | 'corrupt' | 'unavailable' | 'unknown'} code
   */
  constructor(message, code = "unknown") {
    super(message);
    this.name = "StorageError";
    this.code = code;
  }
}
