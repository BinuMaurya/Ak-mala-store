import {CreativeStudio} from './CreativeStudio';
import React, {useEffect,useRef,useState} from 'react';
import {motion,AnimatePresence,useReducedMotion} from 'motion/react';
import {ArrowLeft,ArrowRight,ArrowDown,Play,X} from 'lucide-react';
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
const portraits=["https://res.cloudinary.com/thau92tz/image/upload/v1798804288/ak-mala/ribbon-studio/atelier-rose.webp","https://res.cloudinary.com/thau92tz/image/upload/v1798804283/ak-mala/ribbon-studio/atelier-ruby.webp","https://res.cloudinary.com/thau92tz/image/upload/v1798804292/ak-mala/ribbon-studio/atelier-blue.webp"];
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
 const [original,setOriginal]=useState(false);
 const [visible,setVisible]=useState(false);
 const video=useRef<HTMLVideoElement>(null),intro=useRef<HTMLDivElement>(null);
 const reel=useRef<HTMLDialogElement>(null);
 const reduced=useReducedMotion();
 const entry=chapters[chapter],src=original?photos[entry.ids[frame]]:portraits[chapter];
 const start=useRef<[number,number]|null>(null);
 useEffect(()=>{
  const anchor=window.location.hash.slice(1);
  if(['ribbon-rose','create-ribbon','ribbon-album'].includes(anchor))document.getElementById(anchor)?.scrollIntoView();
  const watch=new IntersectionObserver(([e])=>setVisible(e.isIntersecting));
  if(intro.current)watch.observe(intro.current);
  return ()=>watch.disconnect();
 },[]);
 function select(n:number){setChapter((n+chapters.length)%chapters.length);setFrame(0)}
 function watchFilm(){
   reel.current?.showModal();
   if(video.current){video.current.currentTime=0;void video.current.play().catch(()=>{});}
 }
 return <div className="rs">
  <div className="rs-intro" ref={intro}>
   <div className="rs-script">
    <small>AK MALA &nbsp; / &nbsp; RIBBON STUDIO</small>
    <h1>One ribbon.<br/><em>Many stories.</em></h1>
    <p>Folded into roses for a gift, threaded with pearls for Laddu Gopal.</p>
    <div className="rs-links">
     <a href="#ribbon-album">Explore designs <ArrowDown size={16}/></a>
     <button onClick={shop}>Shop malas <ArrowRight size={16}/></button>
    </div>
    <div style={{display:'flex',gap:'1rem',order:5,flexWrap:'wrap'}}>
     <a href="#ribbon-rose" className="ac-jump">3D ribbon rose ↓</a>
     <a href="#create-ribbon" className="ac-jump">Shringar &amp; bouquets ↓</a>
    </div>
    <button className="rs-watch" onClick={watchFilm}><Play size={14} fill="currentColor"/> Watch bouquet film</button>
   </div>
   <div className="rs-fan" role="group" aria-label="Choose a studio design">
    {chapters.map((item,i)=>{
      const side=[0,1,-1][(i-chapter+3)%3];
      return <motion.button key={item.title} aria-label={'Preview '+item.kind} aria-pressed={side===0}
        style={{zIndex:side?1:3}} initial={reduced?false:{opacity:0,y:28}}
        animate={{opacity:1,x:(side*47)+'%',y:side?9:0,rotate:side*13,rotateY:-side*12,scale:side?.84:1}}
        transition={{duration:reduced?0:.62,ease:[.22,.72,.2,1]}}
        onClick={()=>{select(i);setOriginal(false);if(!side)document.getElementById('ribbon-album')?.scrollIntoView({behavior:reduced?'instant':'smooth'})}}>
        <img src={portraits[i]} alt={item.kind+' studio illustration'} fetchPriority={i===0?'high':'auto'}/>
      </motion.button>
    })}
    <div className="rs-fanlabel" aria-live="polite">0{chapter+1} &nbsp; / &nbsp; {entry.title} · Studio preview</div>
   </div>
   <Satin still={!visible||!!reduced}/>
   <dialog className="rs-reel" ref={reel} aria-label="Bouquet film" onClose={()=>video.current?.pause()}>
    <video ref={video} src="https://res.cloudinary.com/thau92tz/video/upload/v1798804319/ak-mala/ribbon-studio/atelier-film.mp4" poster={portraits[0]} muted controls loop playsInline preload="none" aria-label="Handmade ribbon rose close-ups"/>
    <button onClick={()=>reel.current?.close()} aria-label="Close film"><X size={20}/></button>
   </dialog>
  </div>
  <div className="rs-album" id="ribbon-album" style={{'--ink':entry.tone} as React.CSSProperties}>
   <div className="rs-tabs">{chapters.map((c,i)=><button key={c.title} aria-pressed={chapter===i} onClick={()=>select(i)}><img alt="" src={portraits[i]}/>{['Bouquet','Red mala','Blue mala'][i]}</button>)}</div>
   <div className="rs-book">
    <div className="rs-page" onTouchStart={e=>{const p=e.touches[0];start.current=[p.clientX,p.clientY]}}
      onTouchEnd={e=>{if(!start.current)return;const [x,y]=start.current;start.current=null;const p=e.changedTouches[0];if(Math.abs(p.clientX-x)>Math.max(48,Math.abs(p.clientY-y)*1.3))select(chapter+(p.clientX<x?1:-1))}}>
      <AnimatePresence initial={false}>
       <motion.img key={src} src={src} alt={entry.kind+' — '+(original?entry.views[frame]:'Studio preview')} initial={reduced?false:{opacity:0,rotateY:-26,x:35}} animate={{opacity:1,rotateY:0,x:0}} exit={{opacity:0,rotateY:18,x:-28}} transition={{duration:reduced?0:.55}}/>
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
     <div className="rs-toggle">
      <button aria-pressed={!original} onClick={()=>setOriginal(false)}>Studio preview</button>
      <button aria-pressed={original} onClick={()=>setOriginal(true)}>Original photos</button>
     </div>
     {!original?<p className="rs-note">AI-styled sample. See original photos for the exact handmade details.</p>:<div className="rs-thumbs">{entry.ids.map((n,i)=><button key={n} onClick={()=>setFrame(i)} aria-pressed={i===frame} aria-label={entry.views[i]}><img src={photos[n]} alt="" loading="lazy"/></button>)}</div>}
     <button className="rs-shop" onClick={shop}>Shop available malas <ArrowRight size={17}/></button>
    </div>
   </div>
  </div>
  <CreativeStudio/>
 </div>
}
