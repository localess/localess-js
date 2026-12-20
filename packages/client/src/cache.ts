/**
 * A cache the client can read and write.
 *
 * Every method may return either a value or a promise, so a Redis- or KV-backed cache is
 * expressible without wrapping. The bundled implementations are all synchronous.
 */
export interface ICache<V> {
  set(key: string, value: V): void | Promise<void>;
  /**
   * Returns the cached value, or `undefined` (or `null`) when there is none. The client reads a cache with this
   * call alone, so an entry that expires between a check and a read can never come back as content.
   */
  get(key: string): V | undefined | Promise<V | undefined>;
  /** Whether the cache holds the key. The client itself does not call it. */
  has(key: string): boolean | Promise<boolean>;
}

export class Cache<V> implements ICache<V> {
  private cache: Map<string, V> = new Map();
  set(key: string, value: V) {
    this.cache.set(key, value);
  }

  get(key: string): V | undefined {
    return this.cache.get(key);
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }
}

export class NoCache<V> implements ICache<V> {
  set(key: string, value: V): void {
    // No-op
  }

  get(key: string): V | undefined {
    return undefined;
  }

  has(key: string): boolean {
    return false;
  }
}

/** How many entries a {@link TTLCache} holds by default before it drops the oldest. */
export const DEFAULT_CACHE_MAX_ENTRIES = 1000;

export class TTLCache<V> implements ICache<V> {
  private cache = new Map<string, { value: V; expiresAt: number }>();
  private readonly maxEntries: number;

  /**
   * Creates a TTLCache with a specified time-to-live (TTL) for each entry and a cap on its size.
   * Each `set` drops the entries that have expired and, over the cap, the oldest ones, so a process
   * that sees many distinct requests (every locale or slug a visitor types) can't grow it without
   * bound.
   * @param ttlMs time-to-live of each entry; default 5 minutes (300000 ms)
   * @param maxEntries most entries held at once; default {@link DEFAULT_CACHE_MAX_ENTRIES}
   */
  constructor(
    private ttlMs: number = 300000,
    maxEntries: number = DEFAULT_CACHE_MAX_ENTRIES
  ) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
  }

  set(key: string, value: V) {
    const now = Date.now();
    this.cache.delete(key);
    this.cache.set(key, { value, expiresAt: now + this.ttlMs });
    // Every entry lives `ttlMs` and a re-set moves its key last, so insertion order is expiry order.
    for (const [oldestKey, entry] of this.cache) {
      if (now <= entry.expiresAt && this.cache.size <= this.maxEntries) break;
      this.cache.delete(oldestKey);
    }
  }

  /** How many entries the cache holds, expired ones it has not dropped yet included. */
  get size(): number {
    return this.cache.size;
  }

  get(key: string): V | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value;
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }
}
