import React, { useMemo, useRef, useState } from 'react';
import './CinematicMalaShowcase.css';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowLeft, ArrowRight, Heart, Maximize2, ShoppingBag, Sparkles, Volume2 } from 'lucide-react';
import { speakProductHindi } from './VoiceShoppingGuide';
import { useApp } from '../context/AppContext';
import { Product } from '../types';

const money = (value: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0
}).format(value);

export const CinematicMalaShowcase: React.FC = () => {
  const {
    allProducts, addToCart, toggleWishlist, isInWishlist,
    setSelectedProductForDetail, setIsCartOpen
  } = useApp();
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, Product['availableSizes'][number]['size']>>({});
  const [activeImage, setActiveImage] = useState<Record<string, string>>({});
  const sectionRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start end', 'end start'] });
  const imageScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.92, 1.04, 0.96]);
  const imageY = useTransform(scrollYProgress, [0, 1], [28, -28]);

  const products = useMemo(() => allProducts.filter((item) => Boolean(item.image)), [allProducts]);
  if (!products.length) return null;
  const safeIndex = Math.min(activeIndex, products.length - 1);
  const product = products[safeIndex];
  const size = selectedSizes[product.id] || product.availableSizes[0]?.size || '4"';
  const sizeInfo = product.availableSizes.find((item) => item.size === size);
  const price = product.price + (sizeInfo?.extraPrice || 0);
  const image = activeImage[product.id] || product.image;
  const gallery = Array.from(new Set([product.image, ...(product.galleryImages || [])])).filter(Boolean);
  const available = product.inStock && (product.stockQuantity === undefined || product.stockQuantity > 0);
  const go = (direction: number) => {
    setActiveIndex((current) => (current + direction + products.length) % products.length);
  };

  return (
    <section ref={sectionRef} id="cinematic-mala-showcase" className="ak-cinematic-showcase relative overflow-hidden py-16 sm:py-24">
      <div className="pointer-events-none absolute inset-0 ak-cinematic-grain" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7 }}
          className="ak-cinematic-heading mb-9 text-center sm:mb-14"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#c8a45b]/40 bg-white/60 px-4 py-2 text-[10px] font-bold tracking-[.24em] text-[#8c6227]">
            <Sparkles className="h-3.5 w-3.5" /> THE SIGNATURE MALA COLLECTION
          </span>
          <h2 className="mt-5 font-cinzel text-3xl font-bold tracking-tight text-[#581329] sm:text-5xl">One Mala. Every Detail.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-[#806756] sm:text-base">
            Explore each handcrafted design in its own dedicated product scene.
          </p>
        </motion.div>

        <div className="ak-cinematic-frame relative grid items-center gap-8 rounded-[28px] p-3 sm:rounded-[36px] sm:p-5 lg:grid-cols-[1.12fr_.88fr] lg:gap-10">
          <div className="relative min-w-0">
            <div className="ak-cinematic-photo relative overflow-hidden rounded-[22px] sm:rounded-[28px]">
              <motion.img
                key={image}
                src={image}
                alt={product.name}
                style={reduceMotion ? undefined : { scale: imageScale, y: imageY }}
                initial={reduceMotion ? false : { opacity: 0, scale: 1.06 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, ease: [0.2, 0.7, 0.2, 1] }}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="ak-cinematic-product-image h-[360px] w-full object-contain p-5 sm:h-[520px] sm:p-9"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2b0b16]/35 via-transparent to-white/10" />
              <div className="absolute left-4 top-4 rounded-full border border-white/50 bg-[#4e1024]/80 px-3 py-1.5 text-[9px] font-bold tracking-[.18em] text-[#fff3d7] backdrop-blur">
                DESIGN {String(safeIndex + 1).padStart(2, '0')} / {String(products.length).padStart(2, '0')}
              </div>
              <button
                type="button"
                onClick={() => setSelectedProductForDetail(product)}
                aria-label={`Zoom and view ${product.name}`}
                className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full border border-white/50 bg-[#4e1024]/85 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur transition hover:bg-[#741b36]"
              >
                <Maximize2 className="h-3.5 w-3.5" /> View details
              </button>
            </div>
            {gallery.length > 1 && (
              <div className="mt-3 flex snap-x snap-mandatory justify-start gap-2 overflow-x-auto px-1 pb-1 sm:mt-4 sm:justify-center">
                {gallery.map((src, index) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setActiveImage((current) => ({ ...current, [product.id]: src }))}
                    aria-label={`Show product image ${index + 1}`}
                    aria-pressed={image === src}
                    className={`h-14 w-14 shrink-0 snap-start overflow-hidden rounded-xl border-2 bg-white transition sm:h-[68px] sm:w-[68px] ${image === src ? 'border-[#a77a32] shadow-md' : 'border-[#e5d6bd] opacity-70 hover:opacity-100'}`}
                  >
                    <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <motion.div
            key={product.id}
            initial={reduceMotion ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="flex min-w-0 flex-col px-2 pb-3 pt-1 sm:px-5 lg:px-2"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold tracking-[.22em] text-[#a07835]">HANDCRAFTED COLLECTION</p>
                <h3 className="ak-cinematic-product-title mt-3 font-cinzel text-2xl font-bold leading-tight text-[#561329] sm:text-3xl">{product.name}</h3>
                <p className="mt-2 font-devanagari text-sm text-[#916c54]">{product.hindiName}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={isInWishlist(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={isInWishlist(product.id)}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition ${isInWishlist(product.id) ? 'border-rose-300 bg-rose-50 text-rose-600' : 'border-[#d9c6a7] bg-white/70 text-[#7c4a4d] hover:border-rose-300 hover:text-rose-600'}`}
              >
                <Heart className={`h-5 w-5 ${isInWishlist(product.id) ? 'fill-current' : ''}`} />
              </button>
            </div>

            <p className="ak-cinematic-description mt-5 text-sm leading-7 text-[#765b4d]">{product.description}</p>
            <div className="ak-cinematic-divider my-6 h-px bg-gradient-to-r from-transparent via-[#c6a15c]/60 to-transparent" />

            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-bold tracking-wide text-[#5c2930]">CHOOSE YOUR SIZE</span>
                <span className="text-xs text-[#97734d]">{size.replace('"', '')} inch</span>
              </div>
              <div className="grid grid-cols-5 gap-2" role="group" aria-label="Choose mala size">
                {product.availableSizes.map((item) => (
                  <button
                    key={item.size}
                    type="button"
                    onClick={() => setSelectedSizes((current) => ({ ...current, [product.id]: item.size }))}
                    aria-pressed={size === item.size}
                    className={`min-h-11 rounded-xl border px-1 py-3 text-xs font-bold transition ${size === item.size ? 'border-[#6c1830] bg-[#6c1830] text-[#fff4d9] shadow-md' : 'border-[#dfceb0] bg-white/70 text-[#6d4d3d] hover:border-[#a87a32]'}`}
                  >
                    {item.size.replace('"', '')}"
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-end justify-between gap-3" aria-live="polite" aria-atomic="true">
              <div>
                <p className="text-[10px] font-bold tracking-[.16em] text-[#9a794f]">PRICE FOR SELECTED SIZE</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-[#5b142a]">{money(price)}</p>
                <p className="mt-1 text-[10px] text-[#97734d]">Selected size: {size.replace('"', '')} inch</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`mb-1 rounded-full px-3 py-1.5 text-[10px] font-bold ${available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {available ? 'Available' : 'Out of stock'}
                </span>
                <button
                  type="button"
                  onClick={() => speakProductHindi(product.name, product.hindiDescription || product.description, price)}
                  className="mb-1 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#d9c6a7] bg-white/75 px-3 py-2 text-[11px] font-bold text-[#6d3a3b] transition hover:bg-white"
                  aria-label={`Listen to details for ${product.name}`}
                >
                  <Volume2 className="h-4 w-4" /> Suniye
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={!available}
              onClick={() => { addToCart(product, size); setIsCartOpen(true); }}
              className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#5a1025] via-[#7b1b37] to-[#9a6c2d] px-5 py-3 text-sm font-bold text-[#fff7e6] shadow-[0_12px_28px_rgba(90,16,37,.22)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_32px_rgba(90,16,37,.28)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShoppingBag className="h-4 w-4" /><span className="ak-cart-label-desktop">Add selected size to cart</span><span className="ak-cart-label-mobile">Add to Cart</span>
            </button>
            <div className="mt-5 flex items-center justify-between gap-3">
              <button type="button" onClick={() => go(-1)} className="inline-flex items-center gap-2 rounded-full border border-[#ddc9a6] px-4 py-2.5 text-xs font-bold text-[#6d3a3b] transition hover:bg-white">
                <ArrowLeft className="h-3.5 w-3.5" /> Previous
              </button>
              <div className="flex gap-1.5" role="group" aria-label="Choose product design">
                {products.map((item, index) => (
                  <button key={item.id} type="button" onClick={() => setActiveIndex(index)} aria-label={`Show ${item.name}`} aria-current={safeIndex === index ? 'true' : undefined} className={`h-1.5 rounded-full transition-all ${safeIndex === index ? 'w-7 bg-[#7b1b37]' : 'w-1.5 bg-[#cbb58e] hover:bg-[#98713a]'}`} />
                ))}
              </div>
              <button type="button" onClick={() => go(1)} className="inline-flex items-center gap-2 rounded-full border border-[#ddc9a6] px-4 py-2.5 text-xs font-bold text-[#6d3a3b] transition hover:bg-white">
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        </div>

        <div className="ak-cinematic-product-rail mt-8 flex gap-3 overflow-x-auto pb-2">
          {products.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-pressed={safeIndex === index}
              className={`group flex min-w-[150px] items-center gap-3 rounded-2xl border p-2 text-left transition sm:min-w-[190px] ${safeIndex === index ? 'border-[#a77a32] bg-white shadow-md' : 'border-[#e7d9c2] bg-white/45 hover:bg-white/80'}`}
            >
              <img src={item.image} alt="" loading="lazy" className="h-14 w-14 rounded-xl bg-[#f2e7d6] object-cover" />
              <span className="min-w-0">
                <span className="block text-[9px] font-bold tracking-[.12em] text-[#a07835]">MALA {String(index + 1).padStart(2, '0')}</span>
                <span className="mt-1 block truncate text-xs font-semibold text-[#5b172d]">{item.name}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
