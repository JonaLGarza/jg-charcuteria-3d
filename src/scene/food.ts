import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { IngredientId } from "../lib/ingredients";
import { copies, heap, lathe, piece, sliceGeometry, surface, tube, type Pose } from "./geometry";
import { seeded } from "./random";
import * as tex from "./textures";

/*
 * Every ingredient is modelled in code: no downloaded meshes or image files. Each builder returns a
 * group that rests on y=0, centred on the origin, and stays inside its footprint radius.
 */

const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...p });
const glossy = (p: THREE.MeshPhysicalMaterialParameters) =>
  new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, ...p });

const group = (...children: THREE.Object3D[]) => new THREE.Group().add(...children);

/** Slices leaning on each other along an arc. */
function shingled(count: number, radius: number, arc: number, lean: number, wobble: ReturnType<typeof seeded>): Pose[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / (count - 1) - 0.5) * arc;
    return {
      p: [Math.sin(a) * radius, 0.09 + i * 0.012 + wobble.range(0, 0.015), Math.cos(a) * radius - radius * 0.82],
      r: [wobble.range(-0.05, 0.05), a + Math.PI / 2, lean + wobble.range(-0.05, 0.05)],
    };
  });
}

function salami() {
  const rnd = seeded(1);
  const geometry = sliceGeometry(0.4, 0.035, 0.22);
  const material = glossy({ map: tex.salamiTexture(), roughness: 0.5, clearcoat: 0.25 });
  const back = shingled(8, 0.62, 2.5, 0.3, rnd).map((q): Pose => ({ ...q, p: [q.p[0] * 0.9, q.p[1], q.p[2] - 0.12] }));
  const front = shingled(5, 0.42, 1.9, 0.34, rnd).map((q): Pose => ({ ...q, p: [q.p[0], q.p[1] + 0.11, q.p[2] + 0.3] }));
  return group(copies(geometry, material, [...back, ...front]));
}

function chorizo() {
  const rnd = seeded(2);
  const geometry = sliceGeometry(0.225, 0.075, 0.1);
  const material = glossy({ map: tex.chorizoTexture(), roughness: 0.4, clearcoat: 0.5 });
  const poses = heap(0.2, [[1, 6], [3], [1]], () => rnd.range(-0.25, 0.25), 0.48).map((p): Pose => ({
    p: [p[0], p[1] - 0.14, p[2]],
    r: [rnd.range(-0.28, 0.28), rnd.range(0, 6), rnd.range(-0.28, 0.28)],
  }));
  return group(copies(geometry, material, poses));
}

/** Thin slice gathered at the centre, so its edge ruffles like a flower. */
function mortadela() {
  const material = standard({ map: tex.mortadellaTexture(), roughness: 0.45, side: THREE.DoubleSide });
  const ruffle = (waves: number, phase: number) => {
    const g = surface((u, v, out) => {
      const a = u * Math.PI * 2;
      const wave = Math.sin(a * waves + phase) * 0.6 + Math.sin(a * (waves * 2 - 1) + phase * 2) * 0.25;
      const r = 0.42 * v ** 0.85 * (1 + 0.1 * wave * v);
      out.set(Math.cos(a) * r, 0.03 + v * v * (0.2 + 0.14 * wave), Math.sin(a) * r);
    }, 120, 14);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i) * Math.PI * 2;
      const r = uv.getY(i) * 0.49;
      uv.setXY(i, 0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r);
    }
    return g;
  };
  return group(
    piece(ruffle(5, 0.3), material, { p: [-0.33, 0, 0.18], r: [0.1, 0, 0.12] }),
    piece(ruffle(6, 1.7), material, { p: [0.33, 0, 0.2], r: [0.1, 1, -0.12] }),
    piece(ruffle(5, 2.9), material, { p: [0, 0, -0.34], r: [-0.14, 2, 0] }),
    piece(ruffle(4, 4.2), material, { p: [0, 0.2, 0.02], r: [0, 0.4, 0], s: 0.8 }),
  );
}

/** Ham wound into rosettes: a ribbon that spirals out, leans back and ripples at the fat edge. */
function serrano() {
  const map = tex.hamTexture();
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(4, 1);
  const material = glossy({ map, side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.35 });
  const rosette = (phase: number) =>
    surface((u, v, out) => {
      const a = u * Math.PI * 2 * 3.4 + phase;
      const ripple = Math.sin(a * 5.3 + phase) * 0.05 + Math.sin(a * 2.1) * 0.03;
      const r = 0.04 + u * 0.25 + v * (0.05 + u * 0.15) + ripple * v * (0.4 + u);
      const h = 0.36 - u * 0.13;
      out.set(Math.cos(a) * r, v * h + ripple * v * 0.8, Math.sin(a) * r);
    }, 260, 8);
  const spots: Pose[] = [
    { p: [-0.36, 0, 0.2] },
    { p: [0.38, 0, 0.17], r: [0, 1, 0], s: 0.95 },
    { p: [0.02, 0, -0.38], r: [0, 2, 0], s: 1.02 },
  ];
  return group(...spots.map((pose, i) => piece(rosette(i * 1.9), material, pose)));
}

/** Extruded shape laid flat, `h` tall, with a soft bevel. */
function slab(shape: THREE.Shape, h: number, bevel: number, curveSegments = 40) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}

function sector(r: number, from: number, to: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(Math.cos(from) * r, Math.sin(from) * r);
  s.absarc(0, 0, r, from, to, false);
  s.lineTo(0, 0);
  return s;
}

function rosemary(length: number, seed: number) {
  const rnd = seeded(seed);
  const stem = tube([[0, 0, 0], [length * 0.35, 0.05, 0.03], [length * 0.7, 0.06, -0.02], [length, 0.02, 0.02]], 0.011);
  const needles = Array.from({ length: 54 }, (_, i): Pose => {
    const t = 0.08 + (i / 54) * 0.92;
    const a = i * 2.4;
    return {
      p: [t * length, 0.045 + Math.sin(a) * 0.03, Math.cos(a) * 0.035],
      r: [Math.cos(a) * 0.9, 0, -1.0 + Math.sin(a) * 0.45],
      s: [1, rnd.range(0.8, 1.25) * (1.15 - t * 0.45), 1],
    };
  });
  const needle = new THREE.ConeGeometry(0.013, 0.15, 5);
  needle.translate(0, 0.06, 0);
  return group(
    piece(stem, standard({ color: "#6b5a34" })),
    copies(needle, standard({ color: "#ffffff" }), needles, (i) => (i % 3 ? "#4d6b35" : "#6a8748")),
  );
}

function brie() {
  const rind = standard({ color: "#f6efe2", roughness: 0.92 });
  const paste = glossy({ color: "#f7dc92", roughness: 0.45, clearcoat: 0.3 });
  const r = 0.72;
  const h = 0.32;
  const cut = (angle: number, side: 1 | -1) => {
    const face = slab(new THREE.Shape([[0.05, 0.04], [r - 0.06, 0.04], [r - 0.06, h - 0.04], [0.05, h - 0.04]].map(([x, y]) => new THREE.Vector2(x, y))), 0.03, 0.012);
    face.rotateX(Math.PI / 2);
    // Sits just proud of the cut, on whichever side faces the gap.
    face.translate(0, 0, side === 1 ? -0.018 : -0.012);
    return piece(face, paste, { p: [0, 0, 0], r: [0, angle, 0] });
  };
  const from = 0.45;
  const wheel = group(piece(slab(sector(r, from, Math.PI * 2 - from), h, 0.045), rind), cut(from, 1), cut(-from, -1));
  wheel.position.x = -0.1;
  const wedge = group(piece(slab(sector(r * 0.98, -from * 0.85, from * 0.85), h, 0.045), rind), cut(from * 0.85, -1), cut(-from * 0.85, 1));
  wedge.position.set(0.12, 0, 0.03);
  wedge.rotation.y = -0.12;
  const sprig = rosemary(0.7, 5);
  sprig.position.set(-0.55, h, 0.2);
  sprig.rotation.y = 0.7;
  return group(wheel, wedge, sprig);
}

function manchego() {
  const shape = new THREE.Shape([[-0.42, 0], [0.36, -0.27], [0.36, 0.27]].map(([x, y]) => new THREE.Vector2(x, y)));
  const paste = standard({ color: "#f3dc9c", roughness: 0.55 });
  const rind = standard({ color: "#4a2f1c", roughness: 0.85 });
  const poses = Array.from({ length: 7 }, (_, i): Pose => {
    const a = -1.5 + i * 0.5;
    return { p: [Math.cos(a) * 0.36 - 0.12, 0.012 + i * 0.05, -Math.sin(a) * 0.36], r: [0, a, 0.16] };
  });
  const rindGeometry = new RoundedBoxGeometry(0.035, 0.1, 0.56, 2, 0.012);
  rindGeometry.translate(0.37, 0.048, 0);
  return group(copies(slab(shape, 0.095, 0.014, 4), paste, poses), copies(rindGeometry, rind, poses));
}

function gouda() {
  const rnd = seeded(7);
  const poses = heap(0.125, [[1, 6, 9], [1, 6], [3], [1]], () => rnd.range(-0.18, 0.18), 1.7)
    .map((p): Pose => ({ p: [p[0] * 1.02, p[1], p[2] * 1.02], r: [rnd.range(-0.08, 0.08), rnd.range(0, 6), rnd.range(-0.08, 0.08)] }));
  return group(copies(new RoundedBoxGeometry(0.22, 0.22, 0.22, 3, 0.03), glossy({ color: "#fff", clearcoat: 0.2, roughness: 0.5 }), poses, (i) => (i % 4 ? "#f2a93b" : "#f6b954")));
}

/** Oaxaca cheese is one long pulled strand wound into a ball. */
function oaxaca() {
  const turns = 11;
  const points = Array.from({ length: turns * 14 }, (_, i): [number, number, number] => {
    const t = i / (turns * 14);
    const a = t * Math.PI * 2 * turns;
    const tilt = t * Math.PI * 2;
    const v = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.96, Math.sin(a * 0.5) * 0.24).normalize();
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), tilt * 0.5).applyAxisAngle(new THREE.Vector3(0.6, 0, 0.8), Math.sin(tilt) * 0.55);
    const r = 0.41 + 0.025 * Math.sin(t * 40);
    return [v.x * r * 1.05, v.y * r * 0.72, v.z * r * 1.05];
  });
  const map = tex.streakTexture("#fbf3df", "#dcc896", "#ffffff", 9);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = glossy({ map, roughness: 0.4, clearcoat: 0.35 });
  const core = new THREE.SphereGeometry(0.39, 32, 20);
  const ball = group(piece(tube(points, 0.075, 720, true), material), piece(core, material, { p: [0, 0, 0], s: [1, 0.7, 1] }));
  ball.position.y = 0.35;
  return group(ball);
}

function uvas() {
  const rnd = seeded(3);
  const geometry = new THREE.SphereGeometry(0.155, 24, 18);
  geometry.scale(1, 1.1, 1);
  const spots = heap(0.145, [[1, 6, 11], [1, 6], [3]], () => rnd.range(-0.22, 0.22), 1.45);
  const poses = spots.map((p): Pose => ({ p: [p[0] * 1.15, p[1], p[2] * 0.9], r: [rnd.range(-1, 1), 0, rnd.range(-1, 1)], s: rnd.range(0.9, 1.08) }));
  const tones = ["#5b1f45", "#6d2650", "#4a1a3e", "#7d3054"];
  const stem = tube([[0, 0.62, 0], [0.1, 0.72, 0.04], [0.26, 0.74, 0.02], [0.38, 0.84, -0.04]], 0.02);
  return group(
    copies(geometry, glossy({ color: "#fff", roughness: 0.3, clearcoat: 0.5, sheen: 0.6, sheenColor: new THREE.Color("#b9a4d6"), sheenRoughness: 0.5 }), poses, (i) => tones[i % 4]),
    piece(stem, standard({ color: "#7c7a3a" })),
  );
}

function higos() {
  const profile: [number, number][] = [[0, -0.2], [0.1, -0.19], [0.19, -0.12], [0.225, -0.01], [0.19, 0.1], [0.1, 0.19], [0.045, 0.25], [0.035, 0.3], [0, 0.305]];
  const smooth = new THREE.SplineCurve(profile.map((p) => new THREE.Vector2(...p))).getPoints(28);
  const skin = lathe(smooth.map((p): [number, number] => [Math.max(0, p.x), p.y]), 24, Math.PI / 2, Math.PI);
  const outline = new THREE.Shape([...smooth.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), ...smooth.slice(1, -1).reverse().map((p) => new THREE.Vector2(-Math.max(0, p.x), p.y))]);
  const flesh = new THREE.ShapeGeometry(outline);
  const pos = flesh.attributes.position;
  for (let i = 0; i < pos.count; i++) flesh.attributes.uv.setXY(i, 0.5 + pos.getX(i) / 0.5, 0.58 + pos.getY(i) / 0.46);
  // Half figs lie on their skin with the cut side up.
  const poses = Array.from({ length: 5 }, (_, i): Pose => {
    const a = (i / 5) * Math.PI * 2;
    return { p: [Math.cos(a) * 0.29, 0.215, Math.sin(a) * 0.29], r: [-Math.PI / 2 + 0.16, Math.PI / 2 - a + Math.PI, 0] };
  });
  return group(
    copies(skin, glossy({ color: "#4b2347", roughness: 0.5, clearcoat: 0.2, side: THREE.DoubleSide }), poses),
    copies(flesh, glossy({ map: tex.figTexture(), roughness: 0.3, clearcoat: 0.7, side: THREE.DoubleSide }), poses),
  );
}

function bowl(radius: number, height: number, color: string) {
  const w = 0.035;
  return piece(
    lathe([[0, 0], [radius * 0.55, 0], [radius * 0.62, 0.02], [radius * 0.9, height * 0.45], [radius, height - 0.01], [radius - w / 2, height + 0.008], [radius - w, height - 0.01], [radius * 0.86 - w, height * 0.45], [radius * 0.5, 0.05], [0, 0.045]], 56),
    glossy({ color, roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide }),
  );
}

function aceitunas() {
  const rnd = seeded(4);
  const olive = new THREE.SphereGeometry(0.095, 20, 14);
  olive.scale(1, 1.25, 1);
  const pimento = new THREE.SphereGeometry(0.038, 12, 8);
  pimento.translate(0, 0.1, 0);
  const poses = heap(0.095, [[1, 5], [1, 6, 10], [1, 6]], () => rnd.range(-0.2, 0.2), 1.15)
    // The bowl narrows towards its foot, so lower layers sit closer to the middle.
    .map((p): Pose => ({ p: [p[0] * (p[1] < 0.15 ? 0.7 : 0.86), p[1] + 0.09, p[2] * (p[1] < 0.15 ? 0.7 : 0.86)], r: [rnd.range(-1.1, 1.1), rnd.range(0, 6), rnd.range(-1.1, 1.1)] }));
  return group(
    bowl(0.53, 0.36, "#f3e6d6"),
    copies(olive, glossy({ color: "#fff", roughness: 0.28, clearcoat: 0.8 }), poses, (i) => ["#8b9437", "#7a8430", "#9aa04a"][i % 3]),
    copies(pimento, glossy({ color: "#c8321f" }), poses),
  );
}

function galletas() {
  const rnd = seeded(6);
  const geometry = sliceGeometry(0.33, 0.045, 0, 0.018);
  const material = standard({ map: tex.crackerTexture(), roughness: 0.8 });
  // Standing in a row, each leaning on the one before.
  const row = Array.from({ length: 8 }, (_, i): Pose => ({
    p: [-0.43 + i * 0.115, 0.19, rnd.range(-0.03, 0.03)],
    r: [rnd.range(-0.05, 0.05), 0, 0.95 + rnd.range(-0.05, 0.05)],
  }));
  return group(copies(geometry, material, [...row, { p: [0.05, 0.03, 0.36], r: [0, 0.5, 0] }, { p: [-0.12, 0.075, 0.3], r: [0.1, 1.5, 0.1] }]));
}

function almendras() {
  const rnd = seeded(8);
  const geometry = new THREE.SphereGeometry(0.1, 20, 14);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 0.1;
    const taper = 1 - 0.42 * Math.max(0, y) ** 1.5;
    pos.setXYZ(i, pos.getX(i) * taper * 0.86, y * 0.145, pos.getZ(i) * taper * 0.52);
  }
  geometry.computeVertexNormals();
  const map = tex.streakTexture("#a8622f", "#6d3815", "#d09358", 10);
  map.center.set(0.5, 0.5);
  map.rotation = Math.PI / 2;
  const poses = heap(0.09, [[1, 6, 12], [1, 6], [2]], () => rnd.range(-0.3, 0.3), 1.0)
    .map((p): Pose => ({ p: [p[0] * 1.1, p[1] - 0.03, p[2] * 1.1], r: [Math.PI / 2 + rnd.range(-0.35, 0.35), rnd.range(0, 6), rnd.range(-0.5, 0.5)] }));
  return group(copies(geometry, standard({ map, roughness: 0.7 }), poses, (i) => (i % 3 ? "#ffffff" : "#f0d8c4")));
}

function miel() {
  const honey = glossy({ color: "#e08a12", roughness: 0.08, clearcoat: 1, emissive: "#8a3d00", emissiveIntensity: 0.35 });
  const wood = standard({ color: "#c8935a", roughness: 0.7 });
  const fill = lathe([[0, 0.05], [0.3, 0.05], [0.4, 0.17], [0.41, 0.27], [0, 0.275]], 48);
  const head = lathe([[0, 0], [0.05, 0.01], ...Array.from({ length: 12 }, (_, i): [number, number] => [i % 2 ? 0.062 : 0.1 - Math.abs(i - 5.5) * 0.004, 0.03 + i * 0.02]), [0.03, 0.28], [0.022, 0.36], [0.02, 0.85], [0.028, 0.88], [0, 0.89]], 24);
  return group(
    bowl(0.46, 0.33, "#2f5d62"),
    piece(fill, honey),
    piece(head, wood, { p: [-0.12, 0.2, 0.04], r: [0.12, 0, -0.62] }),
  );
}

const BUILDERS: Record<IngredientId, () => THREE.Group> = {
  salami, serrano, mortadela, chorizo, brie, manchego, gouda, oaxaca, uvas, higos, aceitunas, galletas, almendras, miel,
};

export const buildIngredient = (id: IngredientId) => BUILDERS[id]();

let wood: THREE.MeshPhysicalMaterial | undefined;

/** Walnut board with a handle. Its top sits at y=0. */
export function buildBoard(w: number, d: number) {
  if (!wood) {
    const map = tex.woodTexture();
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    // Wide enough that the texture never repeats across the largest board.
    map.repeat.set(1 / 12, 1 / 6);
    map.offset.set(0.45, 0.5);
    wood = glossy({ map, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  }
  const x = w / 2 + 0.22;
  const z = d / 2 + 0.22;
  const r = 0.55;
  const neck = 0.42;
  const reach = x + 1.25;
  const s = new THREE.Shape();
  s.moveTo(-x + r, -z);
  s.lineTo(x - r, -z);
  s.quadraticCurveTo(x, -z, x, -z + r);
  s.bezierCurveTo(x, -neck - 0.25, x + 0.1, -neck, x + 0.45, -neck);
  s.lineTo(reach - neck, -neck);
  s.absarc(reach - neck, 0, neck, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(x + 0.45, neck);
  s.bezierCurveTo(x + 0.1, neck, x, neck + 0.25, x, z - r);
  s.quadraticCurveTo(x, z, x - r, z);
  s.lineTo(-x + r, z);
  s.quadraticCurveTo(-x, z, -x, z - r);
  s.lineTo(-x, -z + r);
  s.quadraticCurveTo(-x, -z, -x + r, -z);
  s.holes.push(new THREE.Path().absarc(reach - neck, 0, 0.17, 0, Math.PI * 2, true) as THREE.Path);
  const g = slab(s, 0.26, 0.06, 24);
  g.translate(0, -0.26, 0);
  return piece(g, wood);
}
