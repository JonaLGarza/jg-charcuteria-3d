import { describe, expect, it } from "vitest";
import { DEFAULT_PICKS, getIngredient, INGREDIENTS, SIZES, type IngredientId, type SizeId } from "./ingredients";
import { layoutBoard } from "./layout";
import { decodeBoard, encodeBoard } from "./share";

const ids = INGREDIENTS.map((i) => i.id);

/** Food on a real board touches; more than this reads as one piece clipping through another. */
const MAX_OVERLAP = 0.12;

function worstOverlap(picks: IngredientId[], size: SizeId) {
  const nodes = [...layoutBoard(picks, size)].map(([id, s]) => ({ ...s, r: getIngredient(id).radius }));
  let worst = 0;
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    if (Math.abs(a.x) + a.r > SIZES[size].w / 2 + 1e-6 || Math.abs(a.z) + a.r > SIZES[size].d / 2 + 1e-6) return Infinity;
    for (const b of nodes.slice(i + 1)) worst = Math.max(worst, a.r + b.r - Math.hypot(a.x - b.x, a.z - b.z));
  }
  return worst;
}

describe("layoutBoard", () => {
  it.each(Object.keys(SIZES) as SizeId[])("fits every possible combination on size %s", (size) => {
    let worst = 0;
    let worstPicks: IngredientId[] = [];
    for (let mask = 1; mask < 1 << ids.length; mask++) {
      const picks = ids.filter((_, i) => mask & (1 << i));
      if (picks.length > SIZES[size].max) continue;
      const o = worstOverlap(picks, size);
      if (o > worst) [worst, worstPicks] = [o, picks];
    }
    expect(worst, worstPicks.join()).toBeLessThan(MAX_OVERLAP);
  }, 60_000);

  it("does not depend on the order ingredients were picked", () => {
    expect(layoutBoard([...DEFAULT_PICKS].reverse(), "m")).toEqual(layoutBoard(DEFAULT_PICKS, "m"));
  });
});

describe("share codec", () => {
  it("round-trips a board", () => {
    const board = { size: "l" as const, picks: ["miel", "brie"] as IngredientId[] };
    expect(decodeBoard(encodeBoard(board))).toEqual(board);
  });
  it("round-trips an empty board", () => {
    expect(decodeBoard("s")).toEqual({ size: "s", picks: [] });
  });
  it("falls back to the default board", () => {
    for (const bad of [null, "", "xl.brie", "toString.brie"]) expect(decodeBoard(bad).picks).toEqual(DEFAULT_PICKS);
  });
  it("drops unknown ids and duplicates, and respects capacity", () => {
    expect(decodeBoard("m.brie.brie.<script>").picks).toEqual(["brie"]);
    expect(decodeBoard(["s", ...ids].join(".")).picks).toHaveLength(SIZES.s.max);
  });
});
