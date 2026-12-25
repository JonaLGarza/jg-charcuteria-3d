import { DEFAULT_PICKS, DEFAULT_SIZE, isIngredientId, SIZES, type IngredientId, type SizeId } from "./ingredients";

export interface BoardState {
  size: SizeId;
  picks: IngredientId[];
}

/** `m.salami.brie`: short, readable and stable in a URL. */
export const encodeBoard = ({ size, picks }: BoardState): string => [size, ...picks].join(".");

/** Reads a shared board. Unknown ingredients and duplicates are dropped; an unusable value gives the default board. */
export function decodeBoard(value: string | null): BoardState {
  const [size, ...ids] = (value ?? "").split(".");
  if (!Object.hasOwn(SIZES, size)) return { size: DEFAULT_SIZE, picks: [...DEFAULT_PICKS] };
  const valid = size as SizeId;
  return { size: valid, picks: [...new Set(ids.filter(isIngredientId))].slice(0, SIZES[valid].max) };
}
