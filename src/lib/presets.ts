import type { IngredientId, SizeId } from "./ingredients";

export interface Preset {
  id: "clasica" | "mexicana" | "sinCarne" | "dulce" | "chiquita";
  size: SizeId;
  picks: readonly IngredientId[];
}

/** Ready-made boards to start from. Names and descriptions live in `copy.ts`. */
export const PRESETS: readonly Preset[] = [
  { id: "clasica", size: "m", picks: ["salami", "serrano", "mortadela", "brie", "manchego", "gouda", "uvas", "higos", "aceitunas", "galletas"] },
  { id: "mexicana", size: "m", picks: ["chorizo", "salami", "oaxaca", "manchego", "aceitunas", "almendras", "uvas", "miel", "galletas"] },
  { id: "dulce", size: "m", picks: ["serrano", "brie", "manchego", "higos", "uvas", "miel", "almendras", "galletas"] },
  { id: "sinCarne", size: "m", picks: ["brie", "manchego", "gouda", "oaxaca", "uvas", "higos", "aceitunas", "almendras", "miel", "galletas"] },
  { id: "chiquita", size: "s", picks: ["salami", "brie", "manchego", "uvas", "almendras", "galletas"] },
];

/** The preset on the board right now, if nothing has been added or removed since. */
export const matchPreset = (size: SizeId, picks: readonly IngredientId[]) =>
  PRESETS.find((p) => p.size === size && p.picks.length === picks.length && p.picks.every((id) => picks.includes(id)));
