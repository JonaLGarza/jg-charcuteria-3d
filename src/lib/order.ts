import { CATEGORIES, getIngredient, type IngredientId, type SizeId } from "./ingredients";
import { COPY, listNames, type Lang } from "../copy";

/** The shop's WhatsApp number: country code and number, digits only. */
const SHOP = "528442467668";

export interface Order {
  lang: Lang;
  size: SizeId;
  picks: readonly IngredientId[];
  link: string;
  people?: string;
  /** As a date input gives it: 2027-01-31. */
  date?: string;
  note?: string;
}

export function orderText({ lang, size, picks, link, people, date, note }: Order) {
  const t = COPY[lang];
  const rows: [string, string | undefined][] = [
    [t.builder.size, t.builder.sizes[size]],
    ...CATEGORIES.map((c): [string, string] => [
      t.builder.categories[c],
      listNames(picks.filter((id) => getIngredient(id).category === c).map((id) => getIngredient(id)[lang]), lang),
    ]),
    [t.order.people, people?.trim()],
    // Read as UTC on both sides, so the day never shifts with the visitor's time zone.
    [t.order.date, date && new Intl.DateTimeFormat(lang === "es" ? "es-MX" : "en-US", { dateStyle: "full", timeZone: "UTC" }).format(new Date(date))],
    [t.order.note, note?.trim()],
  ];
  return [t.order.greeting, ...rows.filter(([, value]) => value).map(([label, value]) => `• ${label}: ${value}`), link].join("\n");
}

export const chatUrl = (text: string) => `https://wa.me/${SHOP}?text=${encodeURIComponent(text)}`;
export const orderUrl = (order: Order) => chatUrl(orderText(order));
