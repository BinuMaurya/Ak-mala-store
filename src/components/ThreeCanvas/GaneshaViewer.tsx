import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useApp } from '../../context/AppContext';
import {
  Rotate3D,
  Sparkles,
  Flame,
  Eye,
  Compass,
  ShoppingBag,
  ShieldCheck
} from 'lucide-react';

type MalaColor = 'rose' | 'marigold' | 'mogra' | 'orchid' | 'lotus';
type ViewAngle = 'darshan' | 'mala' | 'diya' | 'full';

interface GaneshaViewerProps {
  malaColor?: MalaColor;
  autoRotateSpeed?: number;
  onColorChange?: (color: MalaColor) => void;
}

const malaOptions: Array<{
  id: MalaColor;
  name: string;
  description: string;
  primary: string;
  secondary: string;
}> = [
  {
    id: 'rose',
    name: 'Red Rose & Mogra',
    description: 'लाल गुलाब और सफेद मोगरे का रंग संयोजन',
    primary: '#dc2626',
    secondary: '#fff7ed'
  },
  {
    id: 'marigold',
    name: 'Marigold & Durva',
    description: 'केसरिया गेंदे और पीले रंग का संयोजन',
    primary: '#f97316',
    secondary: '#eab308'
  },
  {
    id: 'mogra',
    name: 'White Mogra',
    description: 'सफेद मोगरे और हल्के पीले रंग का संयोजन',
    primary: '#ffffff',
    secondary: '#fef08a'
  },
  {
    id: 'orchid',
    name: 'Purple Orchid',
    description: 'बैंगनी ऑर्किड और गुलाबी रंग का संयोजन',
    primary: '#a855f7',
    secondary: '#f43f5e'
  },
  {
    id: 'lotus',
    name: 'Pink Lotus',
    description: 'गुलाबी कमल और सफेद रंग का संयोजन',
    primary: '#f43f5e',
    secondary: '#ffffff'
  }
];

const paletteByColor: Record<MalaColor, { primary: string; secondary: string }> = {
  rose: { primary: '#dc2626', secondary: '#fff7ed' },
  marigold: { primary: '#f97316', secondary: '#eab308' },
  mogra: { primary: '#ffffff', secondary: '#fef08a' },
  orchid: { primary: '#a855f7', secondary: '#f43f5e' },
  lotus: { primary: '#f43f5e', secondary: '#ffffff' }
};

function StaticMurtiFallback({ imageUrl }: { imageUrl: string }) {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-3xl border border-[#D4AF37]/40 bg-[#090d16]">
      <img
        src={imageUrl}
        alt="Ganpati murti with mala preview"
        className="h-full w-full object-cover object-center opacity-95"
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(212,175,55,0.18)_0%,rgba(0,0,0,0)_70%)]" />
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-[#D4AF37]/40 bg-black/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E5C158] backdrop-blur-sm">
        Divine Darshan
      </div>
    </div>
  );
}

class CanvasErrorBoundary extends React.Component<{
  children: React.ReactNode;
}, {
  hasError: boolean;
}> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    // The static murti image remains visible if WebGL is unavailable.
    return this.state.hasError ? null : this.props.children;
  }
}

function MalaGarland({
  color,
  rotationSpeed
}: {
  color: MalaColor;
  rotationSpeed: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const palette = paletteByColor[color];

  const beads = useMemo(() => {
    const count = 37;
    return Array.from({ length: count }, (_, index) => {
      const angle = -1.25 + (index / (count - 1)) * 2.5;
      return {
        position: [
          Math.sin(angle) * 1.02,
          -0.08 - Math.cos(angle) * 0.72,
          0.12 + Math.sin(angle * 3) * 0.035
        ] as [number, number, number],
        color: index % 6 === 0
          ? '#d4af37'
          : index % 2 === 0
            ? palette.primary
            : palette.secondary,
        scale: index % 6 === 0 ? 0.72 : 1
      };
    });
  }, [palette.primary, palette.secondary]);

  useFrame((state) => {
    if (!groupRef.current || rotationSpeed <= 0) return;
    groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.45) * rotationSpeed;
    groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.3) * 0.012;
  });

  return (
    <group ref={groupRef} position={[0, -0.08, 0.52]}>
      {beads.map((bead, index) => (
        <mesh key={index} position={bead.position} scale={bead.scale}>
          <sphereGeometry args={[0.082, 14, 14]} />
          <meshStandardMaterial color={bead.color} roughness={0.38} metalness={0.08} />
        </mesh>
      ))}
    </group>
  );
}

function FloatingPetals({ count = 24, show = true }: { count?: number; show?: boolean }) {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const values = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      values[index * 3] = (Math.random() - 0.5) * 3.6;
      values[index * 3 + 1] = Math.random() * 3 - 1.1;
      values[index * 3 + 2] = Math.random() * 0.6 - 0.15;
    }
    return values;
  }, [count]);

  useFrame((_, delta) => {
    if (!show || !pointsRef.current) return;
    const attribute = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const values = attribute.array as Float32Array;

    for (let index = 0; index < count; index += 1) {
      values[index * 3 + 1] -= delta * 0.28;
      values[index * 3] += Math.sin(index + delta * 2) * 0.002;
      if (values[index * 3 + 1] < -1.8) values[index * 3 + 1] = 1.9;
    }
    attribute.needsUpdate = true;
  });

  if (!show) return null;

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        color="#f9a8d4"
        transparent
        opacity={0.72}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function AngleCamera({ angle }: { angle: ViewAngle }) {
  const { camera, invalidate } = useThree();

  useEffect(() => {
    const positions: Record<ViewAngle, [number, number, number]> = {
      darshan: [0, 0.12, 4.6],
      mala: [0, -0.28, 3.6],
      diya: [0, -0.55, 4.1],
      full: [0, 0.25, 5.2]
    };
    camera.position.set(...positions[angle]);
    camera.lookAt(0, -0.28, 0);
    invalidate();
  }, [angle, camera, invalidate]);

  return null;
}

export const GaneshaViewer: React.FC<GaneshaViewerProps> = ({
  malaColor: externalColor = 'rose',
  autoRotateSpeed = 0.12,
  onColorChange
}) => {
  const { siteAssets, addToCart, allProducts, showNotification } = useApp();
  const [activeColor, setActiveColor] = useState<MalaColor>(externalColor);
  const [activeAngle, setActiveAngle] = useState<ViewAngle>('darshan');
  const [showPetals, setShowPetals] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setActiveColor(externalColor);
  }, [externalColor]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotionPreference = () => setReducedMotion(mediaQuery.matches);
    updateMotionPreference();
    mediaQuery.addEventListener('change', updateMotionPreference);
    return () => mediaQuery.removeEventListener('change', updateMotionPreference);
  }, []);

  const currentOption = malaOptions.find((option) => option.id === activeColor) || malaOptions[0];

  const matchedProduct = useMemo(() => {
    const candidates = allProducts.filter((product) => {
      if (activeColor === 'lotus') {
        const searchableText = [
          product.name,
          product.hindiName,
          product.description,
          ...product.flowers
        ].join(' ').toLowerCase();
        return product.category === 'festive' && searchableText.includes('lotus');
      }
      return product.category === activeColor;
    });

    return candidates.find((product) => product.inStock) || candidates[0] || null;
  }, [allProducts, activeColor]);

  const selectedSize = matchedProduct?.availableSizes.find((size) => size.size === '22"')
    || matchedProduct?.availableSizes[0]
    || null;
  const displayedPrice = matchedProduct && selectedSize
    ? matchedProduct.price + selectedSize.extraPrice
    : null;
  const canAddToCart = Boolean(matchedProduct?.inStock && selectedSize);

  const handleSelectColor = (colorId: MalaColor) => {
    setActiveColor(colorId);
    onColorChange?.(colorId);
  };

  const handleAddCustomizedMala = () => {
    if (!matchedProduct || !selectedSize) {
      showNotification('इस रंग की माला अभी कैटलॉग में उपलब्ध नहीं है। कृपया उपलब्ध प्रोडक्ट चुनें।');
      return;
    }
    if (!matchedProduct.inStock) {
      showNotification('यह माला अभी स्टॉक में नहीं है।');
      return;
    }
    addToCart(matchedProduct, selectedSize.size);
    showNotification(`${matchedProduct.name} कार्ट में जोड़ दी गई।`);
  };

  const murtiTextureUrl = siteAssets.heroGaneshaImage || '/ganpati_murti.png';

  return (
    <div className="flex w-full flex-col">
      <div className="relative h-[360px] w-full select-none overflow-hidden rounded-3xl border-2 border-[#D4AF37]/40 bg-[#090d16] shadow-2xl sm:h-[420px] lg:h-[530px]">
        <StaticMurtiFallback imageUrl={murtiTextureUrl} />

        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <CanvasErrorBoundary>
            <Canvas
              className="!h-full !w-full"
              dpr={[1, 1.5]}
              frameloop={reducedMotion ? 'demand' : 'always'}
              camera={{ position: [0, 0.12, 4.6], fov: 42 }}
              gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
            >
              <ambientLight intensity={1.25} />
              <directionalLight position={[3, 4, 5]} intensity={1.7} />
              <MalaGarland
                color={activeColor}
                rotationSpeed={reducedMotion ? 0 : autoRotateSpeed}
              />
              {!reducedMotion && <FloatingPetals show={showPetals} />}
              <AngleCamera angle={activeAngle} />
            </Canvas>
          </CanvasErrorBoundary>
        </div>

        <div className="absolute left-4 top-4 z-10 flex max-w-[calc(100%-5.5rem)] items-center gap-2 rounded-full border border-[#D4AF37]/45 bg-black/65 px-3 py-1.5 text-xs text-amber-200 backdrop-blur-md">
          <Rotate3D className="h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
          <span className="truncate font-semibold tracking-wide">3D Mala Preview · Ganpati Darshan</span>
        </div>

        <div className="absolute right-4 top-4 z-10">
          <button
            type="button"
            onClick={() => setShowPetals((value) => !value)}
            title="Toggle floating petals"
            aria-label="Toggle floating petals"
            aria-pressed={showPetals}
            disabled={reducedMotion}
            className={`rounded-xl border p-2 backdrop-blur-md transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
              showPetals
                ? 'border-rose-400/60 bg-rose-500/20 text-rose-300'
                : 'border-gray-700 bg-black/50 text-gray-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>
        </div>

        <div className="absolute bottom-3 left-1/2 z-10 grid w-[calc(100%-2rem)] max-w-[18rem] -translate-x-1/2 grid-cols-2 gap-1 rounded-2xl border border-[#D4AF37]/35 bg-black/75 p-1 shadow-xl backdrop-blur-lg sm:bottom-4 sm:flex sm:w-auto sm:max-w-none sm:gap-1.5">
          {([
            { id: 'darshan', label: 'Darshan', icon: Eye },
            { id: 'mala', label: 'Mala Detail', icon: Sparkles },
            { id: 'diya', label: 'Aarti View', icon: Flame },
            { id: 'full', label: 'Full View', icon: Compass }
          ] as const).map((view) => {
            const Icon = view.icon;
            const isActive = activeAngle === view.id;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => setActiveAngle(view.id)}
                aria-pressed={isActive}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] font-bold text-black shadow-md'
                    : 'text-gray-300 hover:bg-white/5 hover:text-amber-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{view.label}</span>
              </button>
            );
          })}
        </div>

        <div className="absolute bottom-4 right-4 z-10 hidden items-center gap-1.5 rounded-full border border-amber-500/40 bg-black/65 px-3 py-1.5 text-[10px] text-amber-200 backdrop-blur-md sm:flex">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Live 3D preview</span>
        </div>
      </div>

      <div className="mt-3 space-y-2.5 rounded-2xl border-2 border-[#D4AF37]/50 bg-gradient-to-r from-[#171003] via-[#241704] to-[#120c02] p-3 shadow-xl">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-widest text-[#E5C158]">
              Choose a mala colour
            </span>
            <h4 className="text-xs font-bold text-white">{currentOption.name}</h4>
            <p className="mt-0.5 text-[10px] text-amber-100/70">{currentOption.description}</p>
            {matchedProduct && selectedSize && displayedPrice !== null ? (
              <p className="mt-1 text-[11px] text-amber-200">
                {matchedProduct.name} · {selectedSize.size} · ₹{displayedPrice.toLocaleString('en-IN')}
                {!matchedProduct.inStock ? ' · Out of stock' : ''}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-gray-400">Preview only · matching product is not listed yet</p>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddCustomizedMala}
            disabled={!canAddToCart}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] px-4 py-2 text-xs font-bold uppercase tracking-wider text-black shadow-md transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>
              {canAddToCart && displayedPrice !== null
                ? `Add to cart · ₹${displayedPrice.toLocaleString('en-IN')}`
                : 'Product unavailable'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {malaOptions.map((option) => {
            const isSelected = activeColor === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSelectColor(option.id)}
                aria-pressed={isSelected}
                aria-label={`Choose ${option.name} colour`}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2 text-left transition-all ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/25 shadow-md ring-1 ring-amber-400/60'
                    : 'border-white/10 bg-white/[0.03] text-gray-400 hover:border-amber-400/40'
                }`}
              >
                <span className="relative block h-4 w-4 shrink-0 rounded-full border border-white/40" style={{ backgroundColor: option.primary }}>
                  <span
                    className="absolute -bottom-1 -right-1 block h-2.5 w-2.5 rounded-full border border-white/40"
                    style={{ backgroundColor: option.secondary }}
                  />
                </span>
                <span className={`min-w-0 truncate text-[11px] font-bold ${isSelected ? 'text-amber-200' : 'text-gray-300'}`}>
                  {option.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
