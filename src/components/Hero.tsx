import React from 'react';
import { useApp } from '../context/AppContext';
import {
  Sparkles, ShoppingBag, ShieldCheck, Truck, Flower2,
  HeartHandshake, ArrowRight, Star, CircleCheck, WandSparkles
} from 'lucide-react';
import { isOfferActive } from '../utils/offers';

export const Hero: React.FC = () => {
  const { t, setIsCustomBuilderOpen, setSelectedCategory, siteAssets } = useApp();

  const badges = [
    { title: t('heroBadge1'), desc: 'Traditional Karigari', icon: HeartHandshake },
    { title: t('heroBadge2'), desc: 'Dawn Plucked Blooms', icon: Flower2 },
    { title: t('heroBadge3'), desc: 'Careful Protective Packaging', icon: Truck },
    { title: t('heroBadge4'), desc: 'Made for Sacred Moments', icon: ShieldCheck },
  ];

  const shopNow = () => document.getElementById('bestsellers-section')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <section className="ak-hero-premium ak-hero-cinematic relative overflow-hidden pt-7 pb-14 lg:pt-12 lg:pb-20">
      <div className="ak-hero-ambient ak-hero-ambient-one" aria-hidden="true" />
      <div className="ak-hero-ambient ak-hero-ambient-two" aria-hidden="true" />
      <div className="ak-hero-stars" aria-hidden="true" />
      <div className="ak-hero-mandala" aria-hidden="true">✺</div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="ak-hero-intro text-center mx-auto max-w-4xl mb-8 lg:mb-10">
          <div className="ak-hero-kicker mx-auto">
            <span className="text-base">🪔</span>
            <span>THE ART OF SACRED BEAUTY</span>
            <span className="ak-kicker-spark">✦</span>
          </div>
          <h1 className="ak-hero-title font-cinzel text-3xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.12] mt-5">
            {siteAssets.heroHeadline}{' '}
            <span>{siteAssets.heroHeadlineHighlight}</span>
          </h1>
          <p className="ak-hero-subtitle font-playfair italic text-sm sm:text-lg max-w-2xl mx-auto mt-4">
            {siteAssets.heroSubtitle}
          </p>
          <div className="ak-hero-proofline mt-5">
            <span><Star className="w-3.5 h-3.5 fill-current" /> Crafted with devotion</span>
            <i />
            <span><CircleCheck className="w-3.5 h-3.5" /> Thoughtful detailing</span>
            <i />
            <span><Sparkles className="w-3.5 h-3.5" /> Made to be treasured</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-center">
          <div className="lg:col-span-7 relative">
            <div className="ak-hero-scene-label">
              <span className="ak-live-dot" />
              360° MALA SHOWCASE
            </div>
            <div className="ak-hero-3d-shell ak-hero-scene-shell">
              <div className="ak-scene-corner ak-scene-corner-tl" />
              <div className="ak-scene-corner ak-scene-corner-br" />
              <div className="ak-mala-hero-stage" role="img" aria-label="Red, white and green traditional beaded necklace rotating in a premium golden display">
                <img
                  src="https://res.cloudinary.com/thau92tz/image/upload/v1796880200/file_0000000094f08208ba1fed119d273c03.gif"
                  alt="Traditional red, white and green beaded mala, animated rotating showcase"
                  className="ak-mala-hero-gif"
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                />
                <span className="ak-mala-hero-glow" aria-hidden="true" />
              </div>
              <div className="ak-scene-caption">
                <span className="ak-caption-om">ॐ</span>
                <span>360° PRODUCT VIEW · GOLDEN LIGHT · HANDCRAFTED MALA</span>
              </div>
            </div>
            <div className="ak-scene-floating-note">
              <span className="ak-floating-icon"><WandSparkles className="w-4 h-4" /></span>
              <span><strong>Discover every angle</strong><small>Explore our signature mala in motion</small></span>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="ak-hero-story-card">
              <span className="ak-eyebrow">THE AK MALA EXPERIENCE</span>
              <h2 className="font-cinzel text-2xl sm:text-3xl font-bold mt-3">A little more beauty.<br /><em>A lot more devotion.</em></h2>
              <p className="mt-3 text-sm leading-7">Explore thoughtfully crafted malas and sacred decor, made to bring warmth and elegance to your devotional space.</p>
              <div className="ak-story-rule" />
              <div className="grid grid-cols-2 gap-3">
                {badges.map(({ title, desc, icon: Icon }) => (
                  <div key={title} className="ak-hero-feature">
                    <span className="ak-feature-icon"><Icon className="w-4 h-4" /></span>
                    <span><strong>{title}</strong><small>{desc}</small></span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-3 mt-6">
                <button onClick={shopNow} className="ak-hero-primary w-full sm:flex-1">
                  <ShoppingBag className="w-4 h-4" /> {t('shopCollection')} <ArrowRight className="w-4 h-4" />
                </button>
                <button onClick={() => setIsCustomBuilderOpen(true)} className="ak-hero-secondary w-full sm:flex-1">
                  <Sparkles className="w-4 h-4" /> {t('customizeMala')}
                </button>
              </div>
            </div>

            {isOfferActive(siteAssets) && (
              <div className="ak-hero-offer-card">
                <div className="flex items-center justify-between gap-3">
                  <span className="ak-offer-pill">FESTIVE PRIVILEGE</span>
                  <strong>FLAT {siteAssets.offerDiscountPercent}% OFF</strong>
                </div>
                <h3 className="font-cinzel text-lg font-bold mt-3">A sacred touch for every celebration.</h3>
                <p className="text-xs mt-1">Use code <b>{siteAssets.offerCode}</b> on your festive favourites.</p>
                <button onClick={() => { setSelectedCategory('festive'); shopNow(); }} className="ak-offer-link mt-3">
                  Explore festive collection <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="ak-hero-bottomline mt-10">
          <span>AK MALA</span><i /><span>HANDCRAFTED WITH CARE</span><i /><span>ROOTED IN TRADITION</span>
        </div>
      </div>
    </section>
  );
};
