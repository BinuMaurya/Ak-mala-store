import React, { Suspense, useState, useRef, useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  OrbitControls,
  PerformanceMonitor,
  useTexture
} from '@react-three/drei';
import { useApp } from '../../context/AppContext';
import {
  Rotate3D,
  Sparkles,
  Flame,
  Eye,
  Compass,
  ShoppingBag,
  Check
} from 'lucide-react';

interface GaneshaViewerProps {
  malaColor?: 'rose' | 'marigold' | 'mogra' | 'orchid' | 'lotus';
  autoRotateSpeed?: number;
  onColorChange?: (color: 'rose' | 'marigold' | 'mogra' | 'orchid' | 'lotus') => void;
}

function StaticMurtiFallback({ imageUrl }: { imageUrl: string }) {
  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-3xl border border-[#D4AF37]/40 bg-[#090d16]">
      <img
        src={imageUrl}
        alt="Ganpati murti"
        className="h-full w-full object-cover object-center opacity-95"
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(212,175,55,0.18)_0%,rgba(0,0,0,0)_70%)]" />
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-[#D4AF37]/40 bg-black/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E5C158] backdrop-blur-sm">
        Divine Darshan
      </div>
    </div>
  );
}

class GaneshaCanvasErrorBoundary extends React.Component<{
  children: React.ReactNode;
  fallback: React.ReactNode;
}, {
  hasError: boolean;
}> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

// -------------------------------------------------------------
// 1. DREI LOADING SCREEN (useProgress + Html)
// -------------------------------------------------------------
function TextureLoadingScreen() {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
      <div className="flex flex-col items-center justify-center p-6 rounded-3xl bg-black/85 backdrop-blur-xl border border-amber-500/50 text-center shadow-[0_0_50px_rgba(212,175,55,0.35)] min-w-[280px] max-w-xs animate-in fade-in zoom-in-95 duration-200 select-none">
        <div className="relative mb-3 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border-2 border-amber-500/25 border-t-amber-400 animate-spin" />
          <span className="absolute text-2xl text-amber-300 font-serif drop-shadow-[0_0_10px_rgba(245,158,11,0.8)]">
            🕉️
          </span>
        </div>

        <h4 className="font-cinzel text-xs font-bold text-[#E5C158] uppercase tracking-wider mb-1">
          Downloading 3D Murti Textures...
        </h4>

        <div className="w-full bg-white/10 rounded-full h-2 mb-2 overflow-hidden border border-amber-500/30">
          <div
            className="bg-gradient-to-r from-amber-500 via-[#E5C158] to-yellow-300 h-full rounded-full transition-all duration-200 shadow-[0_0_10px_rgba(229,193,88,0.6)]"
            style={{ width: '75%' }}
          />
        </div>

        <div className="flex items-center justify-between w-full text-[10px] text-amber-300/80 font-mono">
          <span>75% Downloaded</span>
          <span>3/4 Textures</span>
        </div>

        <p className="text-[10px] text-gray-400 italic mt-2.5">
          वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ • 60 FPS Engine
        </p>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 2. 3D GANESHA SHRINE & DYNAMIC MALA MESH
// -------------------------------------------------------------
interface ShrineProps {
  textureUrl: string;
  primaryColor: string;
  secondaryColor: string;
}

/**
 * Generates a smooth 3D relief PlaneGeometry from the uploaded Ganpati photo.
 * Uses a central bell-curve depth field combined with safe local luminance sampling
 * so the murti protrudes gently in 3D space without distorting facial features.
 */
function buildReliefGeometry(image: HTMLImageElement | undefined): THREE.PlaneGeometry {
  const segs = 64;
  const geom = new THREE.PlaneGeometry(3.15, 3.15, segs, segs);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  let pixelData: Uint8ClampedArray | null = null;
  if (image && typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = segs + 1;
      canvas.height = segs + 1;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        pixelData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      }
    } catch {
      // Fallback to smooth geometric relief if an external image forbids pixel reads
      pixelData = null;
    }
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Gaussian dome centered on the murti body/face
    const nx = x / 1.15;
    const ny = (y - 0.05) / 1.3;
    const dome = Math.exp(-(nx * nx + ny * ny) * 1.15) * 0.28;

    let lumRelief = 0;
    if (pixelData) {
      const idx = i * 4;
      const r = pixelData[idx] ?? 0;
      const g = pixelData[idx + 1] ?? 0;
      const b = pixelData[idx + 2] ?? 0;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      lumRelief = lum * 0.065;
    }

    pos.setZ(i, dome + lumRelief);
  }

  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function BrassDiya({ position }: { position: [number, number, number] }) {
  const flameRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const flicker = 1 + Math.sin(t * 9 + position[0]) * 0.09 + Math.cos(t * 15) * 0.05;
    if (flameRef.current) {
      flameRef.current.scale.set(1, flicker, 1);
    }
    if (lightRef.current) {
      lightRef.current.intensity = 1.15 + Math.sin(t * 8 + position[0]) * 0.18;
    }
  });

  return (
    <group position={position}>
      {/* Brass base & stem */}
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[0.14, 0.2, 0.06, 20]} />
        <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.04, 0.07, 0.28, 16]} />
        <meshStandardMaterial color="#b8860b" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Oil bowl */}
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.17, 0.08, 0.08, 20]} />
        <meshStandardMaterial color="#e5c158" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Animated warm flame */}
      <mesh ref={flameRef} position={[0, 0.23, 0]}>
        <coneGeometry args={[0.045, 0.14, 12]} />
        <meshBasicMaterial color="#ffd166" />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.28, 0.08]} color="#ffaa2b" intensity={1.2} distance={3.5} />
    </group>
  );
}

function Dynamic3DMala({
  primaryColor,
  secondaryColor
}: {
  primaryColor: string;
  secondaryColor: string;
}) {
  const malaGroupRef = useRef<THREE.Group>(null);

  const beads = useMemo(() => {
    const count = 25;
    const items: { pos: [number, number, number]; scale: number; kind: 'primary' | 'secondary' | 'gold' }[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const angle = (t - 0.5) * Math.PI * 0.85;
      const x = Math.sin(angle) * 1.15;
      const y = -Math.cos(angle) * 0.34 - 1.16;
      const z = 0.42 + Math.cos(angle) * 0.12;
      const kind = i % 5 === 0 ? 'gold' : i % 2 === 0 ? 'primary' : 'secondary';
      const scale = kind === 'gold' ? 0.048 : 0.068;
      items.push({ pos: [x, y, z], scale, kind });
    }
    return items;
  }, []);

  useFrame(({ clock }) => {
    if (malaGroupRef.current) {
      malaGroupRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 1.2) * 0.018;
    }
  });

  return (
    <group ref={malaGroupRef}>
      {beads.map((bead, idx) => (
        <mesh key={idx} position={bead.pos}>
          <sphereGeometry args={[bead.scale, 14, 14]} />
          <meshStandardMaterial
            color={
              bead.kind === 'gold'
                ? '#e5c158'
                : bead.kind === 'primary'
                ? primaryColor
                : secondaryColor
            }
            metalness={bead.kind === 'gold' ? 0.85 : 0.1}
            roughness={bead.kind === 'gold' ? 0.2 : 0.55}
          />
        </mesh>
      ))}
    </group>
  );
}

function GaneshaShrine({ textureUrl, primaryColor, secondaryColor }: ShrineProps) {
  const texture = useTexture(textureUrl);
  const shrineRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.needsUpdate = true;
    }
  }, [texture]);

  const reliefGeometry = useMemo(() => {
    const img = texture?.image as HTMLImageElement | undefined;
    return buildReliefGeometry(img);
  }, [texture]);

  useEffect(() => {
    return () => {
      reliefGeometry.dispose();
    };
  }, [reliefGeometry]);

  const haloOrbs = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const a = (idx / 12) * Math.PI * 2;
      return [Math.cos(a) * 1.62, Math.sin(a) * 1.62, -0.14] as [number, number, number];
    });
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (shrineRef.current) {
      shrineRef.current.position.y = Math.sin(t * 0.9) * 0.035;
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.12;
    }
  });

  return (
    <group ref={shrineRef} position={[0, 0.05, 0]}>
      {/* Main 3D Relief Ganpati Photo */}
      <mesh geometry={reliefGeometry} position={[0, 0.12, 0.02]}>
        <meshStandardMaterial
          map={texture}
          roughness={0.42}
          metalness={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Finished Golden Mandir Backing & Frame */}
      <mesh position={[0, 0.12, -0.06]}>
        <boxGeometry args={[3.36, 3.36, 0.1]} />
        <meshStandardMaterial color="#1f1206" metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.12, -0.01]}>
        <boxGeometry args={[3.44, 3.44, 0.05]} />
        <meshStandardMaterial color="#c9a227" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* Ornate Golden Left & Right Mandir Pillars */}
      <mesh position={[-1.72, 0.12, 0.08]}>
        <cylinderGeometry args={[0.08, 0.1, 3.52, 20]} />
        <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[1.72, 0.12, 0.08]}>
        <cylinderGeometry args={[0.08, 0.1, 3.52, 20]} />
        <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Marble & Gold Altar Pedestal */}
      <mesh position={[0, -1.66, 0.18]}>
        <boxGeometry args={[3.8, 0.22, 0.9]} />
        <meshStandardMaterial color="#f5ebd6" roughness={0.35} metalness={0.08} />
      </mesh>
      <mesh position={[0, -1.54, 0.18]}>
        <boxGeometry args={[3.86, 0.06, 0.94]} />
        <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Rotating Sacred Prabhamandal Halo Behind Shrine */}
      <group ref={haloRef} position={[0, 0.28, -0.14]}>
        <mesh>
          <torusGeometry args={[1.62, 0.035, 16, 64]} />
          <meshStandardMaterial
            color="#e5c158"
            emissive="#d4af37"
            emissiveIntensity={0.45}
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>
        {haloOrbs.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial
              color="#fff3b0"
              emissive="#f59e0b"
              emissiveIntensity={0.7}
            />
          </mesh>
        ))}
      </group>

      {/* Animated celestial orbit rings: layered depth behind the darshan frame */}
      <group position={[0, 0.22, -0.32]}>
        <mesh rotation={[Math.PI / 2.8, 0.12, 0]}>
          <torusGeometry args={[1.92, 0.012, 8, 96]} />
          <meshBasicMaterial color="#d8b45a" transparent opacity={0.58} />
        </mesh>
        <mesh rotation={[Math.PI / 2.8, -0.12, Math.PI / 2]}>
          <torusGeometry args={[2.08, 0.008, 8, 96]} />
          <meshBasicMaterial color="#fff0bd" transparent opacity={0.34} />
        </mesh>
      </group>

      {/* 3D Interactive Floral Mala & Brass Aarti Diyas */}
      <Dynamic3DMala primaryColor={primaryColor} secondaryColor={secondaryColor} />
      <BrassDiya position={[-1.48, -1.32, 0.42]} />
      <BrassDiya position={[1.48, -1.32, 0.42]} />
    </group>
  );
}

// -------------------------------------------------------------
// 3. FLOATING SACRED PETALS
// -------------------------------------------------------------
function FloatingPetals({
  count = 55,
  show = true,
  color = '#fb7185'
}: {
  count?: number;
  show?: boolean;
  color?: string;
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const [positions, rotations] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const rot = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 4.5;
      pos[i * 3 + 1] = Math.random() * 3.5 - 1.2;
      pos[i * 3 + 2] = Math.random() * 2.5 - 0.2;
      rot[i] = Math.random() * Math.PI * 2;
    }
    return [pos, rot];
  }, [count]);

  useFrame(({ clock }, delta) => {
    if (!show || !pointsRef.current) return;
    const posAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const array = posAttr.array as Float32Array;
    const t = clock.getElapsedTime();

    for (let i = 0; i < count; i++) {
      array[i * 3 + 1] -= delta * 0.35; // fall
      array[i * 3] += Math.sin(t * 1.4 + rotations[i]) * 0.0025; // flutter

      if (array[i * 3 + 1] < -1.8) {
        array[i * 3 + 1] = 2.2;
      }
    }
    posAttr.needsUpdate = true;
  });

  if (!show) return null;

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.07}
        color={color}
        transparent
        opacity={0.85}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

// -------------------------------------------------------------
// 4. CAMERA CONTROLLER PRESETS
// -------------------------------------------------------------
interface CameraControllerProps {
  activeAngle: 'darshan' | 'mala' | 'diya' | 'full';
}

const ANGLE_TARGETS: Record<CameraControllerProps['activeAngle'], [number, number, number]> = {
  darshan: [0, 0.12, 4.9],
  mala: [0, -0.45, 3.65],
  diya: [0.55, -0.8, 3.95],
  full: [0, 0.22, 5.7]
};

function CameraController({ activeAngle }: CameraControllerProps) {
  const { camera } = useThree();
  const targetVec = useMemo(() => new THREE.Vector3(...ANGLE_TARGETS[activeAngle]), [activeAngle]);
  const isTransitioning = useRef(false);

  useEffect(() => {
    isTransitioning.current = true;
  }, [activeAngle]);

  useFrame((_, delta) => {
    if (!isTransitioning.current) return;
    camera.position.lerp(targetVec, Math.min(1, delta * 4.5));
    if (camera.position.distanceTo(targetVec) < 0.03) {
      isTransitioning.current = false;
    }
  });

  return null;
}

// -------------------------------------------------------------
// 5. MAIN GANESHA VIEWER WITH PERFORMANCE MONITOR & DREI
// -------------------------------------------------------------
export const GaneshaViewer: React.FC<GaneshaViewerProps> = ({
  malaColor: externalColor = 'rose',
  onColorChange
}) => {
  const { siteAssets, addToCart, allProducts, showNotification } = useApp();

  const [activeColor, setActiveColor] = useState<'rose' | 'marigold' | 'mogra' | 'orchid' | 'lotus'>(
    externalColor
  );
  const [activeAngle, setActiveAngle] = useState<'darshan' | 'mala' | 'diya' | 'full'>('darshan');
  const [showPetals, setShowPetals] = useState(true);
  const [addedAnimation, setAddedAnimation] = useState(false);

  // PerformanceMonitor states
  const [dpr, setDpr] = useState(1.5);
  const [liveFps, setLiveFps] = useState<number>(60);
  const [fpsTier, setFpsTier] = useState<string>('60fps Locked');

  // Sync externalColor if changed
  useEffect(() => {
    setActiveColor(externalColor);
  }, [externalColor]);

  // Customer Flower Customization Options
  const customizationOptions = [
    {
      id: 'rose',
      name: 'Dutch Red Rose & Mogra',
      price: 499,
      color: '#dc2626',
      secondary: '#fef9c3',
      desc: 'Imperial Red & White Buds'
    },
    {
      id: 'marigold',
      name: 'Kesariya Genda & Durva',
      price: 449,
      color: '#f97316',
      secondary: '#eab308',
      desc: 'Auspicious Saffron & Yellow'
    },
    {
      id: 'mogra',
      name: 'Pure Madurai Mogra',
      price: 549,
      color: '#ffffff',
      secondary: '#fef08a',
      desc: 'Aromatic Snow-White Jasmine'
    },
    {
      id: 'orchid',
      name: 'Thai Purple Orchid',
      price: 599,
      color: '#a855f7',
      secondary: '#f43f5e',
      desc: 'Exotic Royal Orchid & Roses'
    },
    {
      id: 'lotus',
      name: 'Sacred Pink Lotus',
      price: 519,
      color: '#f43f5e',
      secondary: '#ffffff',
      desc: 'Divine Lotus Buds For Bappa'
    }
  ];

  const currentOption =
    customizationOptions.find((o) => o.id === activeColor) || customizationOptions[0];

  const handleSelectColor = (colorId: 'rose' | 'marigold' | 'mogra' | 'orchid' | 'lotus') => {
    setActiveColor(colorId);
    if (onColorChange) onColorChange(colorId);
    showNotification(`${customizationOptions.find((o) => o.id === colorId)?.name} selected!`);
  };

  const handleAddCustomizedMala = () => {
    const matchedProduct =
      allProducts.find(
        (p) =>
          p.category ===
          (activeColor === 'rose'
            ? 'rose'
            : activeColor === 'marigold'
            ? 'marigold'
            : activeColor === 'mogra'
            ? 'mogra'
            : 'festive')
      ) || allProducts[0];
    addToCart(matchedProduct, '22"');
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 2000);
  };

  // Use the custom Ganpati Bappa photo by default while preserving admin overrides
  const murtiTextureUrl =
    !siteAssets.heroGaneshaImage || siteAssets.heroGaneshaImage === '/ganpati_murti.png'
      ? '/ganpati_bappa_3d.jpg'
      : siteAssets.heroGaneshaImage;

  return (
    <div className="flex flex-col w-full">
      {/* 3D WebGL Canvas Container */}
      <div className="ak-ganesha-stage relative w-full h-[360px] sm:h-[420px] lg:h-[530px] flex items-center justify-center select-none overflow-hidden rounded-3xl border-2 border-[#D4AF37]/40 shadow-2xl">
        {/* Divine Background Radial Glow */}
        <div className="ak-stage-aura absolute inset-0 pointer-events-none" />

        <GaneshaCanvasErrorBoundary fallback={<StaticMurtiFallback imageUrl={murtiTextureUrl} />}>
          <Suspense fallback={<TextureLoadingScreen />}>
            <Canvas
              dpr={dpr}
              camera={{ position: [0, 0.12, 4.9], fov: 42 }}
              gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
              className="w-full h-full cursor-grab active:cursor-grabbing"
            >
              <PerformanceMonitor
                onIncline={() => {
                  setDpr(1.75);
                  setFpsTier('60fps Locked');
                }}
                onDecline={() => {
                  setDpr(1);
                  setFpsTier('Eco Smooth');
                }}
                onChange={({ fps }) => {
                  if (Number.isFinite(fps) && fps > 0) {
                    setLiveFps(Math.min(60, Math.round(fps)));
                  }
                }}
              />

              {/* Sacred Temple Lighting */}
              <ambientLight intensity={1.15} color="#fff7e6" />
              <hemisphereLight args={['#ffe8a3', '#1e1005', 0.85]} />
              <directionalLight position={[3, 4, 5]} intensity={1.1} color="#fff2cc" />
              <directionalLight position={[-3, 2, 3]} intensity={0.45} color="#f59e0b" />

              <CameraController activeAngle={activeAngle} />
              <OrbitControls
                enablePan={false}
                enableZoom={false}
                minPolarAngle={Math.PI / 3}
                maxPolarAngle={Math.PI / 1.72}
                minAzimuthAngle={-Math.PI / 4.2}
                maxAzimuthAngle={Math.PI / 4.2}
                autoRotate={false}
                dampingFactor={0.07}
              />

              <GaneshaShrine
                textureUrl={murtiTextureUrl}
                primaryColor={currentOption.color}
                secondaryColor={currentOption.secondary}
              />
              <FloatingPetals show={showPetals} color={currentOption.color} />
            </Canvas>
          </Suspense>
        </GaneshaCanvasErrorBoundary>

        {/* Top Left 360° Drag Indicator Pill */}
        <div className="absolute top-4 left-4 z-10 flex max-w-[calc(100%-4.5rem)] items-center gap-2 px-3 py-1.5 rounded-full bg-black/65 border border-[#D4AF37]/45 backdrop-blur-md text-xs text-amber-200 pointer-events-none">
          <Rotate3D className="w-3.5 h-3.5 text-[#E5C158]" />
          <span className="truncate font-semibold tracking-wide">Drag to Rotate 3D • Ganpati Bappa</span>
        </div>

        {/* Top Right Petal Control */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5">
          <button
            onClick={() => setShowPetals(!showPetals)}
            title="Toggle Floating Petals"
            className={`p-2 rounded-xl backdrop-blur-md border transition-all ${
              showPetals
                ? 'bg-rose-500/20 border-rose-400/60 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.3)]'
                : 'bg-black/50 border-gray-700 text-gray-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </button>

        </div>

        {/* Bottom Preset Angle Buttons */}
        <div className="absolute bottom-3 left-1/2 z-10 grid w-[calc(100%-5rem)] max-w-[17rem] -translate-x-1/2 grid-cols-2 items-center gap-1 p-1 rounded-2xl bg-black/75 border border-[#D4AF37]/35 backdrop-blur-lg shadow-xl sm:bottom-4 sm:flex sm:w-auto sm:max-w-none sm:gap-1.5">
          <button
            onClick={() => setActiveAngle('darshan')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
              activeAngle === 'darshan'
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black font-bold shadow-md'
                : 'text-gray-300 hover:text-amber-200 hover:bg-white/5'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Darshan</span>
          </button>

          <button
            onClick={() => setActiveAngle('mala')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
              activeAngle === 'mala'
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black font-bold shadow-md'
                : 'text-gray-300 hover:text-amber-200 hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Murti Detail</span>
          </button>

          <button
            onClick={() => setActiveAngle('diya')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
              activeAngle === 'diya'
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black font-bold shadow-md'
                : 'text-gray-300 hover:text-amber-200 hover:bg-white/5'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Aarti Diya</span>
          </button>

          <button
            onClick={() => setActiveAngle('full')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
              activeAngle === 'full'
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black font-bold shadow-md'
                : 'text-gray-300 hover:text-amber-200 hover:bg-white/5'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Full Murti</span>
          </button>
        </div>

        {/* PerformanceMonitor Live Frame Rate Badge */}
        <div className="absolute bottom-4 right-4 z-10 hidden sm:flex items-center gap-2 text-[10px] text-amber-300 bg-black/65 px-3 py-1.5 rounded-full border border-amber-500/40 backdrop-blur-md shadow-lg">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="font-mono font-bold">{liveFps || 60} FPS</span>
          <span className="text-gray-500">|</span>
          <span className="text-emerald-400 font-semibold">{fpsTier}</span>
        </div>
      </div>

      {/* Mala product choices */}
      <div className="mt-3 p-3 rounded-2xl bg-gradient-to-r from-[#171003] via-[#241704] to-[#120c02] border-2 border-[#D4AF37]/50 shadow-xl space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E5C158] block">
              Choose a Mala:
            </span>
            <h4 className="text-xs font-bold text-white">
              {currentOption.name} (₹{currentOption.price})
            </h4>
          </div>

          {/* Direct Add to Cart Button */}
          <button
            onClick={handleAddCustomizedMala}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer ${
              addedAnimation
                ? 'bg-emerald-600 text-white'
                : 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black hover:opacity-95'
            }`}
          >
            {addedAnimation ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>ADDED TO BASKET!</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Add This Mala (₹{currentOption.price})</span>
              </>
            )}
          </button>
        </div>

        {/* 5 Floral Swatches */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {customizationOptions.map((opt) => {
            const isSelected = activeColor === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => handleSelectColor(opt.id as any)}
                className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                  isSelected
                    ? 'bg-amber-500/25 border-amber-400 ring-1 ring-amber-400/60 shadow-md'
                    : 'bg-white/[0.03] border-white/10 hover:border-amber-400/40 text-gray-400'
                }`}
              >
                <div className="relative shrink-0">
                  <span
                    className="w-4 h-4 rounded-full block border border-white/40"
                    style={{ backgroundColor: opt.color }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full block border border-white/40 absolute -bottom-0.5 -right-0.5"
                    style={{ backgroundColor: opt.secondary }}
                  />
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-[11px] font-bold truncate ${
                      isSelected ? 'text-amber-200' : 'text-gray-300'
                    }`}
                  >
                    {opt.name.split(' ')[0]}
                  </div>
                  <div className="text-[9px] text-[#F3E5AB] font-mono">₹{opt.price}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
