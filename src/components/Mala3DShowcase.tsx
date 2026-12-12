import React, { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

type Bead = { position: [number, number, number]; color: string; scale: number; rotation: number };

function MalaModel() {
  const beads = useMemo<Bead[]>(() => {
    const palette = ['#a9152c', '#f8eee0', '#1f754b', '#f8eee0', '#a9152c'];
    return Array.from({ length: 105 }, (_, index) => {
      const t = index / 104;
      const x = -2.55 + 5.1 * t;
      const y = 1.12 - 2.55 * Math.sin(Math.PI * t);
      const z = 0.12 + 0.08 * Math.cos(t * Math.PI * 8);
      return {
        position: [x, y, z],
        color: palette[index % palette.length],
        scale: 0.105 + (index % 7 === 0 ? 0.018 : 0),
        rotation: t * Math.PI * 2
      };
    });
  }, []);

  return (
    <group rotation={[0.08, 0, -0.04]}>
      <mesh position={[0, -0.15, -0.28]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.78, 0.018, 8, 120, Math.PI]} />
        <meshStandardMaterial color="#c79b45" metalness={0.78} roughness={0.3} />
      </mesh>
      {beads.map((bead, index) => (
        <group key={index} position={bead.position} rotation={[0, bead.rotation, 0]}>
          <mesh castShadow receiveShadow scale={bead.scale}>
            <sphereGeometry args={[1, 24, 24]} />
            <meshPhysicalMaterial color={bead.color} roughness={0.24} metalness={0.08} clearcoat={0.8} clearcoatRoughness={0.18} />
          </mesh>
          <mesh position={[0, 0, -0.095]} scale={[0.035, 0.035, 0.025]}>
            <sphereGeometry args={[1, 12, 12]} />
            <meshStandardMaterial color="#d6ad58" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -1.55, 0.02]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.16, 0.38, 8]} />
        <meshStandardMaterial color="#c99a42" metalness={0.72} roughness={0.25} />
      </mesh>
    </group>
  );
}

export const Mala3DShowcase: React.FC = () => (
  <div className="ak-mala-3d-canvas" aria-label="Interactive 3D red, ivory and green mala model. Drag to rotate and use pinch or scroll to zoom.">
    <Canvas
      camera={{ position: [0, 0.1, 7.2], fov: 38 }}
      dpr={[1, 1.6]}
      shadows
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={1.15} />
        <directionalLight position={[3, 5, 5]} intensity={2.2} castShadow />
        <pointLight position={[-3, 1, 3]} intensity={1.1} color="#f5cf83" />
        <MalaModel />
        <ContactShadows position={[0, -2.05, 0]} opacity={0.32} scale={8} blur={2.8} far={4} />
        <Environment preset="studio" />
        <OrbitControls
          enablePan={false}
          enableZoom
          minDistance={5.2}
          maxDistance={9}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI / 1.7}
          autoRotate
          autoRotateSpeed={0.65}
          enableDamping
          dampingFactor={0.06}
        />
      </Suspense>
    </Canvas>
    <div className="ak-mala-3d-hint">DRAG TO ROTATE · PINCH TO ZOOM</div>
  </div>
);
