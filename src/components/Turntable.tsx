import { useEffect, useRef, type PointerEvent } from "react";
import { COPY } from "../copy";
import { getIngredient, type IngredientId } from "../lib/ingredients";
import type { Slot } from "../lib/layout";
import { motion, useStore } from "../store";

/** Movement, in pixels, before a press counts as a drag. */
const SLOP = 6;

interface Press {
  x: number;
  y: number;
  lastX: number;
  time: number;
  moved: boolean;
  piece: IngredientId | null;
  /** From the pointer to the piece's centre, so it doesn't jump when grabbed. */
  grab: Slot;
}

/**
 * The area over the 3D board.
 * - Drag the board to turn it; drag a piece to move it.
 * - Tap a piece to select it, then tap a free place to send it there.
 * On touch screens a piece can be dragged once it is selected, so swiping over the food still scrolls the page.
 */
export function Turntable() {
  const lang = useStore((s) => s.lang);
  const selected = useStore((s) => s.selected);
  const highlighted = useStore((s) => s.highlighted);
  const moved = useStore((s) => Object.keys(s.spots).length > 0);
  const { toggle, tidy, select, highlight } = useStore.getState();
  const t = COPY[lang].builder;
  const area = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const tagged = selected ?? highlighted;

  // Pointer events can't cancel scrolling once a touch begins, so claim the touch here if it starts on the selected piece.
  useEffect(() => {
    const el = area.current!;
    const claim = (e: TouchEvent) => {
      const { selected: id } = useStore.getState();
      const [touch] = e.touches;
      if (id && e.touches.length === 1 && motion.scene?.pick(touch.clientX, touch.clientY) === id) e.preventDefault();
    };
    el.addEventListener("touchstart", claim, { passive: false });
    return () => el.removeEventListener("touchstart", claim);
  }, []);

  useEffect(() => {
    const clear = (e: KeyboardEvent) => e.key === "Escape" && select(null);
    addEventListener("keydown", clear);
    return () => removeEventListener("keydown", clear);
  }, [select]);

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const hit = motion.scene?.pick(e.clientX, e.clientY) ?? null;
    const canDrag = hit && (e.pointerType === "mouse" || hit === useStore.getState().selected);
    const at = motion.scene?.spotAt(e.clientX, e.clientY);
    const centre = hit && motion.scene?.placeOf(hit);
    press.current = {
      x: e.clientX, y: e.clientY, lastX: e.clientX, time: e.timeStamp, moved: false,
      piece: canDrag ? hit : null,
      grab: at && centre ? { x: centre.x - at.x, z: centre.z - at.z } : { x: 0, z: 0 },
    };
    motion.spin = 0;
  };

  const heldSpot = (e: PointerEvent, p: Press) => {
    const at = motion.scene?.spotAt(e.clientX, e.clientY);
    return at && { x: at.x + p.grab.x, z: at.z + p.grab.z };
  };

  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p) {
      if (e.pointerType === "mouse") highlight(motion.scene?.pick(e.clientX, e.clientY) ?? null);
      return;
    }
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < SLOP) return;
    p.moved = true;
    if (p.piece) {
      const spot = heldSpot(e, p);
      if (spot) motion.scene?.hold({ id: p.piece, spot });
      return;
    }
    const turn = (e.clientX - p.lastX) * 0.008;
    const seconds = Math.max(0.008, (e.timeStamp - p.time) / 1000);
    motion.dragging = true;
    motion.yaw += turn;
    motion.spin = Math.max(-7, Math.min(7, turn / seconds));
    p.lastX = e.clientX;
    p.time = e.timeStamp;
    motion.wake();
  };

  const up = (e: PointerEvent) => {
    const p = press.current;
    press.current = null;
    motion.dragging = false;
    motion.wake();
    if (!p) return;
    const state = useStore.getState();
    if (p.moved) {
      if (!p.piece) return;
      const spot = heldSpot(e, p);
      motion.scene?.hold(null);
      if (spot) state.place(p.piece, spot);
      return;
    }
    const hit = motion.scene?.pick(e.clientX, e.clientY) ?? null;
    if (hit) return select(hit === state.selected ? null : hit);
    const at = motion.scene?.spotAt(e.clientX, e.clientY);
    if (state.selected && at && motion.scene?.isOnBoard(at)) state.place(state.selected, at);
    else select(null);
  };

  const cancel = () => {
    if (press.current?.piece) motion.scene?.hold(null);
    press.current = null;
    motion.dragging = false;
    motion.spin = 0;
    motion.wake();
  };

  const nudge = (speed: number) => {
    motion.spin = speed;
    motion.wake();
  };

  return (
    <div className="turntable">
      <div
        ref={area}
        className="turntable-drag"
        data-testid="drag"
        data-over={highlighted ? "" : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onPointerLeave={() => !press.current && highlight(null)}
      />
      <div className="tag" ref={(el) => { motion.tag = el; }} hidden={!tagged}>
        {tagged && (
          <p>
            <strong>{getIngredient(tagged)[lang]}</strong>
            <span>{COPY[lang].tastes[tagged]}</span>
          </p>
        )}
        {selected && (
          <button type="button" onClick={() => toggle(selected)}>
            {t.remove}
            <span className="sr-only"> {getIngredient(selected)[lang]}</span>
          </button>
        )}
      </div>
      <div className="turntable-controls">
        <button type="button" className="round" aria-label={t.left} onClick={() => nudge(-2.6)}>
          <Arrow />
        </button>
        {moved ? (
          <button type="button" className="link" onClick={tidy}>{t.tidy}</button>
        ) : (
          <span aria-hidden>{t.drag}</span>
        )}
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
