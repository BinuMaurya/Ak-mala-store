import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flower2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isOfferActive } from '../utils/offers';

const Lotus = React.memo(function Lotus() {
  return <>
    <div className="ak-halo" aria-hidden="true">
      <svg viewBox="-360 -360 720 720" fill="none" stroke="currentColor" strokeWidth=".65">
        {[181,188,240,245,306,315].map(r=><circle key={r} r={r} strokeDasharray={r===306?'1 4':undefined}/>)}
        {Array.from({length:36},(_,i)=><g key={i} transform={'rotate('+i*10+')'}>
          <path d="M0 -188Q-35 -201 0 -239Q35 -201 0 -188ZM0 -245Q-42 -262 0 -303Q42 -262 0 -245ZM0 -255Q-24 -270 0 -292Q24 -270 0 -255Z"/>
          <path d="M0 -315Q-18 -324 0 -348Q18 -324 0 -315Z"/>
          <circle cy="-311" r="2" fill="currentColor"/>
        </g>)}
      </svg>
    </div>
    <div className="ak-dust" aria-hidden="true">
      {Array.from({length:27},(_,i)=><b key={i} style={{left:(i*37%100)+'%',top:(i*i*13%97)+'%',animationDelay:-i*.77+'s'}}/>)}
    </div>
  </>;
});

export const Hero: React.FC = () => {
  const { t, allProducts, setSelectedProductForDetail, setIsCustomBuilderOpen, siteAssets, setSelectedCategory } = useApp();
  const [index, setIndex] = useState(0);
  const touch = useRef<[number,number] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const items = allProducts.filter(p=>p.image && !failed.includes(p.image) && p.inStock && (p.stockQuantity===undefined || p.stockQuantity>0))
    .sort((a,b)=>Number(/pink/i.test(b.name))-Number(/pink/i.test(a.name))).slice(0,8);
  const current = index % (items.length || 1);
  const mala = items[current];
  const move = (step:number)=>setIndex((current+step+items.length) % (items.length || 1));
  const scrollTo = (id:string)=> document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  return (
    <div className="ak-darshan" role="region" aria-label="Featured malas">
      <Lotus/>
      <div className="ak-inner">
        <div className="ak-copy">
          <div className="ak-pre">AK Mala · Handmade</div>
          <h1>{siteAssets.heroHeadline} <em>{siteAssets.heroHeadlineHighlight}</em></h1>
          <p>{siteAssets.heroSubtitle}</p>
          <div className="ak-links">
            <button onClick={()=>scrollTo('bestsellers-section')}>{t('shopCollection')} <ArrowRight size={17}/></button>
            <button onClick={()=>setIsCustomBuilderOpen(true)}><Flower2 size={17}/>{t('customizeMala')}</button>
          </div>
        </div>
        <div className="ak-stage"
          onTouchStart={e=>{const p=e.touches[0];touch.current=e.touches.length===1?[p.clientX,p.clientY]:null}}
          onTouchCancel={()=>{touch.current=null}}
          onTouchEnd={e=>{
            if(!touch.current) return;
            const [x,y]=touch.current;
            touch.current=null;
            const dx=e.changedTouches[0].clientX-x;
            if(Math.abs(dx)>Math.max(45,Math.abs(e.changedTouches[0].clientY-y)*1.4)) move(dx<0?1:-1);
          }}>
          {mala ? <button className="ak-portrait" onClick={()=>setSelectedProductForDetail(mala)} aria-label={'View '+mala.name}>
            <img key={mala.image} src={mala.image} alt={mala.name} fetchPriority="high" onError={()=>setFailed(prev=>prev.concat(mala.image))}/>
            <span aria-live="polite">{mala.name} · ₹{mala.price}</span>
          </button> : <div className="ak-portrait"><img src="https://res.cloudinary.com/thau92tz/image/upload/v1796880200/file_0000000094f08208ba1fed119d273c03.gif" alt="Beaded mala"/></div>}
          {items.length>1 && <div className="ak-switch">
            <button aria-label="Previous featured mala" onClick={()=>move(-1)}><ArrowLeft size={18}/></button>
            0{current+1}<i><b style={{width:(current+1)*100/items.length+'%'}}/></i>0{items.length}
            <button aria-label="Next featured mala" onClick={()=>move(1)}><ArrowRight size={18}/></button>
          </div>}
        </div>
      </div>
      {isOfferActive(siteAssets) && <button className="ak-ribbon" onClick={()=>{setSelectedCategory('festive');scrollTo('bestsellers-section')}}>
        {siteAssets.offerDiscountPercent}% off festive styles · Use {siteAssets.offerCode} <ArrowRight size={15}/>
      </button>}
    </div>
  );
};
