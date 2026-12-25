import { getIngredient, SIZES, type IngredientId, type SizeId } from "./ingredients";

export interface Slot {
  x: number;
  z: number;
}

/** Places chosen by hand, in board units from the centre. */
export type Spots = Partial<Record<IngredientId, Slot>>;

const ITERATIONS = 260;

const clamp = (n: number, limit: number) => Math.min(limit, Math.max(-limit, n));

/**
 * Finds a place on the board for every picked ingredient.
 *
 * Each ingredient is a circle that starts at its preferred spot. Circles push each other apart and
 * are clamped to the board until they settle. The pull back to the preferred spot fades out, so
 * early iterations keep the composition and late ones only resolve overlaps. No randomness: the
 * same picks always give the same board, whatever order they were chosen in.
 */
export function layoutBoard(picks: readonly IngredientId[], size: SizeId, spots: Spots = {}): Map<IngredientId, Slot> {
  const halfW = SIZES[size].w / 2;
  const halfD = SIZES[size].d / 2;
  const nodes = [...picks].sort().map((id) => {
    const { radius: r, anchor } = getIngredient(id);
    const spot = spots[id];
    const home = spot
      ? { x: clamp(spot.x, halfW - r), z: clamp(spot.z, halfD - r) }
      : { x: anchor[0] * (halfW - r), z: anchor[1] * (halfD - r) };
    // A piece placed by hand holds its ground; the others make room for it.
    return { id, r, home, grip: spot ? 6 : 1, x: home.x, z: home.z };
  });

  for (let step = 0; step < ITERATIONS; step++) {
    const pull = 0.06 * Math.max(0, 1 - step / (ITERATIONS * 0.6));
    for (const n of nodes) {
      n.x += (n.home.x - n.x) * pull * n.grip;
      n.z += (n.home.z - n.z) * pull * n.grip;
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = b.x - a.x;
        const dz = b.z - a.z;
        // Two pieces dropped on the very same point still need a way out.
        if (dx === 0 && dz === 0) dx = 1e-6;
        const dist = Math.hypot(dx, dz);
        const overlap = a.r + b.r - dist;
        if (overlap <= 0) continue;
        const ux = (dx / dist) * overlap * 0.5;
        const uz = (dz / dist) * overlap * 0.5;
        a.x -= ux;
        a.z -= uz;
        b.x += ux;
        b.z += uz;
      }
    }
    for (const n of nodes) {
      n.x = clamp(n.x, halfW - n.r);
      n.z = clamp(n.z, halfD - n.r);
    }
  }
  return new Map(nodes.map((n) => [n.id, { x: n.x, z: n.z }]));
}
