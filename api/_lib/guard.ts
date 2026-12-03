// Free-quota guard: passcode + per-visitor rate limit + daily cap.
// In-memory per serverless instance (Vercel Hobby, no paid store). See
// DECISIONS.md 2026-12-03: an instance that is recycled forgets its counters
// and parallel instances each count separately. That only means we might
// hand Google a few more calls than our cap; the free tier has no billing,
// so the worst case is Google's own "quota exceeded", never a bill.
import { createHash, timingSafeEqual } from 'node:crypto';

export type GuardedRoute = 'passcode' | 'scan' | 'recipes';

export interface RouteLimits {
  /** Max requests per visitor per window. */
  perVisitor: number;
  /** Max requests across all visitors per UTC day (0 = no daily cap, used for /api/passcode). */
  dailyCap: number;
}

export interface GuardConfig {
  /** APP_PASSCODE. If missing or empty every request is refused (fail closed). */
  passcode: string | undefined;
  windowMs: number;
  routes: Record<GuardedRoute, RouteLimits>;
}

export interface Clock {
  now(): number;
}

export type GuardResult =
  | { ok: true }
  | {
      ok: false;
      status: 401 | 429 | 503;
      code: 'not_configured' | 'bad_passcode' | 'rate_limited' | 'daily_cap';
      retryAfterSec?: number;
    };

export const DEFAULT_GUARD_CONFIG: Omit<GuardConfig, 'passcode'> = {
  windowMs: 10 * 60 * 1000,
  routes: {
    passcode: { perVisitor: 10, dailyCap: 0 },
    scan: { perVisitor: 10, dailyCap: 100 },
    recipes: { perVisitor: 20, dailyCap: 200 },
  },
};

const MAX_TRACKED_VISITORS = 5000;

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Constant-time passcode comparison (hashing first makes lengths equal). */
export function passcodeMatches(expected: string, given: string | null): boolean {
  if (given === null) return false;
  return timingSafeEqual(digest(expected), digest(given));
}

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export class QuotaGuard {
  private readonly windows = new Map<string, { start: number; count: number }>();
  private daily = { day: '', counts: new Map<GuardedRoute, number>() };

  constructor(
    private readonly config: GuardConfig,
    private readonly clock: Clock = { now: () => Date.now() },
  ) {}

  /**
   * Checks and, if allowed, counts one request. Order: per-visitor rate limit
   * first (so passcode guessing is throttled), then passcode, then daily cap.
   * `visitorId` must already be hashed — raw IPs are never kept.
   */
  check(route: GuardedRoute, visitorId: string, passcode: string | null): GuardResult {
    const expected = this.config.passcode;
    if (!expected) return { ok: false, status: 503, code: 'not_configured' };

    const now = this.clock.now();
    const limits = this.config.routes[route];

    const key = `${route}:${visitorId}`;
    let win = this.windows.get(key);
    if (!win || now - win.start >= this.config.windowMs) {
      if (this.windows.size >= MAX_TRACKED_VISITORS) this.prune(now);
      win = { start: now, count: 0 };
      this.windows.set(key, win);
    }
    if (win.count >= limits.perVisitor) {
      const retryAfterSec = Math.ceil((win.start + this.config.windowMs - now) / 1000);
      return { ok: false, status: 429, code: 'rate_limited', retryAfterSec };
    }
    win.count += 1;

    if (!passcodeMatches(expected, passcode)) {
      return { ok: false, status: 401, code: 'bad_passcode' };
    }

    if (limits.dailyCap > 0) {
      const today = utcDay(now);
      if (this.daily.day !== today) this.daily = { day: today, counts: new Map() };
      const used = this.daily.counts.get(route) ?? 0;
      if (used >= limits.dailyCap) {
        const nextMidnight = Date.parse(`${today}T00:00:00Z`) + 24 * 60 * 60 * 1000;
        return {
          ok: false,
          status: 429,
          code: 'daily_cap',
          retryAfterSec: Math.ceil((nextMidnight - now) / 1000),
        };
      }
      this.daily.counts.set(route, used + 1);
    }
    return { ok: true };
  }

  private prune(now: number): void {
    for (const [key, win] of this.windows) {
      if (now - win.start >= this.config.windowMs) this.windows.delete(key);
    }
    // Still full (a flood of distinct visitors): drop everything rather than grow without bound.
    if (this.windows.size >= MAX_TRACKED_VISITORS) this.windows.clear();
  }
}

function intFromEnv(value: string | undefined, fallback: number): number {
  const n = value === undefined ? Number.NaN : Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * Reads APP_PASSCODE, DAILY_CAP_SCAN, DAILY_CAP_RECIPES and (tests only)
 * RATE_LIMIT_PER_VISITOR from the environment. Playwright raises the
 * per-visitor limit because every e2e request comes from one localhost visitor.
 */
export function guardConfigFromEnv(env: Record<string, string | undefined>): GuardConfig {
  const d = DEFAULT_GUARD_CONFIG.routes;
  const perVisitor = (fallback: number) => intFromEnv(env.RATE_LIMIT_PER_VISITOR, fallback) || fallback;
  return {
    passcode: env.APP_PASSCODE,
    windowMs: DEFAULT_GUARD_CONFIG.windowMs,
    routes: {
      passcode: { ...d.passcode, perVisitor: perVisitor(d.passcode.perVisitor) },
      scan: {
        perVisitor: perVisitor(d.scan.perVisitor),
        dailyCap: intFromEnv(env.DAILY_CAP_SCAN, d.scan.dailyCap),
      },
      recipes: {
        perVisitor: perVisitor(d.recipes.perVisitor),
        dailyCap: intFromEnv(env.DAILY_CAP_RECIPES, d.recipes.dailyCap),
      },
    },
  };
}
