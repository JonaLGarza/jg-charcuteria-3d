import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Builds a grid surface from a function of (u, v), both 0..1. */
export function surface(fn: (u: number, v: number, out: THREE.Vector3) => void, nu: number, nv: number) {
  const geometry = new THREE.PlaneGeometry(1, 1, nu, nv);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    fn(uv.getX(i), uv.getY(i), p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A round slice, slightly cupped like real cured meat. The face maps to the texture disc, the edge to its casing. */
export function sliceGeometry(radius: number, thickness: number, cup = 0, scallop = 0) {
  const segments = scallop ? 128 : 48;
  const lift = (x: number, z: number) => cup * (x * x * 1.4 + z * z * 0.4);
  const edge = (a: number) => radius * (1 + scallop * Math.cos(a * 16));
  const face = (top: boolean) => {
    const g = new THREE.RingGeometry(0.0001, 1, segments, 5);
    g.rotateX(top ? -Math.PI / 2 : Math.PI / 2);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x0 = pos.getX(i);
      const z0 = pos.getZ(i);
      uv.setXY(i, 0.5 + x0 * 0.49, 0.5 + z0 * 0.49);
      const r = edge(Math.atan2(z0, x0));
      const x = x0 * r;
      const z = z0 * r;
      pos.setXYZ(i, x, lift(x, z) + (top ? thickness / 2 : -thickness / 2), z);
    }
    g.computeVertexNormals();
    return g;
  };
  const rim = surface((u, v, out) => {
    const a = -u * Math.PI * 2;
    const r = edge(a) * (1 + 0.012 * Math.sin(v * Math.PI));
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    out.set(x, lift(x, z) + (v - 0.5) * thickness, z);
  }, segments, 2);
  const uv = rim.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02, 0.02);
  return mergeGeometries([face(true), face(false), rim])!;
}

export interface Pose {
  p: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
}

const dummy = new THREE.Object3D();
function matrixOf({ p, r = [0, 0, 0], s = 1 }: Pose) {
  dummy.position.set(...p);
  dummy.rotation.set(r[0], r[1], r[2], "YXZ");
  if (typeof s === "number") dummy.scale.setScalar(s);
  else dummy.scale.set(...s);
  dummy.updateMatrix();
  return dummy.matrix;
}

/** One draw call for many copies of the same piece. */
export function copies(geometry: THREE.BufferGeometry, material: THREE.Material, poses: Pose[], color?: (i: number) => THREE.ColorRepresentation) {
  const mesh = new THREE.InstancedMesh(geometry, material, poses.length);
  const c = new THREE.Color();
  poses.forEach((pose, i) => {
    mesh.setMatrixAt(i, matrixOf(pose));
    if (color) mesh.setColorAt(i, c.set(color(i)));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function piece(geometry: THREE.BufferGeometry, material: THREE.Material, pose?: Pose) {
  const mesh = new THREE.Mesh(geometry, material);
  if (pose) matrixOf(pose).decompose(mesh.position, mesh.quaternion, mesh.scale);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function tube(points: [number, number, number][], radius: number, segments = 24, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  return new THREE.TubeGeometry(curve, segments, radius, 7, closed);
}

export function lathe(profile: [number, number][], segments = 40, start = 0, length = Math.PI * 2) {
  return new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), segments, start, length);
}

/** Packs round pieces of radius `r` in shrinking layers, like a small heap. */
export function heap(r: number, rings: number[][], jitter: (i: number) => number, stack = 1.5): [number, number, number][] {
  const out: [number, number, number][] = [];
  rings.forEach((layer, level) => {
    layer.forEach((count, ring) => {
      for (let i = 0; i < count; i++) {
        const n = out.length;
        const a = (i / count) * Math.PI * 2 + ring * 0.4 + level * 0.5;
        const d = count === 1 && ring === 0 ? 0 : (ring + (layer[0] === 1 ? 0 : 0.6)) * r * 2;
        out.push([Math.cos(a) * d + jitter(n * 3) * r, r + level * r * stack, Math.sin(a) * d + jitter(n * 3 + 1) * r]);
      }
    });
  });
  return out;
}
