import AxeBuilder from "@axe-core/playwright";
import { statSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const goTo = (page: Page, stage: string) =>
  page.evaluate((s) => {
    document.documentElement.style.scrollBehavior = "auto";
    // Where the "build" links land.
    if (s === "build") return document.getElementById("armar")!.scrollIntoView();
    const el = document.querySelector<HTMLElement>(`:is(.stage, .page)[data-stage="${s}"]`)!;
    scrollTo(0, el.classList.contains("page") ? el.offsetTop - innerHeight / 4 : el.offsetTop + (el.offsetHeight - innerHeight) / 2);
  }, stage);

/** Software rendering cost grows with every pixel, so 3D tests use the smallest screen that keeps each layout. */
const shrink = (page: Page) => page.setViewportSize((page.viewportSize()?.width ?? 0) >= 900 ? { width: 920, height: 480 } : { width: 340, height: 560 });

/** The 3D scene starts with the visitor's first move. */
const ready = async (page: Page) => {
  await page.mouse.move(20, 200);
  await expect(page.locator(".scene")).toHaveAttribute("data-state", "ready", { timeout: 40_000 });
};

/** Skips the 3D scene, so tests about the page itself stay fast without a GPU. */
const without3D = (page: Page) =>
  page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

test.describe("builder", () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

  test("changing an ingredient updates the 3D board, the count and the address", async ({ page }) => {
    test.slow();
    await shrink(page);
    await page.goto("");
    await ready(page);
    await goTo(page, "build");
    await expect(page.getByText("10 de 10 ingredientes")).toBeVisible();
    await page.waitForTimeout(1500);
    const canvas = () => page.locator(".turntable").screenshot();
    const before = await canvas();

    await page.getByRole("checkbox", { name: "Brie" }).click();
    await expect(page.getByText("9 de 10 ingredientes")).toBeVisible();
    await expect(page).toHaveURL(/board=m\.salami\.serrano\.mortadela\.manchego/);
    await expect.poll(async () => (await canvas()).equals(before)).toBe(false);
  });

  test("dragging turns the board", async ({ page }) => {
    test.slow();
    await shrink(page);
    await page.goto("");
    await ready(page);
    await goTo(page, "build");
    await page.waitForTimeout(1500);
    const area = page.getByTestId("drag");
    const box = (await area.boundingBox())!;
    const before = await page.locator(".turntable").screenshot();
    // Starts at the edge, where there is no food to grab.
    const y = Math.max(box.y, 0) + 84;
    await page.mouse.move(box.x + 6, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 156, y, { steps: 4 });
    await page.mouse.up();
    expect(page.url()).not.toContain("_");
    await expect.poll(async () => (await page.locator(".turntable").screenshot()).equals(before)).toBe(false);
  });

  /** Sweeps the pointer over the board until the name tag shows `name`. */
  const find = async (page: Page, name: string) => {
    const box = (await page.getByTestId("drag").boundingBox())!;
    for (let y = Math.max(box.y, 0) + 80; y < Math.min(box.y + box.height, page.viewportSize()!.height); y += 26)
      for (let x = Math.max(box.x, 0) + 10; x < box.x + box.width; x += 30) {
        await page.mouse.move(x, y);
        if ((await page.locator(".tag strong").textContent({ timeout: 200 }).catch(() => null)) === name) return { x, y };
      }
    throw new Error(`${name} is not on the board`);
  };

  test("a piece can be dragged elsewhere, tidied back and removed from the 3D board", async ({ page }) => {
    test.slow();
    await shrink(page);
    await page.goto("");
    await ready(page);
    await goTo(page, "build");
    await page.waitForTimeout(1500);

    const at = await find(page, "Brie");
    await page.mouse.down();
    await page.mouse.move(at.x + 40, at.y + 30, { steps: 3 });
    await page.mouse.move(at.x + 80, at.y + 40, { steps: 3 });
    await page.mouse.up();
    await expect(page).toHaveURL(/\.brie_-?\d+_-?\d+\./);

    await page.getByRole("button", { name: "Volver a acomodar" }).click();
    await expect(page).toHaveURL(/\.brie\./);
    await page.waitForTimeout(1000);

    const again = await find(page, "Brie");
    await page.mouse.click(again.x, again.y);
    await page.getByRole("button", { name: "Quitar Brie" }).click();
    await expect(page.getByRole("checkbox", { name: "Brie" })).not.toBeChecked();
  });

  test("the photo is a real picture of the board", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones use their own share sheet.");
    test.slow();
    await shrink(page);
    await page.goto("");
    await ready(page);
    await goTo(page, "build");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Guardar foto" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("mi-tabla-jg-charcuteria.jpg");
    // A blank picture with only text would be far smaller.
    expect(statSync(await file.path()).size).toBeGreaterThan(90_000);
  });

  test("ordering opens WhatsApp with the board written out", async ({ page }) => {
    await without3D(page);
    await page.goto("?board=s.brie.uvas");
    await page.locator("#armar").getByRole("button", { name: "Pedir por WhatsApp" }).click();
    const dialog = page.getByRole("dialog", { name: "Pide tu tabla" });
    await dialog.getByLabel("Personas").fill("8");
    await dialog.getByLabel("Fecha").fill("2027-01-31");
    const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    const href = new URL((await dialog.getByRole("link", { name: "Abrir WhatsApp" }).getAttribute("href"))!);
    expect(href.origin + href.pathname).toBe("https://wa.me/528442467668");
    expect(href.searchParams.get("text")).toMatch(/Chica\n• Quesos: Brie\n• Antojos: Uvas\n• Personas: 8\n• Fecha: domingo,? 31 de enero de 2027\nhttp.*board=s\.brie\.uvas$/);
    await dialog.getByRole("button", { name: "Cerrar" }).click();
    await expect(dialog).toBeHidden();
  });

  test("a full board explains why nothing was added", async ({ page }) => {
    await without3D(page);
    await page.goto("");
    const honey = page.getByRole("checkbox", { name: "Miel" });
    await honey.click();
    await expect(honey).not.toBeChecked();
    await expect(page.getByText(/Ya no cabe otro/)).toBeVisible();
  });

  test("a smaller board says what it removed", async ({ page }) => {
    await without3D(page);
    await page.goto("");
    await page.getByRole("radio", { name: "Chica" }).click();
    await expect(page.getByText("Para que cupiera, quité: Uvas, Higos, Aceitunas y Galletas.")).toBeVisible();
  });

  test("a shared link reopens the same board, and copying returns it", async ({ page, context }) => {
    await without3D(page);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("?board=l.miel.oaxaca&lang=en");
    await expect(page.getByText("2 of 14 ingredients")).toBeAttached();
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain("My JG Charcutería board (large): Honey and Oaxaca cheese.");
    expect(text).toContain("?lang=en&board=l.miel.oaxaca");
  });
});

test("the 3D code waits for the first move, then replaces the poster", async ({ page }) => {
  test.slow();
  await shrink(page);
  const scripts: string[] = [];
  page.on("request", (r) => r.resourceType() === "script" && scripts.push(r.url()));
  await page.goto("");
  await expect(page.locator(".poster")).toBeVisible();
  await page.waitForTimeout(500);
  expect(scripts.filter((s) => s.includes("Scene"))).toEqual([]);
  await ready(page);
  await expect(page.locator(".poster")).toHaveCSS("opacity", "0");
});

test("the page takes the colour of each section and fits the screen", async ({ page }) => {
  await without3D(page);
  await page.goto("");
  for (const stage of ["meat", "cheese", "extra", "ideas", "build", "steps", "faq", "closing"]) {
    await goTo(page, stage);
    await expect(page.locator("html")).toHaveAttribute("data-stage", stage);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("language switch translates the page", async ({ page }) => {
  await without3D(page);
  await page.goto("");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Build your board");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveURL(/lang=en/);
});

test("without WebGL the page still works", async ({ page }) => {
  await without3D(page);
  await page.goto("");
  await expect(page.getByText(/no puede mostrar la tabla en 3D/)).toBeVisible();
  await page.getByRole("checkbox", { name: "Brie" }).click();
  await expect(page.getByText("9 de 10 ingredientes")).toBeVisible();
});

test("no accessibility violations in any section", async ({ page }) => {
  await without3D(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("");
  for (const stage of ["hero", "meat", "cheese", "extra", "ideas", "build", "steps", "faq", "closing"]) {
    await goTo(page, stage);
    await expect(page.locator("html")).toHaveAttribute("data-stage", stage);
    await page.waitForTimeout(100);
    const { violations } = await new AxeBuilder({ page }).include(`:is(.stage, .page)[data-stage="${stage}"]`).include("header").analyze();
    expect(violations.map((v) => `${stage}: ${v.id} ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
  }
});

test("an idea fills the board, warns about allergens and stops being that idea once changed", async ({ page }) => {
  await without3D(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("");
  await expect(page.getByRole("button", { name: "La clásica" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Sin carne" }).click();
  await expect(page.getByText("Los cuatro quesos")).toBeVisible();
  await expect(page).toHaveURL(/board=m\.brie/);
  await expect(page.getByRole("checkbox", { name: "Salami" })).not.toBeChecked();
  await expect(page.getByText("Lleva lácteos, gluten y frutos secos.")).toBeVisible();
  await page.getByRole("checkbox", { name: "Galletas" }).click();
  await expect(page.getByText("Lleva lácteos y frutos secos.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sin carne" })).toHaveAttribute("aria-pressed", "false");
});

test("ordering is one tap away from the header, unless the board is empty", async ({ page }) => {
  await without3D(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("?board=s.brie");
  await page.getByRole("button", { name: "Pedir", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#armar").getByRole("checkbox", { name: "Brie" }).click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole("button", { name: "Pedir", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-stage", "build");
});
