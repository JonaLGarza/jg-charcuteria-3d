import { create } from "zustand";
import { CATEGORIES, getIngredient, INGREDIENTS, SIZES, type IngredientId, type SizeId } from "./lib/ingredients";
import { decodeBoard, encodeBoard } from "./lib/share";
import type { Lang } from "./copy";

export type Notice = { kind: "full" } | { kind: "trimmed"; ids: IngredientId[] } | null;

interface State {
  lang: Lang;
  size: SizeId;
  picks: IngredientId[];
  highlighted: IngredientId | null;
  notice: Notice;
  setLang(lang: Lang): void;
  setSize(size: SizeId): void;
  toggle(id: IngredientId): void;
  surprise(): void;
  highlight(id: IngredientId | null): void;
}

const params = new URLSearchParams(location.search);

export const useStore = create<State>((set, get) => ({
  lang: params.get("lang") === "en" ? "en" : "es",
  ...decodeBoard(params.get("board")),
  highlighted: null,
  notice: null,
  setLang: (lang) => set({ lang }),
  setSize: (size) => {
    const { picks } = get();
    const kept = picks.slice(0, SIZES[size].max);
    const removed = picks.slice(kept.length);
    set({ size, picks: kept, notice: removed.length ? { kind: "trimmed", ids: removed } : null });
  },
  toggle: (id) => {
    const { picks, size } = get();
    if (picks.includes(id)) return set({ picks: picks.filter((p) => p !== id), notice: null });
    if (picks.length >= SIZES[size].max) return set({ notice: { kind: "full" } });
    set({ picks: [...picks, id], notice: null });
  },
  /** A random board that always has at least one of each category. */
  surprise: () => {
    const { max } = SIZES[get().size];
    const shuffled = INGREDIENTS.map((i) => ({ id: i.id as IngredientId, k: Math.random() })).sort((a, b) => a.k - b.k).map((i) => i.id);
    const one = CATEGORIES.map((c) => shuffled.find((id) => getIngredient(id).category === c)!);
    set({ picks: [...one, ...shuffled.filter((id) => !one.includes(id))].slice(0, max), notice: null });
  },
  highlight: (highlighted) => set({ highlighted }),
}));

/** The page address that reopens this exact board. */
export function shareUrl({ lang, size, picks }: Pick<State, "lang" | "size" | "picks">) {
  const url = new URL(location.pathname, location.origin);
  if (lang === "en") url.searchParams.set("lang", "en");
  url.searchParams.set("board", encodeBoard({ size, picks }));
  return url.href;
}

/** Per-frame values. Kept outside React so scrolling and dragging never re-render the page. */
export const motion = {
  /** Scroll position in sections: 2.5 is the middle of the third one. */
  progress: 0,
  /** Turn of the board added by the visitor, and its leftover speed. */
  yaw: 0,
  spin: 0,
  dragging: false,
  /** Set by the scene; asks for a new frame. */
  wake: () => {},
};
