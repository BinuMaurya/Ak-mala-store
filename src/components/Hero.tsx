import {RibbonStudio} from './RibbonStudio';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Pause, Play } from 'lucide-react';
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

const Petals = React.memo(function Petals(){
  return <div aria-hidden="true" className="ak-petals">
    {[7,96,47,3,90,54,14,81,95,38,50,5].map((left,i)=>
      <i key={i} style={{left:left+'%',width:12+i%4*5,animationDuration:(10+i%5*1.47)+'s',animationDelay:-(i*3.7)+'s'}}/>
    )}
  </div>;
});

function lighting(name:string){
  if(/yellow|gold/i.test(name))return ['#58200e','#c27d31'];
  if(/white|green/i.test(name))return ['#123433','#627f64'];
  if(/red|mar+on/i.test(name))return ['#510918','#af4532'];
  return ['#620e31','#b74c60'];
}

export const Hero: React.FC = () => {
  const [studio,setStudio]=useState(true);
  const anchor=useRef<HTMLDivElement>(null);
  const toggle=()=>{
    setStudio(v=>!v);
    requestAnimationFrame(()=>{
      anchor.current?.scrollIntoView({block:'start',behavior:'instant'});
      anchor.current?.focus({preventScroll:true});
    });
  };
  return <div ref={anchor} tabIndex={-1} style={{scrollMarginTop:'115px'}}>
    {studio ? <RibbonStudio shop={toggle}/> : <>
      <button className="rs-return" onClick={toggle}><ArrowLeft size={16}/> Ribbon Studio · Bouquet &amp; mala samples</button>
      <MalaCollection/>
    </>}
  </div>;
};

const MalaCollection: React.FC = () => {
  const { t, allProducts, setSelectedProductForDetail, setIsCustomBuilderOpen, siteAssets, setSelectedCategory } = useApp();
  const [index, setIndex] = useState(0);
  const touch = useRef<[number,number] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const items = allProducts.filter(p=>p.image && !failed.includes(p.image) && p.inStock && (p.stockQuantity===undefined || p.stockQuantity>0))
    .sort((a,b)=>Number(/pink/i.test(b.name))-Number(/pink/i.test(a.name))).slice(0,8);
  const current = index % (items.length || 1);
  const mala = items[current];
  const reduce=useReducedMotion();
  const root=useRef<HTMLDivElement>(null);
  const [paused,setPaused]=useState(false);
  const [visible,setVisible]=useState(false);
  const [foreground,setForeground]=useState(!document.hidden);
  React.useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:0.12});
    if(root.current)observer.observe(root.current);
    const change=()=>setForeground(!document.hidden);
    document.addEventListener('visibilitychange',change);
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',change)};
  },[]);
  const move=(step:number)=>{
    setPaused(true);
    setIndex((current+step+items.length)%(items.length||1));
  };
  const [velvet,bloom]=lighting(mala?.name||'');
  const duration=reduce?0:1.15;
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [opened,setOpened] = useState(false);
  const [scene,setScene] = useState(0);
  const still=paused||!!reduce||opened||!visible||!foreground;
  const upcoming=items[(current+1)%items.length]?.image;
  React.useEffect(()=>{
    if(still||!upcoming)return;
    const preload=new Image();
    preload.decoding='async';
    preload.src=upcoming;
  },[still,upcoming]);
  const seek = (n:number, instant=false) => {
    const el=strip.current;
    if(!el || n<0 || n>=items.length) return;
    el.scrollTo({top:n*el.clientHeight,behavior:instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  const showFilm = () => {
    setPaused(true);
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
    <div ref={root} className="ak-darshan ak-premiere" role="region" aria-label="Featured malas" data-still={still}>
      <AnimatePresence initial={false}>
        <motion.div aria-hidden="true" key={mala?.id||'intro'} className="ak-sky"
          style={{'--velvet':velvet,'--bloom':bloom} as React.CSSProperties}
          initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration}}>
          {mala && <img src={mala.image} alt=""/>}
        </motion.div>
      </AnimatePresence>
      <div className="ak-rays" aria-hidden="true"/>
      <Petals/>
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
          onTouchStart={e=>{if(!(e.target as HTMLElement).closest(".ak-timer"))setPaused(true);const p=e.touches[0];touch.current=e.touches.length===1?[p.clientX,p.clientY]:null}}
          onTouchCancel={()=>{touch.current=null}}
          onTouchEnd={e=>{
            if(!touch.current) return;
            const [x,y]=touch.current;
            touch.current=null;
            const dx=e.changedTouches[0].clientX-x;
            if(Math.abs(dx)>Math.max(45,Math.abs(e.changedTouches[0].clientY-y)*1.4)) move(dx<0?1:-1);
          }}>
          {mala ? <button className="ak-portrait" onFocus={()=>setPaused(true)} onClick={()=>{setPaused(true);setSelectedProductForDetail(mala)}} aria-label={'View '+mala.name}>
            <AnimatePresence>
              <motion.img className="ak-shot-image" key={mala.image} src={mala.image} alt={mala.name} fetchPriority="high"
                initial={reduce?false:{opacity:0,scale:1.16,x:'3%'}}
                animate={{opacity:1,scale:1,x:'0%'}} exit={{opacity:0,scale:1.07,x:'-3%'}}
                transition={{duration,ease:[.22,.67,.25,1]}}
                onError={()=>setFailed(prev=>prev.concat(mala.image))}/>
            </AnimatePresence>
            <i className="ak-light" key={mala.id} aria-hidden="true"/>
            <span aria-live={still?'polite':'off'}>{mala.name} · ₹{mala.price}</span>
          </button> : <div className="ak-portrait"><img src="https://res.cloudinary.com/thau92tz/image/upload/v1796880200/file_0000000094f08208ba1fed119d273c03.gif" alt="Beaded mala"/></div>}
          {items.length>1 && <div className="ak-switch">
            <button aria-label="Previous featured mala" onClick={()=>move(-1)}><ArrowLeft size={18}/></button>
            {!reduce && <button className="ak-timer" aria-label={paused?'Play slideshow':'Pause slideshow'} onClick={()=>setPaused(v=>!v)}>
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <circle key={mala.id} cx="22" cy="22" r="21" pathLength="100" stroke="#ffe19e" fill="none" strokeWidth="2"
                  onAnimationEnd={()=>{if(!still)setIndex((current+1)%items.length)}}/>
              </svg>
              {paused?<Play size={15} fill="currentColor"/>:<Pause size={15} fill="currentColor"/>}
            </button>}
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
