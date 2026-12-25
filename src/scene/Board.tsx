import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { INGREDIENTS, SIZES, type IngredientId } from "../lib/ingredients";
import { layoutBoard, type Slot } from "../lib/layout";
import { motion, useStore } from "../store";
import { buildBoard, buildIngredient } from "./food";
import { clamp01, landing, shotAt, smooth } from "./story";

/** Half the handle's length: turns the board around its visual centre. */
const HANDLE_OFFSET = 0.5;

const STIFFNESS = 120;
const DAMPING = 15;
const STEP = 1 / 120;

interface Actor {
  id: IngredientId;
  category: (typeof INGREDIENTS)[number]["category"];
  order: number;
  turn: number;
  group: THREE.Group;
  /** Floating spot before it lands. */
  air: THREE.Vector3;
  tilt: THREE.Euler;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  scaleVel: number;
  slot: Slot;
}

/** Idle bobbing. `phase` keeps the pieces out of step. */
const float = (time: number, phase: number) => Math.sin(time * 1.1 + phase * 2) * 0.1;

/** Where each piece floats in the opening shot, placed by hand so none hides another. */
const AIR: Record<IngredientId, [number, number, number]> = {
  chorizo: [-3.9, 4.2, -0.4], brie: [-2.3, 3.8, 0], galletas: [0, 4, -0.2], uvas: [2.2, 3.9, 0], oaxaca: [4, 4.4, -0.4],
  higos: [-3.0, 2.2, 0.2], serrano: [-1.2, 2.4, 0.2], mortadela: [1.0, 2.5, 0.2], manchego: [3.3, 2.7, 0.2],
  gouda: [-2.4, 1.0, 0.5], aceitunas: [0, 1.1, 0.7], salami: [2.3, 1.3, 0.6], almendras: [-0.9, 5.2, -0.6], miel: [4.2, 1.4, 0],
};

/** Development only: holds the opening pose, for `scripts/poster.mjs`. */
const HOLD_POSE = import.meta.env.DEV && new URLSearchParams(location.search).has("poster");

const models = new Map<IngredientId, THREE.Group>();

/** Models the food one ingredient at a time, handing the main thread back in between so scrolling stays smooth. */
export async function prepare() {
  for (const { id } of INGREDIENTS) {
    if (!models.has(id)) models.set(id, buildIngredient(id));
    await new Promise((next) => setTimeout(next));
  }
}

function createActors(): Actor[] {
  return INGREDIENTS.map((item, i) => {
    const peers = INGREDIENTS.filter((o) => o.category === item.category);
    const air = new THREE.Vector3(...AIR[item.id]);
    return {
      id: item.id, category: item.category, turn: item.turn, air,
      order: peers.findIndex((p) => p.id === item.id) / (peers.length - 1),
      group: models.get(item.id) ?? buildIngredient(item.id),
      tilt: new THREE.Euler(0.5 + Math.sin(i * 1.7) * 0.2, i * 1.3, Math.cos(i * 2.3) * 0.28),
      // Starts exactly where the poster image shows it, so the swap is invisible.
      pos: air.clone().setY(air.y + float(0, air.x)), vel: new THREE.Vector3(), scaleVel: 0,
      scale: useStore.getState().picks.includes(item.id) ? 1 : 0,
      slot: { x: 0, z: 0 },
    };
  });
}

export function Board({ reduced }: { reduced: boolean }) {
  const size = useStore((s) => s.size);
  const picks = useStore((s) => s.picks);
  const invalidate = useThree((s) => s.invalidate);
  const turntable = useRef<THREE.Group>(null);
  const actors = useMemo(createActors, []);
  const wood = useMemo(() => buildBoard(SIZES[size].w, SIZES[size].d), [size]);
  const clock = useRef(0);
  const view = useRef({ ...shotAt(0), fit: 1, ready: false });
  const scratch = useMemo(() => ({ target: new THREE.Vector3(), flat: new THREE.Quaternion(), air: new THREE.Quaternion(), e: new THREE.Euler() }), []);

  useEffect(() => () => wood.geometry.dispose(), [wood]);

  useEffect(() => {
    const slots = layoutBoard(picks, size);
    for (const a of actors) a.slot = slots.get(a.id) ?? a.slot;
    invalidate();
  }, [actors, picks, size, invalidate]);

  useEffect(() => {
    motion.wake = invalidate;
    const stop = useStore.subscribe(() => invalidate());
    return () => {
      motion.wake = () => {};
      stop();
    };
  }, [invalidate]);

  useFrame(({ camera, size: screen }, delta) => {
    const dt = Math.min(delta, 1 / 20);
    if (!HOLD_POSE) clock.current += dt;
    const time = clock.current;
    const { picks: current, highlighted } = useStore.getState();
    const p = reduced ? Math.max(motion.progress, 4) : motion.progress;
    let moving = false;

    for (const a of actors) {
      const picked = current.includes(a.id);
      const land = landing(a.category, a.order, p);
      const t = smooth(land);
      const { target } = scratch;
      // Fall along a curve: line up over the slot first, then drop.
      const over = 1 - (1 - t) ** 2;
      const drop = t * t;
      // Pieces still waiting move out of the way once the first ones are on the board.
      const wait = smooth(clamp01((p - 0.75) / 0.4)) * 5;
      target.set(
        a.air.x + (a.slot.x - a.air.x) * over,
        (a.air.y + wait) * (1 - drop),
        a.air.z + (a.slot.z - a.air.z) * over,
      );
      if (!reduced && land < 1) {
        target.y += float(time, a.air.x) * (1 - land);
        moving ||= picked;
      }
      if (highlighted === a.id && picked) target.y += 0.45;
      if (!picked) target.y += 2.6;
      const wanted = picked ? 1 : 0;

      if (reduced) {
        a.pos.copy(target);
        a.scale = wanted;
      } else {
        for (let left = dt; left > 0; left -= STEP) {
          const h = Math.min(STEP, left);
          a.vel.addScaledVector(target, STIFFNESS * h).addScaledVector(a.pos, -STIFFNESS * h).multiplyScalar(Math.exp(-DAMPING * h));
          a.pos.addScaledVector(a.vel, h);
          a.scaleVel = (a.scaleVel + (wanted - a.scale) * 170 * h) * Math.exp(-17 * h);
          a.scale += a.scaleVel * h;
        }
        // Solid board: bounce instead of sinking in.
        if (a.pos.y < 0) {
          a.pos.y = 0;
          a.vel.y *= -0.3;
        }
        if (a.vel.lengthSq() > 1e-5 || a.pos.distanceToSquared(target) > 1e-6 || Math.abs(wanted - a.scale) > 1e-3) moving = true;
      }

      scratch.e.set(0, a.turn, 0);
      scratch.flat.setFromEuler(scratch.e);
      scratch.air.setFromEuler(a.tilt);
      a.group.position.copy(a.pos);
      a.group.quaternion.slerpQuaternions(scratch.air, scratch.flat, smooth(Math.min(1, land * 1.15)));
      a.group.scale.setScalar(Math.max(a.scale, 0.001));
      a.group.visible = a.scale > 0.01;
    }

    if (!motion.dragging && Math.abs(motion.spin) > 1e-4) {
      motion.yaw += motion.spin * dt;
      motion.spin *= Math.exp(-3.2 * dt);
      moving = true;
    }
    // Outside the builder, the board unwinds to face the camera again.
    if (motion.progress < 3.9 && Math.abs(motion.yaw) > 1e-3) {
      motion.yaw = Math.atan2(Math.sin(motion.yaw), Math.cos(motion.yaw)) * Math.exp(-5 * dt);
      moving = true;
    }
    if (turntable.current) turntable.current.rotation.y = motion.yaw;

    const goal = shotAt(motion.progress);
    const v = view.current;
    const k = reduced || !v.ready ? 1 : 1 - Math.exp(-7 * dt);
    v.ready = true;
    const ease = (from: number, to: number) => {
      if (Math.abs(to - from) > 1e-3) moving = true;
      return from + (to - from) * k;
    };
    v.dist = ease(v.dist, goal.dist);
    v.pitch = ease(v.pitch, goal.pitch);
    v.yaw = ease(v.yaw, goal.yaw);
    v.y = ease(v.y, goal.y);
    v.wide = [ease(v.wide[0], goal.wide[0]), ease(v.wide[1], goal.wide[1])];
    v.tall = [ease(v.tall[0], goal.tall[0]), ease(v.tall[1], goal.tall[1])];

    const aspect = screen.width / screen.height;
    const isWide = screen.width >= 900;
    v.fit = ease(v.fit, 0.25 + 0.75 * (SIZES[useStore.getState().size].w / SIZES.m.w));
    const dist = v.dist * v.fit;
    const flat = Math.cos(v.pitch) * dist;
    camera.position.set(Math.sin(v.yaw) * flat, v.y + Math.sin(v.pitch) * dist, Math.cos(v.yaw) * flat);
    camera.lookAt(0, v.y, 0);
    const [ox, oy] = isWide ? v.wide : v.tall;
    // Shrink the picture to the space the text leaves free. Zooming, unlike moving back, keeps the
    // perspective identical on every screen, which is what lets one poster image match them all.
    camera.zoom = Math.min(1, aspect / (isWide ? 1.7 : 1.02));
    (camera as THREE.PerspectiveCamera).setViewOffset(screen.width, screen.height, -ox * screen.width, -oy * screen.height, screen.width, screen.height);

    if (moving) invalidate();
  });

  return (
    <group ref={turntable}>
      <group position-x={-HANDLE_OFFSET}>
        <primitive object={wood} />
        {actors.map((a) => (
          <primitive key={a.id} object={a.group} />
        ))}
      </group>
    </group>
  );
}
