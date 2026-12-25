import { useEffect, useRef, useState } from "react";
import { COPY, listNames } from "../copy";
import { CATEGORIES, getIngredient, INGREDIENTS, SIZES, type IngredientId, type SizeId } from "../lib/ingredients";
import { composePhoto, savePhoto } from "../lib/photo";
import { motion, shareUrl, useStore } from "../store";
import { OrderDialog } from "./OrderDialog";
import { Turntable } from "./Turntable";

export function Builder() {
  const { lang, size, picks, spots, highlighted, notice, sceneReady, setSize, toggle, surprise, highlight } = useStore();
  const copy = COPY[lang];
  const t = copy.builder;
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const [photo, setPhoto] = useState<"idle" | "busy" | "failed">("idle");
  const order = useRef<HTMLDialogElement>(null);
  const { max } = SIZES[size];
  const names = (ids: readonly IngredientId[]) => listNames(ids.map((id) => getIngredient(id)[lang]), lang);

  // Keep the address in step, so a reload or a shared link reopens this board.
  useEffect(() => {
    setCopied("idle");
    return useStore.subscribe((s, prev) => {
      if (s.picks === prev.picks && s.size === prev.size && s.spots === prev.spots) return;
      history.replaceState(null, "", shareUrl(s) + location.hash);
      setCopied("idle");
    });
  }, []);

  const copyBoard = async () => {
    const link = shareUrl({ lang, size, picks, spots });
    try {
      await navigator.clipboard.writeText(`${copy.summary(t.sizes[size], names(picks))}\n${link}`);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  };

  const openOrder = () => {
    order.current?.showModal();
    // Start at the heading: focusing the first field would pop up a phone's keyboard over the summary.
    order.current?.querySelector("h2")?.focus();
  };

  const takePhoto = async () => {
    const { scene } = motion;
    if (!scene) return;
    setPhoto("busy");
    try {
      await savePhoto(await composePhoto(scene.photo, `${t.sizes[size]}: ${names(picks)}`));
      setPhoto("idle");
    } catch {
      setPhoto("failed");
    }
  };

  const message =
    photo === "failed" ? t.photoFailed :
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
                <label key={i.id} data-lit={highlighted === i.id || undefined} onPointerEnter={(e) => e.pointerType === "mouse" && highlight(i.id)} onPointerLeave={() => highlight(null)}>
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
          <button type="button" className="primary" onClick={openOrder} disabled={picks.length === 0}>
            {copy.order.open}
          </button>
          <button type="button" className="secondary" onClick={surprise}>
            {t.surprise}
          </button>
        </div>
        <div className="more">
          {sceneReady && (
            <button type="button" className="link" onClick={takePhoto} disabled={picks.length === 0 || photo === "busy"}>
              {t.photo}
            </button>
          )}
          <button type="button" className="link" onClick={copyBoard} disabled={picks.length === 0}>
            {copied === "done" ? t.copied : t.copy}
          </button>
        </div>
        <p className="sr-only" role="status">{copied === "done" ? t.copied : ""}</p>
        {copied === "failed" && (
          <label className="fallback">
            {t.copyFailed}
            <input readOnly value={shareUrl({ lang, size, picks, spots })} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
      </div>
      <OrderDialog ref={order} />
    </section>
  );
}
