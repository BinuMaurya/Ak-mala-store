import React, {useEffect,useRef,useState} from 'react';
import {motion,AnimatePresence,useReducedMotion} from 'motion/react';
import {ArrowLeft,ArrowRight,ArrowDown,Play,Pause} from 'lucide-react';
import {MalaZoom} from './MalaZoom';

const photos: Record<number,string> = {
  "38226": "https://res.cloudinary.com/thau92tz/image/upload/v1798803065/ak-mala/ribbon-studio/38226.webp",
  "38227": "https://res.cloudinary.com/thau92tz/image/upload/v1798803108/ak-mala/ribbon-studio/38227.webp",
  "38228": "https://res.cloudinary.com/thau92tz/image/upload/v1798803096/ak-mala/ribbon-studio/38228.webp",
  "38229": "https://res.cloudinary.com/thau92tz/image/upload/v1798803092/ak-mala/ribbon-studio/38229.webp",
  "38230": "https://res.cloudinary.com/thau92tz/image/upload/v1798803076/ak-mala/ribbon-studio/38230.webp",
  "39920": "https://res.cloudinary.com/thau92tz/image/upload/v1798803055/ak-mala/ribbon-studio/39920.webp",
  "39921": "https://res.cloudinary.com/thau92tz/image/upload/v1798803086/ak-mala/ribbon-studio/39921.webp",
  "39923": "https://res.cloudinary.com/thau92tz/image/upload/v1798803104/ak-mala/ribbon-studio/39923.webp",
  "39924": "https://res.cloudinary.com/thau92tz/image/upload/v1798803115/ak-mala/ribbon-studio/39924.webp"
};
const chapters=[
 {title:'Ember & Gold',kind:'Ribbon bouquet',tone:'#842d19',text:'Ruby and saffron ribbon roses, tucked into a black wrap edged with pearls.',ids:[39920,39924,39923,39921],views:['Rose detail','Open bouquet','Wrapped bouquet','Side view']},
 {title:'Sindoor',kind:'Red ribbon mala',tone:'#82102a',text:'Little folds of scarlet satin frame rows of white beads and a single pearl drop.',ids:[38228,38226,38227],views:['Full mala','Pearl detail','Ribbon tie']},
 {title:'Neel',kind:'Blue ribbon mala',tone:'#243565',text:'Royal blue pleats, gold accents and pale beads, finished with a matching ribbon tie.',ids:[38230,38229],views:['Full mala','Packed mala']}
];

function Satin({still}:{still:boolean}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const c=ref.current,ctx=c?.getContext('2d');
  if(!c||!ctx)return;
  let id=0,last=-100;
  const draw=(time:number)=>{
   if(!still)id=requestAnimationFrame(draw);
   if(time-last<40)return;
   last=time;
   const w=c.width,h=c.height,t=time*.00052;
   ctx.clearRect(0,0,w,h);
   const point=(u:number)=>{
    const a=6.7*u+t*.3, twist=11*u+.8*Math.sin(t)+.7;
    const depth=Math.cos(a);
    const width=(24+11*depth)*Math.cos(twist);
    return {x:u*w,y:h*(.5+.22*Math.sin(a)+.06*Math.sin(14*u-t)),width,shine:Math.pow(Math.abs(Math.sin(twist+.55)),8),depth};
   };
   let p=point(0);
   for(let n=1;n<=380;n++){
    const q=point(n/380),l=34+32*q.shine+10*q.depth;
    const g=ctx.createLinearGradient(q.x,q.y-Math.abs(q.width)-1,q.x,q.y+Math.abs(q.width)+1);
    for(const [stop,b] of [[0,18],[.07,1],[.48,8],[.87,-7],[1,20]])g.addColorStop(stop,'hsl(348 70% '+(l+b)+'%)');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(p.x-.6,p.y-p.width);ctx.lineTo(q.x,q.y-q.width);ctx.lineTo(q.x,q.y+q.width);ctx.lineTo(p.x-.6,p.y+p.width);ctx.fill();p=q;
   }
  };
  draw(0);
  return ()=>cancelAnimationFrame(id);
 },[still]);
 return <canvas ref={ref} width="1400" height="210" aria-hidden="true"/>;
}

export function RibbonStudio({shop}:{shop:()=>void}){
 const [chapter,setChapter]=useState(0),[frame,setFrame]=useState(0);
 const [paused,setPaused]=useState(false),[error,setError]=useState(false);
 const [visible,setVisible]=useState(false);
 const video=useRef<HTMLVideoElement>(null),intro=useRef<HTMLDivElement>(null);
 const reduced=useReducedMotion();
 const [optIn,setOptIn]=useState(false);
 const stop=paused||!visible||Boolean(reduced&&!optIn);
 const entry=chapters[chapter],src=photos[entry.ids[frame]];
 const start=useRef<[number,number]|null>(null);
 useEffect(()=>{
  const watch=new IntersectionObserver(([e])=>setVisible(e.isIntersecting));
  if(intro.current)watch.observe(intro.current);
  return ()=>watch.disconnect();
 },[]);
 useEffect(()=>{
  const v=video.current;
  if(!v)return;
  if(stop)v.pause();
  else v.play().catch(e=>{if(e.name!=='AbortError')setPaused(true)});
 },[stop]);
 function select(n:number){setChapter((n+chapters.length)%chapters.length);setFrame(0)}
 return <div className="rs">
  <div className="rs-intro" ref={intro}>
   <div className="rs-film">
    {error?<img src={photos[39920]} alt="Red and gold ribbon bouquet"/>:
     <video ref={video} src="https://res.cloudinary.com/thau92tz/video/upload/v1798803138/ak-mala/ribbon-studio/rose.mp4" poster={photos[39920]} muted playsInline loop preload="metadata" aria-label="Close-up film of our handmade ribbon roses" onError={()=>setError(true)}/>}
   </div>
   <div className="rs-script">
    <small>AK MALA &nbsp; / &nbsp; RIBBON STUDIO</small>
    <h1>One ribbon.<br/><em>Many stories.</em></h1>
    <p>From pearl malas for Laddu Gopal to ribbon roses for someone you love.</p>
    <div className="rs-links">
     <a href="#ribbon-album">Explore designs <ArrowDown size={16}/></a>
     <button onClick={shop}>Shop malas <ArrowRight size={16}/></button>
    </div>
   </div>
   <Satin still={stop||!!reduced}/>
   {!error&&<button className="rs-pause" onClick={()=>{setPaused(!stop);setOptIn(true)}} aria-label={stop?'Play bouquet film':'Pause bouquet film'}>{stop?<Play size={16}/>:<Pause size={16}/>}</button>}
  </div>
  <div className="rs-album" id="ribbon-album" style={{'--ink':entry.tone} as React.CSSProperties}>
   <div className="rs-tabs">{chapters.map((c,i)=><button key={c.title} aria-pressed={chapter===i} onClick={()=>select(i)}>{['Bouquet','Red mala','Blue mala'][i]}</button>)}</div>
   <div className="rs-book">
    <div className="rs-page" onTouchStart={e=>{const p=e.touches[0];start.current=[p.clientX,p.clientY]}}
      onTouchEnd={e=>{if(!start.current)return;const [x,y]=start.current;start.current=null;const p=e.changedTouches[0];if(Math.abs(p.clientX-x)>Math.max(48,Math.abs(p.clientY-y)*1.3))select(chapter+(p.clientX<x?1:-1))}}>
      <AnimatePresence initial={false}>
       <motion.img key={src} src={src} alt={entry.kind+' — '+entry.views[frame]} initial={reduced?false:{opacity:0,rotateY:-26,x:35}} animate={{opacity:1,rotateY:0,x:0}} exit={{opacity:0,rotateY:18,x:-28}} transition={{duration:reduced?0:.55}}/>
      </AnimatePresence>
      <MalaZoom key={src} name={entry.kind} src={src}/>
    </div>
    <div className="rs-info">
     <div className="rs-nav"><small>DESIGN SAMPLE &nbsp; 0{chapter+1} / 03</small>
      <button onClick={()=>select(chapter-1)} aria-label="Previous sample"><ArrowLeft size={17}/></button>
      <button onClick={()=>select(chapter+1)} aria-label="Next sample"><ArrowRight size={17}/></button>
     </div>
     <motion.div aria-live="polite" key={chapter} initial={reduced?false:{opacity:0,y:12}} animate={{opacity:1,y:0}}>
      <h2>{entry.title}</h2><strong>{entry.kind}</strong><p>{entry.text}</p>
     </motion.div>
     <div className="rs-thumbs">{entry.ids.map((n,i)=><button key={n} onClick={()=>setFrame(i)} aria-pressed={i===frame} aria-label={entry.views[i]}><img src={photos[n]} alt="" loading="lazy"/></button>)}</div>
     <button className="rs-shop" onClick={shop}>Shop available malas <ArrowRight size={17}/></button>
    </div>
   </div>
  </div>
 </div>
}
