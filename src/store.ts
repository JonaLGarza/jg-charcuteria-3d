import { create } from "zustand";
import { CATEGORIES, getIngredient, INGREDIENTS, SIZES, type IngredientId, type SizeId } from "./lib/ingredients";
import type { Slot, Spots } from "./lib/layout";
import { decodeBoard, encodeBoard } from "./lib/share";
import type { Lang } from "./copy";

export type Notice = { kind: "full" } | { kind: "trimmed"; ids: IngredientId[] } | null;

interface State {
  lang: Lang;
  size: SizeId;
  picks: IngredientId[];
  /** Pieces moved by hand; the rest are arranged automatically. */
  spots: Spots;
  /** The piece tapped in the 3D scene. */
  selected: IngredientId | null;
  sceneReady: boolean;
  highlighted: IngredientId | null;
  notice: Notice;
  setLang(lang: Lang): void;
  setSize(size: SizeId): void;
  toggle(id: IngredientId): void;
  surprise(): void;
  load(board: { size: SizeId; picks: readonly IngredientId[] }): void;
  highlight(id: IngredientId | null): void;
  select(id: IngredientId | null): void;
  place(id: IngredientId, spot: Slot): void;
  tidy(): void;
}

const without = (spots: Spots, ids: IngredientId[]): Spots => Object.fromEntries(Object.entries(spots).filter(([id]) => !ids.includes(id as IngredientId)));

const params = new URLSearchParams(location.search);

export const useStore = create<State>((set, get) => ({
  lang: params.get("lang") === "en" ? "en" : "es",
  ...decodeBoard(params.get("board")),
  highlighted: null,
  selected: null,
  sceneReady: false,
  notice: null,
  setLang: (lang) => set({ lang }),
  setSize: (size) => {
    const { picks, spots, selected } = get();
    const kept = picks.slice(0, SIZES[size].max);
    const removed = picks.slice(kept.length);
    set({ size, picks: kept, spots: without(spots, removed), selected: selected && kept.includes(selected) ? selected : null, notice: removed.length ? { kind: "trimmed", ids: removed } : null });
  },
  toggle: (id) => {
    const { picks, size, spots } = get();
    if (picks.includes(id)) return set({ picks: picks.filter((p) => p !== id), spots: without(spots, [id]), selected: null, highlighted: null, notice: null });
    if (picks.length >= SIZES[size].max) return set({ notice: { kind: "full" } });
    set({ picks: [...picks, id], notice: null });
  },
  load: ({ size, picks }) => set({ size, picks: [...picks], spots: {}, selected: null, notice: null }),
  /** A random board that always has at least one of each category. */
  surprise: () => {
    const { max } = SIZES[get().size];
    const shuffled = INGREDIENTS.map((i) => ({ id: i.id as IngredientId, k: Math.random() })).sort((a, b) => a.k - b.k).map((i) => i.id);
    const one = CATEGORIES.map((c) => shuffled.find((id) => getIngredient(id).category === c)!);
    set({ picks: [...one, ...shuffled.filter((id) => !one.includes(id))].slice(0, max), spots: {}, selected: null, notice: null });
  },
  highlight: (highlighted) => {
    if (highlighted !== get().highlighted) set({ highlighted });
  },
  select: (selected) => set({ selected }),
  place: (id, spot) => set({ spots: { ...get().spots, [id]: spot } }),
  tidy: () => set({ spots: {}, selected: null }),
}));

/** The page address that reopens this exact board. */
export function shareUrl({ lang, size, picks, spots }: Pick<State, "lang" | "size" | "picks" | "spots">) {
  const url = new URL(location.pathname, location.origin);
  if (lang === "en") url.searchParams.set("lang", "en");
  url.searchParams.set("board", encodeBoard({ size, picks, spots }));
  return url.href;
}

/** What the page can ask of the running 3D scene. Screen positions are in CSS pixels. */
export interface SceneApi {
  /** The ingredient under a point, if any. */
  pick(x: number, y: number): IngredientId | null;
  /** Where a piece currently belongs. */
  placeOf(id: IngredientId): Slot | null;
  isOnBoard(spot: Slot): boolean;
  /** The place on the board under a point. */
  spotAt(x: number, y: number): Slot | null;
  /** Carries a piece to a place while it is being dragged; null lets go. */
  hold(piece: { id: IngredientId; spot: Slot } | null): void;
  /** Draws the current board, framed on its own, on a transparent background. */
  photo(width: number, height: number): HTMLCanvasElement;
}

/** Per-frame values. Kept outside React so scrolling and dragging never re-render the page. */
export const motion = {
  /** Scroll position in sections: 2.5 is the middle of the third one. */
  progress: 0,
  /** Pointer position from the centre of the window, -1..1. The camera leans towards it a little. */
  look: { x: 0, y: 0 },
  /** Turn of the board added by the visitor, and its leftover speed. */
  yaw: 0,
  spin: 0,
  dragging: false,
  scene: null as SceneApi | null,
  /** The name tag that follows a piece on screen. */
  tag: null as HTMLElement | null,
  /** Set by the scene; asks for a new frame. */
  wake: () => {},
};
