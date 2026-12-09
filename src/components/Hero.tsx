import React, { Suspense, lazy, useState } from 'react';
import { useApp } from '../context/AppContext';
const GaneshaViewer = lazy(() => import('./ThreeCanvas/GaneshaViewer').then((module) => ({ default: module.GaneshaViewer })));
import { ArrowDown, ArrowRight, Flower2, Gem, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { isOfferActive } from '../utils/offers';

type MalaColor = 'rose' | 'marigold' | 'mogra' | 'orchid' | 'lotus';

export const Hero: React.FC = () => {
  const { t, setIsCustomBuilderOpen, setSelectedCategory, siteAssets } = useApp();
  const [selectedMalaColor, setSelectedMalaColor] = useState<MalaColor>('rose');

  const colorChoices: { id: MalaColor; label: string; swatch: string }[] = [
    { id: 'rose', label: 'Rose', swatch: '#b91c4b' },
    { id: 'marigold', label: 'Marigold', swatch: '#e99a16' },
    { id: 'mogra', label: 'Mogra', swatch: '#f4eee0' },
    { id: 'orchid', label: 'Orchid', swatch: '#9861a8' },
    { id: 'lotus', label: 'Lotus', swatch: '#e98b9c' },
  ];

  const shopNow = () => {
    setSelectedCategory('all');
    document.getElementById('bestsellers-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="ak-luxe-hero relative isolate overflow-hidden">
      <div className="ak-luxe-grid" aria-hidden="true" />
      <div className="ak-luxe-orbit ak-luxe-orbit-a" aria-hidden="true" />
      <div className="ak-luxe-orbit ak-luxe-orbit-b" aria-hidden="true" />
      <div className="ak-luxe-hero-inner relative z-10 mx-auto max-w-[1440px] px-4 pb-12 pt-8 sm:px-7 lg:px-12 lg:pb-16 lg:pt-14">
        <div className="ak-luxe-kicker mx-auto mb-7 flex w-fit items-center gap-2 rounded-full px-4 py-2 text-[9px] font-bold uppercase tracking-[.28em] sm:text-[10px] lg:mx-0">
          <span className="h-1.5 w-1.5 rounded-full bg-[#e9c76b] shadow-[0_0_12px_#e9c76b]" />
          The art of sacred adornment
          <span className="text-[#d9b85d]/50">·</span>
          Est. 1994
        </div>

        <div className="grid items-center gap-8 lg:grid-cols-[.92fr_1.18fr_.62fr] lg:gap-5">
          <div className="ak-luxe-copy order-2 text-center lg:order-1 lg:text-left">
            <p className="mb-4 text-[10px] font-semibold uppercase tracking-[.32em] text-[#d9b85d] sm:text-xs">
              Handcrafted devotion · Made to be remembered
            </p>
            <h1 className="ak-luxe-heading font-cinzel text-[2.55rem] font-semibold leading-[1.08] tracking-[-.045em] text-[#fff8e8] sm:text-5xl lg:text-[4.25rem] xl:text-[4.8rem]">
              {siteAssets.heroHeadline || 'A sacred touch'}
              <span className="ak-luxe-heading-accent mt-2 block">{siteAssets.heroHeadlineHighlight || 'of timeless beauty.'}</span>
            </h1>
            <p className="mx-auto mt-6 max-w-[31rem] font-playfair text-base leading-7 text-[#d9d0bd]/80 sm:text-lg lg:mx-0">
              {siteAssets.heroSubtitle || 'Exquisite floral malas, thoughtfully crafted for your most cherished moments of devotion.'}
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <button onClick={shopNow} className="ak-luxe-primary group inline-flex min-h-12 items-center justify-center gap-3 rounded-full px-7 text-xs font-bold uppercase tracking-[.16em] text-[#171006] transition duration-300 hover:-translate-y-1">
                {t('shopCollection')}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
              <button onClick={() => setIsCustomBuilderOpen(true)} className="ak-luxe-secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-xs font-semibold uppercase tracking-[.12em] text-[#f4e7c6] transition duration-300 hover:-translate-y-1">
                <Sparkles className="h-4 w-4 text-[#d9b85d]" />
                Create your mala
              </button>
            </div>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-[10px] uppercase tracking-[.13em] text-[#c8bda8]/70 lg:justify-start">
              <span className="inline-flex items-center gap-2"><Flower2 className="h-3.5 w-3.5 text-[#d9b85d]" /> Floral artistry</span>
              <span className="inline-flex items-center gap-2"><Gem className="h-3.5 w-3.5 text-[#d9b85d]" /> Premium finish</span>
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-[#d9b85d]" /> Secure checkout</span>
            </div>
          </div>

          <div className="ak-luxe-stage-wrap order-1 mx-auto w-full max-w-[650px] lg:order-2">
            <div className="ak-luxe-stage-label">
              <span className="h-px w-8 bg-[#c9a95d]/70" />
              <span>THE DIVINE COLLECTION</span>
              <span className="h-px w-8 bg-[#c9a95d]/70" />
            </div>
            <div className="ak-luxe-stage relative mx-auto">
              <div className="ak-luxe-stage-halo" aria-hidden="true" />
              <div className="relative z-[2] h-[390px] sm:h-[490px] lg:h-[560px]">
                <Suspense fallback={<div className="flex h-full items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border border-[#d9bd78]/25 border-t-[#e9d18e]" aria-label="Loading 3D darshan" /></div>}>
                  <GaneshaViewer malaColor={selectedMalaColor} onColorChange={(color) => setSelectedMalaColor(color)} />
                </Suspense>
              </div>
              <div className="ak-luxe-stage-caption">
                <span className="font-cinzel text-[10px] tracking-[.2em] text-[#f3dfaa]">A MOMENT OF DIVINITY</span>
                <span className="text-[9px] tracking-[.12em] text-[#c9b98e]/60">INTERACTIVE 3D DARSHAN</span>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-center gap-3">
              <span className="text-[9px] uppercase tracking-[.2em] text-[#b9aa8e]/70">Explore tones</span>
              {colorChoices.map((choice) => (
                <button key={choice.id} type="button" aria-label={choice.label} title={choice.label} onClick={() => setSelectedMalaColor(choice.id)} className={`ak-luxe-swatch ${selectedMalaColor === choice.id ? 'is-active' : ''}`} style={{ backgroundColor: choice.swatch }} />
              ))}
            </div>
          </div>

          <aside className="ak-luxe-aside order-3 mx-auto w-full max-w-sm lg:mx-0 lg:max-w-none">
            <div className="ak-luxe-edition">
              <p className="text-[9px] uppercase tracking-[.26em] text-[#d8bb72]">A little more meaningful</p>
              <h2 className="mt-3 font-cinzel text-xl leading-snug text-[#fff4d8]">Made with reverence. Presented with grace.</h2>
              <p className="mt-3 text-xs leading-6 text-[#c9c0ae]/70">Discover floral creations for your mandir, celebrations and the moments that deserve something special.</p>
              <button onClick={() => { setSelectedCategory('festive'); document.getElementById('bestsellers-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.17em] text-[#e6ca81] hover:text-white">
                Discover the edit <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <div className="ak-luxe-edition-rule" />
              <div className="grid grid-cols-2 gap-4">
                <div><span className="block font-cinzel text-2xl text-[#f1d891]">01</span><span className="mt-1 block text-[9px] uppercase tracking-[.16em] text-[#bfb29a]/60">Made to order</span></div>
                <div><span className="block font-cinzel text-2xl text-[#f1d891]">∞</span><span className="mt-1 block text-[9px] uppercase tracking-[.16em] text-[#bfb29a]/60">Personal touches</span></div>
              </div>
            </div>
            {isOfferActive(siteAssets) && (
              <div className="ak-luxe-offer mt-4 flex items-center gap-3 rounded-2xl p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e4c779]/15 text-[#e9d18e]"><Sparkles className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1"><p className="text-[9px] uppercase tracking-[.2em] text-[#d9bd75]">Seasonal privilege</p><p className="mt-1 text-xs font-semibold text-[#fff1d1]">Enjoy {siteAssets.offerDiscountPercent}% off · {siteAssets.offerCode}</p></div>
                <ArrowRight className="h-4 w-4 text-[#d9bd75]" />
              </div>
            )}
          </aside>
        </div>

        <div className="ak-luxe-servicebar mt-12 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-center gap-3 px-4 py-4 sm:justify-start"><Flower2 className="h-4 w-4 text-[#d9b85d]" /><span><strong className="block text-[10px] uppercase tracking-[.15em] text-[#eee1c3]">Thoughtfully crafted</strong><small className="mt-1 block text-[10px] text-[#a99e89]/65">Made with care and devotion</small></span></div>
          <div className="flex items-center justify-center gap-3 border-y border-[#d7bd79]/10 px-4 py-4 sm:justify-start sm:border-x sm:border-y-0"><ShieldCheck className="h-4 w-4 text-[#d9b85d]" /><span><strong className="block text-[10px] uppercase tracking-[.15em] text-[#eee1c3]">A considered experience</strong><small className="mt-1 block text-[10px] text-[#a99e89]/65">Protected store checkout</small></span></div>
          <div className="flex items-center justify-center gap-3 px-4 py-4 sm:justify-start"><Truck className="h-4 w-4 text-[#d9b85d]" /><span><strong className="block text-[10px] uppercase tracking-[.15em] text-[#eee1c3]">Delivery across India</strong><small className="mt-1 block text-[10px] text-[#a99e89]/65">Shipping options at checkout</small></span></div>
        </div>
        <button onClick={() => document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' })} className="mx-auto mt-8 flex items-center gap-2 text-[9px] uppercase tracking-[.25em] text-[#a99b7d]/65 transition hover:text-[#ecd28e]">
          Explore the collections <ArrowDown className="h-3 w-3" />
        </button>
      </div>
    </section>
  );
};
