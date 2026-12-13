/**
 * In-memory sliding-window rate limiter for on-premise deployment.
 * No external dependencies (Redis, Upstash, etc.) required.
 *
 * Uses a Map of IP/identifier -> timestamp[] to enforce request limits.
 * Automatically prunes expired entries every 5 minutes to prevent memory leaks.
 */

interface RateLimitConfig {
  /** Maximum number of requests allowed within the window */
  maxRequests: number;
  /** Time window in milliseconds */
  windowMs: number;
}

interface RateLimitEntry {
  timestamps: number[];
  windowMs: number;
}

const stores = new Map<string, Map<string, RateLimitEntry>>();

// Cleanup stale entries every 5 minutes
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  stores.forEach((store) => {
    store.forEach((entry, key) => {
      entry.timestamps = entry.timestamps.filter((t: number) => now - t < entry.windowMs);
      if (entry.timestamps.length === 0) {
        store.delete(key);
      }
    });
  });
}, 5 * 60 * 1000);
cleanupTimer.unref();

function getStore(name: string): Map<string, RateLimitEntry> {
  if (!stores.has(name)) {
    stores.set(name, new Map());
  }
  return stores.get(name)!;
}

/**
 * Check if a request should be rate-limited.
 * @returns { limited: boolean, remaining: number, retryAfterMs: number }
 */
export function checkRateLimit(
  storeName: string,
  identifier: string,
  config: RateLimitConfig
): { limited: boolean; remaining: number; retryAfterMs: number } {
  const store = getStore(storeName);
  const now = Date.now();
  const windowStart = now - config.windowMs;

  let entry = store.get(identifier);
  if (!entry) {
    entry = { timestamps: [], windowMs: config.windowMs };
    store.set(identifier, entry);
  }

  // Prune timestamps outside the current window
  entry.timestamps = entry.timestamps.filter((t) => t > windowStart);

  if (entry.timestamps.length >= config.maxRequests) {
    const oldestInWindow = entry.timestamps[0];
    const retryAfterMs = oldestInWindow + config.windowMs - now;
    return {
      limited: true,
      remaining: 0,
      retryAfterMs: Math.max(retryAfterMs, 0),
    };
  }

  entry.timestamps.push(now);
  return {
    limited: false,
    remaining: config.maxRequests - entry.timestamps.length,
    retryAfterMs: 0,
  };
}

// ─── Preconfigured limiters for auth endpoints ────────────────────

/** Login: 5 attempts per 15 minutes per IP/email */
export const LOGIN_LIMIT = { maxRequests: 5, windowMs: 15 * 60 * 1000 };

/** Registration: 3 attempts per hour per IP */
export const REGISTER_LIMIT = { maxRequests: 3, windowMs: 60 * 60 * 1000 };

/** Password reset request: 3 per hour per IP */
export const PASSWORD_RESET_LIMIT = { maxRequests: 3, windowMs: 60 * 60 * 1000 };
