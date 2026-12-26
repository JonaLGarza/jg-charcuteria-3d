import { Component, lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { After } from "./components/After";
import { Builder } from "./components/Builder";
import { Ideas } from "./components/Ideas";
import { openOrder, OrderDialog } from "./components/OrderDialog";
import { COPY, listNames, type Lang } from "./copy";
import { CATEGORIES, getIngredient } from "./lib/ingredients";
import { STAGES } from "./scene/story";
import { motion, useStore } from "./store";

const Scene = lazy(async () => {
  const scene = await import("./scene/Scene");
  await scene.prepare();
  return scene;
});

const WAKE_EVENTS = ["pointermove", "pointerdown", "touchstart", "wheel", "scroll", "keydown"] as const;

/**
 * The opening screen is a picture of the scene's first frame; the real one starts with the visitor's first
 * move. People who only glance at the page never pay for the 3D code.
 */
const onFirstMove = (() => {
  let moved = false;
  let notify = () => {};
  const wake = () => {
    moved = true;
    for (const e of WAKE_EVENTS) removeEventListener(e, wake);
    notify();
  };
  // Listens from the moment this file runs, so a move made before React is ready still counts.
  for (const e of WAKE_EVENTS) addEventListener(e, wake, { passive: true });
  return {
    subscribe: (fn: () => void) => {
      notify = fn;
      return () => {
        notify = () => {};
      };
    },
    read: () => moved,
  };
})();

/** The poster shows the default board with everything in the air, so other openings go straight to 3D. */
const posterFits = !new URLSearchParams(location.search).has("board");

const hasWebGL = (() => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
})();

const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
const useReducedMotion = () =>
  useSyncExternalStore(
    (notify) => {
      reducedQuery.addEventListener("change", notify);
      return () => reducedQuery.removeEventListener("change", notify);
    },
    () => reducedQuery.matches,
  );

/** If the 3D chunk or the GPU fails, the page keeps working without it. */
class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Turns scroll into `motion.progress` and tells CSS which section is showing. */
function useScrollStory() {
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>(".stage")];
    const pages = [...document.querySelectorAll<HTMLElement>(".page")];
    const read = () => {
      const middle = innerHeight / 2;
      let progress = STAGES.length;
      for (const [i, el] of sections.entries()) {
        const box = el.getBoundingClientRect();
        if (box.bottom > middle) {
          progress = i + Math.max(0, (middle - box.top) / box.height);
          break;
        }
      }
      motion.progress = progress;
      const page = pages.findLast((el) => el.getBoundingClientRect().top <= middle);
      document.documentElement.dataset.stage = page?.dataset.stage ?? STAGES[Math.min(STAGES.length - 1, Math.floor(progress))];
      motion.wake();
    };
    const look = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      motion.look.x = (e.clientX / innerWidth) * 2 - 1;
      motion.look.y = (e.clientY / innerHeight) * 2 - 1;
      motion.wake();
    };
    read();
    addEventListener("pointermove", look, { passive: true });
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", read);
    return () => {
      removeEventListener("pointermove", look);
      removeEventListener("scroll", read);
      removeEventListener("resize", read);
    };
  }, []);
}

function LangSwitch() {
  const { lang, setLang } = useStore();
  const change = (next: Lang) => {
    const url = new URL(location.href);
    if (next === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    history.replaceState(null, "", url);
    if (document.startViewTransition && !reducedQuery.matches) document.startViewTransition(() => flushSync(() => setLang(next)));
    else setLang(next);
  };
  return (
    <div className="lang" role="group" aria-label={COPY[lang].langLabel}>
      {(["es", "en"] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => change(l)}>
          {l.toUpperCase()}
          <span className="sr-only">, {l === "es" ? "Español" : "English"}</span>
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const lang = useStore((s) => s.lang);
  const picks = useStore((s) => s.picks);
  const highlight = useStore((s) => s.highlight);
  const t = COPY[lang];
  const reduced = useReducedMotion();
  const [scene, setScene] = useState<"loading" | "ready" | "failed">(hasWebGL ? "loading" : "failed");
  const moved = useSyncExternalStore(onFirstMove.subscribe, onFirstMove.read);
  const awake = moved || reduced || !posterFits;
  useScrollStory();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", t.description);
  }, [lang, t]);

  return (
    <>
      <a className="skip" href="#contenido">{t.skip}</a>
      <header>
        <a className="brand" href="#inicio">JG Charcutería</a>
        <nav aria-label={t.nav.label}>
          <a href="#ideas">{t.nav.ideas}</a>
          <a href="#armar">{t.nav.build}</a>
          <a href="#preguntas">{t.nav.faq}</a>
        </nav>
        <LangSwitch />
        <button type="button" className="primary order-now" onClick={openOrder}>{t.nav.order}</button>
      </header>

      {posterFits && !reduced && <div className="poster" data-hidden={scene === "ready" || undefined} aria-hidden />}
      <div
        className="scene"
        data-state={scene}
        role="img"
        aria-label={picks.length ? t.board(listNames(picks.map((id) => getIngredient(id)[lang].toLowerCase()), lang)) : t.builder.empty}
      >
        {awake && scene !== "failed" && (
          <SceneBoundary onFail={() => {
              setScene("failed");
              useStore.setState({ sceneReady: false });
            }}>
            <Suspense>
              <Scene reduced={reduced} onReady={() => {
                setScene("ready");
                useStore.setState({ sceneReady: true });
              }} />
            </Suspense>
          </SceneBoundary>
        )}
      </div>

      <main id="contenido">
        <section id="inicio" className="stage hero" data-stage="hero" aria-labelledby="hero-title">
          <div className="text">
            <h1 id="hero-title">{t.hero.heading}</h1>
            <p>{t.hero.body}</p>
            <div className="actions">
              <a className="primary" href="#armar">{t.build}</a>
              <a className="secondary" href="#ideas">{t.hero.ideas}</a>
            </div>
            {scene === "failed" && <p className="note">{t.noWebgl}</p>}
          </div>
        </section>

        {CATEGORIES.map((category) => (
          <section key={category} className="stage" data-stage={category} aria-labelledby={`${category}-title`}>
            <div className="text">
              <h2 id={`${category}-title`}>{t.stages[category].heading}</h2>
              <p>{t.stages[category].body}</p>
              <ul className="names">
                {picks
                  .filter((id) => getIngredient(id).category === category)
                  .map((id) => (
                    <li key={id} onPointerEnter={() => highlight(id)} onPointerLeave={() => highlight(null)}>
                      {getIngredient(id)[lang]}
                    </li>
                  ))}
              </ul>
            </div>
          </section>
        ))}

        <Ideas />
        <Builder />
        <After />
      </main>
      <OrderDialog />
    </>
  );
}
