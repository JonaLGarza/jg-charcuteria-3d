import { useEffect, useRef, useState, type PointerEvent } from "react";
import { COPY, listNames } from "../copy";
import { CATEGORIES, getIngredient, INGREDIENTS, SIZES, type IngredientId, type SizeId } from "../lib/ingredients";
import { motion, shareUrl, useStore } from "../store";

/** The empty area over the 3D board. Horizontal drags turn it; vertical ones still scroll the page. */
function Turntable() {
  const lang = useStore((s) => s.lang);
  const t = COPY[lang].builder;
  const last = useRef({ x: 0, time: 0 });

  const move = (e: PointerEvent) => {
    if (!motion.dragging) return;
    const turn = (e.clientX - last.current.x) * 0.008;
    const seconds = Math.max(0.008, (e.timeStamp - last.current.time) / 1000);
    motion.yaw += turn;
    motion.spin = Math.max(-7, Math.min(7, turn / seconds));
    last.current = { x: e.clientX, time: e.timeStamp };
    motion.wake();
  };
  const stop = () => {
    motion.dragging = false;
    motion.wake();
  };
  const nudge = (speed: number) => {
    motion.spin = speed;
    motion.wake();
  };

  return (
    <div className="turntable">
      <div
        className="turntable-drag"
        data-testid="drag"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          motion.dragging = true;
          motion.spin = 0;
          last.current = { x: e.clientX, time: e.timeStamp };
        }}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
      />
      <div className="turntable-controls">
        <button type="button" className="round" aria-label={t.left} onClick={() => nudge(-2.6)}>
          <Arrow />
        </button>
        <span aria-hidden>{t.drag}</span>
        <button type="button" className="round flip" aria-label={t.right} onClick={() => nudge(2.6)}>
          <Arrow />
        </button>
      </div>
    </div>
  );
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12a7.5 5 0 1 0 5-4.6M10 3.5 6.4 7.6l4.4 3" />
  </svg>
);

export function Builder() {
  const { lang, size, picks, notice, setSize, toggle, surprise, highlight } = useStore();
  const copy = COPY[lang];
  const t = copy.builder;
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const { max } = SIZES[size];
  const names = (ids: readonly IngredientId[]) => listNames(ids.map((id) => getIngredient(id)[lang]), lang);

  // Keep the address in step, so a reload or a shared link reopens this board.
  useEffect(() => {
    setCopied("idle");
    return useStore.subscribe((s, prev) => {
      if (s.picks === prev.picks && s.size === prev.size) return;
      history.replaceState(null, "", shareUrl(s) + location.hash);
      setCopied("idle");
    });
  }, []);

  const copyBoard = async () => {
    const link = shareUrl({ lang, size, picks });
    try {
      await navigator.clipboard.writeText(`${copy.summary(t.sizes[size], names(picks))}\n${link}`);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  };

  const message =
    notice?.kind === "full" ? t.full : notice?.kind === "trimmed" ? t.trimmed(names(notice.ids)) : picks.length === 0 ? t.empty : t.count(picks.length, max);

  return (
    <section id="armar" className="stage builder" data-stage="build" aria-labelledby="builder-title">
      <Turntable />
      <div className="panel">
        <h2 id="builder-title">{t.heading}</h2>

        <fieldset className="sizes">
          <legend>{t.size}</legend>
          {(Object.keys(SIZES) as SizeId[]).map((id) => (
            <label key={id}>
              <input type="radio" name="size" value={id} checked={size === id} onChange={() => setSize(id)} />
              <span>{t.sizes[id]}</span>
            </label>
          ))}
        </fieldset>

        {CATEGORIES.map((category) => (
          <fieldset key={category} className="chips">
            <legend>{t.categories[category]}</legend>
            <div>
              {INGREDIENTS.filter((i) => i.category === category).map((i) => (
                <label key={i.id} onPointerEnter={(e) => e.pointerType === "mouse" && highlight(i.id)} onPointerLeave={() => highlight(null)}>
                  <input
                    type="checkbox"
                    checked={picks.includes(i.id)}
                    onChange={() => toggle(i.id)}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && highlight(i.id)}
                    onBlur={() => highlight(null)}
                  />
                  <span>{i[lang]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <p className="status" role="status" data-alert={notice ? "" : undefined}>
          {message}
        </p>

        <div className="actions">
          <button type="button" className="primary" onClick={copyBoard} disabled={picks.length === 0}>
            {copied === "done" ? t.copied : t.copy}
          </button>
          <button type="button" className="secondary" onClick={surprise}>
            {t.surprise}
          </button>
        </div>
        <p className="sr-only" role="status">{copied === "done" ? t.copied : ""}</p>
        {copied === "failed" && (
          <label className="fallback">
            {t.copyFailed}
            <input readOnly value={shareUrl({ lang, size, picks })} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
      </div>
    </section>
  );
}
