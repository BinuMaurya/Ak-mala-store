import { MalaZoom } from './MalaZoom';
import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Flower2, X, GalleryVerticalEnd } from 'lucide-react';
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
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [opened,setOpened] = useState(false);
  const [scene,setScene] = useState(0);
  const seek = (n:number, instant=false) => {
    const el=strip.current;
    if(!el || n<0 || n>=items.length) return;
    el.scrollTo({top:n*el.clientHeight,behavior:instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  const showFilm = () => {
    setOpened(true);
    setScene(current);
    dialog.current?.showModal();
  };
  React.useLayoutEffect(()=>{
    if(!opened) return;
    if(!items.length){dialog.current?.close();return}
    seek(Math.min(scene,items.length-1),true);
  },[opened,items.length]);
  const scrollTo = (id:string)=> document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  return (
    <div className="ak-darshan" role="region" aria-label="Featured malas">
      <Lotus/>
      <div className="ak-inner">
        <div className="ak-copy">
          <div className="ak-pre">AK Mala · Handmade</div>
          <h1>{siteAssets.heroHeadline} <em>{siteAssets.heroHeadlineHighlight}</em></h1>
          <p>{siteAssets.heroSubtitle?.includes('Dutch roses') ? 'A ribbon folded by hand, a pearl threaded with care. Choose a mala for your Laddu Gopal.' : siteAssets.heroSubtitle}</p>
          <div className="ak-links">
            <button onClick={()=>scrollTo(document.getElementById('cinematic-mala-showcase')?'cinematic-mala-showcase':'bestsellers-section')}>{t('shopCollection')} <ArrowRight size={17}/></button>
            {mala && <button className="ak-watch" onClick={showFilm} aria-haspopup="dialog"><GalleryVerticalEnd size={17}/>Mala Stories</button>}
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
      <dialog ref={dialog} className="ak-film" aria-label="Mala Stories"
        onClose={()=>{setOpened(false);setIndex(scene)}}
        onKeyDown={e=>{
          if(e.key==='ArrowDown'||e.key==='ArrowUp'){
            e.preventDefault();
            seek(scene+(e.key==='ArrowDown'?1:-1));
          }
        }}>
        {opened && <>
          <div className="ak-filmbar">
            <strong>AK MALA</strong>
            <small aria-live="polite">0{scene+1} / 0{items.length}</small>
            <button aria-label="Close Mala Stories" onClick={()=>dialog.current?.close()}><X size={21}/></button>
          </div>
          <div className="ak-strip" ref={strip} tabIndex={0} aria-label="Scroll through malas"
            onScroll={e=>{
              const el=e.currentTarget;
              if(el.clientHeight) setScene(Math.max(0,Math.min(items.length-1,Math.round(el.scrollTop/el.clientHeight))));
            }}>
            {items.map((item,i)=>
              <article key={item.id} className="ak-shot" style={{'--hue':['#590a2b','#431629','#3d120c','#123736','#653717','#301332','#2a1b40','#481420'][i]} as React.CSSProperties}>
                <Lotus/>
                <img className="ak-wash" src={item.image} alt="" loading="lazy"/>
                <div className="ak-print">
                  <img src={item.image} alt={item.name} loading={Math.abs(i-scene)<2?'eager':'lazy'}/>
                  <MalaZoom src={item.image} name={item.name} active={scene===i}/>
                </div>
                <div className="ak-verse">
                  <small>✦ &nbsp; Handmade · 0{i+1}</small>
                  <h2>{item.name}</h2>
                  <button tabIndex={i===scene?0:-1} onClick={()=>{
                    dialog.current?.close();
                    setSelectedProductForDetail(item);
                  }}>Choose size · ₹{item.price} <ArrowRight size={16}/></button>
                </div>
              </article>)}
          </div>
          <div className="ak-filmnav">
            <button disabled={scene===0} aria-label="Previous story" onClick={()=>seek(scene-1)}><ArrowUp size={18}/></button>
            {items.map((item,i)=><button key={item.id} aria-current={i===scene} className="ak-mini" aria-label={'Go to '+item.name} onClick={()=>seek(i)}>
              <img src={item.image} alt=""/>
            </button>)}
            <span>{scene===items.length-1?'Last design':'Swipe up'}</span>
            <button disabled={scene>=items.length-1} aria-label="Next story" onClick={()=>seek(scene+1)}><ArrowDown size={18}/></button>
          </div>
        </>}
      </dialog>
      {isOfferActive(siteAssets) && <button className="ak-ribbon" onClick={()=>{setSelectedCategory('festive');scrollTo('bestsellers-section')}}>
        {siteAssets.offerDiscountPercent}% off festive styles · Use {siteAssets.offerCode} <ArrowRight size={15}/>
      </button>}
    </div>
  );
};
