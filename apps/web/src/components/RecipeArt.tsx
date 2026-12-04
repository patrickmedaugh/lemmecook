import type { CSSProperties } from 'react';

// Warm "food-photo" colour pairs (tomato, saffron, herb, berry, crust, plum).
const PALETTES: [string, string][] = [
  ['#e0603f', '#f4a259'],
  ['#e9a23b', '#f6d07a'],
  ['#5f9c52', '#b6d77a'],
  ['#c2456a', '#f08aa0'],
  ['#a86b3c', '#e2b07a'],
  ['#7a4f9a', '#c79ad8'],
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** Decorative colour band standing in for a food photo (no images in Sprint 0). */
export function RecipeArt({ id }: { id: string }) {
  const [a, b] = PALETTES[hash(id) % PALETTES.length]!;
  return <span className="recipe-art" aria-hidden="true" style={{ '--art-a': a, '--art-b': b } as CSSProperties} />;
}
