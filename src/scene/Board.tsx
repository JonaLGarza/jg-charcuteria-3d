import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { INGREDIENTS, SIZES, type IngredientId } from "../lib/ingredients";
import { layoutBoard, type Slot } from "../lib/layout";
import { motion, useStore } from "../store";
import { buildBoard, buildIngredient } from "./food";
import { photograph } from "./photo";
import { clamp01, landing, shotAt, smooth, STAGES } from "./story";

/** Half the handle's length: turns the board around its visual centre. */
const HANDLE_OFFSET = 0.5;

const BUILD = STAGES.indexOf("build");

/** Height of the page header, in pixels. */
const HEADER = 78;

const STIFFNESS = 120;
const DAMPING = 15;
const STEP = 1 / 120;

const clamp = (n: number, limit: number) => Math.min(limit, Math.max(-limit, n));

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
  /** Invisible cylinder around the piece: cheap to hit-test and easier to grab than the food itself. */
  hit: THREE.Mesh;
  height: number;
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
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  return INGREDIENTS.map((item, i) => {
    const peers = INGREDIENTS.filter((o) => o.category === item.category);
    const air = new THREE.Vector3(...AIR[item.id]);
    const group = models.get(item.id) ?? buildIngredient(item.id);
    const height = new THREE.Box3().setFromObject(group).max.y;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(item.radius * 0.95, item.radius * 0.95, height, 16).translate(0, height / 2, 0), hitMaterial);
    group.add(hit);
    return {
      id: item.id, hit, height, category: item.category, turn: item.turn, air,
      order: peers.findIndex((p) => p.id === item.id) / (peers.length - 1),
      group,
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
  const spots = useStore((s) => s.spots);
  const three = useThree();
  const threeRef = useRef(three);
  threeRef.current = three;
  const held = useRef<{ id: IngredientId; spot: Slot } | null>(null);
  const boardRef = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const turntable = useRef<THREE.Group>(null);
  const table = useRef<THREE.Group>(null);
  /** The board gives a little when food lands on it: tilt and dip, each with its speed. */
  const rock = useRef({ x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 });
  const lean = useRef({ x: 0, y: 0 });
  const actors = useMemo(createActors, []);
  const wood = useMemo(() => buildBoard(SIZES[size].w, SIZES[size].d), [size]);
  const clock = useRef(0);
  const view = useRef({ ...shotAt(0), fit: 1, ready: false });
  const scratch = useMemo(() => ({ target: new THREE.Vector3(), flat: new THREE.Quaternion(), air: new THREE.Quaternion(), e: new THREE.Euler() }), []);

  useEffect(() => () => wood.geometry.dispose(), [wood]);

  useEffect(() => {
    const slots = layoutBoard(picks, size, spots);
    for (const a of actors) a.slot = slots.get(a.id) ?? a.slot;
    invalidate();
  }, [actors, picks, size, spots, invalidate]);

  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const aim = (x: number, y: number) => {
      const { camera, gl } = threeRef.current;
      const box = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), camera);
    };
    motion.scene = {
      pick(x, y) {
        aim(x, y);
        const { picks: current } = useStore.getState();
        const [first] = ray.intersectObjects(actors.filter((a) => current.includes(a.id)).map((a) => a.hit), false);
        return actors.find((a) => a.hit === first?.object)?.id ?? null;
      },
      placeOf: (id) => actors.find((a) => a.id === id)?.slot ?? null,
      isOnBoard({ x, z }) {
        const { w, d } = SIZES[useStore.getState().size];
        return Math.abs(x) <= w / 2 + 0.2 && Math.abs(z) <= d / 2 + 0.2;
      },
      spotAt(x, y) {
        aim(x, y);
        const point = ray.ray.intersectPlane(ground, new THREE.Vector3());
        if (!point || !boardRef.current) return null;
        boardRef.current.worldToLocal(point);
        return { x: point.x, z: point.z };
      },
      hold(piece) {
        held.current = piece;
        const s = useStore.getState();
        // The others make room while the piece is still in the air.
        const slots = layoutBoard(s.picks, s.size, piece ? { ...s.spots, [piece.id]: piece.spot } : s.spots);
        for (const a of actors) a.slot = slots.get(a.id) ?? a.slot;
        invalidate();
      },
      photo(width, height) {
        const { gl, scene, camera } = threeRef.current;
        const mesh = boardRef.current!.children.find((c): c is THREE.Mesh => c instanceof THREE.Mesh)!;
        // Everything lands for the picture, even a piece that is selected or still falling.
        const { picks: current } = useStore.getState();
        const live = actors.map((a) => ({ a, position: a.group.position.clone(), scale: a.group.scale.x, visible: a.group.visible }));
        for (const { a } of live) {
          a.group.position.set(a.slot.x, 0, a.slot.z);
          a.group.scale.setScalar(1);
          a.group.visible = current.includes(a.id);
        }
        const canvas = photograph(gl, scene, mesh, width, height);
        for (const { a, position, scale, visible } of live) {
          a.group.position.copy(position);
          a.group.scale.setScalar(scale);
          a.group.visible = visible;
        }
        // Redraw the page before the browser paints, so nothing flickers.
        gl.render(scene, camera);
        return canvas;
      },
    };
    return () => {
      motion.scene = null;
    };
  }, [actors, invalidate]);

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
    const { picks: current, highlighted, selected } = useStore.getState();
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
      if (held.current?.id === a.id) {
        const { w, d } = SIZES[size];
        target.set(clamp(held.current.spot.x, w / 2), 0.6, clamp(held.current.spot.z, d / 2));
      } else if ((highlighted === a.id || selected === a.id) && picked) target.y += 0.45;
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
          if (a.vel.y < -1.5) {
            const hit = Math.min(9, -a.vel.y) * 0.012;
            const cos = Math.cos(motion.yaw);
            const sin = Math.sin(motion.yaw);
            rock.current.vx += (a.pos.z * cos - a.pos.x * sin) * hit;
            rock.current.vz -= (a.pos.x * cos + a.pos.z * sin) * hit;
            rock.current.vy -= hit * 4;
          }
          a.vel.y *= -0.3;
        }
        if (a.vel.lengthSq() > 1e-5 || a.pos.distanceToSquared(target) > 1e-6 || Math.abs(wanted - a.scale) > 1e-3) moving = true;
      }

      scratch.e.set(0, a.turn, 0);
      scratch.flat.setFromEuler(scratch.e);
      scratch.air.setFromEuler(a.tilt);
      a.group.position.copy(a.pos);
      // Keep the hit area reaching down to the board: a piece that lifts under the pointer must not slip away from it.
      a.hit.position.y = -a.pos.y;
      a.hit.scale.y = (a.height + a.pos.y) / a.height;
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
    if (motion.progress < BUILD - 0.1 && Math.abs(motion.yaw) > 1e-3) {
      motion.yaw = Math.atan2(Math.sin(motion.yaw), Math.cos(motion.yaw)) * Math.exp(-5 * dt);
      moving = true;
    }
    if (turntable.current) turntable.current.rotation.y = motion.yaw;

    const r = rock.current;
    for (let left = dt; left > 0; left -= STEP) {
      const h = Math.min(STEP, left);
      const drag = Math.exp(-7 * h);
      for (const [at, speed] of [["x", "vx"], ["z", "vz"], ["y", "vy"]] as const) {
        r[speed] = (r[speed] - r[at] * 210 * h) * drag;
        r[at] += r[speed] * h;
      }
    }
    if (Math.abs(r.vx) + Math.abs(r.vz) + Math.abs(r.vy) > 1e-3) moving = true;
    if (table.current) {
      table.current.rotation.set(r.x, 0, r.z);
      table.current.position.y = r.y;
    }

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
    // In the builder the camera holds still, so food stays under the pointer.
    const curious = reduced || motion.progress > BUILD - 0.4 ? 0 : 1;
    const l = lean.current;
    l.x += (motion.look.x * curious - l.x) * (1 - Math.exp(-3 * dt));
    l.y += (motion.look.y * curious - l.y) * (1 - Math.exp(-3 * dt));
    if (Math.abs(motion.look.x * curious - l.x) + Math.abs(motion.look.y * curious - l.y) > 2e-3) moving = true;
    const yaw = v.yaw - l.x * 0.12;
    const pitch = v.pitch + l.y * 0.05;
    const flat = Math.cos(pitch) * dist;
    camera.position.set(Math.sin(yaw) * flat, v.y + Math.sin(pitch) * dist, Math.cos(yaw) * flat);
    camera.lookAt(0, v.y, 0);
    const [ox, oy] = isWide ? v.wide : v.tall;
    // Shrink the picture to the space the text leaves free. Zooming, unlike moving back, keeps the
    // perspective identical on every screen, which is what lets one poster image match them all.
    camera.zoom = Math.min(1, aspect / (isWide ? 1.7 : 1.02));
    (camera as THREE.PerspectiveCamera).setViewOffset(screen.width, screen.height, -ox * screen.width, -oy * screen.height, screen.width, screen.height);

    const tagged = held.current?.id ?? selected ?? highlighted;
    const actor = actors.find((a) => a.id === tagged);
    if (motion.tag && actor && turntable.current) {
      turntable.current.updateMatrixWorld();
      camera.updateMatrixWorld();
      const point = scratch.target.set(0, actor.height + 0.12, 0).applyMatrix4(actor.group.matrixWorld).project(camera);
      const half = motion.tag.offsetWidth / 2 + 8;
      const x = Math.min(screen.width - half, Math.max(half, ((point.x + 1) / 2) * screen.width));
      // Below the page header, which would cover its button on short screens.
      const y = Math.max(HEADER + motion.tag.offsetHeight, ((1 - point.y) / 2) * screen.height);
      motion.tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }

    if (moving) invalidate();
  });

  return (
    <group ref={table}>
    <group ref={turntable}>
      <group ref={boardRef} position-x={-HANDLE_OFFSET}>
        <primitive object={wood} />
        {actors.map((a) => (
          <primitive key={a.id} object={a.group} />
        ))}
      </group>
    </group>
    </group>
  );
}
