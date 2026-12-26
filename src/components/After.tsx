import { COPY } from "../copy";
import { chatUrl } from "../lib/order";
import { useStore } from "../store";
import { openOrder } from "./OrderDialog";

/** Everything a customer wants to know between building a board and asking for it. */
export function After() {
  const lang = useStore((s) => s.lang);
  const size = useStore((s) => s.size);
  const count = useStore((s) => s.picks.length);
  const t = COPY[lang];
  const chat = chatUrl(t.closing.chatText);

  return (
    <>
      <section className="page steps" data-stage="steps" aria-labelledby="steps-title">
        <h2 id="steps-title">{t.steps.heading}</h2>
        <ol>
          {t.steps.items.map((s) => (
            <li key={s.title}>
              <div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="preguntas" className="page faq" data-stage="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">{t.faq.heading}</h2>
        <div>
          {t.faq.items.map(({ q, a }) => (
            <details key={q} name="faq">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="page closing" data-stage="closing" aria-labelledby="closing-title">
        <h2 id="closing-title">{t.closing.heading}</h2>
        <p>{count > 0 ? t.closing.current(t.builder.sizes[size], count) : t.builder.empty}</p>
        <div className="actions">
          <button type="button" className="primary" onClick={openOrder}>{t.order.open}</button>
          <a className="secondary" href={chat} target="_blank" rel="noopener noreferrer">{t.closing.chat}</a>
        </div>
        <img src={`${import.meta.env.BASE_URL}board.webp`} alt={t.closing.alt} width={1240} height={560} loading="lazy" decoding="async" />
        <footer>
          <a href={chat} target="_blank" rel="noopener noreferrer">{t.footer.whatsapp}: +52 844 246 7668</a>
          <span>{t.footer.by} <a href="https://jonalgarza.github.io/porfolio/" target="_blank" rel="noopener">Jonathan López</a></span>
        </footer>
      </section>
    </>
  );
}
