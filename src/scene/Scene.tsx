import { Canvas, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Board } from "./Board";

export { prepare } from "./Board";

/** Soft studio reflections, generated on the GPU instead of downloading an HDR file. */
function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.55;
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

export default function Scene({ reduced, onReady }: { reduced: boolean; onReady: () => void }) {
  return (
    <Canvas
      aria-hidden
      frameloop="demand"
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: 30, near: 1, far: 60 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.05;
        // Two frames later the first picture is on screen and the poster can go.
        requestAnimationFrame(() => requestAnimationFrame(onReady));
      }}
    >
      <Studio />
      <directionalLight
        position={[-5, 10, 4]}
        intensity={2.6}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={24}
      />
      <directionalLight position={[6, 4, -5]} intensity={0.7} color="#ffd9d0" />
      <Board reduced={reduced} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.27} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial color="#1c0508" opacity={0.3} />
      </mesh>
    </Canvas>
  );
}
