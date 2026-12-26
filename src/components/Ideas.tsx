import { COPY } from "../copy";
import { matchPreset, PRESETS } from "../lib/presets";
import { useStore } from "../store";

/** Ready-made boards. Choosing one swaps the food on the 3D board right away. */
export function Ideas() {
  const lang = useStore((s) => s.lang);
  const size = useStore((s) => s.size);
  const picks = useStore((s) => s.picks);
  const load = useStore((s) => s.load);
  const t = COPY[lang].ideas;
  const active = matchPreset(size, picks);

  return (
    <section id="ideas" className="stage" data-stage="ideas" aria-labelledby="ideas-title">
      <div className="text">
        <h2 id="ideas-title">{t.heading}</h2>
        <ul className="idea-list">
          {PRESETS.map((p) => (
            <li key={p.id}>
              <button type="button" aria-pressed={active === p} onClick={() => load(p)}>{t.presets[p.id].name}</button>
            </li>
          ))}
        </ul>
        <p className="idea-body" role="status">{active ? t.presets[active.id].body : ""}</p>
        <a className="primary" href="#armar">{t.use}</a>
      </div>
    </section>
  );
}
