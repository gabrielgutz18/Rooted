// The snowy plain's little picture (scenery, src/lib/decor.ts), in the same one-letter-per-colour
// pixel art as src/scene/decor-art.ts: snowy hills under a night sky, a snowy pine on the plain
// and drifts in front. It shows on its tab in Menu → Decorations and beside its task in the
// Christmas event. The scene itself is drawn by src/scene/backdrop.ts.

import type { Art, ArtPal } from './decor-art';

/** s: sky, m: moon, h: far hill, H: its shade, p/P: pine, w: snow, b: its blue shade, t: trunk. */
export const SNOWFIELD: Art = [
  'sssssssssmms',
  'sssssssssmms',
  'sssswsssssss',
  'ssswpwsssssh',
  'shhwpPssshhh',
  'hhwwpPwhhhhH',
  'hhppwPPPhhHH',
  'wwwwwtwwwwHb',
  'wwbbwwwwwbbw',
  'wwwwwwwwwwww',
];

export const SNOWFIELD_PAL: ArtPal = {
  s: '#2a3a66',
  m: '#f6eec8',
  h: '#c6d4e6',
  H: '#9fb2cc',
  p: '#2f6a4a',
  P: '#1f4c36',
  w: '#f4f8fc',
  b: '#c4d4e6',
  t: '#5a3b28',
};
