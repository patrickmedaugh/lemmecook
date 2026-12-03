import { describe, expect, it } from 'vitest';
import { toBase64 } from './resizePhoto';

const bytesOf = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

describe('toBase64', () => {
  it.each([
    ['', ''],
    ['M', 'TQ=='],
    ['Ma', 'TWE='],
    ['Man', 'TWFu'],
  ])('%j -> %s', (input, expected) => {
    expect(toBase64(bytesOf(input))).toBe(expected);
  });

  it('round-trips inputs larger than one chunk', () => {
    const bytes = new Uint8Array(0x8000 + 5).map((_, i) => (i * 37) % 256);
    const decoded = Uint8Array.from(atob(toBase64(bytes)), (c) => c.charCodeAt(0));
    expect(decoded).toEqual(bytes);
  });
});
