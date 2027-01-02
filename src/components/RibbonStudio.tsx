import {photos,chapters,archive,albums} from './MakerPhotos';
import {useApp} from '../context/AppContext';
import {CreativeStudio} from './CreativeStudio';
import React, {useEffect,useRef,useState} from 'react';
import {motion,AnimatePresence,useReducedMotion} from 'motion/react';
import {ArrowLeft,ArrowRight,ArrowDown,Play,X} from 'lucide-react';
import {MalaZoom} from './MalaZoom';

const portraits=["https://res.cloudinary.com/thau92tz/image/upload/v1798804288/ak-mala/ribbon-studio/atelier-rose.webp","https://res.cloudinary.com/thau92tz/image/upload/v1798804283/ak-mala/ribbon-studio/atelier-ruby.webp","https://res.cloudinary.com/thau92tz/image/upload/v1798804292/ak-mala/ribbon-studio/atelier-blue.webp"];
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
 const {setSelectedCategory}=useApp();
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
  if(['ribbon-rose','create-ribbon','ribbon-album','originals','mala-fit','story','reviews-photos','care'].includes(anchor))document.getElementById(anchor)?.scrollIntoView();
  const watch=new IntersectionObserver(([e])=>setVisible(e.isIntersecting));
  if(intro.current)watch.observe(intro.current);
  return ()=>watch.disconnect();
 },[]);
 function select(n:number){setChapter((n+chapters.length)%chapters.length);setFrame(0)}
 function watchFilm(){
   reel.current?.showModal();
   if(video.current){video.current.currentTime=0;void video.current.play().catch(()=>{});}
 }
 return <div className="rs" id="studio-top">
  <div className="rs-intro" ref={intro}>
   <div className="rs-script">
    <small>AK MALA &nbsp; / &nbsp; RIBBON STUDIO</small>
    <h1>One ribbon.<br/><em>Many stories.</em></h1>
    <p>Folded into roses for a gift, threaded with pearls for Laddu Gopal.</p>
    <div className="rs-links">
     <a href="#bestsellers-section" onClick={()=>setSelectedCategory('all')}>View collection <ArrowDown size={16}/></a>
     <button onClick={shop}>Shop malas <ArrowRight size={16}/></button>
    </div>
    <div style={{display:'flex',gap:'1rem',order:5,flexWrap:'wrap'}}>
     <a href="#ribbon-rose" className="ac-jump">3D ribbon rose ↓</a>
     <a href="#create-ribbon" className="ac-jump">Try ribbon colours ↓</a>
    </div>
    <div style={{display:'flex',gap:'1rem',order:6}}>
     <a href="#reviews-photos" className="ac-jump">Reviews &amp; photos ↓</a>
     <a href="#mala-fit" className="ac-jump">Size guide ↓</a>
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
  <section aria-label="New satin ribbon designs" style={{background:'#481322',color:'#fff4dc',display:'flex',flexWrap:'wrap',alignItems:'center'}}>
    <motion.img initial={false} whileInView={{opacity:1}} loading="lazy" width="1536" height="1024" style={{flex:'1.35 1 440px',minWidth:0,width:'100%',height:'auto'}} src="https://res.cloudinary.com/thau92tz/image/upload/v1798860391/ak-mala/ribbon-studio/studio401.webp" alt="Studio illustration of Panna, Genda and Mogra satin malas"/>
    <div style={{flex:'1 1 320px',padding:'clamp(26px,5vw,84px)',textAlign:'left'}}>
     <small style={{letterSpacing:3,color:'#efc688'}}>THE SATIN COLLECTION</small>
     <h2 style={{font:'normal clamp(32px,4vw,66px)/1.1 Georgia',margin:'16px 0'}}>Panna, Genda<br/>&amp; Mogra</h2>
     <p style={{lineHeight:1.65}}>Panna pairs red with emerald green. Genda and Mogra reverse the same three colours, finishing in marigold and ivory.</p>
     <a href="#create-ribbon" style={{display:'inline-block',borderBottom:'1px solid',paddingBottom:5,margin:'20px 0'}}>Try ribbon colours ↓</a>
     <small style={{display:'block',color:'#ead0b7'}}>AI studio illustration · See workshop photos for exact details.</small>
    </div>
  </section>
  <CreativeStudio/>
  <Lookbook/>
 </div>
}

function Lookbook(){
 const {allProducts,setSelectedProductForDetail}=useApp();
 const reduced=useReducedMotion();
 const [filter,filterBy]=useState('All'),[page,show]=useState(0),[index,focusPhoto]=useState(0),[zoom,magnify]=useState(false);
 const [size,pick]=useState(''),[offset,move]=useState(0);
 const viewer=useRef<HTMLDialogElement>(null);
 const turnPage=(n:number)=>{show(n);document.getElementById('originals')?.scrollIntoView({behavior:reduced?'instant':'smooth'})};
 const list=archive.filter(p=>filter==='All'||p.title===filter);
 const current=list[index]||list[0];
 const shift=(n:number)=>{focusPhoto((index+n+list.length)%list.length);magnify(false)};
 const [voice,setVoice]=useState('');
 const speaking=useRef(false);
 useEffect(()=>()=>{if(speaking.current)window.speechSynthesis?.cancel()},[]);
 function listen(){
   if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){setVoice('इस ब्राउज़र में आवाज़ उपलब्ध नहीं है।');return}
   if(speaking.current){speaking.current=false;window.speechSynthesis.cancel();setVoice('');return}
   const line=new SpeechSynthesisUtterance('अपनी माला को सीधा रखकर उसकी पूरी लंबाई और गले से नीचे तक की दूरी नापें। एक इंच में दो दशमलव पाँच चार सेंटीमीटर होते हैं। नीचे साइज़ चुनकर डिज़ाइन देखें। ऑर्डर करने से पहले प्रोडक्ट में साइज़ दोबारा चुनें।');
   line.lang='hi-IN';line.rate=.9;
   line.onend=()=>{speaking.current=false;setVoice('')};
   line.onerror=()=>{if(speaking.current)setVoice('आवाज़ उपलब्ध नहीं है।');speaking.current=false};
   speaking.current=true;setVoice('stop');window.speechSynthesis.speak(line);
 }
 const available=allProducts.filter(p=>p.inStock&&(p.stockQuantity===undefined||p.stockQuantity>0)&&p.image);
 const sizes=Array.from(new Set(available.flatMap(p=>p.availableSizes.map(s=>s.size)))).sort((a,b)=>parseFloat(a)-parseFloat(b));
 const chosen=sizes.find(s=>s===size)||sizes[0];
 const matches=available.filter(p=>p.availableSizes.some(s=>s.size===chosen));
 const first=offset<matches.length?offset:0;
 return <section className="akfolio" id="originals" aria-label="Original photography">
 <style>{`
 .akfolio{background:#fcf5e9;color:#53162a;padding:clamp(36px,6vw,95px) 5vw;text-align:center;scroll-margin-top:112px}
 .akfolio h2{font:normal clamp(34px,5vw,76px)/1.05 Georgia,serif;letter-spacing:-.038em;margin:14px 0}
 .akfolio small{font:600 11px/1.5 system-ui;letter-spacing:.22em;color:#956430}
 .akfolio p{font:400 15px/1.65 system-ui;max-width:550px;margin:12px auto;color:inherit}
 .akfolio button{cursor:pointer;color:inherit}
 .akfoil{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:7px;margin:22px auto}
 .akfoil button{padding:9px 15px;border:1px solid #b89274;border-radius:30px;font:500 14px/1.25 system-ui}
 .akfoil button[aria-pressed=true],.akfoil button:hover{background:#60142c;color:#fff1dc}
 .akfoil button:disabled{opacity:.32;cursor:default}
 .akshots{display:grid;grid-template-columns:repeat(3,1fr);gap:24px 2vw;max-width:1090px;margin:auto}
 .akshots button{text-align:left;min-width:0}
 .akshots span{display:block;overflow:hidden;border-radius:48% 48% 5px 5px;background:#ebdac0;margin-bottom:11px}
 .akshots img{display:block;aspect-ratio:4/5;width:100%;object-fit:cover;transition:transform .8s}
 .akshots button:hover img{transform:scale(1.08)}
 .akshots b,.akfit b{font:normal clamp(19px,2vw,30px) Georgia,serif;display:block}
 .akshots em{font:13px system-ui;color:#78513d}
 .akviewer{margin:auto;background:#230912;color:#fff5dd;width:min(94vw,760px);max-height:94dvh;overflow:auto;border-radius:14px;padding:12px;overscroll-behavior:contain}
 .akviewer::backdrop{background:#15040bde}
 .akviewer header,.akviewer nav{display:flex;align-items:center;justify-content:space-between;gap:8px;font:15px Georgia,serif}
 .akviewer button{padding:10px}
 .akviewer .aklarge{display:block;width:100%;height:62dvh;overflow:auto;padding:0;cursor:zoom-in}
 .aklarge img{width:100%;height:100%;object-fit:contain;max-width:none}
 .aklarge[aria-pressed=true] img{height:auto;width:200%}
 .akfit{background:radial-gradient(ellipse at top left,#831f41,#370b1c 78%);color:#ffe9c8;padding:clamp(26px,4vw,65px);margin:55px auto 35px;max-width:1120px;border-radius:15px;scroll-margin-top:110px}
 .akfit small{color:#eaba79}
 .akfit .akfoil button[aria-pressed=true]{color:#421024;background:#ffdfae}
 .akfit .akfoil{margin:14px auto}
 .akfit .akpick{display:flex;align-items:center;max-width:550px;width:100%;margin:12px auto;gap:16px;text-align:left;border-top:1px solid #ffdfae44;padding-top:12px;font-size:14px}
 .akpick img{width:78px;height:88px;object-fit:cover;border-radius:45px 45px 3px 3px}
 .akpick span{flex:1;overflow-wrap:anywhere}
 .akpick b{margin-bottom:6px;font-size:20px}
 .akfolio details{max-width:780px;margin:auto;border-bottom:1px solid #d8bd99;text-align:left;padding:18px 0}
 .akfolio summary{cursor:pointer;font:20px Georgia,serif}
 .akfolio details p{margin:12px 0 0}
 @media(max-width:650px){.akshots{grid-template-columns:repeat(2,1fr);gap:16px 12px}.akfoil button{font-size:13px;padding:9px 11px}.akfit{padding:28px 14px}.akpick b{font-size:17px}.akshots b{font-size:18px}}
 @media(prefers-reduced-motion:reduce){.akshots button:hover img{transform:none}}
 `}</style>
 <details><summary style={{cursor:"pointer",font:"21px Georgia",padding:12}}>AK MALA · Workshop photos ({archive.length})</summary>
 <h2>From our workshop</h2>
 <p>See the ribbon folds, pearl details and finished pieces in our original photographs.</p>
 <div className="akfoil">{['All',...albums.map(c=>c.title)].map((t,i)=><button key={t} aria-pressed={filter===t} onClick={()=>{filterBy(t);show(0);focusPhoto(0)}}>{['All','Red & green','Yellow tie','White tie','Bouquets','Red malas','Blue malas'][i]||t}</button>)}</div>
 <div className="akshots" style={{display:"block",maxWidth:325}}>{list.slice(page,page+1).map((p,i)=><motion.button key={p.id} initial={reduced?false:{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:reduced?0:i*.055}} onClick={()=>{focusPhoto(page+i);magnify(false);viewer.current?.showModal()}}>
 <span style={{borderRadius:16}}><img style={{objectFit:"contain",aspectRatio:"3/4"}} loading="lazy" src={p.src} alt=""/></span><b>{p.title}</b><em>{p.detail} ↗</em>
 </motion.button>)}</div>
 <div className="akfoil">{page>0&&<button onClick={()=>turnPage(page-1)}>← Previous</button>}<span aria-live="polite">{page+1} of {list.length} photos</span>{page+1<list.length&&<button onClick={()=>turnPage(page+1)}>Next photo →</button>}</div>
 <dialog ref={viewer} className="akviewer" aria-label="Photo close-up" onKeyDown={e=>{if(!zoom&&e.key==='ArrowRight')shift(1);if(!zoom&&e.key==='ArrowLeft')shift(-1)}}>
 <header><span aria-live="polite">{current.title} · {current.detail} · {index+1}/{list.length}</span><button aria-label="Close photo" onClick={()=>viewer.current?.close()}><X/></button></header>
 <button key={current.id} className="aklarge" aria-label="Magnify photograph" aria-pressed={zoom} onClick={()=>magnify(!zoom)}><img loading="lazy" src={current.src} alt={current.detail}/></button>
 <nav><button aria-label="Previous photo" onClick={()=>shift(-1)}><ArrowLeft/></button><button onClick={()=>magnify(!zoom)}>{zoom?'Fit image':'Zoom in +'}</button><button aria-label="Next photo" onClick={()=>shift(1)}><ArrowRight/></button></nav>
 </dialog></details>
 <div className="akfit" id="mala-fit">
 <small>02 &nbsp; / &nbsp; SIZE GUIDE</small><h2>Find your mala</h2>
 <p>Lay a mala that fits flat beside a ruler. Compare the full length and hanging drop with the product details before ordering. One inch equals 2.54 cm.</p>
 <div className="akfoil"><button onClick={listen}>{voice==='stop'?'रोकें':'साइज़ गाइड हिंदी में सुनें'}</button></div>
 {voice&&voice!=='stop'&&<p role="status">{voice}</p>}
 {chosen?<><div className="akfoil">{sizes.map(s=><button key={s} aria-pressed={s===chosen} onClick={()=>{pick(s);move(0)}}>{s}</button>)}</div>
 <div aria-live="polite">{Number.isFinite(parseFloat(chosen))&&<span>{(parseFloat(chosen)*2.54).toFixed(1)} cm · </span>}{matches.length} available designs</div>
 {matches.slice(first,first+2).map(p=><motion.button initial={reduced?false:{opacity:0,x:-12}} animate={{opacity:1,x:0}} className="akpick" key={chosen+p.id} onClick={()=>setSelectedProductForDetail(p)}><img src={p.image} alt="" loading="lazy"/><span><b>{p.name}</b>{chosen} · ₹{p.price+(p.availableSizes.find(s=>s.size===chosen)?.extraPrice||0)}</span><ArrowRight size={19}/></motion.button>)}
 {matches.length>2&&<div className="akfoil"><button disabled={!first} onClick={()=>move(first-2)}>Previous</button><button disabled={first+2>=matches.length} onClick={()=>move(first+2)}>More designs</button></div>}
 <p>Select your size again on the product page.</p></>:<p>No sizes available right now.</p>}
 </div>
 <small id="care" style={{scrollMarginTop:130}}>03 &nbsp; / &nbsp; CARE NOTES</small><h2>Keep the folds beautiful</h2>
 <details><summary>How should I store a ribbon mala?</summary><p>Lay it flat in a dry box, with the ties loose. Keep heavy pieces away from the pleats so the ribbon keeps its shape.</p></details>
 <details><summary>How do I clean the pearl details?</summary><p>Use a soft dry cloth. Avoid soaking the ribbon or spraying perfume directly onto the beads.</p></details>
 <details><summary>Which photos show the handmade finish?</summary><p>The Originals gallery above shows our actual samples. Studio previews are styling ideas. Check the product photos for the piece you want to order.</p></details>
 <nav aria-label="Studio shortcuts" style={{margin:'40px auto 0',padding:'32px 15px',borderRadius:'60px 60px 8px 8px',background:'linear-gradient(135deg,#401125,#751a32)',color:'#ffe1ad'}}>
 <b style={{font:'26px Georgia',letterSpacing:5}}>AK MALA</b>
 <p>Hand-folded ribbon, from shringar to bouquets.</p>
 <div style={{display:'flex',justifyContent:'center',gap:'14px 24px',flexWrap:'wrap',fontSize:14,textDecoration:'underline',textUnderlineOffset:5}}>
 <a href="#bestsellers-section" onClick={()=>setSelectedCategory('all')}>View collection</a><a href="#ribbon-album">Explore designs</a><a href="#create-ribbon">Festival studio</a><a href="#story">Making a mala</a><a href="#reviews-photos">Reviews &amp; photos</a><a href="#mala-fit">Size guide</a><a href="#studio-top">Back to top ↑</a>
 </div></nav>
 </section>
}
