import { describe, expect, it } from 'vitest';
import { DEFAULT_GUARD_CONFIG, QuotaGuard, guardConfigFromEnv, passcodeMatches, type GuardConfig } from './guard.js';

function makeGuard(overrides: Partial<GuardConfig> = {}, start = Date.parse('2026-12-03T10:00:00Z')) {
  let now = start;
  const guard = new QuotaGuard(
    { ...DEFAULT_GUARD_CONFIG, passcode: 'basil', ...overrides },
    { now: () => now },
  );
  return { guard, advance: (ms: number) => (now += ms) };
}

describe('passcodeMatches', () => {
  it('matches only the exact passcode', () => {
    expect(passcodeMatches('basil', 'basil')).toBe(true);
    expect(passcodeMatches('basil', 'Basil')).toBe(false);
    expect(passcodeMatches('basil', 'basil ')).toBe(false);
    expect(passcodeMatches('basil', '')).toBe(false);
    expect(passcodeMatches('basil', null)).toBe(false);
  });
});

describe('QuotaGuard', () => {
  it('fails closed when no passcode is configured', () => {
    const { guard } = makeGuard({ passcode: undefined });
    expect(guard.check('scan', 'v1', 'anything')).toMatchObject({ ok: false, status: 503, code: 'not_configured' });
    const { guard: empty } = makeGuard({ passcode: '' });
    expect(empty.check('scan', 'v1', '')).toMatchObject({ ok: false, code: 'not_configured' });
  });

  it('refuses a missing or wrong passcode (S-00-1: no cloud AI without the passcode)', () => {
    const { guard } = makeGuard();
    for (const route of ['passcode', 'scan', 'recipes'] as const) {
      expect(guard.check(route, 'v1', null)).toMatchObject({ ok: false, status: 401, code: 'bad_passcode' });
      expect(guard.check(route, 'v1', 'wrong')).toMatchObject({ ok: false, status: 401, code: 'bad_passcode' });
      expect(guard.check(route, 'v1', 'basil')).toEqual({ ok: true });
    }
  });

  it('rate-limits each visitor per window, including wrong passcode guesses', () => {
    const { guard, advance } = makeGuard();
    const limit = DEFAULT_GUARD_CONFIG.routes.passcode.perVisitor;
    for (let i = 0; i < limit; i++) expect(guard.check('passcode', 'v1', 'guess' + i).ok).toBe(false);
    const blocked = guard.check('passcode', 'v1', 'basil');
    expect(blocked).toMatchObject({ ok: false, status: 429, code: 'rate_limited' });
    // A different visitor is unaffected.
    expect(guard.check('passcode', 'v2', 'basil')).toEqual({ ok: true });
    // After the window the visitor can try again.
    advance(DEFAULT_GUARD_CONFIG.windowMs);
    expect(guard.check('passcode', 'v1', 'basil')).toEqual({ ok: true });
  });

  it('enforces the daily cap across visitors and resets at UTC midnight', () => {
    const { guard, advance } = makeGuard({
      routes: { ...DEFAULT_GUARD_CONFIG.routes, scan: { perVisitor: 100, dailyCap: 3 } },
    });
    expect(guard.check('scan', 'a', 'basil').ok).toBe(true);
    expect(guard.check('scan', 'b', 'basil').ok).toBe(true);
    expect(guard.check('scan', 'c', 'basil').ok).toBe(true);
    const capped = guard.check('scan', 'd', 'basil');
    expect(capped).toMatchObject({ ok: false, status: 429, code: 'daily_cap' });
    expect(capped.ok === false && capped.retryAfterSec).toBe(14 * 60 * 60);
    // Recipes have their own cap.
    expect(guard.check('recipes', 'd', 'basil').ok).toBe(true);
    advance(14 * 60 * 60 * 1000);
    expect(guard.check('scan', 'd', 'basil').ok).toBe(true);
  });

  it('does not count wrong-passcode requests against the daily cap', () => {
    const { guard } = makeGuard({
      routes: { ...DEFAULT_GUARD_CONFIG.routes, scan: { perVisitor: 100, dailyCap: 1 } },
    });
    for (let i = 0; i < 5; i++) guard.check('scan', 'x', 'nope');
    expect(guard.check('scan', 'y', 'basil').ok).toBe(true);
  });
});

describe('guardConfigFromEnv', () => {
  it('reads passcode and caps, ignoring junk', () => {
    const cfg = guardConfigFromEnv({ APP_PASSCODE: 'basil', DAILY_CAP_SCAN: '5', DAILY_CAP_RECIPES: 'lots' });
    expect(cfg.passcode).toBe('basil');
    expect(cfg.routes.scan.dailyCap).toBe(5);
    expect(cfg.routes.recipes.dailyCap).toBe(DEFAULT_GUARD_CONFIG.routes.recipes.dailyCap);
    expect(cfg.routes.scan.perVisitor).toBe(DEFAULT_GUARD_CONFIG.routes.scan.perVisitor);
  });

  it('RATE_LIMIT_PER_VISITOR raises every per-visitor limit (e2e only); 0 or junk keeps defaults', () => {
    const cfg = guardConfigFromEnv({ APP_PASSCODE: 'basil', RATE_LIMIT_PER_VISITOR: '1000' });
    expect(cfg.routes.passcode.perVisitor).toBe(1000);
    expect(cfg.routes.scan.perVisitor).toBe(1000);
    expect(cfg.routes.recipes.perVisitor).toBe(1000);
    for (const value of ['0', 'x']) {
      const kept = guardConfigFromEnv({ RATE_LIMIT_PER_VISITOR: value });
      expect(kept.routes.scan.perVisitor).toBe(DEFAULT_GUARD_CONFIG.routes.scan.perVisitor);
    }
  });
});
