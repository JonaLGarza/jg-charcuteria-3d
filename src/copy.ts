import type { Category, SizeId } from "./lib/ingredients";

export type Lang = "es" | "en";

const es = {
  title: "JG Charcutería: arma tu tabla en 3D",
  description: "Tabla de charcutería interactiva en 3D. Elige carnes, quesos y acompañantes y mira cómo se acomodan solos.",
  skip: "Saltar al contenido",
  langLabel: "Idioma",
  build: "Armar mi tabla",
  hero: { heading: "Arma tu tabla", body: "Carnes, quesos y antojos que caen en su lugar mientras bajas. Al final, la tabla es tuya para cambiarla." },
  stages: {
    meat: { heading: "Primero, las carnes", body: "Son las que más espacio piden, así que van antes que nada: en abanico, en rosetas o apiladas." },
    cheese: { heading: "Luego, los quesos", body: "Cremosos, curados o de hebra, se reparten para que cada orilla de la tabla tenga el suyo." },
    extra: { heading: "Al final, los antojos", body: "Lo dulce, lo salado y lo que truena llenan los huecos que quedaron." },
  } satisfies Record<Category, { heading: string; body: string }>,
  builder: {
    heading: "Ahora hazla tuya",
    size: "Tamaño",
    sizes: { s: "Chica", m: "Mediana", l: "Grande" } satisfies Record<SizeId, string>,
    categories: { meat: "Carnes", cheese: "Quesos", extra: "Antojos" } satisfies Record<Category, string>,
    count: (n: number, max: number) => `${n} de ${max} ingredientes`,
    full: "Ya no cabe otro. Quita uno o elige una tabla más grande.",
    trimmed: (names: string) => `Para que cupiera, quité: ${names}.`,
    empty: "Tu tabla está vacía. Elige algo para empezar.",
    surprise: "Sorpréndeme",
    copy: "Copiar mi tabla",
    copied: "Tabla copiada",
    copyFailed: "No se pudo copiar. Este es el enlace a tu tabla:",
    left: "Girar a la izquierda",
    right: "Girar a la derecha",
    drag: "Arrastra para girar",
  },
  summary: (size: string, names: string) => `Mi tabla de JG Charcutería (${size.toLowerCase()}): ${names}.`,
  board: (names: string) => `Tabla de madera con ${names}.`,
  noWebgl: "Tu navegador no puede mostrar la tabla en 3D, pero todavía puedes elegir y copiar tu selección.",
  footer: "Todo el 3D de esta página está modelado con código.",
};

const en: typeof es = {
  title: "JG Charcutería: build your board in 3D",
  description: "An interactive 3D charcuterie board. Pick meats, cheeses and extras and watch them find their place.",
  skip: "Skip to content",
  langLabel: "Language",
  build: "Build my board",
  hero: { heading: "Build your board", body: "Meats, cheeses and extras fall into place as you scroll. At the end, the board is yours to change." },
  stages: {
    meat: { heading: "First, the meats", body: "They need the most room, so they go down before anything else: fanned, rolled into rosettes or stacked." },
    cheese: { heading: "Then, the cheeses", body: "Creamy, aged or stringy, they spread out so every side of the board gets its own." },
    extra: { heading: "Last, the extras", body: "Something sweet, something salty and something with crunch fill the gaps that are left." },
  },
  builder: {
    heading: "Now make it yours",
    size: "Size",
    sizes: { s: "Small", m: "Medium", l: "Large" },
    categories: { meat: "Meats", cheese: "Cheeses", extra: "Extras" },
    count: (n, max) => `${n} of ${max} ingredients`,
    full: "No room for another. Remove one or choose a bigger board.",
    trimmed: (names) => `To make it fit, I removed: ${names}.`,
    empty: "Your board is empty. Pick something to start.",
    surprise: "Surprise me",
    copy: "Copy my board",
    copied: "Board copied",
    copyFailed: "Couldn't copy. Here is the link to your board:",
    left: "Turn left",
    right: "Turn right",
    drag: "Drag to turn",
  },
  summary: (size, names) => `My JG Charcutería board (${size.toLowerCase()}): ${names}.`,
  board: (names) => `Wooden board with ${names}.`,
  noWebgl: "Your browser can't show the 3D board, but you can still choose and copy your selection.",
  footer: "All the 3D on this page is modelled in code.",
};

export const COPY = { es, en };

export const listNames = (names: string[], lang: Lang) => new Intl.ListFormat(lang, { type: "conjunction" }).format(names);
