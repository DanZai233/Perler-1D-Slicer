export const PALETTE = [
  '#ef4444', // red
  '#f97316', // orange
  '#f59e0b', // yellow
  '#22c55e', // green
  '#3b82f6', // blue
  '#a855f7', // purple
  '#ec4899', // pink
  '#ffffff', // white
  '#09090b', // black
  '#a1a1aa', // gray
  'transparent' // empty
];

export type PrintStrategy = 'zigzag' | 'typewriter';

export interface GridPos {
  x: number;
  y: number;
}
