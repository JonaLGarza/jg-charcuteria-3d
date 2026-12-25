import * as THREE from "three";

/** How much of the frame the board fills. */
const FILL = 0.92;

/**
 * Draws `subject` on its own, framed to fit, whatever way it is turned. It borrows the page's renderer, so
 * the caller must redraw the page before the browser paints.
 */
export function photograph(gl: THREE.WebGLRenderer, scene: THREE.Scene, subject: THREE.Mesh, width: number, height: number) {
  const camera = new THREE.PerspectiveCamera(30, width / height, 1, 60);
  camera.position.set(0, 14.5, 11);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  // Project the board's corners, with room above for the food, then zoom and shift to centre them.
  scene.updateMatrixWorld();
  subject.geometry.computeBoundingBox();
  const { min, max } = subject.geometry.boundingBox!;
  const frame = new THREE.Box2();
  for (const x of [min.x, max.x])
    for (const y of [min.y, 0.7])
      for (const z of [min.z, max.z]) {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(subject.matrixWorld).project(camera);
        frame.expandByPoint(new THREE.Vector2(p.x, p.y));
      }
  const size = frame.getSize(new THREE.Vector2());
  const centre = frame.getCenter(new THREE.Vector2());
  const zoom = Math.min((2 * FILL) / size.x, (2 * FILL) / size.y);
  camera.zoom = zoom;
  camera.setViewOffset(width, height, (centre.x * zoom * width) / 2, (-centre.y * zoom * height) / 2, width, height);

  const before = gl.getSize(new THREE.Vector2());
  const ratio = gl.getPixelRatio();
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  try {
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    gl.render(scene, camera);
    out.getContext("2d")!.drawImage(gl.domElement, 0, 0);
  } finally {
    gl.setPixelRatio(ratio);
    gl.setSize(before.x, before.y, false);
  }
  return out;
}
