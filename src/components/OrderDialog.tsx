import { useState } from "react";
import { COPY, listNames } from "../copy";
import { getIngredient } from "../lib/ingredients";
import { orderUrl } from "../lib/order";
import { shareUrl, useStore } from "../store";

/** Today in the visitor's own time zone, as a date input expects it. */
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

let dialog: HTMLDialogElement | null = null;

/** Opens the order form from anywhere on the page. */
export function openOrder() {
  // With nothing on the board there is nothing to order yet.
  if (useStore.getState().picks.length === 0) return document.getElementById("armar")?.scrollIntoView();
  dialog?.showModal();
  // Start at the heading: focusing the first field would pop up a phone's keyboard over the summary.
  dialog?.querySelector("h2")?.focus();
}

export function OrderDialog() {
  const lang = useStore((s) => s.lang);
  const size = useStore((s) => s.size);
  const picks = useStore((s) => s.picks);
  const spots = useStore((s) => s.spots);
  const [people, setPeople] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const t = COPY[lang];
  const close = () => dialog?.close();

  return (
    // A click on the backdrop lands on the dialog element itself.
    <dialog ref={(el) => { dialog = el; }} className="order" aria-labelledby="order-title" onClick={(e) => e.target === e.currentTarget && close()}>
      <form method="dialog">
        <h2 id="order-title" tabIndex={-1}>{t.order.heading}</h2>
        <p>
          <strong>{t.builder.sizes[size]}:</strong> {listNames(picks.map((id) => getIngredient(id)[lang]), lang)}.
        </p>
        <div className="pair">
          <label>
            <span>{t.order.people}</span>
            <input type="number" inputMode="numeric" min={1} max={999} value={people} onChange={(e) => setPeople(e.target.value)} />
          </label>
          <label>
            <span>{t.order.date}</span>
            <input type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label>
          <span>{t.order.note}</span>
          <textarea rows={2} maxLength={300} placeholder={t.order.notePlaceholder} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <p className="hint">{t.order.hint}</p>
        <div className="actions">
          <a className="primary" target="_blank" rel="noopener noreferrer" onClick={close} href={orderUrl({ lang, size, picks, people, date, note, link: shareUrl({ lang, size, picks, spots }) })}>
            {t.order.send}
          </a>
          <button type="submit" className="secondary">{t.order.close}</button>
        </div>
      </form>
    </dialog>
  );
}
