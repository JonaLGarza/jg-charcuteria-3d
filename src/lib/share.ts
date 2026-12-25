import { DEFAULT_PICKS, DEFAULT_SIZE, isIngredientId, SIZES, type IngredientId, type SizeId } from "./ingredients";
import type { Spots } from "./layout";

export interface BoardState {
  size: SizeId;
  picks: IngredientId[];
  /** Pieces the visitor moved by hand. */
  spots: Spots;
}

/** `m.salami.brie_-120_45`: size, ingredients and, for moved pieces, their place in hundredths of a unit. */
export const encodeBoard = ({ size, picks, spots }: BoardState): string =>
  [size, ...picks.map((id) => {
    const spot = spots[id];
    return spot ? `${id}_${Math.round(spot.x * 100)}_${Math.round(spot.z * 100)}` : id;
  })].join(".");

/** Reads a shared board. Unknown ingredients and duplicates are dropped; an unusable value gives the default board. */
export function decodeBoard(value: string | null): BoardState {
  const [size, ...parts] = (value ?? "").split(".");
  if (!Object.hasOwn(SIZES, size)) return { size: DEFAULT_SIZE, picks: [...DEFAULT_PICKS], spots: {} };
  const board: BoardState = { size: size as SizeId, picks: [], spots: {} };
  for (const part of parts) {
    const [, id, x, z] = /^([a-z]+)(?:_(-?\d{1,3})_(-?\d{1,3}))?$/.exec(part) ?? [];
    if (!id || !isIngredientId(id) || board.picks.includes(id) || board.picks.length >= SIZES[board.size].max) continue;
    board.picks.push(id);
    if (x && z) board.spots[id] = { x: Number(x) / 100, z: Number(z) / 100 };
  }
  return board;
}
