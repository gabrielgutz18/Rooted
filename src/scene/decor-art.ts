// The pixel art of the decorations in src/lib/decor.ts: one letter per colour, '.' empty. The tree's
// scene draws them (src/scene/ornaments.ts, src/scene/land-decor.ts) and so do the previews in
// Menu → Decorations (src/components/Decorations.tsx), so they look the same in both.

export type Art = string[];
export type ArtPal = Record<string, string>;

// ---------- the hanging star (epic): glows yellow ----------

/** Y: gold, W: white-hot middle, o: the shaded edge. Its thread ties on at the top point. BIG on a grown tree, XL seen close up. */
export const STAR_BIG: Art = ['...Y...', '...Y...', '..YWY..', 'YYWWWYo', '.YYWYo.', '..YYo..', '.YY.Yo.', '.Y...o.'];
export const STAR_XL: Art = ['....Y....', '....Y....', '...YWY...', 'YYYYWYYYo', '.YYWWWYo.', '..YWWYo..', '..YYYYo..', '.YY...Yo.', '.Y.....o.'];
export const STAR_PAL: ArtPal = { Y: '#ffd23f', W: '#fff6c8', o: '#d99a1e' };
/** Its glow. */
export const STAR_GLOW = '#ffd84a';

// ---------- candy canes ----------

/** Hung by the hook (its hollow, rows 2 and 3, goes over the branch): R red, W white, in diagonal stripes. */
const stripes = (rows: string[]): Art => rows.map((row, y) => [...row].map((ch, x) => (ch === '#' ? ((x + y) % 4 < 2 ? 'R' : 'W') : '.')).join(''));
export const CANE_BIG: Art = stripes(['.####.', '######', '##..##', '##..##', '....##', '....##', '....##', '....##', '....##', '....##', '....##', '....##']);
export const CANE_XL: Art = stripes([
  '..####.', '.######', '##...##', '##...##', '##...##', '.....##', '.....##', '.....##', '.....##', '.....##', '.....##', '.....##', '.....##', '.....##', '.....##',
]);
export const CANE_PAL: ArtPal = { R: '#e0302e', W: '#f6f2ee' };

// ---------- mini lanterns ----------

/** k: the iron frame, L: the lit glass, F: the flame. Its thread ties on at the ring. */
export const LANTERN_BIG: Art = ['..k..', '.k.k.', '.kkk.', 'kkkkk', 'kLFLk', 'kLFLk', 'kLLLk', 'kkkkk', '.kkk.'];
export const LANTERN_XL: Art = ['...k...', '..k.k..', '..kkk..', '.kkkkk.', 'kkkkkkk', 'kLLFLLk', 'kLFFFLk', 'kLLFLLk', 'kLLLLLk', 'kkkkkkk', '.kkkkk.'];
export const LANTERN_PAL: ArtPal = { k: '#3a2a1e', L: '#ffb347', F: '#fff2c0' };
/** The glass when the flame is low, and the warm glow round it. */
export const LANTERN_DIM = '#8a4a1c';
export const LANTERN_GLOW = '#ffb04a';

// ---------- the snowman: stands on the land ----------

/** Drawn at this size in the previews, and doubled (with Scale2x) in the scene, like the animals. */
export const SNOWMAN: Art = [
  '....kkkk....',
  '....kkkk....',
  '....hhhh....',
  '...kkkkkk...',
  '....wwww....',
  '...wkwwks...',
  '...wwwwooo..',
  '....wwss....',
  '...rrrrrr...',
  'b..wwwwds..b',
  '.bwwwkwdwsb.',
  '..wwwwwwss..',
  '...wwkwss...',
  '..wwwwwwss..',
  '.wwwwkwwwss.',
  '.wwwwwwwwss.',
  '.wwwwwwwsss.',
  '..swwwwsss..',
];
export const SNOWMAN_PAL: ArtPal = {
  k: '#24202c', // the hat, the coal eyes and buttons
  h: '#c8303a', // the hat's band
  w: '#eef4fc', // snow
  s: '#b8c8e0', // snow in shadow
  o: '#f08a24', // the carrot
  r: '#d23a3e', // the scarf
  d: '#8e2230', // its hanging end
  b: '#6a4428', // the stick arms
};

// ---------- gifts: a little pile of them on the land ----------

/** A red one with a gold ribbon, a blue one with a white ribbon behind, and a green one in front. */
export const GIFTS: Art = [
  '.A.A.......',
  '..A........',
  'aaAaa..C.C.',
  'aaAaa...C..',
  'AAAAA.ccCcc',
  'aaAaa.ccCcc',
  'aaAbbBbbCCC',
  'aaAbbBbbcCc',
  'aaAbbBbbcCc',
];
export const GIFTS_PAL: ArtPal = {
  a: '#d4343c',
  A: '#f4c84a',
  b: '#2f9a4a',
  B: '#e04848',
  c: '#3a6ad8',
  C: '#f0f4fa',
};

/** The size of a piece of art: its longest row, and its rows. */
export const artSize = (art: Art) => ({ w: Math.max(...art.map((r) => r.length)), h: art.length });
