import { describe, expect, it } from "vitest";
import { allergensIn, DEFAULT_PICKS, getIngredient, INGREDIENTS, SIZES, type IngredientId, type SizeId } from "./ingredients";
import { layoutBoard, type Spots } from "./layout";
import { orderText, orderUrl } from "./order";
import { matchPreset, PRESETS } from "./presets";
import { seeded } from "../scene/random";
import { decodeBoard, encodeBoard } from "./share";

const ids = INGREDIENTS.map((i) => i.id);

/** Food on a real board touches; more than this reads as one piece clipping through another. */
const MAX_OVERLAP = 0.12;

function worstOverlap(picks: IngredientId[], size: SizeId, spots?: Spots) {
  const nodes = [...layoutBoard(picks, size, spots)].map(([id, s]) => ({ ...s, r: getIngredient(id).radius }));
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

  it.each(Object.keys(SIZES) as SizeId[])("still fits after pieces are moved by hand on size %s", (size) => {
    const rnd = seeded(size.charCodeAt(0));
    let worst = 0;
    for (let i = 0; i < 1500; i++) {
      const picks = ids.map((id) => ({ id, k: rnd.next() })).sort((a, b) => a.k - b.k).slice(0, SIZES[size].max).map((p) => p.id);
      const spots: Spots = {};
      for (const id of picks.slice(0, 1 + (i % 4))) spots[id] = { x: rnd.range(-5, 5), z: rnd.range(-3, 3) };
      worst = Math.max(worst, worstOverlap(picks, size, spots));
    }
    expect(worst).toBeLessThan(0.15);
  });

  it("leaves a moved piece where it was dropped when there is room", () => {
    const at = layoutBoard(["brie", "miel"], "l", { miel: { x: 2.5, z: -1 } }).get("miel")!;
    expect(at.x).toBeCloseTo(2.5);
    expect(at.z).toBeCloseTo(-1);
  });

  it("does not depend on the order ingredients were picked", () => {
    expect(layoutBoard([...DEFAULT_PICKS].reverse(), "m")).toEqual(layoutBoard(DEFAULT_PICKS, "m"));
  });
});

describe("share codec", () => {
  it("round-trips a board", () => {
    const board = { size: "l" as const, picks: ["miel", "brie"] as IngredientId[], spots: { brie: { x: -1.2, z: 0.45 } } };
    expect(decodeBoard(encodeBoard(board))).toEqual(board);
  });
  it("round-trips an empty board", () => {
    expect(decodeBoard("s")).toEqual({ size: "s", picks: [], spots: {} });
  });
  it("falls back to the default board", () => {
    for (const bad of [null, "", "xl.brie", "toString.brie"]) expect(decodeBoard(bad).picks).toEqual(DEFAULT_PICKS);
  });
  it("drops unknown ids and duplicates, and respects capacity", () => {
    expect(decodeBoard("m.brie.brie.<script>.miel_1.uvas_9999_0").picks).toEqual(["brie"]);
    expect(decodeBoard(["s", ...ids].join(".")).picks).toHaveLength(SIZES.s.max);
  });
});

describe("WhatsApp order", () => {
  const order = { lang: "es" as const, size: "m" as const, picks: ["brie", "miel", "salami", "uvas"] as IngredientId[], link: "https://x.test/?board=m" };

  it("lists the board by category and leaves out what was not filled in", () => {
    expect(orderText({ ...order, people: " ", date: "" })).toBe(
      "Hola, quiero pedir esta tabla de JG Charcutería:\n• Tamaño: Mediana\n• Carnes: Salami\n• Quesos: Brie\n• Antojos: Miel y Uvas\nhttps://x.test/?board=m",
    );
  });
  it("adds people, the exact day and a note", () => {
    const text = orderText({ ...order, people: "8", date: "2027-01-31", note: "Sin nuez & rápido" });
    expect(text).toContain("• Personas: 8");
    expect(text).toMatch(/• Fecha: domingo,? 31 de enero de 2027/);
    expect(text).toContain("• Nota: Sin nuez & rápido");
  });
  it("opens a chat with the shop and keeps the whole message", () => {
    const url = new URL(orderUrl({ ...order, note: "a&b #1" }));
    expect(url.origin + url.pathname).toBe("https://wa.me/528442467668");
    expect(url.searchParams.get("text")).toBe(orderText({ ...order, note: "a&b #1" }));
  });
});

describe("ideas", () => {
  it("fit on their board, are different and are recognised in any order", () => {
    for (const p of PRESETS) {
      expect(new Set(p.picks).size).toBe(p.picks.length);
      expect(p.picks.length).toBeLessThanOrEqual(SIZES[p.size].max);
      expect(matchPreset(p.size, [...p.picks].reverse())).toBe(p);
      expect(matchPreset(p.size, p.picks.slice(1))).toBeUndefined();
    }
  });

  it("the meat-free one has no meat", () => {
    const picks = PRESETS.find((p) => p.id === "sinCarne")!.picks;
    expect(picks.filter((id) => getIngredient(id).category === "meat")).toEqual([]);
  });
});

describe("allergens", () => {
  it("names each one once", () => {
    expect(allergensIn(["brie", "gouda", "almendras", "galletas"])).toEqual(["milk", "gluten", "nuts"]);
    expect(allergensIn(["mortadela", "uvas"])).toEqual(["nuts"]);
    expect(allergensIn(["uvas", "salami"])).toEqual([]);
  });
});
