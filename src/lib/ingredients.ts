export type Category = "meat" | "cheese" | "extra";
export type Allergen = "milk" | "gluten" | "nuts";
export type SizeId = "s" | "m" | "l";

export interface Ingredient {
  id: string;
  category: Category;
  /** Footprint radius on the board, in scene units. */
  radius: number;
  /** Preferred spot, as a fraction of the board's half-extents (-1..1). */
  anchor: readonly [number, number];
  /** Resting rotation around the vertical axis. */
  turn: number;
  /** What this food always or usually contains. The mortadella here has pistachios. */
  allergens?: readonly Allergen[];
  es: string;
  en: string;
}

export const INGREDIENTS = [
  { id: "salami", category: "meat", radius: 0.95, anchor: [-0.75, 0.55], turn: 0.4, es: "Salami", en: "Salami" },
  { id: "serrano", category: "meat", radius: 0.85, anchor: [0.3, -0.6], turn: 0, es: "Jamón serrano", en: "Serrano ham" },
  { id: "mortadela", category: "meat", radius: 0.8, anchor: [0.85, 0.5], turn: 0.9, allergens: ["nuts"], es: "Mortadela", en: "Mortadella" },
  { id: "chorizo", category: "meat", radius: 0.65, anchor: [-0.1, 0.9], turn: -0.5, es: "Chorizo", en: "Chorizo" },
  { id: "brie", category: "cheese", radius: 0.85, anchor: [-0.6, -0.55], turn: 0.5, allergens: ["milk"], es: "Brie", en: "Brie" },
  { id: "manchego", category: "cheese", radius: 0.8, anchor: [0.25, 0.55], turn: 0.2, allergens: ["milk"], es: "Manchego", en: "Manchego" },
  { id: "gouda", category: "cheese", radius: 0.6, anchor: [0.9, -0.5], turn: 0.3, allergens: ["milk"], es: "Gouda", en: "Gouda" },
  { id: "oaxaca", category: "cheese", radius: 0.6, anchor: [-0.95, 0], turn: 0, allergens: ["milk"], es: "Queso Oaxaca", en: "Oaxaca cheese" },
  { id: "uvas", category: "extra", radius: 0.75, anchor: [-0.15, 0], turn: 0.7, es: "Uvas", en: "Grapes" },
  { id: "higos", category: "extra", radius: 0.55, anchor: [0.5, 0], turn: 0.2, es: "Higos", en: "Figs" },
  { id: "aceitunas", category: "extra", radius: 0.55, anchor: [-0.35, 0.3], turn: 0, es: "Aceitunas", en: "Olives" },
  { id: "galletas", category: "extra", radius: 0.7, anchor: [0.95, 0], turn: 1.2, allergens: ["gluten"], es: "Galletas", en: "Crackers" },
  { id: "almendras", category: "extra", radius: 0.5, anchor: [-0.1, -0.9], turn: 0, allergens: ["nuts"], es: "Almendras", en: "Almonds" },
  { id: "miel", category: "extra", radius: 0.5, anchor: [0.55, 0.9], turn: 0, es: "Miel", en: "Honey" },
] as const satisfies readonly Ingredient[];

export type IngredientId = (typeof INGREDIENTS)[number]["id"];

export const CATEGORIES: readonly Category[] = ["meat", "cheese", "extra"];

/** Board sizes. `w` and `d` are the usable width and depth; `max` is how many ingredients fit. */
export const SIZES: Record<SizeId, { w: number; d: number; max: number }> = {
  s: { w: 5.6, d: 3.7, max: 6 },
  m: { w: 6.8, d: 4.2, max: 10 },
  l: { w: 7.8, d: 4.9, max: 14 },
};

export const DEFAULT_SIZE: SizeId = "m";
export const DEFAULT_PICKS: readonly IngredientId[] = [
  "salami", "serrano", "mortadela", "brie", "manchego", "gouda", "uvas", "higos", "aceitunas", "galletas",
];

const byId = new Map<string, Ingredient>(INGREDIENTS.map((i) => [i.id, i]));

export const isIngredientId = (id: string): id is IngredientId => byId.has(id);
export const getIngredient = (id: IngredientId): Ingredient => byId.get(id)!;

/** Every common allergen on a board, always in the same order. */
export const allergensIn = (picks: readonly IngredientId[]) =>
  (["milk", "gluten", "nuts"] as const).filter((a) => picks.some((id) => getIngredient(id).allergens?.includes(a)));
