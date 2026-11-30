import { DojoFlowDataService } from './types';

/**
 * Private, Session-Scoped In-Memory Media Cache & Request Deduplicator
 *
 * Performance & Security Design:
 * - Strictly in-memory (`WeakMap` keyed by active `DojoFlowDataService` instance).
 *   Never persists image bytes, object URLs, or Firebase tokens to localStorage,
 *   sessionStorage, IndexedDB, or browser Cache Storage.
 * - Switching user session, signing out, or switching Demo/Live mode creates a new
 *   service instance or calls `clearAuthenticatedMediaCache()`, immediately isolating
 *   and revoking prior session object URLs.
 * - Deduplicates concurrent fetches for the same `(service, mediaUrl)` so rendering
 *   a student portrait in both a table row and a detail drawer triggers ONE network
 *   request and ONE Firebase ID / App Check token lookup.
 * - Limits concurrent authenticated proxy downloads per session (`MAX_CONCURRENT_FETCHES`)
 *   to prevent 50-row tables from saturating the browser HTTP connection pool.
 * - Bounds memory via LRU eviction (max entries + max byte budget) with reference
 *   counting so mounted `<img>` tags never lose active blob object URLs.
 * - Never caches error states (401/403/404/5xx) or empty payloads.
 */

const MAX_CACHE_ENTRIES = 120;
const MAX_CACHE_BYTES = 32 * 1024 * 1024; // 32 MiB in-memory ceiling
const MAX_CONCURRENT_FETCHES = 6;

interface CachedMediaEntry {
  url: string;
  objectUrl: string;
  sizeBytes: number;
  refCount: number;
  lastAccessedAt: number;
}

export interface MediaCacheStats {
  hits: number;
  misses: number;
  deduplicated: number;
  networkFetches: number;
  invalidations: number;
  entries: number;
  totalBytes: number;
}

interface MediaCacheBucket {
  entries: Map<string, CachedMediaEntry>;
  inFlight: Map<string, Promise<Blob | null>>;
  totalBytes: number;
  activeFetches: number;
  waitQueue: Array<() => void>;
  stats: Omit<MediaCacheStats, 'entries' | 'totalBytes'>;
}

const serviceBuckets = new WeakMap<DojoFlowDataService, MediaCacheBucket>();

function getOrCreateBucket(service: DojoFlowDataService): MediaCacheBucket {
  let bucket = serviceBuckets.get(service);
  if (!bucket) {
    bucket = {
      entries: new Map(),
      inFlight: new Map(),
      totalBytes: 0,
      activeFetches: 0,
      waitQueue: [],
      stats: {
        hits: 0,
        misses: 0,
        deduplicated: 0,
        networkFetches: 0,
        invalidations: 0,
      },
    };
    serviceBuckets.set(service, bucket);
  }
  return bucket;
}

function safeRevokeObjectUrl(objectUrl: string): void {
  try {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Ignore revocation errors in non-browser test runtimes
  }
}

function safeCreateObjectUrl(blob: Blob): string {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return URL.createObjectURL(blob);
  }
  return `blob:dojoflow-memory-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function evictLruIfNeeded(bucket: MediaCacheBucket): void {
  if (
    bucket.entries.size <= MAX_CACHE_ENTRIES &&
    bucket.totalBytes <= MAX_CACHE_BYTES
  ) {
    return;
  }

  // Sort unreferenced entries oldest-first so mounted <img> references stay safe
  const candidates = Array.from(bucket.entries.values())
    .filter((entry) => entry.refCount <= 0)
    .sort((a, b) => a.lastAccessedAt - b.lastAccessedAt);

  for (const entry of candidates) {
    if (
      bucket.entries.size <= MAX_CACHE_ENTRIES &&
      bucket.totalBytes <= MAX_CACHE_BYTES
    ) {
      break;
    }
    bucket.entries.delete(entry.url);
    bucket.totalBytes = Math.max(0, bucket.totalBytes - entry.sizeBytes);
    safeRevokeObjectUrl(entry.objectUrl);
  }
}

async function runWithConcurrencyLimit<T>(
  bucket: MediaCacheBucket,
  task: () => Promise<T>,
): Promise<T> {
  if (bucket.activeFetches >= MAX_CONCURRENT_FETCHES) {
    await new Promise<void>((resolve) => {
      bucket.waitQueue.push(resolve);
    });
  }

  bucket.activeFetches += 1;
  try {
    return await task();
  } finally {
    bucket.activeFetches = Math.max(0, bucket.activeFetches - 1);
    const next = bucket.waitQueue.shift();
    if (next) next();
  }
}

export interface AcquiredMediaHandle {
  objectUrl: string | null;
  fromCache: boolean;
  sizeBytes: number;
  release: () => void;
}

/**
 * Acquires a private authenticated blob object URL for `mediaUrl` through the
 * active `service.fetchMediaBlob` method, with in-memory LRU caching and
 * concurrent in-flight request deduplication.
 */
export async function acquireAuthenticatedMedia(
  service: DojoFlowDataService,
  mediaUrl: string,
  options?: { bypassCache?: boolean; signal?: AbortSignal },
): Promise<AcquiredMediaHandle | null> {
  const trimmed = mediaUrl.trim();
  if (!trimmed || !service.fetchMediaBlob) {
    return null;
  }

  const bucket = getOrCreateBucket(service);

  if (options?.bypassCache) {
    invalidateAuthenticatedMediaUrl(service, trimmed);
  } else {
    const existing = bucket.entries.get(trimmed);
    if (existing) {
      existing.refCount += 1;
      existing.lastAccessedAt = Date.now();
      bucket.stats.hits += 1;
      let released = false;
      return {
        objectUrl: existing.objectUrl,
        fromCache: true,
        sizeBytes: existing.sizeBytes,
        release: () => {
          if (released) return;
          released = true;
          existing.refCount = Math.max(0, existing.refCount - 1);
          evictLruIfNeeded(bucket);
        },
      };
    }
  }

  let pendingPromise = bucket.inFlight.get(trimmed);
  if (pendingPromise) {
    bucket.stats.deduplicated += 1;
  } else {
    bucket.stats.misses += 1;
    // Do not pass a single component's AbortSignal into the shared deduplicated
    // network promise, so unmounting one thumbnail doesn't cancel a sibling view.
    let taskPromise!: Promise<Blob | null>;
    taskPromise = (async () => {
      try {
        return await runWithConcurrencyLimit(bucket, () => {
          bucket.stats.networkFetches += 1;
          return service.fetchMediaBlob!(trimmed);
        });
      } finally {
        if (bucket.inFlight.get(trimmed) === taskPromise) {
          bucket.inFlight.delete(trimmed);
        }
      }
    })();
    pendingPromise = taskPromise;
    bucket.inFlight.set(trimmed, taskPromise);
  }

  const blob = await pendingPromise;

  if (options?.signal?.aborted) {
    return null;
  }

  if (!blob || blob.size === 0) {
    return {
      objectUrl: null,
      fromCache: false,
      sizeBytes: 0,
      release: () => {},
    };
  }

  // Re-check if another concurrent caller already populated the cache entry
  let entry = bucket.entries.get(trimmed);
  if (!entry) {
    entry = {
      url: trimmed,
      objectUrl: safeCreateObjectUrl(blob),
      sizeBytes: blob.size,
      refCount: 0,
      lastAccessedAt: Date.now(),
    };
    bucket.entries.set(trimmed, entry);
    bucket.totalBytes += blob.size;
  }

  entry.refCount += 1;
  entry.lastAccessedAt = Date.now();
  evictLruIfNeeded(bucket);

  let released = false;
  return {
    objectUrl: entry.objectUrl,
    fromCache: false,
    sizeBytes: entry.sizeBytes,
    release: () => {
      if (released) return;
      released = true;
      entry!.refCount = Math.max(0, entry!.refCount - 1);
      evictLruIfNeeded(bucket);
    },
  };
}

/**
 * Invalidates a single cached media URL (e.g. immediately after replacing a
 * student portrait or organisation logo, or on user-triggered retry).
 */
export function invalidateAuthenticatedMediaUrl(
  service: DojoFlowDataService,
  mediaUrl: string,
): void {
  const trimmed = mediaUrl.trim();
  if (!trimmed) return;
  const bucket = serviceBuckets.get(service);
  if (!bucket) return;

  bucket.stats.invalidations += 1;
  const existing = bucket.entries.get(trimmed);
  if (existing) {
    bucket.entries.delete(trimmed);
    bucket.totalBytes = Math.max(0, bucket.totalBytes - existing.sizeBytes);
    if (existing.refCount <= 0) {
      safeRevokeObjectUrl(existing.objectUrl);
    }
  }
}

/**
 * Clears all cached private media blobs for a service session (e.g. on sign-out,
 * user change, or organisation switch).
 */
export function clearAuthenticatedMediaCache(
  service: DojoFlowDataService,
): void {
  const bucket = serviceBuckets.get(service);
  if (!bucket) return;

  for (const entry of bucket.entries.values()) {
    safeRevokeObjectUrl(entry.objectUrl);
  }
  bucket.entries.clear();
  bucket.inFlight.clear();
  bucket.totalBytes = 0;
}

/**
 * Exposes internal cache statistics strictly for automated performance testing.
 */
export function getAuthenticatedMediaCacheStats(
  service: DojoFlowDataService,
): MediaCacheStats {
  const bucket = serviceBuckets.get(service);
  if (!bucket) {
    return {
      hits: 0,
      misses: 0,
      deduplicated: 0,
      networkFetches: 0,
      invalidations: 0,
      entries: 0,
      totalBytes: 0,
    };
  }
  return {
    ...bucket.stats,
    entries: bucket.entries.size,
    totalBytes: bucket.totalBytes,
  };
}
