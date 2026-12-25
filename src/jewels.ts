/**
 * Jewellery drawn from simple shapes on a 120 x 120 grid, so metal and stone colours show without photos.
 * scripts/export-dart.mjs writes the same shapes into the Flutter package.
 */
export type Kind = 'ring' | 'studs' | 'jhumka' | 'necklace' | 'pendant' | 'bangle' | 'nosepin' | 'tikka';
/** c: circle x,y,r. a: arc cx,cy,rx,ry,start,sweep,width. d: upper half-disc cx,cy,rx,ry. Colour: m metal, g stone, w shine. */
export type Part = ['c', number, number, number, Ink] | ['a', number, number, number, number, number, number, number, Ink] | ['d', number, number, number, number, Ink];
type Ink = 'm' | 'g' | 'w';
const r1 = (n: number) => Math.round(n * 10) / 10;
const round = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number, r: number, ink: Ink): Part[] =>
  Array.from({ length: n }, (_, i) => { const t = (from + (to - from) * i / (n - 1)) * Math.PI / 180; return ['c', r1(cx + rx * Math.cos(t)), r1(cy + ry * Math.sin(t)), r, ink]; });

export const jewels: Record<Kind, Part[]> = {
  ring: [['a', 60, 74, 34, 34, 0, 360, 9, 'm'], ['c', 47, 34, 4, 'm'], ['c', 73, 34, 4, 'm'], ['c', 60, 15, 4, 'm'], ['c', 60, 30, 14, 'g'], ['c', 55, 25, 3.5, 'w']],
  studs: [30, 90].flatMap((x): Part[] => [...round(x, 60, 15, 15, 0, 315, 8, 7.5, 'm'), ['c', x, 60, 10, 'g'], ['c', x - 3, 57, 2.6, 'w']]),
  jhumka: [31, 89].flatMap((x): Part[] => [['c', x, 24, 11, 'm'], ['c', x, 24, 6, 'g'], ['a', x, 41, 4, 5, 0, 360, 2.5, 'm'], ['d', x, 82, 23, 34, 'm'], ['a', x, 70, 15, 4, 0, 180, 2.5, 'g'], ...round(x, 88, 20, 3, 180, 0, 6, 4, 'g')]),
  necklace: [['a', 60, 16, 46, 62, 8, 164, 5, 'm'], ...round(60, 18, 46, 68, 25, 155, 9, 7, 'm'), ...round(60, 18, 46, 68, 25, 155, 9, 3.8, 'g'), ['c', 60, 101, 12, 'm'], ['c', 60, 101, 7, 'g'], ['c', 57.5, 98.5, 2, 'w']],
  pendant: [['a', 60, 6, 38, 58, 5, 170, 2.5, 'm'], ['c', 60, 67, 4, 'm'], ['c', 60, 89, 20, 'm'], ['c', 60, 89, 12, 'g'], ['c', 55, 84, 3.2, 'w']],
  bangle: [['a', 60, 60, 47, 47, 0, 360, 5, 'm'], ['a', 60, 60, 36, 36, 0, 360, 5, 'm'], ...round(60, 60, 41.5, 41.5, 0, 337.5, 16, 4, 'g')],
  nosepin: [['a', 60, 58, 32, 32, 70, 325, 4.5, 'm'], ...round(60, 58, 32, 32, 105, 165, 3, 6, 'm'), ['c', 60, 90, 9, 'g'], ['c', 57, 87, 2.4, 'w']],
  tikka: [['a', 60, 8, 0.1, 54, 0, 180, 3, 'm'], ['c', 60, 16, 4, 'm'], ['c', 60, 32, 4, 'g'], ['c', 60, 48, 4, 'm'], ...round(60, 78, 18, 18, 0, 330, 12, 5, 'm'), ['c', 60, 78, 16, 'm'], ['c', 60, 78, 10, 'g'], ['c', 56, 74, 3, 'w'], ['c', 60, 107, 6, 'g']],
};
