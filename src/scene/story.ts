import type { Category } from "../lib/ingredients";

/** Section order on the page. `motion.progress` counts in these. */
export const STAGES = ["hero", "meat", "cheese", "extra", "ideas", "build"] as const;
export type Stage = (typeof STAGES)[number];

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Shot {
  /** Camera distance, height angle and side angle (radians) around the board. */
  dist: number;
  pitch: number;
  yaw: number;
  /** Look-at height. */
  y: number;
  /** Where the board sits on screen, as a fraction from the centre: wide screens, then tall ones. */
  wide: readonly [number, number];
  tall: readonly [number, number];
}

const SHOTS: readonly Shot[] = [
  { dist: 15.5, pitch: 0.4, yaw: -0.4, y: 1.15, wide: [0.19, 0.02], tall: [0, -0.17] },
  { dist: 15.4, pitch: 0.66, yaw: 0.35, y: 0.2, wide: [0.22, 0], tall: [0, -0.2] },
  { dist: 15.4, pitch: 0.6, yaw: -0.4, y: 0.2, wide: [-0.22, 0], tall: [0, -0.2] },
  { dist: 15.4, pitch: 0.8, yaw: 0.25, y: 0.1, wide: [0.22, 0], tall: [0, -0.2] },
  { dist: 17, pitch: 1.12, yaw: -0.3, y: 0, wide: [-0.22, 0], tall: [0, -0.24] },
  { dist: 18.6, pitch: 0.92, yaw: 0, y: 0, wide: [-0.225, 0], tall: [0, -0.262] },
];

/** Camera for a scroll position. It holds around the middle of each section and travels between them. */
export function shotAt(progress: number): Shot {
  const at = Math.max(0, Math.min(SHOTS.length - 1, progress - 0.5));
  const i = Math.min(SHOTS.length - 2, Math.floor(at));
  const t = smooth(clamp01((at - i - 0.2) / 0.6));
  const [a, b] = [SHOTS[i], SHOTS[i + 1]];
  const pair = (p: readonly [number, number], q: readonly [number, number]) => [mix(p[0], q[0], t), mix(p[1], q[1], t)] as const;
  return {
    dist: mix(a.dist, b.dist, t), pitch: mix(a.pitch, b.pitch, t), yaw: mix(a.yaw, b.yaw, t), y: mix(a.y, b.y, t),
    wide: pair(a.wide, b.wide), tall: pair(a.tall, b.tall),
  };
}

/** How far an ingredient has travelled from the air (0) to the board (1). `order` is its place within its category, 0..1. */
export function landing(category: Category, order: number, progress: number) {
  const start = STAGES.indexOf(category) - 0.22 + order * 0.32;
  return clamp01((progress - start) / 0.34);
}
